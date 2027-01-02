// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Drawer, from Ochre (https://ochreui.dev).
 * Needs ochre.css (`npx ochreui init`) and overlay.ts (`npx ochreui add overlay`).
 *
 * <button uiButton variant="secondary" [uiDrawerTrigger]="filters">Filters</button>
 * <ui-drawer #filters [(open)]="filtering" title="Filters" description="…">
 *   your content
 *   <div uiDrawerFooter><button uiButton variant="secondary" uiDrawerClose>Cancel</button> …</div>
 * </ui-drawer>
 *
 * A native modal <dialog> that slides in from the start or end edge, or up from the bottom as a sheet.
 * It traps focus, locks page scroll, closes on Escape, the scrim or the ×, and returns focus.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-drawer-size     width at the start or end (default 360px); the sheet's max height (default 85%)
 *   --ui-drawer-radius   corners on the open side (default --ui-radius-xl)
 *   --ui-drawer-bg       panel fill (default --ui-bg-overlay)
 *   --ui-drawer-inset    gap to the screen edges (default 8px, 6px under 600px)
 *   --ui-drawer-scrim    the dim behind it
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  Directive,
  ElementRef,
  afterRenderEffect,
  booleanAttribute,
  computed,
  inject,
  input,
  isDevMode,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { OverlayLayer, TABBABLE, firstFocusable, overlayStack } from './overlay';

const LOCK = Symbol.for('ochre.scroll-lock');
function lockScroll(doc: Document): () => void {
  const root = doc.documentElement;
  const state = ((doc as unknown as Record<symbol, { n: number; overflow: string; gutter: string }>)[LOCK] ??= { n: 0, overflow: '', gutter: '' });
  if (!state.n++) {
    state.overflow = root.style.overflow;
    state.gutter = root.style.scrollbarGutter;
    const bar = (doc.defaultView?.innerWidth ?? 0) - root.clientWidth;
    root.style.overflow = 'hidden';
    if (bar > 0) root.style.scrollbarGutter = 'stable';
  }
  let done = false;
  return () => {
    if (done) return;
    done = true;
    if (--state.n) return;
    root.style.overflow = state.overflow;
    root.style.scrollbarGutter = state.gutter;
  };
}

const tabbables = (root: Element) =>
  [...root.querySelectorAll<HTMLElement>(TABBABLE)].filter(
    (n) => n.tabIndex >= 0 && !n.matches(':disabled, [inert] *') && n.checkVisibility?.() !== false,
  );

export type DrawerSide = 'start' | 'end' | 'bottom';
/** Why it closed: Escape, a press on the scrim, the × or `uiDrawerClose`, a swipe down on the sheet, or your code. */
export type DrawerCloseReason = 'escape' | 'scrim' | 'close' | 'swipe' | 'code';

export interface DrawerLabels {
  /** The ×'s accessible name. */
  close: string;
}
const LABELS: DrawerLabels = { close: 'Close' };

/** Static layout, kept inline so the stylesheet stays small. */
const LAYER =
  '--_t: var(--ui-look-tray, 0); --_m: min(1, var(--ui-motion-scale) * 100); --_i: var(--ui-drawer-inset, 8px); ' +
  '--_r: var(--ui-drawer-radius, var(--ui-radius-xl)); --_e: min(var(--_r), var(--_i) * 3); inset: 0; z-index: var(--ui-z-modal); box-sizing: border-box; width: auto; height: auto; ' +
  'max-width: none; max-height: none; margin: 0; padding: 0; border: 0; overscroll-behavior: contain; ' +
  'container-type: inline-size; forced-color-adjust: none; ' +
  'background: var(--ui-drawer-scrim, color-mix(in srgb, var(--ui-bg-scrim) 75%, transparent)); ' +
  'color: var(--ui-text); font: var(--ui-text-base) / var(--ui-leading-base) var(--ui-font-sans); text-align: start';
const PANEL =
  '--_p: calc(var(--ui-space-1) * var(--_t)); --_q: 0px; position: absolute; display: flex; flex-direction: column; box-sizing: border-box; ' +
  'background: color-mix(in srgb, var(--ui-text) calc(5% * var(--_t)), var(--ui-drawer-bg, var(--ui-bg-overlay))); ' +
  'box-shadow: var(--ui-shadow-lg); forced-color-adjust: auto';
