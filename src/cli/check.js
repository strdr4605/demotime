// demotime check: checks the spec files. Static only: no browser, no network.
// The rules on files are here. The rules on the content of a screen are in src/spec/rules.js.
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { fileURLToPath } from 'node:url';
import { access, readdir, readFile, realpath } from 'node:fs/promises';
import { checkRoutes, checkScreen, locate, pagesOf } from '../spec/rules.js';
import { findSpecs, isFolder, readConfig, readOptional } from './config.js';
import { CliError, EXIT } from './errors.js';
import { JsonError, parseJson } from './json.js';

const PACKAGE_SCHEMA = new URL('../../schema/screen.schema.json', import.meta.url);

// The proxy serves only files with such a name (src/proxy.js, serveOwn).
const SCREEN_NAME = /^[A-Za-z0-9_-]+$/;
const EVIDENCE = /^([^\s:/\\][^:\\]*):([1-9]\d*)(?:-([1-9]\d*))?$/;

export const usage = `usage: demotime check [screen...] [--specs <dir>] [--root <dir>] [--json] [--strict]

  screen           The name of a screen, or the path of its file. Default: all screens.
  --specs <dir>    The folder that contains screens/. Default: the nearest .demotime folder, from here up.
  --root <dir>     The checkout of the app. Evidence paths are relative to it.
                   Default: "root" of config.json, else the parent of the specs folder.
  --json           Write one JSON document to stdout.
  --strict         A warning also gives exit code 1. The status "needs-confirmation" is not a warning.

Exit code 0: proved, no errors. 1: not proved, one or more errors (with --strict, also warnings).
2: wrong use. 3: no verdict, the check cannot run.
No screen files: a warning.
`;

export const options = {
  specs: { type: 'string' },
  root: { type: 'string' },
  json: { type: 'boolean' },
  strict: { type: 'boolean' },
};

export const takesNames = true;

/**
 * One screen file. `spec` is absent when the file is not JSON (`error`) or when DemoTime cannot read it (`unreadable`).
 * @typedef {{ name: string, file: string, text: string, spec?: unknown, error?: JsonError, unreadable?: string }} Screen
 *
 * @typedef {{ rule: string, severity: 'error' | 'warn', file: string, screen: string | null, path: string, line: number, column: number, message: string, match?: string }} Finding
 *   `match`: only for a problem between the files of one page.
 */

/**
 * @param {{ specs?: string, root?: string, json?: boolean, strict?: boolean }} flags
 * @param {string[]} names
 * @param {import('./main.js').Io} io
 * @returns {Promise<number>}
 */
export async function run(flags, names, io) {
  const specs = await findSpecs(flags.specs, io.cwd);
  if (!specs) throw new CliError('no .demotime folder found. Run: npx @strdr4605/demotime init', EXIT.WRONG_USE);

  const config = await readConfig(specs, io.cwd);
  const root = flags.root === undefined ? path.resolve(specs, config.root ?? '..') : path.resolve(io.cwd, flags.root);
  if (!(await isFolder(root))) throw new CliError(`the root folder does not exist: ${root}`, EXIT.WRONG_USE);

  const screens = await loadScreens(specs);
  const chosen = chooseScreens(screens, names, io.cwd);

  const found = [...(await checkSchemaCopy(specs)), ...checkCount(screens, specs), ...(await checkScreens(chosen, screens, root))];
  const problems = found.map((problem) => ({ ...problem, file: path.relative(io.cwd, problem.file) || '.' }));
  const summary = summarize(chosen, problems);
  const ok = summary.errors === 0 && !(flags.strict && summary.warnings > 0);

  if (flags.json) {
    const report = { tool: 'demotime', version: io.version, command: 'check', ok, root, specs, summary, problems };
    io.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    io.stdout.write(toText(problems, summary));
  }

  return ok ? EXIT.OK : EXIT.FOUND_ERRORS;
}

/** @returns {Promise<Screen[]>} */
async function loadScreens(specs) {
  const folder = path.join(specs, 'screens');

  if (!(await isFolder(folder))) {
    // Git does not keep an empty folder. Thus a clone of a project with 0 screens has config.json, but no screens/.
    if ((await exists(path.join(specs, 'config.json'))) && !(await exists(folder))) return [];

    throw new CliError(`no screens folder found: ${folder}`, EXIT.WRONG_USE);
  }

  const entries = await readdir(folder, { withFileTypes: true });
  const files = entries.filter((entry) => entry.name.endsWith('.json') && !entry.isDirectory()).map((entry) => entry.name);

  return Promise.all(files.sort().map((file) => loadScreen(path.join(folder, file))));
}

async function exists(file) {
  return access(file).then(() => true, () => false);
}

async function loadScreen(file) {
  const name = path.basename(file, '.json');
  let text;

  try {
    // Positions do not count a byte order mark.
    text = (await readFile(file, 'utf8')).replace(/^\uFEFF/, '');
  } catch (err) {
    return { name, file, text: '', unreadable: readProblem(err) };
  }

  const screen = { name, file, text };

  try {
    return { ...screen, spec: parseJson(text) };
  } catch (error) {
    if (!(error instanceof JsonError)) throw error;
    return { ...screen, error };
  }
}

