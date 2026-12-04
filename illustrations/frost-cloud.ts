// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Frost Cloud, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens), which `npx ochreui init` adds once.
 *
 * <ui-frost-cloud />
 * <ui-frost-cloud color="orange" [background]="false" label="Your assistant" />
 * A frosted white cloud with two cut-out eyes on a blue or red-orange sky. It floats and breathes, glances
 * around now and then, blinks, follows the pointer and gives a squishy bounce with a wink when pressed.
 * Square and up to 380px wide by default; give it a width and a height and the sky fills the box while the
 * cloud stays centred, up to 380px. It runs only while on screen in a visible tab and carries on from the same
 * pose when it comes back; with reduced motion or --ui-motion-scale: 0 it is still.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-frost-cloud-sky-top      sky at the top
 *   --ui-frost-cloud-sky-bottom   sky at the bottom
 *   --ui-frost-cloud-sky-glow     soft light behind the cloud
 *   --ui-frost-cloud-tint         haze in the lower body, and the edge glow without a background
 *   --ui-frost-cloud-eye          eye colour (the top of each eye is a step deeper)
 *   --ui-frost-cloud-shadow       ground shadow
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

export type FrostCloudColor = 'blue' | 'orange';

const PERIOD = 5717;
const LOOKS: readonly (readonly [number, number])[] = [
  [-12.4, 1],
  [12.7, 0],
  [-8.6, 3],
  [8.4, -4],
  [-9, -3.5],
  [9.5, 3],
  [0, 3.5],
];

let nextId = 0;

interface Tween {
  x0: number;
  y0: number;
  x: number;
  y: number;
  at: number;
  ms: number;
  pow: number;
}

