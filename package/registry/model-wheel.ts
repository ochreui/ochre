// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Model Wheel, from Ochre (https://ochreui.dev).
 * Needs ochre.css (the --ui-* tokens), which `npx ochreui init` adds once.
 *
 * <ui-model-wheel />  or  <ui-model-wheel [models]="mine" [hold]="2400" label="Models you can switch between" />
 * A slot-machine drum of model names that turns one row every `hold` ms. Drag or flick to spin; hover holds it.
 * A picture, not a picker: it reports nothing.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-model-wheel-fill    the fill behind the middle row (default: a soft grey a step off the page)
 *   --ui-model-wheel-radius  its corners (default: the large radius)
 */
import { Component, DOCUMENT, DestroyRef, ElementRef, afterNextRender, afterRenderEffect, computed, inject, input, isDevMode, numberAttribute, signal, untracked } from '@angular/core';

/** One row: a name and a filled mark. The mark follows the row's text colour unless it has a `color`. */
export interface ModelWheelItem {
  name: string;
  /** One SVG path for the mark, drawn in `viewBox`. */
  path: string;
  /** Any CSS colour for the mark; left out, it follows the text. */
  color?: string;
  /** The mark's colour in dark mode. Default: `color`. */
  darkColor?: string;
  /** The mark's SVG viewBox. Default: `'0 0 24 24'`. */
  viewBox?: string;
}

/** Sample names and marks. They are invented placeholders: pass your own `models`. */
export const MODEL_WHEEL_DEFAULTS: readonly ModelWheelItem[] = [
  {
    name: 'Sorrel',
    path: 'M12 .8l1.3 8.06 6.62-4.78-4.78 6.62 8.06 1.3-8.06 1.3 4.78 6.62-6.62-4.78L12 23.2l-1.3-8.06-6.62 4.78 4.78-6.62L.8 12l8.06-1.3-4.78-6.62 6.62 4.78Z',
    color: 'color-mix(in srgb, color-mix(in srgb, var(--ui-hue-orange) 70%, var(--ui-hue-red)) 80%, var(--ui-gray-1000))',
    darkColor: 'color-mix(in srgb, var(--ui-hue-orange) 80%, var(--ui-hue-red))',
  },
  { name: 'Kestrel', path: 'M2.5 9.5a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0-13 0ZM5 9.5a4 4 0 1 1 8 0a4 4 0 1 1-8 0ZM8.5 14.5a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0-13 0ZM11 14.5a4 4 0 1 1 8 0a4 4 0 1 1-8 0Z' },
  {
    name: 'Willow',
    path: 'M12 1C12 7 17 12 23 12C17 12 12 17 12 23C12 17 7 12 1 12C7 12 12 7 12 1Z',
    color: 'color-mix(in srgb, var(--ui-hue-purple) 80%, var(--ui-hue-blue))',
    darkColor: 'color-mix(in srgb, color-mix(in srgb, var(--ui-hue-purple) 80%, var(--ui-hue-blue)) 90%, var(--ui-gray-0))',
  },
  {
    name: 'Lanternfly',
    path: 'M6 2h12a1.5 1.5 0 0 1 1.5 1.5V22L12 17l-7.5 5V3.5A1.5 1.5 0 0 1 6 2Z',
    color: 'color-mix(in srgb, var(--ui-hue-teal) 75%, var(--ui-gray-1000))',
    darkColor: 'color-mix(in srgb, var(--ui-hue-teal) 92%, var(--ui-gray-1000))',
  },
  {
    name: 'Bluebell',
    path: 'M1.5 12C5.5 5.5 13.5 4.5 18 10l4.5-4.5v13L18 14c-4.5 5.5-12.5 4.5-16.5-2ZM7 10.2a1.3 1.3 0 1 0 0 .01Z',
    color: 'color-mix(in srgb, var(--ui-hue-blue) 90%, var(--ui-gray-1000))',
    darkColor: 'var(--ui-hue-blue)',
  },
  {
    name: 'Saffron',
    path: 'M1.5 21V15h4v-4h4V5h5v6h4v4h4v6h-6.5v-4.5h-8V21Z',
    color: 'color-mix(in srgb, var(--ui-hue-orange) 77%, var(--ui-gray-1000))',
    darkColor: 'color-mix(in srgb, var(--ui-hue-amber) 60%, var(--ui-hue-orange))',
  },
  {
    name: 'Fern',
    path: 'M12 2.5c.6 0 1.1.3 1.4.8l8.3 14.9c.6 1.1-.2 2.3-1.4 2.3H3.7c-1.2 0-2-1.2-1.4-2.3l8.3-14.9c.3-.5.8-.8 1.4-.8ZM12 9.5l-4.2 7.5h8.4Z',
    color: 'color-mix(in srgb, color-mix(in srgb, var(--ui-hue-purple) 55%, var(--ui-hue-pink)) 90%, var(--ui-gray-1000))',
    darkColor: 'color-mix(in srgb, color-mix(in srgb, var(--ui-hue-pink) 55%, var(--ui-hue-purple)) 90%, var(--ui-gray-0))',
  },
  {
    name: 'Cedar',
    path: 'M1 12a5.8 5.8 0 1 0 11.6 0a5.8 5.8 0 1 0-11.6 0ZM3.9 12a2.9 2.9 0 1 1 5.8 0a2.9 2.9 0 1 1-5.8 0ZM11.4 12a5.8 5.8 0 1 0 11.6 0a5.8 5.8 0 1 0-11.6 0ZM14.3 12a2.9 2.9 0 1 1 5.8 0a2.9 2.9 0 1 1-5.8 0Z',
    color: 'var(--ui-indigo-light)',
    darkColor: 'var(--ui-indigo-dark)',
  },
];

