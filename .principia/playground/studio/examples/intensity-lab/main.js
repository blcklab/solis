export function run({ module }) {
  const lifetime = new AbortController();
  const { signal } = lifetime;
  const { resolveLighting } = module;

  function element(name) {
    const node = document.getElementById(`solis-${name}`);
    if (!node) {
      throw new Error(`Missing Solis Playground element: solis-${name}`);
    }
    return node;
  }

  function listen(name, event, callback) {
    element(name).addEventListener(event, callback, { signal });
  }

  function formatTime(date) {
    return date ? date.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }) : '—';
  }

  function atMinute(date, minute) {
    const result = new Date(date);
    result.setHours(0, minute, 0, 0);
    return result;
  }

  // A host-provided, deterministic solar day; not a geographic prediction.
  function fixedProvider(rise = 360, set = 1080, status = 'normal') {
    return {
      getDay(date) {
        return {
          status,
          sunrise: status === 'normal' ? atMinute(date, rise) : null,
          sunset: status === 'normal' ? atMinute(date, set) : null,
          source: 'playground-scenario',
        };
      },
    };
  }

  function resolveAt(minute, options = {}) {
    return resolveLighting({
      now: atMinute(new Date(2026, 5, 21), minute),
      mode: 'auto',
      fallback: 'dark',
      systemDark: false,
      location: { latitude: 0, longitude: 0 },
      solarProvider: fixedProvider(),
      transitionMinutes: 30,
      ...options,
    });
  }

  function percent(value) {
    return `${Math.round(value * 100)}%`;
  }

  function showState(state) {
    element('mode-value').textContent = state.mode;
    element('theme-value').textContent = state.resolved;
    element('phase-value').textContent = state.phase ?? '—';
    element('intensity-value').textContent = percent(state.intensity);
    element('state').textContent = JSON.stringify(state, null, 2);
  }

  const { percentToUnit } = module;
  let manual = false;

  function render() {
    const minute = Number(element('time').value);
    const requested = Number(element('override').value);
    const state = resolveAt(minute, {
      intensityPreference: manual ? percentToUnit(requested) : null,
    });
    element('time-label').textContent = formatTime(atMinute(new Date(), minute));
    element('override-label').textContent = `${requested}%`;
    element('auto-value').textContent = `Automatic: ${percent(state.automaticIntensity)}`;
    element('preference').textContent = `Preference: ${manual ? percent(state.intensityPreference) : 'Automatic'}`;
    element('manual').setAttribute('aria-pressed', String(manual));
    element('automatic').setAttribute('aria-pressed', String(!manual));
    element('sample').dataset.theme = state.resolved;
    element('sample').style.setProperty('--solis-intensity', String(state.intensity));
    showState(state);
  }
  listen('time', 'input', render);
  listen('override', 'input', () => { manual = true; render(); });
  listen('manual', 'click', () => { manual = true; render(); });
  listen('automatic', 'click', () => { manual = false; render(); });
  render();

  return () => lifetime.abort();
}
