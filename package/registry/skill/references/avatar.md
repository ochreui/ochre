# Avatar

A person's picture or initials on their own soft color, a rounded square for workspaces, an agent's pixel mark, a status dot, and a group that overlaps and ends in +N.

Add: `npx ochreui@latest add avatar`
Import: `import { UiAvatar, UiAvatarGroup, UiAvatarIcon } from './ui/avatar';`
Selector: `<ui-avatar, ui-avatar-group>`
Docs: /components/avatar

## When to use
- A person next to their name: comments, members, assignees, the account menu.
- A workspace, team or org: shape="square".
- An AI agent: kind="agent", rippling while it works.
- Who is involved when space is tight: ui-avatar-group with +N.

## When not to use
- A status with no person: use a badge.
- A tool or app logo in running text: use an inline icon.
- Choosing people: use a tag input or combobox.

## Usage

```ts
import { Component, input } from '@angular/core';
import { UiAvatar, UiAvatarGroup } from './ui/avatar';

export interface Reviewer {
  id: string;
  name: string;
  photo?: string;
  online: boolean;
}

@Component({
  selector: 'app-reviewers',
  imports: [UiAvatar, UiAvatarGroup],
  template: `
    <ui-avatar-group size="24" [max]="4" [attr.aria-label]="reviewers().length + ' reviewers'">
      @for (r of reviewers(); track r.id) {
        <ui-avatar [seed]="r.id" [name]="r.name" [src]="r.photo" [status]="r.online ? 'online' : undefined" />
      }
      <ui-avatar kind="agent" seed="agent_triage" name="Triage bot" />
    </ui-avatar-group>
  `,
})
export class Reviewers {
  reviewers = input.required<Reviewer[]>();
}
```

## Rules
- Agents use kind="agent" with the agent's id as seed, never initials or a robot icon.
- Always pass a stable id as seed.
- Hide avatars that sit next to a visible name (aria-hidden="true").
- Someone invited who has no name yet: <ui-avatar [seed]="id"> with an <svg uiAvatarIcon> envelope inside, instead of initials.
- Avatars must sit in the group's own content (plain wrappers like <a> are fine), not inside another component's template.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `name` | `string` | none | UiAvatar. Initials, spoken name and (without seed) the color. Without it: gray outline, aria-hidden. |
| `src` | `string` | none | UiAvatar. Picture URL; initials show while loading and stay on failure. |
| `size` | `20 \| 22 \| 24 \| 28 \| 32 \| 36 \| 40` | 32 | UiAvatar / UiAvatarGroup. The group's size wins inside a group. |
| `shape` | `'circle' \| 'square'` | circle (square for agents) | UiAvatar. |
| `status` | `'online' \| 'away' \| 'busy'` | none | UiAvatar. Corner dot, appended to the spoken name. |
| `kind` | `'person' \| 'agent'` | 'person' | UiAvatar. agent draws a 3x3 pixel mark; src still wins. |
| `seed` | `string` | name | UiAvatar. Source of color and pattern; pass a stable id. |
| `color` | `string` | --ui-hue-blue | UiAvatar, agent only. Mark color. |
| `working` | `boolean` | false | UiAvatar, agent only. Squares ripple. |
| `bare` | `boolean` | false | UiAvatar, agent only. The mark alone, 16px, without its tile, for tight rows; size then does nothing. Ignored inside a group. |
| `statusLabels` | `Record<AvatarStatus, string>` | online/away/busy | UiAvatar. Spoken status words. |
| `aria-hidden` | `boolean` | false | UiAvatar. Hide it next to a visible name; static or bound with [aria-hidden]. |
| `aria-label` | `string` | none | UiAvatar. Replaces the spoken name and status. |
| `max` | `number` | 4 | UiAvatarGroup. Avatars shown before +N (99+ above 99). |
| `total` | `number` | none | UiAvatarGroup. Full count when only the first few are passed. |
| `moreLabel` | `(n: number) => string` | n more | UiAvatarGroup. Spoken name of the +N chip. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-avatar-ring` | `--ui-bg-surface` | Gap around status dots and grouped avatars; set it to the background they sit on. |
| `--ui-avatar-wave` | `1200ms` | One ripple of a working agent. Still with reduced motion. |

## Accessibility
- With a name: role="img" and aria-label "Name[, status]"; initials, mark and dot are aria-hidden; img alt="".
- Next to a visible name, add aria-hidden="true" or bind [aria-hidden] (not [attr.aria-hidden]).
- ui-avatar-group is role="group"; give it an aria-label with the total. The +N chip reads "N more".
- Initials ≥ 4.5:1 and status dots ≥ 3:1 in light and dark; forced colors keep dot and mark.
