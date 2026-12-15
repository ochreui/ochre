// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Number Input, from Ochre (https://ochreui.dev).
 * Needs ochre.css (`npx ochreui init`).
 *
 * <ui-number-input label="Replicas" unit="pods"><input uiNumberInput [formField]="form.replicas" min="1" max="20" /></ui-number-input>
 * Your own <input> goes inside. It shows "32,000" but the form gets 32000; − and + step it and repeat while held.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-text-field-edge         resting edge (default: the hairline), shared with Text Field
 *   --ui-text-field-edge-hover   edge on hover
 *   --ui-text-field-edge-focus   edge while focused (default: the input border, 3:1 or more)
 *   --ui-text-field-radius       corners (default 7px; Classic 10px)
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  Directive,
  ElementRef,
  Injector,
  LOCALE_ID,
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  computed,
  contentChild,
  effect,
  forwardRef,
  inject,
  input,
  isDevMode,
  linkedSignal,
  model,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR, NgControl } from '@angular/forms';
import { FORM_FIELD } from '@angular/forms/signals';

export type NumberInputSize = 'sm' | 'md' | 'lg';

export interface NumberInputLabels {
  optional: string;
  decrease: string;
  increase: string;
}

const LABELS: NumberInputLabels = { optional: 'Optional', decrease: 'Decrease', increase: 'Increase' };

let nextId = 0;

const bound = (v: unknown) => (v == null || v === '' ? undefined : Number(v));
const ascii = (s: string) => s.replace(/[\uff01-\uff5e]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
const decimals = (n: number) => {
  const [, frac = ''] = String(n).split('.');
  return frac.length;
};

/** Put it on the `<input>` inside a `<ui-number-input>`. It parses, formats, clamps and steps the number. */
@Directive({
  selector: 'input[uiNumberInput]',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => UiNumber), multi: true }],
  host: {
    class: 'ui-input',
    type: 'text',
    role: 'spinbutton',
    dir: 'ltr',
    autocomplete: 'off',
    autocorrect: 'off',
    spellcheck: 'false',
    style: 'flex: 0 1 auto; min-inline-size: 1ch; field-sizing: content; outline: 0; font-variant-numeric: tabular-nums',
    '[id]': 'id()',
    '[size]': 'size()',
    '[attr.name]': 'null',
    '[attr.inputmode]': 'inputMode()',
    '[attr.aria-valuenow]': 'current()',
    '[attr.aria-valuemin]': 'min() ?? null',
    '[attr.aria-valuemax]': 'max() ?? null',
    '[attr.aria-valuetext]': 'valueText()',
    '[attr.aria-describedby]': 'describedBy()',
    '[attr.aria-invalid]': 'field.invalid() || null',
    '(input)': 'typed($event)',
    '(compositionend)': 'typed()',
    '(blur)': 'commit(); touched()',
    '(keydown)': 'key($event)',
  },
})
export class UiNumber implements ControlValueAccessor {
  /** The number; `null` when empty. Bind `[(value)]`, `[formField]`, `formControlName` or `ngModel`. */
  readonly value = model<number | null>(null);
  /** What the field holds now. Form writes land here without emitting `valueChange`. */
  readonly current = linkedSignal(() => this.value());
  readonly min = input<number | undefined, unknown>(undefined, { transform: bound });
  readonly max = input<number | undefined, unknown>(undefined, { transform: bound });
  /** What − / + and the arrow keys add or remove. Steps land on multiples of it, counted from `min`. */
  readonly step = input(1, { transform: (v: unknown) => bound(v) || 1 });
  /** What Page Up / Page Down add or remove, landing on the step grid. Default: ten steps. */
  readonly largeStep = input<number | undefined, unknown>(undefined, { transform: bound });
  /** Display and typing locale. Default: the app's LOCALE_ID. */
  readonly locale = input<string>();
  /** How the value is shown, e.g. `{ minimumFractionDigits: 2, maximumFractionDigits: 2 }` or `{ style: 'percent' }`. */
  readonly format = input<Intl.NumberFormatOptions>();
  /** Submits the plain number (4000, not "4,000") with the form, through a hidden input. */
  readonly name = input<string>();
  readonly id = input(`ui-number-input-${nextId++}`);
  /** Your own descriptions, kept alongside the field's. Set it as `aria-describedby="…"`, not `[attr.aria-describedby]`. */
  readonly ariaDescribedby = input<string>(undefined, { alias: 'aria-describedby' });