const ROW = 44;
const STEP = 20;
const RADIUS = ROW / 2 / Math.tan(Math.PI / 18);
const DETENT = 0.43;
const TAU = Math.PI * 2;

type Mode = 'hold' | 'turn' | 'drag' | 'snap';

function pose(d: number, n: number): { t: string; o: string } {
  const deg = STEP * d;
  const a = Math.abs(deg);
  const rad = (deg * Math.PI) / 180;
  const fade = Math.min(Math.max((Math.min(n * 10, 90) - a) / 10, 0), 1);
  const o = a >= 90 ? 0 : Math.cos(rad) ** 1.6 * fade;
  const y = RADIUS * Math.sin(rad);
  const z = RADIUS * (Math.cos(rad) - 1);
  return { t: `translate3d(0, ${y.toFixed(2)}px, ${z.toFixed(2)}px) rotateX(${(-deg).toFixed(3)}deg)`, o: o.toFixed(3) };
}

const wrap = (d: number, n: number) => ((((d + n / 2) % n) + n) % n) - n / 2;
const detent = (l: number) => l - (DETENT * Math.sin(TAU * l)) / TAU;

@Component({
  selector: 'ui-model-wheel',
  host: {
    '[attr.role]': "label() ? 'img' : null",
    '[attr.aria-label]': 'label() || null',
    '[attr.aria-hidden]': "label() ? null : 'true'",
  },
  template: `
    <div class="fill" aria-hidden="true"></div>
    <div class="drum" aria-hidden="true">
      @for (m of models(); track $index) {
        <div class="row" [attr.data-active]="active() === $index ? '' : null" [style.transform]="rest()[$index].t" [style.opacity]="rest()[$index].o">
          <span><svg [attr.viewBox]="m.viewBox ?? '0 0 24 24'" width="18" height="18" aria-hidden="true" focusable="false"><path [attr.d]="m.path" [style.--c]="m.color ?? null" [style.--cd]="m.darkColor ?? null" /></svg>{{ m.name }}</span>
        </div>
      }
    </div>
  `,
  styles: `
    @layer ui {
      :host { position: relative; display: grid; inline-size: min(360px, 100%); block-size: 308px; }
    }
    :host {
      box-sizing: border-box;
      cursor: grab;
      touch-action: none;
      user-select: none;
      -webkit-user-select: none;
      color: var(--ui-text-muted);
      font: calc(var(--ui-weight-medium) - 50) var(--ui-text-lg) / 1.16 var(--ui-font-sans);
      letter-spacing: -0.01em;
    }
    :host([data-grab]) { cursor: grabbing; }
    :host::before { content: 'x x x x x x x x' / ''; display: block; block-size: 0; overflow: hidden; font-size: 0; letter-spacing: 0; word-spacing: calc(360px / 7); }
    .fill {
      position: absolute;
      place-self: center;
      box-sizing: border-box;
      inline-size: max(100%, var(--_w, 0px));
      block-size: 38px;
      clip-path: inset(0 calc(50% - var(--_w, 0px) / 2) round var(--ui-model-wheel-radius, var(--ui-radius-lg)));
      background: var(--ui-model-wheel-fill, light-dark(var(--ui-bg-muted), color-mix(in srgb, var(--ui-bg-muted) 62%, var(--ui-bg-canvas))));
    }
    :host([data-m]) .fill { transition: clip-path calc(420ms * var(--ui-motion-scale)) var(--ui-ease-out); }
    .drum { position: absolute; inset: 0; perspective: 560px; }
    .row {
      position: absolute;
      inset-inline: 0;
      inset-block-start: calc(50% - 22px);
      box-sizing: border-box;
      display: flex;
      align-items: center;
      justify-content: center;
      block-size: 44px;
      backface-visibility: hidden;
    }
    span { display: flex; align-items: center; gap: var(--ui-space-2-5); white-space: nowrap; }
    svg { display: block; flex: none; }
    path { fill: light-dark(var(--c, currentColor), var(--cd, var(--c, currentColor))); }
    [data-active] { color: var(--ui-text); font-weight: var(--ui-weight-medium); }
    @media (forced-colors: active) {
      .fill { inline-size: var(--_w, 0px); clip-path: none; border: 1px solid CanvasText; border-radius: var(--ui-model-wheel-radius, var(--ui-radius-lg)); transition-property: inline-size !important; }
    }
  `,
})
export class UiModelWheel {
  /** The rows, from the top: a name and a one-path mark each. Use at least seven so the drum stays full. */
  readonly models = input<readonly ModelWheelItem[]>(MODEL_WHEEL_DEFAULTS);
  /** Milliseconds a model rests in the middle before the next one turns in. */
  readonly hold = input(1500, { transform: numberAttribute });
  /** What screen readers hear for the whole picture. An empty string hides it as decoration. */
  readonly label = input('Model names rolling past on a drum, each one landing in the middle');

