// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Rating, from Ochre (https://ochreui.dev).
 * Needs ochre.css (`npx ochreui init`).
 *
 * <ui-rating aria-label="Rate this deploy" [formField]="form.stars" />
 * <ui-rating readonly [value]="4.3" size="sm" />
 * <ui-rating-thumbs aria-label="Rate this answer" [(value)]="vote" />
 * Stars preview on hover, a press sets the value and a second press clears it; the row is one tab stop.
 * Both work with signal forms, reactive forms, ngModel or [(value)]. Read-only stars show halves.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-rating-fill   filled star (default: amber)
 *   --ui-rating-empty  empty star (default: a quiet tint of the text color)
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
  forwardRef,
  inject,
  input,
  isDevMode,
  linkedSignal,
  model,
  output,
  signal,
  type WritableSignal,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR, NgControl } from '@angular/forms';
import { FORM_FIELD, type FormValueControl } from '@angular/forms/signals';

export type RatingSize = 'sm' | 'md' | 'lg';
export type ThumbsValue = 'up' | 'down' | null;

export interface RatingLabels {
  /** The group's name when you give it none. */
  group: string;
  /** Read-only stars with no value. */
  none: string;
}

export interface RatingThumbsLabels {
  up: string;
  down: string;
  group: string;
}

const LABELS: RatingLabels = { group: 'Rating', none: 'No rating' };
const THUMBS: RatingThumbsLabels = { up: 'Good response', down: 'Bad response', group: 'Rate this response' };
const STAR =
  'M10.6 3.77Q12 1.12 13.4 3.77L14.95 6.72Q15.61 7.96 16.99 8.2L20.27 8.76Q23.22 9.28 21.13 11.43L18.81 13.81Q17.84 14.82 18.03 16.2L18.51 19.5Q18.94 22.47 16.24 21.14L13.26 19.68Q12 19.06 10.74 19.68L7.76 21.14Q5.06 22.47 5.49 19.5L5.97 16.2Q6.16 14.82 5.19 13.81L2.87 11.43Q0.78 9.28 3.73 8.76L7.01 8.2Q8.39 7.96 9.05 6.72Z';
const THUMB = 'M7 10.5V20.5M7 10.5L10.6 3.6A2.1 2.1 0 0 1 14.6 4.9L13.9 9H19A2 2 0 0 1 21 11.3L19.7 18.8A2 2 0 0 1 17.7 20.5H4.5A1.5 1.5 0 0 1 3 19V12A1.5 1.5 0 0 1 4.5 10.5H7';

const bound = (v: unknown) => (v == null || v === '' ? undefined : Number(v));
const rate = (v: unknown) => (v == null || v === '' || Number.isNaN(Number(v)) ? null : Number(v));

/** 0 under reduced motion, otherwise the app's motion scale (1 by default). */
function motion(host: HTMLElement) {
  const view = host.ownerDocument.defaultView;
  if (!view?.matchMedia || view.matchMedia('(prefers-reduced-motion: reduce)').matches) return 0;
  const scale = parseFloat(view.getComputedStyle(host).getPropertyValue('--ui-motion-scale'));
  return Number.isNaN(scale) ? 1 : scale;
}

const rtl = (host: HTMLElement) => host.ownerDocument.defaultView?.getComputedStyle(host).direction === 'rtl';

/** Shared by both: the value through forms, the roving tab stop and the dev warning. */
@Directive()
abstract class Group<T> implements ControlValueAccessor {
  abstract readonly value: { (): T; set(v: T): void };
  /** The value now. Form writes land here without emitting `valueChange`. */
  abstract readonly state: WritableSignal<T>;
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly readonly = input(false, { transform: booleanAttribute });
  readonly required = input(false, { transform: booleanAttribute });
  readonly invalid = input(false, { transform: booleanAttribute });
  /** Pressing the chosen one again, or Delete, clears it. */
  readonly allowClear = input(true, { transform: booleanAttribute });
  /** Default: `md`, or `sm` for read-only stars. */
  readonly size = input<RatingSize>();
  /** Submits the value with a native form through a hidden input, empty when nothing is chosen. */
  readonly name = input('');
  readonly ariaLabel = input<string>(undefined, { alias: 'aria-label' });
  /** Emitted when focus leaves the group. */
  readonly touch = output<void>();

