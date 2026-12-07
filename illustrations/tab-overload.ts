// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Tab Overload, from Ochre (https://ochreui.dev).
 * Needs ochre.css (the --ui-* tokens), which `npx ochreui init` adds once.
 *
 * <ui-tab-overload />
 * A card illustration of three stacked browser windows with softly pulsing placeholder blocks; hovering a
 * window lights it. Screen readers hear one image with `label`. Still under reduced motion.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-tab-overload-bar     title bar (default: the subtle background, a near-black in dark mode)
 *   --ui-tab-overload-panel   page inside each window (default: the surface)
 *   --ui-tab-overload-edge    window and page outlines (default: the hairline)
 *   --ui-tab-overload-dot     grey title-bar dots (default: the text color at 20%)
 *   --ui-tab-overload-block   placeholder blocks (default: the placeholder background)
 *   --ui-tab-overload-pulse   the darker end of the pulse (default: the block a step darker)
 */
import { Component, DOCUMENT, DestroyRef, ElementRef, afterNextRender, computed, inject, input, signal } from '@angular/core';

const WINDOWS = [
  [30, 68],
  [125, 56],
  [220, 44],
] as const;

const BLOCKS = [
  [12, 36, 30, 30, 4],
  [52, 38, 100, 6, 2],
  [52, 46, 100, 6, 2],
  [52, 54, 35, 6, 2],
  [12, 72, 140, 6, 2],
  [12, 80, 140, 6, 2],
  [12, 88, 55, 6, 2],
] as const;

let nextId = 0;

