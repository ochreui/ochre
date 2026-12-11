// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Testimonial Wall, from Ochre (https://ochreui.dev).
 * Needs ochre.css (the --ui-* tokens), which `npx ochreui init` adds once.
 *
 * <ui-testimonial-wall [items]="quotes" [speed]="26" label="What our customers say" />
 * Quotes in up to three endlessly scrolling columns (3 from 740px, 2 from 480px, then 1), neighbours in opposite
 * directions. A column stops on hover, focus or touch hold, and can be dragged. With reduced motion it is a still
 * masonry. Bind `[(paused)]` for your own pause control.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-testimonial-wall-height             wall height (default 600px)
 *   --ui-testimonial-wall-fade               soft edge at the top and bottom (default 120px, Classic 96px)
 *   --ui-testimonial-wall-card-shadow        card edge at rest
 *   --ui-testimonial-wall-card-shadow-hover  card edge when lifted
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  afterNextRender,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  isDevMode,
  model,
  numberAttribute,
  signal,
  untracked,
  viewChildren,
} from '@angular/core';

export interface Testimonial {
  quote: string;
  name: string;
  role?: string;
  company?: string;
  /** Photo URL. Without one, or if it fails to load, the initials show instead. */
  avatar?: string;
  rating?: 1 | 2 | 3 | 4 | 5;
  verified?: boolean;
}

export interface TestimonialWallLabels {
  /** Spoken for the star row. */
  rated: (stars: number) => string;
  /** Spoken after the name of a verified person. */
  verified: string;
  /** Shown when there are no quotes. */
  empty: string;
}

const LABELS: TestimonialWallLabels = {
  rated: (n) => `Rated ${n} out of 5`,
  verified: 'Verified customer',
  empty: 'No testimonials yet.',
};

const DIR = [-1, 1, -1];
const PACE = [1, 0.84, 1.12];
const START = [0.07, 0.36, 0.25];
/** Where a keyboard-focused card that was partly hidden comes to rest, from the wall's edge. */
const NUDGE = 48;

interface Lane {
  off: number;
  v: number;
  len: number;
  hover: boolean;
  key: boolean;
  touch: boolean;
  fling: boolean;
  nudge: number;
  drag: { y: number; s: [number, number][] } | null;
  run?: Animation;
}

let nextId = 0;

