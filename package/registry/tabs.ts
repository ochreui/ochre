// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Tabs, from Ochre (https://ochreui.dev).
 * Needs ochre.css (the --ui-* tokens and .ui-icon), added once by `npx ochreui init`.
 *
 * <ui-tabs label="Project" [(value)]="view">
 *   <button uiTab value="overview">Overview</button>
 *   <button uiTab value="activity" [count]="3">Activity</button>
 *   <ng-template uiTabPanel value="overview">…</ng-template>
 *   <ng-template uiTabPanel value="activity">…</ng-template>
 * </ui-tabs>
 * `line` is a classic tab bar with a sliding underline; `chip` is a browser-like strip of raised chips with close buttons.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-tabs-gap         space between tabs (default: 0 for line, 6px for chip)
 *   --ui-tabs-min         narrowest a chip tab gets before the strip scrolls (default: 92px)
 *   --ui-tabs-chip-bg     fill of the chosen chip (default: the overlay surface)
 *   --ui-tabs-indicator   underline of the chosen line tab (default: ink)
 *   --ui-tabs-panel-gap   space above a panel (default: 12px)
 */
import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DOCUMENT,
  DestroyRef,
  Directive,
  OnInit,
  ElementRef,
  TemplateRef,
  afterEveryRender,
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  computed,
  contentChildren,
  effect,
  forwardRef,
  inject,
  input,
  isDevMode,
  model,
  output,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from '@angular/core';

export type TabsVariant = 'line' | 'chip';
export type TabsSize = 'sm' | 'md';
export type TabsActivation = 'auto' | 'manual';
export interface TabsLabels {
  /** Name of a tab's close button; `{name}` becomes the tab's name. */
  close: string;
  /** Name of the + button. */
  add: string;
}

const LABELS: TabsLabels = { close: 'Close {name}', add: 'New tab' };
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"]),[contenteditable="true"]';
let nextId = 0;

/** A 16px icon before the label: `<svg uiTabIcon …>`. Hidden from screen readers. */
@Directive({
  selector: '[uiTabIcon]',
  host: { 'aria-hidden': 'true', style: 'flex: none; inline-size: var(--ui-icon-md); block-size: var(--ui-icon-md)' },
})
export class UiTabIcon {}

/** A panel: `<ng-template uiTabPanel value="activity">…</ng-template>`. Rendered the first time its tab is chosen. */
@Directive({ selector: 'ng-template[uiTabPanel]' })
export class UiTabPanel implements OnInit {
  readonly value = input.required<string>();
  /** Keep it rendered (hidden) after another tab is chosen, so its state survives. */
  readonly keep = input(true, { transform: booleanAttribute });
  readonly tpl = inject(TemplateRef);
  readonly tabs = inject<UiTabs>(forwardRef(() => UiTabs));
  readonly id = `ui-tabpanel-${nextId++}`;
  readonly ready = signal(false);

  ngOnInit() {
    this.ready.set(true);
  }
}

