// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Context Menu, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens and the .ui-menu-* row classes), which `npx ochreui init` adds once,
 * and dropdown-menu.ts (`npx ochreui add dropdown-menu`, which brings overlay.ts), which draws the menu itself.
 *
 * <ul [uiContextMenu]="fileMenu">…rows…</ul>
 * <ng-template #fileMenu let-target>
 *   <ui-menu aria-label="File actions">
 *     @if (fileOf(target); as file) {
 *       <button uiMenuItem shortcut="⌘O" keys="Meta+O" (selected)="open(file)"><svg uiMenuIcon …/>Open</button>
 *       <button uiMenuItem danger (selected)="remove(file)">Delete file</button>
 *     }
 *   </ui-menu>
 * </ng-template>
 * Right-click, a long press on touch, Shift+F10 or the Menu key opens it at the pointer or the focused element.
 * The template gets the element it opened on; with no rows for it, the browser's own menu shows.
 * The menu and its rows are Dropdown Menu's, re-exported here, so both work side by side in one app.
 */
import {
  DOCUMENT,
  DestroyRef,
  Directive,
  ElementRef,
  EmbeddedViewRef,
  Injector,
  PLATFORM_ID,
  TemplateRef,
  ViewContainerRef,
  booleanAttribute,
  effect,
  inject,
  input,
  model,
  numberAttribute,
  output,
  untracked,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { MENU_HOST, MenuFocus, MenuHost, UiMenu } from './dropdown-menu';

export {
  UiMenu,
  UiMenuGroup,
  UiMenuIcon,
  UiMenuItem,
  UiMenuItemCheckbox,
  UiMenuItemRadio,
  UiMenuLabel,
  UiMenuSeparator,
  MenuItem,
} from './dropdown-menu';
export type { MenuAlign, MenuCloseReason, MenuFocus, MenuLabels, MenuSide } from './dropdown-menu';

export interface ContextMenuLabels {
  /** The menu's name when it has no title or aria-label. */
  menu: string;
}

/** What the menu template gets: `let-target` is the element it opened on. */
export interface ContextMenuContext {
  $implicit: Element;
  close: () => void;
}

/** `open` with the element it is about: the right-clicked one, the focused one, or null when it closes. */
export interface ContextMenuToggle {
  open: boolean;
  target: Element | null;
}

const MENU_LABELS: ContextMenuLabels = { menu: 'Actions' };
const SLOP = 10;
const FIELD = 'input, textarea, select, [contenteditable]:not([contenteditable=false])';

/**
 * Put it on the area the menu is about (a list, a table wrapper, a canvas): `[uiContextMenu]="tpl"`.
 * The template holds one `<ui-menu>` (and its submenus); it is rendered right after the area, for the element under the pointer.
 */
@Directive({
  selector: '[uiContextMenu]',
  exportAs: 'uiContextMenu',
  host: {
    '(contextmenu)': 'contextMenu($event)',
    '(keydown)': 'key($event)',
    '(pointerdown)': 'press($event)',
    '(pointermove)': 'drift($event)',
    '(pointerup)': 'release()',
    '(pointercancel)': 'release()',
  },
})
export class UiContextMenu {
  /** The menu: an `<ng-template let-target>` holding a `<ui-menu>`. With no rows for a target, the browser's menu shows. */
  readonly uiContextMenu = input.required<TemplateRef<ContextMenuContext>>();
  /** Never opens, so the browser's own menu shows. */
  readonly disabled = input(false, { alias: 'uiContextMenuDisabled', transform: booleanAttribute });
  /** How long a touch has to rest before the menu opens, in ms. */
  readonly longPress = input(500, { transform: numberAttribute });
  /** Every spoken string. Pass only the ones you change. */
  readonly labels = input<Partial<ContextMenuLabels>>({});
  /** Whether it is open. Setting it to true opens it at the area itself. */
  readonly open = model(false);
  /** On every open, with the element it is about, and on close. */
  readonly toggled = output<ContextMenuToggle>();

  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly vcr = inject(ViewContainerRef);
  private readonly doc = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly menus: UiMenu[] = [];
  private readonly injector = Injector.create({
    parent: inject(Injector),
    providers: [
      {
        provide: MENU_HOST,
        useValue: {
          label: () => ({ ...MENU_LABELS, ...this.labels() }).menu,
          register: (m: UiMenu) => {
            this.menus.push(m);
            return () => this.menus.splice(this.menus.indexOf(m), 1);
          },
          closed: (m: UiMenu) => this.closed(m),
        } satisfies MenuHost,
      },
    ],
  });
  private view: EmbeddedViewRef<ContextMenuContext> | null = null;
  private root: UiMenu | null = null;
  private target: Element | null = null;
  private origin: Element | null = null;
  private spot = { top: 0, left: 0 };
  private touch: { x: number; y: number; id: number; target: Element } | null = null;
  private timer?: ReturnType<typeof setTimeout>;
  private pressed = 0;

  constructor() {
    effect(() => {
      const on = this.open();
      untracked(() => {
        if (on && !this.root) this.openOn(this.el, 'menu');
        else if (!on && this.root) this.close();
      });
    });
    inject(DestroyRef).onDestroy(() => {
      this.release();
      this.dispose();
    });
  }

  /**
   * Opens the menu with its corner at a point of the viewport, built for `target`. Focus goes to the menu (`menu`),
   * its first row (`first`) or stays put (`none`). Returns false when the template has no rows for that target.
   */
  openAt(x: number, y: number, target: Element = this.el, how: MenuFocus = 'menu'): boolean {
    if (!this.browser || this.disabled()) return false;
    const was = this.root;
    const active = this.doc.activeElement;
    if (!was?.holds(active)) this.origin = active;
    else if (this.origin?.isConnected) (this.origin as HTMLElement).focus?.({ preventScroll: true });
    this.dispose();
    const view = this.vcr.createEmbeddedView(this.uiContextMenu(), { $implicit: target, close: () => this.close() }, { injector: this.injector });
    view.detectChanges();
    const root = this.menus.find((m) => !this.menus.some((o) => o !== m && o.items().some((i) => i.submenu() === m)));
    this.view = view;
    if (!root?.el.querySelector('.ui-menu-item')) {
      this.dispose();
      if (was) this.settle(false);
      return false;
    }
    this.root = root;
    this.target = target;
    const r = this.el.getBoundingClientRect();
    this.spot = { top: r.top, left: r.left };
    root.openAt(x, y, how);
    this.listen(true);
    this.open.set(true);
    this.toggled.emit({ open: true, target });
    return true;
  }

  /** Closes it; focus goes back to where it was if it was inside the menu. */
  close() {
    if (this.root?.open()) this.root.close('trigger');
    else this.dispose();
  }

  /** Opens it at an element: its start + 12px, halfway down. */
  private openOn(at: Element, how: MenuFocus) {
    const r = at.getBoundingClientRect();
    const rtl = this.doc.defaultView?.getComputedStyle(at).direction === 'rtl';
    return this.openAt(rtl ? r.right - 12 : r.left + 12, r.top + r.height / 2, at, how);
  }

  protected contextMenu(e: MouseEvent) {
    clearTimeout(this.timer);
    if (Date.now() - this.pressed < 800) {
      e.preventDefault();
      return;
    }
    const t = e.target as Element;
    if (e.defaultPrevented || this.disabled() || t.closest?.(FIELD)) return;
    if (this.openAt(e.clientX, e.clientY, t)) e.preventDefault();
  }

  protected key(e: KeyboardEvent) {
    if (!(e.key === 'F10' ? e.shiftKey : e.key === 'ContextMenu') || e.defaultPrevented || this.disabled()) return;
    const t = e.target as Element;
    if (t.closest?.(FIELD)) return;
    if (this.openOn(t, 'first')) e.preventDefault();
  }

  protected press(e: PointerEvent) {
    this.release();
    if (e.pointerType !== 'touch' || !e.isPrimary || this.disabled() || (e.target as Element).closest?.(FIELD)) return;
    this.touch = { x: e.clientX, y: e.clientY, id: e.pointerId, target: e.target as Element };
    this.el.style.setProperty('-webkit-touch-callout', 'none');
    this.el.style.userSelect = 'none';
    this.timer = setTimeout(() => {
      const t = this.touch;
      this.release();
      if (!t || !this.openAt(t.x, t.y, t.target)) return;
      this.pressed = Date.now();
      this.el.addEventListener('click', this.swallow, { capture: true, once: true });
      setTimeout(() => this.el.removeEventListener('click', this.swallow, { capture: true }), 800);
    }, this.longPress());
  }

  protected drift(e: PointerEvent) {
    const t = this.touch;
    if (t && e.pointerId === t.id && Math.hypot(e.clientX - t.x, e.clientY - t.y) > SLOP) this.release();
  }

  protected release() {
    clearTimeout(this.timer);
    if (!this.touch) return;
    this.touch = null;
    this.el.style.removeProperty('-webkit-touch-callout');
    this.el.style.userSelect = '';
  }

  private readonly swallow = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
  };

  private readonly dismiss = (e: Event) => {
    if (e.type === 'blur' && e.target instanceof Node) return;
    if (e.type === 'contextmenu' && e.target instanceof Node && (this.el.contains(e.target) || this.root?.holds(e.target))) return;
    if (e.type === 'scroll') {
      if (e.target instanceof Node && this.root?.holds(e.target)) return;
      const r = this.el.getBoundingClientRect();
      if (r.top === this.spot.top && r.left === this.spot.left) return;
    }
    this.root?.close('outside', true);
  };

  private listen(on: boolean) {
    const win = this.doc.defaultView;
    if (!win) return;
    const opts = { capture: true, passive: true };
    for (const type of ['scroll', 'resize', 'blur', 'contextmenu']) {
      if (on) win.addEventListener(type, this.dismiss, opts);
      else win.removeEventListener(type, this.dismiss, opts);
    }
  }

  private closed(menu: UiMenu) {
    if (menu !== this.root) return;
    this.settle(true);
  }

  /** Back to closed: tell the app, then drop the rendered menu once the close has run. */
  private settle(later: boolean) {
    const target = this.target;
    this.root = null;
    this.target = null;
    this.listen(false);
    this.open.set(false);
    this.toggled.emit({ open: false, target });
    if (later) queueMicrotask(() => !this.root && this.dispose());
  }

  private dispose() {
    this.listen(false);
    this.root = null;
    this.view?.destroy();
    this.view = null;
  }
}
