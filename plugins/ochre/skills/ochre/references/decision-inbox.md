# Decision Inbox

Open decisions in a small card, each with two quick answers. The chosen answer turns green, holds for a moment, then the row folds away until the card is all caught up.

Add: `npx ochreui@latest add decision-inbox`
Import: `import { UiDecisionInbox } from './ui/decision-inbox';`
Selector: `<ui-decision-inbox>`
Docs: /components/decision-inbox

## When to use
- A dashboard or agent run that needs a quick yes or no from a person.
- Approvals, renewals and alerts that one click settles.

## When not to use
- Decisions that need a form or a longer explanation: link to a page.
- Notices without an answer: use a toast or an activity list.

## Usage

```ts
import { Component, signal } from '@angular/core';
import { Decision, DecisionEvent, UiDecisionInbox } from './ui/decision-inbox';

@Component({
  selector: 'app-approvals',
  imports: [UiDecisionInbox],
  template: `
    <ui-decision-inbox [decisions]="decisions()" (decided)="save($event)" />
  `,
  styles: `
    :host { display: block; max-width: 440px; }
  `,
})
export class Approvals {
  protected readonly decisions = signal<Decision[]>([
    {
      id: 'renewal',
      title: 'Renew the analytics plan for the growth team?',
      detail: '8 seats · $2,400 per year · renews in 6 days',
      primary: 'Renew',
      secondary: 'Change seats',
    },
  ]);

  protected save({ decision, answer }: DecisionEvent) {
    console.log(decision.id, answer);
    this.decisions.update((list) => list.filter((d) => d.id !== decision.id));
  }
}
```

## Rules
- Give every decision a unique id, a title and both answer labels.
- Save the answer in (decided). You may remove the decision from your array there; the card still confirms and folds it.
- The card fills its container: give it a width or put it in a block layout.
- Host styling (padding, corners, fill, edge) is inline: restyle through the --ui-decision-inbox-* variables, not CSS on the element.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `decisions` | `readonly Decision[]` | required | Open decisions, in order. Pass a new array when it changes. |
| `labels` | `Partial<DecisionInboxLabels>` | English | Header count, done text, empty line and the spoken prefix, for translation. |
| `headingLevel` | `number` | 3 | aria-level of the header heading. |
| `hold` | `number` | 1100 | Milliseconds the confirmation stays before the row folds. Kept with reduced motion. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `decided` | `DecisionEvent` | { decision, answer } with answer 'primary' or 'secondary'. Fires once per decision, at the click. |

## Decision

| Field | Type | Description |
| --- | --- | --- |
| `id` | `string` | Unique within the list. |
| `title` | `string` | The question. |
| `detail` | `string?` | One quiet line: evidence or cost. |
| `primary` | `string` | Label of the solid answer. |
| `secondary` | `string` | Label of the outlined answer. |
| `collapsed` | `boolean?` | Starts folded to its question; opens on click or after the decision before it folds. |

## DecisionAnswer

| Field | Type | Description |
| --- | --- | --- |
| `(union)` | `'primary' \| 'secondary'` | Which answer was picked. |

## DecisionEvent

| Field | Type | Description |
| --- | --- | --- |
| `decision` | `Decision` | The answered decision. |
| `answer` | `DecisionAnswer` | Which answer was picked. |

## DecisionInboxLabels

| Field | Type | Description |
| --- | --- | --- |
| `pending` | `(count: number) => string` | Header while decisions wait. Default "1 needs your input" / "n need your input". |
| `done` | `string` | Header when none are left. Default "All caught up". |
| `empty` | `string` | Quiet line under it. |
| `answered` | `string` | Spoken before the chosen answer. Default "Answered:". |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-decision-inbox-radius` | `10px; Classic 16px` | Corners; in Classic the panel, with the tray 6px around it. |
| `--ui-decision-inbox-pending` | `var(--ui-hue-amber); Classic orange darkened to 4.5:1` | Header icon while decisions wait; Classic header text too. |
| `--ui-decision-inbox-confirm-fg` | `green darkened to 4.5:1 (light), var(--ui-hue-green) (dark)` | Chosen answer and the done check. |
| `--ui-decision-inbox-confirm-bg` | `var(--ui-success-soft)` | Tint behind the chosen answer; none in Classic. |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | Moves between answers and folded decisions. |
| Enter Space | Picks the focused answer, or opens and closes a folded decision. |

## Accessibility
- A region named by its header, which is a heading (headingLevel). Each answer pair is a group named by its question.
- One polite, atomic announcement per answer: "Answered: <label>. <header>".
- Focus moves to the confirmation, then to the next waiting decision when the row folds, then to the empty line.
- Folding rows are inert. Coloured text is darkened to 4.5:1; forced colors give the answers a ButtonText edge.
