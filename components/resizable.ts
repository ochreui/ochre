// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Resizable, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens), which `npx ochreui init` adds once.
 *
 * <ui-resizable-group [(layout)]="sizes">
 *   <ui-resizable-panel [defaultSize]="30" [minSize]="20" collapsible>…</ui-resizable-panel>
 *   <ui-resizable-handle withHandle aria-label="Resize the file list" />
 *   <ui-resizable-panel [defaultSize]="70" [minSize]="40">…</ui-resizable-panel>
 * </ui-resizable-group>
 * Sizes are percentages that add up to 100. Drag the line, or focus it and use the arrows, Home, End and Enter;
 * a double-click puts the two panes back to their default sizes. A handle only trades space with its two neighbours.
 * The group fills its parent, so give the parent a height.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-resizable-line         the line at rest (default: a faint grey)
 *   --ui-resizable-line-active  the line on hover and while dragging (default: a firmer grey)
 *   --ui-resizable-hit          width of the grab strip across the line (default 12px; 24px on touch screens)
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  LOCALE_ID,
  afterNextRender,
  booleanAttribute,
  computed,
  contentChildren,
  effect,
  inject,
  input,
  isDevMode,
  linkedSignal,
  model,
  output,
  signal,
  untracked,
} from '@angular/core';

export type ResizableDirection = 'horizontal' | 'vertical';

export interface ResizableLabels {
  /** The handle's name when it has no `aria-label`. */
  resize: string;
  /** What screen readers hear for the size of the pane before the handle. Default: "34%" in the app's locale. */
  size?: (percent: number) => string;
}

const LABELS: ResizableLabels = { resize: 'Resize' };
const EPS = 0.01;
let nextId = 0;

const num = (fallback: number) => (v: unknown) => (v == null || v === '' || Number.isNaN(Number(v)) ? fallback : Number(v));
const optNum = (v: unknown) => (v == null || v === '' || Number.isNaN(Number(v)) ? undefined : Number(v));
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));

function normalize(sizes: (number | undefined)[]): number[] {
  const known = sizes.reduce<number>((t, s) => t + (s ?? 0), 0);
  const open = sizes.filter((s) => s === undefined).length;
  const share = open ? (known < 100 ? (100 - known) / open : 100 / sizes.length) : 0;
  const filled = sizes.map((s) => Math.max(0, s ?? share));
  const total = filled.reduce((t, s) => t + s, 0);
  return total > 0 ? filled.map((s) => (s * 100) / total) : filled.map(() => 100 / (filled.length || 1));
}

/** Holds panels and handles side by side (`horizontal`) or stacked (`vertical`), and owns their sizes. */
@Component({
  selector: 'ui-resizable-group',
  host: {
    '[attr.data-direction]': 'direction()',
    '[attr.data-resizing]': "dragging() ? '' : null",
    '(transitionend)': 'settled($event)',
    '(transitioncancel)': 'settled($event)',
  },
  template: '<ng-content />',
  styles: `
    :host { display: flex; inline-size: 100%; block-size: 100%; overflow: hidden; }
    :host([data-direction='vertical']) { flex-direction: column; }
    :host([data-resizing]) { user-select: none; }
  `,
})
export class UiResizableGroup {
  /** `horizontal` puts the panes side by side; `vertical` stacks them. */
  readonly direction = input<ResizableDirection>('horizontal');
  /** How far one arrow key moves a handle, in %. Shift doubles it. */
  readonly keyboardStep = input(5, { transform: num(5) });
  /** Every pane's size in %, in order. Written after each change by the user (not on every pointer move); bind `[(layout)]` to keep it. When set at start it wins over `defaultSize`. */
  readonly layout = model<number[] | undefined>(undefined);
  /** True when a drag starts, false when it ends. */
  readonly resizing = output<boolean>();

  readonly panels = contentChildren(UiResizablePanel);
  readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  readonly dragging = signal(false);
  readonly gliding = signal(false);

