# Smart Recommendation

A suggestion card that says what to do, why and how sure it is, with the other options one menu away and a one-click Accept with Undo.

Add: `npx ochreui@latest add smart-recommendation`
Import: `import { UiSmartRecommendation, UiRecommendationReason } from './ui/smart-recommendation';`
Selector: `<ui-smart-recommendation>`
Docs: /components/smart-recommendation

## When to use
- Suggesting the next step your app or assistant thinks is best, with a way out.
- Settings people rarely revisit but should get a nudge on: backups, sync modes, plans.

## When not to use
- Choices with no clear favorite: show them side by side.
- Changes that can't be undone: confirm in a dialog.

## Usage

```ts
import { Component } from '@angular/core';
import { Recommendation, UiSmartRecommendation } from './ui/smart-recommendation';

@Component({
  selector: 'app-export-mode',
  imports: [UiSmartRecommendation],
  template: `
    <ui-smart-recommendation [options]="modes" (accept)="save($event)" (undo)="revert($event)" />
  `,
})
export class ExportMode {
  protected readonly modes: Recommendation[] = [
    { id: 'delta', label: 'Delta export', reason: 'Only 3% of records changed since Monday, so a delta export takes minutes.', signal: 3 },
    { id: 'full', label: 'Full export', reason: 'Rewrites every record. Needed after a schema change, but takes about an hour.', signal: 1 },
  ];

  protected save(mode: Recommendation) {
    console.log('Export mode set to', mode.id);
  }

  protected revert(mode: Recommendation) {
    console.log('Export mode reverted from', mode.id);
  }
}
```

## Rules
- Put the recommended option first; give every option a unique id.
- Save the choice in (accept) and revert it in (undo). The component never lower-cases labels: pass labels.accept to change the wording.
- The card is min(440px, 100%) wide: set --ui-smart-recommendation-width to change it.
- Host styling (padding, corners, fill, edge) is inline: restyle through the --ui-smart-recommendation-* variables.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `options` | `readonly Recommendation[]` | required | Best first; the rest are alternatives. One option hides Alternatives; none renders nothing. |
| `title` | `string` | 'Smart recommendation' | Card heading and region name. |
| `labels` | `Partial<SmartRecommendationLabels>` | English | Every visible and spoken string, for translation. |
| `open` | `boolean` | true | Two-way. Whether the reason shows; the header toggles it. |
| `selected` | `string \| undefined` | undefined | Two-way. Id of the option shown; unset or unknown shows the first. |
| `accepted` | `boolean` | false | Two-way. True while the shown option is accepted and Undo is offered. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `accept` | `Recommendation` | The option shown, when Accept is pressed. |
| `undo` | `Recommendation` | The same option, when Undo is pressed. |
| `openChange` | `boolean` | Every change of open, when the header folds or unfolds the card. |
| `selectedChange` | `string \| undefined` | Every change of selected, when an option is picked in the menu. |
| `acceptedChange` | `boolean` | Every change of accepted, on Accept and on Undo. |

## Recommendation

| Field | Type | Description |
| --- | --- | --- |
| `id` | `string` | Unique within the list. |
| `label` | `string` | Name in the menu, the Accept button and the status, used as written. |
| `reason` | `string` | Why, in a sentence or two. Use uiRecommendationReason for markup. |
| `signal` | `RecommendationSignal` | 0 to 3: no, weak, moderate or strong signal. |

## RecommendationSignal

| Field | Type | Description |
| --- | --- | --- |
| `(union)` | `0 \| 1 \| 2 \| 3` | How sure the app is. |

## SmartRecommendationLabels

| Field | Type | Description |
| --- | --- | --- |
| `alternatives` | `string` | Default "Alternatives". |
| `accept` | `(label: string) => string` | Default "Accept {label}". |
| `accepted` | `(label: string) => string` | Default "{label} accepted"; shown and announced. |
| `undo` | `string` | Default "Undo". |
| `recommended` | `string` | Badge on the first option in the menu. Default "Recommended". |
| `alternative` | `string` | Header badge while another option is shown. Default "Alternative". |
| `signal` | `readonly [string, string, string, string]` | Words for signal 0 to 3. Default "No signal", "Weak signal", "Moderate signal", "Strong signal". |

## Template: uiRecommendationReason

Renders the reason with markup; bold text takes the card's ink. Context: `Recommendation`.

```html
<ui-smart-recommendation [options]="modes">
  <ng-template uiRecommendationReason let-o>{{ o.reason }} <strong>{{ o.label }}</strong> is ready.</ng-template>
</ui-smart-recommendation>
```

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-smart-recommendation-width` | `440px` | Widest the card grows; it shrinks with its container. |
| `--ui-smart-recommendation-radius` | `10px; Classic 16px` | Corners; in Classic the card, with the tray 6px around it. |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | Moves between header, Alternatives and Accept or Undo; inside the menu, closes it and moves on. |
| Enter Space | Folds the card, opens the alternatives, picks an option, accepts or undoes. |
| ArrowDown ArrowUp | On Alternatives, opens the menu on the first or last option; in the menu, moves with wrapping. |
| Home End | First or last option in the menu. |
| Escape | Closes the menu and returns focus to Alternatives. |

## Accessibility
- A region named by its title. The header is a button with aria-expanded and aria-controls; the folded reason is inert and hidden.
- Alternatives opens a menu of menuitemradio items labelled by the button; each item is read with its signal words.
- Focus moves into the menu, back to Alternatives after a pick, to Undo after Accept and to Accept after Undo. Accepting is announced politely.
- Coloured text is darkened to 4.5:1; forced colors keep the edges of the card, buttons, menu and badges, and the bars keep the level.
