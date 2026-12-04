// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Popover, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens), which `npx ochreui init` adds once,
 * and overlay.ts (`npx ochreui add overlay`), which places the card, closes it and returns focus.
 *
 * <button uiButton [uiPopoverTrigger]="pop">Share</button>
 * <ui-popover #pop [(open)]="sharing" title="Share the report" description="…"> your form </ui-popover>
 * A small card in the top layer, attached to its trigger. It flips and shortens to stay on screen, follows on
 * scroll, closes on a press outside, Escape or Tab, and gives focus back to the trigger.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-popover-bg        fill (default: the overlay surface, a step lighter in dark mode)
 *   --ui-popover-fg        text
 *   --ui-popover-radius    corners (default 12px; Classic 16px)
 *   --ui-popover-padding   inner space (default 14px; Classic 16px)
 *   --ui-popover-shadow    ring and drop shadow
 *   --ui-popover-width     width when the `width` input is not set (default: fits the content)
 *   --ui-popover-drift     how far it glides in from the trigger (default 4px)
 *   --ui-popover-from      starting scale (default 0.96)
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  Directive,
  ElementRef,
  EmbeddedViewRef,
  PLATFORM_ID,
  TemplateRef,
  ViewContainerRef,
  afterRenderEffect,
  booleanAttribute,
  computed,
  contentChild,
  effect,
  inject,
  input,
  isDevMode,
  model,
  numberAttribute,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { OverlayAlign, OverlayDismiss, OverlayRef, OverlaySide, firstFocusable } from './overlay';

export type PopoverSide = OverlaySide;
export type PopoverAlign = OverlayAlign;
export type PopoverDismiss = OverlayDismiss;

const HASPOPUP = ['dialog', 'menu', 'listbox', 'tree', 'grid'];

let nextId = 0;

/** Lazy content: `<ng-template uiPopoverContent>` is created on open and destroyed on close. */
@Directive({ selector: 'ng-template[uiPopoverContent]' })
export class UiPopoverContent {
  readonly template = inject(TemplateRef);
}