@Component({
  selector: 'ui-frost-cloud',
  host: {
    '[attr.role]': "name() ? 'img' : null",
    '[attr.aria-label]': 'name() || null',
    '[attr.aria-hidden]': "name() ? null : 'true'",
    '[attr.data-color]': 'color()',
    '[attr.data-bg]': "background() ? '' : null",
  },
  template: `
    <svg viewBox="0 0 240 240" aria-hidden="true" focusable="false">
      <defs>
        <filter [id]="id + 'g'" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="2.2" />
          <feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 24 -12" />
        </filter>
        <filter [id]="id + 'a'" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3.5" /></filter>
        <filter [id]="id + 'b'" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="10" /></filter>
        <filter [id]="id + 'c'" x="-60%" y="-100%" width="220%" height="300%"><feGaussianBlur stdDeviation="4" /></filter>
        <filter [id]="id + 'd'" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="13" /></filter>
        <filter [id]="id + 'f'" x="-40%" y="-200%" width="180%" height="500%"><feGaussianBlur stdDeviation="5.5" /></filter>
        <filter [id]="id + 'e'" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="1.3" /></filter>
        <g [id]="id + 's'">
          <circle cx="115" cy="93" r="42" />
          <circle cx="163" cy="111" r="38.5" />
          <circle cx="156" cy="153.5" r="31" />
          <circle cx="107" cy="155" r="34" />
          <circle cx="73.5" cy="126.5" r="35" />
          <rect x="80" y="95" width="85" height="70" />
        </g>
        <mask [id]="id + 'm'" maskUnits="userSpaceOnUse" x="0" y="0" width="240" height="240">
          <use [attr.href]="'#' + id + 's'" fill="#fff" [attr.filter]="url('g')" />
        </mask>
        <linearGradient [id]="id + 'w'" gradientUnits="userSpaceOnUse" x1="0" y1="50" x2="0" y2="190">
          <stop offset="0.3" stop-color="#fff" />
          <stop offset="1" stop-color="#fff" stop-opacity="0.78" />
        </linearGradient>
        <linearGradient [id]="id + 't'" gradientUnits="userSpaceOnUse" x1="0" y1="50" x2="0" y2="120">
          <stop offset="0.2" stop-color="#fff" />
          <stop offset="1" stop-color="#fff" stop-opacity="0" />
        </linearGradient>
        <linearGradient [id]="id + 'i'" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" class="i0" />
          <stop offset="1" class="i1" />
        </linearGradient>
        @for (e of eyes; track e) {
          <clipPath [id]="id + 'k' + e"><rect [attr.x]="e" y="106.5" width="18" height="31" rx="9" /></clipPath>
        }
      </defs>
      <ellipse class="sh" cx="120" cy="210" rx="50.75" ry="7" opacity="0.29" [attr.filter]="url('f')" />
      <g class="fl">
        <g class="sq">
          <g class="bd">
            <use class="h" [attr.href]="'#' + id + 's'" opacity="0.75" [attr.filter]="url('b')" />
            <use class="h" [attr.href]="'#' + id + 's'" opacity="0.7" [attr.filter]="url('a')" />
            <g [attr.mask]="url('m')">
              <rect x="30" y="40" width="180" height="160" [attr.fill]="url('w')" />
              <ellipse class="hz" cx="116" cy="148" rx="62" ry="38" [attr.filter]="url('d')" />
              <rect x="30" y="40" width="180" height="160" [attr.fill]="url('t')" />
              <ellipse class="sn" cx="110" cy="56" rx="28" ry="8" fill="#fff" opacity="0.75" [attr.filter]="url('c')" />
            </g>
            <g class="ey">
              @for (e of eyes; track e) {
                <g class="e" [attr.clip-path]="url('k' + e)">
                  <rect class="r" [attr.x]="e" y="106.5" width="18" height="31" />
                  <rect [attr.x]="e" y="109" width="18" height="31" rx="9" [attr.fill]="url('i')" [attr.filter]="url('e')" />
                </g>
              }
            </g>
          </g>
        </g>
      </g>
    </svg>
  `,
  styles: `
    @layer ui {
      :host { display: grid; inline-size: min(380px, 100%); aspect-ratio: 1; }
    }
    :host {
      --_t: var(--ui-frost-cloud-sky-top, light-dark(#2577ea, #165ac9));
      --_b: var(--ui-frost-cloud-sky-bottom, light-dark(#4ac7f5, #2aa5e5));
      --_g: var(--ui-frost-cloud-sky-glow, light-dark(rgb(120 215 252 / 0.5), rgb(96 192 246 / 0.45)));
      --_h: var(--ui-frost-cloud-tint, #a2d1f6);
      --_e: var(--ui-frost-cloud-eye, #5ccaf9);
      --_s: var(--ui-frost-cloud-shadow, light-dark(#1a66c8, #0b3f96));
      grid-template: minmax(0, 1fr) / minmax(0, 1fr);
      place-items: center;
      box-sizing: border-box;
      cursor: pointer;
      touch-action: manipulation;
      user-select: none;
      -webkit-user-select: none;
      -webkit-tap-highlight-color: transparent;
      forced-color-adjust: none;
    }
    :host([data-color='orange']) {
      --_t: var(--ui-frost-cloud-sky-top, light-dark(#ec4a2c, #be3418));
      --_b: var(--ui-frost-cloud-sky-bottom, light-dark(#fdad47, #ec8a22));
      --_g: var(--ui-frost-cloud-sky-glow, light-dark(rgb(255 190 120 / 0.5), rgb(250 160 90 / 0.45)));
      --_h: var(--ui-frost-cloud-tint, #f7bf9b);
      --_e: var(--ui-frost-cloud-eye, #ffa25a);
      --_s: var(--ui-frost-cloud-shadow, light-dark(#b9381a, #8a2410));
    }
    :host([data-bg]) {
      background:
        radial-gradient(45% 48% at 62% 54%, var(--_g), transparent),
        linear-gradient(var(--_t), var(--_b));
    }
    :host::before { content: 'x x x x x x x x' / ''; display: block; block-size: 0; overflow: hidden; font-size: 0; word-spacing: calc(380px / 7); }
    :host::before, svg { grid-area: 1 / 1; }
    svg { display: block; inline-size: min(380px, 78%); block-size: auto; max-block-size: 78%; aspect-ratio: 1; overflow: visible; }
    .h { fill: #fff; }
    :host(:not([data-bg])) .h { fill: var(--_h); }
    .hz { fill: var(--_h); }
    .r { fill: color-mix(in srgb, var(--_e), #0a4fb0 30%); }
    :host([data-color='orange']) .r { fill: color-mix(in srgb, var(--_e), #b0300a 34%); }
    .i0 { stop-color: color-mix(in srgb, var(--_e), #0d7fd8 55%); }
    :host([data-color='orange']) .i0 { stop-color: color-mix(in srgb, var(--_e), #d8460d 55%); }
    .i1 { stop-color: var(--_e); }
    .sh { fill: var(--_s); }
  `,
})
export class UiFrostCloud {
  /** Sky and tint: blue to cyan, or red to orange. */
  readonly color = input<FrostCloudColor>('blue');
  /** Paint the sky over the whole box. Off, the cloud sits on your surface with a soft coloured edge. */
  readonly background = input(true, { transform: booleanAttribute });
  /** The eyes follow the pointer while it is over the box. */
  readonly followPointer = input(true, { transform: booleanAttribute });
  /** What screen readers hear for the picture. An empty string hides it as pure decoration. */
  readonly label = input<string | null | undefined>(undefined);

