// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Dialog, from Ochre (https://ochreui.dev).
 * Needs ochre.css (`npx ochreui init`), button.ts (`npx ochreui add button`) and overlay.ts (`npx ochreui add overlay`).
 *
 * <button uiButton variant="secondary" [uiDialogTrigger]="edit">Edit</button>
 * <ui-dialog #edit [(open)]="editing" heading="Edit report" description="…">
 *   your content
 *   <div uiDialogFooter><button uiButton variant="secondary" uiDialogClose>Cancel</button> …</div>
 * </ui-dialog>
 * An element with `uiDialogMark` (an icon, a logo, an avatar) goes before the title and description.
 * <ui-alert-dialog heading="Delete it?" confirmLabel="Delete" danger [action]="remove" />
 *
 * A native <dialog> with a fixed header and footer around scrolling content. It traps focus, locks page scroll,
 * closes on Escape, the dim or the ×, and returns focus. Under about 520px it becomes a bottom sheet.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-dialog-scrim    the dim (default: 40% of the theme scrim)
 *   --ui-dialog-radius   card corners (default 14px; Classic 20px with a 16px inner panel)
 *   --ui-dialog-shadow   card ring and drop shadow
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
import { ButtonSize, UiButton } from './button';
import { OverlayLayer, TABBABLE, overlayStack } from './overlay';

/** Page scroll lock, counted per document so nested dialogs (and copies of this file) share it. */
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

const tabbables = (root: Element | undefined) =>
  root
    ? [...root.querySelectorAll<HTMLElement>(TABBABLE)].filter(
        (n) => n.tabIndex >= 0 && !n.matches(':disabled, [inert] *') && n.checkVisibility?.() !== false,
      )
    : [];

export type DialogSize = 'sm' | 'md' | 'lg';
/** Why it closed: Escape, a press on the dim, the ×, a `uiDialogClose` or your code, a form with `method="dialog"`, or the alert's buttons. */
export type DialogCloseReason = 'escape' | 'backdrop' | 'close-button' | 'action' | 'cancel' | 'confirm';

export interface DialogLabels {
  /** The ×'s accessible name. */
  close: string;
  /** Announced while `busy`. */
  busy: string;
}
const LABELS: DialogLabels = { close: 'Close', busy: 'Working…' };

const space = (n: string) => `var(--ui-space-${n})`;
const WIDTHS: Record<DialogSize, string> = { sm: `calc(${space('10')} * 10)`, md: `calc(${space('10')} * 12)`, lg: `calc(${space('10')} * 18)` };
/** Static layout, kept inline so the stylesheet stays small. */
const LAYER =
  '--_t: var(--ui-look-tray, 0); inset: 0; z-index: var(--ui-z-modal); box-sizing: border-box; width: auto; height: auto; ' +
  'max-width: none; max-height: none; margin: 0; padding: 0; border: 0; overscroll-behavior: contain; ' +
  'container-type: inline-size; background: var(--ui-dialog-scrim, color-mix(in srgb, var(--ui-bg-scrim) 40%, transparent)); ' +
  'color: var(--ui-text); font: var(--ui-text-base) / var(--ui-leading-base) var(--ui-font-sans); text-align: start';
const PANEL =
  'display: flex; flex-direction: column; min-height: 0; border-radius: calc(var(--_dlg-r) - var(--_dlg-p)); background: var(--ui-bg-overlay); ' +
  'box-shadow: 0 0 0 calc(1px * var(--_t)) var(--ui-border), ' +
  '0 calc(1px * var(--_t)) calc(2px * var(--_t)) color-mix(in srgb, var(--ui-gray-1000) calc(6% * var(--_t)), transparent)';
const TEXT = 'display: grid; flex: 1; gap: var(--ui-space-1); min-width: 0; overflow-wrap: anywhere';
const TITLE = 'margin: 0; font: var(--ui-weight-medium) calc(var(--ui-text-md) + 1px) / var(--ui-leading-md) var(--ui-font-sans); letter-spacing: calc(-0.005em - 0.005em * var(--_t))';
const DESC = 'margin: 0; color: var(--ui-text-muted); font-size: calc(var(--ui-text-base) + 0.5px * var(--_t))';
const ICON = 'width: calc(var(--ui-icon-md) - 1px + 1px * var(--_t)); height: calc(var(--ui-icon-md) - 1px + 1px * var(--_t)); stroke-width: 1.8';

