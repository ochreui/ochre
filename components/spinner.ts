// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Spinner, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens and the ui-spin keyframes), which `npx ochreui init` adds once.
 *
 * Draws in the surrounding text color: set `color` to recolor it.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-spinner-size    width and height   (default --ui-icon-sm, 14px)
 *   --ui-spinner-speed   one turn           (default 800ms; 750ms with data-ui-look="tray"; three times slower with reduced motion)
 */
import { Component, input } from '@angular/core';

const toSize = (v: unknown): number | undefined => {
  const n = v === null || v === undefined || v === '' ? NaN : Number(v);
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

@Component({
  selector: 'ui-spinner',
  host: {
    class: 'ui-spinner',
    '[style.inline-size.px]': 'size() ?? null',
    '[style.block-size.px]': 'size() ?? null',
    '[attr.role]': "label() ? 'status' : null",
    '[attr.aria-label]': 'label() || null',
    '[attr.aria-hidden]': "label() ? null : 'true'",
  },
  template: `
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor">
      <circle class="track" cx="8" cy="8" r="6" />
      <circle class="arc" cx="8" cy="8" r="6" pathLength="4" stroke-dasharray="1 3" transform="rotate(-90 8 8)" />
    </svg>
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_speed: var(--ui-spinner-speed, calc(800ms - 50ms * var(--_t)));
      display: inline-block;
      inline-size: var(--ui-spinner-size, var(--ui-icon-sm));
      block-size: var(--ui-spinner-size, var(--ui-icon-sm));
      flex-shrink: 0;
      vertical-align: middle;
      line-height: 0;
    }
    svg {
      display: block;
      inline-size: 100%;
      block-size: 100%;
      stroke-width: calc(1.8 + 0.2 * var(--_t));
      animation: ui-spin var(--_speed) linear infinite;
    }
    .track { stroke-opacity: calc(0.18 + 0.02 * var(--_t)); }
    .arc { stroke-linecap: round; }
    @media (prefers-reduced-motion: reduce) {
      svg { animation-duration: calc(var(--_speed) * 3); }
    }
    @container style(--ui-motion-scale: 0) {
      svg { animation-duration: calc(var(--_speed) * 3); }
    }
  `,
})
export class UiSpinner {
  /** Width and height in pixels. The stroke scales with it. Defaults to --ui-spinner-size, else 14px. */
  readonly size = input<number | undefined, unknown>(undefined, { transform: toSize });
  /** Makes it a status with this name. Leave it out when visible text next to it already says what is running. */
  readonly label = input<string>();
}