  private readonly defaults = computed(() => normalize(this.panels().map((p) => p.defaultSize())));
  readonly sizes = linkedSignal<{ panels: readonly UiResizablePanel[]; saved?: number[] }, number[]>({
    source: () => ({ panels: this.panels(), saved: this.layout() }),
    computation: ({ panels, saved }, prev) => {
      const n = panels.length;
      if (saved?.length === n && n) return normalize(saved);
      const kept = prev?.source.panels.length && prev.source.panels !== panels ? panels.map((p) => prev.value[prev.source.panels.indexOf(p)]) : [];
      if (kept.some((s) => s !== undefined)) return normalize(kept.map((s, i) => s ?? panels[i].defaultSize()));
      if (saved && n && isDevMode()) console.warn(`ui-resizable-group: layout has ${saved.length} sizes for ${n} panels; using the default sizes.`, this.el);
      return this.defaults();
    },
  });

  private ready = false;
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    effect(() => {
      const panels = this.panels();
      const sizes = this.sizes();
      panels.forEach((p, i) => {
        const want = p.collapsed();
        const is = this.folded(i, sizes);
        if (want !== p.seen) {
          p.seen = want;
          if (want !== is && p.collapsible()) untracked(() => this.flip(i, i + 1 < panels.length ? i + 1 : i - 1, this.ready));
        } else if (want !== is) {
          p.seen = is;
          p.collapsed.set(is);
        }
      });
    });
    afterNextRender(() => (this.ready = true));
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  /** Glides every pane back to its `defaultSize` and writes `layout`. */
  reset(): void {
    this.commit(this.defaults(), true);
  }

  sizeOf(panel: UiResizablePanel): number {
    const i = this.panels().indexOf(panel);
    return i < 0 ? (panel.defaultSize() ?? 0) : (this.sizes()[i] ?? 0);
  }

  folded(i: number, sizes = this.sizes()): boolean {
    const p = this.panels()[i];
    return !!p?.collapsible() && sizes[i] <= p.collapsedSize() + EPS;
  }

  /** Limits for the pane before handle `a`, trading only with the pane after it. */
  range(a: number, sizes = this.sizes()) {
    const [A, B] = [this.panels()[a], this.panels()[a + 1]];
    const total = sizes[a] + sizes[a + 1];
    const lo = Math.max(A.minSize(), total - B.maxSize());
    const hi = Math.min(A.maxSize(), total - B.minSize());
    const fold = B.collapsible() && A.maxSize() >= total - B.collapsedSize() - EPS;
    return { total, lo, hi, min: A.collapsible() ? A.collapsedSize() : lo, max: fold ? total - B.collapsedSize() : Math.max(lo, hi) };
  }

  drag(a: number, from: number[], target: number): void {
    const [A, B] = [this.panels()[a], this.panels()[a + 1]];
    const { total, lo, hi } = this.range(a, from);
    const v =
      A.collapsible() && target < A.minSize() / 2
        ? A.collapsedSize()
        : B.collapsible() && total - target < B.minSize() / 2
          ? total - B.collapsedSize()
          : clamp(target, lo, hi);
    this.pair(a, a + 1, v, total, false, false);
  }

  step(a: number, delta: number): boolean {
    const now = this.sizes()[a];
    const { total, lo, hi } = this.range(a);
    const v = clamp(now + delta, lo, hi);
    if (Math.abs(v - now) < EPS || Math.sign(v - now) !== Math.sign(delta)) return false;
    return this.pair(a, a + 1, v, total, true);
  }

  edge(a: number, end: boolean): void {
    const r = this.range(a);
    this.pair(a, a + 1, end ? r.max : r.lo, r.total, true);
  }

  toggle(a: number): boolean {
    if (this.panels()[a].collapsible()) return this.flip(a, a + 1, true);
    if (this.panels()[a + 1].collapsible()) return this.flip(a + 1, a, true);
    return false;
  }

  restore(a: number): void {
    const d = this.defaults();
    const total = this.sizes()[a] + this.sizes()[a + 1];
    if (d[a] + d[a + 1] > 0) this.pair(a, a + 1, (total * d[a]) / (d[a] + d[a + 1]), total, true);
  }

  save(): void {
    const next = this.sizes();
    const prev = this.layout();
    if (!prev || prev.length !== next.length || next.some((s, i) => Math.abs(s - prev[i]) > 1e-6)) this.layout.set([...next]);
  }

