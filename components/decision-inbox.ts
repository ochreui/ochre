// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Decision Inbox, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens, .ui-sr, .ui-icon and the ui-rise keyframes), which `npx ochreui init` adds once.
 *
 * <ui-decision-inbox [decisions]="decisions()" (decided)="save($event.decision.id, $event.answer)" />
 * Open decisions, each with two answers. A click shows the chosen answer in green, holds it for a moment,
 * then folds the decision away. When none are left, the card says so.
 * You may drop the decision from your array inside (decided): the card still confirms and folds it.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-decision-inbox-radius      corners (default 10px; Classic a 16px panel in a 22px tray)
 *   --ui-decision-inbox-pending     header accent while decisions wait (default amber; Classic orange text)
 *   --ui-decision-inbox-confirm-fg  the chosen answer and the "all caught up" check (default green)
 *   --ui-decision-inbox-confirm-bg  the tint behind the chosen answer (default a pale green; none in Classic)
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  isDevMode,
  numberAttribute,
  output,
  signal,
} from '@angular/core';

export interface Decision {
  id: string;
  /** The question. */
  title: string;
  /** One quiet line: the evidence or the cost. */
  detail?: string;
  /** Label of the solid answer. */
  primary: string;
  /** Label of the outlined answer. */
  secondary: string;
  /** Starts folded to its title; it opens on click, or once the decision before it is answered. */
  collapsed?: boolean;
}

export type DecisionAnswer = 'primary' | 'secondary';

export interface DecisionEvent {
  decision: Decision;
  answer: DecisionAnswer;
}

export interface DecisionInboxLabels {
  /** The header while decisions wait. */
  pending: (count: number) => string;
  /** The header when none are left. */
  done: string;
  /** The quiet line under it. */
  empty: string;
  /** Said before the chosen answer, for screen readers. */
  answered: string;
}

const LABELS: DecisionInboxLabels = {
  pending: (n) => `${n} ${n === 1 ? 'needs' : 'need'} your input`,
  done: 'All caught up',
  empty: 'Nothing waiting on you – new decisions show up here.',
  answered: 'Answered:',
};


const FOLD_MS = 460;
const SIZE = 'flex: none; inline-size: var(--ui-icon-md); block-size: var(--ui-icon-md)';
const LEDE = 'margin: 0; font-size: calc(var(--ui-text-base) + 1px * var(--_t)); font-weight: var(--ui-weight-medium); overflow-wrap: anywhere';
const ANS =
  'box-sizing: border-box; block-size: auto; min-block-size: var(--_bh); margin: 0; padding: var(--_bp); border: 1px solid var(--_bc, transparent); border-radius: calc(var(--ui-radius-sm) + 3px * var(--_t)); background: var(--_g, none) var(--_bg); box-shadow: var(--_sh); color: var(--_fg, var(--ui-text)); font: inherit; font-weight: calc(500 - 100 * var(--_t)); overflow-wrap: anywhere; cursor: pointer; -webkit-tap-highlight-color: transparent; --_d: calc((140ms + 20ms * var(--_t)) * var(--_ms)) var(--ui-ease-out); transition: background-color var(--_d), box-shadow var(--_d), transform calc(160ms * var(--_ms)) var(--ui-ease-out); ';

