import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectPolarStatus,
  isLightingMode,
  LIGHTING_MODES,
  nextLightingMode,
  normalizeLightingModeOrder,
  previousLightingMode,
  futureSolarBoundary,
  normalizeIntensityPreference,
  normalizeSolarDay,
  phaseFor,
  resolveLighting,
} from '../dist/core/index.js';

const location = { latitude: 14.5995, longitude: 120.9842 };
const at = (iso) => new Date(iso);

function dayFor(date, status = 'normal') {
  if (status !== 'normal') return { status, sunrise: null, sunset: null, source: 'test' };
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

const solar = { getDay: (date) => dayFor(date) };

function resolve(overrides = {}) {
  return resolveLighting({
    now: at('2026-06-21T12:00:00.000Z'),
    mode: 'auto',
    fallback: 'system',
    systemDark: false,
    location,
    solarProvider: solar,
    intensityPreference: null,
    transitionMinutes: 30,
    ...overrides,
  });
}


test('mode helpers are UI-agnostic and cycle the built-in sequence deterministically', () => {
  assert.deepEqual([...LIGHTING_MODES], ['system', 'light', 'dark', 'auto']);
  assert.equal(nextLightingMode('system'), 'light');
  assert.equal(nextLightingMode('light'), 'dark');
  assert.equal(nextLightingMode('dark'), 'auto');
  assert.equal(nextLightingMode('auto'), 'system');
  assert.equal(previousLightingMode('system'), 'auto');
  assert.equal(previousLightingMode('auto'), 'dark');
  assert.equal(isLightingMode('auto'), true);
  assert.equal(isLightingMode('sepia'), false);
});

test('mode helpers support custom trigger sequences without imposing a UI', () => {
  const compact = ['light', 'dark', 'auto'];
  assert.deepEqual([...normalizeLightingModeOrder(compact)], compact);
  assert.equal(nextLightingMode('light', compact), 'dark');
  assert.equal(nextLightingMode('system', compact), 'light');
  assert.equal(previousLightingMode('system', compact), 'auto');
  assert.equal(nextLightingMode('auto', ['auto']), 'auto');

  assert.throws(() => normalizeLightingModeOrder([]), /at least one mode/);
  assert.throws(() => normalizeLightingModeOrder(['light', 'light']), /duplicate/);
  assert.throws(() => normalizeLightingModeOrder(['light', 'sepia']), /Invalid lighting mode/);
});

test('light, dark, and system modes resolve independently from requested mode', () => {
  assert.equal(resolve({ mode: 'light', systemDark: true }).resolved, 'light');
  assert.equal(resolve({ mode: 'dark', systemDark: false }).resolved, 'dark');
  assert.equal(resolve({ mode: 'system', systemDark: true }).resolved, 'dark');
  assert.equal(resolve({ mode: 'system', systemDark: false }).resolved, 'light');
});

test('auto resolves solar phases and keeps mode separate from resolved theme', () => {
  const dawn = resolve({ now: at('2026-06-21T05:45:00.000Z') });
  assert.equal(dawn.mode, 'auto');
  assert.equal(dawn.phase, 'dawn');
  assert.equal(dawn.resolved, 'light');

  const day = resolve({ now: at('2026-06-21T12:00:00.000Z') });
  assert.equal(day.phase, 'day');
  assert.equal(day.resolved, 'light');

  const dusk = resolve({ now: at('2026-06-21T18:15:00.000Z') });
  assert.equal(dusk.phase, 'dusk');
  assert.equal(dusk.resolved, 'dark');

  const night = resolve({ now: at('2026-06-21T23:00:00.000Z') });
  assert.equal(night.phase, 'night');
  assert.equal(night.resolved, 'dark');
});

test('transition offsets are configurable and next changes are deterministic', () => {
  const withTwilight = resolve({ now: at('2026-06-21T05:00:00.000Z'), transitionMinutes: 30 });
  assert.equal(withTwilight.nextChange?.toISOString(), '2026-06-21T05:30:00.000Z');
  assert.equal(phaseFor(at('2026-06-21T05:45:00.000Z'), dayFor(at('2026-06-21')), 30), 'dawn');
  assert.equal(phaseFor(at('2026-06-21T05:45:00.000Z'), dayFor(at('2026-06-21')), 0), 'night');
});

test('next transition rolls into the next solar day without polling', () => {
  const now = at('2026-06-21T23:00:00.000Z');
  const next = futureSolarBoundary(now, dayFor(now), dayFor(at('2026-06-22T12:00:00.000Z')), 30);
  assert.equal(next?.toISOString(), '2026-06-22T05:30:00.000Z');
});

test('missing or invalid coordinates fall back safely', () => {
  const missing = resolve({ location: null, systemDark: true });
  assert.equal(missing.solarStatus, 'unavailable');
  assert.equal(missing.phase, null);
  assert.equal(missing.resolved, 'dark');
  assert.equal(missing.location, null);

  const invalid = resolve({ location: { latitude: 100, longitude: 0 }, fallback: 'light', systemDark: true });
  assert.equal(invalid.resolved, 'light');
  assert.equal(invalid.automaticIntensity, 0.9);
});

test('unavailable and malformed solar data never crashes and does not fake a phase', () => {
  const unavailable = resolve({
    solarProvider: { getDay: () => ({ status: 'unavailable', sunrise: null, sunset: null, source: 'test' }) },
    fallback: 'light',
  });
  assert.equal(unavailable.solarStatus, 'unavailable');
  assert.equal(unavailable.phase, null);
  assert.equal(unavailable.resolved, 'light');

  const malformed = resolve({
    solarProvider: { getDay: () => ({ status: 'normal', sunrise: new Date('invalid'), sunset: null, source: 'bad' }) },
    fallback: 'dark',
  });
  assert.equal(malformed.solarStatus, 'unavailable');
  assert.equal(malformed.phase, null);
  assert.equal(malformed.resolved, 'dark');
});

test('provider exceptions degrade to the configured fallback', () => {
  const state = resolve({ solarProvider: { getDay: () => { throw new Error('boom'); } }, fallback: 'light' });
  assert.equal(state.resolved, 'light');
  assert.equal(state.solarStatus, 'unavailable');
  assert.equal(state.phase, null);
});

test('polar day and polar night are distinct from unavailable data', () => {
  const polarDay = resolve({ solarProvider: { getDay: () => dayFor(at('2026-06-21'), 'polar-day') } });
  assert.equal(polarDay.solarStatus, 'polar-day');
  assert.equal(polarDay.phase, 'day');
  assert.equal(polarDay.resolved, 'light');

  const polarNight = resolve({ solarProvider: { getDay: () => dayFor(at('2026-12-21'), 'polar-night') } });
  assert.equal(polarNight.solarStatus, 'polar-night');
  assert.equal(polarNight.phase, 'night');
  assert.equal(polarNight.resolved, 'dark');

  assert.equal(detectPolarStatus(at('2026-06-21T12:00:00Z'), 90), 'polar-day');
  assert.equal(detectPolarStatus(at('2026-12-21T12:00:00Z'), 90), 'polar-night');
});

test('automatic intensity and user preference remain separate', () => {
  const automatic = resolve({ now: at('2026-06-21T12:00:00.000Z') });
  assert.equal(automatic.intensityPreference, null);
  assert.equal(automatic.intensity, automatic.automaticIntensity);
  assert.ok(automatic.automaticIntensity > 0.9);

  const overridden = resolve({ intensityPreference: 0.42 });
  assert.equal(overridden.intensityPreference, 0.42);
  assert.equal(overridden.intensity, 0.42);
  assert.notEqual(overridden.automaticIntensity, overridden.intensity);
});

test('intensity preferences are normalized and non-finite values reset to automatic', () => {
  assert.equal(normalizeIntensityPreference(2), 1);
  assert.equal(normalizeIntensityPreference(-1), 0);
  assert.equal(normalizeIntensityPreference(Number.NaN), null);
  assert.equal(resolve({ intensityPreference: 2 }).intensity, 1);
  assert.equal(resolve({ intensityPreference: Number.NaN }).intensityPreference, null);
});

test('solar day normalization rejects invalid provider contracts', () => {
  assert.equal(normalizeSolarDay(null).status, 'unavailable');
  assert.equal(normalizeSolarDay({ status: 'banana' }).status, 'unavailable');
  assert.equal(normalizeSolarDay({ status: 'normal', sunrise: at('2026-06-21T18:00:00Z'), sunset: at('2026-06-21T06:00:00Z') }).status, 'unavailable');
});

test('invalid runtime mode input is rejected and invalid transition lengths normalize safely', () => {
  assert.throws(() => resolve({ mode: 'sepia' }), /Invalid lighting mode/);
  const normalized = resolve({ now: at('2026-06-21T05:45:00.000Z'), transitionMinutes: Number.NaN });
  assert.equal(normalized.phase, 'dawn');
  const clamped = resolve({ now: at('2026-06-21T05:45:00.000Z'), transitionMinutes: -10 });
  assert.equal(clamped.phase, 'night');
});
