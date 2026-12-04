// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Profile Menu, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens and the .ui-icon and .ui-badge classes), which `npx ochreui init` adds once.
 *
 * <ui-profile-menu name="Noor Aziz" email="noor@northwind.dev" [setup]="{ done: 2, total: 4, next: 'Verify your email' }" (continue)="verify()">
 *   <ui-avatar uiProfileAvatar name="Noor Aziz" aria-hidden="true" />
 *   <a uiProfileMenuItem routerLink="/settings"><svg class="ui-icon" …/><span>Settings</span></a>
 *   <button uiProfileMenuItem (click)="signOut()"><svg class="ui-icon" …/><span>Log out</span></button>
 * </ui-profile-menu>
 * The account card behind the avatar in an app header: who is signed in, the account actions as a menu
 * with one Tab stop, and an optional profile-setup bar that fills when the card comes into view.
 * Your own buttons and links are the actions, so router links, click handlers and icons stay yours.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-profile-menu-width   card width (default 260px; Classic 320px); it shrinks with its container
 *   --ui-profile-menu-avatar  avatar size (default 32px; Classic 40px)
 *   --ui-profile-menu-bg      card fill (default: the surface)
 *   --ui-profile-menu-track   progress track (default: the muted fill)
 *   --ui-profile-menu-fill    progress fill (default: the accent)
 */
import {
  Component,
  DOCUMENT,
  Directive,
  ElementRef,
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  computed,
  contentChildren,
  forwardRef,
  inject,
  input,
  isDevMode,
  output,
  signal,
  viewChild,
} from '@angular/core';

export interface ProfileSetup {
  /** Steps finished, clamped to 0…total. */
  done: number;
  total: number;
  /** The next step, shown on the button under the bar. Leave it out to hide the button. */
  next?: string;
}

export interface ProfileMenuLabels {
  /** The menu's accessible name. */
  menu: string;
  /** The setup block's title, also the progress bar's name. */
  setup: string;
  /** Shown before the next step on the button. */
  next: string;
  /** What screen readers hear for the bar. */
  progress: (done: number, total: number) => string;
}

const LABELS: ProfileMenuLabels = {
  menu: 'Account',
  setup: 'Profile setup',
  next: 'Next:',
  progress: (done, total) => `${done} of ${total} steps done`,
};

const T = 'var(--_t)';
const ELLIPSIS = 'overflow: hidden; text-overflow: ellipsis; white-space: nowrap';
const ITEM =
  'display: flex; align-items: center; box-sizing: border-box; inline-size: 100%; min-inline-size: 0; margin: 0; border: 0; ' +
  `gap: calc(var(--ui-space-2-5) + 2px * ${T}); min-block-size: calc(var(--ui-control-h-md) + 4px * ${T}); ` +
  `padding: 0 calc(var(--ui-space-2) + 4px * ${T}); border-radius: calc(var(--ui-radius-sm) + 6px * ${T}); ` +
  `color: var(--ui-text); font: calc(var(--ui-text-base) + 1px * ${T}) / var(--ui-leading-base) var(--ui-font-sans); ` +
  'text-align: start; text-decoration: none; white-space: nowrap; cursor: pointer; -webkit-tap-highlight-color: transparent; ' +
  'transition: background-color var(--_e)';
const PANEL =
  `padding: calc(var(--ui-space-4) * ${T}) calc(var(--ui-space-2) * ${T}) calc(var(--ui-space-2) * ${T}); ` +
  `border: calc(1px * ${T}) solid var(--ui-border); border-radius: calc((var(--ui-radius-xl) - 2px) * ${T}); background: var(--_bg)`;
const HEAD =
  `display: flex; align-items: center; gap: calc(var(--ui-space-2-5) + 4px * ${T}); margin-inline: calc(var(--_p) * (${T} - 1)); ` +
  `padding: calc(var(--ui-space-2) * (1 - ${T})) calc(var(--ui-space-3) - 2px * ${T}) calc(var(--ui-space-2-5) + 2px * ${T}); ` +
  `border-block-end: calc(1px - 1px * ${T}) solid var(--ui-hairline)`;
const AVATAR =
  'display: grid; place-items: center; flex: none; inline-size: var(--_av); block-size: var(--_av); border-radius: 50%; overflow: hidden; background: var(--ui-accent-soft); color: var(--ui-accent)';
const NAME = `${ELLIPSIS}; font-weight: var(--ui-weight-medium); font-size: calc(var(--ui-text-base) + 2px * ${T}); line-height: calc(var(--ui-leading-base) + 2px * ${T})`;
const EMAIL = `${ELLIPSIS}; color: var(--ui-text-muted); font-size: calc(var(--ui-text-sm) + 1px * ${T}); line-height: calc(var(--ui-leading-xs) + 4px * ${T})`;
const SETUP =
  `margin: calc(var(--ui-space-1) * (1 - ${T})) calc(var(--_p) * (${T} - 1)) calc(var(--_p) * (${T} - 1)); ` +
  `padding: var(--ui-space-2-5) calc(var(--ui-space-3) + 6px * ${T}) calc(var(--ui-space-1-5) + 6px * ${T}); ` +
  `border-block-start: calc(1px - 1px * ${T}) solid var(--ui-hairline)`;
