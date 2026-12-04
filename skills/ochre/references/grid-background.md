# Grid Background

A fine line grid that drifts slowly behind your content, fades out toward the edges and is uncovered once by a circle growing from the centre when it first comes into view.

Add: `npx ochreui@latest add grid-background`
Import: `import { UiGridBackground } from './ui/grid-background';`
Selector: `<ui-grid-background>`
Docs: /components/grid-background

## When to use
- Hero sections and feature headers that want a quiet, technical backdrop.
- Empty states and panels that look too flat on a plain fill.

## When not to use
- Behind dense text or data tables.
- Several moving backgrounds on one screen: one per view.

## Usage

```ts
import { Component } from '@angular/core';
import { UiButton } from './ui/button';
import { UiGridBackground } from './ui/grid-background';

@Component({
  selector: 'app-launch-hero',
  imports: [UiGridBackground, UiButton],
  template: `
    <ui-grid-background class="hero" [size]="48" direction="diagonal">
      <section>
        <h1>Release 3.0 is out</h1>
        <p>Scheduled runs, shared prompts and a faster editor, in one update.</p>
        <button uiButton>Read the changelog</button>
      </section>
    </ui-grid-background>
  `,
  styles: `
    .hero { min-block-size: 480px; border-radius: 20px; background: var(--ui-bg-surface); box-shadow: inset 0 0 0 1px var(--ui-hairline); }
    section { display: grid; place-content: center; justify-items: center; gap: 12px; padding: 24px; text-align: center; }
    h1 { margin: 0; font-size: 32px; line-height: 1.15; font-weight: 600; letter-spacing: -0.03em; }
    p { max-inline-size: 340px; margin: 0 0 8px; color: var(--ui-text-muted); font-size: 15px; line-height: 1.5; }
  `,
})
export class LaunchHero {}
```

## Rules
- Project one element: it fills the box. Give the host a height through your class, or let the content size it.
- Corners, fill and frame come from your own class.
- Drift pauses off-screen and in hidden tabs; reduced motion: still, no reveal.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `size` | `number` | 48 | Cell size in px. |
| `speed` | `number` | 3 | Seconds to drift one cell; 0 keeps it still. |
| `direction` | `GridBackgroundDirection` | 'diagonal' | up, down, left, right or diagonal (top right to bottom left). Physical in RTL. |
| `reveal` | `boolean` | true | Uncover with a circle from the centre, once, at 20% in view (or 20% of the viewport for tall boxes). |
| `fade` | `number` | 70 | Edge fade end, % of the distance to the corners; full strength to 30% of it. |
| `color` | `string \| null` | null | Line colour for this grid; sets --ui-grid-background-line. |

## GridBackgroundDirection

`type GridBackgroundDirection = 'up' | 'down' | 'left' | 'right' | 'diagonal'`

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-grid-background-line` | `color-mix(in srgb, var(--ui-text) 8%, transparent)` | Line colour; follows the theme. |

## Accessibility
- Grid layer aria-hidden with pointer-events: none.
- Projected content on its own layer above, in reading order, interactive.
- Forced colors: grid hidden.
