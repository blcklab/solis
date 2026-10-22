# API

## `createLighting(options?)`

Creates a lighting controller.

```ts
import { createLighting } from '@blcklab/solis'

const lighting = createLighting({
  mode: 'system',
})
```

Useful options:

```ts
interface CreateLightingOptions {
  mode?: 'auto' | 'system' | 'light' | 'dark'
  fallback?: 'system' | 'light' | 'dark'
  location?: { latitude: number; longitude: number } | null
  intensity?: number | null
  transitionMinutes?: number
  storage?: 'local' | 'session' | false | StorageAdapter
  storageKey?: string
  solarProvider?: SolarProvider
  clock?: Clock
  environment?: BrowserEnvironment
  dom?: DomConfig | false
}
```

`intensity` is supplied as a percentage from `0` to `100`.

## Controller

```ts
interface LightingController {
  readonly state: LightingState
  start(): LightingController
  setMode(mode: LightingMode): void
  cycleMode(order?: readonly LightingMode[]): LightingMode
  setIntensity(percent: number): void
  resetIntensity(): void
  setLocation(location: GeoLocation | null): void
  subscribe(listener: (state: LightingState) => void): () => void
  refresh(): void
  destroy(): void
}
```

### `setMode(mode)`

Select a mode directly.

```ts
lighting.setMode('auto')
```

### `cycleMode(order?)`

Move to the next mode. The default order is:

```text
system → light → dark → auto → system
```

You can provide your own order:

```ts
lighting.cycleMode(['light', 'dark', 'auto'])
```

### `setIntensity(percent)`

Set a user intensity override.

```ts
lighting.setIntensity(65)
```

### `resetIntensity()`

Remove the user override and return to Solis's automatic intensity.

### `setLocation(location)`

Update the coordinates used by Auto.

```ts
lighting.setLocation({ latitude: 40.7128, longitude: -74.006 })
```

Pass `null` to clear the location.

### `subscribe(listener)`

Receive state changes. The returned function unsubscribes the listener.

### `refresh()`

Recalculate immediately. This is useful when a host-controlled clock or environment changes.

### `destroy()`

Remove listeners and scheduled work owned by the controller.

## State

Important state fields:

```ts
interface LightingState {
  mode: 'auto' | 'system' | 'light' | 'dark'
  resolved: 'light' | 'dark'
  phase: 'dawn' | 'day' | 'dusk' | 'night' | null
  automaticIntensity: number
  intensityPreference: number | null
  intensity: number
  nextChange: Date | null
}
```

## Core helpers

Pure helpers are available from `@blcklab/solis/core`:

```ts
import {
  LIGHTING_MODES,
  nextLightingMode,
  previousLightingMode,
  resolveLighting,
} from '@blcklab/solis/core'
```

Use the core entry when you want deterministic, headless behavior without browser integration.