@Component({
  selector: 'ui-testimonial-wall',
  host: {
    role: 'region',
    '[attr.aria-label]': 'label() || null',
    '[attr.data-cols]': 'count()',
    '[style.--_n]': 'count()',
    '[attr.data-still]': 'reduced() || null',
  },
  template: `
    @for (list of lists(); track $index; let c = $index) {
      <div style="position: relative; min-inline-size: 0; user-select: none; -webkit-user-select: none" [style.cursor]="reduced() ? null : dragging() === c ? 'grabbing' : 'grab'"
        (pointerdown)="down($event, c)" (pointermove)="move($event, c)" (pointerup)="up($event, c)" (pointercancel)="up($event, c)"
        (pointerenter)="hover($event, c, true)" (pointerleave)="hover($event, c, false)" (focusin)="focusIn($event, c)" (focusout)="focusOut($event, c)">
        <div #track style="will-change: transform">
          @for (k of copies()[c]; track k) {
            @let live = k === reals()[c];
            <ul style="display: flex; flex-direction: column; margin: 0; padding: 0; list-style: none" [attr.aria-hidden]="live ? null : 'true'">
              @for (t of list; track $index; let i = $index) {
                <li style="margin-block-end: var(--_lg)">
                  <figure [attr.tabindex]="live ? 0 : null" [attr.aria-labelledby]="live ? uid + c + '-' + i : null">
                    @if (t.rating) {
                      <div role="img" style="display: flex; gap: 2px; margin-block-end: calc(10px - var(--_g)); color: color-mix(in srgb, var(--ui-text) 40%, var(--ui-bg-surface))" [attr.aria-label]="text().rated(t.rating)">
                        @for (s of five; track s) {
                          <svg viewBox="0 0 12 12" aria-hidden="true" fill="currentColor" style="inline-size: var(--_st); block-size: var(--_st)" [style.opacity]="s < t.rating ? null : 0.35"><path d="M6 .7l1.5 3.54 3.83.33-2.9 2.52.86 3.74L6 8.85l-3.29 1.98.86-3.74L.67 4.57l3.83-.33z" /></svg>
                        }
                      </div>
                    }
                    <blockquote style="margin: 0"><p dir="auto" style="display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 10; overflow: hidden; margin: 0; color: var(--_ink); font-size: var(--_qs); line-height: var(--_ql); letter-spacing: -0.006em; white-space: pre-line; text-wrap: pretty; overflow-wrap: anywhere">{{ t.quote }}</p></blockquote>
                    <figcaption style="display: flex; align-items: center; gap: var(--ui-space-2-5); min-inline-size: 0">
                      @if (t.avatar && !failed().has(t.avatar)) {
                        <img class="av" [src]="t.avatar" alt="" width="32" height="32" loading="lazy" decoding="async" draggable="false" style="object-fit: cover" (error)="fail(t.avatar)" />
                      } @else {
                        <span class="av" aria-hidden="true" style="display: grid; place-items: center; background: color-mix(in srgb, var(--ui-bg-muted) 60%, var(--ui-bg-surface)); color: var(--ui-text-muted); font: var(--_iw) var(--_is) / 1 var(--ui-font-sans); letter-spacing: var(--_it)">{{ initials(t.name) }}</span>
                      }
                      <span style="display: grid; min-inline-size: 0">
                        <span style="display: flex; align-items: flex-start; gap: var(--_ng); font: var(--ui-weight-medium) var(--_ns) / var(--_nl) var(--ui-font-sans)">
                          <span class="cl" dir="auto" [attr.id]="live ? uid + c + '-' + i : null">{{ t.name }}</span>
                          @if (t.verified) {
                            <svg viewBox="0 0 14 14" aria-hidden="true" fill-rule="evenodd" style="flex: none; inline-size: 14px; block-size: 14px; margin-block-start: calc((var(--_nl) - 14px) / 2); fill: color-mix(in srgb, var(--ui-text) 30%, var(--ui-bg-surface))"><path d="M7 0a7 7 0 1 0 0 14A7 7 0 0 0 7 0ZM3.6 7.7l2.52 2.52 4.3-4.53-1.24-1.18-3.1 3.27L4.8 6.5Z" /></svg>
                            <span class="ui-sr">{{ text().verified }}</span>
                          }
                        </span>
                        @if (meta(t); as m) {<span class="cl" dir="auto" style="color: var(--ui-text-muted); font-size: var(--_rs); line-height: var(--_rh)">{{ m }}</span>}
                      </span>
                    </figcaption>
                  </figure>
                </li>
              }
            </ul>
          }
        </div>
      </div>
    } @empty {
      <p class="empty" style="grid-column: 1 / -1; align-self: center; margin: 0; padding: var(--ui-space-8) 0; color: var(--ui-text-muted); font-size: var(--ui-text-base); text-align: center">{{ text().empty }}</p>
    }
  `,
  styles: `
    :host {
      --_f: var(--ui-testimonial-wall-fade, 120px);
      --_mask: linear-gradient(#0000, #0006 calc(var(--_f) * .4), #000 var(--_f), #000 calc(100% - var(--_f)), #0006 calc(100% - var(--_f) * .4), #0000);
      --_lg: var(--ui-space-4);
      --_pb: var(--ui-space-5);
      --_pi: var(--ui-space-5);
      --_g: var(--ui-space-4);
      --_r: var(--ui-radius-lg);
      --_up: -2px;
      --_dim: .6;
      --_av: 32px;
      --_qs: var(--ui-text-md);
      --_ql: var(--ui-leading-md);
      --_st: 12px;
      --_ns: var(--ui-text-base);
      --_nl: var(--ui-leading-base);
      --_ng: var(--ui-space-1);
      --_rs: var(--ui-text-sm);
      --_rh: 16px;
      --_iw: var(--ui-weight-medium);
      --_is: var(--ui-text-sm);
      --_it: 0;
      --_rw: .5px;
      --_e: color-mix(in srgb, var(--ui-bg-muted) 88%, var(--ui-bg-surface));
      --_s: color-mix(in srgb, var(--ui-gray-1000) 6%, transparent);
      --_s1: light-dark(var(--_s), #0000);
      --_s2: var(--_s);
      --_c: color-mix(in srgb, var(--ui-gray-1000) 14%, transparent);
      --_cb: 24px;
      --_cs: -12px;
      --_ink: var(--ui-text);
      --_lift: var(--ui-testimonial-wall-card-shadow-hover, 0 0 0 var(--_rw) var(--_e), 0 2px 4px var(--_s2), 0 12px var(--_cb) var(--_cs) var(--_c));
      display: grid;
      grid-template-columns: repeat(var(--_n, 1), minmax(0, 1fr));
      gap: var(--ui-space-4);
      box-sizing: border-box;
      block-size: var(--ui-testimonial-wall-height, 600px);
      padding: 0 var(--ui-space-3);
      overflow: clip;
      mask: var(--_mask);
      color: var(--ui-text);
      font-family: var(--ui-font-sans);
    }
    :host(:not([data-cols='3'])) { --_lg: var(--ui-space-3); }
    :host([data-cols='1']) { --_pb: 18px; --_pi: 18px; }
    :host(:has(.empty)) { block-size: auto; mask: none; }
    figure {
      display: flex; flex-direction: column; gap: var(--_g); box-sizing: border-box; margin: 0;
      padding: calc(var(--_pb) - 1px) calc(var(--_pi) - 1px); border: 1px solid #0000; border-radius: var(--_r); outline: 0;
      background: var(--ui-bg-surface);
      box-shadow: var(--ui-testimonial-wall-card-shadow, 0 0 0 var(--_rw) var(--_e), 0 1px 1px -1px var(--_s1), 0 1px 2px var(--_s2));
      transition: calc(320ms * var(--ui-motion-scale)) cubic-bezier(.1, .85, .55, 1);
      transition-property: translate, box-shadow, opacity;
    }
    figure:focus-visible { translate: 0 var(--_up); box-shadow: var(--_lift); outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    @media (hover: hover) {
      figure:hover { translate: 0 var(--_up); box-shadow: var(--_lift); }
      :host(:has(figure:hover)) figure:not(:hover) { opacity: var(--_dim); }
    }
    .av { flex: none; box-sizing: border-box; inline-size: var(--_av); block-size: var(--_av); border: 1px solid #0000; border-radius: 50%; }
    .cl { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; }
    @container style(--ui-look-tray: 1) {
      :host {
        --_f: var(--ui-testimonial-wall-fade, 96px);
        --_mask: linear-gradient(#0000, #000 var(--_f), #000 calc(100% - var(--_f)), #0000);
        --_pb: 18px; --_g: 14px; --_r: 16px; --_up: -3px; --_dim: .62; --_av: 36px; --_ql: 1.6; --_rw: 1px;
        --_s1: #0000; --_s2: light-dark(var(--_s), #0000); --_cb: 28px; --_cs: -10px;
        --_ink: color-mix(in srgb, var(--ui-text) 83%, var(--ui-bg-surface));
        --_st: 13px; --_ns: 13.5px; --_nl: 18px; --_ng: 5px; --_rs: 12.5px; --_rh: 17px;
        --_iw: var(--ui-weight-semibold); --_is: 12.5px; --_it: .01em;
      }
      :host(:not([data-cols='3'])) { --_lg: 14px; }
      :host([data-cols='1']) { --_qs: 15px; --_ql: 23.7px; }
    }
    :host([data-still]) { block-size: auto; mask: none; }
    @media (prefers-reduced-motion: reduce) {
      :host { block-size: auto; mask: none; }
    }
    @media (forced-colors: active) {
      figure, .av { border-color: CanvasText; }
    }
  `,
})
export class UiTestimonialWall {
  /** The quotes, dealt round-robin into the columns: quote i goes to column i mod n. */
  readonly items = input.required<readonly Testimonial[]>();
  /** The most columns on a wide wall. Fewer below 740px and 480px of the wall's own width, or with fewer quotes. */
  readonly columns = input<1 | 2 | 3, unknown>(3, { transform: (v: unknown) => Math.min(3, Math.max(1, Math.round(numberAttribute(v, 3)))) as 1 | 2 | 3 });
  /** Pixels per second of the first column; the others run 16% slower and 12% faster, in alternating directions. */
  readonly speed = input(28, { transform: (v: unknown) => Math.max(0, numberAttribute(v, 28)) });
  /** The hovered column eases to a stop. Keyboard focus and a touch hold always stop their column. */
  readonly pauseOnHover = input(true, { transform: booleanAttribute });
  /** Eases every column to a stop while true: bind it to your own pause control. */
  readonly paused = model(false);
  /** Accessible name of the wall. */
  readonly label = input('What customers say');
  /** Every spoken or shown string, for translation. */
  readonly labels = input<Partial<TestimonialWallLabels>>({});

