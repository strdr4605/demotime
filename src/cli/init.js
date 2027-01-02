// demotime init: makes the .demotime folder in a project. It asks no questions and installs nothing.
import path from 'node:path';
import { copyFile, mkdir, readdir, writeFile } from 'node:fs/promises';
import { exists, quote, readOptional, targetProblem } from './config.js';
import { CliError, EXIT } from './errors.js';
import { JsonError, parseJson } from './json.js';

const PACKAGE_SCHEMA = new URL('../../schema/screen.schema.json', import.meta.url);
const PACKAGE_NAME = '@strdr4605/demotime';
const DEFAULT_TARGET = 'http://localhost:3000';

// The lockfile of each package manager, and its command for an exact dev dependency.
const NPM_INSTALL = 'npm i -D -E';
const INSTALLS = [
  ['yarn.lock', 'yarn add -D -E'],
  ['pnpm-lock.yaml', 'pnpm add -D -E'],
  ['bun.lock', 'bun add -d -E'],
  ['bun.lockb', 'bun add -d -E'],
  ['package-lock.json', NPM_INSTALL],
];

const SAMPLE_SCREEN = {
  $schema: '../screen.schema.json',
  screen: 'home',
  match: '/',
  annotations: {
    heading: {
      selector: 'h1',
      does: 'Shows the title of the page. This is a sample: write here what the part does.',
      status: 'needs-confirmation',
    },
  },
};

export const usage = `usage: demotime init [--target <url>] [--dir <dir>] [--force] [--no-sample]

  --target <url>   The URL of the app. Default: ${DEFAULT_TARGET}
  --dir <dir>      The folder to make. Default: .demotime
  --force          Write over an existing config.json and README.md. Screen files are never written over.
  --no-sample      Do not write the sample screen home.json.
`;

export const options = {
  target: { type: 'string', default: DEFAULT_TARGET },
  dir: { type: 'string', default: '.demotime' },
  force: { type: 'boolean' },
  'no-sample': { type: 'boolean' },
};

/**
 * @param {{ target: string, dir: string, force?: boolean, 'no-sample'?: boolean }} flags
 * @param {string[]} _names
 * @param {import('./main.js').Io} io
 * @returns {Promise<number>}
 */
export async function run(flags, _names, io) {
  const problem = targetProblem(flags.target);
  if (problem) throw new CliError(`--target ${problem}`, EXIT.WRONG_USE);

  const folder = path.resolve(io.cwd, flags.dir);
  const configFile = path.join(folder, 'config.json');
  const show = (file) => path.relative(io.cwd, file);

  if (!flags.force && (await readOptional(configFile)) !== undefined) {
    throw new CliError(`${show(configFile)} exists. Use --force to write over it.`, EXIT.FOUND_ERRORS);
  }

  // Read package.json before the first write: a bad file must not leave half of the work.
  const project = await readPackage(path.join(io.cwd, 'package.json'), show);

  // The other commands find only a folder with the default name. For another folder they need the flag.
  const specsFlag = path.basename(folder) === '.demotime' && isUp(path.dirname(folder), io.cwd) ? '' : ` --specs ${quote(flags.dir)}`;
  const scripts = { demotime: `demotime${specsFlag}`, 'demotime:check': `demotime check${specsFlag}` };

  await mkdir(path.join(folder, 'screens'), { recursive: true });
  await writeFile(configFile, toJson({ version: 1, target: flags.target, port: 4400 }));
  await copyFile(PACKAGE_SCHEMA, path.join(folder, 'screen.schema.json'));

  const done = [`wrote ${show(configFile)}`, `wrote ${show(path.join(folder, 'screen.schema.json'))}`];
  if (!flags['no-sample'] && (await addSampleScreen(folder))) done.push(`wrote ${show(path.join(folder, 'screens', 'home.json'))}`);
  if (project) done.push(...(await addScripts(project, scripts)));

  // Without a package.json there is no dev dependency: the exact version is in each command.
  const demotime = project ? 'npx demotime' : `npx -y --prefer-offline ${PACKAGE_NAME}@${io.version}`;
  const next = [`${demotime}${project ? '' : ' serve'}${specsFlag}`, `${demotime} check${specsFlag}`];
  if (project && !hasDemotime(project)) next.unshift(`${await findInstall(io.cwd)} ${PACKAGE_NAME}@latest`);
  if (!project && (await addReadme(folder, next, flags.force))) done.push(`wrote ${show(path.join(folder, 'README.md'))}`);

  io.stdout.write(`${done.join('\n')}\n\nNext:\n${next.map((command) => `  ${command}\n`).join('')}`);

  return EXIT.OK;
}

