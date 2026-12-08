# Popover

A small card attached to its trigger: a title, a quiet line and any content, such as a short form. It flips and shortens to stay on screen, closes on a press outside, Escape or Tab, and gives focus back to the trigger.

Add: `npx ochreui@latest add popover`
Import: `import { UiPopover, UiPopoverTrigger, UiPopoverContent } from './ui/popover';`
Selector: `<ui-popover>`
Docs: /components/popover

## When to use
- A short form next to the button that asks for it: a schedule, an invite, a rename.
- A few settings or an explanation that stays close to what it is about.
- The base for your own floating panels (unstyled).

## When not to use
- A list of actions: use Dropdown Menu.
- Picking a value for a form field: use Select.
- Something that needs a decision first: use a dialog.
- A status after an action: use a toast.
- A short label on hover: use Tooltip.

## Usage

```ts
import { Component, signal } from '@angular/core';
import { FormField, email, form, required } from '@angular/forms/signals';
import { UiButton } from './ui/button';
import { UiPopover, UiPopoverTrigger } from './ui/popover';
import { UiInput, UiTextField } from './ui/text-field';

@Component({
  selector: 'app-share-report',
  imports: [UiButton, UiPopover, UiPopoverTrigger, UiTextField, UiInput, FormField],
  template: `
    <span class="anchor">
      <button type="button" uiButton variant="secondary" [uiPopoverTrigger]="share">Share</button>
      <ui-popover #share [(open)]="open" align="end" [width]="300"
        title="Share the report" description="They get an email with a link to this report.">
        <form class="invite" (submit)="send($event)">
          <ui-text-field>
            <input uiInput type="email" aria-label="Email address" placeholder="name@company.com" [formField]="f.email" />
          </ui-text-field>
          <button type="submit" uiButton>Send</button>
        </form>
      </ui-popover>
    </span>
  `,
  styles: `
    .anchor { display: inline-flex; }
    .invite { display: flex; gap: 8px; }
    .invite ui-text-field { flex: 1; }
  `,
})
export class ShareReport {
  protected readonly open = signal(false);
  private readonly model = signal({ email: '' });
  protected readonly f = form(this.model, (p) => {
    required(p.email);
    email(p.email);
  });

  protected send(event: Event) {
    event.preventDefault();
    if (this.f().invalid()) return;
    this.model.set({ email: '' });
    this.open.set(false);
  }
}
```

## Rules
- Write <ui-popover> right after its trigger, inside an inline-flex wrapper, so Tab order and the default anchor work.
- Bind [(open)]; set it false yourself when a form inside is done. Focus returns to the trigger.
- Without a title, give it aria-label or aria-labelledby.
- Use <ng-template uiPopoverContent> for content created only while open.
- Needs overlay.ts next to popover.ts (the CLI adds it): the placement, Escape and outside-press layer shared by the floating components.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `open` | `boolean` | false | Shows it. Two-way [(open)]; turns false by itself when dismissed. |
| `side` | `'bottom' \| 'top' \| 'right' \| 'left'` | 'bottom' | Preferred side; flips to the side with more room. |
| `align` | `'start' \| 'center' \| 'end'` | 'start' | Edges that line up (logical in RTL); switches when it would stick out. |
| `offset` | `number` | 6 | Gap to the anchor in px. |
| `anchor` | `HTMLElement \| ElementRef<HTMLElement> \| null` | null | What it attaches to. Default: the uiPopoverTrigger, else the parent element. |
| `title` | `string` | none | Heading and accessible name (aria-labelledby). |
| `description` | `string` | none | Quiet line under the title (aria-describedby). |
| `width` | `number \| string` | none | Card width (number = px). Default fits the content, never wider than the window. |
| `focusOnOpen` | `boolean` | true | Focuses [autofocus], the first control or the card on open; never when open from the first render. |
| `unstyled` | `boolean` | false | Placement, motion and closing only; your class draws it. |
| `role` | `string` | 'dialog' | Card role; the trigger's aria-haspopup follows it. |
| `id` | `string` | generated | Card id, used by aria-controls. |
| `aria-labelledby` | `string` | none | Your own label when there is no title. |
| `aria-describedby` | `string` | none | Your own descriptions, kept with the description. |
| `uiPopoverTrigger (UiPopoverTrigger)` | `UiPopover` | required | On the button: toggles on click, sets aria-haspopup, aria-expanded and aria-controls. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `openChange` | `boolean` | Every change of open. |
| `dismissed` | `'escape' \| 'outside' \| 'focus-out' \| 'trigger'` | Why it closed by itself, before open turns false. |

## Template: uiPopoverContent

Lazy content: created on open, destroyed on close. Context: `none`.

```html
<ui-popover #pop [(open)]="open" title="Rename agent">
  <ng-template uiPopoverContent>
    <form>…</form>
  </ng-template>
</ui-popover>
```

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-popover-bg` | `var(--ui-bg-overlay)` | Fill. |
| `--ui-popover-fg` | `var(--ui-text)` | Text. |
| `--ui-popover-radius` | `12px (Classic 16px)` | Corners. |
| `--ui-popover-padding` | `14px (Classic 16px)` | Inner space. |
| `--ui-popover-shadow` | `var(--ui-shadow-md)` | Ring and drop shadow. |
| `--ui-popover-width` | `max-content` | Width when the width input is unset. |
| `--ui-popover-drift` | `4px` | Glide distance on enter. |
| `--ui-popover-from` | `0.96` | Starting scale on enter. |

## Keyboard

| Keys | Action |
| --- | --- |
| Enter / Space | On the trigger: opens and focuses the first control; again closes. |
| Tab / Shift+Tab | Through the controls inside; leaving trigger and card closes it. |
| Escape | Closes the innermost popover and returns focus to its trigger. |

## Accessibility
- Non-modal role=dialog named by the title, described by the description.
- Trigger gets aria-haspopup, aria-expanded and aria-controls (while open).
- Focus returns to the trigger on every close while focus was inside, also when a button inside closes it.
- Without title or controls, the card takes focus and its body is the description.
- Description ≥ 4.5:1; forced colors keep a card edge.
