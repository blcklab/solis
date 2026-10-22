import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));

test('next solar date uses local calendar arithmetic across DST boundaries', () => {
  const script = `
    const { resolveLighting } = await import('./dist/core/index.js');
    const calls = [];
    const now = new Date(2026, 2, 8, 1, 30, 0);
    resolveLighting({
      now,
      mode: 'auto', fallback: 'system', systemDark: false,
      location: { latitude: 40.7128, longitude: -74.006 },
      solarProvider: { getDay(date) {
        calls.push({ day: date.getDate(), hour: date.getHours(), offset: date.getTimezoneOffset() });
        return { status: 'unavailable', sunrise: null, sunset: null, source: 'test' };
      } },
    });
    process.stdout.write(JSON.stringify(calls));
  `;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
    cwd: root,
    env: { ...process.env, TZ: 'America/New_York' },
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  const calls = JSON.parse(result.stdout);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].day, 8);
  assert.equal(calls[1].day, 9);
  assert.equal(calls[1].hour, 12);
  assert.notEqual(calls[0].offset, calls[1].offset);
});
