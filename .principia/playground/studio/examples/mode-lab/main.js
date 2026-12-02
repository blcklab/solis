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

  const { LIGHTING_MODES, nextLightingMode, previousLightingMode } = module;

  function order() {
    return element('order').value === 'compact'
      ? ['light', 'dark', 'auto']
      : LIGHTING_MODES;
  }

  function render() {
    const state = resolveAt(1320, {
      mode: element('mode').value,
      systemDark: element('system').value === 'dark',
    });
    element('order-value').textContent = order().join(' → ');
    element('sample').dataset.theme = state.resolved;
    element('sample').style.setProperty('--solis-intensity', String(state.intensity));
    showState(state);
  }
  listen('next', 'click', () => {
    element('mode').value = nextLightingMode(element('mode').value, order());
    render();
  });
  listen('previous', 'click', () => {
    element('mode').value = previousLightingMode(element('mode').value, order());
    render();
  });
  for (const name of ['mode', 'system', 'order']) listen(name, 'change', render);
  render();

  return () => lifetime.abort();
}
