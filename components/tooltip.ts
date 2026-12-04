// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Tooltip, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens), which `npx ochreui init` adds once.
 *
 * <button uiTooltip="Search" uiTooltipShortcut="⌘K"> shows a small label after a short rest of the pointer,
 * and at once under keyboard focus. Neighbours follow without the wait. It flips and shifts to stay on screen,
 * Escape hides it, and touch screens never show it.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-tooltip-bg          fill (default: the inverted neutral, dark on light pages)
 *   --ui-tooltip-fg          text
 *   --ui-tooltip-max-width   where text wraps (default 240px)
 *   --ui-tooltip-drift       how far it glides in from the trigger (default 2px; Classic 3px)
 */
import {
  Component,
  ComponentRef,
  DOCUMENT,
  DestroyRef,
  Directive,
  ElementRef,
  PLATFORM_ID,
  Service,
  ViewContainerRef,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  isDevMode,
  numberAttribute,
  output,
  signal,
  untracked,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export type TooltipSide = 'top' | 'bottom' | 'left' | 'right';
export type TooltipAlign = 'start' | 'center' | 'end';

const MARGIN = 8;
const GRACE = 120;
const SKIP = 300;

const SPOKEN: Record<string, string> = {
  '⌘': 'Command', '⌃': 'Control', '⌥': 'Option', '⇧': 'Shift', '↵': 'Return', '⏎': 'Return', '⇥': 'Tab',
  '⌫': 'Backspace', '⌦': 'Delete', '⎋': 'Escape', '↑': 'Up arrow', '↓': 'Down arrow', '←': 'Left arrow', '→': 'Right arrow',
};

/** "⇧⌘S" → "Shift Command S". Words such as "Ctrl+K" are read as written. */
export function spokenShortcut(keys: string): string {
  return [...keys.trim()]
    .map((c) => (SPOKEN[c] ? ` ${SPOKEN[c]} ` : c))
    .join('')
    .replace(/\s*\+\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

interface Rect { top: number; left: number; right: number; bottom: number; width: number; height: number }

/** Where the label goes: the preferred side unless the other one has more room, then pushed inside the window. */
export function placeTooltip(
  trigger: Rect,
  size: { width: number; height: number },
  view: { width: number; height: number },
  side: TooltipSide,
  align: TooltipAlign,
  offset: number,
  rtl = false,
): { side: TooltipSide; x: number; y: number } {
  const room: Record<TooltipSide, number> = {
    top: trigger.top - MARGIN,
    bottom: view.height - trigger.bottom - MARGIN,
    left: trigger.left - MARGIN,
    right: view.width - trigger.right - MARGIN,
  };
  const across = (s: TooltipSide) => s === 'left' || s === 'right';
  const need = (s: TooltipSide) => offset + (across(s) ? size.width : size.height);
  const other: Record<TooltipSide, TooltipSide> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };
  if (room[side] < need(side) && room[other[side]] > room[side]) side = other[side];
  if (across(side) && room[side] < need(side)) side = room.top >= need('top') || room.top >= room.bottom ? 'top' : 'bottom';

  const clamp = (v: number, span: number, total: number) => Math.min(Math.max(v, MARGIN), Math.max(MARGIN, total - MARGIN - span));
  if (across(side)) {
    const x = side === 'left' ? trigger.left - offset - size.width : trigger.right + offset;
    const y = align === 'start' ? trigger.top : align === 'end' ? trigger.bottom - size.height : trigger.top + (trigger.height - size.height) / 2;
    return { side, x, y: clamp(y, size.height, view.height) };
  }
  const first = rtl ? 'end' : 'start';
  const x = align === 'center' ? trigger.left + (trigger.width - size.width) / 2 : align === first ? trigger.left : trigger.right - size.width;
  const y = side === 'top' ? trigger.top - offset - size.height : trigger.bottom + offset;
  return { side, x: clamp(x, size.width, view.width), y };
}

/** One tooltip at a time on the page, and the short window in which a neighbour shows without waiting. */
@Service()
export class UiTooltipStack {
  current: UiTooltip | null = null;
  closedAt = -Infinity;

  warm(now: number) {
    return this.current !== null || now - this.closedAt < SKIP;
  }
}

let nextId = 0;

/** The label itself. Created next to the trigger while it shows, and promoted to the top layer. */
@Component({
  selector: 'ui-tooltip',
  host: {
    role: 'tooltip',
    popover: 'manual',
    '[id]': 'id()',
    '[attr.data-side]': 'side()',
    '[class]': 'extraClass()',
    '(pointerenter)': 'hover.emit(true)',
    '(pointerleave)': 'hover.emit(false)',
  },
  template:
    '<span dir="auto">{{ text() }}</span>@if (shortcut()) {<kbd [id]="id() + \'-keys\'"><span aria-hidden="true">{{ shortcut() }}</span><span class="sr">{{ spoken() }}</span></kbd>}',
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_d: calc(var(--ui-tooltip-drift, 2px) + 1px * var(--_t));
      position: fixed;
      inset: auto;
      z-index: var(--ui-z-popover);
      display: flex;
      align-items: center;
      gap: calc(var(--ui-space-1-5) + var(--ui-space-0-5) * var(--_t));
      box-sizing: border-box;
      max-inline-size: min(var(--ui-tooltip-max-width, 240px), 100vw - 16px);
      margin: 0;
      padding: calc(var(--ui-space-1) - 1px + 1px * var(--_t)) calc(var(--ui-space-2) - 1px + 1px * var(--_t));
      overflow: visible;
      border: 1px solid transparent;
      border-radius: calc(var(--ui-radius-sm) + 2px * var(--_t));
      background: var(--ui-tooltip-bg, var(--ui-bg-neutral-solid));
      box-shadow:
        0 calc(4px + 4px * var(--_t)) calc(12px + 8px * var(--_t)) calc(-4px - 4px * var(--_t)) color-mix(in srgb, var(--ui-gray-1000) 30%, transparent),
        0 2px 6px -2px color-mix(in srgb, var(--ui-gray-1000) calc(14% * var(--_t)), transparent);
      color: var(--ui-tooltip-fg, var(--ui-text-on-neutral));
      font: var(--ui-weight-medium) calc(var(--ui-text-sm) + 0.5px * var(--_t)) / calc(var(--ui-leading-xs) + 2px * var(--_t)) var(--ui-font-sans);
      letter-spacing: calc(-0.005em * var(--_t));
      overflow-wrap: anywhere;
      transition: var(--ui-duration-2) var(--ui-ease-out);
      transition-property: opacity, translate;
    }
    :host([data-side='top']) { --_y: var(--_d); }
    :host([data-side='bottom']) { --_y: calc(var(--_d) * -1); }
    :host([data-side='left']) { --_x: var(--_d); }
    :host([data-side='right']) { --_x: calc(var(--_d) * -1); }
    :host([data-enter]) { opacity: 0; translate: var(--_x, 0) var(--_y, 0); transition: none; }
    kbd {
      flex: none;
      padding: 0 calc(5px * var(--_t));
      border: 1px solid transparent;
      border-width: 0 calc(1px * var(--_t));
      border-radius: 4px;
      background: color-mix(in srgb, currentColor calc(14% * var(--_t)), transparent);
      color: color-mix(in srgb, currentColor 72%, transparent);
      font: inherit;
      font-size: calc(var(--ui-text-sm) - 1px * var(--_t));
      line-height: var(--ui-leading-xs);
      letter-spacing: 0.02em;
    }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  `,
})
export class UiTooltipPanel {
  readonly id = input.required<string>();
  readonly text = input('');
  readonly shortcut = input<string>();
  readonly side = input<TooltipSide>('top');
  readonly extraClass = input<string>();
  readonly hover = output<boolean>();
  protected readonly spoken = computed(() => spokenShortcut(this.shortcut() ?? ''));
}

/**
 * Puts a tooltip on any focusable element: `<button uiTooltip="Search runs" uiTooltipShortcut="⌘K">`.
 * On an Icon Button, set `title=""` so the browser's own tooltip stays away.
 */
@Directive({
  selector: '[uiTooltip]',
  exportAs: 'uiTooltip',
  host: {
    '(pointerenter)': 'enter($event)',
    '(pointerleave)': 'leave()',
    '(focusin)': 'focus($event)',
    '(focusout)': 'blur()',
    '(click)': 'dismiss($event)',
    '(keydown)': 'key($event)',
  },
})
export class UiTooltip {
  /** The label: a few words. Empty or null means no tooltip at all. */
  readonly uiTooltip = input<string | null | undefined>();
  /** A shortcut shown after the label, such as "⌘K" or "⇧⌘S". Screen readers hear it spelled out. */
  readonly uiTooltipShortcut = input<string>();
  /** The preferred side. It flips when the other side has more room. */
  readonly uiTooltipSide = input<TooltipSide>('top');
  /** Which edges line up. Start is the left edge, or the right one in right-to-left pages. */
  readonly uiTooltipAlign = input<TooltipAlign>('center');
  /** Gap to the trigger, in px. */
  readonly uiTooltipOffset = input(6, { transform: numberAttribute });
  /** How long the pointer rests before it shows, in ms. Keyboard focus and neighbours show it at once. */
  readonly uiTooltipDelay = input(500, { transform: numberAttribute });
  /** Never shows, for example while a label is not cut off. */
  readonly uiTooltipDisabled = input(false, { transform: booleanAttribute });
  /** Shows or hides it from your code: your value decides. Leave it unset and it opens on its own. */
  readonly uiTooltipOpen = input<boolean | undefined>(undefined);
  /** When it wants to open or close: hover, focus, Escape, a click. Bind `[(uiTooltipOpen)]` to follow it. */
  readonly uiTooltipOpenChange = output<boolean>();
  /** A class for the label, to style one tooltip. */
  readonly uiTooltipClass = input<string>();

  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly doc = inject(DOCUMENT);
  private readonly vcr = inject(ViewContainerRef);
  private readonly stack = inject(UiTooltipStack);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly id = `ui-tooltip-${nextId++}`;

  private readonly self = signal(false);
  private readonly shown = computed(() => {
    const text = this.uiTooltip();
    return !!text && !this.uiTooltipDisabled() && (this.uiTooltipOpen() ?? this.self());
  });
  private ref?: ComponentRef<UiTooltipPanel>;
  private instant = false;
  private via: 'pointer' | 'focus' | null = null;
  private quiet = false;
  private over = false;
  private openTimer?: ReturnType<typeof setTimeout>;
  private closeTimer?: ReturnType<typeof setTimeout>;
  private frame = 0;
  private described = '';
  private warned = false;
  private watch?: MutationObserver;

  constructor() {
    effect(() => {
      const on = this.shown();
      const off = !this.uiTooltip() || this.uiTooltipDisabled();
      this.uiTooltipShortcut();
      this.uiTooltipClass();
      this.uiTooltipSide();
      this.uiTooltipAlign();
      this.uiTooltipOffset();
      untracked(() => {
        if (off) {
          this.clear();
          this.self.set(false);
        }
        if (on) this.mount();
        else this.unmount();
      });
    });
    inject(DestroyRef).onDestroy(() => {
      this.clear();
      this.unmount();
    });
  }

  /** Hides it now, as Escape does. */
  hide() {
    this.clear();
    this.request(false);
  }

  protected enter(event: PointerEvent) {
    if (event.pointerType === 'touch') return;
    this.over = true;
    if (this.quiet || !this.uiTooltip() || this.uiTooltipDisabled()) return;
    clearTimeout(this.closeTimer);
    if (this.shown()) return;
    this.via = 'pointer';
    if (this.stack.warm(this.now())) {
      this.instant = true;
      this.request(true);
      return;
    }
    clearTimeout(this.openTimer);
    this.openTimer = setTimeout(() => {
      this.instant = false;
      this.request(true);
    }, this.uiTooltipDelay());
  }

  protected leave() {
    this.over = false;
    this.quiet = false;
    clearTimeout(this.openTimer);
    if (this.shown() && this.via !== 'focus') this.closeSoon();
  }

  protected focus(event: FocusEvent) {
    const layers = (this.doc as unknown as Record<symbol, { returning?: Element | null } | undefined>)[Symbol.for('ochre.overlay')];
    if (
      event.target !== this.el ||
      this.quiet ||
      this.shown() ||
      !this.el.matches(':focus-visible') ||
      this.el.getAttribute('aria-expanded') === 'true' ||
      layers?.returning === this.el
    ) return;
    this.via = 'focus';
    this.instant = this.stack.warm(this.now());
    this.request(true);
  }

  protected blur() {
    this.quiet = false;
    if (this.via === 'focus') this.hide();
  }

  protected dismiss(event: Event) {
    if (event.defaultPrevented) return;
    this.quiet = true;
    this.hide();
  }

  protected key(event: KeyboardEvent) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    if (event.target === this.el && this.el.matches('button, a, summary, [role=button], [role=link]')) this.dismiss(event);
  }

  private now() {
    return this.doc.defaultView?.performance.now() ?? 0;
  }

  private closeSoon() {
    clearTimeout(this.closeTimer);
    this.closeTimer = setTimeout(() => this.request(false), GRACE);
  }

  private clear() {
    clearTimeout(this.openTimer);
    clearTimeout(this.closeTimer);
  }

  private request(on: boolean) {
    if (on === this.shown()) return;
    this.self.set(on);
    this.uiTooltipOpenChange.emit(on);
  }

  private readonly escape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.isComposing) return;
    const here = this.el.contains(this.doc.activeElement);
    if (here) {
      event.preventDefault();
      event.stopPropagation();
    }
    if (here || this.over) this.quiet = true;
    this.hide();
  };

  private readonly follow = () => {
    this.doc.defaultView!.cancelAnimationFrame(this.frame);
    this.frame = this.doc.defaultView!.requestAnimationFrame(() => this.place());
  };

  private mount() {
    if (!this.browser) return;
    const stack = this.stack;
    if (stack.current && stack.current !== this) {
      this.instant = true;
      stack.current.hide();
    }
    stack.current = this;

    const fresh = !this.ref;
    const instant = this.instant;
    this.instant = false;
    if (!this.ref) {
      this.ref = this.vcr.createComponent(UiTooltipPanel);
      this.ref.instance.hover.subscribe((inside) => {
        if (inside) clearTimeout(this.closeTimer);
        else if (this.via !== 'focus') this.closeSoon();
      });
      const view = this.doc.defaultView!;
      this.doc.addEventListener('keydown', this.escape, true);
      view.addEventListener('scroll', this.follow, { capture: true, passive: true });
      view.addEventListener('resize', this.follow, { passive: true });
      this.watch = new view.MutationObserver(() => this.keepDescribed());
      this.watch.observe(this.el, { attributes: true, attributeFilter: ['aria-describedby'] });
      if (isDevMode() && !this.warned && this.el.getAttribute('title')) {
        this.warned = true;
        console.warn('uiTooltip: the trigger also has a title, so the browser shows its own tooltip too. Set title="".', this.el);
      }
    }
    const ref = this.ref;
    ref.setInput('id', this.id);
    ref.setInput('text', this.uiTooltip() ?? '');
    ref.setInput('shortcut', this.uiTooltipShortcut());
    ref.setInput('extraClass', this.uiTooltipClass());
    ref.changeDetectorRef.detectChanges();
    const panel = ref.location.nativeElement as HTMLElement;
    const enter = fresh && !instant;
    if (enter) panel.setAttribute('data-enter', '');
    if (panel.showPopover && !panel.matches(':popover-open')) panel.showPopover();
    this.place();
    if (enter) {
      void panel.offsetWidth;
      panel.removeAttribute('data-enter');
    }
    this.describe();
  }

  private place() {
    const ref = this.ref;
    if (!ref) return;
    const panel = ref.location.nativeElement as HTMLElement;
    const root = this.doc.documentElement;
    panel.style.left = panel.style.top = '0px';
    const spot = placeTooltip(
      this.el.getBoundingClientRect(),
      { width: panel.offsetWidth, height: panel.offsetHeight },
      { width: root.clientWidth, height: root.clientHeight },
      this.uiTooltipSide(),
      this.uiTooltipAlign(),
      this.uiTooltipOffset(),
      this.doc.defaultView!.getComputedStyle(this.el).direction === 'rtl',
    );
    panel.style.left = `${spot.x}px`;
    panel.style.top = `${spot.y}px`;
    ref.setInput('side', spot.side);
    ref.changeDetectorRef.detectChanges();
  }

  /** Points the trigger at what the tooltip adds: nothing when it repeats the name, only the shortcut when that is all that is new. */
  private describe() {
    const flat = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
    const labelledBy = this.el.getAttribute('aria-labelledby');
    const name = labelledBy
      ? labelledBy.split(/\s+/).map((id) => this.doc.getElementById(id)?.textContent ?? '').join(' ')
      : (this.el.getAttribute('aria-label') ?? this.el.textContent);
    const same = flat(name) === flat(this.uiTooltip());
    const target = !same ? this.id : this.uiTooltipShortcut() ? `${this.id}-keys` : '';
    if (target === this.described) return;
    this.undescribe();
    if (target) {
      const ids = (this.el.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
      this.el.setAttribute('aria-describedby', [...ids, target].join(' '));
    }
    this.described = target;
  }

  private keepDescribed() {
    const ids = (this.el.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
    if (this.described && !ids.includes(this.described)) this.el.setAttribute('aria-describedby', [...ids, this.described].join(' '));
  }

  private undescribe() {
    if (!this.described) return;
    const ids = (this.el.getAttribute('aria-describedby') ?? '').split(/\s+/).filter((id) => id && id !== this.described);
    if (ids.length) this.el.setAttribute('aria-describedby', ids.join(' '));
    else this.el.removeAttribute('aria-describedby');
    this.described = '';
  }

  private unmount() {
    if (this.stack.current === this) {
      this.stack.current = null;
      this.stack.closedAt = this.now();
    }
    this.via = null;
    if (!this.ref) return;
    const view = this.doc.defaultView!;
    this.watch?.disconnect();
    this.watch = undefined;
    this.doc.removeEventListener('keydown', this.escape, true);
    view.removeEventListener('scroll', this.follow, { capture: true });
    view.removeEventListener('resize', this.follow);
    view.cancelAnimationFrame(this.frame);
    this.undescribe();
    this.ref.destroy();
    this.ref = undefined;
  }
}
