// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Integration Grid, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens), which `npx ochreui init` adds once.
 *
 * <ui-integration-grid [logos]="logos" [columns]="7" label="Works with the tools your team uses">
 *   <img uiIntegrationGridMark src="/mark.svg" alt="" width="40" height="40" />
 * </ui-integration-grid>
 * A still wall of rounded app tiles in three rows (7 / 9 / 7 by default) around a larger, brighter centre tile
 * that carries your product mark. Tiles fade gently toward the sides; the logos keep their colour. Hovering a
 * tile grows its logo. One image to screen readers, named after the integrations it shows.
 * It looks the same in Clean and Classic, so it has no Classic rules.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-integration-grid-face          tile face (default: the surface colour, fading toward the sides)
 *   --ui-integration-grid-line          tile outline (default: a hairline of the text colour)
 *   --ui-integration-grid-centre-face   centre tile face (default: the raised surface)
 *   --ui-integration-grid-centre-line   centre tile outline
 *   --ui-integration-grid-ink           logos without a colour, and the default centre mark (default: the text colour)
 */
import { Component, Directive, computed, input } from '@angular/core';

/** One logo: a filled path drawn in a 24 × 24 box. Without `color` it follows the ink colour. */
export interface IntegrationGridLogo {
  name: string;
  path: string;
  color?: string;
  darkColor?: string;
}

export type IntegrationGridColumns = 5 | 7 | 9;

export interface IntegrationGridLabels {
  /** Starts the generated label, followed by the logo names. */
  integratesWith: string;
}

const LABELS: IntegrationGridLabels = { integratesWith: 'Integrates with' };

const ring = (r: number, cw: boolean) => {
  const s = cw ? 1 : 0;
  return `M12 ${12 - r}a${r} ${r} 0 1 ${s} 0 ${2 * r}a${r} ${r} 0 1 ${s} 0-${2 * r}Z`;
};
const tile = 'M5.5 1h13A4.5 4.5 0 0 1 23 5.5v13a4.5 4.5 0 0 1-4.5 4.5h-13A4.5 4.5 0 0 1 1 18.5v-13A4.5 4.5 0 0 1 5.5 1Z';
const dot = (x: number, y: number, r: number) => `M${x} ${y - r}a${r} ${r} 0 1 1 0 ${2 * r}a${r} ${r} 0 1 1 0-${2 * r}Z`;

