// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Lead Sourcing, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens), which `npx ochreui init` adds once.
 *
 * <ui-lead-sourcing />
 * <ui-lead-sourcing [logos]="[inbox, assistant, finder]" />
 * A small card illustration: an assistant tile in the middle, linked by one thin line to a source app on each
 * side, with four empty tiles fading away around them. Every 3.6s a coloured shine runs along the line from
 * left to right, then the line rests. A soft pink-to-violet glow sits under the centre tile.
 * The shine only runs on screen in a visible tab and starts over when it comes back. Under reduced motion
 * or --ui-motion-scale: 0 the line stays grey and still.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-lead-sourcing-tile     tile face (default: the surface colour)
 *   --ui-lead-sourcing-edge     tile outline (default: a hairline of the text colour)
 *   --ui-lead-sourcing-lip      the deeper band along each tile's bottom edge
 *   --ui-lead-sourcing-line     the resting line
 *   --ui-lead-sourcing-ink      logos without a colour (default: the text colour)
 *   --ui-lead-sourcing-glow-a / -glow-b               glow and centre rim, left to right
 *   --ui-lead-sourcing-shine-tail / -mid / -head      the shine, back to front
 */
import { Component, DOCUMENT, DestroyRef, ElementRef, afterNextRender, computed, inject, input, signal } from '@angular/core';

/** One logo: a filled path drawn in a 24 × 24 box. Without `color` it follows the ink colour. */
export interface LeadSourcingLogo {
  name: string;
  path: string;
  color?: string;
  darkColor?: string;
}

/** Every string the scene speaks. `{left}`, `{center}` and `{right}` are filled with the logo names. */
export interface LeadSourcingLabels {
  scene: string;
  left: string;
  center: string;
  right: string;
}

const LABELS: LeadSourcingLabels = {
  scene: '{center} linked to {left} and {right}, among empty tiles',
  left: 'a mail app',
  center: 'An assistant',
  right: 'a search app',
};

const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m);

interface Tile {
  x: number;
  y: number;
  s: number;
  r: number;
  cx?: number;
  cy?: number;
}

const SIDES: Tile[] = [
  { x: 45, y: 95, s: 50, r: 10 },
  { x: 225, y: 95, s: 50, r: 10 },
];
const CORNERS: Tile[] = [
  { x: 67, y: 27, s: 50, r: 10, cx: 117, cy: 77 },
  { x: 203, y: 27, s: 50, r: 10, cx: 203, cy: 77 },
  { x: 67, y: 163, s: 50, r: 10, cx: 117, cy: 163 },
  { x: 203, y: 163, s: 50, r: 10, cx: 203, cy: 163 },
];
const CENTRE: Tile = { x: 128, y: 88, s: 64, r: 14 };
/** Glyph boxes, left / centre / right, as x, y, size. */
const BOX = [
  [58, 108, 24],
  [146, 106, 28],
  [237, 107, 26],
] as const;

let nextId = 0;

