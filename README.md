<p align="center">
  <a href="https://ochreui.dev">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset=".github/assets/logo-dark.svg">
      <img src=".github/assets/logo-light.svg" alt="Ochre" height="56">
    </picture>
  </a>
</p>

<p align="center">
  <strong>Angular components for AI products and the rest of your app.</strong><br>
  You copy each one into your project as a single file you own.
</p>

<p align="center">
  <a href="https://ochreui.dev">Docs</a> ·
  <a href="https://ochreui.dev/components">Components</a> ·
  <a href="https://ochreui.dev/docs/installation">Installation</a> ·
  <a href="https://ochreui.dev/docs/ai">Using with AI</a> ·
  <a href="https://ochreui.dev/docs/changelog">Changelog</a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/ochreui"><img src="https://img.shields.io/npm/v/ochreui?label=ochreui&color=4f46e5" alt="npm version"></a>
  <img src="https://img.shields.io/badge/Angular-22%2B-4f46e5" alt="Angular 22 or later">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-4f46e5" alt="MIT license"></a>
</p>

## Why Ochre

- **You own the code.** `npx ochreui add select` writes `src/app/ui/select.ts`: template, styles and logic in one file. Change anything; nothing is hidden in `node_modules`.
- **Made for AI products.** Thinking states, tool calls, decision inboxes, message actions and progress, next to the everyday controls every app needs.
- **Modern Angular only.** Standalone components, signals (`input()`, `model()`, `output()`), zoneless-ready, SSR-safe.
- **Zero dependencies.** No Tailwind, no Angular CDK, no icon package. Each file imports only `@angular/*`.
- **One set of tokens.** Every color, size and radius is a `--ui-*` CSS variable. Change the accent, font and radius once and everything follows, in light and dark.
- **Accessible by default.** Full keyboard support, ARIA patterns, visible focus, forced colors, reduced motion and translatable labels.
- **Your coding agent knows it.** An MCP server, `llms.txt` and an agent skill let Claude Code, Cursor, VS Code and Codex find the right component and use it correctly.

## Quick start

Requires Angular 22 or later.

```bash
npx ochreui@latest add button select dialog
```

The first run sets Ochre up for the whole app. It copies the design tokens (`ochre.css`), adds them to `angular.json` and writes `ochre.json`. Then import the component like any of your own:

```ts
import { Component } from '@angular/core';
import { UiButton } from './ui/button';

@Component({
  selector: 'app-save',
  imports: [UiButton],
  template: `<button uiButton variant="primary">Save changes</button>`,
})
export class Save {}
```

## Commands

| Command | What it does |
|---|---|
| `npx ochreui@latest add <name…>` | Copy components into your app (sets up Ochre the first time) |
| `npx ochreui@latest list` | Every component you can add |
| `npx ochreui@latest diff <name>` | What changed upstream since your copy |
| `npx ochreui@latest update [name…]` | Update the copies you haven't edited (`--force` replaces edited ones) |
| `npx ochreui@latest add skill` | Add the Ochre skill for Claude Code and other agents |

Options: `--project`, `--path`, `--dry-run`, `--overwrite`, `--cwd`. See [Installation](https://ochreui.dev/docs/installation).

## What's inside

75 free items, each with a live demo, keyboard map and API reference on [ochreui.dev](https://ochreui.dev/components):

| Group | Items |
|---|---|
| **AI and chat** | Thinking Loader, Tool Call Card, Message Actions, Comment Thread, Decision Inbox, Change Summary, Smart Recommendation |
| **Inputs** | Text Field, Text Area, Number Input, OTP Input, Select, Checkbox, Switch, Rating, Tag Input, Form Field, Filter Menu, Date Picker, Time Picker, Color Picker |
| **Buttons** | Button, Icon Button |
| **Menus and overlays** | Dropdown Menu, Context Menu, Popover, Hover Card, Tooltip, Dialog, Profile Menu |
| **Layout and data** | Card, Tree View, Scroll Area, Resizable, Avatar, Badge, Separator, Code Block, Kbd, Breadcrumb, Pagination, Segmented Control, Toggle Group |
| **Feedback** | Progress Tracker, Notification Stack, Empty State, Tips Panel, Skeleton, Spinner, Reaction Bar, Email Draft |
| **Motion** | Grid Background, Number Ticker, Shimmer Loader, Text Reveal |
| **Blocks** | Logo Marquee, Testimonial Wall |
| **Illustrations** | 18 small animated scenes for feature cards, empty states and landing pages |

## Theming

```css
/* src/styles/theme.css, loaded after ochre.css */
:root {
  --ui-accent: light-dark(#0f766e, #2dd4bf);
  --ui-accent-hover: light-dark(#115e59, #5eead4);
  --ui-accent-soft: light-dark(rgb(15 118 110 / 0.1), rgb(45 212 191 / 0.16));
  --ui-font-sans: 'Inter', system-ui, sans-serif;
  --ui-radius-md: 10px;
}
```

Dark mode follows the system, or set `data-ui-theme="dark"` on `<html>`. See [Theming](https://ochreui.dev/docs/theming) and the [design system](https://ochreui.dev/design-system).

## Using with AI

```bash
claude mcp add --transport http ochre https://ochreui.dev/api/mcp
```

The server can search components by need and return each component's full API with a working example. Setup for Cursor, VS Code and Codex is on [Using with AI](https://ochreui.dev/docs/ai).

## License

[MIT](LICENSE). Use Ochre in personal, client and commercial projects. Every installed file starts with a one-line notice; keep it in your copies.

---

<p align="center">Proudly made in Morocco 🇲🇦</p>
