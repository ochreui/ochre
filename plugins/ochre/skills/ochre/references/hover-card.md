# Hover Card

A preview card for what a link or a name points to. It opens after the pointer rests or keyboard focus stays, keeps open while the pointer travels into it, never opens on touch, and flips to stay on screen.

Add: `npx ochreui@latest add hover-card`
Import: `import { UiHoverCard, UiHoverCardPanel } from './ui/hover-card';`
Selector: `<[uiHoverCard]>`
Docs: /components/hover-card

## When to use
- A quick look at what a name or link refers to: a person, an agent, a file, a run.
- Mentions in feeds, logs and tables, where the full page is one click away.

## When not to use
- An icon button's name or a one-line hint: use Tooltip.
- Anything to act on, or a form: use Popover.
- Information that exists only in the card: touch never shows it.
- Actions on the item under the pointer: use Context Menu.

## Usage

```ts
import { Component, input } from '@angular/core';
import { UiHoverCard } from './ui/hover-card';

@Component({
  selector: 'app-agent-name',
  imports: [UiHoverCard],
  template: `
    <a [href]="'/agents/' + id()" [uiHoverCard]="card" [uiHoverCardWidth]="288">{{ name() }}</a>
    <ng-template #card>
      <div class="card">
        <strong aria-hidden="true">{{ name() }}</strong>
        <span class="meta">{{ role() }} · {{ status() }}</span>
        <a [href]="'/agents/' + id()">Open agent</a>
      </div>
    </ng-template>
  `,
  styles: `
    .card { display: grid; gap: 4px; }
    .meta { color: var(--ui-text-muted); font-size: 12px; line-height: 16px; }
  `,
})
export class AgentName {
  id = input.required<string>();
  name = input.required<string>();
  role = input('');
  status = input('');
}
```

## Rules
- Put [uiHoverCard] on a focusable link or button with a name; it warns in dev mode otherwise.
- Pass the content as an <ng-template>; use [uiHoverCardContext] to share one template across rows.
- Everything in the card must also be on the page the link opens: touch never shows it.
- Mark a title that repeats the trigger's text aria-hidden="true".
- Needs overlay.ts next to hover-card.ts (the CLI adds it): the placement, Escape and outside-press layer shared by the floating components.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `uiHoverCard` | `TemplateRef<unknown> \| null \| undefined` | undefined | What the card shows. Null or undefined: no card. |
| `uiHoverCardContext` | `unknown` | undefined | Passed to the template as $implicit (let-item). |
| `uiHoverCardSide` | `'bottom' \| 'top' \| 'right' \| 'left'` | 'bottom' | Preferred side; flips to the side with more room. |
| `uiHoverCardAlign` | `'start' \| 'center' \| 'end'` | 'start' | Edges that line up (logical in RTL); switches when it would stick out. |
| `uiHoverCardOffset` | `number` | 8 | Gap to the trigger in px. |
| `uiHoverCardOpenDelay` | `number` | 600 | Pointer rest or keyboard focus time before it opens, ms. |
| `uiHoverCardCloseDelay` | `number` | 300 | Time it stays after the pointer leaves trigger, card and corridor, ms. |
| `uiHoverCardWidth` | `number \| string` | none | Card width (number = px). Default fits the content up to 320px. |
| `uiHoverCardOpen` | `boolean` | false | Open state, two-way [(uiHoverCardOpen)]; true from code opens at once. Open on the first render, it closes once the pointer moves outside it and its trigger. |
| `uiHoverCardDisabled` | `boolean` | false | Never opens. |
| `uiHoverCardClass` | `string` | none | A class on the card. |
| `uiHoverCardLabels` | `Partial<HoverCardLabels>` | {} | card(name): the card's spoken name from the trigger's (default: the trigger's name). |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `uiHoverCardOpenChange` | `boolean` | Every change of uiHoverCardOpen. |

## HoverCardLabels

| Field | Type | Description |
| --- | --- | --- |
| `card` | `(name: string) => string` | The card's spoken name, from the trigger's name. Default: the trigger's name, or "Preview" when it has none. |

## Template: uiHoverCard

The card's content, created on open and destroyed on close. Context: `$implicit: uiHoverCardContext`.

```html
<a href="/runs/r-8841" [uiHoverCard]="details" [uiHoverCardContext]="run">r-8841</a>
<ng-template #details let-run>{{ run.agent }} · {{ run.cost }}</ng-template>
```

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-hover-card-bg` | `var(--ui-popover-bg, var(--ui-bg-overlay))` | Fill. |
| `--ui-hover-card-fg` | `var(--ui-popover-fg, var(--ui-text))` | Text. |
| `--ui-hover-card-radius` | `12px (Classic 16px)` | Corners. |
| `--ui-hover-card-padding` | `14px (Classic and touch 16px)` | Inner space. |
| `--ui-hover-card-shadow` | `var(--ui-popover-shadow, var(--ui-shadow-md))` | Ring and drop shadow. |
| `--ui-hover-card-width` | `max-content` | Width when uiHoverCardWidth is unset. |
| `--ui-hover-card-max-width` | `320px` | Widest it grows on its own. |
| `--ui-hover-card-drift` | `4px` | Glide distance on enter. |
| `--ui-hover-card-from` | `0.97` | Starting scale on enter. |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | Focus that stays on the trigger opens it after the delay; Tab again moves into its links; Tab past them closes it. |
| Shift+Tab | From the trigger closes it; from a link inside returns to the trigger. |
| Escape | Closes it (focus back to the trigger if inside) and stops the event; when closed, Escape passes through. |
| Enter | Follows the link. |

## Accessibility
- No ARIA is added to the trigger; it keeps its role, name and behavior.
- The card is role=group, named after the trigger, and sits right after it in reading and Tab order.
- Opens on :focus-visible focus after the delay, never after a mouse press or on touch.
- Mark a card title that repeats the trigger's text aria-hidden so the name is heard once.
- Forced colors keep a card edge; muted text in examples uses --ui-text-muted (4.5:1).
