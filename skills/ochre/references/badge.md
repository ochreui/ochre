# Badge

A small status label that carries color: seven soft tones, a leading dot or icon, a softly pulsing live dot, and a round count up to 99+.

Add: `npx ochreui@latest add badge`
Import: `import { UiBadge, UiBadgeIcon } from './ui/badge';`
Selector: `<ui-badge>`
Docs: /components/badge

## When to use
- The state of a run, deploy or agent on a row or card.
- A count next to a title or in a sidebar, capped at 99+.
- A short kind or stage that is not a status (Beta, Draft): neutral or purple.
- A highlight in your brand color, such as Recommended or New: accent.
- Something running right now: the live dot.

## When not to use
- Anything clickable or removable: use a button or a tag input.
- Summary text and counts in a page header: keep them gray.
- A longer message about a state: use a notice or toast.
- A person or agent: use an avatar.

## Usage

```ts
import { Component, input } from '@angular/core';
import { BadgeTone, UiBadge } from './ui/badge';

export type DeployState = 'building' | 'review' | 'live' | 'failed' | 'queued';

const BADGES: Record<DeployState, { tone: BadgeTone; text: string; dot?: boolean; live?: boolean }> = {
  building: { tone: 'info', text: 'Building', live: true },
  review: { tone: 'warning', text: 'Awaiting review', dot: true },
  live: { tone: 'success', text: 'Live' },
  failed: { tone: 'danger', text: 'Failed' },
  queued: { tone: 'neutral', text: 'Queued' },
};

@Component({
  selector: 'app-deploy-row',
  imports: [UiBadge],
  template: `
    @let badge = badges[state()];
    <div class="row">
      <span class="title">{{ service() }}</span>
      <ui-badge [tone]="badge.tone" [dot]="!!badge.dot" [live]="!!badge.live">{{ badge.text }}</ui-badge>
    </div>
  `,
  styles: `
    .row { display: flex; align-items: center; gap: 12px; }
    .title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  `,
})
export class DeployRow {
  service = input.required<string>();
  state = input.required<DeployState>();
  protected readonly badges = BADGES;
}
```

## Rules
- Map states to tones once: running = info + live, waiting = warning + dot, done = success, failed = danger, queued = neutral.
- Keep one colored badge per row.
- Icons go in as <svg uiBadgeIcon>; with dot or live the dot wins.
- Give counts a label when nearby text doesn't say what is counted.
- Use dotOnly only where the word does not fit, keep the text as content, and say the state in words elsewhere on the screen.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `(content)` | `text` | none | One or two words; ends in … at the container's width. |
| `tone` | `'neutral' \| 'info' \| 'success' \| 'warning' \| 'danger' \| 'purple' \| 'accent'` | 'neutral' | Soft tint with text in a deeper shade. info = running, success = done, warning = needs you, danger = failed, purple = a kind like Beta, accent = the brand indigo for a highlight like Recommended. |
| `size` | `'sm' \| 'md'` | 'sm' | sm 18px / 11px text; md 20px / 12px text. |
| `dot` | `boolean` | false | A dot in the tone color before the text. |
| `live` | `boolean` | false | The dot pulses softly; implies dot. |
| `dotOnly` | `boolean` | false | Only the dot, on a round tint as tall as the badge, for narrow places. The text is hidden but still read by screen readers. Works with live; a count stays a count. |
| `count` | `number` | none | Round count instead of text; locale-formatted, clamped at 0. NaN with nothing else renders nothing. |
| `max` | `number` | 99 | Above it the count reads max+. |
| `label` | `string` | none | What a count means, read instead of the number; or the state of a dot or icon with no text. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-badge-radius` | `4px (5px md); pill with data-ui-look="tray"` | Corners of a text badge. Counts are always round. |
| `--ui-badge-pulse` | `1800ms` | One live-dot cycle. Still with reduced motion. |

## Accessibility
- Plain text, no role; dot and icon are aria-hidden.
- Color is never the only signal: the word carries the state.
- label gives a count a spoken meaning (the visible number is aria-hidden), or names a dot or icon that has no text.
- dotOnly hides the text visually only; screen readers still read it.
- Every tone's text is ≥ 4.5:1 on its tint in light and dark, over the canvas, surface and tray backgrounds.
- Forced colors: an outline and a visible dot.
