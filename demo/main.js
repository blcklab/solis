import { autoIconSvg, createLighting } from '../dist/index.js';

const DEMO_LOCATION = Object.freeze({ latitude: 14.5995, longitude: 120.9842 });

let simulatedTime = null;
const clock = {
  now: () => simulatedTime ? new Date(simulatedTime.getTime()) : new Date(),
};

const lighting = createLighting({
  mode: 'auto',
  fallback: 'system',
  location: DEMO_LOCATION,
  storage: false,
  clock,
});

const $ = (selector) => document.querySelector(selector);
const modeButtons = [...document.querySelectorAll('[data-mode]')];
const cycleModeButton = $('#cycle-mode');
const cycleModeIcon = $('#cycle-mode-icon');
const cycleModeLabel = $('#cycle-mode-label');
const modeSelect = $('#mode-select');
const intensitySlider = $('#intensity');
const latitude = $('#latitude');
const longitude = $('#longitude');
const locationError = $('#location-error');
const simulationDate = $('#simulation-date');
const timeSlider = $('#time-slider');
const timeValue = $('#time-value');

for (const node of document.querySelectorAll('.auto-icon')) node.innerHTML = autoIconSvg;

const MODE_LABELS = Object.freeze({
  system: 'System',
  light: 'Light',
  dark: 'Dark',
  auto: 'Auto',
});

function modeIconMarkup(mode) {
  const source = modeButtons.find((button) => button.dataset.mode === mode);
  return source?.querySelector('svg')?.outerHTML ?? '';
}

function formatPercent(value) {
  return `${Math.round(value * 100)}%`;
}

function formatNext(value) {
  return value ? value.toLocaleString() : '—';
}

function pad(value) {
  return String(value).padStart(2, '0');
}

function dateInputValue(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function minutesSinceMidnight(date) {
  return date.getHours() * 60 + date.getMinutes();
}

function formatTime(date) {
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function dateFromSimulator() {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(simulationDate.value);
  if (!match) return null;

  const minutes = Number(timeSlider.value);
  if (!Number.isFinite(minutes)) return null;

  const date = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    Math.floor(minutes / 60),
    minutes % 60,
    0,
    0,
  );

  return Number.isFinite(date.getTime()) ? date : null;
}

function syncSimulator(date, simulated = false) {
  simulationDate.value = dateInputValue(date);
  timeSlider.value = String(minutesSinceMidnight(date));
  timeValue.textContent = `${simulated ? 'Simulated' : 'Live'} · ${formatTime(date)}`;
  timeSlider.setAttribute('aria-valuetext', `${simulated ? 'Simulated' : 'Live'} time ${formatTime(date)}`);
}

function useSimulatorValue() {
  const next = dateFromSimulator();
  if (!next) return;
  simulatedTime = next;
  syncSimulator(next, true);
  lighting.refresh();
}

function render(state) {
  for (const button of modeButtons) {
    const selected = button.dataset.mode === state.mode;
    button.setAttribute('aria-pressed', String(selected));
    button.classList.toggle('selected', selected);
  }

  cycleModeIcon.innerHTML = modeIconMarkup(state.mode);
  cycleModeLabel.textContent = MODE_LABELS[state.mode];
  cycleModeButton.setAttribute(
    'aria-label',
    `${MODE_LABELS[state.mode]} lighting selected. Activate to cycle to the next mode.`,
  );
  modeSelect.value = state.mode;

  $('#resolved-badge').textContent = `${state.resolved} · ${state.phase ?? 'no solar phase'}`;
  $('#state-mode').textContent = state.mode;
  $('#state-theme').textContent = state.resolved;
  $('#state-phase').textContent = state.phase ?? 'unavailable';
  $('#state-solar').textContent = state.solarStatus;
  $('#state-auto-intensity').textContent = formatPercent(state.automaticIntensity);
  $('#state-next').textContent = formatNext(state.nextChange);
  $('#intensity-value').textContent = state.intensityPreference === null
    ? `${formatPercent(state.intensity)} · automatic`
    : `${formatPercent(state.intensity)} · override`;
  intensitySlider.value = String(Math.round(state.intensity * 100));
  intensitySlider.setAttribute('aria-valuetext', state.intensityPreference === null
    ? `${Math.round(state.intensity * 100)} percent, automatic`
    : `${Math.round(state.intensity * 100)} percent, user override`);
  $('#reset-intensity').disabled = state.intensityPreference === null;
  $('#location-status').textContent = state.location
    ? `${state.location.latitude.toFixed(4)}, ${state.location.longitude.toFixed(4)}`
    : 'No location · Auto uses fallback';

  const activeTime = simulatedTime ?? new Date();
  timeValue.textContent = `${simulatedTime ? 'Simulated' : 'Live'} · ${formatTime(activeTime)}`;
}

for (const button of modeButtons) {
  button.addEventListener('click', () => lighting.setMode(button.dataset.mode));
}

cycleModeButton.addEventListener('click', () => lighting.cycleMode());
modeSelect.addEventListener('change', () => lighting.setMode(modeSelect.value));

intensitySlider.addEventListener('input', () => lighting.setIntensity(Number(intensitySlider.value)));
$('#reset-intensity').addEventListener('click', () => lighting.resetIntensity());

$('#apply-location').addEventListener('click', () => {
  locationError.textContent = '';
  const lat = Number(latitude.value);
  const lon = Number(longitude.value);
  if (latitude.value.trim() === '' || longitude.value.trim() === '') {
    locationError.textContent = 'Enter both latitude and longitude.';
    return;
  }
  try {
    lighting.setLocation({ latitude: lat, longitude: lon });
  } catch (error) {
    locationError.textContent = error instanceof Error ? error.message : String(error);
  }
});

$('#clear-location').addEventListener('click', () => {
  latitude.value = '';
  longitude.value = '';
  locationError.textContent = '';
  lighting.setLocation(null);
});

$('#restore-demo-location').addEventListener('click', () => {
  latitude.value = String(DEMO_LOCATION.latitude);
  longitude.value = String(DEMO_LOCATION.longitude);
  locationError.textContent = '';
  lighting.setLocation(DEMO_LOCATION);
});

timeSlider.addEventListener('input', useSimulatorValue);
simulationDate.addEventListener('input', useSimulatorValue);

$('#use-real-time').addEventListener('click', () => {
  simulatedTime = null;
  syncSimulator(new Date(), false);
  lighting.refresh();
});

syncSimulator(new Date(), false);
lighting.subscribe(render);
lighting.start();
render(lighting.state);

// Keep the displayed clock reasonably current while the demo is following
// real time. Simulation mode remains completely controlled by the slider.
setInterval(() => {
  if (simulatedTime === null) syncSimulator(new Date(), false);
}, 30_000);