/** One tab: `<button uiTab value="activity">Activity</button>`. */
@Component({
  selector: 'button[uiTab]',
  host: {
    type: 'button',
    role: 'tab',
    '[id]': 'id()',
    '[attr.aria-selected]': 'chosen()',
    '[attr.aria-controls]': 'tabs.panelId(value())',
    '[attr.aria-disabled]': 'disabled() || null',
    '[attr.aria-keyshortcuts]': 'closable() ? "Delete" : null',
    '[attr.tabindex]': 'tabs.stop() === this ? 0 : -1',
    '[attr.data-closable]': 'closable() || null',
    '[attr.data-hot]': 'hot() || null',
    '[attr.data-enter]': 'enter || null',
    '(click)': 'tabs.choose(this)',
    '(auxclick)': 'middle($event)',
    '(mousedown)': '$event.button === 1 || disabled() ? $event.preventDefault() : undefined',
    '(pointerenter)': 'hover($event, true)',
    '(pointerleave)': 'hover($event, false)',
    '(focus)': 'focused.set(true)',
    '(blur)': 'focused.set(false)',
  },
  template: `<ng-content select="[uiTabIcon]" /><span class="lbl" #lbl [attr.data-cut]="cut() || null"><ng-content /></span>@if (count() != null && count() !== '') {<span class="n"><span class="sr">, </span>{{ count() }}</span>}`,
  styles: `
    :host {
      --_e: left;
      position: relative;
      display: inline-flex;
      flex: var(--_fx, none);
      align-items: center;
      gap: var(--ui-space-1-5);
      box-sizing: border-box;
      min-inline-size: var(--_mn, auto);
      block-size: var(--_h);
      margin: 0;
      padding: 0 var(--_pe) 0 var(--_ps);
      border: 0;
      border-radius: var(--_r);
      background: none;
      color: var(--ui-text-muted);
      font: inherit;
      white-space: nowrap;
      cursor: pointer;
      user-select: none;
      -webkit-tap-highlight-color: transparent;
      transition: color var(--ui-duration-2), background-color var(--ui-duration-2), box-shadow var(--ui-duration-2);
    }
    :host(:dir(rtl)) { --_e: right; }
    :host([data-closable]) { padding-inline-end: calc(var(--_pe) + 16px); }
    :host([aria-selected='true']) { color: var(--ui-text); font-weight: var(--ui-weight-medium); background: var(--_cb, none); box-shadow: var(--_cs, none); }
    :host([data-hot]:not([aria-selected='true'], [aria-disabled])) { color: var(--ui-text); background: var(--_hb, none); }
    @media (hover: hover) {
      :host(:not([aria-selected='true'], [aria-disabled]):hover) { color: var(--ui-text); background: var(--_hb, none); }
    }
    :host(:focus-visible) { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset-inset); }
    :host([aria-disabled]) { opacity: var(--ui-disabled-opacity); cursor: not-allowed; }
    :host([data-enter]) { animation: in calc(140ms * var(--ui-motion-scale)) var(--ui-ease-out) both; }
    @keyframes in { from { opacity: 0; } }
    .lbl { flex: 0 1 auto; min-inline-size: 0; overflow: hidden; padding-inline-end: var(--_lp, 0px); }
    .lbl[data-cut] { mask: linear-gradient(to var(--_e), #0000, #000 calc(var(--_lp, 0px) + 14px)); }
    .n {
      display: inline-grid; place-items: center; box-sizing: border-box; min-inline-size: 16px; block-size: 16px; padding: 0 4px;
      border-radius: 5px; background: color-mix(in srgb, var(--ui-text) 7%, transparent); color: var(--ui-text-muted);
      font-size: var(--ui-text-xs); line-height: 1; font-weight: var(--ui-weight-medium); font-variant-numeric: tabular-nums;
    }
    .sr { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    @media (pointer: coarse) { :host { min-block-size: 36px; } }
    @media (forced-colors: active) {
      :host([aria-selected='true']) { outline: var(--_fo, 0px) solid SelectedItem; outline-offset: -1px; }
      :host(:focus-visible) { outline: 2px solid Highlight; outline-offset: -2px; }
    }
  `,
})
export class UiTab implements OnInit {
  readonly value = input.required<string>();
  /** Shows a close button inside the tab's end; Delete and a middle click close it too. */
  readonly closable = input(false, { transform: booleanAttribute });
  /** Skipped by the arrow keys and can't be chosen. */
  readonly disabled = input(false, { transform: booleanAttribute });
  /** A small number after the label, read as part of the name ("Inbox, 3"). */
  readonly count = input<number | string | null>(null);
  readonly id = input(`ui-tab-${nextId++}`);
  /** False until the inputs are in: `@for` sets them after the previous tab has rendered. */
  readonly ready = signal(false);

