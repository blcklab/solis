import type { Clock, GeoLocation, IntensityPreference, LightingMode, LightingState, ResolvedTheme, SolarProvider } from '../core/types.js';
import type { StorageAdapter } from '../persistence/types.js';

export interface LightingDomStyle {
  setProperty(name: string, value: string): void;
  colorScheme: string;
}

export interface LightingDomTarget {
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
  style: LightingDomStyle;
}

export interface DomConfig {
  target?: LightingDomTarget;
  modeAttribute?: string;
  themeAttribute?: string;
  phaseAttribute?: string;
  intensityVariable?: string;
  intensityPercentVariable?: string;
  setColorScheme?: boolean;
}

export interface BrowserEnvironment {
  systemDark(): boolean;
  onSystemDarkChange(listener: (dark: boolean) => void): () => void;
  onLifecycleChange(listener: () => void): () => void;
  onStorageChange(listener: (key: string, value: string | null) => void): () => void;
  storage(kind: 'local' | 'session'): StorageAdapter | null;
  documentElement(): LightingDomTarget | null;
  timezone(): string;
  setTimeout(callback: () => void, delay: number): unknown;
  clearTimeout(handle: unknown): void;
}

export type StorageOption = 'local' | 'session' | false | StorageAdapter;

export interface CreateLightingOptions {
  mode?: LightingMode;
  fallback?: 'system' | ResolvedTheme;
  location?: GeoLocation | null;
  intensity?: number | null;
  transitionMinutes?: number;
  storage?: StorageOption;
  storageKey?: string;
  solarProvider?: SolarProvider;
  clock?: Clock;
  environment?: BrowserEnvironment;
  dom?: DomConfig | false;
}

export interface LightingController {
  readonly state: LightingState;
  start(): LightingController;
  setMode(mode: LightingMode): void;
  cycleMode(order?: readonly LightingMode[]): LightingMode;
  setIntensity(percent: number): void;
  resetIntensity(): void;
  setLocation(location: GeoLocation | null): void;
  subscribe(listener: (state: LightingState) => void): () => void;
  refresh(): void;
  destroy(): void;
}
