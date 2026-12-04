# Integration Grid

A still wall of rounded app tiles, 7 / 9 / 7, around a larger, brighter centre tile with your product mark. The tiles fade gently toward the sides and a hovered logo grows.

Add: `npx ochreui@latest add integration-grid`
Import: `import { UiIntegrationGrid, UiIntegrationGridMark } from './ui/integration-grid';`
Selector: `<ui-integration-grid>`
Docs: /components/integration-grid

## When to use
- Integration sections and feature cards: works with the tools you use.
- Landing pages that put your product at the centre of its ecosystem.

## When not to use
- A clickable list of integrations: the tiles are a picture, not links.
- More than 22 logos (16 at 7 columns, 10 at 5): extras are dropped.

## Usage

```ts
import { Component } from '@angular/core';
import { UiIntegrationGrid, UiIntegrationGridMark } from './ui/integration-grid';

@Component({
  selector: 'app-integrations-section',
  imports: [UiIntegrationGrid, UiIntegrationGridMark],
  template: `
    <section>
      <ui-integration-grid>
        <svg uiIntegrationGridMark viewBox="0 0 40 40" aria-hidden="true">
          <rect width="40" height="40" rx="10" fill="#c2410c" />
          <path d="M11 27V13l9 8 9-8v14" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </ui-integration-grid>
      <h3>Plugs into the tools you already pay for</h3>
      <p>Two-way sync with 22 apps, set up in a few clicks and kept in step every minute.</p>
    </section>
  `,
  styles: `
    section { display: grid; justify-items: center; gap: 8px; max-inline-size: 760px; margin-inline: auto; text-align: center; }
    h3 { margin: 16px 0 0; font-size: 20px; line-height: 28px; font-weight: 600; letter-spacing: -0.01em; }
    p { max-inline-size: 420px; margin: 0; color: var(--ui-text-muted); font-size: 14px; line-height: 22px; }
  `,
})
export class IntegrationsSection {}
```

## Rules
- Import UiIntegrationGridMark with UiIntegrationGrid when you project a centre mark.
- Each logo is one filled path in a 24×24 viewBox; use darkColor when its colour is too dark or light for dark mode.
- Set the width with your own class; it caps at 760px and keeps its aspect ratio.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `logos` | `readonly IntegrationGridLogo[]` | INTEGRATION_GRID_LOGOS (22 sample marks) | { name, path, color?, darkColor? }, path in a 24×24 box; filled row by row around the centre. Extras dropped, missing ones leave empty tiles. |
| `columns` | `5 \| 7 \| 9` | 9 | Tiles in the middle row; outer rows hold two fewer. Fewer columns: larger tiles, taller wall. |
| `label` | `string` | generated | Accessible name. Unset: "Integrates with" + the names shown. "" hides it as decoration. |
| `labels` | `Partial<IntegrationGridLabels>` | { integratesWith: "Integrates with" } | Words that start the generated label. |

## IntegrationGridLogo

| Field | Type | Description |
| --- | --- | --- |
| `name` | `string` | Read out in the generated label. |
| `path` | `string` | One filled SVG path in a 24×24 box. |
| `color` | `string?` | Fill. Without it the logo follows the ink. |
| `darkColor` | `string?` | Fill in dark mode. |

## IntegrationGridLabels

| Field | Type | Description |
| --- | --- | --- |
| `integratesWith` | `string` | Starts the generated label. Default "Integrates with". |

## Template: uiIntegrationGridMark

Your own <img> or <svg> in the centre tile, at 40% of its width and square. Without it, a neutral mark. Context: `none`.

```html
<ui-integration-grid>
  <img uiIntegrationGridMark src="/mark.svg" alt="" width="40" height="40" />
</ui-integration-grid>
```

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-integration-grid-face` | `var(--ui-bg-surface)` | Tile face; fades toward the sides. |
| `--ui-integration-grid-line` | `color-mix(in srgb, var(--ui-text) 15%, transparent)` | Tile outline; fades slightly toward the sides. |
| `--ui-integration-grid-centre-face` | `var(--ui-bg-overlay)` | Centre tile face. |
| `--ui-integration-grid-centre-line` | `color-mix(in srgb, var(--ui-text) 16%, transparent)` | Centre tile outline. |
| `--ui-integration-grid-ink` | `var(--ui-text)` | Logos without a colour and the default centre mark. |

## Accessibility
- One role=img named "Integrates with" + the logo names; tiles and SVGs aria-hidden.
- label="" makes it decorative (aria-hidden).
- Forced colors: tiles keep a CanvasText outline; logos keep their colours.
