# Tag Input

Several short values in one field, each shown as a chip. Paste a whole list, check each value, flash duplicates, edit with Backspace and the arrows, and cap the count, with signal forms, reactive forms or ngModel.

Add: `npx ochreui@latest add tag-input`
Import: `import { UiTagInput, UiTag } from './ui/tag-input';`
Selector: `<ui-tag-input>`
Docs: /components/tag-input

## When to use
- Several short values in one field: emails to invite, labels, keywords, domains, stop words.
- Lists pasted from elsewhere: commas, semicolons and new lines become chips at once.

## When not to use
- Picking from a fixed list: use Combobox.
- A single value: use Text Field.

## Usage

```ts
import { Component, signal } from '@angular/core';
import { FormField, form, maxLength } from '@angular/forms/signals';
import { UiTag, UiTagInput } from './ui/tag-input';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Component({
  selector: 'app-invite-teammates',
  imports: [UiTagInput, UiTag, FormField],
  template: `
    <ui-tag-input label="Invite teammates" hint="Paste a list: commas, spaces or new lines." avatar>
      <input uiTagInput [formField]="f.emails" placeholder="name@company.com" inputmode="email"
             splitOnSpace [normalize]="lower" [validate]="isEmail" />
    </ui-tag-input>
  `,
})
export class InviteTeammates {
  protected readonly lower = (v: string) => v.trim().toLowerCase();
  protected readonly isEmail = (v: string) => EMAIL.test(v) || `“${v}” doesn't look like an email address.`;
  private readonly model = signal({ emails: ['lena@northwind.io'] });
  protected readonly f = form(this.model, (p) => maxLength(p.emails, 10));
}
```

## Rules
- Put uiTagInput on your own <input> inside ui-tag-input; bind [formField], formControl(Name), ngModel or [(value)].
- The form value is string[]; the input text is only a draft.
- With [formField], set the cap with maxLength() in the schema and let the field set name; do not write maxLength or name attributes.
- Without signal forms, write maxLength="10" and name="…" on the input.
- validate returns true or the message to show; normalize runs first.
- Duplicates compare case-insensitively unless caseSensitive is set.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | none | Above the field; clicking focuses the input. |
| `hint` | `string` | none | Quiet line under the field; a message replaces it. |
| `error` | `string \| null \| undefined` | none | Invalid from outside: red edge, aria-invalid, message in place of the hint. |
| `optional` | `boolean` | false | "Optional" after the label, also spoken. |
| `avatar` | `boolean` | false | First-letter circle on every chip, for people. |
| `labels` | `Partial<TagInputLabels>` | English | Translations; {tag} and {n} are replaced. |
| `value (UiTag)` | `string[] (model)` | [] | The chips; [(value)] or a form binding. |
| `validate (UiTag)` | `(tag: string) => true \| string` | none | Check before adding; a message keeps the text in the field. |
| `normalize (UiTag)` | `(tag: string) => string` | trim | Cleans a value before the check and duplicate test. |
| `splitOnSpace (UiTag)` | `boolean` | false | Space also adds a chip. |
| `caseSensitive (UiTag)` | `boolean` | false | Duplicates compare case-sensitively. |
| `maxLength (UiTag)` | `number` | none | Cap on the chip count; shows n/cap. Signal forms: schema maxLength(). |
| `maxlength (UiTag)` | `number` | none | Lower case: character limit for the typed value, kept on the input. |
| `name (UiTag)` | `string` | none | Native form submission, one hidden input per chip. Signal forms set it. |
| `placeholder (UiTag)` | `string` | "Add…" | While empty; "Add more…" after the first chip, none at the cap. |
| `id / aria-describedby (UiTag)` | `string` | generated | Kept and merged with the field description. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `valueChange (UiTag)` | `string[]` | After a chip is added or removed. |
| `added (UiTag)` | `string[]` | Values just added (several after a paste). |
| `removed (UiTag)` | `string` | Value just removed. |

## TagInputLabels

| Field | Type | Description |
| --- | --- | --- |
| `optional` | `string` | Tag after the label. |
| `add` | `string` | Placeholder with no chips and none of your own. |
| `addMore` | `string` | Placeholder after the first chip. |
| `remove` | `string` | Name of each ×, with {tag}. |
| `added` | `string` | Announced after adding one, with {tag}. |
| `addedMany` | `string` | Announced after a paste, with {n}. |
| `removed` | `string` | Announced after removing, with {tag}. |
| `duplicate` | `string` | Announced for a duplicate, with {tag}. |
| `armed` | `string` | Announced after the first Backspace, with {tag}. |
| `limit` | `string` | Message when the cap stops an addition, with {n}. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-text-field-edge` | `var(--ui-hairline)` | Resting edge (shared with Text Field). |
| `--ui-text-field-edge-hover` | `text at 18%` | Hover edge. |
| `--ui-text-field-edge-focus` | `var(--ui-border-input)` | Focused edge, ≥ 3:1. |
| `--ui-text-field-radius` | `7px` | Corners (Classic 10px). |
| `--ui-tag-input-max-height` | `156px (Classic 168px)` | Height after which the chips scroll. |

## Keyboard

| Keys | Action |
| --- | --- |
| Enter / , / ; | Add the draft as a chip. |
| Space | Add, with splitOnSpace. |
| Tab | Add and move on; stays when rejected. |
| Backspace (empty field) | Select the last chip, then remove it. |
| ← (→ in RTL) at the start | Focus the last chip. |
| ← / → on a chip | Previous / next chip, then the field; mirrored in RTL. |
| Home / End on a chip | First chip / the field. |
| Backspace / Delete / Enter on a chip | Remove; focus the next chip or the field. |
| Esc | Clear the draft and its message; on a chip, back to the field. |

## Accessibility
- Native input named by the label, described by the hint/message and a status region; rejection sets aria-invalid.
- Each × is named "Remove …", tabindex -1, and is the chip's roving focus stop.
- Adds, removals, duplicates and the Backspace selection are announced.
- Never disabled at the cap, so focus never drops to the page.
- Text ≥ 4.5:1, × and focus edge ≥ 3:1; forced colors keep the field edge and chip frames.
