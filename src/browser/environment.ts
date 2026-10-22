import type { BrowserEnvironment } from './types.js';

export function createBrowserEnvironment(): BrowserEnvironment | null {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  return {
    systemDark: () => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false,
    onSystemDarkChange(listener) {
      const media = window.matchMedia?.('(prefers-color-scheme: dark)');
      if (!media) return () => {};
      const handler = (event: MediaQueryListEvent) => listener(event.matches);
      if (typeof media.addEventListener === 'function') {
        media.addEventListener('change', handler);
        return () => media.removeEventListener('change', handler);
      }
      const legacyHandler = (event: MediaQueryListEvent) => listener(event.matches);
      media.addListener(legacyHandler);
      return () => media.removeListener(legacyHandler);
    },
    onLifecycleChange(listener) {
      const handler = () => listener();
      window.addEventListener('focus', handler);
      window.addEventListener('pageshow', handler);
      document.addEventListener('visibilitychange', handler);
      return () => {
        window.removeEventListener('focus', handler);
        window.removeEventListener('pageshow', handler);
        document.removeEventListener('visibilitychange', handler);
      };
    },
    onStorageChange(listener) {
      const handler = (event: StorageEvent) => listener(event.key ?? '', event.newValue);
      window.addEventListener('storage', handler);
      return () => window.removeEventListener('storage', handler);
    },
    storage(kind) {
      try {
        const storage = kind === 'local' ? window.localStorage : window.sessionStorage;
        return {
          get: (key) => storage.getItem(key),
          set: (key, value) => storage.setItem(key, value),
          remove: (key) => storage.removeItem(key),
        };
      } catch {
        return null;
      }
    },
    documentElement: () => document.documentElement,
    timezone: () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    setTimeout: (callback, delay) => window.setTimeout(callback, delay),
    clearTimeout: (handle) => window.clearTimeout(handle as number),
  };
}
