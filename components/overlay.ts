// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Overlay layer, from Ochre (https://ochreui.dev).
 * Shared base of the floating components (popover, menus, select, pickers, hover card, dialog), which import
 * it from './overlay'. A change here reaches every overlay. No styles and no dependencies.
 *
 * - placeOverlay(): where a layer goes; flips, caps its height, switches alignment, stays 8px inside.
 * - visibleArea(): the part of the viewport people see, above an on-screen keyboard.
 * - overlayStack(): one stack per document handling outside presses, Escape and Tab-out, innermost first.
 * - OverlayRef: top layer, enter motion, follows scroll and resize, focus on open and return on close. Browser only.
 * Hosts carry popover="manual" and these styles: position: fixed; inset: auto; margin: 0; z-index: var(--ui-z-popover);
 * and :host(:not([data-open])) { display: none !important } for engines without the Popover API.
 */

/** The side of the anchor a layer opens on. */
export type OverlaySide = 'top' | 'bottom' | 'left' | 'right';
/** Where a layer lines up along that side. `start` and `end` are logical. */
export type OverlayAlign = 'start' | 'center' | 'end';
/** Why a layer is asked to close. */
export type OverlayDismiss = 'escape' | 'outside' | 'focus-out' | 'trigger';

/** A box in viewport pixels, such as a `DOMRect`. */
export interface OverlayRect { top: number; left: number; right: number; bottom: number; width: number; height: number }
/** Where `placeOverlay()` puts a layer: its side and alignment after flipping, its corner, height cap and transform origin. */
export interface OverlaySpot { side: OverlaySide; align: OverlayAlign; x: number; y: number; maxHeight: number; origin: string }

const OPPOSITE = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' } as const;

/** Where a layer of `size` goes next to `anchor`. `start` and `end` are logical: in RTL, start is the right edge. With `keep`, `side` never flips. */
export function placeOverlay(
  anchor: OverlayRect,
  size: { width: number; height: number },
  view: { width: number; height: number },
  side: OverlaySide,
  align: OverlayAlign,
  offset: number,
  rtl = false,
  margin = 8,
  keep = false,
): OverlaySpot {
  const room = {
    top: anchor.top - offset - margin,
    bottom: view.height - anchor.bottom - offset - margin,
    left: anchor.left - offset - margin,
    right: view.width - anchor.right - offset - margin,
  };
  const across = (s: OverlaySide) => s === 'left' || s === 'right';
  const fits = (s: OverlaySide) => room[s] >= (across(s) ? size.width : size.height);
  if (!keep && !fits(side) && room[OPPOSITE[side]] > room[side]) side = OPPOSITE[side];
  if (!keep && across(side) && !fits(side)) side = fits('bottom') || (!fits('top') && room.bottom >= room.top) ? 'bottom' : 'top';

  const v = across(side);
  const maxHeight = Math.max(0, v ? view.height - 2 * margin : room[side]);
  const height = Math.min(size.height, maxHeight);
  const span = v ? height : size.width;
  const [lo, hi, total] = v ? [anchor.top, anchor.bottom, view.height] : [anchor.left, anchor.right, view.width];
  const flip = !v && rtl;
  const at = (a: OverlayAlign) => (a === 'center' ? (lo + hi - span) / 2 : (a === 'start') !== flip ? lo : hi - span);
  const tries: OverlayAlign[] = align === 'center' ? ['center'] : [align, align === 'start' ? 'end' : 'start', 'center'];
  align = tries.find((a) => at(a) >= margin && at(a) + span <= total - margin) ?? align;
  const cross = Math.min(Math.max(at(align), margin), Math.max(margin, total - margin - span));
  const main = { top: anchor.top - offset - height, bottom: anchor.bottom + offset, left: anchor.left - offset - size.width, right: anchor.right + offset }[side];
  const edge = align === 'center' ? 'center' : (align === 'start') !== flip ? (v ? 'top' : 'left') : v ? 'bottom' : 'right';
  return {
    side,
    align,
    x: v ? main : cross,
    y: v ? cross : main,
    maxHeight,
    origin: v ? `${OPPOSITE[side]} ${edge}` : `${edge} ${OPPOSITE[side]}`,
  };
}

/** The viewport less what an on-screen keyboard covers: `top` and `height` follow `visualViewport` when unzoomed. */
export function visibleArea(doc: Document): { top: number; width: number; height: number } {
  const root = doc.documentElement;
  const [width, height] = [root.clientWidth, root.clientHeight];
  const vv = doc.defaultView?.visualViewport;
  if (!vv || !(Math.abs(vv.scale - 1) < 0.01) || !(vv.height > 0)) return { top: 0, width, height };
  const top = Math.min(Math.max(0, vv.offsetTop), height);
  return { top, width, height: Math.max(0, Math.min(height, vv.offsetTop + vv.height) - top) };
}

/** The elements Tab can reach, before filtering out the disabled, inert and hidden ones. */
export const TABBABLE = 'a[href],button,input:not([type=hidden]),select,textarea,summary,iframe,[contenteditable]:not([contenteditable=false]),[tabindex]';

