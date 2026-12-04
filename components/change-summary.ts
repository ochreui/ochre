// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Change Summary, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens), which `npx ochreui init` adds once.
 *
 * <ui-change-summary period="This week" [changes]="changes" />
 * A read-only card that says in words what moved since last time: one metric per row, a coloured arrow on a soft tile.
 * `tone` colours the tile (good, bad, neutral) and `direction` picks the arrow; left out, it follows the tone
 * (good up, bad down, neutral flat). Write the direction in the text too: the arrow is decorative.
 * Screen readers hear the tone after each change ("…, good"); rename those words with `labels`.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-change-summary-good / -good-bg        arrow and tile of a good change (default: green on a green wash)
 *   --ui-change-summary-bad / -bad-bg          arrow and tile of a bad change (default: red on a red wash)
 *   --ui-change-summary-neutral / -neutral-bg  arrow and tile of a neutral change (default: grey on a grey wash)
 */
import {
  Component,
  DestroyRef,
  Directive,
  ElementRef,
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  computed,
  inject,
  input,
  isDevMode,
} from '@angular/core';

export type ChangeTone = 'good' | 'bad' | 'neutral';
export type ChangeDirection = 'up' | 'down' | 'flat';
export type ChangeSummaryHeadingLevel = 2 | 3 | 4 | 5 | 6;

export interface MetricChange {
  /** The metric: "Active users". */
  label: string;
  /** What happened, in words, direction included: "Up 6.1% to 18.2K". A `\n` starts a new line. */
  change: string;
  tone: ChangeTone;
  /** The arrow. Left out: up for good, down for bad, flat for neutral. */
  direction?: ChangeDirection;
}

/** Words screen readers hear after each change. An empty string says nothing. */
export interface ChangeSummaryLabels {
  good: string;
  bad: string;
  neutral: string;
}

const LABELS: ChangeSummaryLabels = { good: 'good', bad: 'needs attention', neutral: '' };
const DIRECTION: Record<ChangeTone, ChangeDirection> = { good: 'up', bad: 'down', neutral: 'flat' };

let nextId = 0;

/** Your own icon in front of the title, in place of the summary glyph: `<svg uiChangeSummaryIcon>`. */
@Directive({
  selector: '[uiChangeSummaryIcon]',
  host: { 'aria-hidden': 'true', style: 'flex: none; inline-size: var(--ui-icon-md); block-size: var(--ui-icon-md)' },
})
export class UiChangeSummaryIcon {}

