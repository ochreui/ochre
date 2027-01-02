// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Dropdown Menu, from Ochre (https://ochreui.dev).
 * Needs ochre.css (`npx ochreui init`) and overlay.ts (`npx ochreui add overlay`).
 *
 * <button uiButton [uiMenuTrigger]="actions">Actions</button>
 * <ui-menu #actions align="end">
 *   <button uiMenuItem shortcut="⌘D" keys="Meta+D" (selected)="duplicate()"><svg uiMenuIcon …/>Duplicate</button>
 *   <button uiMenuItem [uiSubmenu]="folders">Move to</button>
 *   <ui-menu-separator />
 *   <button uiMenuItem danger (selected)="remove()">Delete</button>
 * </ui-menu>
 * A desktop-style menu whose rows are your own buttons and links, with checkbox, radio and submenu rows.
 * While open, the panel carries --ui-menu-trigger-w, its trigger's width.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-menu-bg          panel fill (default: the overlay surface, a step lighter in dark mode)
 *   --ui-menu-shadow      ring and drop shadow
 *   --ui-menu-radius      panel corners (default 12px; Classic 14px); rows follow it
 *   --ui-menu-pad         space around the rows (default 4px; Classic 5px)
 *   --ui-menu-min-width   narrowest the panel gets (default 168px; Classic 180px)
 *   --ui-menu-max-width   widest the panel gets (default 320px)
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  Directive,
  ElementRef,
  InjectionToken,
  PLATFORM_ID,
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
  numberAttribute,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { OverlayRef, placeOverlay } from './overlay';

export type MenuSide = 'bottom' | 'top';
export type MenuAlign = 'start' | 'end';
/** Why a menu closed: a row was picked, Escape (or ← in a submenu), a press outside, focus left, Tab, or its trigger. */
export type MenuCloseReason = 'select' | 'escape' | 'outside' | 'focus-out' | 'tab' | 'trigger';
/** Where focus goes on open: the checked row or the first, the last row, the menu itself, or nowhere. */
export type MenuFocus = 'first' | 'last' | 'menu' | 'none';

export interface MenuLabels {
  /** Shown when the menu has no rows. */
  empty: string;
}

const LABELS: MenuLabels = { empty: 'Nothing here yet' };
const TYPEAHEAD_MS = 700;

let nextId = 0;

/** What a menu rendered by another directive talks to, such as `[uiContextMenu]` (context-menu.ts). */
export interface MenuHost {
  /** The menu's name when it has no title or aria-label. */
  label(): string;
  register(menu: UiMenu): () => void;
  closed(menu: UiMenu): void;
}

export const MENU_HOST = new InjectionToken<MenuHost>('ui-menu-host');

/** A set of radio rows with one value: `<ui-menu-group [(value)]="sort" label="Sort by">`. Also takes forms. */
@Component({
  selector: 'ui-menu-group',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => UiMenuGroup), multi: true }],
  host: { role: 'group', class: 'ui-menu-group', '[attr.aria-label]': 'label() || null' },
  template: `@if (label()) {<span class="ui-menu-label" aria-hidden="true">{{ label() }}</span>}<ng-content />`,
})
export class UiMenuGroup<T = unknown> implements ControlValueAccessor {
  /** The picked radio row's value. Bind `[(value)]`, `[formField]`, `formControlName` or `ngModel`. */
  readonly value = model<T>(undefined as T);
  /** A small heading above the rows, and the group's accessible name. */
  readonly label = input<string>();
  readonly disabled = input(false, { transform: booleanAttribute });
  private readonly formOff = signal(false);
  readonly off = computed(() => this.disabled() || this.formOff());
  private onChange: (v: unknown) => void = () => {};
  private onTouched: () => void = () => {};

  pick(v: unknown) {
    this.value.set(v as T);
    this.onChange(v);
    this.onTouched();
  }

  writeValue(v: unknown) {
    this.value.set(v as T);
  }
  registerOnChange(fn: (v: unknown) => void) {
    this.onChange = fn;
  }
  registerOnTouched(fn: () => void) {
    this.onTouched = fn;
  }
  setDisabledState(off: boolean) {
    this.formOff.set(off);
  }
}

/** Marks the 16px icon at the start of a row: `<svg uiMenuIcon>`. Hidden from screen readers. */
@Directive({ selector: '[uiMenuIcon]', host: { class: 'ui-menu-icon', 'aria-hidden': 'true', focusable: 'false' } })
export class UiMenuIcon {}

/** A hairline between groups of rows. */
@Component({ selector: 'ui-menu-separator', host: { role: 'separator', class: 'ui-menu-sep' }, template: '' })
export class UiMenuSeparator {}

