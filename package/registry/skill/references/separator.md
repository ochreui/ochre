# Separator

A thin line between groups of content: across a card, upright between tools, or with a word in the middle. Decorative by default, or a real separator for screen readers.

Add: `npx ochreui@latest add separator`
Import: `import { UiSeparator } from './ui/separator';`
Selector: `<ui-separator>`
Docs: /components/separator

## When to use
- Between groups inside a card, a list or a menu: above a footer, between settings sections.
- Upright between groups of toolbar controls, or between stats in a header.
- As a labelled break in a feed (Today, Earlier) or an "or" between two alternatives.

## When not to use
- Between every row of a list: spacing or a hairline on the rows is calmer.
- Around content that already sits on its own card.
- As a heading people navigate by: use a real heading.
- Inside a dropdown menu: the menu draws its own dividers.

## Usage

```ts
import { Component } from '@angular/core';
import { UiSeparator } from './ui/separator';

@Component({
  selector: 'app-run-stats',
  imports: [UiSeparator],
  template: `
    <div class="stats">
      <span>12 runs</span>
      <ui-separator orientation="vertical" />
      <span>1 failed</span>
    </div>
  `,
  styles: `
    .stats { display: flex; align-items: center; gap: 8px; }
  `,
})
export class RunStats {}
```

## Rules
- Spacing first, line second: add a separator only where spacing alone doesn't show the break.
- Keep labels to one or two words; a sentence should be a heading.
- A vertical separator needs a flex row with align-items: center and a gap around it.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `orientation` | `'horizontal' \| 'vertical'` | 'horizontal' | Horizontal spans its container. Vertical is a short upright line centred in a flex row. |
| `label` | `string` | none | A word or two in the middle of a horizontal line. Long text wraps; each side keeps at least 12px of line. On a vertical separator it is only the accessible name. Text projected into the element is used when label is not set. |
| `decorative` | `boolean` | true | Hidden from assistive tech. Set false for role="separator", named by the label. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-separator-color` | `--ui-hairline; --ui-border with data-ui-look="tray"` | Line color. |
| `--ui-separator-width` | `0.5px; 1px with data-ui-look="tray"` | Line thickness. |
| `--ui-separator-length` | `16px; 18px with data-ui-look="tray"` | Height of a vertical separator. |

## Accessibility
- Decorative by default: role="none", so it is skipped. A label stays readable as plain text; only the two lines are hidden.
- With decorative set to false it is role="separator", with aria-orientation="vertical" when upright and the label as its name.
- Never focusable.
- In forced-colors mode the line uses the system text color.
