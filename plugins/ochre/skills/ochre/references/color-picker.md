# Color Picker

A swatch button that opens a small color card: saturation and brightness, hue, optional opacity, a hex field that also reads rgb(), and named presets. The value is a lowercase hex string, with signal forms, reactive forms or ngModel; the panel puts the same card right in a form.

Add: `npx ochreui@latest add color-picker`
Import: `import { UiColorPicker, UiColorPickerPanel, UiColorControl } from './ui/color-picker';`
Selector: `<button[uiColorPicker]>`
Docs: /components/color-picker

## When to use
- A color that belongs to something: an agent, a project, a label, a calendar.
- Brand or theme settings where any color goes, with a few named presets.
- The panel: the same card inside a form or settings page, without the button.

## When not to use
- A handful of fixed colors: a row of swatches or Toggle Group.
- A color that stands for a status or a kind: use Select or Segmented Control.
- Other small floating forms: use Popover.

## Usage

```ts
import { Component, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { ColorPreset, UiColorPicker } from './ui/color-picker';

@Component({
  selector: 'app-agent-color',
  imports: [UiColorPicker, FormField],
  template: `
    <span>Support triage</span>
    <button uiColorPicker label="Agent color" align="end" [presets]="presets" [formField]="f.color" (openChange)="!$event && save()"></button>
  `,
})
export class AgentColor {
  protected readonly presets: ColorPreset[] = [
    { value: '#2f7bf6', label: 'Harbor' },
    { value: '#12a594', label: 'Lagoon' },
    { value: '#e0a106', label: 'Saffron' },
    { value: '#8e4ec6', label: 'Iris' },
  ];
  private readonly model = signal({ color: '#8e4ec6' });
  protected readonly f = form(this.model);

  protected save() {
    console.log('Saved', this.model().color);
  }
}
```

## Rules
- Put uiColorPicker on your own <button>; leave its content empty, the picker draws it.
- Bind [formField], formControl, ngModel or [(value)]; the value is a lowercase hex string.
- With [formField], don't set name or disabled as attributes: the schema sets them.
- valueChange fires on every drag step; save on (openChange) false.
- Name ui-color-picker-panel with aria-label.
- Don't wrap the picker button in a <label>: the label text would replace the hex in its name.
- Needs overlay.ts next to color-picker.ts (the CLI adds it): the placement, Escape and outside-press layer shared by the floating components.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `value` | `string (model)` | '#2f7bf6' | Lowercase #rrggbb, or #rrggbbaa with alpha below 100%. Reads #rgb, uppercase and rgb(). [(value)] or a form binding. |
| `open (UiColorPicker)` | `boolean (model)` | false | [(open)]. False on the button, a press outside, Escape or Tab out. True from the start opens without moving focus. |
| `label (UiColorPicker)` | `string` | 'Color' | Names the button ("Agent color: #8E4EC6") and the card. |
| `presets` | `(string \| { value: string; label: string })[]` | [] | Round swatches; label is spoken and the tooltip, a plain string reads as its hex. |
| `alpha` | `boolean` | false | Opacity slider and percentage; without it, incoming opacity is dropped. |
| `showValue (UiColorPicker)` | `boolean` | true | Hex next to the swatch; off gives a square swatch-only button. |
| `size (UiColorPicker)` | `'sm' \| 'md'` | 'md' | 24/28px; Classic 28/32; touch 32/36, Classic 36/40. |
| `side (UiColorPicker)` | `'bottom' \| 'top'` | 'bottom' | Preferred side; flips when the other has more room. |
| `align (UiColorPicker)` | `'start' \| 'end'` | 'start' | Edges that line up (logical); switches when it would overflow. |
| `name (UiColorPicker)` | `string` | none | Submits the hex through a hidden input; native form reset restores the first color. |
| `aria-label (UiColorPicker)` | `string` | none | Replaces the spoken name (label + hex) on the button; the card keeps label. |
| `disabled` | `boolean` | false | Dimmed and closed. With [formField] it comes from the schema. |
| `readonly` | `boolean` | false | Shows the color without letting it change: the button never opens; the panel stays readable (sliders, hex and swatches are read-only) but takes no input. Signal forms set it from the schema. |
| `labels` | `Partial<ColorPickerLabels>` | English | Spoken words: area, areaValue, hue, hueValue, hueNames, opacity, opacityValue, hex, presets. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `valueChange` | `string` | Every change, while dragging too. |
| `openChange (UiColorPicker)` | `boolean` | Every change of open; false is the moment to save. |

## ColorPickerLabels

| Field | Type | Description |
| --- | --- | --- |
| `area` | `string` | Area name: "Saturation and brightness". |
| `areaValue` | `string` | Area value text with {s} and {v}. |
| `hue` | `string` | Hue slider name. |
| `hueValue` | `string` | Hue value text with {h} and {name}. |
| `hueNames` | `readonly string[]` | Nine names: red, orange, yellow, green, cyan, blue, purple, pink, red. |
| `opacity` | `string` | Opacity slider name. |
| `opacityValue` | `string` | Opacity value text with {a}. |
| `hex` | `string` | Hex field name. |
| `presets` | `string` | Preset group name. |

## ColorHsva

| Field | Type | Description |
| --- | --- | --- |
| `h` | `number` | Hue, 0 to 360. |
| `s` | `number` | Saturation, 0 to 100. |
| `v` | `number` | Brightness, 0 to 100. |
| `a` | `number` | Opacity, 0 to 100. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-color-picker-width` | `calc(256px + 8px * var(--ui-look-tray))` | Card and panel width. |
| `--ui-color-picker-area-height` | `148px; Classic 152px; touch 168px` | Saturation and brightness area. |
| `--ui-color-picker-swatch` | `20px; Classic 22px; touch 28px` | Preset size. |
| `--ui-color-picker-thumb` | `12px; touch 16px` | Area thumb. |

## Keyboard

| Keys | Action |
| --- | --- |
| Enter / Space / ArrowDown | Button: opens, focus to the area; Enter or Space again closes. |
| ArrowLeft / ArrowRight | Area: saturation ±1. Hue, opacity: ±1. |
| ArrowUp / ArrowDown | Area: brightness ±1. Hue, opacity: ±1. |
| Shift + arrows | Steps of 10. |
| PageUp / PageDown | Brightness, hue or opacity ±10. |
| Home / End | Area: saturation 0 / 100. Hue 0 / 360. Opacity 0 / 100. |
| Enter (hex field) | Applies #rgb too; unreadable text sets aria-invalid. |
| Arrows, Home / End (presets) | Move and select, wrapping. |
| Escape | Closes; focus back on the button. |
| Tab | Area, hue, opacity, hex, presets; tabbing out closes. |

## Accessibility
- Button named by label and hex, read once; aria-haspopup=dialog, aria-expanded, aria-controls while open.
- Card: non-modal role=dialog named by the label. Focus moves in only on a user open.
- Area: one role=slider for saturation, value text with brightness. Sliders are dir=ltr.
- Hue value text names the color ("272°, purple").
- Presets: radiogroup with roving tabindex, named by their labels.
- Forced colors: color surfaces keep their colors, edges stay, the selected preset gets an outline.
