# Comment Thread

One conversation on one thing, in a compact card: messages with /command chips, an assistant's status line that folds open what it did, a "Thinking…" row while it answers, and a reply field.

Add: `npx ochreui@latest add comment-thread`
Import: `import { UiCommentThread, UiThreadReply } from './ui/comment-thread';`
Selector: `<ui-comment-thread>`
Docs: /components/comment-thread

## When to use
- One conversation on a selection, a table cell or a line of code.
- Showing what an assistant did after someone asked for a change.

## When not to use
- A feed of many separate comments: use a comments panel.
- A full chat with attachments and a mention picker: use a chat composer.

## Usage

```ts
import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { ThreadAuthor, ThreadMessage, UiCommentThread } from './ui/comment-thread';

const QUILL: ThreadAuthor = { id: 'quill', name: 'Quill', assistant: true };

@Component({
  selector: 'app-cell-comment',
  imports: [UiCommentThread],
  template: `
    @if (open()) {
      <ui-comment-thread
        [(messages)]="messages"
        [currentUser]="me"
        [assistant]="quill"
        [replyHandler]="ask"
        closable
        (closed)="open.set(false)"
      />
    }
  `,
})
export class CellComment {
  private readonly http = inject(HttpClient);
  protected readonly open = signal(true);
  protected readonly quill = QUILL;
  protected readonly me: ThreadAuthor = { id: 'u_207', name: 'Jonas Weber', avatar: '/avatars/jonas.jpg' };
  protected readonly messages = signal<ThreadMessage[]>([
    {
      id: 'c1',
      author: { id: 'u_481', name: 'Nadia Haddad' },
      createdAt: '2026-12-03T09:12:00Z',
      text: '/edit Round the Q3 totals to whole euros.',
    },
  ]);

  // Only ask the assistant when the reply mentions it; otherwise the reply is just posted.
  protected readonly ask = (text: string) =>
    /@quill\b/i.test(text) ? firstValueFrom(this.http.post<ThreadMessage>('/api/quill/answer', { text })) : undefined;
}
```

## Rules
- Bind [(messages)]; the thread appends replies and answers itself.
- Give each message a unique id.
- Return a promise from replyHandler to show the thinking row; return nothing to just post the reply.
- Escape does not close the thread; handle (closed) to remove it.
- For a form-bound draft, put <input uiThreadReply> inside and bind it with [formField], formControl or ngModel.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `messages` | `ThreadMessage[]` | [] | Conversation, oldest first. Two-way: replies and answers are appended. |
| `currentUser` | `ThreadAuthor` | required | Author of replies typed here. |
| `assistant` | `ThreadAuthor` | none | Shown thinking while an answer is pending; named in the placeholder. |
| `replyHandler` | `(text: string) => ThreadMessage \| Promise<ThreadMessage \| void> \| void` | none | Called with each reply. A returned message is posted; a promise shows Thinking… until it settles; a rejection shows a retry row. |
| `thinking` | `boolean` | false | Two-way. True while an answer is pending. |
| `title` | `string` | 'Comment' | Heading and region name. |
| `closable` | `boolean` | false | Shows the close button. |
| `staged` | `boolean` | true | First render: messages rise in, assistant replies 700ms later. false shows them at once. |
| `labels` | `Partial<CommentThreadLabels>` | English | Every visible and spoken string. |
| `placeholder (UiThreadReply)` | `string` | labels.placeholder | Placeholder of your own reply input. |
| `aria-label (UiThreadReply)` | `string` | labels.reply | Name of your own reply input. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `reply` | `string` | Each reply, trimmed, right after it is posted. |
| `closed` | `void` | Close pressed; remove the thread yourself. |
| `messagesChange` | `ThreadMessage[]` | A reply or an answer was appended. |
| `thinkingChange` | `boolean` | An answer started or stopped being pending. |

## ThreadAuthor

| Field | Type | Description |
| --- | --- | --- |
| `id` | `string` | Stable id. |
| `name` | `string` | Shown next to the avatar. |
| `avatar` | `string` | Picture URL; otherwise an initial, or a gradient mark for assistants. |
| `assistant` | `boolean` | Marks the assistant. |

## ThreadMessage

| Field | Type | Description |
| --- | --- | --- |
| `id` | `string` | Unique; tracks the row. |
| `author` | `ThreadAuthor` | Who wrote it. |
| `createdAt` | `Date \| string \| number` | Shown relative (just now, 3min ago), exact in datetime and the tooltip. |
| `text` | `string` | Plain text; line breaks kept. A leading /word becomes the command chip. |
| `command` | `string` | Command chip, e.g. 'edit'. |
| `status` | `ThreadStatus` | Status line under the message. |

## ThreadStatus

| Field | Type | Description |
| --- | --- | --- |
| `label` | `string` | Status text. |
| `tone` | `'success' \| 'info' \| 'warning' \| 'danger'` | Disc color; default success. |
| `details` | `string[]` | Folded lines; makes the status a button. |

## CommentThreadLabels

| Field | Type | Description |
| --- | --- | --- |
| `count` | `(n: number) => string` | '2 messages'. |
| `close` | `string` | 'Close comment'. |
| `messages` | `string` | Name of the message log. |
| `reply` | `string` | Name of the reply field. |
| `placeholder` | `(assistant?: string) => string` | 'Reply, or ask @Name…'. |
| `send` | `string` | 'Send reply'. |
| `thinking` | `string` | 'Thinking…'. |
| `isThinking` | `(name: string) => string` | Spoken name of the thinking row. |
| `justNow` | `string` | Under a minute. |
| `ago` | `(n: number, unit: 'minute' \| 'hour' \| 'day') => string` | '3min ago'; older than a week shows the date. |
| `failed` | `string` | Error row text. |
| `retry` | `string` | Retry button. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-comment-thread-width` | `420px` | Card width; capped at the container. |
| `--ui-comment-thread-list-min` | `290px (250px under 400px wide)` | Smallest list height. |
| `--ui-comment-thread-list-max` | `340px (280px under 400px wide)` | List height before scrolling; locks to the current height after the first reply. |

## Keyboard

| Keys | Action |
| --- | --- |
| Enter | In the field: sends; focus stays. |
| Enter / Space | On a status line: folds details open or shut. |
| Tab | Close, message list (when it scrolls), status lines, field, Send (when enabled). |

## Accessibility
- Region named by its heading (aria-labelledby).
- Messages are role=log: replies, the thinking row and answers are announced politely.
- Thinking row named '<assistant> is thinking'.
- Status lines: buttons with aria-expanded and aria-controls; folded details inert.
- Message list takes focus only when it scrolls, so it can be scrolled from the keyboard; the log announces additions only.
- Send is disabled while empty or pending; 44px hit areas on touch.
- Forced colors: card edge and status disc kept; disabled send in GrayText.