  readonly el = inject<ElementRef<HTMLButtonElement>>(ElementRef).nativeElement;
  readonly tabs = inject<UiTabs>(forwardRef(() => UiTabs));
  private readonly lbl = viewChild.required<ElementRef<HTMLElement>>('lbl');
  readonly chosen = computed(() => this.tabs.current() === this.value());
  readonly hot = signal(false);
  readonly focused = signal(false);
  /** Where the close button sits, in the strip's layout px. */
  readonly closeAt = signal(0);
  /** The label is clipped, so it fades at its end. */
  readonly cut = signal(false);
  protected readonly enter = this.tabs.settled;

  /** The tab's name for its close button. */
  measure() {
    const l = this.lbl().nativeElement;
    this.cut.set(l.scrollWidth > l.clientWidth + 1);
  }

  name() {
    return this.el.getAttribute('aria-label') || this.lbl().nativeElement.textContent?.trim() || this.value();
  }

  ngOnInit() {
    this.ready.set(true);
  }

  protected hover(e: PointerEvent, on: boolean) {
    if (e.pointerType !== 'touch') this.hot.set(on);
  }

  protected middle(e: MouseEvent) {
    if (e.button === 1 && this.closable() && !this.disabled()) this.tabs.close(this);
  }
}

@Component({
  selector: 'ui-tabs',
  imports: [NgTemplateOutlet],
  host: {
    '[attr.data-variant]': 'variant()',
    '[attr.data-size]': 'size()',
    '[attr.aria-label]': 'null',
    '[attr.aria-labelledby]': 'null',
    '(focusin)': 'focusIn($event)',
    '(focusout)': 'focusOut($event)',
  },
  template: `
    <div [style]="barStyle">
      <div class="sc" #sc [style]="scStyle" (scroll)="fade()" (keydown)="key($event)">
        <div role="tablist" aria-orientation="horizontal" [style]="rowStyle" [attr.aria-label]="label() || ariaLabel() || null" [attr.aria-labelledby]="ariaLabelledby() || null">
          <ng-content />
        </div>
        @if (variant() === 'line') {<span class="ind" #ind aria-hidden="true" [style]="indStyle"></span>}
        @for (t of closables(); track t) {
          <button type="button" class="x" tabindex="-1" [style]="xStyle" [style.left.px]="t.closeAt()" [attr.aria-label]="closeName(t)" [attr.data-on]="t.chosen() || t.hot() || t.focused() || null" [disabled]="t.disabled()" (mousedown)="$event.preventDefault()" (click)="close(t)" (pointerenter)="t.hot.set($event.pointerType !== 'touch')" (pointerleave)="t.hot.set(false)">
            <svg class="ui-icon" viewBox="0 0 16 16" aria-hidden="true" style="inline-size: 12px; block-size: 12px"><path d="M5 5l6 6M11 5l-6 6" /></svg>
          </button>
        }
      </div>
      @if (addable()) {
        <button type="button" class="add" #plus [style]="addStyle" [attr.aria-label]="l().add" (click)="add.emit()">
          <svg class="ui-icon" viewBox="0 0 16 16" aria-hidden="true" style="inline-size: var(--ui-icon-md); block-size: var(--ui-icon-md)"><path d="M8 3v10M3 8h10" /></svg>
        </button>
      }
    </div>
    @for (p of panels(); track p) {
      @if (rendered().has(p.value()) && (p.keep() || current() === p.value())) {
        <div class="panel" #panel role="tabpanel" [id]="p.id" [attr.aria-labelledby]="tabOf(p.value())?.id()" [hidden]="current() !== p.value()">
          <ng-container [ngTemplateOutlet]="p.tpl" />
        </div>
      }
    }
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_xd: 0px;
      --_h: calc(var(--ui-space-8) + 4px * var(--_t));
      --_ps: var(--ui-space-3);
      --_pe: var(--ui-space-3);
      --_r: calc(var(--ui-radius-sm) + 2px * var(--_t));
      --_g: 0px;
      --_fl: 0px;
      --_fr: 0px;
      --_ar: calc(7px + 1px * var(--_t));
      --_ab: calc(28px + 4px * var(--_t));
      --_col: 1fr;
      --_bs: inset 0 calc(-0.5px - 0.5px * var(--_t)) var(--ui-hairline);
      --_lp: initial; --_fx: initial; --_mn: initial; --_cb: initial; --_cs: initial; --_hb: initial; --_fo: initial; --_sp: initial;
      display: block;
      min-inline-size: 0;
      max-inline-size: 100%;
      color: var(--ui-text);
      font: calc(var(--ui-text-base) + 0.5px * var(--_t)) / var(--ui-leading-base) var(--ui-font-sans);
    }
    :host([data-size='sm']) { --_h: calc(var(--ui-space-6) + 4px + 4px * var(--_t)); --_ps: var(--ui-space-2-5); --_pe: var(--ui-space-2-5); }
    :host([data-variant='chip']) {
      --_h: calc(var(--ui-space-6) + 4px + 4px * var(--_t));
      --_ps: var(--ui-space-2-5);
      --_pe: var(--ui-space-2-5);
      --_lp: var(--ui-space-1-5);
      --_g: var(--ui-space-1-5);
      --_r: var(--_ar);
      --_fx: 0 1 auto;
      --_mn: var(--ui-tabs-min, 92px);
      --_cb: var(--ui-tabs-chip-bg, var(--ui-bg-overlay));
      --_cs: var(--ui-shadow-sm);
      --_hb: color-mix(in srgb, var(--ui-text) 4%, transparent);
      --_fo: 1px;
      --_sp: 3px;
      --_col: auto;
      --_bs: none;
    }
    :host([data-variant='chip'][data-size='sm']) { --_h: calc(var(--ui-space-6) + 4px * var(--_t)); }
    .sc::-webkit-scrollbar { display: none; }
    .ind[data-ready] { transition: translate var(--ui-duration-3) var(--ui-ease-out), inline-size var(--ui-duration-3) var(--ui-ease-out); }
    .x { opacity: 0; pointer-events: none; transition: opacity calc(120ms * var(--ui-motion-scale)), background-color var(--ui-duration-2), color var(--ui-duration-2); }
    .x[data-on] { opacity: 1; pointer-events: auto; }
    .x::after { content: ''; position: absolute; inset: -4px; }
    .add:focus-visible { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset-inset); }
    @media (hover: hover) {
      .x:hover, .add:hover { color: var(--ui-text); background: color-mix(in srgb, var(--ui-text) 9%, transparent); }
    }
    .panel { padding-block-start: var(--ui-tabs-panel-gap, var(--ui-space-3)); }
    .panel:focus-visible { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); border-radius: var(--ui-radius-sm); }
    @media (pointer: coarse) {
      :host { --_ab: 36px; --_xd: -5px; }
      :host(:dir(rtl)) { --_xd: 5px; }
      .x { opacity: 1; pointer-events: auto; }
    }
    @media (forced-colors: active) {
      .ind { forced-color-adjust: none; background: CanvasText; }
      .x, .add { color: ButtonText; }
    }
  `,
})
export class UiTabs {
  /** The chosen tab's value. Defaults to the first enabled tab; null once the last tab is gone. */
  readonly value = model<string | null>(null);
  /** `line`: an underline slides under the chosen tab. `chip`: the chosen tab is a raised chip, as in a work-area tab strip. */
  readonly variant = input<TabsVariant>('line');
  /** Line tabs 32 or 28px tall, chip tabs 28 or 24px; Classic +4, at least 36 on touch screens. */
  readonly size = input<TabsSize>('md');
  /** `auto` chooses as the arrow keys move; `manual` only moves focus until Enter or Space. */
  readonly activation = input<TabsActivation>('auto');
  /** Shows a + button after the last tab that emits `add`. */
  readonly addable = input(false, { transform: booleanAttribute });
  /** Names the tab list for screen readers. */
  readonly label = input('');
  readonly ariaLabel = input('', { alias: 'aria-label' });
  readonly ariaLabelledby = input('', { alias: 'aria-labelledby' });
  /** Every string the strip shows or speaks. */
  readonly labels = input<Partial<TabsLabels>>({});
  /** A close button, Delete or a middle click asked to close this tab. Remove it from your list; Tabs then chooses a neighbour. */
  readonly tabClose = output<string>();
  /** The + button was pressed. Add a tab and set `value` to it. */
  readonly add = output<void>();

