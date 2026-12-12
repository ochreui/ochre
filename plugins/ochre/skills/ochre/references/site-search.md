# Site Search

A search button with a ⌘K shortcut that opens a search palette for a docs site or help center: typo-tolerant matching, other names, grouped results with matched letters marked, "Did you mean", recent picks in localStorage, extra rows after the results, and an index that can load on first open. The app navigates on pick.

Add: `npx ochreui@latest add site-search`
Import: `import { UiSiteSearch } from './ui/site-search';`
Selector: `<ui-site-search>`
Docs: /components/site-search

## When to use
- Search for a docs site, help center, blog or settings area: pages, sections and articles people jump to.
- When people type other words than yours or make typos.
- When a large index should load only once someone reaches for search.

## When not to use
- Running commands and actions with icons and shortcuts: use a command menu.
- Picking a value inside a form: use a combobox or select.
- Full-text search over thousands of long documents: use a search server and a results page.

## Usage

```ts
import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { UiSiteSearch, type SiteSearchItem } from './ui/site-search';

@Component({
  selector: 'app-help-search',
  imports: [UiSiteSearch],
  template: `
    <ui-site-search [items]="articles" (pick)="open($event)" />
  `,
})
export class HelpSearch {
  private readonly router = inject(Router);
  protected readonly articles: SiteSearchItem[] = [
    { title: 'Create your first invoice', description: 'Getting started', group: 'Guides', url: '/help/first-invoice' },
    { title: 'Accept card payments', description: 'Payments', group: 'Guides', url: '/help/card-payments' },
    { title: 'Refund a payment', description: 'Payments', group: 'Guides', url: '/help/refunds' },
    { title: 'Credit notes', description: 'Refund a payment', group: 'Sections', url: '/help/refunds', section: 'credit-notes' },
  ];

  protected open(item: SiteSearchItem): void {
    this.router.navigate([item.url], { fragment: item.section });
  }
}
```

## Rules
- Handle (pick) and navigate yourself: router.navigate([item.url], { fragment: item.section }).
- Give every item a title and a url (plus section for an anchor) or a value; set id when titles or urls repeat.
- Pass a function to items for a large index, so it loads on first use.
- Put other names in synonyms or keywords instead of stuffing titles.
- One instance per shortcut on a page; set shortcut to null for extra instances.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `items` | `SiteSearchItem[] \| () => Promise<SiteSearchItem[]>` | [] | What can be found. A function loads once, on first hover, focus or open; while it loads the palette says so, and if it fails it offers a retry (the next open tries again too). A result that isn't an array counts as no items. |
| `synonyms` | `SiteSearchSynonym[]` | [] | Other names that lead to items: { terms, to }, to = item keys (id, else url#section, else title). The first target leads among equal matches. |
| `featured` | `SiteSearchItem[]` | [] | Shown before anything is typed, after the recent picks. |
| `filter` | `(item) => boolean` | none | Hides items the visitor can't see, in results, recent picks, featured items and suggestions; may read signals. |
| `extras` | `(query) => SiteSearchItem[]` | none | Rows after the results for a query; picked like items, never remembered. |
| `groupOrder` | `string[]` | [] | Group order when best scores tie. |
| `perGroup` | `number \| Record<string, number>` | 6 | Most results per group. |
| `tuning` | `SiteSearchTuning` | {} | stopWords, titleWeight(item, query) and suggests(item). |
| `shortcut` | `string \| null` | 'mod+k' | Global shortcut: mod (⌘ on Mac, Ctrl elsewhere), shift, alt, or a single key such as '/' (works with or without Shift, ignored while typing in a field). Letter shortcuts follow the physical key on non-Latin layouts. Already handled key presses are left alone. null turns it off. |
| `recentKey` | `string \| null` | 'ui-site-search-recent' | localStorage key for recent picks; null keeps none. Nothing is stored during server rendering. |
| `recentLimit` | `number` | 5 | Most recent picks kept. |
| `trigger` | `boolean` | true | Shows the built-in search button with its shortcut hint; off, call show() from your own button. |
| `returnFocusOnPick` | `boolean` | true | Returns focus after a pick; turn off when the app moves focus after navigating. |
| `open` | `boolean (model)` | false | Whether the palette is open. |
| `labels` | `Partial<SiteSearchLabels>` | English | trigger, placeholder, dialog, results, recent, clear, featured, more, close, alsoKnownAs, term, loading, failed, retry, didYouMean(title) => [before, after], empty(query), count(n). |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `pick` | `SiteSearchItem` | An item, recent pick, featured item or extra row was chosen, after the palette closed. Navigate here. |
| `missed` | `string` | A query found nothing, after a 1 s pause or on close; once per query. |
| `openChange` | `boolean` | The open model's change event. |

## SiteSearchItem

`type SiteSearchItem = { title: string; description?: string; group?: string; url?: string; section?: string; value?: V; id?: string; content?: string; keywords?: string[]; lead?: string[]; terms?: string[]; icon?: string; badge?: string; boost?: number }`

## SiteSearchSynonym

`type SiteSearchSynonym = { terms: string[]; to: string | string[] }`

## SiteSearchTuning

`type SiteSearchTuning = { stopWords?: string[]; titleWeight?: (item, query) => number; suggests?: (item) => boolean }`

## SiteSearchHit

`type SiteSearchHit = { item; score: number; title: SearchSeg[]; detail: SearchSeg[]; typo: boolean }`

## SearchSeg

`type SearchSeg = { text: string; mark: boolean }`

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-site-search-width` | `600px` | Palette width, at most the screen less 32px. |
| `--ui-site-search-top` | `12vh` | Space above the palette. |
| `--ui-site-search-mark` | `var(--ui-accent-soft)` | Background behind matched letters. |

## Keyboard

| Keys | Action |
| --- | --- |
| ⌘K / Ctrl K | Opens the palette from anywhere (shortcut input). |
| ↓ / ↑ | Next or previous result, wrapping. |
| Ctrl/⌘ Home / End | First or last result; Home and End alone move the cursor in the field. |
| Page Down / Page Up | Five results down or up. |
| Enter | Opens the highlighted result; on Did you mean, searches that title. |
| Esc | Closes at once, even with text, and returns focus. |

## Accessibility
- The button announces a dialog and lists its shortcut in aria-keyshortcuts; key chips are aria-hidden.
- The palette is a modal dialog named by labels.dialog; the field is a combobox controlling a listbox, with the highlighted result as aria-activedescendant.
- Results are in groups named by their headings; recent picks have a heading and a Clear button outside the list.
- A polite live region reads the number of listed results once typing pauses, and says when the index is loading or failed to load.
- Matched letters use <mark>; forced colours use Mark/MarkText, outline the highlighted row and draw the palette's border.
- Closing returns focus to the button or to where it was before the shortcut opened the palette.
