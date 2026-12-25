// The fixture pages as the app behind the proxy: /demo (Inspect), /tour (Onboarding), /states (States), /wiz/one, /wiz/two and
// /wiz/three (a tour across pages). POST /wiz/one is the wizard's form: with an amount it goes on to /wiz/two
// (303), without one the same page comes back with an error, as a server does. /csp has a strict policy in a <meta> tag.
// POST /origin accepts a form only from the app's own pages, by the Origin header, as a CSRF check does.
// Also listen(), the helper that all browser tests and proxy tests share.
import http from 'node:http';
import { readFile } from 'node:fs/promises';

const FIXTURE = new URL('./fixture/', import.meta.url);
const PAGES = { '/wiz/one': 'wiz-one.html', '/wiz/two': 'wiz-two.html', '/wiz/three': 'wiz-three.html', '/states': 'states.html', '/csp': 'csp.html' };

export function fixtureUpstream() {
  return http.createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://local');
    let error = '';

    if (req.method === 'POST' && pathname === '/wiz/one') {
      const form = new URLSearchParams(await bodyOf(req));
      if (form.get('amount')?.trim()) return res.writeHead(303, { location: '/wiz/two' }).end();
      error = '<p class="error" id="error">Type an amount.</p>';
    }

    if (req.method === 'POST' && pathname === '/origin') {
      const own = req.headers.origin === `http://${req.headers.host}`;
      return res.writeHead(own ? 200 : 403, { 'content-type': 'text/plain' }).end(own ? `saved ${await bodyOf(req)}` : 'bad origin');
    }

    const file = PAGES[pathname] ?? (pathname.startsWith('/tour') ? 'tour.html' : 'page.html');

    try {
      const html = (await readFile(new URL(file, FIXTURE), 'utf8')).replace('<!--error-->', error);
      res.writeHead(200, { 'content-type': 'text/html' }).end(html);
    } catch {
      res.writeHead(404, { 'content-type': 'text/plain' }).end('no such fixture page\n');
    }
  });
}

// Starts the server on a free port of loopback and gives its URL.
export function listen(server) {
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${server.address().port}`)));
}

async function bodyOf(req) {
  let body = '';
  for await (const chunk of req) body += chunk;
  return body;
}