  protected settled(e: TransitionEvent): void {
    const panel = e.target as Element;
    if (e.propertyName !== 'flex-grow' || panel.parentElement !== this.el) return;
    if (e.type === 'transitioncancel' && panel.getAnimations?.().some((a) => (a as CSSTransition).transitionProperty === 'flex-grow')) return;
    this.stopGlide();
  }

  stopGlide(): void {
    clearTimeout(this.timer);
    this.gliding.set(false);
  }

  private flip(i: number, j: number, glide: boolean): boolean {
    const p = this.panels()[i];
    if (!p?.collapsible() || !this.panels()[j]) return false;
    const s = this.sizes();
    const total = s[i] + s[j];
    if (!this.folded(i)) return this.pair(i, j, p.collapsedSize(), total, glide);
    const [lo, hi] = [Math.max(p.minSize(), total - this.panels()[j].maxSize()), Math.min(p.maxSize(), total - this.panels()[j].minSize())];
    return this.pair(i, j, clamp(p.restoreTo ?? Math.max(p.minSize(), this.defaults()[i]), lo, hi), total, glide);
  }

  private pair(i: number, j: number, v: number, total: number, glide: boolean, save = true): boolean {
    const next = [...this.sizes()];
    if (Math.abs(next[i] - v) < EPS / 10) return false;
    next[i] = v;
    next[j] = total - v;
    this.commit(next, glide, save);
    return true;
  }

  private commit(next: number[], glide: boolean, save = true): void {
    const prev = this.sizes();
    this.panels().forEach((p, i) => {
      if (!this.folded(i, prev) && this.folded(i, next)) p.restoreTo = prev[i];
    });
    if (glide) {
      clearTimeout(this.timer);
      this.gliding.set(true);
      this.timer = setTimeout(() => this.gliding.set(false), 1000);
    }
    this.sizes.set(next);
    if (save) this.save();
  }
}

/** One pane. Its content scrolls when it doesn't fit. */
@Component({
  selector: 'ui-resizable-panel',
  host: {
    '[id]': 'id()',
    '[style.flex-grow]': 'size()',
    '[attr.data-collapsed]': "collapsed() ? '' : null",
    '[attr.data-glide]': "group.gliding() ? '' : null",
    '[inert]': 'collapsed() && collapsedSize() === 0',
  },
  template: '<ng-content />',
  styles: `
    :host {
      position: relative; display: block; flex: 1 1 0; min-inline-size: 0; min-block-size: 0; overflow: auto;
      scrollbar-width: thin; scrollbar-color: var(--ui-border-strong) transparent;
    }
    :host([data-glide]) { transition: flex-grow calc(220ms * var(--ui-motion-scale)) var(--ui-ease-out); }
  `,
})
export class UiResizablePanel {
  /** The starting size in %. Panes without one share what is left; all sizes are scaled to add up to 100. */
  readonly defaultSize = input<number | undefined, unknown>(undefined, { transform: optNum });
  /** The smallest size in %. Drags, arrows and Home stop here. */
  readonly minSize = input(0, { transform: num(0) });
  /** The largest size in %. */
  readonly maxSize = input(100, { transform: num(100) });
  /** Snaps to `collapsedSize` when dragged past half its minimum; Enter on the handle next to it folds it and brings it back. */
  readonly collapsible = input(false, { transform: booleanAttribute });
  /** Its size when folded, in %. At 0 it is hidden and inert; a little more keeps an icon rail. */
  readonly collapsedSize = input(0, { transform: num(0) });
  /** Whether it is folded. Set it from code to fold or unfold it with a glide. */
  readonly collapsed = model(false);
  readonly id = input(`ui-resizable-panel-${nextId++}`);

  readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly group = inject(UiResizableGroup);
  protected readonly size = computed(() => this.group.sizeOf(this));
  seen = false;
  restoreTo?: number;
}