const ROW = `display: flex; justify-content: space-between; gap: var(--ui-space-2); font-size: calc(var(--ui-text-sm) + 1px * ${T}); line-height: calc(var(--ui-leading-xs) + 2px * ${T})`;
const MUTED = 'color: var(--ui-text-muted); font-variant-numeric: tabular-nums';
const BAR = `display: block; block-size: var(--ui-space-1); margin-block-start: calc(var(--ui-space-2) - 1px * ${T}); border-radius: var(--ui-radius-full); overflow: hidden`;
const FILL =
  'display: block; block-size: 100%; transform-origin: var(--_o, left); transition: scale calc(900ms * var(--ui-motion-scale)) var(--ui-ease-out) calc(150ms * var(--ui-motion-scale))';
const NEXT =
  'display: flex; align-items: center; gap: var(--ui-space-2); box-sizing: border-box; inline-size: calc(100% + var(--ui-space-4)); ' +
  `block-size: calc(var(--ui-control-h-sm) - 2px * ${T}); margin: var(--ui-space-1-5) calc(var(--ui-space-2) * -1) 0; padding: 0 var(--ui-space-2); ` +
  `border: 0; border-radius: calc(var(--ui-radius-sm) + 2px * ${T}); color: var(--ui-text); font: inherit; text-align: start; cursor: pointer; ` +
  'transition: background-color var(--_e)';
const ARROW =
  `inline-size: calc(var(--ui-icon-md) - 2px * ${T}); block-size: calc(var(--ui-icon-md) - 2px * ${T}); scale: var(--_dir, 1) 1; ` +
  'transition: color var(--_e), translate calc(200ms * var(--ui-motion-scale)) var(--ui-ease-out)';

/** One action: `<button uiProfileMenuItem>` or `<a uiProfileMenuItem>`, holding an icon, a `<span>` label and an optional `.ui-badge`. */
@Directive({
  selector: 'button[uiProfileMenuItem], a[uiProfileMenuItem]',
  host: {
    role: 'menuitem',
    style: ITEM,
    '[attr.type]': 'button ? "button" : null',
    '[attr.tabindex]': 'menu.stop() === this ? 0 : -1',
    '[attr.aria-disabled]': 'disabled() || null',
    '[attr.disabled]': 'button && disabled() ? "" : null',
    '(focus)': 'menu.active.set(this)',
  },
})
export class UiProfileMenuItem {
  /** Skipped by the arrow keys and typeahead. On a link it sets `aria-disabled` and blocks clicks. */
  readonly disabled = input(false, { transform: booleanAttribute });

  readonly el = inject<ElementRef<HTMLButtonElement | HTMLAnchorElement>>(ElementRef).nativeElement;
  protected readonly button = this.el.localName === 'button';
  protected readonly menu = inject<UiProfileMenu>(forwardRef(() => UiProfileMenu));
}

