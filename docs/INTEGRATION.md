# Integration

## Bring your own trigger

Solis does not require a specific theme switcher.

Four buttons can call `setMode()` directly:

```ts
lightButton.onclick = () => lighting.setMode('light')
darkButton.onclick = () => lighting.setMode('dark')
systemButton.onclick = () => lighting.setMode('system')
autoButton.onclick = () => lighting.setMode('auto')
```

A single icon can cycle modes:

```ts
modeButton.onclick = () => lighting.cycleMode()
```

A dropdown works too:

```ts
select.onchange = () => lighting.setMode(select.value)
```

Long-press, popovers, sliders, framework components, and keyboard shortcuts belong to your application. They only need to call the Solis API.

## DOM output

When browser DOM output is enabled, Solis publishes state as attributes and CSS variables on the target element:

```html
<html
  data-lighting="auto"
  data-theme="dark"
  data-lighting-phase="night"
  style="--solis-intensity: 0.25; --solis-intensity-percent: 25; color-scheme: dark;"
>
```

Use those values in your own CSS:

```css
:root {
  --app-bg: #ffffff;
  --app-fg: #111827;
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

Solis intentionally does not ship a palette or reset your application's styles.

## Custom DOM names

If your application already owns `data-theme` or similar attributes, rename Solis's output:

```ts
createLighting({
  dom: {
    modeAttribute: 'data-app-lighting',
    themeAttribute: 'data-app-theme',
    phaseAttribute: 'data-app-phase',
    intensityVariable: '--app-intensity',
    intensityPercentVariable: '--app-intensity-percent',
    setColorScheme: false,
  },
})
```

Set `dom: false` for a completely headless controller.

## Persistence

Persistence is optional:

```ts
createLighting({ storage: 'local' })
createLighting({ storage: 'session' })
createLighting({ storage: false })
```

Solis stores the requested mode and optional intensity override. Coordinates are not persisted.

## SSR and Node

Importing Solis does not access browser globals at module evaluation time.

For pure logic:

```ts
import { resolveLighting } from '@blcklab/solis/core'
```

For a headless controller:

```ts
import { createLighting } from '@blcklab/solis'

const lighting = createLighting({
  mode: 'system',
  dom: false,
})
```

The root TypeScript declarations do not require the DOM library, so Node-only projects can import Solis with `lib: ["ES2022"]`.

## Auto icon

Solis includes its Auto icon as both code and an asset:

```ts
import { autoIconSvg } from '@blcklab/solis/icons'
```

```text
@blcklab/solis/icons/auto.svg
```

The SVG uses `currentColor`, so it follows the color of your UI.
