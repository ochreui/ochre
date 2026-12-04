// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Model Orbit, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens), which `npx ochreui init` adds once.
 *
 * <ui-model-orbit />
 * <ui-model-orbit [models]="makers" [numbers]="false" [draggable]="false" />
 * A slanted "model gateway": up to twelve model makers sit on a tilted track around a central hub, each
 * wired to it by a blue beam, with short sparks running along the beams into the hub. The far side is
 * smaller and paler. Drag sideways (or press ← / → when focused) to turn the ring; it glides to a stop.
 * Point at a logo with a mouse to see its name. 16 : 9, 760 px wide at most; set your own width with a class.
 * Sparks only run on screen in a visible tab and start over when they come back. With reduced motion
 * (or --ui-motion-scale: 0) there are no sparks and the ring stops dead when released.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-model-orbit-beam    beams, rings and the hub mark
 *   --ui-model-orbit-spark   sparks
 *   --ui-model-orbit-halo    glow around the hub
 *   --ui-model-orbit-track   the tilted track
 *   --ui-model-orbit-tile    tile fill
 *   --ui-model-orbit-hub     hub puck
 */
import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DOCUMENT,
  DestroyRef,
  Directive,
  ElementRef,
  TemplateRef,
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  computed,
  contentChild,
  inject,
  input,
  isDevMode,
  signal,
  untracked,
  viewChildren,
} from '@angular/core';

/** One model maker on the ring. `logo` is an optional image URL, drawn in a 24 × 24 box. */
export interface ModelOrbitItem {
  name: string;
  logo?: string;
}

export interface ModelOrbitLogoContext {
  $implicit: ModelOrbitItem;
  index: number;
}

/** Draws every tile's logo: put an `<svg viewBox="0 0 24 24">` inside. Context: the model and its index. */
@Directive({ selector: 'ng-template[uiModelOrbitLogo]' })
export class UiModelOrbitLogo {
  readonly template = inject<TemplateRef<ModelOrbitLogoContext>>(TemplateRef);
  static ngTemplateContextGuard(_d: UiModelOrbitLogo, ctx: unknown): ctx is ModelOrbitLogoContext {
    return true;
  }
}

/** The eight invented sample makers shown by default. */
export const MODEL_ORBIT_DEFAULTS: readonly ModelOrbitItem[] = ['Aurelia', 'Cobalt', 'Fennel', 'Harbour', 'Lumen', 'Moonbeam', 'Onyx', 'Pike'].map((name) => ({ name }));
const LABEL = 'A ring of AI model makers, each wired to a central hub – drag or use the arrow keys to spin it';
const CX = 480;
const CY = 242;
const POOL = 7;

type Pose = { x: number; y: number; s: number; k: number; o: number; bo: number; cx: number; cy: number; ex: number; ey: number; d: string };

const r2 = (n: number) => Math.round(n * 100) / 100;

function pose(i: number, n: number, angle: number): Pose {
  const th = ((90 + (i * 360) / n + angle) * Math.PI) / 180;
  const s = Math.sin(th);
  const x = CX + 432 * Math.cos(th);
  const y = CY + 216 * s;
  const cx = (x + CX) / 2;
  const cy = s <= 0 ? 187.3 + 190.9 * s : 187.3 - 24.9 * s;
  const dx = cx - CX;
  const dy = cy - CY;
  const l = 1 / Math.hypot(dx / 32, dy / 19.84);
  const ex = CX + l * dx;
  const ey = CY + l * dy;
  return { x, y, s, k: 0.86 + 0.24 * s, o: 0.675 + 0.325 * s, bo: 0.65 + 0.35 * s, cx, cy, ex, ey, d: `M${r2(x)} ${r2(y)}Q${r2(cx)} ${r2(cy)} ${r2(ex)} ${r2(ey)}` };
}

type Spark = { beam: number; born: number; life: number } | null;
type Tip = { key: number; i: number; name: string; x: number; y: number };

let nextId = 0;

