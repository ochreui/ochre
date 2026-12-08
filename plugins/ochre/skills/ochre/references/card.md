# Card

The container every screen is built from: a header with an icon, a title, a quiet line and an action, then content and a quiet footer. Make the whole card one click target, or show it as the picked one of a few.

Add: `npx ochreui@latest add card`
Import: `import { UiCard, UiCardHeader, UiCardTitle, UiCardDescription, UiCardIcon, UiCardAction, UiCardContent, UiCardFooter, UiCardEnd, UiCardLink } from './ui/card';`
Selector: `<[uiCard]>`
Docs: /components/card

## When to use
- One self-contained thing: an agent, a project, an integration, with its name, a line and an action.
- A settings group: title and note, fields, Save in the footer.
- A grid of things to open: interactive, with a link as the title.
- A few choices side by side: interactive, the picked one selected.

## When not to use
- Something floating above the page: use Popover or Dialog.
- Rows of a long list: plain rows with hairlines.
- Only a line between groups: use Separator.

## Usage

```ts
import { Component } from '@angular/core';
import { UiButton } from './ui/button';
import { UiCard, UiCardAction, UiCardContent, UiCardDescription, UiCardEnd, UiCardFooter, UiCardHeader, UiCardTitle } from './ui/card';
import { UiIconButton, UiIconButtonIcon } from './ui/icon-button';

@Component({
  selector: 'app-release-notes-agent',
  imports: [UiCard, UiCardHeader, UiCardTitle, UiCardDescription, UiCardAction, UiCardContent, UiCardFooter, UiCardEnd, UiButton, UiIconButton, UiIconButtonIcon],
  template: `
    <section uiCard>
      <ui-card-header>
        <h3 uiCardTitle>Release notes writer</h3>
        <p uiCardDescription>Drafts notes from merged pull requests</p>
        <button type="button" uiIconButton uiCardAction size="sm" label="More for Release notes writer">
          <svg uiIconButtonIcon viewBox="0 0 24 24" fill="currentColor"><circle cx="5.5" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="18.5" cy="12" r="1.5" /></svg>
        </button>
      </ui-card-header>
      <p uiCardContent>The last draft covered 14 pull requests and 3 fixes.</p>
      <div uiCardFooter>
        <span>Idle · last run yesterday</span>
        <button type="button" uiButton uiCardEnd variant="secondary" size="sm">Open</button>
      </div>
    </section>
  `,
  styles: `
    p { margin: 0; }
  `,
})
export class ReleaseNotesAgent {}
```

## Rules
- Put uiCard on your own element: section/article for page parts, li inside a ul of cards, div otherwise.
- interactive needs an <a uiCardLink> or <button uiCardLink> inside uiCardTitle.
- With selected, set aria-pressed (buttons) or aria-current (links) on the uiCardLink.
- uiCardFooter goes last, as a direct child of the card; uiCardEnd pushes buttons to the end.
- Don't add a second link that does the same thing as the title link.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `interactive` | `boolean` | false | The whole card is one click target: the uiCardLink in its title stretches over it. Deeper shadow on mouse hover only. |
| `selected` | `boolean` | false | Shown as picked: grayer fill and firmer edge (Classic: darker tray). Also set aria-pressed or aria-current on the link. |
| `aria-labelledby` | `string` | the title on section/article | A section or article card without aria-label is labelled by its title; your value is kept. |
| `aria-label` | `string` | none | Your own name for the card, static or bound. A section or article card with one is not labelled by its title. |

## Parts

| Field | Type | Description |
| --- | --- | --- |
| `ui-card-header` | `element` | Top row: [uiCardIcon], then title, description and extra content, then [uiCardAction]. |
| `uiCardTitle` | `h2–h4, p` | The title (h2–h4, or p for choices). Gets an id unless given one. |
| `uiCardDescription` | `any element` | Quiet line under the title; empty takes no room. |
| `uiCardIcon` | `any element` | Icon, logo or avatar before the title. |
| `uiCardAction` | `any element` | At the end of the title line, centred on it. |
| `uiCardLink` | `a, button` | a or button in the title; covers an interactive card, carries its focus ring, described by the description. Keeps your aria-describedby="…". |
| `uiCardContent` | `any element` | The body. |
| `uiCardFooter` | `any element` | Bottom row in small muted text, last in the card; on the tray in Classic. |
| `uiCardEnd` | `any element` | Pushes a footer item, and what follows, to the end. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-card-radius` | `calc(var(--ui-radius-md) + 2px + 6px * var(--ui-look-tray))` | Corners: 10px; Classic 16px panel, tray adds 4px. |
| `--ui-card-padding` | `var(--ui-space-4)` | Inner space. |
| `--ui-card-gap` | `var(--ui-space-3)` | Space between header, content and footer. |
| `--ui-card-bg` | `var(--ui-bg-surface)` | Fill. |
| `--ui-card-bg-selected` | `color-mix(in srgb, var(--ui-bg-muted) 45%, var(--ui-bg-surface)); Classic color-mix(in srgb, var(--ui-text) 5%, var(--ui-tray-bg))` | Selected fill; in Classic the tray around the panel. |
| `--ui-card-edge` | `color-mix(in srgb, var(--ui-bg-muted) 88%, var(--ui-bg-surface))` | Resting edge. On grey surfaces set --ui-card-edge: var(--ui-hairline). |
| `--ui-card-edge-hover` | `color-mix(in srgb, var(--ui-text) 5%, var(--ui-bg-muted))` | Edge under a mouse on an interactive card. |
| `--ui-card-edge-selected` | `color-mix(in srgb, var(--ui-text) 9%, var(--ui-bg-muted))` | Edge of a selected card. |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | Reaches an interactive card through its title link or button; ring around the whole card. Inner buttons follow. |
| Enter | Opens the title link or presses its button. |
| Space | Presses the title button. |

## Accessibility
- Title is a real heading (p in choice lists); section/article cards are labelled by it, so the name is read once.
- One real link or button is the target, described by the description; no clickable div.
- Other buttons stay separate targets above the stretched link.
- Selected is also said with aria-pressed or aria-current; dev-mode warning when missing.
- Forced colors: CanvasText edge on every card, 2px Highlight edge when selected.