/** The line between two panes. Focusable: arrows move it, Home and End go to the limits, Enter folds a collapsible neighbour. */
@Component({
  selector: 'ui-resizable-handle',
  host: {
    role: 'separator',
    tabindex: '0',
    '[attr.aria-orientation]': "group.direction() === 'vertical' ? 'horizontal' : 'vertical'",
    '[attr.aria-label]': 'name()',
    '[attr.aria-controls]': 'controls()',
    '[attr.aria-valuenow]': 'now()',
    '[attr.aria-valuemin]': 'limits()?.min ?? null',
    '[attr.aria-valuemax]': 'limits()?.max ?? null',
    '[attr.aria-valuetext]': 'valueText()',
    '[attr.data-dragging]': "dragging() ? 'true' : null",
    '(pointerdown)': 'down($event)',
    '(pointermove)': 'move($event)',
    '(pointerup)': 'up()',
    '(pointercancel)': 'up()',
    '(lostpointercapture)': 'up()',
    '(dblclick)': 'reset()',
    '(keydown)': 'key($event)',
  },
  template: `@if (withHandle()) {<span class="grip" aria-hidden="true"></span>}`,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_hit: var(--ui-resizable-hit, var(--ui-space-3));
      --_gw: calc(var(--ui-space-1-5) + 2px * var(--_t));
      --_gh: calc(var(--ui-space-6) + 4px * var(--_t));
      --_rest: var(--ui-resizable-line, color-mix(in srgb, var(--ui-text) calc(7% + 1% * var(--_t)), var(--ui-bg-surface)));
      --_act: var(--ui-resizable-line-active, color-mix(in srgb, var(--ui-text) calc(24% + 1% * var(--_t)), var(--ui-bg-surface)));
      position: relative;
      z-index: 1;
      display: flex;
      flex: none;
      align-items: center;
      justify-content: center;
      inline-size: 1px;
      background: var(--_c, var(--_rest));
      cursor: col-resize;
      touch-action: none;
      user-select: none;
      outline: 0;
      transition: background-color var(--ui-duration-2) ease;
    }
    :host([aria-orientation='horizontal']) { inline-size: auto; block-size: 1px; cursor: row-resize; }
    :host([data-dragging]) { --_c: var(--_act); transition-delay: calc(120ms * var(--ui-motion-scale)); }
    @media (hover: hover) { :host(:hover) { --_c: var(--_act); transition-delay: calc(120ms * var(--ui-motion-scale)); } }
    :host::after {
      content: '';
      position: absolute;
      inset-block: 0;
      inset-inline: calc(0.5px - var(--_hit) / 2);
      border-radius: calc(var(--ui-radius-sm) - 2px);
    }
    :host([aria-orientation='horizontal'])::after { inset-block: calc(0.5px - var(--_hit) / 2); inset-inline: 0; }
    :host(:focus-visible)::after { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset-inset); }
    .grip {
      position: relative;
      flex: none;
      inline-size: var(--_gw);
      block-size: var(--_gh);
      box-shadow: 0 0 0 calc(0.5px + 0.5px * var(--_t)) var(--ui-hairline);
      border-radius: var(--ui-radius-full);
      background: var(--ui-bg-overlay);
    }
    :host([aria-orientation='horizontal']) .grip { inline-size: var(--_gh); block-size: var(--_gw); }
    @media (pointer: coarse) {
      :host { --_hit: var(--ui-resizable-hit, var(--ui-space-6)); --_gw: var(--ui-space-2); --_gh: var(--ui-space-8); }
    }
    @media (prefers-contrast: more) {
      :host { --_rest: var(--ui-resizable-line, var(--ui-border-input)); --_act: var(--ui-resizable-line-active, var(--ui-text-muted)); }
    }
    @media (forced-colors: active) {
      :host { forced-color-adjust: none; --_rest: CanvasText; --_act: CanvasText; }
      .grip { outline: 1px solid CanvasText; background: Canvas; }
    }
  `,
})
export class UiResizableHandle {
  /** A small grip on the line, so it reads as draggable. */
  readonly withHandle = input(false, { transform: booleanAttribute });
  /** What it resizes, read out by screen readers: "Resize the file list". */
  readonly ariaLabel = input<string>(undefined, { alias: 'aria-label' });
  /** Every string screen readers hear, for translation. */
  readonly labels = input<Partial<ResizableLabels>>({});

  readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly group = inject(UiResizableGroup);
  private readonly doc = inject(DOCUMENT);
  private readonly locale = inject(LOCALE_ID);
  protected readonly dragging = signal(false);
  private start?: { x: number; y: number; px: number; flip: number; sizes: number[]; cursor: string };

  /** Index of the pane before this handle; -1 when the handle isn't between two panes. */
  protected readonly before = computed(() => {
    const panels = this.group.panels();
    let i = -1;
    for (const p of panels) if (p.el.compareDocumentPosition(this.el) & Node.DOCUMENT_POSITION_FOLLOWING) i++;
    return i >= 0 && i < panels.length - 1 ? i : -1;
  });
  protected readonly limits = computed(() => {
    if (this.before() < 0) return undefined;
    const r = this.group.range(this.before());
    return { min: Math.round(r.min), max: Math.round(r.max) };
  });
  protected readonly now = computed(() => (this.before() < 0 ? null : Math.round(this.group.sizes()[this.before()] ?? 0)));
  protected readonly controls = computed(() => (this.before() < 0 ? null : this.group.panels()[this.before()].id()));
  protected readonly name = computed(() => this.ariaLabel() || this.labels().resize || LABELS.resize);
  private readonly percent = computed(() => new Intl.NumberFormat(this.locale, { style: 'percent', maximumFractionDigits: 0 }));
  protected readonly valueText = computed(() => {
    const n = this.now();
    if (n === null) return null;
    const custom = this.labels().size;
    return custom ? custom(n) : this.percent().format(n / 100);
  });

  constructor() {
    afterNextRender(() => {
      if (isDevMode() && !this.ariaLabel() && !this.labels().resize && !this.el.hasAttribute('aria-labelledby')) {
        console.warn('ui-resizable-handle: name it with aria-label, such as "Resize the file list"; it falls back to "Resize".', this.el);
      }
    });
  }

  protected down(e: PointerEvent): void {
    const a = this.before();
    if (a < 0 || !e.isPrimary || e.button !== 0) return;
    const vertical = this.group.direction() === 'vertical';
    const panels = this.group.panels();
    const px = panels.reduce((t, p) => t + p.el.getBoundingClientRect()[vertical ? 'height' : 'width'], 0);
    if (!px) return;
    this.el.focus({ preventScroll: true, focusVisible: false });
    this.el.setPointerCapture?.(e.pointerId);
    this.group.stopGlide();
    const root = this.doc.documentElement;
    this.start = {
      x: e.clientX,
      y: e.clientY,
      px,
      flip: !vertical && this.doc.defaultView?.getComputedStyle(this.group.el).direction === 'rtl' ? -1 : 1,
      sizes: [...this.group.sizes()],
      cursor: root.style.cursor,
    };
    root.style.cursor = vertical ? 'row-resize' : 'col-resize';
    this.dragging.set(true);
    this.group.dragging.set(true);
    this.group.resizing.emit(true);
  }

  protected move(e: PointerEvent): void {
    const s = this.start;
    if (!s) return;
    const d = this.group.direction() === 'vertical' ? e.clientY - s.y : (e.clientX - s.x) * s.flip;
    this.group.drag(this.before(), s.sizes, s.sizes[this.before()] + (d / s.px) * 100);
  }

  protected up(): void {
    const s = this.start;
    if (!s) return;
    this.start = undefined;
    this.doc.documentElement.style.cursor = s.cursor;
    this.dragging.set(false);
    this.group.dragging.set(false);
    this.group.resizing.emit(false);
    this.group.save();
  }

  protected reset(): void {
    if (this.before() >= 0) this.group.restore(this.before());
  }

  protected key(e: KeyboardEvent): void {
    const a = this.before();
    if (a < 0 || e.altKey || e.ctrlKey || e.metaKey || this.start) return;
    const vertical = this.group.direction() === 'vertical';
    const step = this.group.keyboardStep() * (e.shiftKey ? 2 : 1);
    const flip = !vertical && this.doc.defaultView?.getComputedStyle(this.group.el).direction === 'rtl' ? -1 : 1;
    let handled = true;
    switch (e.key) {
      case vertical ? 'ArrowUp' : 'ArrowLeft':
        handled = this.group.step(a, -step * flip);
        break;
      case vertical ? 'ArrowDown' : 'ArrowRight':
        handled = this.group.step(a, step * flip);
        break;
      case 'Home':
        this.group.edge(a, false);
        break;
      case 'End':
        this.group.edge(a, true);
        break;
      case 'Enter':
        handled = this.group.toggle(a);
        break;
      default:
        handled = false;
    }
    if (handled) e.preventDefault();
  }
}
