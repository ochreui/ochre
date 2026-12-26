// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Segmented Control, from Ochre (https://ochreui.dev).
 * Needs ochre.css (the --ui-* tokens, .ui-icon and .ui-badge), which `npx ochreui init` adds once.
 *
 * <ui-segmented-control aria-label="Layout" [(value)]="layout">
 *   <button uiSegment value="list">List</button>
 *   <button uiSegment value="board">Board <span uiSegmentCount>3</span></button>
 * </ui-segmented-control>
 * Two to six options, one picked, with a gliding indicator you can also drag.
 * Works with [(value)], signal forms, reactive forms and ngModel.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-segmented-track   tray track (default: ink at 6% over the page)
 *   --ui-segmented-pill    tray pill (default: the surface; lighter than the track in dark mode)
 *   --ui-segmented-fill    buttons and ghost indicator (default: ink at 8%, ghost 5%)
 *   --ui-segmented-line    underline indicator (default: ink)
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  Directive,
  ElementRef,
  Injector,
  OnInit,
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  computed,
  contentChildren,
  forwardRef,
  inject,
  input,
  isDevMode,
  linkedSignal,
  model,
  signal,
  viewChild,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR, NgControl } from '@angular/forms';
import { FORM_FIELD, type FormValueControl } from '@angular/forms/signals';

export type SegmentedVariant = 'tray' | 'buttons' | 'underline' | 'ghost';
export type SegmentedSize = 'sm' | 'md' | 'lg';
export type SegmentedKind = 'radio' | 'tabs';

/** One option: `<button uiSegment value="board">Board</button>`. Native `disabled`, `aria-label`, `aria-controls` and `id` are yours. */
@Directive({
  selector: 'button[uiSegment]',
  host: {
    type: 'button',
    class: 'ui-hit-y',
    style:
      'position: relative; display: inline-flex; flex: none; align-items: center; justify-content: center; gap: var(--ui-space-1-5); box-sizing: border-box; block-size: max(var(--_oh), var(--_min)); min-inline-size: var(--_mw); margin: 0; padding: 0 var(--_px); border: 0; border-radius: var(--_rad); font: inherit; white-space: nowrap; cursor: pointer; -webkit-tap-highlight-color: transparent; transition: color var(--ui-duration-1), background-color var(--ui-duration-1)',
    '[attr.role]': 'group.kind() === "tabs" ? "tab" : "radio"',
    '[attr.aria-checked]': 'group.kind() === "radio" ? active() : null',
    '[attr.aria-selected]': 'group.kind() === "tabs" ? active() : null',
    '[attr.tabindex]': 'group.stop() === this ? 0 : -1',
    '[attr.data-active]': 'active() || null',
    '[disabled]': 'off()',
  },
})
export class UiSegment<T = string> implements OnInit {
  readonly value = input.required<T>();
  readonly disabled = input(false, { transform: booleanAttribute });
  /** False until the inputs are in: `@for` sets each option's value after the previous option has rendered. */
  readonly ready = signal(false);

  readonly el = inject<ElementRef<HTMLButtonElement>>(ElementRef).nativeElement;
  protected readonly group = inject<UiSegmentedControl<T>>(forwardRef(() => UiSegmentedControl));
  readonly active = computed(() => Object.is(this.group.current(), this.value()));
  readonly off = computed(() => this.disabled() || this.group.off());

  ngOnInit() {
    this.ready.set(true);
  }
}

/** A small count after the label: `<span uiSegmentCount>3</span>`. It is part of the option's name. */
@Directive({
  selector: '[uiSegmentCount]',
  host: {
    class: 'ui-seg-n',
    '[style]': 'group?.variant() === "ghost" ? plain : null',
    style:
      'display: inline-grid; place-items: center; box-sizing: border-box; min-inline-size: calc(16px + 2px * var(--ui-look-tray, 0)); block-size: calc(16px + 2px * var(--ui-look-tray, 0)); padding: 0 calc(4px + 1px * var(--ui-look-tray, 0)); border-radius: calc(5px + 4px * var(--ui-look-tray, 0)); font-size: var(--ui-text-xs); line-height: 1; font-weight: calc(500 + 100 * var(--ui-look-tray, 0)); font-variant-numeric: tabular-nums',
  },
})
export class UiSegmentCount {
  protected readonly group = inject<UiSegmentedControl<unknown>>(forwardRef(() => UiSegmentedControl), { optional: true });
  protected readonly plain = 'min-inline-size: 0; padding: 0; background: none; color: var(--ui-text-muted); font-size: var(--ui-text-sm); font-weight: 400; letter-spacing: normal';
}

