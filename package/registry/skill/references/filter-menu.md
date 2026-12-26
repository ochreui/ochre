# Filter Menu

Grouped checkbox filters in one card: a removable chip per pick, Clear all, groups that fold away and one tab stop for the whole list. The value is picked ids per group, with signal forms, reactive forms, ngModel or [(value)].

Add: `npx ochreui@latest add filter-menu`
Import: `import { UiFilterMenu } from './ui/filter-menu';`
Selector: `<ui-filter-menu>`
Docs: /components/filter-menu

## When to use
- Narrowing a list, table or board by a few groups of known options.
- Side panels and popovers where several filters stay visible at once.

## When not to use
- One choice from a short list: use Segmented Control or Select.
- Free-text search, dates or numeric ranges.

## Usage

```ts
import { Component, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { FilterGroup, FilterValue, UiFilterMenu } from './ui/filter-menu';

@Component({
  selector: 'app-issue-filters',
  imports: [UiFilterMenu, FormField],
  template: `<ui-filter-menu [groups]="groups" [formField]="f.filters" />`,
})
export class IssueFilters {
  protected readonly groups: FilterGroup[] = [
    {
      id: 'status',
      label: 'Status',
      options: [
        { id: 'todo', label: 'Todo' },
        { id: 'in-progress', label: 'In progress' },
        { id: 'done', label: 'Done' },
      ],
    },
    {
      id: 'priority',
      label: 'Priority',
      chipPrefix: 'Priority: ',
      options: [
        { id: 'urgent', label: 'Urgent' },
        { id: 'high', label: 'High' },
        { id: 'low', label: 'Low' },
      ],
    },
  ];
  private readonly model = signal<{ filters: FilterValue }>({ filters: { status: ['in-progress'] } });
  protected readonly f = form(this.model);
}
```

## Rules
- Bind [formField], formControl, formControlName, ngModel or [(value)]; the value is { [groupId]: optionId[] }.
- With [formField], don't set disabled: the form sets it.
- Use heading, not title, for the visible title.
- Leave open unset to start with the first group open; [(open)] controls it.
- Translate every visible and spoken word through labels.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `groups` | `FilterGroup[]` | required | Groups top to bottom: { id, label, options: { id, label, color? }[], chipPrefix? }. |
| `value` | `FilterValue` | {} | Picked option ids per group id; option order, empty groups left out, unknown ids kept. |
| `open` | `string[] \| undefined` | the first group | Ids of the open groups; two-way with [(open)]. |
| `heading` | `string` | 'Filters' | Title on top; names the menu. |
| `hints` | `boolean` | true | Keyboard hint row; always hidden on touch. |
| `disabled` | `boolean` | false | Disables every control; forms set it too. |
| `labels` | `Partial<FilterMenuLabels>` | English | Words shown and announced, for translation. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `valueChange` | `FilterValue` | After every pick, removal and Clear all. Not on writes from code. |
| `openChange` | `string[]` | When a group opens or closes. |
| `touch` | `void` | When focus leaves the menu. |

## FilterGroup

| Field | Type | Description |
| --- | --- | --- |
| `id` | `string` | Key in the value. |
| `label` | `string` | Header text. |
| `options` | `FilterOption[]` | { id, label, color? } rows. color is any CSS color, drawn as a small square before the label. |
| `chipPrefix` | `string` | Optional text before this group's chips. |

## FilterValue

| Field | Type | Description |
| --- | --- | --- |
| `[groupId]` | `readonly string[]` | Picked option ids. |

## FilterMenuLabels

| Field | Type | Description |
| --- | --- | --- |
| `heading` | `string` | Title. |
| `clearAll` | `string` | Clear all button. |
| `remove` | `(chip: string) => string` | Chip remove button name. |
| `more` | `(count: number, chips: readonly string[]) => string` | Name of the +N button. |
| `less` | `string` | +N button while all chips show. |
| `picked` | `(count: number) => string` | "1 filter" in a header. |
| `options` | `(count: number) => string` | Header description, "4 options". |
| `navigate` | `string` | Hint row. |
| `select` | `string` | Hint row. |
| `cleared` | `string` | Announced after Clear all. |
| `added` | `(chip: string) => string` | Announced after a pick. |
| `removed` | `(chip: string) => string` | Announced after a removal. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-filter-menu-width` | `400px` | Widest the card grows; Classic adds its 20px tray. |
| `--ui-filter-menu-radius` | `10px (Classic 20px)` | Card corners. |
| `--ui-filter-menu-fill` | `var(--ui-hue-blue) (Classic var(--ui-bg-neutral-solid))` | Checked box fill. |
| `--ui-checkbox-edge` | `color-mix(in srgb, var(--ui-text) 26%, transparent)` | Unchecked box edge, shared with Checkbox; var(--ui-border-input) gives 3:1. |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | Clear all, chip remove buttons, then the list as one stop. |
| ↓ / ↑ | Next / previous row among headers and open options; no wrap. |
| Enter / Space | Toggles an option; opens or closes a group. |
| → | Opens a group; on an open one, moves to its first option. |
| ← | Closes the group from its header or an option. |
| Home / End | First / last row. |
| Letters | Next row starting with the typed text. |

## Accessibility
- role=group named by the title; headers have aria-expanded; options are role=checkbox.
- Closed groups are inert; headers described as "4 options, 1 filter".
- Chip remove buttons named "Remove <chip>"; +N is a button with aria-expanded.
- One role=status announcement per change.
- Focus moves to the next chip or the list, never to the page.
- Inset focus ring; forced colors keep edges and Highlight for checked; mirrors in RTL.