@Component({
  selector: 'ui-profile-menu',
  template: `
    <div style="${PANEL}">
      <div style="${HEAD}">
        <span style="${AVATAR}">
          <ng-content select="[uiProfileAvatar]">
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style="inline-size: 56%; block-size: 56%"><circle cx="12" cy="8" r="4.25" /><path d="M4 20.25c0-3.6 3.6-6 8-6s8 2.4 8 6c0 .7-.5 1-1.2 1H5.2c-.7 0-1.2-.3-1.2-1z" /></svg>
          </ng-content>
        </span>
        <span style="display: grid; min-inline-size: 0">
          <span dir="auto" style="${NAME}">{{ name() }}</span>
          @if (email()) {<span dir="auto" style="${EMAIL}">{{ email() }}</span>}
        </span>
      </div>
      <div style="margin-block-start: calc(var(--ui-space-1) + 2px * var(--_t))" [style.display]="items().length ? 'grid' : 'none'" [attr.role]="items().length ? 'menu' : null"
        [attr.aria-label]="items().length ? l().menu : null" (keydown)="key($event)" (click)="clicked($event)">
        <ng-content />
      </div>
    </div>
    @if (progress(); as p) {
      <div style="${SETUP}">
        <div style="${ROW}"><span style="font-weight: var(--ui-weight-medium)">{{ l().setup }}</span><span aria-hidden="true" style="${MUTED}">{{ p.done }}/{{ p.total }}</span></div>
        <span #bar class="bar" role="progressbar" style="${BAR}" [attr.aria-label]="l().setup" aria-valuemin="0" [attr.aria-valuemax]="p.total"
          [attr.aria-valuenow]="p.done" [attr.aria-valuetext]="l().progress(p.done, p.total)">
          <span class="fill" style="${FILL}" [style.--_f]="p.done / p.total" [attr.data-on]="seen() || null"></span>
        </span>
        @if (p.next) {
          <button type="button" class="ui-pm-next" style="${NEXT}" (click)="continue.emit()">
            <span dir="auto" style="flex: 1; ${ELLIPSIS}"><span style="${MUTED}">{{ l().next }}</span> {{ p.next }}</span>
            <svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true" style="${ARROW}"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </button>
        }
      </div>
    }
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_p: calc(var(--ui-space-1) + 2px * var(--_t));
      --_av: var(--ui-profile-menu-avatar, calc(var(--ui-space-8) + var(--ui-space-2) * var(--_t)));
      --_bg: var(--ui-profile-menu-bg, var(--ui-bg-surface));
      --_e: calc((140ms + 20ms * var(--_t)) * var(--ui-motion-scale)) var(--ui-ease-out);
      display: block;
      box-sizing: border-box;
      inline-size: min(var(--ui-profile-menu-width, calc(260px + 60px * var(--_t))), 100%);
      padding: var(--_p);
      border-radius: calc(10px + 12px * var(--_t));
      background: linear-gradient(var(--ui-tray-bg) 0 0), var(--_bg);
      box-shadow: var(--ui-shadow-md);
      color: var(--ui-text);
      font: var(--ui-text-base) / var(--ui-leading-base) var(--ui-font-sans);
    }
    :host(:dir(rtl)) { --_dir: -1; --_o: right; }
    @container style(--ui-look-tray: 1) { :host { box-shadow: none; } }
    :host ::ng-deep [uiProfileAvatar] { inline-size: 100%; block-size: 100%; font-size: calc(var(--_av) * 3 / 8); object-fit: cover; }
    :host ::ng-deep :is([uiProfileMenuItem], .ui-pm-next) { background: none; }
    :host ::ng-deep :is([uiProfileMenuItem], .ui-pm-next) > svg { color: var(--ui-icon); transition: color var(--_e); }
    :host ::ng-deep [uiProfileMenuItem] > svg { inline-size: calc(var(--ui-icon-md) + 4px * var(--_t)); block-size: calc(var(--ui-icon-md) + 4px * var(--_t)); }
    :host ::ng-deep [uiProfileMenuItem] > span:not(.ui-badge) { flex: 1; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; }
    :host ::ng-deep :is([uiProfileMenuItem]:not([aria-disabled]), .ui-pm-next):focus-visible { background: color-mix(in srgb, var(--ui-text) 6%, transparent); }
    :host ::ng-deep :is([uiProfileMenuItem], .ui-pm-next):focus-visible > svg { color: var(--ui-icon-active); }
    @media (hover: hover) {
      :host ::ng-deep :is([uiProfileMenuItem]:not([aria-disabled]), .ui-pm-next):hover { background: color-mix(in srgb, var(--ui-text) 6%, transparent); }
      :host ::ng-deep :is([uiProfileMenuItem], .ui-pm-next):hover > svg { color: var(--ui-icon-active); }
    }
    :host ::ng-deep :is([uiProfileMenuItem]:not([aria-disabled]), .ui-pm-next):active { background: color-mix(in srgb, var(--ui-text) 10%, transparent); }
    @media (hover: hover) { :host ::ng-deep .ui-pm-next:hover > svg { translate: calc(2px * var(--_dir, 1)); } }
    :host ::ng-deep :focus-visible { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset-inset); }
    :host ::ng-deep [uiProfileMenuItem][aria-disabled] { opacity: var(--ui-disabled-opacity); cursor: not-allowed; }
    :host ::ng-deep a[aria-disabled] { pointer-events: none; }
    :host ::ng-deep [uiProfileMenuItem] .ui-badge {
      box-sizing: border-box;
      block-size: calc(18px + 4px * var(--_t));
      padding-inline: calc(var(--ui-space-1-5) + 2px * var(--_t));
      border: 1px solid transparent;
      border-radius: calc(5px + 6px * var(--_t));
      font-size: calc(var(--ui-text-xs) + 1px * var(--_t));
    }
    :host ::ng-deep .ui-badge:not([class*='ui-badge-']) { background: var(--ui-info-soft); color: var(--ui-info); }
    .bar { background: var(--ui-profile-menu-track, var(--ui-bg-muted)); }
    .fill { background: var(--ui-profile-menu-fill, var(--ui-accent)); scale: 0 1; }
    .fill[data-on] { scale: var(--_f) 1; }
    @media (pointer: coarse) {
      :host ::ng-deep :is([uiProfileMenuItem], .ui-pm-next) { min-block-size: var(--ui-control-h-touch-min); }
    }
    @media (forced-colors: active) {
      :host { border: 1px solid; }
      .bar { forced-color-adjust: none; border: 1px solid CanvasText; background: Canvas; }
      .fill { background: CanvasText; }
    }
  `,
})
export class UiProfileMenu {
  /** The signed-in person's name, on one line with an ellipsis when long. */
  readonly name = input.required<string>();
  /** Shown under the name, on one line with an ellipsis when long. */
  readonly email = input<string>();
  /** Profile-setup progress. `null` hides the block, as does a `total` of 0. */
  readonly setup = input<ProfileSetup | null>(null);
  /** Every visible and spoken string. Pass only the ones you change. */
  readonly labels = input<Partial<ProfileMenuLabels>>({});