  protected readonly text = computed(() => ({ ...LABELS, ...this.labels() }));
  protected readonly five = [0, 1, 2, 3, 4];
  protected readonly uid = `ui-tw-${nextId++}-`;

  private readonly doc = inject(DOCUMENT);
  private readonly win = this.doc.defaultView;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly tracks = viewChildren<ElementRef<HTMLElement>>('track');

  private readonly width = signal(Infinity);
  private readonly height = signal(0);
  private readonly lens = signal<number[]>([]);
  private readonly seen = signal(true);
  private readonly visible = signal(true);
  protected readonly reduced = signal(false);
  protected readonly dragging = signal(-1);
  protected readonly failed = signal<ReadonlySet<string>>(new Set());

  protected readonly count = computed(() => {
    const w = this.width();
    const fit = w >= 740 ? 3 : w >= 480 ? 2 : 1;
    return Math.max(0, Math.min(this.columns(), fit, this.items().length));
  });
  protected readonly lists = computed(() => {
    const n = this.count();
    const out: Testimonial[][] = Array.from({ length: n }, () => []);
    this.items().forEach((t, i) => out[i % n].push(t));
    return out;
  });
  /** Copies before the real list, per column: enough that the track always covers the wall. */
  protected readonly reals = computed(() =>
    this.lists().map((_, c) => {
      const len = this.lens()[c];
      return this.reduced() ? 0 : len ? Math.max(1, Math.ceil(this.height() / len)) : 1;
    }),
  );
  protected readonly copies = computed(() => this.reals().map((r) => Array.from({ length: 2 * r + 1 }, (_, k) => k)));
  private readonly awake = computed(() => this.seen() && this.visible() && !this.reduced());

