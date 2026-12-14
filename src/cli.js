#!/usr/bin/env node
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createProxy } from './proxy.js';

let values;

// A bare --demo (without the URL) stops here: the proxy does not start.
try {
  ({ values } = parseArgs({
    options: {
      target: { type: 'string' },
      port: { type: 'string', default: '4400' },
      specs: { type: 'string', default: '.demotime' },
      // Only for an app that holds fictional data (demo mode): a guided tour may let you send a form. The value must be the --target URL.
      demo: { type: 'string' },
    },
  }));
} catch (err) {
  fail(err);
}

if (!values.target) {
  console.error('usage: demotime --target http://localhost:<port> [--port 4400] [--specs ./.demotime] [--demo <the --target URL>]');
  process.exit(1);
}

const specs = path.resolve(values.specs);
const port = Number(values.port);

let server;

try {
  server = createProxy({ target: values.target, specs, demo: values.demo });
} catch (err) {
  fail(err);
}

server.on('error', fail);

// Listen on loopback only: the proxy removes cookie protections, so it must not be reachable from the network.
server.listen(port, '127.0.0.1', () => {
  console.log(`demotime: http://localhost:${port} -> ${values.target} (specs: ${specs})${values.demo !== undefined ? ' (demo mode: a tour may let you send a form)' : ''}`);
});

function fail(err) {
  console.error(`demotime: ${err.message}`);
  process.exit(1);
}
