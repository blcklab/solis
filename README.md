# Solis

Solis is a small, framework-agnostic lighting library for JavaScript and TypeScript.

It supports four modes:

- `system` — follow the operating system theme.
- `light` — always use light mode.
- `dark` — always use dark mode.
- `auto` — follow sunrise and sunset for a location using `@blcklab/helios`.

Solis is headless. It does not force a switcher, component library, CSS framework, palette, or UI pattern on your app.

## Install

```bash
npm install @blcklab/solis
```

Solis is ESM-only and supports Node.js 20+.

## Quick start

```ts
import { createLighting } from '@blcklab/solis'

const lighting = createLighting({
  mode: 'auto',
  location: {
    latitude: 14.5995,
    longitude: 120.9842,
  },
})

lighting.start()

lighting.subscribe((state) => {
  console.log(state.mode)      // auto
  console.log(state.resolved)  // light | dark
  console.log(state.phase)     // dawn | day | dusk | night | null
  console.log(state.intensity) // 0..1
})
```

Solis never requests geolocation by itself. Your application supplies coordinates when it wants to use Auto.

## Use any trigger you want

Direct selection:

```ts
lighting.setMode('light')
lighting.setMode('dark')
lighting.setMode('system')
lighting.setMode('auto')
```

One-button cycling:

```ts
button.addEventListener('click', () => {
  lighting.cycleMode()
})
```

A dropdown, four icons, one icon, keyboard shortcut, long-press interaction, command menu, or game input can all control the same Solis instance.

## Intensity

Auto also produces an intensity signal that your design can use however it wants.

```ts
lighting.setIntensity(70)
lighting.resetIntensity()
```

This is a design value, not physical monitor brightness. Solis does not apply a global `filter: brightness()`.

## Browser output

By default, a started browser controller publishes useful attributes and variables on the document root:

```html
<html
  data-lighting="auto"
  data-theme="dark"
  data-lighting-phase="night"
  style="--solis-intensity: 0.25; --solis-intensity-percent: 25;"
>
```

Your CSS decides what those values mean:

```css
:root {
  --app-bg: white;
  --app-fg: #111;
}

:root[data-theme='dark'] {
  --app-bg: #0b1020;
  --app-fg: #f8fafc;
}

body {
  background: var(--app-bg);
  color: var(--app-fg);
}
```

Set `dom: false` if you only want the headless state.

## Persistence

Persistence is optional:

```ts
createLighting({ storage: 'local' })
createLighting({ storage: 'session' })
createLighting({ storage: false })
```

Solis stores user lighting preferences, not coordinates.

## Docs

- [Getting started](https://github.com/blcklab/solis/blob/master/docs/GETTING_STARTED.md)
- [Modes and Auto](https://github.com/blcklab/solis/blob/master/docs/MODES.md)
- [API](https://github.com/blcklab/solis/blob/master/docs/API.md)
- [Integration](https://github.com/blcklab/solis/blob/master/docs/INTEGRATION.md)

A complete framework-free demo is available in the [GitHub repository](https://github.com/blcklab/solis/tree/master/demo).

## Development

```bash
npm ci
npm run check
```

Optional browser tests:

```bash
npx playwright install chromium firefox webkit
npm run test:e2e
```

## License

MIT
