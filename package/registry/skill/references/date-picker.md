# Date Picker

One day in a field with the Text Field's look: a month in a small card, today marked, out-of-range and ruled-out days still visible, full keyboard control and the locale's own week.

Add: `npx ochreui@latest add date-picker`
Import: `import { UiDatePicker, UiDatePickerTrigger, UiCalendar } from './ui/date-picker';`
Selector: `<ui-date-picker>`
Docs: /components/date-picker

## When to use
- One day in a form: a first run, a due date, a launch day, an expiry.
- Settings rows next to Text Fields and Selects: same height, edge, label, hint and error.

## When not to use
- A start and an end, or comparing periods: use Date Range Picker.
- A time of day: use Time Picker.
- Birthdays and dates people know by heart: a Text Field is quicker.

## Usage

```ts
import { Component, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { UiDatePicker, UiDatePickerTrigger } from './ui/date-picker';

@Component({
  selector: 'app-export-schedule',
  imports: [UiDatePicker, UiDatePickerTrigger, FormField],
  template: `
    <ui-date-picker label="First export" hint="Exports run on weekdays only.">
      <button uiDatePicker [formField]="f.first" [minDate]="today" [isDateDisabled]="weekend"></button>
    </ui-date-picker>
    <ui-date-picker label="Last export" optional>
      <button uiDatePicker [formField]="f.last" [minDate]="f.first().value()" placeholder="No end date"></button>
    </ui-date-picker>
  `,
})
export class ExportSchedule {
  protected readonly today = new Date();
  protected readonly weekend = (d: Date) => d.getDay() === 0 || d.getDay() === 6;
  private readonly model = signal({ first: null as Date | null, last: null as Date | null });
  protected readonly f = form(this.model);
}
```

## Rules
- Put uiDatePicker on an empty <button> inside ui-date-picker.
- Bind [formField], formControl(Name), ngModel or [(value)] on the button; the value is a Date at local midnight or null.
- Use minDate / maxDate, not min / max; with [formField], set required, readonly and disabled in the schema.
- name posts YYYY-MM-DD (toIsoDay), never toISOString().
- Pass the error string you want shown; the field doesn't read form state itself.
- Without a label, give the button an aria-label.
- UiCalendar is the grid alone, for inline calendars and range pickers.
- Needs overlay.ts next to date-picker.ts (the CLI adds it): the placement, Escape and outside-press layer shared by the floating components.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | none | Above the field; read with the chosen day as its name. Clicking focuses the field. |
| `hint` | `string` | none | Quiet line under the field; the error replaces it. |
| `error` | `string \| null \| undefined` | none | Invalid state: red edge, aria-invalid, message in place of the hint. |
| `size` | `'sm' \| 'md' \| 'lg'` | 'md' | 28/32/36px; Classic 32/36/40; taller with 16px text on touch. |
| `optional` | `boolean` | false | "Optional" after the label, also spoken. |
| `labels` | `Partial<DatePickerLabels>` | English | Translations: optional, placeholder, previousMonth, nextMonth. |
| `value (UiDatePickerTrigger)` | `Date \| null` | null | Model. The chosen day at local midnight; null shows the placeholder. |
| `open (UiDatePickerTrigger)` | `boolean` | false | Model. Whether the card shows; opening from code never moves focus. |
| `minDate (UiDatePickerTrigger)` | `Date \| null \| undefined` | null | Earlier days can't be picked; the previous arrow stops at its month. |
| `maxDate (UiDatePickerTrigger)` | `Date \| null \| undefined` | null | Later days can't be picked; ignored when before minDate. |
| `isDateDisabled (UiDatePickerTrigger)` | `DateRule \| null \| undefined` | null | Rules out single days; they stay visible and focusable. |
| `locale (UiDatePickerTrigger)` | `string \| null \| undefined` | LOCALE_ID | Names, digits, week start and the shown value. |
| `weekStartsOn (UiDatePickerTrigger)` | `WeekDay \| null \| undefined` | the locale's | 0 = Sunday … 6 = Saturday. |
| `today (UiDatePickerTrigger)` | `Date \| null \| undefined` | today | Where the today marker sits. |
| `placeholder (UiDatePickerTrigger)` | `string` | labels.placeholder | Shown while no day is chosen. |
| `name (UiDatePickerTrigger)` | `string` | none | Posts YYYY-MM-DD with a native form through a hidden input. |
| `required (UiDatePickerTrigger)` | `boolean` | false | Reads "Required" in the field's description (a button can't carry aria-required); signal forms set it from the schema. |
| `readonly (UiDatePickerTrigger)` | `boolean` | false | Shows the day but never opens (click, ArrowDown or open); default cursor. Signal forms set it from the schema. |
| `id (UiDatePickerTrigger)` | `string` | generated | The button id. |
| `aria-describedby (UiDatePickerTrigger)` | `string` | none | Your own descriptions, merged with the hint or error. |
| `value (UiCalendar)` | `Date \| null` | null | Model. The chosen day; changes when a day is picked. |
| `minDate, maxDate, isDateDisabled, locale, weekStartsOn, today (UiCalendar)` | `as above` | as above | The same bounds, rules and locale as the trigger. |
| `labels (UiCalendar)` | `Partial<CalendarLabels>` | English | Translations: previousMonth, nextMonth. |
| `id (UiCalendar)` | `string` | generated | Host id; the month title is `${id}-title`. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `valueChange (UiDatePickerTrigger)` | `Date \| null` | When a day is picked. |
| `openChange (UiDatePickerTrigger)` | `boolean` | When the card opens or closes. |
| `valueChange (UiCalendar)` | `Date \| null` | When a day is picked by click, Enter or Space. |

