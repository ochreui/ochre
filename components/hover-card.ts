// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Hover Card, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens), which `npx ochreui init` adds once,
 * and overlay.ts (`npx ochreui add overlay`), which places the card and closes it.
 *
 * <a href="/people/maya" [uiHoverCard]="person">Maya Okafor</a> <ng-template #person>…</ng-template>
 * A preview of what a link or a name points to. It opens after the pointer rests on the trigger, or keyboard
 * focus stays on it, keeps open while the pointer travels into it, and never opens on touch. It flips and
 * shifts to stay on screen, and a card taller than the room scrolls inside.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-hover-card-bg         fill (default: the Popover's, the overlay surface)
 *   --ui-hover-card-fg         text
 *   --ui-hover-card-radius     corners (default 12px; Classic 16px)
 *   --ui-hover-card-padding    inner space (default 14px; Classic and touch 16px)
 *   --ui-hover-card-shadow     ring and drop shadow
 *   --ui-hover-card-width      width when the width input is not set (default: fits the content)
 *   --ui-hover-card-max-width  widest it grows on its own (default 320px)
 *   --ui-hover-card-drift      how far it glides in from the trigger (default 4px)
 *   --ui-hover-card-from       starting scale (default 0.97)
 */
import {
  Component,
  ComponentRef,
  DOCUMENT,
  DestroyRef,
  Directive,
  ElementRef,
  PLATFORM_ID,
  TemplateRef,
  ViewContainerRef,
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  computed,
  inject,
  input,
  isDevMode,
  model,
  numberAttribute,
  output,
  untracked,
} from '@angular/core';
import { NgTemplateOutlet, isPlatformBrowser } from '@angular/common';
import { OverlayAlign, OverlayDismiss, OverlayRect, OverlayRef, OverlaySide, TABBABLE, overlayStack } from './overlay';

export type HoverCardSide = OverlaySide;
export type HoverCardAlign = OverlayAlign;

export interface HoverCardLabels {
  /** The card's accessible name, built from the trigger's name. */
  card: (name: string) => string;
}

const LABELS: HoverCardLabels = { card: (name) => name || 'Preview' };

/** Open hover cards, per document (Symbol.for, so copies share it). They sit passively in the overlay stack, so they close each other here. */
interface OpenCard {
  panel(): Element | undefined;
  close(): void;
}
const CARDS = Symbol.for('ochre.hover-cards');
const openCards = (doc: Document) => ((doc as unknown as Record<symbol, OpenCard[]>)[CARDS] ??= []);

type Point = [number, number];

/** Whether a point lies on the trigger, the card, or the gap and corridor between them (their convex hull). */
export function inHoverCorridor(x: number, y: number, trigger: OverlayRect, card: OverlayRect): boolean {
  const points = [trigger, card]
    .flatMap((r): Point[] => [[r.left, r.top], [r.right, r.top], [r.right, r.bottom], [r.left, r.bottom]])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o: Point, a: Point, b: Point) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const chain = (list: Point[]) =>
    list.reduce<Point[]>((h, p) => {
      while (h.length > 1 && turn(h.at(-2)!, h.at(-1)!, p) <= 0) h.pop();
      h.push(p);
      return h;
    }, []);
  const hull = [...chain(points).slice(0, -1), ...chain([...points].reverse()).slice(0, -1)];
  return hull.length > 2 && hull.every((p, i) => turn(p, hull[(i + 1) % hull.length], [x, y]) >= 0);
}

