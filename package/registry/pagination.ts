// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Pagination, from Ochre (https://ochreui.dev).
 * Needs ochre.css (the --ui-* tokens and .ui-icon), which `npx ochreui init` adds once.
 *
 * <ui-pagination [(page)]="page" [(pageSize)]="size" [total]="1284" [pageSizes]="[25, 50, 100]" aria-label="Runs" />
 * Rows per page, the range ("1–25 of 1,284"), page numbers with … gaps, and Previous / Next.
 * Fixed slots and tabular numbers keep the row still; when narrow, only the range and arrows stay.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-pagination-current-bg   the current page's pill (default: a soft wash of ink)
 *   --ui-text-field-edge         the Rows per page box's edge, shared with Text Field
 *   --ui-text-field-edge-hover   that edge on hover
 */
import {
  Component,
  DOCUMENT,
  ElementRef,
  Injector,
  LOCALE_ID,
  afterNextRender,
  booleanAttribute,
  computed,
  inject,
  input,
  isDevMode,
  model,
  numberAttribute,
} from '@angular/core';

export interface PaginationLabels {
  /** Names the landmark when there's no `aria-label`. */
  landmark: string;
  rowsPerPage: string;
  previous: string;
  next: string;
  /** Each number's name. `{page}` is the number. */
  page: string;
  /** With a total. `{from}`, `{to}` and `{total}` are numbers. */
  range: string;
  /** With `pageCount` only. `{page}` and `{count}` are numbers. */
  pageOf: string;
  /** With a total of 0. `{total}` is 0. */
  empty: string;
}

const LABELS: PaginationLabels = {
  landmark: 'Pagination',
  rowsPerPage: 'Rows per page',
  previous: 'Previous page',
  next: 'Next page',
  page: 'Page {page}',
  range: '{from}–{to} of {total}',
  pageOf: 'Page {page} of {count}',
  empty: '{total} of {total}',
};

const optionalNumber = (v: unknown) => (v == null || v === '' ? undefined : Number(v));
const GAP_START = -1;
const GAP_END = -2;

const HOST = `
  --_t: var(--ui-look-tray, 0);
  --_h: calc(var(--ui-control-h-sm) + 4px * var(--_t));
  --_px: calc(var(--ui-space-2) - 1px + 1px * var(--_t));
  --_g: var(--_tg, calc(var(--ui-space-0-5) + 2px * var(--_t)));
  --_r: calc(var(--ui-radius-sm) + 4px * var(--_t));
  --_slot: max(var(--_h), calc(var(--_d) * 1ch + 2 * var(--_px)));
  --_need: calc(2 * var(--_h) + var(--_n) * var(--_slot) + (var(--_n) + 1) * var(--_g));
  --_ink: color-mix(in srgb, var(--ui-text) calc(47% * var(--_t)), var(--ui-text-muted));
  --_soft: color-mix(in srgb, var(--ui-text-muted) 75%, var(--ui-bg-surface));
  --_wash: rgb(from var(--ui-text) r g b / calc(0.041 + 0.015 * var(--_t) + 0.022 * r / 255));
  --_fade: calc(120ms * var(--ui-motion-scale)) var(--ui-ease-out);
  --_e: var(--ui-text-field-edge, var(--ui-hairline));
  --_cur: pointer;
  --_o: 1
`;
const PRESS = `
  box-sizing: border-box;
  display: grid;
  place-items: center;
  block-size: var(--_h);
  margin: 0;
  border-radius: var(--_r);
  font: inherit;
  cursor: var(--_cur);
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
  transition: color var(--_fade), background-color var(--_fade), border-color var(--_fade)
`;
const NUM = `
  ${PRESS};
  inline-size: 100%;
  padding: 0 var(--_px);
  border: 0;
  background: var(--_bg);
  color: var(--_fg);
  font-weight: var(--_fw)
`;
const ARROW = `
  ${PRESS};
  inline-size: var(--_h);
  padding: 0;
  border: 1px solid var(--_bc);
  background: var(--_bg);
  box-shadow: var(--_sh);
  color: var(--_fg)
`;
const SELECT = `
  appearance: none;
  box-sizing: border-box;
  block-size: var(--_h);
  margin: 0;
  padding-block: 0;
  padding-inline: calc(var(--ui-space-2) + 1px + 2px * var(--_t)) calc(var(--ui-space-6) + 1px + 3px * var(--_t));
  border: 1px solid var(--_sb);
  border-radius: var(--_r);
  background: linear-gradient(var(--_well), var(--_well)) var(--ui-bg-surface);
  --_well: rgb(from var(--ui-text) r g b / calc((0.033 + 0.022 * var(--_t)) * r / 255));
  box-shadow: 0 0 0 calc(0.5px - 0.5px * var(--_t)) var(--_e), 0 1px 2px color-mix(in srgb, var(--ui-gray-1000) 6%, transparent);
  color: inherit;
  font: inherit;
  font-weight: var(--ui-weight-medium);
  cursor: var(--_cur);
  transition: box-shadow calc(140ms * var(--ui-motion-scale)) var(--ui-ease-out), border-color calc(140ms * var(--ui-motion-scale)) var(--ui-ease-out)
`;
const CHEVRON = '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true" style="inline-size: calc(var(--ui-icon-sm) + 2px * var(--_t)); stroke-width: 1.75; opacity: var(--_o)"><path d="m15 18-6-6 6-6" /></svg>';

