import test from 'node:test';
import assert from 'node:assert/strict';
import { createHeliosSolarProvider, HeliosSolarProvider } from '../dist/solar/index.js';

function deterministicGetTimes({ date, lat }) {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const day = date.getUTCDate();

  if (Math.abs(lat) >= 89) {
    return { sunrise: null, sunset: null };
  }

  return {
    sunrise: new Date(Date.UTC(year, month, day, 6, 0, 0)),
    sunset: new Date(Date.UTC(year, month, day, 18, 0, 0)),
  };
}

test('Helios adapter calls getTimes with the object options contract', () => {
  let received;
  const provider = new HeliosSolarProvider((options) => {
    received = options;
    return deterministicGetTimes(options);
  });
  const date = new Date('2026-06-21T12:00:00.000Z');

  provider.getDay(date, { latitude: 14.5995, longitude: 120.9842 });

  assert.deepEqual(received, {
    date,
    lat: 14.5995,
    lng: 120.9842,
  });
});

test('Helios adapter normalizes the verified getTimes sunrise/sunset contract', () => {
  const provider = new HeliosSolarProvider(deterministicGetTimes);
  const day = provider.getDay(
    new Date('2026-06-21T12:00:00.000Z'),
    { latitude: 14.5995, longitude: 120.9842 },
  );

  assert.equal(day.status, 'normal');
  assert.equal(day.sunrise?.toISOString(), '2026-06-21T06:00:00.000Z');
  assert.equal(day.sunset?.toISOString(), '2026-06-21T18:00:00.000Z');
  assert.equal(day.source, '@blcklab/helios');
});

test('Helios adapter distinguishes polar conditions when events are unavailable', () => {
  const provider = new HeliosSolarProvider(deterministicGetTimes);
  const summer = provider.getDay(
    new Date('2026-06-21T12:00:00.000Z'),
    { latitude: 90, longitude: 0 },
  );
  const winter = provider.getDay(
    new Date('2026-12-21T12:00:00.000Z'),
    { latitude: 90, longitude: 0 },
  );

  assert.equal(summer.status, 'polar-day');
  assert.equal(winter.status, 'polar-night');
  assert.match(summer.source, /polar-fallback/);
});

test('Helios adapter returns unavailable for invalid inputs instead of throwing', () => {
  const provider = new HeliosSolarProvider(deterministicGetTimes);

  assert.equal(
    provider.getDay(new Date('invalid'), { latitude: 0, longitude: 0 }).status,
    'unavailable',
  );
  assert.equal(
    provider.getDay(new Date(), { latitude: 100, longitude: 0 }).status,
    'unavailable',
  );
});

test('installed Helios entry point integrates through the default provider', () => {
  const provider = createHeliosSolarProvider();
  const day = provider.getDay(
    new Date('2026-06-21T12:00:00.000Z'),
    { latitude: 14.5995, longitude: 120.9842 },
  );

  assert.equal(day.status, 'normal');
  assert.ok(day.sunrise instanceof Date);
  assert.ok(day.sunset instanceof Date);
  assert.ok(Number.isFinite(day.sunrise.getTime()));
  assert.ok(Number.isFinite(day.sunset.getTime()));
  assert.ok(day.sunset.getTime() > day.sunrise.getTime());
  assert.equal(day.source, '@blcklab/helios');
});
