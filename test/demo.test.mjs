import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('demo proves trigger-agnostic controls plus intensity, location, and live time simulation', async () => {
  const [html, js] = await Promise.all([
    readFile(new URL('../demo/index.html', import.meta.url), 'utf8'),
    readFile(new URL('../demo/main.js', import.meta.url), 'utf8'),
  ]);

  for (const mode of ['system', 'light', 'dark', 'auto']) {
    assert.match(html, new RegExp(`data-mode="${mode}"`));
  }

  assert.match(html, /id="cycle-mode"/);
  assert.match(html, /id="cycle-mode-icon"/);
  assert.match(html, /id="mode-select"/);
  assert.match(html, /One icon · cycle/);
  assert.match(html, /Four icons · direct selection/);

  assert.match(html, /aria-pressed="false"/);
  assert.match(html, /id="intensity"[^>]*type="range"[^>]*min="0"[^>]*max="100"/);
  assert.match(html, /Reset to automatic/);
  assert.match(html, /id="latitude"[^>]*value="14\.5995"/);
  assert.match(html, /id="longitude"[^>]*value="120\.9842"/);
  assert.match(html, /id="simulation-date"[^>]*type="date"/);
  assert.match(html, /id="time-slider"[^>]*type="range"[^>]*min="0"[^>]*max="1439"[^>]*step="1"/);
  assert.match(html, /id="time-value"[^>]*for="time-slider"/);
  assert.match(html, /\.\.\/node_modules\/@blcklab\/helios\/dist\/index\.js/);
  assert.doesNotMatch(html, /cdn\.jsdelivr\.net/);

  assert.match(js, /autoIconSvg/);
  assert.match(js, /lighting\.cycleMode\(\)/);
  assert.match(js, /modeSelect\.addEventListener\('change'/);
  assert.match(js, /lighting\.setMode\(modeSelect\.value\)/);
  assert.match(js, /location:\s*DEMO_LOCATION/);
  assert.match(js, /storage:\s*false/);
  assert.match(js, /timeSlider\.addEventListener\('input', useSimulatorValue\)/);
  assert.match(js, /lighting\.refresh\(\)/);
  assert.doesNotMatch(js, /geolocation|getCurrentPosition/);
});