@Component({
  selector: 'ui-pagination',
  host: {
    role: 'navigation',
    style: HOST,
    '[attr.aria-label]': 'ariaLabel() || t().landmark',
    '[attr.data-disabled]': 'disabled() || null',
    '[style.--_d]': 'digits()',
    '[style.--_n]': 'compact() ? 0 : slots().length',
  },
  template: `
    <div style="container-type: inline-size; inline-size: calc(100% + 1000px - var(--_need)); margin-inline-start: calc(var(--_need) - 1000px)">
      <div class="row" style="display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2) var(--ui-space-4); inline-size: calc(100% - 1000px + var(--_need)); margin-inline-start: calc(1000px - var(--_need))">
        <div class="start" style="align-items: center; gap: var(--ui-space-4); white-space: nowrap">
          @if (sizes().length) {
            <label class="size" style="align-items: center; gap: var(--ui-space-2)">
              <span style="color: var(--ui-text-muted)">{{ t().rowsPerPage }}</span>
              <span style="position: relative; display: grid; align-items: center">
                <select style="${SELECT}" [disabled]="disabled()" (change)="resize($any($event.target).value)">
                  @for (n of sizes(); track n) {<option [value]="n" [selected]="n === pageSize()">{{ fmt().format(n) }}</option>}
                </select>
                <svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true" style="position: absolute; inset-inline-end: calc(var(--ui-space-2) + 1px); inline-size: calc(var(--ui-icon-xs) + 2px * var(--_t)); color: var(--_soft); pointer-events: none"><path d="m6 9 6 6 6-6" /></svg>
              </span>
            </label>
          }
          <span class="range" style="display: inline-grid; color: var(--_ink)">
            <span dir="auto" style="grid-area: 1 / 1" [attr.aria-live]="announce() ? 'polite' : null" aria-atomic="true">@for (p of range(); track $index) {@if (p.n) {<bdi>{{ p.text }}</bdi>} @else if (p.word) {<span style="color: var(--ui-text-muted)">{{ p.text }}</span>} @else {{{ p.text }}}}</span>
            <span dir="auto" aria-hidden="true" style="grid-area: 1 / 1; visibility: hidden">@for (p of widest(); track $index) {{{ p.text }}}</span>
          </span>
        </div>
        <ul style="gap: var(--_g); margin: 0; margin-inline-start: auto; padding: 0; list-style: none">
          <li class="prev">
            <button type="button" class="arr ui-hit" style="${ARROW}" [attr.aria-label]="t().previous" [attr.aria-disabled]="disabled() || current() <= 1 || null" (click)="go(current() - 1)">${CHEVRON}</button>
          </li>
          @if (!compact()) {
            @for (s of slots(); track s) {
              <li [attr.data-num]="s > 0 || null" [attr.data-gap]="s < 0 || null" [attr.aria-hidden]="s < 0 || null" style="place-items: center; min-inline-size: var(--_slot); font-weight: var(--ui-weight-medium)">
                @if (s > 0) {
                  <button type="button" class="num ui-hit" style="${NUM}" [attr.data-page]="s" [attr.aria-label]="fill(t().page, { page: s })"
                    [attr.aria-current]="s === current() ? 'page' : null" [attr.aria-disabled]="disabled() || null" (click)="go(s)">{{ fmt().format(s) }}</button>
                } @else {
                  <span style="color: rgb(from var(--ui-text-muted) r g b / calc(0.45 + var(--_t) * (0.265 - 0.32 * r / 255))); font-weight: var(--ui-weight-regular)">…</span>
                }
              </li>
            }
          }
          <li class="next">
            <button type="button" class="arr ui-hit" style="${ARROW}" [attr.aria-label]="t().next" [attr.aria-disabled]="disabled() || current() >= last() || null" (click)="go(current() + 1)">${CHEVRON}</button>
          </li>
        </ul>
      </div>
    </div>
  `,
  styles: `
    :host::before { content: 'x x x x x x x x' / ''; display: block; block-size: 0; overflow: hidden; font-size: 0; word-spacing: calc(var(--_need) / 7); }
    :host {
      --_tg: calc(var(--ui-space-0-5) + 2px * var(--_t));
      display: block;
      overflow: clip;
      overflow-clip-margin: var(--ui-space-1);
      color: var(--ui-text);
      font: calc(var(--ui-text-base) + 0.5px * var(--_t)) / var(--ui-leading-base) var(--ui-font-sans);
      font-variant-numeric: tabular-nums;
    }
    :host([data-disabled]) .row { opacity: var(--ui-disabled-opacity); }
    .start, .size, ul { display: flex; }
    li { --_k: 100%; display: grid; }
    .num { --_bg: transparent; --_fg: var(--_ink); --_fw: var(--ui-weight-regular); }
    .arr { --_bc: color-mix(in srgb, var(--ui-hairline) calc(100% * var(--_t)), transparent); --_bg: rgb(from var(--ui-text) r g b / calc(0.05 * var(--_t) * r / 255)); --_sh: 0 1px 2px color-mix(in srgb, var(--ui-gray-1000) calc(6% * var(--_t)), transparent); --_fg: color-mix(in srgb, var(--ui-icon) calc(50% * var(--_t)), var(--_soft)); }
    select { --_sb: color-mix(in srgb, var(--_e) calc(100% * var(--_t)), transparent); }
    [aria-current] {
      --_bg: var(--ui-pagination-current-bg, rgb(from var(--ui-text) r g b / calc(0.062 + 0.016 * var(--_t) + 0.033 * r / 255)));
      --_fg: var(--ui-text);
      --_fw: var(--ui-weight-medium);
      --_cur: default;
    }
    [aria-disabled='true'], :disabled {
      --_cur: default;
      --_o: calc(0.4 + 0.05 * var(--_t));
      --_bc: color-mix(in srgb, var(--ui-hairline) calc(45% * var(--_t)), transparent);
      --_sh: none;
    }
    @media (hover: hover) {
      button:not([aria-disabled], [aria-current]):hover {
        --_bg: color-mix(in srgb, var(--_wash) var(--_k), transparent);
        --_fg: var(--ui-text);
        --_bc: color-mix(in srgb, var(--ui-text) calc(15% * var(--_t)), transparent);
      }
      li:is(.prev, .next) { --_k: calc(100% - 65% * var(--_t)); }
      select:enabled:hover { --_e: var(--ui-text-field-edge-hover, color-mix(in srgb, var(--ui-text) 18%, transparent)); }
    }
    :focus-visible { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    .next svg, .prev svg:dir(rtl) { scale: -1 1; }
    .next svg:dir(rtl) { scale: none; }
    @container (inline-size < 1000px) {
      .start, ul { display: contents; }
      [data-num], [data-gap] { display: none; }
      .size { flex-basis: 100%; }
      .prev { order: 1; }
      .range { order: 2; flex: 1; min-inline-size: 0; white-space: normal; text-align: center; }
      .range > [aria-hidden] { display: none; }
      .next { order: 3; }
    }
    @media (pointer: coarse) {
      :host { font-size: 15px; --_tg: calc(var(--ui-control-h-touch-min) - var(--_h)); }
    }
    @media (forced-colors: active) {
      [aria-current]:not(:focus-visible) { outline: 1px solid CanvasText; outline-offset: -1px; }
      select { --_sb: ButtonText; }
      [aria-disabled='true'] { --_fg: GrayText; --_o: 1; }
    }
  `,
})
export class UiPagination {
  /** The page shown, from 1. Shown clamped between 1 and the last page; written only when someone picks a page. */
  readonly page = model.required<number>();
  /** Rows per page. Rows per page writes it, then moves `page` to the page holding the first row that was on screen. */
  readonly pageSize = model(20);
  /** All rows. Drives the range ("1–25 of 1,284") and the page count. */
  readonly total = input<number | undefined, unknown>(undefined, { transform: optionalNumber });
  /** The page count when the row count is unknown. The range then reads "Page 3 of 12". */
  readonly pageCount = input<number | undefined, unknown>(undefined, { transform: optionalNumber });
  /** Shows Rows per page with these sizes, sorted. The current size is added when it is missing. Needs `total`. */
  readonly pageSizes = input<readonly number[]>([]);
  /** Numbers on each side of the current one. At most 2 × siblings + 5 slots are drawn. */
  readonly siblings = input(1, { transform: (v: unknown) => Math.max(0, Math.floor(numberAttribute(v, 1))) });
  /** Only the range and the arrows, no numbers. */
  readonly compact = input(false, { transform: booleanAttribute });
  /** While rows load: everything stays where it is and nothing can be pressed. */
  readonly disabled = input(false, { transform: booleanAttribute });
  /** Reads the range out after each move. Turn it off on the second of two paginations for one list. */
  readonly announce = input(true, { transform: booleanAttribute });
  /** Number locale. Default: the app's LOCALE_ID. */
  readonly locale = input<string>();
  /** Names the landmark. Say which list it pages when a screen has two. */
  readonly ariaLabel = input<string>(undefined, { alias: 'aria-label' });
  /** Words to translate. `{page}`, `{from}`, `{to}`, `{total}` and `{count}` are filled in. */
  readonly labels = input<Partial<PaginationLabels>>({});

