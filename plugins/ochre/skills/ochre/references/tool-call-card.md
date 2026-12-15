# Tool Call Card

One line per agent tool call, with a live timer and its status, that folds open to the highlighted arguments and result with copy buttons, Retry on errors, and a group that sums up the turn.

Add: `npx ochreui@latest add tool-call-card`
Import: `import { UiToolCallCard, UiToolCallIcon, UiToolCallGroup } from './ui/tool-call-card';`
Selector: `<ui-tool-call-card, ui-tool-call-group>`
Docs: /components/tool-call-card

## When to use
- Tool and function calls in an agent chat or run log.
- Several calls in one turn: wrap them in ui-tool-call-group.
- Developer views where people copy the exact arguments or result.

## When not to use
- Reasoning without tool calls: use a thinking state.
- End users who never need JSON: one status line, details in a log.
- Megabyte payloads: trim or paginate first.

## Usage

```ts
import { Component, input, output } from '@angular/core';
import { ToolCallIcon, ToolCallStatus, UiToolCallCard, UiToolCallGroup } from './ui/tool-call-card';

export interface ToolCall {
  id: string;
  name: string;
  icon: ToolCallIcon;
  summary: string;
  status: ToolCallStatus;
  args: unknown;
  result?: unknown;
  error?: string;
  startedAt?: number;
  durationMs?: number;
}

@Component({
  selector: 'app-agent-turn',
  imports: [UiToolCallCard, UiToolCallGroup],
  template: `
    <ui-tool-call-group>
      @for (call of calls(); track call.id) {
        <ui-tool-call-card
          [name]="call.name"
          [icon]="call.icon"
          [summary]="call.summary"
          [status]="call.status"
          [args]="call.args"
          [result]="call.result"
          [error]="call.error"
          [startedAt]="call.startedAt"
          [duration]="call.durationMs"
          retryable
          (retry)="rerun.emit(call.id)"
        />
      }
    </ui-tool-call-group>
  `,
})
export class AgentTurn {
  readonly calls = input.required<ToolCall[]>();
  readonly rerun = output<string>();
}
```

## Rules
- Keep cards as direct children of ui-tool-call-group; it reads their status, icon and time.
- Set status back to running on retry; the card closes again if it opened itself.
- Summaries: present progressive while running, past tense when done.
- Redact secrets from args and result.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `name` | `string` | required | Tool name, monospace. |
| `status` | `'running' \| 'success' \| 'error'` | 'running' | Spinner + live timer, check + duration, or Failed. |
| `summary` | `string` | none | Short line after the name; truncates. |
| `icon` | `ToolCallIcon` | 'wrench' | Built-in name (wrench, search, file, database, globe, terminal, code, mail, calendar, chart, cloud, user) or 24x24 path data. The group tiles show it too. |
| `args` | `unknown` | none | Arguments; objects and JSON strings are pretty-printed and highlighted. Hidden when undefined. |
| `result` | `unknown` | none | Result, like args; other strings are plain text. Running without it shows Waiting for result… |
| `error` | `string` | none | Message shown when status is error. |
| `startedAt` | `number` | none | Start time (ms epoch) for the live timer. |
| `duration` | `number` | measured | Final duration in ms. |
| `open` | `boolean (model)` | false | Body open; [(open)]. |
| `openOnError` | `boolean` | true | Opens on error, closes on rerun, unless toggled by hand. |
| `retryable` | `boolean` | false | Shows Retry next to the error. |
| `maxCodeHeight` | `number` | 220 | Cap in px before fade + Show all. |
| `labels` | `Partial<ToolCallLabels>` | English | Every visible and spoken string, and the duration format. |
| `ui-tool-call-group · label` | `string` | Used N tools | Group header once nothing runs. |
| `ui-tool-call-group · duration` | `number` | sum of cards | Total ms; default adds the cards up, failed attempts included. |
| `ui-tool-call-group · open` | `boolean (model)` | false | List open; [(open)]. |
| `ui-tool-call-group · labels` | `Partial<ToolCallGroupLabels>` | English | running, used(n), failed(n), duration(ms). |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `retry` | `void` | Retry pressed. Set status back to running and rerun. |

## ToolCallLabels

| Field | Type | Description |
| --- | --- | --- |
| `arguments` | `string` | Arguments |
| `result` | `string` | Result |
| `copyArguments` | `string` | Copy arguments |
| `copyResult` | `string` | Copy result |
| `copied` | `string` | Copied |
| `showAll` | `string` | Show all |
| `showLess` | `string` | Show less |
| `waiting` | `string` | Waiting for result… |
| `failed` | `string` | Failed |
| `retry` | `string` | Retry |
| `running` | `string` | Status word read and announced while running. |
| `finished` | `string` | Status word once it succeeded. |
| `failedAnnouncement` | `string` | Announced after the name on failure. |
| `duration` | `(ms: number) => string` | 1.5s; 1m 05s past a minute. |

## ToolCallGroupLabels

| Field | Type | Description |
| --- | --- | --- |
| `running` | `string` | Using tools… |
| `used` | `(count: number) => string` | Used N tools |
| `failed` | `(count: number) => string` | N failed |
| `duration` | `(ms: number) => string` | Total time format. |

## UiToolCallIcon

| Field | Type | Description |
| --- | --- | --- |
| `[uiToolCallIcon]` | `directive` | Your own mark in place of the icon, such as a brand logo: <svg uiToolCallIcon viewBox="0 0 24 24"> inside the card. Sized 16px, hidden from screen readers. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-tool-call-radius` | `calc(10px + 2px * var(--ui-look-tray))` | Card corners. |
| `--ui-tool-call-code-string` | `darkened --ui-hue-cyan (Classic --ui-hue-teal)` | JSON strings; 4.5:1 on the well. |
| `--ui-tool-call-code-number` | `darkened --ui-hue-amber` | JSON numbers and literals. |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | Headers, Retry, copy buttons, Show all; closed bodies skipped. |
| Enter / Space | Toggles the focused card or group. |

## Accessibility
- Headers are buttons with aria-expanded/aria-controls; closed bodies are inert.
- Header name includes a status word; status never rests on colour.
- Polite live regions announce status changes and the group summary, not the first render.
- Copy buttons named Copy arguments/result, Copied for 1.4s; Show all has aria-expanded.
- Text and JSON colours ≥ 4.5:1; focus ring drawn whole; forced-colors borders.
