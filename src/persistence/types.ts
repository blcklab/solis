import type { IntensityPreference, LightingMode } from '../core/types.js';

export interface PersistedPreferencesV1 {
  version: 1;
  mode: LightingMode;
  intensityPreference: IntensityPreference;
}

export interface StorageAdapter {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}
