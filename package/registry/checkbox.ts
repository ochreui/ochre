// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Checkbox, from Ochre (https://ochreui.dev).
 * Needs ochre.css (the --ui-* tokens and shared keyframes), which `npx ochreui init` adds once.
 *
 * <ui-checkbox label="Mentions" description="…" [error]="…"><input type="checkbox" uiCheckbox [formField]="form.mentions" /></ui-checkbox>
 * Your own checkbox goes inside, so Angular forms, reset and native submission all work on it.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-checkbox-edge        unchecked edge (default: the strong border; var(--ui-border-input) gives 3:1)
 *   --ui-checkbox-edge-hover  unchecked edge on hover (default: a step darker)
 *   --ui-checkbox-fill        checked and indeterminate fill (default: ink)
 *   --ui-checkbox-check       the check and the dash (default: the text color on ink)
 *   --ui-checkbox-radius      box corners (default 4.5px; Classic 5px)
 */
import {
  Component,
  DestroyRef,
  Directive,
  ElementRef,
  Injector,
  afterNextRender,
  booleanAttribute,
  computed,
  contentChild,
  effect,
  inject,
  input,
  isDevMode,
  signal,
} from '@angular/core';
import { FORM_FIELD } from '@angular/forms/signals';

export type CheckboxVariant = 'plain' | 'card';

let nextId = 0;

/** Put it on the `<input type="checkbox">` inside a `<ui-checkbox>`. Write `type="checkbox"` yourself, so Angular forms bind it. */
@Directive({
  selector: 'input[type=checkbox][uiCheckbox]',
  host: {
    style: 'position: absolute; inset: min(var(--ui-space-1-5) * -1, (var(--_lh) - var(--ui-control-h-md)) / 2) calc(var(--ui-space-1-5) * -1); z-index: 1; margin: 0; opacity: 0; cursor: inherit',
    '[id]': 'id()',
    '[attr.aria-labelledby]': 'labelledBy',
    '[attr.aria-describedby]': 'describedBy()',
    '[attr.aria-invalid]': 'field.invalid() || null',
    '(change)': 'sync()',
  },
})
export class UiCheckboxInput {
  readonly id = input(`ui-checkbox-${nextId++}`);
  /** "Some of them": shows a dash and reads as mixed. Kept after a click until you change it. */
  readonly indeterminate = input(false, { transform: booleanAttribute });
  /** Your own descriptions, kept alongside the checkbox's. Set it as `aria-describedby="…"`, not `[attr.aria-describedby]`. */
  readonly ariaDescribedby = input<string>(undefined, { alias: 'aria-describedby' });

  readonly el = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  protected readonly field = inject(UiCheckbox);
  private readonly named = this.el.hasAttribute('aria-label') || this.el.hasAttribute('aria-labelledby');
  protected get labelledBy() {
    return !this.named && this.field.label() ? this.field.titleId : null;
  }
  protected readonly describedBy = computed(
    () => [this.ariaDescribedby(), ...this.field.describers()].filter(Boolean).join(' ') || null,
  );

