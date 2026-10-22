export type LightingMode = 'auto' | 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';
export type LightingPhase = 'dawn' | 'day' | 'dusk' | 'night';
export type SolarStatus = 'normal' | 'polar-day' | 'polar-night' | 'unavailable';
export type IntensityPreference = number | null;

export interface GeoLocation {
  latitude: number;
  longitude: number;
}

export interface SolarDay {
  status: SolarStatus;
  sunrise: Date | null;
  sunset: Date | null;
  source: string;
}

export interface SolarProvider {
  getDay(date: Date, location: GeoLocation): SolarDay;
}

export interface Clock {
  now(): Date;
}

export interface LightingState {
  mode: LightingMode;
  resolved: ResolvedTheme;
  phase: LightingPhase | null;
  solarStatus: SolarStatus;
  automaticIntensity: number;
  intensityPreference: IntensityPreference;
  intensity: number;
  location: GeoLocation | null;
  nextChange: Date | null;
}

export interface ResolveLightingInput {
  now: Date;
  mode: LightingMode;
  fallback: 'system' | ResolvedTheme;
  systemDark: boolean;
  location: GeoLocation | null;
  solarProvider?: SolarProvider;
  intensityPreference?: IntensityPreference;
  transitionMinutes?: number;
}
