# Segmented Control

Two to six options, one picked, with an indicator that glides to the choice, its leading edge a little ahead, and can be dragged along the row. A tray, chips or an underline; icons, counts and badges; a radiogroup or a tablist that works with every kind of Angular form.

Add: `npx ochreui@latest add segmented-control`
Import: `import { UiSegmentedControl, UiSegment, UiSegmentCount } from './ui/segmented-control';`
Selector: `<ui-segmented-control>`
Docs: /components/segmented-control

## When to use
- Switching between a few views of the same content: list/board, ranges, page sections.
- A small choice that applies at once, with every option in sight.

## When not to use
- More than six options or long labels: use Select or a menu.
- A choice that counts only when a form is saved: use radio buttons.
- One thing on or off: use Switch.

## Usage

```ts
import { Component, signal } from '@angular/core';
import { UiSegment, UiSegmentCount, UiSegmentedControl } from './ui/segmented-control';

@Component({
  selector: 'app-agent-sections',
  imports: [UiSegmentedControl, UiSegment, UiSegmentCount],
  template: `
    <ui-segmented-control aria-label="Agent sections" kind="tabs" [(value)]="section">
      <button uiSegment value="overview" id="tab-overview" aria-controls="panel-overview">Overview</button>
      <button uiSegment value="runs" id="tab-runs" aria-controls="panel-runs">Runs</button>
      <button uiSegment value="alerts" id="tab-alerts" aria-controls="panel-alerts">Alerts <span uiSegmentCount>3</span></button>
    </ui-segmented-control>
    <section id="panel-overview" role="tabpanel" aria-labelledby="tab-overview" [hidden]="section() !== 'overview'">…</section>
    <section id="panel-runs" role="tabpanel" aria-labelledby="tab-runs" [hidden]="section() !== 'runs'">…</section>
    <section id="panel-alerts" role="tabpanel" aria-labelledby="tab-alerts" [hidden]="section() !== 'alerts'">…</section>
  `,
})
export class AgentSections {
  protected readonly section = signal<string | null>('overview');
}
```

## Rules
- Put uiSegment on your own <button> elements inside ui-segmented-control; give each a value.
- Name the group with aria-label or aria-labelledby; icon-only options need aria-label.
- Bind [(value)], [formField], formControl, formControlName or ngModel.
- With [formField], don't set disabled or name: the form sets them.
- With kind="tabs", add aria-controls to each option and role="tabpanel" panels.
- valueChange fires once per choice (on release after a drag); value is null until someone picks.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `value` | `T \| null (model)` | null | Picked value; null until chosen (first enabled option takes Tab). |
| `variant` | `'tray' \| 'buttons' \| 'underline' \| 'ghost'` | 'tray' | Track with a pill; chips with a sliding fill; tabs with a sliding line; ghost: chips without edges, counts in plain muted text, for toolbars. |
| `iconOnly` | `boolean` | false | Every option is only an icon with an aria-label: squares, 28px at md. |
| `size` | `'sm' \| 'md' \| 'lg'` | 'md' | 24/28/32px; Classic 26/30/36; options ≥ 40px on touch. |
| `fullWidth` | `boolean` | false | Fills the container with equal options. |
| `kind` | `'radio' \| 'tabs'` | 'radio' | radiogroup, or tablist (aria-controls on each option). |
| `disabled` | `boolean` | false | Disables every option; forms set it. |
| `name` | `string` | none | Hidden input for native submission; a native form reset restores the first value. Signal forms set it. |
| `value (UiSegment)` | `T` | required | The value this option picks. |
| `disabled (UiSegment)` | `boolean` | false | Skipped by arrows and drag; still shows as picked if it holds the value. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `valueChange` | `T \| null` | Once per choice: click/tap, arrow key, release after a drag, or a native reset with name. Not on writes from code or forms. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-segmented-track` | `ink at 6%` | Tray track. |
| `--ui-segmented-pill` | `light-dark(var(--ui-bg-surface), var(--ui-bg-muted))` | Tray pill, lighter than the track in dark. |
| `--ui-segmented-fill` | `ink at 8% (ghost 5%)` | buttons and ghost indicator. |
| `--ui-segmented-line` | `var(--ui-text)` | underline indicator. |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | Into the picked option, then out: one stop. |
| ← / → | Previous/next option, focused and picked, wrapping; mirrored in RTL. |
| ↑ / ↓ | Same as ← / →; not with kind="tabs". |
| Home / End | First / last option. |
| Enter / Space | Picks the focused option. |

## Accessibility
- radiogroup + radio with aria-checked, or tablist + tab with aria-selected; indicator aria-hidden.
- Counts and badges are part of the option name; dev warning when the group or an icon-only option has no name.
- Roving tabindex; disabled options skipped; disabled control sets aria-disabled.
- Inactive labels and icons ≥ 4.5:1; picked label in full ink.
- Forced colors: picked option in Highlight; focus outline kept.