  protected readonly barStyle = 'display: grid; grid-template-columns: minmax(0, var(--_col)) auto; justify-content: start; align-items: center; column-gap: var(--ui-space-1-5); box-shadow: var(--_bs)';
  protected readonly scStyle =
    'position: relative; margin-block: calc(var(--_sp, 0px) * -1); padding: var(--_sp, 0px); overflow-x: auto; overflow-y: hidden; scrollbar-width: none; overscroll-behavior-x: contain; touch-action: pan-x; mask: linear-gradient(to right, #0000, #000 var(--_fl), #000 calc(100% - var(--_fr)), #0000)';
  protected readonly rowStyle = 'display: flex; gap: var(--ui-tabs-gap, var(--_g))';
  protected readonly indStyle =
    'position: absolute; inset-block-end: 0; left: 0; inline-size: 0; block-size: 2px; border-radius: 2px 2px 0 0; background: var(--ui-tabs-indicator, var(--ui-text)); pointer-events: none';
  private readonly btn = 'box-sizing: border-box; display: grid; place-items: center; margin: 0; padding: 0; border: 0; background: none; color: var(--ui-text-muted); cursor: pointer; -webkit-tap-highlight-color: transparent';
  protected readonly xStyle = `${this.btn}; position: absolute; top: 50%; translate: var(--_xd, 0px) -50%; inline-size: 16px; block-size: 16px; border-radius: 4px`;
  protected readonly addStyle = `${this.btn}; flex: none; inline-size: var(--_ab); block-size: var(--_ab); border-radius: var(--_ar)`;
  protected readonly l = computed(() => ({ ...LABELS, ...this.labels() }));
  private readonly found = contentChildren(UiTab, { descendants: true });
  private readonly raw = computed(() => this.found().filter((t) => t.tabs === this));
  private readonly all = computed(() => this.raw().filter((t) => t.ready()));
  private readonly rawPanels = contentChildren(UiTabPanel, { descendants: true });
  protected readonly panels = computed(() => this.rawPanels().filter((p) => p.ready() && p.tabs === this));
  protected readonly closables = computed(() => this.all().filter((t) => t.closable()));
  /** True once the first tabs are in, so later tabs fade in. */
  settled = false;
  private readonly enabled = computed(() => this.all().filter((t) => !t.disabled()));
  /** The chosen value, or null while it names no tab. */
  readonly current = computed(() => {
    const v = this.value();
    return this.all().some((t) => t.value() === v) ? v : null;
  });
  private readonly chosenTab = computed(() => this.all().find((t) => t.chosen()));
  /** The tab that Tab lands on. */
  readonly stop = computed(() => {
    const c = this.chosenTab();
    return c && !c.disabled() ? c : this.enabled()[0];
  });
  protected readonly rendered = signal(new Set<string>());

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly doc = inject(DOCUMENT);
  private readonly destroy = inject(DestroyRef);
  private readonly sc = viewChild.required<ElementRef<HTMLElement>>('sc');
  private readonly ind = viewChild<ElementRef<HTMLElement>>('ind');
  private readonly addBtn = viewChild<ElementRef<HTMLButtonElement>>('plus');
  private readonly panelEls = viewChildren<ElementRef<HTMLElement>>('panel');
  private ro?: ResizeObserver;
  private lastIndex = 0;
  private inside = false;
  /** A focused tab asked to close, and the neighbour that takes focus once it is gone. */
  private closing?: { from: UiTab; to?: UiTab };

