// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Notification Stack, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens and .ui-btn-icon / .ui-sr), which `npx ochreui init` adds once.
 *
 * <ui-notification-stack [(notices)]="notices" (dismissed)="markRead($event)" (action)="open($event)" />
 * A small deck of notice cards, front first. Only the front card is readable and focusable; the next two
 * peek out below it as blank edges. Its × flicks it aside, the deck settles forward, and the list is written
 * back without it. Nothing times out: place the stack where it should live, such as a corner of your app.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-notification-stack-width    widest the stack gets (default 380px; it shrinks to its container)
 *   --ui-notification-stack-radius   card corners (default 10px; Classic 20px)
 *   --ui-notification-stack-peek     how far each back card shows below the one in front (default 12px)
 *   --ui-notification-stack-scale    how much narrower each back card is (default 0.05)
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  afterNextRender,
  afterRenderEffect,
  computed,
  effect,
  inject,
  Injector,
  input,
  isDevMode,
  model,
  output,
  signal,
} from '@angular/core';

export type NoticePattern = 'rings' | 'grid' | 'rays' | 'none';

export interface UiNoticeAction {
  label: string;
  /** Renders a link; without it the action is a button that emits `(action)`. */
  href?: string;
  /** Opens the link in a new tab, with an arrow after the label. */
  external?: boolean;
}

export interface UiNotice {
  /** Unique within the stack. */
  id: string;
  badge?: string;
  title: string;
  text?: string;
  action?: UiNoticeAction;
  pattern?: NoticePattern;
}

export interface NotificationStackLabels {
  /** The region's name, with the number of notices. */
  region: (count: number) => string;
  /** The × button's name. */
  dismiss: (title: string) => string;
  /** Read after an external link's label. */
  newTab: string;
  /** Announced when the last notice is dismissed. */
  empty: string;
}

const LABELS: NotificationStackLabels = {
  region: (n) => `Notifications, ${n}`,
  dismiss: (title) => `Dismiss ${title}`,
  newTab: '(opens in a new tab)',
  empty: 'No more notifications',
};

const VISIBLE = 3;

let nextId = 0;

