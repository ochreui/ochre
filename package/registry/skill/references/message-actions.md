# Message Actions

The quiet row under an assistant answer: copy turns into a check, regenerate spins and unfolds a version switcher, thumbs pop and thumbs down asks what went wrong, and read aloud becomes a small equalizer. Faded until the message is hovered or focused.

Add: `npx ochreui@latest add message-actions`
Import: `import { UiMessageActions, UiMessage, UiMessageText, UiMessageTip, UiMessageVersions, UiMessageFeedback } from './ui/message-actions';`
Selector: `<ui-message-actions>`
Docs: /components/message-actions

## When to use
- Under each assistant answer in a chat: copy, try again, rate, listen.
- Where a model can answer more than once and people flip between answers.
- Collecting feedback on answers with a reason, not only a thumb.

## When not to use
- Under the person's own messages: use edit and delete.
- A long list of actions: keep these four, put the rest in a menu.
- While the answer streams: show a stop button, then the bar.

## Usage

```ts
import { Component, computed, input, signal } from '@angular/core';
import { MessageFeedback, MessageVote, UiMessage, UiMessageActions, UiMessageText } from './ui/message-actions';

@Component({
  selector: 'app-assistant-message',
  imports: [UiMessage, UiMessageActions, UiMessageText],
  template: `
    <!-- uiMessage lights the quiet bar while anything in the message is hovered or focused -->
    <article uiMessage>
      <p uiMessageText [version]="v()">{{ versions()[v()] }}</p>
      <ui-message-actions [text]="versions()[v()]" [versions]="versions()" [(version)]="picked"
        [vote]="votes()[v()] ?? null" (regenerate)="retry()" (feedback)="save($event)" />
    </article>
  `,
})
export class AssistantMessage {
  readonly versions = input.required<string[]>();
  protected readonly picked = signal<number | undefined>(undefined);
  protected readonly v = computed(() => this.picked() ?? this.versions().length - 1);
  protected readonly votes = signal<Record<number, MessageVote>>({});

  protected save({ kind, reason }: MessageFeedback): void {
    this.votes.update((all) => ({ ...all, [this.v()]: kind }));
    console.log('feedback', this.v(), kind, reason);
  }

  protected retry(): void {
    console.log('ask the model for another version');
  }
}
```

## Rules
- Put uiMessage on the wrapper of one answer so the quiet bar lights on hover and focus.
- Keep versions per message; after regenerating, append the new text and the bar jumps to it.
- feedback fires twice for thumbs down with a reason: upsert by message and version.
- The bar does not speak: bind [(speaking)] and drive speechSynthesis yourself, or leave it unbound for a timed state.
- With translated reasons, set otherReason to the one that opens the text field.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `text` | `string` | '' | Message text; Copy writes it, an unbound read aloud is timed by it. |
| `actions` | `readonly MessageActionKey[]` | ['copy', 'regenerate', 'feedback', 'speak'] | Which actions show, in order; feedback is both thumbs. |
| `versions` | `number \| readonly string[]` | 1 | All versions or their count; from 2 the switcher unfolds. |
| `version` | `number \| undefined (model)` | undefined (newest) | Shown version, 0-based; jumps to each new version. |
| `regenerating` | `boolean` | false | Spins the arrow, keeps the bar lit, ignores presses. |
| `vote` | `'up' \| 'down' \| null (model)` | null | Vote on the shown version; cleared on Regenerate and new versions. |
| `reasons` | `readonly string[]` | ['Not accurate', 'Too long', "Didn't follow instructions", 'Other'] | Quick reasons in the feedback row; single choice. |
| `otherReason` | `string \| null` | 'Other' | Reason that unfolds a text field whose words are sent. |
| `speaking` | `boolean \| undefined (model)` | undefined | Read aloud playing; bind to drive speech, unbound it stops on its own. |
| `speakDuration` | `number (ms)` | max(2600, 60 × characters) | How long an unbound read aloud plays. |
| `quiet` | `boolean` | true | Faded (0.6) until the message or bar is hovered or focused; never on touch. |
| `label` | `string` | labels.bar | Accessible name of the bar. |
| `labels` | `Partial<MessageActionsLabels>` | English | Every visible and spoken string. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `copied` | `string` | After a successful copy, with the text. |
| `regenerate` | `void` | Regenerate pressed; add a version to versions. |
| `feedback` | `MessageFeedback` | { kind } at once (null when taken back), then { kind: 'down', reason } on Send. |
| `versionChange` | `number \| undefined` | A version was picked or added. |
| `voteChange` | `'up' \| 'down' \| null` | The vote changed. |
| `speakingChange` | `boolean \| undefined` | Read aloud started or stopped. |

## MessageActionKey

| Field | Type | Description |
| --- | --- | --- |
| `(union)` | `'copy' \| 'regenerate' \| 'feedback' \| 'speak'` | One action of the bar. |

## MessageFeedback

| Field | Type | Description |
| --- | --- | --- |
| `kind` | `'up' \| 'down' \| null` | The vote. |
| `reason` | `string` | Set on Send: the picked reason or the typed words. |

## MessageActionsLabels

| Field | Type | Description |
| --- | --- | --- |
| `bar, copy, copyTip, copied, copyFailed, regenerate, regenerateTip, writing, regenerating, versions, previous, next, good, bad, thanks, markedGood, markedBad, ask, close, send, sent, otherPlaceholder, otherLabel, read, stop, stopTip, reading, finished, stopped` | `string` | Names, tooltips, row texts and live announcements. |
| `versionOf` | `(n: number, total: number) => string` | "Version 2 of 3". |

## UiMessage

| Field | Type | Description |
| --- | --- | --- |
| `[uiMessage]` | `directive` | Marks one answer; hover or focus inside lights the bar. |

## UiMessageText

| Field | Type | Description |
| --- | --- | --- |
| `version` | `unknown` | Changing it crossfades the text and eases the height. |
| `busy` | `boolean` | Mutes the text and pulses it while a version is written. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-message-actions-quiet` | `0.6` | Bar opacity at rest. |
| `--ui-message-actions-size` | `28px (Classic 30px, touch 36px)` | Button size. |
| `--ui-message-actions-bars` | `var(--ui-info)` | Read-aloud equalizer colour. |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | Copy, Regenerate, version arrows, thumbs, Read aloud, then the open row: close, reasons, Send, field. |
| Enter / Space | Presses an action, toggles a reason, sends. |
| Enter in the field | Sends with the typed words. |
| Esc | Closes the row from inside it or from thumbs down; focus to thumbs down; vote kept. |

## Accessibility
- role=group named by label; thumbs and Read aloud use aria-pressed; thumbs down has aria-expanded and aria-controls.
- Tooltips are aria-hidden and also show on keyboard focus.
- Polite live region: Copied, Regenerating, Version n of m, votes, Thanks for the feedback, reading states. Copy keeps its name.
- End arrows use aria-disabled and stay focusable; the closed row and field are inert; focus returns to thumbs down when the row folds.
- Forced colors: pressed and picked use Highlight; chips, Send, field and tooltips keep an edge.
