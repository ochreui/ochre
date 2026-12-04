# Change Summary

A small read-only card that says in words what moved since last time: one metric per row, each with a green, red or grey arrow on a soft tile, and the tone spoken for screen readers.

Add: `npx ochreui@latest add change-summary`
Import: `import { UiChangeSummary, UiChangeSummaryIcon } from './ui/change-summary';`
Selector: `<ui-change-summary>`
Docs: /components/change-summary

## When to use
- A short recap at the top of a dashboard or weekly report.
- Saying in words what moved, next to the charts.

## When not to use
- Exact values compared over time: use a chart or a table.
- More than about six metrics.
- Nothing to report: use Empty State.

## Usage

```ts
import { Component } from '@angular/core';
import { MetricChange, UiChangeSummary } from './ui/change-summary';

@Component({
  selector: 'app-weekly-recap',
  imports: [UiChangeSummary],
  template: `
    <ui-change-summary period="This week" [changes]="changes" />
  `,
})
export class WeeklyRecap {
  protected readonly changes: MetricChange[] = [
    { label: 'Weekly signups', change: 'Up 12% to 2,480', tone: 'good' },
    { label: 'Refund requests', change: 'Down to 9 from 15', tone: 'good', direction: 'down' },
    { label: 'Median reply time', change: 'Up 18 min to 2 h 5 min', tone: 'bad', direction: 'up' },
  ];
}
```

## Rules
- Write the direction in the change text; the arrow is decorative.
- Keep labels unique: rows are tracked by label.
- Keep it to about six rows; for no data show Empty State instead.
- Custom icon: <svg uiChangeSummaryIcon> inside the card.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `changes` | `readonly MetricChange[]` | required | One row per metric, in order. |
| `title` | `string` | "What's changed" | Title; names the region. |
| `period` | `string` | none | Quiet text at the end of the title line. |
| `headingLevel` | `2 \| 3 \| 4 \| 5 \| 6` | none | Makes the title role=heading at this level; otherwise a paragraph. |
| `animate` | `boolean` | true | Staggered fade-and-rise entrance of the rows. |
| `labels` | `Partial<ChangeSummaryLabels>` | { good: 'good', bad: 'needs attention', neutral: '' } | Hidden words read after each change, per tone; empty says nothing. |

## MetricChange

| Field | Type | Description |
| --- | --- | --- |
| `label` | `string` | The metric; one line, cut with … and a tooltip when it does not fit. |
| `change` | `string` | What happened, direction in words; wraps, \n breaks the line. |
| `tone` | `ChangeTone` | Green, red or grey tile. |
| `direction` | `ChangeDirection (optional)` | Arrow; defaults to up for good, down for bad, flat for neutral. |

## ChangeTone

`type ChangeTone = 'good' | 'bad' | 'neutral'`

## ChangeDirection

`type ChangeDirection = 'up' | 'down' | 'flat'`

## ChangeSummaryLabels

| Field | Type | Description |
| --- | --- | --- |
| `good` | `string` | Read after a good change. |
| `bad` | `string` | Read after a bad change. |
| `neutral` | `string` | Read after a neutral change. |

## ChangeSummaryHeadingLevel

`type ChangeSummaryHeadingLevel = 2 | 3 | 4 | 5 | 6`

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-change-summary-good` | `color-mix(in srgb, var(--ui-success) 70%, var(--ui-hue-green))` | Good arrow. |
| `--ui-change-summary-good-bg` | `var(--ui-success-soft)` | Good tile. |
| `--ui-change-summary-bad` | `var(--ui-hue-red)` | Bad arrow. |
| `--ui-change-summary-bad-bg` | `var(--ui-danger-soft)` | Bad tile. |
| `--ui-change-summary-neutral` | `var(--ui-icon)` | Neutral arrow. |
| `--ui-change-summary-neutral-bg` | `var(--ui-bg-muted)` | Neutral tile. |

## Accessibility
- Host role=region, aria-labelledby the visible title.
- dl with dt/dd per change, so each change is read with its metric.
- Tone spoken as hidden text after each change (labels); tiles and arrows aria-hidden.
- Nothing focusable; dir=auto on title, period, labels and changes.
- Forced colors: card and tiles keep an outline.