const HEAD =
  'display: flex; align-items: flex-start; gap: var(--ui-space-3); padding-block: calc(var(--ui-space-4) + 2px * var(--_t)) var(--ui-space-3); ' +
  'padding-inline: var(--ui-space-5) calc(var(--ui-space-3) + 1px * var(--_t))';
const BODY = 'flex: 1; min-height: 0; padding: 0 var(--ui-space-5) var(--ui-space-4); overflow-y: auto; overscroll-behavior: contain';
const FOOT =
  '--_f: calc(var(--ui-space-4) - var(--ui-space-3) * var(--_t)); flex-wrap: wrap; justify-content: flex-end; gap: var(--ui-space-2); ' +
  'padding: calc(var(--ui-space-3) - var(--ui-space-2) * var(--_t)) var(--_f) var(--_f)';
const CARD =
  'display: flex; flex: 1; flex-direction: column; min-height: 0; background: var(--ui-drawer-bg, var(--ui-bg-overlay)); ' +
  'box-shadow: 0 0 0 calc(1px * var(--_t)) var(--ui-border), ' +
  '0 calc(1px * var(--_t)) calc(2px * var(--_t)) color-mix(in srgb, var(--ui-gray-1000) calc(6% * var(--_t)), transparent)';
const TEXT = 'display: grid; flex: 1; gap: var(--ui-space-1); min-width: 0; overflow-wrap: anywhere';
const TITLE = 'margin: 0; font: var(--ui-weight-medium) calc(var(--ui-text-md) + 1px) / var(--ui-leading-md) var(--ui-font-sans); letter-spacing: calc(-0.005em - 0.005em * var(--_t))';
const DESC = 'margin: 0; color: var(--ui-text-muted); font-size: calc(var(--ui-text-base) + 0.5px * var(--_t))';
const ICON = 'width: calc(var(--ui-icon-md) - 1px + 1px * var(--_t)); height: calc(var(--ui-icon-md) - 1px + 1px * var(--_t)); stroke-width: 1.8';

let nextId = 0;

