import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { after, before, test } from 'node:test';
import { createProxy } from '../src/proxy.js';
import { fixtureUpstream, listen } from './fixture-server.js';

const TAG = '<script type="module" src="/__demotime/bar.js"></script>';
const JSON_BYTES = Buffer.from('{"name":"Müller","sum":1.50}\n');
const PAGE = '<html><body><p>Grüße</p><script>if (a</body>) {}</script></body></html>';

let upstream, proxy, base, received;

before(async () => {
  upstream = http.createServer(fixture);
  upstream.on('upgrade', (req, socket) => {
    socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n');
    socket.pipe(socket);
  });
  const target = await listen(upstream);

  const specs = await mkdtemp(path.join(os.tmpdir(), 'demotime-'));
  await mkdir(path.join(specs, 'screens'));
  await writeFile(path.join(specs, 'screens', 'login.json'), '{"screen":"login"}');

  proxy = createProxy({ target, specs });
  base = await listen(proxy);
});

after(() => {
  for (const server of [proxy, upstream]) {
    server.closeAllConnections();
    server.close();
  }
});

test('HTML gets the tag once, before the last </body>', async () => {
  const res = await fetch(`${base}/page`);
  const body = await res.text();

  assert.equal(body.split(TAG).length, 2);
  assert.ok(body.endsWith(`${TAG}</body></html>`));
  assert.ok(body.includes('Grüße'));
  assert.equal(Number(res.headers.get('content-length')), Buffer.byteLength(body));
});

test('HTML without </body> gets the tag appended', async () => {
  const body = await (await fetch(`${base}/fragment`)).text();
  assert.equal(body, `<p>hi</p>${TAG}`);
});

test('XHR and iframe HTML get no tag', async () => {
  const body = await (await fetch(`${base}/page`, { headers: { 'sec-fetch-dest': 'empty' } })).text();
  assert.equal(body, PAGE);
});

test('gzip upstream HTML is decoded and gets the tag', async () => {
  const res = await fetch(`${base}/gzip`);
  const body = await res.text();

  assert.equal(res.headers.get('content-encoding'), null);
  assert.equal(body.split(TAG).length, 2);
  assert.equal(received.acceptEncoding, undefined);
});

test('JSON passes byte-for-byte', async () => {
  const res = await fetch(`${base}/api.json`);
  assert.deepEqual(Buffer.from(await res.arrayBuffer()), JSON_BYTES);
});

test('POST body is forwarded and XML response passes byte-for-byte', async () => {
  const form = 'action=save&args[]=Grüße';
  const res = await fetch(`${base}/rpc`, { method: 'POST', body: form });
  const xml = `<?xml version="1.0"?><reply><cmd>${form}</cmd></reply>`;

  assert.equal(res.headers.get('content-type'), 'text/xml');
  assert.deepEqual(Buffer.from(await res.arrayBuffer()), Buffer.from(xml));
});

test('absolute Location to the target is rewritten to the proxy', async () => {
  const res = await fetch(`${base}/redirect`, { redirect: 'manual' });
  assert.equal(res.headers.get('location'), `${base}/page?a=1#top`);

  const other = await fetch(`${base}/redirect-away`, { redirect: 'manual' });
  assert.equal(other.headers.get('location'), 'http://example.com/x');
});

test('CSP is dropped on HTML and kept elsewhere', async () => {
  const page = await fetch(`${base}/page`);
  assert.equal(page.headers.get('content-security-policy'), null);
  assert.equal(page.headers.get('content-security-policy-report-only'), null);

  const json = await fetch(`${base}/api.json`);
  assert.equal(json.headers.get('content-security-policy'), "default-src 'self'");
});

test('Set-Cookie loses Secure and SameSite=None, prefixed cookies stay', async () => {
  const res = await fetch(`${base}/page`);
  assert.deepEqual(res.headers.getSetCookie(), [
    'sid=1; Path=/; HttpOnly; SameSite=Lax',
    'theme=dark; Path=/',
    '__Host-id=2; Path=/; Secure; SameSite=None',
  ]);
});