  protected readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly formDisabled = signal(false);
  protected readonly off = computed(() => this.disabled() || this.formDisabled());
  protected readonly focused = signal<unknown>(null);
  private onChange: (v: T) => void = () => {};
  private onTouched: () => void = () => {};
  private initial?: T;
  private readonly injector = inject(Injector);

  protected abstract readonly tag: string;

  constructor() {
    // defineProperty, not assignment: the server-side DOM makes focus read-only.
    Object.defineProperty(this.host, 'focus', { value: (options?: FocusOptions) => this.focus(options), configurable: true, writable: true });
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const el = this.host;
      this.initial = this.state();
      const root = el.getRootNode();
      const reset = (e: Event) => this.formReset(e);
      root.addEventListener('reset', reset);
      destroy.onDestroy(() => root.removeEventListener('reset', reset));
      if (isDevMode() && !this.readonly() && !this.ariaLabel() && !el.hasAttribute('aria-labelledby')) {
        console.warn(`${this.tag}: give it an aria-label or aria-labelledby that says what is being rated.`, el);
      }
    });
  }

  /** Focuses the chosen item, or the first. */
  focus(options?: FocusOptions) {
    this.host.querySelector<HTMLElement>('button[tabindex="0"]')?.focus(options);
  }

  protected commit(v: T) {
    this.state.set(v);
    this.value.set(v);
    this.onChange(v);
  }

  /** A native form reset puts back the first value with a name or a signal field (ending pristine); form directives reset their own. */
  protected formReset(e: Event) {
    if (e.target !== this.host.closest('form')) return;
    setTimeout(() => {
      if (e.defaultPrevented) return;
      const v = this.initial as T;
      const opts = { self: true, optional: true } as const;
      const signalField = this.injector.get(FORM_FIELD, null, opts);
      if (signalField) return signalField.state().reset(v);
      if (!this.name() || (this.injector.get(NgControl, null, opts) as { formDirective?: unknown } | null)?.formDirective) return;
      if (this.state() !== v) this.commit(v);
    });
  }

  protected left(event: FocusEvent) {
    if (this.host.contains(event.relatedTarget as Node | null)) return;
    this.focused.set(null);
    this.onTouched();
    this.touch.emit();
  }

  protected item(i: number) {
    return this.host.querySelectorAll<HTMLElement>('button')[i];
  }

  abstract writeValue(v: unknown): void;

  registerOnChange(fn: (v: T) => void) {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void) {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean) {
    this.formDisabled.set(disabled);
  }
}

