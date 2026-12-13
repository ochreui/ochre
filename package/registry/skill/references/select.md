# Select

Pick one option in a field that looks exactly like a Text Field: icons and a quieter second line per option, a gliding highlight, type-ahead, and a list in the top layer that is never cut off. Works with signal forms, reactive forms, ngModel or [(value)].

Add: `npx ochreui@latest add select`
Import: `import { UiSelect, UiSelectTrigger, UiOption, UiOptionIcon, UiSelectList } from './ui/select';`
Selector: `<ui-select>`
Docs: /components/select

## When to use
- One option from a short or medium list in a form: team, region, time zone, plan.
- Settings rows next to Text Fields, with the same height, edge and focus.

## When not to use
- Two to four options that should stay visible: use Segmented Control.
- Long searchable lists or several picks: use Combobox.
- Actions rather than a value: use a menu.

## Usage

```ts
import { Component, signal } from '@angular/core';
import { FormField, form, required } from '@angular/forms/signals';
import { UiOption, UiSelect, UiSelectTrigger } from './ui/select';

@Component({
  selector: 'app-deploy-settings',
  imports: [UiSelect, UiSelectTrigger, UiOption, FormField],
  template: `
    <ui-select label="Data region" hint="Where your files and backups live.">
      <button uiSelect [formField]="f.region"></button>
      @for (r of regions; track r.id) {
        <ui-option [value]="r.id" [description]="r.note" [disabled]="r.soon">{{ r.name }}</ui-option>
      }
    </ui-select>
  `,
})
export class DeploySettings {
  protected readonly regions = [
    { id: 'fra', name: 'Frankfurt', note: 'Data stays in the EU', soon: false },
    { id: 'iad', name: 'Northern Virginia', note: 'Fastest for the Americas', soon: false },
    { id: 'gru', name: 'São Paulo', note: 'Opens in March', soon: true },
  ];
  private readonly model = signal({ region: 'fra' as string | null });
  protected readonly f = form(this.model, (p) => required(p.region));
}
```

## Rules
- Put uiSelect on an empty <button> inside ui-select, with ui-option elements next to it.
- Bind [formField], formControl(Name), ngModel or [(value)] on the button.
- With [formField], set required and disabled in the schema, not as attributes.
- Object values need compareWith; name submits String(value) only.
- Pass the error string you want shown; the field doesn't read form state itself.
- Without a label, give the button an aria-label.
- Needs overlay.ts next to select.ts (the CLI adds it): the placement, Escape and outside-press layer shared by the floating components.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | none | Above the field; names the field and the list. Clicking focuses the field without opening. |
| `hint` | `string` | none | Quiet line under the field; the error replaces it. |
| `error` | `string \| null \| undefined` | none | Invalid state: red edge, aria-invalid, message in place of the hint. |
| `size` | `'sm' \| 'md' \| 'lg'` | 'md' | 28/32/36px; Classic 32/36/40; touch 34/38/42 with 16px text. |
| `optional` | `boolean` | false | "Optional" after the label, also spoken. |
| `labels` | `Partial<SelectLabels>` | English | Translations: optional, placeholder. |
| `value (UiSelectTrigger)` | `T \| null (model)` | null | The chosen value; null shows the placeholder. [(value)] or a form binding. |
| `open (UiSelectTrigger)` | `boolean (model)` | false | Whether the list shows; [(open)] opens it from code. |
| `placeholder (UiSelectTrigger)` | `string` | labels.placeholder | Shown while nothing is chosen. |
| `compareWith (UiSelectTrigger)` | `(a: T, b: T) => boolean` | Object.is | Matches the value to an option, for object values. |
| `name (UiSelectTrigger)` | `string` | none | Submits String(value) through a hidden input. |
| `required (UiSelectTrigger)` | `boolean` | false | Sets aria-required; signal forms set it from the schema. |
| `readonly (UiSelectTrigger)` | `boolean` | false | Shows the value but never opens (click, keys, type-ahead or open); default cursor. Signal forms set it from the schema. |
| `id (UiSelectTrigger)` | `string` | generated | Kept; the label's for points at it. |
| `aria-describedby (UiSelectTrigger)` | `string` | none | Your own descriptions, kept alongside the hint or error. Set it as aria-describedby="…", not [attr.aria-describedby]. |
| `value (UiOption)` | `unknown` | none | What the form gets when it is picked. |
| `description (UiOption)` | `string` | none | Quieter second line, read as the description. |
| `disabled (UiOption)` | `boolean` | false | Dimmed; pointer, keys and type-ahead skip it. |
| `textValue (UiOption)` | `string` | its text | What the field shows and type-ahead matches. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `valueChange (UiSelectTrigger)` | `T \| null` | When another option is picked, by pointer, keys or type-ahead. |
| `openChange (UiSelectTrigger)` | `boolean` | When the list opens or closes. |

## SelectLabels

| Field | Type | Description |
| --- | --- | --- |
| `optional` | `string` | Tag after the label. |
| `placeholder` | `string` | Default placeholder ("Choose…"). |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-text-field-edge` | `var(--ui-hairline)` | Resting edge (shared with Text Field). |
| `--ui-text-field-edge-hover` | `text at 18%` | Hover edge. |
| `--ui-text-field-edge-focus` | `var(--ui-border-input)` | Edge while the list is open, ≥ 3:1. |
| `--ui-text-field-radius` | `7px` | Corners (Classic 10px). |
| `--ui-select-panel-max-height` | `288px` | Tallest the list gets before it scrolls. |

## Keyboard

| Keys | Action |
| --- | --- |
| ↓ / ↑ | Closed: open on the chosen option. Open: move one option, no wrap, skipping disabled. |
| Enter / Space | Open, or pick the active option and close. |
| Home / End | First / last option while open. |
| Page Up / Page Down | Same as Home / End. |
| Letters | Type-ahead (0.65s buffer, Space joins it); a repeated letter cycles. Closed: picks directly. |
| Esc | Close without changing; stops there. |
| Tab | Close without picking and move on. |

## Accessibility
- button role=combobox aria-haspopup=listbox; focus stays on it, aria-activedescendant while open.
- Named by the label only (no double read); aria-controls only while open.
- Options: role=option, aria-selected, aria-disabled, named by the label and described by the second line.
- The active row is the soft highlight, for pointer and keys alike; forced colors use Highlight.
- Placeholder, hint and descriptions ≥ 4.5:1; focus ring on keyboard focus only; dev warning without a name.
