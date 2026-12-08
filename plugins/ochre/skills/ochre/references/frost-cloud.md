# Frost Cloud

A frosted white cloud mascot with cut-out eyes on a blue or red-orange sky: it floats, breathes, glances around, blinks, follows the pointer and bounces with a wink when pressed.

Add: `npx ochreui@latest add frost-cloud`
Import: `import { UiFrostCloud } from './ui/frost-cloud';`
Selector: `<ui-frost-cloud>`
Docs: /components/frost-cloud

## When to use
- A friendly face for an assistant, an AI feature or a cloud product: app icon, empty state, feature card.
- Landing pages that want a calm, living mascot instead of a static logo.

## When not to use
- Sizes under about 48 px.
- Brands far from blue or orange.

## Usage

```ts
import { Component } from '@angular/core';
import { UiFrostCloud } from './ui/frost-cloud';

@Component({
  selector: 'app-helper-card',
  imports: [UiFrostCloud],
  template: `
    <article>
      <ui-frost-cloud class="art" color="orange" label="Nimbus, the helper for this workspace" />
      <h3>Say hello to Nimbus</h3>
      <p>Ask about your files, your calendar or the last meeting.</p>
    </article>
  `,
  styles: `
    article {
      box-sizing: border-box; inline-size: min(320px, 100%); overflow: hidden;
      border-radius: 18px; background: var(--ui-bg-surface); box-shadow: inset 0 0 0 1px var(--ui-hairline);
    }
    .art { inline-size: 100%; }
    h3 { margin: 16px 20px 4px; color: var(--ui-text); font-size: 16px; line-height: 24px; font-weight: 600; }
    p { margin: 0 20px 20px; color: var(--ui-text-muted); font-size: 14px; line-height: 20px; }
  `,
})
export class HelperCard {}
```

## Rules
- Square, min(380px, 100%) by default; set width and height through your class and the sky fills the box, cloud centred up to 380px.
- Orange defaults come from data-color=orange on the host; the hooks override both colours.
- Runs only on screen in a visible tab and resumes where it stopped; reduced motion or --ui-motion-scale: 0 keeps it fully still and ignores presses.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `color` | `FrostCloudColor` | 'blue' | Blue-to-cyan or red-to-orange sky; haze and eyes follow. |
| `background` | `boolean` | true | Paint the sky over the whole box; off, a soft coloured edge on your surface. |
| `followPointer` | `boolean` | true | Eyes follow the pointer while it is over the box. |
| `label` | `string \| null \| undefined` | undefined | Accessible name; defaults to a short description. Empty string: aria-hidden decoration. |

## FrostCloudColor

`type FrostCloudColor = 'blue' | 'orange'`

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-frost-cloud-sky-top` | `light-dark(#2577ea, #165ac9)` | Sky top. |
| `--ui-frost-cloud-sky-bottom` | `light-dark(#4ac7f5, #2aa5e5)` | Sky bottom. |
| `--ui-frost-cloud-sky-glow` | `light-dark(rgb(120 215 252 / 0.5), rgb(96 192 246 / 0.45))` | Soft light behind the cloud. |
| `--ui-frost-cloud-tint` | `#a2d1f6` | Lower-body haze; edge glow without a sky. |
| `--ui-frost-cloud-eye` | `#5ccaf9` | Eye colour (top a step deeper). |
| `--ui-frost-cloud-shadow` | `light-dark(#1a66c8, #0b3f96)` | Ground shadow. |

## Accessibility
- Host role=img with one aria-label; the SVG is aria-hidden.
- Not focusable; pressing only animates.
- Empty label: aria-hidden, no role.
- forced-color-adjust: none keeps the sky in forced colors.
