// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Number Ticker, from Ochre (https://ochreui.dev).
 * Needs ochre.css (`npx ochreui init`).
 *
 * <p class="kpi"><ui-number-ticker [value]="revenue()" [format]="{ style: 'currency', currency: 'USD', maximumFractionDigits: 0 }" /></p>
 * Odometer digits that roll to each new value and count in from zero the first time they scroll into view.
 * Formatting is Intl.NumberFormat; size, weight and colour come from the parent.
 *
 * Public styling hook (set it on the element or any ancestor):
 *   --ui-number-ticker-fade   how far the soft fade reaches into the top and bottom of each digit window (default 20%)
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  LOCALE_ID,
  afterRenderEffect,
  computed,
  inject,
  input,
  isDevMode,
  linkedSignal,
  numberAttribute,
  untracked,
  viewChildren,
} from '@angular/core';

export type NumberTickerLive = 'polite' | 'off';

interface Cell {
  key: string;
  ch: string;
  /** 0 to 9 for a rolling column, -1 for a static character. */
  d: number;
  fresh: boolean;
}

const LH = 1.15;
const RTL = /[‏؜֐-׿؀-ٟ٪-ۯۺ-ࣿיִ-﷿ﹰ-ﻼ]/;
const wrap = (n: number) => ((n % 10) + 10) % 10;
const ease = (p: number) => 1 - (1 - p) ** 4;

@Component({
  selector: 'ui-number-ticker',
  host: { '[attr.aria-live]': 'live()' },
  template: `
    <span class="sr">{{ text() }}</span>
    @if (plain()) {
      <span aria-hidden="true">{{ text() }}</span>
    } @else {
      <span class="r" aria-hidden="true">
        @for (c of cells(); track c.key) {
          @if (c.d < 0) {
            <span class="c">{{ c.ch }}</span>
          } @else {
            <span class="w" [attr.data-in]="c.fresh || null"><span #strip class="s" [attr.data-k]="c.key" [style.translate]="'0 ' + c.d * -LH + 'em'">@for (g of glyphs(); track $index) {<span>{{ g }}</span>}</span></span>
          }
        }
      </span>
    }
  `,
  styles: `
    :host {
      --_f: var(--ui-number-ticker-fade, 20%);
      position: relative;
      display: inline-flex;
      box-sizing: border-box;
      line-height: 1.15;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .sr { position: absolute; inline-size: 1px; block-size: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); }
    .r { display: flex; direction: ltr; unicode-bidi: isolate; }
    .c, .s > span { display: block; block-size: 1.15em; white-space: pre; }
    .w {
      display: block;
      block-size: 1.15em;
      overflow: hidden;
      mask-image: linear-gradient(transparent, #000 var(--_f), #000 calc(100% - var(--_f)), transparent);
    }
    .w[data-in] { animation: in calc(450ms * var(--ui-motion-scale, 1)) cubic-bezier(0.22, 1, 0.36, 1) both; }
    .s { display: block; }
    @keyframes in { from { opacity: 0; translate: 0 -0.4em; } }
  `,
})
export class UiNumberTicker {
  /** The number shown. Change it and the digits roll to the new value. */
  readonly value = input.required<number>();
  /** `Intl.NumberFormat` options: currency, percent, compact notation, fraction digits, sign display. */
  readonly format = input<Intl.NumberFormatOptions>({});
  /** Locale for `Intl.NumberFormat`, such as `en-US` or `de-DE`. Default: the app's `LOCALE_ID`. */
  readonly locale = input<string>();
  /** Length of one roll, in ms. */
  readonly duration = input(900, { transform: numberAttribute });
  /** Wait before the first count-in, in ms. Later changes roll at once. */
  readonly delay = input(0, { transform: numberAttribute });
  /** `polite` announces the final value once per change; `off` keeps a dashboard full of tickers quiet. */
  readonly live = input<NumberTickerLive>('polite');

  protected readonly LH = LH;
  private readonly appLocale = inject(LOCALE_ID);
  private readonly doc = inject(DOCUMENT);
  private readonly win = this.doc.defaultView;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly strips = viewChildren<ElementRef<HTMLElement>>('strip');

  private readonly fmt = computed(() => new Intl.NumberFormat(this.locale() ?? this.appLocale, this.format()));
  /** The ten digits of the formatter's numbering system, then 0 again so a roll can pass 9 → 0 without a jump. */
  protected readonly glyphs = computed(() => {
    const f = new Intl.NumberFormat(this.locale() ?? this.appLocale, {
      numberingSystem: this.fmt().resolvedOptions().numberingSystem,
      useGrouping: false,
    });
    const digits = Array.from({ length: 10 }, (_, i) => f.format(i));
    return [...digits, digits[0]];
  });
  protected readonly text = computed(() => this.fmt().format(this.value()));
  protected readonly plain = computed(() => RTL.test(this.text()));
  private readonly parts = computed(() => {
    const digits = this.glyphs();
    const chars: { ch: string; d: number }[] = [];
    for (const p of this.fmt().formatToParts(this.value())) {
      const num = p.type === 'integer' || p.type === 'fraction';
      for (const ch of p.value) chars.push({ ch, d: num ? digits.indexOf(ch) % 10 : -1 });
    }
    let col = 0;
    return chars.reverse().map(({ ch, d }, i) => ({ ch, d, key: d < 0 ? `s${i}${ch}` : `d${col++}` })).reverse();
  });
  protected readonly cells = linkedSignal<{ ch: string; d: number; key: string }[], Cell[]>({
    source: this.parts,
    computation: (parts, prev) => {
      const before = prev && new Set(prev.value.map((c) => c.key));
      return parts.map((p) => ({ ...p, fresh: !!before && p.d >= 0 && !before.has(p.key) }));
    },
  });