const space = (n: string) => `var(--ui-space-${n})`;
const SIZES: Record<SegmentedSize, Record<string, string>> = {
  sm: { '--_z': space('6'), '--_zt': '2px', '--_sp': space('2'), '--_fs': 'var(--ui-text-sm)', '--_lh': 'var(--ui-leading-xs)', '--_ic': 'var(--ui-icon-sm)' },
  md: { '--_z': `calc(${space('6')} + ${space('1')})`, '--_zt': '2px', '--_sp': space('2-5'), '--_fs': 'var(--ui-text-base)', '--_lh': 'var(--ui-leading-base)', '--_ic': 'var(--ui-icon-md)' },
  lg: { '--_z': space('8'), '--_zt': '4px', '--_sp': space('3'), '--_fs': 'var(--ui-text-base)', '--_lh': 'var(--ui-leading-base)', '--_ic': 'var(--ui-icon-md)' },
};

/** The ghost look and icon-only squares, kept inline so the stylesheet stays small. Tighter letters keep the heavier picked label (--_aw) as wide as before. */
const GHOST = {
  '--_t': '0', '--_p': '2px', '--_g': '4px', '--_rad': 'var(--ui-radius-md)', '--_wash': 'none', '--_f': 'color-mix(in srgb, var(--ui-text) 5%, transparent)', 'font-weight': '400', '--_aw': '500', '--_al': '-0.0085em',
  '--ui-duration-1': 'var(--ui-duration-3)', '--_l': 'calc(380ms * var(--ui-motion-scale))', '--_r': 'var(--_l)',
};
const GHOST_EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
const FLUSH = { 'margin-inline': '-2px', 'max-inline-size': 'calc(100% + 4px)' };
const ICONS = { '--_px': 'calc((var(--_oh) - var(--_ic)) / 2)' };
const GHOST_ICONS = { '--_g': '2px', '--_ic': '15px', '--_rad': 'calc(var(--ui-radius-md) - 1px)' };

