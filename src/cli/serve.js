// demotime serve: starts the proxy and the bar.
import path from 'node:path';
import { createProxy } from '../proxy.js';
import { findSpecs, readConfig, targetProblem } from './config.js';
import { CliError, EXIT } from './errors.js';

const DEFAULT_PORT = 4400;

export const usage = `usage: demotime [serve] --target http://localhost:<port> [--port ${DEFAULT_PORT}] [--specs ./.demotime] [--demo <the --target URL>]

  --target <url>   The URL of the app. Necessary, unless config.json has "target".
  --port <n>       The port of the proxy. Default: "port" of config.json, else ${DEFAULT_PORT}. 0 takes a free port.
  --specs <dir>    The folder that contains screens/. Default: the nearest .demotime folder, from here up.
  --demo <url>     The app holds fictional data: a guided tour can let you send a form. The value must be the target URL.
`;

export const options = {
  target: { type: 'string' },
  port: { type: 'string' },
  specs: { type: 'string' },
  demo: { type: 'string' },
};

/**
 * @param {{ target?: string, port?: string, specs?: string, demo?: string }} flags
 * @param {string[]} _names
 * @param {import('./main.js').Io} io
 * @returns {Promise<number>}
 */
export async function run(flags, _names, io) {
  const specs = (await findSpecs(flags.specs, io.cwd)) ?? path.join(io.cwd, '.demotime');
  const config = await readConfig(specs, io.cwd);

  const target = flags.target ?? config.target;
  const port = flags.port === undefined ? (config.port ?? DEFAULT_PORT) : readPort(flags.port);
  const demo = flags.demo ?? config.demo;

  if (target === undefined) {
    io.stderr.write(usage);
    return EXIT.WRONG_USE;
  }

  const problem = targetProblem(target);
  if (problem) throw new CliError(`--target ${problem}`, EXIT.WRONG_USE);

  const server = makeProxy({ target, specs, demo, iconOnly: config.iconOnly });

  return listen(server, port, io, (realPort) => {
    const mode = demo === undefined ? '' : ' (demo mode: a tour may let you send a form)';
    io.stdout.write(`demotime: http://localhost:${realPort} -> ${target} (specs: ${specs})${mode}\n`);
  });
}

function readPort(text) {
  const port = Number(text);
  if (!/^\d+$/.test(text) || port > 65535) throw new CliError(`--port must be a number from 0 to 65535, got "${text}"`, EXIT.WRONG_USE);

  return port;
}

function makeProxy(settings) {
  try {
    return createProxy(settings);
  } catch (err) {
    // The proxy refuses a bad value, for example a demo URL that is not the target.
    throw new CliError(err.message, EXIT.WRONG_USE);
  }
}

// Resolves when the server stops.
function listen(server, port, io, onListening) {
  return new Promise((resolve, reject) => {
    server.on('error', (err) => {
      const message = err.code === 'EADDRINUSE' ? `port ${port} is in use. Stop the other program or use --port <n>.` : err.message;
      reject(new CliError(message, EXIT.CANNOT_RUN));
    });

    server.on('close', () => resolve(EXIT.OK));

    // Listen on loopback only: the proxy removes cookie protections, so it must not be reachable from the network.
    server.listen(port, '127.0.0.1', () => onListening(server.address().port));

    io.signal?.addEventListener('abort', () => {
      server.closeAllConnections();
      server.close();
    });
  });
}
