// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Date Picker, from Ochre (https://ochreui.dev).
 * Needs ochre.css (`npx ochreui init`) and overlay.ts (`npx ochreui add overlay`).
 *
 * <ui-date-picker label="First run" hint="Runs on weekdays only.">
 *   <button uiDatePicker [formField]="form.firstRun" [minDate]="today" [isDateDisabled]="weekend"></button>
 * </ui-date-picker>
 * Your own <button> is the field; the directive owns the value (a Date at local midnight, or null) and works with
 * signal forms, reactive forms, ngModel and [(value)]. UiCalendar is the month grid on its own, for inline use.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-text-field-edge              resting edge (default: the hairline), shared with Text Field and Select
 *   --ui-text-field-edge-hover        edge on hover
 *   --ui-text-field-edge-focus        edge while the card is open (default: the input border)
 *   --ui-text-field-radius            corners (default 7px; Classic 10px)
 *   --ui-date-picker-radius           card corners (default 10px; Classic 16px)
 *   --ui-date-picker-cell             one day's cell (default 32px; Classic 34px; touch 40px)
 *   --ui-date-picker-day              the day inside it (default 28px; Classic 30px; touch 36px)
 *   --ui-date-picker-selected-bg      chosen day's chip (default: ink; Classic: blue)
 *   --ui-date-picker-selected-fg      its number
 *   --ui-date-picker-today            today's number (default: the blue of the today dot; Classic: ink)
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
  linkedSignal,
  model,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ControlValueAccessor, NG_VALUE_ACCESSOR, NgControl } from '@angular/forms';
import { FORM_FIELD } from '@angular/forms/signals';
import { OverlayRef } from './overlay';

export type DateRule = (date: Date) => boolean;
export type WeekDay = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type DatePickerSize = 'sm' | 'md' | 'lg';

export interface CalendarLabels {
  previousMonth: string;
  nextMonth: string;
}

export interface DatePickerLabels extends CalendarLabels {
  optional: string;
  placeholder: string;
  /** Read in the field's description when it is required. */
  required: string;
}

const LABELS: DatePickerLabels = { previousMonth: 'Previous month', nextMonth: 'Next month', optional: 'Optional', placeholder: 'Pick a date', required: 'Required' };
const OFFSET = 6;

let nextId = 0;

/** The same day at local midnight. */
export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const monthOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
/** The same date `n` months later, on the month's last day when it is shorter. */
const addMonths = (d: Date, n: number) =>
  new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate()));