@Component({
  selector: 'ui-segmented-control',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => UiSegmentedControl), multi: true }],
  host: {
    '[attr.role]': 'kind() === "tabs" ? "tablist" : "radiogroup"',
    '[attr.aria-disabled]': 'off() || null',
    '[attr.data-variant]': 'variant()',
    '[attr.data-size]': 'size()',
    '[attr.data-full]': 'fullWidth() || null',    '[attr.data-pressed]': 'pressed() || null',
    '[style]': 'look()',
    '(keydown)': 'key($event)',
    '(click)': 'clicked($event)',
    '(pointerdown)': 'down($event)',
    '(pointermove)': 'move($event)',
    '(pointerup)': 'up()',
    '(pointercancel)': 'end()',
    '(focusout)': 'left($event)',
  },
  template: `
    <div class="sc" #sc (scroll)="fade()" [style]="scStyle">
      <div class="row" #row [style]="rowStyle">
        <span class="ind" #ind aria-hidden="true" [style]="indStyle" [style.transition-timing-function]="ghostEase()" [style.scale]="ghostEase() && 'none'"></span>
        <ng-content />
      </div>
    </div>
    @if (name()) {<input type="hidden" [name]="name()" [value]="current() ?? ''" />}
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_H: calc(var(--_z) + var(--_zt) * var(--_t));
      --_rad: calc(var(--ui-radius-sm) + 2px * var(--_t));
      --_l: calc((150ms + 120ms * var(--_t)) * var(--ui-motion-scale));
      --_r: calc((220ms + 180ms * var(--_t)) * var(--ui-motion-scale));
      --_wash: color-mix(in srgb, var(--ui-text) calc(5% - 5% * var(--_t)), transparent);
      --_p: 0; --_g: 0; --_bg: none; --_base: none; --_fl: 0px; --_fr: 0px; --_rd: flex; --_it: 0; --_ih: auto; --_im: 0; --_ir: var(--_rad); --_is: none; --_ib: var(--ui-segmented-fill, var(--_f)); --_oh: var(--_H); --_min: 0px; --_mw: 0px; --_px: calc(var(--_sp) + 2px * var(--_t)); --_dl: var(--ui-duration-3); --_dr: var(--ui-duration-3); --_fo: var(--ui-focus-offset-inset); --_do: var(--ui-disabled-opacity);
      display: block;
      inline-size: fit-content;
      min-inline-size: 0;
      max-inline-size: 100%;
      font: var(--ui-weight-medium) calc(var(--_fs) + 0.5px * var(--_t)) / var(--_lh) var(--ui-font-sans);
    }
    :host([data-full]) { --_rd: grid; inline-size: 100%; }
    .row { grid-auto-flow: column; grid-auto-columns: 1fr; }
    :host([aria-disabled]) { opacity: var(--ui-disabled-opacity); }
    .ind[data-ready] {
      transition: left var(--_dl) var(--ui-ease-out), right var(--_dr) var(--ui-ease-out),
        scale var(--ui-duration-1), opacity var(--ui-duration-1);
    }
    .ind[data-dir='r'] { --_dl: var(--_r); --_dr: var(--_l); }
    .ind[data-dir='l'] { --_dl: var(--_l); --_dr: var(--_r); }
    :host([data-pressed]) .ind { scale: calc(1 - 0.03 * var(--ui-motion-scale)); }
    :host([data-variant='buttons']) {
      --_p: var(--ui-space-1);
      --_g: var(--ui-space-2);
      --_ib: var(--ui-segmented-fill, color-mix(in srgb, var(--ui-text) 8%, transparent));
      --_fo: calc(2px - 4px * var(--_t));
    }
    :host([data-variant='buttons']:not([data-full])) { margin-inline: calc(var(--_p) * -1); max-inline-size: calc(100% + var(--_p) * 2); }
    :host([data-variant='tray']) {
      --_p: calc(2px + 1px * var(--_t));
      --_oh: calc(var(--_H) - 4px + 4px * var(--_t));
      --_bg: var(--ui-segmented-track, color-mix(in srgb, var(--ui-text) 6%, transparent));
      --_ib: var(--ui-segmented-pill, light-dark(var(--ui-bg-surface), var(--ui-bg-muted)));
      --_is: var(--ui-shadow-sm);
    }
    :host([data-variant='underline']) {
      --_oh: calc(var(--_H) + 6px);
      --_g: var(--ui-space-5);
      --_px: 2px;
      --_wash: none;
      --_base: inset 0 calc(-0.5px - 0.5px * var(--_t)) var(--ui-hairline);
      --_ib: var(--ui-segmented-line, var(--ui-text));
      --_it: auto;
      --_ih: calc(1.5px + 0.5px * var(--_t));
      --_im: 2px;
      --_ir: 2px 2px 0 0;
    }
    :host ::ng-deep [uiSegment] { background: none; color: var(--ui-text-muted); }
    :host ::ng-deep [uiSegment] > svg { inline-size: var(--_ic); block-size: var(--_ic); }
    :host([data-variant='buttons']) ::ng-deep [uiSegment] { box-shadow: inset 0 0 0 0.5px var(--ui-hairline); }
    :host ::ng-deep [data-active] { color: var(--ui-text); font-weight: var(--_aw, inherit) !important; letter-spacing: var(--_al, normal); }
    :host ::ng-deep .ui-seg-n { background: color-mix(in srgb, var(--ui-text) 6%, transparent); }
    :host ::ng-deep :focus-visible { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--_fo); }
    :host ::ng-deep :disabled { opacity: var(--_do); cursor: not-allowed; }
    :host([aria-disabled]) { --_do: 1; }
    @media (hover: hover) {
      :host ::ng-deep [uiSegment]:not(:disabled, [data-active]):hover { color: var(--ui-text); background: var(--_wash); }
    }
    @media (pointer: coarse) {
      :host { --_min: var(--ui-space-10); --_mw: var(--ui-control-h-touch-min); }
    }
    @media (forced-colors: active) {
      :host([data-variant]) { --_ib: Highlight; --_is: none; }
      :host([data-variant='underline']) { --_base: inset 0 -1px CanvasText; }
      :host([data-variant='tray']) .sc { outline: 1px solid CanvasText; outline-offset: -1px; }
      .ind { forced-color-adjust: none; }
      :host(:not([data-variant='underline'])) ::ng-deep [data-active] { forced-color-adjust: none; --ui-text-muted: HighlightText; color: HighlightText; }
    }
  `,
})
export class UiSegmentedControl<T = string> implements ControlValueAccessor, FormValueControl<T | null> {
  /** The picked option's value; `null` until one is picked. Bind `[(value)]`, `[formField]`, `formControlName` or `ngModel`. */
  readonly value = model<T | null>(null);
  /** The picked value now. Form writes land here without emitting `valueChange`. */
  readonly current = linkedSignal(() => this.value());
  /** `tray`: a track with a raised pill. `buttons`: separate chips with a sliding fill. `underline`: text tabs with a sliding line. `ghost`: `buttons` without edges, with counts in plain text. */
  readonly variant = input<SegmentedVariant>('tray');
  /** 24, 28 or 32px tall; Classic 26, 30 or 36px. At least 40px on touch screens. */
  readonly size = input<SegmentedSize>('md');
  /** Fills its container with equal options, each as wide as the widest needs. */
  readonly fullWidth = input(false, { transform: booleanAttribute });
  /** Every option is only an icon, with an `aria-label`: they become squares, 28px at `md`. */
  readonly iconOnly = input(false, { transform: booleanAttribute });
  /** `radio` picks a value (a radiogroup). `tabs` switches panels (a tablist): add `aria-controls` to each option. */
  readonly kind = input<SegmentedKind>('radio');
  /** Disables every option. Forms set it too. */
  readonly disabled = input(false, { transform: booleanAttribute });
  /** Submits the value with a native form, through a hidden input. Signal forms set it from the field. */
  readonly name = input('');

