// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Time Picker, from Ochre (https://ochreui.dev).
 * Needs ochre.css (`npx ochreui init`) and overlay.ts (`npx ochreui add overlay`).
 *
 * <ui-time-picker label="Send at" hint="…"><input uiTimePicker [formField]="form.sendAt" /></ui-time-picker>
 * Your own <input> shows "9:30 AM" or "09:30" by locale; the form gets "09:30" (signal forms, reactive forms,
 * ngModel or [(value)]). Type "930", "9:30 pm" or "21.30", or pick from a list every `step` minutes.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-text-field-edge              resting edge (default: the hairline), shared with Text Field
 *   --ui-text-field-edge-hover        edge on hover
 *   --ui-text-field-edge-focus        edge while focused (default: the input border, 3:1 or more)
 *   --ui-text-field-radius            corners (default 7px; Classic 10px)
 *   --ui-time-picker-list-max-height  tallest the list gets before it scrolls (default 264px)
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  Directive,
  ElementRef,
  Injector,
  LOCALE_ID,
  PLATFORM_ID,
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
  model,
  numberAttribute,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ControlValueAccessor, NG_VALUE_ACCESSOR, NgControl } from '@angular/forms';
import { FORM_FIELD } from '@angular/forms/signals';
import { OverlayOptions, OverlayRef, placeOverlay } from './overlay';

export type TimePickerSize = 'sm' | 'md' | 'lg';

export interface TimePickerLabels {
  optional: string;
  showTimes: string;
}

const LABELS: TimePickerLabels = { optional: 'Optional', showTimes: 'Show times' };
const OFFSET = 4;
const MIN_ROOM = 160;
const DAY_END = 24 * 60 - 1;

let nextId = 0;

const pad = (n: number) => String(n).padStart(2, '0');
const toText = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
/** Minutes after midnight of an "HH:mm" (or "HH:mm:ss") string, else null. */
const toMinutes = (v: unknown) => {
  const m = typeof v === 'string' ? /^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/.exec(v.trim()) : null;
  return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null;
};
const asTime = (v: unknown) => {
  const m = toMinutes(v);
  return m === null ? null : toText(m);
};

const PERIODS = new Map<string, string[][]>();
const squash = (s: string) => s.toLowerCase().replace(/[\s.:]/g, '');

/** The words for before and after noon in `locale`, plus a / am and p / pm. */
function periods(locale: string) {
  let found = PERIODS.get(locale);
  if (!found) {
    const word = (h: number) => {
      try {
        const f = new Intl.DateTimeFormat(locale, { hour: 'numeric', hourCycle: 'h12', timeZone: 'UTC' });
        return squash(f.formatToParts(Date.UTC(2000, 0, 1, h)).find((p) => p.type === 'dayPeriod')?.value ?? '');
      } catch {
        return '';
      }
    };
    found = [['a', 'am', word(1)], ['p', 'pm', word(13)]].map((l) => l.filter(Boolean));
    PERIODS.set(locale, found);
  }
  return found;
}

/** Reads a typed time ("930", "9:30 pm", "21.30", "9h30") as "HH:mm", else null; `partial` accepts "9:3" as 09:30. */
export function parseTime(text: string, opts: { locale?: string; partial?: boolean } = {}): string | null {
  const partial = !!opts.partial;
  const m = /^(\D*?)(\d(?:[\d\s:.h]*\d)?)(\D*)$/.exec(text.normalize('NFKC').toLowerCase().trim());
  if (!m) return null;
  const [, before, core, after] = m;
  const said = squash(before + after);
  const word = said === 'h' ? '' : said;
  const [am, pm] = periods(opts.locale ?? 'en-US');
  const period = !word ? 0 : am.includes(word) ? 1 : pm.includes(word) ? 2 : -1;
  if (period < 0 || (squash(before) && squash(after))) return null;
  const parts = core.split(/[\s:.h]+/);
  let h: number;
  let min: number;
  if (parts.length > 2 || parts[0].length > 4 || (parts.length > 1 && parts[0].length > 2)) return null;
  if (parts.length === 2) {
    const tail = parts[1];
    if (tail.length > 2 || (tail.length < 2 && !partial)) return null;
    h = +parts[0];
    min = +tail.padEnd(2, '0');
  } else {
    const d = parts[0];
    [h, min] = d.length > 2 ? [+d.slice(0, -2), +d.slice(-2)] : [+d, 0];
    if (partial && d.length === 2 && h > 24) [h, min] = [+d[0], 0];
    if (partial && d.length === 3 && min > 59) [h, min] = [+d.slice(0, 2), +d[2] * 10];
  }
  if (min > 59) return null;
  if (period) {
    if (h < 1 || h > 12) return null;
    h = (h % 12) + (period === 2 ? 12 : 0);
  } else if (h === 24 && !min) h = 0;
  else if (h > 23) return null;
  return toText(h * 60 + min);
}

