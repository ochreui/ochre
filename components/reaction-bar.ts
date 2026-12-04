// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Reaction Bar, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens and the ui-rise keyframes), which `npx ochreui init` adds once.
 *
 * <ui-reaction-bar>
 *   <button uiReaction="like" [(pressed)]="liked" [(count)]="likes"></button>
 *   <button uiReaction="comment" [(count)]="comments"></button>
 *   <button uiReaction="share" [count]="0"></button>
 * </ui-reaction-bar>
 * Each action is your own <button>: a toggle with aria-pressed and a public count. A click flips it,
 * adds or removes one, pops the icon and rolls only the digits that changed.
 * Built-in icons for like, comment, repost and share; any other kind takes your <svg> and a label.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-reaction-bar-on        pressed colour, every action (default: blue); Clean look
 *   --ui-reaction-bar-like      pressed like    (default: pink)        with data-ui-look="tray"
 *   --ui-reaction-bar-comment   pressed comment (default: sky blue)    with data-ui-look="tray"
 *   --ui-reaction-bar-repost    pressed repost  (default: purple)      with data-ui-look="tray"
 *   --ui-reaction-bar-share     pressed share and custom kinds (default: ink) with data-ui-look="tray"
 */
import {
  Component,
  DestroyRef,
  ElementRef,
  LOCALE_ID,
  afterNextRender,
  booleanAttribute,
  computed,
  inject,
  input,
  isDevMode,
  model,
  output,
  viewChild,
} from '@angular/core';

export type ReactionKind = 'like' | 'comment' | 'repost' | 'share' | (string & {});

export interface ReactionLabels {
  /** Name of the group. */
  group: string;
  /** Action names by kind: "Like". */
  names: Record<string, string>;
  /** Count nouns by kind and plural category: `{ one: 'like', other: 'likes' }`. */
  units: Record<string, Partial<Record<Intl.LDMLPluralRule, string>>>;
  /** The spoken name when there is a count. `{name}`, `{count}` and `{unit}` are filled in. */
  withCount: string;
}

export interface ReactionToggle {
  pressed: boolean;
  count: number | null;
}

const LABELS: ReactionLabels = {
  group: 'Reactions',
  names: { like: 'Like', comment: 'Comment', repost: 'Repost', share: 'Share' },
  units: {
    like: { one: 'like', other: 'likes' },
    comment: { one: 'comment', other: 'comments' },
    repost: { one: 'repost', other: 'reposts' },
    share: { one: 'share', other: 'shares' },
  },
  withCount: '{name}, {count} {unit}',
};