function chooseScreens(screens, names, cwd) {
  if (names.length === 0) return screens;

  const chosen = names.map((name) => {
    const screen = screens.find((s) => s.name === name || s.file === path.resolve(cwd, name));
    if (!screen) throw new CliError(`no screen "${name}". The screens are: ${screens.map((s) => s.name).join(', ') || '(none)'}`, EXIT.WRONG_USE);

    return screen;
  });

  return [...new Set(chosen)];
}

async function checkScreens(chosen, all, root) {
  // A tour step can be on another screen, and a page can have many files. Thus the rules need all screens, not only the chosen ones.
  const specs = new Map(all.filter((s) => isObject(s.spec)).map((s) => [s.name, s.spec]));
  const routes = Map.groupBy(checkRoutes(specs), (problem) => problem.name);
  const evidenceFiles = new Map();
  const realRoot = await realpath(root);

  const lists = await Promise.all(chosen.map(async (screen) => {
    const found = [
      ...checkFileName(screen),
      ...checkContent(screen, specs),
      ...(routes.get(screen.name) ?? []).map((p) => ({ ...contentFinding(screen, p), match: p.match })),
      ...(await checkEvidence(screen, root, realRoot, evidenceFiles)),
    ];
    return found.sort((a, b) => a.line - b.line || a.column - b.column);
  }));

  return lists.flat();
}

function checkFileName(screen) {
  if (SCREEN_NAME.test(screen.name)) return [];

  const message = `The file name "${screen.name}.json" can have letters, digits, "_" and "-" only. The bar cannot load this file.`;
  return [finding(screen, 'file/name', [], message)];
}

function checkContent(screen, specs) {
  if (screen.unreadable) return [finding(screen, 'file/read', [], screen.unreadable)];

  if (screen.error) {
    const { line, column, message } = screen.error;
    return [{ ...finding(screen, 'json/parse', [], `Line ${line}, column ${column}: ${message}`), line, column }];
  }

  const problems = checkScreen(screen.spec, { name: screen.name, screens: specs });

  return [
    ...checkScreenKey(screen, specs),
    ...problems.map((p) => contentFinding(screen, p)),
  ];
}

// File names are unique. Thus 2 files have the same screen name only if the name of one is not its file name.
function checkScreenKey(screen, specs) {
  const key = isObject(screen.spec) ? screen.spec.screen : undefined;
  if (typeof key !== 'string' || key === screen.name) return [];

  const other = specs.has(key) ? ` The file "${key}.json" has this screen name already.` : '';
  return [finding(screen, 'screen/name', ['screen'], `"screen" is "${key}", but the file name is "${screen.name}".${other}`)];
}

async function checkEvidence(screen, root, realRoot, evidenceFiles) {
  const findings = [];

  for (const { pointer, value } of evidenceOf(screen.spec)) {
    // The rule evidence/format reports an entry that does not have this form.
    const [, file, first, last = first] = (typeof value === 'string' && value.match(EVIDENCE)) || [];
    if (!file) continue;

    const full = path.resolve(root, file);

    if (!isBelow(root, full)) {
      findings.push(finding(screen, 'evidence/file', pointer, `The path goes out of the root folder: ${value}`));
      continue;
    }

    if (!evidenceFiles.has(full)) evidenceFiles.set(full, readEvidence(full, realRoot));
    const { count, problem } = await evidenceFiles.get(full);

    // A NUL character must not go to the terminal.
    if (problem) findings.push(finding(screen, 'evidence/file', pointer, `${problem}: ${value.replaceAll('\0', '\\u0000')}`));
    else if (Number(last) < Number(first)) findings.push(finding(screen, 'evidence/lines', pointer, `The range ends before it starts: ${value}`));
    else if (Number(last) > count) findings.push(finding(screen, 'evidence/lines', pointer, `The file has ${plural(count, 'line')} only: ${value}`));
  }

  return findings;
}

// Each evidence entry of the screen: of annotations, of their permissions and of states. The spec can have any shape.
function evidenceOf(spec) {
  const annotations = Object.entries(objectOf(objectOf(spec).annotations));
  const states = listOf(objectOf(spec).states);

  const owners = [
    ...annotations.map(([key, value]) => [['annotations', key], value]),
    ...annotations.map(([key, value]) => [['annotations', key, 'permission'], objectOf(value).permission]),
    ...states.map((value, index) => [['states', index], value]),
  ];

  return owners.flatMap(([pointer, owner]) => listOf(objectOf(owner).evidence).map((value, index) => ({ pointer: [...pointer, 'evidence', index], value })));
}

