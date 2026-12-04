// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Cover Flow, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens), which `npx ochreui init` adds once.
 *
 * <ui-cover-flow label="New releases" [items]="albums" [(index)]="front" [itemWidth]="240" [itemHeight]="320" (selected)="open($event.item)">
 *   <ng-template uiCoverFlowCover let-item><app-art [seed]="item.id" /></ng-template>
 * </ui-cover-flow>
 * A 3D row of covers: the front one faces you, the others turn away to each side over a soft reflection.
 * Drag, flick, scroll sideways, use the arrow keys, the buttons or the ticks; a critically damped spring
 * always lands it on a cover. It only animates while moving, and jumps under reduced motion.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-cover-flow-veil     wash over the side covers (default: the page colour, 24 % light / 50 % dark)
 *   --ui-cover-flow-shadow   shadow under each cover
 *   --ui-cover-flow-floor    soft shadow on the floor under each cover
 *   --ui-cover-flow-ring     keyboard focus ring around the front cover (default: the focus ring colour)
 */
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
  effect,
  inject,
  input,
  isDevMode,
  model,
  numberAttribute,
  output,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';

export interface CoverFlowItem {
  id: string | number;
  title?: string;
  subtitle?: string;
  /** Image URL, shown when there is no `uiCoverFlowCover` template. */
  image?: string;
  alt?: string;
}

export interface CoverFlowLabels {
  carousel: string;
  slide: string;
  /** `{n}`, `{total}` and `{title}` are filled in. */
  position: string;
  previous: string;
  next: string;
  /** Tick name; `{title}` is filled in. */
  show: string;
}

export interface CoverFlowContext {
  $implicit: CoverFlowItem;
  index: number;
}

const LABELS: CoverFlowLabels = {
  carousel: 'carousel',
  slide: 'slide',
  position: '{n} of {total}: {title}',
  previous: 'Previous',
  next: 'Next',
  show: 'Show {title}',
};

/** Custom art for every cover: `<ng-template uiCoverFlowCover let-item>`. It is stamped twice, for the cover and its reflection. */
@Directive({ selector: 'ng-template[uiCoverFlowCover]' })
export class UiCoverFlowCover {
  readonly template = inject<TemplateRef<CoverFlowContext>>(TemplateRef);
  static ngTemplateContextGuard(_: UiCoverFlowCover, ctx: unknown): ctx is CoverFlowContext {
    return true;
  }
}

/** Replaces the title and subtitle under the row: `<ng-template uiCoverFlowCaption let-item let-i="index">`. */
@Directive({ selector: 'ng-template[uiCoverFlowCaption]' })
export class UiCoverFlowCaption {
  readonly template = inject<TemplateRef<CoverFlowContext>>(TemplateRef);
  static ngTemplateContextGuard(_: UiCoverFlowCaption, ctx: unknown): ctx is CoverFlowContext {
    return true;
  }
}

interface Drag {
  id: number;
  x0: number;
  p0: number;
  f0: number;
  moved: boolean;
  dir: number;
  last: number;
  hit: number;
  samples: { t: number; p: number }[];
}

const PX_PER_COVER = 110;
const WHEEL_PX = 170;