@Component({
  selector: 'ui-drawer',
  exportAs: 'uiDrawer',
  host: { '[attr.id]': 'null', '[attr.title]': 'null', '[attr.aria-label]': 'null' },
  template: `
    <!-- clip: focus in a panel still past the edge would scroll its slide away -->
    <dialog #dlg class="layer" style="${LAYER}" [style.position]="contained() ? 'absolute' : 'fixed'" [style.overflow]="contained() ? 'hidden' : 'clip'" [id]="id()" [attr.data-side]="side()"
      [attr.aria-labelledby]="title() ? id() + '-title' : null" [attr.aria-label]="title() ? null : ariaLabel() || null"
      [attr.aria-describedby]="described() ? id() + '-desc' : null" [attr.aria-modal]="contained() || null"
      (cancel)="onCancel($event)" (close)="onNativeClose()" (pointerdown)="press($event)" (pointerup)="press($event)"
      (mousedown)="hold($event)" (click)="onClick($event)" (keydown)="onKey($event)">
      <div #panel class="panel" style="${PANEL}" tabindex="-1" [style.--_w]="w()">
        <div class="card" style="${CARD}">
          <div class="top" (pointerdown)="grab($event)">
            <div class="grab" aria-hidden="true"></div>
            <div class="head" style="${HEAD}" [style.box-shadow]="edge()[0] ? '0 1px var(--ui-hairline)' : null">
              <div style="${TEXT}">
                <h2 style="${TITLE}" [id]="id() + '-title'" dir="auto">{{ title() }}</h2>
                <p #desc class="desc" style="${DESC}" [id]="id() + '-desc'" dir="auto">{{ description() }}</p>
                <ng-content select="[uiDrawerHeader]" />
              </div>
              @if (showClose()) {
                <button type="button" class="x ui-btn-icon" [attr.aria-label]="t().close" (click)="close('close')">
                  <svg class="ui-icon" style="${ICON}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" /></svg>
                </button>
              }
            </div>
          </div>
          <div #body class="body" style="${BODY}" (scroll)="edges()"><ng-content /></div>
        </div>
        <div #foot class="foot" style="${FOOT}" [style.box-shadow]="edge()[1] ? '0 -1px color-mix(in srgb, var(--ui-hairline) calc(100% - 100% * var(--_t)), transparent)' : null">
          <ng-content select="[uiDrawerFooter]" />
        </div>
      </div>
    </dialog>
  `,
  styles: `
    :host { display: contents; }
    .layer {
      --_x: 1;
      --_from: translateX(calc((100% + var(--_i) + 40px) * var(--_x) * var(--_m)));
      animation: dim calc(var(--ui-duration-4) + 120ms * (1 - var(--_m))) var(--ui-ease-out);
    }
    .layer:dir(rtl), [data-side='start'] { --_x: -1; }
    [data-side='start']:dir(rtl) { --_x: 1; }
    .layer::backdrop { background: none; }
    .layer[data-leaving] { animation: undim calc(var(--ui-duration-4) * var(--ui-duration-exit-factor) + 100ms * (1 - var(--_m))) var(--ui-ease-in) forwards; }
    .panel {
      --_o: var(--_r);
      --_g: var(--_e);
      inset-block: var(--_i);
      inset-inline-end: var(--_i);
      width: min(var(--_w), 100% - 16px);
      padding: var(--_p);
      outline: 0;
      transition: transform var(--ui-duration-3) var(--ui-ease-out);
      animation: in calc(var(--ui-duration-5) + 120ms * (1 - var(--_m))) var(--ui-ease-out);
    }
    .panel, .card {
      border-start-start-radius: calc(var(--_o) - var(--_q));
      border-end-start-radius: calc(var(--_o) - var(--_q));
      border-start-end-radius: calc(var(--_g) - var(--_q));
      border-end-end-radius: calc(var(--_g) - var(--_q));
    }
    .card { --_q: var(--_p); }
    [data-side='start'] .panel { --_o: var(--_e); --_g: var(--_r); inset-inline: var(--_i) auto; }
    [data-side='bottom'] { --_from: translateY(calc((100% + 40px) * var(--_m))); }
    [data-side='bottom'] .panel {
      --_o: var(--_r);
      --_g: var(--_r);
      inset: auto 0 0;
      width: auto;
      max-height: min(var(--_w), 85%);
      padding-bottom: max(var(--_p), env(safe-area-inset-bottom));
      border-end-start-radius: 0;
      border-end-end-radius: 0;
    }
    [data-leaving] .panel { animation: out calc(var(--ui-duration-5) * var(--ui-duration-exit-factor) + 100ms * (1 - var(--_m))) var(--ui-ease-in) forwards; }
    .grab { display: none; }
    [data-side='bottom'] .top { touch-action: none; }
    [data-side='bottom'] .grab { display: block; width: 36px; height: 4px; margin: var(--ui-space-2) auto calc(-1 * var(--ui-space-2)); border-radius: 2px; background: var(--ui-border-strong); }
    h2:empty, .desc:empty, .foot:empty { display: none; }
    .x { --_s: calc(var(--ui-space-6) + 4px + 4px * var(--_t)); margin-block: calc((var(--ui-leading-md) - var(--_s)) / 2); border-radius: calc(var(--ui-radius-sm) + 4px * var(--_t)); }
    .x:focus-visible { outline-offset: var(--ui-focus-offset); }
    .foot { display: flex; }
    .foot ::ng-deep > [uiDrawerFooter]:not(button) { display: contents; }
    @keyframes dim { from { background-color: transparent; } }
    @keyframes undim { to { background-color: transparent; } }
    @keyframes in { from { transform: var(--_from); opacity: var(--_m); } }
    @keyframes out { to { transform: var(--_from); opacity: var(--_m); } }
    @container (max-width: 600px) {
      .panel { --_i: var(--ui-drawer-inset, 6px); }
    }
    @media (pointer: coarse) {
      .x { --_s: var(--ui-space-10); }
    }
    @media (forced-colors: active) {
      .panel { outline: 1px solid CanvasText; }
    }
  `,
})
export class UiDrawer {
  /** Shows it. Bind `[(open)]`; it turns false by itself on Escape, a press on the scrim, the ×, a swipe or `uiDrawerClose`. */
  readonly open = model(false);
  /** The edge it comes from. `start` and `end` follow the writing direction; `bottom` is a sheet for phones. */
  readonly side = input<DrawerSide>('end');
  /** Width at the start or end (default 360px), or the sheet's max height (up to 85%): a number of px or a CSS length. */
  readonly size = input<number | string>();
  /** The heading, and the drawer's accessible name. Without it, set `aria-label`. */
  readonly title = input<string>();
  /** A quiet line under the title, read as the description. */
  readonly description = input<string>();
  /** The name when there is no title. */
  readonly ariaLabel = input<string>(undefined, { alias: 'aria-label' });
  /** Escape, a press on the scrim and a swipe close it. When off, only the × and `uiDrawerClose` do. */
  readonly dismissible = input(true, { transform: booleanAttribute });
  /** Stays inside its nearest positioned parent instead of covering the window. */
  readonly contained = input(false, { transform: booleanAttribute });
  /** The × in the header. */
  readonly showClose = input(true, { transform: booleanAttribute });
  readonly id = input(`ui-drawer-${nextId++}`);
  readonly labels = input<Partial<DrawerLabels>>({});
  /** After it has opened and focus has moved in. */
  readonly opened = output<void>();
  /** After it has closed and focus has gone back. Move focus yourself here if the trigger is gone. */
  readonly closed = output<DrawerCloseReason>();

