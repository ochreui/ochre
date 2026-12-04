// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Tips Panel, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens and .ui-sr), which `npx ochreui init` adds once.
 *
 * <ui-tips-panel title="Get started" closable (closed)="hide()">
 *   <ui-tip title="Invite teammates" action="Invite" doneLabel="Invite sent" (taken)="invite()">Reviews and comments in one place.</ui-tip>
 *   <ui-tip title="Upgrade" action="See plans" doneLabel="Opened" primary>Unlimited projects and guests.</ui-tip>
 * </ui-tips-panel>
 * A card with a grid of short tips, one action each. Taking a tip swaps its button for a done line
 * and tints the card; the header counts how many are done. The list scrolls past a maximum height.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-tips-panel-max-height  the most the list grows before it scrolls (default 420px)
 *   --ui-tips-panel-radius      outer corners (default 10px; Classic a 22px tray)
 *   --ui-tips-panel-done        the done line (default green; Classic blue)
 *   --ui-tips-panel-done-bg     the tint of a taken tip (default a faint grey wash)
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  booleanAttribute,
  computed,
  contentChildren,
  inject,
  input,
  isDevMode,
  model,
  numberAttribute,
  output,
  signal,
  viewChild,
} from '@angular/core';

export interface TipsPanelLabels {
  /** After the count: "2/9 done". */
  done: string;
  /** What screen readers hear when the count changes. */
  count: (done: number, total: number) => string;
  /** The done line of a tip without its own `doneLabel`. */
  defaultDone: string;
  /** The button in the last row, when `closable`. */
  close: string;
}

const LABELS: TipsPanelLabels = {
  done: 'done',
  count: (n, total) => `${n} of ${total} done`,
  defaultDone: 'Done',
  close: 'Close',
};

const BTN =
  'box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; block-size: auto; min-block-size: var(--_bh); margin: 0; padding: calc(3px + 1px * var(--_t)) calc(9px + 2px * var(--_t)); border: 1px solid var(--_bc, transparent); border-radius: calc(6px + 3px * var(--_t)); background: var(--_g, none) var(--_b, color-mix(in srgb, var(--_w, var(--_bf)) calc(100% * var(--_t)), var(--_bf))); box-shadow: var(--_sh, 0 0 0 calc(.5px + .5px * var(--_t)) color-mix(in srgb, var(--ui-border) calc(100% * var(--_t)), var(--_rc, var(--_e))), 0 var(--_y) var(--_y) calc(-1 * var(--_y)) var(--_s), 0 1px var(--_bl, 2px) var(--_s)); color: var(--_fg, var(--ui-text)); font: inherit; font-weight: calc(500 - 100 * var(--_t)); text-align: center; overflow-wrap: anywhere; cursor: pointer; -webkit-tap-highlight-color: transparent; transition: background-color var(--_d), box-shadow var(--_d), transform calc(160ms * var(--_ms)) var(--ui-ease-out)';

let nextId = 0;

