import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import zlib from 'node:zlib';
import { readdir, readFile } from 'node:fs/promises';

// The bar is an ES module. It imports match.js, motion.js, onboarding.js and states.js from the same folder.
const BAR_TAG = '<script type="module" src="/__demotime/bar.js"></script>';
// The only files of src/ that the browser gets.
const OWN_FILES = new Map(['bar.js', 'match.js', 'motion.js', 'onboarding.js', 'states.js'].map((name) => [`/__demotime/${name}`, new URL(`./${name}`, import.meta.url)]));

// Only loopback names. Other names can be DNS rebinding from a hostile page in the same browser.
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;

const DECODERS = {
  gzip: zlib.gunzipSync,
  'x-gzip': zlib.gunzipSync,
  deflate: zlib.inflateSync,
  br: zlib.brotliDecompressSync,
};

// `demo`: the URL of the target app when it holds fictional data (demo mode), or nothing. The bar then lets a guided tour's person send a form.
// The URL must be the target. Thus a copied command with only a changed --target cannot open the guard on another stack.
// `iconOnly`: the bar shows its pill without the name.
export function createProxy({ target, specs, demo, iconOnly = false }) {
  const upstream = new URL(target);
  if (upstream.protocol !== 'http:') throw new Error(`--target must be an http:// URL, got ${target}`);
  if (upstream.pathname !== '/') throw new Error(`--target must not have a path, got ${target}`);
  if (demo !== undefined && !isSameStack(demo, upstream)) throw new Error(`--demo must be the same URL as --target, got --demo ${demo} --target ${target}`);

  // What the bar gets as config.json.
  const settings = { demo: demo !== undefined, iconOnly };

  // net and http want an IPv6 literal without brackets.
  upstream.address = upstream.hostname.replace(/^\[|\]$/g, '');

  const server = http.createServer((req, res) => {
    if (!LOCAL_HOST.test(req.headers.host ?? '')) return send(res, 403, 'text/plain', 'demotime: bad host\n');
    if (req.url.startsWith('/__demotime/')) return serveOwn(req, res, specs, settings);
    forward(req, res, upstream);
  });

  server.on('upgrade', (req, socket, head) => {
    if (!LOCAL_HOST.test(req.headers.host ?? '')) return socket.destroy();
    tunnel(req, socket, head, upstream);
  });

  return server;
}

function forward(req, res, upstream) {
  const headers = { ...req.headers, host: upstream.host };
  // An uncompressed response lets us edit HTML; upstream is local, so the size cost is small.
  delete headers['accept-encoding'];
  // The target app compares Origin with its own address (CSRF check). Only the proxy's own origin changes:
  // a request from another site keeps its origin, so the app can still refuse it.
  if (headers.origin === `http://${req.headers.host}`) headers.origin = upstream.origin;

  const upReq = http.request(
    { hostname: upstream.address, port: upstream.port, method: req.method, path: req.url, headers },
    (upRes) => {
      upRes.on('error', (err) => res.destroy(err));
      const out = fixHeaders(upRes.headers, upstream, req);

      if (shouldInject(req, upRes)) return injectBar(upRes, res, out);

      res.writeHead(upRes.statusCode, upRes.statusMessage, out);
      upRes.pipe(res);
    },
  );

  upReq.on('error', (err) => fail(res, err));
  req.on('error', () => upReq.destroy());
  // Stop the upstream stream (SSE, long poll) when the browser goes away.
  res.on('close', () => res.writableFinished || upReq.destroy());
  req.pipe(upReq);
}

function fixHeaders(headers, upstream, req) {
  const out = { ...headers };

  const location = URL.parse(out.location ?? '');
  if (location?.origin === upstream.origin) {
    out.location = `http://${req.headers.host}${location.pathname}${location.search}${location.hash}`;
  }

  if (out['set-cookie']) out['set-cookie'] = out['set-cookie'].map(fixCookie);
  return out;
}

// The browser talks plain http to the proxy, so it drops Secure cookies and SameSite=None cookies without Secure.
function fixCookie(cookie) {
  // Browsers reject __Host- and __Secure- cookies without Secure, so a change can only break them.
  if (/^__(host|secure)-/i.test(cookie)) return cookie;

  return cookie.replace(/;\s*secure\s*(?=;|$)/gi, '').replace(/;\s*samesite\s*=\s*none\s*(?=;|$)/gi, '; SameSite=Lax');
}

