# Text Field

One input for every form: label, hint and error in place, prefix and suffix, a clear ×, show password, copy, and a character count. Your own input inside, so every kind of Angular form just works.

Add: `npx ochreui@latest add text-field`
Import: `import { UiTextField, UiInput, UiTextFieldPrefix, UiTextFieldSuffix } from './ui/text-field';`
Selector: `<ui-text-field>`
Docs: /components/text-field

## When to use
- Any one-line field: names, emails, URLs, amounts, search, passwords, keys.
- Settings, sign-up and onboarding forms.

## When not to use
- Several lines: use Text Area.
- A fixed list: use Select or Combobox.
- Verification codes: use OTP Input.

## Usage

```ts
import { Component, signal } from '@angular/core';
import { FormField, form, maxLength, pattern, required } from '@angular/forms/signals';
import { UiInput, UiTextField } from './ui/text-field';

@Component({
  selector: 'app-workspace-form',
  imports: [UiTextField, UiInput, FormField],
  template: `
    <form class="fields" (submit)="save($event)">
      <ui-text-field label="Workspace name" counter clearable>
        <input uiInput [formField]="f.name" />
      </ui-text-field>
      <ui-text-field label="Workspace URL" prefix="northwind.app/" hint="Lowercase letters, numbers and dashes." [error]="f.slug().errors()[0]?.message">
        <input uiInput [formField]="f.slug" spellcheck="false" autocapitalize="none" />
      </ui-text-field>
      <ui-text-field label="Password">
        <input uiInput type="password" [formField]="f.password" autocomplete="new-password" />
      </ui-text-field>
      <ui-text-field label="API key" copyable>
        <input uiInput readonly [value]="apiKey" />
      </ui-text-field>
    </form>
  `,
  styles: `
    .fields { display: flex; flex-direction: column; gap: 16px; max-width: 360px; }
  `,
})
export class WorkspaceForm {
  protected readonly apiKey = 'nw_live_3fK8pQ2r';
  private readonly model = signal({ name: 'Northwind', slug: 'northwind', password: '' });
  protected readonly f = form(this.model, (p) => {
    required(p.name);
    maxLength(p.name, 32);
    pattern(p.slug, /^[a-z0-9-]*$/, { message: 'Only lowercase letters, numbers and dashes.' });
  });

  protected save(event: Event) {
    event.preventDefault();
  }
}
```

## Rules
- Put uiInput on your own <input> inside ui-text-field and bind it with [formField], formControl or ngModel.
- With [formField], set limits through the schema (maxLength()), not the maxlength attribute.
- Pass the error string you want shown; the field doesn't read form state itself.
- Keep your own descriptions with aria-describedby="…" or [aria-describedby], not [attr.aria-describedby].

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | none | Above the input; clicking focuses it. |
| `hint` | `string` | none | Quiet line under the input; the error replaces it. |
| `error` | `string \| null \| undefined` | none | Invalid state: red edge, aria-invalid, message in place of the hint. Signal forms: f.x().errors()[0]?.message. |
| `prefix` | `string` | none | Text before the value, flush, cut at its start when long. Icons: uiTextFieldPrefix. |
| `suffix` | `string` | none | Text after the value. Icons: uiTextFieldSuffix. |
| `size` | `'sm' \| 'md' \| 'lg'` | 'md' | 28/32/36px; Classic 32/36/40; 6px taller with 16px text on touch. |
| `optional` | `boolean` | false | "Optional" after the label, also spoken. |
| `clearable` | `boolean` | false | × while there is a value, plus Escape; dispatches a native input event. |
| `copyable` | `boolean` | false | Copy button that turns into a check; pair with readonly. |
| `counter` | `boolean` | false | "12/40" from the input's maxlength (signal forms: maxLength()). |
| `labels` | `Partial<TextFieldLabels>` | English | Translations: optional, clear, show, hide, copy, copied, pressToCopy. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `cleared` | `void` | After × or Escape emptied the field. |

## TextFieldLabels

| Field | Type | Description |
| --- | --- | --- |
| `optional` | `string` | Tag after the label. |
| `clear` | `string` | Clear button. |
| `show` | `string` | Show password button. |
| `hide` | `string` | Hide password button. |
| `copy` | `string` | Copy button. |
| `copied` | `string` | Copy button and announcement after copying. |
| `pressToCopy` | `string` | Announced when the clipboard is blocked and the text is selected instead. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-text-field-edge` | `var(--ui-hairline)` | Resting edge. |
| `--ui-text-field-edge-hover` | `text at 18%` | Hover edge. |
| `--ui-text-field-edge-focus` | `var(--ui-border-input)` | Focused edge, ≥ 3:1. |
| `--ui-text-field-radius` | `7px` | Corners (Classic 10px). |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | Input, then its show-password or copy button; × is skipped. |
| Esc | Empties a clearable field with a value, before surrounding layers react. |
| Enter or Space | Toggles show password, or copies. |

## Accessibility
- Native input with label for; otherwise aria-label on the input.
- Hint/error and counter in aria-describedby (merged with yours); error sets aria-invalid and is announced.
- Show password / Hide password label says what the button does next; Copied is announced in a status region.
- dir=auto on value and message.
- Text ≥ 4.5:1, focus edge ≥ 3:1; forced colors keep edge and focus outline.
