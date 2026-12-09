import { readFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize } from 'node:path';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

/**
 * Serves a build folder the way GitHub Pages does: the same files under every prefix (`/verteles/` and a PR
 * preview's `/verteles/pr-preview/pr-7/`), with a ten-minute browser cache. `close()` shuts the server for
 * real, which is how the tests go offline without relying on the browser's emulation.
 */
export async function servePages(root: string, prefixes: string[]) {
  const sorted = [...prefixes].sort((a, b) => b.length - a.length);
  const server: Server = createServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
    const prefix = sorted.find((candidate) => path.startsWith(candidate));
    const relative = prefix === undefined ? '' : path.slice(prefix.length);
    const file = normalize(relative === '' || relative.endsWith('/') ? `${relative}index.html` : relative);
    if (prefix === undefined || file.startsWith('..')) {
      response.writeHead(404).end('Not found');
      return;
    }
    readFile(join(root, file)).then(
      (body) => {
        response.writeHead(200, {
          'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
          'cache-control': 'max-age=600',
        });
        response.end(body);
      },
      () => response.writeHead(404).end('Not found'),
    );
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://localhost:${(server.address() as AddressInfo).port}`;
  return {
    origin,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}
