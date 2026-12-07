# Switch

An on/off setting that takes effect at once, with a label and a description, at the start or the end of the row. Your own checkbox inside, so every kind of Angular form just works.

Add: `npx ochreui@latest add switch`
Import: `import { UiSwitch, UiSwitchInput } from './ui/switch';`
Selector: `<ui-switch>`
Docs: /components/switch

## When to use
- A setting that applies at once: notifications, privacy, a feature.
- Settings lists of on/off rows.

## When not to use
- Choices applied on submit, or agreeing to terms: use Checkbox.
- More than two options: use Segmented Control or Select.

## Usage

```ts
import { Component, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { UiSwitch, UiSwitchInput } from './ui/switch';

@Component({
  selector: 'app-notification-settings',
  imports: [UiSwitch, UiSwitchInput, FormField],
  template: `
    <ui-switch label="Daily digest" description="Approvals waiting, runs that finished or failed" placement="end">
      <input type="checkbox" uiSwitch [formField]="f.digest" />
    </ui-switch>
    <ui-switch label="Weekly usage report" description="Credits spent and the busiest agents" placement="end">
      <input type="checkbox" uiSwitch [formField]="f.weekly" />
    </ui-switch>
  `,
})
export class NotificationSettings {
  private readonly model = signal({ digest: true, weekly: false });
  protected readonly f = form(this.model);
}
```

## Rules
- Write type="checkbox" yourself on <input uiSwitch>: Angular forms match it in your template.
- Bind checked with [formField], formControl, ngModel or [checked] + (change); disabled stays on the input.
- Without a label, put aria-label on the input.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | none | Setting name; clicking toggles. |
| `description` | `string` | none | Quiet line under the label; the switch's description. |
| `placement` | `'start' \| 'end'` | 'start' | Switch before the text, or at the end of the row. |
| `size` | `'sm' \| 'md'` | 'md' | 32×20 or 26×16; touch 40×24 or 34×20. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-switch-track` | `color-mix(in srgb, var(--ui-text) 14%, var(--ui-bg-surface))` | Off track. Set var(--ui-border-input) for 3:1; prefers-contrast: more uses it. |
| `--ui-switch-track-hover` | `color-mix(in srgb, var(--ui-text) 20%, var(--ui-bg-surface))` | Off track on hover. |
| `--ui-switch-track-on` | `var(--ui-bg-neutral-solid)` | On track. |
| `--ui-switch-thumb` | `var(--ui-bg-knob)` | Off thumb. |
| `--ui-switch-thumb-on` | `var(--ui-text-on-neutral)` | On thumb. |

## Keyboard

| Keys | Action |
| --- | --- |
| Space | Toggles. |
| Tab | Next switch; disabled ones skipped. |

## Accessibility
- Native checkbox with role=switch: on/off announced.
- Named by the label only (aria-labelledby), described by the description.
- Off track pale by default; --ui-switch-track or prefers-contrast: more takes it to 3:1; position also shows the state.
- Hit area 6px past the track; the whole row toggles.
- Forced colors: Canvas track with a CanvasText edge, Highlight when on, GrayText when disabled.