/** A small grey heading between rows. It is visual only: name a set of rows with `<ui-menu-group label>`. */
@Component({ selector: 'ui-menu-label', host: { class: 'ui-menu-label', 'aria-hidden': 'true' }, template: '<ng-content />' })
export class UiMenuLabel {}

const ROW = `
  <ng-content select="[uiMenuIcon]" />
  <span class="ui-menu-text">
    <span class="ui-menu-name"><ng-content /></span>
    @if (description()) {<span class="ui-menu-desc" aria-hidden="true" [id]="descId">{{ description() }}</span>}
  </span>
  @if (shortcut()) {<kbd class="ui-menu-kbd" aria-hidden="true" dir="ltr">{{ shortcut() }}</kbd>}
  @if (submenu()) {
    <svg class="ui-menu-mark ui-menu-chevron" viewBox="0 0 14 14" aria-hidden="true"><path d="M5.5 3.5 9 7l-3.5 3.5" /></svg>
  } @else if (on() !== null) {
    <svg class="ui-menu-mark" viewBox="0 0 14 14" aria-hidden="true">@if (on()) {<path class="ui-draw" pathLength="1" d="M3 7.4 5.7 10 11 4" />}</svg>
  }
`;

/** What every row shares. Use UiMenuItem, UiMenuItemCheckbox or UiMenuItemRadio. */
@Directive({
  host: {
    class: 'ui-menu-item',
    tabindex: '-1',
    '[attr.type]': 'button ? "button" : null',
    '[attr.aria-disabled]': 'off() || null',
    '[attr.aria-checked]': 'on()',
    '[attr.aria-keyshortcuts]': 'keys() || null',
    '[attr.aria-describedby]': 'description() ? descId : null',
    '[attr.aria-haspopup]': 'submenu() ? "menu" : null',
    '[attr.aria-expanded]': 'submenu() ? expanded() : null',
    '[attr.aria-controls]': 'expanded() ? submenu()!.listId() : null',
    '[attr.data-danger]': 'danger() || null',
    '[attr.data-active]': 'menu.active() === this || expanded() || null',
    '[attr.data-quiet]': 'quiet() || null',
    '(click)': 'clicked($event)',
    '(pointermove)': 'moved($event)',
    '(pointerenter)': 'measure()',
    '(focus)': 'focused()',
  },
})
export abstract class MenuItem {
  /** Faint, skipped by the arrow keys and typeahead, and it does nothing when clicked. */
  readonly disabled = input(false, { transform: booleanAttribute });
  /** Red label and icon, for actions that destroy something. */
  readonly danger = input(false, { transform: booleanAttribute });
  /** The menu stays open after this row is picked. */
  readonly keepOpen = input(false, { transform: booleanAttribute });
  /** Shown at the end of the row, such as "⌘D". Display only: wire the keys yourself. */
  readonly shortcut = input<string>();
  /** The same keys for screen readers, as `aria-keyshortcuts`, such as "Meta+D". */
  readonly keys = input<string>();
  /** What typeahead matches. Default: the row's text. */
  readonly textValue = input<string>();
  /** A quiet second line under the label, read as the row's description. */
  readonly description = input<string>();
  /** Opens this menu beside the row on hover, →, Enter or Space. */
  readonly submenu = input<UiMenu | undefined>(undefined, { alias: 'uiSubmenu' });
  /** After the row is clicked or picked with Enter or Space (not for submenu rows). */
  readonly selected = output<void>();

  readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  readonly menu = inject<UiMenu>(forwardRef(() => UiMenu));
  protected readonly group = inject(UiMenuGroup, { optional: true });
  protected readonly button = this.el.localName === 'button';
  protected readonly formOff = signal(false);
  /** Just unticked: the label is back at rest until the pointer moves or focus comes back. */
  protected readonly quiet = signal(false);
  readonly descId = `ui-menu-desc-${nextId++}`;
  /** `true` or `false` on checkbox and radio rows, `null` on plain ones. */
  readonly on = computed<boolean | null>(() => this.state());
  readonly off = computed(() => this.disabled() || this.formOff() || !!this.group?.off());
  readonly expanded = computed(() => {
    const sub = this.submenu();
    return !!sub && sub.open() && sub.owner() === this;
  });

  protected state(): boolean | null {
    return null;
  }

  protected toggle() {}

  /** The row's own text, without its description or shortcut. */
  label() {
    return this.el.querySelector('.ui-menu-name')?.textContent?.trim() ?? '';
  }

  skipped() {
    return this.off() || (this.el as HTMLButtonElement).disabled === true;
  }

