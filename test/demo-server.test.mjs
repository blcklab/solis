import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createDemoServer } from '../scripts/demo-server.mjs';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));

function listen(server) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      server.off('error', reject);
      resolve();
    });
  });
}

function close(server) {
  return new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
}

test('demo server redirects root and serves demo assets plus built package', async (t) => {
  const server = createDemoServer({ root: projectRoot });
  await listen(server);
  t.after(() => close(server));

  const address = server.address();
  assert.equal(typeof address, 'object');
  assert.ok(address);
  const base = `http://127.0.0.1:${address.port}`;

  const root = await fetch(`${base}/`, { redirect: 'manual' });
  assert.equal(root.status, 302);
  assert.equal(root.headers.get('location'), '/demo/');

  const expected = [
    ['/demo/', 'text/html'],
    ['/demo/style.css', 'text/css'],
    ['/demo/main.js', 'text/javascript'],
    ['/dist/index.js', 'text/javascript'],
    ['/node_modules/@blcklab/helios/dist/index.js', 'text/javascript'],
  ];

  for (const [path, contentType] of expected) {
    const response = await fetch(`${base}${path}`);
    assert.equal(response.status, 200, `${path} should resolve`);
    assert.match(response.headers.get('content-type') ?? '', new RegExp(`^${contentType}`));
  }
});