test('websocket upgrade is tunneled', async () => {
  const socket = net.connect(new URL(base).port, '127.0.0.1');
  socket.write('GET /ws HTTP/1.1\r\nHost: localhost\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n');

  const reply = await new Promise((resolve) => {
    let data = '';
    socket.on('data', (chunk) => {
      data += chunk;
      if (data.endsWith('\r\n\r\n')) socket.write('ping');
      if (data.endsWith('ping')) resolve(data);
    });
  });

  socket.destroy();
  assert.match(reply, /^HTTP\/1.1 101/);
});

test('foreign Host gets 403 and its upgrade is closed', async () => {
  const { port } = new URL(base);
  const status = await new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port, path: '/page', headers: { host: 'rebind.example:4400' } }, (res) => {
      res.resume();
      resolve(res.statusCode);
    }).on('error', reject);
  });
  assert.equal(status, 403);

  const socket = net.connect(port, '127.0.0.1');
  socket.write('GET /ws HTTP/1.1\r\nHost: rebind.example\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n');
  let data = '';
  socket.on('data', (chunk) => (data += chunk));
  await new Promise((resolve) => socket.on('close', resolve));
  assert.equal(data, '');
});

test('upstream down gives 502', async () => {
  const closed = http.createServer();
  const target = await listen(closed);
  closed.close();

  const down = createProxy({ target, specs: os.tmpdir() });
  const res = await fetch(`${await listen(down)}/page`);
  down.closeAllConnections();
  down.close();

  assert.equal(res.status, 502);
  assert.match(await res.text(), /upstream error/);
});

test('target with a path is refused', () => {
  assert.throws(() => createProxy({ target: 'http://localhost:1/app', specs: '.' }), /must not have a path/);
});

test('own files: the bar modules, screen list, screen; nothing else from src/, no path traversal', async () => {
  for (const name of ['bar.js', 'match.js', 'motion.js', 'onboarding.js', 'states.js']) {
    const res = await fetch(`${base}/__demotime/${name}`);
    assert.equal(res.status, 200, name);
    assert.equal(res.headers.get('content-type'), 'text/javascript', name);
    assert.match(await res.text(), /^\s*(import|export) /m, name);
  }
  for (const name of ['proxy.js', 'cli.js', 'package.json', 'test/proxy.test.js']) {
    assert.equal((await fetch(`${base}/__demotime/${name}`)).status, 404, name);
  }
  assert.deepEqual(await (await fetch(`${base}/__demotime/screens.json`)).json(), ['login']);
  assert.deepEqual(await (await fetch(`${base}/__demotime/screens/login.json`)).json(), { screen: 'login' });
  assert.equal((await fetch(`${base}/__demotime/screens/..%2fpackage.json`)).status, 404);
});

test('a CSP in a <meta> tag: the bar loads and runs, the page keeps its other tags', async (t) => {
  const app = await strictApp(t);
  const html = await (await fetch(`${app}/csp`)).text();
  assert.ok(html.includes('<meta charset="utf-8">'));
  assert.ok(html.includes('<meta name="description" content="A page with a Content-Security-Policy">'));

  const browser = await chromium.launch({ channel: 'chrome' });
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.goto(`${app}/csp`);
  await page.locator('demotime-bar .pill').click({ timeout: 5000 });
  await page.locator('demotime-bar .summary', { hasText: '1 inspectable' }).waitFor({ timeout: 5000 });
  assert.equal(await page.locator('demotime-bar').evaluate((el) => getComputedStyle(el).position), 'fixed');
  assert.equal(await page.evaluate(() => window.pageScript), true);
});

test('POST with an Origin check: a form of the proxied page passes, a foreign origin does not', async (t) => {
  const app = await strictApp(t);
  const post = (origin) => fetch(`${app}/origin`, { method: 'POST', headers: { origin }, body: 'amount=3' });

  const own = await post(app);
  assert.equal(own.status, 200);
  assert.equal(await own.text(), 'saved amount=3');

  // The proxy must not make a request of another site look like one of the app.
  for (const origin of ['http://evil.example', 'null', `${app}.evil.example`, app.replace('http:', 'https:')]) {
    assert.equal((await post(origin)).status, 403, origin);
  }
});

