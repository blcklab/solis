import type { LightingPhase, SolarDay } from './types.js';

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(1, Math.max(0, value));
}


export function normalizeIntensityPreference(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return clamp01(value);
}

export function normalizePercent(value: number): number {
  if (!Number.isFinite(value)) throw new TypeError('Intensity must be a finite number.');
  return Math.min(100, Math.max(0, value));
}

export function percentToUnit(value: number): number {
  return normalizePercent(value) / 100;
}

export function automaticIntensity(now: Date, day: SolarDay, phase: LightingPhase, transitionMs: number): number {
  if (day.status === 'polar-day') return 0.9;
  if (day.status === 'polar-night' || day.status === 'unavailable') return 0.25;
  const sunrise = day.sunrise?.getTime();
  const sunset = day.sunset?.getTime();
  if (!Number.isFinite(sunrise) || !Number.isFinite(sunset)) return 0.25;
  const time = now.getTime();
  const rise = sunrise as number;
  const set = sunset as number;
  const safeTransition = Math.max(1, transitionMs);

  if (phase === 'dawn') return clamp01(0.35 + 0.35 * ((time - (rise - safeTransition)) / safeTransition));
  if (phase === 'dusk') return clamp01(0.7 - 0.35 * ((time - set) / safeTransition));
  if (phase === 'night') return 0.25;

  const dayProgress = Math.min(1, Math.max(0, (time - rise) / Math.max(1, set - rise)));
  return clamp01(0.72 + 0.28 * Math.sin(Math.PI * dayProgress));
}
