# Spinner

A small turning arc for work that is running now. A faint ring in the text color, any size, inside a button or a status row, announced only when it has a label.

Add: `npx ochreui@latest add spinner`
Import: `import { UiSpinner } from './ui/spinner';`
Selector: `<ui-spinner>`
Docs: /components/spinner

## When to use
- Work running now that finishes by itself: a run, a check, connecting, saving.
- As a button's icon while its action runs.
- As the status icon of a still-running row.

## When not to use
- A whole region waiting for data: use a skeleton.
- An agent thinking or writing: use a thinking state.
- Work whose length is known: show real progress.

## Usage

```ts
import { Component, signal } from '@angular/core';
import { UiSpinner } from './ui/spinner';

@Component({
  selector: 'app-connect-github',
  imports: [UiSpinner],
  template: `
    <button type="button" class="connect" [attr.aria-disabled]="connecting() || null" (click)="connect()">
      @if (connecting()) {
        <ui-spinner />
        Connecting
      } @else {
        Connect GitHub
      }
    </button>

    <p><ui-spinner [size]="12" label="Checking domain" /></p>
  `,
  styles: `
    .connect { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-inline-size: 140px; }
  `,
})
export class ConnectGithub {
  connecting = signal(false);

  async connect() {
    if (this.connecting()) return;
    this.connecting.set(true);
    try {
      await fetch('/api/integrations/github', { method: 'POST' });
    } finally {
      this.connecting.set(false);
    }
  }
}
```

## Rules
- Color it with the CSS color property; it draws in currentColor.
- In a button, swap the icon for the spinner and the text for an -ing verb, use aria-disabled (not disabled) and keep the button's width.
- Only label it when no visible text next to it says what is running.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `size` | `number` | --ui-spinner-size (14px) | Width and height in px; the stroke scales with it. Invalid values fall back to the CSS default. |
| `label` | `string` | none | Makes it role="status" with this name. Without it the spinner is aria-hidden. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-spinner-speed` | `800ms; 750ms with data-ui-look="tray"` | One full turn. Three times slower with reduced motion. |
| `--ui-spinner-size` | `var(--ui-icon-sm) (14px)` | Width and height when size is not set. |
| `color` | `inherited` | The spinner draws in currentColor. |

## Accessibility
- With a label: role="status" and aria-label, so it has a name when browsing.
- A status inserted already filled is not reliably announced: for announcements keep a persistent live region or set aria-busy on the updating area.
- Without a label: aria-hidden, so nearby text carries the meaning.
- Draws in currentColor, so it has the contrast of the surrounding text.