@Component({
  selector: 'ui-tab-overload',
  host: {
    '[attr.role]': "label() ? 'img' : null",
    '[attr.aria-label]': 'label() || null',
    '[attr.aria-hidden]': "label() ? null : 'true'",
    '[attr.data-run]': "ready() && !still() ? '' : null",
    '[style.--_p]': "awake() ? null : 'paused'",
  },
  template: `
    <div class="c" style="position: relative">
      @for (w of windows; track $index) {
        <svg viewBox="0 0 360 240" width="560" aria-hidden="true" focusable="false" [style]="$first ? null : top">
          @if ($first) {
            <defs>
              <filter [attr.id]="id + 'b'" filterUnits="userSpaceOnUse" x="-80" y="-80" width="360" height="360">
                <feGaussianBlur stdDeviation="12" />
              </filter>
              <filter [attr.id]="id + 'x'" filterUnits="userSpaceOnUse" x="-80" y="-80" width="360" height="360">
                <feGaussianBlur stdDeviation="12" /><feComponentTransfer><feFuncA type="linear" slope="4" /></feComponentTransfer>
              </filter>
              <mask [attr.id]="id + 'm'" maskUnits="userSpaceOnUse" x="-4" y="-4" width="388" height="308">
                <rect width="380" height="300" rx="6" fill="none" stroke="#fff" stroke-width="0.9" />
              </mask>
              <linearGradient [attr.id]="id + 'h'" gradientUnits="userSpaceOnUse" x1="-20" y1="0" x2="160" y2="0">
                <stop class="pk" offset="0.05" /><stop class="li" offset="0.3" /><stop class="pw" offset="1" />
              </linearGradient>
              <linearGradient [attr.id]="id + 'v'" x1="0" y1="0" x2="0" y2="1">
                <stop class="pk" offset="0" /><stop class="co" offset="0.4" /><stop class="co" offset="0.7" /><stop class="s0" offset="1" />
              </linearGradient>
            </defs>
          }
          <g [attr.class]="'w w' + $index" [attr.transform]="'translate(' + w[0] + ' ' + w[1] + ')'">
            <g class="lt gl" [attr.filter]="ref('b')">
              <ellipse cx="70" cy="8" rx="90" ry="14" [attr.fill]="ref('h')" />
              <ellipse cx="8" cy="96" rx="14" ry="90" [attr.fill]="ref('v')" />
            </g>
            <rect class="fr" width="380" height="300" rx="6" />
            <g class="lt gl" [attr.mask]="ref('m')">
              <g [attr.filter]="ref('x')">
                <ellipse cx="70" cy="8" rx="90" ry="14" [attr.fill]="ref('h')" />
                <ellipse cx="8" cy="96" rx="14" ry="90" [attr.fill]="ref('v')" />
              </g>
            </g>
            <rect class="lt hl" width="380" height="300" rx="6" />
            <circle class="dt" cx="14" cy="14" r="3" /><circle class="dt" cx="24" cy="14" r="3" /><circle class="dt" cx="34" cy="14" r="3" />
            <rect class="pn" x="4" y="24" width="372" height="272" rx="5" />
            <g class="ph">
              @for (b of blocks; track $index) {
                <rect [attr.x]="b[0]" [attr.y]="b[1]" [attr.width]="b[2]" [attr.height]="b[3]" [attr.rx]="b[4]" />
              }
            </g>
          </g>
        </svg>
        <div [attr.class]="'p h' + $index" [style]="top + '; opacity: 0; --_on: var(--_' + $index + ')'">
          <svg viewBox="0 0 360 240" width="560" aria-hidden="true" focusable="false" [style]="top">
            <g [attr.transform]="'translate(' + w[0] + ' ' + w[1] + ')'">
              <g style="fill: var(--_pn)">
                @for (b of blocks; track $index) {
                  <rect [attr.x]="b[0]" [attr.y]="b[1]" [attr.width]="b[2]" [attr.height]="b[3]" [attr.rx]="b[4]" />
                }
              </g>
              <g class="ph" style="fill: var(--_hi)">
                @for (b of blocks; track $index) {
                  <rect [attr.x]="b[0]" [attr.y]="b[1]" [attr.width]="b[2]" [attr.height]="b[3]" [attr.rx]="b[4]" />
                }
              </g>
            </g>
          </svg>
        </div>
      }
      <svg viewBox="0 0 360 240" width="560" aria-hidden="true" focusable="false" [style]="top">
        @for (w of windows; track $index) {
          <g [attr.class]="'d d' + $index" [attr.transform]="'translate(' + w[0] + ' ' + w[1] + ')'">
            <circle class="c1" cx="14" cy="14" r="3" /><circle class="c2" cx="24" cy="14" r="3" /><circle class="c3" cx="34" cy="14" r="3" />
          </g>
        }
      </svg>
    </div>
  `,
  styles: `
    @layer ui {
      :host { display: block; position: relative; overflow: hidden; inline-size: min(560px, 100%); aspect-ratio: 3 / 2; }
    }
    :host {
      --_m: var(--ui-motion-scale, 1);
      --_bar: var(--ui-tab-overload-bar, light-dark(color-mix(in srgb, var(--ui-bg-subtle) 85%, var(--ui-bg-surface)), color-mix(in srgb, var(--ui-bg-surface) 70%, var(--ui-gray-1050))));
      --_pn: var(--ui-tab-overload-panel, var(--ui-bg-surface));
      --_eg: var(--ui-tab-overload-edge, var(--ui-hairline));
      --_blk: var(--ui-tab-overload-block, var(--ui-bg-placeholder));
      --_hi: var(--ui-tab-overload-pulse, color-mix(in srgb, var(--_blk), var(--ui-text) 6%));
      --_co: color-mix(in srgb, color-mix(in srgb, var(--ui-orange-dark) 45%, var(--ui-red-dark)) 65%, var(--ui-gray-0));
      --_pk: color-mix(in srgb, var(--ui-pink-dark) 60%, var(--ui-purple-dark));
      --_li: color-mix(in srgb, var(--ui-purple-dark) 70%, var(--ui-gray-0));
      --_pw: color-mix(in srgb, color-mix(in srgb, var(--ui-indigo-dark), var(--ui-blue-dark)) 70%, var(--ui-gray-0));
      box-sizing: border-box;
      mask: linear-gradient(to right, #000 70%, transparent), linear-gradient(#000 70%, transparent);
      mask-composite: intersect;
      user-select: none;
      -webkit-user-select: none;
    }
    svg { display: block; inline-size: 100%; block-size: auto; pointer-events: none; }
    .w { pointer-events: auto; }
    .c { --_0: 0; --_1: 0; --_2: 1; }
    .w0, .d0 { --_on: var(--_0); }
    .w1, .d1 { --_on: var(--_1); }
    .w2, .d2 { --_on: var(--_2); }
    @media (hover: hover) {
      .c:has(.w:hover) { --_2: 0; }
      .c:has(.w0:hover) { --_0: 1; }
      .c:has(.w1:hover) { --_1: 1; }
      .c:has(.w2:hover) { --_2: 1; }
    }
    .lt, .d, .ph { transition: opacity var(--ui-duration-4) ease; }
    .lt, .d { opacity: var(--_on); pointer-events: none; }
    .ph { opacity: calc(0.2 + 0.8 * var(--_on)); fill: color-mix(in srgb, var(--_blk) 90%, var(--_pn)); }
    .fr { fill: var(--_bar); stroke: var(--_eg); stroke-width: 0.7; }
    .pn { fill: var(--_pn); stroke: var(--_eg); stroke-width: 0.7; }
    .hl { display: none; }
    .dt { fill: var(--ui-tab-overload-dot, color-mix(in srgb, var(--ui-text) 20%, transparent)); }
    .c1 { fill: oklch(from var(--ui-red-dark) calc(l - 0.03) calc(c + 0.03) 29); }
    .c2 { fill: var(--_co); }
    .c3 { fill: var(--_pw); }
    .s0 { stop-color: transparent; }
    .pk { stop-color: light-dark(color-mix(in srgb, var(--_pk) 25%, transparent), color-mix(in srgb, var(--_pk) 35%, transparent)); }
    .li { stop-color: light-dark(color-mix(in srgb, var(--_li) 25%, transparent), color-mix(in srgb, var(--_li) 35%, transparent)); }
    .pw { stop-color: light-dark(color-mix(in srgb, var(--_pw) 25%, transparent), color-mix(in srgb, var(--_pw) 35%, transparent)); }
    .co { stop-color: light-dark(color-mix(in srgb, var(--_co) 35%, transparent), color-mix(in srgb, var(--_co) 45%, transparent)); }
    :host([data-run]) .p { animation: ui-to-p calc(2400ms * var(--_m)) ease-in-out infinite var(--_p, running); }
    @keyframes ui-to-p { 50% { opacity: 1; } }
    @media (forced-colors: active) {
      .fr, .pn { fill: Canvas; stroke: CanvasText; }
      .hl { display: inline; fill: none; stroke: Highlight; stroke-width: 1.4; }
      .ph, .dt { fill: GrayText; animation: none !important; }
      .d circle { fill: Highlight; }
      .gl, .p { display: none; }
    }
  `,
})
export class UiTabOverload {
  /** What screen readers hear for the whole picture. Leave it empty to hide the picture from them. */
  readonly label = input('Three overlapping browser windows filled with placeholder blocks');

