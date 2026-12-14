// Gives the tests the app as an HTTP server, as ../node/server.js does. For work by hand, use `npm run sandbox:react`.
import http from 'node:http';
import { createServer } from 'vite';

export async function createApp() {
  const vite = await createServer({ root: import.meta.dirname, appType: 'spa', server: { middlewareMode: true, hmr: false } });

  return http.createServer(vite.middlewares).on('close', () => vite.close());
}
