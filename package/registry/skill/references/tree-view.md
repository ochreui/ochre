# Tree View

Folders and files, or any hierarchy, where one row is picked: chevron folders that glide open, indent guides that darken around the picked row, a quiet meta per row, and the full tree keyboard with typeahead. The pick works with signal forms, reactive forms or ngModel.

Add: `npx ochreui@latest add tree-view`
Import: `import { UiTreeView, UiTreeIcon } from './ui/tree-view';`
Selector: `<ui-tree-view>`
Docs: /components/tree-view

## When to use
- Folders and files: repositories, drives, knowledge bases, job outputs.
- Any hierarchy browsed to pick one item: projects, docs outlines, nested categories.
- A side panel whose picked row drives a viewer.

## When not to use
- Many columns, sorting or multi-select: use a data table.
- Where a page sits in a hierarchy: use Breadcrumb.
- A flat list of choices: use Select or Dropdown Menu.

## Usage

```ts
import { Component, signal } from '@angular/core';
import { TreeNode, UiTreeIcon, UiTreeView } from './ui/tree-view';

@Component({
  selector: 'app-handbook-files',
  imports: [UiTreeView, UiTreeIcon],
  template: `
    <ui-tree-view aria-label="Handbook" [items]="files" [expanded]="['guides']" [(value)]="selected" (picked)="open($event.node)">
      <ng-template uiTreeIcon let-node let-open="open">
        <svg class="ui-icon" viewBox="0 0 16 16" aria-hidden="true">
          @if (!node.children) {
            <path d="M9 2H4.5A1.5 1.5 0 0 0 3 3.5v9A1.5 1.5 0 0 0 4.5 14h7a1.5 1.5 0 0 0 1.5-1.5V6zM9 2v4h4" />
          } @else if (open) {
            <path d="M2 11.5v-7A1.5 1.5 0 0 1 3.5 3h2.4l1.6 1.5h4A1.5 1.5 0 0 1 13 6v1M2 11.5 3.7 7.9A1.5 1.5 0 0 1 5 7h8.3a.8.8 0 0 1 .7 1.1l-1.5 3.8a1.5 1.5 0 0 1-1.4 1.1h-7.6A1.5 1.5 0 0 1 2 11.5z" />
          } @else {
            <path d="M2 4.5A1.5 1.5 0 0 1 3.5 3h2.4l1.6 1.5h5A1.5 1.5 0 0 1 14 6v5.5a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 11.5z" />
          }
        </svg>
      </ng-template>
    </ui-tree-view>
  `,
})
export class HandbookFiles {
  protected readonly files: TreeNode[] = [
    {
      id: 'guides',
      label: 'guides',
      children: [
        { id: 'onboarding', label: 'onboarding.md', meta: '4 KB' },
        { id: 'on-call', label: 'on-call.md', meta: '9 KB' },
      ],
    },
    { id: 'policies', label: 'policies', children: [{ id: 'expenses', label: 'expenses.md' }] },
    { id: 'contacts', label: 'contacts.csv', meta: '1 KB' },
  ];
  protected readonly selected = signal<string | null>('onboarding');
  protected readonly reading = signal<TreeNode | null>(null);

  protected open(node: TreeNode) {
    if (!node.children) this.reading.set(node);
  }
}
```

## Rules
- Give every node a unique id; a children array (even empty) makes a folder.
- Name the tree with aria-label or aria-labelledby.
- Draw icons with <ng-template uiTreeIcon let-node let-open="open"> and currentColor.
- Bind the pick with [(value)], [formField], formControl or ngModel; use (picked) to act on every pick.
- With [formField], don't set disabled or name: the schema does.
- Arrow keys move focus only; selection follows Enter, Space or a click.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `items` | `readonly TreeNode[]` | required | Top-level nodes; ids unique across the tree. |
| `value` | `string \| null (model)` | null | Picked id; [(value)] or a form binding. |
| `expanded` | `readonly string[] (model)` | [] | Open folder ids; [(expanded)] to control, [expanded] for the start. |
| `guides` | `boolean` | true | Lines under open folders; darker around the picked row. |
| `disabled` | `boolean` | false | Whole tree off; forms set it. |
| `invalid` | `boolean` | false | aria-invalid; signal forms set it. |
| `labels` | `Partial<TreeViewLabels>` | English | Translations: empty. |
| `aria-label / aria-labelledby` | `string` | none | Names the tree; one is required. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `picked` | `TreePick` | { id, node } after click, Enter or Space, also on re-picks; not on form writes. |
| `valueChange` | `string \| null` | A pick changed the value. |
| `expandedChange` | `readonly string[]` | A folder opened or closed. |
| `touch` | `void` | Focus left the tree. |

