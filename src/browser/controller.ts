import { percentToUnit } from '../core/intensity.js';
import { isLightingMode, nextLightingMode } from '../core/modes.js';
import { isValidLocation } from '../core/solar.js';
import { resolveLighting } from '../core/resolve.js';
import type { Clock, GeoLocation, LightingMode, LightingState } from '../core/types.js';
import { createHeliosSolarProvider } from '../solar/helios.js';
import { decodePreferences, encodePreferences, safeRead, safeWrite } from '../persistence/preferences.js';
import type { StorageAdapter } from '../persistence/types.js';
import { applyDomState } from './dom.js';
import { createBrowserEnvironment } from './environment.js';
import type { BrowserEnvironment, CreateLightingOptions, LightingController, StorageOption } from './types.js';

const defaultClock: Clock = { now: () => new Date() };

function resolveStorage(option: StorageOption | undefined, env: BrowserEnvironment | null): StorageAdapter | null {
  if (!option) return null;
  if (option === 'local' || option === 'session') return env?.storage(option) ?? null;
  return option;
}

function equalState(a: LightingState, b: LightingState): boolean {
  return a.mode === b.mode && a.resolved === b.resolved && a.phase === b.phase && a.solarStatus === b.solarStatus
    && a.automaticIntensity === b.automaticIntensity && a.intensityPreference === b.intensityPreference
    && a.intensity === b.intensity && a.location?.latitude === b.location?.latitude && a.location?.longitude === b.location?.longitude
    && a.nextChange?.getTime() === b.nextChange?.getTime();
}

export function createLighting(options: CreateLightingOptions = {}): LightingController {
  const env = options.environment ?? createBrowserEnvironment();
  const clock = options.clock ?? defaultClock;
  const storageKey = options.storageKey ?? '@blcklab/solis:preferences';
  const storage = resolveStorage(options.storage, env);
  const restored = safeRead(storage, storageKey);
  const configuredMode = options.mode ?? 'system';
  if (!isLightingMode(configuredMode)) throw new TypeError(`Invalid lighting mode: ${String(configuredMode)}`);
  const fallback = options.fallback ?? 'system';
  if (fallback !== 'system' && fallback !== 'light' && fallback !== 'dark') {
    throw new TypeError(`Invalid lighting fallback: ${String(fallback)}`);
  }
  const transitionMinutes = options.transitionMinutes === undefined
    ? 30
    : Number.isFinite(options.transitionMinutes)
      ? Math.max(0, options.transitionMinutes)
      : 30;
  let mode: LightingMode = restored?.mode ?? configuredMode;
  let intensityPreference = restored?.intensityPreference ?? (options.intensity === null || options.intensity === undefined ? null : percentToUnit(options.intensity));
  let location = isValidLocation(options.location) ? { ...options.location } : null;
  let started = false;
  let destroyed = false;
  let systemDark = env?.systemDark() ?? false;
  let timezone = env?.timezone() ?? 'UTC';
  let timer: unknown = null;
  const cleanups: Array<() => void> = [];
  const listeners = new Set<(state: LightingState) => void>();
  const solarProvider = options.solarProvider ?? createHeliosSolarProvider();

  function readNow(): Date {
    const value = clock.now();
    if (!(value instanceof Date) || !Number.isFinite(value.getTime())) {
      throw new TypeError('Solis clock must return a valid Date.');
    }
    return new Date(value.getTime());
  }

  const resolve = (): LightingState => resolveLighting({
    now: readNow(), mode, fallback, systemDark, location,
    solarProvider, intensityPreference, transitionMinutes,
  });
  let current = resolve();

  function persist(): void {
    safeWrite(storage, storageKey, encodePreferences(mode, intensityPreference));
  }

  function paint(): void {
    if (options.dom === false || !env) return;
    const config = options.dom ?? {};
    const target = config.target ?? env.documentElement();
    if (target) applyDomState(current, target, config);
  }

  function schedule(): void {
    if (!started || destroyed || !env) return;
    if (timer !== null) env.clearTimeout(timer);
    const date = readNow();
    const now = date.getTime();
    const transition = current.nextChange?.getTime() ?? Number.POSITIVE_INFINITY;
    const midnight = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1, 0, 1).getTime();
    const safety = now + 6 * 60 * 60_000;
    const intensityTick = current.mode === 'auto' && current.phase === 'day'
      ? now + 30 * 60_000
      : current.mode === 'auto' && (current.phase === 'dawn' || current.phase === 'dusk')
        ? now + 5 * 60_000
        : Number.POSITIVE_INFINITY;
    const target = Math.min(transition + 50, midnight, safety, intensityTick);
    const delay = Math.max(250, Math.min(2_147_000_000, target - now));
    timer = env.setTimeout(() => { timer = null; refresh(); }, delay);
  }

  function publish(next: LightingState): void {
    const changed = !equalState(current, next);
    current = next;
    if (changed) paint();
    schedule();
    if (changed) for (const listener of listeners) listener(current);
  }

  function refresh(): void {
    if (destroyed) return;
    if (env) {
      systemDark = env.systemDark();
      const nextTimezone = env.timezone();
      if (nextTimezone !== timezone) timezone = nextTimezone;
    }
    publish(resolve());
  }

  const controller: LightingController = {
    get state() { return current; },
    start() {
      if (destroyed) throw new Error('Solis controller has been destroyed.');
      if (started) return controller;
      started = true;
      if (env) {
        cleanups.push(env.onSystemDarkChange((dark) => { systemDark = dark; refresh(); }));
        cleanups.push(env.onLifecycleChange(refresh));
        cleanups.push(env.onStorageChange((key, raw) => {
          if (key !== storageKey) return;
          const parsed = decodePreferences(raw);
          if (!parsed) return;
          mode = parsed.mode;
          intensityPreference = parsed.intensityPreference;
          refresh();
        }));
      }
      paint();
      schedule();
      return controller;
    },
    setMode(next) {
      if (destroyed) return;
      if (!isLightingMode(next)) throw new TypeError(`Invalid lighting mode: ${String(next)}`);
      if (mode === next) return;
      mode = next; persist(); refresh();
    },
    cycleMode(order) {
      if (destroyed) return mode;
      const next = nextLightingMode(mode, order);
      if (mode !== next) {
        mode = next;
        persist();
        refresh();
      }
      return mode;
    },
    setIntensity(percent) {
      if (destroyed) return;
      const next = percentToUnit(percent);
      if (intensityPreference === next) return;
      intensityPreference = next; persist(); refresh();
    },
    resetIntensity() {
      if (destroyed || intensityPreference === null) return;
      intensityPreference = null; persist(); refresh();
    },
    setLocation(next) {
      if (destroyed) return;
      if (next !== null && !isValidLocation(next)) throw new TypeError('Invalid latitude or longitude.');
      location = next ? { ...next } : null;
      refresh();
    },
    subscribe(listener) {
      if (destroyed) return () => {};
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    refresh,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      started = false;
      if (timer !== null && env) env.clearTimeout(timer);
      timer = null;
      for (const cleanup of cleanups.splice(0)) cleanup();
      listeners.clear();
    },
  };
  return controller;
}
