# Logo Cluster

Your mark on a large disc with seven logo discs bouncing out of it, then turning slowly around it with every logo upright. Hovering a logo grows it with a springy ease.

Add: `npx ochreui@latest add logo-cluster`
Import: `import { UiLogoCluster, UiLogoClusterMark } from './ui/logo-cluster';`
Selector: `<ui-logo-cluster>`
Docs: /components/logo-cluster

## When to use
- Integration sections: works with the tools you already use.
- Feature cards that want a lively picture around your own mark.

## When not to use
- The real list of your integrations: seven logos are a hint.
- Where people need to read or click the logos.

## Usage

```ts
import { Component } from '@angular/core';
import { UiLogoCluster } from './ui/logo-cluster';

@Component({
  selector: 'app-connect-card',
  imports: [UiLogoCluster],
  template: `
    <article class="card">
      <ui-logo-cluster label="Our app in the middle of the tools it syncs with" />
      <h3>Plays well with your stack</h3>
      <p>Docs, tickets and calendars stay in step, both ways, a minute after anything changes.</p>
    </article>
  `,
  styles: `
    .card {
      box-sizing: border-box; inline-size: min(360px, 100%); padding: 8px 8px 20px;
      border-radius: 16px; background: var(--ui-bg-surface); box-shadow: inset 0 0 0 1px var(--ui-hairline);
    }
    ui-logo-cluster { inline-size: 100%; }
    h3 { margin: 4px 12px 0; color: var(--ui-text); font-size: 15px; line-height: 22px; font-weight: 600; }
    p { margin: 4px 12px 0; color: var(--ui-text-muted); font-size: 13px; line-height: 20px; }
  `,
})
export class ConnectCard {}
```

## Rules
- Square, inline-size min(380px, 100%); set another width with your own class.
- Entrance once at about a third visible: centre 420 ms, logos 520 ms each from 180 ms, 45 ms apart.
- Ring turns clockwise once per 48 s from 800 ms, logos counter-rotate to stay upright; pauses off-screen and in hidden tabs and resumes from the same angle.
- Hover (mouse only) grows a logo disc 1.12x in 260 ms with a springy ease and deepens its shadow.
- Reduced motion or --ui-motion-scale: 0: everything in place, no turn, hover only deepens the shadow.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | 'The product mark with sample logos bouncing out around it' | Accessible name (role=img). Empty hides it from assistive tech. |
| `logos` | `readonly LogoClusterLogo[]` | LOGO_CLUSTER_LOGOS (7 sample marks) | { name, path, color?, darkColor? }, path in a 24×24 box; clockwise from the top. First seven used; missing ones leave empty discs. |

## LogoClusterLogo

| Field | Type | Description |
| --- | --- | --- |
| `name` | `string` | The logo name (not shown or read out). |
| `path` | `string` | One filled SVG path in a 24×24 box. |
| `color` | `string?` | Fill. Without it the logo follows the ink. |
| `darkColor` | `string?` | Fill in dark mode. |

## Template: uiLogoClusterMark

Your own <img> or <svg> in the centre disc, 34% of its width, keeping its shape. Without it, a neutral mark. Context: `none`.

```html
<ui-logo-cluster>
  <img uiLogoClusterMark src="/mark.svg" alt="" />
</ui-logo-cluster>
```

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-logo-cluster-face` | `var(--ui-bg-overlay)` | Disc face. |
| `--ui-logo-cluster-shadow` | `var(--ui-shadow-sm), 0 8px 20px -8px (scrim at 40%)` | Disc shadow, hairline ring included. |
| `--ui-logo-cluster-shadow-hover` | `var(--ui-shadow-sm), 0 2px 4px -1px, 0 14px 28px -10px (scrim at 40%)` | Shadow of a hovered logo disc. |
| `--ui-logo-cluster-ink` | `var(--ui-text)` | Logos without a colour and the default centre mark. |

## Accessibility
- Host role=img with aria-label from label; ring and centre are aria-hidden, SVGs not focusable.
- Empty label: aria-hidden host, no role.
- Sample logos are at least 3:1 on the disc in both themes; forced colors outline every disc.