## TreeNode

| Field | Type | Description |
| --- | --- | --- |
| `id` | `string` | Unique across the tree. |
| `label` | `string` | Row text and accessible name. |
| `meta` | `string` | Quiet end detail; the row description. |
| `disabled` | `boolean` | Faded, skipped, inert; folders stay closed. |
| `children` | `readonly TreeNode[]` | Makes a folder, even when empty. |
| `icon` | `string` | Key for the uiTreeIcon template. |
| `data` | `T` | Your payload, returned in picked. |

## TreePick

| Field | Type | Description |
| --- | --- | --- |
| `id` | `string` | Picked id. |
| `node` | `TreeNode` | Picked node. |

## TreeIconContext

| Field | Type | Description |
| --- | --- | --- |
| `$implicit` | `TreeNode` | The node. |
| `open` | `boolean` | Folder is open. |
| `selected` | `boolean` | Row is picked. |

## TreeViewLabels

| Field | Type | Description |
| --- | --- | --- |
| `empty` | `string` | Line in an open empty folder. |

## Template: uiTreeIcon

Draws the 16px icon before each label. Use currentColor: muted, full ink on the picked row. Context: `{ $implicit: TreeNode; open: boolean; selected: boolean }`.

```html
<ng-template uiTreeIcon let-node let-open="open">
  <svg class="ui-icon" viewBox="0 0 16 16" aria-hidden="true"><path [attr.d]="node.children ? (open ? folderOpen : folder) : file" /></svg>
</ng-template>
```

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-tree-row-h` | `calc(var(--ui-control-h-sm) + 4px * tray)` | Row height: 28, Classic 32; on touch screens 36, Classic 40. |
| `--ui-tree-indent` | `calc(var(--ui-space-4) + 2px * tray)` | Indent per level: 16, Classic and touch 18; capped at 45%. |
| `--ui-tree-hover-bg` | `text at about 3%` | Hovered row. |
| `--ui-tree-selected-bg` | `text at about 6%` | Picked row. |
| `--ui-tree-chevron` | `muted at 45%, Classic 59% (about 51% in dark)` | Resting chevrons; var(--ui-text-muted) for 3:1. The Empty line is var(--ui-text-muted). |
| `--ui-tree-guide` | `text at about 8%` | Guides. |
| `--ui-tree-guide-active` | `text at about 22%` | Guide around the picked row. |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | Enter on the last-used, picked or first row; Tab again leaves. |
| ↓ / ↑ | Next / previous visible row; disabled skipped; no wrap. |
| → | Open a folder; on an open one, go to its first row. |
| ← | Close an open folder; else go to the parent. |
| Home / End | First / last visible row. |
| Enter | Pick; on a folder also toggle. |
| Space | Pick. |
| * | Open every folder at this level. |
| a–z, 0–9 | Typeahead over visible enabled rows; repeat a letter to cycle. |

## Accessibility
- role=tree with treeitems carrying aria-level, posinset, setsize, expanded, selected and disabled.
- Rows named by the label (aria-labelledby), described by meta (aria-describedby).
- Roving tabindex; focus ring on :focus-visible only.
- Closed folders are visibility: hidden; closing around focus moves focus to the folder.
- Labels use dir=auto aligned to the row direction.
- Forced colors: SelectedItem for the picked row, dashed outline on hover, guides kept as borders.
