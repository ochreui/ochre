// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Badge, from Ochre (https://ochreui.dev).
 * Needs ochre.css (the --ui-* tokens and the ui-ping keyframes), which `npx ochreui init` adds once.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-badge-radius   corners of a text badge   (default 4px, 5px for md; a pill with data-ui-look="tray")
 *   --ui-badge-pulse    one live-dot cycle        (default 1800ms; the dot stays still with reduced motion)
 */
import {
  Component,
  Directive,
  ElementRef,
  LOCALE_ID,
  afterEveryRender,
  booleanAttribute,
  computed,
  contentChild,
  inject,
  input,
  numberAttribute,
  signal,
  viewChild,
} from '@angular/core';

export type BadgeTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'purple' | 'accent';
export type BadgeSize = 'sm' | 'md';

const formats = new Map<string, Intl.NumberFormat>();
const formatFor = (locale: string) => {
  let f = formats.get(locale);
  if (!f) formats.set(locale, (f = new Intl.NumberFormat(locale)));
  return f;
};

const toCount = (v: number | string | null | undefined): number | undefined =>
  v === null || v === undefined || v === '' ? undefined : Number(v);

/** Marks an icon to show before the text: `<svg uiBadgeIcon …>`. It takes the badge's color and is hidden from screen readers. */
@Directive({
  selector: '[uiBadgeIcon]',
  host: { class: 'ui-badge-icon', 'aria-hidden': 'true' },
})
export class UiBadgeIcon {}

