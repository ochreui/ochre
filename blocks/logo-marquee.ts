// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Logo Marquee, from Ochre (https://ochreui.dev).
 * Needs ochre.css (tokens and the .ui-sr class), added once by `npx ochreui init`.
 *
 * <ui-logo-marquee [rows]="2" labels="beside" label="Companies that use the product">
 *   <ng-template uiLogo name="Fernway" color="var(--ui-hue-green)"><svg viewBox="0 0 24 24" fill="currentColor">…</svg></ng-template>
 *   <ng-template uiLogo name="Tessel" src="/logos/tessel.svg" href="/customers/tessel" />
 * </ui-logo-marquee>
 * An endless strip of logos that stops on hover or focus, can be dragged, and lifts the hovered logo to its
 * colour. Under reduced motion it is a still, centred list.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-logo-marquee-ink    marks and names at rest (default: the muted text colour)
 *   --ui-logo-marquee-fade   width of the soft fade at each end (default: min(20%, 168px); Classic min(14%, 120px))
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
  contentChildren,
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
import { NgTemplateOutlet } from '@angular/common';

export type LogoMarqueeDirection = 'left' | 'right';
export type LogoMarqueeLabels = 'none' | 'below' | 'beside';

/** One logo: an `<ng-template uiLogo name="…">` holding an inline SVG that fills with currentColor, or empty with `src`. */
@Directive({ selector: 'ng-template[uiLogo]' })
export class UiLogo {
  /** The company name: shown as the label and read by screen readers. */
  readonly name = input.required<string>();
  /** The colour the mark lifts to on hover. Without it the mark goes to ink. */
  readonly color = input<string>();
  /** Optical size correction for the mark, 1 = the logo size. */
  readonly scale = input(1, { transform: numberAttribute });
  /** Makes the logo a link. */
  readonly href = input<string>();
  /** An image for the mark, used when the template is empty. */
  readonly src = input<string>();
  readonly template = inject(TemplateRef);
}

interface Drag {
  id: number;
  start: number;
  last: number;
  moved: boolean;
  samples: { t: number; x: number }[];
}

interface Row {
  x: number;
  v: number;
  fv: number;
  tau: number;
  lin: number;
  set: number;
  drag?: Drag;
  run?: { u: number; w: number; at: number; anims: Animation[] };
}

const UP = 0.7;
const DOWN = 0.33;