  private lanes: Lane[] = [];
  private raf = 0;
  private last = -1;

  constructor() {
    const destroy = inject(DestroyRef);
    let ro: ResizeObserver | undefined;

    effect(() => {
      const els = this.tracks().map((t) => t.nativeElement);
      if (!ro) return;
      ro.disconnect();
      ro.observe(this.host);
      els.forEach((el) => ro!.observe(el));
    });
    effect(() => {
      this.paused();
      this.speed();
      if (this.awake()) untracked(() => this.kick());
      else this.stop();
    });

    afterNextRender(() => {
      const win = this.win;
      if (isDevMode() && !this.label()) console.warn('ui-testimonial-wall: give the wall a label.', this.host);
      if (!win) return;
      const mq = win.matchMedia?.('(prefers-reduced-motion: reduce)');
      const onMotion = () => {
        const scale = parseFloat(win.getComputedStyle(this.host).getPropertyValue('--ui-motion-scale'));
        this.reduced.set(!!mq?.matches || scale === 0);
        this.paintAll();
      };
      onMotion();
      mq?.addEventListener?.('change', onMotion);
      const onVisibility = () => this.visible.set(this.doc.visibilityState !== 'hidden');
      onVisibility();
      this.doc.addEventListener('visibilitychange', onVisibility);
      const io = win.IntersectionObserver ? new win.IntersectionObserver((e) => this.seen.set(e[e.length - 1].isIntersecting)) : undefined;
      io?.observe(this.host);
      if (win.ResizeObserver) {
        ro = new win.ResizeObserver(() => this.measure());
        ro.observe(this.host);
        this.tracks().forEach((t) => ro!.observe(t.nativeElement));
      }
      destroy.onDestroy(() => {
        this.stop();
        ro?.disconnect();
        io?.disconnect();
        mq?.removeEventListener?.('change', onMotion);
        this.doc.removeEventListener('visibilitychange', onVisibility);
      });
    });
  }

  protected initials(name: string) {
    const w = name.trim().split(/\s+/);
    return ((Array.from(w[0] ?? '')[0] ?? '') + (w.length > 1 ? (Array.from(w[w.length - 1])[0] ?? '') : '')).toUpperCase();
  }

  protected meta(t: Testimonial) {
    return [t.role, t.company].filter(Boolean).join(' · ');
  }

  protected fail(url: string) {
    this.failed.update((s) => new Set(s).add(url));
  }