@Component({
  selector: 'ui-rating',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => UiRating), multi: true }],
  host: {
    '[attr.role]': "readonly() ? 'img' : 'radiogroup'",
    '[attr.aria-label]': 'groupLabel()',
    '[attr.aria-required]': '(!readonly() && required()) || null',
    '[attr.aria-invalid]': '(!readonly() && invalid()) || null',
    '[attr.aria-disabled]': '(!readonly() && off()) || null',
    '[attr.data-size]': "size() ?? (readonly() ? 'sm' : 'md')",
    '[attr.data-readonly]': 'readonly() || null',
    '[attr.data-disabled]': 'off() || null',
    '(keydown)': 'key($event)',
    '(pointerleave)': 'hover.set(null)',
    '(focusout)': 'left($event)',
  },
  template: `
    @for (i of stars(); track i) {
      @if (readonly()) {
        <span class="s" [style.--_f]="fill(i)"><span class="g" aria-hidden="true"><svg class="e" viewBox="0 0 24 24" focusable="false"><path [attr.d]="star" /></svg><svg class="f" viewBox="0 0 24 24" focusable="false"><path [attr.d]="star" /></svg></span></span>
      } @else {
        <button type="button" role="radio" class="s" [attr.aria-checked]="current() === i" [attr.aria-label]="label(i)"
          [tabindex]="i === stop() ? 0 : -1" [disabled]="off()" [style.--_f]="fill(i)"
          (pointerenter)="enter($event, i)" (focus)="focused.set(i)" (click)="press(i)"><span class="g" aria-hidden="true"><svg class="e" viewBox="0 0 24 24" focusable="false"><path [attr.d]="star" /></svg><svg class="f" viewBox="0 0 24 24" focusable="false"><path [attr.d]="star" /></svg></span></button>
      }
    }
    @if (name() && !readonly()) {<input type="hidden" [name]="name()" [value]="current() ?? ''" />}
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_g: calc(var(--ui-icon-md) + 2px + 2px * var(--_t));
      --_b: max(var(--_g) + 6px, var(--ui-space-6));
      --_gap: var(--ui-space-0-5);
      --_e: var(--ui-rating-empty, color-mix(in srgb, var(--ui-text) 15%, transparent));
      display: inline-flex;
      flex-wrap: nowrap;
      gap: var(--_gap);
      vertical-align: middle;
    }
    :host([data-size='sm']) { --_g: calc(var(--ui-icon-sm) + 2px * var(--_t)); }
    :host([data-size='lg']) { --_g: calc(var(--ui-icon-xl) + 2px * var(--_t)); }
    :host([data-readonly]) { --_gap: 1px; --_b: var(--_g); }
    :host([data-disabled]) { opacity: var(--ui-disabled-opacity); }
    .s {
      all: unset;
      flex: none;
      display: grid;
      place-items: center;
      inline-size: var(--_b);
      block-size: var(--_b);
      border-radius: calc(var(--ui-radius-sm) + 2px * var(--_t));
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
    }
    span.s { cursor: default; }
    .s:disabled { cursor: not-allowed; }
    .s:focus-visible { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    .g { display: grid; inline-size: var(--_g); block-size: var(--_g); transition: transform var(--ui-duration-2) var(--ui-ease-out); }
    svg { display: block; grid-area: 1 / 1; inline-size: 100%; block-size: 100%; }
    .e { fill: var(--_e); clip-path: inset(0 0 0 calc(var(--_f) * 100%)); transition: fill var(--ui-duration-2) var(--ui-ease-out); }
    .f { fill: var(--ui-rating-fill, var(--ui-hue-amber)); clip-path: inset(0 calc(100% - var(--_f) * 100%) 0 0); }
    :host(:dir(rtl)) .e { clip-path: inset(0 calc(var(--_f) * 100%) 0 0); }
    :host(:dir(rtl)) .f { clip-path: inset(0 0 0 calc(100% - var(--_f) * 100%)); }
    @media (hover: hover) {
      .s:not(:disabled):hover .e { fill: color-mix(in srgb, var(--ui-text) 8%, var(--_e)); }
    }
    @media (hover: hover) and (prefers-reduced-motion: no-preference) {
      .s:not(:disabled):hover .g { transform: scale(1.12); }
    }
    @media (prefers-reduced-motion: no-preference) {
      .s:not(:disabled):active .g { transform: scale(0.9); }
    }
    @container style(--ui-motion-scale: 0) {
      .g { transform: none !important; }
    }
    @media (pointer: coarse) {
      :host(:not([data-readonly])) { --_gap: max(0px, var(--ui-control-h-touch-min) - var(--_b)); --_b: max(var(--_g) + 6px, var(--ui-space-8)); }
      button.s { position: relative; }
      button.s::after { content: ''; position: absolute; inset: min(0px, 50% - var(--ui-control-h-touch-min) / 2); }
    }
    @media (prefers-contrast: more) {
      :host { --_e: var(--ui-rating-empty, var(--ui-border-input)); }
    }
    @media (forced-colors: active) {
      .e { fill: none; stroke: CanvasText; stroke-width: 1.5px; }
      .f { fill: Highlight; }
      :host([data-disabled]) .e { stroke: GrayText; }
      :host([data-disabled]) .f { fill: GrayText; }
    }
  `,
})
export class UiRating extends Group<number | null> implements FormValueControl<number | null> {
  /** 1 to `max`, or `null` for none. Read-only, it may be a fraction, drawn to the nearest half. */
  readonly value = model<number | null>(null);
  readonly state = linkedSignal(() => this.value());
  /** How many stars, 1 to 50, on one line. With signal forms, set it with the schema's `max()`. */
  readonly max = input<number | undefined, unknown>(5, { transform: bound });
  /** How each star, and the read-only value, is read out. Default: "3 out of 5". */
  readonly valueLabel = input<(value: number, max: number) => string>((v, max) => `${v} out of ${max}`);
  /** Words to translate: `group` ("Rating") and `none` ("No rating"). */
  readonly labels = input<Partial<RatingLabels>>({});