@Component({
  selector: 'ui-cover-flow',
  imports: [NgTemplateOutlet],
  host: {
    '[style.--_w]': "w() + 'px'",
    '[style.--_h]': "h() + 'px'",
    '[style.--_k]': 'k()',
    '[style.--_n.px]': 'itemWidth() * 3.2',
    '[attr.data-reflection]': "reflection() ? '' : null",
  },
  template: `
    <div #stage class="stage" role="region" tabindex="0" [attr.aria-roledescription]="t().carousel" [attr.aria-label]="label() || null"
      style="grid-area: 1 / 1; box-sizing: border-box; position: relative; overflow: hidden; block-size: calc(var(--_h) * 1.4); padding-block-start: calc(var(--_h) * 0.08); border-radius: var(--ui-radius-lg); outline: 0; cursor: grab; touch-action: pan-y; user-select: none; -webkit-user-select: none; mask-image: linear-gradient(to right, transparent, #000 4%, #000 96%, transparent)"
      (pointerdown)="down($event)" (keydown)="key($event)" (wheel)="wheel($event)">
      <div style="position: relative; block-size: var(--_h); perspective: calc(1000px * var(--_k))">
        @for (it of items(); track it.id; let i = $index) {
          <div #slide class="slide" role="group" [attr.aria-roledescription]="t().slide" [attr.aria-label]="name(it, i)"
            [attr.aria-hidden]="i === front() ? null : 'true'" [attr.data-active]="i === front() ? '' : null" [attr.data-i]="i"
            style="position: absolute; inset-block-start: 0; left: calc(50% - var(--_w) / 2); inline-size: var(--_w); block-size: var(--_h)">
            <span class="floor" aria-hidden="true"
              style="position: absolute; inset-block-start: calc(100% - 5px); left: 10%; inline-size: 80%; block-size: 8px; border-radius: 50%; filter: blur(5px); opacity: calc(1 - 0.7 * var(--_u, 0)); background: var(--_fl)"></span>
            <div class="card" [attr.inert]="i === front() ? null : ''"><ng-container *ngTemplateOutlet="art; context: { $implicit: it, index: i, hide: false }" /></div>
            @if (reflection()) {
              <div class="refl" aria-hidden="true" inert
                style="position: absolute; inset-block-start: calc(100% + 2px); inset-inline: 0; block-size: calc(var(--_h) * 0.32); overflow: hidden; mask-image: linear-gradient(var(--_rf), transparent 85%)">
                <div class="card" style="block-size: var(--_h); scale: 1 -1; box-shadow: none"><ng-container *ngTemplateOutlet="art; context: { $implicit: it, index: i, hide: true }" /></div>
              </div>
            }
          </div>
        }
      </div>
    </div>
    @if (caption() || controls() || ticks()) {
      <div style="display: grid; justify-items: center; gap: 14px; margin-block-start: calc(var(--_h) * -0.04)">
        <div style="display: flex; align-items: center; justify-content: center; gap: 20px; inline-size: 100%; block-size: 44px">
          @if (controls()) {
            <button type="button" class="nav" style="box-sizing: border-box; display: grid; place-items: center; flex: none; padding: 0; border-radius: 50%; background: var(--ui-bg-surface); color: var(--ui-text); box-shadow: var(--ui-shadow-sm); transition: transform calc(160ms * var(--ui-motion-scale)) var(--ui-ease-out)" [attr.aria-label]="t().previous" [disabled]="front() <= 0" (click)="step(-1)">
              <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="scale: var(--_s, 1) 1"><path d="M10 3.5 5.5 8l4.5 4.5" /></svg>
            </button>
          }
          <div class="cap" aria-live="polite" style="inline-size: min(220px, 55%); min-inline-size: 0; text-align: center; overflow: hidden">
            @if (caption()) {
              @for (c of current(); track c.id) {
                <div class="in" [style.--_d]="dir()">
                  @if (captionTpl(); as tpl) {
                    <ng-container *ngTemplateOutlet="tpl.template; context: { $implicit: c, index: front() }" />
                  } @else {
                    @if (c.title) {<div class="title" style="overflow: hidden; white-space: nowrap; font-size: 15px; line-height: 1.35; font-weight: var(--ui-weight-semibold); letter-spacing: -0.01em">{{ c.title }}</div>}
                    @if (c.subtitle) {<div class="sub" style="color: var(--ui-text-muted); font-size: 13px; line-height: 1.4">{{ c.subtitle }}</div>}
                  }
                </div>
              }
            }
          </div>
          @if (controls()) {
            <button type="button" class="nav" style="box-sizing: border-box; display: grid; place-items: center; flex: none; padding: 0; border-radius: 50%; background: var(--ui-bg-surface); color: var(--ui-text); box-shadow: var(--ui-shadow-sm); transition: transform calc(160ms * var(--ui-motion-scale)) var(--ui-ease-out)" [attr.aria-label]="t().next" [disabled]="front() >= items().length - 1" (click)="step(1)">
              <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="scale: var(--_s, 1) 1"><path d="M6 3.5 10.5 8 6 12.5" /></svg>
            </button>
          }
        </div>
        @if (ticks()) {
          <div style="display: flex; gap: 2px">
            @for (it of items(); track it.id; let i = $index) {
              <button type="button" class="tick" tabindex="-1" [attr.aria-label]="fill(t().show, it, i)" [attr.aria-current]="i === front() ? 'true' : null" (click)="go(i)"
                style="box-sizing: border-box; display: grid; place-items: center; inline-size: 14px; block-size: 14px; padding: 0; border: 0; background: none; cursor: pointer"></button>
            }
          </div>
        }
      </div>
    }
    <ng-template #art let-it let-i="index" let-hide="hide">
      <div style="position: absolute; inset-block: 0; left: -8%; inline-size: 116%; translate: var(--_x, 0)">
        @if (coverTpl(); as tpl) {
          <ng-container *ngTemplateOutlet="tpl.template; context: { $implicit: it, index: i }" />
        } @else if (it.image) {
          <img [src]="it.image" [alt]="hide ? '' : (it.alt ?? '')" draggable="false" style="display: block; inline-size: 100%; block-size: 100%; object-fit: cover" />
        }
      </div>
    </ng-template>
  `,
  styles: `
    @layer ui {
      :host { display: grid; inline-size: 100%; min-inline-size: 0; }
    }
    :host {
      --_c: light-dark(var(--ui-text), var(--ui-bg-canvas));
      --_fl: var(--ui-cover-flow-floor, light-dark(color-mix(in srgb, var(--_c) 16%, #0000), color-mix(in srgb, var(--_c) 45%, #0000)));
      --_rf: light-dark(rgb(0 0 0 / 0.22), rgb(0 0 0 / 0.3));
      box-sizing: border-box;
      gap: 4px;
      color: var(--ui-text);
      font-family: var(--ui-font-sans);
    }
    :host::before { content: 'x x x x x x x x' / ''; display: block; block-size: 0; overflow: hidden; font-size: 0; word-spacing: calc(var(--_n) / 7); grid-area: 1 / 1; }
    .card {
      box-sizing: border-box; position: absolute; inset: 0; overflow: hidden; border-radius: var(--ui-radius-lg); background: var(--ui-bg-muted);
      box-shadow: var(--ui-cover-flow-shadow, 0 1px 2px light-dark(color-mix(in srgb, var(--_c) 5%, #0000), color-mix(in srgb, var(--_c) 30%, #0000)), 0 10px 20px -12px light-dark(color-mix(in srgb, var(--_c) 18%, #0000), color-mix(in srgb, var(--_c) 60%, #0000)));
      outline: calc(var(--ui-focus-width) + 1px) solid #0000;
      transition: outline-color calc(180ms * var(--ui-motion-scale));
    }
    .card::before, .card::after { content: ''; position: absolute; z-index: 1; inset: 0; pointer-events: none; }
    .card::before { opacity: calc(var(--_u, 0) * 0.9); background: linear-gradient(var(--_sa, 90deg), color-mix(in srgb, var(--ui-bg-knob) 22%, #0000), #0000 45%); }
    .card::after { opacity: var(--_u, 0); border-radius: inherit; background: var(--ui-cover-flow-veil, light-dark(color-mix(in srgb, var(--ui-bg-canvas) 24%, #0000), color-mix(in srgb, var(--ui-bg-canvas) 50%, #0000))); box-shadow: inset 0 0 0 1px light-dark(color-mix(in srgb, var(--ui-text) 9%, #0000), color-mix(in srgb, var(--ui-text) 16%, #0000)); }
    .stage:focus-visible [data-active] .card { outline-color: var(--ui-cover-flow-ring, var(--ui-focus-ring)); }
    .in { animation: ui-cover-flow-in calc(420ms * var(--ui-motion-scale)) cubic-bezier(0.16, 1, 0.3, 1) both; }
    :host(:dir(rtl)) { --_s: -1; }
    .nav { inline-size: 32px; block-size: 32px; border: 0; cursor: pointer; }
    .nav:active:not(:disabled) { transform: scale(0.92); }
    .nav:disabled { opacity: 0.35; cursor: default; }
    .nav:focus-visible { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    .tick::before {
      content: ''; inline-size: 5px; block-size: 5px; border-radius: 3px; background: light-dark(color-mix(in srgb, var(--ui-text) 16%, #0000), color-mix(in srgb, var(--ui-text) 20%, #0000));
      transition: inline-size calc(320ms * var(--ui-motion-scale)) cubic-bezier(0.16, 1, 0.3, 1), background-color calc(200ms * var(--ui-motion-scale));
    }
    .tick[aria-current]::before { inline-size: 14px; background: var(--ui-text); }
    @media (hover: hover) { .tick:not([aria-current]):hover::before { background: var(--ui-text-muted); } }
    @media (pointer: coarse) { .nav { inline-size: 40px; block-size: 40px; } }
    @media (forced-colors: active) {
      .card { border: 1px solid CanvasText; outline-width: 0; }
      .stage:focus-visible [data-active] .card { outline: 2px solid Highlight; }
      .refl, .floor { display: none; }
      .nav { border: 1px solid ButtonText; }
      .tick::before { forced-color-adjust: none; background: CanvasText; }
      .tick[aria-current]::before { background: Highlight; }
    }
    @keyframes ui-cover-flow-in { from { opacity: 0; translate: calc(14px * var(--_d, 1) * var(--_s, 1)) 4px; filter: blur(3px); } }
  `,
})
export class UiCoverFlow {
  /** The covers, in order. */
  readonly items = input.required<CoverFlowItem[]>();
  /** The cover in front. Bind it two-way; it follows drags as they pass each cover. Left out, the row starts on the middle cover. */
  readonly index = model<number | undefined>();
  /** A click on the front cover, or Enter while the row has focus. */
  readonly selected = output<{ item: CoverFlowItem; index: number }>();
  /** Cover width in px. The row scales down in narrow containers, to half at most. */
  readonly itemWidth = input(280, { transform: numberAttribute });
  /** Cover height in px. */
  readonly itemHeight = input(280, { transform: numberAttribute });
  /** How far side covers turn away, in degrees. */
  readonly angle = input(50, { transform: numberAttribute });
  /** Mirror the covers on the floor. */
  readonly reflection = input(true, { transform: booleanAttribute });
  /** Title and subtitle of the front cover. */
  readonly caption = input(true, { transform: booleanAttribute });
  /** Previous and next buttons beside the caption. */
  readonly controls = input(true, { transform: booleanAttribute });
  /** A row of position ticks; clicking one jumps there. */
  readonly ticks = input(true, { transform: booleanAttribute });
  /** A soft click each time a new cover reaches the front. */
  readonly sound = input(false, { transform: booleanAttribute });
  /** Accessible name of the carousel. */
  readonly label = input('Cover flow');
  /** Every other spoken string. */
  readonly labels = input<Partial<CoverFlowLabels>>({});