@Component({
  selector: 'ui-logo-marquee',
  imports: [NgTemplateOutlet],
  host: {
    '[attr.role]': "logos().length ? 'region' : null",
    '[attr.aria-label]': 'logos().length ? label() : null',
    '[attr.tabindex]': 'logos().length && !linked() ? 0 : null',
    '[attr.data-labels]': 'labels()',
    '[attr.data-grayscale]': 'grayscale()',
    '[style.--_gap]': "gap() + 'px'",
    '(pointerenter)': 'hover($event, true)',
    '(pointerleave)': 'hover($event, false)',
    '(focusin)': 'focusIn($event)',
    '(focusout)': 'focusOut($event)',
    '(keydown)': 'key($event)',
  },
  template: `
    @if (still() && logos().length) {
      <ul class="static" style="display: flex; margin: 0; list-style: none">
        @for (l of logos(); track l) {<li style="display: flex; flex: none; margin-inline: var(--_a) var(--_e)"><ng-container *ngTemplateOutlet="logo; context: { $implicit: l, hide: false }" /></li>}
      </ul>
    } @else if (logos().length) {
      @for (row of rowList(); track $index) {
        <div #row class="row" (pointerdown)="down($event, $index)">
          <div class="track" style="display: flex; inline-size: max-content; will-change: transform">
            @for (c of copyList(); track c) {
              <ul style="display: flex; flex: none; margin: 0; padding: 0; list-style: none" [attr.aria-hidden]="c === 1 ? null : 'true'">
                @for (l of row; track l) {<li style="display: flex; flex: none; margin-inline: var(--_a) var(--_e)"><ng-container *ngTemplateOutlet="logo; context: { $implicit: l, hide: c !== 1 }" /></li>}
              </ul>
            }
          </div>
        </div>
      }
    }
    <ng-template #logo let-l let-hide="hide">
      @if (l.href()) {
        <a class="logo" [href]="l.href()" draggable="false" [attr.tabindex]="hide ? -1 : null" [style.--_b]="l.color()"><ng-container *ngTemplateOutlet="inner; context: { $implicit: l }" /></a>
      } @else {
        <span class="logo" [style.--_b]="l.color()"><ng-container *ngTemplateOutlet="inner; context: { $implicit: l }" /></span>
      }
    </ng-template>
    <ng-template #inner let-l>
      <span class="mark" aria-hidden="true" style="place-items: center; flex: none; block-size: var(--_s); min-inline-size: var(--_s); transition: inherit" [attr.data-l]="l.name().charAt(0)" [style.--_k]="l.scale()">@if (!l.src()) {<ng-container *ngTemplateOutlet="l.template" />} @else if (!broken().has(l)) {<img [src]="l.src()" alt="" draggable="false" (error)="fail(l)" />}</span>
      <span [class]="labels() === 'none' ? 'ui-sr' : 'name'" style="white-space: nowrap; overflow: hidden">{{ l.name() }}</span>
    </ng-template>
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_s: var(--ui-space-6);
      --_g: var(--_gap);
      --_m: 0.36;
      --_fs: 0.66;
      --_lh: 1.2;
      --_w: var(--ui-weight-medium);
      --_ls: -0.01em;
      --_p: var(--ui-space-2);
      --_r: var(--ui-space-1-5);
      --_d: 240ms;
      --_o: var(--ui-focus-offset-inset);
      --_f: var(--ui-logo-marquee-fade, min(20%, 168px));
      box-sizing: border-box;
      display: grid;
      gap: var(--ui-space-6);
      container: ui-logo-marquee / inline-size;
      border-radius: var(--ui-space-1-5);
      outline: 0;
    }
    :host(:not([role])) { display: none; }
    :host(:focus-visible), .logo:focus-visible { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--_o); }
    @container ui-logo-marquee (width <= 520px) {
      .row, .static { --_s: calc(var(--ui-space-5) + 2px * var(--_t)); --_g: calc(var(--_gap) * 0.62); }
    }
    .row {
      --_a: 0; --_e: var(--_g);
      box-sizing: border-box; overflow: hidden; padding-block: var(--_p); cursor: grab; touch-action: pan-y; user-select: none; -webkit-user-select: none;
      mask-image: linear-gradient(to right, #0000, #000 var(--_f), #000 calc(100% - var(--_f)), #0000);
    }
    .row[data-drag] { cursor: grabbing; }
    .static { --_a: calc(var(--_g) / 2); --_e: var(--_a); box-sizing: border-box; flex-wrap: wrap; justify-content: center; row-gap: var(--_a); padding: var(--ui-space-2) var(--ui-space-4); }
    @container style(--ui-look-tray: 1) {
      :host {
        --_s: calc(var(--ui-space-6) + 4px); --_m: 0.32; --_fs: 0.68; --_lh: 1.15; --_w: var(--ui-weight-semibold); --_ls: -0.025em;
        --_p: var(--ui-space-1-5); --_r: var(--ui-space-2); --_d: 260ms; --_f: var(--ui-logo-marquee-fade, min(14%, 120px));
        gap: var(--ui-space-5);
      }
      .static { padding: 0 var(--ui-space-2); }
    }
    .logo {
      --_o: var(--ui-focus-offset);
      display: inline-flex; align-items: center; gap: calc(var(--_s) * var(--_m)); block-size: var(--_s); border-radius: var(--_r);
      color: var(--ui-logo-marquee-ink, var(--ui-text-muted)); text-decoration: none; letter-spacing: var(--_ls);
      font: var(--_w) calc(var(--_s) * var(--_fs)) / var(--_lh) var(--ui-font-sans);
      transition: color calc(var(--_d) * var(--ui-motion-scale)) var(--ui-ease-out), opacity calc(var(--_d) * var(--ui-motion-scale));
    }
    .mark { display: grid; }
    .mark > img, .mark > ::ng-deep svg { display: block; block-size: calc(var(--_s) * var(--_k, 1)); inline-size: auto; }
    .mark:empty { inline-size: var(--_s); border-radius: var(--_r); background: currentColor; }
    .mark:empty::before { content: attr(data-l); color: var(--ui-bg-surface); font-size: calc(var(--_s) * 0.55); font-weight: var(--ui-weight-semibold); }
    :host([data-labels='beside']) .mark:empty { display: none; }
    :host([data-labels='below']) .logo { flex-direction: column; block-size: auto; gap: calc(var(--_s) * 0.25); font-size: calc(var(--_s) * 0.5); }
    :host([data-grayscale='false']) .logo, .logo:focus-visible { color: var(--ui-text); }
    :host([data-grayscale='false']) .mark, .logo:focus-visible .mark { color: var(--_b, var(--ui-text)); }
    @media (hover: hover) {
      .logo:hover { color: var(--ui-text); }
      .logo:hover .mark { color: var(--_b, var(--ui-text)); }
      :host([data-grayscale='false']):has(.logo:hover) .logo:not(:hover) { opacity: 0.45; }
    }
    @media (forced-colors: active) {
      .mark:empty { forced-color-adjust: none; background: CanvasText; }
      .mark:empty::before { color: Canvas; }
    }
  `,
})
export class UiLogoMarquee {
  /** Pixels per second, so the pace is the same at any width. */
  readonly speed = input(40, { transform: numberAttribute });
  /** Which way the first row runs; a second row runs the other way. Physical, also in right-to-left pages. */
  readonly direction = input<LogoMarqueeDirection>('left');
  /** Two rows share the logos alternately (1st, 3rd… / 2nd, 4th…). */
  readonly rows = input<1 | 2, unknown>(1, { transform: (v) => (Number(v) === 2 ? 2 : 1) });
  /** Space between logos in px; about 60 % of it when the strip is 520px wide or less. */
  readonly gap = input(56, { transform: numberAttribute });
  /** Ease to a stop while the mouse is over the strip. Keyboard focus always stops it. */
  readonly pauseOnHover = input(true, { transform: booleanAttribute });
  /** Quiet grey logos at rest, the hovered one lifts to its colour. Off: full colour, and the others dim on hover. */
  readonly grayscale = input(true, { transform: booleanAttribute });
  /** The name as a wordmark beside the mark, as a caption below it, or only for screen readers. */
  readonly labels = input<LogoMarqueeLabels>('none');
  /** Accessible name of the strip. */
  readonly label = input('Logos of companies using the product');
  /** Stops the strip. A tap on a touch screen toggles it; bind it two-way for your own pause button. */
  readonly paused = model(false);

