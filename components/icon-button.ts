// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Icon Button, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens), which `npx ochreui init` adds once.
 *
 * <button uiIconButton label="…"> is a square native button holding one icon (<svg uiIconButtonIcon>).
 * The label is its accessible name and its tooltip. Bind [(pressed)] to make it a toggle.
 * On touch screens an invisible ring around it takes the tap; the look stays the same.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-icon-button-press   scale while held (default 0.94; Classic 0.95)
 */
import { Component, Directive, input, model } from '@angular/core';

export type IconButtonVariant = 'ghost' | 'secondary' | 'primary';
export type IconButtonSize = 'sm' | 'md';

@Component({
  selector: 'button[uiIconButton]',
  host: {
    '[attr.aria-label]': 'label()',
    '[attr.title]': 'title() === "" ? null : (title() ?? label())',
    '[attr.aria-pressed]': 'pressed() ?? null',
    '[attr.data-variant]': 'variant()',
    '[attr.data-size]': 'size()',
    '(click)': 'toggle()',
  },
  template: '<ng-content />',
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_s: calc(var(--ui-space-6) + var(--ui-space-1) + var(--ui-space-3) * var(--_t));
      --_i: calc(var(--ui-icon-md) - 1px + 3px * var(--_t));
      --_rx: var(--ui-space-1-5);
      --_hit: calc(var(--ui-space-8) + var(--ui-space-1) + var(--ui-space-1-5) * var(--_t));
      --_f0: var(--ui-icon);
      --_f1: var(--ui-icon-active);
      --_b0: transparent;
      --_b1: color-mix(in srgb, var(--ui-text) 5%, transparent);
      --_on: color-mix(in srgb, var(--ui-text) 8%, transparent);
      position: relative;
      display: inline-grid;
      place-items: center;
      flex: none;
      box-sizing: border-box;
      inline-size: var(--_s);
      block-size: var(--_s);
      margin: 0;
      padding: 0;
      border: 1px solid var(--_edge, transparent);
      border-radius: calc(var(--ui-radius-sm) + var(--_rx) * var(--_t));
      background: var(--_img, none) var(--_b, var(--_b0));
      box-shadow: var(--_sh, none);
      color: var(--_f, var(--_f0));
      cursor: pointer;
      transition: var(--ui-duration-2) var(--ui-ease-out);
      transition-property: background, color, box-shadow, opacity, transform;
    }
    :host([data-size='sm']) {
      --_s: calc(var(--ui-space-6) + var(--ui-space-2) * var(--_t));
      --_i: calc(var(--ui-icon-sm) + var(--ui-space-0-5) * var(--_t));
      --_rx: var(--ui-space-1);
    }
    :host([data-variant='secondary']) {
      --_b0: var(--ui-bg-surface);
      --_b1: color-mix(in srgb, var(--ui-bg-subtle) calc(var(--_t) * 100%), var(--ui-bg-surface));
      --_edge: color-mix(in srgb, var(--ui-border) calc(var(--_t) * 100%), transparent);
      --_sh: var(--ui-shadow-sm);
    }
    :host([data-variant='primary']) {
      --_f0: var(--ui-text-on-neutral);
      --_f1: var(--_f0);
      --_b0: color-mix(in srgb, var(--ui-bg-neutral-solid) calc(96% + 4% * var(--_t)), transparent);
      --_b1: color-mix(in srgb, var(--ui-bg-neutral-solid) calc(88% + 12% * var(--_t)), transparent);
      --_on: var(--_b1);
      --_sh: 0 calc(2px * var(--_t)) calc(4px * var(--_t)) color-mix(in srgb, var(--ui-gray-1000) calc(16% * var(--_t)), transparent);
      --_img: linear-gradient(color-mix(in srgb, var(--ui-gray-0) calc(14% * var(--_t)), transparent), transparent);
    }
    :host([aria-pressed='true']) { --_f: var(--_f1); --_b: var(--_on); }
    :host([data-variant='secondary'][aria-pressed='true']) { --_sh: inset 0 0 0 0.5px var(--ui-hairline); }
    @media (hover: hover) {
      :host(:hover:not(:disabled)) { --_f: var(--_f1); --_b: var(--_b1); }
      :host([aria-pressed='true']:not([data-variant='primary'], :disabled):hover) { --_b: color-mix(in srgb, var(--ui-text) 11%, transparent); }
    }
    @media (prefers-reduced-motion: no-preference) {
      :host(:active:not(:disabled)) { transform: scale(var(--ui-icon-button-press, calc(0.94 + 0.01 * var(--_t)))); }
    }
    @container style(--ui-motion-scale: 0) {
      :host(:active) { transform: none; }
    }
    @media (pointer: coarse) {
      :host::after { content: ''; position: absolute; inset: min(0px, (var(--_s) - var(--_hit)) / 2 - 1px); }
    }
    :host(:focus-visible) { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    :host(:disabled) { opacity: var(--ui-disabled-opacity); cursor: default; }
    @media (forced-colors: active) {
      :host([aria-pressed='true']:not(:disabled)) { forced-color-adjust: none; background: Highlight; color: HighlightText; }
      :host(:disabled) { color: GrayText; border-color: GrayText; }
    }
  `,
})
export class UiIconButton {
  /** What it does. Its accessible name, and its tooltip unless `title` says otherwise. */
  readonly label = input.required<string>();
  /** Ghost for quiet actions, secondary for toolbars, primary for the main one. */
  readonly variant = input<IconButtonVariant>('ghost');
  /** 24 or 28px square; Classic 32 or 40px. */
  readonly size = input<IconButtonSize>('md');
  /** Makes it a toggle: `aria-pressed`, a gray fill while on, flipped on click. Bind it two-way, `[(pressed)]`; leave it unset for a plain button. */
  readonly pressed = model<boolean | undefined>(undefined);
  /** The tooltip. Defaults to the label; `""` leaves it out, for example under a custom tooltip. */
  readonly title = input<string>();

  protected toggle() {
    const on = this.pressed();
    if (on !== undefined) this.pressed.set(!on);
  }
}

/** Marks the icon inside an icon button: `<svg uiIconButtonIcon>`. Sized to the button and hidden from screen readers. */
@Directive({
  selector: '[uiIconButtonIcon]',
  host: {
    'aria-hidden': 'true',
    '[style.width]': '"var(--_i)"',
    '[style.height]': '"var(--_i)"',
  },
})
export class UiIconButtonIcon {}
