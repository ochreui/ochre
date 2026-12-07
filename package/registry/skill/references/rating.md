# Rating

Stars from 1 to any count, or a thumbs up / down pair for AI answers. Hover previews, a press sets and a second press clears, arrows move in one tab stop, and read-only stars show averages with halves. Works with signal forms, reactive forms and ngModel.

Add: `npx ochreui@latest add rating`
Import: `import { UiRating, UiRatingThumbs } from './ui/rating';`
Selector: `<ui-rating, ui-rating-thumbs>`
Docs: /components/rating

## When to use
- Thumbs up/down under an AI answer (ui-rating-thumbs).
- Scoring a run, agent, template or reply with 1 to N stars.
- Showing an average in a list: readonly, with half stars.

## When not to use
- Feedback next to copy/retry/share under a chat message: use Message Actions.
- Named steps (Low/Medium/High): use Segmented Control or Toggle Group.
- On/off: use Switch or Checkbox.

## Usage

```ts
import { Component, signal } from '@angular/core';
import { FormField, form, required } from '@angular/forms/signals';
import { UiRating } from './ui/rating';

@Component({
  selector: 'app-run-review',
  imports: [UiRating, FormField],
  template: `
    <span id="run-score">Rate this run</span>
    <ui-rating aria-labelledby="run-score" [formField]="f.score" />
  `,
})
export class RunReview {
  private readonly model = signal({ score: null as number | null });
  protected readonly f = form(this.model, (p) => required(p.score));
}
```

## Rules
- Bind value with [formField], formControl, ngModel or [(value)].
- With [formField], set the star count with the schema max(), not the max attribute; don't set name or disabled.
- Interactive values are whole numbers 1..max or null; use readonly for fractional averages.
- Always name an interactive group with aria-label or aria-labelledby.
- Translate with valueLabel (stars) and labels.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `value` | `number \| null (model)` | null | 1 to max, or null. Read-only: any number, drawn to the nearest half. |
| `max` | `number` | 5 | Star count, 1 to 50, always on one line (never wraps). Signal forms: schema max(). |
| `readonly` | `boolean` | false | Display only: role=img named by the value, halves, not focusable. |
| `disabled` | `boolean` | false | --ui-disabled-opacity on the whole group, keeps its value, not focusable. Forms set it. |
| `allowClear` | `boolean` | true | Pressing the chosen one again, or Delete, clears to null. |
| `size` | `'sm' \| 'md' \| 'lg'` | 'md' (read-only stars: 'sm') | Stars 14/18/24px on 24/24/30px buttons (24px targets), gap 2; read-only no button, gap 1 (Classic +2); touch hit 32px. Thumbs 24/28/32px (Classic +4). |
| `valueLabel` | `(value: number, max: number) => string` | "{v} out of {max}" | Stars only: each star's name and the read-only label. |
| `labels` | `Partial<RatingLabels> \| Partial<RatingThumbsLabels>` | English | Stars: group, none. Thumbs: up, down, group. |
| `name` | `string` | none | Submits the value through a hidden input, empty when none; a native form reset restores the first value. Signal forms set it. |
| `required / invalid` | `boolean` | false | aria-required / aria-invalid on the group. Signal forms set them. |
| `value (UiRatingThumbs)` | `'up' \| 'down' \| null (model)` | null | The vote. |
| `readonly (UiRatingThumbs)` | `boolean` | false | Shows the vote, focusable, can't change (aria-readonly). |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `valueChange` | `number \| null, or ThumbsValue` | New value, or null when cleared: after a press, a key or a native reset; not on form or [value] writes. |
| `touch` | `void` | Focus left the group. |

## RatingLabels

| Field | Type | Description |
| --- | --- | --- |
| `group` | `string` | Default group name ("Rating"). |
| `none` | `string` | Read-only with no value ("No rating"). |

## RatingThumbsLabels

| Field | Type | Description |
| --- | --- | --- |
| `up` | `string` | "Good response". |
| `down` | `string` | "Bad response". |
| `group` | `string` | Default group name ("Rate this response"). |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-rating-fill` | `var(--ui-hue-amber)` | Filled star, one solid fill, no rim. |
| `--ui-rating-empty` | `color-mix(in srgb, var(--ui-text) 15%, transparent)` | Empty star, a quiet solid fill; prefers-contrast: more uses --ui-border-input. |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | Into the chosen star/thumb (or the first), then out. |
| → / ↑ | Stars: value + 1, up to max; from none, 1. |
| ← / ↓ | Stars: value − 1, down to 1; from none, 1. RTL swaps ← and →. |
| Home / End | 1 / max; thumbs: up / down. |
| Arrows (thumbs) | The other thumb. |
| Space / Enter | Choose the focused one; on the chosen one, clear. |
| Delete / Backspace | Clear. |

## Accessibility
- role=radiogroup of role=radio buttons, one tab stop; stars named "3 out of 5", thumbs "Good response" / "Bad response".
- Default group names "Rating" / "Rate this response"; give aria-label or aria-labelledby.
- Read-only stars: one role=img named by the value (one decimal), not focusable.
- Empty stars are a quiet solid fill; the value is always in the accessible name, hover darkens the hovered star and focus shows a ring.
- aria-required / aria-invalid / aria-disabled on the group; forced colors: CanvasText outline, Highlight fill.