/** `YYYY-MM-DD` from the local date, never shifted through UTC. What a native form submits. */
export function toIsoDay(d: Date) {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${String(d.getFullYear()).padStart(4, '0')}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

const formats = new Map<string, Intl.DateTimeFormat>();
function format(locale: string, opts: Intl.DateTimeFormatOptions) {
  const key = locale + JSON.stringify(opts);
  let f = formats.get(key);
  if (!f) formats.set(key, (f = new Intl.DateTimeFormat(locale, opts)));
  return f;
}

/** The locale's first day of the week: from the browser when it knows, else Sunday for US English and Monday elsewhere. */
function firstDay(locale: string): WeekDay {
  try {
    type Week = { firstDay?: number };
    const l = new Intl.Locale(locale) as Intl.Locale & { getWeekInfo?(): Week; weekInfo?: Week };
    const first = (l.getWeekInfo?.() ?? l.weekInfo)?.firstDay;
    if (first) return (first % 7) as WeekDay;
  } catch {}
  return /^en(-US)?$/i.test(locale) ? 0 : 1;
}

interface Day {
  date: Date;
  key: number;
  text: string;
  name: string;
  out: boolean;
  off: boolean;
  today: boolean;
  chosen: boolean;
}

const CHEVRON = 'M10 3.5 5.5 8l4.5 4.5';

/** One month: a header with the month arrows, the weekday row and always six weeks. Arrow keys move a single tab stop. */
@Component({
  selector: 'ui-calendar',
  host: { '[id]': 'id()' },
  template: `
    <div style="display: flex; align-items: center; gap: var(--ui-space-1)">
      <button type="button" class="ui-btn-icon arr" [disabled]="!canPrev()" [attr.aria-label]="t().previousMonth" (click)="go(-1)">
        <svg class="ui-icon" viewBox="0 0 16 16" aria-hidden="true"><path [attr.d]="chevron" /></svg>
      </button>
      <div #heading [id]="id() + '-title'" aria-live="polite" style="flex: 1; min-inline-size: 0; overflow: hidden; text-align: center; white-space: nowrap; font-size: calc(var(--ui-text-base) + 0.5px * var(--_t)); font-weight: calc(500 + 100 * var(--_t))">
        {{ title() }}
      </div>
      <button type="button" class="ui-btn-icon arr" [disabled]="!canNext()" [attr.aria-label]="t().nextMonth" (click)="go(1)">
        <svg class="ui-icon next" viewBox="0 0 16 16" aria-hidden="true"><path [attr.d]="chevron" /></svg>
      </button>
    </div>
    <div #grid role="grid" style="display: grid" [attr.aria-labelledby]="id() + '-title'" (keydown)="key($event)">
      <div role="row" style="display: grid; grid-template-columns: repeat(7, var(--_c))">
        @for (h of heads(); track $index) {
          <span role="columnheader" class="wd" [attr.aria-label]="h[1]" style="display: grid; place-items: center; block-size: calc(var(--ui-space-6) + 2px * var(--_t)); color: var(--ui-text-muted); font-size: calc(var(--ui-text-xs) - 1px + 1px * var(--_t)); font-weight: var(--ui-weight-medium); letter-spacing: calc(0.5px - 0.5px * var(--_t))"><span aria-hidden="true">{{ h[0] }}</span></span>
        }
      </div>
      <div #body role="rowgroup">
        @for (w of weeks(); track $index) {
          <div role="row" style="display: grid; grid-template-columns: repeat(7, var(--_c))">
            @for (d of w; track d.key) {
              <span role="gridcell" [attr.tabindex]="d.key === focus().getTime() ? 0 : -1" [attr.aria-label]="d.name" [attr.aria-selected]="d.chosen"
                [attr.aria-disabled]="d.off || null" [attr.aria-current]="d.today ? 'date' : null" [attr.data-out]="d.out || null" (click)="press(d)"
                >{{ d.text }}@if (d.today) {<span class="dot" style="position: absolute; inset-inline: 0; inset-block-end: calc(3px + 1px * var(--_t)); inline-size: calc(4px - 1px * var(--_t)); aspect-ratio: 1; margin-inline: auto; border-radius: 50%"></span>}</span>
            }
          </div>
        }
      </div>
    </div>
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_m: var(--ui-motion-scale);
      --_c: var(--ui-date-picker-cell, calc(var(--ui-space-8) + 2px * var(--_t)));
      --_d: var(--ui-date-picker-day, calc(var(--ui-space-6) + 4px + 2px * var(--_t)));
      --_r: calc(var(--ui-radius-sm) + 3px * var(--_t));
      display: grid;
      gap: var(--ui-space-1);
      inline-size: max-content;
      color: var(--ui-text);
      font: var(--ui-text-base) / var(--ui-leading-base) var(--ui-font-sans);
    }
    .arr { --_s: calc(var(--ui-space-6) + 4px + 2px * var(--_t)); position: relative; border-radius: var(--_r); transition-duration: calc(140ms * var(--_m)); }
    .arr:disabled { opacity: 0.35; cursor: default; }
    .next, .arr:dir(rtl) svg { scale: -1 1; }
    .arr:dir(rtl) .next { scale: 1; }
    .wd { text-transform: uppercase; }
    @container style(--ui-look-tray: 1) { .wd { text-transform: none; } }
    @keyframes pop { from { scale: 0.8; } }
    [role='gridcell'] {
      --_h: calc((120ms + 80ms * var(--_t)) * var(--_m)) var(--ui-ease-out);
      position: relative;
      display: grid;
      place-items: center;
      inline-size: var(--_d);
      block-size: var(--_d);
      margin: calc((var(--_c) - var(--_d)) / 2);
      border-radius: var(--_r);
      font-size: calc(var(--ui-text-base) - 0.5px * var(--_t));
      font-variant-numeric: tabular-nums;
      user-select: none;
      -webkit-tap-highlight-color: transparent;
      transition: background-color var(--_h), color var(--_h), scale calc(160ms * var(--_m)) var(--ui-ease-out);
    }
    [data-out] { color: var(--ui-text-muted); }
    [aria-current] { color: var(--ui-date-picker-today, color-mix(in srgb, var(--ui-text) calc(100% * var(--_t)), var(--ui-hue-blue))); font-weight: calc(500 + 100 * var(--_t)); }
    .dot { background: color-mix(in srgb, color-mix(in srgb, var(--ui-text-muted) 50%, transparent) calc(100% * var(--_t)), var(--ui-hue-blue)); }
    [aria-disabled] { color: color-mix(in srgb, var(--ui-text) 29%, var(--ui-bg-overlay)); }
    [role='gridcell']:not([aria-disabled]) { cursor: pointer; }
    @media (hover: hover) {
      [role='gridcell']:not([aria-disabled], [aria-selected='true']):hover { background: color-mix(in srgb, var(--ui-text) 6%, transparent); }
    }
    [role='gridcell']:not([aria-disabled]):active { scale: 0.94; }
    [aria-selected='true'] {
      background: var(--ui-date-picker-selected-bg, color-mix(in srgb, var(--ui-info) calc(100% * var(--_t)), var(--ui-bg-neutral-solid)));
      color: var(--ui-date-picker-selected-fg, var(--ui-text-on-neutral));
      font-weight: calc(500 + 100 * var(--_t));
      animation: pop calc(380ms * var(--_m)) var(--ui-ease-spring);
    }
    [aria-selected='true'] .dot { background: currentColor; }
    [role='gridcell']:focus-visible { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset-inset); }
    @media (pointer: coarse) {
      :host { --_c: var(--ui-date-picker-cell, var(--ui-space-10)); --_d: var(--ui-date-picker-day, calc(var(--ui-space-8) + 4px)); }
      .arr::before { content: ''; position: absolute; inset: -6px; }
    }
    @media (forced-colors: active) {
      [aria-disabled] { color: GrayText; }
      .dot { forced-color-adjust: none; background: CanvasText; }
      [aria-selected='true'] { forced-color-adjust: none; background: Highlight; color: HighlightText; }
      [aria-selected='true'] .dot { background: HighlightText; }
    }
  `,
})
export class UiCalendar {
  /** The chosen day, at local midnight. Bind `[(value)]`; it changes when a day is picked. */
  readonly value = model<Date | null>(null);
  /** Earlier days can't be picked, and the previous-month arrow stops at its month. */
  readonly minDate = input<Date | null | undefined>(null);
  /** Later days can't be picked. Ignored when it lies before `minDate`. */
  readonly maxDate = input<Date | null | undefined>(null);
  /** Rules out single days, such as weekends or holidays. They stay visible and focusable. */
  readonly isDateDisabled = input<DateRule | null | undefined>(null);
  /** BCP 47 locale for the names, the digits and the week. Default: the app's `LOCALE_ID`. */
  readonly locale = input<string | null | undefined>(null);
  /** 0 is Sunday, 6 is Saturday. Default: the locale's. */
  readonly weekStartsOn = input<WeekDay | null | undefined>(null);
  /** Where the today marker sits. Default: the real today. */
  readonly today = input<Date | null | undefined>(null);
  /** Words to translate: the two arrow names. */
  readonly labels = input<Partial<CalendarLabels>>({});
  readonly id = input(`ui-calendar-${nextId++}`);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly appLocale = inject(LOCALE_ID);
  private readonly grid = viewChild.required<ElementRef<HTMLElement>>('grid');
  private readonly body = viewChild.required<ElementRef<HTMLElement>>('body');
  private readonly titleEl = viewChild.required<ElementRef<HTMLElement>>('heading');
  protected readonly chevron = CHEVRON;
  protected readonly t = computed(() => ({ ...LABELS, ...this.labels() }));
  private readonly loc = computed(() => this.locale() || this.appLocale);
  private readonly lo = computed(() => {
    const d = this.minDate();
    return d ? startOfDay(d) : null;
  });
  private readonly hi = computed(() => {
    const d = this.maxDate();
    const lo = this.lo();
    return d && !(lo && d < lo) ? startOfDay(d) : null;
  });
  private readonly now = computed(() => startOfDay(this.today() ?? new Date()));
  private readonly start = computed(() => {
    const v = this.value();
    return v ? startOfDay(v) : this.clamp(this.now());
  });
  private readonly weekStart = computed(() => this.weekStartsOn() ?? firstDay(this.loc()));

  /** The day holding the tab stop. */
  readonly focus = linkedSignal(() => this.start());
  /** The first of the month shown. */
  readonly view = linkedSignal(() => monthOf(this.start()));
  protected readonly back = signal(false);
  private pending = false;

  protected readonly title = computed(() => format(this.loc(), { month: 'long', year: 'numeric' }).format(this.view()));
  protected readonly canPrev = computed(() => !this.lo() || this.view() > monthOf(this.lo()!));
  protected readonly canNext = computed(() => !this.hi() || this.view() < monthOf(this.hi()!));
  protected readonly heads = computed(() => {
    const loc = this.loc();
    const short = format(loc, { weekday: 'short' });
    const narrow = format(loc, { weekday: 'narrow' });
    const long = format(loc, { weekday: 'long' });
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(2026, 0, 4 + ((this.weekStart() + i) % 7));
      const s = short.format(d).replace('.', '');
      return [/^\p{Script=Latin}/u.test(s) ? s.slice(0, 2) : narrow.format(d), long.format(d)];
    });
  });
  protected readonly weeks = computed(() => {
    const view = this.view();
    const loc = this.loc();
    const name = format(loc, { dateStyle: 'full' });
    const num = new Intl.NumberFormat(loc, { useGrouping: false });
    const first = addDays(view, -((view.getDay() - this.weekStart() + 7) % 7));
    const now = this.now().getTime();
    const chosen = this.value() ? startOfDay(this.value()!).getTime() : NaN;
    return Array.from({ length: 6 }, (_, w) =>
      Array.from({ length: 7 }, (_, i): Day => {
        const date = addDays(first, w * 7 + i);
        const key = date.getTime();
        return {
          date,
          key,
          text: num.format(date.getDate()),
          name: name.format(date),
          out: date.getMonth() !== view.getMonth(),
          off: !this.pickable(date),
          today: key === now,
          chosen: key === chosen,
        };
      }),
    );
  });

  constructor() {
    afterRenderEffect(() => {
      this.view();
      untracked(() => this.enter());
    });
    afterRenderEffect(() => {
      this.focus();
      this.view();
      if (this.pending) untracked(() => this.focusDay());
    });
  }

  /** True when `date` is inside the bounds and not ruled out. */
  pickable(date: Date) {
    const lo = this.lo();
    const hi = this.hi();
    return !(lo && date < lo) && !(hi && date > hi) && !this.isDateDisabled()?.(date);
  }

  /** Moves focus to the day holding the tab stop. */
  focusDay() {
    this.pending = false;
    this.grid().nativeElement.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true });
  }

  /** Shows the previous (-1) or next (1) month; the tab stop keeps its day of the month. */
  go(months: number) {
    this.show(monthOf(addMonths(this.view(), months)));
    this.focus.set(this.clamp(addMonths(this.focus(), months)));
  }

  protected press(d: Day) {
    if (!d.off) this.value.set(d.date);
    else this.move(d.date, false);
  }

  protected key(e: KeyboardEvent) {
    const f = this.focus();
    const back = this.host.ownerDocument.defaultView?.getComputedStyle(this.host).direction === 'rtl' ? -1 : 1;
    const into = (f.getDay() - this.weekStart() + 7) % 7;
    const steps: Record<string, () => Date> = {
      ArrowLeft: () => addDays(f, -back),
      ArrowRight: () => addDays(f, back),
      ArrowUp: () => addDays(f, -7),
      ArrowDown: () => addDays(f, 7),
      PageUp: () => addMonths(f, e.shiftKey ? -12 : -1),
      PageDown: () => addMonths(f, e.shiftKey ? 12 : 1),
      Home: () => addDays(f, -into),
      End: () => addDays(f, 6 - into),
    };
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (this.pickable(f)) this.value.set(f);
      return;
    }
    const step = steps[e.key];
    if (!step || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    this.move(this.clamp(step()), true);
  }

  /** The month slides in from the side you went to while the title fades in. */
  private enter() {
    const view = this.host.ownerDocument.defaultView;
    if (!view) return;
    const style = view.getComputedStyle(this.host);
    const read = (name: string) => parseFloat(style.getPropertyValue(name));
    const scale = read('--ui-motion-scale');
    const motion = Number.isNaN(scale) ? 1 : scale;
    if (!motion) return;
    const tray = read('--ui-look-tray') || 0;
    const easing = style.getPropertyValue('--ui-ease-out').trim() || 'ease-out';
    const x = (12 + 2 * tray) * (this.back() ? -1 : 1) * (style.direction === 'rtl' ? -1 : 1);
    this.body().nativeElement.animate?.([{ opacity: 0, translate: `${x}px 0` }, {}], { duration: (260 + 40 * tray) * motion, easing });
    this.titleEl().nativeElement.animate?.([{ opacity: 0 }, {}], { duration: (220 + 20 * tray) * motion, easing });
  }

  private move(date: Date, focus: boolean) {
    this.show(monthOf(date));
    this.focus.set(date);
    this.pending = focus;
  }

  private show(month: Date) {
    const v = this.view();
    if (month.getTime() === v.getTime()) return;
    this.back.set(month < v);
    this.view.set(month);
  }

  private clamp(d: Date) {
    const lo = this.lo();
    const hi = this.hi();
    return lo && d < lo ? lo : hi && d > hi ? hi : d;
  }
}