  /** Per digit column: where the current roll started and where it lands, in cells (unwrapped). */
  private track = new Map<string, [number, number]>();
  private t0 = 0;
  private dur = 0;
  private frame = 0;
  private last = 0;
  private pending = false;
  private seen = false;
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    let first = true;
    let io: IntersectionObserver | undefined;
    /** Hydrating server HTML: keep the printed digits unless the ticker turns out to be off-screen. */
    let hydrating = !!this.host.firstChild;
    const onVisibility = () => this.doc.visibilityState === 'hidden' && this.frame && this.land();
    const onPrint = () => {
      clearTimeout(this.timer);
      this.pending = false;
      this.settle();
    };

    afterRenderEffect(() => {
      const cells = this.cells();
      const value = this.value();
      untracked(() => {
        if (!first) {
          this.roll(cells, value >= this.last ? 1 : -1);
          this.last = value;
          return;
        }
        first = false;
        this.last = value;
        if (isDevMode() && !Number.isFinite(value)) {
          console.warn('ui-number-ticker: value is not a finite number, so it shows and announces as text.', this.host);
        }
        const can = !!this.win?.IntersectionObserver;
        this.pending = can && !hydrating && !this.still();
        for (const c of cells) if (c.d >= 0) this.track.set(c.key, this.pending ? [0, 0] : [c.d, c.d]);
        this.paint(0);
        this.doc.addEventListener('visibilitychange', onVisibility);
        this.win?.addEventListener('beforeprint', onPrint);
        if (!can) return;
        io = new this.win!.IntersectionObserver(
          (entries) => {
            const e = entries[entries.length - 1];
            if (hydrating) {
              hydrating = false;
              if (!e.isIntersecting && !this.still()) {
                this.pending = true;
                for (const k of this.track.keys()) this.track.set(k, [0, 0]);
                this.paint(0);
              }
            }
            this.seen = e.isIntersecting;
            if (!this.seen && this.frame) this.land();
            const view = e.rootBounds?.height ?? this.win?.innerHeight ?? 0;
            if (this.pending && e.isIntersecting && (e.intersectionRatio >= 0.1 || e.intersectionRect.height >= Math.min(24, view / 4))) {
              this.pending = false;
              this.timer = setTimeout(() => this.roll(this.cells(), 1), this.delay());
            }
          },
          { threshold: [0, 0.1, ...Array.from({ length: 10 }, (_, i) => 0.25 / 2 ** i)] },
        );
        io.observe(this.host);
      });
    });

    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.timer);
      if (this.frame) this.win?.cancelAnimationFrame?.(this.frame);
      io?.disconnect();
      this.doc.removeEventListener('visibilitychange', onVisibility);
      this.win?.removeEventListener('beforeprint', onPrint);
    });
  }

  /** Reduced motion, or --ui-motion-scale: 0. */
  private still(): boolean {
    const w = this.win;
    if (!w?.matchMedia || w.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    return this.scale() === 0;
  }

  private scale(): number {
    const s = parseFloat(this.win?.getComputedStyle(this.host).getPropertyValue('--ui-motion-scale') ?? '');
    return Number.isNaN(s) ? 1 : s;
  }

  private at(key: string, now: number): number {
    const [from, to] = this.track.get(key) ?? [0, 0];
    const p = this.dur ? Math.min(1, Math.max(0, (now - this.t0) / this.dur)) : 1;
    return from + (to - from) * ease(p);
  }

  private roll(cells: Cell[], dir: number): void {
    const now = this.win?.performance?.now() ?? 0;
    const move = !this.pending && this.seen && this.doc.visibilityState !== 'hidden' && !this.still();
    const next = new Map<string, [number, number]>();
    let moving = false;
    for (const c of cells) {
      if (c.d < 0) continue;
      if (this.pending || !move) {
        next.set(c.key, this.pending ? [0, 0] : [c.d, c.d]);
        continue;
      }
      const cur = wrap(this.track.has(c.key) ? this.at(c.key, now) : 0);
      const to = dir > 0 ? cur + wrap(c.d - cur) : cur - wrap(cur - c.d);
      moving ||= Math.abs(to - cur) > 1e-3;
      next.set(c.key, [cur, to]);
    }
    this.track = next;
    this.t0 = now;
    this.dur = moving ? this.duration() * this.scale() : 0;
    this.paint(now);
    if (this.dur > 0 && !this.frame) this.frame = this.win!.requestAnimationFrame(this.step);
  }

  private readonly step = (now: number) => {
    this.frame = 0;
    if (!this.seen || this.doc.visibilityState === 'hidden' || now - this.t0 >= this.dur) return this.land();
    this.paint(now);
    this.frame = this.win!.requestAnimationFrame(this.step);
  };

  /** Puts every column on the digit of the current value at once. */
  private settle(): void {
    this.track = new Map(this.cells().filter((c) => c.d >= 0).map((c) => [c.key, [c.d, c.d]]));
    this.land();
  }

  /** Puts every column on its final digit at once. */
  private land(): void {
    if (this.frame) this.win?.cancelAnimationFrame?.(this.frame);
    this.frame = 0;
    for (const [k, [, to]] of this.track) this.track.set(k, [to, to]);
    this.dur = 0;
    this.paint(0);
  }

  private paint(now: number): void {
    for (const { nativeElement: el } of this.strips()) {
      const y = wrap(this.at(el.dataset['k']!, now));
      el.style.translate = `0 ${+(y * -LH).toFixed(4)}em`;
    }
  }
}
