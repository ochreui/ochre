# Contributing to Ochre

Thanks for helping. Bug reports, component ideas and small fixes are all welcome.

## Report a bug

[Open a bug report](../../issues/new?template=bug.yml). The fastest fix comes from:

- the component and its version (the `version` in your `ochre.json`);
- what you did, what you expected and what happened;
- your Angular version and browser;
- a minimal reproduction: a StackBlitz, or a small repo.

If you have changed your copy of the component, run `npx ochreui@latest diff <name>` and say so. It tells us whether the bug is in Ochre or in the edit.

## Suggest a component

[Open a component request](../../issues/new?template=component.yml). Describe the problem it solves and where you would use it. A sketch or a screenshot of your app helps more than a link to another library.

## Send a fix

Small, focused pull requests are easiest to review.

1. Each component is one self-contained file, for example `components/select.ts`: template, styles and logic together.
2. Use only `--ui-*` tokens for colors, sizes and radii. No hard-coded values.
3. Keep keyboard support, ARIA, visible focus, forced colors and reduced motion working.
4. Import only from `@angular/*`, plus another Ochre file the component already depends on.
5. Keep the component's styles under 4 kB, minified.
6. Describe how you tested it: the browsers, light and dark, keyboard only, and a screen reader if it changes semantics.

Ochre is developed in a separate workspace that holds the docs site and the test suite, and released here. We port accepted fixes there, add a test, and credit you in the changelog.

## Code of conduct

Be kind and assume good intent. We remove abuse, harassment or spam, and block the accounts behind it.

## License

By contributing, you agree that your contribution is licensed under the [MIT License](LICENSE).
