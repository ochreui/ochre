// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Empty Calendar, from Ochre (https://ochreui.dev).
 * Needs ochre.css (the --ui-* tokens), added once by `npx ochreui init`.
 *
 * <ui-empty-calendar class="art" />
 * Three fanned calendar cards marked empty, over a soft coloured glow. 3 : 2 and up to 560px wide.
 * Screen readers hear one image named by `label`; an empty label makes it decorative.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-empty-calendar-card        card fill (default: the surface)
 *   --ui-empty-calendar-badge-bg    "Empty" badge fill (default: a pale orange)
 *   --ui-empty-calendar-badge-text  "Empty" badge text (default: orange)
 *   --ui-empty-calendar-glow-1/2/3  glow, left to right (default: orange, pink, purple)
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  afterNextRender,
  afterRenderEffect,
  computed,
  inject,
  input,
  signal,
  viewChildren,
} from '@angular/core';

export interface EmptyCalendarLabels {
  /** What screen readers hear. Empty hides the drawing from them. */
  label: string;
  /** Card title. */
  title: string;
  /** Badge at the top right, shown in capitals. */
  badge: string;
  /** Text of the disabled button. */
  action: string;
}

const LABELS: EmptyCalendarLabels = {
  label: 'Three calendar cards stacked and marked empty, each with a greyed-out join meeting button',
  title: 'Calendar',
  badge: 'Empty',
  action: 'Join meeting',
};

let nextId = 0;