export interface TimeRow {
  /** "HH:mm" */
  v: string;
  /** Minutes after midnight. */
  m: number;
  /** As shown, e.g. "9:30 AM". */
  label: string;
}

/** Put it on the `<input>` inside a `<ui-time-picker>`. It owns the "HH:mm" value, the typing and the ARIA. */
@Directive({
  selector: 'input[uiTimePicker]',
  exportAs: 'uiTimePicker',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => UiTimeInput), multi: true }],
  host: {
    class: 'ui-input',
    type: 'text',
    role: 'combobox',
    'aria-autocomplete': 'list',
    autocomplete: 'off',
    autocorrect: 'off',
    inputmode: 'text',
    spellcheck: 'false',
    style: 'outline: 0; font-variant-numeric: tabular-nums',
    '[id]': 'id()',
    '[attr.name]': 'null',
    '[attr.required]': 'null',
    '[readOnly]': 'readonly()',
    '[placeholder]': 'placeholder() ?? display(540)',
    '[attr.aria-expanded]': 'open()',
    '[attr.aria-controls]': 'open() ? field.listId : null',
    '[attr.aria-activedescendant]': 'open() ? field.activeId() : null',
    '[attr.aria-describedby]': 'describedBy()',
    '[attr.aria-invalid]': 'field.invalid() || null',
    '[attr.aria-required]': 'required() || null',
    '(input)': 'typed($event)',
    '(compositionend)': 'typed()',
    '(click)': 'field.clicked()',
    '(keydown)': 'field.key($event)',
    '(blur)': 'blurred()',
  },
})
export class UiTimeInput implements ControlValueAccessor {
  /** The time as "HH:mm" (24 h), or null when empty. Bind `[(value)]`, `[formField]`, `formControlName` or `ngModel`. */
  readonly value = model<string | null>(null);
  /** Whether the list is showing. Bind `[(open)]` to open it from code. */
  readonly open = model(false);
  /** Minutes between listed times, counted from `min`; 5 or more. Typing can still set any minute. */
  readonly step = input(15, { transform: (v: unknown) => Math.max(5, Math.round(numberAttribute(v, 15))) });
  /** Earliest time, "HH:mm". The list starts here; earlier typed times are put back. With `[formField]`, set it on `<ui-time-picker>`. */
  readonly min = input<string | null, unknown>(null, { transform: asTime });
  /** Latest time, "HH:mm". Ignored when it lies before `min`. With `[formField]`, set it on `<ui-time-picker>`. */
  readonly max = input<string | null, unknown>(null, { transform: asTime });
  /** 12 (9:30 PM) or 24 (21:30). Default: what the locale uses. */
  readonly hourCycle = input<12 | 24 | null, unknown>(null, { transform: (v: unknown) => (+v! === 12 || +v! === 24 ? (+v! as 12 | 24) : null) });
  /** Display locale; its own AM / PM words can be typed too. Default: the app's LOCALE_ID. */
  readonly locale = input<string>();
  /** Grey text while empty. Default: 9:00 in the field's format. */
  readonly placeholder = input<string>();
  /** Submits "HH:mm" with a native form, through a hidden input. Signal forms set it from the field. */
  readonly name = input<string>();
  /** Sets `aria-required`. Signal forms set it from the schema. */
  readonly required = input(false, { transform: booleanAttribute });
  /** Shows the time without the list; it can still be selected and copied. Signal forms set it from the schema. */
  readonly readonly = input(false, { transform: booleanAttribute });
  readonly id = input(`ui-time-picker-${nextId++}`);
  /** Your own descriptions, kept alongside the field's. Set it as `aria-describedby="…"`, not `[attr.aria-describedby]`. */
  readonly ariaDescribedby = input<string>(undefined, { alias: 'aria-describedby' });