  /** The next-step button under the bar. */
  readonly continue = output<void>();
  /** After an action is clicked or activated with Enter or Space (your own `(click)` runs first). Close an enclosing dropdown here. */
  readonly itemSelect = output<HTMLElement>();

  protected readonly l = computed(() => ({ ...LABELS, ...this.labels() }));
  protected readonly items = contentChildren(UiProfileMenuItem, { descendants: true });
  private readonly enabled = computed(() => this.items().filter((i) => !i.disabled() && !(i.el as HTMLButtonElement).disabled));
  /** The item that was focused last. */
  readonly active = signal<UiProfileMenuItem | null>(null);
  /** The one item in the Tab order: the last one focused, or the first enabled one. */
  readonly stop = computed(() => {
    const a = this.active();
    return a && this.enabled().includes(a) ? a : this.enabled()[0];
  });
  protected readonly progress = computed(() => {
    const s = this.setup();
    const total = Math.round(s?.total ?? 0);
    if (!s || !(total > 0)) return null;
    return { done: Math.min(total, Math.max(0, Math.round(s.done || 0))), total, next: s.next };
  });
  protected readonly seen = signal(false);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly doc = inject(DOCUMENT);
  private readonly bar = viewChild<ElementRef<HTMLElement>>('bar');
  private typed = '';
  private typedAt = 0;

  constructor() {
    afterRenderEffect((onCleanup) => {
      const el = this.bar()?.nativeElement;
      if (!el || this.seen()) return;
      const IO = this.doc.defaultView?.IntersectionObserver;
      if (!IO) {
        this.seen.set(true);
        return;
      }
      const io = new IO((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          this.seen.set(true);
        }
      });
      io.observe(el);
      onCleanup(() => io.disconnect());
    });
    afterNextRender(() => {
      if (!isDevMode()) return;
      if (!this.name()?.trim()) console.warn('ui-profile-menu: give it the signed-in person\'s name.', this.host);
      if (this.items().length && !this.l().menu.trim()) console.warn('ui-profile-menu: labels.menu is empty, so the menu has no name.', this.host);
      for (const i of this.items()) {
        if (!i.el.textContent?.trim() && !i.el.hasAttribute('aria-label')) console.warn('uiProfileMenuItem: an action with only an icon needs an aria-label.', i.el);
      }
    });
  }

  /** Moves focus to the first action, for a dropdown that has just opened. */
  focusFirst() {
    this.enabled()[0]?.el.focus();
  }

  protected key(e: KeyboardEvent) {
    const all = this.enabled();
    const cur = all.findIndex((i) => i.el === e.target);
    if (cur < 0 || e.altKey || e.ctrlKey || e.metaKey) return;
    const n = all.length;
    const step: Record<string, number> = { ArrowDown: cur + 1, ArrowUp: cur - 1 + n, Home: 0, End: n - 1 };
    let to = e.key in step ? step[e.key] % n : -1;
    if (e.key === ' ' && all[cur].el.localName === 'a') {
      e.preventDefault();
      all[cur].el.click();
      return;
    }
    if (to < 0 && e.key.length === 1 && e.key !== ' ') {
      const now = Date.now();
      this.typed = (now - this.typedAt > 500 ? '' : this.typed) + e.key.toLowerCase();
      this.typedAt = now;
      const same = [...this.typed].every((c) => c === this.typed[0]);
      const q = same ? this.typed[0] : this.typed;
      const from = same || this.typed.length === 1 ? cur + 1 : cur;
      for (let k = 0; k < n && to < 0; k++) {
        const i = (from + k) % n;
        if (all[i].el.textContent?.trim().toLowerCase().startsWith(q)) to = i;
      }
      if (to < 0) return;
    }
    if (to < 0) return;
    e.preventDefault();
    all[to].el.focus();
  }

  protected clicked(e: MouseEvent) {
    const item = this.items().find((i) => i.el.contains(e.target as Node));
    if (!item) return;
    if (item.disabled()) {
      e.preventDefault();
      return;
    }
    this.itemSelect.emit(item.el);
  }
}
