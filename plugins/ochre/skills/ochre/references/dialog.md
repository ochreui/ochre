# Dialog

A modal window on a dimmed backdrop: a fixed header and footer around content that scrolls, focus kept inside, a sheet on phones, and an alert dialog that confirms before something can't be undone.

Add: `npx ochreui@latest add dialog`
Import: `import { UiDialog, UiAlertDialog, UiDialogTrigger, UiDialogClose } from './ui/dialog';`
Selector: `<ui-dialog>`
Docs: /components/dialog

## When to use
- A task that needs full attention first: editing, inviting people, connecting an account.
- A confirmation before something irreversible: use ui-alert-dialog.
- Content that opens over the page and returns to the same place on close.

## When not to use
- A short form next to its button: use Popover.
- A list of actions: use Dropdown Menu.
- Searching and running commands: use Command Menu.
- A status after an action: use a toast (an undo is often kinder than a confirm).
- Nothing to show yet: use Empty State.

## Usage

```ts
import { Component, signal } from '@angular/core';
import { FormField, form, required } from '@angular/forms/signals';
import { UiButton } from './ui/button';
import { UiDialog, UiDialogClose, UiDialogTrigger } from './ui/dialog';
import { UiInput, UiTextField } from './ui/text-field';

@Component({
  selector: 'app-edit-report',
  imports: [UiButton, UiDialog, UiDialogClose, UiDialogTrigger, UiTextField, UiInput, FormField],
  template: `
    <button type="button" uiButton variant="secondary" [uiDialogTrigger]="edit">Edit</button>
    <ui-dialog #edit [(open)]="editing" heading="Edit report" description="Changes apply from the next send.">
      <form id="edit-report" (submit)="save($event)">
        <ui-text-field label="Name">
          <input uiInput [formField]="f.name" />
        </ui-text-field>
      </form>
      <div uiDialogFooter>
        <button type="button" uiButton variant="secondary" uiDialogClose>Cancel</button>
        <button type="submit" form="edit-report" uiButton [disabled]="f().invalid()">Save</button>
      </div>
    </ui-dialog>
  `,
})
export class EditReport {
  protected readonly editing = signal(false);
  private readonly model = signal({ name: 'Weekly revenue summary' });
  protected readonly f = form(this.model, (p) => {
    required(p.name);
  });

  protected save(event: Event) {
    event.preventDefault();
    this.editing.set(false);
  }
}
```

## Rules
- Use heading, not title, for the dialog title.
- Put footer buttons in an element marked uiDialogFooter; use uiDialogClose for Cancel.
- contained needs a parent with position: relative.
- If the trigger is removed (e.g. after deleting), move focus in (closed).
- Requires button.ts (ui-alert-dialog uses uiButton) and overlay.ts (the Escape and outside-press layer shared with popovers and menus) next to dialog.ts; the CLI adds both.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `open` | `boolean` | false | Shows it. Two-way [(open)]; turns false when the person closes it. |
| `heading` | `string` | none | Title and accessible name. Or project [uiDialogHeading]. |
| `description` | `string` | none | Quiet line under the title (aria-describedby). Or project [uiDialogDescription]. |
| `size` | `'sm' \| 'md' \| 'lg'` | 'md' | 400, 480 or 720px wide, never wider than the window. |
| `width` | `number \| string` | none | Any width instead of a size (number = px). |
| `closeOnBackdrop` | `boolean` | true | A press on the dim closes it; when off the card pulses. |
| `closeButton` | `boolean` | true | The × in the corner. |
| `contained` | `boolean` | false | Covers its nearest positioned parent instead of the window. |
| `initialFocus` | `HTMLElement \| ElementRef<HTMLElement> \| null` | none | Gets focus on open. Default: [autofocus], first control in content, then footer, else the card. Never the ×. |
| `busy` | `boolean` | false | Escape, the dim, the × and uiDialogClose do nothing; aria-busy set; labels.busy announced. |
| `role` | `'dialog' \| 'alertdialog'` | 'dialog' | ui-alert-dialog sets alertdialog. |
| `id` | `string` | generated | The native dialog's id (aria-controls). |
| `labels` | `Partial<DialogLabels>` | { close: 'Close', busy: 'Working…' } | The ×'s name and the busy announcement. |
| `uiDialogTrigger (UiDialogTrigger)` | `UiDialog \| UiAlertDialog` | required | On the button: opens it, sets aria-haspopup, aria-expanded and aria-controls, gets focus back. |
| `cancelLabel (UiAlertDialog)` | `string` | 'Cancel' | The safe button, focused on open. |
| `confirmLabel (UiAlertDialog)` | `string` | 'Confirm' | The button that goes ahead. |
| `danger (UiAlertDialog)` | `boolean` | false | Confirm turns destructive. |
| `action (UiAlertDialog)` | `() => unknown` | none | Called on confirm. A returned promise keeps it open and busy; resolve closes, reject stays open and emits failed. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `openChange` | `boolean` | Every change of open. |
| `closed` | `'escape' \| 'backdrop' \| 'close-button' \| 'action' \| 'cancel' \| 'confirm'` | After it closed and focus went back. Move focus here if the trigger is gone. |
| `confirmed (UiAlertDialog)` | `void` | Confirm pressed, before a returned promise settles. |
| `failed (UiAlertDialog)` | `unknown` | The action's promise rejected or it threw; stays open. |

## DialogSize

`type DialogSize = 'sm' | 'md' | 'lg'`

## DialogCloseReason

`type DialogCloseReason = 'escape' | 'backdrop' | 'close-button' | 'action' | 'cancel' | 'confirm'`

## DialogLabels

`type DialogLabels = { close: string; busy: string }`

## Template: uiDialogFooter

Marks the footer: a wrapper whose buttons line up at the end, or a single button. Context: `none`.

```html
<div uiDialogFooter>
  <button uiButton variant="secondary" uiDialogClose>Cancel</button>
  <button uiButton>Save</button>
</div>
```

## Template: uiDialogHeading / uiDialogDescription

Rich heading or description instead of the string inputs. Context: `none`.

```html
<span uiDialogHeading>Delete <b>3 reports</b>?</span>
```

## Template: uiDialogMark

An icon tile, a logo or an avatar before the title and description, centred on them. Not part of the name: add aria-hidden when it only decorates. Context: `none`.

```html
<ui-avatar uiDialogMark kind="agent" size="36" seed="assistant_new" aria-hidden="true" />
```

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-dialog-scrim` | `color-mix(in srgb, var(--ui-bg-scrim) 40%, transparent)` | The dim behind the card. |
| `--ui-dialog-radius` | `14px (Classic 20px, inner panel 16px)` | Card corners. |
| `--ui-dialog-shadow` | `var(--ui-shadow-lg)` | Card ring and drop shadow. |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab / Shift+Tab | Moves through the controls inside and goes round. |
| Escape | Closes (alert: cancels). A popover or menu inside closes first. Ignored while busy. |
| Enter | Activates the focused button (the safe one first in an alert); in a field, submits your form. |

## Accessibility
- Native <dialog> with showModal(): page inert, top layer; contained mode adds aria-modal and its own Tab loop.
- Named by the heading (aria-labelledby), described by the description; ui-alert-dialog has role=alertdialog.
- Focus goes to [autofocus] or the first control, never the ×, and returns to the trigger on close.
- Busy: confirm keeps focus with aria-busy, cancel is aria-disabled (not disabled), dialog has aria-busy and a polite live region.
- A refused press on the dim keeps focus; the × has one name (aria-label, no title).
- Forced colors: 2px card edge.