export const INTEGRATION_GRID_LOGOS: readonly IntegrationGridLogo[] = [
  { name: 'Kestro', path: 'M12 1.82 23.25 21.64h-22.5Z' },
  { name: 'Orbitra', path: ring(11.25, true) + ring(7.5, false) + ring(3.4, true), color: 'var(--ui-hue-purple)' },
  { name: 'Hexon', path: 'M12 0.75 22.18 6.38v11.25L12 23.25 1.82 17.63V6.38ZM12 5.25 5.89 8.63v6.75L12 18.75l6.11-3.38v-6.75Z', color: 'var(--ui-hue-orange)' },
  { name: 'Tidel', path: 'M3 3h18a2.25 2.25 0 0 1 0 4.5H3a2.25 2.25 0 0 1 0-4.5ZM6.38 9.75h14.63a2.25 2.25 0 0 1 0 4.5H6.38a2.25 2.25 0 0 1 0-4.5ZM9.75 16.5h11.25a2.25 2.25 0 0 1 0 4.5H9.75a2.25 2.25 0 0 1 0-4.5Z', color: 'var(--ui-accent)' },
  { name: 'Lumora', path: 'M14.81 1.09a11.25 11.25 0 1 0 8.1 13.72A9 9 0 0 1 14.81 1.09Z', color: 'var(--ui-hue-amber)' },
  { name: 'Brightloop', path: 'M7 5.5h10a6.5 6.5 0 0 1 0 13H7a6.5 6.5 0 0 1 0-13ZM7 9.75a2.25 2.25 0 0 0 0 4.5h10a2.25 2.25 0 0 0 0-4.5Z', color: 'var(--ui-hue-blue)' },
  { name: 'Tallyhub', path: 'M0.75 13.78h5.92v9.47h-5.92ZM9.04 7.86h5.92v15.39h-5.92ZM17.33 0.75h5.92v22.5h-5.92Z', color: 'var(--ui-hue-blue)' },
  { name: 'Fennick', path: 'M22.95 1.05C10.27 0.48 1.63 7.39 2.32 20.41L0.48 22.25 1.75 23.52l1.84-1.84C16.61 22.37 23.52 13.73 22.95 1.05Z', color: 'var(--ui-hue-green)' },
  { name: 'Corvel', path: tile + ring(5, false) + ring(2.2, true), color: 'var(--ui-hue-orange)' },
  { name: 'Mirelo', path: 'M12 0.64 22.23 5.75 12 10.86 1.77 5.75ZM1.2 7.8 10.86 12.68v10.45l-9.66-4.89ZM22.8 7.8v10.45L13.14 23.14v-10.45Z', color: 'var(--ui-hue-cyan)' },
  { name: 'Dottra', path: [4, 12, 20].flatMap((y) => [4, 12, 20].map((x) => dot(x, y, 2.75))).join(''), color: 'var(--ui-hue-purple)' },
  { name: 'Ostrel', path: ring(11.25, true) + 'M12 6.1 6.9 15.7h10.2Z' },
  { name: 'Vantly', path: 'M0.75 3h6.19L12 13.69 17.06 3H23.25L12 22.13Z', color: 'var(--ui-hue-blue)' },
  { name: 'Solvane', path: 'M10.88 0.75a10.13 10.13 0 0 0-10.13 10.13h10.13ZM13.13 0.75a10.13 10.13 0 0 1 10.13 10.13h-10.13ZM10.88 23.25a10.13 10.13 0 0 1-10.13-10.13h10.13ZM13.13 23.25a10.13 10.13 0 0 0 10.13-10.13h-10.13Z', color: 'var(--ui-hue-red)' },
  { name: 'Arcwell', path: 'M0.75 15.21a11.25 11.25 0 0 1 22.5 0h-4.29a6.96 6.96 0 0 0-13.93 0ZM12 10.93a4.29 4.29 0 0 1 4.29 4.29H7.71a4.29 4.29 0 0 1 4.29-4.29ZM0.75 17.36h22.5v3.21h-22.5Z', color: 'var(--ui-hue-pink)' },
  { name: 'Ploma', path: tile + 'M10.08 5.95V10.08H5.95v3.85h4.13v4.12h3.85v-4.12h4.12v-3.85h-4.12V5.95Z', color: 'var(--ui-hue-blue)' },
  { name: 'Glimra', path: 'M12 0.75c0.96 6.32 4.93 10.29 11.25 11.25-6.32 0.96-10.29 4.93-11.25 11.25-0.96-6.32-4.93-10.29-11.25-11.25C7.07 11.04 11.04 7.07 12 0.75Z', color: 'var(--ui-accent)' },
  { name: 'Kiteo', path: 'M11.08 0.75 2.36 9.82l8.72 13.43ZM12.92 0.75l8.72 9.07-8.72 13.43Z', color: 'var(--ui-hue-teal)' },
  { name: 'Nimbra', path: 'M10.39 0.75h3.21v22.5h-3.21ZM0.75 10.39h22.5v3.21h-22.5ZM5.14 2.89 21.11 18.86l-2.25 2.25L2.89 5.14ZM18.86 2.89l2.25 2.25L5.14 21.11l-2.25-2.25Z', color: 'var(--ui-hue-purple)' },
  { name: 'Tessaly', path: tile + 'M5.95 5.95v4.95h4.95V5.95ZM13.1 5.95v4.95h4.95V5.95ZM5.95 13.1v4.95h4.95V13.1ZM13.1 13.1v4.95h4.95V13.1Z' },
  { name: 'Wendlo', path: 'M0.75 4.13h5.63l7.88 7.88-7.88 7.88H0.75l7.88-7.88ZM9.75 4.13h5.63l7.88 7.88-7.88 7.88h-5.63l7.88-7.88Z', color: 'var(--ui-hue-blue)' },
  { name: 'Orrin', path: ring(11.25, true) + ring(8.57, false) + ring(5.9, true) + ring(3.2, false), color: 'var(--ui-hue-blue)' },
];

/** Put it on your own centre mark (an `<img>` or an `<svg>`) to size it to the centre tile. */
@Directive({
  selector: '[uiIntegrationGridMark]',
  host: { style: 'display: block; inline-size: 40.5%; block-size: auto; aspect-ratio: 1; object-fit: contain' },
})
export class UiIntegrationGridMark {}

interface Slot {
  x: number;
  y: number;
  d: number;
  logo?: IntegrationGridLogo;
  centre?: boolean;
}

const W = 1520;
const M = 50;