  readonly el = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  protected readonly field = inject(UiTimePicker);
  private readonly appLocale = inject(LOCALE_ID);
  readonly disabled = signal(false);
  private initial: string | null = null;
  private readonly injector = inject(Injector);
  private onChange: (v: string | null) => void = () => {};
  private onTouched: () => void = () => {};

  private readonly lang = computed(() => this.locale() || this.appLocale);
  readonly twelve = computed(() => {
    const cycle = this.hourCycle();
    if (cycle) return cycle === 12;
    try {
      return /h1[12]/.test(new Intl.DateTimeFormat(this.lang(), { hour: 'numeric' }).resolvedOptions().hourCycle ?? '');
    } catch {
      return false;
    }
  });
  private readonly fmt = computed(() => {
    const twelve = this.twelve();
    const opts: Intl.DateTimeFormatOptions = { hour: twelve ? 'numeric' : '2-digit', minute: '2-digit', hourCycle: twelve ? 'h12' : 'h23', timeZone: 'UTC' };
    let f: Intl.DateTimeFormat;
    try {
      f = new Intl.DateTimeFormat(this.lang(), opts);
    } catch {
      f = new Intl.DateTimeFormat('en-US', opts);
    }
    return (m: number) => f.format(Date.UTC(2000, 0, 1, 0, m));
  });
  /** The first and last minute a value may take. */
  readonly bounds = computed(() => {
    const lo = toMinutes(this.min() ?? this.field.min()) ?? 0;
    const hi = toMinutes(this.max() ?? this.field.max()) ?? DAY_END;
    return [lo, hi < lo ? DAY_END : hi] as const;
  });
  readonly rows = computed<TimeRow[]>(() => {
    const [lo, hi] = this.bounds();
    const [step, fmt] = [this.step(), this.fmt()];
    const out: TimeRow[] = [];
    for (let m = lo; m <= hi; m += step) out.push({ v: toText(m), m, label: fmt(m) });
    return out;
  });
  /** The value as "HH:mm", or null. */
  readonly chosen = computed(() => asTime(this.value()));
  protected readonly describedBy = computed(
    () => [this.ariaDescribedby(), ...this.field.describers()].filter(Boolean).join(' ') || null,
  );

  constructor() {
    const destroy = inject(DestroyRef);
    effect(() => {
      this.chosen();
      this.fmt();
      untracked(() => this.revert());
    });
    afterNextRender(() => {
      const el = this.el;
      this.initial = this.value();
      const read = () => this.disabled.set(el.disabled);
      read();
      const root = el.getRootNode();
      const reset = (e: Event) => this.reset(e);
      root.addEventListener('reset', reset);
      destroy.onDestroy(() => root.removeEventListener('reset', reset));
      const view = el.ownerDocument.defaultView;
      if (!view?.MutationObserver) return;
      const watch = new view.MutationObserver(read);
      watch.observe(el, { attributes: true, attributeFilter: ['disabled'] });
      destroy.onDestroy(() => watch.disconnect());
    });
  }

  display(m: number | null) {
    return m === null ? '' : this.fmt()(m);
  }

  /** True while the text differs from the shown value. */
  dirty() {
    return this.el.value !== this.display(toMinutes(this.chosen()));
  }

  /** Shows the value again, dropping what was typed. */
  revert() {
    const text = this.display(toMinutes(this.chosen()));
    if (this.el.value !== text) this.el.value = text;
  }

  /** Sets the value as a pick does: forms hear it, and the text shows it formatted. */
  choose(v: string | null) {
    if (v !== this.chosen()) {
      this.value.set(v);
      this.onChange(v);
      this.el.dispatchEvent(new Event('change', { bubbles: true }));
    }
    this.revert();
  }

  /** Reads the text: an empty field is null; a whole time in range is kept; anything else is put back. */
  commit() {
    const text = this.el.value.trim();
    if (!text) return this.choose(null);
    const v = parseTime(text, { locale: this.lang() });
    const m = toMinutes(v);
    const [lo, hi] = this.bounds();
    if (m === null || m < lo || m > hi) return this.revert();
    this.choose(v);
  }