  readonly el = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  protected readonly field = inject(UiNumberInput);
  private readonly appLocale = inject(LOCALE_ID);
  private readonly destroy = inject(DestroyRef);
  readonly disabled = signal(false);
  readonly readOnly = signal(false);
  private readonly text = signal('');
  private committed: number | null = null;
  private initial: number | null = null;
  private readonly injector = inject(Injector);
  private roll?: Animation;
  private onChange: (v: number | null) => void = () => {};
  private onTouched: () => void = () => {};

  readonly fmt = computed(
    () =>
      new Intl.NumberFormat(
        this.locale() ?? this.appLocale,
        this.format() ?? { maximumFractionDigits: Math.max(decimals(this.step()), 3) },
      ),
  );
  private readonly marks = computed(() => {
    const parts = this.fmt().formatToParts(-12345.6);
    const of = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
    return { group: of('group'), decimal: of('decimal') || '.' };
  });
  private readonly percent = computed(() => this.fmt().resolvedOptions().style === 'percent');
  protected readonly size = computed(() => Math.max(1, this.text().length));
  protected readonly inputMode = computed(() => {
    const min = this.min();
    if (min === undefined || min < 0) return 'text';
    return decimals(this.step()) || this.format()?.maximumFractionDigits || this.percent() ? 'decimal' : 'numeric';
  });
  protected readonly valueText = computed(() => {
    const v = this.current();
    return v === null ? null : [this.field.prefix(), this.display(v), this.field.unit()].filter(Boolean).join(' ');
  });
  readonly atMin = computed(() => this.current() !== null && this.min() !== undefined && this.current()! <= this.min()!);
  readonly atMax = computed(() => this.current() !== null && this.max() !== undefined && this.current()! >= this.max()!);
  protected readonly describedBy = computed(
    () => [this.ariaDescribedby(), ...this.field.describers()].filter(Boolean).join(' ') || null,
  );

  constructor() {
    effect(() => {
      const v = this.current();
      this.fmt();
      untracked(() => this.show(v));
    });
    afterNextRender(() => {
      const el = this.el;
      const read = () => {
        this.disabled.set(el.disabled);
        this.readOnly.set(el.readOnly);
      };
      read();
      this.initial = this.current();
      const root = el.getRootNode();
      const reset = (e: Event) => this.reset(e);
      root.addEventListener('reset', reset);
      this.destroy.onDestroy(() => root.removeEventListener('reset', reset));
      const view = el.ownerDocument.defaultView;
      if (!view?.MutationObserver) return;
      const watch = new view.MutationObserver(read);
      watch.observe(el, { attributes: true, attributeFilter: ['disabled', 'readonly'] });
      this.destroy.onDestroy(() => watch.disconnect());
    });
  }

  display(v: number | null) {
    return v === null ? '' : this.fmt().format(v);
  }

  /** Reads text as a number in the field's locale: group marks and spaces are ignored, `null` when empty. */
  parse(text: string): number | null {
    const { group, decimal } = this.marks();
    let s = ascii(text).replace(/[\s  ]/g, '');
    if (group) s = s.split(group).join('');
    s = s.split(decimal).join('.').replace(/[−‒–]/g, '-').replace(/[^0-9.-]/g, '');
    if (!s || s === '-' || s === '.') return null;
    const n = parseFloat(s.replace(/(?!^)-/g, ''));
    if (Number.isNaN(n)) return null;
    return this.percent() ? n / 100 : n;
  }

  private clamp(v: number) {
    const [min, max] = [this.min(), this.max()];
    return Math.min(max ?? Infinity, Math.max(min ?? -Infinity, v));
  }

  private round(v: number) {
    const digits = this.fmt().resolvedOptions().maximumFractionDigits ?? 3;
    return +v.toFixed(Math.min(20, digits + (this.percent() ? 2 : 0)));
  }

