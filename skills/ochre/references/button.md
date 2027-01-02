# Button

Primary, secondary, ghost and destructive buttons with icons, three sizes, a shimmering loading state that stays focusable, and a width that glides when the label changes.

Add: `npx ochreui@latest add button`
Import: `import { UiButton, UiButtonIcon } from './ui/button';`
Selector: `<button[uiButton]>`
Docs: /components/button

## When to use
- Any action someone starts: submit a form, send a message, open a dialog.
- Actions that take a moment: loading keeps the label in place, dimmed, while they run.

## When not to use
- Going to another page: use a link.
- Switching between views: use a segmented control or tabs.

## Usage

```ts
import { Component, output, signal } from '@angular/core';
import { UiButton } from './ui/button';

@Component({
  selector: 'app-publish-footer',
  imports: [UiButton],
  template: `
    <footer class="actions">
      <button type="button" uiButton variant="ghost" (click)="cancel.emit()">Cancel</button>
      <button type="button" uiButton [loading]="publishing()" (click)="publish()">Publish</button>
    </footer>
  `,
  styles: `
    .actions { display: flex; justify-content: flex-end; gap: 8px; }
  `,
})
export class PublishFooter {
  cancel = output();
  published = output();
  protected readonly publishing = signal(false);

  protected async publish() {
    this.publishing.set(true);
    await new Promise((done) => setTimeout(done, 1200));
    this.publishing.set(false);
    this.published.emit();
  }
}
```

## Rules
- Use <button uiButton>, never a div; set type="button" outside forms.
- Icons go in <svg uiButtonIcon> (before) or <svg uiButtonIconEnd> (after).
- Announce the end of a loading action in your own aria-live region.
- Use links, not buttons, for navigation.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `variant` | `'primary' \| 'secondary' \| 'ghost' \| 'destructive' \| 'danger-outline' \| 'danger'` | 'primary' | Dark chip, white with a hairline edge, text only, or light red for deleting. danger-outline (red text and a faint red edge) opens a confirmation; danger (solid red) is its last step. |
| `size` | `'sm' \| 'md' \| 'lg'` | 'md' | 24/28/32px (touch 32/34/36); Classic 32/40/48px. |
| `loading` | `boolean` | false | Spinner in place of the leading icon, shimmering label, aria-busy; clicks and submits ignored; stays focusable. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-button-radius` | `6px` | Corners; Classic 10/12/14px. |
| `--ui-button-press` | `0.97` | Scale while held. |

## Keyboard

| Keys | Action |
| --- | --- |
| Enter or Space | Activates the button. |

## Accessibility
- The host is the native <button>: focus, keyboard and forms work natively; disabled leaves the tab order.
- Loading sets aria-busy and aria-disabled, never disabled, so focus stays.
- Icon-only buttons need aria-label; [uiButtonIcon] / [uiButtonIconEnd] icons are aria-hidden.
- Labels ≥ 4.5:1 at rest and hover in light and dark; forced colors keep an outline.