@Component({
  selector: 'ui-notification-stack',
  host: {
    class: 'ui-notification-stack',
    tabindex: '-1',
    style: 'display: block; inline-size: min(var(--ui-notification-stack-width, 380px), 100%); outline: none; color: var(--ui-text); font: var(--ui-text-base) / var(--ui-leading-base) var(--ui-font-sans)',
    '[attr.data-empty]': 'count() ? null : ""',
    '[attr.data-ready]': 'ready() || null',
  },
  template: `
    <section class="deck" [attr.aria-label]="l().region(count())" [style.--_n]="peeks()" [style.--_fh]="frontH() + 'px'"
      style="position: relative; block-size: calc(var(--_fh) + var(--_p) * var(--_n)); container-type: inline-size">
      @for (c of cards(); track c.n.id) {
        <article [attr.aria-labelledby]="uid + c.n.id" [attr.data-depth]="c.d" [attr.data-leaving]="c.out || null"
          [attr.aria-hidden]="c.d || c.out ? 'true' : null" [attr.inert]="c.d || c.out ? '' : null" [style.--_d]="c.d"
          style="position: absolute; inset: 0 0 auto; z-index: var(--_z, calc(10 - var(--_d))); box-sizing: border-box; overflow: hidden; border: calc(1px * var(--_t)) solid var(--ui-border); border-radius: var(--ui-notification-stack-radius, calc(var(--ui-radius-md) + 2px + 10px * var(--_t))); background: var(--ui-bg-surface); box-shadow: 0 0 0 calc(.5px * var(--_f)) color-mix(in srgb, var(--ui-bg-muted) 88%, var(--ui-bg-surface)), 0 calc(1px * var(--_f)) calc(1px * var(--_f)) calc(-1px * var(--_f)) var(--_s), 0 1px 2px var(--_s), 0 calc(8px * var(--_t)) calc(24px * var(--_t)) var(--_s); opacity: var(--_o, 1); transform: var(--_tf, translateY(calc(var(--_d) * var(--_p))) scale(calc(1 - var(--_d) * var(--ui-notification-stack-scale, .05)))); transform-origin: 50% 100%; transition: transform var(--_tt, calc(460ms * var(--_ms))) var(--ui-ease-out), opacity calc(240ms * var(--_ms)) ease">
          @if (c.n.pattern && c.n.pattern !== 'none') {
            <svg class="pattern" viewBox="0 0 220 160" aria-hidden="true"
              style="position: absolute; inset-block-start: 0; inset-inline-end: 0; inline-size: 220px; block-size: 160px; fill: none; stroke: color-mix(in srgb, var(--ui-border) 80%, transparent); mask: radial-gradient(farthest-corner at 100% 0, black 15%, transparent 75%); --_dot: color-mix(in srgb, color-mix(in srgb, var(--ui-hue-blue) 54%, transparent) calc(100% * var(--_f)), var(--ui-border-strong))">
              @switch (c.n.pattern) {
                @case ('rings') {
                  <circle cx="192" cy="18" r="38" /><circle cx="192" cy="18" r="80" /><circle cx="192" cy="18" r="118" />
                  <path d="M88 58H220M150 0V112M220-12 96 112" /><circle cx="150" cy="58" r="4" style="fill: var(--_dot); stroke: none" />
                }
                @case ('grid') {
                  <rect x="114" y="44" width="30" height="30" style="fill: color-mix(in srgb, var(--_dot) 10%, transparent); stroke: none" />
                  <path d="M24 0V160M54 0V160M84 0V160M114 0V160M144 0V160M174 0V160M204 0V160M0 14H220M0 44H220M0 74H220M0 104H220M0 134H220" />
                  <circle cx="144" cy="44" r="4" style="fill: var(--_dot); stroke: none" />
                }
                @case ('rays') {
                  <path d="M214 6 193 245M214 6 132 232M214 6 76 203M214 6 30 160M214 6-4 107M214 6-22 48M214 6-25-15" />
                  <circle cx="214" cy="6" r="128" /><circle cx="143.5" cy="65" r="4" style="fill: var(--_dot); stroke: none" />
                }
              }
            </svg>
          }
          <div class="body" style="position: relative; padding-block: calc(var(--ui-space-3) + 6px * var(--_t) - var(--_k)) calc(var(--ui-space-4) + 4px * var(--_t) - var(--_k)); padding-inline: calc(var(--ui-space-4) + 4px * var(--_t) - var(--_k)) calc(var(--ui-space-3) + 8px * var(--_t) - var(--_k))">
            <div [style.margin-block-end]="c.n.badge ? 'calc(var(--ui-space-2) + 6px * var(--_t))' : 'calc(1px * var(--_t) - 26px)'"
              style="display: flex; align-items: center; gap: var(--ui-space-2); min-block-size: calc(28px - 2px * var(--_t))">
              @if (c.n.badge) {
                <span class="badge" dir="auto" style="overflow: hidden; padding: 2px calc(6px + 3px * var(--_t)); border-radius: calc(5px + 20px * var(--_t)); background: color-mix(in srgb, var(--ui-bg-muted) calc(75% * var(--_f)), transparent); box-shadow: inset 0 0 0 calc(1px * var(--_t)) var(--ui-border); color: color-mix(in srgb, var(--ui-text) calc(25% * var(--_t)), var(--ui-text-muted)); font: var(--ui-weight-medium) calc(var(--ui-text-xs) - 1px * var(--_f)) / calc(var(--ui-leading-xs) + 2px * var(--_t)) var(--ui-font-sans); letter-spacing: calc(.05em + .01em * var(--_t)); text-transform: uppercase; text-overflow: ellipsis; white-space: nowrap">{{ c.n.badge }}</span>
              }
              <button type="button" class="ui-btn-icon x" [attr.aria-label]="l().dismiss(c.n.title)" (click)="dismiss(c.n, $event)"
                style="--_s: var(--_xs, 28px); position: relative; margin-block: calc(var(--_xm, 0px) - 2px * var(--_t)) var(--_xm, 0px); margin-inline: auto calc(var(--_xm, 0px) - 6px * var(--_t)); border-radius: calc(var(--ui-radius-sm) + 2px * var(--_t)); transition-duration: calc(140ms * var(--_ms))">
                <svg class="ui-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
              </button>
            </div>
            <h3 [id]="uid + c.n.id" dir="auto" [style.padding-inline-end]="c.n.badge ? null : '36px'"
              style="margin: 0; padding-inline-end: calc(4px * var(--_f)); font: var(--ui-weight-medium) calc(var(--ui-text-md) + 1px + 1px * var(--_t)) / calc(var(--ui-leading-lg) - 2px * var(--_t)) var(--ui-font-sans); letter-spacing: calc(-.01em * var(--_t)); overflow-wrap: anywhere">{{ c.n.title }}</h3>
            @if (c.n.text) {
              <p dir="auto" style="max-inline-size: calc(24em - 2.55em * var(--_t)); margin: calc(2px + 4px * var(--_t)) 0 0; color: color-mix(in srgb, var(--_pt) calc(100% * var(--_t)), var(--ui-text-muted)); font-size: calc(var(--ui-text-base) + 1px * var(--_t)); line-height: calc(var(--ui-leading-base) + 1px * var(--_t)); white-space: pre-line">{{ c.n.text }}</p>
            }
            @if (c.n.action; as a) {
              @if (a.href) {
                <a class="act" [href]="a.href" [attr.target]="a.external ? '_blank' : null" [attr.rel]="a.external ? 'noopener noreferrer' : null"
                  [style.padding-inline-end]="a.external ? 'calc(7px + 4px * var(--_t))' : null" dir="auto" (click)="action.emit(c.n)">{{ a.label }}@if (a.external) {<span class="ui-sr"> {{ l().newTab }}</span>
                  <svg class="ui-icon" viewBox="0 0 16 16" aria-hidden="true" style="inline-size: calc(16px - 2px * var(--_t)); block-size: calc(16px - 2px * var(--_t)); color: color-mix(in srgb, var(--ui-icon) calc(100% * var(--_f)), currentColor)"><path d="M5 11l6-6M6 5h5v5" /></svg>}</a>
              } @else {
                <button type="button" class="act" dir="auto" (click)="action.emit(c.n)">{{ a.label }}</button>
              }
            }
          </div>
        </article>
      }
    </section>
    <span class="ui-sr" aria-live="polite">{{ said() }}</span>
  `,
  styles: `
    :host::before { content: 'x x x x x x x x' / ''; display: block; block-size: 0; overflow: hidden; font-size: 0; word-spacing: calc(var(--ui-notification-stack-width, 380px) / 7); }
    :host {
      --_t: var(--ui-look-tray, 0);
      --_f: calc(1 - var(--_t));
      --_p: var(--ui-notification-stack-peek, 12px);
      --_ms: var(--ui-motion-scale);
      --_s: color-mix(in srgb, var(--ui-gray-1000) 6%, transparent);
      --_k: 0px;
      --_pt: var(--ui-text-placeholder);
    }
    @media (prefers-contrast: more) { :host { --_pt: var(--ui-text); } }
    :host([data-ready]) .deck { transition: block-size calc(460ms * var(--_ms)) var(--ui-ease-out); }
    [data-leaving] { --_z: 7; --_o: 0; --_tf: translateX(calc(40px * var(--_dir, 1))) scale(.98); --_tt: calc(320ms * var(--_ms)); pointer-events: none; }
    :host(:dir(rtl)) { --_dir: -1; }
    :host(:dir(rtl)) .pattern { scale: -1 1; }
    .body, .pattern { transition: opacity calc(260ms * var(--_ms)) ease; }
    :is([data-leaving], [data-depth]:not([data-depth='0'])) :is(.body, .pattern) { opacity: 0; }
    [data-depth]:not([data-depth='0']) { block-size: var(--_fh); }
    @container (max-width: 340px) { .body { --_k: calc(2px * var(--_f)); } }
    @media (hover: hover) { .x:hover { background: color-mix(in srgb, var(--ui-text) calc(4.5% + 2.5% * var(--_t)), transparent); } }
    .x:focus-visible, .act:focus-visible { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    .act {
      --_ab: light-dark(var(--ui-bg-surface), var(--ui-bg-subtle));
      --_ad: calc((140ms + 20ms * var(--_t)) * var(--_ms));
      display: inline-flex;
      align-items: center;
      gap: calc(6px + 2px * var(--_t));
      box-sizing: border-box;
      max-inline-size: 100%;
      block-size: calc(28px + 4px * var(--_t));
      margin-block-start: calc(var(--ui-space-3) + 4px * var(--_t));
      padding: 0 calc(9px + 2px * var(--_t));
      border: 1px solid color-mix(in srgb, var(--ui-border) calc(100% * var(--_t)), transparent);
      border-radius: calc(var(--ui-radius-sm) + 3px * var(--_t));
      background: var(--_ab);
      box-shadow: 0 0 0 calc(1px * var(--_f)) color-mix(in srgb, var(--ui-text) 7%, transparent), 0 1px var(--_ab2, 2px) var(--_s);
      color: var(--ui-text);
      font: var(--ui-weight-medium) var(--ui-text-base) / var(--ui-leading-base) var(--ui-font-sans);
      text-decoration: none;
      white-space: nowrap;
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
      transition: background-color var(--_ad), box-shadow var(--_ad), color var(--_ad), transform calc(160ms * var(--_ms));
      transition-timing-function: var(--ui-ease-out);
    }
    @media (hover: hover) {
      .act:hover {
        background: color-mix(in srgb, var(--ui-text) calc(4% * var(--_t)), var(--_ab));
        --_ab2: calc(2px + 1px * var(--_f));
        color: color-mix(in srgb, var(--ui-text) calc(100% - 8% * var(--_t)), transparent);
      }
    }
    .act:active { transform: scale(calc(.97 + .01 * var(--_t))); }
    @media (pointer: coarse) {
      .x { --_xs: calc(36px - 8px * var(--_t)); --_xm: calc(-4px * var(--_f)); }
      .x::after { content: ''; position: absolute; inset: calc(-4px * var(--_t)); }
      .act { block-size: calc(36px - 4px * var(--_t)); }
    }
    @media (forced-colors: active) {
      article, .badge { outline: 1px solid CanvasText; outline-offset: -1px; }
      .pattern { display: none; }
    }
  `,
})
export class UiNotificationStack {
  /** The cards, front first. Bind `[(notices)]` and dismissed notices leave your list after their exit. */
  readonly notices = model<readonly UiNotice[]>([]);
  /** Your own words for the region, the × button, the new-tab hint and the empty announcement. */
  readonly labels = input<Partial<NotificationStackLabels>>({});