  constructor() {
    const view = this.doc.defaultView;
    if (view?.ResizeObserver) this.ro = new view.ResizeObserver(() => this.place());

    effect(() => {
      const raw = this.raw();
      const v = this.value();
      if (raw.every((t) => t.ready())) untracked(() => this.reconcile(raw, v));
    });
    effect(() => {
      const v = this.current();
      if (v !== null && !untracked(this.rendered).has(v)) this.rendered.update((s) => new Set(s).add(v));
    });
    afterRenderEffect(() => {
      const ro = this.ro;
      if (!ro) return;
      ro.disconnect();
      ro.observe(this.sc().nativeElement);
      for (const t of this.all()) ro.observe(t.el);
    });
    afterRenderEffect(() => {
      this.variant();
      this.size();
      this.closables();
      const tab = this.chosenTab();
      this.place();
      if (tab) this.reveal(tab.el, !this.settled);
    });
    afterEveryRender(() => {
      for (const { nativeElement: p } of this.panelEls()) {
        if (p.hidden) continue;
        if (p.querySelector(FOCUSABLE)) p.removeAttribute('tabindex');
        else p.tabIndex = 0;
      }
    });
    afterNextRender(() => {
      this.settled = true;
      const watch = view?.MutationObserver && new view.MutationObserver(() => this.place());
      watch?.observe(this.doc.documentElement, { attributes: true, subtree: true, attributeFilter: ['dir'] });
      this.destroy.onDestroy(() => watch?.disconnect());
      if (isDevMode()) {
        if (!this.label() && !this.ariaLabel() && !this.ariaLabelledby()) console.warn('ui-tabs: give it a label (or aria-label / aria-labelledby) that names the tab list.', this.host);
        for (const t of this.all()) if (!t.el.textContent?.trim() && !t.el.hasAttribute('aria-label') && !t.el.hasAttribute('aria-labelledby')) console.warn('uiTab: a tab with only an icon needs an aria-label.', t.el);
      }
    });
    this.destroy.onDestroy(() => this.ro?.disconnect());
  }