  protected clicked(e: MouseEvent) {
    if (this.skipped()) {
      e.preventDefault();
      return;
    }
    const sub = this.submenu();
    if (sub) {
      e.preventDefault();
      sub.openFrom(this, e.detail === 0 ? 'first' : 'none');
      return;
    }
    this.toggle();
    this.quiet.set(this.on() === false);
    this.selected.emit();
    if (!this.keepOpen()) this.menu.closeAll('select');
  }

  protected moved(e: PointerEvent) {
    this.quiet.set(false);
    if (this.menu.fade()) return;
    this.menu.hover(this, e);
  }

  protected focused() {
    this.quiet.set(false);
    this.menu.active.set(this);
  }

  protected measure() {
    const name = this.el.querySelector<HTMLElement>('.ui-menu-name');
    if (!name) return;
    if (name.scrollWidth > name.clientWidth) name.title = name.textContent?.trim() ?? '';
    else name.removeAttribute('title');
  }
}

/** An action row: `<button uiMenuItem>` or `<a uiMenuItem routerLink>`. */
@Component({
  selector: 'button[uiMenuItem], a[uiMenuItem]',
  providers: [{ provide: MenuItem, useExisting: forwardRef(() => UiMenuItem) }],
  host: { role: 'menuitem' },
  template: ROW,
})
export class UiMenuItem extends MenuItem {}

/** An on/off row with a check at the end: `<button uiMenuItemCheckbox [(checked)]="on" keepOpen>`. Also takes forms. */
@Component({
  selector: 'button[uiMenuItemCheckbox]',
  providers: [
    { provide: MenuItem, useExisting: forwardRef(() => UiMenuItemCheckbox) },
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => UiMenuItemCheckbox), multi: true },
  ],
  host: { role: 'menuitemcheckbox' },
  template: ROW,
})
export class UiMenuItemCheckbox extends MenuItem implements ControlValueAccessor {
  /** Bind `[(checked)]`, `[formField]`, `formControlName` or `ngModel`. */
  readonly checked = model(false);
  private onChange: (v: boolean) => void = () => {};
  private onTouched: () => void = () => {};

  protected override state() {
    return this.checked();
  }

  protected override toggle() {
    const v = !this.checked();
    this.checked.set(v);
    this.onChange(v);
    this.onTouched();
  }

  writeValue(v: unknown) {
    this.checked.set(!!v);
  }
  registerOnChange(fn: (v: boolean) => void) {
    this.onChange = fn;
  }
  registerOnTouched(fn: () => void) {
    this.onTouched = fn;
  }
  setDisabledState(off: boolean) {
    this.formOff.set(off);
  }
}

/** One choice of a `<ui-menu-group>`: `<button uiMenuItemRadio [value]="'name'">Name</button>`. */
@Component({
  selector: 'button[uiMenuItemRadio]',
  providers: [{ provide: MenuItem, useExisting: forwardRef(() => UiMenuItemRadio) }],
  host: { role: 'menuitemradio' },
  template: ROW,
})
export class UiMenuItemRadio extends MenuItem {
  readonly value = input.required<unknown>();

  protected override state() {
    return !!this.group && Object.is(this.group.value(), this.value());
  }

  protected override toggle() {
    this.group?.pick(this.value());
  }
}