@Component({
  selector: 'ui-empty-calendar',
  host: {
    '[attr.role]': "name() ? 'img' : null",
    '[attr.aria-label]': 'name() || null',
    '[attr.aria-hidden]': "name() ? null : 'true'",
    '[attr.data-idle]': "awake() ? null : ''",
  },
  template: `
    <div class="c" style="position: relative; block-size: 100%; pointer-events: none; --_u: min(100cqi / 320, 100cqb / 240)">
      @for (c of cards; track c) {
        <div class="cg" [class]="c" [style]="abs">
          @if (c === 'f') {
            <div class="gm" [style]="abs + '; ' + move + '; transform-origin: calc(50% + 0.24 * var(--_u)) calc(50% + 0.26 * var(--_u))'">
              <div class="gl" [style]="abs + '; transform-origin: calc(50% + 0.24 * var(--_u)) calc(50% + 50.728 * var(--_u))'">
                <svg viewBox="0 0 320 240" aria-hidden="true" focusable="false" [style]="abs">
                  <ellipse transform="translate(30 47) scale(0.814)" cx="160" cy="152" rx="125" ry="35" [attr.fill]="'url(#' + id + 'g)'" [attr.filter]="'url(#' + id + 'b)'" />
                </svg>
              </div>
            </div>
          }
          <svg viewBox="0 0 320 240" aria-hidden="true" focusable="false" direction="ltr" [style]="abs">
            @if (c === 'l') {
              <defs>
                <filter [id]="id + 's'" x="-20%" y="-20%" width="140%" height="150%">
                  <feDropShadow dx="0" dy="3" stdDeviation="5" />
                </filter>
                <filter [id]="id + 'b'" x="-40%" y="-150%" width="180%" height="400%">
                  <feGaussianBlur stdDeviation="12" />
                </filter>
                <linearGradient [id]="id + 'g'">
                  <stop offset="0.1" /><stop offset="0.5" /><stop offset="0.9" />
                </linearGradient>
              </defs>
            }
            <g transform="translate(30 47) scale(0.814)"><g class="k" [style]="move + '; pointer-events: auto'">
              <rect class="cd" x="40" y="20" width="240" height="140" rx="10" stroke-width="0.5" [attr.filter]="'url(#' + id + 's)'" />
              <text class="t" x="56" y="48" font-size="13" font-weight="500">{{ t().title }}</text>
              <rect class="bb" [attr.x]="264 - badge()" y="34" [attr.width]="badge()" height="18" rx="5" />
              <text #bt class="bt" [attr.x]="264 - badge() / 2" y="46.3" font-size="9" font-weight="600" letter-spacing="0.54" text-anchor="middle">{{ t().badge.toUpperCase() }}</text>
              <rect class="ln" x="56" y="64" width="208" height="7" rx="2" />
              <rect class="ln" x="56" y="74" width="208" height="7" rx="2" />
              <rect class="ln" x="56" y="84" width="168" height="7" rx="2" />
              <rect class="btn" x="56" y="104" width="208" height="40" rx="8" stroke-width="0.5" />
              <g class="ic" fill="none" stroke-width="1.3" stroke-linecap="round" [attr.transform]="'translate(' + icon() + ' 124)'">
                <circle r="5" /><line x1="3.5" y1="-3.5" x2="-3.5" y2="3.5" />
              </g>
              <text #al class="al" x="169.5" y="127.6" font-size="10" font-weight="500" text-anchor="middle">{{ t().action }}</text>
            </g></g>
          </svg>
          <div class="hi" [style]="abs">
            <svg viewBox="0 0 320 240" aria-hidden="true" focusable="false" [style]="abs">
              <g transform="translate(30 47) scale(0.814)"><g class="k" [style]="move">
                <rect x="40" y="20" width="240" height="140" fill="none" />
                <rect x="56" y="64" width="208" height="7" rx="2" />
                <rect x="56" y="74" width="208" height="7" rx="2" />
                <rect x="56" y="84" width="168" height="7" rx="2" />
              </g></g>
            </svg>
          </div>
        </div>
      }
    </div>
  `,
  styles: `
    @layer ui {
      :host { display: block; position: relative; overflow: hidden; inline-size: min(560px, 100%); aspect-ratio: 3 / 2; }
    }
    :host {
      --_c: var(--ui-empty-calendar-card, var(--ui-bg-surface));
      --_x: var(--ui-text);
      --_tt: light-dark(color-mix(in srgb, var(--ui-text-muted) 75%, var(--_c)), color-mix(in srgb, var(--ui-text-muted) 80%, var(--_c)));
      --_l0: light-dark(color-mix(in srgb, var(--_x) 6.5%, var(--_c)), color-mix(in srgb, var(--_x) 4.5%, var(--_c)));
      --_l1: light-dark(color-mix(in srgb, var(--_x) 13%, var(--_c)), color-mix(in srgb, var(--_x) 11%, var(--_c)));
      --_bf: light-dark(color-mix(in srgb, var(--_x) 4.5%, var(--_c)), color-mix(in srgb, var(--_x) 3.5%, var(--_c)));
      --_bl: light-dark(color-mix(in srgb, var(--ui-text-muted) 65%, var(--_c)), color-mix(in srgb, var(--ui-text-muted) 54%, var(--_c)));
      --_o: var(--ui-hue-orange);
      box-sizing: border-box;
    }
    :host::before { content: 'x x x x x x x x' / ''; display: block; block-size: 0; overflow: hidden; font-size: 0; word-spacing: 80px; }
    .c { container-type: size; }
    svg { display: block; font-family: var(--ui-font-sans); }
    .k { transform-box: fill-box; transform-origin: center; }
    .l .k { transform: translate(-22px) rotate(-3deg); }
    .r .k { transform: translate(22px) rotate(3deg); }
    feDropShadow { flood-color: light-dark(rgb(0 0 0 / 0.07), rgb(0 0 0 / 0.45)); }
    stop { --_g: var(--ui-empty-calendar-glow-1, var(--_o)); --_k: 16%; --_j: 36%; stop-color: light-dark(color-mix(in srgb, var(--_g) var(--_k), #0000), color-mix(in srgb, var(--_g) var(--_j), #0000)); }
    stop + stop { --_g: var(--ui-empty-calendar-glow-2, light-dark(var(--ui-hue-pink), color-mix(in srgb, var(--ui-hue-pink) 55%, var(--_x)))); --_k: 8%; --_j: 30%; }
    stop + stop + stop { --_g: var(--ui-empty-calendar-glow-3, color-mix(in srgb, var(--ui-hue-purple), var(--ui-hue-blue) 35%)); --_k: 15%; --_j: 34%; }
    .cd { fill: var(--_c); stroke: var(--ui-hairline); }
    .t { fill: var(--_tt); }
    .bb { fill: var(--ui-empty-calendar-badge-bg, light-dark(color-mix(in srgb, var(--_o) 6%, var(--_c)), color-mix(in srgb, var(--_o) 18%, var(--_c)))); }
    .bt { fill: var(--ui-empty-calendar-badge-text, light-dark(color-mix(in srgb, var(--_o) 62%, var(--_c)), color-mix(in srgb, var(--_o) 90%, var(--_x)))); }
    .ln { fill: var(--_l0); }
    .hi { fill: var(--_l1); opacity: 0; animation: ui-ec-p 2400ms ease-in-out infinite; }
    .btn { fill: var(--_bf); stroke: var(--ui-hairline); }
    .ic { stroke: var(--_bl); }
    .al { fill: var(--_bl); }
    .gl { animation: ui-ec-g 5000ms ease-in-out infinite; }
    :host([data-idle]) :is(.hi, .gl) { animation: none; }
    @container style(--ui-motion-scale: 0) { .hi, .gl { animation: none; } }
    @media (prefers-reduced-motion: reduce) { .hi, .gl { animation: none; } }
    @media (hover: hover) {
      .f:hover > .gm { transform: translate(0, calc(-6.512 * var(--_u))) rotate(2deg); }
      .l:hover .k { transform: translate(-48px, 4px) rotate(-7deg); }
      .r:hover .k { transform: translate(48px, 4px) rotate(7deg); }
      .f:hover .k { transform: translate(0, -8px) rotate(2deg); }
    }
    @keyframes ui-ec-p { 50% { opacity: 1; } }
    @keyframes ui-ec-g { from, to { opacity: 0.85; } 50% { opacity: 1; scale: 1.06; } }
  `,
})
export class UiEmptyCalendar {
  /** What screen readers hear. Leave it out for the default sentence; set it to "" when the text around already says it all. */
  readonly label = input<string>();
  /** The texts drawn on the cards and the default label, for translation. Keep them about as short as the defaults. */
  readonly labels = input<Partial<EmptyCalendarLabels>>({});

