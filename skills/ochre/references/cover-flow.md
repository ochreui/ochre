# Cover Flow

A 3D row of covers: the front one faces you, the others turn away to each side over a soft reflection. Drag, flick, scroll sideways or use the keys, and a spring always lands it on a cover.

Add: `npx ochreui@latest add cover-flow`
Import: `import { UiCoverFlow, UiCoverFlowCover, UiCoverFlowCaption } from './ui/cover-flow';`
Selector: `<ui-cover-flow>`
Docs: /components/cover-flow

## When to use
- Six to twenty pictures looked at one at a time: albums, trips, products, templates.
- A showcase row that should feel physical: drag, flick, sideways trackpad scroll.

## When not to use
- Text-heavy slides or items compared side by side: use a carousel or a grid.
- Large libraries: use a grid with a lightbox.

## Usage

```ts
import { Component } from '@angular/core';
import { UiCoverFlow, CoverFlowItem } from './ui/cover-flow';

@Component({
  selector: 'app-new-releases',
  imports: [UiCoverFlow],
  template: `
    <ui-cover-flow label="New releases" [items]="albums" (selected)="open($event.item)" />
  `,
})
export class NewReleases {
  protected readonly albums: CoverFlowItem[] = [
    { id: 'tidewater', title: 'Tidewater', subtitle: 'The Lantern Rooms', image: '/covers/tidewater.jpg', alt: 'Waves at dusk' },
    { id: 'paper-moons', title: 'Paper Moons', subtitle: 'Odile Varga', image: '/covers/paper-moons.jpg', alt: 'Cut-paper moon on blue' },
    { id: 'low-orbit', title: 'Low Orbit', subtitle: 'Kestrel Unit', image: '/covers/low-orbit.jpg', alt: 'A satellite over clouds' },
    { id: 'saltgrass', title: 'Saltgrass', subtitle: 'June Okafor', image: '/covers/saltgrass.jpg', alt: 'Dune grass in wind' },
    { id: 'night-ferry', title: 'Night Ferry', subtitle: 'The Lantern Rooms', image: '/covers/night-ferry.jpg', alt: 'Ferry lights on water' },
    { id: 'quiet-hours', title: 'Quiet Hours', subtitle: 'Mara Lindqvist', image: '/covers/quiet-hours.jpg', alt: 'An empty reading room' },
    { id: 'copperline', title: 'Copperline', subtitle: 'Fen & Field', image: '/covers/copperline.jpg', alt: 'Copper wires on slate' },
  ];

  protected open(album: CoverFlowItem): void {
    console.log('Open', album.title);
  }
}
```

## Rules
- Give items stable ids and a label for the carousel.
- Custom covers are <ng-template uiCoverFlowCover>, because each cover is stamped twice.
- Images need alt; leave decorative art without text.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `items` | `CoverFlowItem[]` | required | The covers, in order. |
| `index` | `number \| undefined (model)` | middle cover | Two-way. The front cover; written as each cover passes the front, also mid-drag. |
| `itemWidth` | `number` | 280 | Cover width in px; the row scales by clamp(width / (3.2 × itemWidth), 0.5, 1). |
| `itemHeight` | `number` | 280 | Cover height in px. |
| `angle` | `number` | 50 | How far side covers turn away, in degrees. |
| `reflection` | `boolean` | true | Mirror the covers on the floor. |
| `caption` | `boolean` | true | Title and subtitle of the front cover (polite live region). |
| `controls` | `boolean` | true | Previous and next buttons beside the caption. |
| `ticks` | `boolean` | true | Position ticks; a click jumps there. Out of the tab order. |
| `sound` | `boolean` | false | A soft Web Audio click each time a new cover reaches the front. |
| `label` | `string` | 'Cover flow' | Accessible name of the carousel. |
| `labels` | `Partial<CoverFlowLabels>` | English | previous, next, show ('Show {title}'), position ('{n} of {total}: {title}'), carousel, slide. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `selected` | `{ item: CoverFlowItem; index: number }` | Click on the front cover, or Enter while the row has focus. |
| `indexChange` | `number` | Part of [(index)]; fires as each cover reaches the front. |

## CoverFlowItem

`type CoverFlowItem = { id: string | number; title?: string; subtitle?: string; image?: string; alt?: string }`

## CoverFlowLabels

`type CoverFlowLabels = { carousel: string; slide: string; position: string; previous: string; next: string; show: string }`

## CoverFlowContext

`type CoverFlowContext = { $implicit: CoverFlowItem; index: number }`

## Template: uiCoverFlowCover

Custom art for every cover instead of image. Stamped twice (cover and reflection); 116 % of the cover width so it can drift. Context: `let-item let-i="index"`.

```html
<ng-template uiCoverFlowCover let-item><app-art [seed]="item.id" /></ng-template>
```

## Template: uiCoverFlowCaption

Replaces the title and subtitle of the front cover. Context: `let-item let-i="index"`.

```html
<ng-template uiCoverFlowCaption let-item let-i="index"><strong>{{ item.title }}</strong></ng-template>
```

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-cover-flow-veil` | `var(--ui-bg-canvas) at 24 % light / 50 % dark` | Wash over the side covers. |
| `--ui-cover-flow-shadow` | `two-layer soft shadow` | Shadow of each cover. |
| `--ui-cover-flow-floor` | `ink at 16 % light / 45 % dark` | Soft floor shadow under each cover. |
| `--ui-cover-flow-ring` | `var(--ui-focus-ring)` | Ring around the front cover on keyboard focus. |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | Focuses the row, then Previous and Next; ticks are skipped. |
| ← / → | Previous or next cover (mirrored in RTL); quick presses add up. |
| Home / End | First or last cover. |
| Enter | Selects the front cover. |

## Accessibility
- Region with aria-roledescription carousel, named by label; slides are groups named '5 of 10: Title', all but the front aria-hidden and inert.
- Caption is a polite live region; Previous / Next are real buttons, disabled at the ends.
- Keyboard focus rings the front cover in the focus-ring colour; subtitle uses --ui-text-muted.
- Forced colors: covers keep an outline, reflections hide, ticks and focus use system colours.
- Reduced motion or --ui-motion-scale: 0: covers jump, no drift, no caption or tick animation.