  /** The list row that `text` points at while it is being typed, or -1. */
  match(text: string) {
    const m = toMinutes(parseTime(text, { locale: this.lang(), partial: true }));
    const rows = this.rows();
    if (m === null || !rows.length) return -1;
    const i = rows.findIndex((r) => r.m >= m);
    return i < 0 ? rows.length - 1 : i;
  }

  protected typed(e?: Event) {
    if ((e as InputEvent | undefined)?.isComposing) return;
    this.field.typed(this.el.value);
  }

  protected blurred() {
    if (this.dirty()) this.commit();
    this.onTouched();
    this.open.set(false);
  }

  /** A native form reset puts back the time it started with; signal forms end pristine, form directives reset their own. */
  protected reset(event: Event) {
    if (event.target !== this.el.form) return;
    setTimeout(() => {
      if (event.defaultPrevented) return;
      this.open.set(false);
      const opts = { self: true, optional: true } as const;
      const signalField = this.injector.get(FORM_FIELD, null, opts);
      signalField?.state().reset(asTime(this.initial));
      if (signalField || (this.injector.get(NgControl, null, opts) as { formDirective?: unknown } | null)?.formDirective) this.revert();
      else this.choose(asTime(this.initial));
    });
  }

  writeValue(v: unknown) {
    this.value.set(typeof v === 'string' && v ? v : null);
  }

