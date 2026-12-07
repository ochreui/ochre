# Text Reveal

Text that arrives one word or letter at a time as it scrolls into view, each piece fading in out of a soft blur while rising into place. Put it on your own heading or paragraph.

Add: `npx ochreui@latest add text-reveal`
Import: `import { UiTextReveal } from './ui/text-reveal';`
Selector: `<[uiTextReveal]>`
Docs: /components/text-reveal

## When to use
- Headlines and short intros on landing pages that should arrive as the reader scrolls.
- One sentence to be read in order: a promise, a mission line, a quote.

## When not to use
- Long paragraphs or anything people must read at once.
- Text that changes often, like live numbers: the reveal only plays on entering the view.

## Usage

```ts
import { Component } from '@angular/core';
import { UiTextReveal } from './ui/text-reveal';

@Component({
  selector: 'app-pricing-intro',
  imports: [UiTextReveal],
  template: `
    <h2 uiTextReveal text="One plan, every agent included."></h2>
    <p uiTextReveal [delay]="260" [stagger]="22"
      text="Pay for the runs you make, not the seats you fill. Cancel whenever you like."></p>
  `,
})
export class PricingIntro {}
```

## Rules
- Leave the element empty; the text goes in the text input.
- Exported as uiTextReveal: #r="uiTextReveal" then (click)="r.replay()" to play it again.
- Starts on the first visible pixel and waits while the tab is hidden.
- Keep it to headlines and one or two sentences; by="char" only for short display text.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `text` | `string` | required | The text to reveal; runs of whitespace collapse to one space. |
| `by` | `'word' \| 'char'` | 'word' | Reveal word by word, or letter by letter (letters of a word never wrap apart). |
| `stagger` | `number` | 40 | Milliseconds between two pieces. |
| `delay` | `number` | 0 | Milliseconds before the first piece. |
| `duration` | `number` | 700 | Milliseconds each piece takes to arrive. |
| `once` | `boolean` | true | Reveal only the first time; false hides it again once out of view and replays on return. |

## TextRevealBy

`type TextRevealBy = 'word' | 'char'`

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-text-reveal-rise` | `0.35em` | How far below its place each piece starts. |
| `--ui-text-reveal-blur` | `8px` | How blurred each piece starts. |
| `--ui-text-reveal-ease` | `cubic-bezier(0.2, 0.7, 0.2, 1)` | Curve shared by the fade, the blur and the rise. |

## Accessibility
- A visually hidden copy carries the text, read once from the first frame; the animated pieces are aria-hidden.
- The host is your own element, so headings keep their level.
- Real spaces between pieces: normal wrapping, words never break.
- The hidden copy is not selectable, so copying gives the sentence once.
- dir=auto on both copies keeps word order right in RTL pages.
- Reduced motion: text shown at once, no animation, replay() does nothing.