@Component({
  selector: 'ui-reaction-bar',
  host: {
    role: 'group',
    '[attr.aria-label]': 'ariaLabel() ?? texts().group',
  },
  template: '<ng-content />',
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      inline-size: fit-content;
      max-inline-size: 100%;
      box-sizing: border-box;
      gap: calc(var(--ui-space-1) - 2px * var(--_t));
      padding: calc(var(--ui-space-1) * var(--_t)) calc(var(--ui-space-2-5) * var(--_t));
      border-radius: var(--ui-radius-full);
      background: color-mix(in srgb, var(--ui-bg-surface) calc(var(--_t) * 100%), transparent);
    }
    @container style(--ui-look-tray: 1) { :host { box-shadow: var(--ui-shadow-md); } }
    @media (pointer: coarse) {
      :host { gap: calc(var(--ui-space-1-5) - 4px * var(--_t)); }
    }
    @media (forced-colors: active) {
      @container style(--ui-look-tray: 1) { :host { outline: 1px solid CanvasText; } }
    }
  `,
})
export class UiReactionBar {
  /** Overrides the group name, "Reactions" by default. */
  readonly ariaLabel = input<string>(undefined, { alias: 'aria-label' });
  /** Translations of the group name, the action names and the count nouns. Merged over the English defaults. */
  readonly labels = input<Partial<ReactionLabels>>({});
  /** Turns a count into its text, for every action in the bar, e.g. `n => compact.format(n)`. Default: the locale's grouping, "1,284". */
  readonly format = input<(n: number) => string>();

  readonly texts = computed<ReactionLabels>(() => {
    const l = this.labels();
    return { ...LABELS, ...l, names: { ...LABELS.names, ...l.names }, units: { ...LABELS.units, ...l.units } };
  });
}

@Component({
  selector: 'button[uiReaction]',
  host: {
    type: 'button',
    style: 'display: inline-flex; align-items: center; justify-content: center; flex: none; box-sizing: border-box; -webkit-tap-highlight-color: transparent',
    '[attr.data-kind]': 'kind()',
    '[attr.aria-pressed]': 'pressed()',
    '[attr.aria-label]': 'spoken()',
    '(click)': 'toggle()',
  },
  template: `
    <span class="ic" style="display: grid; aspect-ratio: 1" #ic>
      @switch (kind()) {
        @case ('like') {
          <svg viewBox="0 0 24 24" aria-hidden="true"><path class="f" d="M12 21.36c-.59 0-9.95-5.38-9.95-12.4A5.38 5.38 0 0 1 12 5.92a5.38 5.38 0 0 1 9.95 3.04c0 7.02-9.36 12.4-9.95 12.4Z" /></svg>
        }
        @case ('comment') {
          <svg viewBox="0 0 24 24" aria-hidden="true"><path class="f" d="M3.34 16.45a9.95 9.95 0 1 1 3.74 3.63l-5.03 1.87Z" /></svg>
        }
        @case ('repost') {
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m16.5 3.5 3 3-3 3" /><path d="M4.5 11.5v-1a4 4 0 0 1 4-4h11" /><path d="m7.5 20.5-3-3 3-3" /><path d="M19.5 12.5v1a4 4 0 0 1-4 4h-11" /></svg>
        }
        @case ('share') {
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 3.5 10.2 13.8" /><path d="M20.5 3.5 14 20.5l-3.8-6.7-6.7-3.8Z" /></svg>
        }
        @default {
          <ng-content />
        }
      }
    </span>
    <span class="n" aria-hidden="true" style="flex: none; overflow: hidden; white-space: nowrap; font-variant-numeric: tabular-nums" #clip>
      <span class="row" style="display: inline-flex" #row><span dir="ltr">@for (c of chars(); track c.key) {<span class="d" style="display: inline-block">{{ c.ch }}</span>}</span></span>
    </span>
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_h: calc(var(--ui-control-h-sm)*(1 - var(--_t)) + (var(--ui-space-10) + var(--ui-space-0-5))*var(--_t));
      --_px: calc(var(--ui-space-2) + 2px*var(--_t));
      --_e: cubic-bezier(.8, 0, .2, 1);
      --_d: calc((160ms + 40ms*var(--_t))*var(--ui-motion-scale));
      --_ink: color-mix(in srgb, var(--ui-text) 82%, var(--ui-bg-surface));
      --_sky: color-mix(in srgb, var(--ui-cyan-dark) 70%, var(--ui-blue-dark));
      --_k: var(--ui-reaction-bar-share, var(--ui-text));
      --_on: color-mix(in srgb, var(--_k) calc(var(--_t)*100%), var(--ui-reaction-bar-on, light-dark(var(--ui-hue-blue), var(--_sky))));
      --_c: color-mix(in srgb, var(--_ink) calc(var(--_t)*100%), var(--ui-text-muted));
      --_i: color-mix(in srgb, var(--_ink) calc(var(--_t)*100%), color-mix(in srgb, var(--ui-text-muted) 75%, var(--ui-bg-surface)));
      --_w: color-mix(in srgb, var(--ui-text) calc(3.5% + 1%*var(--_t)), transparent);
      --_tint: color-mix(in srgb, light-dark(color-mix(in srgb, var(--_on) 50%, transparent), var(--_on)) calc(12% - 12%*var(--_t)), transparent);
      --_ring: color-mix(in srgb, var(--ui-text) 7%, transparent);
      block-size: var(--_h);
      min-inline-size: calc(var(--_h)*var(--_t));
      margin: 0;
      padding: 0 var(--_px);
      border: 0;
      border-radius: calc(var(--ui-radius-sm) + var(--ui-radius-full)*var(--_t));
      background: var(--_bg, transparent);
      box-shadow: inset 0 0 0 .5px color-mix(in srgb, var(--_ring) calc(100% - var(--_t)*100%), transparent);
      font: var(--ui-weight-medium) calc(var(--ui-text-base) + 1px*var(--_t))/var(--ui-leading-base) var(--ui-font-sans);
      cursor: pointer;
      transition: calc(160ms*var(--ui-motion-scale)) var(--ui-ease-out);
      transition-property: background-color, box-shadow;
    }
    :host([data-kind='like']) { --_k: var(--ui-reaction-bar-like, light-dark(oklch(from var(--ui-hue-pink) calc(l + .035) calc(c*1.09) calc(h + 6)), var(--ui-hue-pink))); }
    :host([data-kind='comment']) { --_k: var(--ui-reaction-bar-comment, var(--_sky)); }
    :host([data-kind='repost']) { --_k: var(--ui-reaction-bar-repost, light-dark(oklch(from var(--ui-hue-purple) calc(l + .06) calc(c*1.26) h), var(--ui-hue-purple))); }
    :host([aria-pressed='true']) {
      --_c: var(--_on);
      --_i: var(--_on);
      --_ring: color-mix(in srgb, var(--_on) 45%, transparent);
      --_bg: var(--_tint);
      --_id: 0s;
    }
    @media (hover: hover) {
      :host(:not(:disabled):hover) { --_bg: var(--_w); }
      :host(:not(:disabled, [aria-pressed='true']):hover) {
        --_c: color-mix(in srgb, var(--_ink) calc(var(--_t)*100%), var(--ui-text));
        --_i: var(--_c);
      }
      :host([aria-pressed='true']:not(:disabled):hover) { --_bg: color-mix(in srgb, var(--_w) calc(var(--_t)*100%), var(--_tint)); }
    }
    :host(:focus-visible) { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    :host(:disabled) { opacity: var(--ui-disabled-opacity); cursor: default; }
    .ic {
      inline-size: calc(var(--ui-icon-md) + 6px*var(--_t));
      color: var(--_i);
      transition: color var(--_id, var(--_d)) var(--ui-ease-out);
    }
    .ic ::ng-deep svg {
      inline-size: 100%;
      block-size: 100%;
      fill: none;
      stroke: currentColor;
      stroke-width: calc(1.65 - .05*var(--_t));
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    :host([aria-pressed='true']) .f { fill: currentColor; }
    .n {
      block-size: var(--ui-leading-base);
      color: var(--_c);
      transition: width calc(400ms*var(--ui-motion-scale)) var(--_e), color var(--_d) var(--ui-ease-out);
    }
    .row { padding-inline: var(--ui-space-1-5) calc(2px - 2px*var(--_t)); }
    .d {
      --ui-rise-distance: calc(var(--ui-leading-base)*.7);
      animation: ui-rise calc(400ms*var(--ui-motion-scale)) var(--_e) both;
    }
    @media (pointer: coarse) {
      :host { --_px: var(--ui-space-2-5); }
    }
    @media (forced-colors: active) {
      :host { outline: 1px solid CanvasText; outline-offset: -1px; }
      :host([aria-pressed='true']:not(:disabled)) { forced-color-adjust: none; background: Highlight; --_c: HighlightText; --_i: HighlightText; }
      :host(:disabled) { outline-color: GrayText; color: GrayText; }
    }
  `,
})
export class UiReaction {
  /** `like`, `comment`, `repost` or `share` draw their own icon; any other kind shows the `<svg>` you put inside. */
  readonly kind = input.required<ReactionKind>({ alias: 'uiReaction' });
  /** On or off, as `aria-pressed`. Bind it two-way: `[(pressed)]`. */
  readonly pressed = model(false);
  /** The public count. `0` hides the number until someone reacts; `null` keeps it hidden and unchanged. */
  readonly count = model<number | null>(null);
  /** The action's name. Built-in kinds have one; a custom kind needs it. */
  readonly label = input<string>();
  /** Turns the count into its text. Default: the bar's `format`, else the locale's grouping. */
  readonly format = input<(n: number) => string>();
  /** When on, a click flips `pressed` and adds or removes one itself. Off: it only emits `toggled`, and you set both. */
  readonly optimistic = input(true, { transform: booleanAttribute });
  /** After a click, with the new state and count. */
  readonly toggled = output<ReactionToggle>();

  private readonly bar = inject(UiReactionBar, { optional: true });
  private readonly el = inject<ElementRef<HTMLButtonElement>>(ElementRef).nativeElement;
  private readonly locale = inject(LOCALE_ID);
  private readonly ic = viewChild.required<ElementRef<HTMLElement>>('ic');
  private readonly clip = viewChild.required<ElementRef<HTMLElement>>('clip');
  private readonly row = viewChild.required<ElementRef<HTMLElement>>('row');

  private readonly texts = computed(() => this.bar?.texts() ?? LABELS);
  private readonly fmt = computed(() => {
    const own = this.format() ?? this.bar?.format();
    if (own) return own;
    const nf = new Intl.NumberFormat(this.locale);
    return (n: number) => nf.format(n);
  });
  private readonly plural = computed(() => new Intl.PluralRules(this.locale));
  private readonly name = computed(() => this.label() ?? this.texts().names[this.kind()] ?? '');
  private readonly text = computed(() => {
    const n = this.count();
    return n ? this.fmt()(n) : '';
  });
  protected readonly chars = computed(() => {
    const s = [...this.text()];
    return s.map((ch, i) => ({ ch, key: `${s.length}.${i}.${ch}` }));
  });
  protected readonly spoken = computed(() => {
    const n = this.count();
    const name = this.name();
    if (!n) return name || null;
    const l = this.texts();
    const unit = l.units[this.kind()];
    const word = unit?.[this.plural().select(n)] ?? unit?.other ?? '';
    return l.withCount.replace('{name}', name).replace('{count}', this.text()).replace('{unit}', word).trim();
  });

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      if (isDevMode() && !this.name() && !this.el.hasAttribute('aria-label')) {
        console.warn(`ui-reaction: give the "${this.kind()}" action a label.`, this.el);
      }
      const clip = this.clip().nativeElement;
      const fit = () => {
        const row = this.row().nativeElement;
        clip.style.width = this.text() ? `${row.getBoundingClientRect().width / (row.currentCSSZoom || 1)}px` : '0px';
      };
      fit();
      if (typeof ResizeObserver === 'undefined') return;
      const ro = new ResizeObserver(fit);
      ro.observe(this.row().nativeElement);
      destroy.onDestroy(() => ro.disconnect());
    });
  }

  protected toggle() {
    const on = !this.pressed();
    const was = this.count();
    const count = Math.max(0, (was ?? 0) + (on ? 1 : -1));
    if (this.optimistic()) {
      this.pressed.set(on);
      if (was !== null) this.count.set(count);
    }
    this.pop();
    this.toggled.emit({ pressed: on, count: was === null ? null : count });
  }

  private pop() {
    const scale = parseFloat(this.el.ownerDocument.defaultView?.getComputedStyle(this.el).getPropertyValue('--ui-motion-scale') ?? '');
    const k = Number.isNaN(scale) ? 1 : scale;
    if (!k) return;
    const e = 'ease-in-out';
    this.ic().nativeElement.animate?.(
      [{ scale: 1, easing: e }, { scale: 0.75, offset: 0.35, easing: e }, { scale: 1.12, offset: 0.65, easing: e }, { scale: 1 }],
      { duration: 320 * k },
    );
  }
}
