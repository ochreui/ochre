// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Shimmer Loader, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens), which `npx ochreui init` adds once.
 *
 * <div aria-busy="true"><span uiShimmerBlock circle [width]="36"></span><span uiShimmerBlock [width]="120" [height]="10"></span></div>
 * <p uiShimmerText>Generating summary…</p>
 * Blocks are gray placeholders on your own elements. Their light is pinned to the viewport, so one wide band
 * sweeps across every block on the page at once. Shimmer text keeps your real text and runs a band through it.
 * Both pause off-screen and in hidden tabs, and stand still with reduced motion or --ui-motion-scale: 0.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-shimmer-loader-bg      block fill        (default: a step from the surface, about 1.18:1)
 *   --ui-shimmer-loader-sheen   passing light     (default: almost the surface in light, a lighter grey in dark)
 *   --ui-shimmer-loader-speed   one block sweep   (default 2200ms)
 *   --ui-shimmer-loader-radius  block corners     (default 6px)
 *   --ui-shimmer-loader-text    text at rest      (default --ui-text-muted)
 *   --ui-shimmer-loader-glint   band in the text  (default: toward the surface in light, toward the text in dark)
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
  isDevMode,
  numberAttribute,
} from '@angular/core';

export type ShimmerLength = number | string;

const toLength = (v: ShimmerLength | null | undefined): string | null => {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  const n = s === '' ? NaN : Number(s);
  if (typeof v === 'string' && Number.isNaN(n) && s !== '' && s !== 'NaN') return s;
  return Number.isFinite(n) && n > 0 ? `${n}px` : null;
};

interface Watched {
  run: (on: boolean) => void;
  seen: boolean;
}

interface Hub {
  io?: IntersectionObserver;
  all: Map<Element, Watched>;
  wake: () => void;
  motion?: MediaQueryList;
  calm: () => void;
}

const hubs = new WeakMap<Document, Hub>();

/** Reduced motion or --ui-motion-scale: 0 marks the element `data-still`, which drops the band. */
function still(el: Element, motion?: MediaQueryList): void {
  const scale = parseFloat(el.ownerDocument.defaultView?.getComputedStyle(el).getPropertyValue('--ui-motion-scale') ?? '');
  el.toggleAttribute('data-still', !!motion?.matches || scale === 0);
}

/** One IntersectionObserver, one visibilitychange and one reduced-motion listener per document, shared by every instance. */
function watch(doc: Document, el: Element, run: (on: boolean) => void): () => void {
  let hub = hubs.get(doc);
  if (!hub) {
    const all = new Map<Element, Watched>();
    const shown = () => doc.visibilityState !== 'hidden';
    const Io = doc.defaultView?.IntersectionObserver;
    const io = Io && new Io((entries) => {
      for (const e of entries) {
        const w = all.get(e.target);
        if (w) w.run((w.seen = e.isIntersecting) && shown());
      }
    }, { rootMargin: '64px' });
    const wake = () => all.forEach((w) => w.run(w.seen && shown()));
    const motion = doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)');
    const calm = () => all.forEach((_, e) => still(e, motion));
    doc.addEventListener('visibilitychange', wake);
    motion?.addEventListener?.('change', calm);
    hubs.set(doc, (hub = { io, all, wake, motion, calm }));
  }
  const h = hub;
  h.all.set(el, { run, seen: true });
  h.io?.observe(el);
  still(el, h.motion);
  return () => {
    h.all.delete(el);
    h.io?.unobserve(el);
    if (h.all.size) return;
    h.io?.disconnect();
    doc.removeEventListener('visibilitychange', h.wake);
    h.motion?.removeEventListener?.('change', h.calm);
    hubs.delete(doc);
  };
}

let warnedBusy = false;

