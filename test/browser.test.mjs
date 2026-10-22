import test from 'node:test';
import assert from 'node:assert/strict';
import { createLighting } from '../dist/browser/index.js';
import { encodePreferences } from '../dist/persistence/index.js';

class FakeStyle {
  props = new Map();
  colorScheme = '';
  setProperty(name, value) { this.props.set(name, value); }
}

class FakeTarget {
  attrs = new Map();
  style = new FakeStyle();
  setAttribute(name, value) { this.attrs.set(name, value); }
  removeAttribute(name) { this.attrs.delete(name); }
  getAttribute(name) { return this.attrs.get(name) ?? null; }
}

class MemoryStorage {
  values = new Map();
  get(key) { return this.values.get(key) ?? null; }
  set(key, value) { this.values.set(key, value); }
  remove(key) { this.values.delete(key); }
}

function createFakeEnvironment({ dark = false, timezone = 'UTC', storage = new MemoryStorage() } = {}) {
  let systemDark = dark;
  let zone = timezone;
  let timerId = 0;
  const target = new FakeTarget();
  const systemListeners = new Set();
  const lifecycleListeners = new Set();
  const storageListeners = new Set();
  const timers = new Map();
  const env = {
    systemDark: () => systemDark,
    onSystemDarkChange(listener) { systemListeners.add(listener); return () => systemListeners.delete(listener); },
    onLifecycleChange(listener) { lifecycleListeners.add(listener); return () => lifecycleListeners.delete(listener); },
    onStorageChange(listener) { storageListeners.add(listener); return () => storageListeners.delete(listener); },
    storage: () => storage,
    documentElement: () => target,
    timezone: () => zone,
    setTimeout(callback, delay) { const id = ++timerId; timers.set(id, { callback, delay }); return id; },
    clearTimeout(id) { timers.delete(id); },
  };
  return {
    env, target, storage, timers, systemListeners, lifecycleListeners, storageListeners,
    setDark(value) { systemDark = value; for (const listener of [...systemListeners]) listener(value); },
    lifecycle() { for (const listener of [...lifecycleListeners]) listener(); },
    storageEvent(key, value) { for (const listener of [...storageListeners]) listener(key, value); },
    setTimezone(value) { zone = value; },
  };
}

function solarDay(date) {
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth();
  const d = date.getUTCDate();
  return {
    status: 'normal',
    sunrise: new Date(Date.UTC(y, m, d, 6)),
    sunset: new Date(Date.UTC(y, m, d, 18)),
    source: 'test',
  };
}

const solar = { getDay: solarDay };
const location = { latitude: 14.5995, longitude: 120.9842 };

test('start is idempotent and destroy removes listeners and timers', () => {
  const f = createFakeEnvironment();
  const controller = createLighting({ environment: f.env, solarProvider: solar });
  controller.start();
  controller.start();
  assert.equal(f.systemListeners.size, 1);
  assert.equal(f.lifecycleListeners.size, 1);
  assert.equal(f.storageListeners.size, 1);
  assert.equal(f.timers.size, 1);

  controller.destroy();
  assert.equal(f.systemListeners.size, 0);
  assert.equal(f.lifecycleListeners.size, 0);
  assert.equal(f.storageListeners.size, 0);
  assert.equal(f.timers.size, 0);
  assert.throws(() => controller.start(), /destroyed/);
});


test('cycleMode supports a one-trigger UI without coupling the controller to icons or gestures', () => {
  const f = createFakeEnvironment();
  const controller = createLighting({ mode: 'system', storage: 'local', environment: f.env, solarProvider: solar }).start();

  assert.equal(controller.cycleMode(), 'light');
  assert.equal(controller.state.mode, 'light');
  assert.equal(controller.cycleMode(), 'dark');
  assert.equal(controller.cycleMode(), 'auto');
  assert.equal(controller.cycleMode(), 'system');

  assert.equal(controller.cycleMode(['light', 'dark']), 'light');
  assert.equal(controller.cycleMode(['light', 'dark']), 'dark');
  assert.match(f.storage.get('@blcklab/solis:preferences') ?? '', /"mode":"dark"/);
  controller.destroy();
});

