// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Grid Background, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens), which `npx ochreui init` adds once.
 *
 * <ui-grid-background class="hero"><section>…</section></ui-grid-background>
 * A fine 1px line grid behind your content. It drifts one cell every `speed` seconds, fades out toward
 * the edges in an ellipse that follows the box, and is uncovered once by a circle growing from the
 * centre the first time a fifth of it (or, for a very tall box, a fifth of the viewport) is in view. Project one element: it fills the box and sits above
 * the grid, fully interactive. Give the host a height, or let that element size it.
 * The drift waits while the grid is off-screen or in a hidden tab. With reduced motion, or --ui-motion-scale: 0, it is still.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-grid-background-line   line colour (default: the text colour at 8%, so it follows the theme)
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
  numberAttribute,
  signal,
} from '@angular/core';

export type GridBackgroundDirection = 'up' | 'down' | 'left' | 'right' | 'diagonal';

const STEP: Record<GridBackgroundDirection, readonly [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
  diagonal: [-1, 1],
};

@Component({
  selector: 'ui-grid-background',
  host: {
    '[style.--_s.px]': 'size()',
    '[style.--_v.s]': 'speed()',
    '[style.--_f.%]': 'fade()',
    '[style.--_x]': 'step()[0]',
    '[style.--_y]': 'step()[1]',
    '[style.--ui-grid-background-line]': 'color()',
    '[style.--_p]': "awake() ? null : 'paused'",
    '[attr.data-still]': "speed() > 0 && !calm() ? null : ''",
    '[attr.data-wait]': "phase() === 'wait' && reveal() ? '' : null",
    '[attr.data-shown]': "phase() === 'shown' ? '' : null",
  },
  template: `
    <div class="g" aria-hidden="true"><div class="r"><div class="p"></div></div></div>
    <div class="c"><ng-content /></div>
  `,
  styles: `
    @property --_grid-r { syntax: '<percentage>'; inherits: false; initial-value: 105%; }
    :host {
      --_l: var(--ui-grid-background-line, color-mix(in srgb, var(--ui-text) 8%, transparent));
      display: grid;
      position: relative;
      isolation: isolate;
      overflow: hidden;
      box-sizing: border-box;
    }
    .g, .r { position: absolute; inset: 0; pointer-events: none; }
    .g {
      z-index: 0;
      mask: radial-gradient(ellipse farthest-corner, #000 calc(var(--_f) * 0.3), #0000 var(--_f));
    }
    .r { overflow: hidden; }
    :host([data-wait]) .r { --_grid-r: 0%; }
    :host([data-wait]) .r, :host([data-shown]) .r {
      mask: radial-gradient(circle farthest-corner, #000 calc(var(--_grid-r) - 11%), #0000 var(--_grid-r));
    }
    :host([data-shown]) .r {
      animation: ui-grid-r calc(1600ms * var(--ui-motion-scale, 1))
        linear(0, 0.24 3.1%, 0.36 6.25%, 0.57 12.5%, 0.72 18.75%, 0.84 25%, 0.905 31.25%, 0.96 45%, 0.99 65%, 1);
    }
    .p {
      position: absolute;
      inset: calc(-1 * var(--_s));
      background:
        linear-gradient(90deg, var(--_l) 1px, #0000 0) 0 0 / var(--_s) var(--_s),
        linear-gradient(var(--_l) 1px, #0000 0) 0 0 / var(--_s) var(--_s);
      animation: ui-grid-d var(--_v) linear infinite var(--_p, running);
    }
    :host([data-still]) .p { animation: none; }
    @container style(--ui-motion-scale: 0) { .p, .r { animation: none; } }
    .c { position: relative; z-index: 1; display: grid; min-inline-size: 0; }
    @keyframes ui-grid-r { from { --_grid-r: 0%; } }
    @keyframes ui-grid-d { to { translate: calc(var(--_x) * var(--_s)) calc(var(--_y) * var(--_s)); } }
    @media (prefers-reduced-motion: reduce) {
      .p, .r { animation: none !important; mask: none !important; }
    }
    @media (forced-colors: active) {
      .g { display: none; }
    }
  `,
})
export class UiGridBackground {
  /** Cell size in px. */
  readonly size = input(48, { transform: (v: unknown) => numberAttribute(v, 48) });
  /** Seconds to drift one cell. 0 keeps the grid still. */
  readonly speed = input(3, { transform: (v: unknown) => numberAttribute(v, 3) });
  /** Drift direction. Physical in every writing direction; `diagonal` runs from top right to bottom left. */
  readonly direction = input<GridBackgroundDirection>('diagonal');
  /** Uncover the grid with a circle growing from the centre, once, when a fifth of it (or of the viewport) first comes into view. */
  readonly reveal = input(true, { transform: booleanAttribute });
  /** Where the edge fade reaches transparent, in % of the distance to the corners. Lines are full strength up to 30% of it. */
  readonly fade = input(70, { transform: (v: unknown) => numberAttribute(v, 70) });
  /** Line colour. Leave it unset to follow the theme through `--ui-grid-background-line`. */
  readonly color = input<string | null>(null);

  protected readonly step = computed(() => STEP[this.direction()] ?? STEP.diagonal);
  /** `idle` until the first render (so server HTML shows a plain grid), `wait` until in view, then `shown`. */
  protected readonly phase = signal<'idle' | 'wait' | 'shown'>('idle');
  private readonly seen = signal(true);
  /** Reduced motion, or --ui-motion-scale: 0: no drift and no reveal. */
  protected readonly calm = signal(false);
  private readonly visible = signal(true);
  /** On screen in a visible tab: the drift only runs then. */
  protected readonly awake = computed(() => this.seen() && this.visible());

  private readonly doc = inject(DOCUMENT);
  private readonly win = this.doc.defaultView;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  constructor() {
    let io: IntersectionObserver | undefined;
    const onVisibility = () => this.visible.set(this.doc.visibilityState !== 'hidden');
    const motion = this.win?.matchMedia?.('(prefers-reduced-motion: reduce)');
    const onMotion = () => {
      const scale = parseFloat(this.win?.getComputedStyle(this.host).getPropertyValue('--ui-motion-scale') ?? '');
      this.calm.set(!!motion?.matches || scale === 0);
      if (this.calm()) this.phase.set('idle');
    };
    afterNextRender(() => {
      onVisibility();
      this.doc.addEventListener('visibilitychange', onVisibility);
      onMotion();
      motion?.addEventListener?.('change', onMotion);
      const Observer = this.win?.IntersectionObserver;
      if (this.reveal() && !this.calm() && Observer) this.phase.set('wait');
      if (!Observer) return;
      io = new Observer(
        (entries) => {
          const e = entries[entries.length - 1];
          this.seen.set(e.isIntersecting);
          if (this.phase() !== 'wait' || !e.isIntersecting) return;
          const view = e.rootBounds?.height ?? this.win?.innerHeight ?? 0;
          if (e.intersectionRatio >= 0.199 || (view > 0 && e.intersectionRect.height >= 0.2 * view)) this.phase.set('shown');
        },
        { threshold: [0, ...Array.from({ length: 10 }, (_, i) => 0.2 / 2 ** i)] },
      );
      io.observe(this.host);
    });

    inject(DestroyRef).onDestroy(() => {
      io?.disconnect();
      this.doc.removeEventListener('visibilitychange', onVisibility);
      motion?.removeEventListener?.('change', onMotion);
    });
  }
}