function shouldInject(req, upRes) {
  const isHtml = /text\/html/i.test(upRes.headers['content-type'] ?? '');
  const hasBody = req.method !== 'HEAD' && upRes.statusCode !== 204 && upRes.statusCode !== 304;
  // Only top-level pages get the bar. In XHR fragments and iframes the bar loads a second time.
  const dest = req.headers['sec-fetch-dest'];
  return isHtml && hasBody && (!dest || dest === 'document');
}

// shortcut: buffers the full page, thus streamed HTML shows only at the end; search each chunk for </body> if a target app streams HTML.
function injectBar(upRes, res, headers) {
  const chunks = [];
  upRes.on('data', (chunk) => chunks.push(chunk));

  upRes.on('end', () => {
    const raw = Buffer.concat(chunks);
    const body = decode(raw, headers['content-encoding']);

    if (!body) {
      res.writeHead(upRes.statusCode, upRes.statusMessage, headers);
      return res.end(raw);
    }

    // latin1 maps each byte to one char and back, so non-ASCII bytes survive in any ASCII-compatible charset.
    const html = Buffer.from(addTag(dropMetaPolicy(body.toString('latin1'))), 'latin1');

    delete headers['content-encoding'];
    delete headers['transfer-encoding'];
    // A strict CSP can block the injected script. This proxy is a local demo tool, so drop the policy (dropMetaPolicy: the one in the page).
    delete headers['content-security-policy'];
    delete headers['content-security-policy-report-only'];
    headers['content-length'] = html.length;

    res.writeHead(upRes.statusCode, upRes.statusMessage, headers);
    res.end(html);
  });
}

function decode(raw, encoding = 'identity') {
  if (encoding === 'identity') return raw;

  try {
    return DECODERS[encoding]?.(raw);
  } catch {
    return undefined;
  }
}

// Without the <meta> tags that set a Content-Security-Policy. A quoted value can contain ">".
// shortcut: also changes such a tag in a script text or a comment; use an HTML parser if a target app has one there.
function dropMetaPolicy(html) {
  return html.replace(/<meta\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi, (tag) => (/\shttp-equiv\s*=\s*["']?\s*content-security-policy\b/i.test(tag) ? '' : tag));
}

function addTag(html) {
  const at = html.toLowerCase().lastIndexOf('</body>');
  return at < 0 ? html + BAR_TAG : html.slice(0, at) + BAR_TAG + html.slice(at);
}

function tunnel(req, socket, head, upstream) {
  const up = net.connect(upstream.port || 80, upstream.address, () => {
    const lines = [`${req.method} ${req.url} HTTP/1.1`];
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      const name = req.rawHeaders[i];
      lines.push(`${name}: ${name.toLowerCase() === 'host' ? upstream.host : req.rawHeaders[i + 1]}`);
    }

    up.write(`${lines.join('\r\n')}\r\n\r\n`);
    up.write(head);
    up.pipe(socket).pipe(up);
  });

  up.on('error', () => socket.destroy());
  socket.on('error', () => up.destroy());
}

function isSameStack(demo, upstream) {
  return URL.canParse(demo) && new URL(demo).origin === upstream.origin;
}

async function serveOwn(req, res, specs, settings) {
  const { pathname } = new URL(req.url, 'http://local');
  const screen = pathname.match(/^\/__demotime\/screens\/([\w-]+)\.json$/)?.[1];

  try {
    const file = OWN_FILES.get(pathname);
    if (file) return send(res, 200, 'text/javascript', await readFile(file));
    if (pathname === '/__demotime/config.json') return send(res, 200, 'application/json', JSON.stringify(settings));
    if (pathname === '/__demotime/screens.json') return send(res, 200, 'application/json', JSON.stringify(await listScreens(specs)));
    if (screen) return send(res, 200, 'application/json', await readFile(path.join(specs, 'screens', `${screen}.json`)));
    send(res, 404, 'text/plain', 'demotime: not found\n');
  } catch (err) {
    if (err.code === 'ENOENT') return send(res, 404, 'text/plain', 'demotime: not found\n');
    send(res, 500, 'text/plain', `demotime: ${err.message}\n`);
  }
}

// In order of file name, by code unit: the same order on each computer.
async function listScreens(specs) {
  const files = await readdir(path.join(specs, 'screens'));
  return files
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.slice(0, -'.json'.length))
    .sort();
}

function send(res, status, type, body) {
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(body);
}

function fail(res, err) {
  if (res.headersSent) return res.destroy(err);
  send(res, 502, 'text/plain', `demotime: upstream error: ${err.message}\n`);
}
