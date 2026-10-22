# Getting started

## Install

```bash
npm install @blcklab/solis
```

Solis is ESM-only and supports Node.js 20+.

## Create a controller

```ts
import { createLighting } from '@blcklab/solis'

const lighting = createLighting({
  mode: 'system',
})

lighting.start()
```

In a browser, Solis writes its current state to `document.documentElement` by default. You can disable DOM output with `dom: false` if you only want the state.

## Listen for changes

```ts
const unsubscribe = lighting.subscribe((state) => {
  console.log(state.mode)
  console.log(state.resolved)
  console.log(state.phase)
  console.log(state.intensity)
})
```

Call the returned function when you no longer need the subscription:

```ts
unsubscribe()
```

## Change modes

```ts
lighting.setMode('light')
lighting.setMode('dark')
lighting.setMode('system')
lighting.setMode('auto')
```

For a single button that cycles through modes:

```ts
button.addEventListener('click', () => {
  lighting.cycleMode()
})
```

Your UI is entirely up to you. A dropdown, four icons, one icon, keyboard shortcut, command menu, or game input can all control the same controller.

## Use Auto

Auto needs a location so it can calculate sunrise and sunset:

```ts
const lighting = createLighting({
  mode: 'auto',
  location: {
    latitude: 14.5995,
    longitude: 120.9842,
  },
})

lighting.start()
```

Solis never requests location permission by itself. Your application decides where coordinates come from.

## Clean up

```ts
lighting.destroy()
```

`destroy()` removes listeners and timers created by the controller.
