// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Button, from Ochre (https://ochreui.dev).
 * Needs ochre.css (tokens and the ui-spin / ui-shimmer keyframes), added once by `npx ochreui init`.
 *
 * <button uiButton> is a native button in six variants and three sizes, with an icon before the label
 * (<svg uiButtonIcon>) or after it (<svg uiButtonIconEnd>), and a loading state that stays focusable.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-button-radius   corners (default 6px; Classic 10, 12 and 14px)
 *   --ui-button-press    scale while held (default 0.97)
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  Directive,
  ElementRef,
  afterNextRender,
  booleanAttribute,
  computed,
  inject,
  input,
  isDevMode,
} from '@angular/core';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive' | 'danger-outline' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

const space = (n: string) => `var(--ui-space-${n})`;
/** Per size: height, padding, gap, icon, radius growth and type in Clean, and how much each grows in Classic. */
const SIZES: Record<ButtonSize, Record<string, string>> = {
  sm: {
    '--_h': space('6'), '--_hx': space('2'), '--_p': space('2'), '--_px': space('1'), '--_g': space('1'), '--_gx': space('0-5'),
    '--_i0': 'var(--ui-icon-sm)', '--_rx': space('1'), '--_fs': 'var(--ui-text-sm)', '--_fx': '1px', '--_lh': space('4'),
  },
  md: {
    '--_h': `calc(${space('6')} + ${space('1')})`, '--_hx': space('3'), '--_p': space('2-5'), '--_px': space('1-5'), '--_g': space('1-5'),
    '--_gx': space('0-5'), '--_i0': 'var(--ui-icon-md)', '--_rx': space('1-5'), '--_fs': 'var(--ui-text-base)', '--_fx': '1px', '--_lh': 'var(--ui-leading-base)',
  },
  lg: {
    '--_h': space('8'), '--_hx': space('4'), '--_p': space('3'), '--_px': space('2'), '--_g': space('1-5'), '--_gx': space('1'),
    '--_i0': 'var(--ui-icon-md)', '--_rx': space('2'), '--_fs': 'var(--ui-text-base)', '--_fx': '2px', '--_lh': 'var(--ui-leading-base)',
  },
};
const RED = (share: number) => `light-dark(color-mix(in srgb, var(--ui-hue-red) ${share}%, var(--ui-danger)), color-mix(in srgb, var(--ui-hue-red) ${share}%, var(--ui-gray-1000)))`;
/** Two reds set as variables on the button itself, so the stylesheet stays in its budget. White on the solid one is at least 4.5:1. */
const REDS: Partial<Record<ButtonVariant, Record<string, string>>> = {
  'danger-outline': {
    '--_f0': 'var(--ui-danger)', '--_b0': 'var(--ui-bg-surface)', '--_b1': 'color-mix(in srgb, var(--ui-danger) 5%, var(--ui-bg-surface))',
    '--_edge': 'color-mix(in srgb, var(--ui-danger) calc(var(--_hi) * 2), transparent)',
  },
  danger: { '--_f0': 'var(--ui-gray-0)', '--_b0': RED(65), '--_b1': RED(50) },
};

