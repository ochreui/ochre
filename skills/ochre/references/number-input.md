# Number Input

One number with − and + that repeat while held, arrow and Page keys, bounds and a step, a unit, and locale formatting. It shows "32,000" while your form gets 32000, with signal forms, reactive forms or ngModel.

Add: `npx ochreui@latest add number-input`
Import: `import { UiNumberInput, UiNumber, UiNumberInputPrefix } from './ui/number-input';`
Selector: `<ui-number-input>`
Docs: /components/number-input

## When to use
- Counts and amounts that change in steps: replicas, seats, limits, budgets.
- Bounded settings where − / + beat typing.

## When not to use
- Phone or card numbers: use Text Field.
- A few fixed values: use Segmented Control or Select.
- A rough value on a range: use Slider.

## Usage

```ts
import { Component, signal } from '@angular/core';
import { FormField, form, max, min } from '@angular/forms/signals';
import { UiNumber, UiNumberInput } from './ui/number-input';

@Component({
  selector: 'app-run-limits',
  imports: [UiNumberInput, UiNumber, FormField],
  template: `
    <ui-number-input label="Max tokens per run" unit="tokens" hint="The answer stops here.">
      <input uiNumberInput [formField]="f.maxTokens" step="1000" />
    </ui-number-input>
    <ui-number-input label="Budget per run" prefix="$">
      <input uiNumberInput [formField]="f.budget" step="5" [format]="money" />
    </ui-number-input>
  `,
})
export class RunLimits {
  protected readonly money: Intl.NumberFormatOptions = { minimumFractionDigits: 2, maximumFractionDigits: 2 };
  private readonly model = signal({ maxTokens: 32000, budget: 25 });
  protected readonly f = form(this.model, (p) => {
    min(p.maxTokens, 1000);
    max(p.maxTokens, 200000);
    min(p.budget, 0);
    max(p.budget, 100);
  });
}
```

## Rules
- Put uiNumberInput on your own <input> inside ui-number-input; bind [formField], formControl, ngModel or [(value)].
- With [formField], set bounds in the schema (min(), max()), not as attributes.
- The form value is a number or null; the input shows it formatted.
- Use name for native form submission; the visible input submits nothing.
- Pass the error string you want shown; the field doesn't read form state itself.
- With [formField], don't set name: signal forms set it from the field.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | none | Above the input; clicking focuses it. |
| `hint` | `string` | none | Quiet line under the input; the error replaces it. |
| `error` | `string \| null \| undefined` | none | Invalid state: red edge, aria-invalid, message in place of the hint. |
| `prefix` | `string` | none | Quiet text before the value ($). Icons: uiNumberInputPrefix. |
| `unit` | `string` | none | Quiet text after the value (tokens); part of the value text. |
| `size` | `'sm' \| 'md' \| 'lg'` | 'md' | 28/32/36px; Classic 32/36/40; touch 36/40/44 with 16px text. |
| `optional` | `boolean` | false | "Optional" after the label, also spoken. |
| `labels` | `Partial<NumberInputLabels>` | English | Translations: optional, decrease, increase. |
| `value (UiNumber)` | `number \| null (model)` | null | The number; [(value)], [value] with (valueChange), or a form binding. |
| `min / max (UiNumber)` | `number` | none | Bounds; typed values are clamped on commit. Signal forms: schema min()/max(). |
| `step (UiNumber)` | `number` | 1 | Step size; steps land on multiples counted from min. |
| `largeStep (UiNumber)` | `number` | step × 10 | Page Up / Page Down step. |
| `format (UiNumber)` | `Intl.NumberFormatOptions` | up to 3 decimals | Display format; the value is rounded to what is shown. percent: 0.25 shows 25%. For money use prefix="$" with fixed decimals, not style: 'currency'. |
| `locale (UiNumber)` | `string` | LOCALE_ID | Display and typing locale. |
| `name (UiNumber)` | `string` | none | Submits the plain number through a hidden input. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `valueChange (UiNumber)` | `number \| null` | After a step, a commit (Enter, blur) or a native form reset; not when a form or [value] writes the number. |

## NumberInputLabels

| Field | Type | Description |
| --- | --- | --- |
| `optional` | `string` | Tag after the label. |
| `decrease` | `string` | − button. |
| `increase` | `string` | + button. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-text-field-edge` | `var(--ui-hairline)` | Resting edge (shared with Text Field). |
| `--ui-text-field-edge-hover` | `text at 18%` | Hover edge. |
| `--ui-text-field-edge-focus` | `var(--ui-border-input)` | Focused edge, ≥ 3:1. |
| `--ui-text-field-radius` | `7px` | Corners (Classic 10px). |

## Keyboard

| Keys | Action |
| --- | --- |
| ↑ / ↓ | One step, onto the step grid. |
| Page Up / Page Down | Large step. |
| Home / End | Min / max when set. |
| Enter | Commit: parse, clamp, format. |
| Esc | Undo an uncommitted edit; stops there. |
| Tab | Commit and move on; − and + are skipped. |

## Accessibility
- role=spinbutton with aria-valuenow/min/max and a value text with prefix and unit.
- − / + named Decrease / Increase, aria-controls the input, aria-disabled at limits, tabindex -1.
- inputmode numeric or decimal.
- Hint/error in aria-describedby (merged with yours); error sets aria-invalid and is announced.
- Text ≥ 4.5:1, focus edge ≥ 3:1; forced colors keep edge and focus outline.