/** The panel. Write it right after its trigger; it is promoted to the top layer while open. */
@Component({
  selector: 'ui-menu',
  exportAs: 'uiMenu',
  host: {
    // `title` is an input: keep a static title="…" from becoming a native tooltip.
    '[attr.title]': 'null',
    popover: 'manual',
    '[id]': 'id()',
    '[attr.data-sub]': 'owner() ? "" : null',
    '[attr.data-fade]': 'fade() ? "" : null',
    '[style.--_w]': 'size()',
    '(pointerenter)': 'owner()?.menu?.hold()',
    '(contextmenu)': 'host ? $event.preventDefault() : undefined',
  },
  template: `
    @if (title()) {<span class="ui-menu-label" aria-hidden="true" [id]="id() + '-title'">{{ title() }}</span>}
    <ng-content select="[uiMenuHeader]" />
    <div #list class="list" role="menu" tabindex="-1" aria-orientation="vertical" [id]="listId()"
      [attr.aria-labelledby]="labelledBy()" [attr.aria-label]="name()"
      (keydown)="key($event)" (pointerleave)="leave()" (focus)="active.set(null)">
      <span #hl class="ui-menu-hl" aria-hidden="true" [attr.data-danger]="active()?.danger() || null"></span>
      <ng-content />
      @if (!items().length) {<span class="empty" role="menuitem" aria-disabled="true">{{ l().empty }}</span>}
    </div>
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_p: var(--ui-menu-pad, calc(var(--ui-space-1) + 1px * var(--_t)));
      --_d: var(--ui-space-1);
      --_y: 0;
      position: fixed;
      inset: auto;
      z-index: var(--ui-z-popover);
      box-sizing: border-box;
      flex-direction: column;
      inline-size: var(--_w, max-content);
      min-inline-size: min(var(--ui-menu-min-width, calc(168px + 12px * var(--_t))), calc(100vw - 16px));
      max-inline-size: min(var(--ui-menu-max-width, 320px), calc(100vw - 16px));
      max-block-size: calc(100dvh - 16px);
      margin: 0;
      padding: var(--_p);
      overflow: hidden;
      border: 0;
      outline: 1px solid transparent;
      border-radius: var(--ui-menu-radius, calc(var(--ui-radius-lg) + 2px * var(--_t)));
      background: var(--ui-menu-bg, var(--ui-bg-overlay));
      box-shadow: var(--ui-menu-shadow,
        0 0 0 calc(0.5px + 0.5px * var(--_t)) color-mix(in srgb, var(--ui-text) calc(15% - 6% * var(--_t)), transparent),
        0 calc(12px + 6px * var(--_t)) calc(32px + 8px * var(--_t)) calc(-8px - 4px * var(--_t)) color-mix(in srgb, var(--ui-bg-scrim) 45%, transparent),
        0 4px 12px -4px color-mix(in srgb, var(--ui-bg-scrim) calc(20% * var(--_t)), transparent));
      color: var(--ui-text);
      font: var(--ui-text-base) / var(--ui-leading-base) var(--ui-font-sans);
      text-align: start;
      transition: calc(220ms * var(--ui-motion-scale)) var(--ui-ease-out);
      transition-property: opacity, scale, translate;
    }
    :host([data-open]) { display: flex; }
    :host(:not([data-open])) { display: none !important; }
    :host([data-side='top']) { --_y: var(--_d); }
    :host([data-side='bottom']) { --_y: calc(var(--_d) * -1); }
    :host([data-sub]) { --_y: 0px; margin-block-start: calc(var(--_p) * -1); transition-duration: calc(160ms * var(--ui-motion-scale)); }
    :host([data-enter]) { opacity: 0; scale: 0.96; translate: 0 var(--_y); transition: none; }
    :host([data-sub][data-enter]) { scale: 0.98; }
    :host([data-sub]:not([data-side='left'], [data-side='right'])) { margin-inline-start: var(--ui-space-2); }
    .list {
      position: relative;
      display: grid;
      gap: 1px;
      min-block-size: 0;
      overflow-y: auto;
      overscroll-behavior: contain;
      scrollbar-width: thin;
      outline: none;
    }
    .empty { padding: var(--ui-space-1-5) var(--ui-space-2-5); color: var(--ui-text-muted); }
    :host([data-fade]) ::ng-deep .ui-menu-item { transition-property: color, background-color; }
    :host([data-fade]) ::ng-deep .ui-menu-item[data-active] { background: rgb(from var(--ui-text) r g b / calc(0.036 + 0.011 * var(--_t) + (0.024 - 0.011 * var(--_t)) * r / 255)); }
    @media (hover: hover) { :host([data-fade]) ::ng-deep .ui-menu-item:hover:not(:disabled, [aria-disabled='true']) { background: rgb(from var(--ui-text) r g b / calc(0.036 + 0.011 * var(--_t) + (0.024 - 0.011 * var(--_t)) * r / 255)); } }
    :host([data-fade]) ::ng-deep .ui-menu-item[data-danger][data-active] { background: var(--ui-danger-soft); }
    @media (hover: hover) {
      :host([data-fade]) ::ng-deep .ui-menu-item[data-danger]:hover:not(:disabled, [aria-disabled='true']) { background: var(--ui-danger-soft); }
      :host([data-fade]) ::ng-deep .ui-menu-item:hover:not([data-danger], :disabled, [aria-disabled='true']) { color: var(--ui-text); }
    }
    @media (forced-colors: active) {
      :host([data-fade]) ::ng-deep .ui-menu-item[data-active] { forced-color-adjust: none; background: Highlight; }
    }
  `,
})
export class UiMenu {
  /** Shows it. Bind `[(open)]`, or let the trigger open and close it. */
  readonly open = model(false);
  /** Preferred side. It flips when the other side has more room. */
  readonly side = input<MenuSide>('bottom');
  /** Which edges of menu and trigger line up: start is the left edge, or the right one in right-to-left pages. */
  readonly align = input<MenuAlign>('start');
  /** Gap to the trigger, in px. */
  readonly offset = input(6, { transform: numberAttribute });
  /** A small grey heading above the rows, and the menu's accessible name. */
  readonly title = input<string>();
  /** Panel width: px or any CSS length. Default: fits the rows, 168 to 320px. */
  readonly width = input<number | string>();
  /** Names the menu when there is no title. Default: the trigger's name. */
  readonly ariaLabel = input<string>(undefined, { alias: 'aria-label' });
  /** Every visible and spoken string. Pass only the ones you change. */
  readonly labels = input<Partial<MenuLabels>>({});
  /** Each row fades its own wash in and out, instead of one highlight gliding from row to row. Hover leaves focus where it is; no typeahead. */
  readonly fade = input(false, { transform: booleanAttribute });
  readonly id = input(`ui-menu-${nextId++}`);
  /** Why it closed by itself, just before `open` turns false. */
  readonly closed = output<MenuCloseReason>();

  readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  readonly listId = computed(() => `${this.id()}-list`);
  /** The highlighted row. */
  readonly active = signal<MenuItem | null>(null);
  /** The row that opened it, while it is open as a submenu. */
  readonly owner = signal<MenuItem | null>(null);
  /** Its open submenu. */
  readonly child = signal<UiMenu | null>(null);
  readonly trigger = signal<HTMLElement | null>(null);

  protected readonly l = computed(() => ({ ...LABELS, ...this.labels() }));
  private readonly all = contentChildren(MenuItem, { descendants: true });
  readonly items = computed(() => this.all().filter((i) => i.menu === this));
  private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');
  private readonly hl = viewChild.required<ElementRef<HTMLElement>>('hl');
  private readonly ownerName = signal('');
  protected readonly size = computed(() => {
    const w = this.width();
    return typeof w === 'number' ? `${w}px` : w || null;
  });
  protected readonly labelledBy = computed(() =>
    this.title() ? `${this.id()}-title` : this.ariaLabel() || this.owner() ? null : (this.trigger()?.id ?? null),
  );
  protected readonly name = computed(() =>
    this.title() ? null : this.ariaLabel() || (this.owner() ? this.ownerName() : (this.host?.label() ?? null)),
  );

  protected readonly host = inject(MENU_HOST, { optional: true });

  private readonly doc = inject(DOCUMENT);
  /** The point it opened at, for a context menu. */
  private at: { x: number; y: number } | null = null;
  private live = false;
  private readonly overlay = isPlatformBrowser(inject(PLATFORM_ID))
    ? new OverlayRef(this.el, this.doc, {
        anchor: () => this.owner()?.el ?? this.trigger() ?? (this.at ? null : this.el.parentElement),
        trigger: () => this.owner()?.el ?? this.trigger(),
        side: () => (this.owner() ? (this.below() ? 'bottom' : this.rtl() ? 'left' : 'right') : this.side()),
        align: () => (this.owner() ? 'start' : this.align()),
        offset: () => (this.owner() ? this.gap() : this.offset()),
        dismiss: (reason) => this.close(reason),
      })
    : null;
  private how: MenuFocus = 'menu';
  private by: 'key' | 'pointer' = 'key';
  private hovered: MenuItem | null = null;
  private last?: { x: number; y: number };
  private timer?: ReturnType<typeof setTimeout>;
  private typed = '';
  private typedAt = 0;
  private lit = false;
  private first = true;
  private warned = false;

  constructor() {
    afterRenderEffect(() => {
      const on = this.open();
      untracked(() => this.sync(on));
    });
    afterRenderEffect(() => {
      const item = this.active();
      untracked(() => this.glide(item));
    });
    afterRenderEffect(() => {
      this.side();
      this.align();
      this.offset();
      this.size();
      untracked(() => this.overlay?.place());
    });
    const leave = this.host?.register(this);
    inject(DestroyRef).onDestroy(() => {
      leave?.();
      clearTimeout(this.timer);
      this.overlay?.hide(false);
    });
  }

  /** Opens it with its corner at a point of the viewport, flipping to stay 8px inside. Used by `[uiContextMenu]`. */
  openAt(x: number, y: number, how: MenuFocus = 'menu') {
    this.at = { x, y };
    this.how = how;
    this.first = false;
    this.open.set(true);
    this.sync(true);
  }

  /** Opens it and moves focus: `first` (the checked row, else the first), `last`, `menu` or `none`. Give `trigger` when one menu serves many buttons: it opens against that one. */
  openWith(how: MenuFocus = 'first', trigger?: HTMLElement) {
    if (trigger && trigger !== this.trigger()) {
      this.close('trigger', false);
      this.registerTrigger(trigger);
    }
    this.how = how;
    if (this.open()) return this.focusStart(how);
    this.first = false;
    this.open.set(true);
    this.sync(true);
  }