  /** Keeps `value` on a real tab: the left neighbour of a removed tab, else the right one, else the first enabled. */
  private reconcile(list: readonly UiTab[], v: string | null) {
    const gone = this.closing && !list.includes(this.closing.from) ? this.closing : undefined;
    if (gone) this.closing = undefined;
    const i = list.findIndex((t) => t.value() === v);
    if (i >= 0) {
      this.lastIndex = i;
      if (gone?.to && list.includes(gone.to) && this.inside && this.lost()) gone.to.el.focus();
      return;
    }
    const from = Math.min(this.lastIndex, list.length);
    const next =
      list.slice(0, from).reverse().find((t) => !t.disabled()) ?? list.slice(from).find((t) => !t.disabled());
    if (!next) {
      if (v !== null) this.value.set(null);
      if (this.inside && this.lost()) this.addBtn()?.nativeElement.focus();
      return;
    }
    this.value.set(next.value());
    if (this.inside && this.lost()) next.el.focus();
  }

  /** Focus fell out of the strip because its element was removed. */
  private lost() {
    const a = this.doc.activeElement;
    return !a || a === this.doc.body || this.host.contains(a);
  }

  panelId(v: string) {
    return this.rendered().has(v) ? (this.panels().find((p) => p.value() === v)?.id ?? null) : null;
  }

  protected tabOf(v: string) {
    return this.all().find((t) => t.value() === v);
  }

  protected closeName(t: UiTab) {
    return this.l().close.replace('{name}', t.name());
  }

  /** Asks the consumer to close a tab, noting where focus goes if it was on that tab. */
  close(t: UiTab) {
    if (this.doc.activeElement === t.el) {
      const list = this.all();
      const i = list.indexOf(t);
      const to = list.slice(0, i).reverse().find((x) => !x.disabled()) ?? list.slice(i + 1).find((x) => !x.disabled());
      this.closing = { from: t, to };
    }
    this.tabClose.emit(t.value());
  }

  choose(t: UiTab) {
    if (t.disabled()) return;
    this.value.set(t.value());
  }