@Component({
  selector: 'button[uiButton]',
  host: {
    '[attr.data-variant]': 'variant()',
    '[attr.data-size]': 'size()',
    '[style]': 'look()',
    '[attr.aria-busy]': 'loading() || null',
    '[attr.aria-disabled]': 'loading() || null',
  },
  template: `<span class="lead">@if (loading()) {<svg class="spin" style="width: var(--_i); height: var(--_i)" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="6" stroke-dasharray="26 100" /></svg>} @else {<ng-content select="[uiButtonIcon]" />}</span><span class="label"><ng-content /></span><span class="trail"><ng-content select="[uiButtonIconEnd]" /></span>`,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_hh: calc(var(--_h) + var(--_hx) * var(--_t));
      --_pad: calc(var(--_p) + (var(--_px) + 1px) * var(--_t) - 1px);
      --_i: calc(var(--_i0) + var(--ui-space-0-5) * var(--_t));
      --_m: calc(var(--ui-space-0-5) * (var(--_t) - 1));
      --_a: 96%;
      --_f0: var(--ui-text-on-neutral);
      --_b0: color-mix(in srgb, var(--ui-bg-neutral-solid) calc(var(--_a) + (100% - var(--_a)) * var(--_t)), transparent);
      --_f: var(--_f0);
      --_b: var(--_b0);
      --_f1: var(--_f0);
      --_b1: var(--_b0);
      --_edge: transparent;
      --_img: none;
      --_sh: none;
      --_ic: currentColor;
      --_hi: 14%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: calc(var(--_g) + var(--_gx) * var(--_t));
      box-sizing: border-box;
      block-size: var(--_hh);
      padding: 0 var(--_pad);
      border: 1px solid var(--_edge);
      border-radius: var(--ui-button-radius, calc(var(--ui-radius-sm) + var(--_rx) * var(--_t)));
      background: var(--_img) var(--_b);
      box-shadow: var(--_sh);
      color: var(--_f);
      font: var(--ui-weight-medium) calc(var(--_fs) + var(--_fx) * var(--_t)) / calc(var(--_lh) * (1 - var(--_t)) + 1em * var(--_t)) var(--ui-font-sans);
      letter-spacing: calc(-0.01em * var(--_t));
      white-space: nowrap;
      overflow: clip;
      user-select: none;
      cursor: pointer;
      transition: var(--ui-duration-2) var(--ui-ease-out);
      transition-property: background, color, box-shadow, opacity, transform;
    }
    :host([data-variant='primary']) {
      --_sh: 0 calc(2px * var(--_t)) calc(4px * var(--_t)) color-mix(in srgb, var(--ui-gray-1000) calc(16% * var(--_t)), transparent);
      --_img: linear-gradient(color-mix(in srgb, var(--ui-gray-0) calc(var(--_hi) * var(--_t)), transparent), transparent);
    }
    :host([data-variant='secondary']) {
      --_f0: var(--ui-text);
      --_b0: var(--ui-bg-surface);
      --_b1: color-mix(in srgb, var(--ui-bg-subtle) calc(var(--_t) * 100%), var(--_b0));
      --_edge: color-mix(in srgb, var(--ui-border) calc(var(--_t) * 100%), transparent);
      --_sh: var(--ui-shadow-sm);
      --_ic: color-mix(in srgb, var(--ui-icon) calc(100% - 100% * var(--_t)), var(--_f0));
    }
    :host([data-variant='ghost']) {
      --_f0: var(--ui-text-muted);
      --_f1: var(--ui-text);
      --_b0: transparent;
      --_b1: color-mix(in srgb, var(--ui-text) 5%, transparent);
    }
    :host([data-variant='destructive']) {
      --_f0: var(--ui-danger);
      --_b0: var(--ui-danger-soft);
      --_b1: color-mix(in srgb, var(--ui-danger) 15%, transparent);
    }
    @media (hover: hover) {
      :host(:hover:not(:disabled, [aria-busy])) {
        --_f: var(--_f1);
        --_b: var(--_b1);
        --_ic: currentColor;
        --_a: 88%;
        --_hi: 22%;
      }
    }
    @media (prefers-reduced-motion: no-preference) {
      :host(:active:not(:disabled, [aria-busy])) { transform: scale(var(--ui-button-press, 0.97)); }
      .spin { animation: ui-spin 900ms linear infinite; }
      :host([aria-busy]) .label {
        background: linear-gradient(100deg, #0000 40%, var(--_f) 50%, #0000 60%) 0 0 / 250% 100%;
        -webkit-background-clip: text;
        background-clip: text;
        animation: ui-shimmer 1040ms linear infinite;
      }
    }
    @container style(--ui-motion-scale: 0) {
      :host(:active) { transform: none; }
      .spin, .label { animation: none; background: none; }
    }
    @media (pointer: coarse) {
      :host { block-size: max(var(--_hh), var(--ui-space-8) + (var(--_h) - var(--ui-space-6)) / 2); }
    }
    :host(:focus-visible) { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    :host(:disabled) { opacity: var(--ui-disabled-opacity); }
    :host(:is(:disabled, [aria-busy])) { cursor: default; }
    :host(:has(> .label:empty)) { inline-size: var(--_hh); padding: 0; --_m: 0; }
    .lead, .trail { display: inline-flex; color: var(--_ic); }
    .lead { margin-inline-start: var(--_m); }
    .trail { margin-inline-end: var(--_m); }
    span:empty { display: none; }
    :host([aria-busy]) .label { color: color-mix(in srgb, var(--_f) 70%, transparent); }
    @media (forced-colors: active) {
      :host(:disabled) { color: GrayText; border-color: GrayText; }
    }
  `,
})
export class UiButton {
  /** Primary for the main action, secondary next to it, ghost for quiet ones, destructive for deleting. `danger-outline` opens a confirmation, `danger` is its last step. */
  readonly variant = input<ButtonVariant>('primary');
  /** 24, 28 or 32px tall; Classic 32, 40 or 48px. Taller on touch screens. */
  readonly size = input<ButtonSize>('md');
  /** Shows a spinner in place of the leading icon, shimmers the label and ignores clicks. Stays focusable. */
  readonly loading = input(false, { transform: booleanAttribute });

  protected readonly look = computed(() => ({ ...SIZES[this.size()], ...REDS[this.variant()] }));

  constructor() {
    const el = inject<ElementRef<HTMLButtonElement>>(ElementRef).nativeElement;
    const view = inject(DOCUMENT).defaultView;
    const destroy = inject(DestroyRef);

    el.addEventListener('click', (e) => {
      if (this.loading()) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    }, true);

    afterNextRender(() => {
      const label = el.querySelector(':scope > .label')!;
      if (isDevMode() && !label.textContent?.trim() && !el.ariaLabel && !el.hasAttribute('aria-labelledby')) {
        console.warn('uiButton: a button with only an icon needs an aria-label.', el);
      }

      if (!view?.ResizeObserver || !view.MutationObserver || !el.animate) return;
      const glide = () => el.getAnimations().find((a) => a.id === 'ui-glide');
      let width = el.offsetWidth;
      const resize = new view.ResizeObserver(() => !glide() && (width = el.offsetWidth));
      const change = new view.MutationObserver((records) => {
        const running = glide();
        const style = view.getComputedStyle(el);
        const from = running ? parseFloat(style.width) : width;
        running?.cancel();
        width = el.offsetWidth;
        const still = view.matchMedia('(prefers-reduced-motion: reduce)').matches || style.getPropertyValue('--ui-motion-scale').trim() === '0';
        if (still) return;
        const ease = style.getPropertyValue('--ui-ease-out').trim() || 'ease-out';
        if (from && width && from !== width) {
          el.animate([{ width: `${from}px` }, { width: `${width}px` }], { duration: 480, easing: ease, id: 'ui-glide' });
        }
        if (records.some((r) => label.contains(r.target))) {
          label.animate([{ opacity: 0.33, filter: 'blur(2px)' }, { opacity: 1, filter: 'none' }], { duration: 480, easing: ease });
        }
        for (const r of records) {
          if (r.target === label || label.contains(r.target)) continue;
          for (const node of r.addedNodes) {
            if (node instanceof Element) {
              node.animate(
                [{ opacity: 0.3, transform: 'scale(0.75)', filter: 'blur(1.4px)' }, { opacity: 1, transform: 'none', filter: 'none' }],
                { duration: 520, easing: ease },
              );
            }
          }
        }
      });
      resize.observe(el);
      change.observe(el, { childList: true, characterData: true, subtree: true });
      destroy.onDestroy(() => {
        resize.disconnect();
        change.disconnect();
      });
    });
  }
}

/** Marks an icon inside a button: `<svg uiButtonIcon>` before the label, `<svg uiButtonIconEnd>` after it. Sized to the button and hidden from screen readers. */
@Directive({
  selector: '[uiButtonIcon], [uiButtonIconEnd]',
  host: {
    'aria-hidden': 'true',
    '[style.flex]': '"none"',
    '[style.width]': '"var(--_i)"',
    '[style.height]': '"var(--_i)"',
  },
})
export class UiButtonIcon {}
