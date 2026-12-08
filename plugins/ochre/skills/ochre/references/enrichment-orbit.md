# Enrichment Orbit

A calm card illustration: a record tile inside two thin rings, with colour comets running around them in opposite directions and three upright data nodes orbiting the outer ring.

Add: `npx ochreui@latest add enrichment-orbit`
Import: `import { UiEnrichmentOrbit } from './ui/enrichment-orbit';`
Selector: `<ui-enrichment-orbit>`
Docs: /components/enrichment-orbit

## When to use
- A step or feature card about enriching, scoring or syncing data around one central record.
- Bento grids that need a calm illustration that keeps moving.

## When not to use
- Next to content where constant motion would distract.

## Usage

```ts
import { Component } from '@angular/core';
import { UiEnrichmentOrbit } from './ui/enrichment-orbit';

@Component({
  selector: 'app-enrich-card',
  imports: [UiEnrichmentOrbit],
  template: `
    <article class="card">
      <ui-enrichment-orbit label="A contact record with three data sources orbiting it" />
      <h3>Fill in every contact</h3>
      <p>Job title, company size and location arrive from three sources and land on one record.</p>
    </article>
  `,
  styles: `
    .card {
      box-sizing: border-box; inline-size: min(360px, 100%); padding: 8px 8px 20px;
      border-radius: 16px; background: var(--ui-bg-surface); box-shadow: inset 0 0 0 1px var(--ui-hairline);
    }
    h3 { margin: 4px 12px 0; color: var(--ui-text); font-size: 15px; line-height: 22px; font-weight: 600; }
    p { margin: 4px 12px 0; color: var(--ui-text-muted); font-size: 13px; line-height: 20px; }
  `,
})
export class EnrichCard {}
```

## Rules
- 3 : 2 box, inline-size min(560px, 100%); set another width with your own class.
- Comets 7 s per turn (outer clockwise, inner counter-clockwise), nodes 22 s clockwise, linear.
- Pauses off-screen and in hidden tabs and restarts the loop when back.
- Reduced motion or --ui-motion-scale: 0: still pose, nodes at 0/120/240 degrees, comets at the top.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | 'A record tile with data nodes orbiting around it' | Accessible name (role=img). Empty hides it from assistive tech. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-enrichment-orbit-ring` | `light-dark(border tinted indigo, --ui-border-strong)` | Ring colour; the inner ring is drawn at 45%. |
| `--ui-enrichment-orbit-face` | `light-dark(--ui-bg-surface, surface + 5% text)` | Tile and node face. |
| `--ui-enrichment-orbit-ink` | `var(--ui-text)` | Mark in the tile. |
| `--ui-enrichment-orbit-glyph` | `var(--ui-text-muted)` | Node glyphs, drawn at 55%. |
| `--ui-enrichment-orbit-comet-1` | `coral` | Warm end of the comets. |
| `--ui-enrichment-orbit-comet-2` | `violet` | Middle of the comets. |
| `--ui-enrichment-orbit-comet-3` | `blue` | Cool end of the comets. |

## Accessibility
- Host role=img with aria-label from label; the SVG is aria-hidden and not focusable.
- Empty label: aria-hidden host, no role.
