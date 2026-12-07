// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Thinking Loader, from Ochre (https://ochreui.dev).
 * Needs ochre.css (the --ui-* tokens and the ui-draw keyframes), which `npx ochreui init` adds once.
 *
 * <ui-thinking-loader [phases]="['Thinking', 'Searching the web', 'Writing response']" [done]="streaming()" />
 * A "model is working" chip: fading rays and a shimmering label that rolls through the phases, then a check
 * and "Thought for 4s". Drive it with [phase] or let it step every `interval` ms.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-thinking-loader-bg       chip fill (default: the surface; the canvas in dark mode)
 *   --ui-thinking-loader-shadow   chip edge (default: a hairline ring and a soft drop)
 *   --ui-thinking-loader-radius   corners (default 8px; Classic a full pill)
 *   --ui-thinking-loader-ray      rays and check (default: blue; Classic the text colour)
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  isDevMode,
  linkedSignal,
  numberAttribute,
  signal,
  untracked,
  viewChild,
} from '@angular/core';

export type ThinkingLoaderSize = 'sm' | 'md';
export type ThinkingLoaderVariant = 'pill' | 'plain';

export interface ThinkingLoaderLabels {
  /** Used when `phases` is left out or empty. */
  phases: readonly string[];
  /** Used when `doneLabel` is left out; gets the whole seconds since the loader started. */
  done: (seconds: number) => string;
}

const LABELS: ThinkingLoaderLabels = {
  phases: ['Thinking', 'Searching the web', 'Reading sources', 'Writing response'],
  done: (s) => `Thought for ${s}s`,
};

interface Slot {
  key: number;
  text: string;
  out: boolean;
  enter: boolean;
}