test('system mode responds to operating-system preference changes', () => {
  const f = createFakeEnvironment({ dark: false });
  const controller = createLighting({ mode: 'system', environment: f.env, solarProvider: solar }).start();
  assert.equal(controller.state.resolved, 'light');
  f.setDark(true);
  assert.equal(controller.state.resolved, 'dark');
  assert.equal(f.target.getAttribute('data-theme'), 'dark');
  controller.destroy();
});

test('DOM adapter publishes mode, resolved theme, phase, intensity variables, and color-scheme', () => {
  let now = new Date('2026-06-21T12:00:00.000Z');
  const f = createFakeEnvironment();
  const controller = createLighting({
    mode: 'auto', location, environment: f.env, solarProvider: solar, clock: { now: () => new Date(now) },
  }).start();
  assert.equal(f.target.getAttribute('data-lighting'), 'auto');
  assert.equal(f.target.getAttribute('data-theme'), 'light');
  assert.equal(f.target.getAttribute('data-lighting-phase'), 'day');
  assert.equal(f.target.style.colorScheme, 'light');
  assert.ok(Number(f.target.style.props.get('--solis-intensity')) > 0.9);
  assert.ok(Number(f.target.style.props.get('--solis-intensity-percent')) >= 90);

  now = new Date('2026-06-21T23:00:00.000Z');
  f.lifecycle();
  assert.equal(f.target.getAttribute('data-theme'), 'dark');
  assert.equal(f.target.getAttribute('data-lighting-phase'), 'night');
  controller.destroy();
});

test('DOM contract can be renamed to avoid host attribute conflicts', () => {
  const f = createFakeEnvironment();
  const controller = createLighting({
    mode: 'dark', environment: f.env, solarProvider: solar,
    dom: {
      modeAttribute: 'data-app-lighting', themeAttribute: 'data-app-theme', phaseAttribute: 'data-app-phase',
      intensityVariable: '--app-light', intensityPercentVariable: '--app-light-percent', setColorScheme: false,
    },
  }).start();
  assert.equal(f.target.getAttribute('data-app-lighting'), 'dark');
  assert.equal(f.target.getAttribute('data-app-theme'), 'dark');
  assert.equal(f.target.getAttribute('data-theme'), null);
  assert.equal(f.target.style.props.get('--app-light'), '0.25');
  assert.equal(f.target.style.colorScheme, '');
  controller.destroy();
});

test('intensity setter clamps percentage and reset returns to automatic schedule', () => {
  const f = createFakeEnvironment();
  const controller = createLighting({ mode: 'light', environment: f.env, solarProvider: solar, storage: 'local' }).start();
  controller.setIntensity(145);
  assert.equal(controller.state.intensityPreference, 1);
  assert.equal(controller.state.intensity, 1);
  controller.setIntensity(-10);
  assert.equal(controller.state.intensityPreference, 0);
  assert.throws(() => controller.setIntensity(Number.NaN), /finite/);
  controller.resetIntensity();
  assert.equal(controller.state.intensityPreference, null);
  assert.equal(controller.state.intensity, controller.state.automaticIntensity);
  controller.destroy();
});

test('preferences restore independently of construction defaults', () => {
  const storage = new MemoryStorage();
  storage.set('@blcklab/solis:preferences', encodePreferences('dark', 0.41));
  const f = createFakeEnvironment({ storage });
  const controller = createLighting({ mode: 'light', intensity: 90, storage: 'local', environment: f.env, solarProvider: solar });
  assert.equal(controller.state.mode, 'dark');
  assert.equal(controller.state.intensityPreference, 0.41);
  assert.equal(controller.state.intensity, 0.41);
});

test('cross-tab persistence updates mode and intensity without location leakage', () => {
  const f = createFakeEnvironment();
  const controller = createLighting({ mode: 'light', location, storage: 'local', environment: f.env, solarProvider: solar }).start();
  f.storageEvent('@blcklab/solis:preferences', encodePreferences('dark', 0.33));
  assert.equal(controller.state.mode, 'dark');
  assert.equal(controller.state.intensityPreference, 0.33);
  assert.deepEqual(controller.state.location, location);
  assert.doesNotMatch(f.storage.get('@blcklab/solis:preferences') ?? '', /latitude|longitude/);
  controller.destroy();
});

