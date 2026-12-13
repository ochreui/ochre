# Time Picker

A time of day you type or pick, in a field that looks exactly like a Text Field: tolerant typing (930, 9:30 pm, 21.30), a list every few minutes with a gliding highlight, 12 or 24 hours by locale, min and max. The form gets "HH:mm" with signal forms, reactive forms, ngModel or [(value)].

Add: `npx ochreui@latest add time-picker`
Import: `import { UiTimePicker, UiTimeInput, UiTimePickerList } from './ui/time-picker';`
Selector: `<ui-time-picker>`
Docs: /components/time-picker

## When to use
- A time of day in a form: when a job runs, when a digest goes out, quiet hours, a reminder.
- Next to a date field, or alone in a settings row, with the Text Field's height, edge, label, hint and error.

## When not to use
- A day or a span of days: use a date picker or a date range picker.
- A duration or a rhythm: use Number Input or Select.
- Three or four fixed slots: use Segmented Control or Select.

## Usage

```ts
import { Component, signal } from '@angular/core';
import { FormField, form, required } from '@angular/forms/signals';
import { UiTimeInput, UiTimePicker } from './ui/time-picker';

@Component({
  selector: 'app-digest-schedule',
  imports: [UiTimePicker, UiTimeInput, FormField],
  template: `
    <ui-time-picker label="Send the digest at" hint="Weekdays only, in your time zone.">
      <input uiTimePicker [formField]="f.sendAt" />
    </ui-time-picker>
  `,
})
export class DigestSchedule {
  private readonly model = signal({ sendAt: '09:30' as string | null });
  protected readonly f = form(this.model, (p) => required(p.sendAt));
}
```

## Rules
- Put uiTimePicker on an <input> inside ui-time-picker; leave type and role to the directive.
- Bind [formField], formControl(Name), ngModel or [(value)] on the input; values are "HH:mm" strings or null.
- With [formField], put min and max on <ui-time-picker> (NG8022 forbids them on the input) and check them with validate() in the schema.
- Pass the error string you want shown; the field doesn't read form state itself.
- Without a label, give the input an aria-label.
- step is at least 5; all rows render.
- Needs overlay.ts next to time-picker.ts (the CLI adds it): the placement, Escape and outside-press layer shared by the floating components.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | none | Above the field; names the field, the list and the list button. Clicking focuses without opening. |
| `hint` | `string` | none | Quiet line under the field; the error replaces it. |
| `error` | `string \| null \| undefined` | none | Invalid state: red edge, aria-invalid, message in place of the hint. |
| `size` | `'sm' \| 'md' \| 'lg'` | 'md' | 28/32/36px; Classic 32/36/40; touch 34/38/42 (Classic +2) with 16px text. |
| `optional` | `boolean` | false | "Optional" after the label, also spoken. |
| `min / max` | `string ("HH:mm")` | none | Limits used when the input has none; the way to set them with [formField]. |
| `labels` | `Partial<TimePickerLabels>` | English | Translations: optional, showTimes. |
| `value (UiTimeInput)` | `string \| null (model)` | null | "HH:mm" on a 24-hour clock; null when empty. Changes on a pick or a commit, not per keystroke. |
| `open (UiTimeInput)` | `boolean (model)` | false | Whether the list shows; [(open)] opens it from code. |
| `step (UiTimeInput)` | `number` | 15 | Minutes between listed times, counted from min; at least 5. Any minute can be typed. |
| `min (UiTimeInput)` | `string ("HH:mm")` | 00:00 | Earliest time; the list starts here and earlier typed times are put back. Not allowed with [formField]. |
| `max (UiTimeInput)` | `string ("HH:mm")` | 23:59 | Latest time; ignored when before min. Not allowed with [formField]. |
| `hourCycle (UiTimeInput)` | `12 \| 24` | the locale's | 9:30 PM or 21:30. |
| `locale (UiTimeInput)` | `string` | LOCALE_ID | Display locale; its own AM/PM words can be typed too. |
| `placeholder (UiTimeInput)` | `string` | 9:00 in the field's format | Shown while empty. |
| `name (UiTimeInput)` | `string` | none | Submits "HH:mm" through a hidden input. |
| `required (UiTimeInput)` | `boolean` | false | Sets aria-required; signal forms set it from the schema. |
| `readonly (UiTimeInput)` | `boolean` | false | Shows the time as a native read-only input: no typing, the list never opens, the text can still be selected and copied. Signal forms set it from the schema. |
| `id (UiTimeInput)` | `string` | generated | Kept; the label's for points at it. |
| `aria-describedby (UiTimeInput)` | `string` | none | Your own descriptions, kept alongside the hint or error. Set it as aria-describedby="…", not [attr.aria-describedby]. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `valueChange (UiTimeInput)` | `string \| null` | When a time is picked or typed text is committed (Enter, Tab, leaving the field). |
| `openChange (UiTimeInput)` | `boolean` | When the list opens or closes. |

## TimePickerLabels

| Field | Type | Description |
| --- | --- | --- |
| `optional` | `string` | Tag after the label. |
| `showTimes` | `string` | Name of the list button ("Show times"), followed by the label. |

## TimeRow

| Field | Type | Description |
| --- | --- | --- |
| `v` | `string` | "HH:mm". |
| `m` | `number` | Minutes after midnight. |
| `label` | `string` | As shown, e.g. "9:30 AM". |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-text-field-edge` | `var(--ui-hairline)` | Resting edge (shared with Text Field). |
| `--ui-text-field-edge-hover` | `text at 18%` | Hover edge. |
| `--ui-text-field-edge-focus` | `var(--ui-border-input)` | Edge while focused or open, ≥ 3:1. |
| `--ui-text-field-radius` | `7px` | Corners (Classic 10px). |
| `--ui-time-picker-list-max-height` | `264px` | Tallest the list gets before it scrolls. |

## Keyboard

| Keys | Action |
| --- | --- |
| ↓ / ↑ | Closed: open on the chosen time or the next one from now, without moving. Open: move one row, no wrap. |
| Page Down / Page Up | An hour later / earlier while open. |
| Digits and letters | Type a time; the list opens and scrolls the partial reading just into view. |
| Enter | Pick the highlighted row, or commit typed text; then close. Closed: commit typed text. |
| Esc | Close and keep the text; again: put back the last good time. |
| Tab | Commit typed text (or put it back) and move on; never picks the arrow-highlighted row. |

## Accessibility
- Editable combobox: input role=combobox aria-autocomplete=list; focus stays in the input; aria-activedescendant while open.
- Field and listbox named by the label; the list button is tabindex=-1 and named "Show times" + the label.
- Options: role=option, aria-selected only on the exact chosen time.
- The active row is the soft highlight, for pointer, keys and typing alike; forced colors use Highlight.
- Invalid or out-of-range text is put back on commit; dev warning without a name.
