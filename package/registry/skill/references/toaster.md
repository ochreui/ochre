# Toaster

Short messages any code can raise at the edge of the screen: a small deck that fans out on hover, promise toasts that turn from spinner to check, Undo, swipe to dismiss, F8 to reach them, and each read out once.

Add: `npx ochreui@latest add toaster`
Import: `import { UiToasts, UiToaster, UiToast, UiToastRef, UiToastOptions, UiToastAction, UiToastContext, UiToastText, UiToastMessage, UiToastKind, UiToastPosition, UiToasterLook, UiToastDismissReason } from './ui/toaster';`
Selector: `<ui-toaster>`
Docs: /components/toaster

## When to use
- A short confirmation right after an action: saved, sent, copied, moved to the archive with Undo
- Work the person started and wants to hear back from: an upload, an export, a sync
- An error that doesn't stop the page, such as a sync that can be tried again later

## When not to use
- An error in a form: show it under the field
- Something people must read or answer before they go on: use a Dialog or a banner on the page
- Long work with steps and details: use Progress Tracker or a panel
- Notices that should stay until someone closes them: use Notification Stack

## Usage

```ts
import { Component, inject } from '@angular/core';
import { UiButton } from './ui/button';
import { UiToaster, UiToasts } from './ui/toaster';

@Component({
  selector: 'app-root',
  imports: [UiButton, UiToaster],
  template: `
    <main>
      <button uiButton variant="secondary" (click)="send()">Send invoice</button>
      <button uiButton variant="secondary" (click)="archive()">Archive</button>
    </main>

    <!-- Once, in the app shell. Every inject(UiToasts) in the app shows here. -->
    <ui-toaster />
  `,
})
export class App {
  private readonly toasts = inject(UiToasts);

  protected send() {
    this.toasts.success('Invoice sent', { description: 'Northwind Studio gets it by email' });
  }

  protected archive() {
    this.toasts.show('Invoice archived', {
      description: 'INV-2041',
      action: { label: 'Undo', run: () => this.toasts.show('Invoice restored', { description: 'INV-2041' }) },
    });
  }
}
```

## Rules
- Render one <ui-toaster /> in the app shell. Call UiToasts from event handlers, effects or services, never while rendering.
- Use promise() for async work instead of a loading toast and a separate result toast.
- Keep titles to a few words and put details in the description.
- For something people must answer, use a Dialog. For form errors, show them under the field.
- Put an action on a toast only if the same action exists elsewhere on the page too: a toast can go before someone reaches it.
- To act after Undo had its chance, await ref.closed and check for 'action'.
- A second stack needs a name, and its toasts toaster: that name.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `position` | `'top-start' \| 'top-center' \| 'top-end' \| 'bottom-start' \| 'bottom-center' \| 'bottom-end'` | 'bottom-end' | Corner or edge of the stack. Start and end follow the page's direction. |
| `look` | `'card' \| 'pill'` | 'card' | pill shows one short dark line at a time, for messages such as "Saved": a new toast takes the place of the last. No ×, hairline or deck; an action still works. |
| `inline` | `boolean` | false | In the nearest positioned parent instead of the screen. |
| `name` | `string` | none | Shows only the toasts sent with this toaster name. |
| `duration` | `number` | 4000 | Default time on screen in ms. |
| `visible` | `number` | 3 | Toasts shown at once. The others wait, with their time stopped. |
| `expand` | `boolean` | false | Always a list, never a deck. |
| `offset` | `number` | 24, inline 20 | Distance from the edges in px. Under 600 px it is always 12. |
| `gap` | `number` | 10 | Space between toasts in the list. |
| `hotkey` | `string \| null` | 'F8' | Key that moves focus to the newest toast, with modifiers like 'Alt+T'. A symbol such as '?' matches with or without Shift. null turns it off. |
| `hairline` | `boolean` | true | A thin line at the bottom that runs down with the time left. |
| `closeButton` | `boolean` | true | The × on hover and focus, always on touch screens. |
| `label` | `string` | 'Notifications' | The region's name for screen readers. |
| `labels` | `Partial<ToasterLabels>` | English | region(label, hotkey), close(title), actionHint(action, hotkey), waiting(count) and empty. |