@Component({
  selector: 'ui-model-orbit',
  imports: [NgTemplateOutlet],
  host: {
    '[attr.role]': "label() ? 'img' : null",
    '[attr.aria-label]': 'label() || null',
    '[attr.aria-hidden]': "label() ? null : 'true'",
    '[attr.tabindex]': 'focusable() ? 0 : null',
    '[attr.data-draggable]': "draggable() ? '' : null",
    '(keydown)': 'key($event)',
  },
  template: `
    <div class="q">
      <svg viewBox="0 -26 960 540" aria-hidden="true" focusable="false">
        <defs>
          <radialGradient [attr.id]="gid + 'h'"><stop offset="0" class="hs" /><stop offset="1" class="hs" stop-opacity="0" /></radialGradient>
          @for (m of items(); track $index) {
            <linearGradient #bg [attr.id]="gid + 'b' + $index" gradientUnits="userSpaceOnUse"><stop offset="0" class="bc" stop-opacity=".2" /><stop offset="1" class="bc" stop-opacity=".62" /></linearGradient>
          }
          @for (s of pool; track s) {
            <linearGradient #sg [attr.id]="gid + 's' + s" gradientUnits="userSpaceOnUse"><stop offset="0" class="sc" stop-opacity="0" /><stop offset="1" class="sc" /></linearGradient>
          }
        </defs>
        <ellipse cx="480" cy="242" rx="237.6" ry="118.8" [attr.fill]="'url(#' + gid + 'h)'" />
        <g class="ring" fill="none">
          <ellipse cx="480" cy="242" rx="86.4" ry="43.2" />
          <ellipse cx="480" cy="242" rx="155.5" ry="77.75" />
        </g>
        <path class="track" fill-rule="evenodd" d="M25.6 242a454.4 227.4 0 1 0 908.8 0a454.4 227.4 0 1 0-908.8 0ZM70.6 242a409.4 204.4 0 1 0 818.8 0a409.4 204.4 0 1 0-818.8 0Z" />
        <g transform="translate(480 242) scale(1 .62)">
          <circle class="ring" r="44" fill="none" />
          <circle class="puck" r="32" />
          <g class="mark">
            <rect x="-9.5" y="-2.5" width="5" height="5" rx="1.2" />
            <rect x="-2.5" y="-9.5" width="5" height="5" rx="1.2" />
            <rect x="-2.5" y="-2.5" width="5" height="5" rx="1.2" />
            <rect x="-2.5" y="4.5" width="5" height="5" rx="1.2" />
            <rect x="4.5" y="-2.5" width="5" height="5" rx="1.2" />
          </g>
        </g>
        <g fill="none">
          @for (m of items(); track $index) {
            <g #beam [attr.opacity]="rest()[$index].bo" [attr.stroke]="'url(#' + gid + 'b' + $index + ')'">
              <path [attr.d]="rest()[$index].d" stroke-width="6" opacity=".12" />
              <path [attr.d]="rest()[$index].d" stroke-width="1.4" stroke-linecap="round" />
            </g>
          }
        </g>
        <g fill="none" stroke-width="2" stroke-linecap="round">
          @for (s of pool; track s) {
            <path #spark opacity="0" [attr.stroke]="'url(#' + gid + 's' + s + ')'" />
          }
        </g>
        <g>
          @for (m of items(); track $index; let i = $index) {
            <g #tile [attr.transform]="'translate(' + rest()[i].x + ' ' + rest()[i].y + ') scale(' + rest()[i].k + ')'" [attr.opacity]="rest()[i].o"
              (pointerover)="over($event, i)" (pointerout)="out($event, i)">
              <g class="tb" transform="scale(1 .62)">
                <rect #body class="body" x="-30" y="-30" width="60" height="60" rx="18" />
                <svg x="-13.8" y="-13.8" width="27.6" height="27.6" viewBox="0 0 24 24" overflow="hidden">
                  @if (m.logo) {
                    <image [attr.href]="m.logo" width="24" height="24" />
                  } @else if (logo(); as l) {
                    <ng-container [ngTemplateOutlet]="l.template" [ngTemplateOutletContext]="{ $implicit: m, index: i }" />
                  } @else {
                    <ng-container [ngTemplateOutlet]="glyph" [ngTemplateOutletContext]="{ $implicit: m.name }" />
                  }
                </svg>
              </g>
              @if (numbers()) {
                <text class="num" x="40" y="-22">{{ i < 9 ? '0' : '' }}{{ i + 1 }}</text>
              }
            </g>
          }
        </g>
        <ng-template #glyph let-n>
          @switch (n) {
            @case ('Aurelia') {
              <svg viewBox="2 2 20 20" style="fill: var(--ui-text)"><rect x="4" y="5" width="16" height="3.4" rx="1.7" /><rect x="7" y="10.3" width="13" height="3.4" rx="1.7" /><rect x="4" y="15.6" width="16" height="3.4" rx="1.7" /></svg>
            }
            @case ('Cobalt') {
              <svg viewBox="2 2 20 20" style="color: color-mix(in srgb, var(--ui-hue-red) 60%, var(--ui-hue-orange))"><path d="M12 3.2l7.6 4.4v8.8L12 20.8l-7.6-4.4V7.6z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" /><circle cx="12" cy="12" r="2.6" fill="currentColor" /></svg>
            }
            @case ('Fennel') {
              <svg viewBox="2 2 20 20"><path d="M4.5 19.5C4.5 10.5 9.5 4.5 19.5 4.5c0 10-6 15-15 15z" style="fill: var(--ui-hue-blue)" /><path d="M5.5 18.5l9-9" fill="none" stroke-width="1.6" stroke-linecap="round" style="stroke: var(--_tile)" /></svg>
            }
            @case ('Harbour') {
              <svg viewBox="2 2 20 20"><path d="M6.5 13a5.5 5.5 0 0 1 11 0z" style="fill: var(--ui-hue-amber)" /><path d="M3.5 16.5c2.2-1.6 3.6-1.6 5.6 0s3.6 1.6 5.8 0 3.6-1.6 5.6 0M3.5 20.5c2.2-1.6 3.6-1.6 5.6 0s3.6 1.6 5.8 0 3.6-1.6 5.6 0" fill="none" stroke-width="2" stroke-linecap="round" style="stroke: var(--ui-hue-orange)" /></svg>
            }
            @case ('Lumen') {
              <svg viewBox="2 2 20 20" fill="none" stroke-width="1.8" stroke-linejoin="round" style="stroke: color-mix(in srgb, var(--ui-hue-blue) 70%, var(--ui-hue-cyan))"><path d="M12 4.5c3 3 3 9 0 13-3-4-3-10 0-13z" /><path d="M12 17.5c-4.2 0-7.8-3-8.6-7.6 4 0 7 2.4 8.6 7.6zM12 17.5c4.2 0 7.8-3 8.6-7.6-4 0-7 2.4-8.6 7.6z" /></svg>
            }
            @case ('Moonbeam') {
              <svg viewBox="2 2 20 20" style="fill: color-mix(in srgb, var(--ui-hue-blue), var(--ui-hue-purple))"><path d="M13.6 3.4a8.8 8.8 0 1 0 7 13.4 7.2 7.2 0 0 1-7-13.4z" /><circle cx="18.6" cy="6" r="1.7" /></svg>
            }
            @case ('Onyx') {
              <svg viewBox="2 2 20 20"><path d="M12 4l8.5 15H7l-2.2-2.8z" fill="none" stroke-width="2.2" stroke-linejoin="round" style="stroke: var(--ui-hue-purple)" /></svg>
            }
            @case ('Pike') {
              <svg viewBox="2 2 20 20"><path d="M6 6l6 6-6 6M12.5 6l6 6-6 6" fill="none" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" transform="skewX(-14) translate(2.4 0)" style="stroke: var(--ui-text)" /></svg>
            }
            @default {
              <svg viewBox="2 2 20 20"><circle cx="12" cy="12" r="9.5" style="fill: var(--ui-bg-muted)" /><text x="12" y="16" text-anchor="middle" font-size="11" font-weight="600" style="fill: var(--ui-text)">{{ n.charAt(0) }}</text></svg>
            }
          }
        </ng-template>
      </svg>
    </div>
    @for (t of tips(); track t.key) {
      <span class="tip" aria-hidden="true" dir="auto" [style.left.px]="t.x" [style.top.px]="t.y">{{ t.name }}</span>
    }
  `,
  styles: `
    @layer ui {
      :host { display: block; position: relative; inline-size: min(760px, 100%); aspect-ratio: 16 / 9; }
    }
    :host {
      --_b: var(--ui-model-orbit-beam, var(--ui-blue-light));
      --_s: var(--ui-model-orbit-spark, light-dark(var(--ui-blue-light), color-mix(in srgb, var(--ui-blue-light) 55%, var(--ui-blue-dark))));
      --_h: var(--ui-model-orbit-halo, light-dark(color-mix(in srgb, var(--ui-blue-light) 15%, transparent), color-mix(in srgb, var(--ui-blue-light) 20%, transparent)));
      --_tile: var(--ui-model-orbit-tile, light-dark(var(--ui-bg-surface), color-mix(in srgb, var(--ui-text) 8%, var(--ui-bg-canvas))));
      --_z: 1;
      box-sizing: border-box;
      border-radius: 12px;
      font-family: var(--ui-font-sans);
      user-select: none;
      -webkit-user-select: none;
      -webkit-tap-highlight-color: transparent;
    }
    :host([data-draggable]) { cursor: grab; touch-action: pan-y; }
    :host([data-drag]) { cursor: grabbing; }
    :host(:focus) { outline: 0; }
    :host(:focus-visible) { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    :host::before { content: 'x x x x x x x x' / ''; display: block; block-size: 0; overflow: hidden; font-size: 0; word-spacing: calc(760px / 7); }
    .q { position: absolute; inset: 0; container-type: inline-size; }
    .q > svg { position: absolute; inset: 0; display: block; inline-size: 100%; block-size: 100%; overflow: visible; direction: ltr; forced-color-adjust: none; }
    .hs { stop-color: var(--_h); }
    .bc { stop-color: var(--_b); }
    .sc { stop-color: var(--_s); }
    .ring { stroke: color-mix(in srgb, var(--_b) 30%, transparent); }
    .track { fill: var(--ui-model-orbit-track, light-dark(color-mix(in srgb, var(--ui-text) 4%, transparent), color-mix(in srgb, var(--ui-text) 5%, transparent))); }
    .puck {
      fill: var(--ui-model-orbit-hub, light-dark(var(--ui-bg-surface), color-mix(in srgb, var(--ui-gray-1000) 55%, var(--ui-bg-canvas))));
      filter: drop-shadow(0 3px 4px light-dark(color-mix(in srgb, var(--ui-gray-1000) 10%, transparent), color-mix(in srgb, var(--ui-gray-1000) 40%, transparent)));
    }
    .mark { fill: color-mix(in srgb, var(--_b) 88%, var(--ui-text)); }
    .body {
      fill: var(--_tile);
      stroke: light-dark(color-mix(in srgb, var(--ui-text) 9%, transparent), color-mix(in srgb, var(--ui-text) 16%, transparent));
      filter: drop-shadow(0 1px 1px color-mix(in srgb, var(--ui-gray-1000) 6%, transparent)) drop-shadow(0 5px 6px light-dark(color-mix(in srgb, var(--ui-gray-1000) 6%, transparent), color-mix(in srgb, var(--ui-gray-1000) 30%, transparent)));
    }
    .tb { transform: scale(var(--_z), calc(0.62 * var(--_z))); }
    @container (max-width: 599px) { .tb { --_z: 1.15; } }
    @container (max-width: 479px) { .tb { --_z: 1.3; } }
    @container (max-width: 399px) { .tb { --_z: 1.55; } }
    @container (max-width: 319px) { .tb { --_z: 1.75; } }
    .num { fill: var(--ui-text-muted); font-size: 12px; font-weight: 500; letter-spacing: 0.04em; font-variant-numeric: tabular-nums; }
    .tip {
      position: absolute;
      z-index: 1;
      box-sizing: border-box;
      padding: 3px 8px;
      border-radius: 6px;
      background: var(--ui-bg-neutral-solid);
      color: var(--ui-text-on-neutral);
      font-size: 12px;
      line-height: 16px;
      font-weight: var(--ui-weight-medium);
      white-space: nowrap;
      pointer-events: none;
      transform: translate(-50%, calc(-100% - 8px));
      animation: ui-mo-tip calc(140ms * var(--ui-motion-scale, 1)) ease-out both;
    }
    @keyframes ui-mo-tip { from { opacity: 0; translate: 0 4px; } }
    @media (prefers-reduced-motion: reduce) { .tip { animation: none; } }
    @media (forced-colors: active) { .tip { border: 1px solid CanvasText; background: Canvas; color: CanvasText; } }
  `,
})
export class UiModelOrbit {
  /** Model makers around the ring, the first one nearest the viewer. Twelve at most. */
  readonly models = input<readonly ModelOrbitItem[]>(MODEL_ORBIT_DEFAULTS);
  /** Shows the small numbers ("01", "02"…) next to the tiles. */
  readonly numbers = input(true, { transform: booleanAttribute });
  /** Drag sideways, or use ← / → when focused, to turn the ring. Off: not focusable, and the ring stays put. */
  readonly draggable = input(true, { transform: booleanAttribute });
  /** What screen readers announce. Empty makes the illustration decorative (hidden, not focusable). */
  readonly label = input(LABEL);