/** The card. Write it next to its trigger; it is promoted to the top layer while open. */
@Component({
  selector: 'ui-popover',
  exportAs: 'uiPopover',
  host: {
    popover: 'manual',
    tabindex: '-1',
    '[id]': 'id()',
    '[attr.role]': 'role()',
    '[attr.title]': 'null',
    '[attr.aria-labelledby]': 'title() ? id() + "-title" : (ariaLabelledby() ?? null)',
    '[attr.aria-describedby]': 'describedBy()',
    '[attr.data-unstyled]': 'unstyled() || null',
    '[style.--ui-popover-width]': 'size()',
  },
  template: `
    @if (title() || description()) {
      <div class="head">
        @if (title()) {<p class="title" [id]="id() + '-title'" dir="auto">{{ title() }}</p>}
        @if (description()) {<p class="desc" [id]="id() + '-desc'" dir="auto">{{ description() }}</p>}
      </div>
    }
    <div class="body" [id]="id() + '-body'"><ng-content /><ng-container #slot /></div>
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_d: var(--ui-popover-drift, 4px);
      position: fixed;
      inset: auto;
      z-index: var(--ui-z-popover);
      box-sizing: border-box;
      inline-size: var(--ui-popover-width, max-content);
      max-inline-size: calc(100vw - 16px);
      max-block-size: calc(100dvh - 16px);
      margin: 0;
      padding: var(--ui-popover-padding, calc(var(--ui-space-3) + 2px + 2px * var(--_t)));
      overflow: auto;
      overscroll-behavior: contain;
      border: 1px solid transparent;
      border-radius: var(--ui-popover-radius, calc(var(--ui-radius-lg) + 4px * var(--_t)));
      outline: none;
      background: var(--ui-popover-bg, var(--ui-bg-overlay));
      box-shadow: var(--ui-popover-shadow, var(--ui-shadow-md));
      color: var(--ui-popover-fg, var(--ui-text));
      font: calc(var(--ui-text-base) + 0.5px * var(--_t)) / var(--ui-leading-base) var(--ui-font-sans);
      text-align: start;
      transition: var(--ui-duration-3) var(--ui-ease-out);
      transition-property: opacity, scale, translate;
    }
    :host(:not([data-open])) { display: none !important; }
    :host([data-side='top']) { --_y: var(--_d); }
    :host([data-side='bottom']) { --_y: calc(var(--_d) * -1); }
    :host([data-side='left']) { --_x: var(--_d); }
    :host([data-side='right']) { --_x: calc(var(--_d) * -1); }
    :host([data-enter]) { opacity: 0; scale: var(--ui-popover-from, 0.96); translate: var(--_x, 0) var(--_y, 0); transition: none; }
    :host([data-unstyled]) { padding: 0; border-radius: 0; background: none; box-shadow: none; color: inherit; font: inherit; }
    .head { display: grid; gap: var(--ui-space-0-5); margin-block-end: calc(var(--ui-space-3) + 2px * var(--_t)); }
    p { margin: 0; overflow-wrap: anywhere; }
    .title { font-weight: var(--ui-weight-medium); }
    .desc { color: var(--ui-text-muted); font-size: calc(var(--ui-text-sm) + 0.5px * var(--_t)); line-height: calc(var(--ui-leading-xs) + 1px * var(--_t)); }
    .body { display: contents; }
    @media (pointer: coarse) {
      .desc { font-size: var(--ui-text-base); line-height: var(--ui-leading-sm); }
    }
  `,
})
export class UiPopover {
  /** Shows it. Bind `[(open)]`: it turns false by itself on a press outside, Escape or Tab out. */
  readonly open = model(false);
  /** Preferred side. It flips when the other side has more room. */
  readonly side = input<PopoverSide>('bottom');
  /** Which edges line up. Start is the left edge, or the right one in right-to-left pages. Switches when it would stick out. */
  readonly align = input<PopoverAlign>('start');
  /** Gap to the anchor, in px. */
  readonly offset = input(6, { transform: numberAttribute });
  /** What it attaches to. Default: its `uiPopoverTrigger`, else its parent element. */
  readonly anchor = input<HTMLElement | ElementRef<HTMLElement> | null>(null);
  /** Heading at the top, and the accessible name. */
  readonly title = input<string>();
  /** A quiet line under the title, read as the description. */
  readonly description = input<string>();
  /** Card width: a number of px or any CSS length. Default: fits the content, never wider than the window. */
  readonly width = input<number | string>();
  /** Moves focus inside on open: `[autofocus]`, the first control, or the card. Never when open from the first render. */
  readonly focusOnOpen = input(true, { transform: booleanAttribute });
  /** Placement, motion and closing only, with no card look: your class draws it. */
  readonly unstyled = input(false, { transform: booleanAttribute });
  /** `dialog` by default; menus pass `menu`, selects `listbox`. */
  readonly role = input('dialog');
  readonly id = input(`ui-popover-${nextId++}`);
  /** Your own label element, used when there is no title. */
  readonly ariaLabelledby = input<string>(undefined, { alias: 'aria-labelledby' });
  /** Your own descriptions, kept alongside the description. */
  readonly ariaDescribedby = input<string>(undefined, { alias: 'aria-describedby' });
  /** Why it closed by itself, just before `open` turns false. */
  readonly dismissed = output<PopoverDismiss>();

  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly lazy = contentChild(UiPopoverContent);
  private readonly slot = viewChild.required('slot', { read: ViewContainerRef });
  private readonly triggerEl = signal<HTMLElement | null>(null);
  private readonly plain = signal(false);
  protected readonly size = computed(() => {
    const w = this.width();
    return typeof w === 'number' ? `${w}px` : w || null;
  });
  protected readonly describedBy = computed(
    () =>
      [this.ariaDescribedby(), this.description() ? `${this.id()}-desc` : this.plain() && !this.title() ? `${this.id()}-body` : '']
        .filter(Boolean)
        .join(' ') || null,
  );

