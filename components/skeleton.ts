// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Skeleton, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens and the ui-sheen and ui-fade-in keyframes), which `npx ochreui init` adds once.
 *
 * <ui-skeleton> is one gray shape sized like the content it stands in for.
 * <ui-loading> wraps the skeletons of one area: one busy status for screen readers, shown only after a short delay.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-skeleton-bg      shape fill        (default --ui-bg-placeholder)
 *   --ui-skeleton-sheen   passing highlight (default --ui-bg-placeholder-sheen)
 *   --ui-skeleton-speed   one sheen cycle   (default 1600ms; no sheen with reduced motion)
 *   --ui-skeleton-delay   wait before <ui-loading> shows (default 150ms; kept with reduced motion)
 */
import { Component, computed, input } from '@angular/core';

export type SkeletonLength = number | string;

const toLength = (v: SkeletonLength | boolean | null | undefined): string | null => {
  if (typeof v === 'boolean' || v === null || v === undefined) return null;
  const s = String(v).trim();
  const n = s === '' ? NaN : Number(s);
  if (typeof v === 'string' && Number.isNaN(n) && s !== '' && s !== 'NaN') return s;
  return Number.isFinite(n) && n >= 0 ? `${n}px` : null;
};

const toLine = (v: SkeletonLength | boolean | null | undefined): string | null =>
  v === '' || v === true || v === 'true' ? '1lh' : v === 'false' || v === 0 || v === '0' ? null : toLength(v);

@Component({
  selector: 'ui-skeleton',
  host: {
    class: 'ui-skeleton',
    'aria-hidden': 'true',
    '[attr.data-line]': 'line() ? "" : null',
    '[attr.data-fill]': 'width() ? null : ""',
    '[style.--_w]': 'width()',
    '[style.--_h]': 'height()',
    '[style.--_r]': 'radius()',
    '[style.--_lh]': 'line()',
  },
  template: `
    @if (line()) {
      <span class="shape"></span>
    }
  `,
  styles: `
    @layer ui {
      :host(:not([data-line])),
      .shape {
        position: relative;
        display: block;
        flex-shrink: 0;
        box-sizing: border-box;
        inline-size: var(--_w, 100%);
        max-inline-size: 100%;
        block-size: var(--_h, var(--ui-space-3));
        border-radius: var(--_r, var(--ui-radius-sm));
        overflow: hidden;
      }
      :host([data-line]) {
        display: flex;
        align-items: center;
        block-size: var(--_lh);
        max-inline-size: 100%;
      }
      :host([data-fill]) {
        flex: 1 1 0;
        min-inline-size: 0;
      }
    }
    :host(:not([data-line])),
    .shape {
      background: var(--ui-skeleton-bg, var(--ui-bg-placeholder));
    }
    :host(:not([data-line]))::after,
    .shape::after {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(90deg, transparent, var(--ui-skeleton-sheen, var(--ui-bg-placeholder-sheen)), transparent);
      transform: translateX(-100%);
      animation: ui-sheen var(--ui-skeleton-speed, 1600ms) ease-in-out infinite;
    }
    :host(:dir(rtl))::after,
    :host(:dir(rtl)) .shape::after { scale: -1 1; }
    @media (prefers-reduced-motion: reduce) {
      :host(:not([data-line]))::after,
      .shape::after { display: none; }
    }
    @container style(--ui-motion-scale: 0) {
      :host(:not([data-line]))::after,
      .shape::after { display: none; }
    }
    @media (forced-colors: active) {
      :host(:not([data-line])),
      .shape { border: 1px solid GrayText; background: Canvas; }
      :host(:not([data-line]))::after,
      .shape::after { display: none; }
    }
  `,
})
export class UiSkeleton {
  /** Width: a number is px, a string any CSS length. Never wider than its parent. Left out, it fills the space it is given. */
  readonly width = input<string | null, SkeletonLength | null | undefined>(null, { transform: toLength });
  /** Height of the shape. Default 12px. */
  readonly height = input<string | null, SkeletonLength | null | undefined>(null, { transform: toLength });
  /** Corner radius. Default --ui-radius-sm; "50%" makes a circle. */
  readonly radius = input<string | null, SkeletonLength | null | undefined>(null, { transform: toLength });
  /**
   * Sits the shape centred in a box as tall as the text line it stands in for, so the row keeps its height.
   * Set it bare for one line of the current text, or give a length (a number is px; 0 turns it off).
   */
  readonly line = input<string | null, SkeletonLength | boolean | null | undefined>(null, { transform: toLine });
}

@Component({
  selector: 'ui-loading',
  host: {
    class: 'ui-loading',
    role: 'status',
    'aria-busy': 'true',
    '[attr.aria-label]': 'name()',
  },
  template: `<ng-content />`,
  styles: `
    @layer ui {
      :host { display: block; }
    }
    :host {
      animation: ui-fade-in var(--ui-duration-4) var(--ui-ease-out) var(--ui-skeleton-delay, 150ms) both;
    }
  `,
})
export class UiLoading {
  /** What is loading, for screen readers: "Loading runs". */
  readonly label = input('Loading');
  protected readonly name = computed(() => this.label() || 'Loading');
}
