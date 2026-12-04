// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Breadcrumb, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens and the .ui-menu-* row classes), which `npx ochreui init` adds once,
 * and dropdown-menu.ts (`npx ochreui add dropdown-menu`, which brings overlay.ts), which draws the fold menu.
 *
 * <ui-breadcrumb>
 *   <a uiCrumb routerLink="/projects"><svg uiCrumbIcon …/>Northwind</a>
 *   <a uiCrumb routerLink="/projects/design">Design</a>
 *   <span uiCrumb>Brand refresh</span>
 * </ui-breadcrumb>
 * Your own links and buttons are the crumbs, so router links, new tabs and click handlers stay yours.
 * The last crumb is the current page. Past `maxItems`, or when the row gets too narrow, the middle folds
 * into a "…" menu; the first and last crumbs always stay. The row never wraps.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-breadcrumb-color          crumbs and the "…" (default: muted text)
 *   --ui-breadcrumb-color-current  the current page and hovered crumbs (default: ink)
 *   --ui-breadcrumb-separator      the separators (default: a quiet grey, decorative)
 *   --ui-breadcrumb-max-label      longest a crumb gets before "…" (default 200px; the current page is not capped)
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  Directive,
  ElementRef,
  PLATFORM_ID,
  afterNextRender,
  afterRenderEffect,
  computed,
  contentChildren,
  inject,
  input,
  isDevMode,
  numberAttribute,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { UiMenu, UiMenuIcon, UiMenuItem } from './dropdown-menu';

/** `slash` (Clean's default), `chevron` (Classic's default), or any short text such as "›" or "·". */
export type BreadcrumbSeparator = 'slash' | 'chevron' | (string & {});

export interface BreadcrumbLabels {
  /** Names the navigation landmark. */
  nav: string;
  /** The "…" button, given how many crumbs it holds. */
  more: (count: number) => string;
  /** Names the menu of folded crumbs. */
  menu: string;
}

const LABELS: BreadcrumbLabels = { nav: 'Breadcrumb', more: (n) => `Show ${n} more crumbs`, menu: 'More crumbs' };

/** Marks the 14px glyph before a crumb's label: `<svg uiCrumbIcon>`. Hidden from screen readers. */
@Directive({
  selector: '[uiCrumbIcon]',
  host: { 'aria-hidden': 'true', style: 'flex: none; inline-size: var(--ui-icon-sm); block-size: var(--ui-icon-sm)' },
})
export class UiCrumbIcon {}