  protected readonly active = signal(0);
  protected readonly rest = computed(() => {
    const n = this.models().length;
    return this.models().map((_, i) => pose(wrap(i, n), n));
  });

  private readonly doc = inject(DOCUMENT);
  private readonly win = this.doc.defaultView;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly motion = this.win?.matchMedia?.('(prefers-reduced-motion: reduce)');
  private rows: HTMLElement[] = [];
  private pos = 0;
  private vel = 0;
  private target = 0;
  private mode: Mode = 'hold';
  private seen = true;
  private shown = true;
  private live = false;
  private hovered = false;
  private raf = 0;
  private last = 0;
  private timer?: ReturnType<typeof setTimeout>;
  private glider?: { anims: Animation[]; at: number; step: number; ps: number[]; vs: number[]; timer?: ReturnType<typeof setTimeout> };
  private grab = { id: -1, y: 0, l: 0 };
  private trail: { t: number; p: number }[] = [];

  constructor() {
    afterRenderEffect(() => {
      this.models();
      untracked(() => {
        this.stop(false);
        this.rows = [...this.host.querySelectorAll<HTMLElement>('.row')];
        this.pos = this.vel = 0;
        if (this.live) this.settle();
      });
    });

    afterRenderEffect(() => {
      this.active();
      this.measure();
    });

    let io: IntersectionObserver | undefined;
    const onVisibility = () => this.wake(this.seen, this.doc.visibilityState !== 'hidden');
    const onMotion = () => this.wait();
    const on = (type: string, fn: (e: PointerEvent) => void) => this.host.addEventListener(type, fn as EventListener);
    afterNextRender(() => {
      this.live = true;
      this.shown = this.doc.visibilityState !== 'hidden';
      this.doc.addEventListener('visibilitychange', onVisibility);
      this.motion?.addEventListener?.('change', onMotion);
      if (this.win?.IntersectionObserver) {
        io = new this.win.IntersectionObserver((entries) => this.wake(entries[entries.length - 1].isIntersecting, this.shown));
        io.observe(this.host);
      }
      on('pointerdown', (e) => this.down(e));
      on('pointermove', (e) => this.move(e));
      on('pointerup', (e) => this.up(e));
      on('pointercancel', (e) => this.up(e));
      on('lostpointercapture', (e) => this.up(e));
      on('pointerenter', (e) => e.pointerType === 'mouse' && this.hover(true));
      on('pointerleave', (e) => e.pointerType === 'mouse' && this.hover(false));
      this.doc.fonts?.ready.then(() => this.measure());
      this.settle();
      const n = this.models().length;
      if (isDevMode() && n > 0 && n < 7) {
        console.warn(`ui-model-wheel: ${n} models leave gaps in the drum. Pass at least seven.`, this.host);
      }
    });

    inject(DestroyRef).onDestroy(() => {
      this.stop();
      io?.disconnect();
      this.doc.removeEventListener('visibilitychange', onVisibility);
      this.motion?.removeEventListener?.('change', onMotion);
    });
  }

