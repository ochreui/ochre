# Reaction Bar

Like, comment, repost and share under a post, each a toggle with a public count. Icons pop and fill, only the digits that changed roll in, and the count glides to its new width.

Add: `npx ochreui@latest add reaction-bar`
Import: `import { UiReactionBar, UiReaction } from './ui/reaction-bar';`
Selector: `<ui-reaction-bar>`
Docs: /components/reaction-bar

## When to use
- Reactions under posts, comments or updates in a feed.
- Any toggle with a public count: saves, upvotes.

## When not to use
- Actions that need a confirmation: a toggle flips on the first click.
- One on/off setting with no count: use Switch or a toggle button.

## Usage

```ts
import { HttpClient } from '@angular/common/http';
import { Component, inject, input, linkedSignal } from '@angular/core';
import { ReactionKind, ReactionToggle, UiReaction, UiReactionBar } from './ui/reaction-bar';

export interface Post {
  id: string;
  likes: number;
  liked: boolean;
  comments: number;
  reposts: number;
  reposted: boolean;
}

@Component({
  selector: 'app-post-actions',
  imports: [UiReactionBar, UiReaction],
  template: `
    <ui-reaction-bar>
      <button uiReaction="like" [(pressed)]="liked" [(count)]="likes" (toggled)="react('like', $event)"></button>
      <button uiReaction="comment" [count]="post().comments"></button>
      <button uiReaction="repost" [(pressed)]="reposted" [(count)]="reposts" (toggled)="react('repost', $event)"></button>
      <button uiReaction="share" [count]="0"></button>
    </ui-reaction-bar>
  `,
})
export class PostActions {
  readonly post = input.required<Post>();
  private readonly http = inject(HttpClient);
  protected readonly liked = linkedSignal(() => this.post().liked);
  protected readonly likes = linkedSignal<number | null>(() => this.post().likes);
  protected readonly reposted = linkedSignal(() => this.post().reposted);
  protected readonly reposts = linkedSignal<number | null>(() => this.post().reposts);

  protected react(kind: ReactionKind, e: ReactionToggle) {
    this.http.put(`/api/posts/${this.post().id}/reactions/${kind}`, { on: e.pressed }).subscribe();
  }
}
```

## Rules
- Put uiReaction on a native <button> inside <ui-reaction-bar>.
- Bind [(pressed)] and [(count)]; save in (toggled). Use [count]="0" for a count that starts hidden.
- Custom kinds need label and their own <svg>; add a noun in labels.units.
- Pop only on clicks; outside count changes roll without it.
- Set optimistic="false" when the server decides the state.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `aria-label (UiReactionBar)` | `string` | 'Reactions' | Group name. |
| `labels (UiReactionBar)` | `Partial<ReactionLabels>` | English | Group name, action names, count nouns, spoken pattern; merged over the defaults. |
| `format (UiReactionBar)` | `(n: number) => string` | locale grouping | Count text for every action, e.g. compact. |
| `uiReaction` | `ReactionKind` | required | like \| comment \| repost \| share draw their icon; other kinds show the projected <svg>. |
| `pressed` | `boolean` | false | On/off as aria-pressed. Two-way [(pressed)]. |
| `count` | `number \| null` | null | Public count. 0 hides the number until a reaction; null = toggle without a count. Two-way [(count)]. |
| `label` | `string` | the kind's name | Action name; needed for custom kinds. |
| `format` | `(n: number) => string` | the bar's | Count text for this action. |
| `optimistic` | `boolean` | true | Click flips pressed and ±1 count itself; false = only emits toggled. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `toggled (UiReaction)` | `ReactionToggle` | After a click, with the new pressed and count. |
| `pressedChange (UiReaction)` | `boolean` | Two-way half of pressed. |
| `countChange (UiReaction)` | `number \| null` | Two-way half of count. |

## ReactionLabels

| Field | Type | Description |
| --- | --- | --- |
| `group` | `string` | Group name; default 'Reactions'. |
| `names` | `Record<string, string>` | Action names by kind: Like, Comment, Repost, Share. |
| `units` | `Record<string, Partial<Record<Intl.LDMLPluralRule, string>>>` | Count nouns by kind and plural category: { one: 'like', other: 'likes' }. |
| `withCount` | `string` | Spoken name with a count; default '{name}, {count} {unit}'. |

## ReactionToggle

| Field | Type | Description |
| --- | --- | --- |
| `pressed` | `boolean` | New state. |
| `count` | `number \| null` | New count; null for a toggle without a count. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-reaction-bar-on` | `light-dark(var(--ui-hue-blue), sky blue)` | Pressed colour of every action, Clean look. |
| `--ui-reaction-bar-like` | `var(--ui-hue-pink)` | Pressed like, Classic look. |
| `--ui-reaction-bar-comment` | `color-mix(in srgb, var(--ui-hue-cyan) 70%, var(--ui-hue-blue))` | Pressed comment, Classic look. |
| `--ui-reaction-bar-repost` | `var(--ui-hue-purple)` | Pressed repost, Classic look. |
| `--ui-reaction-bar-share` | `var(--ui-text)` | Pressed share and custom kinds, Classic look. |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab / Shift+Tab | Next / previous action; each is a tab stop. |
| Enter or Space | Toggles the focused action, same pop and roll as a click. |

## Accessibility
- Named role=group of native buttons with aria-pressed.
- Each name carries the pluralised count: 'Like, 128 likes', 'Share, 1 share'.
- Icons and rolling digits are aria-hidden: nothing read twice.
- Digits stay left to right in RTL pages.
- Forced colors: every action keeps an edge; pressed ones use Highlight.
- Dev-mode warning when a custom kind has no label.