  protected readonly name = computed(() => (this.label() ?? 'A friendly frosted cloud with two eyes, gently floating').trim());
  protected readonly id = `ui-frost-cloud-${nextId++}-`;
  protected readonly eyes = [96.5, 127.5] as const;

  protected url(key: string) {
    return `url(#${this.id}${key})`;
  }

  private readonly doc = inject(DOCUMENT);
  private readonly win = this.doc.defaultView;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  private clock = 0;
  private last = -1;
  private raf = 0;
  private seen = true;
  private still = false;
  private checkAt = 0;
  private parts: Record<string, Element | null> = {};
  private look: Tween = { x0: 0, y0: 0, x: 0, y: 0, at: 0, ms: 1, pow: 2 };
  private hovering = false;
  private nextGlance = 1500;
  private nextBlink = 2400;
  private blinks: number[] = [];
  private pressAt = -1e9;

  constructor() {
    const onVisibility = () => this.sync();
    const media = this.win?.matchMedia?.('(prefers-reduced-motion: reduce)');
    const onMedia = () => this.sync();
    const events: [string, (e: PointerEvent) => void][] = [
      ['pointermove', (e) => this.aim(e)],
      ['pointerdown', (e) => this.press(e)],
      ['pointerleave', () => this.leave()],
      ['pointercancel', () => this.leave()],
    ];
    let io: IntersectionObserver | undefined;

    afterNextRender(() => {
      for (const k of ['fl', 'sq', 'bd', 'ey', 'sn', 'sh']) this.parts[k] = this.host.querySelector('.' + k);
      const eyes = this.host.querySelectorAll('.e');
      this.parts['l'] = eyes[0];
      this.parts['r'] = eyes[1];
      for (const [type, fn] of events) this.host.addEventListener(type, fn as EventListener);
      this.doc.addEventListener('visibilitychange', onVisibility);
      media?.addEventListener?.('change', onMedia);
      const Observer = this.win?.IntersectionObserver;
      if (Observer) {
        io = new Observer((entries) => {
          this.seen = entries[entries.length - 1].isIntersecting;
          this.sync();
        });
        io.observe(this.host);
      }
      this.sync();
    });

    inject(DestroyRef).onDestroy(() => {
      io?.disconnect();
      this.stop();
      for (const [type, fn] of events) this.host.removeEventListener(type, fn as EventListener);
      this.doc.removeEventListener('visibilitychange', onVisibility);
      media?.removeEventListener?.('change', onMedia);
    });
  }

  private sync() {
    const scale = this.win?.getComputedStyle?.(this.host).getPropertyValue('--ui-motion-scale').trim();
    this.still = !!this.win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches || (!!scale && parseFloat(scale) === 0);
    if (this.still) {
      this.stop();
      this.rest();
      return;
    }
    if (this.seen && this.doc.visibilityState !== 'hidden') {
      if (!this.raf && this.win?.requestAnimationFrame) this.raf = this.win.requestAnimationFrame(this.tick);
    } else {
      this.stop();
    }
  }

  private stop() {
    if (this.raf) this.win?.cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.last = -1;
  }

  private readonly tick = (now: number) => {
    if (now >= this.checkAt) {
      this.checkAt = now + 500;
      const s = this.win?.getComputedStyle?.(this.host).getPropertyValue('--ui-motion-scale').trim();
      if (s && parseFloat(s) === 0) {
        this.raf = 0;
        this.sync();
        return;
      }
    }
    this.clock += this.last < 0 ? 0 : Math.min(now - this.last, 64);
    this.last = now;
    this.draw(this.clock);
    this.raf = this.win!.requestAnimationFrame(this.tick);
  };

  private aimAt(x: number, y: number, ms: number, pow: number) {
    const [cx, cy] = this.lookNow(this.clock);
    this.look = { x0: cx, y0: cy, x, y, at: this.clock, ms, pow };
  }

  private lookNow(t: number): [number, number] {
    const k = this.look;
    const p = Math.min(1, (t - k.at) / k.ms);
    const e = 1 - (1 - p) ** k.pow;
    return [k.x0 + (k.x - k.x0) * e, k.y0 + (k.y - k.y0) * e];
  }

