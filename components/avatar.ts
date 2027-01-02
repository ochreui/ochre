// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Avatar, from Ochre (https://ochreui.dev).
 * Needs ochre.css (the --ui-* tokens and the ui-wave keyframes), which `npx ochreui init` adds once.
 *
 * <ui-avatar> is a person's picture or initials on their own soft color, a square for a workspace,
 * or an agent's 3 x 3 pixel mark. `<svg uiAvatarIcon>` inside replaces the initials. <ui-avatar-group> overlaps avatars and ends in "+N".
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-avatar-ring   gap around status dots and grouped avatars; match the background (default --ui-bg-surface)
 *   --ui-avatar-wave   one cycle of a working agent's ripple (default 1200ms; still with reduced motion)
 */
import {
  Component,
  Directive,
  ElementRef,
  LOCALE_ID,
  afterNextRender,
  booleanAttribute,
  computed,
  contentChild,
  contentChildren,
  forwardRef,
  inject,
  input,
  linkedSignal,
  viewChild,
} from '@angular/core';

export type AvatarSize = 20 | 22 | 24 | 28 | 32 | 36 | 40;
export type AvatarShape = 'circle' | 'square';
export type AvatarStatus = 'online' | 'away' | 'busy';
export type AvatarKind = 'person' | 'agent';

const HUES = ['blue', 'green', 'amber', 'orange', 'red', 'pink', 'purple', 'teal', 'cyan'];
const SUFFIX = /^(jr|sr|ii|iii|iv|phd|esq)\.?,?$/i;
const SHORT_SUFFIX = /^(v|vi|md)\.?,?$/i;
const PICTOGRAPH = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;
const LEADING = /^[^\p{L}\p{N}\p{Extended_Pictographic}\p{Regional_Indicator}]+/u;
const toCount = (v: number | string | undefined): number | undefined => {
  const n = v === undefined || v === '' ? NaN : Math.floor(Number(v));
  return Number.isNaN(n) ? undefined : Math.max(0, n);
};
const toSize = (v: AvatarSize | `${AvatarSize}` | number | string | undefined): AvatarSize | undefined =>
  v === undefined || v === '' ? undefined : ([20, 22, 24, 28, 32, 36, 40].includes(+v) ? (+v as AvatarSize) : 32);

function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

let segmenter: Intl.Segmenter | undefined;
function firstGrapheme(text: string): string {
  if (typeof Intl.Segmenter !== 'function') return Array.from(text)[0] ?? '';
  segmenter ??= new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  for (const s of segmenter.segment(text)) return s.segment;
  return '';
}

/** Up to two initials, from the first and last word, skipping leading punctuation and suffixes like Jr. or III. */
export function initialsOf(name: string, locale?: string): string {
  const all = name
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(LEADING, ''))
    .filter(Boolean);
  const words = all.filter((w, i) => i === 0 || !(SUFFIX.test(w) || (all.length > 2 && SHORT_SUFFIX.test(w))));
  if (!words.length) return '';
  const first = firstGrapheme(words[0]);
  if (PICTOGRAPH.test(first)) return first;
  const last = words.length > 1 ? firstGrapheme(words[words.length - 1]) : '';
  return (first + (PICTOGRAPH.test(last) ? '' : last)).toLocaleUpperCase(locale);
}