/** The card. Created right after its trigger while open, and promoted to the top layer. */
@Component({
  selector: 'ui-hover-card-panel',
  imports: [NgTemplateOutlet],
  host: {
    popover: 'manual',
    role: 'group',
    '[attr.aria-label]': 'label()',
    '[class]': 'extraClass()',
    '[style.--ui-hover-card-width]': 'width()',
    '[style.max-inline-size]': 'width() ? "calc(100vw - 16px)" : null',
    '(pointerenter)': 'hover.emit($event)',
    '(pointerleave)': 'hover.emit($event)',
  },
  template: '<ng-container [ngTemplateOutlet]="template()" [ngTemplateOutletContext]="context()" />',
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_d: var(--ui-hover-card-drift, 4px);
      position: fixed;
      inset: auto;
      z-index: var(--ui-z-popover);
      box-sizing: border-box;
      inline-size: var(--ui-hover-card-width, max-content);
      max-inline-size: min(var(--ui-hover-card-max-width, 320px), 100vw - 16px);
      max-block-size: calc(100dvh - 16px);
      margin: 0;
      padding: var(--ui-hover-card-padding, var(--ui-popover-padding, calc(var(--ui-space-3) + 2px + 2px * var(--_t))));
      overflow: hidden auto;
      overscroll-behavior: contain;
      border: 0;
      outline: 1px solid transparent;
      outline-offset: -1px;
      border-radius: var(--ui-hover-card-radius, var(--ui-popover-radius, calc(var(--ui-radius-lg) + 4px * var(--_t))));
      background: var(--ui-hover-card-bg, var(--ui-popover-bg, var(--ui-bg-overlay)));
      box-shadow: var(--ui-hover-card-shadow, var(--ui-popover-shadow, var(--ui-shadow-md)));
      color: var(--ui-hover-card-fg, var(--ui-popover-fg, var(--ui-text)));
      font: calc(var(--ui-text-base) + 0.5px * var(--_t)) / var(--ui-leading-base) var(--ui-font-sans);
      text-align: start;
      overflow-wrap: break-word;
      transition: var(--ui-duration-3) var(--ui-ease-out);
      transition-property: opacity, scale, translate;
    }
    :host(:not([data-open])) { display: none !important; }
    :host([data-side='top']) { --_y: var(--_d); }
    :host([data-side='bottom']) { --_y: calc(var(--_d) * -1); }
    :host([data-side='left']) { --_x: var(--_d); }
    :host([data-side='right']) { --_x: calc(var(--_d) * -1); }
    :host([data-enter]) { opacity: 0; scale: var(--ui-hover-card-from, 0.97); translate: var(--_x, 0) var(--_y, 0); transition: none; }
    @media (pointer: coarse) {
      :host { padding: var(--ui-hover-card-padding, var(--ui-space-4)); font-size: calc(var(--ui-text-md) + 1px); line-height: var(--ui-leading-md); }
    }
  `,
})
export class UiHoverCardPanel {
  readonly template = input<TemplateRef<unknown> | null>(null);
  readonly context = input<{ $implicit: unknown }>({ $implicit: undefined });
  readonly label = input('');
  readonly width = input<string | null>(null);
  readonly extraClass = input<string>();
  readonly hover = output<PointerEvent>();
}

/**
 * Shows a preview card for the link or name it sits on: `<a href="…" [uiHoverCard]="card">Maya Okafor</a>`.
 * The trigger keeps its own role, name and behavior; nothing is added to it.
 */
@Directive({
  selector: '[uiHoverCard]',
  exportAs: 'uiHoverCard',
  host: {
    '(pointerenter)': 'enter($event)',
    '(pointerleave)': 'leave($event)',
    '(focusin)': 'focus($event)',
    '(focusout)': 'blur()',
    '(click)': 'press($event)',
  },
})
export class UiHoverCard {
  /** What the card shows. Null or undefined means no card at all. */
  readonly uiHoverCard = input<TemplateRef<unknown> | null | undefined>();
  /** Passed to the template as `let-item`, so one template can serve every row of a list. */
  readonly uiHoverCardContext = input<unknown>();
  /** The preferred side. It flips when the other side has more room. */
  readonly uiHoverCardSide = input<HoverCardSide>('bottom');
  /** Which edges line up. Start is the left edge, or the right one in right-to-left pages. Switches when it would stick out. */
  readonly uiHoverCardAlign = input<HoverCardAlign>('start');
  /** Gap to the trigger, in px. */
  readonly uiHoverCardOffset = input(8, { transform: numberAttribute });
  /** How long the pointer rests, or keyboard focus stays, before it opens, in ms. */
  readonly uiHoverCardOpenDelay = input(600, { transform: numberAttribute });
  /** How long it stays after the pointer has left the trigger and the card, in ms. */
  readonly uiHoverCardCloseDelay = input(300, { transform: numberAttribute });
  /** Card width: a number of px or any CSS length. Default: fits the content, up to 320px. */
  readonly uiHoverCardWidth = input<number | string>();
  /** Never opens. */
  readonly uiHoverCardDisabled = input(false, { transform: booleanAttribute });
  /** Open state. Bind `[(uiHoverCardOpen)]`; setting it to true from code opens it at once. Open on the first render, it closes once the pointer moves outside it and its trigger. */
  readonly uiHoverCardOpen = model(false);
  /** A class on the card. */
  readonly uiHoverCardClass = input<string>();
  /** Words for screen readers, for translation. */
  readonly uiHoverCardLabels = input<Partial<HoverCardLabels>>({});

  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly doc = inject(DOCUMENT);
  private readonly vcr = inject(ViewContainerRef);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly t = computed(() => ({ ...LABELS, ...this.uiHoverCardLabels() }));
  private readonly size = computed(() => {
    const w = this.uiHoverCardWidth();
    return typeof w === 'number' ? `${w}px` : w || null;
  });

  private ref?: ComponentRef<UiHoverCardPanel>;
  private overlay?: OverlayRef;
  private openTimer?: ReturnType<typeof setTimeout>;
  private closeTimer?: ReturnType<typeof setTimeout>;
  private quiet = false;
  private over = false;
  private engaged = false;
  private restore = true;
  private fresh = true;
  private hint = false;
  private readonly card: OpenCard = {
    panel: () => this.ref?.location.nativeElement,
    close: () => this.dismiss('outside'),
  };

  constructor() {
    afterRenderEffect(() => {
      const on = this.uiHoverCardOpen() && !!this.uiHoverCard() && !this.uiHoverCardDisabled();
      this.uiHoverCardContext();
      this.uiHoverCardClass();
      this.uiHoverCardSide();
      this.uiHoverCardAlign();
      this.uiHoverCardOffset();
      this.size();
      this.t();
      untracked(() => {
        if (this.fresh) this.hint = on;
        this.fresh = false;
        if (on) this.mount();
        else this.unmount();
      });
    });
    if (isDevMode()) afterNextRender(() => this.check());
    inject(DestroyRef).onDestroy(() => {
      this.clear();
      this.unmount();
    });
  }

  /** Opens it now, without the delay. */
  show() {
    this.clear();
    this.uiHoverCardOpen.set(true);
  }

  /** Closes it now; focus goes back to the trigger if it was inside. */
  hide() {
    this.clear();
    this.restore = true;
    this.uiHoverCardOpen.set(false);
  }

  protected enter(event: PointerEvent) {
    if (event.pointerType === 'touch' || event.defaultPrevented) return;
    this.over = this.engaged = true;
    this.stopClosing();
    if (this.quiet || !this.able() || this.uiHoverCardOpen()) return;
    this.later();
  }

  protected leave(event: PointerEvent) {
    this.over = this.quiet = false;
    if (!this.uiHoverCardOpen()) {
      this.engaged = false;
      clearTimeout(this.openTimer);
    } else this.track(event);
  }

  protected focus(event: FocusEvent) {
    if (
      event.target !== this.el ||
      event.defaultPrevented ||
      this.quiet ||
      this.uiHoverCardOpen() ||
      !this.able() ||
      !this.el.matches(':focus-visible') ||
      overlayStack(this.doc).returning === this.el
    ) return;
    this.later();
  }

  protected blur() {
    this.quiet = false;
    if (!this.over) clearTimeout(this.openTimer);
  }

  protected press(event: MouseEvent) {
    if (event.defaultPrevented) return;
    this.quiet = true;
    this.clear();
    this.restore = false;
    this.uiHoverCardOpen.set(false);
  }

  private able() {
    return !!this.uiHoverCard() && !this.uiHoverCardDisabled();
  }

  private later() {
    clearTimeout(this.openTimer);
    this.openTimer = setTimeout(() => this.uiHoverCardOpen.set(true), this.uiHoverCardOpenDelay());
  }

  private clear() {
    clearTimeout(this.openTimer);
    this.stopClosing();
  }

  private stopClosing() {
    clearTimeout(this.closeTimer);
    this.closeTimer = undefined;
  }

  /**
   * Keeps it open while the pointer is on the trigger, the card or the corridor between them.
   * A card open from the first render is a hint: it goes as soon as the pointer moves outside it and its trigger.
   */
  private track(event: PointerEvent) {
    const panel = this.ref?.location.nativeElement as HTMLElement | undefined;
    if (!panel || event.pointerType === 'touch') return;
    if (!this.engaged) {
      const on = (r: DOMRect) => event.clientX >= r.left && event.clientX <= r.right && event.clientY >= r.top && event.clientY <= r.bottom;
      if (this.hint && !on(this.el.getBoundingClientRect()) && !on(panel.getBoundingClientRect())) this.drift();
      return;
    }
    if (inHoverCorridor(event.clientX, event.clientY, this.el.getBoundingClientRect(), panel.getBoundingClientRect())) this.stopClosing();
    else this.closeTimer ??= setTimeout(() => this.drift(), this.uiHoverCardCloseDelay());
  }

  private drift() {
    this.closeTimer = undefined;
    const active = this.doc.activeElement;
    const panel = this.ref?.location.nativeElement as HTMLElement | undefined;
    if (panel?.contains(active) || (active === this.el && this.el.matches(':focus-visible'))) return;
    this.restore = false;
    this.uiHoverCardOpen.set(false);
  }

  private readonly move = (event: PointerEvent) => this.track(event);

  private dismiss(reason: OverlayDismiss) {
    const panel = this.ref?.location.nativeElement as HTMLElement | undefined;
    const active = this.doc.activeElement;
    if (reason === 'escape' && (this.over || active === this.el || panel?.contains(active))) this.quiet = true;
    this.clear();
    this.restore = reason === 'escape' || reason === 'trigger';
    this.uiHoverCardOpen.set(false);
  }

  private name() {
    const by = this.el.getAttribute('aria-labelledby');
    const text = by
      ? by.split(/\s+/).map((id) => this.doc.getElementById(id)?.textContent ?? '').join(' ')
      : (this.el.getAttribute('aria-label') ?? this.el.textContent);
    return (text ?? '').replace(/\s+/g, ' ').trim();
  }

  private mount() {
    if (!this.browser) return;
    if (!this.ref) {
      this.ref = this.vcr.createComponent(UiHoverCardPanel);
      this.ref.instance.hover.subscribe((event) => {
        if (event.type === 'pointerenter' && event.pointerType !== 'touch') {
          this.engaged = true;
          this.stopClosing();
        } else this.track(event);
      });
      this.overlay = new OverlayRef(this.ref.location.nativeElement, this.doc, {
        anchor: () => this.el,
        trigger: () => this.el,
        side: () => this.uiHoverCardSide(),
        align: () => this.uiHoverCardAlign(),
        offset: () => this.uiHoverCardOffset(),
        dismiss: (reason) => this.dismiss(reason),
      });
      this.doc.addEventListener('pointermove', this.move, { passive: true });
      const cards = openCards(this.doc);
      for (const other of cards.slice().reverse()) if (!other.panel()?.contains(this.el)) other.close();
      cards.push(this.card);
    }
    const ref = this.ref;
    ref.setInput('template', this.uiHoverCard());
    ref.setInput('context', { $implicit: this.uiHoverCardContext() });
    ref.setInput('label', this.t().card(this.name()));
    ref.setInput('width', this.size());
    ref.setInput('extraClass', this.uiHoverCardClass());
    ref.changeDetectorRef.detectChanges();
    this.overlay!.show(false, false);
  }

  private unmount() {
    if (!this.ref) return;
    this.doc.removeEventListener('pointermove', this.move);
    const cards = openCards(this.doc);
    if (cards.includes(this.card)) cards.splice(cards.indexOf(this.card), 1);
    this.stopClosing();
    this.overlay?.hide(this.restore);
    this.ref.destroy();
    this.ref = this.overlay = undefined;
    this.restore = true;
    this.hint = false;
    this.engaged = this.over;
  }

  private check() {
    if (!this.el.matches(TABBABLE) || this.el.tabIndex < 0)
      console.warn('uiHoverCard: the trigger cannot take keyboard focus, so keyboard users never see the card. Use a link or a button.', this.el);
    if (!this.name()) console.warn('uiHoverCard: the trigger has no accessible name. Give it text, an aria-label or an aria-labelledby.', this.el);
  }
}
