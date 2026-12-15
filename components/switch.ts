// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Switch, from Ochre (https://ochreui.dev).
 * Needs ochre.css (the --ui-* tokens), added once by `npx ochreui init`.
 *
 * <ui-switch label="Daily digest" description="…" placement="end"><input type="checkbox" uiSwitch [formField]="form.digest" /></ui-switch>
 * Your own checkbox goes inside, so every kind of form, reset and native submission work on it.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-switch-track        off track (default: pale; the input border under prefers-contrast: more)
 *   --ui-switch-track-hover  off track on hover (default: a step darker)
 *   --ui-switch-track-on     on track (default: ink)
 *   --ui-switch-thumb        off thumb (default: light in both themes)
 *   --ui-switch-thumb-on     on thumb (default: the text colour on ink)
 */
import { Component, DestroyRef, Directive, ElementRef, Injector, afterNextRender, computed, contentChild, inject, input, isDevMode } from '@angular/core';
import { FORM_FIELD } from '@angular/forms/signals';

export type SwitchSize = 'sm' | 'md';
export type SwitchPlacement = 'start' | 'end';

let nextId = 0;

/** Put it on the `<input type="checkbox">` inside a `<ui-switch>`. Write `type="checkbox"` yourself, so Angular forms bind it. */
@Directive({
  selector: 'input[type=checkbox][uiSwitch]',
  host: {
    role: 'switch',
    style: 'position: absolute; inset: min(var(--ui-space-1-5) * -1, (max(var(--_lh), var(--_h)) - var(--ui-control-h-md)) / 2) calc(var(--ui-space-1-5) * -1); z-index: 1; margin: 0; opacity: 0; cursor: inherit',
    '[id]': 'id()',
    '[attr.aria-labelledby]': 'labelledBy',
    '[attr.aria-describedby]': 'describedBy()',
  },
})
export class UiSwitchInput {
  readonly id = input(`ui-switch-${nextId++}`);
  /** Your own descriptions, kept alongside the switch's. Set it as `aria-describedby="…"`, not `[attr.aria-describedby]`. */
  readonly ariaDescribedby = input<string>(undefined, { alias: 'aria-describedby' });

  readonly el = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  protected readonly field = inject(UiSwitch);
  private readonly named = this.el.hasAttribute('aria-label') || this.el.hasAttribute('aria-labelledby');
  protected get labelledBy() {
    return !this.named && this.field.label() ? this.field.titleId : null;
  }
  protected readonly describedBy = computed(
    () => [this.ariaDescribedby(), this.field.description() ? this.field.descId : ''].filter(Boolean).join(' ') || null,
  );

  constructor() {
    const injector = inject(Injector);
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const field = () => injector.get(FORM_FIELD, null, { self: true, optional: true });
      const initial = field()?.state().value();
      const root = this.el.getRootNode();
      // A native reset flips the box without telling a signal form.
      const reset = (e: Event) => e.target === this.el.form && setTimeout(() => e.defaultPrevented || field()?.state().reset(initial));
      root.addEventListener('reset', reset);
      destroy.onDestroy(() => root.removeEventListener('reset', reset));
    });
  }
}