  private get awake(): boolean {
    return this.live && this.seen && this.shown;
  }

  private still(): boolean {
    return !!this.motion?.matches || parseFloat(this.win?.getComputedStyle(this.host).getPropertyValue('--ui-motion-scale') ?? '') === 0;
  }

  private wake(seen: boolean, shown: boolean): void {
    const was = this.awake;
    this.seen = seen;
    this.shown = shown;
    if (this.awake === was || this.mode === 'drag') return;
    if (this.awake) this.settle();
    else this.stop();
  }

  /** Halts any motion; `keep` leaves the rows where they are, mid-glide included. */
  private stop(keep = true): void {
    clearTimeout(this.timer);
    if (this.raf) this.win?.cancelAnimationFrame?.(this.raf);
    this.raf = 0;
    const g = this.glider;
    if (!g) return;
    this.glider = undefined;
    clearTimeout(g.timer);
    g.anims.forEach((a) => a.cancel());
    if (!keep) return;
    const t = Number(this.doc.timeline?.currentTime ?? this.win?.performance?.now() ?? 0);
    const j = Math.min(g.ps.length - 1, Math.max(0, Math.floor((t - g.at) / g.step + 1e-6)));
    this.pos = g.ps[j];
    this.vel = g.vs[j];
    this.paint();
  }

  /** From the second frame of a turn or snap, plays the rest of the spring as compositor animations. */
  private glide(now: number, step: number): boolean {
    const n = this.rows.length;
    if (!n || !this.rows[0].animate || step <= 0) return false;
    const ps = [this.pos];
    const vs = [this.vel];
    let { pos, vel } = this;
    const [w, z] = this.mode === 'turn' ? [8, 0.69] : [13, 0.7];
    const dt = Math.min(step / 1000, 0.05);
    for (let k = 0; k < 900; k++) {
      for (let t = 0; t < dt; t += 0.004) {
        const h = Math.min(0.004, dt - t);
        vel += (-w * w * (pos - this.target) - 2 * z * w * vel) * h;
        pos += vel * h;
      }
      const done = Math.abs(pos - this.target) < 0.001 && Math.abs(vel) < 0.01;
      ps.push(done ? this.target : pos);
      vs.push(done ? 0 : vel);
      if (done) break;
    }
    const ms = (ps.length - 1) * step;
    const anims = this.rows.map((row, i) => {
      const frames = ps.map((p) => {
        const q = pose(wrap(i + p, n), n);
        return { transform: q.t, opacity: q.o };
      });
      const a = row.animate(frames, { duration: ms, fill: 'forwards' });
      a.startTime = now;
      return a;
    });
    const at = now;
    const marks: [number, number][] = [];
    ps.forEach((p, j) => {
      const k = ((Math.round(-p) % n) + n) % n;
      if (j && k !== (marks.length ? marks[marks.length - 1][1] : this.active())) marks.push([(j - 0.5) * step, k]);
    });
    const g = { anims, at, step, ps, vs, timer: undefined as ReturnType<typeof setTimeout> | undefined };
    const next = () => {
      const t = Number(this.doc.timeline?.currentTime ?? this.win?.performance?.now() ?? 0) - at;
      while (marks.length && marks[0][0] <= t + 4) this.active.set(marks.shift()![1]);
      if (t + 4 >= ms && !marks.length) {
        this.glider = undefined;
        anims.forEach((a) => a.cancel());
        this.pos = ps[ps.length - 1];
        this.vel = 0;
        return this.settle();
      }
      g.timer = setTimeout(next, Math.max(0, (marks.length ? marks[0][0] : ms) - t));
    };
    this.glider = g;
    g.timer = setTimeout(next, marks.length ? marks[0][0] : ms);
    return true;
  }