/** A gray placeholder on your own empty element: `<span uiShimmerBlock>`. Hidden from screen readers. */
@Component({
  selector: '[uiShimmerBlock]',
  host: {
    'aria-hidden': 'true',
    '[attr.data-circle]': 'circle() ? "" : null',
    '[style.--_w]': 'width()',
    '[style.--_h]': 'height()',
    '[style.--_r]': 'radius()',
  },
  template: ``,
  styles: `
    :host {
      --_g: var(--ui-shimmer-loader-bg, light-dark(color-mix(in srgb, var(--ui-text) 8%, var(--ui-bg-surface)), color-mix(in srgb, var(--ui-text) 7%, var(--ui-bg-surface))));
      --_s: var(--ui-shimmer-loader-sheen, light-dark(color-mix(in srgb, var(--ui-text) 1%, var(--ui-bg-surface)), color-mix(in srgb, var(--ui-text) 15%, var(--ui-bg-surface))));
      display: block;
      box-sizing: border-box;
      inline-size: min(var(--_w, 100%), 100%);
      block-size: var(--_h, var(--ui-space-3));
      border-radius: var(--_r, var(--ui-shimmer-loader-radius, 6px));
      background: linear-gradient(96deg, var(--_g) 27.5%, var(--_s) 50%, var(--_g) 72.5%) 0 0 / 150vw 100vh fixed var(--_g);
      animation: s var(--ui-shimmer-loader-speed, 2200ms) linear infinite;
    }
    :host([data-circle]) { flex-shrink: 0; block-size: auto; aspect-ratio: 1; border-radius: 50%; }
    :host([data-idle]) { animation: none; }
    :host([data-still]) { animation: none; background: var(--_g); }
    @container style(--ui-motion-scale: 0) { :host { animation: none; background: var(--_g); } }
    @keyframes s { from { background-position-x: -64vw; } to { background-position-x: 86vw; } }
    @media (prefers-reduced-motion: reduce) { :host { animation: none; background: var(--_g); } }
    @media (forced-colors: active) { :host, :host([data-still]) { border: 1px solid GrayText; background: Canvas; animation: none; } }
  `,
})
export class UiShimmerBlock {
  /** Width: a number is px, a string any CSS length. Never wider than its parent. Left out, it fills the row. */
  readonly width = input<string | null, ShimmerLength | null | undefined>(null, { transform: toLength });
  /** Height. Default 12px. Ignored by `circle`. */
  readonly height = input<string | null, ShimmerLength | null | undefined>(null, { transform: toLength });
  /** Corner radius. Default 6px. */
  readonly radius = input<string | null, ShimmerLength | null | undefined>(null, { transform: toLength });
  /** A round shape as tall as it is wide, for avatars. */
  readonly circle = input(false, { transform: booleanAttribute });

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const doc = inject(DOCUMENT);
    /** Every block runs on the document clock, so blocks added at any time, or resumed together, show one band. */
    const sync = () => el.getAnimations?.().forEach((a) => (a.startTime = 0));
    let on = true;
    let stop = () => {};
    afterNextRender(() => {
      sync();
      stop = watch(doc, el, (next) => {
        if (next === on) return;
        on = next;
        el.toggleAttribute('data-idle', !on);
        if (on) sync();
      });
      if (isDevMode() && !warnedBusy && !el.closest('[aria-busy], [role=status]')) {
        warnedBusy = true;
        console.warn('uiShimmerBlock: blocks are hidden from screen readers. Put aria-busy="true" on the container that is loading.', el);
      }
    });
    inject(DestroyRef).onDestroy(() => stop());
  }
}

/** Runs a band of light through your own text: `<p uiShimmerText>Generating summary…</p>`. Screen readers read the text as is. */
@Component({
  selector: '[uiShimmerText]',
  host: {
    '[style.--_d]': 'seconds()',
  },
  template: `<ng-content />`,
  styles: `
    :host {
      --_b: var(--ui-shimmer-loader-text, var(--ui-text-muted));
      --_s: var(--ui-shimmer-loader-glint, light-dark(color-mix(in srgb, var(--_b) 9%, var(--ui-bg-surface)), var(--ui-text)));
      background: linear-gradient(90deg, var(--_b) 40.5%, var(--_s) 48.3%, var(--_b) 56.2%) 100% 0 / 300% 100%;
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
      animation: s var(--_d, 2s) linear infinite var(--_p, running);
    }
    :host([data-still]) { animation: none; background: none; color: var(--_b); }
    @container style(--ui-motion-scale: 0) { :host { animation: none; background: none; color: var(--_b); } }
    @keyframes s { to { background-position: 0 0; } }
    @media (prefers-reduced-motion: reduce) { :host { animation: none; background: none; color: var(--_b); } }
    @media (forced-colors: active) { :host, :host([data-still]) { animation: none; background: none; color: CanvasText; } }
  `,
})
export class UiShimmerText {
  /** Seconds for one pass of the band. Default 2. */
  readonly duration = input(2, { transform: numberAttribute });

  protected readonly seconds = computed(() => {
    const d = this.duration();
    return `${Number.isFinite(d) && d > 0 ? d : 2}s`;
  });
  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    /** `auto` unless the element has a `dir`, so a trailing "…" stays at the end in right-to-left text. A `[dir]` binding overrides it. */
    if (!el.hasAttribute('dir')) el.setAttribute('dir', 'auto');
    const doc = inject(DOCUMENT);
    let stop = () => {};
    afterNextRender(() => {
      stop = watch(doc, el, (on) => el.style.setProperty('--_p', on ? null : 'paused'));
      if (isDevMode() && !el.textContent?.trim()) console.warn('uiShimmerText: the element has no text, so screen readers hear nothing.', el);
    });
    inject(DestroyRef).onDestroy(() => stop());
  }
}