/** Inline styles: static layout lives here, so the stylesheet keeps only states and media. */
const S = {
  head: 'display: flex; align-items: center; gap: var(--ui-space-2); box-sizing: border-box; min-block-size: calc(44px - 3px * var(--_t)); padding: calc(11px * var(--_t)) var(--_hx) calc(10px * var(--_t)); border-block-end: calc(1px * var(--_f)) solid var(--ui-border); color: color-mix(in srgb, var(--_hc, var(--_pt)) calc(100% * var(--_t)), var(--ui-text)); font-size: calc(var(--ui-text-base) + 1px * var(--_t)); font-weight: var(--ui-weight-medium); transition: color calc(300ms * var(--_ms))',
  icon: `${SIZE}; fill: var(--_ic, var(--_pc))`,
  okIcon: `${SIZE}; fill: currentColor`,
  mark: 'fill: none; stroke: var(--ui-bg-surface); stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round',
  panel: 'overflow: clip; border: calc(1px * var(--_t)) solid color-mix(in srgb, var(--ui-border) calc(100% * var(--_t)), transparent); border-radius: calc(var(--_r) * var(--_t)) calc(var(--_r) * var(--_t)) var(--_r) var(--_r); background: var(--ui-bg-surface); box-shadow: 0 calc(1px * var(--_t)) calc(2px * var(--_t)) var(--_s)',
  list: 'margin: 0; padding: 0; list-style: none',
  fold: 'display: grid; transition: grid-template-rows calc(460ms * var(--_ms)) var(--ui-ease-out), opacity calc(300ms * var(--_ms)) var(--ui-ease-out)',
  clip: 'min-block-size: 0; overflow: hidden',
  row: 'padding: var(--_rp)',
  toggle: `${LEDE}; display: flex; justify-content: space-between; gap: var(--ui-space-2); inline-size: 100%; block-size: auto; padding: 0; border: 0; background: none; color: var(--_tc, var(--ui-text-muted)); font-family: inherit; line-height: inherit; text-align: start; cursor: pointer; transition: color var(--ui-duration-2)`,
  chevron: `${SIZE}; margin-block: 2px; transition: rotate calc(460ms * var(--_ms)) var(--ui-ease-out)`,
  title: LEDE,
  body: 'display: grid; transition: grid-template-rows calc(460ms * var(--_ms)) var(--ui-ease-out)',
  in: 'min-block-size: 0; overflow: hidden; margin: 0 -4px -4px; padding: 0 4px 4px',
  detail: 'margin: calc(2px + 2px * var(--_t)) 0 0; color: var(--ui-text-muted); overflow-wrap: anywhere',
  acts: 'display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2); min-block-size: var(--_bh); margin-block-start: var(--ui-space-3)',
  primary:
    ANS +
    '--_fg: var(--ui-text-on-neutral); --_bg: color-mix(in srgb, var(--ui-bg-neutral-solid) calc(var(--_a, 96%) + (100% - var(--_a, 96%)) * var(--_t)), transparent); --_g: linear-gradient(color-mix(in srgb, var(--ui-gray-0) calc(var(--_hi, 12%) * var(--_t)), transparent), color-mix(in srgb, var(--ui-gray-1000) calc(5% * var(--_t)), transparent)); --_sh: 0 0 0 calc(1px * var(--_t)) var(--ui-gray-1000), 0 calc(2px * var(--_t)) calc(4px * var(--_t)) color-mix(in srgb, var(--ui-gray-1000) calc(16% * var(--_t)), transparent), inset 0 calc(1px * var(--_t)) color-mix(in srgb, var(--ui-gray-0) calc(14% * var(--_t)), transparent)',
  secondary:
    ANS +
    '--_bg: color-mix(in srgb, var(--_tb, light-dark(var(--ui-bg-surface), color-mix(in srgb, var(--ui-text) 5%, var(--ui-bg-surface)))) calc(100% * var(--_t)), var(--ui-bg-surface)); --_sh: 0 0 0 calc(.5px + .5px * var(--_t)) color-mix(in srgb, var(--ui-border) calc(100% * var(--_t)), var(--_e)), 0 var(--_y) var(--_y) calc(-1 * var(--_y)) var(--_s), 0 1px var(--_bl, 2px) var(--_s)',
  ok: 'display: inline-flex; align-items: center; gap: var(--ui-space-1-5); padding: calc(3px * var(--_f)) calc(9px * var(--_f)); padding-inline-start: calc(7px * var(--_f)); border: calc(1px * var(--_f)) solid var(--_bc, transparent); border-radius: var(--ui-radius-sm); background: color-mix(in srgb, var(--ui-decision-inbox-confirm-bg, var(--ui-success-soft)) calc(100% * var(--_f)), transparent); color: var(--_ok); font-weight: var(--ui-weight-medium); overflow-wrap: anywhere; outline: none; --ui-rise-distance: 3px; animation: ui-rise calc(360ms * var(--_ms)) var(--ui-ease-out)',
  empty: 'margin: 0; padding: calc(14px + 4px * var(--_t)) calc(var(--_hx) + 2px * var(--_t)); color: var(--ui-text-muted); overflow-wrap: anywhere; outline: none; --ui-rise-distance: 3px',
  enter: 'ui-rise calc(420ms * var(--_ms)) var(--ui-ease-out) calc(300ms * var(--_ms)) both',
} as const;

let nextId = 0;