  protected readonly tag = 'ui-rating';
  protected readonly star = STAR;
  protected readonly hover = signal<number | null>(null);
  protected readonly count = computed(() => Math.min(50, Math.max(1, Math.round(this.max() ?? 5) || 5)));
  protected readonly stars = computed(() => Array.from({ length: this.count() }, (_, i) => i + 1));
  protected readonly t = computed(() => ({ ...LABELS, ...this.labels() }));
  /** The whole-star value shown by the buttons. */
  readonly current = computed(() => {
    const v = this.state();
    return v === null || !(v > 0) ? null : Math.min(this.count(), Math.max(1, Math.round(v)));
  });
  protected readonly stop = computed(() => (this.focused() as number | null) ?? this.current() ?? 1);
  protected readonly groupLabel = computed(() => {
    if (!this.readonly()) return this.ariaLabel() ?? this.t().group;
    const v = this.state();
    const text = v === null ? this.t().none : this.valueLabel()(Math.round(Math.min(Math.max(v, 0), this.count()) * 10) / 10, this.count());
    return [this.ariaLabel(), text].filter(Boolean).join(', ');
  });

  protected label(i: number) {
    return this.valueLabel()(i, this.count());
  }

  protected fill(i: number) {
    if (this.readonly()) {
      const v = Math.round(Math.min(Math.max(this.state() ?? 0, 0), this.count()) * 2) / 2;
      return Math.min(1, Math.max(0, v - i + 1));
    }
    return i <= (this.hover() ?? this.current() ?? 0) ? 1 : 0;
  }

  protected enter(event: PointerEvent, i: number) {
    if (event.pointerType === 'mouse' && !this.off()) this.hover.set(i);
  }

  protected press(i: number) {
    if (this.off() || this.readonly()) return;
    if (this.current() !== i) return this.set(i);
    if (!this.allowClear()) return;
    this.hover.set(null);
    this.commit(null);
  }

  private set(v: number) {
    this.commit(v);
    const k = motion(this.host);
    if (!k) return;
    this.host.querySelectorAll<HTMLElement>('.g').forEach((g, i) => {
      if (i < v) {
        g.animate?.([{ scale: 0.6 }, { scale: 1.22, offset: 0.5 }, { scale: 1 }], {
          duration: 420 * k,
          delay: i * 40 * k,
          easing: 'ease-out',
          fill: 'backwards',
        });
      }
    });
  }

  protected key(e: KeyboardEvent) {
    if (this.readonly() || this.off()) return;
    this.hover.set(null);
    const cur = this.current();
    const dir = rtl(this.host) ? -1 : 1;
    const by = (d: number) => (cur === null ? 1 : Math.min(this.count(), Math.max(1, cur + d)));
    const next: Record<string, () => number | null> = {
      ArrowRight: () => by(dir),
      ArrowLeft: () => by(-dir),
      ArrowUp: () => by(1),
      ArrowDown: () => by(-1),
      Home: () => 1,
      End: () => this.count(),
    };
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (!this.allowClear() || cur === null) return;
      e.preventDefault();
      return this.commit(null);
    }
    const go = next[e.key];
    if (!go) return;
    e.preventDefault();
    const v = go()!;
    if (v !== cur) this.set(v);
    this.item(v - 1)?.focus();
  }

  writeValue(v: unknown) {
    this.state.set(rate(v));
  }
}