  protected readonly t = computed(() => ({ ...LABELS, ...this.labels() }));
  protected readonly name = computed(() => (this.label() ?? this.t().label).trim());
  protected readonly cards = ['l', 'r', 'f'] as const;
  protected readonly abs = 'position: absolute; inset: 0; inline-size: 100%; block-size: 100%';
  protected readonly move =
    'transition: transform calc(350ms * var(--ui-motion-scale, 1)) linear(0, 0.13 9.1%, 0.38 18.9%, 0.57 28.6%, 0.72 38%, 0.82 47.1%, 0.89 57.1%, 0.94 66.6%, 0.97 76%, 0.99 85.7%, 1 94.9%)';
  protected readonly id = `ui-ec${nextId++}-`;
  /** Badge width, grown for a longer word. */
  protected readonly badge = signal(46);
  /** Icon centre, kept 9 units before the button text as it changes length. */
  protected readonly icon = signal(124.5);

  private readonly seen = signal(true);
  private readonly shown = signal(true);
  /** On screen in a visible tab: the loops only run then, and start over when it comes back. */
  protected readonly awake = computed(() => this.seen() && this.shown());

  private readonly doc = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly badgeText = viewChildren<ElementRef<SVGTextElement>>('bt');
  private readonly actionText = viewChildren<ElementRef<SVGTextElement>>('al');

  constructor() {
    const measure = () => {
      const b = this.badgeText()[0]?.nativeElement.getComputedTextLength?.();
      const a = this.actionText()[0]?.nativeElement.getComputedTextLength?.();
      if (b) this.badge.set(Math.max(46, Math.round(b + 11)));
      if (a) this.icon.set(169.5 - a / 2 - 14);
    };
    afterRenderEffect(() => {
      this.t();
      measure();
    });

    let io: IntersectionObserver | undefined;
    const onVisibility = () => this.shown.set(this.doc.visibilityState !== 'hidden');
    afterNextRender(() => {
      onVisibility();
      this.doc.addEventListener('visibilitychange', onVisibility);
      this.doc.fonts?.ready.then(measure);
      const Observer = this.doc.defaultView?.IntersectionObserver;
      if (!Observer) return;
      io = new Observer((entries) => this.seen.set(entries[entries.length - 1].isIntersecting));
      io.observe(this.host);
    });

    inject(DestroyRef).onDestroy(() => {
      io?.disconnect();
      this.doc.removeEventListener('visibilitychange', onVisibility);
    });
  }
}