@Component({
  selector: 'ui-decision-inbox',
  host: {
    role: 'region',
    '[attr.aria-labelledby]': 'uid + "-h"',
    style:
      '--_t: var(--ui-look-tray, 0); --_f: calc(1 - var(--_t)); --_y: calc(1px * var(--_f)); --_ms: var(--ui-motion-scale); --_s: color-mix(in srgb, var(--ui-gray-1000) 6%, transparent); --_e: color-mix(in srgb, var(--ui-bg-muted) 88%, var(--ui-bg-surface)); --_r: var(--ui-decision-inbox-radius, calc(10px + 6px * var(--_t))); --_ok: var(--ui-decision-inbox-confirm-fg, light-dark(color-mix(in srgb, var(--ui-hue-green) 70%, var(--ui-text)), var(--ui-hue-green))); --_od: oklch(from var(--ui-hue-orange) calc(l - .045) calc(c + .03) h); --_pc: var(--ui-decision-inbox-pending, color-mix(in srgb, light-dark(var(--ui-hue-orange), var(--_od)) calc(100% * var(--_t)), var(--ui-hue-amber))); --_pt: var(--ui-decision-inbox-pending, light-dark(oklch(from var(--ui-hue-orange) calc(l - .14) c h), var(--_od))); --_hx: calc(var(--ui-space-4) + 2px * var(--_t)); --_rp: calc(14px + 2px * var(--_t)) calc(var(--ui-space-4) + 4px * var(--_t)) calc(var(--ui-space-4) - 2px * var(--_t)); --_bh: calc(28px + 2px * var(--_t)); --_bp: calc(3px + 1px * var(--_t)) calc(9px + 2px * var(--_t)); position: relative; display: block; box-sizing: border-box; padding: calc(6px * var(--_t)); border-radius: calc(var(--_r) + 6px * var(--_t)); background: color-mix(in srgb, var(--ui-tray-bg) calc(100% * var(--_t)), var(--ui-bg-surface)); box-shadow: 0 0 0 calc(.5px * var(--_f)) var(--_e), 0 var(--_y) var(--_y) calc(-1 * var(--_y)) var(--_s), 0 var(--_y) calc(2 * var(--_y)) var(--_s); color: var(--ui-text); font: var(--ui-text-base) / var(--ui-leading-base) var(--ui-font-sans)',
  },
  template: `
    <div class="q">
      <div class="head" role="heading" [attr.aria-level]="headingLevel()" [id]="uid + '-h'" [attr.data-done]="pending() ? null : ''" [style]="s.head">
        @if (pending()) {
          <svg viewBox="0 0 16 16" aria-hidden="true" [style]="s.icon"><path d="M6.7 2.2a1.5 1.5 0 0 1 2.6 0l5.5 9.6a1.5 1.5 0 0 1-1.3 2.2H2.5a1.5 1.5 0 0 1-1.3-2.2z" /><path d="M8 5.8v2.9M8 11.1h0" [style]="s.mark" /></svg>
        } @else {
          <svg viewBox="0 0 16 16" aria-hidden="true" [class.live]="live()" [style]="s.icon"><circle cx="8" cy="8" r="7" /><path d="M5.3 8.2l1.9 1.9 3.6-3.9" [style]="s.mark" /></svg>
        }
        <span dir="auto">{{ headText() }}</span>
      </div>
      <div [style]="s.panel">
        <ul role="list" [style]="s.list">
          @for (d of rows(); track d.id) {
            @let k = key(d.id);
            @let a = answers().get(d.id);
            @let open = !d.collapsed || opened().has(d.id);
            @let out = gone().has(d.id);
            <li class="fold" [attr.data-k]="k" [attr.data-gone]="out ? '' : null" [inert]="out" [style]="s.fold" [style.grid-template-rows]="out ? '0fr' : '1fr'" [style.opacity]="out ? 0 : 1">
              <div [style]="s.clip">
                <div class="row" [style]="s.row">
                  @if (d.collapsed) {
                    <button type="button" class="tg" [id]="uid + '-t' + k" [attr.aria-expanded]="open" [attr.aria-controls]="uid + '-b' + k" [style]="s.toggle" (click)="toggle(d.id)">
                      <span dir="auto">{{ d.title }}</span>
                      <svg class="ui-icon" viewBox="0 0 16 16" aria-hidden="true" [style]="s.chevron" [style.rotate]="open ? '180deg' : '0deg'"><path d="M4.5 6.5L8 10l3.5-3.5" /></svg>
                    </button>
                  } @else {
                    <p dir="auto" [id]="uid + '-t' + k" [style]="s.title">{{ d.title }}</p>
                  }
                  <div [id]="uid + '-b' + k" [inert]="!open" [style]="s.body" [style.grid-template-rows]="open ? '1fr' : '0fr'">
                    <div [style]="s.in">
                      @if (d.detail) {
                        <p dir="auto" [style]="s.detail">{{ d.detail }}</p>
                      }
                      <div class="acts" [attr.role]="a ? null : 'group'" [attr.aria-labelledby]="a ? null : uid + '-t' + k" [style]="s.acts">
                        @if (a) {
                          <span class="ok" tabindex="-1" [style]="s.ok">
                            <svg viewBox="0 0 16 16" aria-hidden="true" [style]="s.okIcon"><circle cx="8" cy="8" r="7" /><path d="M5.3 8.2l1.9 1.9 3.6-3.9" [style]="s.mark" /></svg>
                            <span dir="auto">{{ a === 'primary' ? d.primary : d.secondary }}</span>
                          </span>
                        } @else {
                          <button type="button" class="ans pri" dir="auto" [style]="s.primary" (click)="pick(d, 'primary')">{{ d.primary }}</button>
                          <button type="button" class="ans sec" dir="auto" [style]="s.secondary" (click)="pick(d, 'secondary')">{{ d.secondary }}</button>
                        }
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </li>
          }
        </ul>
        @if (!pending()) {
          <p class="empty" dir="auto" tabindex="-1" [style]="s.empty" [style.animation]="live() ? s.enter : null">{{ l().empty }}</p>
        }
      </div>
    </div>
    <span class="ui-sr" aria-live="polite" aria-atomic="true">{{ said() }}</span>
  `,
  styles: `
    :host::before { content: 'x x x x x x x x' / ''; display: block; block-size: 0; overflow: hidden; font-size: 0; word-spacing: calc(440px / 7); }
    .q { container-type: inline-size; }
    .head[data-done] { --_hc: var(--_ok); --_ic: var(--_ok); }
    .live { animation: pop calc(360ms * var(--_f) * var(--_ms)) var(--ui-ease-out); }
    @keyframes pop { from { opacity: 0; transform: scale(.8); } }
    .fold:not([data-gone]) ~ .fold:not([data-gone]) .row { border-block-start: 1px solid var(--ui-border); }
    .tg[aria-expanded='true'] { --_tc: var(--ui-text); }
    @media (hover: hover) {
      .tg:hover { --_tc: var(--ui-text); }
      .pri:hover { --_a: 88%; --_hi: 20%; }
      .sec:hover { --_bl: 3px; --_tb: light-dark(color-mix(in srgb, var(--ui-text) 4%, var(--ui-bg-surface)), color-mix(in srgb, var(--ui-text) 10%, var(--ui-bg-surface))); }
    }
    @media (pointer: fine) {
      .ans:active { transform: scale(calc(.97 + .01 * var(--_t))); }
    }
    .ans:focus-visible, .tg:focus-visible { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    @media (pointer: coarse) {
      .acts { --_bh: calc(36px - 6px * var(--_t)); --_bp: calc(7px - 3px * var(--_t)) calc(13px - 2px * var(--_t)); }
      .ans { position: relative; }
      .ans::after { content: ''; position: absolute; inset: calc(-3px * var(--_t)) 0; }
    }
    @container (width < 400px) {
      .head, .empty { --_hx: calc(14px + 4px * var(--_t)); }
      .row { --_rp: calc(12px + 4px * var(--_t)) calc(14px + 6px * var(--_t)) 14px; }
    }
    @media (forced-colors: active) {
      :host { outline: calc(1px * var(--_f)) solid CanvasText; }
      .ans { --_bc: ButtonText; }
      .ok { --_bc: CanvasText; }
    }
  `,
})
export class UiDecisionInbox {
  /** The open decisions, in order. Pass a new array when it changes. */
  readonly decisions = input.required<readonly Decision[]>();
  /** Every visible and spoken string, for translation. */
  readonly labels = input<Partial<DecisionInboxLabels>>({});
  /** The heading level of the header, so it fits your page's outline. */
  readonly headingLevel = input(3, { transform: numberAttribute });
  /** Milliseconds the chosen answer stays before the decision folds away. */
  readonly hold = input(1100, { transform: numberAttribute });
  /** Fires the moment an answer is picked. */
  readonly decided = output<DecisionEvent>();

