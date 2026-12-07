# Glow Cloud

A small living mascot: a glowing cloud with pill eyes on a red-to-orange or blue-to-cyan sky that floats, looks around, blinks, follows the mouse and bounces with a wink when pressed.

Add: `npx ochreui@latest add glow-cloud`
Import: `import { UiGlowCloud } from './ui/glow-cloud';`
Selector: `<ui-glow-cloud>`
Docs: /components/glow-cloud

## When to use
- A friendly face for an assistant, an AI feature or a cloud product: app icon, empty state, feature card.
- Landing pages that want a calm living mascot instead of a static logo.

## When not to use
- Below about 48px, where the glow and eyes get lost.
- Brands far from blue or orange.

## Usage

```ts
import { Component } from '@angular/core';
import { UiGlowCloud } from './ui/glow-cloud';

@Component({
  selector: 'app-assistant-card',
  imports: [UiGlowCloud],
  template: `
    <article>
      <ui-glow-cloud color="blue" class="art" />
      <h3>Say hello to Nimbus</h3>
      <p>Your workspace helper drafts replies, sorts the inbox and keeps notes from every call.</p>
    </article>
  `,
  styles: `
    article { box-sizing: border-box; inline-size: min(320px, 100%); padding: 12px 12px 20px; border-radius: 20px; background: var(--ui-bg-surface); box-shadow: inset 0 0 0 1px var(--ui-hairline); }
    .art { inline-size: 100%; border-radius: 12px; }
    h3 { margin: 16px 8px 4px; color: var(--ui-text); font-size: 16px; line-height: 24px; font-weight: 600; }
    p { margin: 0 8px; color: var(--ui-text-muted); font-size: 14px; line-height: 20px; }
  `,
})
export class AssistantCard {}
```

## Rules
- Square, min(380px, 100%) by default; the drawing is min(380px, 78%) of the width, centred.
- To fill a box, set width and height and aspect-ratio: auto in your class.
- Script-driven motion: 5.7s float cycle, random glances and blinks, mouse follow, bounce and wink on press.
- Runs only on screen in a visible tab and carries on from the same pose; reduced motion or --ui-motion-scale: 0 keeps it fully still, with no press reaction.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `color` | `GlowCloudColor` | 'orange' | Red-to-orange or blue-to-cyan sky; the body follows. |
| `background` | `boolean` | true | Fill the box with the sky; false leaves the cloud on your own background. |
| `followPointer` | `boolean` | true | Eyes, lean and highlight follow the mouse over the host. Never on touch. |
| `label` | `string \| null \| undefined` | undefined | Accessible name; defaults to a short description. Empty string: aria-hidden decoration. |

## GlowCloudColor

`type GlowCloudColor = 'blue' | 'orange'`

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-glow-cloud-sky-top` | `deep red / deep blue (deeper in dark)` | Sky colour at the top. |
| `--ui-glow-cloud-sky-bottom` | `warm orange / light cyan` | Sky colour at the bottom. |
| `--ui-glow-cloud-bloom` | `soft peach / cyan light` | Glow behind the cloud, up and right of centre. |
| `--ui-glow-cloud-body` | `#f4512f / #00a0ff (orange / blue)` | Centre of the glowing body. |
| `--ui-glow-cloud-body-mid` | `#fb7b48 / #19b2ff (orange / blue)` | Middle of the body. |
| `--ui-glow-cloud-rim` | `#ffbd8e / #6dd4ff (orange / blue)` | Outer edge of the body, inside the white glow. |
| `--ui-glow-cloud-shine` | `#ffb398 / #9fe0ff (orange / blue)` | Highlight on the top lobe. |
| `--ui-glow-cloud-eye` | `#fff8f3 / #f3faff (orange / blue)` | The eyes. |
| `--ui-glow-cloud-eye-low` | `#ffe5d6 / #d6ecff (orange / blue)` | Lower half of each eye. |
| `--ui-glow-cloud-eye-rim` | `#eda48c / #8fbdea (orange / blue)` | Thin rim around each eye. |
| `--ui-glow-cloud-shadow` | `#a4230e / #14408c (orange / blue)` | Ground shadow. |

## Accessibility
- Host role=img with one aria-label; the SVG is aria-hidden and not focusable.
- Empty label: host aria-hidden, purely decorative.
- Not focusable; a press only animates.
- Motion pauses off-screen, in hidden tabs and with reduced motion (or --ui-motion-scale: 0).
- Forced colors: sky and cloud keep their colours (forced-color-adjust: none).
