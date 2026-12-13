# Tabs

Switch between views that share one space: a classic tab bar with a sliding underline, or a browser-like strip of raised chips that close, add, narrow and scroll. Lazy panels, roving focus and Delete to close.

Add: `npx ochreui@latest add tabs`
Import: `import { UiTabs, UiTab, UiTabPanel, UiTabIcon } from './ui/tabs';`
Selector: `<ui-tabs>`
Docs: /components/tabs

## When to use
- Two or more peer views sharing one space, one at a time.
- Open documents in a work area: open, switch, close.

## When not to use
- Ordered steps: use Progress Tracker.
- A choice that filters one view: use Segmented Control.
- Moving between pages: use links or a nav.

## Usage

```ts
import { Component, signal } from '@angular/core';
import { UiTab, UiTabPanel, UiTabs } from './ui/tabs';

@Component({
  selector: 'app-project-tabs',
  imports: [UiTabs, UiTab, UiTabPanel],
  template: `
    <ui-tabs label="Project" [(value)]="view">
      <button uiTab value="overview">Overview</button>
      <button uiTab value="activity" [count]="3">Activity</button>
      <button uiTab value="settings">Settings</button>
      <ng-template uiTabPanel value="overview"><p>18 open tasks, 5 due this week.</p></ng-template>
      <ng-template uiTabPanel value="activity"><p>Idris moved “Pricing page copy” to Review.</p></ng-template>
      <ng-template uiTabPanel value="settings"><p>Project name, members and notifications.</p></ng-template>
    </ui-tabs>
  `,
})
export class ProjectTabs {
  protected readonly view = signal<string | null>('overview');
}
```

## Rules
- Put uiTab on your own <button> elements and an <ng-template uiTabPanel> with the same value for each panel.
- Name the strip with label, aria-label or aria-labelledby; icon-only tabs need aria-label.
- Tabs never remove themselves: handle (tabClose) by dropping the tab from your list; handle (add) by adding one and setting value.
- Not a form field: bind [(value)], not formField or ngModel.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `value` | `string \| null (model)` | first enabled tab | Chosen tab; null once the last tab is gone. |
| `variant` | `'line' \| 'chip'` | 'line' | Sliding underline, or a raised chip on the strip (work-area look). |
| `size` | `'sm' \| 'md'` | 'md' | Line 32/28px, chip 28/24px; Classic +4; touch at least 36. |
| `activation` | `'auto' \| 'manual'` | 'auto' | Arrows choose at once, or only move focus until Enter/Space. |
| `addable` | `boolean` | false | A + button after the last tab that emits add. |
| `label` | `string` | '' | Names the tablist; or aria-label / aria-labelledby. |
| `labels` | `Partial<TabsLabels>` | { close: 'Close {name}', add: 'New tab' } | Every visible or spoken string. |
| `value (UiTab)` | `string` | required | Matches its panel and value. |
| `closable (UiTab)` | `boolean` | false | Close × inside the tab's end; Delete and middle click close too. |
| `disabled (UiTab)` | `boolean` | false | Dimmed, skipped by arrows, can't be chosen. |
| `count (UiTab)` | `number \| string \| null` | null | Small number after the label, read as "Inbox, 12". |
| `id (UiTab)` | `string` | generated | Tab id; the panel points to it. |
| `value (UiTabPanel)` | `string` | required | The tab it belongs to. |
| `keep (UiTabPanel)` | `boolean` | true | Stays rendered (hidden) after another tab is chosen. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `tabClose` | `string` | Value of the tab to close (×, Delete, Backspace, middle click). Drop it from your list; Tabs chooses the left neighbour. |
| `add` | `void` | The + button was pressed. Add a tab and set value to it. |

## TabsLabels

| Field | Type | Description |
| --- | --- | --- |
| `close` | `string` | Close button name; {name} becomes the tab's name. |
| `add` | `string` | Name of the + button. |

## Template: uiTabPanel

A panel, rendered the first time its tab is chosen. Context: `none`.

```html
<ng-template uiTabPanel value="activity"><app-activity /></ng-template>
```

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-tabs-gap` | `0 (line), 6px (chip)` | Space between tabs. |
| `--ui-tabs-min` | `92px` | Narrowest chip tab before the strip scrolls. |
| `--ui-tabs-chip-bg` | `var(--ui-bg-overlay)` | Fill of the chosen chip. |
| `--ui-tabs-indicator` | `var(--ui-text)` | Underline of the chosen line tab. |
| `--ui-tabs-panel-gap` | `12px` | Space between the strip and a panel. |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | Chosen tab (one stop), then +, then the panel. |
| ← / → | Previous / next enabled tab, wrapping; mirrored in RTL. Chooses unless manual. |
| Home / End | First / last enabled tab. |
| Enter / Space | Chooses the focused tab; on +, emits add. |
| Delete / Backspace | Emits tabClose for a closable tab; its neighbour takes focus, and the choice if the tab was chosen. With no enabled tab left, + takes focus. |

## Accessibility
- Named tablist of role=tab buttons, aria-selected, roving tabindex; aria-controls once the panel exists; panels aria-labelledby their tab.
- Close buttons beside the tablist, tabindex -1, named "Close {name}"; closable tabs have aria-keyshortcuts=Delete.
- Count read once in the name; icons aria-hidden.
- A panel with nothing focusable gets tabindex 0.
- Focus ring inset, never clipped; forced colors: SelectedItem edge on the chosen chip, CanvasText underline.