/** One tip inside a `<ui-tips-panel>`. Its content is the description, so it may hold a `<kbd>` or a link. */
@Component({
  selector: 'ui-tip',
  host: {
    role: 'listitem',
    '[attr.title]': 'null',
    '[attr.data-done]': 'done() ? "" : null',
    '[style.--_i]': 'index()',
  },
  template: `
    <p class="t" dir="auto">{{ title() }}</p>
    <p class="d" dir="auto"><ng-content /></p>
    @if (done()) {
      <span #ok class="ok" role="status" tabindex="-1" [class.live]="live()">
        <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7.5" /><path d="M5 8.3l2 2 4-4.3" /></svg>
        <span dir="auto">{{ doneText() }}</span>
      </span>
    } @else {
      <button type="button" class="btn" [class.pri]="primary()" dir="auto" style="${BTN}" (click)="take()">{{ action() }}</button>
    }
  `,
  styles: `
    :host {
      --_ok: var(--ui-tips-panel-done, color-mix(in srgb, light-dark(oklch(from var(--ui-hue-blue) calc(l - .06) calc(c - .06) calc(h - 14)), oklch(from var(--ui-hue-blue) calc(l - .02) c calc(h - 14))) calc(100% * var(--_t)), color-mix(in srgb, var(--ui-success) 80%, var(--ui-hue-green))));
      --_te: color-mix(in srgb, color-mix(in srgb, var(--ui-border) 80%, var(--ui-bg-surface)) calc(100% * var(--_t)), var(--_e));
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      min-inline-size: 0;
      box-sizing: border-box;
      padding: calc(12px + 4px * var(--_t)) calc(12px + 4px * var(--_t)) calc(12px + 2px * var(--_t));
      border: calc(1px * var(--_t)) solid var(--_te);
      border-radius: calc(8px + 6px * var(--_t));
      background: var(--ui-bg-surface);
      box-shadow: inset 0 0 0 calc(.5px * var(--_f)) var(--_te);
      transition: background-color var(--_tt), border-color var(--_tt), box-shadow var(--_tt);
      animation: tip-in calc(480ms * var(--_ms)) var(--ui-ease-out) calc((80ms + 50ms * var(--_i, 0)) * var(--_ms)) both;
      --_tt: calc(260ms * var(--_ms)) var(--ui-ease-out);
    }
    :host([data-done]) {
      --_te: color-mix(in srgb, color-mix(in srgb, var(--ui-border) 80%, var(--ui-bg-surface)) calc(100% * var(--_t)), var(--ui-border));
      background: var(--ui-tips-panel-done-bg, light-dark(color-mix(in srgb, var(--ui-text) 2.5%, var(--ui-bg-surface)), color-mix(in srgb, var(--ui-text) 4%, var(--ui-bg-surface))));
    }
    @keyframes tip-in { from { opacity: 0; translate: 0 4px; } }
    @keyframes pop { from { opacity: 0; scale: .94; } }
    p { margin: 0; max-inline-size: 100%; overflow-wrap: anywhere; }
    .t { font-size: calc(13px + 1px * var(--_t)); font-weight: var(--ui-weight-medium); }
    .d { flex: 1 0 auto; margin: calc(2px + 4px * var(--_t)) 0 calc(12px + 2px * var(--_t)); color: var(--ui-text-muted); }
    .ok { display: inline-flex; align-items: center; gap: var(--ui-space-1-5); min-block-size: var(--_bh); color: var(--_ok); font-weight: var(--ui-weight-medium); overflow-wrap: anywhere; outline: none; }
    .live { animation: pop calc(360ms * var(--_ms)) var(--ui-ease-out); }
    svg { flex: none; inline-size: 16px; block-size: 16px; fill: currentColor; }
    path { fill: none; stroke: var(--ui-bg-surface); stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
    .pri {
      --_fg: var(--ui-text-on-neutral);
      --_b: color-mix(in srgb, var(--ui-bg-neutral-solid) calc(var(--_a, 95%) + (100% - var(--_a, 95%)) * var(--_t)), var(--ui-bg-surface));
      --_g: linear-gradient(color-mix(in srgb, var(--ui-gray-0) calc(12% * var(--_t)), transparent), color-mix(in srgb, var(--ui-gray-1000) calc(5% * var(--_t)), transparent));
      --_sh: 0 0 0 calc(1px * var(--_t)) var(--ui-gray-1000), 0 calc(2px * var(--_t)) calc(4px * var(--_t)) color-mix(in srgb, var(--ui-gray-1000) calc(16% * var(--_t)), transparent), inset 0 calc(1px * var(--_t)) color-mix(in srgb, var(--ui-gray-0) calc(14% * var(--_t)), transparent);
    }
    @media (hover: hover) {
      .btn:hover { --_bl: 3px; --_rc: var(--ui-border); --_w: light-dark(color-mix(in srgb, var(--ui-text) 3%, var(--ui-bg-surface)), color-mix(in srgb, var(--ui-text) 9%, var(--ui-bg-surface))); }
      .pri:hover { --_a: 80%; }
      .btn:active { transform: scale(.98); }
    }
    .btn:focus-visible { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    @media (prefers-reduced-motion: reduce) {
      :host, .live { animation: none; }
    }
    @media (forced-colors: active) {
      :host { border: 1px solid CanvasText; }
      .btn { --_bc: ButtonText; }
    }
  `,
})
export class UiTip {
  /** The tip in a few words. */
  readonly title = input.required<string>();
  /** The button's text: a verb, such as "Invite" or "Turn on". */
  readonly action = input.required<string>();
  /** What the done line says once the tip is taken, in the past tense: "Invite sent". */
  readonly doneLabel = input<string>();
  /** A solid button, for the one tip you want people to notice. */
  readonly primary = input(false, { transform: booleanAttribute });
  /** Whether the tip has been taken. Bind `[(done)]` to keep it across visits. */
  readonly done = model(false);
  /** Fires when someone takes the tip: run the action here. */
  readonly taken = output<void>();

