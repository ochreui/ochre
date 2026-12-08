# Pagination

Pages of a long list: Rows per page, the range ("1–25 of 1,146"), Previous and Next, and page numbers with … between them. Tabular numbers in fixed slots keep the row still from page 1 to 10,000.

Add: `npx ochreui@latest add pagination`
Import: `import { UiPagination } from './ui/pagination';`
Selector: `<ui-pagination>`
Docs: /components/pagination

## When to use
- Under a table or list that loads a page at a time: deploys, logs, eval cases, invoices.
- When people want the size of the list and a jump to the first, last or a nearby page.
- With pageSizes, when some people want more rows at once.

## When not to use
- A feed read top to bottom: load more on scroll.
- Where a page sits in a hierarchy: use Breadcrumb.
- A few views of the same thing: use Segmented Control.
- A handful of rows: show them all.

## Usage

```ts
import { Component, input, signal } from '@angular/core';
import { UiPagination } from './ui/pagination';

@Component({
  selector: 'app-invoices-footer',
  imports: [UiPagination],
  template: `
    <ui-pagination
      aria-label="Invoice pages"
      [(page)]="page"
      [(pageSize)]="pageSize"
      [total]="total()"
      [pageSizes]="[25, 50, 100]"
    />
  `,
})
export class InvoicesFooter {
  readonly total = input.required<number>();
  protected readonly page = signal(1);
  protected readonly pageSize = signal(25);
}
```

## Rules
- Bind [(page)]; set total (or pageCount when the row count is unknown).
- Two paginations for one list: give each its own aria-label and set [announce]="false" on one.
- page is shown clamped but never written back; fix out-of-range pages yourself if you need to.
- It needs its container's width: inside a shrink-to-fit parent, give it a width.
- It is navigation, not a form control: no formField, formControl or ngModel.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `page` | `number (model, required)` | none | Page shown, from 1; shown clamped, written only when someone picks a page. |
| `pageSize` | `number (model)` | 20 | Rows per page; a new size moves page to the page holding the first row on screen. |
| `total` | `number` | none | All rows; drives the range ("0 of 0" when empty) and the page count. |
| `pageCount` | `number` | none | Page count when the row count is unknown; range reads "Page 3 of 12". total wins. |
| `pageSizes` | `number[]` | [] | Shows Rows per page, sorted, current size added. Needs total. |
| `siblings` | `number` | 1 | Numbers each side of the current one; at most 2 × siblings + 5 slots. |
| `compact` | `boolean` | false | Only the range and the arrows. |
| `disabled` | `boolean` | false | While rows load: stays in place, dimmed, nothing pressable. |
| `announce` | `boolean` | true | Polite live range. Turn off on the second pagination of one list. |
| `locale` | `string` | LOCALE_ID | Number locale (grouping). |
| `aria-label` | `string` | 'Pagination' | Names the landmark; say which list when a screen has two. |
| `labels` | `Partial<PaginationLabels>` | English | Translations; {page} {from} {to} {total} {count} are filled in. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `pageChange` | `number` | From an arrow, a number or a size change; never for the current page, a dimmed arrow or while disabled. |
| `pageSizeChange` | `number` | A size was picked; pageChange follows when the page moves. |

## PaginationLabels

| Field | Type | Description |
| --- | --- | --- |
| `landmark` | `string` | Landmark name without aria-label. 'Pagination'. |
| `rowsPerPage` | `string` | 'Rows per page'. |
| `previous` | `string` | 'Previous page'. |
| `next` | `string` | 'Next page'. |
| `page` | `string` | Number names. 'Page {page}'. |
| `range` | `string` | With total. '{from}–{to} of {total}'. |
| `pageOf` | `string` | With pageCount only. 'Page {page} of {count}'. |
| `empty` | `string` | Total of 0. '{total} of {total}'. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-pagination-current-bg` | `rgb(from var(--ui-text) r g b / ≈7%, ≈10% dark)` | The current page's pill. |
| `--ui-text-field-edge` | `var(--ui-hairline)` | Rows per page edge (shared with Text Field). |
| `--ui-text-field-edge-hover` | `text at 18%` | That edge on hover. |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | Rows per page, the arrows, the numbers; gaps skipped. |
| Enter / Space | Goes to that page; focus follows its number. Nothing on the current page or a dimmed arrow. |

## Accessibility
- The host has role=navigation and is named by aria-label (default 'Pagination').
- A list of real buttons: Previous page, Page N, Next page; aria-current=page on the current one.
- End arrows are aria-disabled (still focusable), not disabled.
- The range is aria-live=polite, aria-atomic; the … gaps are aria-hidden.
- Rows per page is a native select inside its label.
- Focus ring only on :focus-visible, 2px outside; forced colors outline the current page and edge the select.