## UiToastOptions

| Field | Type | Description |
| --- | --- | --- |
| `id` | `string` | An id that is on screen updates that toast. |
| `description` | `string` | A line or two under the title. Line breaks are kept. |
| `kind` | `'default' \| 'success' \| 'error' \| 'info' \| 'warning' \| 'loading'` | The icon, and how it is read out. Default: default, with no icon. |
| `action` | `{ label: string; run: (ref: UiToastRef) => unknown }` | One button. The toast closes after it runs, unless run returns false. |
| `duration` | `number` | Milliseconds. Infinity keeps it open. At least 2000; with an action, and for errors, at least 6000. |
| `icon` | `TemplateRef<unknown> \| null` | Your own icon. null shows none, even for a kind. |
| `template` | `TemplateRef<UiToastContext>` | Instead of the title and description. Gets the toast and dismiss. The title still names it for screen readers. |
| `toaster` | `string` | The name of the toaster that shows it. |
| `politeness` | `'polite' \| 'assertive' \| 'off'` | Default: errors assertive, the rest polite. Off for a toast that repeats what is already on screen. |
| `dismissed` | `(toast: UiToast, reason: UiToastDismissReason) => void` | Called once when it starts to leave. |

## UiToastRef

| Field | Type | Description |
| --- | --- | --- |
| `id` | `string` | Yours, or one made up. |
| `update` | `(patch) => void` | Same as UiToasts.update. |
| `dismiss` | `() => void` | Closes it. |
| `closed` | `Promise<'timeout' \| 'close' \| 'swipe' \| 'escape' \| 'action' \| 'api'>` | Settles once it has left, with the reason. |

## ToasterLabels

| Field | Type | Description |
| --- | --- | --- |
| `region` | `(label: string, hotkey: string \| null) => string` | The region's name: "Notifications (F8)". |
| `close` | `(title: string) => string` | The × button's name: "Dismiss: Invoice sent". |
| `actionHint` | `(action: string, hotkey: string \| null) => string` | Read after a toast with an action: "Undo. Press F8 to reach it." |
| `waiting` | `(count: number) => string` | Last list item for screen readers while toasts wait: "2 more notifications waiting". |
| `empty` | `string` | Read when the hotkey finds nothing: "No notifications". |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-toaster-width` | `356px` | Widest a toast gets. It always keeps 12 px from the sides. |
| `--ui-toaster-radius` | `10px, Classic 14px` | Corners of a toast. |
| `--ui-toaster-offset` | `24px, inline 20px` | Distance from the edges, when offset isn't set. |

## Keyboard

| Keys | Action |
| --- | --- |
| F8 | From anywhere: the newest toast, with the stack open and every timer stopped. Again: back to where you were. |
| Tab / Shift Tab | A toast, its action, its ×, then the next toast. Leaving the stack folds it. |
| Escape | Inside the stack: closes the toast, and focus goes to the one that takes its place. After the last one, back to where you were. Outside the stack it does nothing. |
| Enter / Space | On a button: runs the action or closes. |

## Accessibility
- The stack is a region named with its hotkey, "Notifications (F8)", holding a list. Each toast is a focusable list item, read whole.
- New and changed toasts are read once, errors first and right away. Toasts that come together are read as one sentence, the action is named with how to reach it, and nothing stale stays behind for later.
- Time stops while the pointer or keyboard focus is in the stack, while the tab is hidden and while the window is in the background. With an action, a toast stays at least 6 seconds.
- Focus never falls to the page: when the focused toast goes, it moves to the next one, then back to where you were.
- Every × is named after its toast. A swipe is never the only way out: there are Escape and the ×.
- Icons are decoration. The text says what happened, also without colour, and every edge stays in forced colors.
- Inside an open modal dialog, toasts are read out from within the dialog. For flows in a dialog, put an inline toaster in it.
