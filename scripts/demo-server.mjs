import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
};

export function createDemoServer({ root = process.cwd() } = {}) {
  const projectRoot = resolve(root);

  return createServer(async (req, res) => {
    const requestPath = req.url?.split('?')[0] ?? '/';

    // Keep the browser URL aligned with the demo directory so relative
    // references in demo/index.html resolve to /demo/* rather than /*.
    if (requestPath === '/') {
      res.writeHead(302, { location: '/demo/' });
      res.end();
      return;
    }

    const path = requestPath === '/demo/' ? '/demo/index.html' : requestPath;
    const file = resolve(projectRoot, `.${path}`);
    const relativePath = relative(projectRoot, file);

    if (relativePath.startsWith('..') || isAbsolute(relativePath)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    try {
      const body = await readFile(file);
      res.writeHead(200, {
        'content-type': types[extname(file)] ?? 'application/octet-stream',
      });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end('Not found');
    }
  });
}

const isDirect = process.argv[1]
  && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirect) {
  const port = Number.parseInt(process.env.SOLIS_DEMO_PORT ?? '4173', 10);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new RangeError('SOLIS_DEMO_PORT must be an integer from 0 to 65535.');
  }

  const server = createDemoServer();
  server.listen(port, () => {
    const address = server.address();
    const actualPort = typeof address === 'object' && address ? address.port : port;
    console.log(`Solis demo: http://localhost:${actualPort}`);
  });
}