  protected readonly ghostEase = computed(() => (this.variant() === 'ghost' ? GHOST_EASE : null));
  protected readonly look = computed(() => {
    const ghost = this.variant() === 'ghost';
    const icons = this.iconOnly();
    if (!ghost && !icons) return SIZES[this.size()];
    return { ...SIZES[this.size()], ...(ghost && GHOST), ...(ghost && !this.fullWidth() && FLUSH), ...(icons && ICONS), ...(ghost && icons && GHOST_ICONS) };
  });
  protected readonly scStyle =
    'display: flex; overflow-x: auto; scrollbar-width: none; overscroll-behavior-x: contain; touch-action: pan-x; padding: var(--_p); border-radius: calc(var(--ui-radius-md) + 3px * var(--_t)); background: var(--_bg); box-shadow: var(--_base); mask: linear-gradient(to right, #0000, #000 var(--_fl), #000 calc(100% - var(--_fr)), #0000)';
  protected readonly rowStyle = 'position: relative; display: var(--_rd); flex: none; gap: var(--_g); min-inline-size: 100%; user-select: none';
  protected readonly indStyle =
    'position: absolute; inset-block: var(--_it) 0; block-size: var(--_ih); margin-inline: var(--_im); border-radius: var(--_ir); background: var(--_ib); box-shadow: var(--_is); pointer-events: none';
  private readonly options = contentChildren<UiSegment<T>>(UiSegment, { descendants: true });
  protected readonly segments = computed(() => this.options().filter((s) => s.ready()));
  protected readonly pressed = signal(false);
  private readonly preview = signal<UiSegment<T> | null>(null);
  private readonly formDisabled = signal(false);
  readonly off = computed(() => this.disabled() || this.formDisabled());
  private readonly selected = computed(() => this.segments().find((s) => s.active()));
  private readonly enabled = computed(() => this.segments().filter((s) => !s.off()));
  /** The option that Tab lands on: the picked one, or the first enabled one. */
  readonly stop = computed(() => {
    const s = this.selected();
    return s && !s.off() ? s : this.enabled()[0];
  });

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly doc = inject(DOCUMENT);
  private readonly destroy = inject(DestroyRef);
  private readonly sc = viewChild.required<ElementRef<HTMLElement>>('sc');
  private readonly row = viewChild.required<ElementRef<HTMLElement>>('row');
  private readonly ind = viewChild.required<ElementRef<HTMLElement>>('ind');
  private readonly ro?: ResizeObserver;
  private lastLeft?: number;
  private initial: T | null = null;
  private readonly injector = inject(Injector);
  private onChange: (v: T | null) => void = () => {};
  private onTouched: () => void = () => {};