@Component({
  selector: 'ui-integration-grid',
  host: {
    '[attr.role]': "name() ? 'img' : null",
    '[attr.aria-label]': 'name() || null',
    '[attr.aria-hidden]': "name() ? null : 'true'",
    '[style.aspect-ratio]': "'1520 / ' + board().h",
  },
  template: `
    @let b = board();
    @for (s of b.slots; track $index) {
      <span class="t" [class.c]="s.centre" aria-hidden="true"
        [style.left.%]="(s.x / 15.2)" [style.top.%]="(s.y / b.h) * 100" [style.width.%]="(s.centre ? b.tile * 1.2 : b.tile) / 15.2"
        [style.--d]="s.d" [style.--c]="s.logo?.color" [style.--cd]="s.logo?.darkColor">
        @if (s.centre) {
          <ng-content select="[uiIntegrationGridMark]">
            <svg viewBox="0 0 48 48" aria-hidden="true">
              <path opacity=".32" d="M24 3 45 24 24 45 3 24Z" />
              <path d="M24 5c1.4 9.6 9.4 17.6 19 19-9.6 1.4-17.6 9.4-19 19-1.4-9.6-9.4-17.6-19-19 9.6-1.4 17.6-9.4 19-19Z" />
              <circle class="h" cx="24" cy="24" r="3.4" />
            </svg>
          </ng-content>
        } @else if (s.logo) {
          <svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="s.logo.path" /></svg>
        }
      </span>
    }
  `,
  styles: `
    @layer ui {
      :host { position: relative; display: block; inline-size: min(760px, 100%); aspect-ratio: 1520 / 560; }
    }
    :host {
      --_f: var(--ui-integration-grid-face, var(--ui-bg-surface));
      --_l: var(--ui-integration-grid-line, color-mix(in srgb, var(--ui-text) 15%, transparent));
      --_cf: var(--ui-integration-grid-centre-face, var(--ui-bg-overlay));
      --_cl: var(--ui-integration-grid-centre-line, color-mix(in srgb, var(--ui-text) 16%, transparent));
      --_ink: var(--ui-integration-grid-ink, var(--ui-text));
      box-sizing: border-box;
    }
    :host::before { content: 'x x x x x x x x' / ''; display: block; block-size: 0; overflow: hidden; font-size: 0; word-spacing: calc(760px / 7); }
    .t {
      position: absolute;
      box-sizing: border-box;
      display: grid;
      place-items: center;
      aspect-ratio: 1;
      border-radius: 15.7%;
      background: color-mix(in srgb, var(--_f) calc(62% - var(--d) * 11%), transparent);
      box-shadow: inset 0 0 0 0.5px color-mix(in srgb, var(--_l) calc(100% - var(--d) * 3%), transparent),
        0 1.5px 1.5px -1px color-mix(in srgb, var(--ui-bg-scrim) 22%, transparent);
    }
    svg {
      inline-size: 37.1%;
      block-size: auto;
      aspect-ratio: 1;
      overflow: visible;
      color: light-dark(var(--c, var(--_ink)), var(--cd, var(--c, var(--_ink))));
      fill: currentColor;
      forced-color-adjust: none;
      transition: scale calc(350ms * var(--ui-motion-scale, 1)) var(--ui-ease-out);
    }
    .c {
      z-index: 1;
      border-radius: 16.7%;
      background: var(--_cf);
      box-shadow: inset 0 0 0 0.5px var(--_cl), 0 4px 10px -3px color-mix(in srgb, var(--ui-bg-scrim) 32%, transparent);
    }
    .c svg { inline-size: 40.5%; color: var(--_ink); transition: none; }
    .h { fill: var(--_cf); }
    @media (hover: hover) {
      .t:not(.c):hover > svg { scale: 1.18; }
    }
    @media (forced-colors: active) {
      :host { --_ink: CanvasText; }
      .t { border: 1px solid CanvasText; }
      .h { fill: Canvas; }
    }
  `,
})
export class UiIntegrationGrid {
  /** The logos, filled row by row around the centre. Extra logos beyond the outer tiles are dropped. */
  readonly logos = input<readonly IntegrationGridLogo[]>(INTEGRATION_GRID_LOGOS);
  /** Tiles in the middle row; the rows above and below hold two fewer. Fewer columns make larger tiles. */
  readonly columns = input<IntegrationGridColumns>(9);
  /** What screen readers hear. Left out, it lists the integrations shown. An empty string hides the wall as decoration. */
  readonly label = input<string>();
  /** Words for the generated label. */
  readonly labels = input<Partial<IntegrationGridLabels>>({});

  protected readonly board = computed(() => {
    const cols = this.columns() === 5 || this.columns() === 7 ? this.columns() : 9;
    const pitch = (W - 2 * M + 20) / cols;
    const size = pitch * 0.875;
    const mid = (cols - 1) / 2;
    const logos = this.logos();
    const slots: Slot[] = [];
    let n = 0;
    for (let row = 0; row < 3; row++) {
      const count = row === 1 ? cols : cols - 2;
      for (let k = 0; k < count; k++) {
        const col = row === 1 ? k : k + 1;
        const y = M + row * pitch;
        const d = (Math.abs(col - mid) / mid) * 4;
        if (row === 1 && col === mid) {
          const grow = size * 0.1;
          slots.push({ x: M + col * pitch - grow, y: y - grow, d: 0, centre: true });
        } else {
          slots.push({ x: M + col * pitch, y, d, logo: logos[n++] });
        }
      }
    }
    return { slots, tile: size, h: 3 * size + 2 * (pitch - size) + 2 * M, shown: logos.slice(0, n) };
  });

  protected readonly name = computed(() => {
    const label = this.label();
    if (label !== undefined) return label;
    const names = this.board().shown.map((l) => l.name);
    return names.length ? `${this.labels().integratesWith ?? LABELS.integratesWith} ${names.join(', ')}` : '';
  });
}
