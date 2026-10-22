# Modes and Auto

Solis has four requested modes.

| Mode | What it does |
| --- | --- |
| `system` | Follows the operating system color preference. |
| `light` | Always resolves to light. |
| `dark` | Always resolves to dark. |
| `auto` | Uses sunrise and sunset for the supplied location. |

The requested mode and the resolved theme are separate. For example, `mode` can be `auto` while `resolved` is currently `dark`.

## Auto mode

Auto is powered by `@blcklab/helios`. Solis uses the supplied coordinates and current time to determine the current solar phase.

Possible phases are:

```text
dawn
day
dusk
night
```

If solar data is unavailable, `phase` is `null` and Auto uses the configured fallback. The default fallback is `system`.

```ts
const lighting = createLighting({
  mode: 'auto',
  fallback: 'system',
  location: { latitude: 35.6762, longitude: 139.6503 },
})
```

## Transition window

By default, Solis uses a 30-minute transition window around sunrise and sunset.

```ts
createLighting({
  mode: 'auto',
  transitionMinutes: 30,
  location: { latitude: 51.5072, longitude: -0.1276 },
})
```

Set it to `0` if you want the theme to switch exactly at the solar events.

## Intensity

Solis also provides a normalized intensity signal. This is for your design system; it does not change monitor brightness and does not apply a page-wide brightness filter.

```ts
lighting.setIntensity(70) // 70%
lighting.resetIntensity() // return to automatic intensity
```

State exposes:

- `automaticIntensity` — Solis's current `0..1` suggestion.
- `intensityPreference` — the user's override, or `null` when automatic.
- `intensity` — the final effective `0..1` value.

Use it however your design needs: ambient decorations, shadows, glow strength, background detail, or any other visual token.
