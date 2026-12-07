# Team Invite

A looping card illustration: a cursor drags a third avatar into an empty dashed slot next to two linked teammates; the line turns solid and the newcomer comes online.

Add: `npx ochreui@latest add team-invite`
Import: `import { UiTeamInvite } from './ui/team-invite';`
Selector: `<ui-team-invite>`
Docs: /components/team-invite

## When to use
- Feature cards about inviting people, sharing, collaboration or working together live.
- Onboarding steps such as "add your teammates", where a small moving scene helps.

## When not to use
- A real member list or invite status: it is a picture that loops by itself.
- Screens that must stay completely still: lean on reduced motion, or use a static image.

## Usage

```ts
import { Component } from '@angular/core';
import { TeamInviteAvatars, UiTeamInvite } from './ui/team-invite';

@Component({
  selector: 'app-invite-feature',
  imports: [UiTeamInvite],
  template: `
    <article>
      <ui-team-invite [avatars]="team" />
      <h3>Bring your team along</h3>
      <p>Send one link and new people land in the right workspace, ready to go.</p>
    </article>
  `,
  styles: `
    article { max-inline-size: 420px; border-radius: 16px; background: var(--ui-bg-canvas); box-shadow: 0 0 0 1px var(--ui-hairline); overflow: hidden; }
    ui-team-invite { inline-size: 100%; }
    h3 { margin: 0; padding: 0 24px 4px; font-size: 16px; }
    p { margin: 0; padding: 0 24px 24px; color: var(--ui-text-muted); }
  `,
})
export class InviteFeature {
  protected readonly team: TeamInviteAvatars = [{ name: 'Nora' }, { name: 'Emil' }, { name: 'Ada' }];
}
```

## Rules
- Pass exactly three avatars: the two linked teammates, then the one being invited.
- Use square portraits; they are cropped to a circle. Names go only into the screen-reader sentence.
- Size it through the host inline size (at most 560px); the height follows at 3 : 2.
- The loop pauses off-screen and in hidden tabs and restarts from the beginning; reduced motion or --ui-motion-scale: 0 shows the waiting scene, still.
- The scene keeps its physical layout in right-to-left pages.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `avatars` | `TeamInviteAvatars` | required | Exactly three people: the two linked teammates, then the one being invited. |
| `label` | `string \| undefined` | labels.label(names) | The one sentence screen readers hear; an empty string hides the scene from them. |
| `labels` | `Partial<TeamInviteLabels>` | English | The label sentence and the stand-ins for missing names, for translation. |

## TeamInviteAvatar

| Field | Type | Description |
| --- | --- | --- |
| `src` | `string \| undefined` | Square portrait URL cropped to a circle; left out, one of three drawn avatars. |
| `name` | `string \| undefined` | First name, heard in the label only. |

## TeamInviteAvatars

`type TeamInviteAvatars = readonly [TeamInviteAvatar, TeamInviteAvatar, TeamInviteAvatar]`

## TeamInviteLabels

| Field | Type | Description |
| --- | --- | --- |
| `unnamed` | `readonly [string, string, string]` | Stand-ins for missing names, in avatar order. |
| `label` | `(names: readonly [string, string, string]) => string` | Used when label is left out. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-team-invite-surface` | `var(--ui-bg-surface)` | The ring around each avatar. |
| `--ui-team-invite-line` | `light-dark(var(--ui-border), var(--ui-border-strong))` | The links and the dashed slot. |
| `--ui-team-invite-plus` | `var(--ui-text-muted) at 35% (45% dark)` | The + in the empty slot. |
| `--ui-team-invite-dot` | `color-mix(in srgb, var(--ui-hue-green) 55%, var(--ui-green-dark))` | Status dots; the halo is mixed from it. |
| `--ui-team-invite-cursor` | `near-black navy (gray-1000 with a touch of indigo)` | The pointer fill, the same in both themes. |
| `--ui-team-invite-cursor-edge` | `var(--ui-gray-0)` | The pointer outline, white in both themes. |

## Accessibility
- Host role=img with one aria-label naming the three people; every child aria-hidden, portraits alt="" and draggable=false.
- label="" drops the role and hides the scene (aria-hidden) when nearby text says the same.
- Nothing is focusable or interactive; no live region.
- Forced colors: avatars get a CanvasText edge, links and + CanvasText, the dashed line and slot GrayText, dots CanvasText, the cursor CanvasText with a Canvas edge.
