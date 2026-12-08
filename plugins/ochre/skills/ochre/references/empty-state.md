# Empty State

What a list, table or panel shows while it has nothing: an icon on a soft tile, a title, one quiet line and the first step. Framed, or bare to fill a panel.

Add: `npx ochreui@latest add empty-state`
Import: `import { UiEmptyState, UiEmptyStateIcon, UiEmptyStateHeading, UiEmptyStateText } from './ui/empty-state';`
Selector: `<ui-empty-state>`
Docs: /components/empty-state

## When to use
- A list, table or board with nothing yet: say what will appear and offer the first step.
- A search or filter that matched nothing, with a button that clears it.
- A panel or page with nothing selected: use it bare.

## When not to use
- While data is loading: use Skeleton, then the empty state if it stays empty.
- Errors or a failed load: say what went wrong, with a retry.
- A first-run checklist with several steps.

## Usage

```ts
import { Component, input, output } from '@angular/core';
import { UiButton, UiButtonIcon } from './ui/button';
import { UiEmptyState, UiEmptyStateIcon } from './ui/empty-state';

export interface Webhook {
  id: string;
  url: string;
}

@Component({
  selector: 'app-webhook-list',
  imports: [UiEmptyState, UiEmptyStateIcon, UiButton, UiButtonIcon],
  template: `
    @if (hooks().length) {
      <ul>
        @for (hook of hooks(); track hook.id) {
          <li>{{ hook.url }}</li>
        }
      </ul>
    } @else {
      <ui-empty-state heading="No webhooks yet" text="Endpoints you add here get a POST each time a run finishes or fails.">
        <svg uiEmptyStateIcon viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round">
          <circle cx="12" cy="12" r="2.25" />
          <path d="M7.4 7.4a6.5 6.5 0 0 0 0 9.2M16.6 7.4a6.5 6.5 0 0 1 0 9.2M4.2 4.2a11 11 0 0 0 0 15.6M19.8 4.2a11 11 0 0 1 0 15.6" />
        </svg>
        <button uiButton variant="secondary" size="sm" type="button" (click)="add.emit()">
          <svg uiButtonIcon viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
            <path d="M8 3.5v9M3.5 8h9" />
          </svg>
          Add endpoint
        </button>
      </ui-empty-state>
    }
  `,
})
export class WebhookList {
  readonly hooks = input<Webhook[]>([]);
  readonly add = output();
}
```

## Rules
- Show it in place of the list, only once loading has finished.
- One short title and one line of text; the first step as a small secondary button.
- Use bare + tall inside a panel with a height; framed inside a page or a list area.
- Put uiEmptyStateHeading / uiEmptyStateText on a <span>, never a <p>.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `heading` | `string` | none | What is empty: "No webhooks yet". Needed unless uiEmptyStateHeading is projected. |
| `headingLevel` | `2 \| 3 \| 4 \| 5 \| 6` | none | Makes the title role=heading at this level; otherwise a paragraph. |
| `text` | `string` | none | One line on what will show up here or how to get there; balanced when it wraps. |
| `icon` | `boolean` | true | Shows the tile with the projected svg[uiEmptyStateIcon], or a document glyph. false leaves it out. |
| `bare` | `boolean` | false | No frame and no padding. |
| `tall` | `boolean` | false | min-height 100% and centred; the parent needs a height. |
| `(content)` | `elements` | none | Anything else is the actions row: centred, gap 8px, wraps. |

## EmptyStateHeadingLevel

`type EmptyStateHeadingLevel = 2 | 3 | 4 | 5 | 6`

## Template: uiEmptyStateIcon

Your icon on the tile: 18px (Classic 20px), aria-hidden, focusable=false. Context: `none`.

```html
<svg uiEmptyStateIcon viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">…</svg>
```

## Template: uiEmptyStateHeading / uiEmptyStateText

Rich title or text instead of the string inputs. Put them on a <span>. Context: `none`.

```html
<span uiEmptyStateText>Press <kbd>N</kbd> to start one.</span>
```

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-empty-state-bg` | `var(--ui-bg-subtle); with data-ui-look="tray" none in light, a 60% var(--ui-bg-surface) wash in dark` | Frame fill. |
| `--ui-empty-state-edge` | `a 0.5px ring (6% text in light, var(--ui-hairline) in dark); var(--ui-border) 1px dashed with data-ui-look="tray"` | Frame edge colour. |
| `--ui-empty-state-radius` | `12px; 16px with data-ui-look="tray"` | Frame corners. |
| `--ui-empty-state-measure` | `430px` | Widest text line. |

## Accessibility
- Only the icon tile is aria-hidden; title, text and actions are read in order.
- Takes no focus; Tab goes to the actions.
- After a search or filter, put role=status on a wrapper that stays mounted, not on the empty state.
- headingLevel makes the title reachable by heading navigation.
- Title and text have dir=auto.
- Forced colors: the frame and tile keep a 1px system-colour border.
- Dev-mode warning when there is no heading.