  constructor() {
    effect(() => this.sync());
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

  /** A click clears the native flag; put it back until the app says otherwise. */
  protected sync() {
    this.el.indeterminate = this.indeterminate();
  }
}

@Component({
  selector: 'ui-checkbox',
  host: {
    '[attr.data-variant]': 'variant()',
    '[attr.data-invalid]': 'invalid() || null',
  },
  template: `
    <label class="row">
      <span class="ctl" style="position: relative; display: grid; place-items: center; block-size: var(--_lh)">
        <ng-content select="input" />
        <span class="box" aria-hidden="true" [attr.data-nudge]="nudge() || null" (animationend)="nudge.set(false)" (animationcancel)="nudge.set(false)">
          <svg viewBox="0 0 16 16" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="position: absolute; inset: 50% auto auto 50%; translate: -50% -50%; inline-size: var(--_g); block-size: var(--_g); stroke: var(--ui-checkbox-check, var(--ui-text-on-neutral))">
            <path class="tick" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" opacity="0" d="M4.6 8.4l2.3 2.3 4.5-5.2" />
            <path pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" opacity="0" d="M8 8h3" />
            <path pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" opacity="0" d="M8 8H5" />
          </svg>
        </span>
      </span>
      @if (label() || description()) {
        <span style="display: grid; min-inline-size: 0; overflow-wrap: anywhere">
          @if (label()) {<span [id]="titleId" [style.font-weight]="variant() === 'card' ? 'var(--ui-weight-medium)' : null">{{ label() }}</span>}
          @if (description()) {<span class="desc" [id]="descId">{{ description() }}</span>}
        </span>
      }
    </label>
    <p [class.ui-enter]="ready" [id]="errorId" aria-live="polite" [hidden]="!error()">{{ error() }}</p>
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_s: var(--ui-space-4);
      --_lh: var(--ui-leading-base);
      --_on: var(--ui-checkbox-fill, var(--ui-bg-neutral-solid));
      --_e: var(--ui-checkbox-edge, var(--ui-border-strong));
      --_bg: var(--ui-bg-surface);
      --_x: var(--ui-space-2-5);
      --_d: color-mix(in srgb, var(--ui-gray-1000) 6%, transparent);
      --_cb: var(--ui-bg-surface);
      --_g: var(--ui-space-4);
      --_l: 0 0 transparent;
      display: flex;
      flex-direction: column;
      gap: var(--ui-space-1);
      color: var(--ui-text);
      font: calc(var(--ui-text-base) + 0.5px * var(--_t)) / var(--_lh) var(--ui-font-sans);
    }
    :host(:has(:disabled)) { opacity: var(--ui-disabled-opacity); cursor: not-allowed; }
    :host(:has(:disabled)) .row { pointer-events: none; }
    :host([data-variant=card]:has(:checked)) { --_ce: var(--ui-border); --_cb: light-dark(var(--ui-gray-25), var(--ui-bg-subtle)); }
    .row { display: flex; align-items: flex-start; gap: var(--_x); inline-size: fit-content; cursor: pointer; }
    @media (hover: hover) { .row:hover { --_e: var(--ui-checkbox-edge-hover, color-mix(in srgb, var(--ui-text) 35%, var(--_bg))); --_l: 0 4px 12px -4px color-mix(in srgb, var(--ui-gray-1000) 14%, transparent); } }
    .box {
      position: relative;
      box-sizing: border-box;
      inline-size: var(--_s);
      block-size: var(--_s);
      border: 1px solid var(--_e);
      border-radius: var(--ui-checkbox-radius, calc(var(--ui-radius-sm) - 1.5px + 0.5px * var(--_t) + var(--_tr, 0px)));
      background: var(--_bg);
      box-shadow: 0 1px 1px var(--_d);
      transition: var(--ui-duration-2) var(--ui-ease-out);
      transition-property: background-color, border-color, scale;
    }
    :host(:has(:checked, :indeterminate)) .box { --_e: var(--_on); --_bg: var(--_on); }
    .row:active .box { scale: 0.9; }
    .ctl:has(:focus-visible) .box { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    :host([data-invalid]) .box { --_e: var(--ui-danger); }
    .box[data-nudge] { animation: ui-nudge calc(320ms * var(--ui-motion-scale)) var(--ui-ease-out); }
    :host(:has(:checked:not(:indeterminate))) .tick { stroke-dashoffset: 0; opacity: 1; transition: stroke-dashoffset calc(260ms * var(--ui-motion-scale)) var(--ui-ease-out) calc(40ms * var(--ui-motion-scale)); }
    :host(:has(:indeterminate)) path:not(.tick) { stroke-dashoffset: 0; opacity: 1; transition: stroke-dashoffset var(--ui-duration-3) var(--ui-ease-out); }
    .desc, p { font-size: calc(var(--ui-text-sm) + 0.5px * var(--_t)); line-height: calc(var(--ui-leading-xs) + 1px * var(--_t)); }
    .desc { color: var(--ui-text-muted); }
    p { margin: 0; padding-inline-start: calc(var(--_s) + var(--_x)); color: var(--ui-danger); }
    :host([data-variant=card]) .row {
      inline-size: auto;
      padding: calc(var(--ui-space-2-5) + 2px * var(--_t)) calc(var(--ui-space-3) + 2px * var(--_t));
      border-radius: calc(var(--ui-radius-md) + 4px * var(--_t));
      background: var(--_cb);
      box-shadow: 0 0 0 calc(0.5px + 0.5px * var(--_t)) var(--_ce, var(--ui-hairline)), 0 1px 2px var(--_d), var(--_l);
      transition: var(--ui-duration-3) var(--ui-ease-out);
    }
    @media (pointer: coarse) {
      :host { --_s: var(--ui-space-5); --_g: 18px; --_tr: 1px; --_lh: calc(var(--ui-leading-base) + 2px); font-size: calc(var(--ui-text-base) + 2px); }
    }
    @media (prefers-contrast: more) {
      :host { --_e: var(--ui-checkbox-edge, var(--ui-border-input)); }
    }
    @media (forced-colors: active) {
      :host { --_on: Highlight; --ui-checkbox-check: HighlightText; --_bg: Canvas; }
      .box { forced-color-adjust: none; }
      :host([data-invalid]) .box { border-width: 2px; }
      :host([data-variant=card]) .row { border: 1px solid; }
    }
  `,
})
export class UiCheckbox {
  /** Shown next to the box. Clicking it toggles. */
  readonly label = input<string>();
  /** A quiet line under the label. Screen readers hear it as the checkbox's description. */
  readonly description = input<string>();
  /** Marks the checkbox invalid and shows this message under it. */
  readonly error = input<string | null | undefined>();
  /** `card` makes the whole row a bordered card that toggles anywhere. */
  readonly variant = input<CheckboxVariant>('plain');

  protected readonly control = contentChild(UiCheckboxInput);
  readonly titleId = `ui-checkbox-title-${nextId++}`;
  readonly descId = `${this.titleId}-desc`;
  protected readonly errorId = `${this.titleId}-error`;

  readonly invalid = computed(() => !!this.error());
  readonly describers = computed(() => [this.description() ? this.descId : '', this.invalid() ? this.errorId : '']);
  protected readonly nudge = signal(false);
  protected ready = false;

  constructor() {
    let was: boolean | undefined;
    effect(() => {
      const now = this.invalid();
      if (now && was === false) this.nudge.set(true);
      was = now;
    });
    afterNextRender(() => {
      this.ready = true;
      const el = this.control()?.el;
      if (isDevMode() && el && !this.label() && !el.ariaLabel && !el.hasAttribute('aria-labelledby')) {
        console.warn('ui-checkbox: give it a label, or an aria-label on the input.', el);
      }
    });
  }
}