@Component({
  selector: 'ui-avatar-group',
  host: { role: 'group', '[attr.data-size]': 'size()', '[style.--_s.px]': 'size()' },
  template: `
    <ng-content />
    @if (more() > 0) {
      <span class="more" role="img" [class.alone]="shown() === 0" [attr.aria-label]="moreLabel()(more())">{{ moreText() }}</span>
    }
  `,
  styles: `
    :host { display: inline-flex; align-items: center; vertical-align: middle; }
    .more {
      display: grid;
      place-items: center;
      box-sizing: border-box;
      min-inline-size: var(--_s);
      block-size: var(--_s);
      margin-inline-start: calc(var(--_s) * -0.25);
      padding-inline: var(--ui-space-1);
      border-radius: var(--ui-radius-full);
      box-shadow: 0 0 0 2px var(--ui-avatar-ring, var(--ui-bg-surface));
      outline: 1px solid transparent;
      background: var(--ui-bg-muted);
      color: var(--ui-text-muted);
      font-size: calc(var(--_s) * 3 / 8);
      line-height: 1;
      font-weight: calc(var(--ui-weight-medium) + 100 * var(--ui-look-tray, 0));
      font-variant-numeric: tabular-nums;
      user-select: none;
    }
    .alone { margin-inline-start: 0; }
    :host([data-size='20']) .more { font-size: calc(var(--_s) * 9 / 20); }
    :host(:is([data-size='22'], [data-size='24'])) .more { font-size: calc(var(--_s) * 5 / 12); }
  `,
})
export class UiAvatarGroup {
  /** How many avatars show before the rest becomes "+N". */
  readonly max = input<number, number | string>(4, { transform: (v) => toCount(v) ?? 4 });
  /** Size of every avatar inside, and of the "+N" chip. */
  readonly size = input<AvatarSize, AvatarSize | `${AvatarSize}`>(32, { transform: (v) => toSize(v) ?? 32 });
  /** The full count when only the first few avatars are passed in. */
  readonly total = input<number | undefined, number | string | undefined>(undefined, { transform: toCount });
  /** Spoken name of the "+N" chip. */
  readonly moreLabel = input<(n: number) => string>((n) => `${n} more`);

  private readonly items = contentChildren(forwardRef(() => UiAvatar), { descendants: true });
  readonly position = computed(() => new Map(this.items().map((a, i) => [a, i])));
  readonly shown = computed(() => Math.min(this.items().length, this.max()));
  protected readonly more = computed(() => Math.max(this.total() ?? 0, this.items().length) - this.shown());
  protected readonly moreText = computed(() => (this.more() > 99 ? '99+' : `+${this.more()}`));
}

/** An icon in place of the initials, such as an envelope for someone invited: `<ui-avatar [seed]="id"><svg uiAvatarIcon …/></ui-avatar>`. */
@Directive({ selector: 'svg[uiAvatarIcon]', host: { 'aria-hidden': 'true', style: 'inline-size: 50%; block-size: 50%' } })
export class UiAvatarIcon {}

