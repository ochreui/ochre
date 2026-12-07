// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Glow Cloud, from Ochre (https://ochreui.dev).
 * Needs ochre.css (`npx ochreui init`).
 *
 * <ui-glow-cloud color="blue" label="Your assistant" />
 * A small living mascot: a glowing cloud with pill eyes on a red or blue sky. It floats, blinks and follows
 * the mouse; square up to 380px by default. It runs only while visible and keeps still with reduced motion.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-glow-cloud-sky-top      sky colour at the top (default: deep red, or deep blue; deeper in dark mode)
 *   --ui-glow-cloud-sky-bottom   sky colour at the bottom (default: warm orange, or light cyan)
 *   --ui-glow-cloud-bloom        the soft light behind the cloud
 *   --ui-glow-cloud-body         centre of the glowing body
 *   --ui-glow-cloud-body-mid     middle of the body
 *   --ui-glow-cloud-rim          outer edge of the body, inside the white glow
 *   --ui-glow-cloud-shine        highlight on the top lobe
 *   --ui-glow-cloud-eye          eyes
 *   --ui-glow-cloud-eye-low      lower half of each eye
 *   --ui-glow-cloud-eye-rim      thin rim around each eye
 *   --ui-glow-cloud-shadow       ground shadow
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  afterNextRender,
  booleanAttribute,
  computed,
  inject,
  input,
} from '@angular/core';

export type GlowCloudColor = 'blue' | 'orange';

const PERIOD = 5.7;
const TAU = Math.PI * 2;
const GAZE_W = 11.5;
let nextId = 0;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo);
const ease = (x: number) => x * x * (3 - 2 * x);
/** Eye opening for a blink or wink `x` seconds in, closing in `close` and opening again in `open`. */
const lid = (x: number, close: number, open: number) =>
  x < 0 || x > close + open ? 1 : x < close ? 1 - 0.9 * ease(x / close) : 0.1 + 0.9 * ease((x - close) / open);