test('storage failures do not break controller state changes', () => {
  const broken = { get() { throw new Error('denied'); }, set() { throw new Error('denied'); }, remove() {} };
  const f = createFakeEnvironment({ storage: broken });
  const controller = createLighting({ storage: 'local', environment: f.env, solarProvider: solar }).start();
  assert.doesNotThrow(() => controller.setMode('dark'));
  assert.equal(controller.state.resolved, 'dark');
  controller.destroy();
});

test('auto refreshes after lifecycle/time changes and schedules the next meaningful boundary', () => {
  let now = new Date('2026-06-21T05:00:00.000Z');
  const f = createFakeEnvironment();
  const controller = createLighting({
    mode: 'auto', location, transitionMinutes: 30, environment: f.env, solarProvider: solar,
    clock: { now: () => new Date(now) },
  }).start();
  assert.equal(controller.state.phase, 'night');
  assert.equal(controller.state.nextChange?.toISOString(), '2026-06-21T05:30:00.000Z');
  assert.equal(f.timers.size, 1);
  const scheduled = [...f.timers.values()][0];
  assert.ok(scheduled.delay >= 30 * 60_000 && scheduled.delay < 31 * 60_000);

  now = new Date('2026-06-21T06:01:00.000Z');
  f.lifecycle();
  assert.equal(controller.state.phase, 'day');
  assert.equal(controller.state.resolved, 'light');
  controller.destroy();
});

test('location updates validate coordinates and are not persisted', () => {
  const f = createFakeEnvironment();
  const controller = createLighting({ mode: 'auto', storage: 'local', environment: f.env, solarProvider: solar });
  assert.equal(controller.state.location, null);
  assert.throws(() => controller.setLocation({ latitude: 91, longitude: 0 }), /Invalid/);
  controller.setLocation(location);
  assert.deepEqual(controller.state.location, location);
  assert.equal(f.storage.get('@blcklab/solis:preferences'), null);
});

test('subscriptions emit only meaningful state changes', () => {
  const f = createFakeEnvironment();
  const controller = createLighting({ mode: 'light', environment: f.env, solarProvider: solar }).start();
  let calls = 0;
  const off = controller.subscribe(() => { calls += 1; });
  controller.refresh();
  controller.setMode('light');
  assert.equal(calls, 0);
  controller.setMode('dark');
  assert.equal(calls, 1);
  off();
  controller.setMode('light');
  assert.equal(calls, 1);
  controller.destroy();
});

test('timezone changes are observed on lifecycle refresh without duplicate state notifications', () => {
  const f = createFakeEnvironment({ timezone: 'UTC' });
  const controller = createLighting({ mode: 'light', environment: f.env, solarProvider: solar }).start();
  let calls = 0;
  controller.subscribe(() => { calls += 1; });
  f.setTimezone('Asia/Manila');
  f.lifecycle();
  assert.equal(calls, 0);
  assert.equal(controller.state.resolved, 'light');
  controller.destroy();
});

test('auto intensity uses low-frequency ticks instead of second-level polling', () => {
  let now = new Date('2026-06-21T05:45:00.000Z');
  const f = createFakeEnvironment();
  const controller = createLighting({
    mode: 'auto', location, transitionMinutes: 30, environment: f.env, solarProvider: solar,
    clock: { now: () => new Date(now) },
  }).start();
  assert.equal(controller.state.phase, 'dawn');
  const dawnTimer = [...f.timers.values()][0];
  assert.ok(dawnTimer.delay >= 5 * 60_000 && dawnTimer.delay < 6 * 60_000);

  now = new Date('2026-06-21T12:00:00.000Z');
  f.lifecycle();
  const dayTimer = [...f.timers.values()][0];
  assert.ok(dayTimer.delay >= 30 * 60_000 && dayTimer.delay < 31 * 60_000);
  controller.destroy();
});

test('invalid injected clocks are rejected explicitly', () => {
  const f = createFakeEnvironment();
  assert.throws(() => createLighting({ environment: f.env, solarProvider: solar, clock: { now: () => new Date('invalid') } }), /valid Date/);
});
