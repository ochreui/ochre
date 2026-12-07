# Profile Menu

The account card behind the avatar in an app header: who is signed in, the account actions as a keyboard-friendly menu, and an optional profile-setup bar with the next step.

Add: `npx ochreui@latest add profile-menu`
Import: `import { UiProfileMenu, UiProfileMenuItem } from './ui/profile-menu';`
Selector: `<ui-profile-menu>`
Docs: /components/profile-menu

## When to use
- The panel behind the avatar in an app header.
- Nudging people to finish their profile next to their account actions.

## When not to use
- Long menus, submenus or checkable items: use a dropdown menu.
- Onboarding with many explained steps: use a step checklist.

## Usage

```ts
import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { UiAvatar } from './ui/avatar';
import { UiProfileMenu, UiProfileMenuItem } from './ui/profile-menu';

@Component({
  selector: 'app-account-card',
  imports: [UiProfileMenu, UiProfileMenuItem, UiAvatar],
  template: `
    <ui-profile-menu name="Noor Aziz" email="noor.aziz@northwind.dev" [setup]="setup()" (continue)="openProfile()">
      <ui-avatar uiProfileAvatar name="Noor Aziz" src="/avatars/noor.jpg" aria-hidden="true" />
      <button uiProfileMenuItem (click)="router.navigate(['/settings'])">
        <svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="2.5" /><circle cx="12" cy="12" r="6" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3" /></svg>
        <span>Settings</span>
      </button>
      <button uiProfileMenuItem (click)="signOut()">
        <svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9" /></svg>
        <span>Log out</span>
      </button>
    </ui-profile-menu>
  `,
})
export class AccountCard {
  protected readonly router = inject(Router);
  protected readonly setup = signal({ done: 3, total: 5, next: 'Add a profile photo' });

  protected openProfile() {
    this.router.navigate(['/profile']);
  }

  protected signOut() {
    this.router.navigate(['/sign-in']);
  }
}
```

## Rules
- Put uiProfileMenuItem on your own <button> or <a>, with an <svg> icon and a <span> label.
- A trailing <span class="ui-badge"> is info-toned unless it has a tone class.
- Mark the avatar uiProfileAvatar and aria-hidden="true"; do not wrap it in @if.
- In a dropdown: call focusFirst() on open, close on (itemSelect) and Escape, return focus to the trigger.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `name` | `string` | required | Signed-in person; one line, ellipsis. |
| `email` | `string` | none | Under the name; one line, ellipsis. |
| `setup` | `ProfileSetup \| null` | null | Setup progress; null or total 0 hides the block. |
| `labels` | `Partial<ProfileMenuLabels>` | {} | Every visible and spoken string. |
| `disabled (UiProfileMenuItem)` | `boolean` | false | Skipped by arrows and typeahead; aria-disabled on links. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `continue` | `void` | The next-step button was pressed. |
| `itemSelect` | `HTMLElement` | An action was activated, after its own (click). Close a dropdown here. |

## ProfileSetup

| Field | Type | Description |
| --- | --- | --- |
| `done` | `number` | Steps finished; clamped to 0…total. |
| `total` | `number` | All steps; 0 hides the block. |
| `next` | `string?` | The next step, on the button under the bar. Omit it to hide the button. |

## ProfileMenuLabels

| Field | Type | Description |
| --- | --- | --- |
| `menu` | `string` | The menu name (default Account). |
| `setup` | `string` | Setup title and progress bar name (default Profile setup). |
| `next` | `string` | Before the next step (default Next:). |
| `progress` | `(done: number, total: number) => string` | Spoken value of the bar (default "3 of 5 steps done"). |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-profile-menu-width` | `260px (Classic 320px)` | Card width; shrinks with its container. |
| `--ui-profile-menu-avatar` | `32px (Classic 40px)` | Avatar size. |
| `--ui-profile-menu-bg` | `var(--ui-bg-surface)` | Card fill. |
| `--ui-profile-menu-track` | `var(--ui-bg-muted)` | Progress track. |
| `--ui-profile-menu-fill` | `var(--ui-accent)` | Progress fill, ≥ 3:1 on the track. |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | Into the menu on the last-used action; then the next-step button. |
| ↓ / ↑ | Next / previous action, wrapping; disabled skipped. |
| Home / End | First / last action. |
| Letters | Next action whose label starts with them. |
| Enter / Space | Activates the action, links included. |
| Esc | Closes the enclosing dropdown, if it handles it. |

## Accessibility
- Actions are role=menu named Account, one Tab stop, visible focus ring.
- Avatar hidden; name and email are plain text.
- Progressbar in steps with aria-valuetext; visual count aria-hidden.
- Touch: actions and next-step button ≥ 44px.
- Forced colors: card edge, bar track and fill kept.