/** One crumb: `<a uiCrumb href>`, `<a uiCrumb routerLink>`, `<button uiCrumb (click)>`, or `<span uiCrumb>` for a level without a page. */
@Component({
  selector: 'a[uiCrumb], button[uiCrumb], span[uiCrumb]',
  host: {
    '[attr.type]': 'button ? "button" : null',
    '[attr.aria-current]': 'current() ? "page" : null',
    '[attr.tabindex]': 'current() ? -1 : null',
    '(pointerenter)': 'measure()',
    '(animationend)': 'settle($event)',
    '(animationcancel)': 'settle($event)',
  },
  template: `<ng-content select="[uiCrumbIcon]" /><span class="label" dir="auto"><ng-content /></span>`,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_dir: 1;
      display: flex;
      align-items: center;
      gap: var(--ui-space-1-5);
      box-sizing: border-box;
      min-inline-size: 0;
      max-inline-size: 100%;
      margin: 0;
      padding: 0;
      border: 0;
      border-radius: calc(var(--ui-radius-sm) - 2px + 2px * var(--_t));
      outline: none;
      background: none;
      color: var(--ui-breadcrumb-color, var(--ui-text-muted));
      font: inherit;
      text-decoration: none;
      -webkit-tap-highlight-color: transparent;
      transition: color calc(120ms * var(--ui-motion-scale)) var(--ui-ease-out);
    }
    :host(:dir(rtl)) { --_dir: -1; }
    :host(:is(a, button)) { cursor: pointer; }
    :host([aria-current]) { color: var(--ui-breadcrumb-color-current, var(--ui-text)); }
    @media (hover: hover) { :host(:is(a, button):hover) { color: var(--ui-breadcrumb-color-current, var(--ui-text)); } }
    :host([aria-current]) { font-weight: var(--ui-weight-medium); }
    :host(:focus-visible) { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    :host([data-enter]) { animation: enter calc(260ms * var(--ui-motion-scale)) var(--ui-ease-out); }
    .label { min-inline-size: 0; max-inline-size: var(--ui-breadcrumb-max-label, 200px); overflow: hidden; text-overflow: ellipsis; }
    :host([aria-current]) .label { max-inline-size: none; }
    @keyframes enter { from { opacity: 0; translate: calc(var(--ui-space-1) * -1 * var(--_dir)) 0; } }
    @media (pointer: coarse) {
      :host(:is(a, button)) { position: relative; }
      :host(:is(a, button))::after { content: ''; position: absolute; inset: -10px -4px; }
    }
    @media (forced-colors: active) and (hover: hover) {
      :host(:is(a, button):hover) { text-decoration: underline; }
    }
  `,
})
export class UiCrumb {
  /** Its name in the "…" menu. Default: its text. */
  readonly label = input<string>();

  readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly trail = inject(UiBreadcrumb, { optional: true });
  protected readonly button = this.el.localName === 'button';
  /** The current page: the last crumb. */
  readonly current = computed(() => this.trail?.crumbs().at(-1) === this);
  private titled = false;

  /** Its name: `label`, else its text. */
  text() {
    return this.label() ?? this.el.textContent?.trim() ?? '';
  }

  /** Where it links to, for the row that stands in for it while it is folded. */
  href() {
    return this.el.localName === 'a' ? this.el.getAttribute('href') : null;
  }

  /** Follows it, as a click would: router links navigate, click handlers run. */
  activate() {
    this.el.click();
  }

  /** Plays the soft slide-in of a new current page. */
  enter() {
    this.el.removeAttribute('data-enter');
    void this.el.offsetWidth;
    this.el.setAttribute('data-enter', '');
  }

  protected settle(e: Event) {
    if (e.target !== this.el) return;
    if (e.type === 'animationcancel' && this.el.getAnimations?.().some((a) => 'animationName' in a)) return;
    this.el.removeAttribute('data-enter');
  }

  protected measure() {
    const label = this.el.querySelector('.label');
    if (!label || (this.el.hasAttribute('title') && !this.titled)) return;
    this.titled = label.scrollWidth > label.clientWidth;
    if (this.titled) this.el.title = this.text();
    else this.el.removeAttribute('title');
  }
}

/** The trail. Put the crumbs directly inside, top level first; the last one is the current page. */
@Component({
  selector: 'ui-breadcrumb',
  imports: [UiMenu, UiMenuItem, UiMenuIcon],
  host: { '(focusin)': 'lastFocus = $event.target', '(focusout)': 'left($event)' },
  template: `
    <nav [attr.aria-label]="l().nav">
      <ol #list class="list" [style.--_st]="sepShape()" [style.--_sep]="sepText()">
        <ng-content />
        <li #fold class="fold" hidden>
          <button #more type="button" class="more" aria-haspopup="menu" [attr.aria-label]="l().more(folded().length)"
            [attr.title]="titles() || null" [attr.aria-expanded]="menu.open()" [attr.aria-controls]="menu.open() ? menu.listId() : null"
            (click)="toggle($event)" (keydown)="key($event)">
            <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="3.5" cy="8" r="1.25" /><circle cx="8" cy="8" r="1.25" /><circle cx="12.5" cy="8" r="1.25" /></svg>
          </button>
          <ui-menu #menu class="menu" fade [aria-label]="l().menu">
            @for (c of folded(); track c; let i = $index) {
              @if (c.href(); as href) {
                <a uiMenuItem class="row" [href]="href" [style.--_i]="i" (click)="follow($event, c)">
                  <svg uiMenuIcon viewBox="0 0 16 16"><path d="M4.5 2.5v5a3 3 0 0 0 3 3h5M10 8l2.5 2.5L10 13" /></svg>{{ c.text() }}
                </a>
              } @else {
                <button uiMenuItem class="row" [disabled]="c.el.localName === 'span'" [style.--_i]="i" (click)="follow($event, c)">
                  <svg uiMenuIcon viewBox="0 0 16 16"><path d="M4.5 2.5v5a3 3 0 0 0 3 3h5M10 8l2.5 2.5L10 13" /></svg>{{ c.text() }}
                </button>
              }
            }
          </ui-menu>
        </li>
      </ol>
    </nav>
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_sc: var(--ui-breadcrumb-separator, color-mix(in srgb, var(--ui-text-muted) calc(45% - 6% * var(--_t)), transparent));
      display: block;
      min-inline-size: 0;
      font: calc(var(--ui-text-base) + 0.5px * var(--_t)) / var(--ui-leading-base) var(--ui-font-sans);
    }
    .list { display: flex; align-items: center; min-inline-size: 0; margin: 0; padding: 0; list-style: none; white-space: nowrap; }
    .list ::ng-deep > li { display: flex; flex: none; align-items: center; min-inline-size: 0; }
    .list ::ng-deep > li:has(> [aria-current]) { display: grid; flex: 0 1 auto; grid-auto-flow: column; grid-auto-columns: minmax(0, max-content); }
    .list ::ng-deep > [hidden] { display: none; }
    .list ::ng-deep > li + li::before {
      --_s: var(--_st, var(--_t));
      content: var(--_sep, '/') / '';
      display: grid;
      flex: none;
      place-items: center;
      box-sizing: border-box;
      inline-size: var(--ui-space-5);
      block-size: var(--ui-leading-base);
      padding: 0 2px;
      color: color-mix(in srgb, var(--_sc) calc(100% - 100% * var(--_s)), transparent);
      background: color-mix(in srgb, var(--_sc) calc(100% * var(--_s)), transparent);
      mask: url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 14 14' fill='none' stroke='black' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'><path d='m5.25 3 4 4-4 4'/></svg>") 50% / var(--ui-icon-sm) no-repeat,
        linear-gradient(rgb(0 0 0 / calc(1 - var(--_s))) 0 0);
    }
    .list:dir(rtl) ::ng-deep > li + li::before { scale: calc(1 - 2 * var(--_s)) 1; }
    .more {
      position: relative;
      display: grid;
      place-items: center;
      inline-size: calc(var(--ui-space-6) + 2px * var(--_t));
      block-size: calc(var(--ui-space-5) + 2px * var(--_t));
      padding: 0;
      border: 0;
      border-radius: calc(var(--ui-radius-sm) - 2px + 2px * var(--_t));
      background: transparent;
      color: var(--ui-breadcrumb-color, var(--ui-text-muted));
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
      transition: calc(120ms * var(--ui-motion-scale)) var(--ui-ease-out);
      transition-property: color, background-color;
    }
    .more[aria-expanded='true'] { background: color-mix(in srgb, var(--ui-text) calc(6% + 3% * var(--_t)), transparent); color: var(--ui-breadcrumb-color-current, var(--ui-text)); }
    @media (hover: hover) { .more:hover { background: color-mix(in srgb, var(--ui-text) calc(6% + 3% * var(--_t)), transparent); color: var(--ui-breadcrumb-color-current, var(--ui-text)); } }
    .more:focus-visible { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    .more svg { inline-size: var(--ui-icon-md); block-size: var(--ui-icon-md); fill: currentColor; }
    .menu { margin-left: calc(var(--ui-space-1) * -1); }
    .menu:dir(rtl) { margin-left: var(--ui-space-1); }
    .row { padding-inline-start: calc(var(--ui-space-2-5) + var(--ui-space-3) * var(--_i)); }
    .row svg { fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; }
    .row:dir(rtl) svg { scale: -1 1; }
    @media (forced-colors: none) { .row[data-active] svg { color: var(--ui-text-placeholder); } }
    @media (pointer: coarse) {
      .more::after { content: ''; position: absolute; inset: -8px -6px; }
      .row { min-block-size: calc(var(--ui-space-10) + 2px * var(--_t)); }
    }
    @media (forced-colors: active) {
      .list ::ng-deep > li + li::before { forced-color-adjust: none; --_sc: CanvasText; }
    }
  `,
})
export class UiBreadcrumb {
  /** Most crumbs shown, the "…" included. Past it, the crumbs after the first fold into the "…" menu. */
  readonly maxItems = input(4, { transform: numberAttribute });
  /** What sits between crumbs. Default: follows the look, a slash in Clean and a chevron in Classic. */
  readonly separator = input<BreadcrumbSeparator | null>(null);
  /** Every visible and spoken string. Pass only the ones you change. */
  readonly labels = input<Partial<BreadcrumbLabels>>({});

  /** The crumbs, top level first. */
  readonly crumbs = contentChildren(UiCrumb, { descendants: true });
  /** How many crumbs after the first are folded into the "…" menu. */
  readonly count = signal(0);
  readonly folded = computed(() => this.crumbs().slice(1, 1 + this.count()));

  protected readonly l = computed(() => ({ ...LABELS, ...this.labels() }));
  protected readonly sepShape = computed(() => {
    const s = this.separator();
    return s === null ? null : s === 'chevron' ? 1 : 0;
  });
  protected readonly sepText = computed(() => {
    const s = this.separator();
    return s === null || s === 'slash' || s === 'chevron' ? null : JSON.stringify(s);
  });
  protected lastFocus: EventTarget | null = null;

  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly doc = inject(DOCUMENT);
  private readonly list = viewChild.required<ElementRef<HTMLOListElement>>('list');
  private readonly fold = viewChild.required<ElementRef<HTMLLIElement>>('fold');
  private readonly more = viewChild.required<ElementRef<HTMLButtonElement>>('more');
  private readonly menu = viewChild.required(UiMenu);
  private readonly tick = signal(0);
  private readonly wrappers = new WeakSet<Node>();
  private readonly watched = new Set<Element>();
  private resize?: ResizeObserver;
  private current?: UiCrumb;
  private patched = false;

  constructor() {
    const browser = isPlatformBrowser(inject(PLATFORM_ID));
    afterNextRender(() => {
      this.menu().registerTrigger(this.more().nativeElement);
      const win = this.doc.defaultView;
      if (win?.ResizeObserver) {
        this.resize = new win.ResizeObserver(() => this.tick.update((n) => n + 1));
        this.resize.observe(this.el);
      }
      if (isDevMode()) {
        for (const c of this.crumbs()) {
          if (!c.text() && !c.el.hasAttribute('aria-label')) console.warn('ui-breadcrumb: a crumb with only an icon needs an aria-label.', c.el);
          if (c.el.parentElement !== this.list().nativeElement && c.el.parentElement?.parentElement !== this.list().nativeElement) {
            console.warn('ui-breadcrumb: put each crumb directly inside <ui-breadcrumb>.', c.el);
          }
        }
      }
    });
    afterRenderEffect(() => {
      const crumbs = this.crumbs();
      const max = this.maxItems();
      this.tick();
      if (browser) untracked(() => this.update(crumbs, max));
    });
    inject(DestroyRef).onDestroy(() => this.resize?.disconnect());
  }

  protected titles() {
    return this.folded()
      .map((c) => c.text())
      .join(' / ');
  }

  protected toggle(e: MouseEvent) {
    const menu = this.menu();
    if (menu.open()) return menu.close('trigger');
    if (e.detail === 0) return menu.openWith('first');
    menu.openWith('none');
    menu.items()[0]?.el.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
  }

  protected key(e: KeyboardEvent) {
    if (e.key !== 'ArrowDown') return;
    e.preventDefault();
    this.menu().openWith('first');
  }

  protected follow(e: MouseEvent, crumb: UiCrumb) {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    crumb.activate();
  }

  protected left(e: FocusEvent) {
    const to = e.relatedTarget as Node | null;
    if (to && !this.el.contains(to)) this.lastFocus = null;
  }

  private update(crumbs: readonly UiCrumb[], max: number) {
    this.wrap(crumbs);
    this.watch(crumbs);
    const before = this.folded();
    this.layout(crumbs, max);
    if (this.menu().open() && this.folded().some((c, i) => c !== before[i])) this.menu().close('trigger');
    const cur = crumbs.at(-1);
    if (cur === this.current) return;
    const had = this.current;
    this.current = cur;
    if (!had || !cur) return;
    cur.enter();
    this.refocus(cur);
  }

  /** Gives each crumb its own list item, and keeps Angular's later inserts pointed at those items. */
  private wrap(crumbs: readonly UiCrumb[]) {
    const ol = this.list().nativeElement;
    const fold = this.fold().nativeElement;
    const insert = Node.prototype.insertBefore;
    if (!this.patched) {
      this.patched = true;
      const up = (n: Node | null) => (n && n.parentNode !== ol && this.wrappers.has(n.parentNode!) ? n.parentNode : n);
      ol.insertBefore = ((node: Node, ref: Node | null) => insert.call(ol, up(node)!, up(ref))) as typeof ol.insertBefore;
    }
    for (const c of crumbs) {
      if (c.el.parentNode !== ol) continue;
      const li = this.doc.createElement('li');
      this.wrappers.add(li);
      insert.call(ol, li, c.el);
      li.append(c.el);
    }
    for (const li of [...ol.children]) if (this.wrappers.has(li) && !li.childElementCount) li.remove();
    const first = crumbs[0]?.el.parentElement;
    if (first && first !== ol && first.nextElementSibling !== fold) first.after(fold);
  }

  private watch(crumbs: readonly UiCrumb[]) {
    if (!this.resize) return;
    const now = new Set<Element>(crumbs.map((c) => c.el));
    for (const el of this.watched) if (!now.has(el)) this.resize.unobserve(el);
    for (const el of now) if (!this.watched.has(el)) this.resize.observe(el);
    this.watched.clear();
    for (const el of now) this.watched.add(el);
  }

  /** Folds by count, then folds one more at a time while the current page is squeezed under its natural width or the label cap. */
  private layout(crumbs: readonly UiCrumb[], max: number) {
    const n = crumbs.length;
    const most = Math.max(0, n - 2);
    let k = Math.min(most, n > max ? n - Math.max(max, 3) + 1 : 0);
    const ol = this.list().nativeElement;
    const label = crumbs.at(-1)?.el.querySelector('.label');
    const cap = parseFloat(this.doc.defaultView?.getComputedStyle(crumbs[0]?.el.querySelector('.label') ?? ol).maxInlineSize ?? '') || Infinity;
    for (;; k++) {
      this.apply(crumbs, k);
      const fits = !label || (label.clientWidth + 0.5 >= Math.min(label.scrollWidth, cap) && ol.scrollWidth <= ol.clientWidth + 0.5);
      if (fits || k >= most) break;
    }
    this.count.set(k);
  }

  private apply(crumbs: readonly UiCrumb[], k: number) {
    crumbs.forEach((c, i) => {
      const li = c.el.parentElement;
      if (li && li !== this.list().nativeElement) li.hidden = i > 0 && i <= k;
    });
    this.fold().nativeElement.hidden = k === 0;
  }

  /** After a crumb or a menu row was followed and the trail changed under it, focus lands on "you are here". */
  private refocus(cur: UiCrumb) {
    const last = this.lastFocus as Element | null;
    if (!last) return;
    const active = this.doc.activeElement;
    const lost = !active || active === this.doc.body;
    if ((active && active !== cur.el && this.el.contains(active)) || (lost && (!last.isConnected || last.checkVisibility?.() === false))) {
      cur.el.focus({ preventScroll: true });
    }
  }
}