let nextId = 0;

@Component({
  selector: 'ui-dialog',
  exportAs: 'uiDialog',
  host: { '[attr.id]': 'null', '[attr.role]': 'null', '[attr.title]': 'null' },
  template: `
    <!-- clip: focus in a sheet still below the edge would scroll its slide away -->
    <dialog #dlg class="layer" style="${LAYER}" [style.position]="contained() ? 'absolute' : 'fixed'" [style.overflow]="contained() ? 'hidden' : 'clip'" [id]="id()"
      [attr.role]="role() === 'alertdialog' ? role() : null"
      [attr.aria-labelledby]="id() + '-title'" [attr.aria-describedby]="described() ? id() + '-desc' : null"
      [attr.aria-modal]="contained() || null" [attr.aria-busy]="busy() || null"
      (cancel)="onCancel($event)" (close)="onNativeClose()" (pointerdown)="press($event)"
      (mousedown)="hold($event)" (click)="onClick($event)" (keydown)="onKey($event)">
      <div class="frame">
        <div #card class="card" tabindex="-1" [style.--_dlg-w]="w()">
          <div style="${PANEL}">
            <div class="head" [class.plain]="!closeButton()" [style.box-shadow]="top() ? '0 1px var(--ui-hairline)' : null">
              <ng-content select="[uiDialogMark]" />
              <div style="${TEXT}">
                <h2 style="${TITLE}" [id]="id() + '-title'" dir="auto">{{ heading() }}<ng-content select="[uiDialogHeading]" /></h2>
                <p #desc class="desc" style="${DESC}" [id]="id() + '-desc'" dir="auto">{{ description() }}<ng-content select="[uiDialogDescription]" /></p>
              </div>
              @if (closeButton()) {
                <button type="button" class="x ui-btn-icon" [attr.aria-label]="t().close" [attr.aria-disabled]="busy() || null" (click)="request('close-button')">
                  <svg class="ui-icon" style="${ICON}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" /></svg>
                </button>
              }
            </div>
            <div #body class="body" (scroll)="edges()"><ng-content /></div>
          </div>
          <div #foot class="foot" [style.box-shadow]="bottom() ? '0 -1px color-mix(in srgb, var(--ui-hairline) calc(100% - 100% * var(--_t)), transparent)' : null">
            <ng-content select="[uiDialogFooter]" />
          </div>
        </div>
      </div>
      <span class="ui-sr" aria-live="polite">{{ busy() ? t().busy : '' }}</span>
    </dialog>
  `,
  styles: `
    :host { display: contents; }
    .layer { animation: ui-fade-in calc(180ms * var(--ui-motion-scale)) var(--ui-ease-out); }
    .layer::backdrop { background: none; }
    .layer[data-leaving] { animation: undim var(--ui-duration-3) var(--ui-ease-in) forwards; }
    .frame { display: flex; align-items: center; justify-content: center; box-sizing: border-box; height: 100%; padding: var(--ui-space-6) var(--ui-space-4); }
    .card {
      --_dlg-p: calc(var(--ui-space-1) * var(--_t));
      --_dlg-r: var(--ui-dialog-radius, calc(var(--ui-radius-lg) + 2px + 6px * var(--_t)));
      display: flex;
      flex-direction: column;
      box-sizing: border-box;
      width: var(--_dlg-w);
      max-width: 100%;
      max-height: 100%;
      padding: var(--_dlg-p);
      border-radius: var(--_dlg-r);
      background: color-mix(in srgb, var(--ui-text) calc(5% * var(--_t)), var(--ui-bg-overlay));
      box-shadow: var(--ui-dialog-shadow, var(--ui-shadow-lg));
      outline: 0;
      animation: in calc((240ms + 20ms * var(--_t)) * var(--ui-motion-scale)) var(--ui-ease-out);
    }
    .card[data-pulse] { animation: pulse calc(240ms * var(--ui-motion-scale)) var(--ui-ease-out); }
    [data-leaving] .card { animation: out var(--ui-duration-2) var(--ui-ease-in) forwards; }
    .head {
      position: relative;
      display: flex;
      align-items: flex-start;
      gap: var(--ui-space-3);
      padding: calc(var(--ui-space-4) + 2px * var(--_t)) 0 0;
      padding-inline: var(--ui-space-5) calc(var(--ui-space-3) + 1px * var(--_t));
    }
    .plain { padding: var(--ui-space-5) var(--ui-space-5) 0; }
    .head ::ng-deep > [uiDialogMark] { flex: none; }
    .head ::ng-deep > [uiDialogMark], .head ::ng-deep > [uiDialogMark] + div { align-self: center; }
    .desc:empty { display: none; }
    .x { --_s: calc(var(--ui-space-6) + 4px + 4px * var(--_t)); margin-top: calc(-3px - 2px * var(--_t)); border-radius: calc(var(--ui-radius-sm) + 4px * var(--_t)); }
    .x:focus-visible { outline-offset: var(--ui-focus-offset); }
    .body { min-height: 0; padding: var(--ui-space-3) var(--ui-space-5) var(--ui-space-5); overflow-y: auto; overscroll-behavior: contain; }
    .body:empty { padding-top: 0; }
    .foot {
      --_dlg-f: calc(var(--ui-space-4) - var(--ui-space-3) * var(--_t));
      position: relative;
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: var(--ui-space-2);
      padding: calc(var(--ui-space-2) * var(--_t)) var(--_dlg-f) var(--_dlg-f);
    }
    .foot:empty { display: none; }
    .foot ::ng-deep > [uiDialogFooter]:not(button) { display: contents; }
    @keyframes in { from { opacity: 0; transform: translateY(var(--ui-rise-distance)) scale(0.97); } }
    @keyframes out { to { opacity: 0; transform: scale(0.98); } }
    @keyframes pulse { 40% { transform: scale(1.015); } }
    @keyframes undim { to { opacity: 0; } }
    @keyframes up { from { transform: translateY(100%); } }
    @keyframes down { to { transform: translateY(100%); } }
    @container (max-width: 552px) {
      .frame { align-items: flex-end; padding: var(--ui-space-6) 0 0; }
      .card { width: 100%; border-end-start-radius: 0; border-end-end-radius: 0; animation: up var(--ui-duration-4) var(--ui-ease-out); }
      [data-leaving] .card { animation: down var(--ui-duration-3) var(--ui-ease-in) forwards; }
      .foot { padding-bottom: max(var(--_dlg-f), env(safe-area-inset-bottom)); }
    }
    @media (pointer: coarse) {
      .x { --_s: var(--ui-space-8); }
    }
    @media (forced-colors: active) {
      .card { outline: 2px solid CanvasText; }
    }
  `,
})
export class UiDialog {
  /** Shows it. Bind `[(open)]`; it turns false by itself on Escape, a press on the dim, the × or `uiDialogClose`. */
  readonly open = model(false);
  /** The title, and the dialog's accessible name. For rich content, project an element with `uiDialogHeading`. */
  readonly heading = input<string>();
  /** A quiet line under the title, read as the description. Or project an element with `uiDialogDescription`. */
  readonly description = input<string>();
  /** 400, 480 or 720px wide, never wider than the window. */
  readonly size = input<DialogSize>('md');
  /** Any width instead of a size: a number of px or a CSS length. */
  readonly width = input<number | string>();
  /** A press on the dim closes it. When off, the card pulses instead. */
  readonly closeOnBackdrop = input(true, { transform: booleanAttribute });
  /** The × in the corner. */
  readonly closeButton = input(true, { transform: booleanAttribute });
  /** Stays inside its nearest positioned parent instead of covering the window. The page around stays usable. */
  readonly contained = input(false, { transform: booleanAttribute });
  /** Gets focus on open. Default: `[autofocus]`, else the first control in the content, then in the footer, else the card. */
  readonly initialFocus = input<HTMLElement | ElementRef<HTMLElement> | null>();
  /** While true, Escape, the dim, the × and `uiDialogClose` do nothing, and screen readers hear `labels.busy`. */
  readonly busy = input(false, { transform: booleanAttribute });
  /** `alertdialog` for a confirmation; `ui-alert-dialog` sets it. */
  readonly role = input<'dialog' | 'alertdialog'>('dialog');
  readonly id = input(`ui-dialog-${nextId++}`);
  readonly labels = input<Partial<DialogLabels>>({});
  /** After it has closed and focus has gone back. Move focus yourself here if the trigger is gone. */
  readonly closed = output<DialogCloseReason>();

