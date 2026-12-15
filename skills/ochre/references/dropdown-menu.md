# Dropdown Menu

Actions and choices behind any button: icons, shortcuts, checks, red rows and submenus, with a gliding highlight, typeahead and the full menu keyboard. Your own buttons and links are the rows.

Add: `npx ochreui@latest add dropdown-menu`
Import: `import { UiMenu, UiMenuTrigger, UiMenuItem, UiMenuItemCheckbox, UiMenuItemRadio, UiMenuGroup, UiMenuSeparator, UiMenuLabel, UiMenuIcon } from './ui/dropdown-menu';`
Selector: `<ui-menu>`
Docs: /components/dropdown-menu

## When to use
- Actions on one thing behind a ⋯ button: open, duplicate, move, delete.
- A short choice that changes the view at once (sort, density), shown with a check.
- Account and workspace menus with a header and submenus.

## When not to use
- Picking a value for a form field: use Select.
- Searching many commands or pages: use a command menu.
- A short form or explanation next to a button: use Popover.
- Filters with several groups and counts: use Filter Menu.

## Usage

```ts
import { Component, signal } from '@angular/core';
import { UiButton } from './ui/button';
import { UiMenu, UiMenuGroup, UiMenuIcon, UiMenuItem, UiMenuItemRadio, UiMenuSeparator, UiMenuTrigger } from './ui/dropdown-menu';

@Component({
  selector: 'app-report-actions',
  imports: [UiButton, UiMenu, UiMenuTrigger, UiMenuItem, UiMenuItemRadio, UiMenuGroup, UiMenuSeparator, UiMenuIcon],
  template: `
    <button type="button" uiButton variant="secondary" [uiMenuTrigger]="actions">Actions</button>
    <ui-menu #actions align="end">
      <button uiMenuItem shortcut="⌘D" keys="Meta+D" (selected)="duplicate()">
        <svg uiMenuIcon viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M8.5 8.5h11v11h-11zM15.5 8.5v-4h-11v11h4" /></svg>
        Duplicate
      </button>
      <button uiMenuItem [uiSubmenu]="folders">Move to</button>
      <ui-menu-separator />
      <button uiMenuItem danger (selected)="remove()">Delete report</button>
    </ui-menu>
    <ui-menu #folders>
      <ui-menu-group [(value)]="folder">
        <button uiMenuItemRadio value="finance">Finance</button>
        <button uiMenuItemRadio value="sales">Sales</button>
        <button uiMenuItemRadio value="archive">Archive</button>
      </ui-menu-group>
    </ui-menu>
  `,
})
export class ReportActions {
  protected readonly folder = signal('finance');

  protected duplicate() {}
  protected remove() {}
}
```

## Rules
- Write <ui-menu> right after its trigger; a submenu is another <ui-menu> referenced with [uiSubmenu].
- One menu can serve many triggers (a ⋯ on each row): the one that opens it is its anchor; from code, call openWith(how, trigger).
- Rows are your own <button> or <a> with uiMenuItem; checkbox and radio rows are <button> only.
- Put radio rows in <ui-menu-group [(value)]>; mark row icons with uiMenuIcon.
- Give the trigger a name (text or aria-label), or give the menu a title or aria-label.
- Shortcuts are display only: wire the keys yourself and pass keys="Meta+D" for screen readers.
- Needs overlay.ts next to dropdown-menu.ts (the CLI adds it): the placement, Escape and outside-press layer shared by the floating components.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `open` | `boolean` | false | Shows it. Two-way [(open)]; the trigger also opens and closes it. |
| `side` | `'bottom' \| 'top'` | 'bottom' | Preferred side; flips to the side with more room. |
| `align` | `'start' \| 'end'` | 'start' | Edges that line up (logical in RTL); switches when it would stick out. |
| `offset` | `number` | 6 | Gap to the trigger in px. |
| `title` | `string` | none | Small grey heading above the rows; the menu’s name. |
| `width` | `number \| string` | none | Panel width (number = px). Default fits the rows, 168px (Classic 180px) to 320px. |
| `aria-label` | `string` | none | Menu name when there is no title; else the trigger names it. |
| `labels` | `Partial<MenuLabels>` | { empty: 'Nothing here yet' } | Visible strings. |
| `id` | `string` | generated | Panel id; the role=menu element is {id}-list. |
| `uiMenuTrigger (UiMenuTrigger)` | `UiMenu` | required | On the button: toggles on click, opens with Enter, Space, ↓ (checked row, else first) and ↑ (last); sets aria-haspopup, aria-expanded, aria-controls and an id. |
| `disabled (rows)` | `boolean` | false | aria-disabled; faint, skipped by arrows and typeahead, inert on click. |
| `danger (rows)` | `boolean` | false | Red label, icon and highlight. |
| `keepOpen (rows)` | `boolean` | false | The menu stays open after the pick. |
| `shortcut (rows)` | `string` | none | Shown at the end, hidden from screen readers. Display only. |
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
| `closed` | `'select' \| 'escape' \| 'outside' \| 'focus-out' \| 'tab' \| 'trigger'` | Why it closed, before open turns false. |
| `selected (rows)` | `void` | Row clicked or picked with Enter or Space (not submenu rows). |
| `checkedChange (UiMenuItemCheckbox)` | `boolean` | Every change of checked. |
| `valueChange (UiMenuGroup)` | `T` | Every change of value. |

## MenuLabels

| Field | Type | Description |
| --- | --- | --- |
| `empty` | `string` | Shown when the menu has no rows. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-menu-bg` | `var(--ui-bg-overlay)` | Panel fill. |
| `--ui-menu-shadow` | `0.5px ring + soft drop (Classic: 1px ring + two drops)` | Ring and shadow. |
| `--ui-menu-radius` | `12px (Classic 14px)` | Panel corners; rows stay concentric. |
| `--ui-menu-pad` | `4px (Classic 5px)` | Space around the rows. |
| `--ui-menu-min-width` | `168px (Classic 180px)` | Narrowest panel. |
| `--ui-menu-max-width` | `320px` | Widest panel; labels truncate. |
| `--ui-menu-trigger-w` | `set while open` | The trigger’s width, for width="var(--ui-menu-trigger-w)". |

## Keyboard

| Keys | Action |
| --- | --- |
| Enter / Space / ArrowDown | On the trigger: open on the checked row (radio or checkbox), else the first row. |
| ArrowUp | On the trigger: open on the last row. |
| ArrowDown / ArrowUp | Next / previous row, wrapping; disabled skipped. |
| Home / End | First / last row. |
| Letters | Typeahead; the same letter again cycles. |
| Enter / Space | Pick and close (unless keepOpen); on a submenu row, open it. |
| ArrowRight / ArrowLeft | Open a submenu / go back; swapped in RTL. |
| Escape | Close the innermost menu; focus to its row or the trigger. |
| Tab | Close all; focus moves on from the trigger. |

## Accessibility
- Menu-button pattern: aria-haspopup, aria-expanded, aria-controls; menuitem, menuitemcheckbox and menuitemradio with aria-checked.
- Roving real focus over tabindex=-1 rows; ring on :focus-visible only.
- Shortcuts aria-hidden, given as aria-keyshortcuts; the row name is the label only.
- Pointer open focuses the menu element with no active row; keyboard open focuses the checked row (radio or checkbox) or the first.
- Title ≥ 4.5:1; danger ≥ 4.5:1 at rest and on its highlight and red in every state; shortcuts and chevron ≈ 3:1 (shortcuts are also aria-keyshortcuts).
- Forced colors: panel edge, visible separators, Highlight on the active row.
- Dev-mode warning for a nameless menu and icon-only rows.
