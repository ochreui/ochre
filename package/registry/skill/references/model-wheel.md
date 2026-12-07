# Model Wheel

Model names on a turning drum: the middle row sits on a soft fill, the rows above and below bend away and fade, and every hold the next one rolls in from above on a spring. Drag or flick it; hovering holds it.

Add: `npx ochreui@latest add model-wheel`
Import: `import { UiModelWheel } from './ui/model-wheel';`
Selector: `<ui-model-wheel>`
Docs: /components/model-wheel

## When to use
- Feature cards about picking or routing between models, or bringing your own.
- Landing pages showing the supported models in a calm, moving way.

## When not to use
- A real model picker: it reports no choice. Use Select or Segmented Control.
- Long lists: about seven rows show at a time.

## Usage

```ts
import { Component } from '@angular/core';
import { UiModelWheel } from './ui/model-wheel';

@Component({
  selector: 'app-models-card',
  imports: [UiModelWheel],
  template: `
    <article class="card">
      <ui-model-wheel />
      <h3>Every model, one dashboard</h3>
      <p>Switch per task, compare answers side by side, and keep one bill.</p>
    </article>
  `,
  styles: `
    .card {
      box-sizing: border-box; inline-size: min(360px, 100%); padding: 0 0 20px;
      border-radius: 16px; background: var(--ui-bg-surface); box-shadow: inset 0 0 0 1px var(--ui-hairline);
    }
    ui-model-wheel { inline-size: 100%; }
    h3 { margin: 0 20px; color: var(--ui-text); font-size: 15px; line-height: 22px; font-weight: 600; }
    p { margin: 4px 20px 0; color: var(--ui-text-muted); font-size: 13px; line-height: 20px; }
  `,
})
export class ModelsCard {}
```

## Rules
- inline-size min(360px, 100%), block-size 308px: 7 rows of 44px, 20 degrees apart on a 124.76px radius, perspective 560px, opacity cos(angle)^1.6.
- Turns one row down every hold ms on a spring (damping 0.69, 8 rad/s); the fill eases to the new name width over 420 ms.
- Drag: 44px per row with a magnetic detent; release projects 0.14 s of velocity and springs (0.7, 13 rad/s) to the nearest row.
- Pauses off-screen and in hidden tabs; a fresh hold on return.
- Reduced motion or --ui-motion-scale: 0: no auto turn, release lands at once, fill instant.
- Fewer than 8 models: rows fade out before the wrap at n x 10 degrees.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `models` | `readonly ModelWheelItem[]` | MODEL_WHEEL_DEFAULTS (8 sample models) | Rows from the top: { name, path, color?, darkColor?, viewBox? = '0 0 24 24' }, one path per mark; without a colour the mark follows the text. Use at least seven. |
| `hold` | `number` | 1500 | Milliseconds a model rests in the middle. |
| `label` | `string` | 'Model names rolling past on a drum, each one landing in the middle' | Accessible name (role=img). Empty hides it from assistive tech. |

## ModelWheelItem

| Field | Type | Description |
| --- | --- | --- |
| `name` | `string` | Row text. |
| `path` | `string` | One SVG path for the mark. |
| `color` | `string (optional)` | Mark fill: any CSS colour. Left out, the mark follows the row's text colour. |
| `darkColor` | `string (optional)` | Mark fill in dark mode. Default: color. |
| `viewBox` | `string (optional)` | The mark's SVG viewBox. Default: '0 0 24 24'. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-model-wheel-fill` | `light-dark(var(--ui-bg-muted), color-mix(in srgb, var(--ui-bg-muted) 62%, var(--ui-bg-canvas)))` | Fill behind the middle row. |
| `--ui-model-wheel-radius` | `var(--ui-radius-lg)` | Corners of the fill. |

## Accessibility
- Host role=img with aria-label from label; fill and drum aria-hidden, mark SVGs not focusable.
- Empty label: aria-hidden host, no role.
- Side rows use --ui-text-muted before the fade; sample marks are at least 3:1 on the page in both themes.
- Mouse hover holds it; forced colors outline the fill.
