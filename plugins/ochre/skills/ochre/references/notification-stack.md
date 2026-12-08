# Notification Stack

A small deck of notice cards: only the front one is readable, two blank edges peek out below it, and its × flicks it aside while the next card settles forward. Badge, title, text, one action and a faint corner drawing per card.

Add: `npx ochreui@latest add notification-stack`
Import: `import { UiNotificationStack, UiNotice, UiNoticeAction } from './ui/notification-stack';`
Selector: `<ui-notification-stack>`
Docs: /components/notification-stack

## When to use
- A few announcements in one spot: releases, maintenance windows, invitations.
- Toast-like messages that stay until closed.

## When not to use
- Messages that need an answer first: use Dialog.
- Many notifications at once: past three or four, use an inbox or activity list.

## Usage

```ts
import { Component, signal } from '@angular/core';
import { UiNotice, UiNotificationStack } from './ui/notification-stack';

@Component({
  selector: 'app-whats-new',
  imports: [UiNotificationStack],
  template: `
    <ui-notification-stack [(notices)]="notices" (dismissed)="markRead($event)" (action)="open($event)" />
  `,
})
export class WhatsNew {
  protected readonly notices = signal<readonly UiNotice[]>([
    {
      id: 'maintenance',
      badge: 'Notice',
      title: 'Planned maintenance',
      text: 'Sync pauses on Saturday from 01:00 to 01:30 UTC. Nothing is lost.',
      action: { label: 'Status page', href: 'https://status.example.com', external: true },
      pattern: 'grid',
    },
    {
      id: 'shortcuts',
      badge: 'New',
      title: 'Keyboard shortcuts everywhere',
      text: 'Press ? on any page to see what you can do without the mouse.',
      action: { label: 'Show shortcuts' },
      pattern: 'rings',
    },
  ]);

  protected markRead(notice: UiNotice) {
    console.log('read', notice.id);
  }

  protected open(notice: UiNotice) {
    console.log('open', notice.id);
  }
}
```

## Rules
- Give every notice a unique id and a title.
- Bind [(notices)] to keep your list in sync; with [notices] alone dismissed cards still leave the stack.
- Only three cards render; keep the list short.
- An action never dismisses; remove the notice yourself if it should.
- Host width, colour and font are inline: set width with --ui-notification-stack-width, not CSS width on the element.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `notices` | `readonly UiNotice[] (model)` | [] | Cards, front first; [(notices)] gets the list back without a dismissed notice after its exit. |
| `labels` | `Partial<NotificationStackLabels>` | English | Translations: region(count), dismiss(title), newTab, empty. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `dismissed` | `UiNotice` | The × was used; fires at the click, before the exit ends. |
| `action` | `UiNotice` | The action was clicked (button or link); does not dismiss. |
| `noticesChange` | `readonly UiNotice[]` | The list without the dismissed notice, about 350ms after the click. |

## UiNotice

| Field | Type | Description |
| --- | --- | --- |
| `id` | `string` | Unique within the stack. |
| `title` | `string` | Heading; names the card and its × button. |
| `badge` | `string` | Short small-caps word above the title. |
| `text` | `string` | A line or two; line breaks kept. |
| `action` | `UiNoticeAction` | One button, or a link with href. |
| `pattern` | `NoticePattern` | Faint corner drawing; none by default. |

## UiNoticeAction

| Field | Type | Description |
| --- | --- | --- |
| `label` | `string` | Button or link text. |
| `href` | `string` | Makes it a link; without it a button that emits (action). |
| `external` | `boolean` | New tab, trailing arrow and a spoken new-tab hint. |

## NoticePattern

| Field | Type | Description |
| --- | --- | --- |
| `value` | `'rings' \| 'grid' \| 'rays' \| 'none'` | Concentric rings, a grid with one tinted cell, or rays from the corner. |

## NotificationStackLabels

| Field | Type | Description |
| --- | --- | --- |
| `region` | `(count: number) => string` | Region name; default "Notifications, 3". |
| `dismiss` | `(title: string) => string` | × button name; default "Dismiss {title}". |
| `newTab` | `string` | Hidden hint after external links. |
| `empty` | `string` | Announced when the last notice goes. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-notification-stack-width` | `380px` | Widest the stack gets; shrinks to its container. |
| `--ui-notification-stack-radius` | `calc(var(--ui-radius-md) + 2px + 10px * tray)` | Card corners: 10, Classic 20. |
| `--ui-notification-stack-peek` | `12px` | How far each back card shows below the one in front. |
| `--ui-notification-stack-scale` | `0.05` | How much narrower each back card is per layer. |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab / Shift+Tab | Front card: × then action; back cards skipped. |
| Enter / Space | Dismisses, or runs the action. |

## Accessibility
- Region named with the count ("Notifications, 3"); each card an article named by its title.
- Back and leaving cards are aria-hidden and inert.
- After a dismiss focus moves to the next card's ×; when empty, to the stack, with a polite "No more notifications".
- External links carry a hidden new-tab hint and rel=noopener noreferrer.
- Forced colors: cards and badges keep an outline; drawings hidden.
