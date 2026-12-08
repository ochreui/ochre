# Form Field

The label, a required mark or Optional, and one line for the hint, the error and a count, around any control that has none of its own: a native select, a date input, a segmented control, a rating. Your control stays yours, so every kind of Angular form just works.

Add: `npx ochreui@latest add form-field`
Import: `import { UiFormField, UiFieldControl } from './ui/form-field';`
Selector: `<ui-form-field>`
Docs: /components/form-field

## When to use
- A control with no label, hint or error of its own: native select, date/time/color/file/range input, Segmented Control, Toggle Group, Rating, radio group, custom picker.
- Forms that mix kinds of controls, so labels and messages line up.

## When not to use
- Text Field, Text Area or Number Input: use their own label, hint and error.
- A single checkbox or switch: use Checkbox or Switch.
- Several fields under one heading: use fieldset and legend.

## Usage

```ts
import { Component, computed, signal } from '@angular/core';
import { FormField, form, maxLength, required } from '@angular/forms/signals';
import { UiFieldControl, UiFormField } from './ui/form-field';

@Component({
  selector: 'app-workflow-form',
  imports: [UiFormField, UiFieldControl, FormField],
  template: `
    <form class="fields" novalidate (submit)="$event.preventDefault()">
      <ui-form-field label="Workflow name" [counter]="f.name().value().length + '/40'">
        <input uiFieldControl [formField]="f.name" autocomplete="off" />
      </ui-form-field>
      <ui-form-field label="Runner" hint="Large runners finish sooner and bill per minute.">
        <select uiFieldControl [formField]="f.runner">
          <option value="small">Small, 2 vCPU</option>
          <option value="medium">Medium, 4 vCPU</option>
          <option value="large">Large, 8 vCPU</option>
        </select>
      </ui-form-field>
      <ui-form-field label="Monthly cap" hint="In US dollars. Runs pause once it is reached." [error]="capError()">
        <input uiFieldControl inputmode="decimal" [formField]="f.cap" />
      </ui-form-field>
      <ui-form-field label="Instructions" optional [counter]="f.notes().value().length + '/280'">
        <textarea uiFieldControl rows="2" [formField]="f.notes"></textarea>
      </ui-form-field>
    </form>
  `,
  styles: `
    .fields { display: flex; flex-direction: column; gap: 16px; max-width: 360px; }
  `,
})
export class WorkflowForm {
  private readonly model = signal({ name: 'Weekly invoice digest', runner: 'medium', cap: '650', notes: '' });
  protected readonly f = form(this.model, (p) => {
    required(p.name);
    maxLength(p.name, 40);
    maxLength(p.notes, 280);
  });
  protected readonly capError = computed(() =>
    Number(this.model().cap) > 500 ? 'Your plan allows up to $500 a month.' : null,
  );
}
```

## Rules
- Put uiFieldControl on the control; bind it with [formField], formControl or ngModel as usual.
- Do not wrap Text Field, Text Area, Number Input, Checkbox or Switch.
- With [formField], required, disabled and readonly come from the schema; do not write them.
- Non-native controls are named by the field label (aria-labelledby); leave out their own aria-label.
- counter is a string you build, e.g. f.notes().value().length + "/280".

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | none | Above the control; clicking focuses it. |
| `hint` | `string` | none | Quiet line under the control; the error replaces it. |
| `error` | `string \| boolean \| null \| undefined` | none | Invalid state: red edge on native controls, aria-invalid, message in place of the hint. true = invalid with no message. |
| `required` | `boolean` | false | Required mark and aria-required. The mark also shows when the control is required (native required, schema required()). Never writes required on the control. |
| `optional` | `boolean` | false | "Optional" after the label, also heard by screen readers. |
| `counter` | `string` | none | Text at the end of the message line, e.g. "12/280". You build it. |
| `for` | `string` | none | Id of a control you cannot mark with uiFieldControl. |
| `size` | `'sm' \| 'md' \| 'lg'` | 'md' | Native inputs and selects 28, 32 or 36px; Classic +4; touch +6 (md 38) with 16px text. |
| `labels` | `Partial<FormFieldLabels>` | English | Words to translate: optional, required (the mark). |
| `aria-describedby (uiFieldControl)` | `string` | none | Your own descriptions, kept alongside the hint, error and counter. Set it as aria-describedby="…", not [attr.aria-describedby]. |

## FormFieldLabels

| Field | Type | Description |
| --- | --- | --- |
| `optional` | `string` | Tag after the label, also inside the label for screen readers. |
| `required` | `string` | The required mark (default *), hidden from screen readers. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-form-field-gap` | `calc(var(--ui-space-1-5) + 1px * var(--ui-look-tray))` | Gap between label, control and message line. |
| `--ui-form-field-required` | `var(--ui-text-muted)` | Required mark colour. |
| `--ui-text-field-edge` | `var(--ui-hairline)` | Resting edge of native controls (shared with Text Field). |
| `--ui-text-field-edge-hover` | `color-mix(in srgb, var(--ui-text) 18%, transparent)` | Edge on hover. |
| `--ui-text-field-edge-focus` | `var(--ui-border-input)` | Edge while focused, ≥ 3:1. |
| `--ui-text-field-radius` | `7px (Classic 10px)` | Corners of native controls. |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | Control to control; label, hint and count are not stops. |
| Other keys | Handled by the control itself. |

## Accessibility
- label for on input, select, textarea; aria-labelledby on other controls.
- Hint or error and count in aria-describedby; the message line is a polite live region.
- Required mark aria-hidden; aria-required on the control. Optional is part of the name.
- Muted text ≥ 4.5:1; focus edge ≥ 3:1.
- Forced colors: native controls keep an edge and a Highlight focus outline.