  private aim(e: PointerEvent) {
    if (this.still || !this.raf || !this.followPointer()) return;
    const svg = this.host.querySelector('svg');
    if (!svg) return;
    const r = svg.getBoundingClientRect();
    const soft = (v: number, cap: number) => v / (1 + Math.abs(v / cap) ** 8) ** 0.125;
    this.hovering = true;
    this.aimAt(soft((e.clientX - r.left - r.width / 2) * 0.034, 13), soft((e.clientY - r.top - r.height / 2) * 0.034, 8), 500, 2);
  }

  private leave() {
    if (!this.hovering) return;
    this.hovering = false;
    this.aimAt(0, 0, 500, 2);
    this.nextGlance = this.clock + 1300;
  }

  private press(e: PointerEvent) {
    if (this.still || !this.raf) return;
    this.pressAt = this.clock;
    if (e.pointerType !== 'mouse') this.aim(e);
  }

  private draw(t: number) {
    if (!this.hovering && t >= this.nextGlance) {
      const [x, y] = (this.look.x || this.look.y) && Math.random() < 0.6 ? [0, 0] : this.pick();
      this.aimAt(x, y, 530, 2.3);
      this.nextGlance = t + 530 + 800 + Math.random() * 3300;
    }
    if (t >= this.nextBlink) {
      this.blinks = Math.random() < 1 / 3 ? [t, t + 250] : [t];
      this.nextBlink = t + 2700 + Math.random() * 2700;
    }

    const phase = (2 * Math.PI * t) / PERIOD;
    const up = Math.sin(phase);
    const breathe = 0.011 * Math.cos(phase);
    const [lx, ly] = this.lookNow(t);
    const bx = lx / 4;
    const tilt = lx * 0.24;

    const since = t - this.pressAt;
    const spring = since < 900 ? Math.exp(-since / 204) * Math.cos((Math.PI * since) / 200) : 0;

    let lid = 1;
    for (const b of this.blinks) {
      const d = t - b;
      if (d >= 0 && d < 150) lid = Math.min(lid, d < 70 ? 1 - 0.89 * ease(d / 70) : 0.11 + 0.89 * ease((d - 70) / 80));
    }
    const w = since - 115;
    const wink = w >= 0 && w < 350 ? (w < 170 ? ease(w / 170) : 1 - ease((w - 170) / 180)) : 0;

    const p = this.parts;
    p['fl']?.setAttribute('transform', `translate(0 ${(-4.85 * up).toFixed(2)})`);
    p['sq']?.setAttribute('transform', about(120, 190, `scale(${f(1 + 0.08 * spring)} ${f(1 - 0.09 * spring)})`));
    p['bd']?.setAttribute('transform', `translate(${f(bx)} 0) rotate(${f(tilt)} 120 120) ` + about(120, 120, `scale(${f(1 + breathe)} ${f(1 - breathe)})`));
    p['ey']?.setAttribute('transform', `translate(${f(lx - bx)} ${f(ly)})`);
    p['l']?.setAttribute('transform', about(105.5, 122, `scale(1 ${f(lid * (1 + 0.03 * wink))})`));
    p['r']?.setAttribute('transform', about(136.5, 122, `scale(1 ${f(Math.min(lid, 1 - 0.89 * wink))})`));
    p['sn']?.setAttribute('transform', `translate(${f(-lx * 0.58)} ${f(ly < 0 ? -0.4 * ly : -1.3 * ly)})`);
    p['sh']?.setAttribute('transform', about(120, 210, `scale(${f(1 + 0.064 * up)} 1)`));
    p['sh']?.setAttribute('opacity', f(0.29 + 0.05 * up));
  }

  private pick(): [number, number] {
    const [x, y] = LOOKS[Math.floor(Math.random() * LOOKS.length)];
    const k = 0.7 + Math.random() * 0.3;
    return [x * k, y * k];
  }

  private rest() {
    for (const el of Object.values(this.parts)) el?.removeAttribute('transform');
    this.parts['sh']?.setAttribute('opacity', '0.29');
  }
}

const ease = (x: number) => x * x * (3 - 2 * x);
const f = (v: number) => v.toFixed(4).replace(/\.?0+$/, '');
const about = (x: number, y: number, op: string) => `translate(${x} ${y}) ${op} translate(${-x} ${-y})`;
