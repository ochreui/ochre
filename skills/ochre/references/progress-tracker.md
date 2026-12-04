# Progress Tracker

An onboarding checklist card with a title, a done/total count and a thin progress bar. Ticking a step pops its dot, draws the tick, strikes the label and fills the bar; auto play can run the list by itself.

Add: `npx ochreui@latest add progress-tracker`
Import: `import { UiProgressTracker, UiProgressStepIcon } from './ui/progress-tracker';`
Selector: `<ui-progress-tracker>`
Docs: /components/progress-tracker

## When to use
- Onboarding checklists for someone's first steps.
- Short task lists where finishing one should feel rewarding.

## When not to use
- More than about eight steps: the card gets hard to scan.
- Long step names: each step is one line with an ellipsis.
- Steps that must happen in order: use a stepper.

## Usage

```ts
import { Component, signal } from '@angular/core';
import { ProgressStep, ProgressStepToggle, UiProgressTracker } from './ui/progress-tracker';

@Component({
  selector: 'app-onboarding',
  imports: [UiProgressTracker],
  template: `
    <ui-progress-tracker title="Set up your workspace" [(steps)]="steps" (stepToggle)="save($event)" />
  `,
})
export class Onboarding {
  protected readonly steps = signal<ProgressStep[]>([
    { id: 'repo', label: 'Connect a repository' },
    { id: 'alerts', label: 'Turn on build alerts' },
    { id: 'project', label: 'Create a first project', done: true },
  ]);

  protected save({ step, done }: ProgressStepToggle) {
    fetch(`/api/onboarding/${step.id}`, { method: 'PUT', body: JSON.stringify({ done }) });
  }
}
```

## Rules
- Give every step a unique id and a non-empty label.
- Bind [(steps)] to a signal to keep the state; with one-way [steps] the card keeps its own copy.
- Use autoPlay only for decorative or marketing cards, not for real task lists.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `steps` | `ProgressStep[]` | required | The steps, in order. Two-way with [(steps)]; each toggle writes a new array with a new object for that step. |
| `title` | `string` | 'Getting started' | The heading above the bar. |
| `level` | `number` | 3 | The title's heading level. |
| `autoPlay` | `boolean` | false | Ticks open steps one by one, holds two intervals, resets to the starting state. Waits while off-screen or in a hidden tab. A click, key or focus inside stops it for good. |
| `interval` | `number` | 2200 | Milliseconds between automatic ticks. |
| `labels` | `Partial<ProgressTrackerLabels>` | English | The bar's spoken name (progress) and value (valueText, with {done} and {total}). |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `stepsChange` | `ProgressStep[]` | Every change, from a person or auto play. The other half of [(steps)]. |
| `stepToggle` | `ProgressStepToggle` | { step, done } after someone ticks or unticks a step. Not emitted by auto play. |

## ProgressStep

| Field | Type | Description |
| --- | --- | --- |
| `id` | `string` | Unique; keeps the row in place when the array is replaced. |
| `label` | `string` | One line, cut off with an ellipsis. The checkbox's name. |
| `done` | `boolean?` | Ticked. |

## ProgressStepToggle

| Field | Type | Description |
| --- | --- | --- |
| `step` | `ProgressStep` | The step as it now is. |
| `done` | `boolean` | Its new state. |

## ProgressTrackerLabels

| Field | Type | Description |
| --- | --- | --- |
| `progress` | `string` | The bar's spoken name. Default 'Progress'. |
| `valueText` | `string` | The bar's spoken value. Default '{done} of {total} done'. |

## Template: uiProgressStepIcon

An icon between the dot and the label, 18px square. Context: `ProgressStep`.

```html
<ui-progress-tracker [(steps)]="steps">
  <ng-template uiProgressStepIcon let-step>
    <img [src]="'/icons/' + step.id + '.svg'" alt="" />
  </ng-template>
</ui-progress-tracker>
```

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-progress-tracker-fill` | `blue (var(--ui-hue-blue), sky in dark); var(--ui-bg-neutral-solid) in Classic` | Bar fill and done dots. |
| `--ui-progress-tracker-tick` | `var(--ui-bg-knob); var(--ui-text-on-neutral) in Classic` | The tick on a done dot. |
| `--ui-progress-tracker-track` | `color-mix(in srgb, var(--ui-text) 6.5%, var(--ui-bg-surface)); 8% text in dark mode, 11% in dark Classic` | The bar's groove. |
| `--ui-progress-tracker-ring` | `var(--ui-border-strong); var(--ui-border-input) in Classic` | An open dot's edge. |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | Next step; every step is a stop. |
| Space / Enter | Ticks or unticks the focused step. |

## Accessibility
- Each step is a button with role=checkbox and aria-checked, named by its label.
- The bar is a progressbar named 'Progress' with aria-valuetext '2 of 5 done'; the visible count is aria-hidden, so the title is read once.
- Any pointer press, key press or focus inside stops auto play for good.
- Forced colors: dots, ticks, bar and strike stay visible in system colours; done labels use GrayText.
