# Tab Overload

A small card illustration: three overlapping browser windows full of softly pulsing placeholder blocks. The front window is lit with coloured dots and a warm glow; hovering a window behind moves the light to it.

Add: `npx ochreui@latest add tab-overload`
Import: `import { UiTabOverload } from './ui/tab-overload';`
Selector: `<ui-tab-overload>`
Docs: /components/tab-overload

## When to use
- A problem card about context switching, research spread over too many tabs, or copy-and-paste busywork.
- Bento grids and feature cards that want a small picture above their title and text.

## When not to use
- To show real pages or screenshots: the windows only hold grey placeholder blocks.
- Where the right and bottom edges must stay crisp: the scene fades out there on purpose.

## Usage

```ts
import { Component } from '@angular/core';
import { UiTabOverload } from './ui/tab-overload';

@Component({
  selector: 'app-research-card',
  imports: [UiTabOverload],
  template: `
    <article>
      <ui-tab-overload />
      <h3>Research lives in forty tabs</h3>
      <p>Every answer means another window, another copy and paste, another lost thread.</p>
    </article>
  `,
  styles: `
    article { max-inline-size: 360px; }
    h3 { margin: 16px 0 0; font-size: 16px; line-height: 1.4; font-weight: 600; }
    p { margin: 6px 0 0; color: var(--ui-text-muted); font-size: 14px; line-height: 1.5; }
  `,
})
export class ResearchCard {}
```

## Rules
- Width up to 560px from its container, height at 3:2; the whole drawing scales, nothing reflows.
- The front window is lit by default; hovering a window behind crossfades the light to it in 300ms (hover-capable pointers only).
- The pulse (2.4s) waits off-screen and in hidden tabs, and starts over when it comes back.
- Reduced motion or --ui-motion-scale: 0: blocks hold their light shade and the highlight swaps instantly.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | 'Three overlapping browser windows filled with placeholder blocks' | What screen readers hear for the whole picture. Empty hides the picture from them. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-tab-overload-bar` | `var(--ui-bg-subtle), near-black in dark mode` | Title bar of each window. |
| `--ui-tab-overload-panel` | `var(--ui-bg-surface)` | The page inside each window. |
| `--ui-tab-overload-edge` | `var(--ui-hairline)` | Window and page outlines. |
| `--ui-tab-overload-dot` | `var(--ui-text) at 20%` | The grey title-bar dots of the windows behind. |
| `--ui-tab-overload-block` | `var(--ui-bg-placeholder)` | Placeholder blocks, at the light end of the pulse. |
| `--ui-tab-overload-pulse` | `the block a step darker` | The dark end of the pulse. |

## Accessibility
- One image named by label; the drawing inside is aria-hidden, so nothing is read twice.
- label="" hides the whole picture from screen readers.
- Not focusable; the hover highlight is decoration only and never changes on touch screens.
- Forced colours: windows outlined in system colours, the lit window edged in Highlight, no glow.
