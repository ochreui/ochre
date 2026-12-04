# Model Orbit

A slanted model-gateway illustration: model makers on a tilted track around a hub, wired to it by blue beams with sparks running in; drag or use the arrow keys to turn it, point at a logo for its name.

Add: `npx ochreui@latest add model-orbit`
Import: `import { UiModelOrbit, UiModelOrbitLogo } from './ui/model-orbit';`
Selector: `<ui-model-orbit>`
Docs: /components/model-orbit

## When to use
- A hero or feature section about one gateway, router or SDK that reaches many AI models or providers.
- Wide cards and landing sections that want a calm illustration with a little life in it.

## When not to use
- Small cards: it is wide (16 : 9) and the logos need room.

## Usage

```ts
import { Component } from '@angular/core';
import { UiModelOrbit } from './ui/model-orbit';

@Component({
  selector: 'app-gateway-hero',
  imports: [UiModelOrbit],
  template: `
    <section class="hero">
      <h2>One endpoint, every model</h2>
      <p>Route each request to the model that fits it, and switch providers without touching your code.</p>
      <ui-model-orbit class="orbit" />
    </section>
  `,
  styles: `
    .hero { box-sizing: border-box; max-inline-size: 960px; margin-inline: auto; padding: 32px 16px; text-align: center; }
    h2 { margin: 0; color: var(--ui-text); font-size: 24px; line-height: 32px; font-weight: 600; }
    p { margin: 8px auto 0; max-inline-size: 460px; color: var(--ui-text-muted); font-size: 14px; line-height: 22px; }
    .orbit { margin: 8px auto 0; }
  `,
})
export class GatewayHero {}
```

## Rules
- 16 : 9 box, inline-size min(760px, 100%) on a 960 × 540 viewBox; set another width with your own class.
- One root width of drag = 180° of turn; release glides with geometric decay, no snapping.
- Tooltip only for mouse pointers on hover-capable devices; 140 ms fade and 4 px rise, removed instantly.
- Sparks pause off-screen and in hidden tabs and restart from scratch when back.
- Reduced motion or --ui-motion-scale: 0: no sparks, no glide, no tooltip animation.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `models` | `readonly ModelOrbitItem[]` | MODEL_ORBIT_DEFAULTS: eight invented makers (Aurelia … Pike) | Makers around the ring, evenly spaced, the first in front. Clamped to 12; with none only the track and hub are drawn. |
| `numbers` | `boolean` | true | Shows the small zero-padded numbers beside the tiles. |
| `draggable` | `boolean` | true | Drag sideways or press ←/→ (when focused) to turn the ring; it glides to a stop. Off: not focusable, normal cursor, ring fixed; sparks still run. |
| `label` | `string` | 'A ring of AI model makers, each wired to a central hub – drag or use the arrow keys to spin it' | Accessible name (role=img). Empty makes it decorative: aria-hidden and not focusable. |

## ModelOrbitItem

| Field | Type | Description |
| --- | --- | --- |
| `name` | `string` | Shown in the tooltip. |
| `logo` | `string \| undefined` | Image URL drawn in the 24 × 24 logo box. |

## ModelOrbitLogoContext

| Field | Type | Description |
| --- | --- | --- |
| `$implicit` | `ModelOrbitItem` | The model of this tile. |
| `index` | `number` | Its position in models. |

## Template: uiModelOrbitLogo

Draws every tile's logo in its 24 × 24 box, leaning back with the tile. A model with a logo URL uses the image instead. Context: `{ $implicit: ModelOrbitItem; index: number }`.

```html
<ui-model-orbit [models]="models">
  <ng-template uiModelOrbitLogo let-model>
    <svg viewBox="0 0 24 24">…</svg>
  </ng-template>
</ui-model-orbit>
```

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-model-orbit-beam` | `blue (--ui-blue-light; deeper mix in dark)` | Beams, thin rings and the hub mark. |
| `--ui-model-orbit-spark` | `blue (brighter mix in dark)` | Sparks. |
| `--ui-model-orbit-halo` | `blue at 15% (20% dark)` | Glow around the hub, fading to its edge. |
| `--ui-model-orbit-track` | `text colour at 4% (5% dark)` | The tilted track. |
| `--ui-model-orbit-tile` | `light-dark(--ui-bg-surface, canvas + 8% text)` | Tile fill. |
| `--ui-model-orbit-hub` | `light-dark(--ui-bg-surface, darkened canvas)` | Hub puck. |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | Focuses the illustration (ring on :focus-visible only). |
| ArrowLeft / ArrowRight | Turns the ring half a step (180°/n) at once; → moves the front tiles right. Not mirrored in RTL. |

## Accessibility
- Host role=img with aria-label from label, tabindex=0 when draggable; the SVG and tooltip are aria-hidden.
- Empty label: aria-hidden host, no role, no tabindex.
- Numbers use --ui-text-muted; forced colors give the tooltip a system border and background.
