import type { LightingState } from '../core/types.js';
import type { DomConfig, LightingDomTarget } from './types.js';

export function applyDomState(state: LightingState, target: LightingDomTarget, config: DomConfig = {}): void {
  const modeAttr = config.modeAttribute ?? 'data-lighting';
  const themeAttr = config.themeAttribute ?? 'data-theme';
  const phaseAttr = config.phaseAttribute ?? 'data-lighting-phase';
  target.setAttribute(modeAttr, state.mode);
  target.setAttribute(themeAttr, state.resolved);
  if (state.phase) target.setAttribute(phaseAttr, state.phase); else target.removeAttribute(phaseAttr);
  const intensityVar = config.intensityVariable ?? '--solis-intensity';
  const percentVar = config.intensityPercentVariable ?? '--solis-intensity-percent';
  target.style.setProperty(intensityVar, String(Number(state.intensity.toFixed(4))));
  target.style.setProperty(percentVar, String(Math.round(state.intensity * 100)));
  if (config.setColorScheme !== false) target.style.colorScheme = state.resolved;
}
