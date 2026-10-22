import type { GeoLocation, LightingPhase, SolarDay, SolarStatus } from './types.js';


const SOLAR_STATUSES = new Set<SolarStatus>(['normal', 'polar-day', 'polar-night', 'unavailable']);

function validDate(value: unknown): value is Date {
  return value instanceof Date && Number.isFinite(value.getTime());
}

export function normalizeSolarDay(value: unknown): SolarDay {
  if (!value || typeof value !== 'object') {
    return { status: 'unavailable', sunrise: null, sunset: null, source: 'invalid-provider-output' };
  }
  const candidate = value as Partial<SolarDay>;
  if (!SOLAR_STATUSES.has(candidate.status as SolarStatus)) {
    return { status: 'unavailable', sunrise: null, sunset: null, source: 'invalid-provider-output' };
  }
  const status = candidate.status as SolarStatus;
  const source = typeof candidate.source === 'string' && candidate.source ? candidate.source : 'custom';
  if (status === 'normal') {
    if (!validDate(candidate.sunrise) || !validDate(candidate.sunset) || candidate.sunrise.getTime() >= candidate.sunset.getTime()) {
      return { status: 'unavailable', sunrise: null, sunset: null, source: 'invalid-provider-output' };
    }
    return {
      status,
      sunrise: new Date(candidate.sunrise.getTime()),
      sunset: new Date(candidate.sunset.getTime()),
      source,
    };
  }
  if (status === 'polar-day' || status === 'polar-night') {
    return { status, sunrise: null, sunset: null, source };
  }
  return { status: 'unavailable', sunrise: null, sunset: null, source };
}

export function isValidLocation(location: GeoLocation | null | undefined): location is GeoLocation {
  return !!location && Number.isFinite(location.latitude) && Number.isFinite(location.longitude)
    && location.latitude >= -90 && location.latitude <= 90
    && location.longitude >= -180 && location.longitude <= 180;
}

export function phaseFor(now: Date, day: SolarDay, transitionMinutes = 30): LightingPhase {
  if (day.status === 'polar-day') return 'day';
  if (day.status === 'polar-night' || day.status === 'unavailable') return 'night';
  const sunrise = day.sunrise?.getTime();
  const sunset = day.sunset?.getTime();
  if (!Number.isFinite(sunrise) || !Number.isFinite(sunset)) return 'night';
  const t = now.getTime();
  const span = Math.max(0, transitionMinutes) * 60_000;
  if (t >= (sunrise as number) - span && t < (sunrise as number)) return 'dawn';
  if (t >= (sunrise as number) && t < (sunset as number)) return 'day';
  if (t >= (sunset as number) && t < (sunset as number) + span) return 'dusk';
  return 'night';
}

export function resolvedFromSolar(phase: LightingPhase, status: SolarStatus): 'light' | 'dark' | null {
  if (status === 'unavailable') return null;
  return phase === 'day' || phase === 'dawn' ? 'light' : 'dark';
}

export function futureSolarBoundary(now: Date, today: SolarDay, tomorrow: SolarDay | null, transitionMinutes = 30): Date | null {
  const span = Math.max(0, transitionMinutes) * 60_000;
  const candidates: number[] = [];
  for (const day of [today, tomorrow]) {
    if (!day || day.status !== 'normal') continue;
    const rise = day.sunrise?.getTime();
    const set = day.sunset?.getTime();
    if (Number.isFinite(rise)) candidates.push((rise as number) - span, rise as number);
    if (Number.isFinite(set)) candidates.push(set as number, (set as number) + span);
  }
  const next = candidates.filter((value) => value > now.getTime() + 10).sort((a, b) => a - b)[0];
  return next === undefined ? null : new Date(next);
}

export function detectPolarStatus(date: Date, latitude: number): 'polar-day' | 'polar-night' | null {
  const year = date.getFullYear();
  const calendarDay = Date.UTC(year, date.getMonth(), date.getDate());
  const start = Date.UTC(year, 0, 0);
  const day = Math.floor((calendarDay - start) / 86_400_000);
  const declination = 23.44 * Math.sin((2 * Math.PI / 365) * (day - 81));
  const lat = latitude * Math.PI / 180;
  const dec = declination * Math.PI / 180;
  const altitude = -0.833 * Math.PI / 180;
  const cosHourAngle = (Math.sin(altitude) - Math.sin(lat) * Math.sin(dec)) / (Math.cos(lat) * Math.cos(dec));
  if (cosHourAngle < -1) return 'polar-day';
  if (cosHourAngle > 1) return 'polar-night';
  return null;
}
