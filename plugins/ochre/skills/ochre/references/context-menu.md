# Context Menu

The menu a right-click opens, with its corner right at the pointer; a long press on touch and Shift F10 from the keyboard. Rows built for the element under the pointer, with icons, shortcuts, checks, red rows and submenus.

Add: `npx ochreui@latest add context-menu`
Import: `import { UiContextMenu, UiMenu, UiMenuItem, UiMenuItemCheckbox, UiMenuItemRadio, UiMenuGroup, UiMenuSeparator, UiMenuLabel, UiMenuIcon } from './ui/context-menu';`
Selector: `<[uiContextMenu]>`
Docs: /components/context-menu

## When to use
- Actions on the thing under the pointer (a file, a row, a message, a canvas shape) where people expect a right-click.
- One menu for a whole list, built from the clicked element: its actions on a row, "New file" on the empty space.
- A shortcut next to a visible way in: the same actions behind a ⋯ button or a toolbar.

## When not to use
- As the only way to reach an action: add a ⋯ button with the same menu.
- A menu that opens from a button: use Dropdown Menu.
- Searching across many commands: use a command menu.
- A preview of what a link points to: use Hover Card.

## Usage

```ts
import { Component, signal } from '@angular/core';
import { UiContextMenu, UiMenu, UiMenuIcon, UiMenuItem, UiMenuSeparator } from './ui/context-menu';

interface Doc {
  id: string;
  name: string;
}

@Component({
  selector: 'app-doc-list',
  imports: [UiContextMenu, UiMenu, UiMenuItem, UiMenuSeparator, UiMenuIcon],
  template: `
    <ul class="docs" [uiContextMenu]="menu">
      @for (d of docs(); track d.id) {
        <li><button type="button" [attr.data-doc]="d.id">{{ d.name }}</button></li>
      }
    </ul>
    <ng-template #menu let-target>
      @let doc = docOf(target);
      <ui-menu [aria-label]="doc ? 'Actions for ' + doc.name : 'List actions'">
        @if (doc) {
          <button uiMenuItem shortcut="⌘O" keys="Meta+O" (selected)="open(doc)">
            <svg uiMenuIcon viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M13.5 4.5h6v6M19.5 4.5l-8 8M17.5 13.5v5a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1h5" /></svg>
            Open
          </button>
          <button uiMenuItem (selected)="duplicate(doc)">Duplicate</button>
          <ui-menu-separator />
          <button uiMenuItem danger (selected)="remove(doc)">Delete</button>
        } @else {
          <button uiMenuItem shortcut="⌘N" keys="Meta+N" (selected)="create()">New document</button>
        }
      </ui-menu>
    </ng-template>
  `,
  styles: `
    .docs { display: grid; gap: 2px; min-height: 160px; margin: 0; padding: 8px; list-style: none; }
    .docs button { width: 100%; padding: 8px; border: 0; border-radius: 8px; background: none; font: inherit; text-align: start; }
    .docs button:hover { background: var(--ui-bg-muted); }
  `,
})
export class DocList {
  protected readonly docs = signal<Doc[]>([
    { id: 'plan', name: 'Q1 roadmap' },
    { id: 'retro', name: 'Launch retro notes' },
  ]);

  protected docOf(target: Element) {
    const id = target.closest('[data-doc]')?.getAttribute('data-doc');
    return this.docs().find((d) => d.id === id);
  }

  protected open(doc: Doc) {}
  protected duplicate(doc: Doc) {}
  protected remove(doc: Doc) {
    this.docs.update((all) => all.filter((d) => d !== doc));
  }
  protected create() {}
}
```