/** Put it on the empty `<button>` inside a `<ui-date-picker>`. It owns the value, the ARIA and the keys. */
@Directive({
  selector: 'button[uiDatePicker]',
  exportAs: 'uiDatePicker',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => UiDatePickerTrigger), multi: true }],
  host: {
    type: 'button',
    'aria-haspopup': 'dialog',
    style:
      'position: absolute; inset: 0; box-sizing: border-box; margin: 0; padding: 0 var(--_pe) 0 var(--_ps); border: 0; border-radius: inherit; outline: 0; background: none; color: color-mix(in srgb, var(--ui-text) var(--_pd), var(--_fg)); font: inherit; text-align: start; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; cursor: inherit; touch-action: manipulation; -webkit-tap-highlight-color: transparent',
    '[id]': 'id()',
    '[attr.name]': 'null',
    '[attr.required]': 'null',
    '[attr.readonly]': 'null',
    '[attr.aria-labelledby]': 'labelledBy()',
    '[attr.aria-expanded]': 'open()',
    '[attr.aria-controls]': 'open() ? field.panelId : null',
    '[attr.aria-describedby]': 'describedBy()',
    '[attr.aria-invalid]': 'field.invalid() || null',
    '[textContent]': 'display()',
    '(click)': 'field.toggle()',
    '(keydown)': 'field.key($event)',
    '(blur)': 'open() || onTouched()',
  },
})
export class UiDatePickerTrigger implements ControlValueAccessor {
  /** The chosen day at local midnight; `null` shows the placeholder. Bind `[(value)]`, `[formField]`, `formControlName` or `ngModel`. */
  readonly value = model<Date | null>(null);
  /** Whether the card is showing. Bind `[(open)]` to open it from code; that never moves focus. */
  readonly open = model(false);
  /** Earlier days can't be picked. Not `min`: signal forms keep that name for numbers. */
  readonly minDate = input<Date | null | undefined>(null);
  /** Later days can't be picked. Ignored when it lies before `minDate`. */
  readonly maxDate = input<Date | null | undefined>(null);
  /** Rules out single days, such as weekends or holidays. They stay visible. */
  readonly isDateDisabled = input<DateRule | null | undefined>(null);
  /** BCP 47 locale for the names, the digits, the week and the shown value. Default: the app's `LOCALE_ID`. */
  readonly locale = input<string | null | undefined>(null);
  /** 0 is Sunday, 6 is Saturday. Default: the locale's. */
  readonly weekStartsOn = input<WeekDay | null | undefined>(null);
  /** Where the today marker sits. Default: the real today. */
  readonly today = input<Date | null | undefined>(null);
  /** Shown in grey while nothing is chosen. Default: `labels.placeholder`. */
  readonly placeholder = input<string>();
  /** Submits the day as `YYYY-MM-DD` with a native form, through a hidden input. */
  readonly name = input<string>();
  /** Reads "Required" in the field's description. Signal forms set it from the schema. */
  readonly required = input(false, { transform: booleanAttribute });
  /** Shows the day without opening the card. Signal forms set it from the schema. */
  readonly readonly = input(false, { transform: booleanAttribute });
  readonly id = input(`ui-date-picker-${nextId++}`);
  /** Your own descriptions, kept alongside the field's. Set it as `aria-describedby="…"`, not `[attr.aria-describedby]`. */
  readonly ariaDescribedby = input<string>(undefined, { alias: 'aria-describedby' });