  protected readonly t = computed(() => ({ ...LABELS, ...this.labels() }));
  protected readonly fmt = computed(() => new Intl.NumberFormat(this.locale() ?? this.appLocale));

  readonly last = computed(() => {
    const total = this.total();
    if (total !== undefined) return Math.max(1, Math.ceil(total / Math.max(1, this.pageSize())));
    return Math.max(1, Math.floor(this.pageCount() ?? 1));
  });
  readonly current = computed(() => Math.min(this.last(), Math.max(1, Math.floor(this.page()) || 1)));

  protected readonly sizes = computed(() =>
    this.pageSizes().length && this.total() !== undefined ? [...new Set([...this.pageSizes(), this.pageSize()])].sort((a, b) => a - b) : [],
  );
  /** The last page's number in digit widths; group marks count for less. */
  protected readonly digits = computed(() => {
    const text = this.fmt().format(this.last());
    const digits = text.replace(/\D/g, '').length;
    return +(digits + (text.length - digits) * 0.4).toFixed(1);
  });

  protected readonly slots = computed(() => {
    const [last, cur, s] = [this.last(), this.current(), this.siblings()];
    if (this.total() === 0) return [];
    const run = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
    if (last <= 2 * s + 5) return run(1, last);
    if (cur <= s + 3) return [...run(1, 2 * s + 3), GAP_END, last];
    if (cur >= last - s - 2) return [1, GAP_START, ...run(last - 2 * s - 2, last)];
    return [1, GAP_START, ...run(cur - s, cur + s), GAP_END, last];
  });

