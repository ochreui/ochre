# Lead Sourcing

A small card illustration: an assistant tile linked by a thin line to a source app on each side, among four fading empty tiles. Every 3.6s a coloured shine runs along the line from left to right.

Add: `npx ochreui@latest add lead-sourcing`
Import: `import { UiLeadSourcing } from './ui/lead-sourcing';`
Selector: `<ui-lead-sourcing>`
Docs: /components/lead-sourcing

## When to use
- A step or feature card about gathering leads or data from a few sources.
- Integration sections showing your product joined to two apps people already use.

## When not to use
- Suggesting integrations you do not offer: put your real sources in logos.

## Usage

```ts
import { Component } from '@angular/core';
import { UiLeadSourcing } from './ui/lead-sourcing';

@Component({
  selector: 'app-prospecting-card',
  imports: [UiLeadSourcing],
  template: `
    <article>
      <ui-lead-sourcing />
      <h3>Leads from where you already work</h3>
      <p>Your assistant reads the inbox and the web, then hands you a short list of people worth a reply.</p>
    </article>
  `,
  styles: `
    article { box-sizing: border-box; inline-size: min(360px, 100%); padding: 8px 8px 20px; border-radius: 20px; background: var(--ui-bg-surface); box-shadow: inset 0 0 0 1px var(--ui-hairline); }
    ui-lead-sourcing { border-radius: 14px; background: var(--ui-bg-canvas); }
    h3 { margin: 16px 12px 4px; color: var(--ui-text); font-size: 16px; line-height: 24px; font-weight: 600; }
    p { margin: 0 12px; color: var(--ui-text-muted); font-size: 14px; line-height: 20px; }
  `,
})
export class ProspectingCard {}
```

## Rules
- Three logo slots in order left, centre, right; each path is one filled path in a 24×24 viewBox.
- The shine runs only on screen in a visible tab and restarts from the left; reduced motion or --ui-motion-scale: 0 keeps it still.
- Set the width with your own class; it caps at 560px and keeps 3:2.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `logos` | `readonly (LeadSourcingLogo \| null)[]` | [] | Left, centre and right logos, { name, path, color?, darkColor? }, path in a 24×24 box. Empty or null slots keep the built-in glyphs. |
| `label` | `string` | generated | Accessible name. Unset: built from labels and the logo names. "" hides it as decoration. |
| `labels` | `Partial<LeadSourcingLabels>` | { scene: "{center} linked to {left} and {right}, among empty tiles", center: "An assistant", left: "a mail app", right: "a search app" } | Words of the generated label and the names of the built-in glyphs. |

## LeadSourcingLogo

| Field | Type | Description |
| --- | --- | --- |
| `name` | `string` | Read out in the generated label. |
| `path` | `string` | One filled SVG path in a 24×24 box. |
| `color` | `string?` | Fill. Without it the logo follows the ink. |
| `darkColor` | `string?` | Fill in dark mode. |

## LeadSourcingLabels

| Field | Type | Description |
| --- | --- | --- |
| `scene` | `string` | Generated label; {left}, {center} and {right} are filled with the names. |
| `left` | `string` | Name of the built-in left glyph. Default "a mail app". |
| `center` | `string` | Name of the built-in centre glyph. Default "An assistant". |
| `right` | `string` | Name of the built-in right glyph. Default "a search app". |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-lead-sourcing-tile` | `var(--ui-bg-surface)` | Tile face. |
| `--ui-lead-sourcing-edge` | `the text colour at 11% (15% dark)` | Tile outline. |
| `--ui-lead-sourcing-lip` | `a deeper tone of the tile` | Band along each tile bottom edge. |
| `--ui-lead-sourcing-line` | `the text colour at 11% (16% dark)` | Resting line. |
| `--ui-lead-sourcing-ink` | `var(--ui-text)` | Built-in mono glyphs and logos without a colour. |
| `--ui-lead-sourcing-glow-a` | `var(--ui-hue-pink)` | Glow and centre rim, left end. |
| `--ui-lead-sourcing-glow-b` | `var(--ui-hue-purple)` | Glow and centre rim, right end. |
| `--ui-lead-sourcing-shine-tail` | `coral` | Shine tail. |
| `--ui-lead-sourcing-shine-mid` | `pink-white` | Shine middle. |
| `--ui-lead-sourcing-shine-head` | `violet` | Shine head. |

## Accessibility
- One role=img with a generated or custom label; the SVG is aria-hidden.
- label="" makes it decorative (aria-hidden).
- Forced colors: tiles get a CanvasText outline, the line GrayText; glow and shine hidden.
