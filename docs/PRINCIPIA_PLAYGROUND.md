# Solis Lighting Studio

The Principia integration pins Solis 0.2.0 and Helios 1.1.6. The default collection imports `dist/core/index.js` rather than the root controller entry, which has a bare Helios dependency. Geographic Solar declares Helios as a separate runtime import. All core calculations use the actual Solis resolver; the landscape is a host-owned illustration, not a physical sun-position model.

## Examples

- Lighting Studio: deterministic 06:00–18:00 solar day, mode switching and a sampled intensity curve.
- Phase Atlas: four fixed time samples, adjustable transition window.
- Intensity Laboratory: automatic intensity versus a manual preference.
- Mode Laboratory: default/custom mode cycles and simulated OS theme.
- Fallback Observatory: polar and missing-location scenarios.
- Geographic Solar Lab: Helios-derived solar events and Solis phase resolution. Input date/time is browser-local; output also shows the chosen city's time zone. Solar day boundaries follow the provider's calendar semantics, not a bespoke timezone engine.

The headless examples do not exercise the `createLighting` controller, native DOM publishing, persistence or automatic scheduling. The existing repository demo is the appropriate place for those features (`npm ci`, `npm run build`, `npm run demo`). The integration does not change sandbox security or add dependencies to package.json.

## Validate

```bash
node scripts/verify-principia-solis.mjs
CHECK_DIR=$(mktemp -d)
npm install --prefix "$CHECK_DIR" --no-save --ignore-scripts @blcklab/solis@0.2.0 @blcklab/helios@1.1.6
node scripts/verify-principia-solis.mjs "$CHECK_DIR/node_modules/@blcklab"
```

Before publishing, verify all six example index.html files are tracked, run each example in Principia and exercise its controls. For the portfolio, open Lighting Studio, choose Dawn or Dusk and expand the preview.