@Component({
  selector: 'ui-avatar',
  host: {
    '[attr.role]': 'hidden() ? null : "img"',
    '[attr.aria-label]': 'hidden() ? null : spoken()',
    '[attr.aria-hidden]': 'hidden() ? "true" : null',
    '[attr.hidden]': 'overflow() ? "" : null',
    '[attr.data-shape]': 'shapeOf()',
    '[attr.data-size]': 'sizeOf()',
    '[attr.data-grouped]': 'index() >= 0 ? "" : null',
    '[attr.data-anon]': 'cleanName() || (icon() && seed()) ? null : ""',
    '[attr.data-overlap]': 'index() > 0 ? "" : null',
    '[attr.data-bare]': 'alone() ? "" : null',
    '[style.--_s.px]': 'sizeOf()',
    '[style.font-size]': 'sizeOf() === 28 ? "11px" : null',
    '[style.--_hue]': '"var(--ui-hue-" + hue() + ")"',
    '[style.--_mark]': 'color() || null',
  },
  template: `
    <span class="face" [class.edge]="agentTile() || pictured()">
      @if (agentTile()) {
        <span class="mark" [class.working]="working()" aria-hidden="true">
          @for (cell of pattern(); track $index) {
            <i [class.on]="cell" [style.--_d]="($index % 3) + ($index - ($index % 3)) / 3"></i>
          }
        </span>
      } @else if (icon()) {
        <ng-content select="svg[uiAvatarIcon]" />
      } @else if (initials()) {
        <span aria-hidden="true">{{ initials() }}</span>
      } @else {
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="9" r="3.5" /><path d="M5.5 19a6.5 6.5 0 0 1 13 0" /></svg>
      }
      @if (src() && !failed()) {
        <img #img [src]="src()" alt="" loading="lazy" decoding="async" draggable="false" [class.in]="loaded()" (load)="loaded.set(true)" (error)="failed.set(true)" />
      }
    </span>
    @if (status(); as s) {
      <span class="dot" [attr.data-status]="s" aria-hidden="true"></span>
    }
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_ring: var(--ui-avatar-ring, var(--ui-bg-surface));
      position: relative;
      display: inline-grid;
      flex-shrink: 0;
      inline-size: var(--_s);
      block-size: var(--_s);
      vertical-align: middle;
      user-select: none;
      font-size: calc(var(--_s) * 3 / 8);
      line-height: 1;
      font-weight: calc(var(--ui-weight-medium) + 100 * var(--_t));
    }
    :host([data-size='20']) { font-size: calc(var(--_s) * 9 / 20); }
    :host(:is([data-size='22'], [data-size='24'])) { font-size: calc(var(--_s) * 5 / 12); }
    :host([hidden]) { display: none; }
    :host([data-overlap]) { margin-inline-start: calc(var(--_s) * -0.25); }
    .face {
      position: relative;
      display: grid;
      place-items: center;
      overflow: hidden;
      border-radius: 50%;
      outline: 1px solid transparent;
      outline-offset: -1px;
      background: color-mix(in srgb, var(--_hue) 18%, var(--ui-bg-surface));
      color: color-mix(in srgb, var(--_hue) 55%, var(--ui-text));
    }
    .face > * { grid-area: 1 / 1; }
    :host([data-shape='square']) .face { border-radius: calc(var(--_s) * (0.25 + 0.05 * var(--_t))); }
    :host([data-grouped]) .face { box-shadow: 0 0 0 2px var(--_ring); }
    .edge::after {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: inherit;
      box-shadow: inset 0 0 0 calc(0.5px + 0.5px * var(--_t)) var(--ui-hairline);
    }
    :host([data-anon]) .face:not(.edge) { background: var(--ui-bg-muted); color: var(--ui-icon); }
    svg { inline-size: 60%; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; }
    img { inline-size: 100%; block-size: 100%; object-fit: cover; opacity: 0; transition: opacity var(--ui-duration-2) var(--ui-ease-out); }
    img.in { opacity: 1; }
    .mark { display: grid; grid-template-columns: repeat(3, 1fr); gap: calc(var(--_s) / 16); inline-size: 50%; aspect-ratio: 1; }
    .mark i { border-radius: 25%; background: var(--_mark, var(--ui-hue-blue)); opacity: 0; }
    .mark i.on { opacity: 1; }
    .edge:has(.mark) { background: var(--ui-bg-surface); }
    :host(:is([data-size='22'], [data-bare])) .mark { gap: 1.5px; inline-size: 12px; }
    :host([data-size='36']) .mark { gap: 2px; inline-size: 16px; }
    :host(:is([data-size='22'], [data-size='36'])[data-shape='square']) .face:has(.mark) { border-radius: 6px; }
    :host([data-bare]) .face { border-radius: 4px; background: none; }
    :host([data-bare]) .face::after { content: none; }
    @media (prefers-reduced-motion: no-preference) {
      .working i { opacity: 1; animation: ui-wave var(--ui-avatar-wave, 1200ms) ease-in-out calc(var(--_d) * 120ms) infinite both; }
    }
    @container style(--ui-motion-scale: 0) {
      .working i { opacity: 0; animation: none; }
    }
    .dot {
      position: absolute;
      inset-inline-end: 0;
      inset-block-end: 0;
      inline-size: calc(var(--_s) * 0.28);
      inline-size: round(calc(var(--_s) * 0.28), 1px);
      aspect-ratio: 1;
      border-radius: 50%;
      box-shadow: 0 0 0 1.5px var(--_ring);
      background: var(--ui-success);
    }
    .dot[data-status='away'] { background: var(--ui-warning); }
    .dot[data-status='busy'] { background: var(--ui-danger); }
    @media (forced-colors: active) {
      .mark i.on, .dot, .dot[data-status] { forced-color-adjust: none; background: CanvasText; }
      .dot { box-shadow: 0 0 0 1.5px Canvas; }
    }
  `,
})
export class UiAvatar {
  /** Who it is: the initials, the spoken name and, unless `seed` is set, the color. Without it the avatar is hidden from screen readers. */
  readonly name = input<string>();
  /** Picture URL. The initials show while it loads and stay if it fails. */
  readonly src = input<string>();
  /** Width and height in px. A group's size wins. */
  readonly size = input<AvatarSize | undefined, AvatarSize | `${AvatarSize}` | undefined>(undefined, { transform: toSize });
  /** Circle for people, a rounded square for workspaces, teams and agents. */
  readonly shape = input<AvatarShape>();
  /** A dot on the corner, also added to the spoken name. */
  readonly status = input<AvatarStatus>();
  /** `agent` draws a 3 x 3 pixel mark instead of initials. A `src` still wins. */
  readonly kind = input<AvatarKind>('person');
  /** What the color and the agent's pattern come from. Pass a stable id so a rename keeps them. */
  readonly seed = input<string>();
  /** Agent only: the mark's color, any CSS color. */
  readonly color = input<string>();
  /** Agent only: the squares ripple while it works. */
  readonly working = input(false, { transform: booleanAttribute });
  /** Agent only: the mark alone, 16px, without its tile, for a tight row. `size` then does nothing; inside a group it is ignored. */
  readonly bare = input(false, { transform: booleanAttribute });
  /** Spoken words for each status. */
  readonly statusLabels = input<Record<AvatarStatus, string>>({ online: 'online', away: 'away', busy: 'busy' });
  /** Hide it from screen readers when the name is written next to it: `aria-hidden="true"` or `[aria-hidden]="…"`. */
  readonly ariaHidden = input(false, { alias: 'aria-hidden', transform: booleanAttribute });
  /** Replaces the spoken name and status. */
  readonly ariaLabel = input<string>(undefined, { alias: 'aria-label' });

