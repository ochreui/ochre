// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Logo Cluster, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens), which `npx ochreui init` adds once.
 *
 * <ui-logo-cluster [logos]="logos" label="Our app with the tools it connects to">
 *   <img uiLogoClusterMark src="/mark.svg" alt="" />
 * </ui-logo-cluster>
 * A large disc with your mark in the middle and seven smaller logo discs in a loose ring around it.
 * When about a third of it is in view the centre pops in and the logos bounce out of it one after another;
 * then the ring turns slowly clockwise while every logo stays upright. Hovering a logo grows it.
 * The turn pauses while it is off-screen or in a hidden tab and carries on from the same angle.
 * With reduced motion (or --ui-motion-scale: 0) everything is in place at once and nothing turns.
 * It looks the same in Clean and Classic, so it has no Classic rules.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-logo-cluster-face          disc face (default: the raised surface)
 *   --ui-logo-cluster-shadow        disc shadow, hairline ring included
 *   --ui-logo-cluster-shadow-hover  shadow of a hovered logo disc
 *   --ui-logo-cluster-ink           logos without a colour, and the default centre mark (default: the text colour)
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  Directive,
  ElementRef,
  PLATFORM_ID,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

/** One logo: a filled path drawn in a 24 × 24 box. Without `color` it follows the ink colour. */
export interface LogoClusterLogo {
  name: string;
  path: string;
  color?: string;
  darkColor?: string;
}

const ring = (r: number, cw: boolean) => {
  const s = cw ? 1 : 0;
  return `M12 ${12 - r}a${r} ${r} 0 1 ${s} 0 ${2 * r}a${r} ${r} 0 1 ${s} 0-${2 * r}Z`;
};
const tile = 'M6 2h12a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4Z';

/** Seven invented sample marks, each at least 3:1 against the disc in light and dark mode. */
export const LOGO_CLUSTER_LOGOS: readonly LogoClusterLogo[] = [
  { name: 'Tessaly', path: tile + 'M6.5 6.5v4.5H11V6.5ZM13 6.5V11h4.5V6.5ZM6.5 13v4.5H11V13ZM13 13v4.5h4.5V13Z' },
  { name: 'Fennick', path: 'M21.5 2.5C10.5 2 3 8 3.6 19.3L2 20.9 3.1 22l1.6-1.6C16 21 22 13.5 21.5 2.5Z', color: 'var(--ui-hue-green)' },
  { name: 'Glimra', path: 'M12 1.5c.9 5.9 4.6 9.6 10.5 10.5-5.9.9-9.6 4.6-10.5 10.5-.9-5.9-4.6-9.6-10.5-10.5C7.4 11.1 11.1 7.4 12 1.5Z', color: 'var(--ui-accent)' },
  { name: 'Ploma', path: tile + 'M10.25 6.5V10.25H6.5v3.5h3.75v3.75h3.5v-3.75h3.75v-3.5h-3.75V6.5Z', color: 'var(--ui-hue-blue)' },
  { name: 'Orbitra', path: ring(10.5, true) + ring(7, false) + ring(3.2, true), color: 'var(--ui-hue-purple)' },
  { name: 'Kestro', path: 'M12 2.5 22.5 21h-21Z' },
  { name: 'Hexon', path: 'M12 1.5 21.5 6.75v10.5L12 22.5 2.5 17.25V6.75ZM12 5.7 6.3 8.85v6.3L12 18.3l5.7-3.15v-6.3Z', color: 'color-mix(in srgb, var(--ui-hue-orange), var(--ui-hue-red))' },
];

/** Put it on your own centre mark (an `<img>` or an `<svg>`) to size it to the centre disc. */
@Directive({
  selector: '[uiLogoClusterMark]',
  host: { style: 'display: block; inline-size: 34%; block-size: auto; max-block-size: 60%; object-fit: contain' },
})
export class UiLogoClusterMark {}