  protected readonly range = computed(() => this.rangeAt(this.current()));
  /** The last page has the longest range; the range keeps its width so the row never rewraps between pages. */
  protected readonly widest = computed(() => this.rangeAt(this.last()));

  private readonly appLocale = inject(LOCALE_ID);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly doc = inject(DOCUMENT);
  private readonly injector = inject(Injector);

  constructor() {
    afterNextRender(() => {
      if (!isDevMode()) return;
      if (this.total() === undefined && this.pageCount() === undefined) {
        console.warn('ui-pagination: set total or pageCount, or there is only one page.', this.host);
      }
      const name = this.host.getAttribute('aria-label');
      const twin = [...this.doc.querySelectorAll('ui-pagination')].some((el) => el !== this.host && el.getAttribute('aria-label') === name);
      if (twin) console.warn(`ui-pagination: two paginations are both named "${name}". Give each an aria-label that says which list it pages.`, this.host);
    });
  }

  /** Goes to page `p`, unless it is the current page, out of range, or the pagination is disabled. */
  go(p: number) {
    if (this.disabled() || p < 1 || p > this.last() || p === this.current() || this.total() === 0) return;
    const focused = this.host.contains(this.doc.activeElement);
    this.page.set(p);
    if (!focused) return;
    afterNextRender(
      () => {
        if (!this.host.contains(this.doc.activeElement)) this.host.querySelector<HTMLElement>(`[data-page="${p}"]`)?.focus();
      },
      { injector: this.injector },
    );
  }

  protected resize(value: string) {
    const size = Number(value);
    if (!(size > 0) || size === this.pageSize()) return;
    const first = (this.current() - 1) * this.pageSize();
    this.pageSize.set(size);
    const p = Math.floor(first / size) + 1;
    if (p !== this.page()) this.page.set(p);
  }

  protected fill(text: string, values: Record<string, number>) {
    return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in values ? this.fmt().format(values[k]) : m));
  }

  private rangeAt(page: number) {
    const [t, total, size] = [this.t(), this.total(), this.pageSize()];
    if (total === undefined) return this.parts(t.pageOf, { page, count: this.last() });
    if (total <= 0) return this.parts(t.empty, { total: 0 });
    return this.parts(t.range, { from: (page - 1) * size + 1, to: Math.min(page * size, total), total });
  }

  private parts(text: string, values: Record<string, number>) {
    return text
      .split(/(\{\w+\})/)
      .filter(Boolean)
      .map((part) => {
        const key = /^\{(\w+)\}$/.exec(part)?.[1];
        if (key && key in values) return { text: this.fmt().format(values[key]), n: true, word: false };
        return { text: part, n: false, word: /\p{L}/u.test(part) };
      });
  }
}