  private readonly panel = inject(UiTipsPanel, { optional: true });
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly doc = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly okEl = viewChild<ElementRef<HTMLElement>>('ok');
  protected readonly live = signal(false);
  protected readonly index = computed(() => Math.max(0, this.panel?.tips().indexOf(this) ?? 0));
  protected readonly doneText = computed(() => this.doneLabel() || this.panel?.text().defaultDone || LABELS.defaultDone);

  constructor() {
    if (isDevMode()) {
      afterNextRender(() => {
        if (!this.title()?.trim() || !this.action()?.trim()) console.warn('ui-tip: give every tip a title and an action, or screen readers have nothing to say.', this.el);
      });
    }
  }

  protected take() {
    if (this.done()) return;
    const focused = this.el.contains(this.doc.activeElement);
    this.live.set(true);
    this.done.set(true);
    this.taken.emit();
    if (focused) afterNextRender(() => this.okEl()?.nativeElement.focus({ preventScroll: true }), { injector: this.injector });
  }
}

/** The card around the tips: a header with the count, the scrolling grid and an optional Close row. */
@Component({
  selector: 'ui-tips-panel',
  host: {
    role: 'region',
    '[attr.aria-labelledby]': 'uid',
    '[attr.title]': 'null',
    '[attr.data-closing]': 'closing() ? "" : null',
    '[attr.hidden]': 'open() ? null : ""',
    '[inert]': 'closing()',
  },
  template: `
    <header class="head">
      <div class="h" role="heading" dir="auto" [attr.aria-level]="headingLevel()" [id]="uid">{{ title() }}</div>
      <span class="n" dir="auto" aria-hidden="true">{{ doneCount() }}/{{ tips().length }} {{ text().done }}</span>
      <span class="ui-sr" aria-live="polite" aria-atomic="true">{{ text().count(doneCount(), tips().length) }}</span>
    </header>
    <div class="sc">
      <div class="grid" role="list"><ng-content select="ui-tip" /></div>
    </div>
    @if (closable()) {
      <footer class="foot">
        <button type="button" class="btn" dir="auto" style="${BTN}" (click)="close()">{{ text().close }}</button>
      </footer>
    }
  `,
  styles: `
    :host::before { content: 'x x x x x x x x' / ''; display: block; block-size: 0; overflow: hidden; font-size: 0; word-spacing: calc(720px / 7); }
    :host {
      --_t: var(--ui-look-tray, 0);
      --_f: calc(1 - var(--_t));
      --_y: calc(1px * var(--_f));
      --_ms: var(--ui-motion-scale);
      --_s: color-mix(in srgb, var(--ui-gray-1000) 6%, transparent);
      --_e: color-mix(in srgb, var(--ui-bg-muted) 88%, var(--ui-bg-surface));
      --_bf: light-dark(var(--ui-bg-surface), color-mix(in srgb, var(--ui-text) 5%, var(--ui-bg-surface)));
      --_bh: calc(28px + 2px * var(--_t));
      --_d: calc((140ms + 20ms * var(--_t)) * var(--_ms)) var(--ui-ease-out);
      display: flex;
      flex-direction: column;
      inline-size: min(720px, 100%);
      box-sizing: border-box;
      padding: calc(6px * var(--_t));
      border-radius: var(--ui-tips-panel-radius, calc(10px + 12px * var(--_t)));
      background: color-mix(in srgb, var(--ui-tray-bg) calc(100% * var(--_t)), var(--ui-bg-surface));
      box-shadow: 0 0 0 calc(.5px * var(--_f)) var(--_e), 0 var(--_y) var(--_y) calc(-1 * var(--_y)) var(--_s), 0 var(--_y) calc(2 * var(--_y)) var(--_s);
      color: var(--ui-text);
      font: var(--ui-text-base) / var(--ui-leading-base) var(--ui-font-sans);
      transition: opacity calc(260ms * var(--_ms)) ease, scale calc(320ms * var(--_ms)) var(--ui-ease-out);
    }
    :host([hidden]) { display: none; }
    :host([data-closing]) { opacity: 0; scale: .98; }
    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--ui-space-3);
      padding: calc(12px + 1px * var(--_t)) calc(16px + 4px * var(--_t)) 12px;
      border-block-end: calc(1px * var(--_f)) solid var(--ui-border);
    }
    .h { min-inline-size: 0; font-size: calc(15px + 1px * var(--_t)); line-height: calc(24px - 2px * var(--_t)); font-weight: calc(500 + 100 * var(--_t)); letter-spacing: calc(-.01em * var(--_t)); overflow-wrap: anywhere; }
    .n { flex: none; color: var(--ui-text-muted); font-size: calc(12px + 1px * var(--_t)); line-height: calc(16px + 2px * var(--_t)); font-variant-numeric: tabular-nums; }
    .sc {
      container-type: inline-size;
      box-sizing: border-box;
      max-block-size: var(--ui-tips-panel-max-height, 420px);
      overflow-y: auto;
      scrollbar-width: thin;
      border: calc(1px * var(--_t)) solid var(--ui-border);
      border-radius: calc(16px * var(--_t));
      background: var(--ui-bg-surface);
      box-shadow: 0 calc(1px * var(--_t)) calc(2px * var(--_t)) color-mix(in srgb, var(--_s) calc(100% * var(--_t)), transparent);
    }
    .grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: calc(8px + 4px * var(--_t)); padding: calc(12px + 2px * var(--_t)); }
    @container (width <= 560px) { .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @container (width <= 380px) { .grid { grid-template-columns: minmax(0, 1fr); } }
    .foot { display: flex; justify-content: flex-end; padding: 8px; border-block-start: 1px solid var(--ui-border); }
    @container style(--ui-look-tray: 1) {
      .foot { justify-content: flex-start; padding: 8px 10px 10px; border: 0; }
    }
    @media (hover: hover) {
      .btn:hover { --_bl: 3px; --_rc: var(--ui-border); --_w: light-dark(color-mix(in srgb, var(--ui-text) 3%, var(--ui-bg-surface)), color-mix(in srgb, var(--ui-text) 9%, var(--ui-bg-surface))); }
      .btn:active { transform: scale(.98); }
    }
    .btn:focus-visible { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    @media (pointer: coarse) { :host { --_bh: 34px; } }
    @media (forced-colors: active) {
      :host { border: 1px solid CanvasText; }
      .btn { --_bc: ButtonText; }
    }
  `,
})
export class UiTipsPanel {
  /** The heading at the top of the card. */
  readonly title = input('Tips');
  /** The heading level, so the card fits your page's outline. */
  readonly headingLevel = input(3, { transform: numberAttribute });
  /** Shows a Close button in the last row. */
  readonly closable = input(false, { transform: booleanAttribute });
  /** Whether the card is shown. Close sets it to false after the exit; bind `[(open)]` to bring it back. */
  readonly open = model(true);
  /** Every visible and spoken string, for translation. */
  readonly labels = input<Partial<TipsPanelLabels>>({});
  /** Fires once the card has faded out after Close. */
  readonly closed = output<void>();

  readonly tips = contentChildren(UiTip);
  readonly text = computed(() => ({ ...LABELS, ...this.labels() }));
  protected readonly doneCount = computed(() => this.tips().filter((t) => t.done()).length);
  protected readonly closing = signal(false);
  protected readonly uid = `ui-tips-panel-${nextId++}`;

  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly doc = inject(DOCUMENT);
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
    if (isDevMode()) {
      afterNextRender(() => {
        if (!this.title().trim()) console.warn('ui-tips-panel: give it a title; it names the region for screen readers.', this.el);
      });
    }
  }

  /** Fades the card out, then sets `open` to false and emits `closed`. */
  close() {
    if (this.closing() || !this.open()) return;
    this.closing.set(true);
    const scale = parseFloat(this.doc.defaultView?.getComputedStyle(this.el).getPropertyValue('--ui-motion-scale') ?? '');
    this.timer = setTimeout(() => {
      this.closing.set(false);
      this.open.set(false);
      this.closed.emit();
    }, 320 * (Number.isFinite(scale) ? scale : 1));
  }
}