  registerOnChange(fn: (v: string | null) => void) {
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

const space = (n: string) => `var(--ui-space-${n})`;
const SIZES: Record<TimePickerSize, Record<string, string>> = {
  sm: { '--_h0': 'var(--ui-control-h-sm)', '--_ht': `calc(${space('8')} + ${space('0-5')})` },
  md: { '--_h0': 'var(--ui-control-h-md)', '--_ht': `calc(${space('8')} + ${space('1-5')})` },
  lg: { '--_h0': `calc(var(--ui-control-h-md) + ${space('1')})`, '--_ht': `calc(${space('10')} + ${space('0-5')})` },
};

/** The overlay layer, placed at the field's width: below while 160px of room is left there, else where there is more. */
class TimeOverlay extends OverlayRef {
  constructor(
    el: HTMLElement,
    doc: Document,
    private readonly opts: OverlayOptions,
  ) {
    super(el, doc, opts);
  }

  override place() {
    const { el } = this;
    const anchor = this.opts.anchor();
    if (!anchor?.isConnected || !el.hasAttribute('data-open')) return;
    const r = anchor.getBoundingClientRect();
    const root = el.ownerDocument.documentElement;
    el.style.inlineSize = `${r.width}px`;
    el.style.setProperty('--_room', '100vh');
    const height = el.offsetHeight;
    const rtl = el.ownerDocument.defaultView?.getComputedStyle(anchor).direction === 'rtl';
    const view = { width: root.clientWidth, height: root.clientHeight };
    const spot = placeOverlay(r, { width: r.width, height: Math.min(height, MIN_ROOM) }, view, 'bottom', 'start', OFFSET, rtl);
    const shown = Math.min(height, spot.maxHeight);
    el.style.setProperty('--_room', `${spot.maxHeight}px`);
    Object.assign(el.style, {
      left: `${spot.x}px`,
      top: `${spot.side === 'top' ? r.top - OFFSET - shown : spot.y}px`,
      transformOrigin: spot.origin,
    });
    el.dataset['side'] = spot.side;
  }
}

/** The list of a `<ui-time-picker>`, in the top layer while open. Used by `UiTimePicker` only. */
@Component({
  selector: 'ui-time-picker-list',
  template: `
    <span class="glow" aria-hidden="true"></span>
    @if (field.open()) {
      @for (r of field.rows(); track r.v; let i = $index) {
        <div class="row" role="option" [id]="field.listId + '-' + i" [attr.aria-selected]="r.v === field.chosen()" [attr.data-active]="i === field.active() || null"
          (pointermove)="field.hover(i, $event)" (click)="field.pick(r.v)">
          <span class="txt">{{ r.label }}</span>
          <span class="check" aria-hidden="true">
            @if (r.v === field.chosen()) {<svg class="ui-icon" viewBox="0 0 16 16"><path class="ui-draw" pathLength="1" d="M3.5 8.5l3 3 6-7" /></svg>}
          </span>
        </div>
      }
    }
  `,
  styles: `
    :host {
      --_p: calc(var(--ui-space-1) + 1px * var(--_t));
      --_r: calc(var(--ui-radius-sm) + 3px * var(--_t));
      --_y: 0;
      position: fixed;
      inset: auto;
      z-index: var(--ui-z-popover);
      box-sizing: border-box;
      max-block-size: min(var(--ui-time-picker-list-max-height, 264px), var(--_room, 264px));
      margin: 0;
      padding: var(--_p);
      overflow-y: auto;
      overscroll-behavior: contain;
      scrollbar-width: thin;
      border: 0;
      border-radius: calc(var(--_r) + var(--_p));
      background: var(--ui-bg-overlay);
      box-shadow: var(--ui-shadow-md);
      color: var(--ui-text);
      font-size: calc(var(--ui-text-base) + 0.5px * var(--_t));
      line-height: var(--ui-leading-base);
      font-variant-numeric: tabular-nums;
      text-align: start;
      transition: var(--ui-duration-3) var(--ui-ease-out);
      transition-property: opacity, scale, translate;
    }
    @container style(--ui-look-tray: 1) { :host { box-shadow: var(--ui-shadow-lg); } }
    :host(:not([data-open])) { display: none !important; }
    :host([data-side='top']) { --_y: var(--ui-space-1); }
    :host([data-side='bottom']) { --_y: calc(var(--ui-space-1) * -1); }
    :host([data-enter]) { opacity: 0; scale: 0.98; translate: 0 var(--_y); transition: none; }
    .glow {
      position: absolute;
      inset-inline: var(--_p);
      top: 0;
      border-radius: var(--_r);
      background: color-mix(in srgb, var(--ui-text) 6%, var(--ui-bg-overlay));
      pointer-events: none;
      transition: calc(var(--ui-duration-3) * (0.8 + 0.1 * var(--_t))) var(--ui-ease-out);
      transition-property: translate, block-size;
    }
    .row {
      position: relative;
      display: flex;
      align-items: center;
      gap: var(--ui-space-2);
      block-size: calc(var(--ui-space-8) + 2px * var(--_t));
      padding-inline: calc(var(--ui-space-2) + 2px * var(--_t));
      cursor: pointer;
      user-select: none;
      -webkit-tap-highlight-color: transparent;
    }
    .txt { flex: 1; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    [aria-selected='true'] .txt { font-weight: var(--ui-weight-medium); }
    .check { display: flex; flex: none; align-items: center; justify-content: center; inline-size: var(--ui-icon-md); block-size: var(--ui-icon-md); }
    svg { inline-size: var(--ui-icon-sm); block-size: var(--ui-icon-sm); stroke-width: calc(var(--ui-icon-stroke) + 0.25px); }
    @media (pointer: coarse) {
      .row { block-size: var(--ui-space-10); font-size: calc(var(--ui-text-md) + 1px); }
    }
    @media (forced-colors: active) {
      :host { border: 1px solid CanvasText; }
      .glow { forced-color-adjust: none; background: Highlight; }
      [data-active] { forced-color-adjust: none; color: HighlightText; }
    }
  `,
})
export class UiTimePickerList {
  protected readonly field = inject(UiTimePicker);
}

type Scroll = 'center' | 'near' | 'none';

@Component({
  selector: 'ui-time-picker',
  imports: [UiTimePickerList],
  host: {
    '[attr.data-size]': 'size()',
    '[attr.data-open]': 'open() || null',
    '[attr.data-invalid]': 'invalid() || null',
    '[attr.data-disabled]': 'control()?.disabled() || null',
    '[attr.data-readonly]': 'control()?.readonly() || null',
    '[style]': 'sizes[size()]',
  },
  template: `
    @if (label()) {
      <div class="top">
        <label [id]="labelId" [for]="control()?.id()" (click)="focusInput($event)">{{ label() }}@if (optional()) {<span class="ui-sr"> ({{ t().optional }})</span>}</label>
        @if (optional()) {<span class="opt" aria-hidden="true">{{ t().optional }}</span>}
      </div>
    }
    <div #box class="box" [attr.data-nudge]="nudge() || null" (pointerdown)="press($event)" (animationend)="$event.target === $event.currentTarget && nudge.set(false)" (animationcancel)="$event.target === $event.currentTarget && nudge.set(false)">
      <svg class="clock ui-icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.25" /><path d="M8 5.25V8l1.75 1.25" /></svg>
      <ng-content select="input" />
      <button type="button" class="chev ui-btn-icon" tabindex="-1" [id]="buttonId" [attr.aria-label]="t().showTimes"
        [attr.aria-labelledby]="label() ? buttonId + ' ' + labelId : null" [disabled]="control()?.disabled() || control()?.readonly()" [style.opacity]="control()?.readonly() ? 1 : null" (click)="toggle()">
        <svg class="ui-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 6.25 8 9.75l3.5-3.5" /></svg>
      </button>
    </div>
    <ui-time-picker-list #panel popover="manual" role="listbox" [id]="listId" [attr.aria-labelledby]="label() ? labelId : null"
      [attr.aria-label]="label() ? null : control()?.el?.getAttribute('aria-label')" [attr.data-kbd]="kbd() || null" (pointerdown)="$event.preventDefault()" />
    <div class="foot" [class.ui-sr]="!message()">
      <p #msg [id]="messageId" dir="auto" aria-live="polite">{{ message() }}</p>
    </div>
    @if (control()?.name(); as name) {<input type="hidden" [name]="name" [value]="control()?.chosen() ?? ''" />}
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
      gap: var(--ui-space-2);
      box-sizing: border-box;
      block-size: var(--_h);
      padding-inline: calc(var(--ui-space-2-5) + 2px * var(--_t) - 1px) calc(var(--ui-space-1) + 2px * var(--_t) - 1px);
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
    .box:focus-within, :host([data-open]) .box { --_w: 1px; --_e: var(--ui-text-field-edge-focus, var(--ui-border-input)); }
    :host([data-invalid]) .box {
      --_w: 1px;
      --_e: color-mix(in srgb, var(--ui-danger) 55%, transparent);
      --_fill: color-mix(in srgb, var(--ui-danger-soft) calc(50% * var(--_t)), var(--ui-bg-surface));
      --_pd: calc(10% * var(--_t));
    }
    :host([data-invalid]) .box:focus-within { --_e: var(--ui-danger); }
    :host([data-disabled]) { opacity: var(--ui-disabled-opacity); }
    :host([data-disabled]) .box { cursor: not-allowed; --_e: var(--ui-hairline); }
    :host([data-disabled]) .chev { opacity: 1; }
    :host([data-readonly]) .chev { cursor: default; }
    .box[data-nudge] { animation: ui-nudge calc(var(--ui-duration-4) * 1.07) var(--ui-ease-out); }
    .clock { inline-size: var(--ui-icon-md); block-size: var(--ui-icon-md); color: var(--ui-icon); stroke-width: calc(var(--ui-icon-stroke) * 0.85); }
    .chev svg { inline-size: var(--ui-icon-sm); block-size: var(--ui-icon-sm); transition: rotate calc(var(--ui-duration-4) * 0.8) var(--ui-ease-out); }
    :host([data-open]) .chev svg { rotate: 180deg; }
    .foot { padding-inline: calc(2px * var(--_t)); }
    p { margin: 0; }
    :host([data-invalid]) p { color: var(--ui-danger); }
    @media (pointer: coarse) {
      :host { --_h: calc(var(--_ht) + 2px * var(--_t)); }
      .box { font-size: var(--ui-text-field-touch); }
      .chev { --_s: calc(var(--ui-space-8) + 2px * var(--_t)); touch-action: manipulation; }
    }
    @media (forced-colors: active) {
      .box { border-color: CanvasText; }
      .box:focus-within, :host([data-open]) .box { outline: 2px solid Highlight; }
      :host([data-invalid]) .box { outline: 1px solid CanvasText; }
    }
  `,
})
export class UiTimePicker {
  /** Shown above the field, and the name of the field and of its list. Clicking it focuses the field. */
  readonly label = input<string>();
  /** A quiet line under the field. The error takes its place while there is one. */
  readonly hint = input<string>();
  /** Marks the field invalid and shows this message where the hint was. */
  readonly error = input<string | null | undefined>();
  /** 28, 32 or 36px tall; Classic 32, 36 or 40px. Taller, with 16px text, on touch screens. */
  readonly size = input<TimePickerSize>('md');
  /** Adds "Optional" after the label. */
  readonly optional = input(false, { transform: booleanAttribute });
  /** Earliest time, "HH:mm", when the input has none: use it with `[formField]`, which keeps `min` off the input. */
  readonly min = input<string | null, unknown>(null, { transform: asTime });
  /** Latest time, "HH:mm", when the input has none. */
  readonly max = input<string | null, unknown>(null, { transform: asTime });
  /** Words to translate: the "Optional" tag and the list button's name. */
  readonly labels = input<Partial<TimePickerLabels>>({});

  readonly control = contentChild(UiTimeInput);
  protected readonly sizes = SIZES;
  protected readonly t = computed(() => ({ ...LABELS, ...this.labels() }));
  private readonly uid = nextId++;
  readonly listId = `ui-time-picker-list-${this.uid}`;
  protected readonly labelId = `ui-time-picker-label-${this.uid}`;
  protected readonly buttonId = `ui-time-picker-button-${this.uid}`;
  protected readonly messageId = `ui-time-picker-msg-${this.uid}`;

  readonly invalid = computed(() => !!this.error());
  protected readonly message = computed(() => this.error() || this.hint() || '');
  readonly describers = computed(() => (this.message() ? [this.messageId] : []));
  readonly open = computed(() => !!this.control()?.open());
  readonly rows = computed(() => this.control()?.rows() ?? []);
  readonly chosen = computed(() => this.control()?.chosen() ?? null);
  readonly active = signal(-1, { equal: () => false });
  readonly activeId = computed(() => (this.rows()[this.active()] ? `${this.listId}-${this.active()}` : null));
  protected readonly kbd = signal(false);
  protected readonly nudge = signal(false);

  private readonly box = viewChild.required<ElementRef<HTMLElement>>('box');
  private readonly panel = viewChild.required('panel', { read: ElementRef<HTMLElement> });
  private readonly msg = viewChild<ElementRef<HTMLElement>>('msg');
  private readonly doc = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private overlay?: TimeOverlay;
  private fresh = false;
  private primed = false;
  private typing = false;
  private scroll: Scroll = 'center';
  private pointer = '';

  constructor() {
    const destroy = inject(DestroyRef);
    let was: boolean | undefined;
    effect(() => {
      const now = this.invalid();
      if (now && was === false) this.nudge.set(true);
      was = now;
    });
    effect(() => {
      const c = this.control();
      if (c?.open() && (c.disabled() || c.readonly())) untracked(() => this.close());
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
    afterRenderEffect(() => {
      const on = this.open();
      untracked(() => this.sync(on));
    });
    afterRenderEffect(() => {
      const i = this.active();
      if (this.open()) untracked(() => this.glide(i));
    });
    afterNextRender(() => {
      const el = this.control()?.el;
      if (isDevMode() && el && !this.label() && !el.hasAttribute('aria-label') && !el.hasAttribute('aria-labelledby')) {
        console.warn('ui-time-picker: give it a label, or an aria-label on the input.', el);
      }
    });
    destroy.onDestroy(() => this.overlay?.hide(false));
  }

  /** Opens the list on the chosen time, else the next listed time from now. `keyboard` shows the ring on the active row. */
  show(keyboard: boolean) {
    const c = this.control();
    if (!c || c.disabled() || c.readonly()) return;
    this.kbd.set(keyboard);
    if (!c.open()) this.prime();
    c.open.set(true);
  }

  close() {
    this.control()?.open.set(false);
  }

  toggle() {
    if (this.open()) return this.close();
    this.control()?.el.focus();
    this.show(false);
  }

  clicked() {
    if (!this.open()) this.show(false);
  }

  pick(v: string) {
    this.control()?.choose(v);
    this.close();
  }

  hover(i: number, event: PointerEvent) {
    const at = `${event.clientX},${event.clientY}`;
    if (at === this.pointer) return;
    this.pointer = at;
    this.kbd.set(false);
    this.go(i, 'none');
  }

  /** While typing: the list jumps to what the text reads as so far. */
  typed(text: string) {
    const c = this.control();
    if (!c || c.disabled() || c.readonly()) return;
    if (!c.open()) this.show(true);
    this.kbd.set(true);
    this.typing = true;
    const i = c.match(text);
    if (i >= 0) this.go(i, 'near');
  }

  key(e: KeyboardEvent) {
    const c = this.control();
    if (!c || c.disabled() || c.readonly() || e.isComposing) return;
    const open = c.open();
    const rows = this.rows();
    const move = (by: number) => {
      e.preventDefault();
      if (!open) return this.show(true);
      this.kbd.set(true);
      this.typing = false;
      this.go(Math.min(rows.length - 1, Math.max(0, this.active() + by)), 'near');
    };
    switch (e.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        return move(e.key === 'ArrowDown' ? 1 : -1);
      case 'PageDown':
      case 'PageUp':
        if (open) move(Math.max(1, Math.round(60 / c.step())) * (e.key === 'PageDown' ? 1 : -1));
        return;
      case 'Enter':
        if (!open) return c.dirty() ? c.commit() : undefined;
        e.preventDefault();
        if (this.typing && c.dirty()) c.commit();
        else if (rows[this.active()]) c.choose(rows[this.active()].v);
        return this.close();
      case 'Escape':
        if (open || !c.dirty()) return;
        e.preventDefault();
        e.stopPropagation();
        return c.revert();
      case 'Tab':
        return this.close();
    }
  }

  protected focusInput(event: MouseEvent) {
    event.preventDefault();
    this.control()?.el.focus();
  }

  /** Presses on the box, the icon or the button keep focus in the input. */
  protected press(event: PointerEvent) {
    const el = this.control()?.el;
    if (!el || event.target === el) return;
    event.preventDefault();
    if (!el.disabled) el.focus();
  }

  private go(i: number, scroll: Scroll) {
    this.scroll = scroll;
    this.active.set(i);
  }

  /** The chosen row, else the next listed time after the value or after now, else the last. */
  private prime() {
    const c = this.control();
    const rows = this.rows();
    const now = new Date();
    const target = toMinutes(c?.chosen()) ?? now.getHours() * 60 + now.getMinutes();
    const i = rows.findIndex((r) => r.m >= target);
    this.go(i < 0 ? rows.length - 1 : i, 'center');
    this.typing = false;
    this.primed = true;
  }

  private sync(on: boolean) {
    if (!this.browser) return;
    this.overlay ??= new TimeOverlay(this.panel().nativeElement, this.doc, {
      anchor: () => this.box().nativeElement,
      trigger: () => this.box().nativeElement,
      side: () => 'bottom',
      align: () => 'start',
      offset: () => OFFSET,
      dismiss: () => this.close(),
    });
    if (!on) {
      this.overlay.hide(false);
      this.kbd.set(false);
      this.primed = false;
      this.typing = false;
      return;
    }
    if (!this.primed) this.prime();
    this.primed = false;
    this.fresh = true;
    this.overlay.show(false);
  }

  /** Slides the soft highlight to the active row and keeps it in view; centered on open. */
  private glide(i: number) {
    const panel = this.panel().nativeElement;
    const glow = panel.firstElementChild as HTMLElement;
    const row = panel.children[i + 1] as HTMLElement | undefined;
    const [fresh, scroll] = [this.fresh, this.scroll];
    this.fresh = false;
    this.scroll = 'near';
    glow.style.opacity = row ? '' : '0';
    if (!row) return;
    if (fresh) glow.style.transition = 'none';
    glow.style.translate = `0 ${row.offsetTop}px`;
    glow.style.blockSize = `${row.offsetHeight}px`;
    if (fresh) {
      void glow.offsetWidth;
      glow.style.transition = '';
    }
    const [top, h, view] = [row.offsetTop, row.offsetHeight, panel.clientHeight];
    if (scroll === 'center') panel.scrollTop = top - (view - h) / 2;
    else if (scroll === 'none') return;
    else if (top < panel.scrollTop) panel.scrollTop = top;
    else if (top + h > panel.scrollTop + view) panel.scrollTop = top + h - view;
  }

  /** 0 under reduced motion, otherwise the app's motion scale (1 by default). */
  private motion() {
    const view = this.doc.defaultView;
    if (!view?.matchMedia || view.matchMedia('(prefers-reduced-motion: reduce)').matches) return 0;
    const scale = parseFloat(view.getComputedStyle(this.host).getPropertyValue('--ui-motion-scale'));
    return Number.isNaN(scale) ? 1 : scale;
  }
}