  protected readonly logo = contentChild(UiModelOrbitLogo);
  protected readonly items = computed(() => this.models().slice(0, 12));
  protected readonly rest = computed(() => {
    const n = this.items().length;
    return this.items().map((_, i) => {
      const p = pose(i, n, 0);
      return { ...p, x: r2(p.x), y: r2(p.y), k: r2(p.k), o: r2(p.o), bo: r2(p.bo) };
    });
  });
  protected readonly focusable = computed(() => this.draggable() && !!this.label());
  protected readonly pool = Array.from({ length: POOL }, (_, i) => i);
  protected readonly gid = `ui-mo-${nextId++}-`;
  private readonly tip = signal<Tip | null>(null);
  protected readonly tips = computed(() => {
    const t = this.tip();
    return t ? [t] : [];
  });

  private readonly tiles = viewChildren<ElementRef<SVGGElement>>('tile');
  private readonly bodies = viewChildren<ElementRef<SVGRectElement>>('body');
  private readonly beams = viewChildren<ElementRef<SVGGElement>>('beam');
  private readonly beamGrads = viewChildren<ElementRef<SVGLinearGradientElement>>('bg');
  private readonly sparks = viewChildren<ElementRef<SVGPathElement>>('spark');
  private readonly sparkGrads = viewChildren<ElementRef<SVGLinearGradientElement>>('sg');

