# Changelog

## 0.2.0

- Keep repository docs and demo out of the npm package.

### Added

- Trigger-agnostic mode controls for `system`, `light`, `dark`, and `auto`.
- `cycleMode()` for single-trigger interfaces.
- Pure mode helpers such as `nextLightingMode()` and `previousLightingMode()`.
- Custom mode order/subset support.
- A demo showing one-icon cycling, four direct buttons, a native select, intensity controls, and live Auto time simulation.
- Node-only TypeScript compatibility for the root package without requiring DOM typings.

### Improved

- Auto mode integration with `@blcklab/helios@1.1.6`.
- Demo startup and local asset loading.
- Solar fallback behavior when location or solar data is unavailable.
- Browser lifecycle handling, persistence safety, and SSR/headless usage.

## 0.1.0

### Added

- Initial `createLighting()` controller.
- `system`, `light`, `dark`, and solar-aware `auto` modes.
- Solar phases, automatic intensity, and user intensity override.
- Optional local/session/custom persistence.
- Configurable DOM attributes and CSS variables.
- Headless core utilities and the Solis Auto icon.
