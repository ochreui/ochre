# Logo Marquee

The endless "Trusted by" strip: a seamless loop of logos that eases to a stop on hover or focus, scrubs with inertia, and lifts the hovered logo to its colour.

Add: `npx ochreui@latest add logo-marquee`
Import: `import { UiLogoMarquee, UiLogo } from './ui/logo-marquee';`
Selector: `<ui-logo-marquee>`
Docs: /components/logo-marquee

## When to use
- A "Trusted by" strip under a hero or above pricing.
- More customer, partner or integration logos than fit in one calm row.

## When not to use
- Three to five logos: a static centred row.
- Logos people compare or click through: use a grid.

## Usage

```ts
import { Component } from '@angular/core';
import { UiLogo, UiLogoMarquee } from './ui/logo-marquee';

@Component({
  selector: 'app-trusted-by',
  imports: [UiLogoMarquee, UiLogo],
  template: `
    <section class="trusted">
      <p>Trusted by teams at</p>
      <ui-logo-marquee [rows]="2" [speed]="36" labels="beside" label="Companies that use the product">
        <ng-template uiLogo name="Kestro">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5 22.5 21h-21Z" /></svg>
        </ng-template>
        <ng-template uiLogo name="Tidel" color="var(--ui-hue-blue)">
          <svg viewBox="0 0 24 24" fill="currentColor"><rect x="2" y="4" width="20" height="4" rx="2" /><rect x="5" y="10" width="17" height="4" rx="2" /><rect x="8" y="16" width="14" height="4" rx="2" /></svg>
        </ng-template>
        <ng-template uiLogo name="Lumora" color="var(--ui-hue-amber)" [scale]="0.9">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M14.5 2.3a10 10 0 1 0 7.2 12.2A8 8 0 0 1 14.5 2.3Z" /></svg>
        </ng-template>
        <ng-template uiLogo name="Solvane" color="var(--ui-hue-red)">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M11 2a9 9 0 0 0-9 9h9ZM13 2a9 9 0 0 1 9 9h-9ZM11 22a9 9 0 0 1-9-9h9ZM13 22a9 9 0 0 0 9-9h-9Z" /></svg>
        </ng-template>
        <ng-template uiLogo name="Vantly" color="var(--ui-hue-cyan)">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M2 4h5.5L12 13.5 16.5 4H22L12 21Z" /></svg>
        </ng-template>
        <ng-template uiLogo name="Hexon" color="var(--ui-hue-orange)" href="/customers/hexon">
          <svg viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="m12 1.5 9.5 5.25v10.5L12 22.5l-9.5-5.25V6.75Zm0 4.2L6.3 8.85v6.3L12 18.3l5.7-3.15v-6.3Z" /></svg>
        </ng-template>
      </ui-logo-marquee>
    </section>
  `,
  styles: `
    .trusted { display: grid; gap: 24px; }
    .trusted p { margin: 0; text-align: center; color: var(--ui-text-muted); font-size: 11px; letter-spacing: 0.5px; text-transform: uppercase; }
  `,
})
export class TrustedBy {}
```

## Rules
- Logos are <ng-template uiLogo>, because the loop stamps each one several times.
- Give inline SVGs a viewBox and fill="currentColor"; set color for the hover hue.
- Put the caption outside the strip; use [(paused)] for a visible pause control.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `speed` | `number` | 40 | Pixels per second; the same pace at any width. |
| `direction` | `LogoMarqueeDirection` | 'left' | First row travel; a second row runs the other way. Physical in RTL too. |
| `rows` | `1 \| 2` | 1 | Two rows split the logos alternately (1st, 3rd… / 2nd, 4th…). |
| `gap` | `number` | 56 | Px between logos; × 0.62 when the strip is 520px wide or less. |
| `pauseOnHover` | `boolean` | true | Ease to a stop under the mouse. Keyboard focus always stops it. |
| `grayscale` | `boolean` | true | Muted logos; the hovered one lifts to its colour. Off: full colour, others dim on hover. |
| `labels` | `LogoMarqueeLabels` | 'none' | Name beside the mark, below it, or for screen readers only. |
| `label` | `string` | 'Logos of companies using the product' | Accessible name of the region. |
| `paused` | `boolean (model)` | false | Two-way. Stops the strip; a touch tap toggles it. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `pausedChange` | `boolean` | Emitted when a touch tap toggles paused. |

## LogoMarqueeDirection

`type LogoMarqueeDirection = 'left' | 'right'`

## LogoMarqueeLabels

`type LogoMarqueeLabels = 'none' | 'below' | 'beside'`

## Template: uiLogo

One logo per <ng-template>, in order. Inputs: name (required), color, scale (1), href, src. Inline SVG fills with currentColor; an empty template uses src, else a letter tile. Context: `none`.

```html
<ng-template uiLogo name="Tidel" color="var(--ui-hue-blue)" [scale]="0.9" href="/customers/tidel">
  <svg viewBox="0 0 24 24" fill="currentColor">…</svg>
</ng-template>
<ng-template uiLogo name="Kiteo" src="/logos/kiteo.svg" />
```

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-logo-marquee-ink` | `var(--ui-text-muted)` | Marks and names at rest. |
| `--ui-logo-marquee-fade` | `min(20%, 168px); Classic min(14%, 120px)` | Soft fade width at each end. |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | Focuses the strip or each linked logo; the strip stops while focus is inside. |
| ← / → | Glides the logos about 150px, then settles. |

## Accessibility
- Region named by label; one real list, loop copies aria-hidden with their links out of the tab order.
- Hover, keyboard focus, a touch tap and the paused model stop the motion (WCAG 2.2.2).
- One Tab stop without links; with links, each link is a stop and glides clear of the fade.
- Rest ink is --ui-text-muted; hovered names go to --ui-text.
- Forced colors: system text colours, fade kept. Reduced motion or --ui-motion-scale: 0: a still, centred, wrapping list.