  protected readonly logos = contentChildren(UiLogo);
  protected readonly linked = computed(() => this.logos().some((l) => !!l.href()));
  protected readonly rowList = computed(() => {
    const all = this.logos();
    return this.rows() === 2 && all.length > 1 ? [all.filter((_, i) => !(i % 2)), all.filter((_, i) => i % 2)] : [all];
  });
  private readonly copies = signal(3);
  protected readonly copyList = computed(() => Array.from({ length: this.copies() }, (_, i) => i));
  protected readonly broken = signal<ReadonlySet<UiLogo>>(new Set());

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly doc = inject(DOCUMENT);
  private readonly view = this.doc.defaultView;
  private readonly motion = this.view?.matchMedia?.('(prefers-reduced-motion: reduce)');
  protected readonly still = signal(!!this.motion?.matches);
  private readonly rowEls = viewChildren<ElementRef<HTMLElement>>('row');

  private state: Row[] = [];
  private raf = 0;
  private last = 0;
  private inView = false;
  private hovered = false;
  private focused = false;
  private swallow = false;
  private checkAt = 0;
  private poll: ReturnType<typeof setInterval> | undefined;
  private ro?: ResizeObserver;

  constructor() {
    const onMotion = () => this.still.set(this.calm());
    const onVisible = () => this.wake();
    const onClick = (e: Event) => {
      if (!this.swallow) return;
      this.swallow = false;
      e.preventDefault();
      e.stopPropagation();
    };
    let io: IntersectionObserver | undefined;

    afterNextRender(() => {
      if (isDevMode() && !this.label()?.trim()) {
        console.warn('ui-logo-marquee: give the strip a name with label="…".', this.host);
      }
      onMotion();
      this.motion?.addEventListener?.('change', onMotion);
      this.doc.addEventListener('visibilitychange', onVisible);
      this.host.addEventListener('click', onClick, true);
      if (this.view?.IntersectionObserver) {
        io = new this.view.IntersectionObserver(
          (entries) => {
            this.inView = entries[entries.length - 1].isIntersecting;
            this.wake();
          },
          { rootMargin: '64px 0px' },
        );
        io.observe(this.host);
      } else {
        this.inView = true;
      }
      if (this.view?.ResizeObserver) this.ro = new this.view.ResizeObserver(() => this.measure());
    });

    afterRenderEffect(() => {
      const els = this.rowEls();
      this.ro?.disconnect();
      for (const { nativeElement: row } of els) {
        this.ro?.observe(row);
        const real = row.firstElementChild?.children[1];
        if (real) this.ro?.observe(real);
      }
      untracked(() => {
        this.measure();
        this.wake();
      });
    });

    effect(() => {
      this.speed();
      this.direction();
      this.paused();
      this.pauseOnHover();
      untracked(() => this.wake());
    });

    inject(DestroyRef).onDestroy(() => {
      this.sleep();
      io?.disconnect();
      this.ro?.disconnect();
      this.motion?.removeEventListener?.('change', onMotion);
      this.doc.removeEventListener('visibilitychange', onVisible);
      this.host.removeEventListener('click', onClick, true);
    });
  }