@Component({
  selector: 'ui-glow-cloud',
  host: {
    '[attr.role]': "name() ? 'img' : null",
    '[attr.aria-label]': 'name() || null',
    '[attr.aria-hidden]': "name() ? null : 'true'",
    '[attr.data-color]': 'tone()',
    '[attr.data-bg]': "background() ? '' : null",
    '(pointermove)': 'onMove($event)',
    '(pointerleave)': 'onLeave($event)',
    '(pointerdown)': 'onPress()',
  },
  template: `
    <div class="st" aria-hidden="true">
      <div class="bx">
        <div class="sh">
          <svg viewBox="0 0 240 240" focusable="false">
            <defs>
              <g [attr.id]="id + 'l'">
                <ellipse cx="115.5" cy="98.5" rx="38.7" ry="37.4" />
                <ellipse cx="158.7" cy="114.2" rx="35.1" ry="33.95" />
                <ellipse cx="152.4" cy="152.4" rx="27.9" ry="26.95" />
                <ellipse cx="108.3" cy="152.5" rx="31.5" ry="30.45" />
                <ellipse cx="76.8" cy="127.2" rx="30.6" ry="29.6" />
                <rect x="84" y="104.65" width="72" height="56.5" />
              </g>
              <filter [attr.id]="id + 'g'" filterUnits="userSpaceOnUse" x="0" y="0" width="240" height="240" color-interpolation-filters="sRGB">
                <feGaussianBlur stdDeviation="1" />
                <feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 30 -14" />
                <feGaussianBlur stdDeviation=".3" />
              </filter>
              <filter [attr.id]="id + 'h'" filterUnits="userSpaceOnUse" x="0" y="0" width="240" height="240"><feGaussianBlur stdDeviation="5" /></filter>
              <filter [attr.id]="id + 's'" filterUnits="userSpaceOnUse" x="0" y="0" width="240" height="240"><feGaussianBlur stdDeviation="5" /></filter>
              <filter [attr.id]="id + 'f'"><feGaussianBlur stdDeviation="1.6" /></filter>
              <filter [attr.id]="id + 'b'" filterUnits="userSpaceOnUse" x="0" y="0" width="240" height="240"><feGaussianBlur stdDeviation="6" /></filter>
              <mask [attr.id]="id + 'm'" maskUnits="userSpaceOnUse" x="0" y="0" width="240" height="240">
                <use [attr.href]="'#' + id + 'l'" fill="#fff" [attr.filter]="url('s')" />
              </mask>
              <radialGradient [attr.id]="id + 'r'" gradientUnits="userSpaceOnUse" cx="116" cy="114" r="84">
                <stop offset="0" style="stop-color: var(--_c0)" />
                <stop offset=".5" style="stop-color: var(--_c1)" />
                <stop offset="1" style="stop-color: var(--_c2)" />
              </radialGradient>
              <linearGradient [attr.id]="id + 'e'" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" style="stop-color: var(--_e0)" />
                <stop offset=".45" style="stop-color: var(--_e0)" />
                <stop offset="1" style="stop-color: var(--_e1)" />
              </linearGradient>
              <clipPath [attr.id]="id + 'c'"><rect width="18" height="31" rx="9" /></clipPath>
            </defs>
            <ellipse cx="120" cy="210" rx="50.75" ry="7" style="fill: var(--_d)" fill-opacity=".58" opacity=".29" [attr.filter]="url('b')" />
          </svg>
        </div>
        <div class="fx">
          <div class="fy">
            <div class="fb">
              <div class="fp">
                <div class="tn">
                  <svg viewBox="0 0 240 240" focusable="false">
                    <g [attr.filter]="url('h')" opacity=".4"><use [attr.href]="'#' + id + 'w'" /></g>
                    <g [attr.id]="id + 'w'" [attr.filter]="url('g')"><g fill="#fff" stroke="#fff" stroke-width="16"><use [attr.href]="'#' + id + 'l'" /><ellipse cx="115.5" cy="96" rx="38" ry="38.5" /></g></g>
                    <g [attr.mask]="url('m')">
                      <rect width="240" height="240" [attr.fill]="url('r')" />
                    </g>
                  </svg>
                  <div class="sn">
                    <svg viewBox="0 0 240 240" focusable="false">
                      <ellipse cx="104" cy="80" rx="30" ry="12" style="fill: var(--_c3)" opacity=".62" [attr.filter]="url('b')" />
                    </svg>
                  </div>
                  <div class="ey">
                    @for (x of [96.5, 127.5]; track x) {
                      <div class="e">
                        <svg viewBox="0 0 240 240" focusable="false">
                          <g [attr.transform]="'translate(' + x + ' 106)'">
                            <g [attr.clip-path]="url('c')">
                              <rect width="18" height="31" rx="9" style="fill: var(--_e2)" />
                              <rect x="1.2" y="3" width="15.6" height="27.2" rx="7.8" [attr.fill]="url('e')" [attr.filter]="url('f')" />
                            </g>
                          </g>
                        </svg>
                      </div>
                    }
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: `
    @layer ui {
      :host { display: grid; position: relative; inline-size: min(380px, 100%); aspect-ratio: 1; overflow: hidden; }
    }
    :host {
      --_a: var(--ui-glow-cloud-sky-top, light-dark(#e9412f, #bd261f));
      --_b: var(--ui-glow-cloud-sky-bottom, light-dark(#fa9a42, #ed701c));
      --_g: var(--ui-glow-cloud-bloom, light-dark(rgb(255 196 160 / .5), rgb(255 190 150 / .28)));
      --_c0: var(--ui-glow-cloud-body, #f4512f);
      --_c1: var(--ui-glow-cloud-body-mid, #fb7b48);
      --_c2: var(--ui-glow-cloud-rim, #ffbd8e);
      --_c3: var(--ui-glow-cloud-shine, #ffb398);
      --_e0: var(--ui-glow-cloud-eye, #fff8f3);
      --_e1: var(--ui-glow-cloud-eye-low, #ffe5d6);
      --_e2: var(--ui-glow-cloud-eye-rim, #eda48c);
      --_d: var(--ui-glow-cloud-shadow, #a4230e);
      place-items: center;
      box-sizing: border-box;
      cursor: pointer;
      user-select: none;
      -webkit-user-select: none;
      -webkit-tap-highlight-color: transparent;
      forced-color-adjust: none;
    }
    :host([data-color='blue']) {
      --_a: var(--ui-glow-cloud-sky-top, light-dark(#2373ea, #1658c8));
      --_b: var(--ui-glow-cloud-sky-bottom, light-dark(#4bc9f5, #2aa6e6));
      --_g: var(--ui-glow-cloud-bloom, light-dark(rgb(110 214 255 / .52), rgb(110 200 255 / .34)));
      --_c0: var(--ui-glow-cloud-body, #00a0ff);
      --_c1: var(--ui-glow-cloud-body-mid, #19b2ff);
      --_c2: var(--ui-glow-cloud-rim, #6dd4ff);
      --_c3: var(--ui-glow-cloud-shine, #9fe0ff);
      --_e0: var(--ui-glow-cloud-eye, #f3faff);
      --_e1: var(--ui-glow-cloud-eye-low, #d6ecff);
      --_e2: var(--ui-glow-cloud-eye-rim, #8fbdea);
      --_d: var(--ui-glow-cloud-shadow, #14408c);
    }
    :host([data-bg]) {
      background: radial-gradient(ellipse 38% 50% at 63% 43%, var(--_g), transparent), linear-gradient(var(--_a), var(--_b));
    }
    :host::before { content: 'x x x x x x x x' / ''; display: block; block-size: 0; overflow: hidden; font-size: 0; word-spacing: calc(380px / 7); }
    :host::before, .st { grid-area: 1 / 1; }
    .st { position: relative; inline-size: min(380px, 78%); aspect-ratio: 1; pointer-events: none; }
    .st div, svg { position: absolute; inset: 0; }
    svg { display: block; inline-size: 100%; block-size: 100%; overflow: visible; }
    .sh { scale: 0.94 1; }
    .fb, .fp { transform-origin: 50% 70%; }
    .tn { transform-origin: 50% 50.8333%; }
    .e { transform-origin: 50% 50.625%; }
  `,
})
export class UiGlowCloud {
  /** Red-to-orange or blue-to-cyan sky; the cloud's colours follow. */
  readonly color = input<GlowCloudColor>('orange');
  /** Fill the whole box with the sky. `false` leaves the glowing cloud on your own background. */
  readonly background = input(true, { transform: booleanAttribute });
  /** The eyes follow the mouse while it is over the illustration. */
  readonly followPointer = input(true, { transform: booleanAttribute });
  /** What screen readers hear for the picture. An empty string hides it as pure decoration. */
  readonly label = input<string | null | undefined>(undefined);

  protected readonly name = computed(() => (this.label() ?? 'A glowing cloud with eyes that drifts, glances around and blinks').trim());
  protected readonly tone = computed<GlowCloudColor>(() => (this.color() === 'blue' ? 'blue' : 'orange'));
  protected readonly id = `ui-gc${nextId++}-`;

  private readonly doc = inject(DOCUMENT);
  private readonly win = this.doc.defaultView;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  private raf = 0;
  private last = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private base = 0;
  private clock = 0;
  private seen = false;
  private still = false;
  private checkAt = 0;
  private live = false;
  private fresh = true;
  private start = false;
  private gx = 0;
  private gy = 0;
  private vx = 0;
  private vy = 0;
  private tx = 0;
  private ty = 0;
  private following = false;
  private nextGlance = 0;
  private nextBlink = 0;
  private blinks: number[] = [];
  private press = -10;
  private parts: Record<string, HTMLElement> = {};
  private sways: Animation[] = [];
  private glides: Animation[] = [];
  private path?: { at: number; step: number; s: number[][] };

  constructor() {
    let io: IntersectionObserver | undefined;
    let mq: MediaQueryList | undefined;
    const sync = () => this.sync();
    afterNextRender(() => {
      for (const k of ['sh', 'fx', 'fy', 'fb', 'fp', 'tn', 'sn', 'ey']) this.parts[k] = this.host.querySelector<HTMLElement>('.' + k)!;
      this.host.querySelectorAll<HTMLElement>('.e').forEach((el, i) => (this.parts['e' + i] = el));
      mq = this.win?.matchMedia?.('(prefers-reduced-motion: reduce)');
      mq?.addEventListener?.('change', sync);
      this.doc.addEventListener('visibilitychange', sync);
      const Observer = this.win?.IntersectionObserver;
      if (Observer) {
        io = new Observer(
          (entries) => {
            this.seen = entries[entries.length - 1].isIntersecting;
            this.sync();
          },
          { threshold: [0, ...Array.from({ length: 10 }, (_, i) => 0.5 / 2 ** i)] },
        );
        io.observe(this.host);
      } else {
        this.seen = true;
      }
      this.sync();
    });
    inject(DestroyRef).onDestroy(() => {
      io?.disconnect();
      mq?.removeEventListener?.('change', sync);
      this.doc.removeEventListener('visibilitychange', sync);
      this.stop();
    });
  }

  protected url(key: string) {
    return `url(#${this.id}${key})`;
  }

  protected onMove(e: PointerEvent) {
    if (e.pointerType === 'touch' || !this.live) return;
    if (!this.followPointer()) return this.onLeave(e);
    const r = this.host.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const nx = clamp((1.2 * (e.clientX - r.left - r.width / 2)) / (r.width / 2), -1, 1);
    const ny = clamp((1.2 * (e.clientY - r.top - r.height / 2)) / (r.height / 2), -1, 1);
    this.following = true;
    this.tx = 12 * nx;
    this.ty = 7 * ny;
    this.wake();
  }

  protected onLeave(e: PointerEvent) {
    if (e.pointerType === 'touch' || !this.following) return;
    this.following = false;
    this.tx = this.ty = 0;
    this.nextGlance = this.now() + rand(2.3, 5);
    this.wake();
  }

  protected onPress() {
    if (!this.live) return;
    this.press = this.now();
    this.wake();
  }

  private reduced() {
    if (this.win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return true;
    const scale = this.win?.getComputedStyle?.(this.host).getPropertyValue('--ui-motion-scale').trim();
    return !!scale && parseFloat(scale) === 0;
  }

  /** Runs only when visible and motion is allowed; hidden, it freezes and later resumes from the same pose. */
  private sync() {
    this.still = this.reduced();
    const run = this.seen && !this.still && this.doc.visibilityState !== 'hidden' && !!this.win?.requestAnimationFrame;
    if (!run) {
      if (this.live) this.clock = this.now();
      this.stop();
      if (this.still && !this.fresh) this.rest();
      return;
    }
    if (this.live) return;
    this.live = true;
    if (this.fresh) {
      this.fresh = false;
      this.clock = 0;
      this.gx = this.gy = this.vx = this.vy = this.tx = this.ty = 0;
      this.following = false;
      this.press = -10;
      this.blinks = [];
      this.nextGlance = rand(1.2, 3);
      this.nextBlink = rand(1.5, 3.5);
    }
    this.start = true;
    this.wake();
  }

  private stop() {
    if (this.raf) this.win?.cancelAnimationFrame(this.raf);
    clearTimeout(this.timer);
    this.raf = 0;
    this.timer = undefined;
    this.live = false;
    this.land(Number(this.doc.timeline?.currentTime ?? 0));
    this.sways.forEach((a) => a.cancel());
    this.sways = [];
  }

  /** Takes the gaze back from the compositor as it was in the frame drawn at `t`. */
  private land(t: number) {
    const g = this.path;
    if (g) {
      const j = Math.min(g.s.length - 1, Math.max(0, Math.floor((t - g.at) / g.step + 1e-6)));
      [this.gx, this.gy, this.vx, this.vy] = g.s[j];
      this.path = undefined;
    }
    this.glides.forEach((a) => a.cancel());
    this.glides = [];
  }

  /** One frame of the critically damped gaze spring; false once it has settled on its target. */
  private step(dt: number) {
    for (let i = 0; i < 4 && dt; i++) {
      const h = dt / 4;
      this.vx += (GAZE_W * GAZE_W * (this.tx - this.gx) - 2 * GAZE_W * this.vx) * h;
      this.vy += (GAZE_W * GAZE_W * (this.ty - this.gy) - 2 * GAZE_W * this.vy) * h;
      this.gx += this.vx * h;
      this.gy += this.vy * h;
    }
    if (Math.max(Math.abs(this.tx - this.gx), Math.abs(this.ty - this.gy), Math.abs(this.vx) / 60, Math.abs(this.vy) / 60) > 2e-4) return true;
    this.gx = this.tx;
    this.gy = this.ty;
    this.vx = this.vy = 0;
    return false;
  }

  /** Plays the rest of a glance and any blink on the compositor, frame by frame as the loop would draw them. */
  private glide(now: number, step: number, moving: boolean) {
    const p = this.parts;
    if (moving) {
      const keep = [this.gx, this.gy, this.vx, this.vy];
      const s = [keep];
      const frames = [this.gaze()];
      for (let k = 0; k < 600 && this.step(Math.min(0.05, step / 1000)); k++) {
        s.push([this.gx, this.gy, this.vx, this.vy]);
        frames.push(this.gaze());
      }
      s.push([this.gx, this.gy, 0, 0]);
      frames.push(this.gaze());
      for (const key of ['tn', 'sn', 'ey'] as const) {
        const a = p[key].animate(frames.map((f) => ({ transform: f[key] })), (frames.length - 1) * step);
        a.startTime = now;
        this.glides.push(a);
        put(p[key], frames[frames.length - 1][key]);
      }
      this.path = { at: now, step, s };
    }
    const b = this.blinks[0];
    if (b !== undefined && this.clock < this.blinks[this.blinks.length - 1] + 0.15) {
      const two = this.blinks.length > 1;
      const offs = two ? [0, 65, 150, 250, 315, 400] : [0, 65, 150];
      for (const key of ['e0', 'e1']) {
        const a = p[key].animate(offs.map((o, i) => ({ transform: `scaleY(${i % 3 === 1 ? 0.1 : 1})`, offset: o / offs[offs.length - 1], easing: SMOOTH })), offs[offs.length - 1]);
        a.startTime = this.base + b * 1000;
        this.glides.push(a);
        put(p[key], '');
      }
    }
  }

  /** Where the turn, shine and eyes sit for the current gaze; percentages of the 240-unit drawing. */
  private gaze() {
    const ex = this.gx;
    const ey = this.gy;
    const f = (n: number) => +n.toFixed(3);
    return {
      tn: `translate(${f((4 * ex) / 12 / 2.4)}%) rotate(${f((2.5 * ex) / 12)}deg) scaleX(${f(1 - (0.025 * Math.abs(ex)) / 12)})`,
      sn: `translate(${f((-0.583 * ex) / 2.4)}%, ${f((-0.43 * ey) / 2.4)}%)`,
      ey: `translate(${f(ex / 2.4)}%, ${f(ey / 2.4)}%)`,
    };
  }

  private rest() {
    this.fresh = true;
    this.gx = this.gy = 0;
    for (const el of Object.values(this.parts)) el.removeAttribute('style');
  }

  /** Seconds of the cloud's own clock, which stands still while it is hidden. */
  private now() {
    if (!this.live || this.start) return this.clock;
    return (Number(this.doc.timeline?.currentTime ?? this.win?.performance?.now() ?? 0) - this.base) / 1000;
  }

  private wake() {
    clearTimeout(this.timer);
    this.timer = undefined;
    if (!this.live || this.raf) return;
    if (!this.start) this.last = Number(this.doc.timeline?.currentTime ?? this.win?.performance?.now() ?? 0);
    this.raf = this.win!.requestAnimationFrame(this.frame);
  }

  /** Sleeps until the next glance or blink, looking at the motion settings every half second. */
  private snooze() {
    this.timer = undefined;
    if (this.reduced()) return this.sync();
    const left = (Math.min(this.following ? Infinity : this.nextGlance, this.nextBlink) - this.now()) * 1000;
    if (left < 550) this.wake();
    else this.timer = setTimeout(() => this.snooze(), Math.min(500, left - 34));
  }

  /** Frames run only while the eyes, lids or squash move; the float, breathing and shadow are compositor animations. */
  private readonly frame = (now: number) => {
    this.raf = 0;
    if (now >= this.checkAt) {
      this.checkAt = now + 500;
      if (this.reduced()) return this.sync();
    }
    const prev = this.last;
    const dt = this.start ? 0 : Math.min(0.05, (now - prev) / 1000);
    if (this.start) {
      this.start = false;
      this.base = now - this.clock * 1000;
    } else this.land(prev);
    this.last = now;
    const c = (this.clock = (now - this.base) / 1000);

    if (!this.following && c >= this.nextGlance) {
      if ((this.tx || this.ty) && Math.random() < 0.4) {
        this.tx = this.ty = 0;
      } else {
        const a = Math.floor(Math.random() * 8) * (TAU / 8) + rand(-0.25, 0.25);
        const k = rand(0.75, 1);
        this.tx = clamp(12 * k * Math.cos(a), -12, 12);
        this.ty = clamp(5 * k * Math.sin(a), -3.9, 2.5);
      }
      this.nextGlance = c + rand(2.3, 5);
    }
    if (c >= this.nextBlink) {
      this.blinks = Math.random() < 1 / 3 ? [c, c + 0.25] : [c];
      this.nextBlink = c + rand(2.6, 4.7);
    }

    const moving = this.step(dt);

    const blink = this.blinks.reduce((o, s) => Math.min(o, lid(c - s, 0.065, 0.085)), 1);
    const wink = lid(c - this.press - 0.15, 0.15, 0.2);
    this.render(c, blink, Math.min(blink, wink));

    if (this.raf) return;
    const held = c < 0.8 || !this.smooth() || this.following || c - this.press < 0.9;
    const blinking = this.blinks.some((s) => c < s + 0.15);
    if (!held && (moving || blinking) && now > prev) this.glide(now, now - prev, moving);
    const busy = held || ((moving || blinking) && !(now > prev));
    const next = Math.min(this.following ? Infinity : this.nextGlance, this.nextBlink) - c;
    if (busy || next < 0.05) this.raf = this.win!.requestAnimationFrame(this.frame);
    else this.snooze();
  };

  /** Writes one frame. `c` < 0 draws the rest pose. */
  private render(c: number, left: number, right: number) {
    const p = this.parts;
    const env = c < 0 ? 0 : ease(Math.min(1, c / 0.8));
    const ph = (s: number) => Math.cos((TAU * (c - PERIOD / 4 - s)) / PERIOD);
    const br = env * 0.012 * ph(0.85);
    const f = (n: number) => +n.toFixed(3);
    if (env < 1 || !this.smooth()) {
      const k = env * ph(-0.43);
      p['sh'].style.scale = `${f(0.94 - 0.06 * k)} 1`;
      p['sh'].style.opacity = `${f((0.29 - 0.05 * k) / 0.29)}`;
      p['fx'].style.translate = `${f((env * -1.44 * ph(1)) / 2.4)}%`;
      p['fy'].style.translate = `0 ${f((env * 5.45 * ph(0)) / 2.4)}%`;
      p['fb'].style.scale = `${f(1 + br)} ${f(1 - br)}`;
    } else if (!this.sways.length) {
      this.sway();
    }
    const b = c - this.press;
    const d = b >= 0 && b < 0.9 ? Math.exp(-b / 0.2) * Math.cos((TAU * b) / 0.42) : 0;
    put(p['fp'], d ? `scale(${(1 + br + 0.08 * d) / (1 + br)}, ${(1 - br - 0.1 * d) / (1 - br)})` : '');
    const g = this.gaze();
    put(p['tn'], g.tn);
    put(p['sn'], g.sn);
    put(p['ey'], g.ey);
    put(p['e0'], left === 1 ? '' : `scaleY(${f(left)})`);
    put(p['e1'], right === 1 ? '' : `scaleY(${f(right)})`);
  }

  private smooth() {
    return typeof this.host.animate === 'function';
  }

  /** Hands the float, breathing and shadow to the compositor, in step with the cloud's clock. */
  private sway() {
    const p = this.parts;
    const half = (PERIOD / 2) * 1000;
    const run = (el: HTMLElement, s: number, frames: Keyframe[]) => {
      el.removeAttribute('style');
      const a = el.animate(frames, { duration: half, iterations: Infinity, direction: 'alternate', easing: SINE });
      a.startTime = this.base + (s - PERIOD / 4) * 1000;
      this.sways.push(a);
    };
    run(p['sh'], -0.43, [{ scale: '1 1', opacity: 1 }, { scale: '0.94 1', opacity: 1 }, { scale: '0.88 1', opacity: 0.8276 }]);
    run(p['fx'], 1, [{ translate: '0.6%' }, { translate: '-0.6%' }]);
    run(p['fy'], 0, [{ translate: '0 -2.2708%' }, { translate: '0 2.2708%' }]);
    run(p['fb'], 0.85, [{ scale: '0.988 1.012' }, { scale: '1.012 0.988' }]);
  }
}

const SINE = 'cubic-bezier(0.3645, 0, 0.6355, 1)';
const SMOOTH = 'cubic-bezier(0.3333, 0, 0.6667, 1)';
const put = (el: HTMLElement | undefined, v: string) => {
  if (el && el.style.transform !== v) el.style.transform = v;
};