  toggle(how: MenuFocus = 'first') {
    if (this.open()) this.close('trigger');
    else this.openWith(how);
  }

  /** Closes it and its submenus. Focus goes back to the trigger if it was inside, unless the reason is a press or focus elsewhere. */
  close(reason: MenuCloseReason = 'trigger', restore = reason !== 'outside' && reason !== 'focus-out') {
    if (!this.open()) return;
    this.shut(restore, reason);
    this.closed.emit(reason);
    this.open.set(false);
    if (!this.owner()) this.host?.closed(this);
  }

  /** Closes the whole tree, from the top menu down. */
  closeAll(reason: MenuCloseReason) {
    let top: UiMenu = this;
    for (let o = top.owner(); o; o = top.owner()) top = o.menu;
    top.close(reason);
  }

  /** Called by a row with `[uiSubmenu]`. */
  openFrom(item: MenuItem, how: MenuFocus) {
    const parent = item.menu;
    clearTimeout(parent.timer);
    if (this.open() && this.owner() === item) {
      if (how !== 'none') this.focusStart(how);
      return;
    }
    this.close('trigger', false);
    parent.child()?.close('trigger', false);
    this.how = how;
    this.owner.set(item);
    this.ownerName.set(item.label());
    parent.child.set(this);
    this.first = false;
    this.open.set(true);
    this.sync(true);
  }

  /** Called by `uiMenuTrigger`. */
  registerTrigger(el: HTMLElement | null) {
    this.trigger.set(el);
  }

  /** Places it again, after a change of size it cannot see. */
  reposition() {
    this.overlay?.place();
  }

  /** A row under the pointer: highlight it, and open or close submenus with a short delay. */
  hover(item: MenuItem, e: PointerEvent) {
    if (e.pointerType === 'touch') return;
    const aiming = this.aim(e);
    this.owner()?.menu.hold();
    const child = this.child();
    const changed = item !== this.hovered;
    this.hovered = item;
    if (child && child.owner() !== item) {
      if (changed || aiming) this.later(() => this.settle(), aiming ? 300 : 250);
      return;
    }
    if (!changed && (this.active() === item || item.skipped())) return;
    this.later();
    if (item.skipped()) return this.leave();
    this.pick(item, 'pointer');
    const sub = item.submenu();
    if (sub && !child) this.later(() => sub.openFrom(item, 'none'), 100);
  }

  /** The pointer is over this menu's open submenu: keep it. */
  hold() {
    this.later();
    this.hovered = this.child()?.owner() ?? null;
  }

  protected leave() {
    if (this.child() || this.by !== 'pointer') return;
    this.later();
    this.hovered = null;
    if (!this.active()) return;
    this.active.set(null);
    this.glide(null);
    this.list().nativeElement.focus({ preventScroll: true });
  }

  protected key(e: KeyboardEvent) {
    if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    const items = this.items().filter((i) => !i.skipped());
    const cur = this.active();
    const n = items.length;
    const i = cur ? items.indexOf(cur) : -1;
    const typing = this.typed !== '' && Date.now() - this.typedAt < TYPEAHEAD_MS;
    const [fwd, back] = this.rtl() ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
    let to: MenuItem | undefined;
    if (e.key.length === 1 && (e.key !== ' ' || typing)) {
      e.preventDefault();
      if (!this.fade()) to = this.find(items, i, e.key);
    } else if (e.key === 'Tab') {
      this.closeAll('tab');
      return;
    } else if (e.key === 'F10' ? e.shiftKey : e.key === 'ContextMenu') to = items[0];
    else if (e.key === 'ArrowDown') to = items[(i + 1) % n];
    else if (e.key === 'ArrowUp') to = items[i < 0 ? n - 1 : (i - 1 + n) % n];
    else if (e.key === 'Home' || e.key === 'PageUp') to = items[0];
    else if (e.key === 'End' || e.key === 'PageDown') to = items[n - 1];
    else if (e.key === fwd && cur?.submenu() && !cur.skipped()) {
      e.preventDefault();
      cur.submenu()!.openFrom(cur, 'first');
      return;
    } else if (e.key === back && this.owner()) {
      e.preventDefault();
      this.close('escape');
      return;
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      cur?.el.click();
      return;
    } else return;
    e.preventDefault();
    if (to) this.pick(to, 'key');
  }

