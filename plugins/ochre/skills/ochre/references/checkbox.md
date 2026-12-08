# Checkbox

A real checkbox with a label and a quiet second line, a some-of-them dash for Select all, an inline error and a card row. The check draws itself. Your own input inside, so every kind of Angular form just works.

Add: `npx ochreui@latest add checkbox`
Import: `import { UiCheckbox, UiCheckboxInput } from './ui/checkbox';`
Selector: `<ui-checkbox>`
Docs: /components/checkbox

## When to use
- Yes/no choices saved with a form: terms, opt-ins, several items from a list.
- Select all over a list, with a dash while only some are picked.

## When not to use
- A setting that applies at once: use Switch.
- One choice among several: use radio buttons, Segmented Control or Select.

## Usage

```ts
import { Component, computed, signal } from '@angular/core';
import { UiCheckbox, UiCheckboxInput } from './ui/checkbox';

const REGIONS = ['Europe', 'North America', 'Asia Pacific'];

@Component({
  selector: 'app-region-picker',
  imports: [UiCheckbox, UiCheckboxInput],
  template: `
    <fieldset>
      <legend>Deploy to</legend>
      <ui-checkbox label="All regions">
        <input type="checkbox" uiCheckbox [checked]="all()" [indeterminate]="some()" (change)="toggleAll()" />
      </ui-checkbox>
      @for (region of regions; track region) {
        <ui-checkbox class="nested" [label]="region">
          <input type="checkbox" uiCheckbox [checked]="picked().includes(region)" (change)="toggle(region)" />
        </ui-checkbox>
      }
    </fieldset>
  `,
  styles: `
    fieldset { display: grid; gap: 10px; margin: 0; padding: 0; border: 0; }
    legend { margin-bottom: 10px; padding: 0; font-weight: 500; }
    .nested { padding-inline-start: 26px; }
    @media (pointer: coarse) { .nested { padding-inline-start: 30px; } }
  `,
})
export class RegionPicker {
  protected readonly regions = REGIONS;
  protected readonly picked = signal(['Europe']);
  protected readonly all = computed(() => this.picked().length === REGIONS.length);
  protected readonly some = computed(() => this.picked().length > 0 && !this.all());

  protected toggleAll() {
    this.picked.set(this.all() ? [] : [...REGIONS]);
  }

  protected toggle(region: string) {
    this.picked.update((list) => (list.includes(region) ? list.filter((r) => r !== region) : [...list, region]));
  }
}
```

## Rules
- Write type="checkbox" yourself on <input uiCheckbox>: Angular forms match it in your template.
- Bind checked with [formField], formControl, ngModel or [checked] + (change); disabled stays on the input.
- Put [indeterminate] on the input, not on <ui-checkbox>.
- Group related boxes in a <fieldset> with a <legend>.
- Without a label, put aria-label on the input.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | none | Next to the box; clicking toggles. |
| `description` | `string` | none | Quiet line under the label; the checkbox's description. |
| `error` | `string \| null` | none | Marks it invalid and shows the message under it. |
| `variant` | `'plain' \| 'card'` | 'plain' | card: a bordered row that toggles anywhere. |
| `indeterminate` | `boolean` | false | On the input (uiCheckbox): a dash, read as mixed; kept through clicks. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-checkbox-edge` | `var(--ui-border-strong)` | Unchecked edge. Set var(--ui-border-input) for 3:1; prefers-contrast: more uses it. |
| `--ui-checkbox-edge-hover` | `color-mix(in srgb, var(--ui-text) 35%, var(--ui-bg-surface))` | Unchecked edge on hover. |
| `--ui-checkbox-fill` | `var(--ui-bg-neutral-solid)` | Checked and indeterminate fill. |
| `--ui-checkbox-check` | `var(--ui-text-on-neutral)` | Check and dash. |
| `--ui-checkbox-radius` | `4.5px (Classic 5px)` | Box corners. |

## Keyboard

| Keys | Action |
| --- | --- |
| Space | Checks or unchecks. |
| Tab | Next checkbox; each its own stop, disabled ones skipped. |

## Accessibility
- Native checkbox inside its label; native submit, reset and validity.
- Named by the label only (aria-labelledby), described by the description, then the error.
- Error: aria-invalid, aria-describedby, and an aria-live polite region that is always in the page.
- Indeterminate exposed as mixed.
- Pale unchecked edge by default; --ui-checkbox-edge or prefers-contrast: more takes it to 3:1. Description ≥ 4.5:1; focus ring on :focus-visible only.
- Forced colors: box edge kept, Highlight when checked.