  protected readonly t = computed(() => ({ ...LABELS, ...this.labels() }));
  protected readonly coverTpl = contentChild(UiCoverFlowCover);
  protected readonly captionTpl = contentChild(UiCoverFlowCaption);
  protected readonly front = signal(0);
  protected readonly dir = signal(1);
  protected readonly current = computed(() => {
    const it = this.items()[this.front()];
    return it ? [it] : [];
  });
  private readonly width = signal(0);
  protected readonly k = computed(() => {
    const w = this.width();
    return w ? Math.min(1, Math.max(0.5, w / (3.2 * this.itemWidth()))) : 1;
  });
  protected readonly w = computed(() => this.itemWidth() * this.k());
  protected readonly h = computed(() => this.itemHeight() * this.k());

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly doc = inject(DOCUMENT);
  private readonly view = this.doc.defaultView;
  private readonly motion = this.view?.matchMedia?.('(prefers-reduced-motion: reduce)');
  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage');
  private readonly slides = viewChildren<ElementRef<HTMLElement>>('slide');

  private pos = 0;
  private vel = 0;
  private target = 0;
  private count = 0;
  private raf = 0;
  private last = 0;
  private written: number | undefined;
  private drag?: Drag;
  private swallow = false;
  private still = false;
  private unbind?: () => void;
  private wheelFrom = -1;
  private wheelTimer = 0;
  private audio?: AudioContext;