/** Centre of each logo disc from the middle, and its width, in % of the cluster width. Clockwise from the top. */
const SLOTS = [
  [-9.06, -30.31, 17.5],
  [25.63, -20.94, 15],
  [30, -4.38, 22.5],
  [16.56, 26.88, 18.75],
  [-19.69, 21.88, 13.125],
  [-27.5, 20, 6.25],
  [-29.06, -0.31, 22.5],
];

@Component({
  selector: 'ui-logo-cluster',
  host: {
    '[attr.role]': "label() ? 'img' : null",
    '[attr.aria-label]': 'label() || null',
    '[attr.aria-hidden]': "label() ? null : 'true'",
    '[attr.data-armed]': "armed ? '' : null",
    '[attr.data-shown]': "shown() ? '' : null",
    '[style.--_p]': "awake() ? null : 'paused'",
  },
  template: `
    <div class="q">
      <div class="ring" aria-hidden="true">
        @for (b of bubbles(); track $index) {
          <span class="slot" [style.--x]="b.x" [style.--y]="b.y" [style.--s]="b.s" [style.--i]="$index">
            <span class="disc" [style.--c]="b.logo?.color" [style.--cd]="b.logo?.darkColor">
              @if (b.logo) {
                <svg viewBox="0 0 24 24" focusable="false"><path [attr.d]="b.logo.path" /></svg>
              }
            </span>
          </span>
        }
      </div>
      <span class="ctr" aria-hidden="true">
        <ng-content select="[uiLogoClusterMark]">
          <svg class="mark" viewBox="0 0 40 30" focusable="false">
            <rect y="12" width="18" height="18" rx="3" />
            <circle cx="29" cy="11" r="11" />
            <circle cx="36.5" cy="26.5" r="3.5" />
          </svg>
        </ng-content>
      </span>
    </div>
  `,
  styles: `
    @layer ui {
      :host { position: relative; display: block; inline-size: min(380px, 100%); aspect-ratio: 1; }
    }
    :host {
      --_f: var(--ui-logo-cluster-face, var(--ui-bg-overlay));
      --_ink: var(--ui-logo-cluster-ink, var(--ui-text));
      --_d: color-mix(in srgb, var(--ui-bg-scrim) 40%, transparent);
      --_m: min(var(--ui-motion-scale, 1) * 1000, 1);
      --_e: cubic-bezier(0.32, 1.3, 0.36, 1.12);
      box-sizing: border-box;
    }
    :host::before { content: 'x x x x x x x x' / ''; display: block; block-size: 0; overflow: hidden; font-size: 0; word-spacing: calc(380px / 7); }
    .q, .ring { position: absolute; inset: 0; }
    .q { container-type: inline-size; }
    .slot, .ctr {
      position: absolute;
      inset: 0;
      box-sizing: border-box;
      margin: auto;
      aspect-ratio: 1;
    }
    .slot {
      inline-size: calc(var(--s) * 1cqi);
      block-size: calc(var(--s) * 1cqi);
      translate: calc(var(--x) * 1cqi) calc(var(--y) * 1cqi);
    }
    .disc, .ctr {
      display: grid;
      place-items: center;
      box-sizing: border-box;
      border-radius: 50%;
      background: var(--_f);
      box-shadow: var(--ui-logo-cluster-shadow, var(--ui-shadow-sm), 0 8px 20px -8px var(--_d));
    }
    .disc {
      block-size: 100%;
      transition-property: scale, box-shadow;
      transition-duration: calc(260ms * var(--ui-motion-scale, 1));
      transition-timing-function: var(--_e);
    }
    .ctr { z-index: 1; inline-size: 41.25cqi; block-size: 41.25cqi; }
    svg { display: block; inline-size: 50%; block-size: auto; overflow: visible; fill: currentColor; }
    .disc svg { color: light-dark(var(--c, var(--_ink)), var(--cd, var(--c, var(--_ink)))); }
    .mark { inline-size: 34%; color: var(--_ink); }
    :host([data-armed]:not([data-shown])) :is(.slot, .ctr) { opacity: calc(1 - var(--_m)); }
    :host([data-shown]) .slot {
      animation: ui-lc-out calc(520ms * var(--ui-motion-scale, 1)) var(--_e) calc((180ms + var(--i) * 45ms) * var(--ui-motion-scale, 1)) both;
    }
    :host([data-shown]) .ctr { animation: ui-lc-pop calc(420ms * var(--ui-motion-scale, 1)) var(--_e) both; }
    :host([data-shown]) :is(.ring, .disc) {
      animation: ui-lc-spin calc(48s * var(--ui-motion-scale, 1)) linear calc(800ms * var(--ui-motion-scale, 1)) infinite var(--_p, running);
    }
    :host([data-shown]) .disc { animation-direction: reverse; }
    @keyframes ui-lc-out { from { translate: 0 0; scale: 0.3; opacity: 0; } 20% { opacity: 1; } }
    @keyframes ui-lc-pop { from { scale: 0.6; opacity: 0; } 40% { opacity: 1; } }
    @keyframes ui-lc-spin { to { rotate: 1turn; } }
    @media (hover: hover) {
      .disc:hover {
        scale: calc(1 + 0.12 * var(--_m));
        box-shadow: var(--ui-logo-cluster-shadow-hover, var(--ui-shadow-sm), 0 2px 4px -1px var(--_d), 0 14px 28px -10px var(--_d));
      }
    }
    @media (prefers-reduced-motion: reduce) {
      :host { --_m: 0; }
      :host([data-shown]) :is(.slot, .ctr, .ring, .disc) { animation: none; }
      .disc { transition: none; }
    }
    @media (forced-colors: active) {
      :host { --_ink: CanvasText; }
      .disc svg { color: CanvasText; }
      .disc, .ctr { outline: 1px solid CanvasText; outline-offset: -1px; }
    }
  `,
})
export class UiLogoCluster {
  /** The logos, clockwise from the top. Seven are shown; with fewer, the remaining discs stay empty. */
  readonly logos = input<readonly LogoClusterLogo[]>(LOGO_CLUSTER_LOGOS);
  /** What a screen reader announces for the illustration. Empty hides it from assistive tech. */
  readonly label = input('The product mark with sample logos bouncing out around it');

