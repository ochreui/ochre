# Resizable

Panes side by side or stacked with a line between them to drag. Sizes in percent with a min and a max, panes that fold away and come back, and full keyboard control on the line.

Add: `npx ochreui@latest add resizable`
Import: `import { UiResizableGroup, UiResizablePanel, UiResizableHandle } from './ui/resizable';`
Selector: `<ui-resizable-group, ui-resizable-panel, ui-resizable-handle>`
Docs: /components/resizable

## When to use
- A list or sidebar next to a work area whose width people choose: jobs and details, files and an editor.
- An editor above its output or log: nest a vertical group in a pane.
- A pane that folds away and comes back (drag past half its min, or Enter on the line).

## When not to use
- Two views people switch between: use Tabs or Segmented Control.
- A panel that slides over the page for a moment: use Dialog or Popover.
- Only scrolling inside a fixed box: use Scroll Area.

## Usage

```ts
import { Component } from '@angular/core';
import { UiResizableGroup, UiResizableHandle, UiResizablePanel } from './ui/resizable';

@Component({
  selector: 'app-job-console',
  imports: [UiResizableGroup, UiResizablePanel, UiResizableHandle],
  template: `
    <div class="frame">
      <ui-resizable-group>
        <ui-resizable-panel [defaultSize]="30" [minSize]="20" [maxSize]="50" collapsible>
          <nav aria-label="Jobs">Nightly orders export · Refresh price cache · Rebuild search index</nav>
        </ui-resizable-panel>
        <ui-resizable-handle withHandle aria-label="Resize the job list" />
        <ui-resizable-panel [defaultSize]="70" [minSize]="40">
          <ui-resizable-group direction="vertical">
            <ui-resizable-panel [defaultSize]="65">
              <p>Copies yesterday's orders to the warehouse in batches of 500.</p>
            </ui-resizable-panel>
            <ui-resizable-handle aria-label="Resize the log" />
            <ui-resizable-panel [defaultSize]="35" [minSize]="15" collapsible>
              <pre>02:00:11  Wrote batch 1 of 37</pre>
            </ui-resizable-panel>
          </ui-resizable-group>
        </ui-resizable-panel>
      </ui-resizable-group>
    </div>
  `,
  styles: `
    .frame { height: 480px; border: 1px solid var(--ui-border); border-radius: var(--ui-radius-lg); overflow: hidden; }
    nav, p, pre { margin: 0; padding: 14px; }
  `,
})
export class JobConsole {}
```

## Rules
- Panels and handles alternate as direct children of <ui-resizable-group>; nest a whole group inside a panel for the other direction.
- Give the group's parent a height; sizes are percentages.
- A handle trades space only with its two neighbouring panes.
- Store [(layout)] (e.g. localStorage) and pass it back; it is written once per user change.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `direction (UiResizableGroup)` | `'horizontal' \| 'vertical'` | 'horizontal' | Side by side or stacked. The group fills its parent; give the parent a height. |
| `keyboardStep (UiResizableGroup)` | `number` | 5 | Arrow step in %; Shift doubles it. |
| `layout (UiResizableGroup)` | `number[] \| undefined` | undefined | Two-way. Every size in %, written after each user change (not per pointer move). Wins over defaultSize at start; wrong length is ignored. |
| `defaultSize (UiResizablePanel)` | `number` | none | Starting size in %. Panes without one share what is left; all scaled to 100. |
| `minSize (UiResizablePanel)` | `number` | 0 | Smallest size in %; drags, arrows and Home stop here. |
| `maxSize (UiResizablePanel)` | `number` | 100 | Largest size in %. |
| `collapsible (UiResizablePanel)` | `boolean` | false | Snaps to collapsedSize past half its min; Enter on the next handle folds and restores it. |
| `collapsedSize (UiResizablePanel)` | `number` | 0 | Folded size in %. 0 = hidden and inert; more keeps an icon rail. |
| `collapsed (UiResizablePanel)` | `boolean` | false | Two-way. Set from code to fold or unfold with a glide. |
| `id (UiResizablePanel)` | `string` | generated | Target of the handle's aria-controls. |
| `withHandle (UiResizableHandle)` | `boolean` | false | A small grip on the line. |
| `aria-label (UiResizableHandle)` | `string` | 'Resize' | What it resizes: "Resize the job list". |
| `labels (UiResizableHandle)` | `Partial<ResizableLabels>` | { resize: 'Resize' } | Fallback name and the spoken size, for translation. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `layoutChange (UiResizableGroup)` | `number[]` | After each user change: pointerup, a key, Enter, double-click, reset() or [(collapsed)]. |
| `resizing (UiResizableGroup)` | `boolean` | True when a drag starts, false when it ends. |
| `collapsedChange (UiResizablePanel)` | `boolean` | When the pane folds or opens, by any means. |

## ResizableDirection

| Field | Type | Description |
| --- | --- | --- |
| `'horizontal' \| 'vertical'` | `union` | Group direction. |

## ResizableLabels

| Field | Type | Description |
| --- | --- | --- |
| `resize` | `string` | Handle name when it has no aria-label. |
| `size` | `(percent: number) => string` | Optional. Spoken size; default "34%" in the app locale. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-resizable-line` | `color-mix(in srgb, var(--ui-text) 7%, var(--ui-bg-surface))` | Line at rest (8% in Classic); var(--ui-border-input) under prefers-contrast: more. |
| `--ui-resizable-line-active` | `color-mix(in srgb, var(--ui-text) 24%, var(--ui-bg-surface))` | Line on hover after 120ms, and while dragging (25% in Classic). |
| `--ui-resizable-hit` | `var(--ui-space-3)` | Grab strip across the line; var(--ui-space-6) on touch. |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | Next handle; a folded pane's content is skipped. |
| ← / → (↑ / ↓ when stacked) | Move 5%; Shift 10%. Follow the screen in RTL. From a folded pane, away from the edge opens it to its min. |
| Home | Pane before the line to its min. |
| End | Pane before the line to its max; folds a collapsible pane after it. |
| Enter | Fold or restore the collapsible neighbour; focus stays. |
| Double-click | The pair back to its default sizes. |

## Accessibility
- Handle: focusable role=separator, aria-orientation across the group, aria-valuenow/min/max of the pane before it, aria-valuetext "34%", aria-controls that pane.
- Name each handle with aria-label; dev-mode warning when missing.
- A pane folded to 0 is inert.
- Focus ring inside the 12px grab strip, keyboard only (not after a mouse or touch drag).
- Forced colors: line CanvasText, grip edge CanvasText, ring Highlight.
