# Tooltip

A small dark label for one control. It shows on hover after a short wait and at once under keyboard focus, neighbours follow without the wait, a shortcut can sit inside, and it flips to stay on screen.

Add: `npx ochreui@latest add tooltip`
Import: `import { UiTooltip } from './ui/tooltip';`
Selector: `<[uiTooltip]>`
Docs: /components/tooltip

## When to use
- Naming an icon-only control and showing its shortcut.
- Showing the whole of a cut-off label.
- One short line about a control that already has a name.

## When not to use
- Anything clickable, selectable or copyable: use Popover.
- A list of actions: use Dropdown Menu.
- Information needed to finish a task, or a control's only label: touch never shows tooltips.
- Copied/Saved after an action: use a live region or a toast.

## Usage

```ts
import { Component, output } from '@angular/core';
import { UiIconButton, UiIconButtonIcon } from './ui/icon-button';
import { UiTooltip } from './ui/tooltip';

@Component({
  selector: 'app-search-button',
  imports: [UiIconButton, UiIconButtonIcon, UiTooltip],
  template: `
    <button type="button" uiIconButton variant="secondary" label="Search" title=""
      uiTooltip="Search" uiTooltipShortcut="⌘K" uiTooltipSide="bottom" (click)="search.emit()">
      <svg uiIconButtonIcon viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round">
        <circle cx="11" cy="11" r="6.5" />
        <path d="M20 20l-4.4-4.4" />
      </svg>
    </button>
  `,
})
export class SearchButton {
  search = output();
}
```

## Rules
- Put uiTooltip on the focusable control itself; wrap disabled controls in a tabindex=0 span.
- On uiIconButton set title="" so the native tooltip stays away.
- Never put the only label or needed information in a tooltip.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `uiTooltip` | `string \| null` | none | The label; empty or null means no tooltip. Text only, wraps at 240px. |
| `uiTooltipShortcut` | `string` | none | Shortcut after the label, e.g. ⌘K; spelled out for screen readers. |
| `uiTooltipSide` | `'top' \| 'bottom' \| 'left' \| 'right'` | 'top' | Preferred side; flips when the other has more room. |
| `uiTooltipAlign` | `'start' \| 'center' \| 'end'` | 'center' | Edge alignment (start mirrors in RTL); pushed inside the window. |
| `uiTooltipOffset` | `number` | 6 | Gap to the control in px. |
| `uiTooltipDelay` | `number` | 500 | Hover rest before showing, in ms; focus and neighbours within 300ms skip it. |
| `uiTooltipDisabled` | `boolean` | false | Never shows. |
| `uiTooltipOpen` | `boolean` | unset | Controlled open state; your value decides. [(uiTooltipOpen)] also follows hover and focus. |
| `uiTooltipClass` | `string` | none | A class for the label. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `uiTooltipOpenChange` | `boolean` | When it wants to open or close: hover, focus, Escape or a click. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-tooltip-bg` | `var(--ui-bg-neutral-solid)` | Fill, inverted in dark mode. |
| `--ui-tooltip-fg` | `var(--ui-text-on-neutral)` | Text. |
| `--ui-tooltip-max-width` | `240px` | Where text wraps. |
| `--ui-tooltip-drift` | `2px` | Glide-in distance (Classic 3px). |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | Focus shows it at once; moving on hides it. |
| Esc | Hides it before surrounding layers react; focus stays. |
| Enter or Space | Activating the control hides it. |

## Accessibility
- role=tooltip; the control gets aria-describedby while it shows, merged with existing ids, never as its name.
- Repeating the name describes only the shortcut, or nothing.
- Shortcut glyphs are spelled out (⇧⌘S → Shift Command S).
- Opens on keyboard focus, never after a click; Escape hides without moving focus.
- Hoverable; one at a time; never on touch.
- Text ≥ 4.5:1 light and dark; forced colors keep an outline.