  protected readonly bubbles = computed(() => {
    const logos = this.logos();
    return SLOTS.map(([x, y, s], i) => ({ x, y, s, logo: logos[i] as LogoClusterLogo | undefined }));
  });

  /** In the browser the discs wait, hidden, for the entrance; server-rendered HTML shows the still picture. */
  protected readonly armed = isPlatformBrowser(inject(PLATFORM_ID));
  protected readonly shown = signal(false);
  private readonly seen = signal(true);
  private readonly visible = signal(true);
  /** On screen in a visible tab: the ring only turns then. */
  protected readonly awake = computed(() => this.seen() && this.visible());

  private readonly doc = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  constructor() {
    let io: IntersectionObserver | undefined;
    const onVisibility = () => this.visible.set(this.doc.visibilityState !== 'hidden');
    afterNextRender(() => {
      onVisibility();
      this.doc.addEventListener('visibilitychange', onVisibility);
      const view = this.doc.defaultView;
      if (!view?.IntersectionObserver) {
        this.shown.set(true);
        return;
      }
      const third = 1 / 3;
      const thresholds = [0, ...Array.from({ length: 11 }, (_, k) => third / 2 ** k)];
      io = new view.IntersectionObserver(
        (entries) => {
          const e = entries[entries.length - 1];
          this.seen.set(e.isIntersecting);
          const room = e.rootBounds?.height ?? view.innerHeight;
          if (e.isIntersecting && (e.intersectionRatio >= third - 0.001 || e.intersectionRect.height >= room * third)) {
            this.shown.set(true);
          }
        },
        { threshold: thresholds },
      );
      io.observe(this.host);
    });

    inject(DestroyRef).onDestroy(() => {
      io?.disconnect();
      this.doc.removeEventListener('visibilitychange', onVisibility);
    });
  }
}
