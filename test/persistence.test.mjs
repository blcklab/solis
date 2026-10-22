import test from 'node:test';
import assert from 'node:assert/strict';
import { decodePreferences, encodePreferences, safeRead, safeWrite } from '../dist/persistence/index.js';

test('persistence format is versioned and round trips mode and intensity independently', () => {
  for (const mode of ['auto', 'system', 'light', 'dark']) {
    const decoded = decodePreferences(encodePreferences(mode, 0.37));
    assert.deepEqual(decoded, { version: 1, mode, intensityPreference: 0.37 });
  }
  assert.deepEqual(decodePreferences(encodePreferences('auto', null)), { version: 1, mode: 'auto', intensityPreference: null });
});

test('malformed persisted preferences are ignored', () => {
  assert.equal(decodePreferences(null), null);
  assert.equal(decodePreferences('{'), null);
  assert.equal(decodePreferences(JSON.stringify({ version: 2, mode: 'auto', intensityPreference: null })), null);
  assert.equal(decodePreferences(JSON.stringify({ version: 1, mode: 'sepia', intensityPreference: null })), null);
  assert.equal(decodePreferences(JSON.stringify({ version: 1, mode: 'auto', intensityPreference: 2 })), null);
  assert.equal(decodePreferences(JSON.stringify({ version: 1, mode: 'auto', intensityPreference: '50' })), null);
});

test('storage access failures are non-fatal', () => {
  const broken = {
    get() { throw new Error('denied'); },
    set() { throw new Error('denied'); },
    remove() { throw new Error('denied'); },
  };
  assert.equal(safeRead(broken, 'x'), null);
  assert.doesNotThrow(() => safeWrite(broken, 'x', '{}'));
});
