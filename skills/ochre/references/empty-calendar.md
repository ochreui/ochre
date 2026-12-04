# Empty Calendar

A small drawing of three calendar cards marked empty, fanned out over a soft warm-to-cool glow. The placeholder lines pulse, the glow breathes, and each card lifts or slides out when you hover it.

Add: `npx ochreui@latest add empty-calendar`
Import: `import { UiEmptyCalendar } from './ui/empty-calendar';`
Selector: `<ui-empty-calendar>`
Docs: /components/empty-calendar

## When to use
- Problem cards about an empty pipeline or no meetings booked.
- Bento grids and feature cards that want a small drawing above the text.

## When not to use
- Showing a real schedule: the cards only hold placeholder lines.

## Usage

```ts
import { Component } from '@angular/core';
import { UiEmptyCalendar } from './ui/empty-calendar';

@Component({
  selector: 'app-pipeline-card',
  imports: [UiEmptyCalendar],
  template: `
    <article>
      <ui-empty-calendar />
      <h3>No meetings on the books</h3>
      <p>Leads go cold while follow-ups wait in someone's inbox. Booking links fix that.</p>
    </article>
  `,
  styles: `
    article { max-inline-size: 360px; padding: 8px 8px 20px; border-radius: 16px; background: var(--ui-bg-canvas); box-shadow: inset 0 0 0 1px var(--ui-hairline); }
    h3 { margin: 4px 12px 0; color: var(--ui-text); font-size: 15px; line-height: 22px; font-weight: 600; }
    p { margin: 4px 12px 0; color: var(--ui-text-muted); font-size: 13px; line-height: 20px; }
  `,
})
export class PipelineCard {}
```

## Rules
- 3 : 2, min(560px, 100%) wide by default: set width or max-width with your own class.
- Set label="" when a heading next to it already says the same thing.
- Keep translated labels about as short as the defaults; the badge grows and the icon follows the button text.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | a sentence describing the empty cards | What screen readers hear. "" hides the drawing from them (decorative). |
| `labels` | `Partial<EmptyCalendarLabels>` | {} | Default label and the drawn words: title, badge (shown in capitals), action. |

## EmptyCalendarLabels

`type EmptyCalendarLabels = { label: string; title: string; badge: string; action: string }`

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-empty-calendar-card` | `var(--ui-bg-surface)` | Card fill; lines and button are mixed from it. |
| `--ui-empty-calendar-badge-bg` | `var(--ui-hue-orange) at 6% (18% dark) on the card` | Badge fill. |
| `--ui-empty-calendar-badge-text` | `var(--ui-hue-orange), softened in light mode` | Badge text. |
| `--ui-empty-calendar-glow-1` | `var(--ui-hue-orange)` | Glow, left. Drawn faint. |
| `--ui-empty-calendar-glow-2` | `var(--ui-hue-pink)` | Glow, middle. |
| `--ui-empty-calendar-glow-3` | `var(--ui-hue-purple) mixed with blue` | Glow, right. |

## Accessibility
- One role=img named by label; the SVG and its words are aria-hidden.
- label="" makes it decorative: aria-hidden, no role.
- Soft text inside the drawing is decorative, never the only place that says something.
- Nothing focusable; hover is decoration.
- The drawing stays left to right in RTL pages.
