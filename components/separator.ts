// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Separator, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens), which `npx ochreui init` adds once.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-separator-color    line color        (default --ui-hairline; --ui-border with data-ui-look="tray")
 *   --ui-separator-width    line thickness    (default 0.5px; 1px with data-ui-look="tray")
 *   --ui-separator-length   upright height    (default one line of small text: 16px; 18px with data-ui-look="tray")
 */
import { Component, ElementRef, afterRenderEffect, booleanAttribute, computed, input, signal, viewChild } from '@angular/core';

export type SeparatorOrientation = 'horizontal' | 'vertical';

let nextId = 0;

@Component({
  selector: 'ui-separator',
  host: {
    class: 'ui-separator',
    '[attr.role]': "decorative() ? 'none' : 'separator'",
    '[attr.aria-orientation]': "!decorative() && vertical() ? 'vertical' : null",
    '[attr.aria-labelledby]': '!decorative() && !vertical() && (label() || projected()) ? labelId : null',
    '[attr.aria-label]': '!decorative() && vertical() && label() ? label() : null',
    '[attr.data-orientation]': 'orientation()',
  },
  template: `
    @if (!vertical()) {
      <span class="line" aria-hidden="true"></span>
      @if (label()) {
        <span class="label" [id]="labelId">{{ label() }}</span>
      } @else {
        <span #slot class="label" [id]="labelId"><ng-content /></span>
      }
      <span class="line" aria-hidden="true"></span>
    }
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_w: var(--ui-separator-width, calc(0.5px + 0.5px * var(--_t)));
      --_c: var(--ui-separator-color, color-mix(in srgb, var(--ui-border) calc(var(--_t) * 100%), var(--ui-hairline)));
      --_lh: calc(var(--ui-leading-xs) + (var(--ui-leading-sm) - var(--ui-leading-xs)) * var(--_t));
      --_len: var(--ui-separator-length, var(--_lh));
      display: flex;
      align-items: center;
      gap: calc(var(--ui-space-2-5) + var(--ui-space-0-5) * var(--_t));
      color: var(--ui-text-muted);
      font-size: var(--ui-text-sm);
      line-height: var(--_lh);
    }
    .line {
      flex: 1 1 0;
      min-inline-size: var(--ui-space-3);
      border-block-start: var(--_w) solid var(--_c);
    }
    .label:empty,
    .label:empty + .line { display: none; }
    .label {
      flex: 0 1 auto;
      min-inline-size: 0;
      text-align: center;
      overflow-wrap: anywhere;
    }
    :host([data-orientation='vertical']) {
      display: block;
      flex: none;
      align-self: center;
      inline-size: 0;
      block-size: var(--_len);
      border-inline-start: var(--_w) solid var(--_c);
    }
    @media (forced-colors: active) {
      :host,
      .line {
        --_c: CanvasText;
      }
    }
  `,
})
export class UiSeparator {
  /** A line across its container, or a short upright line between items in a row. */
  readonly orientation = input<SeparatorOrientation>('horizontal');
  /** A word or two in the middle of a horizontal line; text put inside the element works too. On a vertical one it is only the accessible name. */
  readonly label = input<string>();
  /** Visual only and hidden from screen readers. Set false to expose a real separator, named by its label. */
  readonly decorative = input(true, { transform: booleanAttribute });

  protected readonly vertical = computed(() => this.orientation() === 'vertical');
  protected readonly labelId = `ui-separator-${nextId++}`;
  protected readonly projected = signal(false);
  private readonly slot = viewChild<ElementRef<HTMLElement>>('slot');

  constructor() {
    afterRenderEffect(() => this.projected.set(!!this.slot()?.nativeElement.textContent?.trim()));
  }
}
