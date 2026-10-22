import type { LightingMode } from './types.js';

/**
 * The built-in Solis mode sequence. UI is intentionally not implied: an app
 * can map this sequence to one icon, four buttons, a select, a shortcut, or
 * any other trigger.
 */
export const LIGHTING_MODES = Object.freeze([
  'system',
  'light',
  'dark',
  'auto',
] as const satisfies readonly LightingMode[]);

export function isLightingMode(value: unknown): value is LightingMode {
  return typeof value === 'string'
    && (LIGHTING_MODES as readonly string[]).includes(value);
}

/**
 * Validate and copy a caller-defined mode sequence. Custom sequences may use
 * all modes or a subset, but they must contain at least one unique valid mode.
 */
export function normalizeLightingModeOrder(
  order: readonly LightingMode[] = LIGHTING_MODES,
): readonly LightingMode[] {
  if (!Array.isArray(order) || order.length === 0) {
    throw new TypeError('Lighting mode order must contain at least one mode.');
  }

  const normalized: LightingMode[] = [];
  const seen = new Set<LightingMode>();

  for (const mode of order) {
    if (!isLightingMode(mode)) {
      throw new TypeError(`Invalid lighting mode in order: ${String(mode)}`);
    }
    if (seen.has(mode)) {
      throw new TypeError(`Lighting mode order contains a duplicate mode: ${mode}`);
    }
    seen.add(mode);
    normalized.push(mode);
  }

  return Object.freeze(normalized);
}

/**
 * Return the next mode in a sequence without mutating any controller state.
 * If the current mode is not part of a custom subset, the first mode becomes
 * the re-entry point for that trigger implementation.
 */
export function nextLightingMode(
  current: LightingMode,
  order: readonly LightingMode[] = LIGHTING_MODES,
): LightingMode {
  if (!isLightingMode(current)) {
    throw new TypeError(`Invalid current lighting mode: ${String(current)}`);
  }
  const sequence = normalizeLightingModeOrder(order);
  const index = sequence.indexOf(current);
  return sequence[index < 0 ? 0 : (index + 1) % sequence.length] as LightingMode;
}

/** Same as nextLightingMode(), but walks the sequence in reverse. */
export function previousLightingMode(
  current: LightingMode,
  order: readonly LightingMode[] = LIGHTING_MODES,
): LightingMode {
  if (!isLightingMode(current)) {
    throw new TypeError(`Invalid current lighting mode: ${String(current)}`);
  }
  const sequence = normalizeLightingModeOrder(order);
  const index = sequence.indexOf(current);
  if (index < 0) return sequence[sequence.length - 1] as LightingMode;
  return sequence[(index - 1 + sequence.length) % sequence.length] as LightingMode;
}