  protected key(e: KeyboardEvent) {
    const tabs = this.all();
    const t = tabs.find((x) => x.el === e.target);
    if (!t || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (t.closable() && !t.disabled()) {
        e.preventDefault();
        this.close(t);
      }
      return;
    }
    const on = this.enabled();
    if (!on.length) return;
    const rtl = this.doc.defaultView?.getComputedStyle(this.host).direction === 'rtl';
    const step = e.key === 'ArrowRight' ? (rtl ? -1 : 1) : e.key === 'ArrowLeft' ? (rtl ? 1 : -1) : 0;
    let target: UiTab | undefined;
    if (e.key === 'Home') target = on[0];
    else if (e.key === 'End') target = on[on.length - 1];
    else if (step) {
      const n = tabs.length;
      let i = tabs.indexOf(t);
      do i = (i + step + n) % n;
      while (tabs[i].disabled());
      target = tabs[i];
    }
    if (!target) return;
    e.preventDefault();
    target.el.focus();
    if (this.activation() === 'auto') this.choose(target);
  }

  protected focusIn(e: FocusEvent) {
    this.inside = this.sc().nativeElement.contains(e.target as Node) || e.target === this.addBtn()?.nativeElement;
    const t = this.all().find((x) => x.el === e.target);
    // Not on a press: the tab would slide from under the pointer before the click.
    if (t?.el.matches(':focus-visible')) this.reveal(t.el);
  }

  protected focusOut(e: FocusEvent) {
    const to = e.relatedTarget as Node | null;
    if (to) this.inside = this.host.contains(to) && this.inside;
    else {
      const from = e.target as Node;
      queueMicrotask(() => (this.inside = !from.isConnected));
    }
  }

  /** Places the close buttons and the underline, and updates the edge fades. Rects are scaled back to layout px, so a scaled preview measures right. */
  private place() {
    const sc = this.sc().nativeElement;
    this.fade();
    const rtl = this.doc.defaultView?.getComputedStyle(sc).direction === 'rtl';
    const box = sc.getBoundingClientRect();
    const k = sc.offsetWidth / box.width || 1;
    // A tab's left edge in the strip's scrolled content, in layout px.
    const left = (el: HTMLElement) => (el.getBoundingClientRect().left - box.left) * k - sc.clientLeft + sc.scrollLeft;
    for (const t of this.all()) t.measure();
    for (const t of this.closables()) t.closeAt.set(left(t.el) + (rtl ? 7 : t.el.offsetWidth - 23));
    const ind = this.ind()?.nativeElement;
    if (!ind) return;
    const tab = this.chosenTab()?.el;
    if (!tab || !tab.offsetWidth) {
      ind.style.opacity = '0';
      return;
    }
    const cs = this.doc.defaultView?.getComputedStyle(tab);
    const pl = parseFloat(cs?.paddingLeft ?? '') || 0;
    const pr = parseFloat(cs?.paddingRight ?? '') || 0;
    ind.style.opacity = '';
    ind.style.translate = `${left(tab) + pl}px`;
    ind.style.inlineSize = `${Math.max(0, tab.offsetWidth - pl - pr)}px`;
    if (!ind.hasAttribute('data-ready')) {
      void ind.offsetWidth;
      ind.setAttribute('data-ready', '');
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

  /** Scrolls the strip, never the page, until the tab is in view. */
  private reveal(el: HTMLElement, now = false) {
    const sc = this.sc().nativeElement;
    if (sc.scrollWidth <= sc.clientWidth) return;
    const a = el.getBoundingClientRect();
    const b = sc.getBoundingClientRect();
    const k = sc.offsetWidth / b.width || 1;
    const pad = 24 / k;
    const d = a.left < b.left + pad ? a.left - b.left - pad : a.right > b.right - pad ? a.right - b.right + pad : 0;
    if (!d) return;
    const view = this.doc.defaultView;
    const still = now || view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches || parseFloat(view?.getComputedStyle(sc).getPropertyValue('--ui-motion-scale') ?? '') === 0;
    sc.scrollBy({ left: d * k, behavior: still ? 'instant' : 'smooth' });
  }
}