// The shared fixture app (see fixture-server.js) behind its own proxy, with a spec for /csp.
async function strictApp(t) {
  const specs = await mkdtemp(path.join(os.tmpdir(), 'demotime-'));
  await mkdir(path.join(specs, 'screens'));
  await writeFile(
    path.join(specs, 'screens', 'csp.json'),
    JSON.stringify({ screen: 'csp', match: '/csp', annotations: { save: { selector: '#save', does: 'Saves the order.' } } }),
  );

  const app = fixtureUpstream();
  const own = createProxy({ target: await listen(app), specs });
  t.after(() => {
    for (const server of [own, app]) {
      server.closeAllConnections();
      server.close();
    }
  });
  return listen(own);
}

function fixture(req, res) {
  received = { acceptEncoding: req.headers['accept-encoding'] };
  const origin = `http://${req.headers.host}`;

  switch (req.url) {
    case '/page':
      res.setHeader('content-security-policy', "script-src 'none'");
      res.setHeader('content-security-policy-report-only', "script-src 'none'");
      res.setHeader('set-cookie', [
        'sid=1; Path=/; Secure; HttpOnly; SameSite=None',
        'theme=dark; Path=/',
        '__Host-id=2; Path=/; Secure; SameSite=None',
      ]);
      return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(PAGE);

    case '/fragment':
      return res.writeHead(200, { 'content-type': 'text/html' }).end('<p>hi</p>');

    case '/gzip':
      // Send gzip even though the proxy did not ask for it, as some servers do.
      return res.writeHead(200, { 'content-type': 'text/html', 'content-encoding': 'gzip' }).end(zlib.gzipSync(PAGE));

    case '/api.json':
      res.setHeader('content-security-policy', "default-src 'self'");
      return res.writeHead(200, { 'content-type': 'application/json' }).end(JSON_BYTES);

    case '/rpc': {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        res.writeHead(200, { 'content-type': 'text/xml' });
        res.end(`<?xml version="1.0"?><reply><cmd>${Buffer.concat(chunks)}</cmd></reply>`);
      });
      return;
    }

    case '/redirect':
      return res.writeHead(302, { location: `${origin}/page?a=1#top` }).end();

    case '/redirect-away':
      return res.writeHead(302, { location: 'http://example.com/x' }).end();

    default:
      res.writeHead(404).end();
  }
}

test('the demo option must name the target: another URL or a bare flag refuses to start', () => {
  const specs = os.tmpdir();
  assert.throws(() => createProxy({ target: 'http://localhost:8001', specs, demo: 'http://localhost:8004' }), /--demo must be the same URL as --target/);
  assert.throws(() => createProxy({ target: 'http://localhost:8001', specs, demo: '' }), /--demo must be the same URL as --target/);
  assert.throws(() => createProxy({ target: 'http://localhost:8001', specs, demo: 'localhost:8001' }), /--demo must be the same URL as --target/);
  createProxy({ target: 'http://localhost:8004', specs, demo: 'http://localhost:8004/' });
});

test('config.json: demo is false by default and true with the demo option', async () => {
  assert.deepEqual(await (await fetch(`${base}/__demotime/config.json`)).json(), { demo: false, iconOnly: false });
  const demoProxy = createProxy({ target: base, specs: os.tmpdir(), demo: base });
  const demoBase = await listen(demoProxy);
  try {
    const res = await fetch(`${demoBase}/__demotime/config.json`);
    assert.equal(res.headers.get('content-type'), 'application/json');
    assert.deepEqual(await res.json(), { demo: true, iconOnly: false });
  } finally {
    demoProxy.close();
  }
});

test('config.json: iconOnly is true with the iconOnly option', async () => {
  const iconProxy = createProxy({ target: base, specs: os.tmpdir(), iconOnly: true });
  const iconBase = await listen(iconProxy);
  try {
    assert.deepEqual(await (await fetch(`${iconBase}/__demotime/config.json`)).json(), { demo: false, iconOnly: true });
  } finally {
    iconProxy.close();
  }
});