  private find(items: MenuItem[], i: number, key: string) {
    const now = Date.now();
    this.typed = (now - this.typedAt > TYPEAHEAD_MS ? '' : this.typed) + key.toLowerCase();
    this.typedAt = now;
    const same = [...this.typed].every((c) => c === this.typed[0]);
    const q = same ? this.typed[0] : this.typed;
    const from = same ? i + 1 : Math.max(i, 0);
    for (let k = 0; k < items.length; k++) {
      const item = items[(from + k) % items.length];
      if ((item.textValue() ?? item.label()).trim().toLowerCase().startsWith(q)) return item;
    }
    return undefined;
  }

  private pick(item: MenuItem, by: 'key' | 'pointer') {
    this.by = by;
    this.active.set(item);
    item.el.focus({ preventScroll: true, focusVisible: by === 'key' } as FocusOptions);
    if (by === 'key') item.el.scrollIntoView?.({ block: 'nearest' });
  }

  private focusStart(how: MenuFocus) {
    const items = this.items().filter((i) => !i.skipped());
    const to = how === 'first' ? (items.find((i) => i.on()) ?? items[0]) : how === 'last' ? items.at(-1) : undefined;
    if (to) this.pick(to, 'key');
    else if (how !== 'none') {
      this.by = 'pointer';
      this.active.set(null);
      this.list().nativeElement.focus({ preventScroll: true });
    }
  }

  private sync(on: boolean) {
    const focus = !this.first;
    this.first = false;
    if (!this.overlay || on === this.live) return;
    if (!on) return this.shut(true);
    this.live = true;
    if (this.at && !this.owner()) this.pin(this.at);
    this.overlay.show(false);
    for (const a of this.owner()?.menu.el.getAnimations?.() ?? []) a.finished.then(() => this.overlay?.place(), () => {});
    const anchor = this.owner()?.el ?? this.trigger();
    if (anchor) this.el.style.setProperty('--ui-menu-trigger-w', `${anchor.offsetWidth}px`);
    if (focus) this.focusStart(this.how);
    this.how = 'menu';
    this.warn();
  }

  /** Shows it hidden behind the enter state and places its corner at the point, so the motion grows from there. */
  private pin(at: { x: number; y: number }) {
    const { el } = this;
    const root = this.doc.documentElement;
    el.setAttribute('data-open', '');
    el.setAttribute('data-enter', '');
    if (el.showPopover && !el.matches(':popover-open')) el.showPopover();
    const spot = placeOverlay(
      { top: at.y, bottom: at.y, left: at.x, right: at.x, width: 0, height: 0 },
      { width: el.offsetWidth, height: el.offsetHeight - el.clientHeight + el.scrollHeight },
      { width: root.clientWidth, height: root.clientHeight },
      'bottom',
      'start',
      0,
      this.rtl(),
    );
    Object.assign(el.style, { left: `${spot.x}px`, top: `${spot.y}px`, maxHeight: `${spot.maxHeight}px`, transformOrigin: spot.origin });
    el.dataset['side'] = spot.side;
    el.dataset['align'] = spot.align;
  }

  private shut(restore: boolean, reason: MenuCloseReason = 'trigger') {
    this.live = false;
    this.later();
    this.hovered = null;
    this.typed = '';
    const child = this.child();
    if (child) {
      const deep = restore && child.holds(this.doc.activeElement);
      child.close(reason, false);
      if (deep) this.list().nativeElement.focus({ preventScroll: true });
    }
    this.overlay?.hide(restore);
    this.active.set(null);
    const parent = this.owner()?.menu;
    if (parent?.child() === this) parent.child.set(null);
  }

  /** Whether `node` is inside this menu or one of its open submenus. */
  holds(node: Node | null): boolean {
    return !!node && (this.el.contains(node) || !!this.child()?.holds(node));
  }

  private settle() {
    this.child()?.close('focus-out');
    const item = this.hovered;
    if (!item || item.skipped()) return;
    this.pick(item, 'pointer');
    const sub = item.submenu();
    if (sub) this.later(() => sub.openFrom(item, 'none'), 100);
  }

  private later(fn?: () => void, ms = 0) {
    clearTimeout(this.timer);
    this.timer = fn ? setTimeout(fn, ms) : undefined;
  }