  protected readonly s = S;
  protected readonly uid = `ui-decision-inbox-${nextId++}`;
  protected readonly l = computed(() => ({ ...LABELS, ...this.labels() }));
  protected readonly answers = signal<ReadonlyMap<string, DecisionAnswer>>(new Map());
  protected readonly gone = signal<ReadonlySet<string>>(new Set());
  protected readonly opened = signal<ReadonlySet<string>>(new Set());
  protected readonly live = signal(false);
  protected readonly said = signal('');
  private readonly purged = signal(new WeakSet<Decision>(), { equal: () => false });
  private readonly kept = signal<ReadonlyMap<string, { d: Decision; i: number }>>(new Map());

  protected readonly rows = computed(() => {
    const purged = this.purged();
    const list = this.decisions().filter((d) => !purged.has(d));
    for (const [id, { d, i }] of this.kept()) {
      if (!purged.has(d) && !list.some((x) => x.id === id)) list.splice(Math.min(i, list.length), 0, d);
    }
    return list;
  });
  protected readonly pending = computed(() => this.rows().filter((d) => !this.answers().has(d.id)).length);
  protected readonly headText = computed(() => (this.pending() ? this.l().pending(this.pending()) : this.l().done));

  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly doc = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly keys = new Map<string, number>();
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.timers.forEach(clearTimeout));
    if (isDevMode()) {
      effect(() => {
        const list = this.decisions();
        if (new Set(list.map((d) => d.id)).size !== list.length) console.warn('ui-decision-inbox: every decision needs its own id.', this.el);
        if (list.some((d) => !d.title?.trim() || !d.primary?.trim() || !d.secondary?.trim())) {
          console.warn('ui-decision-inbox: every decision needs a title and two answer labels, or screen readers have nothing to say.', this.el);
        }
      });
    }
  }

  protected key(id: string) {
    if (!this.keys.has(id)) this.keys.set(id, this.keys.size);
    return this.keys.get(id)!;
  }

  protected toggle(id: string) {
    this.opened.update((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  protected pick(d: Decision, answer: DecisionAnswer) {
    if (this.answers().has(d.id)) return;
    const focused = !!this.row(d.id)?.contains(this.doc.activeElement);
    this.kept.update((m) => new Map(m).set(d.id, { d, i: this.rows().indexOf(d) }));
    this.answers.update((m) => new Map(m).set(d.id, answer));
    this.live.set(true);
    this.said.set(`${this.l().answered} ${answer === 'primary' ? d.primary : d.secondary}. ${this.headText()}`);
    this.decided.emit({ decision: d, answer });
    if (focused) afterNextRender(() => this.row(d.id)?.querySelector<HTMLElement>('.ok')?.focus({ preventScroll: true }), { injector: this.injector });
    this.later(() => this.fold(d.id), this.hold());
  }

  private fold(id: string) {
    if (this.row(id)?.contains(this.doc.activeElement)) this.focusNear(id);
    this.gone.update((s) => new Set(s).add(id));
    const scale = parseFloat(this.doc.defaultView?.getComputedStyle(this.el).getPropertyValue('--ui-motion-scale') ?? '');
    this.later(() => this.purge(id), FOLD_MS * (Number.isFinite(scale) ? scale : 1));
  }

  private purge(id: string) {
    const rows = this.rows();
    const i = rows.findIndex((d) => d.id === id);
    const next = [...rows.slice(i + 1), ...rows.slice(0, i).reverse()].find(
      (d) => d.collapsed && !this.opened().has(d.id) && !this.answers().has(d.id),
    );
    const done = [this.kept().get(id)?.d, ...this.decisions().filter((d) => d.id === id)];
    this.purged.update((s) => {
      for (const d of done) if (d) s.add(d);
      return s;
    });
    const kept = new Map(this.kept());
    const answers = new Map(this.answers());
    const gone = new Set(this.gone());
    const opened = new Set(this.opened());
    [kept, answers, gone, opened].forEach((c) => c.delete(id));
    if (next) opened.add(next.id);
    this.kept.set(kept);
    this.answers.set(answers);
    this.gone.set(gone);
    this.opened.set(opened);
  }

  private focusNear(id: string) {
    const rows = this.rows();
    const i = rows.findIndex((d) => d.id === id);
    const waiting = (d: Decision) => !this.answers().has(d.id) && !this.gone().has(d.id);
    const near = rows.slice(i + 1).find(waiting) ?? rows.slice(0, i).reverse().find(waiting);
    const target = near
      ? this.row(near.id)?.querySelector<HTMLElement>(near.collapsed && !this.opened().has(near.id) ? '.tg' : '.pri')
      : this.el.querySelector<HTMLElement>('.empty');
    target?.focus({ preventScroll: true });
  }

  private row(id: string) {
    return this.el.querySelector<HTMLElement>(`.fold[data-k="${this.keys.get(id)}"]`);
  }

  private later(fn: () => void, ms: number) {
    const t = setTimeout(() => {
      this.timers.delete(t);
      fn();
    }, ms);
    this.timers.add(t);
  }
}
