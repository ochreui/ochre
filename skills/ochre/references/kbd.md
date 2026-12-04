# Kbd

A chip for keyboard shortcuts: one key or a whole combo in one chip. mod becomes ⌘ on a Mac and Ctrl elsewhere, and screen readers hear the keys spelled out.

Add: `npx ochreui@latest add kbd`
Import: `import { UiKbd } from './ui/kbd';`
Selector: `<kbd[ui-kbd]>`
Docs: /components/kbd

## When to use
- Next to a menu item or a command, to show its shortcut.
- On a help sheet or settings page that lists shortcuts.
- When running text names a key.
- Inside a tooltip or on a dark button: in the flat look the chip takes its colors from the text around it.

## When not to use
- A status or a count: use a badge.
- Code, a shell command or a file path: use inline <code>.
- Something people click or remove: use a button or a tag.
- Touch-only screens.

## Usage

```ts
import { Component } from '@angular/core';
import { UiKbd } from './ui/kbd';

@Component({
  selector: 'app-search-hint',
  imports: [UiKbd],
  template: `
    <span>Search</span>
    <kbd ui-kbd [keys]="['mod', 'k']"></kbd>
  `,
})
export class SearchHint {}
```

## Rules
- Write mod, not cmd or ctrl, so each platform sees its own key.
- List keys in the order they are pressed: modifiers first, then the main key.
- Use <kbd ui-kbd> on a real kbd element; one chip per shortcut, never one per key and never a '+' between keys.
- Show shortcuts in menus, tooltips and help sheets, not on every button.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `keys` | `string \| string[]` | none | One key or a combo in one chip. Named keys: mod, cmd, ctrl, alt, shift, enter, esc, tab, space, backspace, delete, up, down, left, right, pageup, pagedown, home, end. Anything else is shown as written; single letters as capitals. |
| `size` | `'sm' \| 'md'` | 'sm' | sm for menus and running text, md for shortcut lists. |
| `platform` | `'mac' \| 'other'` | detected | Forces Mac symbols or Windows/Linux words. 'other' during server rendering. |
| `(content)` | `text` | none | Shown as one plain key when keys is left out; ignored when keys is set. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-kbd-bg` | `faint wash of currentColor; --ui-bg-overlay with data-ui-look="tray"` | Chip fill. |
| `--ui-kbd-edge` | `faint ring of currentColor; --ui-border with data-ui-look="tray"` | Chip ring. |

## Accessibility
- A real <kbd>, read in place within the sentence.
- Glyphs are aria-hidden; visually hidden text spells the keys out ("Command Shift A").
- Not focusable; the app handles the shortcut itself.
- In forced-colors mode the chip gets a 1px system-color border.
