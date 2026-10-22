import { automaticIntensity, clamp01, normalizeIntensityPreference } from './intensity.js';
import { futureSolarBoundary, isValidLocation, normalizeSolarDay, phaseFor, resolvedFromSolar } from './solar.js';
import type { LightingState, ResolveLightingInput, SolarDay } from './types.js';

function fallbackTheme(fallback: ResolveLightingInput['fallback'], systemDark: boolean): 'light' | 'dark' {
  if (fallback === 'light' || fallback === 'dark') return fallback;
  return systemDark ? 'dark' : 'light';
}

function validMode(mode: unknown): mode is ResolveLightingInput['mode'] {
  return mode === 'auto' || mode === 'system' || mode === 'light' || mode === 'dark';
}

function normalizedTransitionMinutes(value: number | undefined): number {
  if (value === undefined) return 30;
  if (!Number.isFinite(value)) return 30;
  return Math.max(0, value);
}

function unavailableDay(): SolarDay {
  return { status: 'unavailable', sunrise: null, sunset: null, source: 'none' };
}

export function resolveLighting(input: ResolveLightingInput): LightingState {
  if (!validMode(input.mode)) throw new TypeError(`Invalid lighting mode: ${String(input.mode)}`);
  if (!(input.now instanceof Date) || !Number.isFinite(input.now.getTime())) {
    throw new TypeError('Lighting time must be a valid Date.');
  }
  const now = new Date(input.now.getTime());
  const transitionMinutes = normalizedTransitionMinutes(input.transitionMinutes);
  let resolved: 'light' | 'dark';
  let phase: LightingState['phase'] = null;
  let solarStatus: LightingState['solarStatus'] = 'unavailable';
  let autoIntensity = input.systemDark ? 0.3 : 0.9;
  let nextChange: Date | null = null;

  if (input.mode === 'light') {
    resolved = 'light';
    autoIntensity = 1;
  } else if (input.mode === 'dark') {
    resolved = 'dark';
    autoIntensity = 0.25;
  } else if (input.mode === 'system') {
    resolved = input.systemDark ? 'dark' : 'light';
    autoIntensity = resolved === 'dark' ? 0.3 : 0.9;
  } else if (!isValidLocation(input.location) || !input.solarProvider) {
    resolved = fallbackTheme(input.fallback, input.systemDark);
    autoIntensity = resolved === 'dark' ? 0.3 : 0.9;
  } else {
    let today = unavailableDay();
    let tomorrow: SolarDay | null = null;
    try {
      today = normalizeSolarDay(input.solarProvider.getDay(new Date(now.getTime()), input.location));
      const nextDate = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        12,
      );
      tomorrow = normalizeSolarDay(input.solarProvider.getDay(nextDate, input.location));
    } catch {
      today = unavailableDay();
    }
    solarStatus = today.status;
    if (today.status === 'unavailable') {
      phase = null;
      resolved = fallbackTheme(input.fallback, input.systemDark);
      autoIntensity = resolved === 'dark' ? 0.3 : 0.9;
    } else {
      phase = phaseFor(now, today, transitionMinutes);
      resolved = resolvedFromSolar(phase, today.status) ?? fallbackTheme(input.fallback, input.systemDark);
      autoIntensity = automaticIntensity(now, today, phase, Math.max(0, transitionMinutes) * 60_000);
    }
    nextChange = futureSolarBoundary(now, today, tomorrow, transitionMinutes);
  }

  const preference = normalizeIntensityPreference(input.intensityPreference);
  const intensity = preference === null ? autoIntensity : clamp01(preference);
  return {
    mode: input.mode,
    resolved,
    phase,
    solarStatus,
    automaticIntensity: clamp01(autoIntensity),
    intensityPreference: preference,
    intensity,
    location: isValidLocation(input.location) ? { ...input.location } : null,
    nextChange,
  };
}