  protected readonly t = computed(() => ({ ...LABELS, ...this.labels() }));
  protected readonly w = computed(() => {
    const s = this.size();
    return typeof s === 'number' || /^\d+(\.\d+)?$/.test(s ?? '') ? `${s}px` : s || `var(--ui-drawer-size, ${this.side() === 'bottom' ? '85%' : '360px'})`;
  });
  protected readonly edge = signal([false, false]);
  protected readonly described = signal(false);

  private down = false;
  private up = false;
  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private readonly body = viewChild.required<ElementRef<HTMLElement>>('body');
  private readonly foot = viewChild.required<ElementRef<HTMLElement>>('foot');
  private readonly desc = viewChild.required<ElementRef<HTMLElement>>('desc');
  private readonly doc = inject(DOCUMENT);
  private phase: 'closed' | 'open' | 'leaving' = 'closed';
  private reason: DrawerCloseReason = 'code';
  private pending: HTMLElement | null = null;
  private back: Element | null = null;
  private unlock?: () => void;
  private resize?: ResizeObserver;
  private drag?: () => void;
  private first = true;
  private warned = false;
  private readonly layer: OverlayLayer = {
    el: null as unknown as HTMLElement,
    trigger: () => this.back,
    dismiss: (reason) => reason === 'escape' && this.request('escape'),
  };

  constructor() {
    afterRenderEffect(() => {
      const on = this.open();
      untracked(() => {
        if (on) this.enter();
        else this.exit();
        this.first = false;
      });
    });
    inject(DestroyRef).onDestroy(() => {
      overlayStack(this.doc).remove(this.layer);
      this.unlock?.();
      this.resize?.disconnect();
      this.drag?.();
    });
  }

  /** Opens it. Focus comes back to `returnFocusTo` (default: what had focus) when it closes. */
  show(returnFocusTo?: HTMLElement) {
    this.pending = returnFocusTo ?? null;
    this.open.set(true);
  }

  /** Closes it, with the exit motion, and gives focus back. */
  close(reason: DrawerCloseReason = 'code') {
    if (!this.open()) return;
    this.reason = reason;
    this.open.set(false);
  }

  /** A close asked for by Escape, the scrim or a swipe: ignored unless `dismissible`. */
  request(reason: DrawerCloseReason) {
    if (this.dismissible()) this.close(reason);
  }

  private backdrop(event: Event) {
    return event.target === this.dlg().nativeElement;
  }