  protected fail(l: UiLogo): void {
    this.broken.update((s) => new Set(s).add(l));
  }

  protected hover(e: PointerEvent, on: boolean): void {
    if (e.pointerType !== 'mouse') return;
    this.hovered = on;
    this.wake();
  }

  protected focusIn(e: FocusEvent): void {
    const t = e.target as HTMLElement;
    if (!t.matches(':focus-visible')) return;
    this.focused = true;
    this.wake();
    const row = t.closest<HTMLElement>('.row');
    const i = this.rowEls().findIndex((r) => r.nativeElement === row);
    if (!row || i < 0 || !this.state[i]) return;
    const box = row.getBoundingClientRect();
    const r = t.getBoundingClientRect();
    const probe = this.doc.createElement('div');
    probe.style.cssText = 'inline-size: var(--_f); block-size: 0';
    row.append(probe);
    const k = row.offsetWidth / box.width || 1;
    const fade = probe.getBoundingClientRect().width * k + 8;
    probe.remove();
    const coast = this.state[i].v * DOWN;
    const left = (r.left - box.left) * k + coast;
    const right = (r.right - box.left) * k + coast;
    const end = box.width * k;
    const delta = left < fade ? fade - left : right > end - fade ? end - fade - right : 0;
    if (delta) this.impulse(this.state[i], delta / 0.13, 0.13, 0);
  }

  protected focusOut(e: FocusEvent): void {
    if (this.host.contains(e.relatedTarget as Node | null)) return;
    this.focused = false;
    this.wake();
  }