  private readonly doc = inject(DOCUMENT);
  private readonly win = this.doc.defaultView;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  private angle = 0;
  private vel = 0;
  private geo: Pose[] = [];
  private order = '';
  private raf = 0;
  private last = -1;
  private ready = false;
  private seen = true;
  private shown = true;
  private still = false;
  private on = false;
  private pool$: Spark[] = Array(POOL).fill(null);
  private nextAt = -1;
  private checkAt = 0;
  private drag = -1;
  private lastX = 0;
  private samples: { t: number; a: number }[] = [];
  private tipKey = 0;
  private readonly hoverMq = this.win?.matchMedia?.('(hover: hover)');

  constructor() {
    let io: IntersectionObserver | undefined;
    const mq = this.win?.matchMedia?.('(prefers-reduced-motion: reduce)');
    const onMotion = () => {
      this.motion(mq);
      this.sync();
    };
    const onVisibility = () => {
      this.shown = this.doc.visibilityState !== 'hidden';
      onMotion();
    };
    const listen: [string, (e: PointerEvent) => void][] = [
      ['pointerdown', (e) => this.down(e)],
      ['pointermove', (e) => this.move(e)],
      ['pointerup', (e) => this.up(e)],
      ['pointercancel', () => this.cancel()],
      ['lostpointercapture', () => this.cancel()],
    ];

    afterNextRender(() => {
      if (isDevMode() && this.draggable() && !this.label())
        console.warn('ui-model-orbit: with an empty label it is decorative, so keyboard users cannot turn it. Give it a label or set [draggable]="false".', this.host);
      listen.forEach(([t, f]) => this.host.addEventListener(t, f as EventListener));
      this.doc.addEventListener('visibilitychange', onVisibility);
      mq?.addEventListener?.('change', onMotion);
      const IO = this.win?.IntersectionObserver;
      if (IO) {
        io = new IO((entries) => {
          this.seen = entries[entries.length - 1].isIntersecting;
          onMotion();
        }, { threshold: [0] });
        io.observe(this.host);
      }
      this.ready = true;
      onVisibility();
    });

    afterRenderEffect(() => {
      this.items();
      untracked(() => {
        this.order = '';
        this.pool$.fill(null);
        this.sparks().forEach((s) => s.nativeElement.setAttribute('opacity', '0'));
        this.render();
        this.sync();
      });
    });

    inject(DestroyRef).onDestroy(() => {
      if (this.raf) this.win?.cancelAnimationFrame(this.raf);
      io?.disconnect();
      listen.forEach(([t, f]) => this.host.removeEventListener(t, f as EventListener));
      this.doc.removeEventListener('visibilitychange', onVisibility);
      mq?.removeEventListener?.('change', onMotion);
    });
  }

