# Integration Beam

Your product as a dark hub between the tools it connects, joined by curved beams that carry pulses in from the senders and out to the receivers. Hover or focus a tool to bring its beam forward, click or tap it to pause it.

Add: `npx ochreui@latest add integration-beam`
Import: `import { UiIntegrationBeam, UiBeamLogo } from './ui/integration-beam';`
Selector: `<ui-integration-beam>`
Docs: /components/integration-beam

## When to use
- A hero or integrations section showing your product between the tools a team uses.
- A landing page where a calm self-running flow says "we connect to these".

## When not to use
- A real integration settings page: pausing saves nothing.
- More than four tools per side: use a logo grid.

## Usage

```ts
import { Component } from '@angular/core';
import { UiIntegrationBeam } from './ui/integration-beam';

@Component({
  selector: 'app-integrations-section',
  imports: [UiIntegrationBeam],
  template: `
    <section>
      <h2>Fits between the tools you already use</h2>
      <p>Messages, notes and mail come in; deals, tickets and files go out.</p>
      <ui-integration-beam />
    </section>
  `,
  styles: `
    section { max-inline-size: 640px; margin-inline: auto; padding: 48px 0; text-align: center; }
    h2 { margin: 0; font-size: 24px; line-height: 32px; font-weight: 600; letter-spacing: -0.02em; }
    p { margin: 6px 0 40px; color: var(--ui-text-muted); font-size: 15px; line-height: 22px; }
  `,
})
export class IntegrationsSection {}
```

## Rules
- Logos come from <ng-template uiBeamLogo="Name"> with the exact tool or hub name.
- At most four tools per side.
- Pausing is visual only; read [(paused)] if the page needs it.
- Below 460px of its own width the scene stacks vertically.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `left` | `BeamTool[]` | Chatline, Notebook, Mailroom | Senders: left of the hub, above it when stacked. |
| `right` | `BeamTool[]` | Pipeline, Tracker, Vault | Receivers: right of the hub, below it when stacked. |
| `center` | `BeamHub` | { name: 'Relay' } | Your product; neutral four-petal mark without a logo template. |
| `label` | `string \| null` | null | Group name; unset = "{hub} connected to {tools}". |
| `labels` | `Partial<IntegrationBeamLabels>` | {} | Every shown or spoken string; {n} {total} {name} {hub} {tools} are filled in. |
| `paused` | `string[]` | [] | Names of paused tools; two-way [(paused)]. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `pausedChange` | `string[]` | Emitted when a tool is paused or reconnected. |

## BeamTool

`type BeamTool = { name: string }`

## BeamHub

`type BeamHub = { name: string }`

## IntegrationBeamLabels

`type IntegrationBeamLabels = { connected: string; syncing: string; allPaused: string; paused: string; group: string; announcePaused: string; announceConnected: string }`

## Template: uiBeamLogo

Logo of the tool or hub whose name matches. Tools 28x28, hub 36x36 in currentColor (light on the dark hub). Unmatched names: built-in mark for the sample tools, else the initial. Context: `none`.

```html
<ng-template uiBeamLogo="Relay">
  <svg viewBox="0 0 36 36" fill="currentColor">…</svg>
</ng-template>
```

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-integration-beam-line` | `light-dark(color-mix(in srgb, var(--ui-text) 12%, transparent), color-mix(in srgb, var(--ui-text) 7%, transparent))` | Resting beam colour. |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | Next tool, senders first; its beam comes forward and its name shows. |
| Enter / Space | Pauses or reconnects the focused tool. |

## Accessibility
- role=group named after the hub and tools.
- Each tool is a button named by the tool with aria-pressed (true = connected).
- Toggles announced politely: "{name} paused. N of M connected."
- The status chip is visual only (no role=status); only real changes reach the one polite live region.
- Beams, pulses, glows, logos and name labels are aria-hidden.
- Forced colors: tiles, hub, chip and labels get a CanvasText edge; paused tiles dashed.
