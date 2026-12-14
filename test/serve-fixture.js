// Try the bar by hand on the test pages: node test/serve-fixture.js [port] [--demo]
// Then open http://localhost:<port>/demo (Inspect), /tour (Onboarding), /states (States) or /wiz/one (a tour across pages).
// With --demo the proxy runs in demo mode: a guided tour lets you send the wizard's form.
import { createProxy } from '../src/proxy.js';
import { fixtureUpstream } from './fixture-server.js';

const FIXTURE = new URL('./fixture/', import.meta.url);
const args = process.argv.slice(2);
const port = Number(args.find((a) => /^\d+$/.test(a)) ?? 4401);
const demo = args.includes('--demo');

const upstream = fixtureUpstream();
upstream.listen(0, '127.0.0.1', () => {
  const target = `http://127.0.0.1:${upstream.address().port}`;
  createProxy({ target, specs: FIXTURE.pathname, demo: demo ? target : undefined }).listen(port, '127.0.0.1', () => {
    console.log(`fixture${demo ? ' (demo)' : ''}: http://localhost:${port}/demo, /tour, /states and /wiz/one`);
  });
});
