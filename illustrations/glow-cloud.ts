// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Glow Cloud, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens), which `npx ochreui init` adds once.
 *
 * <ui-glow-cloud color="blue" label="Your assistant" />
 * A small living mascot: a soft five-lobed cloud with a bright body inside a white glow and two pill eyes,
 * on a red-to-orange or blue-to-cyan sky. It floats and breathes, looks around now and then, blinks,
 * follows the mouse with its eyes and bounces with a wink when pressed. Square, up to 380px wide, by default;
 * give it your own width and height and the sky fills the box while the cloud stays centred.
 * The motion runs only while it is on screen in a visible tab, and carries on from the same pose when it
 * comes back. With reduced motion or --ui-motion-scale: 0 it keeps still.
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
  viewChild,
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
    <svg viewBox="0 0 240 240" aria-hidden="true" focusable="false">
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
      <g #shadow transform="translate(120 0) scale(.94 1) translate(-120 0)">
        <ellipse cx="120" cy="210" rx="50.75" ry="7" style="fill: var(--_d)" fill-opacity=".58" opacity=".29" [attr.filter]="url('b')" />
      </g>
      <g #float>
        <g #turn>
          <g [attr.filter]="url('h')" opacity=".4"><use [attr.href]="'#' + id + 'w'" /></g>
          <g [attr.id]="id + 'w'" [attr.filter]="url('g')"><g fill="#fff" stroke="#fff" stroke-width="16"><use [attr.href]="'#' + id + 'l'" /><ellipse cx="115.5" cy="96" rx="38" ry="38.5" /></g></g>
          <g [attr.mask]="url('m')">
            <rect width="240" height="240" [attr.fill]="url('r')" />
          </g>
          <ellipse #shine cx="104" cy="80" rx="30" ry="12" style="fill: var(--_c3)" opacity=".62" [attr.filter]="url('b')" />
          <g #eyes>
            @for (x of [96.5, 127.5]; track x; let i = $index) {
              <g [attr.transform]="'translate(' + x + ' 106)'">
                <g [attr.data-eye]="i" [attr.clip-path]="url('c')">
                  <rect width="18" height="31" rx="9" style="fill: var(--_e2)" />
                  <rect x="1.2" y="3" width="15.6" height="27.2" rx="7.8" [attr.fill]="url('e')" [attr.filter]="url('f')" />
                </g>
              </g>
            }
          </g>
        </g>
      </g>
    </svg>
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
    :host::before, svg { grid-area: 1 / 1; }
    svg {
      display: block;
      inline-size: min(380px, 78%);
      aspect-ratio: 1;
      overflow: visible;
      pointer-events: none;
    }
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

  private readonly shadowG = viewChild.required<ElementRef<SVGGElement>>('shadow');
  private readonly floatG = viewChild.required<ElementRef<SVGGElement>>('float');
  private readonly turnG = viewChild.required<ElementRef<SVGGElement>>('turn');
  private readonly shineEl = viewChild.required<ElementRef<SVGEllipseElement>>('shine');
  private readonly eyesG = viewChild.required<ElementRef<SVGGElement>>('eyes');

  private readonly doc = inject(DOCUMENT);
  private readonly win = this.doc.defaultView;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  private raf = 0;
  private last = 0;
  private clock = 0;
  private seen = false;
  private still = false;
  private checkAt = 0;
  private live = false;
  private fresh = true;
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

  constructor() {
    let io: IntersectionObserver | undefined;
    let mq: MediaQueryList | undefined;
    const sync = () => this.sync();
    afterNextRender(() => {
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
  }

  protected onLeave(e: PointerEvent) {
    if (e.pointerType === 'touch' || !this.following) return;
    this.following = false;
    this.tx = this.ty = 0;
    this.nextGlance = this.clock + rand(2.3, 5);
  }

  protected onPress() {
    if (this.live) this.press = this.clock;
  }

  private reduced() {
    if (this.win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return true;
    const scale = this.win?.getComputedStyle?.(this.host).getPropertyValue('--ui-motion-scale').trim();
    return !!scale && parseFloat(scale) === 0;
  }

  /**
   * Runs the loop only on screen, in a visible tab, without reduced motion. Off-screen or hidden it freezes and later
   * carries on from the same pose; reduced motion sends it back to the rest pose, and the next run starts from there.
   */
  private sync() {
    this.still = this.reduced();
    const run = this.seen && !this.still && this.doc.visibilityState !== 'hidden' && !!this.win?.requestAnimationFrame;
    if (!run) {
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
    this.last = 0;
    this.raf = this.win!.requestAnimationFrame(this.frame);
  }

  private stop() {
    if (this.raf) this.win?.cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.live = false;
  }

  private rest() {
    this.fresh = true;
    this.gx = this.gy = 0;
    this.render(-1, 1, 1);
  }

  private readonly frame = (now: number) => {
    if (now >= this.checkAt) {
      this.checkAt = now + 500;
      if (this.reduced()) {
        this.raf = 0;
        this.sync();
        return;
      }
    }
    this.raf = this.win!.requestAnimationFrame(this.frame);
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0;
    this.last = now;
    const c = (this.clock += dt);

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

    for (let i = 0; i < 4 && dt; i++) {
      const h = dt / 4;
      this.vx += (GAZE_W * GAZE_W * (this.tx - this.gx) - 2 * GAZE_W * this.vx) * h;
      this.vy += (GAZE_W * GAZE_W * (this.ty - this.gy) - 2 * GAZE_W * this.vy) * h;
      this.gx += this.vx * h;
      this.gy += this.vy * h;
    }

    const blink = this.blinks.reduce((o, s) => Math.min(o, lid(c - s, 0.065, 0.085)), 1);
    const wink = lid(c - this.press - 0.15, 0.15, 0.2);
    this.render(c, blink, Math.min(blink, wink));
  };

  /** Writes one frame. `c` < 0 draws the rest pose. */
  private render(c: number, left: number, right: number) {
    const rest = c < 0;
    const env = rest ? 0 : ease(Math.min(1, c / 0.8));
    const ph = (s: number) => Math.cos((TAU * (c - PERIOD / 4 - s)) / PERIOD);
    const y = env * 5.45 * ph(0);
    const x = env * -1.44 * ph(1);
    const br = env * 0.012 * ph(0.85);
    const k = env * ph(-0.43);
    let sx = 1 + br;
    let sy = 1 - br;
    const b = c - this.press;
    if (!rest && b >= 0 && b < 0.9) {
      const d = Math.exp(-b / 0.2) * Math.cos((TAU * b) / 0.42);
      sx += 0.08 * d;
      sy -= 0.1 * d;
    }
    const ex = this.gx;
    const ey = this.gy;
    const lean = (2.5 * ex) / 12;
    const narrow = 1 - (0.025 * Math.abs(ex)) / 12;
    const f = (n: number) => +n.toFixed(3);

    this.shadowG().nativeElement.setAttribute('transform', `translate(120 0) scale(${f(0.94 - 0.06 * k)} 1) translate(-120 0)`);
    this.shadowG().nativeElement.setAttribute('opacity', `${f((0.29 - 0.05 * k) / 0.29)}`);
    this.floatG().nativeElement.setAttribute(
      'transform',
      `translate(${f(x + 120)} ${f(y + 168)}) scale(${f(sx)} ${f(sy)}) translate(-120 -168)`,
    );
    this.turnG().nativeElement.setAttribute(
      'transform',
      `translate(${f((4 * ex) / 12 + 120)} 122) rotate(${f(lean)}) scale(${f(narrow)} 1) translate(-120 -122)`,
    );
    this.shineEl().nativeElement.setAttribute('transform', `translate(${f(-0.583 * ex)} ${f(-0.43 * ey)})`);
    const eyes = this.eyesG().nativeElement;
    eyes.setAttribute('transform', `translate(${f(ex)} ${f(ey)})`);
    eyes.querySelectorAll('[data-eye]').forEach((el, i) => {
      const s = i ? right : left;
      el.setAttribute('transform', s === 1 ? '' : `translate(0 ${f(15.5 * (1 - s))}) scale(1 ${f(s)})`);
    });
  }
}