@Component({
  selector: 'ui-lead-sourcing',
  host: {
    '[attr.role]': "name() ? 'img' : null",
    '[attr.aria-label]': 'name() || null',
    '[attr.aria-hidden]': "name() ? null : 'true'",
    '[attr.data-run]': "running() ? '' : null",
  },
  template: `
    <svg viewBox="0 0 320 240" aria-hidden="true" focusable="false">
      <defs>
        <filter [id]="id + 'd'" x="-15%" y="-12%" width="130%" height="140%">
          <feDropShadow class="ds" dx="0" dy="3" stdDeviation="2" />
        </filter>
        <filter [id]="id + 'b'" filterUnits="userSpaceOnUse" x="80" y="100" width="160" height="104">
          <feGaussianBlur stdDeviation="11" />
        </filter>
        <linearGradient [id]="id + 'g'" gradientUnits="userSpaceOnUse" x1="136" x2="184">
          <stop class="ga" offset="0" /><stop class="gb" offset="1" />
        </linearGradient>
        <linearGradient [id]="id + 'r'" gradientUnits="userSpaceOnUse" x1="130" x2="190">
          <stop class="ra" offset=".1" /><stop class="rb" offset=".9" />
        </linearGradient>
        <linearGradient [id]="id + 'f'" gradientUnits="userSpaceOnUse" x1="25" x2="295">
          <stop offset="0" stop-color="#fff" stop-opacity="0" />
          <stop offset=".16" stop-color="#fff" />
          <stop offset=".84" stop-color="#fff" />
          <stop offset="1" stop-color="#fff" stop-opacity="0" />
        </linearGradient>
        <linearGradient [id]="id + 'c'">
          <stop class="s1" offset="0" stop-opacity="0" />
          <stop class="s1" offset=".22" />
          <stop class="s2" offset=".5" />
          <stop class="s3" offset=".78" />
          <stop class="s3" offset="1" stop-opacity="0" />
        </linearGradient>
        <mask [id]="id + 'l'" maskUnits="userSpaceOnUse" x="0" y="110" width="320" height="20">
          <rect x="25" y="119.25" width="270" height="1.5" [attr.fill]="url('f')" />
        </mask>
        @for (t of corners; track $index) {
          <radialGradient [id]="id + 'q' + $index" gradientUnits="userSpaceOnUse" [attr.cx]="t.cx" [attr.cy]="t.cy" r="80">
            <stop offset=".36" stop-color="#fff" />
            <stop offset="1" stop-color="#fff" stop-opacity="0" />
          </radialGradient>
          <mask [id]="id + 'm' + $index" maskUnits="userSpaceOnUse" [attr.x]="t.x - 10" [attr.y]="t.y - 10" width="70" height="74">
            <rect [attr.x]="t.x - 10" [attr.y]="t.y - 10" width="70" height="74" [attr.fill]="url('q' + $index)" />
          </mask>
        }
        <linearGradient [id]="id + 'e'" gradientUnits="userSpaceOnUse" x1="0" x2="24">
          <stop offset="0" style="stop-color: var(--ui-hue-pink)" />
          <stop offset=".3" style="stop-color: var(--ui-hue-orange)" />
          <stop offset=".55" style="stop-color: var(--ui-hue-amber)" />
          <stop offset=".78" style="stop-color: var(--ui-hue-green)" />
          <stop offset="1" style="stop-color: var(--ui-hue-blue)" />
        </linearGradient>
      </defs>

      <ellipse class="gw" cx="160" cy="152" rx="22" ry="8" [attr.fill]="url('g')" [attr.filter]="url('b')" />
      <rect class="ln" x="25" y="119.25" width="270" height="1.5" [attr.mask]="url('l')" />
      <g [attr.mask]="url('l')"><rect class="sh" x="-30" y="119.25" width="60" height="1.5" [attr.fill]="url('c')" /></g>

      @for (t of tiles; track $index) {
        <g [attr.mask]="t.cx ? url('m' + $index) : null" [attr.filter]="url('d')">
          <rect class="lp" [attr.x]="t.x" [attr.y]="t.y" [attr.width]="t.s" [attr.height]="t.s" [attr.rx]="t.r" />
          <rect class="fc" [attr.x]="t.x" [attr.y]="t.y" [attr.width]="t.s" [attr.height]="t.s - 4" [attr.rx]="t.r" />
          <rect class="ed" [attr.x]="t.x" [attr.y]="t.y" [attr.width]="t.s" [attr.height]="t.s" [attr.rx]="t.r" />
        </g>
      }
      <path class="rim" d="M128 138a14 14 0 0 0 14 14h36a14 14 0 0 0 14-14" [attr.stroke]="url('r')" />

      @for (b of box; track $index) {
        @let logo = slots()[$index];
        @if (logo) {
          <svg class="lg" viewBox="0 0 24 24" [attr.x]="b[0]" [attr.y]="b[1]" [attr.width]="b[2]" [attr.height]="b[2]"
            [style.--c]="logo.color" [style.--cd]="logo.darkColor"><path [attr.d]="logo.path" /></svg>
        } @else if ($index === 0) {
          <svg x="58" y="110.45" width="24" height="19.1" viewBox="0 0 24 19.1" fill="none" [attr.stroke]="url('e')" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <rect x="1.5" y="1.5" width="21" height="16.1" rx="3.6" /><path d="M6 6.4l6 4.3 6-4.3" />
          </svg>
        } @else if ($index === 1) {
          <svg class="ink" x="146" y="106" width="28" height="28" viewBox="0 0 24 24">
            <g fill="none" stroke="currentColor" stroke-width="1.8">
              <circle cx="12" cy="7.5" r="5.9" /><circle cx="7.9" cy="14.6" r="5.9" /><circle cx="16.1" cy="14.6" r="5.9" />
            </g>
          </svg>
        } @else {
          <svg class="ink" x="237" y="107" width="26" height="26" viewBox="0 0 24 24">
            <path fill="currentColor" fill-rule="evenodd" d="M10.2 2a8.2 8.2 0 0 1 6.6 13.1l4.7 4.7a1.6 1.6 0 0 1-2.3 2.3l-4.7-4.7A8.2 8.2 0 1 1 10.2 2Zm0 3.1a5.1 5.1 0 1 0 0 10.2 5.1 5.1 0 0 0 0-10.2Z" />
            <path fill="currentColor" d="M10.2 6.9c.3 1.5 1.2 2.4 2.7 2.7-1.5.3-2.4 1.2-2.7 2.7-.3-1.5-1.2-2.4-2.7-2.7 1.5-.3 2.4-1.2 2.7-2.7Z" />
          </svg>
        }
      }

    </svg>
  `,
  styles: `
    @layer ui {
      :host { display: block; overflow: hidden; inline-size: min(560px, 100%); aspect-ratio: 3 / 2; }
    }
    :host {
      --_f: var(--ui-lead-sourcing-tile, var(--ui-bg-surface));
      --_e: var(--ui-lead-sourcing-edge, light-dark(color-mix(in srgb, var(--ui-text) 11%, transparent), color-mix(in srgb, var(--ui-text) 15%, transparent)));
      --_p: var(--ui-lead-sourcing-lip, light-dark(color-mix(in srgb, var(--ui-text) 7%, var(--_f)), color-mix(in srgb, var(--ui-gray-1000) 65%, var(--_f))));
      --_ink: var(--ui-lead-sourcing-ink, var(--ui-text));
      --_ga: var(--ui-lead-sourcing-glow-a, color-mix(in srgb, var(--ui-hue-pink) 50%, var(--ui-hue-orange)));
      --_gb: var(--ui-lead-sourcing-glow-b, color-mix(in srgb, var(--ui-hue-purple) 55%, var(--ui-hue-blue)));
      box-sizing: border-box;
    }
    svg { display: block; inline-size: 100%; block-size: 100%; }
    .ds { flood-color: light-dark(color-mix(in srgb, var(--ui-gray-1000) 7%, transparent), color-mix(in srgb, var(--ui-gray-1000) 45%, transparent)); }
    .ga { stop-color: light-dark(color-mix(in srgb, var(--_ga) 20%, transparent), var(--_ga)); }
    .gb { stop-color: light-dark(color-mix(in srgb, var(--_gb) 20%, transparent), var(--_gb)); }
    .ra { stop-color: light-dark(color-mix(in srgb, var(--_ga) 60%, var(--_f)), color-mix(in srgb, var(--_ga) 30%, var(--ui-gray-0))); }
    .rb { stop-color: light-dark(color-mix(in srgb, var(--_gb) 60%, var(--_f)), color-mix(in srgb, var(--_gb) 30%, var(--ui-gray-0))); }
    .rim { fill: none; stroke-width: 0.8; }
    .ln { fill: var(--ui-lead-sourcing-line, light-dark(color-mix(in srgb, var(--ui-text) 11%, transparent), color-mix(in srgb, var(--ui-text) 16%, transparent))); }
    .s1 { stop-color: var(--ui-lead-sourcing-shine-tail, light-dark(color-mix(in srgb, var(--ui-hue-red) 75%, var(--ui-gray-0)), color-mix(in srgb, var(--ui-hue-red) 70%, var(--ui-gray-0)))); }
    .s2 { stop-color: var(--ui-lead-sourcing-shine-mid, light-dark(color-mix(in srgb, var(--ui-hue-pink) 45%, var(--ui-gray-0)), color-mix(in srgb, var(--ui-hue-pink) 35%, var(--ui-gray-0)))); }
    .s3 { stop-color: var(--ui-lead-sourcing-shine-head, light-dark(color-mix(in srgb, var(--_gb) 80%, var(--ui-gray-0)), color-mix(in srgb, var(--_gb) 50%, var(--ui-gray-0)))); }
    .sh { visibility: hidden; }
    :host([data-run]) .sh { visibility: visible; animation: ui-ls-shine calc(3600ms * var(--ui-motion-scale, 1)) linear infinite; }
    @keyframes ui-ls-shine {
      from { transform: translateX(0); }
      30.6%, to { transform: translateX(330px); }
    }
    .lp { fill: var(--_p); }
    .fc { fill: var(--_f); stroke: light-dark(transparent, var(--_e)); stroke-width: 0.5; }
    .ed { fill: none; stroke: var(--_e); stroke-width: 0.5; }
    .ink { color: var(--_ink); }
    .lg { overflow: visible; fill: light-dark(var(--c, var(--_ink)), var(--cd, var(--c, var(--_ink)))); }
    @media (prefers-reduced-motion: reduce) { .sh { display: none; } }
    @container style(--ui-motion-scale: 0) { .sh { display: none; } }
    @media (forced-colors: active) {
      :host { --_ink: CanvasText; }
      .fc, .lp { fill: Canvas; }
      .ed { stroke: CanvasText; stroke-width: 1px; vector-effect: non-scaling-stroke; }
      .ln { fill: GrayText; }
      .sh, .gw, .rim { display: none; }
      .ds { flood-opacity: 0; }
    }
  `,
})
export class UiLeadSourcing {
  /** Your own logos, left / centre / right. Leave a slot out (or `null`) to keep the built-in glyph there. */
  readonly logos = input<readonly (LeadSourcingLogo | null | undefined)[]>([]);
  /** What screen readers hear. Left out, it is built from `labels` and the logo names. An empty string hides the scene as decoration. */
  readonly label = input<string>();
  /** Words for the generated label, for other languages or your own names for the built-in glyphs. */
  readonly labels = input<Partial<LeadSourcingLabels>>({});

