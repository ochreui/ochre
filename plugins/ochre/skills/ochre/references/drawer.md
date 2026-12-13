# Drawer

A panel that slides in from the start or end edge, or up from the bottom as a sheet, over a dimmed page: focus kept inside, page scroll locked, and focus back on the trigger when it closes.

Add: `npx ochreui@latest add drawer`
Import: `import { UiDrawer, UiDrawerTrigger, UiDrawerClose } from './ui/drawer';`
Selector: `<ui-drawer>`
Docs: /components/drawer

## When to use
- Filters, row details or a quick form next to the list, without leaving the page.
- Main navigation on small screens, from the start edge.
- A short set of choices on a phone, as a bottom sheet.

## When not to use
- A short question or confirmation: use Dialog or its alert dialog.
- Content that should stay visible beside the page: use Resizable.
- A list of actions next to a button: use Dropdown Menu.

## Usage

```ts
import { Component, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { UiButton } from './ui/button';
import { UiCheckbox, UiCheckboxInput } from './ui/checkbox';
import { UiDrawer, UiDrawerClose, UiDrawerTrigger } from './ui/drawer';

@Component({
  selector: 'app-order-filters',
  imports: [UiButton, UiCheckbox, UiCheckboxInput, UiDrawer, UiDrawerClose, UiDrawerTrigger, FormField],
  template: `
    <button type="button" uiButton variant="secondary" [uiDrawerTrigger]="filters">Filters</button>
    <ui-drawer #filters title="Filters" description="Applies to this list only.">
      <ui-checkbox label="Paid"><input type="checkbox" uiCheckbox [formField]="f.paid" /></ui-checkbox>
      <ui-checkbox label="Pending"><input type="checkbox" uiCheckbox [formField]="f.pending" /></ui-checkbox>
      <ui-checkbox label="Refunded"><input type="checkbox" uiCheckbox [formField]="f.refunded" /></ui-checkbox>
      <div uiDrawerFooter>
        <button type="button" uiButton variant="secondary" (click)="reset()">Reset</button>
        <button type="button" uiButton uiDrawerClose (click)="apply()">Apply</button>
      </div>
    </ui-drawer>
  `,
})
export class OrderFilters {
  private readonly model = signal({ paid: true, pending: true, refunded: false });
  protected readonly f = form(this.model);

  protected reset() {
    this.model.set({ paid: true, pending: true, refunded: true });
  }

  protected apply() {
    console.log('Filter by', this.model());
  }
}
```

## Rules
- Use title (or aria-label when there is none) to name it.
- Put footer buttons in an element marked uiDrawerFooter; use uiDrawerClose on Cancel/Done buttons and nav links.
- contained needs a parent with position: relative (and overflow: hidden to clip the slide).
- If the trigger is removed, move focus in (closed).
- Requires overlay.ts (the Escape and outside-press layer shared with popovers and menus) next to drawer.ts; the CLI adds it.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `open` | `boolean` | false | Shows it. Two-way [(open)]; turns false when the person closes it. |
| `side` | `'start' \| 'end' \| 'bottom'` | 'end' | The edge it comes from; start/end follow the writing direction; bottom is a sheet. |
| `size` | `number \| string` | 360px (sheet: 85%) | Width at start/end, or the sheet's max height (number = px). Never wider than the window less 16px. |
| `title` | `string` | none | Heading and accessible name (aria-labelledby). |
| `description` | `string` | none | Quiet line under the title (aria-describedby). |
| `aria-label` | `string` | none | The name when there is no title; moved to the dialog. |
| `dismissible` | `boolean` | true | Escape, a scrim press and a swipe close it; when false only the × and uiDrawerClose do. |
| `contained` | `boolean` | false | Covers its nearest positioned parent instead of the window; still traps focus. |
| `showClose` | `boolean` | true | The × in the header. |
| `id` | `string` | generated | The native dialog's id (aria-controls). |
| `labels` | `Partial<DrawerLabels>` | { close: 'Close' } | The ×'s name. |
| `uiDrawerTrigger (UiDrawerTrigger)` | `UiDrawer` | required | On the button: opens it, sets aria-haspopup, aria-expanded and aria-controls, gets focus back. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `openChange` | `boolean` | Every change of open. |
| `opened` | `void` | After it opened and focus moved in. |
| `closed` | `'escape' \| 'scrim' \| 'close' \| 'swipe' \| 'code'` | After it closed and focus went back. Move focus here if the trigger is gone. |

## DrawerSide

`type DrawerSide = 'start' | 'end' | 'bottom'`

## DrawerCloseReason

`type DrawerCloseReason = 'escape' | 'scrim' | 'close' | 'swipe' | 'code'`

## DrawerLabels

`type DrawerLabels = { close: string }`

## Template: uiDrawerFooter

Marks the sticky footer: a wrapper whose buttons line up at the end, or a single button. Context: `none`.

```html
<div uiDrawerFooter>
  <button uiButton variant="secondary">Reset</button>
  <button uiButton uiDrawerClose>Apply</button>
</div>
```

## Template: uiDrawerHeader

Extra header content under the title, such as a logo. Context: `none`.

```html
<div uiDrawerHeader>Larkspur Goods</div>
```

## Template: uiDrawerClose

On a button or link inside: closes the drawer it is in (reason 'close'). Context: `none`.

```html
<button uiButton uiDrawerClose>Done</button>
```

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-drawer-size` | `360px (sheet: 85%)` | Width at start/end; the sheet's max height. The size input wins. |
| `--ui-drawer-radius` | `var(--ui-radius-xl) (18px)` | Corners on the open side; the edge side follows the inset, square when flush. |
| `--ui-drawer-bg` | `var(--ui-bg-overlay)` | Panel fill. |
| `--ui-drawer-inset` | `8px (6px under 600px)` | Gap to the edges; 0 sits it flush. |
| `--ui-drawer-scrim` | `color-mix(in srgb, var(--ui-bg-scrim) 75%, transparent)` | The dim behind it. |

## Keyboard

| Keys | Action |
| --- | --- |
| Enter / Space | On the trigger: opens it and moves focus inside. |
| Tab / Shift+Tab | Moves through the controls inside and goes round. |
| Escape | Closes it if dismissible. A popover or menu inside closes first. |

## Accessibility
- Native <dialog> with showModal(): page inert, top layer; contained mode adds aria-modal and its own Tab loop.
- Named by the title (aria-labelledby) or aria-label, described by the description; dev-mode warning without a name.
- Focus goes to [autofocus], else the first control in the content, then the footer, else the panel; never the ×. It returns to the trigger on close.
- A scrim press closes only when it starts and ends on the scrim; the grab bar is aria-hidden.
- Forced colors: 1px panel edge, the scrim stays. Reduced motion: a quick fade, no slide.