  readonly el = inject<ElementRef<HTMLButtonElement>>(ElementRef).nativeElement;
  protected readonly field = inject(UiDatePicker);
  readonly disabled = signal(false);
  private readonly appLocale = inject(LOCALE_ID);
  private readonly named = this.el.hasAttribute('aria-label') || this.el.hasAttribute('aria-labelledby');
  private onChange: (v: Date | null) => void = () => {};
  /** Marks the field touched: on blur while closed, and when the card closes. */
  onTouched: () => void = () => {};
  private initial: Date | null = null;
  private readonly injector = inject(Injector);

  readonly display = computed(() => {
    const v = this.value();
    if (!v) return this.placeholder() || this.field.t().placeholder;
    return format(this.locale() || this.appLocale, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }).format(v);
  });
  protected readonly labelledBy = computed(() => (!this.named && this.field.label() ? `${this.field.labelId} ${this.id()}` : null));
  protected readonly describedBy = computed(
    () => [this.ariaDescribedby(), ...this.field.describers()].filter(Boolean).join(' ') || null,
  );

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const el = this.el;
      this.initial = this.value();
      const read = () => this.disabled.set(el.disabled);
      read();
      const root = el.getRootNode();
      const reset = (e: Event) => this.formReset(e);
      root.addEventListener('reset', reset);
      destroy.onDestroy(() => root.removeEventListener('reset', reset));
      const view = el.ownerDocument.defaultView;
      if (!view?.MutationObserver) return;
      const watch = new view.MutationObserver(read);
      watch.observe(el, { attributes: true, attributeFilter: ['disabled'] });
      destroy.onDestroy(() => watch.disconnect());
    });
    let shown: string | undefined;
    afterRenderEffect(() => {
      const text = this.display();
      if (shown !== undefined && text !== shown) untracked(() => this.field.rise(this.el));
      shown = text;
    });
  }

  /** Sets the value as a pick does: forms hear it. */
  choose(v: Date | null) {
    const d = v && startOfDay(v);
    this.value.set(d);
    this.onChange(d);
  }

  /** A native form reset puts back the first day with a name or a signal field (ending pristine); form directives reset their own. */
  protected formReset(event: Event) {
    if (event.target !== this.el.form) return;
    setTimeout(() => {
      if (event.defaultPrevented) return;
      this.open.set(false);
      const opts = { self: true, optional: true } as const;
      const signalField = this.injector.get(FORM_FIELD, null, opts);
      if (signalField) return signalField.state().reset(this.initial);
      if (this.name() && !(this.injector.get(NgControl, null, opts) as { formDirective?: unknown } | null)?.formDirective) this.choose(this.initial);
    });
  }

  writeValue(v: Date | null | undefined) {
    this.value.set(v ? startOfDay(v) : null);
  }

  registerOnChange(fn: (v: Date | null) => void) {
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
const SIZES: Record<DatePickerSize, Record<string, string>> = {
  sm: { '--_h0': 'var(--ui-control-h-sm)', '--_ht': `calc(${space('8')} + ${space('0-5')})` },
  md: { '--_h0': 'var(--ui-control-h-md)', '--_ht': `calc(${space('8')} + ${space('1-5')})` },
  lg: { '--_h0': `calc(var(--ui-control-h-md) + ${space('1')})`, '--_ht': `calc(${space('10')} + ${space('0-5')})` },
};

@Component({
  selector: 'ui-date-picker',
  imports: [UiCalendar],
  host: {
    '[attr.data-size]': 'size()',
    '[attr.data-open]': 'open() || null',
    '[attr.data-invalid]': 'invalid() || null',
    '[attr.data-disabled]': 'trigger()?.disabled() || null',
    '[attr.data-readonly]': 'trigger()?.readonly() || null',
    '[attr.data-empty]': '!trigger()?.value() || null',
    '[style]': 'sizes[size()]',
  },
  template: `
    @if (label()) {
      <div class="top" style="display: flex; align-items: baseline; gap: var(--ui-space-1-5)">
        <label style="font-weight: var(--ui-weight-medium)" [id]="labelId" [for]="trigger()?.id()" (click)="focusTrigger($event)">{{ label() }}@if (optional()) {<span class="ui-sr"> ({{ t().optional }})</span>}</label>
        @if (optional()) {<span class="opt" aria-hidden="true">{{ t().optional }}</span>}
      </div>
    }
    <div #box class="box" style="-webkit-tap-highlight-color: transparent" [attr.data-nudge]="nudge() || null" (animationend)="$event.target === $event.currentTarget && nudge.set(false)" (animationcancel)="$event.target === $event.currentTarget && nudge.set(false)">
      <ng-content select="button" />
      <svg class="ui-icon" viewBox="0 0 16 16" aria-hidden="true" style="position: absolute; inset-block: 0; margin-block: auto; color: var(--ui-icon); pointer-events: none; inset-inline-start: var(--_s); inline-size: var(--ui-icon-md); block-size: var(--ui-icon-md)">
        <path d="M4.5 3h7a2 2 0 0 1 2 2v6.5a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM2.5 6.5h11M5.5 1.75v2.5M10.5 1.75v2.5M5.5 9h.01M8 9h.01M10.5 9h.01M5.5 11.25h.01M8 11.25h.01M10.5 11.25h.01" />
      </svg>
      <svg class="chev ui-icon" viewBox="0 0 16 16" aria-hidden="true" style="position: absolute; inset-block: 0; margin-block: auto; color: var(--ui-icon); pointer-events: none; inset-inline-end: calc(var(--_x) + 1px); inline-size: var(--ui-icon-sm); block-size: var(--ui-icon-sm); stroke-width: 1.8; transition: rotate calc(var(--ui-duration-4) * 0.8) var(--ui-ease-out)"><path d="M4.5 6.25 8 9.75l3.5-3.5" /></svg>
    </div>
    <div #card class="card" style="position: fixed; inset: auto; z-index: var(--ui-z-popover); box-sizing: border-box; margin: 0; padding: calc(var(--ui-space-2) + 2px * var(--_t) - 1px); overflow: hidden auto; border: 1px solid transparent; border-radius: var(--ui-date-picker-radius, calc(var(--ui-radius-sm) + 4px + 6px * var(--_t))); background: var(--ui-bg-overlay); color: var(--ui-text); font-size: var(--ui-text-base); -webkit-tap-highlight-color: transparent" popover="manual" role="dialog" aria-modal="false" [id]="panelId" [attr.aria-labelledby]="panelId + '-cal-title'">
      @if (open() && trigger(); as tr) {
        <ui-calendar [id]="panelId + '-cal'" [value]="tr.value()" [minDate]="tr.minDate()" [maxDate]="tr.maxDate()" [isDateDisabled]="tr.isDateDisabled()"
          [locale]="tr.locale()" [weekStartsOn]="tr.weekStartsOn()" [today]="tr.today()" [labels]="t()" (valueChange)="pick($event)" />
      }
    </div>
    <div class="foot" [class.ui-sr]="!message()">
      <p #msg style="margin: 0" [id]="messageId" dir="auto" aria-live="polite">{{ message() }}</p>
    </div>
    @if (trigger()?.required()) {<span hidden [id]="requiredId">{{ t().required }}</span>}
    @if (trigger()?.name(); as name) {<input type="hidden" [name]="name" [value]="submitted()" />}
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_pd: 0%;
      --_h: calc(var(--_h0) + var(--ui-space-1) * var(--_t));
      --_e: var(--ui-text-field-edge, var(--ui-hairline));
      --_w: calc(0.5px + 0.5px * var(--_t));
      --_s: calc(var(--ui-space-2-5) + 2px * var(--_t) - 1px);
      --_x: calc(var(--ui-space-2) + 2px * var(--_t) - 1px);
      --_ps: calc(var(--_s) + var(--ui-icon-md) + var(--ui-space-2));
      --_pe: calc(var(--_x) + var(--ui-icon-md) + var(--ui-space-2));
      --_fg: var(--ui-text);
      display: flex;
      flex-direction: column;
      gap: calc(var(--ui-space-1-5) + 1px * var(--_t));
      min-inline-size: 0;
      color: var(--ui-text);
      font: var(--ui-text-base) / var(--ui-leading-base) var(--ui-font-sans);
    }
    :host([data-empty]) { --_fg: var(--ui-text-placeholder); }
    .top, .foot { padding-inline: calc(2px * var(--_t)); }
    .opt, .foot { color: var(--ui-text-muted); font-size: calc(var(--ui-text-sm) + 0.5px * var(--_t)); line-height: calc(var(--ui-leading-xs) + 1px * var(--_t)); }
    .box {
      position: relative;
      box-sizing: border-box;
      block-size: var(--_h);
      border: 1px solid transparent;
      border-radius: var(--ui-text-field-radius, calc(var(--ui-radius-sm) + 1px + 3px * var(--_t)));
      background: var(--_fill, var(--ui-bg-surface));
      box-shadow: 0 0 0 var(--_w) var(--_e), 0 1px 2px color-mix(in srgb, var(--ui-gray-1000) 6%, transparent);
      font-size: calc(var(--ui-text-base) + 0.5px * var(--_t));
      cursor: pointer;
      transition: var(--ui-duration-2) var(--ui-ease-out);
      transition-property: box-shadow, background;
    }
    @media (hover: hover) { .box:hover { --_e: var(--ui-text-field-edge-hover, color-mix(in srgb, var(--ui-text) 18%, transparent)); } }
    .box:has(:focus-visible) { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    :host([data-open]) .box { --_w: 1px; --_e: var(--ui-text-field-edge-focus, var(--ui-border-input)); }
    :host([data-invalid]) .box {
      --_w: 1px;
      --_e: color-mix(in srgb, var(--ui-danger) 55%, transparent);
      --_fill: color-mix(in srgb, var(--ui-danger-soft) calc(50% * var(--_t)), var(--ui-bg-surface));
      --_pd: calc(10% * var(--_t));
    }
    :host([data-invalid][data-open]) .box { --_e: var(--ui-danger); }
    :host([data-disabled]) { opacity: var(--ui-disabled-opacity); }
    :host([data-disabled]) .box { cursor: not-allowed; --_e: var(--ui-hairline); }
    :host([data-readonly]) .box { cursor: default; }
    .box[data-nudge] { animation: ui-nudge calc(var(--ui-duration-4) * 1.07) var(--ui-ease-out); }
    :host([data-open]) .chev { rotate: 180deg; }
    :host([data-invalid]) p { color: var(--ui-danger); }
    .card { --_y: calc(var(--ui-space-1) * -1); box-shadow: var(--ui-shadow-md); transition: calc((200ms + 20ms * var(--_t)) * var(--ui-motion-scale)) var(--ui-ease-out); transition-property: opacity, scale, translate; }
    @container style(--ui-look-tray: 1) { .card { box-shadow: var(--ui-shadow-lg); } }
    .card:not([data-open]) { display: none !important; }
    .card[data-side='top'] { --_y: var(--ui-space-1); }
    .card[data-enter] { opacity: 0; scale: 0.98; translate: 0 var(--_y); transition: none; }
    @media (pointer: coarse) {
      :host { --_h: calc(var(--_ht) + 2px * var(--_t)); }
      .box { font-size: var(--ui-text-field-touch); }
    }
    @media (forced-colors: active) {
      :host([data-invalid]) .box { outline: 1px solid CanvasText; }
      :host([data-open]) .box { outline: 2px solid Highlight; }
    }
  `,
})
export class UiDatePicker {
  /** Shown above the field and read with the chosen day as its name. Clicking it focuses the field. */
  readonly label = input<string>();
  /** A quiet line under the field. The error takes its place while there is one. */
  readonly hint = input<string>();
  /** Marks the field invalid and shows this message where the hint was. */
  readonly error = input<string | null | undefined>();
  /** 28, 32 or 36px tall; Classic 32, 36 or 40px. Taller, with 16px text, on touch screens. */
  readonly size = input<DatePickerSize>('md');
  /** Adds "Optional" after the label. */
  readonly optional = input(false, { transform: booleanAttribute });
  /** Words to translate: the "Optional" tag, the placeholder and the two month arrows. */
  readonly labels = input<Partial<DatePickerLabels>>({});

  readonly trigger = contentChild(UiDatePickerTrigger);
  protected readonly sizes = SIZES;
  readonly t = computed(() => ({ ...LABELS, ...this.labels() }));
  private readonly uid = nextId++;
  readonly panelId = `ui-date-picker-card-${this.uid}`;
  readonly labelId = `ui-date-picker-label-${this.uid}`;
  protected readonly messageId = `ui-date-picker-msg-${this.uid}`;
  protected readonly requiredId = `ui-date-picker-req-${this.uid}`;

  readonly invalid = computed(() => !!this.error());
  protected readonly message = computed(() => this.error() || this.hint() || '');
  readonly describers = computed(() => [this.trigger()?.required() && this.requiredId, this.message() && this.messageId].filter((id): id is string => !!id));
  readonly open = computed(() => !!this.trigger()?.open());
  protected readonly submitted = computed(() => {
    const v = this.trigger()?.value();
    return v ? toIsoDay(v) : '';
  });
  protected readonly nudge = signal(false);

  private readonly box = viewChild.required<ElementRef<HTMLElement>>('box');
  private readonly card = viewChild.required<ElementRef<HTMLElement>>('card');
  private readonly calendar = viewChild(UiCalendar);
  private readonly msg = viewChild<ElementRef<HTMLElement>>('msg');
  private readonly doc = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private overlay?: OverlayRef;
  private focusOnOpen = false;
  private restore = true;
  private shown = false;

  constructor() {
    const destroy = inject(DestroyRef);
    let was: boolean | undefined;
    effect(() => {
      const now = this.invalid();
      if (now && was === false) this.nudge.set(true);
      was = now;
    });
    effect(() => {
      const t = this.trigger();
      if (t?.open() && (t.disabled() || t.readonly())) untracked(() => this.close(false));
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
    afterNextRender(() => {
      const el = this.trigger()?.el;
      if (isDevMode() && el && !this.label() && !el.hasAttribute('aria-label') && !el.hasAttribute('aria-labelledby')) {
        console.warn('ui-date-picker: give it a label, or an aria-label on the button.', el);
      }
    });
    destroy.onDestroy(() => this.overlay?.hide(false));
  }

  toggle() {
    if (this.open()) this.close(true);
    else this.show();
  }

  /** Opens the card with focus on the chosen day, else today, else the nearest day that can be picked. */
  show() {
    const t = this.trigger();
    if (!t || t.disabled() || t.readonly()) return;
    this.focusOnOpen = true;
    t.open.set(true);
  }

  /** Closes it; with `restore`, focus goes back to the field if it was in the card. */
  close(restore: boolean) {
    this.restore = restore;
    this.trigger()?.open.set(false);
  }

  key(e: KeyboardEvent) {
    if (e.key === 'ArrowDown' && !e.altKey && !this.open() && !this.trigger()?.readonly()) {
      e.preventDefault();
      this.show();
    }
  }

  /** The new value fades in, rising a few px (Classic: a little more, with a blur clearing). */
  rise(el: HTMLElement) {
    const motion = this.motion();
    if (!el.animate || !motion) return;
    const style = this.doc.defaultView!.getComputedStyle(this.host);
    const tray = parseFloat(style.getPropertyValue('--ui-look-tray')) || 0;
    el.animate([{ opacity: 0, transform: `translateY(${3 + tray}px)`, filter: `blur(${2 * tray}px)` }, {}], {
      duration: (240 + 20 * tray) * motion,
      easing: style.getPropertyValue('--ui-ease-out').trim() || 'ease-out',
    });
  }

  protected pick(date: Date | null) {
    this.trigger()?.choose(date);
    this.close(true);
  }

  protected focusTrigger(event: MouseEvent) {
    event.preventDefault();
    this.trigger()?.el.focus();
  }

  private sync(on: boolean) {
    if (!this.browser) return;
    this.overlay ??= new OverlayRef(this.card().nativeElement, this.doc, {
      anchor: () => this.box().nativeElement,
      trigger: () => this.trigger()?.el ?? null,
      side: () => 'bottom',
      align: () => 'start',
      offset: () => OFFSET,
      dismiss: (reason) => this.close(reason === 'escape' || reason === 'trigger'),
    });
    if (!on) {
      this.overlay.hide(this.restore);
      this.restore = true;
      if (this.shown) this.trigger()?.onTouched();
      this.shown = false;
      return;
    }
    this.shown = true;
    this.overlay.show(false);
    if (this.focusOnOpen) this.calendar()?.focusDay();
    this.focusOnOpen = false;
  }

  /** 0 under reduced motion, otherwise the app's motion scale (1 by default). */
  private motion() {
    const view = this.doc.defaultView;
    if (!view?.matchMedia || view.matchMedia('(prefers-reduced-motion: reduce)').matches) return 0;
    const scale = parseFloat(view.getComputedStyle(this.host).getPropertyValue('--ui-motion-scale'));
    return Number.isNaN(scale) ? 1 : scale;
  }
}
