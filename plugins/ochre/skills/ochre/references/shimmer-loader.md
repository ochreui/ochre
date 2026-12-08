# Shimmer Loader

Gray placeholder blocks that share one soft band of light pinned to the window, so every block on the page brightens in a single sweep, plus shimmering status text that stays real text.

Add: `npx ochreui@latest add shimmer-loader`
Import: `import { UiShimmerBlock, UiShimmerText } from './ui/shimmer-loader';`
Selector: `<[uiShimmerBlock], [uiShimmerText]>`
Docs: /components/shimmer-loader

## When to use
- Placeholders shaped like the cards, rows or profiles on their way.
- A shimmering status line while an answer or a long task is written.

## When not to use
- Waits under about 300ms: a flash of placeholders feels slower.
- Measurable progress: use a progress bar.

## Usage

```ts
import { Component } from '@angular/core';
import { UiShimmerBlock, UiShimmerText } from './ui/shimmer-loader';

@Component({
  selector: 'app-post-placeholder',
  imports: [UiShimmerBlock, UiShimmerText],
  template: `
    <div class="post" aria-busy="true" aria-label="Loading post">
      <span uiShimmerBlock circle [width]="36"></span>
      <div class="lines">
        <span uiShimmerBlock [width]="120" [height]="10"></span>
        <span uiShimmerBlock [width]="80" [height]="8"></span>
      </div>
    </div>
    <p uiShimmerText class="status">Writing a summary…</p>
  `,
  styles: `
    :host { display: grid; gap: 16px; }
    .post { display: flex; align-items: center; gap: 10px; }
    .lines { display: grid; gap: 6px; flex: 1; }
    .status { margin: 0; font-size: 14px; font-weight: 500; }
  `,
})
export class PostPlaceholder {}
```

## Rules
- Put uiShimmerBlock on an empty element (span); give it the size of the content it stands in for.
- The consumer owns aria-busy on the container; blocks add none.
- Font, size and weight of uiShimmerText come from your own styles.
- Sweeps pause off-screen and in hidden tabs; blocks resume on one shared clock.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `width` | `number \| string` | '100%' | UiShimmerBlock. Number = px, string = any CSS length; never wider than its parent. |
| `height` | `number \| string` | 12 | UiShimmerBlock. Number = px; ignored by circle. |
| `radius` | `number \| string` | 6 | UiShimmerBlock. Corner radius; number = px. |
| `circle` | `boolean` | false | UiShimmerBlock. Round, width for both sides (avatars). |
| `duration` | `number` | 2 | UiShimmerText. Seconds per pass of the band; 0 or less falls back to 2. |

## ShimmerLength

`type ShimmerLength = number | string`

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-shimmer-loader-bg` | `light-dark(color-mix(in srgb, var(--ui-text) 8%, var(--ui-bg-surface)), color-mix(in srgb, var(--ui-text) 7%, var(--ui-bg-surface)))` | Block fill, about 1.18:1 against the surface. |
| `--ui-shimmer-loader-sheen` | `light-dark(color-mix(in srgb, var(--ui-text) 1%, var(--ui-bg-surface)), color-mix(in srgb, var(--ui-text) 15%, var(--ui-bg-surface)))` | The passing light on blocks. |
| `--ui-shimmer-loader-speed` | `2200ms` | One sweep of the block band. |
| `--ui-shimmer-loader-radius` | `6px` | Block corners when radius is not set. |
| `--ui-shimmer-loader-text` | `var(--ui-text-muted)` | Shimmer text at rest. |
| `--ui-shimmer-loader-glint` | `light-dark(color-mix(in srgb, var(--ui-shimmer-loader-text) 9%, var(--ui-bg-surface)), var(--ui-text))` | The band in the text. |

## Accessibility
- Blocks are aria-hidden; put aria-busy="true" on the loading container and set it to false when content arrives.
- Shimmer text stays real text, read once; rest colour --ui-text-muted (4.5:1 or more).
- No live region: wrap the text in role="status" to announce label changes.
- dir="auto" on the text unless you set dir, so a trailing ellipsis stays at the end in RTL.
- Forced colors: blocks get a GrayText outline, text turns plain CanvasText; reduced motion: flat grey blocks and plain text.