  /** Lands on the nearest row and starts a fresh hold. */
  private settle(): void {
    this.stop();
    const n = this.models().length;
    this.pos = n ? Math.round(this.pos) % n : 0;
    this.vel = 0;
    this.mode = 'hold';
    this.paint();
    this.wait();
  }

  private wait(): void {
    clearTimeout(this.timer);
    if (!this.awake || this.hovered || this.mode !== 'hold' || this.models().length < 2 || this.motion?.matches) return;
    this.timer = setTimeout(() => {
      if (this.still()) return this.wait();
      this.mode = 'turn';
      this.target = Math.round(this.pos) + 1;
      this.vel = 0;
      this.tick();
    }, this.hold());
  }

  private tick(): void {
    if (this.raf || !this.awake || !this.win) return;
    this.last = 0;
    this.raf = this.win.requestAnimationFrame(this.frame);
  }

  private readonly frame = (now: number): void => {
    this.raf = 0;
    const prev = this.last;
    const dt = prev ? Math.min((now - prev) / 1000, 0.05) : 1 / 60;
    this.last = now;
    const [w, z] = this.mode === 'turn' ? [8, 0.69] : [13, 0.7];
    for (let t = 0; t < dt; t += 0.004) {
      const h = Math.min(0.004, dt - t);
      this.vel += (-w * w * (this.pos - this.target) - 2 * z * w * this.vel) * h;
      this.pos += this.vel * h;
    }
    if (Math.abs(this.pos - this.target) < 0.001 && Math.abs(this.vel) < 0.01) return this.settle();
    this.paint();
    if (prev && this.glide(now, now - prev)) return;
    this.raf = this.win!.requestAnimationFrame(this.frame);
  };

  private paint(): void {
    const n = this.rows.length;
    for (let i = 0; i < n; i++) {
      const p = pose(wrap(i + this.pos, n), n);
      this.rows[i].style.transform = p.t;
      this.rows[i].style.opacity = p.o;
    }
    if (n) this.active.set(((Math.round(-this.pos) % n) + n) % n);
  }

  private measure(): void {
    const span = this.rows[this.active()]?.firstElementChild as HTMLElement | null;
    const fill = this.host.firstElementChild as HTMLElement | null;
    if (!span || !fill) return;
    fill.style.setProperty('--_w', `${span.offsetWidth + 28}px`);
    if (span.offsetWidth) this.host.toggleAttribute('data-m', true);
  }

  private hover(on: boolean): void {
    this.hovered = on;
    if (on) clearTimeout(this.timer);
    else this.wait();
  }

  private down(e: PointerEvent): void {
    if (this.mode === 'drag' || (e.pointerType === 'mouse' && e.button !== 0) || !this.rows.length) return;
    this.stop();
    try {
      this.host.setPointerCapture(e.pointerId);
    } catch {}
    this.host.toggleAttribute('data-grab', true);
    let l = this.pos;
    for (let i = 0; i < 6; i++) l -= (detent(l) - this.pos) / (1 - DETENT * Math.cos(TAU * l));
    this.grab = { id: e.pointerId, y: e.clientY, l };
    this.trail = [{ t: e.timeStamp, p: this.pos }];
    this.mode = 'drag';
  }

  private move(e: PointerEvent): void {
    if (this.mode !== 'drag' || e.pointerId !== this.grab.id) return;
    this.pos = detent(this.grab.l + (e.clientY - this.grab.y) / ROW);
    this.trail.push({ t: e.timeStamp, p: this.pos });
    const end = e.timeStamp - 100;
    while (this.trail.length > 2 && this.trail[1].t <= end) this.trail.shift();
    this.paint();
  }

  private up(e: PointerEvent): void {
    if (this.mode !== 'drag' || e.pointerId !== this.grab.id) return;
    this.host.removeAttribute('data-grab');
    if (this.host.hasPointerCapture?.(e.pointerId)) this.host.releasePointerCapture(e.pointerId);
    const a = this.trail[0];
    const b = this.trail[this.trail.length - 1];
    const v = b.t > a.t ? ((b.p - a.p) * 1000) / (b.t - a.t) : 0;
    if (this.still() || !this.awake) return this.settle();
    this.mode = 'snap';
    this.target = Math.round(this.pos + v * 0.14);
    this.vel = v;
    this.tick();
  }
}
