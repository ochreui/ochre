# Thinking Loader

A small working chip for AI replies: eight fading rays and a shimmering label that rolls through phases, then settles on a check and how long it took.

Add: `npx ochreui@latest add thinking-loader`
Import: `import { UiThinkingLoader } from './ui/thinking-loader';`
Selector: `<ui-thinking-loader>`
Docs: /components/thinking-loader

## When to use
- Between sending a prompt and the first streamed token.
- Agent or pipeline steps you can name: searching, reading, calling a tool, writing.
- Inline in a chat bubble or next to a button.

## When not to use
- When people need every step and its sources: show the steps.
- Loading without phases: use Skeleton or Spinner.
- Waits under half a second.

## Usage

```ts
import { Component, input } from '@angular/core';
import { UiThinkingLoader } from './ui/thinking-loader';

@Component({
  selector: 'app-assistant-pending',
  imports: [UiThinkingLoader],
  template: `
    <ui-thinking-loader [phases]="phases" [interval]="2200" [done]="streaming()" />
  `,
})
export class AssistantPending {
  readonly streaming = input(false);
  protected readonly phases = ['Thinking', 'Searching the web', 'Reading sources', 'Writing response'];
}
```

## Rules
- Drive phase from real stream events; interval is a fallback.
- Set done on the first token, then swap the loader for the message shortly after.
- Keep phases to two to four words: the chip never wraps.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `phases` | `readonly string[]` | labels.phases | Labels to walk through, in order; two to four words each. |
| `interval` | `number` | 2200 | Milliseconds per phase while phase is unset. The timer waits while the loader is off-screen or in a hidden tab. |
| `phase` | `number \| undefined` | undefined | Shows this index (clamped) and stops the timer; undefined resumes from it. |
| `loop` | `boolean` | false | Start over after the last phase instead of holding it. |
| `done` | `boolean` | false | Check and doneLabel in ink; back to false starts over (from phase when set) and resets the clock. |
| `doneLabel` | `string \| ((seconds: number) => string)` | labels.done | Label once done; a function gets whole seconds since start. |
| `size` | `'sm' \| 'md'` | 'md' | 32px / 13px label or 26px / 12px; Classic 34 or 28px. |
| `variant` | `'pill' \| 'plain'` | 'pill' | Chip with a hairline edge, or just rays and label. |
| `labels` | `Partial<ThinkingLoaderLabels>` | English | Default phases and done(seconds) text, for translation. |

## ThinkingLoaderLabels

| Field | Type | Description |
| --- | --- | --- |
| `phases` | `readonly string[]` | Used when phases is left out or empty. |
| `done` | `(seconds: number) => string` | Used when doneLabel is left out. |

## ThinkingLoaderSize

`type ThinkingLoaderSize = 'sm' | 'md'`

## ThinkingLoaderVariant

`type ThinkingLoaderVariant = 'pill' | 'plain'`

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-thinking-loader-bg` | `light-dark(var(--ui-bg-surface), var(--ui-bg-canvas))` | Chip fill. |
| `--ui-thinking-loader-shadow` | `hairline ring + soft drop (Classic: 1px inset ring)` | Chip edge. |
| `--ui-thinking-loader-radius` | `var(--ui-radius-md); Classic full` | Chip corners. |
| `--ui-thinking-loader-ray` | `var(--ui-hue-blue); Classic var(--ui-text)` | Rays and check. |

## Accessibility
- role=status with aria-live=polite: each phase and the done label read once.
- Leaving label aria-hidden while it rolls away; rays and check aria-hidden.
- Working label --ui-text-muted (4.5:1+), done label --ui-text.
- Forced colors: chip edge, CanvasText rays and check, no shimmer.
- Reduced motion: rays still at 60%, no shimmer, labels switch at once.