/** `[autofocus]`, else the first control Tab would reach (the checked radio of a group), else null. */
export function firstFocusable(root: Element): HTMLElement | null {
  const auto = root.querySelector<HTMLElement>('[autofocus]');
  if (auto) return auto;
  for (const node of root.querySelectorAll<HTMLElement>(TABBABLE)) {
    if (node.tabIndex < 0 || node.matches(':disabled, [inert] *') || node.checkVisibility?.() === false) continue;
    if (node instanceof HTMLInputElement && node.type === 'radio' && !node.checked && node.name) {
      const on = root.querySelector<HTMLElement>(`input[type=radio][name="${CSS.escape(node.name)}"]:checked`);
      if (on) return on;
    }
    return node;
  }
  return null;
}

const ancestry = (node: Node | null): EventTarget[] => {
  const out: EventTarget[] = [];
  for (; node; node = node instanceof ShadowRoot ? node.host : node.parentNode) out.push(node);
  return out;
};

/** An open layer as the stack sees it: its element, what counts as its trigger, and how to ask it to close. */
export interface OverlayLayer {
  readonly el: HTMLElement;
  trigger(): Element | null;
  dismiss(reason: OverlayDismiss): void;
}

const STACK = Symbol.for('ochre.overlay');
const EVENTS = ['pointerdown', 'pointerup', 'pointercancel', 'focusin', 'keydown'];

/** Open layers, outermost first. A layer opened from inside another one is its child and closes first. */
export class OverlayStack {
  readonly layers: OverlayLayer[] = [];
  /** The element getting focus back from a closing layer, while it happens. Tooltips stay quiet on it. */
  returning: Element | null = null;
  private down = Infinity;
  private pressing = false;

  constructor(private readonly doc: Document) {}

  /** With `settle`, closes the layers that `anchor` is not inside. A passive layer (a hover card) passes false. */
  add(layer: OverlayLayer, anchor: Element | null, settle = true) {
    if (settle) this.settle(ancestry(anchor), 'outside');
    if (!this.layers.length) for (const type of EVENTS) this.doc.addEventListener(type, this, true);
    this.layers.push(layer);
  }

  remove(layer: OverlayLayer) {
    const i = this.layers.indexOf(layer);
    if (i < 0) return;
    this.layers.splice(i, 1);
    if (!this.layers.length) for (const type of EVENTS) this.doc.removeEventListener(type, this, true);
  }

  handleEvent(event: Event) {
    const path = event.composedPath();
    const button = (event as PointerEvent).button;
    switch (event.type) {
      case 'pointerdown':
        this.pressing = true;
        this.down = button === 0 ? this.depth(path) : Infinity;
        break;
      case 'pointerup':
        this.settle(path, 'outside', button === 0 ? Math.max(this.down, this.depth(path)) : Infinity);
        this.pressing = false;
        this.down = Infinity;
        break;
      case 'pointercancel':
        this.pressing = false;
        this.down = Infinity;
        break;
      case 'focusin':
        if (!this.pressing) this.settle(path, 'focus-out');
        break;
      case 'keydown': {
        const key = event as KeyboardEvent;
        this.pressing = false;
        const top = this.layers.at(-1);
        if (key.key !== 'Escape' || key.isComposing || !top) break;
        key.preventDefault();
        key.stopPropagation();
        top.dismiss('escape');
      }
    }
  }

  /** The innermost layer whose card or trigger is on the path, or -1. */
  private depth(path: EventTarget[]) {
    let i = this.layers.length;
    while (i--) {
      const layer = this.layers[i];
      const trigger = layer.trigger();
      if (path.includes(layer.el) || (trigger && path.includes(trigger))) break;
    }
    return i;
  }

  /** Closes every layer above `keep`, innermost first. */
  private settle(path: EventTarget[], reason: OverlayDismiss, keep = this.depth(path)) {
    for (const layer of this.layers.slice(keep + 1).reverse()) layer.dismiss(reason);
  }
}

/** The stack of `doc`, created on first use. */
export function overlayStack(doc: Document): OverlayStack {
  return ((doc as unknown as Record<symbol, OverlayStack>)[STACK] ??= new OverlayStack(doc));
}

/** What an `OverlayRef` asks its owner. */
export interface OverlayOptions {
  /** What it is placed against. */
  anchor(): HTMLElement | null;
  /** Counts as inside for presses and focus, and gets focus back on close. */
  trigger(): HTMLElement | null;
  side(): OverlaySide;
  align(): OverlayAlign;
  offset(): number;
  /** Opt-in: while the anchor and the viewport stay put, growing never flips it; its height is capped instead. */
  keepSide?(): boolean;
  /** Asked to close: set your open state to false, then call hide(). */
  dismiss(reason: OverlayDismiss): void;
}

/** One floating layer: shows and hides it, places it against its anchor and returns focus. */
export class OverlayRef implements OverlayLayer {
  private shown = false;
  private held = false;
  private back: (Element | null)[] = [];
  private frame = 0;
  private last?: { side: OverlaySide; at: string };
  private resize?: ResizeObserver;
  private seen?: IntersectionObserver;
  private vv?: VisualViewport | null;

