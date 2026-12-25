// The router: finds the command, reads its flags and gives back the exit code. Only src/cli.js sets the exit code of the process.
import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import * as check from './check.js';
import { CliError, EXIT } from './errors.js';
import * as init from './init.js';
import * as serve from './serve.js';

const COMMANDS = { serve, check, init };

const COMMON_OPTIONS = {
  help: { type: 'boolean', short: 'h' },
  version: { type: 'boolean', short: 'v' },
};

const HELP = `DemoTime: a proxy that adds a dev bar with notes to a local web app.

usage: demotime [command] [flags]

commands:
  serve    Start the proxy and the bar. The default command.
  check    Check the spec files. No browser, no network.
  init     Make the .demotime folder in a project.

flags:
  -h, --help       Show this help. "demotime <command> --help" shows the help of one command.
  -v, --version    Show the version.

exit codes:
  0  Success. For "check": proved.
  1  "check" found errors (with --strict, also warnings): not proved. Or "init" found an existing config.json.
  2  Wrong use: unknown command or flag, bad value, no .demotime folder, bad config.json.
  3  The command cannot run: old Node.js, port in use. For "check": no verdict.

${serve.usage}`;

/**
 * What a command gets from its caller. Tests give their own streams and folder.
 * @typedef {{ write(text: string): unknown }} Output
 * @typedef {{ stdout: Output, stderr: Output, cwd: string, version: string, signal?: AbortSignal }} Io
 */

/**
 * @param {string[]} argv the arguments after "demotime"
 * @param {Partial<Io>} [io] `signal` stops `serve`
 * @returns {Promise<number>} the exit code. For `serve`, it comes when the server stops.
 */
export async function main(argv, { stdout = process.stdout, stderr = process.stderr, cwd = process.cwd(), signal } = {}) {
  try {
    const version = await readVersion();

    return await run(argv, { stdout, stderr, cwd, version, signal });
  } catch (err) {
    stderr.write(`demotime: ${messageOf(err)}\n`);

    return err instanceof CliError ? err.exitCode : EXIT.CANNOT_RUN;
  }
}

/**
 * @param {string[]} argv
 * @param {Io} io
 */
async function run(argv, io) {
  // Without a command, all arguments are flags of `serve`. Thus "demotime --target <url>" starts the proxy.
  const hasCommand = argv.length > 0 && !argv[0].startsWith('-');
  const name = hasCommand ? argv[0] : 'serve';
  if (!Object.hasOwn(COMMANDS, name)) throw new CliError(`unknown command "${name}". Run: demotime --help`, EXIT.WRONG_USE);

  const command = COMMANDS[name];
  const { values, positionals } = readFlags(name, command, hasCommand ? argv.slice(1) : argv);

  if (values.help) {
    io.stdout.write(hasCommand ? command.usage : HELP);
    return EXIT.OK;
  }

  if (values.version) {
    io.stdout.write(`${io.version}\n`);
    return EXIT.OK;
  }

  return command.run(values, positionals, io);
}

function readFlags(name, command, args) {
  try {
    return parseArgs({ args, options: { ...COMMON_OPTIONS, ...command.options }, allowPositionals: command.takesNames ?? false });
  } catch (err) {
    // Node adds a long hint about "--" to some messages. It does not help here.
    const [message] = err.message.split('. To specify');
    throw new CliError(`${message.replace(/\.$/, '')}. Run: demotime ${name} --help`, EXIT.WRONG_USE);
  }
}

async function readVersion() {
  const { version } = JSON.parse(await readFile(new URL('../../package.json', import.meta.url), 'utf8'));
  return version;
}

// A system error (it has a code) and a CliError explain themselves. All other errors are defects of DemoTime: show where.
function messageOf(err) {
  return err instanceof CliError || err.code ? err.message : err.stack;
}
