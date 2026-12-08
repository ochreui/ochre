# Breadcrumb

Where a page sits and the way back up: your own links in one quiet line, the current page last, a long middle folded into a "…" menu, and long names shortened with the full one on hover.

Add: `npx ochreui@latest add breadcrumb`
Import: `import { UiBreadcrumb, UiCrumb, UiCrumbIcon } from './ui/breadcrumb';`
Selector: `<ui-breadcrumb>`
Docs: /components/breadcrumb

## When to use
- Showing where a page sits in a hierarchy: workspace, project, folder, file.
- Going back up several levels in one click.
- Deep trails: the middle folds into "…" past maxItems, and on its own when the row is narrow.

## When not to use
- Paging through one list: use Pagination.
- Switching views of the same level: use Segmented Control or tabs.
- Steps of a flow done in order: use a stepper.
- Picking another workspace from the trail: put a Dropdown Menu on that crumb.

## Usage

```ts
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiBreadcrumb, UiCrumb, UiCrumbIcon } from './ui/breadcrumb';

@Component({
  selector: 'app-file-header',
  imports: [UiBreadcrumb, UiCrumb, UiCrumbIcon, RouterLink],
  template: `
    <ui-breadcrumb>
      <a uiCrumb routerLink="/projects">
        <svg uiCrumbIcon viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.25"><path d="M2.5 9.5 4.5 3.5h7l2 6M2.5 9.5v3h11v-3z" /></svg>
        Projects
      </a>
      <a uiCrumb routerLink="/projects/northwind">Northwind</a>
      <a uiCrumb routerLink="/projects/northwind/brand-refresh">Brand refresh</a>
      <span uiCrumb>Logo pack v3</span>
    </ui-breadcrumb>
  `,
})
export class FileHeader {}
```

## Rules
- Put each a[uiCrumb], button[uiCrumb] or span[uiCrumb] directly inside <ui-breadcrumb>, top level first; the last is the current page.
- Use routerLink or href on anchors and (click) on buttons; folded rows link to the same href and follow the crumb itself.
- Needs dropdown-menu.ts and overlay.ts next to breadcrumb.ts (the CLI adds them).
- Icon-only crumbs need an aria-label; put uiCrumbIcon on a leading 14px glyph.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `maxItems` | `number` | 4 | Most crumbs shown, "…" included; past it the crumbs after the first fold into the menu. A narrow row folds more on its own. |
| `separator` | `'slash' \| 'chevron' \| string` | null (slash in Clean, chevron in Classic) | Slash, 14px chevron mirrored in RTL, or any short text. |
| `labels` | `Partial<BreadcrumbLabels>` | { nav: 'Breadcrumb', more: (n) => 'Show ' + n + ' more crumbs', menu: 'More crumbs' } | Landmark name, "…" button name, menu name. |
| `label (UiCrumb)` | `string` | its text | The crumb's name in the "…" menu. |

## BreadcrumbLabels

| Field | Type | Description |
| --- | --- | --- |
| `nav` | `string` | Names the nav landmark. |
| `more` | `(count: number) => string` | The "…" button's name, given how many crumbs it holds. |
| `menu` | `string` | Names the menu of folded crumbs. |

## BreadcrumbSeparator

`type BreadcrumbSeparator = 'slash' | 'chevron' | (string & {})`

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-breadcrumb-color` | `var(--ui-text-muted)` | Crumbs and the "…". |
| `--ui-breadcrumb-color-current` | `var(--ui-text)` | Current page; crumbs on hover. |
| `--ui-breadcrumb-separator` | `var(--ui-text-muted) at 45%, Classic 39%` | Separators (decorative, hidden from screen readers). |
| `--ui-breadcrumb-max-label` | `200px` | Longest a crumb gets before "…"; the current page is not capped. |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | Crumbs and the "…"; the current page is skipped. |
| Enter | Follows a crumb; on "…", opens the menu on its first row. |
| ArrowDown | On "…", opens the menu; in it, next row, wrapping. |
| ArrowUp | Previous row, wrapping. |
| Home / End | First / last row. |
| Escape | Closes the menu; focus back on "…". |

## Accessibility
- nav landmark named by labels.nav around an ol; one li per crumb.
- Last crumb: aria-current=page, not a link, tabindex=-1; separators are CSS with empty alt text.
- "…": aria-label with the count, aria-haspopup=menu, aria-expanded, aria-controls while open, title listing the folded names; opens a role=menu with menuitem rows.
- After a crumb or a row is followed and the trail re-renders, focus moves to the new current page.
- Labels have dir=auto; a title with the full name only while a label is cut.
- Focus ring on :focus-visible only; forced colors: hovered crumbs underline, the active menu row uses Highlight, the panel keeps an edge.
