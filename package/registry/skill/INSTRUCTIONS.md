# Ochre rules

Paste this into AGENTS.md or CLAUDE.md, or save it as `.cursor/rules/ochre.mdc`, for agents that don't load skills.

- Add components with `npx ochreui@latest add <name>`. It copies one file to `src/app/ui/<name>.ts`; import from `./ui/<name>` and add the class to the standalone component's `imports`. Selectors start with `ui-`.
- Read the component's API before using it (https://ochreui.dev/components/<name>, or `/ai/<name>.json` on the same site). Never guess an input.
- Inputs are signals: `[input]="value"`, `[(value)]` for models. Components never change your data: handle outputs and set new arrays and objects.
- Style only with `--ui-*` tokens and each component's `--ui-<component>-*` variables. No hard-coded colors, no `::ng-deep`.
- Dark mode is `data-ui-theme` on `<html>`, or `UiTheme` (`npx ochreui@latest add theme`). No per-theme component styles.
- Translate through the `labels` input. Give icon-only controls an `aria-label`.
- Prefer inputs and variables over editing the copied files, so `npx ochreui@latest update` keeps them current.
