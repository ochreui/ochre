# Testimonial Wall

A landing-page wall of customer quotes in up to three columns that scroll endlessly in opposite directions. A column eases to a stop under the pointer, on keyboard focus or a touch hold, and the mouse can drag it and fling it.

Add: `npx ochreui@latest add testimonial-wall`
Import: `import { UiTestimonialWall } from './ui/testimonial-wall';`
Selector: `<ui-testimonial-wall>`
Docs: /components/testimonial-wall

## When to use
- A "loved by" section on a landing or pricing page with eight quotes or more.
- Social proof that should feel alive but stop as soon as someone reads.

## When not to use
- Two or three quotes: place them side by side.
- A single hero quote or a case study: use a still, larger layout.
- Reviews people search or filter: use a list or a grid.

## Usage

```ts
import { Component } from '@angular/core';
import { Testimonial, UiTestimonialWall } from './ui/testimonial-wall';

@Component({
  selector: 'app-customer-love',
  imports: [UiTestimonialWall],
  template: `
    <section>
      <p class="eyebrow">Testimonials</p>
      <h2>Trusted by teams who keep things running</h2>
      <ui-testimonial-wall [items]="quotes" [speed]="26" label="What our customers say" />
    </section>
  `,
  styles: `
    section { display: grid; gap: 6px; text-align: center; }
    .eyebrow { margin: 0; color: var(--ui-text-muted); font-size: 10px; letter-spacing: 0.05em; text-transform: uppercase; }
    h2 { margin: 0 0 18px; font-size: 24px; font-weight: 500; }
    ui-testimonial-wall { --ui-testimonial-wall-height: 640px; text-align: start; }
  `,
})
export class CustomerLove {
  // Two quotes per column at least; four or more reads best.
  protected readonly quotes: Testimonial[] = [
    { quote: 'Setup took one coffee. We have not looked back since.', name: 'Kwame Asante', role: 'Founder', company: 'Tidewell Freight', verified: true },
    { quote: 'Patients get their reminders and the front desk gets its evenings back.', name: 'Rafael Quintero', role: 'Head of Support', company: 'Pinecrest Clinics', rating: 5 },
    { quote: 'It feels like it was made by people who have worked a till on a Saturday.', name: 'Aiko Fujimura', role: 'Store Lead', company: 'Paperlantern Books', avatar: '/avatars/aiko.jpg' },
    { quote: 'Month-end close went from four days to a day and a half.', name: 'Tomasz Wrona', role: 'Finance Director', company: 'Brightwater Co-op', rating: 4 },
    { quote: 'Clear, quick and quiet. Exactly what I want from something I open fifty times a day.', name: 'Nadia Bensalem', role: 'Product Owner', company: 'Fernhill Energy' },
    { quote: 'I trust the numbers again.', name: 'Matteo Ferrante', role: 'Logistics Analyst', company: 'Northgate Haulage' },
  ];
}
```

## Rules
- Give at least two quotes per column, ideally four or more.
- Set the height with --ui-testimonial-wall-height, not an input; the wall takes the container width.
- Columns follow the wall width (740 / 480px), not the viewport.
- Runs only on screen in a visible tab; mouse drag scrubs, touch swipes scroll the page.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `items` | `readonly Testimonial[]` | required | The quotes, dealt round-robin across the columns; none shows the empty note. |
| `columns` | `1 \| 2 \| 3` | 3 | Most columns on a wide wall; 2 below 740px and 1 below 480px of the wall's own width; never more than the quotes. |
| `speed` | `number` | 28 | px/s of column 1; column 2 runs x0.84 downward, column 3 x1.12 upward. 0 is still. |
| `pauseOnHover` | `boolean` | true | The hovered column eases to a stop. Keyboard focus and touch hold always stop their column. |
| `paused` | `boolean (model)` | false | Eases every column to a stop while true; bind [(paused)] to your own pause control. |
| `label` | `string` | 'What customers say' | Accessible name of the region. |
| `labels` | `Partial<TestimonialWallLabels>` | English | rated(n), verified, empty. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `pausedChange` | `boolean` | From the paused model, for [(paused)]. |

## Testimonial

`type Testimonial = { quote: string; name: string; role?: string; company?: string; avatar?: string; rating?: 1 | 2 | 3 | 4 | 5; verified?: boolean }`

## TestimonialWallLabels

`type TestimonialWallLabels = { rated: (stars: number) => string; verified: string; empty: string }`

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-testimonial-wall-height` | `600px` | Wall height; reduced motion grows it to fit every quote. |
| `--ui-testimonial-wall-fade` | `120px (Classic 96px)` | Soft fade at the top and bottom edges. |
| `--ui-testimonial-wall-card-shadow` | `0 0 0 0.5px edge, 0 1px 1px -1px, 0 1px 2px` | Card edge at rest. |
| `--ui-testimonial-wall-card-shadow-hover` | `0 0 0 0.5px edge, 0 2px 4px, 0 12px 24px -12px` | Card edge when lifted by hover or keyboard focus. |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | Next quote, down column 1 then column 2; its column stops and a partly hidden quote slides into view. |
| Shift+Tab | Previous quote; leaving the wall lets every column run again. |

## Accessibility
- role=region named by label; one list per column; each quote a figure with blockquote and figcaption.
- Each figure is named by the person's name only (aria-labelledby); verified is visually hidden text, read once.
- Loop copies are aria-hidden and hold no tab stops, so every quote is read and focused once; they still take hover and drag.
- Hover, keyboard focus (focus-visible) and touch hold stop their column; [(paused)] stops all.
- Stars are one role=img with "Rated n out of 5"; avatars alt=""; initials aria-hidden.
- Reduced motion or --ui-motion-scale: 0: still masonry at natural height, no fade, no copies.
- Forced colors: card and initials edges become CanvasText.