@Component({
  selector: 'ui-thinking-loader',
  host: {
    role: 'status',
    'aria-live': 'polite',
    '[attr.data-size]': 'size()',
    '[attr.data-variant]': 'variant()',
    '[attr.data-done]': 'done() || null',
    '[style.--_p]': "awake() ? null : 'paused'",
  },
  template: `
    <span aria-hidden="true" style="position: relative; flex: none; inline-size: var(--_i); block-size: var(--_i)">
      <span class="r"
        style="position: absolute; inset: 0; stroke: var(--_ray); stroke-width: calc(1.1 + 0.5 * var(--_t)); transition: opacity calc(240ms * var(--_m)) var(--_e), scale calc(420ms * var(--_m)) cubic-bezier(0.3, -1.2, 0.4, 1)">
        @for (i of rays; track i) {
          <span class="ray" style="position: absolute; inset: 0" [style.animation-delay.ms]="(i - 8) * 100" [style.animation]="calm() ? 'none' : null" [style.opacity]="calm() ? 0.6 : null"
            ><svg viewBox="0 0 16 16" fill="none" stroke-linecap="round" style="position: absolute; inset: 0; overflow: visible"><line x1="8" y1="1.8" x2="8" y2="4.8" [attr.transform]="'rotate(' + i * 45 + ' 8 8)'" /></svg
          ></span>
        }
      </span>
      <svg class="c" viewBox="0 0 16 16" fill="none" stroke-linecap="round" stroke-linejoin="round"
        style="position: absolute; inset: 0; overflow: visible; stroke: var(--_ray); stroke-width: calc(1.2 + 0.6 * var(--_t)); transition: opacity calc(240ms * var(--_m)) var(--_e), scale calc(420ms * var(--_m)) var(--_e)">
        <path pathLength="1" stroke-dasharray="1" d="M3 8.5l3.5 3.5 7-7.5" />
      </svg>
    </span>
    <span #box class="l" style="position: relative; block-size: var(--_lh); overflow: hidden">
      @for (s of slots(); track s.key) {
        <span dir="auto" style="display: block; inline-size: max-content; white-space: nowrap" [class.in]="s.enter" [class.out]="s.out"
          [attr.aria-hidden]="s.out || null" (animationend)="s.out && drop(s.key)" (animationcancel)="s.out && cancelled($event, s.key)"><span [class.on]="!s.out && !done() && !calm()">{{ s.text }}</span></span>
      }
    </span>
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_m: var(--ui-motion-scale);
      --_e: var(--ui-ease-out);
      --_i: calc(16px - 1px * var(--_t));
      --_lh: calc(var(--ui-leading-base) - 1.8px * var(--_t));
      --_r: var(--ui-hairline);
      --_ray: var(--ui-thinking-loader-ray, color-mix(in srgb, var(--ui-text) calc(100% * var(--_t)), var(--ui-hue-blue)));
      --_g: color-mix(in srgb, var(--ui-gray-1000) 6%, transparent);
      --_d: calc(460ms * var(--_m));
      display: inline-flex;
      align-items: center;
      vertical-align: middle;
      box-sizing: border-box;
      gap: calc(var(--ui-space-1-5) + 2px * var(--_t));
      block-size: calc(var(--ui-space-8) + 2px * var(--_t));
      padding: 0 calc(var(--ui-space-2-5) + 5px * var(--_t)) 0 calc(var(--ui-space-2) + 4px * var(--_t));
      border-radius: var(--ui-thinking-loader-radius, calc(var(--ui-radius-md) + var(--ui-radius-full) * var(--_t)));
      background: var(--ui-thinking-loader-bg, light-dark(var(--ui-bg-surface), var(--ui-bg-canvas)));
      box-shadow: var(--ui-thinking-loader-shadow, 0 0 0 calc(0.5px - 0.5px * var(--_t)) var(--_r), inset 0 0 0 calc(1px * var(--_t)) var(--_r),
        0 calc(1px - 1px * var(--_t)) 1px -1px var(--_g), 0 1px 2px var(--_g));
      color: var(--ui-text-muted);
      font: calc(var(--ui-weight-medium) - 50 * var(--_t)) calc(var(--ui-text-base) + 1px * var(--_t)) / var(--_lh) var(--ui-font-sans);
      letter-spacing: calc(-0.003em - 0.003em * var(--_t));
    }
    :host([data-size='sm']) {
      --_i: calc(14px - 1px * var(--_t));
      --_lh: calc(var(--ui-leading-sm) - 1.1px * var(--_t));
      gap: calc(5px + 2px * var(--_t));
      block-size: calc(var(--ui-space-6) + 2px + 2px * var(--_t));
      padding: 0 calc(var(--ui-space-2) + 4px * var(--_t)) 0 calc(var(--ui-space-1-5) + 3px * var(--_t));
      font-size: calc(var(--ui-text-sm) + 1px * var(--_t));
    }
    :host([data-variant='plain']) { block-size: auto; padding: 0; background: none; box-shadow: none; outline: 0; }
    .ray { animation: r 800ms linear infinite var(--_p, running); }
    .c { opacity: 0; scale: 0.6; }
    :host([data-done]) { --_p: paused; }
    :host([data-done]) .r { opacity: 0; scale: 0.85; }
    :host([data-done]) .c { opacity: 1; scale: 1; }
    :host([data-done]) path { animation: ui-draw calc(360ms * var(--_m)) calc(120ms * var(--_m)) var(--_e) both; }
    .l { transition: inline-size var(--_d) var(--_e); }
    :host([data-done]) .l { color: var(--ui-text); }
    .on {
      background: linear-gradient(90deg, var(--ui-text-muted) 39%, light-dark(color-mix(in srgb, var(--ui-text-muted) 35%, var(--ui-bg-surface)), var(--ui-text)) 46% 54%, var(--ui-text-muted) 61%) 0 0 / 300% 100%;
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
      animation: s calc(1600ms + 200ms * var(--_t)) linear infinite var(--_p, running);
    }
    .on:dir(rtl) { animation-direction: reverse; }
    .in { animation: i var(--_d) var(--_e) both; }
    .out { position: absolute; animation: o calc(320ms * var(--_m)) var(--_e) both; }
    @keyframes r { from { opacity: 1; } to { opacity: 0.2; } }
    @keyframes s { from { background-position: 100% 0; } to { background-position: 0 0; } }
    @keyframes i { from { opacity: 0; translate: 0 calc(var(--_lh) * 0.7); filter: blur(4px); } 60% { filter: none; } }
    @keyframes o { to { opacity: 0; translate: 0 calc(var(--_lh) * -0.7); filter: blur(4px); } }
    @media (prefers-reduced-motion: reduce) {
      .ray { animation: none; opacity: 0.6; }
      .on { animation: none; background: none; color: inherit; }
    }
    @media (forced-colors: active) {
      :host { --_ray: CanvasText; outline: 1px solid transparent; outline-offset: -1px; }
      .on { animation: none; background: none; color: CanvasText; }
    }
  `,
})
export class UiThinkingLoader {
  /** Labels to walk through, in order: two to four words each. Defaults to the `labels` phases. */
  readonly phases = input<readonly string[]>();
  /** Milliseconds per phase while `phase` is not set. The timer waits while the loader is off-screen or in a hidden tab. */
  readonly interval = input(2200, { transform: numberAttribute });
  /** Shows this index of `phases` and stops the timer. Set it back to undefined to let the timer go on from there. */
  readonly phase = input<number | undefined>();
  /** Starts over after the last phase instead of holding it. */
  readonly loop = input(false, { transform: booleanAttribute });
  /** Swaps the rays for a check and the label for `doneLabel`. Setting it back to false starts over, from `phase` when it is set. */
  readonly done = input(false, { transform: booleanAttribute });
  /** The label once done. A function gets the whole seconds since the loader started (or restarted). */
  readonly doneLabel = input<string | ((seconds: number) => string)>();
  /** 32px tall with a 13px label, or 26px with 12px for `sm`. Classic: 34 or 28px. */
  readonly size = input<ThinkingLoaderSize>('md');
  /** A chip with a hairline edge, or just the rays and the label, for inside a message. */
  readonly variant = input<ThinkingLoaderVariant>('pill');
  /** The default phases and done text, for translation. */
  readonly labels = input<Partial<ThinkingLoaderLabels>>({});

  protected readonly rays = [0, 1, 2, 3, 4, 5, 6, 7];
  protected readonly slots = signal<Slot[]>([]);