  protected readonly windows = WINDOWS;
  protected readonly blocks = BLOCKS;
  protected readonly id = `ui-to-${nextId++}-`;
  protected readonly top = 'position: absolute; inset: 0 auto auto 0; inline-size: 100%';

  private readonly doc = inject(DOCUMENT);
  private readonly win = this.doc.defaultView;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly ready = signal(false);
  private readonly seen = signal(false);
  private readonly shown = signal(true);
  protected readonly still = signal(false);
  /** On screen in a visible tab: the pulse only plays then, and carries on from the same pose when it comes back. */
  protected readonly awake = computed(() => this.seen() && this.shown());

  constructor() {
    let io: IntersectionObserver | undefined;
    const mq = this.win?.matchMedia?.('(prefers-reduced-motion: reduce)');
    const onMotion = () =>
      this.still.set(!!mq?.matches || parseFloat(this.win?.getComputedStyle(this.host).getPropertyValue('--ui-motion-scale') ?? '') === 0);
    const onVisibility = () => {
      onMotion();
      this.shown.set(this.doc.visibilityState !== 'hidden');
    };

    afterNextRender(() => {
      onVisibility();
      this.doc.addEventListener('visibilitychange', onVisibility);
      mq?.addEventListener?.('change', onMotion);
      const IO = this.win?.IntersectionObserver;
      if (IO) {
        io = new IO(
          (entries) => {
            onMotion();
            this.seen.set(entries[entries.length - 1].isIntersecting);
          },
          { threshold: [0] },
        );
        io.observe(this.host);
      } else {
        this.seen.set(true);
      }
      this.ready.set(true);
    });

    inject(DestroyRef).onDestroy(() => {
      io?.disconnect();
      this.doc.removeEventListener('visibilitychange', onVisibility);
      mq?.removeEventListener?.('change', onMotion);
    });
  }

  protected ref(k: string) {
    return `url(#${this.id}${k})`;
  }
}