// The number of lines of the file, or the problem with the file.
async function readEvidence(file, realRoot) {
  try {
    // A symbolic link below the root can point out of it.
    const real = await realpath(file);
    if (!isBelow(realRoot, real)) return { problem: 'The path is a symbolic link that goes out of the root folder' };

    const lines = (await readFile(real, 'latin1')).split('\n');
    // A line break at the end of the file does not start a new line.
    return { count: lines.at(-1) === '' ? lines.length - 1 : lines.length };
  } catch (err) {
    return { problem: ['ENOENT', 'ENOTDIR', 'EISDIR'].includes(err.code) ? 'File not found' : readProblem(err) };
  }
}

// One bad file is one problem: the check continues with the other files. An error without a code is a defect of DemoTime.
function readProblem(err) {
  if (!err.code) throw err;

  if (err.code === 'ENOENT') return 'The file is a symbolic link to a file that does not exist';
  if (err.code === 'EACCES' || err.code === 'EPERM') return 'No permission to read the file';
  if (err.code === 'ENAMETOOLONG') return 'The file name is too long';
  if (err.code === 'ERR_INVALID_ARG_VALUE') return 'The path has a character that is not permitted';

  return `Cannot read the file (${err.code})`;
}

// Without screen files there is nothing to prove. An agent that wrote no notes must not get a clean result.
function checkCount(screens, specs) {
  if (screens.length > 0) return [];

  const message = 'There are no screen files, so nothing was checked. Write a screen file: screens/<name>.json.';
  return [{ rule: 'screens/empty', severity: 'warn', file: path.join(specs, 'screens'), screen: null, path: '', line: 1, column: 1, message }];
}

// The project has a copy of the schema for its editors. An old copy shows wrong errors in the editor.
async function checkSchemaCopy(specs) {
  const file = path.join(specs, 'screen.schema.json');
  const text = await readOptional(file);
  if (text === undefined || isSameJson(text, await readFile(PACKAGE_SCHEMA, 'utf8'))) return [];

  const message = `This copy is not the schema of the installed DemoTime. Copy ${fileURLToPath(PACKAGE_SCHEMA)} over it, or run "demotime init --force" (this also writes config.json again).`;
  return [{ rule: 'schema/stale', severity: 'warn', file, screen: null, path: '', line: 1, column: 1, message }];
}

// A formatter can change the spaces of the copy. Only the content counts.
function isSameJson(a, b) {
  try {
    return isDeepStrictEqual(parseJson(a), parseJson(b));
  } catch {
    return false;
  }
}

// A problem from src/spec/rules.js, with its position in the file.
function contentFinding(screen, problem) {
  return { ...finding(screen, problem.rule, problem.pointer, problem.message), severity: problem.severity, path: problem.path };
}

/** @returns {Finding} */
function finding(screen, rule, pointer, message) {
  const position = screen.error ? { line: 1, column: 1 } : locate(screen.text, pointer);
  return { rule, severity: 'error', file: screen.file, screen: screen.name, path: displayPath(pointer), ...position, message };
}

function displayPath(pointer) {
  return pointer.reduce((text, part) => (typeof part === 'number' ? `${text}[${part}]` : `${text}${text && '.'}${part}`), '');
}

function summarize(screens, problems) {
  const specs = screens.map((s) => objectOf(s.spec));
  const annotations = specs.flatMap((spec) => Object.values(objectOf(spec.annotations)));
  const verified = annotations.filter((a) => objectOf(a).status === 'verified').length;

  return {
    screens: screens.length,
    annotations: annotations.length,
    verified,
    needsConfirmation: annotations.length - verified,
    tours: specs.flatMap((spec) => listOf(spec.tours)).length,
    states: specs.flatMap((spec) => listOf(spec.states)).length,
    // null: not measured. DemoTime does not know the routes of the app.
    routes: { total: pagesOf(new Map(screens.map((s) => [s.name, s.spec]))).size, covered: null, uncovered: null },
    errors: problems.filter((p) => p.severity === 'error').length,
    warnings: problems.filter((p) => p.severity === 'warn').length,
  };
}

// One line for each problem. The position is first, thus editors and terminals can jump to it.
function toText(problems, summary) {
  const lines = problems.map((p) => {
    const message = p.message.replace(/\s+/g, ' ');
    return `${p.file}:${p.line}:${p.column}  ${p.severity.padEnd(5)}  ${p.rule}  ${p.path || '-'}  ${message}\n`;
  });

  const { screens, annotations, verified, needsConfirmation, errors, warnings } = summary;
  const total = `${plural(screens, 'screen')}, ${plural(annotations, 'annotation')} (${verified} verified, ${needsConfirmation} needs-confirmation), ${plural(errors, 'error')}, ${plural(warnings, 'warning')}\n`;

  return `${lines.join('')}${lines.length > 0 ? '\n' : ''}${total}`;
}

function plural(count, word) {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

function isBelow(root, file) {
  const relative = path.relative(root, file);
  return relative !== '' && relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function objectOf(value) {
  return isObject(value) ? value : {};
}

function listOf(value) {
  return Array.isArray(value) ? value : [];
}