  constructor() {
    const view = this.doc.defaultView;
    if (view?.ResizeObserver) this.ro = new view.ResizeObserver(() => this.place());
    afterRenderEffect(() => {
      const ro = this.ro;
      if (!ro) return;
      ro.disconnect();
      ro.observe(this.row().nativeElement);
      for (const s of this.segments()) ro.observe(s.el);
    });
    afterRenderEffect(() => {
      this.variant();
      this.size();
      this.fullWidth();
      this.place();
    });
    afterNextRender(() => {
      this.initial = this.current();
      const root = this.host.getRootNode();
      const reset = (e: Event) => this.formReset(e);
      root.addEventListener('reset', reset);
      this.destroy.onDestroy(() => root.removeEventListener('reset', reset));
      const watch = view?.MutationObserver && new view.MutationObserver(() => this.place());
      watch?.observe(this.doc.documentElement, { attributes: true, subtree: true, attributeFilter: ['dir'] });
      if (isDevMode()) {
        if (!this.host.hasAttribute('aria-label') && !this.host.hasAttribute('aria-labelledby')) {
          console.warn('ui-segmented-control: give it an aria-label or aria-labelledby that names the choice.', this.host);
        }
        for (const s of this.segments()) {
          if (!s.el.textContent?.trim() && !s.el.hasAttribute('aria-label')) console.warn('uiSegment: an option with only an icon needs an aria-label.', s.el);
        }
      }
      this.destroy.onDestroy(() => {
        watch?.disconnect();
        this.ro?.disconnect();
      });
    });
  }

  /** Moves the indicator under the picked (or dragged-over) option, and updates the side fades. */
  private place() {
    const ind = this.ind().nativeElement;
    const seg = (this.preview() ?? this.selected())?.el;
    const row = this.row().nativeElement.getBoundingClientRect();
    this.fade();
    if (!seg || !row.width) {
      ind.style.opacity = '0';
      return;
    }
    const r = seg.getBoundingClientRect();
    const k = this.row().nativeElement.offsetWidth / row.width || 1;
    const left = (r.left - row.left) * k;
    if (this.lastLeft !== undefined && Math.abs(left - this.lastLeft) > 0.5) ind.dataset['dir'] = left > this.lastLeft ? 'r' : 'l';
    this.lastLeft = left;
    ind.style.left = `${left}px`;
    ind.style.right = `${(row.right - r.right) * k}px`;
    ind.style.opacity = '';
    if (!ind.hasAttribute('data-ready')) {
      this.reveal(seg, true);
      void ind.offsetWidth;
      this.doc.defaultView?.requestAnimationFrame(() => ind.setAttribute('data-ready', ''));
    }
  }

  protected fade() {
    const sc = this.sc().nativeElement;
    const max = sc.scrollWidth - sc.clientWidth;
    const x = sc.scrollLeft;
    const rtl = this.doc.defaultView?.getComputedStyle(sc).direction === 'rtl';
    const [l, r] = rtl ? [max + x, -x] : [x, max - x];
    sc.style.setProperty('--_fl', l > 1 ? '24px' : '0px');
    sc.style.setProperty('--_fr', r > 1 ? '24px' : '0px');
  }

