// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Frost Cloud, from Ochre (https://ochreui.dev).
 * Needs ochre.css (the --ui-* tokens), added once by `npx ochreui init`.
 *
 * <ui-frost-cloud />
 * <ui-frost-cloud color="orange" [background]="false" label="Your assistant" />
 * A frosted cloud with two eyes on a blue or red-orange sky. It floats, blinks, follows the pointer and
 * bounces when pressed. Square and up to 380px wide; give it a width and height and the sky fills the box.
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
    <div class="st" aria-hidden="true">
      <div class="bx">
        <div class="sh">
          <svg viewBox="0 0 240 240" focusable="false">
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
            <ellipse class="sd" cx="120" cy="210" rx="50.75" ry="7" [attr.filter]="url('f')" />
          </svg>
        </div>
        <div class="fl">
          <div class="sq">
            <div class="bd">
              <div class="br">
                <svg viewBox="0 0 240 240" focusable="false">
                  <use class="h" [attr.href]="'#' + id + 's'" opacity="0.75" [attr.filter]="url('b')" />
                  <use class="h" [attr.href]="'#' + id + 's'" opacity="0.7" [attr.filter]="url('a')" />
                  <g [attr.mask]="url('m')">
                    <rect x="30" y="40" width="180" height="160" [attr.fill]="url('w')" />
                    <ellipse class="hz" cx="116" cy="148" rx="62" ry="38" [attr.filter]="url('d')" />
                    <rect x="30" y="40" width="180" height="160" [attr.fill]="url('t')" />
                  </g>
                </svg>
                <div class="sm" style="mask: url(&quot;data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 240 240'%3E%3Cfilter id='g' x='-10%25' y='-10%25' width='120%25' height='120%25'%3E%3CfeGaussianBlur stdDeviation='2.2'/%3E%3CfeColorMatrix values='1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 24 -12'/%3E%3C/filter%3E%3Cg fill='%23fff' filter='url(%23g)'%3E%3Ccircle cx='115' cy='93' r='42'/%3E%3Ccircle cx='163' cy='111' r='38.5'/%3E%3Ccircle cx='156' cy='153.5' r='31'/%3E%3Ccircle cx='107' cy='155' r='34'/%3E%3Ccircle cx='73.5' cy='126.5' r='35'/%3E%3Crect x='80' y='95' width='85' height='70'/%3E%3C/g%3E%3C/svg%3E&quot;) 0 0 / 100% 100% no-repeat">
                  <div class="sn">
                    <svg viewBox="0 0 240 240" focusable="false"><ellipse cx="110" cy="56" rx="28" ry="8" fill="#fff" opacity="0.75" [attr.filter]="url('c')" /></svg>
                  </div>
                </div>
                <div class="ey">
                  @for (e of eyes; track e) {
                    <div class="e">
                      <svg viewBox="0 0 240 240" focusable="false">
                        <g [attr.clip-path]="url('k' + e)">
                          <rect class="r" [attr.x]="e" y="106.5" width="18" height="31" />
                          <rect [attr.x]="e" y="109" width="18" height="31" rx="9" [attr.fill]="url('i')" [attr.filter]="url('e')" />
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
    :host::before, .st { grid-area: 1 / 1; }
    .st { display: grid; place-items: center; inline-size: min(380px, 78%); max-block-size: 78%; aspect-ratio: 1; container-type: size; }
    .bx { position: relative; inline-size: min(100cqi, 100cqb); aspect-ratio: 1; }
    .bx div, svg { position: absolute; inset: 0; }
    svg { display: block; inline-size: 100%; block-size: 100%; overflow: visible; }
    .sq { transform-origin: 50% 79.1667%; }
    .e { transform-origin: 43.9583% 50.8333%; }
    .e + .e { transform-origin: 56.875% 50.8333%; }
    .sh { opacity: 0.29; transform-origin: 50% 87.5%; }
    :host([data-live]) :is(.fl, .br, .sh) { animation: ui-fc-b 2858.5ms cubic-bezier(0.3645, 0, 0.6355, 1) -2858.5ms infinite alternate paused; }
    :host([data-live]) :is(.fl, .sh) { animation-name: ui-fc-f; animation-delay: -1429.25ms; }
    :host([data-live]) .sh { animation-name: ui-fc-s; }
    :host([data-run]) :is(.fl, .br, .sh) { animation-play-state: running; }
    @keyframes ui-fc-f { from { translate: 0 2.02083%; } to { translate: 0 -2.02083%; } }
    @keyframes ui-fc-b { from { scale: 0.989 1.011; } to { scale: 1.011 0.989; } }
    @keyframes ui-fc-s { from { scale: 0.936 1; opacity: 0.24; } to { scale: 1.064 1; opacity: 0.34; } }
    @container style(--ui-motion-scale: 0) { .bx div { animation: none !important; } }
    .h { fill: #fff; }
    :host(:not([data-bg])) .h { fill: var(--_h); }
    .hz { fill: var(--_h); }
    .r { fill: color-mix(in srgb, var(--_e), #0a4fb0 30%); }
    :host([data-color='orange']) .r { fill: color-mix(in srgb, var(--_e), #b0300a 34%); }
    .i0 { stop-color: color-mix(in srgb, var(--_e), #0d7fd8 55%); }
    :host([data-color='orange']) .i0 { stop-color: color-mix(in srgb, var(--_e), #d8460d 55%); }
    .i1 { stop-color: var(--_e); }
    .sd { fill: var(--_s); }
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
  private base = 0;
  private raf = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private on = false;
  private fresh = false;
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
  private glides: Animation[] = [];

  constructor() {
    const sync = () => this.sync();
    const media = this.win?.matchMedia?.('(prefers-reduced-motion: reduce)');
    const events: [string, (e: PointerEvent) => void][] = [
      ['pointermove', (e) => this.aim(e)],
      ['pointerdown', (e) => this.press(e)],
      ['pointerleave', () => this.leave()],
      ['pointercancel', () => this.leave()],
      ['animationcancel', sync],
    ];
    let io: IntersectionObserver | undefined;

    afterNextRender(() => {
      for (const k of ['sq', 'bd', 'ey', 'sn']) this.parts[k] = this.host.querySelector('.' + k);
      const eyes = this.host.querySelectorAll('.e');
      this.parts['l'] = eyes[0];
      this.parts['r'] = eyes[1];
      for (const [type, fn] of events) this.host.addEventListener(type, fn as EventListener);
      this.doc.addEventListener('visibilitychange', sync);
      media?.addEventListener?.('change', sync);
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
      this.halt();
      for (const [type, fn] of events) this.host.removeEventListener(type, fn as EventListener);
      this.doc.removeEventListener('visibilitychange', sync);
      media?.removeEventListener?.('change', sync);
    });
  }

  private sync() {
    const scale = this.win?.getComputedStyle?.(this.host).getPropertyValue('--ui-motion-scale').trim();
    this.still = !!this.win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches || (!!scale && parseFloat(scale) === 0);
    if (this.still) {
      this.halt();
      this.on = false;
      this.host.removeAttribute('data-live');
      this.host.removeAttribute('data-run');
      this.rest();
      return;
    }
    const run = this.seen && this.doc.visibilityState !== 'hidden' && !!this.win?.requestAnimationFrame;
    if (run === this.on) return;
    if (run) {
      this.on = this.fresh = true;
      this.wake();
      return;
    }
    this.clock = this.now();
    this.on = false;
    this.halt();
    this.host.removeAttribute('data-run');
  }

  private halt() {
    if (this.raf) this.win?.cancelAnimationFrame(this.raf);
    clearTimeout(this.timer);
    this.raf = 0;
    this.timer = undefined;
    this.land();
  }

  /** Stops the compositor glances and blinks; the next frame draws the same pose by hand. */
  private land() {
    this.glides.forEach((a) => a.cancel());
    this.glides = [];
  }

  /** The cloud's own time in ms; it only runs while the cloud is on screen. */
  private now() {
    if (!this.on || this.fresh) return this.clock;
    return Number(this.doc.timeline?.currentTime ?? this.win?.performance?.now() ?? 0) - this.base;
  }

  private wake() {
    clearTimeout(this.timer);
    this.timer = undefined;
    if (this.on && !this.raf) this.raf = this.win!.requestAnimationFrame(this.tick);
  }

  /** Hands a glance and any blink still running to the compositor, from the same clock. */
  private glide(t: number) {
    const p = this.parts as Record<string, HTMLElement | null>;
    if (typeof p['ey']?.animate !== 'function') return false;
    const k = this.look;
    const at = this.base + k.at;
    if (t < k.at + k.ms && (k.x !== k.x0 || k.y !== k.y0)) {
      const kink = k.y0 * k.y < 0 ? k.y0 / (k.y0 - k.y) : -1;
      const pose = (x: number, y: number, offset?: number) => ({ ...this.pose(x, y), ...(offset === undefined ? {} : { offset }) });
      const frames = [pose(k.x0, k.y0), ...(kink > 0 ? [pose(k.x0 + (k.x - k.x0) * kink, 0, kink)] : []), pose(k.x, k.y)];
      const easing = `linear(${Array.from({ length: 33 }, (_, i) => +(1 - (1 - i / 32) ** k.pow).toFixed(5)).join(', ')})`;
      for (const key of ['bd', 'ey', 'sn'] as const) {
        const a = p[key]!.animate(frames.map((f) => ({ transform: f[key], offset: f.offset })), { duration: k.ms, easing });
        a.startTime = at;
        this.glides.push(a);
        put(p[key], frames[frames.length - 1][key]);
      }
    }
    const b = this.blinks[0];
    if (b !== undefined && t < this.blinks[this.blinks.length - 1] + 150) {
      const ms = this.blinks.length > 1 ? 400 : 150;
      const lids = [1, 0.11, 1, 1, 0.11, 1].slice(0, ms > 150 ? 6 : 3);
      const offs = [0, 70, 150, 250, 320, 400];
      for (const key of ['l', 'r']) {
        const a = p[key]!.animate(lids.map((v, i) => ({ transform: `scaleY(${v})`, offset: offs[i] / ms, easing: SMOOTH })), ms);
        a.startTime = this.base + b;
        this.glides.push(a);
        put(p[key], 'scaleY(1)');
      }
    }
    return true;
  }

  /** Frames run only while the eyes, lids or squash move; the float and the breathing are CSS animations. */
  private readonly tick = (now: number) => {
    this.raf = 0;
    if (now >= this.checkAt) {
      this.checkAt = now + 500;
      const s = this.win?.getComputedStyle?.(this.host).getPropertyValue('--ui-motion-scale').trim();
      if (s && parseFloat(s) === 0) return this.sync();
    }
    if (this.fresh) {
      this.fresh = false;
      this.base = now - this.clock;
      this.host.setAttribute('data-live', '');
      this.host.setAttribute('data-run', '');
    }
    const t = (this.clock = now - this.base);
    this.land();
    this.draw(t);
    const held = this.hovering || t - this.pressAt < 900;
    const busy = held || ((t < this.look.at + this.look.ms || this.blinks.some((b) => t < b + 150)) && !this.glide(t));
    const next = Math.min(this.hovering ? Infinity : this.nextGlance, this.nextBlink) - t;
    if (this.raf) return;
    if (busy || next < 50) this.raf = this.win!.requestAnimationFrame(this.tick);
    else this.timer = setTimeout(() => this.wake(), next - 34);
  };

  private aimAt(x: number, y: number, ms: number, pow: number, t = this.now()) {
    const [cx, cy] = this.lookNow(t);
    this.look = { x0: cx, y0: cy, x, y, at: t, ms, pow };
  }

  private lookNow(t: number): [number, number] {
    const k = this.look;
    const p = Math.min(1, (t - k.at) / k.ms);
    const e = 1 - (1 - p) ** k.pow;
    return [k.x0 + (k.x - k.x0) * e, k.y0 + (k.y - k.y0) * e];
  }

  private aim(e: PointerEvent) {
    if (this.still || !this.on || !this.followPointer()) return;
    const box = this.host.querySelector('.st');
    if (!box) return;
    const r = box.getBoundingClientRect();
    const soft = (v: number, cap: number) => v / (1 + Math.abs(v / cap) ** 8) ** 0.125;
    this.hovering = true;
    this.aimAt(soft((e.clientX - r.left - r.width / 2) * 0.034, 13), soft((e.clientY - r.top - r.height / 2) * 0.034, 8), 500, 2);
    this.wake();
  }

  private leave() {
    if (!this.hovering) return;
    this.hovering = false;
    this.aimAt(0, 0, 500, 2);
    this.nextGlance = this.now() + 1300;
    this.wake();
  }

  private press(e: PointerEvent) {
    if (this.still || !this.on) return;
    this.pressAt = this.now();
    if (e.pointerType !== 'mouse') this.aim(e);
    this.wake();
  }

  private draw(t: number) {
    if (!this.hovering && t >= this.nextGlance) {
      const [x, y] = (this.look.x || this.look.y) && Math.random() < 0.6 ? [0, 0] : this.pick();
      this.aimAt(x, y, 530, 2.3, t);
      this.nextGlance = t + 530 + 800 + Math.random() * 3300;
    }
    if (t >= this.nextBlink) {
      this.blinks = Math.random() < 1 / 3 ? [t, t + 250] : [t];
      this.nextBlink = t + 2700 + Math.random() * 2700;
    }

    const [lx, ly] = this.lookNow(t);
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
    const pose = this.pose(lx, ly);
    put(p['sq'], `scale(${f(1 + 0.08 * spring)}, ${f(1 - 0.09 * spring)})`);
    put(p['bd'], pose.bd);
    put(p['ey'], pose.ey);
    put(p['sn'], pose.sn);
    put(p['l'], `scaleY(${f(lid * (1 + 0.03 * wink))})`);
    put(p['r'], `scaleY(${f(Math.min(lid, 1 - 0.89 * wink))})`);
  }

  /** Where the body, eyes and shine sit for a gaze; percentages of the 240-unit drawing. */
  private pose(lx: number, ly: number) {
    const bx = lx / 4;
    return {
      bd: `translate(${f(bx / 2.4)}%) rotate(${f(lx * 0.24)}deg)`,
      ey: `translate(${f((lx - bx) / 2.4)}%, ${f(ly / 2.4)}%)`,
      sn: `translate(${f((-lx * 0.58) / 2.4)}%, ${f((ly < 0 ? -0.4 * ly : -1.3 * ly) / 2.4)}%)`,
    };
  }

  private pick(): [number, number] {
    const [x, y] = LOOKS[Math.floor(Math.random() * LOOKS.length)];
    const k = 0.7 + Math.random() * 0.3;
    return [x * k, y * k];
  }

  private rest() {
    for (const k of ['sq', 'bd', 'ey', 'sn', 'l', 'r']) put(this.parts[k], '');
  }
}

const ease = (x: number) => x * x * (3 - 2 * x);
const SMOOTH = 'cubic-bezier(0.3333, 0, 0.6667, 1)';
const f = (v: number) => v.toFixed(4).replace(/\.?0+$/, '');
const put = (el: Element | null | undefined, v: string) => {
  const s = (el as HTMLElement | null | undefined)?.style;
  if (s && s.transform !== v) s.transform = v;
};
