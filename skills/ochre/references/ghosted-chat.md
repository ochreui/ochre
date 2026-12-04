# Ghosted Chat

A small card illustration: three chat messages seen and never answered. They arrive one by one, a red shine runs through the last one, and on hover a thumbs-down reply pops in.

Add: `npx ochreui@latest add ghosted-chat`
Import: `import { UiGhostedChat } from './ui/ghosted-chat';`
Selector: `<ui-ghosted-chat>`
Docs: /components/ghosted-chat

## When to use
- A problem card about outreach that gets ignored, or messages read and never answered.
- Bento grids and feature cards that want a small picture above their title and text.

## When not to use
- As a real chat: the messages are a fixed drawing.
- Below about 220px wide, where the message text gets too small to read.

## Usage

```ts
import { Component } from '@angular/core';
import { UiGhostedChat } from './ui/ghosted-chat';

@Component({
  selector: 'app-outreach-card',
  imports: [UiGhostedChat],
  template: `
    <article>
      <ui-ghosted-chat />
      <h3>Cold outreach goes nowhere</h3>
      <p>Your messages get opened, then sit there. No reply, no next step, no idea why.</p>
    </article>
  `,
  styles: `
    article { max-inline-size: 360px; }
    h3 { margin: 16px 0 0; font-size: 16px; line-height: 1.4; font-weight: 600; }
    p { margin: 6px 0 0; color: var(--ui-text-muted); font-size: 14px; line-height: 1.5; }
  `,
})
export class OutreachCard {}
```

## Rules
- Width up to 560px from its container, height at 3:2; the whole drawing scales, nothing reflows.
- Enters once when a third of it is in view. Call replay() on the instance (#chat, then (click)="chat.replay()") to play it again.
- The shine waits off-screen and in hidden tabs, and starts over when it comes back.
- Reduced motion or --ui-motion-scale: 0: everything in place at once, no shine, instant hover.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | 'A one-sided chat: three messages seen, none answered' | What screen readers hear for the whole picture. Empty hides the picture from them. |
| `labels` | `Partial<GhostedChatLabels>` | {} | The texts in the drawing: status, first, second, last and receipt. Keep them about as long as the defaults. |

## GhostedChatLabels

`type GhostedChatLabels = { status: string; first: string; second: string; last: string; receipt: string }`

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-ghosted-chat-bubble` | `var(--ui-bg-surface)` | Message fill. |
| `--ui-ghosted-chat-ink` | `var(--ui-text)` | Text of the last message; the first two use it a little softer. |
| `--ui-ghosted-chat-status` | `var(--ui-text-muted)` | The status line and the receipt. |
| `--ui-ghosted-chat-reply` | `a deep blue` | The reply bubble that pops in on hover. |
| `--ui-ghosted-chat-shine` | `var(--ui-hue-red)` | The shine that runs through the last message. |

## Accessibility
- One image named by label; the drawing inside is aria-hidden, so nothing is read twice.
- label="" hides the whole picture from screen readers.
- Not focusable; the hover reply is decoration only and never shows on touch screens.
- Forced colours: outlined bubbles in system colours, and the hover fade still works.
- The scene always reads left to right, also on right-to-left pages.
