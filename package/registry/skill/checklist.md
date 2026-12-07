# Ochre review checklist

Go through every line before you say the work is done. Fix what fails, then go through it again.

## Search the code

Run these and look at every hit in code you wrote or changed:

```sh
grep -rnE '#[0-9a-fA-F]{3,8}\b|rgba?\(' src/app --include=*.ts --include=*.css --include=*.scss --include=*.html | grep -v src/app/ui/
grep -rn '::ng-deep' src/app
grep -rnE "from 'ochreui" src/app
grep -rnE 'font-size: *[0-9]+px|box-shadow: *[0-9]' src/app --include=*.ts --include=*.css --include=*.scss | grep -v src/app/ui/
```

- No hard-coded colors, font sizes or shadows next to Ochre: use `--ui-*` tokens.
- No `::ng-deep`.
- Imports come from the copied files (`./ui/<name>`), not from a package.

## Wiring

- [ ] Every component was checked against its `references/<name>.md`: no invented inputs, outputs or types.
- [ ] Required inputs are set. Outputs are handled. Nothing is wired to a no-op.
- [ ] State changes produce new arrays and objects; nothing mutates an input in place.
- [ ] Sample or placeholder data is gone, or clearly marked as such for the user.
- [ ] Loading, empty and error states are handled where data is fetched.

## Look

- [ ] One accent color. Status colors only where they carry a state.
- [ ] Spacing on the `--ui-space-*` scale; nothing squeezed against a card edge.
- [ ] The screen looks right in light and in dark (`data-ui-theme="dark"` on `<html>`).
- [ ] At about 360px wide nothing overflows sideways.

## Accessibility

- [ ] Everything works with the keyboard alone, and focus is visible.
- [ ] Icon-only buttons have an `aria-label`.
- [ ] Text passes 4.5:1 contrast on its background; borders of fields and the focus ring 3:1.
- [ ] Nothing important moves when `prefers-reduced-motion` is on.

## Build

- [ ] `ng build` passes with strict templates and no budget warnings.
- [ ] `ochreui diff` shows only the edits you meant to make to copied files.
