# Agent Team

A looping card illustration: a prompt types itself into a pill, a glow blooms, dashed lines draw down and three agents pop in, each with a status dot, a role and up to two tool discs.

Add: `npx ochreui@latest add agent-team`
Import: `import { UiAgentTeam } from './ui/agent-team';`
Selector: `<ui-agent-team>`
Docs: /components/agent-team

## When to use
- AI and automation products where one request staffs several agents or roles.
- Feature cards and landing sections about delegation, teams or work across several tools.

## When not to use
- Real org charts or live agent status: it is a picture that loops by itself.
- More or fewer than three agents: the layout is drawn for exactly three.

## Usage

```ts
import { Component } from '@angular/core';
import { AgentTeamMembers, UiAgentTeam } from './ui/agent-team';

@Component({
  selector: 'app-agents-feature',
  imports: [UiAgentTeam],
  template: `
    <article>
      <ui-agent-team prompt="Set up a crew to clear my support queue" [members]="team" />
      <h3>One request, a whole team</h3>
      <p>Describe the job once. Three agents pick it up, each with its own role and the tools it needs.</p>
    </article>
  `,
  styles: `
    article { max-inline-size: 560px; border-radius: 16px; background: var(--ui-bg-canvas); box-shadow: 0 0 0 1px var(--ui-hairline); overflow: hidden; }
    ui-agent-team { inline-size: 100%; }
    h3 { margin: 0; padding: 0 24px 4px; font-size: 16px; }
    p { margin: 0; padding: 0 24px 24px; color: var(--ui-text-muted); }
  `,
})
export class AgentsFeature {
  protected readonly team: AgentTeamMembers = [
    { role: 'Billing Analyst', tools: ['docs', 'search'] },
    { role: 'Refund Specialist', tools: ['crm', 'chat'] },
    { role: 'Account Lead', tools: ['mail', 'calendar'] },
  ];
}
```

## Rules
- Pass exactly three members; tools beyond two are ignored.
- Keep the prompt to about 40 characters and roles to about 18.
- Size it through the host's inline size (at most 560px); the height follows at 3 : 2.
- The loop pauses off-screen and in hidden tabs and restarts from the beginning; reduced motion or --ui-motion-scale: 0 shows the finished scene, still.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `members` | `AgentTeamMembers` | required | Exactly three agents, inline start to end. |
| `prompt` | `string \| undefined` | labels.prompt | The request that types itself, about 40 characters; longer ones are clipped at the button and type for longer. |
| `label` | `string \| undefined` | labels.label(prompt, roles) | The one sentence screen readers hear; an empty string hides the scene from them. |
| `labels` | `Partial<AgentTeamLabels>` | English | The default prompt and the label sentence, for translation. |

## AgentTeamMember

| Field | Type | Description |
| --- | --- | --- |
| `role` | `string` | The role in the chip, one line; long roles end in an ellipsis. |
| `avatar` | `string \| undefined` | Image URL cropped to a circle; left out, one of three drawn avatars. |
| `tools` | `readonly AgentTeamTool[] \| undefined` | Up to two tool glyphs, drawn as overlapping discs. |

## AgentTeamMembers

`type AgentTeamMembers = readonly [AgentTeamMember, AgentTeamMember, AgentTeamMember]`

## AgentTeamTool

`type AgentTeamTool = 'mail' | 'chat' | 'crm' | 'calendar' | 'search' | 'docs'`

## AgentTeamLabels

| Field | Type | Description |
| --- | --- | --- |
| `prompt` | `string` | Used when prompt is left out. |
| `label` | `(prompt: string, roles: readonly string[]) => string` | Used when label is left out. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-agent-team-surface` | `var(--ui-bg-surface)` | Pill, avatar ring and chip fill. |
| `--ui-agent-team-ink` | `var(--ui-text)` | Prompt and role text. |
| `--ui-agent-team-line` | `light-dark(var(--ui-border), var(--ui-border-strong))` | Dashed lines. |
| `--ui-agent-team-accent` | `var(--ui-accent)` | Send button. |
| `--ui-agent-team-dot` | `var(--ui-hue-green)` | Status dots; the halo is mixed from it. |
| `--ui-agent-team-glow-a` | `pink, 26% (14% dark)` | Glow at the inline start. |
| `--ui-agent-team-glow-b` | `violet, 26% (14% dark)` | Glow at the inline end. |
| `--ui-agent-team-tool-bg` | `var(--ui-gray-0)` | Tool discs, white in both themes. |

## Accessibility
- Host role=img with one aria-label holding the prompt and the three roles; every child aria-hidden, photos alt="".
- label="" drops the role and hides the scene (aria-hidden) when nearby text says the same.
- No live region: typing is never announced. Nothing is focusable.
- Forced colors: pill, avatars and chips get a CanvasText edge, the send button ButtonText, dots CanvasText, lines GrayText.