  protected over(e: PointerEvent, i: number) {
    if (e.pointerType !== 'mouse' || this.drag >= 0 || this.vel || !this.hoverMq?.matches) return;
    if (this.tip()?.i === i) return;
    const b = this.bodies()[i]?.nativeElement.getBoundingClientRect();
    const h = this.host.getBoundingClientRect();
    const m = this.items()[i];
    if (!b || !m) return;
    this.tip.set({ key: ++this.tipKey, i, name: m.name, x: b.left + b.width / 2 - h.left, y: b.top - h.top });
  }

  protected out(e: PointerEvent, i: number) {
    const to = e.relatedTarget as Node | null;
    if (to && this.tiles()[i]?.nativeElement.contains(to)) return;
    if (this.tip()?.i === i) this.tip.set(null);
  }

  protected key(e: KeyboardEvent) {
    if (!this.focusable() || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    e.preventDefault();
    const half = 180 / Math.max(this.items().length, 1);
    this.vel = 0;
    this.turn(e.key === 'ArrowLeft' ? half : -half);
  }

  private turn(by: number) {
    this.angle = (this.angle + by) % 360;
    if (this.tip()) this.tip.set(null);
    this.render();
  }

  private down(e: PointerEvent) {
    if (!this.draggable() || this.drag >= 0 || (e.pointerType === 'mouse' && e.button !== 0)) return;
    this.vel = 0;
    this.drag = e.pointerId;
    this.lastX = e.clientX;
    this.samples = [{ t: e.timeStamp, a: this.angle }];
    try {
      this.host.setPointerCapture(e.pointerId);
    } catch {}
    this.host.setAttribute('data-drag', '');
    if (this.tip()) this.tip.set(null);
  }

  private move(e: PointerEvent) {
    if (e.pointerId !== this.drag) return;
    const w = this.host.getBoundingClientRect().width || 1;
    const dx = e.clientX - this.lastX;
    this.lastX = e.clientX;
    if (!dx) return;
    this.turn((-180 * dx) / w);
    this.samples.push({ t: e.timeStamp, a: this.angle });
    while (this.samples.length > 2 && e.timeStamp - this.samples[0].t > 100) this.samples.shift();
  }

  private up(e: PointerEvent) {
    if (e.pointerId !== this.drag) return;
    this.end();
    const s = this.samples;
    const a = s[0];
    const b = s[s.length - 1];
    const dt = b.t - a.t;
    this.vel = !this.still && dt > 0 && e.timeStamp - b.t < 60 ? (b.a - a.a) / dt : 0;
    if (this.vel) this.kick();
  }

  private cancel() {
    if (this.drag < 0) return;
    this.end();
    this.vel = 0;
  }

  private end() {
    this.drag = -1;
    this.host.removeAttribute('data-drag');
  }

  private motion(mq: MediaQueryList | undefined) {
    const v = parseFloat(this.win?.getComputedStyle(this.host).getPropertyValue('--ui-motion-scale') ?? '');
    this.still = !!mq?.matches || v === 0;
  }

  private sync() {
    const want = this.ready && this.seen && this.shown && !this.still && this.items().length > 0;
    if (!this.seen || !this.shown || this.still) this.vel = 0;
    if (want === this.on) return;
    this.on = want;
    this.pool$.fill(null);
    this.sparks().forEach((s) => s.nativeElement.setAttribute('opacity', '0'));
    this.nextAt = -1;
    if (want) this.kick();
  }

  private kick() {
    this.last = -1;
    if (!this.raf && this.win) this.raf = this.win.requestAnimationFrame(this.frame);
  }

  private readonly frame = (now: number) => {
    this.raf = 0;
    const dt = this.last < 0 ? 16.7 : Math.min(now - this.last, 50);
    this.last = now;
    if (this.vel) {
      this.turn(this.vel * dt);
      this.vel *= Math.pow(0.906, dt / 16.7);
      if (Math.abs(this.vel * 16.7) < 0.03) this.vel = 0;
    }
    if (this.on) {
      if (now > this.checkAt) {
        this.checkAt = now + 1000;
        this.motion(this.win?.matchMedia?.('(prefers-reduced-motion: reduce)'));
        if (this.still) this.sync();
      }
      if (this.on) this.step(now);
    }
    if ((this.on || this.vel) && this.win) {
      this.raf = this.win.requestAnimationFrame(this.frame);
    }
  };

  private step(now: number) {
    const n = this.geo.length;
    if (!n) return;
    const gap = () => Math.pow(Math.random(), 1.5) * 950;
    const spawn = (at: number) => {
      const k = this.pool$.indexOf(null);
      if (k >= 0) this.pool$[k] = { beam: Math.floor(Math.random() * n), born: at, life: 900 + Math.random() * 700 };
    };
    if (this.nextAt < 0) {
      for (let j = 0; j < 3; j++) spawn(now);
      this.nextAt = now + gap();
    }
    while (now >= this.nextAt) {
      spawn(this.nextAt);
      this.nextAt += gap();
    }
    const paths = this.sparks();
    const grads = this.sparkGrads();
    this.pool$.forEach((sp, k) => {
      const el = paths[k]?.nativeElement;
      if (!el) return;
      const f = sp ? (now - sp.born) / sp.life : 1;
      const g = sp && this.geo[sp.beam];
      if (!sp || !g || f >= 1) {
        this.pool$[k] = null;
        el.setAttribute('opacity', '0');
        return;
      }
      const env = f < 0.12 ? f / 0.12 : f > 0.82 ? (1 - f) / 0.18 : 1;
      const b = Math.min(1, Math.max(0, f) / 0.82);
      const a = Math.max(0, b - 0.28);
      const at = (t: number, c: number, e: number, p: number) => (1 - t) * (1 - t) * p + 2 * t * (1 - t) * c + t * t * e;
      const bl = (p: number, c: number, e: number) => (1 - a) * (1 - b) * p + ((1 - a) * b + a * (1 - b)) * c + a * b * e;
      const x1 = at(a, g.cx, g.ex, g.x);
      const y1 = at(a, g.cy, g.ey, g.y);
      const x2 = at(b, g.cx, g.ex, g.x);
      const y2 = at(b, g.cy, g.ey, g.y);
      el.setAttribute('d', `M${r2(x1)} ${r2(y1)}Q${r2(bl(g.x, g.cx, g.ex))} ${r2(bl(g.y, g.cy, g.ey))} ${r2(x2)} ${r2(y2)}`);
      el.setAttribute('opacity', String(r2(env * g.o)));
      const gr = grads[k]?.nativeElement;
      gr?.setAttribute('x1', String(r2(x1)));
      gr?.setAttribute('y1', String(r2(y1)));
      gr?.setAttribute('x2', String(r2(x2 === x1 && y2 === y1 ? x2 + 0.01 : x2)));
      gr?.setAttribute('y2', String(r2(y2)));
    });
  }

  private render() {
    const n = this.items().length;
    const tiles = this.tiles();
    const beams = this.beams();
    const grads = this.beamGrads();
    if (tiles.length !== n || beams.length !== n) return;
    this.geo = Array.from({ length: n }, (_, i) => pose(i, n, this.angle));
    this.geo.forEach((p, i) => {
      const t = tiles[i].nativeElement;
      t.setAttribute('transform', `translate(${r2(p.x)} ${r2(p.y)}) scale(${r2(p.k)})`);
      t.setAttribute('opacity', String(r2(p.o)));
      const b = beams[i].nativeElement;
      b.setAttribute('opacity', String(r2(p.bo)));
      b.querySelectorAll('path').forEach((el) => el.setAttribute('d', p.d));
      const g = grads[i]?.nativeElement;
      g?.setAttribute('x1', String(r2(p.x)));
      g?.setAttribute('y1', String(r2(p.y)));
      g?.setAttribute('x2', String(r2(p.ex)));
      g?.setAttribute('y2', String(r2(p.ey)));
    });
    const idx = this.geo.map((_, i) => i).sort((a, b) => this.geo[a].s - this.geo[b].s || a - b);
    const key = idx.join();
    if (key === this.order) return;
    this.order = key;
    idx.forEach((i) => {
      const t = tiles[i].nativeElement;
      const b = beams[i].nativeElement;
      t.parentNode?.appendChild(t);
      b.parentNode?.appendChild(b);
    });
  }
}
