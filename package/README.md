<p align="center">
  <a href="https://ochreui.dev">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/ochreui/ochre/main/.github/assets/logo-dark.svg">
      <img src="https://raw.githubusercontent.com/ochreui/ochre/main/.github/assets/logo-light.svg" alt="Ochre" height="56">
    </picture>
  </a>
</p>

<h3 align="center">Angular components for AI products.</h3>

<p align="center">
  Agent runs, tool calls, chat, inputs, menus and motion.<br>
  One file each, copied into your app. Yours to keep.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/ochreui"><img src="https://img.shields.io/npm/v/ochreui?label=npm&color=4f46e5" alt="npm version"></a>
  <img src="https://img.shields.io/badge/Angular-22%2B-4f46e5" alt="Angular 22 or later">
  <img src="https://img.shields.io/badge/dependencies-0-4f46e5" alt="Zero dependencies">
  <a href="https://socket.dev/npm/package/ochreui"><img src="https://badge.socket.dev/npm/package/ochreui" alt="Socket badge"></a>
  <a href="https://glama.ai/mcp/connectors/io.github.ochreui/ochre"><img src="https://glama.ai/mcp/connectors/io.github.ochreui/ochre/badges/score.svg" alt="Ochre MCP server, rated on Glama"></a>
  <a href="https://github.com/ochreui/ochre/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-4f46e5" alt="MIT license"></a>
</p>

<p align="center">
  <a href="https://ochreui.dev"><strong>Website</strong></a> ·
  <a href="https://ochreui.dev/components">Components</a> ·
  <a href="https://ochreui.dev/docs/installation">Installation</a> ·
  <a href="https://ochreui.dev/docs/ai">Using with AI</a> ·
  <a href="https://ochreui.dev/docs/changelog">Changelog</a>
</p>

<br>

<p align="center">
  <a href="https://ochreui.dev/components">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/ochreui/ochre/main/.github/assets/preview-dark.png">
      <img src="https://raw.githubusercontent.com/ochreui/ochre/main/.github/assets/preview-light.png" alt="Progress Tracker, Message Actions, Notification Stack, Decision Inbox, Comment Thread and Smart Recommendation" width="880">
    </picture>
  </a>
</p>

<br>

## Get started

```bash
npx ochreui@latest add button
```

That's the whole setup. The first run adds the design tokens (`ochre.css`) to `angular.json`, then writes the component into your app:

```
src/app/ui/
└── button.ts   ← template, styles and logic in one file. It's your code now.
```

Import it like anything else you wrote:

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

## Why Ochre

|  |  |
|---|---|
| **Built for AI products** | Thinking states, tool calls, decision inboxes, message actions and progress, next to the everyday controls every app needs. |
| **You own the code** | No black box in `node_modules`. Each component is one readable file you can change line by line. |
| **Modern Angular only** | Standalone, signals (`input()`, `model()`, `output()`), zoneless and SSR ready. Works with signal forms, reactive forms and `ngModel`. |
| **Zero dependencies** | No Tailwind, no CDK, no icon package. Each file imports only `@angular/*`. |
| **One set of tokens** | Every color, size and radius is a `--ui-*` variable. Change the accent once and the whole app follows, in light and dark. |
| **Accessible** | Full keyboard support, ARIA patterns, visible focus, forced colors, reduced motion and translatable labels. |

## Your coding agent already knows it

Connect the Ochre MCP server and Claude Code, Cursor, VS Code or Codex can search the library, read a component's full API and add it for you.

```bash
claude mcp add --transport http ochre https://ochreui.dev/api/mcp
```

No account needed. There's also an agent skill (`npx ochreui@latest add skill`) and [`llms.txt`](https://ochreui.dev/llms.txt) for tools without MCP. Setup for every editor: [Using with AI](https://ochreui.dev/docs/ai).

## What's inside

**77 free items**, each with a live demo, keyboard map and API reference on [ochreui.dev](https://ochreui.dev/components).

| | |
|---|---|
| **AI and chat** | Thinking Loader · Tool Call Card · Message Actions · Comment Thread · Decision Inbox · Change Summary · Smart Recommendation |
| **Inputs** | Text Field · Text Area · Number Input · OTP Input · Select · Checkbox · Switch · Rating · Tag Input · Form Field · Filter Menu · Date Picker · Time Picker · Color Picker |
| **Buttons** | Button · Icon Button |
| **Menus and overlays** | Dropdown Menu · Context Menu · Popover · Hover Card · Tooltip · Dialog · Profile Menu |
| **Layout and data** | Card · Tree View · Scroll Area · Resizable · Avatar · Badge · Separator · Code Block · Kbd · Breadcrumb · Pagination · Site Search · Segmented Control · Toggle Group |
| **Feedback** | Progress Tracker · Notification Stack · Empty State · Tips Panel · Skeleton · Spinner · Reaction Bar · Email Draft |
| **Motion** | Grid Background · Number Ticker · Shimmer Loader · Text Reveal |
| **Blocks** | Logo Marquee · Testimonial Wall · Pricing |
| **Illustrations** | 18 small animated scenes for feature cards, empty states and landing pages |

## Make it yours

```css
/* src/styles/theme.css, loaded after ochre.css */
:root {
  --ui-accent: light-dark(#0f766e, #2dd4bf);
  --ui-accent-hover: light-dark(#115e59, #5eead4);
  --ui-font-sans: 'Inter', system-ui, sans-serif;
  --ui-radius-md: 10px;
}
```

Dark mode follows the system, or set `data-ui-theme="dark"` on `<html>`. More in [Theming](https://ochreui.dev/docs/theming) and the [design system](https://ochreui.dev/design-system).

## CLI

| Command | What it does |
|---|---|
| `npx ochreui@latest add <name…>` | Copy components into your app (sets Ochre up the first time) |
| `npx ochreui@latest list` | Every component you can add |
| `npx ochreui@latest diff <name>` | What changed since your copy |
| `npx ochreui@latest update [name…]` | Update the copies you haven't edited (`--force` replaces edited ones) |
| `npx ochreui@latest add skill` | Add the Ochre skill for Claude Code and other agents |

Options: `--project`, `--path`, `--dry-run`, `--overwrite`, `--cwd`. Details in [Installation](https://ochreui.dev/docs/installation).

The CLI sends anonymous usage data (the command, component names, versions, OS family). Turn it off with `npx ochreui@latest telemetry off`, `OCHRE_TELEMETRY=0` or `DO_NOT_TRACK=1`; it's always off in CI. [What is sent](https://ochreui.dev/docs/telemetry).

## Ochre Pro

Everything in this repo is free and MIT, and stays that way. [Ochre Pro](https://ochreui.dev/pricing) adds Pro components, full app screens and blocks for a one-time payment, installed with the same CLI.

## Contributing

Bug reports, component ideas and small fixes are welcome. See [CONTRIBUTING.md](https://github.com/ochreui/ochre/blob/main/CONTRIBUTING.md).

If Ochre saves you time, a star helps other Angular developers find it.

## License

[MIT](https://github.com/ochreui/ochre/blob/main/LICENSE). Use it in personal, client and commercial work. Every installed file starts with a one-line notice: keep it in your copies.

<br>

<p align="center"><sub>Made in Morocco 🇲🇦</sub></p>