  private readonly t = computed(() => ({ ...LABELS, ...this.labels() }));
  private readonly list = computed(() => (this.phases()?.length ? this.phases()! : this.t().phases));
  private readonly index = linkedSignal<number | undefined, number>({
    source: this.phase,
    computation: (p, prev) => p ?? prev?.value ?? 0,
  });
  private readonly at = computed(() => Math.min(Math.max(Math.trunc(this.index()), 0), this.list().length - 1));
  private readonly live = signal(false);
  private readonly seen = signal(true);
  private readonly shown = signal(true);
  /** On screen in a visible tab: the rays, the shimmer and the phase timer only run then. */
  protected readonly awake = computed(() => this.seen() && this.shown());
  /** Reduced motion, or --ui-motion-scale: 0: the rays hold still and the label does not shimmer or roll. */
  protected readonly calm = signal(false);
  private readonly box = viewChild.required<ElementRef<HTMLElement>>('box');
  private readonly doc = inject(DOCUMENT);
  private readonly win = this.doc.defaultView;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly motion = this.win?.matchMedia?.('(prefers-reduced-motion: reduce)');
  private started = Date.now();
  private wasDone = false;
  private took = 0;
  private key = 0;
  private width = 0;
  private dropTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    effect(() => {
      const done = this.done();
      if (done !== this.wasDone) {
        this.wasDone = done;
        if (done) this.took = Math.round((Date.now() - this.started) / 1000);
        else {
          this.started = Date.now();
          untracked(() => this.phase() === undefined && this.index.set(0));
        }
      }
      const label = this.doneLabel() ?? this.t().done;
      const text = done
        ? typeof label === 'function' ? label(this.took) : label
        : this.list()[this.at()];
      untracked(() => this.show(text));
    });

    effect((onCleanup) => {
      if (!this.live() || !this.awake() || this.done() || this.phase() !== undefined) return;
      const i = this.at();
      const n = this.list().length;
      if (i >= n - 1 && !this.loop()) return;
      const timer = setTimeout(() => this.index.set((i + 1) % n), this.interval());
      onCleanup(() => clearTimeout(timer));
    });

    let seen: Element | null = null;
    let ro: ResizeObserver | undefined;
    afterRenderEffect(() => {
      this.slots();
      const el = this.box().nativeElement.querySelector(':scope > :not(.out)');
      if (el === seen || !this.win?.ResizeObserver) return;
      ro ??= new this.win.ResizeObserver(() => this.measure());
      if (seen) ro.unobserve(seen);
      if (el) ro.observe(el);
      seen = el;
    });

    let io: IntersectionObserver | undefined;
    const onVisibility = () => this.shown.set(this.doc.visibilityState !== 'hidden');
    const onMotion = () => this.calm.set(this.still());
    afterNextRender(() => {
      this.live.set(true);
      onVisibility();
      onMotion();
      this.doc.addEventListener('visibilitychange', onVisibility);
      this.motion?.addEventListener?.('change', onMotion);
      if (this.win?.IntersectionObserver) {
        io = new this.win.IntersectionObserver((entries) => this.seen.set(entries[entries.length - 1].isIntersecting));
        io.observe(this.host);
      }
      if (isDevMode() && !this.box().nativeElement.textContent?.trim()) {
        console.warn('ui-thinking-loader: every phase is empty, so screen readers hear nothing. Give it phases with words.', this.box().nativeElement);
      }
    });

    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.dropTimer);
      ro?.disconnect();
      io?.disconnect();
      this.doc.removeEventListener('visibilitychange', onVisibility);
      this.motion?.removeEventListener?.('change', onMotion);
    });
  }

  protected drop(key: number): void {
    this.slots.update((s) => s.filter((x) => x.key !== key));
  }

  protected cancelled(e: AnimationEvent, key: number): void {
    const el = e.currentTarget as Element;
    if (e.target === el && !el.getAnimations?.().some((a) => 'animationName' in a)) this.drop(key);
  }

  private show(text: string): void {
    const cur = this.slots().find((s) => !s.out);
    if (cur?.text === text) return;
    const next: Slot = { key: ++this.key, text, out: false, enter: !!cur };
    const still = !cur || !this.motion || this.still();
    this.slots.set(still ? [next] : [{ ...cur, out: true }, next]);
    clearTimeout(this.dropTimer);
    if (!still) this.dropTimer = setTimeout(() => this.drop(cur.key), 400);
  }

  private still(): boolean {
    return !!this.motion?.matches || parseFloat(this.win?.getComputedStyle(this.host).getPropertyValue('--ui-motion-scale') ?? '') === 0;
  }

  private measure(): void {
    const box = this.box().nativeElement;
    const el = box.querySelector<HTMLElement>(':scope > :not(.out)');
    const w = el ? Math.ceil(parseFloat(this.win?.getComputedStyle(el).width ?? '') || el.offsetWidth) : 0;
    if (!w || w === this.width) return;
    box.style.transition = this.width ? '' : 'none';
    box.style.inlineSize = `${w}px`;
    this.width = w;
  }
}