// It keeps the version for colleagues, agents and CI. --force writes the version of this run.
async function addReadme(folder, commands, force) {
  const file = path.join(folder, 'README.md');
  if (!force && (await exists(file))) return false;

  await writeFile(file, `# DemoTime notes

This folder has notes about the screens of this app. DemoTime shows them on the running app.
You need Node.js 22.1 or newer. The commands install nothing in this project.
Run them in the folder that contains this folder. The first command starts DemoTime, the second command checks the notes.

\`\`\`sh
${commands.join('\n')}
\`\`\`

To use a newer version, change the version in each command, here and in CI.
`);
  return true;
}

// A project that has screens needs no sample.
async function addSampleScreen(folder) {
  const screens = path.join(folder, 'screens');
  const files = await readdir(screens);
  if (files.some((file) => file.endsWith('.json'))) return false;

  await writeFile(path.join(screens, 'home.json'), toJson(SAMPLE_SCREEN), { flag: 'wx' });
  return true;
}

async function readPackage(file, show) {
  const text = await readOptional(file);
  if (text === undefined) return undefined;

  try {
    const content = parseJson(text);
    if (!isObject(content) || !isObject(content.scripts ?? {})) throw new CliError(`${show(file)}: the file and its "scripts" must be JSON objects`, EXIT.WRONG_USE);

    return { file, text, content };
  } catch (err) {
    if (!(err instanceof JsonError)) throw err;
    throw new CliError(`${show(file)}:${err.line}:${err.column}: ${err.message}`, EXIT.WRONG_USE);
  }
}

async function addScripts({ file, text, content }, scripts) {
  const present = content.scripts ?? {};
  const missing = Object.keys(scripts).filter((name) => !Object.hasOwn(present, name));
  const kept = Object.keys(scripts).filter((name) => Object.hasOwn(present, name) && present[name] !== scripts[name]);

  if (missing.length > 0) {
    const added = Object.fromEntries(missing.map((name) => [name, scripts[name]]));
    await writeFile(file, inStyleOf(text, { ...content, scripts: { ...present, ...added } }));
  }

  return [
    ...missing.map((name) => `added the script "${name}" to package.json`),
    ...kept.map((name) => `kept the script "${name}" of package.json: it exists already`),
  ];
}

function hasDemotime(project) {
  const { dependencies, devDependencies } = project?.content ?? {};
  return [dependencies, devDependencies].some((list) => isObject(list) && Object.hasOwn(list, PACKAGE_NAME));
}

// The nearest lockfile tells the package manager. In a monorepo it is in the root. The search stops at the root of the repository.
async function findInstall(cwd) {
  let folder = path.resolve(cwd);

  while (true) {
    for (const [lockfile, command] of INSTALLS) {
      if (await exists(path.join(folder, lockfile))) return command;
    }

    const isRepository = (await exists(path.join(folder, '.git'))) || (await exists(path.join(folder, '.jj')));
    const parent = path.dirname(folder);
    if (isRepository || parent === folder) return NPM_INSTALL;
    folder = parent;
  }
}

// Keeps the indentation, the line breaks and the end of the file, so that the diff shows only the new lines.
function inStyleOf(text, content) {
  const indent = text.match(/^[ \t]+(?=")/m)?.[0] ?? '  ';
  const end = text.match(/\s*$/)[0];
  const json = JSON.stringify(content, null, indent);

  return (text.includes('\r\n') ? json.replaceAll('\n', '\r\n') : json) + end;
}

function toJson(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

// True when `folder` is `from` or one of its parents.
function isUp(folder, from) {
  const relative = path.relative(folder, from);
  return !relative.startsWith('..') && !path.isAbsolute(relative);
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