@Component({
  selector: 'ui-change-summary',
  host: {
    role: 'region',
    '[attr.aria-labelledby]': 'titleId',
    '[attr.title]': 'null',
    '[attr.data-static]': 'animate() ? null : ""',
  },
  template: `
    <div class="q">
      <div class="head" style="display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-3); box-sizing: border-box; min-block-size: calc(44px * var(--_f))">
        <div class="name" style="display: flex; align-items: center; gap: var(--ui-space-2); min-inline-size: 0; color: color-mix(in srgb, var(--_tc) calc(100% * var(--_t)), var(--ui-text)); font-weight: var(--ui-weight-medium)">
          <span style="display: flex; flex: none; color: color-mix(in srgb, var(--_tc) calc(100% * var(--_t)), var(--ui-icon))"><ng-content select="[uiChangeSummaryIcon]"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true" style="inline-size: var(--ui-icon-md); block-size: var(--ui-icon-md); stroke-width: calc(1.1px + .4px * var(--_t))"><path d="M2.5 4h7M2.5 8h11M2.5 12h4.5" /></svg></ng-content></span>
          <p class="clip" dir="auto" style="margin: 0" [id]="titleId" [attr.role]="headingLevel() ? 'heading' : null" [attr.aria-level]="headingLevel()">{{ title() }}</p>
        </div>
        @if (period()) {
          <span class="clip" dir="auto" style="flex: none; max-inline-size: 50%; color: var(--ui-text-muted); font-size: calc(var(--ui-text-sm) + 1px * var(--_t)); line-height: calc(var(--ui-leading-xs) + 4px * var(--_t))">{{ period() }}</span>
        }
      </div>
      @if (changes().length) {
        <dl style="container-type: inline-size; overflow: clip; margin: 0; border: calc(1px * var(--_t)) solid var(--ui-border); border-radius: calc(16px * var(--_t)); background: var(--ui-bg-surface); box-shadow: 0 calc(1px * var(--_t)) calc(2px * var(--_t)) var(--_s)">
          @for (c of changes(); track c.label; let i = $index) {
            <div class="row" [style.--_i]="i < 7 ? i : 7">
              <dt class="clip" dir="auto" style="font-weight: var(--ui-weight-medium)">{{ c.label }}</dt>
              <dd style="display: flex; align-items: center; gap: var(--ui-space-2); min-inline-size: 0; margin: 0">
                <span class="tile" [attr.data-tone]="c.tone" aria-hidden="true" style="display: grid; flex: none; place-items: center; inline-size: 20px; block-size: 20px; border-radius: calc(5px + 1px * var(--_t)); background: var(--_b); color: var(--_c)"
                  ><svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" [style.rotate]="turn[c.direction ?? direction[c.tone]]" style="inline-size: var(--ui-icon-xs); block-size: var(--ui-icon-xs); stroke-width: calc(1.25px + .35px * var(--_t))"><path d="M6 9.5v-7M3 5.5l3-3 3 3" /></svg
                ></span>
                <span dir="auto" style="position: relative; min-inline-size: 0; color: var(--ui-text-muted); white-space: pre-line; overflow-wrap: anywhere">{{ c.change }}@if (words()[c.tone]; as w) {<span class="ui-sr">, {{ w }}</span>}</span>
              </dd>
            </div>
          }
        </dl>
      }
    </div>
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_f: calc(1 - var(--_t));
      --_s: color-mix(in srgb, var(--ui-gray-1000) 6%, transparent);
      --_tc: light-dark(oklch(from var(--ui-hue-blue) calc(l - .07) calc(c - .06) calc(h - 13)), var(--ui-info));
      --_r: 1;
      --_c: var(--ui-change-summary-neutral, var(--ui-icon));
      --_b: var(--ui-change-summary-neutral-bg, var(--ui-bg-muted));
      display: block;
      overflow: clip;
      padding: calc(6px * var(--_t));
      border-radius: calc(var(--ui-radius-md) + 2px + 12px * var(--_t));
      background: color-mix(in srgb, var(--ui-tray-bg) calc(100% * var(--_t)), var(--ui-bg-surface));
      box-shadow: 0 0 0 calc(.5px * var(--_f)) color-mix(in srgb, var(--ui-bg-muted) 88%, var(--ui-bg-surface)), 0 calc(1px * var(--_f)) calc(1px * var(--_f)) calc(-1px * var(--_f)) var(--_s), 0 calc(1px * var(--_f)) calc(2px * var(--_f)) var(--_s);
      color: var(--ui-text);
      font: calc(var(--ui-text-base) + 1px * var(--_t)) / var(--ui-leading-base) var(--ui-font-sans);
    }
    :host(:dir(rtl)) { --_r: -1; }
    :host::before { content: 'x x x x x x x x' / ''; display: block; block-size: 0; overflow: hidden; font-size: 0; word-spacing: calc(480px / 7); }
    .q { container-type: inline-size; }
    .head { padding: calc(11px * var(--_t)) calc(var(--ui-space-4) + 2px * var(--_t)) calc(10px * var(--_t)); }
    .clip { overflow: hidden; min-inline-size: 0; text-overflow: ellipsis; white-space: nowrap; }
    .row {
      --ui-rise-distance: 4px;
      display: grid;
      grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
      align-items: center;
      column-gap: var(--ui-space-4);
      box-sizing: border-box;
      min-block-size: calc(var(--ui-space-12) + 4px * var(--_t));
      padding: 0 calc(var(--ui-space-4) + 4px * var(--_t));
      border-block-start: 1px solid light-dark(color-mix(in srgb, var(--ui-border) 60%, var(--ui-bg-surface)), var(--ui-border));
      animation: ui-rise calc(520ms * var(--ui-motion-scale)) var(--ui-ease-out) calc((120ms + 70ms * var(--_i)) * var(--ui-motion-scale)) both;
      transition: background-color calc(140ms * var(--ui-motion-scale));
    }
    .row:first-child { border-block-start-width: calc(1px * var(--_f)); }
    :host([data-static]) .row { animation: none; }
    [data-tone='good'] { --_c: var(--ui-change-summary-good, color-mix(in srgb, var(--ui-success) 70%, var(--ui-hue-green))); --_b: var(--ui-change-summary-good-bg, var(--ui-success-soft)); }
    [data-tone='bad'] { --_c: var(--ui-change-summary-bad, var(--ui-hue-red)); --_b: var(--ui-change-summary-bad-bg, var(--ui-danger-soft)); }
    @media (hover: hover) {
      .row:hover { background: light-dark(color-mix(in srgb, var(--ui-text) calc(1.5% + .5% * var(--_t)), transparent), color-mix(in srgb, var(--ui-text) calc(2.5% + 1% * var(--_t)), transparent)); }
    }
    @container (max-width: 400px) {
      .head { padding-inline: calc(14px + 4px * var(--_t)); }
      .row { grid-template-columns: minmax(0, 1fr); row-gap: var(--ui-space-1); padding: calc(10px + 1px * var(--_t)) calc(14px + 2px * var(--_t)); }
    }
    @media (prefers-reduced-motion: reduce) {
      .row { animation: none; }
    }
    @media (forced-colors: active) {
      :host { outline: calc(1px * var(--_f)) solid CanvasText; outline-offset: -1px; }
      .tile { outline: 1px solid CanvasText; outline-offset: -1px; }
    }
  `,
})
export class UiChangeSummary {
  /** One row per metric, in order. Keep it to about six: past that it stops being a quick read. */
  readonly changes = input.required<readonly MetricChange[]>();
  /** The card's title, which also names it for screen readers. */
  readonly title = input("What's changed");
  /** Quiet text at the end of the title line: "This week". */
  readonly period = input<string>();
  /** Makes the title a heading of this level, so screen-reader users can jump to it. Left out, it is a paragraph. */
  readonly headingLevel = input<ChangeSummaryHeadingLevel | null, ChangeSummaryHeadingLevel | `${ChangeSummaryHeadingLevel}` | null | undefined>(null, {
    transform: (v) => (v ? (Number(v) as ChangeSummaryHeadingLevel) : null),
  });
  /** The rows fade and rise in one after another when the card appears. `false` shows them at once. */
  readonly animate = input(true, { transform: booleanAttribute });
  /** The hidden words read after each change, per tone. */
  readonly labels = input<Partial<ChangeSummaryLabels>>({});

  protected readonly words = computed(() => ({ ...LABELS, ...this.labels() }));
  protected readonly direction = DIRECTION;
  protected readonly turn: Record<ChangeDirection, string> = { up: '0deg', down: '180deg', flat: 'calc(90deg * var(--_r))' };
  readonly titleId = `ui-change-summary-${nextId++}`;

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);
    const sync = () => {
      for (const el of host.querySelectorAll<HTMLElement>('.clip')) {
        if (el.scrollWidth > el.clientWidth) el.title = el.textContent?.trim() ?? '';
        else el.removeAttribute('title');
      }
    };
    afterRenderEffect(() => {
      this.changes();
      this.title();
      this.period();
      sync();
    });
    afterNextRender(() => {
      const view = host.ownerDocument.defaultView;
      if (view?.ResizeObserver) {
        const resize = new view.ResizeObserver(sync);
        resize.observe(host);
        destroyRef.onDestroy(() => resize.disconnect());
      }
      if (isDevMode() && !this.title().trim()) console.warn('ui-change-summary: give it a title; it names the region for screen readers.', host);
    });
  }
}
