# Icon Button

A square button that is only an icon: ghost, outlined or solid, two sizes, a pressed state for toggles, and its label as the tooltip.

Add: `npx ochreui@latest add icon-button`
Import: `import { UiIconButton, UiIconButtonIcon } from './ui/icon-button';`
Selector: `<button[uiIconButton]>`
Docs: /components/icon-button

## When to use
- Toolbar tools whose icon says it all.
- Quiet actions under a message or on a row: ghost.
- A tool that stays on: [(pressed)].

## When not to use
- Unclear icons or the page's main action: use Button.
- Choosing between views: use Segmented Control.
- Saved on/off settings: use Switch.

## Usage

```ts
import { Component, model, output } from '@angular/core';
import { UiIconButton, UiIconButtonIcon } from './ui/icon-button';

@Component({
  selector: 'app-notes-toolbar',
  imports: [UiIconButton, UiIconButtonIcon],
  template: `
    <div class="tools">
      <button type="button" uiIconButton variant="secondary" label="Search notes" (click)="search.emit()">
        <svg uiIconButtonIcon viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round">
          <circle cx="11" cy="11" r="6.5" />
          <path d="M20 20l-4.4-4.4" />
        </svg>
      </button>
      <button type="button" uiIconButton variant="secondary" label="Unread only" [(pressed)]="unreadOnly">
        <svg uiIconButtonIcon viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round">
          <path d="M5 5.5h14A1.5 1.5 0 0 1 20.5 7v8a1.5 1.5 0 0 1-1.5 1.5h-9l-4.5 3.5v-3.5H5A1.5 1.5 0 0 1 3.5 15V7A1.5 1.5 0 0 1 5 5.5z" />
        </svg>
      </button>
      <button type="button" uiIconButton variant="primary" label="New note" (click)="create.emit()">
        <svg uiIconButtonIcon viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>
    </div>
  `,
  styles: `
    .tools { display: flex; gap: 6px; }
  `,
})
export class NotesToolbar {
  unreadOnly = model(false);
  search = output();
  create = output();
}
```

## Rules
- Always give a label that says what it does.
- Keep a toggle's label stable; let pressed carry the state.
- Put uiIconButtonIcon on the svg, drawn in currentColor.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | required | Accessible name and tooltip. |
| `variant` | `'ghost' \| 'secondary' \| 'primary'` | 'ghost' | Icon only, white with a hairline edge, or dark chip. |
| `size` | `'sm' \| 'md'` | 'md' | 24/28px (icons 14/15); Classic 32/40px. |
| `pressed` | `boolean \| undefined (model)` | unset | Toggle: aria-pressed, gray fill, flips on click. [(pressed)]. |
| `title` | `string` | label | Tooltip; "" removes it. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `pressedChange` | `boolean` | Emitted when a toggle flips. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-icon-button-press` | `0.94` | Scale while held (Classic 0.95). |

## Keyboard

| Keys | Action |
| --- | --- |
| Enter or Space | Clicks it, or flips a toggle. |
| Tab | Moves to the next control. |

## Accessibility
- Native <button>; label is aria-label and title.
- Toggles expose aria-pressed true/false; plain buttons have none.
- Icon (uiIconButtonIcon) is aria-hidden; announce label swaps like Copied in your own live region.
- Rest icons ≥ 4.5:1; forced colors keep outlines and highlight pressed toggles.
- Touch: invisible ring of 36x36 (Classic 42x42) takes the tap.
