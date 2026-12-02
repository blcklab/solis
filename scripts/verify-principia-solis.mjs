import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = path => readFile(join(root, path), 'utf8');
const manifest = JSON.parse(await read('.principia/playground.json'));
let count = 0;
for (const plugin of manifest.plugins) {
  assert.equal(plugin.asset.version, '0.2.0');
  assert.equal(plugin.asset.path, 'dist/core/index.js');
  for (const example of plugin.examples) {
    const folder = `${plugin.examplesRoot}/${example.id}`;
    const html = await read(`${folder}/index.html`);
    const runner = await read(`${folder}/main.js`);
    await read(`${folder}/style.css`);
    JSON.parse(await read(`${folder}/example.json`));
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
    assert.equal(new Set(ids).size, ids.length, `${folder}: duplicate IDs`);
    for (const id of ids) assert.match(id, /^solis-/);
    for (const [, name] of runner.matchAll(/(?:element|listen)\('([^']+)'/g)) {
      assert.ok(ids.includes(`solis-${name}`), `${folder}: missing solis-${name}`);
    }
    const syntax = spawnSync(process.execPath, ['--input-type=module', '--check'], {
      input: runner, encoding: 'utf8',
    });
    assert.equal(syntax.status, 0, syntax.stderr);
    console.log(`PASS ${folder}`);
    count++;
  }
}
assert.equal(count, 6);

if (process.argv[2]) {
  const packages = resolve(process.argv[2]);
  for (const [name, version] of [['solis', '0.2.0'], ['helios', '1.1.6']]) {
    const pkg = JSON.parse(await readFile(join(packages, name, 'package.json'), 'utf8'));
    assert.equal(pkg.version, version);
  }
  const core = await import(pathToFileURL(join(packages, 'solis/dist/core/index.js')).href);
  const helios = await import(pathToFileURL(join(packages, 'helios/dist/index.js')).href);
  const solar = await import(pathToFileURL(join(packages, 'solis/dist/solar/index.js')).href);
  const provider = { getDay(date) {
    const sunrise = new Date(date);
    const sunset = new Date(date);
    sunrise.setHours(6, 0, 0, 0);
    sunset.setHours(18, 0, 0, 0);
    return { status: 'normal', sunrise, sunset, source: 'test-scenario' };
  } };
  const base = {
    mode: 'auto', fallback: 'dark', systemDark: false,
    location: { latitude: 0, longitude: 0 }, solarProvider: provider,
  };
  for (const [hour, minute, phase] of [[5,45,'dawn'],[12,0,'day'],[18,15,'dusk'],[22,0,'night']]) {
    const state = core.resolveLighting({ ...base, now: new Date(2026,5,21,hour,minute) });
    assert.equal(state.phase, phase);
    assert.ok(state.intensity >= 0 && state.intensity <= 1);
  }
  const now = new Date(2026,5,21,12);
  assert.equal(core.resolveLighting({ ...base, now, intensityPreference: core.percentToUnit(65) }).intensity, .65);
  assert.equal(core.resolveLighting({ ...base, now, location: null }).resolved, 'dark');
  assert.equal(core.nextLightingMode('system'), 'light');
  assert.equal(core.previousLightingMode('system'), 'auto');
  assert.equal(typeof core.detectPolarStatus, 'function');
  const location = { latitude: 14.5995, longitude: 120.9842 };
  const times = helios.getTimes({ date: now, lat: location.latitude, lng: location.longitude });
  assert.ok(times.sunrise && times.sunset);
  const day = solar.createHeliosSolarProvider().getDay(now, location);
  assert.equal(day.status, 'normal');
  console.log('PASS published Solis and Helios API checks');
} else {
  console.log('Static checks only; supply the @blcklab installation directory for package tests.');
}
