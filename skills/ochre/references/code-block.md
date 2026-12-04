# Code Block

Code to read and copy: a header with the file name or language and a copy button, optional line numbers, highlighted lines, long lines that scroll inside, and a small built-in colorizer for TypeScript, JSON, shell and Python.

Add: `npx ochreui@latest add code-block`
Import: `import { UiCodeBlock } from './ui/code-block';`
Selector: `<ui-code-block>`
Docs: /components/code-block

## When to use
- Code someone will copy: an install command, a config file, an API call, a snippet an agent wrote.
- Tool inputs and outputs, logs or JSON payloads that must keep their exact spacing.
- Pointing at a few lines: highlightLines plus lineNumbers.

## When not to use
- One name or value in a sentence: inline <code>, or Kbd for shortcuts.
- A secret copied once (an API key): a read-only Text Field with copyable.
- Comparing two versions: a diff view.
- A whole tool call with arguments and result: a tool call card.

## Usage

```ts
import { Component } from '@angular/core';
import { UiCodeBlock } from './ui/code-block';

const JOB = `import { defineJob } from "./jobs";

export const nightlyReport = defineJob({
  name: "Nightly usage report",
  schedule: "0 3 * * *",
  channels: ["#ops", "#finance"],
  // Retry before paging anyone
  retry: { attempts: 3, backoff: "exp" },
  notifyOnFailure: true,
});
`;

@Component({
  selector: 'app-job-source',
  imports: [UiCodeBlock],
  template: `
    <ui-code-block language="ts" filename="jobs/nightly-report.ts" lineNumbers [highlightLines]="[8, 9]" [code]="job" />
  `,
})
export class JobSource {
  protected readonly job = JOB;
}
```

## Rules
- Pass the code as a string in code, not as content; copy() copies it verbatim.
- Set filename or language so the block and its scroll region have a name.
- Highlighted lines are counted from 1.
- class and style on <ui-code-block> land on the block.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `code` | `string` | required | The code, copied verbatim; one trailing newline is not drawn. |
| `language` | `CodeBlockLanguage` |  | ts/tsx/js/jsx, json, bash/sh/zsh, python are colored; others plain. Named in the header without a filename. |
| `filename` | `string` |  | Header text instead of the language; ellipsis plus tooltip when long. |
| `lineNumbers` | `boolean` | false | Sticky, unselectable, aria-hidden line numbers. |
| `highlightLines` | `readonly number[]` | [] | Lines to mark, from 1: tint plus a 2px start edge. Out-of-range ignored. |
| `wrap` | `boolean` | false | Wrap long lines instead of scrolling sideways. |
| `maxHeight` | `number \| string \| null` | null | Scroll inside past this height. Number = px, or any CSS length. |
| `copyable` | `boolean` | true | The copy button. No button, filename or language: no header. |
| `labels` | `Partial<CodeBlockLabels>` | {} | copy, copied, code, copyFailed. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `copied` | `string` | After a successful clipboard write, with the code. |

## CodeBlockLabels

`type CodeBlockLabels = { copy: string; copied: string; code: string; copyFailed: string }`

## CodeBlockLanguage

`type CodeBlockLanguage = ts | tsx | js | jsx | json | bash | sh | shell | zsh | python | py | (string & {})`

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-code-block-radius` | `calc(var(--ui-radius-md) + 2px); 12px in Classic` | Outer corners. |
| `--ui-code-block-bg` | `var(--ui-bg-surface); var(--ui-bg-subtle) in Classic` | The block behind the header. |
| `--ui-code-block-well` | `var(--ui-bg-surface)` | Behind the code. |
| `--ui-code-block-mark` | `color-mix(in srgb, var(--ui-info) 8%, transparent)` | Highlighted line tint. |
| `--ui-code-block-mark-edge` | `color-mix(in srgb, var(--ui-info) 55%, var(--ui-code-block-well))` | 2px start edge of highlighted lines. |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | Copy button, then the code region only while it scrolls. |
| Enter / Space | Copy (on the button). |
| Arrow keys | Scroll the focused code (native). |

## Accessibility
- figure named by the file name or language only (aria-labelledby); pre > code inside.
- Button label Copy code -> Copied, plus a polite role=status; on clipboard failure the code is selected and copyFailed is announced.
- The scroller is role=region, tabindex=0 and named "<name>, Code" only while it overflows.
- Line numbers aria-hidden and user-select: none; each line ends in a newline so selections keep blank lines.
- Code is always dir=ltr; the name is dir=auto.
- Focus rings on :focus-visible only; 36px touch hit area; forced colors keep edges and mark lines with Mark.