  constructor() {
    const onVisible = () => {
      if (this.doc.visibilityState === 'hidden') this.snap();
    };
    const onClick = (e: Event) => {
      if (!this.swallow) return;
      this.swallow = false;
      e.preventDefault();
      e.stopPropagation();
    };
    let ro: ResizeObserver | undefined;

    afterNextRender(() => {
      if (isDevMode() && !this.label()?.trim()) console.warn('ui-cover-flow: give the carousel a name with label="…".', this.host);
      this.doc.addEventListener('visibilitychange', onVisible);
      this.stage().nativeElement.addEventListener('click', onClick, true);
      if (this.view?.ResizeObserver) {
        ro = new this.view.ResizeObserver(() => this.width.set(this.host.clientWidth));
        ro.observe(this.host);
      }
      this.width.set(this.host.clientWidth);
    });

    effect(() => {
      const n = this.items().length;
      const i = this.index();
      untracked(() => {
        if (n !== this.count) {
          const first = !this.count;
          this.count = n;
          if (first) {
            this.pos = this.target = this.clamp(i ?? Math.floor((n - 1) / 2));
            this.vel = 0;
            this.front.set(this.target);
            this.written = i;
            return;
          }
          this.target = this.clamp(this.target);
          this.pos = Math.min(this.pos, n - 1 + 0.5);
          this.run();
        }
        if (i == null || i === this.written) return;
        this.written = i;
        this.go(i);
      });
    });

    afterRenderEffect(() => {
      this.slides();
      this.k();
      this.angle();
      untracked(() => {
        this.calm();
        this.paint();
      });
    });

    inject(DestroyRef).onDestroy(() => {
      this.unbind?.();
      this.stop();
      ro?.disconnect();
      this.view?.clearTimeout(this.wheelTimer);
      this.doc.removeEventListener('visibilitychange', onVisible);
      this.stage().nativeElement.removeEventListener('click', onClick, true);
      this.audio?.close().catch(() => {});
    });
  }