  protected press(event: PointerEvent) {
    const on = this.backdrop(event);
    if (event.type === 'pointerdown') this.down = on;
    else this.up = on;
  }

  /** Keeps the focus on a scrim press, and a sheet's drag from selecting its title. */
  protected hold(event: MouseEvent) {
    if (this.backdrop(event) || this.drag) event.preventDefault();
  }

  protected onClick(event: MouseEvent) {
    const hit = this.backdrop(event) && this.down && this.up;
    this.down = this.up = false;
    if (hit) this.request('scrim');
  }

  protected onCancel(event: Event) {
    event.preventDefault();
    this.request('escape');
  }

  protected onNativeClose() {
    if (this.phase !== 'open') return;
    this.phase = 'leaving';
    this.reason = 'close';
    this.open.set(false);
    this.finish();
  }

  protected onKey(event: KeyboardEvent) {
    if (!this.contained() || event.defaultPrevented) return;
    if (event.key === 'Escape' && !event.isComposing) {
      event.preventDefault();
      this.request('escape');
    } else if (event.key === 'Tab') {
      const panel = this.panel().nativeElement;
      const all = tabbables(panel);
      const edge = event.shiftKey ? all[0] : all.at(-1);
      const active = this.doc.activeElement;
      if (!all.length || active === edge || active === panel) {
        event.preventDefault();
        (event.shiftKey ? all.at(-1) : all[0])?.focus();
      }
    }
  }

  /** The sheet follows a finger or pointer dragged down from its header, and closes past 30% or on a flick. */
  protected grab(event: PointerEvent) {
    if (this.side() !== 'bottom' || event.button !== 0 || this.phase !== 'open' || !this.dismissible()) return;
    const top = event.currentTarget as HTMLElement;
    const hit = (event.target as Element).closest('button, a, input, select, textarea, [tabindex]');
    if (hit && top.contains(hit)) return;
    const panel = this.panel().nativeElement;
    const ratio = panel.offsetHeight / (panel.getBoundingClientRect().height || panel.offsetHeight || 1);
    let [y, at, dy, speed] = [event.clientY, event.timeStamp, 0, 0];
    const start = y;
    top.setPointerCapture?.(event.pointerId);
    panel.style.transition = 'none';
    const move = (e: PointerEvent) => {
      dy = Math.max(0, (e.clientY - start) * ratio);
      speed = (e.clientY - y) / Math.max(1, e.timeStamp - at);
      [y, at] = [e.clientY, e.timeStamp];
      panel.style.transform = dy ? `translateY(${dy}px)` : '';
    };
    const end = (e: PointerEvent) => {
      this.drag?.();
      panel.style.transition = '';
      if (e.type === 'pointerup' && dy > 0 && (dy > panel.offsetHeight * 0.3 || speed > 0.5)) this.close('swipe');
      else panel.style.transform = '';
    };
    top.addEventListener('pointermove', move);
    top.addEventListener('pointerup', end);
    top.addEventListener('pointercancel', end);
    this.drag = () => {
      this.drag = undefined;
      top.removeEventListener('pointermove', move);
      top.removeEventListener('pointerup', end);
      top.removeEventListener('pointercancel', end);
    };
  }

  protected edges() {
    const b = this.body().nativeElement;
    this.edge.set([b.scrollTop > 0, b.scrollTop + b.clientHeight < b.scrollHeight - 1]);
  }

