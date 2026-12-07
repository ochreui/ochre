# Text Area

Several lines of text with a label, hint and error in place. It grows with what you type, gives more room on request, counts characters, and sends on ⌘ Enter. Your own textarea inside, so every kind of Angular form just works.

Add: `npx ochreui@latest add text-area`
Import: `import { UiTextArea, UiTextarea } from './ui/text-area';`
Selector: `<ui-text-area>`
Docs: /components/text-area

## When to use
- Several lines: descriptions, notes, release notes, feedback.
- Prompts and instructions, with more room while editing.
- Short messages sent with ⌘ Enter.

## When not to use
- One line: use Text Field.
- A chat box with attachments and a send button: use Chat Composer.

## Usage

```ts
import { Component, signal } from '@angular/core';
import { FormField, form, maxLength } from '@angular/forms/signals';
import { UiTextArea, UiTextarea } from './ui/text-area';

@Component({
  selector: 'app-workspace-context',
  imports: [UiTextArea, UiTextarea, FormField],
  template: `
    <ui-text-area
      label="Workspace context"
      hint="Added to every chat in this workspace. ⌘ Enter saves."
      counter
      expandable
      [maxRows]="8"
      submitShortcut
      (submitted)="save($event)"
    >
      <textarea uiTextarea [formField]="f.context"></textarea>
    </ui-text-area>
  `,
})
export class WorkspaceContext {
  private readonly model = signal({ context: 'We sell refurbished laptops to schools in Portugal and Spain.' });
  protected readonly f = form(this.model, (p) => maxLength(p.context, 2000));

  protected save(text: string) {
    console.log('Saved', text.length, 'characters');
  }
}
```

## Rules
- Put uiTextarea on your own <textarea> inside ui-text-area and bind it with [formField], formControl or ngModel.
- With [formField], set limits through the schema (maxLength()), not the maxlength attribute.
- Pass the error string you want shown; the field doesn't read form state itself.
- Don't set rows or a height yourself; use minRows, maxRows and expandedRows.
- Keep your own descriptions with aria-describedby="…" or [aria-describedby], not [attr.aria-describedby].

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | none | Above the field; clicking focuses the text. |
| `hint` | `string` | none | Quiet line under the field; the error replaces it. |
| `error` | `string \| null \| undefined` | none | Invalid state: red edge, aria-invalid, message in place of the hint. Signal forms: f.x().errors()[0]?.message. |
| `optional` | `boolean` | false | "Optional" after the label, also spoken. |
| `counter` | `boolean` | false | "120/2,000" from maxlength (signal forms: maxLength()). Darker at the limit, red over. |
| `minRows` | `number` | 3 | Height while empty, in lines. |
| `maxRows` | `number` | 10 | Grows up to this many lines, then scrolls. |
| `expandable` | `boolean` | false | Corner button for more room. |
| `expandedRows` | `number` | 16 | Lines while expanded, even when empty. |
| `expanded` | `boolean (model)` | false | Expanded state; [(expanded)] to control it. |
| `submitShortcut` | `boolean` | false | ⌘/Ctrl+Enter emits submitted; Enter alone is a new line. |
| `labels` | `Partial<TextAreaLabels>` | English | Translations: optional, moreRoom, lessRoom. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `submitted` | `string` | The value on ⌘/Ctrl+Enter with submitShortcut, even when empty. |
| `expandedChange` | `boolean` | After the corner button changed the room. |

## TextAreaLabels

| Field | Type | Description |
| --- | --- | --- |
| `optional` | `string` | Tag after the label. |
| `moreRoom` | `string` | Corner button while compact. |
| `lessRoom` | `string` | Corner button while expanded. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-text-field-edge` | `var(--ui-hairline)` | Resting edge (shared with Text Field). |
| `--ui-text-field-edge-hover` | `text at 18%` | Hover edge. |
| `--ui-text-field-edge-focus` | `var(--ui-border-input)` | Focused edge, ≥ 3:1. |
| `--ui-text-area-radius` | `8px` | Corners (Classic 10px). |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | Text, then its corner button. |
| Enter | New line, always. |
| ⌘/Ctrl+Enter | With submitShortcut, emits submitted. |
| Enter or Space | On the corner button, toggles the room; focus stays. |

## Accessibility
- Native textarea with label for; otherwise aria-label on the textarea.
- Hint/error and counter in aria-describedby (merged with yours); error sets aria-invalid and is announced.
- Corner button: More room / Less room label, aria-controls the textarea.
- aria-keyshortcuts with submitShortcut; ignored while an IME composes.
- Text ≥ 4.5:1, focus edge ≥ 3:1; forced colors keep edge and focus outline.
