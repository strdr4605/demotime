// Finds the .demotime folder and reads its config.json.
import path from 'node:path';
import { access, readFile, stat } from 'node:fs/promises';
import { locate } from '../spec/rules.js';
import { CliError, EXIT } from './errors.js';
import { JsonError, parseJson } from './json.js';

/**
 * @typedef {{ version?: 1, target?: string, port?: number, demo?: string, root?: string, iconOnly?: boolean }} Config
 */

// Each known key and its rule. A rule gives the end of the sentence `"<key>" ...`, or nothing when the value is good.
const KEYS = {
  $schema: (value) => (typeof value === 'string' ? undefined : 'must be a string'),
  version: (value) => (value === 1 ? undefined : 'must be 1'),
  target: targetProblem,
  port: (value) => (Number.isInteger(value) && value >= 1 && value <= 65535 ? undefined : 'must be a whole number from 1 to 65535'),
  demo: demoProblem,
  root: (value) => (typeof value === 'string' && value !== '' && !path.isAbsolute(value) ? undefined : 'must be a path relative to the folder of config.json'),
  iconOnly: (value) => (typeof value === 'boolean' ? undefined : 'must be true or false'),
};

/**
 * The specs folder: `--specs`, else the nearest .demotime folder from `cwd` up.
 * @param {string | undefined} flag the value of --specs
 * @param {string} cwd
 * @returns {Promise<string | undefined>} an absolute path
 */
export async function findSpecs(flag, cwd) {
  if (flag !== undefined) return readSpecsFlag(flag, cwd);

  let folder = path.resolve(cwd);

  while (true) {
    const specs = path.join(folder, '.demotime');
    if (await isFolder(specs)) return specs;

    const parent = path.dirname(folder);
    if (parent === folder) return undefined;
    folder = parent;
  }
}

/**
 * Reads config.json of the specs folder. The file is optional.
 * @param {string} specs
 * @param {string} cwd for the file name in messages
 * @returns {Promise<Config>}
 */
export async function readConfig(specs, cwd) {
  const file = path.join(specs, 'config.json');
  const text = await readOptional(file);
  if (text === undefined) return {};

  const fail = ({ line, column }, message) => {
    throw new CliError(`${path.relative(cwd, file)}:${line}:${column}: ${message}`, EXIT.WRONG_USE);
  };

  const config = parseConfig(text, fail);

  for (const key of Object.keys(config)) {
    if (!Object.hasOwn(KEYS, key)) fail(locate(text, [key]), `unknown key "${key}". The known keys are: ${Object.keys(KEYS).join(', ')}`);

    const problem = KEYS[key](config[key], config);
    if (problem) fail(locate(text, [key]), `"${key}" ${problem}`);
  }

  return config;
}

/**
 * The rule for the URL of the app. The proxy has the same rule.
 * @param {unknown} value
 * @returns {string | undefined}
 */
export function targetProblem(value) {
  if (typeof value !== 'string' || !URL.canParse(value) || new URL(value).protocol !== 'http:') {
    return `must be an http:// URL, for example http://localhost:3000, got ${JSON.stringify(value)}`;
  }

  if (new URL(value).pathname !== '/') return `must not have a path, got ${JSON.stringify(value)}`;
}

/**
 * @param {string} folder
 * @returns {Promise<boolean>}
 */
export async function isFolder(folder) {
  const info = await stat(folder).catch(() => undefined);
  return info?.isDirectory() ?? false;
}

/**
 * @param {string} file
 * @returns {Promise<boolean>}
 */
export async function exists(file) {
  return access(file).then(() => true, () => false);
}

/**
 * The text of a file, or nothing when the file does not exist.
 * @param {string} file
 * @returns {Promise<string | undefined>}
 */
export async function readOptional(file) {
  try {
    return await readFile(file, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return undefined;
    throw err;
  }
}

/**
 * A path as one word of a command.
 * @param {string} text
 * @returns {string}
 */
export function quote(text) {
  return /^[\w./-]+$/.test(text) ? text : JSON.stringify(text);
}

// A frequent error: the flag names screens/, not the folder that contains it.
async function readSpecsFlag(flag, cwd) {
  const specs = path.resolve(cwd, flag);
  const isScreens = path.basename(specs) === 'screens' && (await isFolder(specs));

  if (isScreens && !(await isFolder(path.join(specs, 'screens'))) && !(await exists(path.join(specs, 'config.json')))) {
    const parent = path.relative(cwd, path.dirname(specs)) || '.';
    throw new CliError(`--specs needs the folder that contains screens/. Use: --specs ${quote(parent)}`, EXIT.WRONG_USE);
  }

  return specs;
}

// The same guard as in the proxy. Without "target" in the file, the proxy compares "demo" with --target.
function demoProblem(value, config) {
  const isUrl = typeof value === 'string' && URL.canParse(value);
  const target = config.target ?? value;
  if (!isUrl || !URL.canParse(target) || new URL(value).origin !== new URL(target).origin) return 'must be equal to "target"';
}

function parseConfig(text, fail) {
  let config;

  try {
    config = parseJson(text);
  } catch (err) {
    if (!(err instanceof JsonError)) throw err;
    fail(err, err.message);
  }

  if (config === null || typeof config !== 'object' || Array.isArray(config)) fail({ line: 1, column: 1 }, 'the file must hold a JSON object');

  return config;
}