  protected hover(e: PointerEvent, c: number, on: boolean) {
    if (e.pointerType === 'touch') return;
    this.lane(c).hover = on && this.pauseOnHover();
    this.kick();
  }

  protected down(e: PointerEvent, c: number) {
    const l = this.lane(c);
    if (e.pointerType === 'touch') {
      l.touch = true;
      return this.kick();
    }
    if (e.button !== 0 || this.reduced()) return;
    this.kick();
    l.drag = { y: e.clientY, s: [[e.timeStamp, e.clientY]] };
    l.v = l.nudge = 0;
    l.fling = false;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    this.dragging.set(c);
  }

  protected move(e: PointerEvent, c: number) {
    const l = this.lanes[c];
    if (!l?.drag) return;
    l.off += e.clientY - l.drag.y;
    l.drag.y = e.clientY;
    l.drag.s = [...l.drag.s.filter(([t]) => e.timeStamp - t < 100), [e.timeStamp, e.clientY]];
    this.wrap(l);
    this.paint(c);
  }

  protected up(e: PointerEvent, c: number) {
    const l = this.lane(c);
    l.touch = false;
    if (l.drag) {
      const s = l.drag.s.filter(([t]) => e.timeStamp - t < 80);
      const [t0, y0] = s[0] ?? [0, 0];
      const [t1, y1] = s[s.length - 1] ?? [0, 0];
      l.v = s.length > 1 && t1 > t0 ? Math.max(-4000, Math.min(4000, ((y1 - y0) * 1000) / (t1 - t0))) : 0;
      l.fling = true;
      l.hover = false;
      l.drag = null;
      this.dragging.set(-1);
    }
    this.kick();
  }

  protected focusIn(e: FocusEvent, c: number) {
    const l = this.lane(c);
    const el = e.target as HTMLElement;
    this.settle();
    l.key = !!el.matches?.(':focus-visible') && !this.reduced();
    if (!l.key) return this.kick();
    const wall = this.host.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    const z = this.host.offsetHeight / wall.height || 1;
    const h = wall.height * z;
    const r = this.reals()[c] ?? 1;
    let best = { k: 0, n: Infinity };
    for (const k of [0, -1, 1]) {
      const off = l.off + k * l.len;
      if (k && (!l.len || off < h - (r + 1) * l.len || off > r * l.len)) continue;
      const top = (box.top - wall.top) * z + k * l.len;
      const bottom = top + box.height * z;
      const n = top < 0 ? NUDGE - top : bottom > h ? Math.max(h - NUDGE - bottom, NUDGE - top) : 0;
      if (Math.abs(n) < Math.abs(best.n)) best = { k, n };
    }
    l.off += best.k * l.len;
    this.paint(c);
    if (best.n) {
      l.v = 0;
      l.nudge = best.n;
    }
    this.kick();
  }

  protected focusOut(e: FocusEvent, c: number) {
    const to = e.relatedTarget as Node | null;
    if (to && (e.currentTarget as HTMLElement).contains(to)) return;
    this.lane(c).key = false;
    this.kick();
  }

  private lane(c: number): Lane {
    return (this.lanes[c] ??= { off: 0, v: this.base(c), len: 0, hover: false, key: false, touch: false, fling: false, nudge: 0, drag: null });
  }

  private base(c: number) {
    return DIR[c % 3] * PACE[c % 3] * this.speed();
  }

  private measure() {
    this.settle();
    const tracks = this.tracks();
    this.width.set(this.host.offsetWidth);
    this.height.set(this.host.clientHeight);
    this.lanes.length = tracks.length;
    const lens = tracks.map((t, c) => {
      const len = (t.nativeElement.firstElementChild as HTMLElement | null)?.offsetHeight ?? 0;
      const l = this.lane(c);
      if (len && len !== l.len) l.off = l.len ? l.off % len : START[c % 3] * len;
      l.len = len;
      return len;
    });
    if (lens.join() !== this.lens().join()) this.lens.set(lens);
    this.paintAll();
    this.kick();
  }

  private wrap(l: Lane) {
    if (!l.len) return;
    if (!l.key) l.off = ((l.off % l.len) + l.len) % l.len;
    else {
      const r = Math.max(1, Math.ceil(this.height() / l.len));
      l.off = Math.min(r * l.len, Math.max(this.height() - (r + 1) * l.len, l.off));
    }
  }

