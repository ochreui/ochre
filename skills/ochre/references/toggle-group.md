# Toggle Group

A row of toggle buttons with one tab stop: several on at once, or one that can be cleared. Text or icons, separate chips that wrap or a compact track that scrolls, with signal forms, reactive forms or ngModel.

Add: `npx ochreui@latest add toggle-group`
Import: `import { UiToggleGroup, UiToggle, UiToggleIcon } from './ui/toggle-group';`
Selector: `<ui-toggle-group>`
Docs: /components/toggle-group

## When to use
- Filters where several can be on at once: statuses, severities.
- Formatting or view toolbars: bold / italic, columns, map layers.
- One optional choice that can be none: type="single".

## When not to use
- Exactly one view must always be picked: use Segmented Control.
- One on/off setting: use Switch, or Icon Button with pressed.
- Many options or long labels: use Select.
- Choices applied on submit: use Checkbox.

## Usage

```ts
import { Component, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { UiToggle, UiToggleGroup } from './ui/toggle-group';

@Component({
  selector: 'app-run-filters',
  imports: [UiToggleGroup, UiToggle, FormField],
  template: `
    <span id="run-status">Show runs</span>
    <ui-toggle-group aria-labelledby="run-status" [formField]="f.status">
      <button uiToggle value="running">Running</button>
      <button uiToggle value="waiting">Waiting on you</button>
      <button uiToggle value="done">Done</button>
      <button uiToggle value="failed">Failed</button>
    </ui-toggle-group>
  `,
})
export class RunFilters {
  private readonly model = signal({ status: ['running', 'waiting'] });
  protected readonly f = form(this.model);
}
```

## Rules
- Put uiToggle on your own <button> elements with a value; name the group with aria-label or aria-labelledby.
- Bind [formField], formControl(Name), ngModel or [(value)]; multiple gives string[], single gives string | null.
- Icon-only items need label; put uiToggleIcon on the svg, drawn in currentColor.
- With [formField], disable through the schema, not the disabled attribute.
- Exactly one always picked? Use Segmented Control instead.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `type` | `'multiple' \| 'single'` | 'multiple' | Any number on (a list), or one or none (a string or null). |
| `value` | `readonly string[] \| string \| null (model)` | null | List in item order, or string \| null. Unknown values are kept. |
| `variant` | `'chips' \| 'track'` | 'chips' | Separate chips that wrap, or a track that scrolls with raised pressed items. |
| `size` | `'sm' \| 'md' \| 'lg'` | 'md' | 24/28/32px; Classic +2; touch ≥ 36. Clean track items 4px shorter. |
| `disabled` | `boolean` | false | Disables every item; no tab stop. |
| `value (UiToggle)` | `string` | required | What the item stands for in the group's value. |
| `label (UiToggle)` | `string` | none | Accessible name and tooltip; required for icon-only items. |
| `disabled (UiToggle)` | `boolean` | false | Disables the item; arrows skip it. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `valueChange` | `readonly string[] \| string \| null` | After an item is pressed; not when a form or [value] writes the value. |
| `touch` | `void` | When focus leaves the group. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-toggle-group-radius` | `6px (Classic 9px chips, 7px track items)` | Item corners; the track is 2px rounder. |
| `--ui-toggle-group-track` | `var(--ui-bg-subtle)` | Track fill. |
| `--ui-toggle-group-on` | `color-mix(in srgb, var(--ui-text) 8%, transparent)` | Pressed fill of a chip. |
| `--ui-toggle-group-press` | `0.96` | Scale while held. |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | Enters once, on the last item used (first pressed at first); leaves in one step. |
| → / ↓ | Focus to the next item, wrapping. Nothing toggles. |
| ← / ↑ | Focus to the previous item. ← / → swap in RTL. |
| Home / End | First / last item. |
| Space / Enter | Toggles the focused item. |

## Accessibility
- role=group of native buttons with aria-pressed, single mode included.
- Roving tabindex; arrows only move focus; disabled items skipped.
- Icon-only items: label is aria-label and title; dev warning when the group or an item has no name.
- Off text uses muted text (≥ 4.5:1); focus ring on keyboard focus only, inset on the track.
- Forced colors: every item has an edge; pressed items use Highlight.
