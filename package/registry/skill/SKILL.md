---
name: ochre
description: Build Angular UI with Ochre, a library of standalone Angular components that are copied into the app as files you own. Use when adding, wiring, theming or reviewing Ochre components (selectors start with ui-, files live in src/app/ui/, tokens are --ui-* CSS variables), when the user mentions Ochre or ochreui, when building an AI product or SaaS screen in Angular that needs agent, chat, data or form UI, or for the commands "ochre scan", "ochre check" and "ochre theme".
---

# Ochre

Ochre is a set of Angular components for AI products and everyday app UI. Each component is one standalone `.ts` file with its template and styles inside. The Ochre CLI copies it into the app, so the app owns the code. Components read only `--ui-*` CSS variables, and light and dark mode, keyboard support and reduced motion are built in. Angular 22 or later; zone.js, zoneless and SSR all work. No other dependencies.

**Read a component's reference file before writing code for it. Never guess an input, output or type.**

## Workflow

```
Ochre task:
- [ ] 1. Find: pick a component for each part of the screen (references/catalog.md)
- [ ] 2. Read: references/<name>.md for usage, inputs, outputs, keyboard and when not to use it
- [ ] 3. Add: npx ochreui@latest add <name>   (copies src/app/ui/<name>.ts, and ochre.css the first time)
- [ ] 4. Wire: real data through signals; handle outputs by producing new arrays and objects
- [ ] 5. Brand: the app has its own colors, font or radius? Set them once (theming.md)
- [ ] 6. Check: go through checklist.md, fix, and go through it again until every line passes
```

## Files

Read only what the task needs.

| File | Read it when |
| --- | --- |
| [references/catalog.md](references/catalog.md) | Choosing a component: every one, with what it is for |
| `references/<name>.md` | Before writing code for a component: usage, inputs, outputs, types, keyboard, accessibility |
| [theming.md](theming.md) | Matching a brand, scoping a theme to part of a page, or dark mode |
| [checklist.md](checklist.md) | Before you say the work is done |
| [INSTRUCTIONS.md](INSTRUCTIONS.md) | The short rules, for agents that only read AGENTS.md, CLAUDE.md or Cursor rules |

## Setup

- `npx ochreui@latest add <name...>` (or `pnpm dlx`, `yarn dlx`, `bunx`). The first run also copies `src/styles/ochre.css`, lists it first in the `styles` of `angular.json`, and writes `ochre.json`.
- Import from the copied file: `import { UiSomething } from './ui/<name>';`, and add it to the standalone component's `imports`.
- `npx ochreui@latest list` shows what can be added. `diff <name>` shows upstream changes. `update` refreshes files nobody edited and keeps edited ones unless `--force`.
- If `angular.json` has comments, the CLI leaves it alone and prints the one line to add by hand.

## Wiring

- Inputs are signals. Bind them with `[input]="value"`. Model inputs take `[(value)]`.
- Components never change your data. They emit an output; you update your own signal with a new array or object.
- Visible and spoken text goes through the `labels` input when a component has one. Translate there, not by editing the file.
- Templates for custom content are directives on `<ng-template>` (for example `uiSomethingIcon let-item`); their context is typed.
- With the Ochre MCP server connected, call `get_recipe` before writing a whole screen (it lists ready ones) and `get_example` for a complete file of one use case.
- With the Ochre MCP server connected, call `check_usage` on every template or component file you write (pass the slugs from `ochre.json` as `installed`) and fix what it reports.
- Keep the copied files as they are where you can. Change behaviour through inputs and `--ui-<component>-*` variables, so `ochreui update` keeps working. When an edit is really needed, edit the file: it is yours.

## Design rules

- Color, size, radius, shadow and motion come from `--ui-*` tokens. Never put a hex value, a pixel font size or a shadow next to Ochre components.
- One accent color. Status colors (`--ui-success`, `--ui-warning`, `--ui-danger`, `--ui-info`) only where they carry a state, always with text or an icon, never color alone.
- Spacing on the 4px grid (`--ui-space-*`). Control heights from `--ui-control-h-*`.
- Dark mode is `data-ui-theme` on `<html>` (or `UiTheme` from `npx ochreui@latest add theme`). Never write separate dark styles for a component.
- Never use `::ng-deep` or override a component's internal classes.

## Pro components

Some components are Ochre Pro: they are listed under "Pro components" in [references/catalog.md](references/catalog.md), and their docs are public, but their files need a licence. Never write one from memory. To use one: a Pro licence (https://ochreui.dev/pricing), an access key from https://ochreui.dev/account/keys in `OCHRE_KEY`, then `npx ochreui@latest add <name>`. With a licence, `npx ochreui@latest add skill --pro` adds the Ochre Pro skill, and `npx ochreui@latest mcp --pro` connects the Pro MCP server with full source.

## Commands

The user may type these. Each one is read-only until the user agrees to a change.

- **ochre scan**: look through the project and list the places where an Ochre component would replace hand-built UI (spinners, raw JSON, home-made tables, dialogs, tabs, date pickers). One line per place: file, what is there now, which component, why. Change nothing.
- **ochre check**: run [checklist.md](checklist.md) against the Ochre code in the project and report every line that fails, worst first, with the fix.
- **ochre theme**: ask for the brand (colors, font, radius, or a website or logo to take them from), then write the overrides as described in [theming.md](theming.md), check contrast, and show both themes.