  private paint(c: number) {
    const el = this.tracks()[c]?.nativeElement;
    const l = this.lanes[c];
    if (!el || !l) return;
    el.style.transform = this.reduced() || !l.len ? '' : `translate3d(0, ${l.off - (this.reals()[c] ?? 1) * l.len}px, 0)`;
  }

  private paintAll() {
    this.tracks().forEach((_, c) => this.paint(c));
  }

  private kick() {
    this.settle();
    if (!this.raf && this.awake() && this.win?.requestAnimationFrame) {
      if (!this.resumed) this.last = -1;
      this.raf = this.win.requestAnimationFrame(this.frame);
    }
    this.resumed = false;
  }

  /** When the frame loop next re-reads --ui-motion-scale, so setting it to 0 later still stops the wall. */
  private checkAt = 0;
  /** Set when a column just left the compositor, so the next frame moves it on from that moment. */
  private resumed = false;
  private poll: ReturnType<typeof setInterval> | undefined;

  private stop() {
    if (this.raf) this.win?.cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.settle();
    this.resumed = false;
  }

  /** A column at a steady pace runs as a compositor animation until something changes. */
  private drift(c: number, now: number) {
    const l = this.lanes[c];
    const el = this.tracks()[c]?.nativeElement;
    if (!el?.animate || !l?.len) return false;
    const r = this.reals()[c] ?? 1;
    const y = (o: number) => ({ transform: `translate3d(0, ${o - r * l.len}px, 0)` });
    const up = l.v > 0;
    l.run = el.animate([y(up ? 0 : l.len), y(up ? l.len : 0)], { duration: (l.len / Math.abs(l.v)) * 1000, iterations: Infinity });
    l.run.startTime = now - ((up ? l.off : l.len - l.off) / Math.abs(l.v)) * 1000;
    this.poll ??= setInterval(() => {
      if (parseFloat(this.win!.getComputedStyle(this.host).getPropertyValue('--ui-motion-scale')) !== 0) return;
      this.reduced.set(true);
      this.stop();
    }, 500);
    return true;
  }

  /** Brings drifting columns back to the frame loop, where they are. */
  private settle() {
    let any = false;
    this.lanes.forEach((l, c) => {
      const a = l?.run;
      if (!a) return;
      const p = ((Math.abs(l.v) * Number(a.currentTime ?? 0)) / 1000) % l.len;
      l.off = l.v > 0 ? p : l.len - p;
      a.cancel();
      l.run = undefined;
      this.wrap(l);
      this.paint(c);
      any = true;
    });
    if (!any) return;
    clearInterval(this.poll);
    this.poll = undefined;
    if (!this.raf) {
      this.resumed = true;
      this.last = Number(this.doc.timeline?.currentTime ?? this.win?.performance?.now() ?? 0);
    }
  }

  private readonly frame = (now: number) => {
    this.raf = 0;
    if (now >= this.checkAt) {
      this.checkAt = now + 500;
      if (parseFloat(this.win!.getComputedStyle(this.host).getPropertyValue('--ui-motion-scale')) === 0) {
        this.reduced.set(true);
        this.paintAll();
        return;
      }
    }
    const dt = this.last < 0 ? 0 : Math.min(now - this.last, 50) / 1000;
    this.last = now;
    const held = this.paused();
    let busy = false;
    this.lanes.forEach((l, c) => {
      if (!l.len || l.drag || l.run) return;
      const goal = held || l.hover || l.key || l.touch ? 0 : this.base(c);
      l.v += (goal - l.v) * (1 - Math.exp(-dt / (l.fling ? 0.55 : goal ? 0.75 : 0.33)));
      if (Math.abs(goal - l.v) < 0.02) {
        l.v = goal;
        l.fling = false;
      }
      l.off += l.v * dt;
      if (l.nudge) {
        let step = l.nudge * (1 - Math.exp(-dt / 0.14));
        if (Math.abs(l.nudge - step) < 0.25) step = l.nudge;
        l.off += step;
        l.nudge -= step;
      }
      this.wrap(l);
      this.paint(c);
      if (goal && l.v === goal && !l.nudge && !l.key && this.drift(c, now)) return;
      busy ||= l.v !== 0 || l.v !== goal || l.nudge !== 0;
    });
    if (busy && this.awake()) this.raf = this.win!.requestAnimationFrame(this.frame);
  };
}