  protected key(e: KeyboardEvent): void {
    if (this.still() || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    for (const r of this.state) this.impulse(r, e.key === 'ArrowRight' ? -1150 : 1150, 0.13, 0);
    this.wake();
  }

  protected down(e: PointerEvent, i: number): void {
    const r = this.state[i];
    const row = this.rowEls()[i]?.nativeElement;
    if (!r || !row || r.drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    this.settle();
    this.swallow = false;
    const d: Drag = { id: e.pointerId, start: e.clientX, last: e.clientX, moved: false, samples: [{ t: e.timeStamp, x: r.x }] };
    r.drag = d;
    r.v = 0;
    r.fv = 0;
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== d.id) return;
      r.x += ev.clientX - d.last;
      d.last = ev.clientX;
      if (!d.moved && Math.abs(ev.clientX - d.start) > 6) {
        d.moved = true;
        row.setPointerCapture?.(d.id);
        row.setAttribute('data-drag', '');
      }
      d.samples.push({ t: ev.timeStamp, x: r.x });
      while (d.samples.length > 2 && ev.timeStamp - d.samples[0].t > 100) d.samples.shift();
      this.paint(i);
    };
    const end = (ev: PointerEvent) => {
      if (ev.pointerId !== d.id) return;
      row.removeEventListener('pointermove', move);
      row.removeEventListener('pointerup', end);
      row.removeEventListener('pointercancel', end);
      row.removeAttribute('data-drag');
      r.drag = undefined;
      if (ev.type === 'pointerup' && d.moved) {
        const a = d.samples[0];
        const b = d.samples[d.samples.length - 1];
        const span = b.t - a.t;
        const fresh = ev.timeStamp - b.t < 60;
        const vel = span > 0 && fresh ? ((b.x - a.x) / span) * 1000 : 0;
        this.impulse(r, Math.max(-4000, Math.min(4000, vel)), 0.65, 100);
        this.swallow = true;
      } else if (ev.type === 'pointerup' && ev.pointerType !== 'mouse' && !(ev.target as Element).closest?.('a')) {
        this.paused.update((p) => !p);
      }
      this.wake();
    };
    row.addEventListener('pointermove', move);
    row.addEventListener('pointerup', end);
    row.addEventListener('pointercancel', end);
    this.wake();
  }

  private impulse(r: Row, fv: number, tau: number, lin: number): void {
    r.fv = fv;
    r.tau = tau;
    r.lin = lin;
  }

  private sign(i: number): number {
    const base = this.direction() === 'right' ? 1 : -1;
    return i % 2 ? -base : base;
  }

  private measure(): void {
    const moved = this.settle();
    const els = this.rowEls();
    let need = 3;
    els.forEach(({ nativeElement: row }, i) => {
      const real = row.firstElementChild?.children[1] as HTMLElement | undefined;
      const set = real ? parseFloat(this.doc.defaultView?.getComputedStyle(real).width ?? '') || real.offsetWidth : 0;
      if (!set) return;
      const r = (this.state[i] ??= { x: 0, v: 0, fv: 0, tau: 0.65, lin: 0, set: 0 });
      if (!r.set) {
        r.x = (this.rtl() ? 1 : -1) * set;
        r.v = 0.7 * this.sign(i) * this.speed();
      }
      r.set = set;
      need = Math.max(need, Math.ceil(row.clientWidth / set) + 2);
      this.paint(i);
    });
    this.state.length = els.length;
    if (need !== this.copies()) this.copies.set(need);
    if (moved) this.wake();
  }

  /** Reduced motion, or --ui-motion-scale: 0. */
  private calm(): boolean {
    if (this.motion?.matches) return true;
    return parseFloat(this.view?.getComputedStyle(this.host).getPropertyValue('--ui-motion-scale') ?? '') === 0;
  }

  private rtl(): boolean {
    return this.host.matches(':dir(rtl)');
  }

  private paint(i: number): void {
    const r = this.state[i];
    const track = this.rowEls()[i]?.nativeElement.firstElementChild as HTMLElement | null;
    if (!r?.set || !track) return;
    const s = this.rtl() ? -1 : 1;
    let u = r.x * s;
    while (u >= 0) u -= r.set;
    while (u < -2 * r.set) u += r.set;
    r.x = u * s;
    track.style.transform = `translate3d(${r.x}px, 0, 0)`;
  }

  private live(): boolean {
    return this.inView && this.doc.visibilityState !== 'hidden' && !this.still() && this.state.some((r) => r?.set);
  }

