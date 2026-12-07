# Tips Panel

A card with a grid of short tips, one action each. Taking a tip swaps its button for a done line and tints it, the header counts what's done, and the list scrolls past a maximum height.

Add: `npx ochreui@latest add tips-panel`
Import: `import { UiTipsPanel, UiTip } from './ui/tips-panel';`
Selector: `<ui-tips-panel>`
Docs: /components/tips-panel

## When to use
- Pointing new users at features they haven't tried, one small action each.
- A "What's new" or getting-started card on a dashboard or in a dialog.

## When not to use
- Steps that must happen in order or depend on each other: use a setup checklist.
- A single announcement: a banner or a toast is lighter.

## Usage

```ts
import { Component, signal } from '@angular/core';
import { UiKbd } from './ui/kbd';
import { UiTip, UiTipsPanel } from './ui/tips-panel';

@Component({
  selector: 'app-getting-started',
  imports: [UiTipsPanel, UiTip, UiKbd],
  template: `
    @if (shown()) {
      <ui-tips-panel title="Getting started" closable (closed)="shown.set(false)">
        <ui-tip title="Jump anywhere" action="Try it" doneLabel="Got it" (taken)="openSearch()">
          Press <kbd ui-kbd [keys]="['mod', 'k']"></kbd> to open any project, page or setting.
        </ui-tip>
        <ui-tip title="Move to Team" action="See plans" doneLabel="Opened" primary (taken)="openPlans()">
          Unlimited projects, guest access and a full year of history.
        </ui-tip>
      </ui-tips-panel>
    }
  `,
})
export class GettingStarted {
  protected readonly shown = signal(true);

  protected openSearch() {
    console.log('open the command menu');
  }

  protected openPlans() {
    console.log('open the pricing page');
  }
}
```

## Rules
- Put only ui-tip elements directly inside ui-tips-panel; each needs a title and an action.
- The tip's content is its description: text, a <kbd ui-kbd>, a link.
- Run the action in (taken); bind [(done)] if the state must survive a reload.
- Close hides the card itself (open = false). Remove it with @if in (closed), or bind [(open)] to show it again; either way move focus in (closed).
- The card is min(720px, 100%) wide; columns follow its own width (3 > 560px, 2 > 380px, then 1).

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `title` | `string` | 'Tips' | Heading at the top of the card; names the region. |
| `headingLevel` | `number` | 3 | aria-level of the heading. |
| `closable` | `boolean` | false | Shows a Close button in the last row. |
| `open` | `boolean (model)` | true | Whether the card is shown. Close sets it to false after the exit; bind [(open)] to show it again. |
| `labels` | `Partial<TipsPanelLabels>` | English | Word after the count, spoken count, default done line and Close text. |
| `title (UiTip)` | `string` | required | The tip in a few words. |
| `action (UiTip)` | `string` | required | Button text: a verb such as "Invite". |
| `doneLabel (UiTip)` | `string` | labels.defaultDone | Done line once taken, in the past tense. |
| `primary (UiTip)` | `boolean` | false | Solid button, for the one tip you want noticed. |
| `done (UiTip)` | `boolean (model)` | false | Whether the tip is taken. Bind [(done)] to keep it across visits; set from outside it shows without the pop. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `closed` | `void` | Fires once the card has faded out after Close. Move focus here: the Close button is gone. |
| `openChange` | `boolean` | Every change of open, including the one Close makes after the exit. |
| `taken (UiTip)` | `void` | Fires when the tip's button is pressed. Run the action here. |
| `doneChange (UiTip)` | `boolean` | Every change of done, when the tip is taken. |

## TipsPanelLabels

| Field | Type | Description |
| --- | --- | --- |
| `done` | `string` | After the count: "2/9 done". Default 'done'. |
| `count` | `(done: number, total: number) => string` | Spoken count. Default "2 of 9 done". |
| `defaultDone` | `string` | Done line of a tip without doneLabel. Default 'Done'. |
| `close` | `string` | Close button text. Default 'Close'. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-tips-panel-max-height` | `420px` | Most the list grows before it scrolls; header and Close row stay put. |
| `--ui-tips-panel-radius` | `10px; Classic 22px` | Outer corners of the card. |
| `--ui-tips-panel-done` | `green darkened to 4.5:1 (light); Classic blue darkened to 4.5:1 (light)` | Done line and its check. |
| `--ui-tips-panel-done-bg` | `a faint grey wash` | Tint of a taken tip. |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | Moves through the tips' buttons in order, then to Close. |
| Enter Space | Takes the focused tip, or closes the card. |

## Accessibility
- A region named by its heading (headingLevel); tips are a list of listitems, each action a real button.
- The done line is role=status; the count is a polite, atomic live region that says "2 of 9 done" while the visible "2/9 done" is hidden from screen readers.
- Taking a tip from the keyboard moves focus to its done line (no visible ring), so Tab continues from the same tip.
- Close removes the focused button: move focus in (closed), for example to the control that opens the tips again.
- The count and done lines read at 4.5:1 or more; forced colors give the card, tips and buttons visible edges.
