# Region Map

A quiet map of Morocco with a pastel band of light running around its border, and a corner menu that switches to the United States, China, India, Brazil or Japan, shown among fading neighbours.

Add: `npx ochreui@latest add region-map`
Import: `import { UiRegionMap } from './ui/region-map';`
Selector: `<ui-region-map>`
Docs: /components/region-map

## When to use
- A service area, sales territory or market focus in Morocco.
- A section about local presence or exclusive coverage in the United States, China, India, Brazil or Japan, next to a short text.

## When not to use
- Maps that need cities, states, labels or exact borders: the outlines are simplified and unlabelled.

## Usage

```ts
import { Component } from '@angular/core';
import { UiRegionMap } from './ui/region-map';

@Component({
  selector: 'app-coverage',
  imports: [UiRegionMap],
  template: `
    <section class="coverage">
      <ui-region-map />
      <h3>Next-day service across Morocco</h3>
      <p>Our technicians reach every site from Tangier to Dakhla within one working day.</p>
    </section>
  `,
  styles: `
    .coverage { inline-size: min(420px, 100%); margin-inline: auto; }
    ui-region-map { inline-size: 100%; }
    h3 { margin: 8px 0 0; color: var(--ui-text); font-size: 15px; line-height: 22px; font-weight: 600; }
    p { margin: 4px 0 0; color: var(--ui-text-muted); font-size: 13px; line-height: 20px; }
  `,
})
export class Coverage {}
```

## Rules
- 540 : 440 box, inline-size min(560px, 100%); menu scale clamp(0.62, width / 540, 1) from the top-left.
- Band: 14 s linear loop, clockwise from the northernmost point, layers at 0 / -0.42 / -0.84 s, glow outside the region only.
- Switch: old map 320 ms fade + grow to 1.04, new map 520 ms fade + 0.94 to 1; band restarts.
- Menu: open 420 ms morph, rows 380 ms slide (+60) and 220 ms fade (+110); close 300 ms; highlight appear 160 ms, glide 190 ms.
- Pauses off-screen and in hidden tabs (animation-play-state) and resumes the band from the same pose when back.
- Reduced motion or --ui-motion-scale: 0 (also when set after load): band rests at its start; menu and switch instant; press scale kept.
- Outlines simplified from Natural Earth (public domain); Morocco from the Moroccan point-of-view file, southern provinces included with no internal line.
- Morocco is one closed outline (southern provinces included) among closed neighbour outlines, with no off-shore fragments, filling the box inside a small padding.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `region` | `RegionMapRegion` | 'ma' | Region shown: 'ma' \| 'us' \| 'cn' \| 'in' \| 'br' \| 'jp'. model(): two-way with [(region)]; picking in the menu writes it. |
| `showSwitcher` | `boolean` | true | Shows the region menu in the top-left corner. |
| `label` | `string \| ((region: RegionMapRegion) => string)` | labels.maps[region] | Accessible name of the map (role=img). Empty hides the map from assistive tech. |
| `labels` | `RegionMapLabelsInput` | English | regions (menu text per region), maps (map name per region), list (listbox name), button (button name, {name} = region). |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `regionChange` | `RegionMapRegion` | Emits when a region is picked in the menu (from the region model). |

## RegionMapRegion

`type RegionMapRegion = 'ma' | 'us' | 'cn' | 'in' | 'br' | 'jp'`

## RegionMapLabels

`type RegionMapLabels = { regions: Record<RegionMapRegion, string>; maps: Record<RegionMapRegion, string>; list: string; button: string }`

## RegionMapLabelsInput

`type RegionMapLabelsInput = Partial<Pick<RegionMapLabels, 'list' | 'button'>> & { regions?: Partial<Record<RegionMapRegion, string>>; maps?: Partial<Record<RegionMapRegion, string>> }`

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-region-map-fill` | `light-dark(surface at 55%, slate at 9%)` | Region fill. |
| `--ui-region-map-line` | `light-dark(--ui-border-strong, text at 24%)` | Region borders. |
| `--ui-region-map-neighbor` | `light-dark(--ui-border-strong, text at 20%)` | Neighbour borders and coastlines, drawn across the whole frame and faded with distance from the region and at the frame edges. |
| `--ui-region-map-band-1` | `lavender` | Eastern end of the band. |
| `--ui-region-map-band-2` | `pink` | Middle of the band. |
| `--ui-region-map-band-3` | `peach` | Western end of the band. |
| `--ui-region-map-panel-radius` | `16px` | Corners of the open menu. |
| `--ui-region-map-row-radius` | `10px` | Corners of a menu row and its highlight. |

## Keyboard

| Keys | Action |
| --- | --- |
| Enter / Space | Button: open on the current region. List: pick the highlighted region, close, focus the button. |
| ArrowDown / ArrowUp | Button: open. List: move one row, no wrap. |
| Home / End | First / last region. |
| Escape | Close and focus the button. |
| Tab | Close and move on. |

## Accessibility
- Map: role=img with aria-label from label (follows the region); the SVG is aria-hidden and not focusable; empty label: aria-hidden map.
- Button: aria-haspopup=listbox, aria-expanded, aria-controls, aria-label "Region: <name>".
- Listbox with aria-activedescendant and options with aria-selected; focus moves into the list on open; no type-ahead.
- Keyboard-driven: highlight shown on the selected row on open plus a 1px ring; forced colors: Highlight/HighlightText.
- Button hit area at least 24px when the menu is scaled to 62%.
- Forced colors: land outline CanvasText, neighbours GrayText, in light and dark alike.