  protected readonly id = `ui-ls-${nextId++}-`;
  protected readonly corners = CORNERS;
  protected readonly tiles = [...CORNERS, ...SIDES, CENTRE];
  protected readonly box = BOX;

  protected readonly slots = computed(() => [0, 1, 2].map((i) => this.logos()[i] ?? null));
  protected readonly name = computed(() => {
    const label = this.label();
    if (label !== undefined) return label;
    const l = { ...LABELS, ...this.labels() };
    const [a, b, c] = this.slots();
    return fill(l.scene, { left: a?.name ?? l.left, center: b?.name ?? l.center, right: c?.name ?? l.right });
  });

  private readonly doc = inject(DOCUMENT);
  private readonly win = this.doc.defaultView;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly ready = signal(false);
  private readonly seen = signal(false);
  private readonly shown = signal(true);
  private readonly still = signal(false);
  protected readonly running = computed(() => this.ready() && this.seen() && this.shown() && !this.still());

  constructor() {
    let io: IntersectionObserver | undefined;
    let mq: MediaQueryList | undefined;
    const onVisibility = () => this.shown.set(this.doc.visibilityState !== 'hidden');
    const onMotion = () => {
      const scale = this.win?.getComputedStyle?.(this.host).getPropertyValue('--ui-motion-scale') ?? '';
      this.still.set(!!mq?.matches || parseFloat(scale) === 0);
    };

    afterNextRender(() => {
      mq = this.win?.matchMedia?.('(prefers-reduced-motion: reduce)');
      mq?.addEventListener?.('change', onMotion);
      onVisibility();
      onMotion();
      this.doc.addEventListener('visibilitychange', onVisibility);
      const Observer = this.win?.IntersectionObserver;
      if (Observer) {
        io = new Observer((entries) => this.seen.set(entries[entries.length - 1].isIntersecting), { threshold: [0] });
        io.observe(this.host);
      } else {
        this.seen.set(true);
      }
      this.ready.set(true);
    });

    inject(DestroyRef).onDestroy(() => {
      io?.disconnect();
      mq?.removeEventListener?.('change', onMotion);
      this.doc.removeEventListener('visibilitychange', onVisibility);
    });
  }

  protected url(key: string) {
    return `url(#${this.id}${key})`;
  }
}
