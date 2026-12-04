# Skeleton

Gray shapes sized like the content they stand in for, with a soft sheen across all of them at once. A Loading wrapper gives the area one busy status and fades in late, so fast loads never flash.

Add: `npx ochreui@latest add skeleton`
Import: `import { UiSkeleton, UiLoading } from './ui/skeleton';`
Selector: `<ui-skeleton, ui-loading>`
Docs: /components/skeleton

## When to use
- A list, table, card or panel waiting for its data: the layout holds and nothing shifts when the data arrives.
- Text, avatars, badges and buttons of known size: give each skeleton the size of what it replaces.
- Wrap the skeletons of one area in ui-loading: one status for screen readers, no flash when the data is quick.

## When not to use
- One running action: use a spinner in the button or row.
- An agent thinking or writing: use a thinking state.
- Data that never arrived: show an empty state, not skeletons forever.

## Usage

```ts
import { Component, input } from '@angular/core';
import { UiLoading, UiSkeleton } from './ui/skeleton';

export interface Deploy {
  id: string;
  service: string;
}

@Component({
  selector: 'app-deploy-list',
  imports: [UiLoading, UiSkeleton],
  template: `
    @if (deploys(); as deploys) {
      <ul class="deploys">
        @for (d of deploys; track d.id) {
          <li><span class="mark"></span><span class="name">{{ d.service }}</span></li>
        }
      </ul>
    } @else {
      <ui-loading class="deploys" label="Loading deploys">
        @for (w of [132, 148, 140]; track $index) {
          <div>
            <ui-skeleton width="16" height="16" radius="4" />
            <ui-skeleton class="name" line [width]="w" height="10" />
          </div>
        }
      </ui-loading>
    }
  `,
  styles: `
    .deploys { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
    .deploys > * { display: flex; align-items: center; gap: 12px; }
    .mark { width: 16px; height: 16px; border-radius: 4px; background: var(--ui-accent); }
    .name { flex: 1; font-size: var(--ui-text-base); line-height: var(--ui-leading-base); }
  `,
})
export class DeployList {
  deploys = input<Deploy[]>();
}
```

## Rules
- Always pair skeletons with ui-loading (or another announced loading message).
- Size each skeleton like the content it replaces; use line for text bars so rows keep their height.
- Put the real list's class on ui-loading.
- Swap to the data at once, without a fade.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `width` | `number \| string` | 100% | UiSkeleton. Number = px, string = any CSS length. Never wider than its parent. Left out, it fills the available space (also in a flex row); fixed widths don't shrink. |
| `height` | `number \| string` | 12 | UiSkeleton. Height of the shape. |
| `radius` | `number \| string` | --ui-radius-sm | UiSkeleton. Corner radius; "50%" with equal width and height makes a circle. |
| `line` | `boolean \| number \| string` | off | UiSkeleton. Centres the shape in a box one text line tall (bare = 1lh of the current text, or a length; a number is px, 0 turns it off). Classes and styles on the element go to that box and override its layout. |
| `label` | `string` | Loading | UiLoading. What is loading, for screen readers. |
| `class` | `attribute` | none | UiLoading. Put the real layout's class on it. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-skeleton-bg` | `--ui-bg-placeholder` | Shape fill. Tuned for cards; set it a step darker on tinted surfaces. |
| `--ui-skeleton-sheen` | `--ui-bg-placeholder-sheen` | The passing highlight. |
| `--ui-skeleton-speed` | `1600ms` | One sheen cycle: a quick pass, then rest. No sheen with reduced motion. |
| `--ui-skeleton-delay` | `150ms` | How long ui-loading stays invisible before fading in. Kept with reduced motion. |

## Accessibility
- Every shape is aria-hidden.
- ui-loading is role="status" with aria-busy="true" and aria-label: a name when browsing. A status inserted already filled is not reliably announced; use a persistent live region to announce loading.
- Remove ui-loading when the data arrives; do not flip aria-busy.
- Nothing focusable inside ui-loading.
- Forced colors: shapes get a GrayText border.