  private readonly group = inject(UiAvatarGroup, { optional: true });
  private readonly locale = inject(LOCALE_ID);
  protected readonly icon = contentChild(UiAvatarIcon);
  private readonly img = viewChild<ElementRef<HTMLImageElement>>('img');

  protected readonly index = computed(() => this.group?.position().get(this) ?? -1);
  protected readonly alone = computed(() => this.bare() && this.kind() === 'agent' && this.index() < 0);
  protected readonly sizeOf = computed(() => (this.index() >= 0 ? this.group!.size() : this.alone() ? 16 : (this.size() ?? 32)));
  protected readonly shapeOf = computed(() => this.shape() ?? (this.kind() === 'agent' ? 'square' : 'circle'));
  protected readonly overflow = computed(() => this.index() >= 0 && this.index() >= this.group!.shown());
  protected readonly cleanName = computed(() => this.name()?.trim() ?? '');
  protected readonly hidden = computed(() => this.ariaHidden() || !(this.ariaLabel() || this.cleanName()));
  protected readonly spoken = computed(() => {
    const status = this.status();
    return this.ariaLabel() || (status ? `${this.cleanName()}, ${this.statusLabels()[status]}` : this.cleanName());
  });
  protected readonly initials = computed(() => initialsOf(this.cleanName(), this.locale));
  private readonly code = computed(() => hash(this.seed() || this.cleanName()));
  protected readonly hue = computed(() => HUES[this.code() % HUES.length]);
  protected readonly pictured = computed(() => !!this.src() && this.loaded() && !this.failed());
  protected readonly agentTile = computed(() => this.kind() === 'agent' && !this.pictured());
  protected readonly pattern = computed(() => {
    let bits = (this.code() >>> 7) & 0x1ff;
    let on = 0;
    for (let b = bits; b; b &= b - 1) on++;
    if (on < 4) bits |= 0b101010101;
    return Array.from({ length: 9 }, (_, i) => !!(bits & (1 << i)));
  });

  protected readonly loaded = linkedSignal({ source: this.src, computation: () => false });
  protected readonly failed = linkedSignal({ source: this.src, computation: () => false });

  constructor() {
    afterNextRender({
      read: () => {
        const img = this.img()?.nativeElement;
        if (img?.complete) (img.naturalWidth ? this.loaded : this.failed).set(true);
      },
    });
  }
}
