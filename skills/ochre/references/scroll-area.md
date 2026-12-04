# Scroll Area

A box that scrolls the browser's own way with a slim bar of its own: it shows on hover and while scrolling, the thumb drags and widens under the pointer, the track pages, and soft fades mark the edges with more to see. Vertical, sideways or both.

Add: `npx ochreui@latest add scroll-area`
Import: `import { UiScrollArea } from './ui/scroll-area';`
Selector: `<ui-scroll-area>`
Docs: /components/scroll-area

## When to use
- A fixed-height list, log or panel inside a card.
- A row wider than its card (attachments, chips, tabs), scrolled sideways.
- Where the native scrollbar looks out of place but scrolling must stay native.

## When not to use
- The page itself: keep the window's scrollbar.
- A sortable, selectable table: a data table has its own scroller.
- Code: a code block scrolls its own lines.
- User-resizable panes: put a Scroll Area inside each pane.

## Usage

```ts
import { Component } from '@angular/core';
import { UiScrollArea } from './ui/scroll-area';

@Component({
  selector: 'app-release-notes',
  imports: [UiScrollArea],
  template: `
    <ui-scroll-area maxHeight="240" fade label="Release notes">
      <ul class="notes">
        @for (note of notes; track note.version) {
          <li><strong>{{ note.version }}</strong> {{ note.summary }}</li>
        }
      </ul>
    </ui-scroll-area>
  `,
  styles: `
    .notes { margin: 0; padding: 4px 16px; list-style: none; }
    .notes li { padding: 10px 0; }
  `,
})
export class ReleaseNotes {
  protected readonly notes = [
    { version: '4.2.0', summary: 'Shared dashboards can be pinned to the sidebar.' },
    { version: '4.1.3', summary: 'CSV exports keep the column order you set.' },
    { version: '4.1.2', summary: 'Faster search across archived projects.' },
    { version: '4.1.0', summary: 'Two-factor sign-in with passkeys.' },
    { version: '4.0.4', summary: 'Fixed time zones in weekly reports.' },
    { version: '4.0.0', summary: 'A new editor, with comments on any line.' },
    { version: '3.9.1', summary: 'Webhooks retry for up to a day.' },
    { version: '3.9.0', summary: 'Audit log filters by person and action.' },
  ];
}
```

## Rules
- Give it a height to scroll in: maxHeight, a fixed block-size, or flex: 1 with min-block-size: 0 in a column.
- Name it with label or labelledBy, not aria-label on the tag: the name goes on the inner scrolling element.
- viewport() returns the scrolling element, for scrollTo, scrollTop or an IntersectionObserver root.
- class, style and id on <ui-scroll-area> land on the outer box.
- With orientation="horizontal" the content keeps its natural width, so flex rows don't wrap. The area itself fills the width it is given and never widens its grid or flex parent.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `orientation` | `'vertical' \| 'horizontal' \| 'both'` | 'vertical' | Which way it scrolls; the other axis is clipped. |
| `type` | `'hover' \| 'scroll' \| 'always'` | 'hover' | Bar shows on hover or while scrolling; only while scrolling; or always while it overflows. |
| `fade` | `boolean` | false | Edge fades (24px, Classic 28px) where there is more to scroll; each shrinks to 0 at its end. |
| `maxHeight` | `number \| string` | none | Grows with its content up to this, then scrolls. Number = px, or any CSS length. |
| `label` | `string` | none | Accessible name of the scroll region (on the scrolling element). |
| `labelledBy` | `string` | none | Id of a visible heading that names the region, instead of label. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `scrolled` | `Event` | The scrolling element's native scroll event. |

## ScrollAreaOrientation

`type ScrollAreaOrientation = 'vertical' | 'horizontal' | 'both'`

## ScrollAreaType

`type ScrollAreaType = 'hover' | 'scroll' | 'always'`

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-scroll-area-thumb` | `color-mix(in oklab, var(--ui-text) 22%, transparent); 24% in Classic` | Thumb at rest. |
| `--ui-scroll-area-thumb-hover` | `color-mix(in oklab, var(--ui-text) 38%, transparent); 40% in Classic` | Thumb while the pointer is on its track. |
| `--ui-scroll-area-thumb-active` | `color-mix(in oklab, var(--ui-text) 50%, transparent); 54% in Classic` | Thumb while dragged. |
| `--ui-scroll-area-fade` | `24px; 28px in Classic` | Longest edge fade. |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | Reaches the box only while it overflows. |
| Arrow keys | Scroll a little (native). |
| Page Up / Page Down / Space | Scroll a page (native). |
| Home / End | Start / end (native, vertical scrollers). |

## Accessibility
- Scrolling is native: wheel, touch, keys, find in page and scrollIntoView all work.
- The scrolling element is a region named by label or labelledBy, and a Tab stop only while it overflows.
- The drawn bar is aria-hidden; keyboard scrolling does the same job.
- Keyboard-only inset focus ring, drawn on the outer box so the fades never hide it.
- Forced colors: CanvasText thumb, Highlight while hovered or dragged.
