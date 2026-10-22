import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));

test('core and root package imports are SSR-safe with no browser globals', () => {
  const script = `
    delete globalThis.window;
    delete globalThis.document;
    delete globalThis.navigator;
    await import('./dist/core/index.js');
    const root = await import('./dist/index.js');
    const controller = root.createLighting({ mode: 'system' });
    controller.start();
    if (controller.state.mode !== 'system') process.exit(2);
    if (root.nextLightingMode('system') !== 'light') process.exit(3);
    if (controller.cycleMode() !== 'light') process.exit(4);
    controller.destroy();
  `;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout);
});