  private enter() {
    const dlg = this.dlg().nativeElement;
    if (this.phase === 'open') return;
    const modal = !this.contained();
    if (this.phase === 'leaving') {
      dlg.removeAttribute('data-leaving');
      this.phase = 'open';
      if (modal) overlayStack(this.doc).add(Object.assign(this.layer, { el: dlg }), this.back);
      return;
    }
    this.back = this.pending ?? this.doc.activeElement;
    this.pending = null;
    this.phase = 'open';
    if (modal && dlg.showModal) dlg.showModal();
    else dlg.setAttribute('open', '');
    if (modal) {
      this.unlock = lockScroll(this.doc);
      overlayStack(this.doc).add(Object.assign(this.layer, { el: dlg }), this.back);
    }
    this.described.set(!!this.desc().nativeElement.textContent?.trim());
    const view = this.doc.defaultView;
    if (view?.ResizeObserver) {
      this.resize = new view.ResizeObserver(() => this.edges());
      const body = this.body().nativeElement;
      for (const node of [body, ...body.children]) this.resize.observe(node);
    }
    this.edges();
    if (modal || !this.first) this.target().focus({ preventScroll: true });
    if (isDevMode() && !this.warned) {
      this.warned = true;
      if (!this.title()?.trim() && !this.ariaLabel()?.trim()) console.warn('ui-drawer: give it a title, or an aria-label.', dlg);
      if (!modal && dlg.offsetParent === this.doc.body) console.warn('ui-drawer: a contained drawer needs a positioned parent (position: relative).', dlg);
    }
    this.opened.emit();
  }

  private exit() {
    if (this.phase !== 'open') return;
    const dlg = this.dlg().nativeElement;
    const panel = this.panel().nativeElement;
    this.phase = 'leaving';
    this.drag?.();
    overlayStack(this.doc).remove(this.layer);
    dlg.setAttribute('data-leaving', '');
    const motion = (dlg.getAnimations?.({ subtree: true }) ?? []).filter((a) => {
      const target = (a.effect as KeyframeEffect | null)?.target;
      return target === dlg || target === panel;
    });
    if (!motion.length) return this.finish();
    const length = Math.max(...motion.map((a) => Number(a.effect?.getComputedTiming?.().endTime) || 0));
    const timer = setTimeout(() => this.finish(), length + 400);
    Promise.all(motion.map((a) => a.finished)).then(
      () => (clearTimeout(timer), this.finish()),
      // cancelled: reopened, or hidden with its parent
      () => (clearTimeout(timer), dlg.checkVisibility?.() === false && this.finish()),
    );
  }

  private finish() {
    if (this.phase !== 'leaving') return;
    const dlg = this.dlg().nativeElement;
    const active = this.doc.activeElement;
    const restore = !active || active === this.doc.body || dlg.contains(active);
    this.phase = 'closed';
    dlg.removeAttribute('data-leaving');
    this.panel().nativeElement.style.transform = '';
    if (dlg.close) dlg.close();
    else dlg.removeAttribute('open');
    this.unlock?.();
    this.unlock = undefined;
    this.resize?.disconnect();
    const back = this.back;
    this.back = null;
    if (restore && back instanceof HTMLElement && back.isConnected && back !== this.doc.body) {
      const stack = overlayStack(this.doc);
      stack.returning = back;
      back.focus({ preventScroll: true });
      stack.returning = null;
    }
    this.closed.emit(this.reason);
    this.reason = 'code';
  }

  private target(): HTMLElement {
    const panel = this.panel().nativeElement;
    return (
      panel.querySelector<HTMLElement>('[autofocus]') ??
      firstFocusable(this.body().nativeElement) ??
      firstFocusable(this.foot().nativeElement) ??
      panel
    );
  }
}

/** Put it on the button that opens a drawer: `[uiDrawerTrigger]="filters"`. It opens it, sets the ARIA, and gets focus back on close. */
@Directive({
  selector: '[uiDrawerTrigger]',
  host: {
    'aria-haspopup': 'dialog',
    '[attr.aria-expanded]': 'uiDrawerTrigger().open()',
    '[attr.aria-controls]': 'uiDrawerTrigger().open() ? uiDrawerTrigger().id() : null',
    '(click)': 'uiDrawerTrigger().show(el)',
  },
})
export class UiDrawerTrigger {
  readonly uiDrawerTrigger = input.required<UiDrawer>();
  protected readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
}

/** Closes the drawer it is in: `<button uiButton variant="secondary" uiDrawerClose>Cancel</button>`. */
@Directive({ selector: '[uiDrawerClose]', host: { '(click)': 'drawer?.close("close")' } })
export class UiDrawerClose {
  protected readonly drawer = inject(UiDrawer, { optional: true });

  constructor() {
    if (isDevMode() && !this.drawer) console.warn('uiDrawerClose: put it inside a ui-drawer.');
  }
}