@Component({
  selector: 'ui-switch',
  host: {
    '[attr.data-size]': 'size()',
    '[attr.data-placement]': 'placement()',
  },
  template: `
    <label class="row">
      <span class="ctl" style="position: relative; display: grid; align-items: center; flex: none; block-size: max(var(--_lh), var(--_h))">
        <ng-content select="input" />
        <span class="track" aria-hidden="true" style="position: relative; inline-size: var(--_w); block-size: var(--_h); border-radius: var(--ui-radius-full); transition: background-color var(--ui-duration-3) var(--ui-ease-out)">
          <span class="thumb" style="position: absolute; inset: var(--ui-space-0-5); border-radius: inherit; transition: translate calc(260ms * var(--ui-motion-scale)) var(--ui-ease-out), inline-size var(--ui-duration-2) var(--ui-ease-out)"></span>
        </span>
      </span>
      @if (label() || description()) {
        <span style="display: grid; min-inline-size: 0; overflow-wrap: anywhere">
          @if (label()) {<span [id]="titleId">{{ label() }}</span>}
          @if (description()) {<span class="desc" [id]="descId">{{ description() }}</span>}
        </span>
      }
    </label>
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_w: var(--ui-space-8);
      --_h: var(--ui-space-5);
      --_lh: var(--ui-leading-base);
      --_dir: 1;
      --_s: calc(var(--_h) - var(--ui-space-0-5) * 2);
      --_go: calc((var(--_w) - var(--_h)) * var(--_dir));
      --_p: calc(var(--ui-space-1) + 1px);
      --_on: var(--ui-switch-track-on, var(--ui-bg-neutral-solid));
      --_bg: var(--ui-switch-track, color-mix(in srgb, var(--ui-text) 14%, var(--ui-bg-surface)));
      display: block;
      color: var(--ui-text);
      font: calc(var(--ui-text-base) + 0.5px * var(--_t)) / var(--_lh) var(--ui-font-sans);
    }
    :host([data-size='sm']) { --_w: calc(var(--ui-space-6) + 2px); --_h: var(--ui-space-4); }
    :host(:dir(rtl)) { --_dir: -1; }
    :host(:has(:checked)) { --_bg: var(--_on); }
    :host(:has(:disabled)) { opacity: var(--ui-disabled-opacity); }
    .row { display: flex; align-items: flex-start; gap: var(--ui-space-2-5); cursor: pointer; }
    :host([data-placement='end']) .row { flex-direction: row-reverse; justify-content: space-between; gap: var(--ui-space-4); }
    :host(:has(:disabled)) .row { cursor: not-allowed; }
    @media (hover: hover) {
      .row:hover { --_bg: var(--ui-switch-track-hover, color-mix(in srgb, var(--ui-text) 20%, var(--ui-bg-surface))); }
      :host(:has(:checked)) .row:hover { --_bg: color-mix(in srgb, var(--_on) 85%, var(--ui-bg-surface)); }
      :host(:has(:disabled)) .row:hover { --_bg: inherit; }
    }
    .track { background: var(--_bg); }
    .ctl:has(:focus-visible) .track { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    .thumb { inline-size: var(--_s); background: var(--ui-switch-thumb, var(--ui-bg-knob)); box-shadow: var(--ui-shadow-sm); }
    :host(:has(:checked)) .thumb { translate: var(--_go); background: var(--ui-switch-thumb-on, var(--ui-text-on-neutral)); }
    :host(:not(:has(:disabled))) .row:active .thumb { inline-size: calc(var(--_s) + var(--_p)); }
    :host(:has(:checked):not(:has(:disabled))) .row:active .thumb { translate: calc(var(--_go) - var(--_p) * var(--_dir)); }
    .desc { color: var(--ui-text-muted); font-size: calc(var(--ui-text-sm) + 0.5px * var(--_t)); line-height: calc(var(--ui-leading-xs) + 1px * var(--_t)); }
    @media (pointer: coarse) {
      :host { --_w: var(--ui-space-10); --_h: var(--ui-space-6); --_lh: calc(var(--ui-leading-base) + 2px); font-size: calc(var(--ui-text-base) + 2px); }
      :host([data-size='sm']) { --_w: calc(var(--ui-space-8) + 2px); --_h: var(--ui-space-5); }
    }
    @media (prefers-contrast: more) {
      :host { --_bg: var(--ui-switch-track, var(--ui-border-input)); }
      @media (hover: hover) { .row:hover { --_bg: var(--ui-switch-track-hover, color-mix(in srgb, var(--ui-text) 25%, var(--ui-border-input))); } }
    }
    @media (forced-colors: active) {
      :host(:has(:disabled)) { --_fc: GrayText; }
      .track { forced-color-adjust: none; border: 1px solid var(--_fc, CanvasText); background: Canvas; }
      .thumb { background: var(--_fc, CanvasText); }
      :host(:has(:checked)) .track { border-color: var(--_fc, Highlight); background: var(--_fc, Highlight); }
      :host(:has(:checked)) .thumb { background: Canvas; }
    }
  `,
})
export class UiSwitch {
  /** The name of the setting, next to the switch. Clicking it toggles. */
  readonly label = input<string>();
  /** A quiet line under the label. Screen readers hear it as the switch's description. */
  readonly description = input<string>();
  /** `start` puts the switch before the text; `end` puts it at the far end of the row, as in settings lists. */
  readonly placement = input<SwitchPlacement>('start');
  /** 32 × 20px, or 26 × 16px for `sm`. Larger on touch screens. */
  readonly size = input<SwitchSize>('md');

  protected readonly control = contentChild(UiSwitchInput);
  readonly titleId = `ui-switch-title-${nextId++}`;
  readonly descId = `${this.titleId}-desc`;

  constructor() {
    afterNextRender(() => {
      const el = this.control()?.el;
      if (isDevMode() && el && !this.label() && !el.ariaLabel && !el.hasAttribute('aria-labelledby')) {
        console.warn('ui-switch: give it a label, or an aria-label on the input.', el);
      }
    });
  }
}