@Component({
  selector: 'ui-badge',
  host: {
    '[attr.data-tone]': 'tone()',
    '[attr.data-size]': 'size()',
    '[attr.data-count]': 'countText() === null ? null : ""',
    '[attr.data-lead]': 'countText() === null && (dotted() || icon()) ? "" : null',
    '[attr.data-empty]': 'empty() ? "" : null',
    '[attr.data-dot-only]': 'dotOnly() && countText() === null ? "" : null',
  },
  template: `
    @if (countText() !== null) {
      <span [attr.aria-hidden]="label() ? 'true' : null">{{ countText() }}</span>
      @if (label()) {
        <span class="sr">{{ label() }}</span>
      }
    } @else {
      @if (dotted()) {
        <span class="dot" [class.live]="live()" aria-hidden="true"></span>
      } @else {
        <ng-content select="[uiBadgeIcon]" />
      }
      <span #text class="label" [class.sr]="dotOnly()"><ng-content /></span>
      @if (label()) {
        <span class="sr">{{ label() }}</span>
      }
    }
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_h: calc(var(--ui-space-4) + var(--ui-space-0-5) * (1 + var(--_t)));
      --_px: calc(var(--ui-space-1-5) + var(--ui-space-0-5) * var(--_t));
      --_r: var(--ui-badge-radius, calc(var(--ui-space-1) + var(--ui-radius-full) * var(--_t)));
      --_ink: var(--ui-text-muted);
      --_tint: var(--ui-bg-muted);
      display: inline-flex;
      align-items: center;
      gap: var(--ui-space-1);
      flex-shrink: 0;
      box-sizing: border-box;
      block-size: var(--_h);
      max-inline-size: 100%;
      padding-inline: var(--_px);
      border-radius: var(--_r);
      outline: 1px solid transparent;
      outline-offset: -1px;
      background: var(--_tint);
      color: var(--_ink);
      font-family: var(--ui-font-sans);
      font-size: var(--ui-text-xs);
      line-height: var(--ui-leading-xs);
      font-weight: var(--ui-weight-medium);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      vertical-align: middle;
    }
    :host([data-size='md']) {
      --_h: calc(var(--ui-space-5) + var(--ui-space-0-5) * var(--_t));
      --_px: calc(var(--ui-space-1-5) + 1px + var(--ui-space-0-5) * var(--_t));
      --_r: var(--ui-badge-radius, calc(var(--ui-space-1) + 1px + var(--ui-radius-full) * var(--_t)));
      gap: calc(var(--ui-space-1) + 1px);
      font-size: var(--ui-text-sm);
    }
    :host([data-tone='info']) { --_ink: var(--ui-info); --_tint: var(--ui-info-soft); }
    :host([data-tone='success']) { --_ink: var(--ui-success); --_tint: var(--ui-success-soft); }
    :host([data-tone='warning']) { --_ink: var(--ui-warning); --_tint: var(--ui-warning-soft); }
    :host([data-tone='danger']) { --_ink: var(--ui-danger); --_tint: var(--ui-danger-soft); }
    :host([data-tone='purple']) { --_ink: var(--ui-purple); --_tint: var(--ui-purple-soft); }
    :host([data-tone='accent']) { --_ink: var(--ui-accent); --_tint: var(--ui-accent-soft); }
    :host([data-lead]) { padding-inline-start: calc(var(--_px) - var(--ui-space-0-5)); }
    :host([data-count]) {
      justify-content: center;
      min-inline-size: var(--_h);
      padding-inline: calc(var(--ui-space-1) + 1px + 1px * var(--_t));
      border-radius: var(--ui-radius-full);
    }
    :host([data-empty]) { display: none; }
    :host([data-dot-only]) { position: relative; justify-content: center; inline-size: var(--_h); padding: 0; border-radius: var(--ui-radius-full); }
    .label { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; }
    .dot {
      position: relative;
      flex: none;
      inline-size: var(--ui-space-1-5);
      block-size: var(--ui-space-1-5);
      margin-inline: 1px;
      border-radius: 50%;
      background: currentColor;
    }
    .live::after {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: inherit;
      background: currentColor;
      opacity: 0;
      animation: ui-ping var(--ui-badge-pulse, 1800ms) ease-out infinite;
    }
    :host ::ng-deep .ui-badge-icon {
      flex: none;
      inline-size: var(--ui-icon-xs);
      block-size: var(--ui-icon-xs);
      color: inherit;
    }
    .sr {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    @media (prefers-reduced-motion: reduce) {
      .live::after { display: none; }
    }
    @container style(--ui-motion-scale: 0) {
      .live::after { display: none; }
    }
    @media (forced-colors: active) {
      .dot { forced-color-adjust: none; background: CanvasText; }
      .live::after { display: none; }
    }
  `,
})
export class UiBadge {
  /** Color and meaning: neutral, info (running), success (done), warning (needs you), danger (failed), purple (a kind, like Beta), accent (brand). */
  readonly tone = input<BadgeTone>('neutral');
  /** `sm` on rows, `md` next to larger text. */
  readonly size = input<BadgeSize>('sm');
  /** A small dot in the tone's color before the text. */
  readonly dot = input(false, { transform: booleanAttribute });
  /** The dot pulses softly, for something running right now. Shows the dot. */
  readonly live = input(false, { transform: booleanAttribute });
  /** Only the dot, on a round tint as tall as the badge, for narrow places. The text is still read by screen readers. A count stays a count. */
  readonly dotOnly = input(false, { transform: booleanAttribute });
  /** Makes it a round count instead of text. Never below 0; above `max` it reads "99+". */
  readonly count = input<number | undefined, number | string | null | undefined>(undefined, { transform: toCount });
  /** Highest count shown in full. */
  readonly max = input(99, { transform: numberAttribute });
  /** Spoken meaning of a count ("128 waiting"), or of a dot or icon with no text ("Online"). */
  readonly label = input<string>();

  private readonly format = formatFor(inject(LOCALE_ID));
  protected readonly icon = contentChild(UiBadgeIcon);
  protected readonly dotted = computed(() => this.dot() || this.live() || this.dotOnly());
  protected readonly countText = computed(() => {
    const n = this.count();
    if (n === undefined || Number.isNaN(n)) return null;
    const max = this.max();
    return n > max ? `${this.format.format(max)}+` : this.format.format(Math.max(0, Math.floor(n)));
  });

  private readonly text = viewChild<ElementRef<HTMLElement>>('text');
  private readonly blank = signal(false);
  protected readonly empty = computed(() => this.countText() === null && !this.dotted() && !this.icon() && this.blank());

  constructor() {
    afterEveryRender({
      read: () => {
        if (this.countText() !== null || this.dotted() || this.icon()) return;
        const el = this.text()?.nativeElement;
        this.blank.set(!!el && !el.textContent?.trim() && el.childElementCount === 0);
      },
    });
  }
}