  protected readonly t = computed(() => ({ ...LABELS, ...this.labels() }));
  protected readonly w = computed(() => {
    const w = this.width();
    return typeof w === 'number' ? `${w}px` : w || WIDTHS[this.size()] || WIDTHS.md;
  });
  protected readonly top = signal(false);
  protected readonly bottom = signal(false);
  protected readonly described = signal(false);
  protected down = false;

  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');
  private readonly card = viewChild.required<ElementRef<HTMLElement>>('card');
  private readonly body = viewChild.required<ElementRef<HTMLElement>>('body');
  private readonly foot = viewChild.required<ElementRef<HTMLElement>>('foot');
  private readonly desc = viewChild.required<ElementRef<HTMLElement>>('desc');
  private readonly doc = inject(DOCUMENT);
  private phase: 'closed' | 'open' | 'leaving' = 'closed';
  private reason: DialogCloseReason = 'action';
  private pending: HTMLElement | null = null;
  private back: Element | null = null;
  private unlock?: () => void;
  private resize?: ResizeObserver;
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
      untracked(() => (on ? this.enter() : this.exit()));
      this.first = false;
    });
    inject(DestroyRef).onDestroy(() => {
      overlayStack(this.doc).remove(this.layer);
      this.unlock?.();
      this.resize?.disconnect();
    });
  }

  /** Opens it. Focus comes back to `returnFocusTo` (default: what had focus) when it closes. */
  show(returnFocusTo?: HTMLElement) {
    this.pending = returnFocusTo ?? null;
    this.open.set(true);
  }

  /** Closes it, with the exit motion, and gives focus back. */
  close(reason: DialogCloseReason = 'action') {
    if (!this.open()) return;
    this.reason = reason;
    this.open.set(false);
  }

  /** A close asked for by the person (Escape, the dim, the ×, `uiDialogClose`): ignored while busy. */
  request(reason: DialogCloseReason) {
    if (!this.busy()) this.close(reason);
  }

  protected backdrop(event: Event) {
    const dlg = this.dlg().nativeElement;
    return event.target === dlg || event.target === dlg.firstElementChild;
  }

  protected press(event: PointerEvent) {
    this.down = this.backdrop(event);
  }

  /** A press on the dim keeps focus where it is; inside the card it focuses as usual. */
  protected hold(event: MouseEvent) {
    if (this.backdrop(event)) event.preventDefault();
  }

  protected onClick(event: MouseEvent) {
    if (!this.backdrop(event) || !this.down) return;
    this.down = false;
    if (this.closeOnBackdrop() && !this.busy()) return this.close('backdrop');
    const card = this.card().nativeElement;
    card.removeAttribute('data-pulse');
    void card.offsetWidth;
    card.setAttribute('data-pulse', '');
  }

  protected onCancel(event: Event) {
    event.preventDefault();
    this.request('escape');
  }

  protected onNativeClose() {
    if (this.phase !== 'open') return;
    this.phase = 'leaving';
    this.reason = 'action';
    this.open.set(false);
    this.finish();
  }

  protected onKey(event: KeyboardEvent) {
    if (!this.contained() || event.defaultPrevented) return;
    if (event.key === 'Escape' && !event.isComposing) {
      event.preventDefault();
      this.request('escape');
    } else if (event.key === 'Tab') {
      const all = tabbables(this.card().nativeElement);
      const edge = event.shiftKey ? all[0] : all.at(-1);
      const active = this.doc.activeElement;
      if (!all.length || active === edge || active === this.card().nativeElement) {
        event.preventDefault();
        (event.shiftKey ? all.at(-1) : all[0])?.focus();
      }
    }
  }

  protected edges() {
    const b = this.body().nativeElement;
    this.top.set(b.scrollTop > 0);
    this.bottom.set(b.scrollTop + b.clientHeight < b.scrollHeight - 1);
  }

  private enter() {
    const dlg = this.dlg().nativeElement;
    const first = this.first;
    if (this.phase === 'open') return;
    if (this.phase === 'leaving') {
      dlg.removeAttribute('data-leaving');
      this.phase = 'open';
      if (!this.contained()) overlayStack(this.doc).add(Object.assign(this.layer, { el: dlg }), this.back);
      return;
    }
    this.back = this.pending ?? this.doc.activeElement;
    this.pending = null;
    this.phase = 'open';
    const modal = !this.contained();
    if (modal && dlg.showModal) dlg.showModal();
    else dlg.setAttribute('open', '');
    if (modal) {
      this.unlock = lockScroll(this.doc);
      overlayStack(this.doc).add(Object.assign(this.layer, { el: dlg }), this.back);
    }
    const desc = this.desc().nativeElement;
    this.described.set(!!desc.textContent?.trim());
    const view = this.doc.defaultView;
    if (view?.ResizeObserver) {
      this.resize = new view.ResizeObserver(() => this.edges());
      const body = this.body().nativeElement;
      for (const node of [body, ...body.children]) this.resize.observe(node);
    }
    this.edges();
    if (modal || !first) this.target().focus({ preventScroll: true });
    if (isDevMode() && !this.warned) {
      this.warned = true;
      if (!this.doc.getElementById(`${this.id()}-title`)?.textContent?.trim()) {
        console.warn('ui-dialog: give it a heading, or project one with uiDialogHeading.', dlg);
      }
      if (!modal && dlg.offsetParent === this.doc.body) {
        console.warn('ui-dialog: a contained dialog needs a positioned parent (position: relative).', dlg);
      }
    }
  }

  private exit() {
    if (this.phase !== 'open') return;
    const dlg = this.dlg().nativeElement;
    const card = this.card().nativeElement;
    this.phase = 'leaving';
    overlayStack(this.doc).remove(this.layer);
    dlg.setAttribute('data-leaving', '');
    const motion = (dlg.getAnimations?.({ subtree: true }) ?? []).filter((a) => {
      const target = (a.effect as KeyframeEffect | null)?.target;
      return target === dlg || target === card;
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
    this.card().nativeElement.removeAttribute('data-pulse');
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
    this.reason = 'action';
  }

  private target(): HTMLElement {
    const chosen = this.initialFocus();
    const el = chosen instanceof ElementRef ? chosen.nativeElement : chosen;
    const card = this.card().nativeElement;
    return (
      el ??
      card.querySelector<HTMLElement>('[autofocus]') ??
      tabbables(this.body().nativeElement)[0] ??
      tabbables(this.foot().nativeElement)[0] ??
      card
    );
  }
}

/** Put it on the button that opens a dialog: `[uiDialogTrigger]="edit"`. It opens it, sets the ARIA, and gets focus back on close. */
@Directive({
  selector: '[uiDialogTrigger]',
  host: {
    'aria-haspopup': 'dialog',
    '[attr.aria-expanded]': 'uiDialogTrigger().open()',
    '[attr.aria-controls]': 'uiDialogTrigger().open() ? uiDialogTrigger().id() : null',
    '(click)': 'uiDialogTrigger().show(el)',
  },
})
export class UiDialogTrigger {
  readonly uiDialogTrigger = input.required<UiDialog | UiAlertDialog>();
  protected readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
}

/** Closes the dialog it is in, unless it is busy: `<button uiButton variant="secondary" uiDialogClose>Cancel</button>`. */
@Directive({ selector: '[uiDialogClose]', host: { '(click)': 'dialog?.request("action")' } })
export class UiDialogClose {
  protected readonly dialog = inject(UiDialog, { optional: true });

  constructor() {
    if (isDevMode() && !this.dialog) console.warn('uiDialogClose: put it inside a ui-dialog.');
  }
}

/**
 * A confirmation before something that can't be undone. No ×, no closing on the dim, focus starts on the safe button.
 * If `action` returns a promise, confirm stays busy until it settles, then closes (or stays open and emits `failed`).
 */
@Component({
  selector: 'ui-alert-dialog',
  exportAs: 'uiAlertDialog',
  imports: [UiDialog, UiButton],
  host: { '[attr.id]': 'null', '[attr.title]': 'null' },
  template: `
    <ui-dialog [id]="id()" [role]="'alertdialog'" size="sm" [heading]="heading()" [description]="description()"
      [closeButton]="false" [closeOnBackdrop]="false" [contained]="contained()" [busy]="busy()" [labels]="labels()"
      [initialFocus]="cancelButton()" [(open)]="open" (closed)="closed.emit($event)">
      <ng-content />
      <div uiDialogFooter>
        <button #safe type="button" uiButton variant="secondary" [size]="buttons()" [attr.aria-disabled]="busy() || null" (click)="cancel()">{{ cancelLabel() }}</button>
        <button type="button" uiButton [variant]="danger() ? 'destructive' : 'primary'" [size]="buttons()" [loading]="busy()" (click)="confirm()">{{ confirmLabel() }}</button>
      </div>
    </ui-dialog>
  `,
  styles: `
    :host { display: contents; }
    [aria-disabled='true']:not([aria-busy]) { opacity: var(--ui-disabled-opacity); cursor: default; }
    @container (max-width: 552px) {
      button { flex: 1; }
    }
  `,
})
export class UiAlertDialog {
  /** Shows it. Bind `[(open)]`, or open it with `[uiDialogTrigger]`. */
  readonly open = model(false);
  readonly heading = input<string>();
  readonly description = input<string>();
  readonly cancelLabel = input('Cancel');
  readonly confirmLabel = input('Confirm');
  /** The confirm button turns into the destructive button. */
  readonly danger = input(false, { transform: booleanAttribute });
  /** Called on confirm. Return a promise to keep it open, busy, until it settles. */
  readonly action = input<() => unknown>();
  readonly contained = input(false, { transform: booleanAttribute });
  readonly id = input(`ui-alert-dialog-${nextId++}`);
  readonly labels = input<Partial<DialogLabels>>({});
  /** Confirm was pressed (before a returned promise settles). */
  readonly confirmed = output<void>();
  /** The promise returned by `action` rejected, or `action` threw. It stays open. */
  readonly failed = output<unknown>();
  /** After it has closed and focus has gone back. */
  readonly closed = output<DialogCloseReason>();

  protected readonly busy = signal(false);
  protected readonly buttons = signal<ButtonSize>('md');
  protected readonly cancelButton = viewChild('safe', { read: ElementRef });
  private readonly dialog = viewChild.required(UiDialog);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  constructor() {
    afterRenderEffect(() => {
      if (!this.open()) return;
      const view = this.el.ownerDocument.defaultView;
      const tray = view?.getComputedStyle(this.el).getPropertyValue('--ui-look-tray').trim() === '1';
      untracked(() => this.buttons.set(tray ? 'sm' : 'md'));
    });
  }

  show(returnFocusTo?: HTMLElement) {
    this.dialog().show(returnFocusTo);
  }

  close(reason: DialogCloseReason = 'action') {
    this.dialog().close(reason);
  }

  protected cancel() {
    if (!this.busy()) this.dialog().close('cancel');
  }

  protected confirm() {
    if (this.busy()) return;
    let result: unknown;
    try {
      result = this.action()?.();
    } catch (error) {
      this.failed.emit(error);
      return;
    }
    this.confirmed.emit();
    if (!(result instanceof Promise || typeof (result as PromiseLike<unknown> | null)?.then === 'function')) {
      return this.dialog().close('confirm');
    }
    this.busy.set(true);
    Promise.resolve(result as PromiseLike<unknown>).then(
      () => {
        this.busy.set(false);
        this.dialog().close('confirm');
      },
      (error) => {
        this.busy.set(false);
        this.failed.emit(error);
      },
    );
  }
}