  private wake(): void {
    if (!this.live()) return this.sleep();
    const from = this.settle();
    if (this.raf || !this.view) return;
    this.last = from ?? 0;
    this.raf = this.view.requestAnimationFrame(this.frame);
  }

  private sleep(): void {
    if (this.raf) this.view?.cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.settle();
  }

  /** A row at full pace runs as compositor animations until something changes. */
  private drift(i: number, now: number): boolean {
    const r = this.state[i];
    const track = this.rowEls()[i]?.nativeElement.firstElementChild as HTMLElement | null;
    if (!track?.animate) return false;
    const s = this.rtl() ? -1 : 1;
    const u = r.x * s;
    const w = r.v * s;
    const set = r.set;
    const at = (x: number) => ({ transform: `translate3d(${x * s}px, 0, 0)` });
    const [lo, hi] = w < 0 ? [-2 * set, -set] : [-set, 0];
    const head = w < 0 ? u - hi : lo - u;
    const anims: Animation[] = [];
    if (head > 0) {
      const a = track.animate([at(u), at(w < 0 ? hi : lo)], (head / Math.abs(w)) * 1000);
      a.startTime = now;
      anims.push(a);
    }
    const loop = track.animate(w < 0 ? [at(hi), at(lo)] : [at(lo), at(hi)], { duration: (set / Math.abs(w)) * 1000, iterations: Infinity });
    loop.startTime = now - ((w < 0 ? hi - u : u - lo) / Math.abs(w)) * 1000;
    anims.push(loop);
    r.run = { u, w, at: now, anims };
    this.poll ??= setInterval(() => {
      if (this.calm()) this.still.set(true);
    }, 500);
    return true;
  }

  /** Brings drifting rows back to the frame loop, where they are; returns the moment they were read at. */
  private settle(): number | undefined {
    const now = Number(this.doc.timeline?.currentTime ?? this.view?.performance?.now() ?? 0);
    let any = false;
    this.state.forEach((r, i) => {
      const d = r?.run;
      if (!d) return;
      d.anims.forEach((a) => a.cancel());
      r.run = undefined;
      r.x = (d.u + (d.w * (now - d.at)) / 1000) * (this.rtl() ? -1 : 1);
      this.paint(i);
      any = true;
    });
    if (!any) return undefined;
    clearInterval(this.poll);
    this.poll = undefined;
    return now;
  }

  private readonly frame = (now: number) => {
    this.raf = 0;
    if (now >= this.checkAt) {
      this.checkAt = now + 500;
      if (this.calm()) return this.still.set(true);
    }
    const dt = this.last ? Math.min(now - this.last, 64) / 1000 : 0;
    this.last = now;
    const stop = this.paused() || this.focused || (this.hovered && this.pauseOnHover());
    const speed = Number.isFinite(this.speed()) ? this.speed() : 0;
    let busy = false;
    this.state.forEach((r, i) => {
      if (!r?.set || r.run) return;
      if (r.drag) {
        busy = true;
        return;
      }
      const target = stop ? 0 : this.sign(i) * speed;
      r.v += (target - r.v) * (1 - Math.exp(-dt / (Math.abs(target) > Math.abs(r.v) ? UP : DOWN)));
      if (!target && Math.abs(r.v) < 0.3) r.v = 0;
      if (target && Math.abs(target - r.v) < 0.01) r.v = target;
      r.x += r.v * dt;
      if (r.fv) {
        const k = Math.exp(-dt / r.tau);
        r.x += r.fv * r.tau * (1 - k);
        r.fv *= k;
        r.fv -= Math.sign(r.fv) * Math.min(Math.abs(r.fv), r.lin * dt);
        if (Math.abs(r.fv) < 1) r.fv = 0;
      }
      this.paint(i);
      if (target && r.v === target && !r.fv && this.drift(i, now)) return;
      busy ||= !!(target || r.v || r.fv);
    });
    if (busy && this.live() && this.view) this.raf = this.view.requestAnimationFrame(this.frame);
  };
}
