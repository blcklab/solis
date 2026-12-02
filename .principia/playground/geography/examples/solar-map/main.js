export function run({ module, imports }) {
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

  const { getTimes } = imports.helios;
  const { detectPolarStatus } = module;
  const locations = {
    manila: { name: 'Manila', latitude: 14.5995, longitude: 120.9842, zone: 'Asia/Manila' },
    tokyo: { name: 'Tokyo', latitude: 35.6762, longitude: 139.6503, zone: 'Asia/Tokyo' },
    london: { name: 'London', latitude: 51.5072, longitude: -.1276, zone: 'Europe/London' },
    tromso: { name: 'Tromsø', latitude: 69.6492, longitude: 18.9553, zone: 'Europe/Oslo' },
    newyork: { name: 'New York', latitude: 40.7128, longitude: -74.006, zone: 'America/New_York' },
  };

  // Same public provider contract as Solis, with Helios declared separately.
  // A direct package import avoids the root module's bare dependency specifier.
  const solarProvider = {
    getDay(date, location) {
      try {
        const result = getTimes({ date, lat: location.latitude, lng: location.longitude });
        const sunrise = result.sunrise == null ? null : new Date(result.sunrise);
        const sunset = result.sunset == null ? null : new Date(result.sunset);
        if (sunrise && sunset && Number.isFinite(+sunrise) && Number.isFinite(+sunset) && sunrise < sunset) {
          return { status: 'normal', sunrise, sunset, source: '@blcklab/helios' };
        }
      } catch {
        // Polar locations may not have a sunrise or sunset on this day.
      }
      return {
        status: detectPolarStatus(date, location.latitude) ?? 'unavailable',
        sunrise: null,
        sunset: null,
        source: '@blcklab/helios',
      };
    },
  };

  function render() {
    try {
      const location = locations[element('city').value];
      const [year, month, day] = element('date').value.split('-').map(Number);
      const now = atMinute(new Date(year, month - 1, day), Number(element('time').value));
      if (!Number.isFinite(+now)) throw new Error('Choose a valid date.');
      const state = resolveLighting({
        now, mode: 'auto', fallback: 'dark', systemDark: false,
        location, solarProvider, transitionMinutes: 30,
      });
      const solar = solarProvider.getDay(now, location);
      const localTime = date => date ? new Intl.DateTimeFormat('en-GB', {
        timeZone: location.zone, dateStyle: 'medium', timeStyle: 'short',
      }).format(date) : '—';
      element('time-label').textContent = formatTime(now);
      element('city-value').textContent = location.name;
      element('rise').textContent = `Sunrise: ${localTime(solar.sunrise)}`;
      element('set').textContent = `Sunset: ${localTime(solar.sunset)}`;
      element('zone').textContent = `Selected instant: ${localTime(now)} (${location.zone})`;
      element('sample').dataset.theme = state.resolved;
      element('sample').style.setProperty('--solis-intensity', String(state.intensity));
      element('status').textContent = `Provider: ${solar.source} · ${solar.status}`;
      showState(state);
    } catch (error) {
      element('status').textContent = error.message;
    }
  }
  for (const name of ['city', 'date', 'time']) listen(name, 'input', render);
  listen('now', 'click', () => {
    const now = new Date();
    const localDate = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
    element('date').value = localDate;
    element('time').value = String(now.getHours() * 60 + now.getMinutes());
    render();
  });
  render();

  return () => lifetime.abort();
}
