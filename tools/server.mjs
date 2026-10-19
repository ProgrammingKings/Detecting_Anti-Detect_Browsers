import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { ROOT, MODULES, isMain } from './shared.mjs';
import { inspect } from './validate.mjs';

export function makeServer({ detectorDir = resolve(ROOT, 'detectors') } = {}) {
  const pages = { '/': 'index.html', '/index.html': 'index.html', '/runner.js': 'runner.js', '/style.css': 'style.css' };
  const server = http.createServer(async (request, response) => {
    const send = (status, type, body) => {
      response.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
      response.end(body);
    };
    try {
      if (request.method !== 'GET') return send(405, 'text/plain', 'GET only');
      const path = new URL(request.url, 'http://localhost').pathname;
      if (path === '/health') return send(200, 'application/json', '{"ok":true}');
      if (path === '/meta.json') return send(200, 'application/json', JSON.stringify(await inspect(detectorDir)));
      const module = MODULES.find(m => path === `/detectors/${m.file}`);
      if (module) return send(200, 'text/javascript; charset=utf-8', await readFile(resolve(detectorDir, module.file)));
      if (Object.hasOwn(pages, path)) {
        const type = path.endsWith('.js') ? 'text/javascript' : path.endsWith('.css') ? 'text/css' : 'text/html';
        return send(200, `${type}; charset=utf-8`, await readFile(resolve(ROOT, 'web', pages[path])));
      }
      send(404, 'text/plain', 'Not found');
    } catch { send(500, 'text/plain', 'Unable to serve lab file; run npm run check.'); }
  });
  server.requestTimeout = 10000;
  return server;
}
if (isMain(import.meta.url)) {
  const host = process.env.LAB_HOST || '127.0.0.1';
  const port = Number(process.env.LAB_PORT || 8765);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid LAB_PORT');
  const server = makeServer();
  server.listen(port, host, () => {
    console.log(`Browser research lab: http://${host}:${port}/`);
    console.log('Local development only. No authentication or official scoring service.');
  });
}