  /** Whether the pointer is heading for the open submenu: inside the triangle from its last spot to the submenu's near edge. */
  private aim(e: PointerEvent) {
    const a = this.last;
    const p = { x: e.clientX, y: e.clientY };
    this.last = p;
    const r = this.child()?.el.getBoundingClientRect();
    if (!a || !r) return false;
    const across = a.x < r.left || a.x > r.right;
    const x = a.x < r.left ? r.left : r.right;
    const y = a.y < r.top ? r.top : r.bottom;
    const [b, c] = across ? [{ x, y: r.top }, { x, y: r.bottom }] : [{ x: r.left, y }, { x: r.right, y }];
    const side = (u: typeof p, v: typeof p) => Math.sign((v.x - u.x) * (p.y - u.y) - (v.y - u.y) * (p.x - u.x));
    const s = [side(a, b), side(b, c), side(c, a)];
    return !(s.includes(1) && s.includes(-1));
  }

  private glide(item: MenuItem | null) {
    const hl = this.hl().nativeElement;
    if (!item || !this.open() || this.fade()) {
      hl.style.opacity = '0';
      this.lit = false;
      return;
    }
    if (!this.lit) hl.style.transition = 'none';
    hl.style.translate = `0 ${item.el.offsetTop}px`;
    hl.style.blockSize = `${item.el.offsetHeight}px`;
    hl.style.opacity = '1';
    if (!this.lit) {
      void hl.offsetWidth;
      hl.style.transition = '';
    }
    this.lit = true;
  }

  private rtl() {
    const at = this.owner()?.el ?? this.el;
    return at.closest('[dir]')?.getAttribute('dir') === 'rtl' || this.doc.defaultView?.getComputedStyle(at).direction === 'rtl';
  }

  /** A submenu's distance from its row: beside it, or below it when neither side has room, moved up only as far as it must to fit. */
  private gap() {
    const owner = this.owner();
    if (!owner) return this.offset();
    const r = owner.el.getBoundingClientRect();
    if (!this.below()) return this.beside();
    const h = this.el.offsetHeight - this.el.clientHeight + this.el.scrollHeight;
    return Math.max(8 - r.bottom, Math.min(this.beside(), this.doc.documentElement.clientHeight - 8 - r.bottom - h));
  }

  private beside() {
    const owner = this.owner()!;
    const p = owner.menu.el.getBoundingClientRect();
    const r = owner.el.getBoundingClientRect();
    return Math.max(p.right - r.right, r.left - p.left) + 4;
  }

  /** Whether neither side of its row has room for the submenu, as on a phone. */
  private below() {
    const owner = this.owner();
    if (!owner) return false;
    const r = owner.el.getBoundingClientRect();
    const room = this.el.offsetWidth + this.beside() + 8;
    return r.left < room && this.doc.documentElement.clientWidth - r.right < room;
  }

  private warn() {
    if (!isDevMode() || this.warned || this.owner()) return;
    const t = this.trigger();
    const named = this.title() || this.ariaLabel() || t?.textContent?.trim() || t?.getAttribute('aria-label') || t?.hasAttribute('aria-labelledby');
    if (!named) console.warn(`ui-menu: give it a title or an aria-label${this.host ? '' : ', or give its trigger a name'}.`, this.el);
    for (const item of this.items()) {
      if (!item.label() && !item.el.hasAttribute('aria-label')) console.warn('ui-menu: a row with only an icon needs an aria-label.', item.el);
    }
    this.warned = true;
  }
}

/** Put it on the button that opens the menu: `[uiMenuTrigger]="menu"`. Click, Enter, Space, ↓ and ↑ open it. */
@Directive({
  selector: '[uiMenuTrigger]',
  exportAs: 'uiMenuTrigger',
  host: {
    'aria-haspopup': 'menu',
    '[id]': 'id()',
    '[attr.aria-expanded]': 'mine()',
    '[attr.aria-controls]': 'mine() ? uiMenuTrigger().listId() : null',
    '(click)': 'claim(); uiMenuTrigger().toggle($event.detail === 0 ? "first" : "menu")',
    '(keydown)': 'key($event)',
  },
})
export class UiMenuTrigger {
  readonly uiMenuTrigger = input.required<UiMenu>();
  readonly id = input(`ui-menu-trigger-${nextId++}`);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly mine = computed(() => this.uiMenuTrigger().open() && this.uiMenuTrigger().trigger() === this.el);

  constructor() {
    effect((onCleanup) => {
      const menu = this.uiMenuTrigger();
      menu.registerTrigger(this.el);
      onCleanup(() => menu.trigger() === this.el && menu.registerTrigger(null));
    });
  }

  /** One menu can serve many triggers (a ⋯ per row): the one that opens it is its anchor. */
  protected claim() {
    const menu = this.uiMenuTrigger();
    if (!menu.open()) menu.registerTrigger(this.el);
  }

  protected key(e: KeyboardEvent) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    this.claim();
    this.uiMenuTrigger().openWith(e.key === 'ArrowUp' ? 'last' : 'first');
  }
}
