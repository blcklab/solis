import type { IntensityPreference, LightingMode } from '../core/types.js';
import type { PersistedPreferencesV1, StorageAdapter } from './types.js';

const MODES = new Set<LightingMode>(['auto', 'system', 'light', 'dark']);

export function encodePreferences(mode: LightingMode, intensityPreference: IntensityPreference): string {
  return JSON.stringify({ version: 1, mode, intensityPreference } satisfies PersistedPreferencesV1);
}

export function decodePreferences(raw: string | null): PersistedPreferencesV1 | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<PersistedPreferencesV1>;
    if (value.version !== 1 || !MODES.has(value.mode as LightingMode)) return null;
    const intensity = value.intensityPreference;
    if (intensity !== null && (typeof intensity !== 'number' || !Number.isFinite(intensity) || intensity < 0 || intensity > 1)) return null;
    return { version: 1, mode: value.mode as LightingMode, intensityPreference: intensity ?? null };
  } catch {
    return null;
  }
}

export function safeRead(storage: StorageAdapter | null, key: string): PersistedPreferencesV1 | null {
  if (!storage) return null;
  try { return decodePreferences(storage.get(key)); } catch { return null; }
}

export function safeWrite(storage: StorageAdapter | null, key: string, value: string): void {
  if (!storage) return;
  try { storage.set(key, value); } catch { /* restricted storage is non-fatal */ }
}
