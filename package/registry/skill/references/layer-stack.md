# Layer Stack

An isometric stack of up to five plates beside a vertical list: the chosen entry lifts its plate out in the accent colour with an icon and a glow, while a card glides behind it. It steps by itself until someone picks.

Add: `npx ochreui@latest add layer-stack`
Import: `import { UiLayerStack } from './ui/layer-stack';`
Selector: `<ui-layer-stack>`
Docs: /components/layer-stack

## When to use
- Explaining a product or platform built in layers, one entry per layer.
- Feature sections that walk through capabilities one at a time with a picture that follows.

## When not to use
- More than five layers: it is drawn for five at most.
- Navigation that swaps page content: use Tabs.

## Usage

```ts
import { Component } from '@angular/core';
import { LayerStackItem, UiLayerStack } from './ui/layer-stack';

@Component({
  selector: 'app-platform-section',
  imports: [UiLayerStack],
  template: `
    <section>
      <h2>One platform, five layers</h2>
      <p>Each layer does one job. Pick one to see where it sits.</p>
      <ui-layer-stack [items]="layers" />
    </section>
  `,
  styles: `
    section { max-inline-size: 640px; margin-inline: auto; }
    h2 { margin: 0 0 4px; font-size: 20px; }
    p { margin: 0 0 16px; color: var(--ui-text-muted); }
    ui-layer-stack { inline-size: 100%; }
  `,
})
export class PlatformSection {
  protected readonly layers: LayerStackItem[] = [
    { title: 'Fired by any signal', hint: 'Triggers', icon: 'bolt' },
    { title: 'Fed by your own files', hint: 'Sources', icon: 'database' },
    { title: 'Linked to your toolset', hint: 'SDKs', icon: 'plug' },
    { title: 'Runs on every engine', hint: 'Gateway', icon: 'spark' },
    { title: 'Audited at each turn', hint: 'Feed', icon: 'pulse' },
  ];
}
```

## Rules
- Pass at most five items; titles of about 22 characters, hints of one short word.
- Size it through the host's inline size (at most 560px); the height follows at 3 : 2.
- Use (picked) for user choices; [(index)] also changes on autoplay steps.
- Reduced motion or --ui-motion-scale: 0: no autoplay and instant changes.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `items` | `readonly LayerStackItem[]` | LAYER_STACK_ITEMS | Up to five entries, top layer first; any more are left out. |
| `index` | `number (model)` | 0 | The chosen entry, two-way: follows autoplay steps and picks; clamped to the items. |
| `interval` | `number` | 2600 | Time on each entry while it steps by itself, in ms. |
| `label` | `string \| undefined` | labels.list | The list's accessible name. |
| `labels` | `Partial<LayerStackLabels>` | English | The list name and how each entry's name is built, for translation. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `picked` | `number` | The index the user picked by click, tap or key; never on autoplay steps. |

## LayerStackItem

| Field | Type | Description |
| --- | --- | --- |
| `title` | `string` | Up to two lines: about 22 characters fit on one, longer or translated titles wrap to a second line, and only a third line would end in an ellipsis. |
| `hint` | `string \| undefined` | A short word at the end of the row. |
| `icon` | `LayerStackIcon \| undefined` | Glyph drawn flat on the chosen plate. |

## LayerStackIcon

`type LayerStackIcon = 'bolt' | 'database' | 'plug' | 'spark' | 'pulse'`

## LayerStackLabels

| Field | Type | Description |
| --- | --- | --- |
| `list` | `string` | The list name, used when label is left out ("Layers"). |
| `tab` | `(title: string, hint: string \| undefined) => string` | Each entry's accessible name ("title, hint"). |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-layer-stack-accent` | `var(--ui-accent)` | Chosen plate face, edge, outline, icon, glow and title. |
| `--ui-layer-stack-face` | `surface 60% (ink 4% dark)` | Faces of the other plates. |
| `--ui-layer-stack-edge` | `ink 9% (dark: half-opaque canvas with 5% ink)` | Edges of the other plates. |
| `--ui-layer-stack-tray` | `light-dark(var(--ui-bg-subtle), color-mix(in srgb, var(--ui-bg-canvas) 65%, var(--ui-gray-1050)))` | Tray behind the list. |
| `--ui-layer-stack-card` | `var(--ui-bg-surface)` | Card behind the chosen entry. |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | Focus the chosen entry; focus pauses autoplay. |
| ArrowDown / ArrowUp | Next or previous entry, wrapping; autoplay stops. |
| Home / End | First or last entry. |

## Accessibility
- role=tablist (vertical, named by label) of button role=tab with aria-selected and a roving tabindex; no tabpanels.
- Each tab is named "title, hint" once; the SVG stack is aria-hidden.
- Autoplay pauses on hover (not touch), focus, off-screen and in hidden tabs; stops for good after a pick.
- Forced colors: the card behind the chosen row keeps a CanvasText outline; focus ring uses the focus-ring token.
