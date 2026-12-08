# Side Folder

A glassy blue folder standing on its side with three pages peeking out past its frosted front pocket. Point at it and the pocket swings toward you while each page slides further out.

Add: `npx ochreui@latest add side-folder`
Import: `import { UiSideFolder } from './ui/side-folder';`
Selector: `<ui-side-folder>`
Docs: /components/side-folder

## When to use
- Feature cards about files, uploads, storage or a knowledge base, and empty states for documents.
- Bento grids that want a quiet, friendly picture above the text.

## When not to use
- Showing real files: the pages only carry placeholder lines.
- Dark sections: the drawing is made for light surfaces and does not change in dark mode.

## Usage

```ts
import { Component } from '@angular/core';
import { UiSideFolder } from './ui/side-folder';

@Component({
  selector: 'app-drive-card',
  imports: [UiSideFolder],
  template: `
    <article>
      <ui-side-folder />
      <h3>Shared drive</h3>
      <p>Keep every draft in one place.</p>
    </article>
  `,
  styles: `
    article { max-inline-size: 360px; padding: 8px 8px 20px; border-radius: 16px; background: var(--ui-bg-canvas); box-shadow: inset 0 0 0 1px var(--ui-hairline); }
    h3 { margin: 4px 12px 0; color: var(--ui-text); font-size: 15px; line-height: 22px; font-weight: 600; }
    p { margin: 4px 12px 0; color: var(--ui-text-muted); font-size: 13px; line-height: 20px; }
  `,
})
export class DriveCard {}
```

## Rules
- It is 3 : 2 and up to 560px wide by default: set another width with your own class.
- Hover opens it only over the folder itself, and only on devices that can hover; touch screens see it closed.
- Reduced motion or --ui-motion-scale: 0 makes the pose change instant.
- Set label="" when a heading next to it already says the same thing.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | a sentence describing the folder | What screen readers hear. "" hides the drawing from them (decorative). |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-side-folder-back` | `#56b5eb (sky blue)` | Back cover. |
| `--ui-side-folder-back-sheen` | `rgb(255 255 255 / 0.2)` | Soft light across the top of the back cover. |
| `--ui-side-folder-glass-1` | `rgb(104 196 246 / 0.5)` | Pocket glass at the top. Keep it translucent. |
| `--ui-side-folder-glass-2` | `rgb(52 118 166 / 0.72)` | Pocket glass at the bottom, deeper. Keep it translucent. |
| `--ui-side-folder-rim` | `rgb(255 255 255 / 0.32)` | Thin rim around the pocket. |
| `--ui-side-folder-paper-1` | `#fff` | Paper at the top. |
| `--ui-side-folder-paper-2` | `#ebf2f9` | Paper at the bottom. |
| `--ui-side-folder-paper-edge` | `#d6dce3` | Paper outline. |
| `--ui-side-folder-line` | `#dfe2e6` | Placeholder lines. |
| `--ui-side-folder-shadow` | `rgb(36 118 186 / 0.2)` | Shadow under the folder; a glow on dark pages. |

## Accessibility
- One role=img named by label; the drawing is aria-hidden.
- label="" makes it decorative: aria-hidden, no role.
- Nothing focusable; the hover effect is decoration.
- forced-color-adjust: none keeps the drawing intact in forced colours.
- The drawing stays left to right in RTL pages.