  private show(v: number | null) {
    this.committed = v;
    const text = this.display(v);
    if (this.el.value !== text) this.el.value = text;
    this.text.set(text);
  }

  private set(v: number | null) {
    if (v === this.current()) return this.show(v);
    this.current.set(v);
    this.value.set(v);
    this.onChange(v);
    this.show(v);
  }

  protected typed(e?: Event) {
    if ((e as InputEvent | undefined)?.isComposing) return;
    const el = this.el;
    const { group, decimal } = this.marks();
    const allowed = new Set(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '-', '−', ' ', group, decimal, this.percent() ? '%' : '']);
    const clean = [...ascii(el.value)].filter((c) => allowed.has(c) || /\s/.test(c)).join('');
    if (clean !== el.value) {
      const at = (el.selectionStart ?? clean.length) - (el.value.length - clean.length);
      el.value = clean;
      el.setSelectionRange(Math.max(0, at), Math.max(0, at));
    }
    this.text.set(clean);
  }

  /** Parses, clamps and rounds what was typed, then shows it formatted. */
  commit() {
    const raw = this.parse(this.el.value);
    const v = raw === null ? null : this.round(this.clamp(raw));
    if (v !== this.current() || this.el.value !== this.display(v)) {
      this.set(v);
      this.el.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  protected touched() {
    this.onTouched();
  }

  /** Moves one step (or `largeStep` with `large`) up or down. Returns false at a limit. */
  stepBy(dir: 1 | -1, large = false): boolean {
    if (this.disabled() || this.readOnly()) return false;
    this.commit();
    const v = this.current();
    const [min, max] = [this.min(), this.max()];
    const size = large ? (this.largeStep() ?? this.step() * 10) : this.step();
    const grid = min ?? 0;
    let next: number;
    if (v === null) next = this.clamp(min ?? 0);
    else {
      const step = this.step();
      const k = (v - grid) / step;
      next = large
        ? grid + Math.round((v + dir * size - grid) / step) * step
        : grid + (dir > 0 ? Math.floor(k + 1e-9) + 1 : Math.ceil(k - 1e-9) - 1) * step;
      next = +next.toFixed(Math.max(decimals(size), decimals(grid), decimals(this.step())));
      next = this.clamp(next);
    }
    if (next === v || (dir > 0 && max !== undefined && v !== null && v >= max) || (dir < 0 && min !== undefined && v !== null && v <= min)) {
      return false;
    }
    this.set(next);
    this.el.dispatchEvent(new Event('input', { bubbles: true }));
    this.animate(dir);
    return true;
  }

  private animate(dir: number) {
    const motion = this.field.motion();
    if (!motion || !this.el.animate) return;
    this.roll?.cancel();
    this.roll = this.el.animate(
      [{ transform: `translateY(${dir * 5}px)`, opacity: 0.35, filter: 'blur(1.5px)' }, {}],
      { duration: 220 * motion, easing: 'ease-out' },
    );
  }

  protected key(e: KeyboardEvent) {
    if (e.isComposing) return;
    const [min, max] = [this.min(), this.max()];
    const go = (fn: () => unknown) => {
      e.preventDefault();
      fn();
    };
    switch (e.key) {
      case 'ArrowUp':
        return go(() => this.stepBy(1));
      case 'ArrowDown':
        return go(() => this.stepBy(-1));
      case 'PageUp':
        return go(() => this.stepBy(1, true));
      case 'PageDown':
        return go(() => this.stepBy(-1, true));
      case 'Home':
        if (min !== undefined && !this.readOnly()) go(() => this.set(min));
        return;
      case 'End':
        if (max !== undefined && !this.readOnly()) go(() => this.set(max));
        return;
      case 'Enter':
        return this.commit();
      case 'Escape':
        if (this.el.value === this.display(this.committed)) return;
        e.preventDefault();
        e.stopPropagation();
        return this.show(this.committed);
    }
  }

  /** A native form reset puts back the input's value attribute; signal forms end pristine, form directives reset their own. */
  protected reset(e: Event) {
    if (e.target !== this.el.form) return;
    setTimeout(() => {
      if (e.defaultPrevented) return;
      const opts = { self: true, optional: true } as const;
      const signalField = this.injector.get(FORM_FIELD, null, opts);
      signalField?.state().reset(this.initial);
      if (signalField || (this.injector.get(NgControl, null, opts) as { formDirective?: unknown } | null)?.formDirective) this.show(this.current());
      else this.set(this.parse(this.el.defaultValue));
    });
  }

  writeValue(v: unknown) {
    const n = v === null || v === undefined || v === '' ? null : Number(v);
    this.current.set(Number.isNaN(n) ? null : n);
  }

  registerOnChange(fn: (v: number | null) => void) {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void) {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean) {
    this.el.disabled = disabled;
    this.disabled.set(disabled);
  }
}

/** Marks a 16px icon placed before the value: `<svg uiNumberInputPrefix>`. */
@Directive({ selector: '[uiNumberInputPrefix]', host: { class: 'ui-tf-affix', 'aria-hidden': 'true' } })
export class UiNumberInputPrefix {}

const space = (n: string) => `var(--ui-space-${n})`;
const SIZES: Record<NumberInputSize, Record<string, string>> = {
  sm: { '--_h0': 'var(--ui-control-h-sm)', '--_ht': `calc(${space('8')} + ${space('1')})` },
  md: { '--_h0': 'var(--ui-control-h-md)', '--_ht': space('10') },
  lg: { '--_h0': `calc(var(--ui-control-h-md) + ${space('1')})`, '--_ht': `calc(${space('10')} + ${space('1')})` },
};

@Component({
  selector: 'ui-number-input',
  host: {
    '[attr.data-size]': 'size()',
    '[attr.data-invalid]': 'invalid() || null',
    '[attr.data-readonly]': 'control()?.readOnly() || null',
    '[attr.data-disabled]': 'control()?.disabled() || null',
    '[style]': 'sizes[size()]',
  },
  template: `
    @if (label()) {
      <div class="top">
        <label [for]="control()?.id()">{{ label() }}@if (optional()) {<span class="ui-sr"> ({{ t().optional }})</span>}</label>
        @if (optional()) {<span class="opt" aria-hidden="true">{{ t().optional }}</span>}
      </div>
    }
    <div class="box" [attr.data-nudge]="nudge() || null" (pointerdown)="focusInput($event)" (animationend)="$event.target === $event.currentTarget && nudge.set(false)" (animationcancel)="$event.target === $event.currentTarget && nudge.set(false)">
      @if (prefix()) {<span class="aff pre" aria-hidden="true">{{ prefix() }}</span>}
      <ng-content select="[uiNumberInputPrefix]" />
      <ng-content select="input" />
      @if (unit()) {<span class="aff" aria-hidden="true" style="margin-inline-start: var(--ui-space-1-5)">{{ unit() }}</span>}
      <span class="steps" style="--ui-icon: color-mix(in srgb, var(--ui-text-muted) 75%, var(--ui-bg-surface))">
        @for (b of buttons; track b.dir) {
          <button type="button" class="ui-btn-icon ui-hit-y" tabindex="-1" [attr.aria-label]="t()[b.label]" [attr.aria-controls]="control()?.id()"
            [attr.aria-disabled]="(b.dir < 0 ? control()?.atMin() : control()?.atMax()) || null" [disabled]="!editable()"
            (pointerdown)="hold($event, b.dir)" (pointerup)="release()" (pointerleave)="release()" (pointercancel)="release()" (click)="tap($event, b.dir)">
            <svg class="ui-icon" viewBox="0 0 16 16" aria-hidden="true" style="stroke-width: calc(var(--ui-icon-stroke) * 0.8)"><path [attr.d]="b.dir < 0 ? 'M2 8h12' : 'M2 8h12M8 2v12'" /></svg>
          </button>
        }
      </span>
    </div>
    <div class="foot" [class.ui-sr]="!message()">
      <p #msg [id]="messageId" dir="auto" aria-live="polite">{{ message() }}</p>
    </div>
    @if (control()?.name(); as name) {<input type="hidden" [name]="name" [value]="control()?.current() ?? ''" />}
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_ph: var(--ui-text-placeholder);
      --_pd: 0%;
      --_h: calc(var(--_h0) + var(--ui-space-1) * var(--_t));
      --_e: var(--ui-text-field-edge, var(--ui-hairline));
      --_w: calc(0.5px + 0.5px * var(--_t));
      --_fill: var(--ui-bg-surface);
      display: flex;
      flex-direction: column;
      gap: calc(var(--ui-space-1-5) + 1px * var(--_t));
      min-inline-size: 0;
      color: var(--ui-text);
      font: var(--ui-text-base) / var(--ui-leading-base) var(--ui-font-sans);
    }
    .top { display: flex; align-items: baseline; gap: var(--ui-space-1-5); padding-inline: calc(2px * var(--_t)); }
    label { font-weight: var(--ui-weight-medium); }
    .opt, .foot { color: var(--ui-text-muted); font-size: calc(var(--ui-text-sm) + 0.5px * var(--_t)); line-height: calc(var(--ui-leading-xs) + 1px * var(--_t)); }
    .box {
      --ui-text-placeholder: color-mix(in srgb, var(--ui-text) var(--_pd), var(--_ph));
      display: flex;
      align-items: center;
      gap: var(--ui-space-1);
      box-sizing: border-box;
      block-size: var(--_h);
      padding-inline: calc(var(--ui-space-2-5) + 2px * var(--_t) - 1px) calc(var(--ui-space-1) + 1px * var(--_t) - 1px);
      border: 1px solid transparent;
      border-radius: var(--ui-text-field-radius, calc(var(--ui-radius-sm) + 1px + 3px * var(--_t)));
      background: var(--_fill);
      box-shadow: 0 0 0 var(--_w) var(--_e), 0 1px 2px color-mix(in srgb, var(--ui-gray-1000) 6%, transparent);
      font-size: calc(var(--ui-text-base) + 0.5px * var(--_t));
      cursor: text;
      transition: var(--ui-duration-2) var(--ui-ease-out);
      transition-property: box-shadow, background;
    }
    @media (hover: hover) { .box:hover { --_e: var(--ui-text-field-edge-hover, color-mix(in srgb, var(--ui-text) 18%, transparent)); } }
    .box:has(input:focus) { --_w: 1px; --_e: var(--ui-text-field-edge-focus, var(--ui-border-input)); }
    :host([data-invalid]) .box {
      --_w: 1px;
      --_e: color-mix(in srgb, var(--ui-danger) 55%, transparent);
      --_fill: color-mix(in srgb, var(--ui-danger-soft) calc(50% * var(--_t)), var(--ui-bg-surface));
      --_pd: calc(10% * var(--_t));
    }
    :host([data-invalid]) .box:has(input:focus) { --_e: var(--ui-danger); }
    :host([data-readonly]) .box { --_fill: var(--ui-bg-subtle); --_pd: 10%; }
    :host([data-disabled]) { opacity: var(--ui-disabled-opacity); }
    :host([data-disabled]) .box { cursor: not-allowed; --_e: var(--ui-hairline); }
    :host([data-disabled]) .steps button { opacity: 1; }
    .box[data-nudge] { animation: ui-nudge calc(320ms * var(--ui-motion-scale)) var(--ui-ease-out); }
    .aff { color: var(--ui-text-muted); white-space: nowrap; }
    .pre { margin-inline-end: calc(var(--ui-space-0-5) * -1); }
    .steps { display: flex; gap: var(--ui-space-0-5); margin-inline-start: auto; }
    .steps [aria-disabled='true'] { opacity: var(--ui-disabled-opacity); cursor: default; background: none; color: var(--ui-icon); }
    .foot { padding-inline: calc(2px * var(--_t)); }
    p { margin: 0; }
    :host([data-invalid]) p { color: var(--ui-danger); }
    @media (pointer: coarse) {
      :host { --_h: calc(var(--_ht) + var(--ui-space-1) * var(--_t)); }
      .box { font-size: var(--ui-text-field-touch); }
      .steps button { inline-size: var(--ui-control-h-touch-min); touch-action: manipulation; user-select: none; }
    }
    @media (forced-colors: active) {
      .box { border-color: CanvasText; }
      .box:has(input:focus) { outline: 2px solid Highlight; }
      :host([data-invalid]) .box { outline: 1px solid CanvasText; }
      .steps [aria-disabled='true'] { color: GrayText; }
    }
  `,
})
export class UiNumberInput {
  /** Shown above the input. Clicking it focuses the input. */
  readonly label = input<string>();
  /** A quiet line under the input. The error takes its place while there is one. */
  readonly hint = input<string>();
  /** Marks the field invalid and shows this message where the hint was. */
  readonly error = input<string | null | undefined>();
  /** Quiet text before the value, such as "$". For an icon, use `uiNumberInputPrefix`. */
  readonly prefix = input<string>();
  /** Quiet text right after the value, such as "tokens" or "ms". Screen readers hear it with the value. */
  readonly unit = input<string>();
  /** 28, 32 or 36px tall; Classic 32, 36 or 40px. Taller, with 16px text, on touch screens. */
  readonly size = input<NumberInputSize>('md');
  /** Adds "Optional" after the label. */
  readonly optional = input(false, { transform: booleanAttribute });
  /** Words for the tag and the buttons, to translate them. */
  readonly labels = input<Partial<NumberInputLabels>>({});

  protected readonly control = contentChild(UiNumber);
  protected readonly sizes = SIZES;
  protected readonly t = computed(() => ({ ...LABELS, ...this.labels() }));
  protected readonly buttons = [
    { dir: -1 as const, label: 'decrease' as const },
    { dir: 1 as const, label: 'increase' as const },
  ];
  protected readonly messageId = `ui-number-input-msg-${nextId++}`;

  readonly invalid = computed(() => !!this.error());
  protected readonly message = computed(() => this.error() || this.hint() || '');
  protected readonly editable = computed(() => !this.control()?.readOnly() && !this.control()?.disabled());
  readonly describers = computed(() => [this.message() ? this.messageId : '']);

  protected readonly nudge = signal(false);
  private readonly msg = viewChild<ElementRef<HTMLElement>>('msg');
  private readonly doc = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    let was: boolean | undefined;
    effect(() => {
      const now = this.invalid();
      if (now && was === false && this.motion()) this.nudge.set(true);
      was = now;
    });
    let shown: string | undefined;
    afterRenderEffect(() => {
      const text = this.message();
      const p = this.msg()?.nativeElement;
      const motion = this.motion();
      if (shown !== undefined && text !== shown && p?.animate && motion) {
        p.animate([{ opacity: 0, filter: 'blur(2px)', transform: 'translateY(-2px)' }, {}], { duration: 260 * motion, easing: 'ease-out' });
      }
      shown = text;
    });
    afterNextRender(() => {
      const c = this.control();
      if (isDevMode() && c && !this.label() && !c.el.ariaLabel && !c.el.hasAttribute('aria-labelledby')) {
        console.warn('ui-number-input: give it a label, or an aria-label on the input.', c.el);
      }
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected focusInput(event: PointerEvent) {
    const el = this.control()?.el;
    if (!el || event.target === el || (event.target as Element).closest('button, a, input, select, textarea')) return;
    event.preventDefault();
    el.focus();
  }

  /** Steps once on press, then repeats faster and faster while the button is held. */
  protected hold(event: PointerEvent, dir: 1 | -1) {
    if (event.button !== 0) return;
    event.preventDefault();
    this.release();
    const c = this.control();
    if (!c?.stepBy(dir)) return;
    let n = 0;
    const again = () => {
      if (!c.stepBy(dir)) return;
      this.timer = setTimeout(again, Math.max(40, 120 * 0.85 ** n++));
    };
    this.timer = setTimeout(again, 400);
  }

  protected release() {
    clearTimeout(this.timer);
  }

  protected tap(event: MouseEvent, dir: 1 | -1) {
    if (event.detail === 0) this.control()?.stepBy(dir);
  }

  /** 0 under reduced motion, otherwise the app's motion scale (1 by default). */
  motion() {
    const view = this.doc.defaultView;
    if (!view?.matchMedia || view.matchMedia('(prefers-reduced-motion: reduce)').matches) return 0;
    const scale = parseFloat(view.getComputedStyle(this.host).getPropertyValue('--ui-motion-scale'));
    return Number.isNaN(scale) ? 1 : scale;
  }
}