@Component({
  selector: 'ui-rating-thumbs',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => UiRatingThumbs), multi: true }],
  host: {
    role: 'radiogroup',
    '[attr.aria-label]': 'ariaLabel() ?? t().group',
    '[attr.aria-required]': 'required() || null',
    '[attr.aria-invalid]': 'invalid() || null',
    '[attr.aria-disabled]': 'off() || null',
    '[attr.aria-readonly]': 'readonly() || null',
    '[attr.data-size]': "size() ?? 'md'",
    '[attr.data-readonly]': 'readonly() || null',
    '(keydown)': 'key($event)',
    '(focusout)': 'left($event)',
  },
  template: `
    @for (k of kinds; track k) {
      <button type="button" role="radio" class="ui-btn-icon ui-hit b" [attr.aria-checked]="state() === k" [attr.aria-label]="t()[k]"
        [tabindex]="k === stop() ? 0 : -1" [disabled]="off()" (focus)="focused.set(k)" (click)="press(k)">
        <span class="g" aria-hidden="true">
          <svg class="ui-icon" viewBox="0 0 24 24" focusable="false" [attr.data-down]="k === 'down' || null"><path [attr.d]="thumb" /></svg>
        </span>
      </button>
    }
    @if (name()) {<input type="hidden" [name]="name()" [value]="state() ?? ''" />}
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_bs: calc(var(--ui-space-6) + 4px);
      --_i: calc(var(--ui-icon-md) + 2px * var(--_t));
      display: inline-flex;
      gap: 1px;
      vertical-align: middle;
    }
    :host([data-size='sm']) { --_bs: var(--ui-space-6); --_i: calc(var(--ui-icon-sm) + 2px * var(--_t)); }
    :host([data-size='lg']) { --_bs: var(--ui-space-8); --_i: calc(var(--ui-icon-md) + 2px + 2px * var(--_t)); }
    .b { --_s: calc(var(--_bs) + 4px * var(--_t)); border-radius: calc(var(--ui-radius-sm) + 3px * var(--_t)); }
    .b:focus-visible { outline-offset: var(--ui-focus-offset); }
    .b[aria-checked='true'] { background: color-mix(in srgb, var(--ui-text) 10%, transparent); color: var(--ui-text); }
    @media (hover: hover) { .b[aria-checked='true']:hover { background: color-mix(in srgb, var(--ui-text) 10%, transparent); color: var(--ui-text); } }
    .b[aria-checked='true'] path { fill: currentColor; }
    .b:disabled { cursor: not-allowed; }
    :host([data-readonly]) .b { cursor: default; }
    @media (hover: hover) { :host([data-readonly]) .b:not([aria-checked='true']):hover { background: none; color: var(--ui-icon); } }
    .g { display: grid; }
    svg { inline-size: var(--_i); block-size: var(--_i); }
    path { transition: fill var(--ui-duration-2) var(--ui-ease-out); }
    [data-down] { rotate: 180deg; }
    @media (pointer: coarse) {
      :host { --_hs: max(var(--_bs) + 4px * var(--_t), var(--ui-space-8)); gap: max(0px, var(--ui-control-h-touch-min) - var(--_hs)); }
      .b { --_s: var(--_hs); }
    }
    @media (forced-colors: active) {
      .b[aria-checked='true'] { color: Highlight; }
    }
  `,
})
export class UiRatingThumbs extends Group<ThumbsValue> implements FormValueControl<ThumbsValue> {
  /** `'up'`, `'down'`, or `null` for no vote. */
  readonly value = model<ThumbsValue>(null);
  readonly state = linkedSignal(() => this.value());
  /** The buttons' names and the group's default name, to translate them. */
  readonly labels = input<Partial<RatingThumbsLabels>>({});

  protected readonly tag = 'ui-rating-thumbs';
  protected readonly thumb = THUMB;
  protected readonly kinds = ['up', 'down'] as const;
  protected readonly t = computed(() => ({ ...THUMBS, ...this.labels() }));
  protected readonly stop = computed(() => (this.focused() as ThumbsValue) ?? this.state() ?? 'up');

  protected press(k: 'up' | 'down') {
    if (this.off() || this.readonly()) return;
    if (this.state() !== k) return this.set(k);
    if (this.allowClear()) this.commit(null);
  }

  private set(k: 'up' | 'down') {
    this.commit(k);
    const m = motion(this.host);
    if (!m) return;
    const tilt = rtl(this.host) ? 12 : -12;
    this.host.querySelectorAll<HTMLElement>('.g')[k === 'up' ? 0 : 1]?.animate?.(
      [{ scale: 0.8 }, { scale: 1.15, rotate: `${tilt}deg`, offset: 0.45 }, { scale: 1, rotate: '0deg' }],
      { duration: 460 * m, easing: 'ease-out' },
    );
  }

  protected key(e: KeyboardEvent) {
    if (this.off()) return;
    const at = (this.focused() as ThumbsValue) ?? this.state() ?? 'up';
    let next: 'up' | 'down';
    if (/^Arrow(Left|Right|Up|Down)$/.test(e.key)) next = at === 'up' ? 'down' : 'up';
    else if (e.key === 'Home') next = 'up';
    else if (e.key === 'End') next = 'down';
    else if (e.key === 'Delete' || e.key === 'Backspace') {
      if (this.readonly() || !this.allowClear() || this.state() === null) return;
      e.preventDefault();
      return this.commit(null);
    } else return;
    e.preventDefault();
    if (!this.readonly() && next !== this.state()) this.set(next);
    this.item(next === 'up' ? 0 : 1)?.focus();
  }

  writeValue(v: unknown) {
    this.state.set(v === 'up' || v === 'down' ? v : null);
  }
}
