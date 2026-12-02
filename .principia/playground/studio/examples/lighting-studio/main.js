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

  const palette = {
    dawn: ['#263453', '#e7ac86', '#eec48c'],
    day: ['#3e749c', '#b9d6d8', '#fff2ba'],
    dusk: ['#293149', '#d58c75', '#efb576'],
    night: ['#101927', '#303b55', '#e8e0c9'],
  };

  function paintSky(state, minute) {
    const canvas = element('sky');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is unavailable.');
    const { width: w, height: h } = canvas;
    const phase = state.phase ?? (state.resolved === 'dark' ? 'night' : 'day');
    const [top, horizon, disk] = palette[phase];
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, top);
    sky.addColorStop(.78, horizon);
    sky.addColorStop(1, '#24313a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Decorative sky geometry, not an astronomical altitude calculation.
    const progress = Math.min(1, Math.max(0, (minute - 360) / 720));
    const x = phase === 'night' ? w * .75 : w * (.12 + .76 * progress);
    const y = phase === 'night' ? h * .23 : h * (.60 - .43 * Math.sin(Math.PI * progress));
    if (phase === 'night') {
      ctx.fillStyle = '#e2e6df';
      for (let i = 0; i < 65; i++) {
        const sx = (i * 173 + 29) % w;
        const sy = (i * 71 + 11) % Math.round(h * .52);
        ctx.globalAlpha = .25 + (i % 5) * .12;
        ctx.fillRect(sx, sy, 2, 2);
      }
      ctx.globalAlpha = 1;
    }
    const glow = ctx.createRadialGradient(x, y, 10, x, y, 115);
    glow.addColorStop(0, disk);
    glow.addColorStop(1, 'rgba(255, 215, 160, 0)');
    ctx.globalAlpha = .25 + state.intensity * .45;
    ctx.fillStyle = glow;
    ctx.fillRect(x - 115, y - 115, 230, 230);
    ctx.globalAlpha = 1;
    ctx.fillStyle = disk;
    ctx.beginPath();
    ctx.arc(x, y, 36, 0, Math.PI * 2);
    ctx.fill();

    // Layered mountains and water keep the preview asset-free.
    const ridges = [
      { color: phase === 'day' ? '#849da8' : '#505567', base: .70, amplitude: .14 },
      { color: phase === 'day' ? '#516f7c' : '#343c4c', base: .77, amplitude: .12 },
      { color: '#25343d', base: .84, amplitude: .09 },
    ];
    for (const [index, ridge] of ridges.entries()) {
      ctx.fillStyle = ridge.color;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let px = 0; px <= w; px += 8) {
        const wave = Math.sin(px / 115 + index * 2) * .6 + Math.cos(px / 57 + index) * .4;
        ctx.lineTo(px, h * (ridge.base + ridge.amplitude * wave));
      }
      ctx.lineTo(w, h);
      ctx.fill();
    }
    ctx.fillStyle = '#17262e';
    ctx.fillRect(0, h * .86, w, h * .14);
    ctx.strokeStyle = horizon;
    ctx.globalAlpha = .3 * state.intensity;
    for (let i = 0; i < 24; i++) {
      const lineY = h * .87 + i * 2.7;
      const half = 12 + i * 4;
      ctx.beginPath();
      ctx.moveTo(x - half, lineY);
      ctx.lineTo(x + half, lineY);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 24px system-ui';
    ctx.fillText(phase.toUpperCase(), 28, 42);
    ctx.font = '18px system-ui';
    ctx.fillText(formatTime(atMinute(new Date(), minute)), 28, 72);
  }

  function paintProfile(options, minute) {
    const canvas = element('profile');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { width: w, height: h } = canvas;
    ctx.clearRect(0, 0, w, h);
    const x = value => 30 + value / 1440 * (w - 60);
    const y = value => h - 32 - value * (h - 48);
    ctx.strokeStyle = '#53595f';
    ctx.beginPath();
    ctx.moveTo(30, y(0));
    ctx.lineTo(w - 30, y(0));
    ctx.stroke();
    ctx.strokeStyle = '#e7bc82';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let m = 0; m <= 1440; m += 5) {
      const value = resolveAt(m, { ...options, mode: 'auto' }).automaticIntensity;
      if (m === 0) ctx.moveTo(x(m), y(value));
      else ctx.lineTo(x(m), y(value));
    }
    ctx.stroke();
    ctx.strokeStyle = '#c3d6e0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x(minute), 8);
    ctx.lineTo(x(minute), y(0));
    ctx.stroke();
    ctx.fillStyle = '#bfc2c2';
    ctx.font = '14px system-ui';
    for (const hour of [0, 6, 12, 18, 24]) {
      ctx.textAlign = 'center';
      ctx.fillText(`${String(hour).padStart(2, '0')}:00`, x(hour * 60), h - 8);
    }
  }

  function render() {
    const minute = Number(element('time').value);
    const options = {
      mode: element('mode').value,
      systemDark: element('system').value === 'dark',
      transitionMinutes: Number(element('transition').value),
    };
    const state = resolveAt(minute, options);
    element('time-label').textContent = formatTime(atMinute(new Date(), minute));
    element('transition-label').textContent = `${options.transitionMinutes} min`;
    element('caption').textContent = `Illustrative sky · next change ${formatTime(state.nextChange)}`;
    showState(state);
    paintSky(state, minute);
    paintProfile(options, minute);
  }

  for (const name of ['mode', 'time', 'transition', 'system']) {
    listen(name, 'input', render);
  }
  for (const [name, minute] of Object.entries({ dawn: 345, noon: 720, dusk: 1095, night: 1320 })) {
    listen(name, 'click', () => {
      element('mode').value = 'auto';
      element('time').value = String(minute);
      render();
    });
  }
  render();

  return () => lifetime.abort();
}