  protected name(it: CoverFlowItem, i: number): string {
    return this.fill(this.t().position, it, i);
  }

  protected fill(s: string, it: CoverFlowItem, i: number): string {
    return s
      .replace('{n}', String(i + 1))
      .replace('{total}', String(this.items().length))
      .replace('{title}', it.title ?? '')
      .replace(/[\s:]+$/, '')
      .trim();
  }

  /** Moves to a cover with the spring. */
  go(i: number): void {
    this.target = this.clamp(i);
    this.run();
  }

  protected step(d: number): void {
    this.go(Math.round(this.target) + d);
  }

  protected key(e: KeyboardEvent): void {
    if (e.target !== e.currentTarget || e.altKey || e.ctrlKey || e.metaKey) return;
    const s = this.side();
    const n = this.items().length;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') this.step(e.key === 'ArrowRight' ? s : -s);
    else if (e.key === 'Home') this.go(0);
    else if (e.key === 'End') this.go(n - 1);
    else if (e.key === 'Enter') this.select(this.front());
    else return;
    e.preventDefault();
  }

  protected down(e: PointerEvent): void {
    if (this.drag || !this.count || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if ((e.target as Element).closest?.('a, button, input, textarea, select')) return;
    const el = this.stage().nativeElement;
    const hit = (e.target as Element).closest?.('[data-i]');
    const d: Drag = {
      id: e.pointerId,
      x0: e.clientX,
      p0: this.pos,
      f0: this.clamp(Math.round(this.pos)),
      moved: false,
      dir: 0,
      last: e.clientX,
      hit: hit ? Number(hit.getAttribute('data-i')) : -1,
      samples: [{ t: e.timeStamp, p: this.pos }],
    };
    this.drag = d;
    this.swallow = false;
    this.calm();
    this.stop();
    this.vel = 0;
    const per = PX_PER_COVER * this.k();
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== d.id) return;
      if (ev.pointerType === 'mouse' && (ev.buttons & 1) === 0) return end(ev);
      if (!d.moved && Math.abs(ev.clientX - d.x0) > 5) {
        d.moved = true;
        el.setPointerCapture?.(d.id);
      }
      if (!d.moved) return;
      if (ev.clientX !== d.last) d.dir = Math.sign(d.last - ev.clientX) * this.side();
      d.last = ev.clientX;
      const n = this.count - 1;
      let p = d.p0 - ((ev.clientX - d.x0) / per) * this.side();
      if (p < 0) p *= 0.3;
      else if (p > n) p = n + (p - n) * 0.3;
      this.pos = this.target = p;
      d.samples.push({ t: ev.timeStamp, p });
      while (d.samples.length > 2 && ev.timeStamp - d.samples[0].t > 80) d.samples.shift();
      this.paint();
    };
    const end = (ev: PointerEvent) => {
      if (ev.pointerId !== d.id || this.drag !== d) return;
      this.unbind?.();
      this.drag = undefined;
      const inside = ev.type === 'pointerup' && el.contains(ev.target as Node);
      if (!d.moved) {
        if (inside && d.hit >= 0) {
          if (d.hit === this.front()) this.select(d.hit);
          else this.go(d.hit);
        }
        return;
      }
      this.swallow = inside;
      const a = d.samples[0];
      const b = d.samples[d.samples.length - 1];
      const span = b.t - a.t;
      const v = span > 4 && ev.timeStamp - b.t < 60 ? ((b.p - a.p) / span) * 1000 : 0;
      this.vel = Math.max(-35, Math.min(35, v));
      let t = Math.round(this.pos + this.vel * 0.1);
      if (d.dir > 0) t = Math.max(t, d.f0 + 1);
      else if (d.dir < 0) t = Math.min(t, d.f0 - 1);
      this.target = this.clamp(t);
      this.run();
    };
    const on = [el, this.doc];
    for (const t of on) {
      t.addEventListener('pointerup', end as EventListener);
      t.addEventListener('pointercancel', end as EventListener);
    }
    el.addEventListener('pointermove', move);
    this.unbind = () => {
      this.unbind = undefined;
      el.removeEventListener('pointermove', move);
      for (const t of on) {
        t.removeEventListener('pointerup', end as EventListener);
        t.removeEventListener('pointercancel', end as EventListener);
      }
    };
  }

  protected wheel(e: WheelEvent): void {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || !this.count || this.drag) return;
    e.preventDefault();
    if (this.wheelFrom < 0) this.wheelFrom = this.clamp(Math.round(this.pos));
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? this.host.clientWidth : 1;
    const n = this.count - 1;
    this.target = Math.max(-0.4, Math.min(n + 0.4, this.target + ((e.deltaX * unit) / (WHEEL_PX * this.k())) * this.side()));
    this.run();
    this.view?.clearTimeout(this.wheelTimer);
    this.wheelTimer = this.view?.setTimeout(() => {
      const from = this.wheelFrom;
      const d = this.target - from;
      this.wheelFrom = -1;
      this.target = this.clamp(Math.abs(d) < 0.15 ? from : d > 0 ? Math.ceil(this.target - 0.001) : Math.floor(this.target + 0.001));
      this.run();
    }, 120) ?? 0;
  }

  private select(i: number): void {
    const item = this.items()[i];
    if (item) this.selected.emit({ item, index: i });
  }

  private clamp(i: number): number {
    return Math.max(0, Math.min(this.items().length - 1, Math.round(i)));
  }

  private side(): number {
    try {
      return this.host.matches(':dir(rtl)') ? -1 : 1;
    } catch {
      return this.host.closest('[dir]')?.getAttribute('dir') === 'rtl' ? -1 : 1;
    }
  }

  /** Reduced motion, or --ui-motion-scale: 0. Read once per drag, run or render, then kept for every paint. */
  private calm(): boolean {
    this.still = !!this.motion?.matches || parseFloat(this.view?.getComputedStyle(this.host).getPropertyValue('--ui-motion-scale') ?? '') === 0;
    return this.still;
  }

  private run(): void {
    if (this.drag) return;
    if (this.calm() || this.doc.visibilityState === 'hidden' || !this.view) return this.snap();
    if (this.raf) return;
    this.last = 0;
    this.raf = this.view.requestAnimationFrame(this.frame);
  }

  private stop(): void {
    if (this.raf) this.view?.cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private snap(): void {
    this.stop();
    if (this.drag) return;
    this.pos = this.target = this.clamp(this.target);
    this.vel = 0;
    this.paint();
  }

  private readonly frame = (now: number) => {
    this.raf = 0;
    let dt = this.last ? Math.min(now - this.last, 32) : 16;
    this.last = now;
    while (dt > 0) {
      const h = Math.min(dt, 1) / 1000;
      this.vel += (250 * (this.target - this.pos) - 33 * this.vel) * h;
      this.pos += this.vel * h;
      dt -= 1;
    }
    const done = Math.abs(this.pos - this.target) < 0.0005 && Math.abs(this.vel) < 0.001;
    if (done) {
      this.pos = this.target;
      this.vel = 0;
    }
    this.paint();
    if (!done && this.view) this.raf = this.view.requestAnimationFrame(this.frame);
  };

  private paint(): void {
    const els = this.slides();
    const W = this.w();
    const s = this.side();
    const A = this.angle();
    const drift = this.still ? 0 : 1;
    for (const { nativeElement: el } of els) {
      const u = Number(el.getAttribute('data-i')) - this.pos;
      const a = Math.abs(u);
      const c = Math.max(-1, Math.min(1, u));
      const x = (a <= 1 ? 0.78 * u : Math.sign(u) * (0.78 + 0.27 * (a - 1))) * W * s;
      const sc = a <= 1 ? 1 - 0.08 * a : Math.max(0.86, 0.92 - 0.015 * (a - 1));
      const st = el.style;
      st.transform = `translate3d(${x}px,0,${-0.7 * W * Math.min(a, 1)}px) rotateY(${-A * c * s}deg) scale(${sc})`;
      st.zIndex = String(1000 - Math.round(10 * a));
      st.visibility = a > 8 ? 'hidden' : '';
      st.setProperty('--_u', String(Math.min(a, 1)));
      st.setProperty('--_x', `${Math.max(-0.087, Math.min(0.087, -0.058 * u)) * W * s * drift}px`);
      st.setProperty('--_sa', u * s >= 0 ? '90deg' : '-90deg');
    }
    const f = this.clamp(this.pos);
    const prev = this.front();
    if (!this.count || f === prev) return;
    this.dir.set(f > prev ? 1 : -1);
    this.front.set(f);
    this.written = f;
    this.index.set(f);
    if (this.sound()) this.click();
  }

  private click(): void {
    const Ctx = this.view?.AudioContext;
    if (!Ctx) return;
    try {
      const ac = (this.audio ??= new Ctx());
      if (ac.state === 'suspended') ac.resume().catch(() => {});
      const o = ac.createOscillator();
      const g = ac.createGain();
      const t0 = ac.currentTime;
      o.type = 'triangle';
      o.frequency.setValueAtTime(1800, t0);
      o.frequency.exponentialRampToValueAtTime(700, t0 + 0.03);
      g.gain.setValueAtTime(0.04, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.035);
      o.connect(g).connect(ac.destination);
      o.start(t0);
      o.stop(t0 + 0.04);
    } catch {
      this.audio = undefined;
    }
  }
}