## DatePickerLabels

| Field | Type | Description |
| --- | --- | --- |
| `optional` | `string` | Tag after the label. |
| `placeholder` | `string` | Default placeholder ("Pick a date"). |
| `required` | `string` | Read in the description of a required field ("Required"). |
| `previousMonth` | `string` | Name of the previous-month arrow. |
| `nextMonth` | `string` | Name of the next-month arrow. |

## CalendarLabels

| Field | Type | Description |
| --- | --- | --- |
| `previousMonth` | `string` | Name of the previous-month arrow. |
| `nextMonth` | `string` | Name of the next-month arrow. |

## DateRule

| Field | Type | Description |
| --- | --- | --- |
| `(date: Date) => boolean` | `function` | True rules the day out. |

## WeekDay

| Field | Type | Description |
| --- | --- | --- |
| `0 \| 1 \| 2 \| 3 \| 4 \| 5 \| 6` | `number` | 0 is Sunday. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-text-field-edge` | `var(--ui-hairline)` | Resting edge, shared with Text Field and Select. |
| `--ui-text-field-edge-hover` | `color-mix(in srgb, var(--ui-text) 18%, transparent)` | Edge on hover. |
| `--ui-text-field-edge-focus` | `var(--ui-border-input)` | Edge while the card is open. |
| `--ui-text-field-radius` | `7px; Classic 10px` | Field corners. |
| `--ui-date-picker-radius` | `10px; Classic 16px` | Card corners. |
| `--ui-date-picker-cell` | `32px; Classic 34px; touch 40px` | One day's cell; sets the card width. |
| `--ui-date-picker-day` | `28px; Classic 30px; touch 36px` | The day inside the cell. |
| `--ui-date-picker-selected-bg` | `var(--ui-bg-neutral-solid); Classic var(--ui-info)` | Chosen day's chip. |
| `--ui-date-picker-selected-fg` | `var(--ui-text-on-neutral)` | Chosen day's number. |
| `--ui-date-picker-today` | `var(--ui-hue-blue), the today dot's blue; Classic var(--ui-text)` | Today's number. |

## Keyboard

| Keys | Action |
| --- | --- |
| Enter / Space / ↓ | On the field: opens on the chosen day, else today, else the nearest day in bounds. |
| ← / → | Previous / next day; mirrored in RTL. |
| ↑ / ↓ | Same weekday a week earlier / later. |
| PageUp / PageDown | Same date a month earlier / later; Shift: a year. |
| Home / End | First / last day of the locale's week. |
| Enter / Space | On a day: picks, closes, focus back to the field; ruled-out days do nothing. |
| Esc | Closes without a change; focus back to the field. |
| Tab | Arrows, then the day tab stop, then out: the card closes. |

## Accessibility
- Button with aria-haspopup=dialog, named by label + chosen day (aria-labelledby), described by "Required" when required, then hint or error.
- Non-modal dialog named by the month title (aria-live polite).
- Grid with one roving tab stop; gridcells carry the full date once, aria-selected, aria-current=date, aria-disabled.
- Ruled-out and out-of-range days stay focusable; Enter, Space and clicks do nothing on them.
- Rings for the keyboard only, drawn inside the day, the chosen chip included.
- Forced colors: field and card edges, Highlight chosen day, GrayText for days that can't be picked, today dot in CanvasText.