  constructor(
    readonly el: HTMLElement,
    private readonly doc: Document,
    private readonly o: OverlayOptions,
  ) {}

  private get win() {
    return this.doc.defaultView!;
  }

  trigger() {
    return this.o.trigger();
  }

  dismiss(reason: OverlayDismiss) {
    this.o.dismiss(reason);
  }

  /**
   * Shows it in the top layer with the enter motion, then focuses `[autofocus]`, the first control or the card.
   * With `settle` false it leaves the other open layers alone, for a passive layer such as a hover card.
   */
  show(focus: boolean, settle = true) {
    if (this.shown) return this.place();
    const { el, win } = this;
    const anchor = this.o.anchor();
    this.shown = true;
    this.held = false;
    this.last = undefined;
    this.back = [this.o.trigger() ?? (anchor?.matches(TABBABLE) ? anchor : anchor && firstFocusable(anchor)), this.doc.activeElement];
    overlayStack(this.doc).add(this, anchor, settle);
    el.setAttribute('data-open', '');
    el.setAttribute('data-enter', '');
    if (el.showPopover && !el.matches(':popover-open')) el.showPopover();
    this.place();
    void el.offsetWidth;
    el.removeAttribute('data-enter');
    el.addEventListener('focusin', this.mark);
    win.addEventListener('scroll', this.follow, { capture: true, passive: true });
    win.addEventListener('resize', this.follow, { passive: true });
    this.vv = win.visualViewport;
    this.vv?.addEventListener?.('resize', this.follow, { passive: true });
    this.vv?.addEventListener?.('scroll', this.follow, { passive: true });
    if (win.ResizeObserver) {
      this.resize = new win.ResizeObserver(this.follow);
      for (const node of [el, anchor, this.doc.documentElement]) if (node) this.resize.observe(node);
    }
    if (win.IntersectionObserver && anchor) {
      this.seen = new win.IntersectionObserver((all) => (el.style.visibility = all.at(-1)!.isIntersecting ? '' : 'hidden'));
      this.seen.observe(anchor);
    }
    if (focus) (firstFocusable(el) ?? el).focus({ preventScroll: true });
  }

  /** Hides it at once. With `restore`, focus goes back to the trigger if it was inside (or was lost with a removed node). */
  hide(restore: boolean) {
    if (!this.shown) return;
    const { el, win } = this;
    const stack = overlayStack(this.doc);
    const active = this.doc.activeElement;
    const back = restore && (el.contains(active) || (this.held && (!active || active === this.doc.body)));
    this.shown = false;
    stack.remove(this);
    el.removeEventListener('focusin', this.mark);
    win.removeEventListener('scroll', this.follow, { capture: true });
    win.removeEventListener('resize', this.follow);
    this.vv?.removeEventListener?.('resize', this.follow);
    this.vv?.removeEventListener?.('scroll', this.follow);
    this.vv = null;
    win.cancelAnimationFrame?.(this.frame);
    this.resize?.disconnect();
    this.seen?.disconnect();
    el.style.visibility = '';
    el.removeAttribute('data-open');
    if (el.hidePopover && el.matches(':popover-open')) el.hidePopover();
    const target = back ? this.back.find((node) => node?.isConnected && node !== this.doc.body) : null;
    if (target instanceof HTMLElement || target instanceof SVGElement) {
      stack.returning = target;
      target.focus();
      stack.returning = null;
    }
  }

  /** Places it again: on scroll, resize, and size changes of the card, the anchor or the page. */
  place() {
    const anchor = this.o.anchor();
    if (!this.shown || !anchor) return;
    const { el } = this;
    if (!anchor.isConnected) {
      el.style.visibility = 'hidden';
      return;
    }
    const area = visibleArea(this.doc);
    const r = anchor.getBoundingClientRect();
    const at = [r.top, r.bottom, r.left, r.right, area.top, area.width, area.height].join();
    const kept = this.o.keepSide?.() && this.last?.at === at ? this.last.side : undefined;
    const spot = placeOverlay(
      { left: r.left, right: r.right, width: r.width, height: r.height, top: r.top - area.top, bottom: r.bottom - area.top },
      { width: el.offsetWidth, height: el.offsetHeight - el.clientHeight + el.scrollHeight },
      area,
      kept ?? this.o.side(),
      this.o.align(),
      this.o.offset(),
      this.win.getComputedStyle(anchor).direction === 'rtl',
      8,
      !!kept,
    );
    Object.assign(el.style, { left: `${spot.x}px`, top: `${spot.y + area.top}px`, maxHeight: `${spot.maxHeight}px`, transformOrigin: spot.origin });
    el.dataset['side'] = spot.side;
    el.dataset['align'] = spot.align;
    this.last = { side: spot.side, at };
  }

  private readonly mark = () => (this.held = true);

  private readonly follow = () => {
    this.win.cancelAnimationFrame?.(this.frame);
    this.frame = this.win.requestAnimationFrame?.(() => this.place()) ?? 0;
  };
}