## Rules
- Put [uiContextMenu] on the area (a <ul>, a table wrapper, a canvas), not on an <li> or <tr>: the menu is rendered right after it.
- The template holds one <ui-menu>; submenus are more <ui-menu> in the same template, referenced with [uiSubmenu].
- Use let-target and closest() to build rows for the clicked element; render no rows to let the browser menu show.
- Rows are your own <button> or <a> with uiMenuItem; radio rows sit in <ui-menu-group [(value)]>.
- Shortcuts are display only: wire the keys yourself and pass keys="Meta+D" for screen readers.
- Offer the same actions behind a visible button, opened with openAt().
- Export it as #ctx="uiContextMenu": openAt(x, y, target?, focus?) opens it at a viewport point and returns false without rows; close() closes it.
- Needs dropdown-menu.ts and overlay.ts next to context-menu.ts (the CLI adds them).

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `uiContextMenu` | `TemplateRef<ContextMenuContext>` | required | An <ng-template let-target> holding a <ui-menu> and its submenus, rendered right after the area for each opening. No rows for a target: the browser menu shows. |
| `uiContextMenuDisabled` | `boolean` | false | Never opens; the browser menu shows. |
| `longPress` | `number` | 500 | Touch hold before it opens, in ms; moving more than 10px cancels. |
| `open` | `boolean` | false | Two-way [(open)]; true opens it at the area itself. |
| `labels` | `Partial<ContextMenuLabels>` | { menu: 'Actions' } | The menu name when it has no title or aria-label. |
| `title (UiMenu)` | `string` | none | Small grey heading above the rows; the menu’s name. |
| `aria-label (UiMenu)` | `string` | none | Menu name when there is no title; else labels.menu. |
| `width (UiMenu)` | `number \| string` | none | Panel width (number = px). Default fits the rows, 168px (Classic 180px) to 320px. |
| `labels (UiMenu)` | `Partial<MenuLabels>` | { empty: 'Nothing here yet' } | Visible strings. |
| `id (UiMenu)` | `string` | generated | Panel id; the role=menu element is {id}-list. |
| `disabled (rows)` | `boolean` | false | aria-disabled; faint, skipped by arrows and typeahead, inert on click. |
| `danger (rows)` | `boolean` | false | Red label, icon and highlight. |
| `keepOpen (rows)` | `boolean` | false | The menu stays open after the pick. |
| `shortcut (rows)` | `string` | none | Shown at the end, hidden from screen readers, read left to right. Display only. |
| `keys (rows)` | `string` | none | aria-keyshortcuts, such as Meta+D. |
| `description (rows)` | `string` | none | Quiet second line; the row’s description. |
| `textValue (rows)` | `string` | the row text | What typeahead matches. |
| `uiSubmenu (rows)` | `UiMenu` | none | Opens that menu beside the row; adds the chevron. |
| `checked (UiMenuItemCheckbox)` | `boolean` | false | Two-way [(checked)]; also [formField], formControl, ngModel. |
| `value (UiMenuItemRadio)` | `unknown` | required | Checked when it equals the group value. |
| `value (UiMenuGroup)` | `T` | undefined | The picked radio value. [(value)], [formField], formControl, ngModel. |
| `label (UiMenuGroup)` | `string` | none | Small heading and the group’s name. |
| `disabled (UiMenuGroup)` | `boolean` | false | Disables every row in the group. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `openChange` | `boolean` | Every change of open. |
| `toggled` | `ContextMenuToggle` | { open, target } on every opening (again when a right-click moves it) and on close. |
| `closed (UiMenu)` | `'select' \| 'escape' \| 'outside' \| 'focus-out' \| 'tab' \| 'trigger'` | Why it closed, before open turns false. |
| `selected (rows)` | `void` | Row clicked or picked with Enter or Space (not submenu rows). |
| `checkedChange (UiMenuItemCheckbox)` | `boolean` | Every change of checked. |
| `valueChange (UiMenuGroup)` | `T` | Every change of value. |

## ContextMenuLabels

| Field | Type | Description |
| --- | --- | --- |
| `menu` | `string` | The menu name when it has no title or aria-label. |

## ContextMenuContext

| Field | Type | Description |
| --- | --- | --- |
| `$implicit` | `Element` | The element it opened on (let-target). |
| `close` | `() => void` | Closes the menu. |

## ContextMenuToggle

| Field | Type | Description |
| --- | --- | --- |
| `open` | `boolean` | Whether it is open. |
| `target` | `Element \| null` | The element it is about. |

## MenuLabels

| Field | Type | Description |
| --- | --- | --- |
| `empty` | `string` | Shown when the menu has no rows. |

## Template: uiContextMenu

The menu, built for the element it opened on (let-target). Render no rows for a target and the browser menu shows. Context: `{ $implicit: Element; close: () => void }`.

```html
<ul [uiContextMenu]="menu">…</ul>
<ng-template #menu let-target>
  <ui-menu aria-label="File actions">
    @if (target.closest('[data-file]')) {
      <button uiMenuItem (selected)="open(target)">Open</button>
    }
  </ui-menu>
</ng-template>
```

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-menu-bg` | `var(--ui-bg-overlay)` | Panel fill. |
| `--ui-menu-shadow` | `0.5px ring + soft drop (Classic: 1px ring + two drops)` | Ring and shadow. |
| `--ui-menu-radius` | `12px (Classic 14px)` | Panel corners; rows stay concentric. |
| `--ui-menu-pad` | `4px (Classic 5px)` | Space around the rows. |
| `--ui-menu-min-width` | `168px (Classic 180px)` | Narrowest panel. |
| `--ui-menu-max-width` | `320px` | Widest panel; labels truncate. |

## Keyboard

| Keys | Action |
| --- | --- |
| Shift+F10 / ContextMenu | On an element in the area: open at its start + 12px, halfway down, on the checked row, else the first. |
| ArrowDown / ArrowUp | Next / previous row, wrapping; disabled skipped. |
| Home / End | First / last row. |
| Letters | Typeahead; the same letter again cycles. |
| Enter / Space | Pick and close (unless keepOpen); on a submenu row, open it. |
| ArrowRight / ArrowLeft | Open a submenu / go back; swapped in RTL. |
| Escape | Close the innermost menu; focus to its row or where it was before. |
| Tab | Close all; focus moves on from where it was. |

## Accessibility
- menuitem, menuitemcheckbox and menuitemradio with aria-checked; submenu rows with aria-haspopup, aria-expanded, aria-controls.
- Pointer open focuses the menu element with no active row; keyboard open focuses the checked row or the first. Roving real focus; ring on :focus-visible only.
- Shortcuts aria-hidden and dir=ltr, given as aria-keyshortcuts; the row name is the label only.
- Danger ≥ 4.5:1 at rest and on its highlight; the danger icon stays red; chevron ≥ 3:1.
- Forced colors: panel edge, visible separators, Highlight on the active row.
- The area gets no ARIA: offer the same actions behind a visible ⋯ button.
- Dev-mode warning for a menu without title or aria-label and for icon-only rows.
