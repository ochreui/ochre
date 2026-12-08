# Theming Ochre

Components read only `--ui-*` CSS variables, so a theme is a stylesheet. Put overrides in their own file, listed after `ochre.css` in the `styles` of `angular.json`.

## Brand in five variables

Most brands need the accent trio, the font and the radius:

```css
/* src/styles/theme.css */
:root {
  /* light-dark(light value, dark value): covers a set theme and the system setting */
  --ui-accent: light-dark(#0f766e, #2dd4bf);
  --ui-accent-hover: light-dark(#115e59, #5eead4);
  --ui-accent-soft: light-dark(rgb(15 118 110 / 0.1), rgb(45 212 191 / 0.16));
  --ui-font-sans: 'Inter Variable', Inter, system-ui, sans-serif;
  --ui-radius-md: 10px;
}
```

- Font and radius need one value. Colors need a light and a dark value, so write them with `light-dark()`: it follows `data-ui-theme`, the `.dark` class and the system setting alike.
- `--ui-accent-hover` is a step darker in light mode and a step lighter in dark mode.
- `--ui-accent-soft` is the accent at about 10% (light) or 16% (dark) opacity, for selected rows and chips.
- If the font isn't installed on every machine, load it in the app (for example with `@fontsource-variable/<font>`).

## Contrast

Check before you finish:

- `--ui-text-on-accent` on `--ui-accent`: at least 4.5:1. If the brand color is light, set `--ui-text-on-accent` to a dark value.
- `--ui-text-link` on `--ui-bg-surface`: at least 4.5:1, in both themes.
- `--ui-accent` on `--ui-bg-surface`: at least 3:1, so selection and focus stay visible.

## Taking a brand from somewhere

- **A website**: take the main button color as the accent, the body font, and the corner radius of its buttons and cards.
- **A logo**: take its strongest color as the accent. Leave the neutrals alone.
- **Figma**: use the primary color style, the text style of body copy, and the radius of the main components.

Never change the neutral text, background and border tokens unless the user asks for it. They are tuned for contrast.

## Scoped themes

Any container can carry its own tokens and scopes, and everything inside follows:

```html
<section class="danger-zone" data-ui-density="compact">…</section>
```

```css
.danger-zone {
  --ui-accent: var(--ui-danger);
  --ui-accent-soft: var(--ui-danger-soft);
}
```

Scopes: `data-ui-theme="light|dark"` (no attribute follows the system), `data-ui-density="comfortable|compact"`, `data-ui-look="flat|tray"`.