  /** A notice's × was used. Emitted at once; the card is removed from `notices` when its exit ends. */
  readonly dismissed = output<UiNotice>();
  /** A notice's action was clicked or tapped. Links also navigate. It does not dismiss the card. */
  readonly action = output<UiNotice>();

  protected readonly uid = `ui-notice-${nextId++}-`;
  protected readonly l = computed(() => ({ ...LABELS, ...this.labels() }));
  private readonly leaving = signal<ReadonlySet<string>>(new Set());
  protected readonly cards = computed(() => {
    const out: { n: UiNotice; d: number; out: boolean }[] = [];
    let d = 0;
    for (const n of this.notices()) {
      const gone = this.leaving().has(n.id);
      if (gone) out.push({ n, d: 0, out: true });
      else if (d < VISIBLE) out.push({ n, d: d++, out: false });
    }
    return out;
  });
  protected readonly count = computed(() => this.notices().filter((n) => !this.leaving().has(n.id)).length);
  protected readonly peeks = computed(() => Math.max(0, Math.min(this.count(), VISIBLE) - 1));
  protected readonly frontH = signal(0);
  protected readonly ready = signal(false);
  protected readonly said = signal('');

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly view = inject(DOCUMENT).defaultView;
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();

  constructor() {
    const resize = this.view?.ResizeObserver ? new this.view.ResizeObserver(() => this.measure()) : null;
    afterRenderEffect(() => {
      this.cards();
      resize?.disconnect();
      const front = this.front();
      if (front) resize?.observe(front);
      this.measure();
    });
    effect(() => {
      if (this.count()) this.said.set('');
    });
    inject(DestroyRef).onDestroy(() => {
      resize?.disconnect();
      this.timers.forEach(clearTimeout);
    });
    if (isDevMode()) {
      effect(() => {
        const ids = this.notices().map((n) => n.id);
        if (new Set(ids).size !== ids.length) console.warn('ui-notification-stack: notice ids must be unique.', ids);
        if (this.notices().some((n) => !n.title?.trim())) console.warn('ui-notification-stack: every notice needs a title; it names the card and its × button.', this.host);
      });
    }
  }

  protected dismiss(n: UiNotice, event: Event) {
    const card = (event.currentTarget as HTMLElement).closest('article');
    const focused = !!card?.contains(this.host.ownerDocument.activeElement);
    this.leaving.update((s) => new Set(s).add(n.id));
    this.dismissed.emit(n);
    if (focused) {
      afterNextRender(() => (this.front()?.querySelector<HTMLElement>('.x') ?? this.host).focus(), { injector: this.injector });
    }
    const scale = parseFloat(this.view?.getComputedStyle(this.host).getPropertyValue('--ui-motion-scale') ?? '');
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      this.leaving.update((s) => {
        const next = new Set(s);
        next.delete(n.id);
        return next;
      });
      this.notices.update((list) => list.filter((x) => x.id !== n.id));
      if (!this.count()) this.said.set(this.l().empty);
    }, 350 * (isNaN(scale) ? 1 : scale));
    this.timers.add(timer);
  }

  private front() {
    return this.host.querySelector<HTMLElement>('article[data-depth="0"]:not([data-leaving])');
  }

  private measure() {
    this.frontH.set(this.front()?.offsetHeight ?? 0);
    if (!this.ready() && this.frontH()) setTimeout(() => this.ready.set(true));
  }
}