  /** Scrolls the row, never the page, until the option is in view. */
  private reveal(el: HTMLElement, now = false) {
    const sc = this.sc().nativeElement;
    if (sc.scrollWidth <= sc.clientWidth) return;
    const a = el.getBoundingClientRect();
    const b = sc.getBoundingClientRect();
    const pad = 24;
    const d = a.left < b.left + pad ? a.left - b.left - pad : a.right > b.right - pad ? a.right - b.right + pad : 0;
    const view = this.doc.defaultView;
    const still = now || view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches || parseFloat(view?.getComputedStyle(sc).getPropertyValue('--ui-motion-scale') ?? '') === 0;
    if (d) sc.scrollBy({ left: (d * sc.offsetWidth) / b.width || d, behavior: still ? 'instant' : 'smooth' });
  }

  private select(seg: UiSegment<T>, focus = false) {
    if (seg.off()) return;
    if (focus) seg.el.focus();
    this.reveal(seg.el);
    this.pick(seg.value());
  }

  private pick(v: T | null) {
    if (Object.is(v, this.current())) return;
    this.current.set(v);
    this.value.set(v);
    this.onChange(v);
  }

  /** A native form reset puts back the first value with a name or a signal field (ending pristine); form directives reset their own. */
  protected formReset(e: Event) {
    if (e.target !== this.host.closest('form')) return;
    setTimeout(() => {
      if (e.defaultPrevented) return;
      const opts = { self: true, optional: true } as const;
      const signalField = this.injector.get(FORM_FIELD, null, opts);
      if (signalField) return signalField.state().reset(this.initial);
      if (this.name() && !(this.injector.get(NgControl, null, opts) as { formDirective?: unknown } | null)?.formDirective) this.pick(this.initial);
    });
  }

  private hit(target: EventTarget | null) {
    return this.segments().find((s) => s.el.contains(target as Node));
  }

  private nearest(x: number) {
    let best: UiSegment<T> | undefined;
    let dist = Infinity;
    for (const s of this.enabled()) {
      const r = s.el.getBoundingClientRect();
      const d = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
      if (d < dist) [best, dist] = [s, d];
    }
    return best;
  }

  protected key(e: KeyboardEvent) {
    const segs = this.enabled();
    const cur = segs.findIndex((s) => s.el === e.target);
    if (cur < 0 || e.altKey || e.ctrlKey || e.metaKey) return;
    const rtl = this.doc.defaultView?.getComputedStyle(this.host).direction === 'rtl';
    const tabs = this.kind() === 'tabs';
    const step: Record<string, number> = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, ArrowDown: tabs ? 0 : 1, ArrowUp: tabs ? 0 : -1 };
    const n = segs.length;
    const i = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : step[e.key] ? (cur + step[e.key] + n) % n : -1;
    if (i < 0) return;
    e.preventDefault();
    this.select(segs[i], true);
  }

  /** Keyboard Enter / Space, a tap, or an assistive-technology click. A mouse press was already handled on release. */
  protected clicked(e: MouseEvent) {
    if ((e as PointerEvent).pointerType === 'mouse') return;
    const s = this.hit(e.target);
    if (s) this.select(s);
  }

  protected down(e: PointerEvent) {
    const s = this.hit(e.target);
    if (e.pointerType !== 'mouse' || e.button !== 0 || !s || s.off()) return;
    this.host.setPointerCapture?.(e.pointerId);
    this.pressed.set(true);
    this.preview.set(s);
  }

  protected move(e: PointerEvent) {
    if (!this.pressed()) return;
    const s = this.nearest(e.clientX);
    if (s && s !== this.preview()) this.preview.set(s);
  }

  protected up() {
    const s = this.preview();
    if (!this.pressed()) return;
    this.end();
    if (s) this.select(s);
  }

  protected end() {
    this.pressed.set(false);
    this.preview.set(null);
  }

  protected left(e: FocusEvent) {
    if (!this.host.contains(e.relatedTarget as Node)) this.onTouched();
  }

  writeValue(v: T | null) {
    this.current.set(v ?? null);
  }

  registerOnChange(fn: (v: T | null) => void) {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void) {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean) {
    this.formDisabled.set(disabled);
  }
}