  private readonly overlay = isPlatformBrowser(inject(PLATFORM_ID))
    ? new OverlayRef(this.el, inject(DOCUMENT), {
        anchor: () => this.anchorEl(),
        trigger: () => this.triggerEl(),
        side: () => this.side(),
        align: () => this.align(),
        offset: () => this.offset(),
        dismiss: (reason) => this.dismiss(reason),
      })
    : null;
  private view?: EmbeddedViewRef<unknown>;
  private reason?: PopoverDismiss;
  private first = true;
  private warned = false;

  constructor() {
    afterRenderEffect(() => {
      const on = this.open();
      untracked(() => this.sync(on));
    });
    afterRenderEffect(() => {
      this.side();
      this.align();
      this.offset();
      this.size();
      untracked(() => this.overlay?.place());
    });
    inject(DestroyRef).onDestroy(() => this.overlay?.hide(false));
  }

  show() {
    this.open.set(true);
  }

  /** Closes it; focus goes back to the trigger if it was inside. */
  hide() {
    this.open.set(false);
  }

  toggle() {
    if (this.open()) this.dismiss('trigger');
    else this.open.set(true);
  }

  /** Places it again, after a change of size the popover cannot see. */
  reposition() {
    this.overlay?.place();
  }

  /** Called by `uiPopoverTrigger`. */
  registerTrigger(el: HTMLElement | null) {
    this.triggerEl.set(el);
  }

  private anchorEl() {
    const a = this.anchor();
    return (a instanceof ElementRef ? a.nativeElement : a) ?? this.triggerEl() ?? this.el.parentElement;
  }

  private dismiss(reason: PopoverDismiss) {
    if (!this.open()) return;
    this.reason = reason;
    this.dismissed.emit(reason);
    this.open.set(false);
  }

  private sync(on: boolean) {
    const focus = !this.first && this.focusOnOpen();
    this.first = false;
    if (!this.overlay) return;
    if (!on) {
      const reason = this.reason;
      this.reason = undefined;
      this.overlay.hide(reason !== 'outside' && reason !== 'focus-out');
      this.view?.destroy();
      this.view = undefined;
      return;
    }
    const lazy = this.lazy();
    if (lazy && !this.view) {
      this.view = this.slot().createEmbeddedView(lazy.template);
      this.view.detectChanges();
    }
    this.plain.set(!firstFocusable(this.el));
    this.overlay.show(focus);
    if (isDevMode() && !this.warned && !this.title() && !this.el.hasAttribute('aria-label') && !this.el.hasAttribute('aria-labelledby')) {
      this.warned = true;
      console.warn('ui-popover: give it a title, an aria-label or an aria-labelledby.', this.el);
    }
  }
}

/** Put it on the button that opens the popover: `[uiPopoverTrigger]="pop"`. It toggles it and sets the ARIA. */
@Directive({
  selector: '[uiPopoverTrigger]',
  host: {
    '[attr.aria-haspopup]': 'popup()',
    '[attr.aria-expanded]': 'uiPopoverTrigger().open()',
    '[attr.aria-controls]': 'uiPopoverTrigger().open() ? uiPopoverTrigger().id() : null',
    '(click)': 'uiPopoverTrigger().toggle()',
  },
})
export class UiPopoverTrigger {
  readonly uiPopoverTrigger = input.required<UiPopover>();
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly popup = computed(() => {
    const role = this.uiPopoverTrigger().role();
    return HASPOPUP.includes(role) ? role : 'dialog';
  });

  constructor() {
    effect((onCleanup) => {
      const popover = this.uiPopoverTrigger();
      popover.registerTrigger(this.el);
      onCleanup(() => popover.registerTrigger(null));
    });
  }
}
