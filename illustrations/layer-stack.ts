// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Layer Stack, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens), which `npx ochreui init` adds once.
 *
 * <ui-layer-stack [items]="layers" [(index)]="layer" (picked)="track($event)" />
 * An isometric stack of up to five plates beside a vertical list. The chosen entry lifts its plate out of the stack
 * in the accent colour, with its icon and a soft glow, while a card glides behind it in the list. It steps through
 * the entries by itself, pauses on hover and focus, and stays put once someone picks an entry. It scales as one
 * picture (3 : 2, at most 560px wide), pauses off-screen and in hidden tabs, and with reduced motion it stays still
 * and changes at once.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-layer-stack-accent   chosen plate, icon, glow and title (default: the accent)
 *   --ui-layer-stack-face     unchosen plate faces (default: 60 % surface light, 4 % ink dark)
 *   --ui-layer-stack-edge     unchosen plate edges (default: a faint ink wash, half opaque in dark mode)
 *   --ui-layer-stack-tray     list tray (default: a step off the page)
 *   --ui-layer-stack-card     card behind the chosen entry (default: the surface)
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  isDevMode,
  model,
  numberAttribute,
  output,
  signal,
  untracked,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export type LayerStackIcon = 'bolt' | 'database' | 'plug' | 'spark' | 'pulse';

export interface LayerStackItem {
  /** The entry's title; it wraps to a second line when it needs to. */
  title: string;
  /** A short word at the end of the row. */
  hint?: string;
  /** The line glyph drawn on the plate when the entry is chosen. */
  icon?: LayerStackIcon;
}

export interface LayerStackLabels {
  /** The list's accessible name, used when `label` is left out. */
  list: string;
  /** Each entry's accessible name. */
  tab: (title: string, hint: string | undefined) => string;
}

const LABELS: LayerStackLabels = {
  list: 'Layers',
  tab: (title, hint) => (hint ? `${title}, ${hint}` : title),
};

export const LAYER_STACK_ITEMS: readonly LayerStackItem[] = [
  { title: 'Fired by any signal', hint: 'Triggers', icon: 'bolt' },
  { title: 'Fed by your own files', hint: 'Sources', icon: 'database' },
  { title: 'Linked to your toolset', hint: 'SDKs', icon: 'plug' },
  { title: 'Runs on every engine', hint: 'Gateway', icon: 'spark' },
  { title: 'Audited at each turn', hint: 'Feed', icon: 'pulse' },
];

const ICONS: Record<LayerStackIcon, string> = {
  bolt: 'M13.4 2.6 5 13.2h6.4l-1 8.2 8.6-10.6h-6.4z',
  database: 'M5 6c0 1.6 3.1 2.8 7 2.8s7-1.2 7-2.8-3.1-2.8-7-2.8S5 4.4 5 6v12c0 1.6 3.1 2.8 7 2.8s7-1.2 7-2.8V6M5 12c0 1.6 3.1 2.8 7 2.8s7-1.2 7-2.8',
  plug: 'M9 2.8v4.4M15 2.8v4.4M6.4 7.2h11.2v3.4a5.6 5.6 0 0 1-11.2 0zM12 16.2v5',
  spark:
    'M10.5 3c.7 4.3 2.4 6 6.7 6.7-4.3.7-6 2.4-6.7 6.7-.7-4.3-2.4-6-6.7-6.7C8.1 9 9.8 7.3 10.5 3zM18 15.4c.3 1.5.9 2.1 2.4 2.4-1.5.3-2.1.9-2.4 2.4-.3-1.5-.9-2.1-2.4-2.4 1.5-.3 2.1-.9 2.4-2.4z',
  pulse: 'M2.8 12.4h4.3l2.4-5.6 4.8 11 2.6-5.4h4.3',
};

const MAX = 5;
let uid = 0;

@Component({
  selector: 'ui-layer-stack',
  host: {
    '(pointerenter)': 'hover($event, true)',
    '(pointerleave)': 'hover($event, false)',
    '(pointercancel)': 'hover($event, false)',
  },
  template: `
    <div style="position: absolute; inset: 0; container-type: inline-size">
      <svg viewBox="0 0 600 400" aria-hidden="true" focusable="false"
        style="position: absolute; inset: 0; inline-size: 100%; block-size: 100%; overflow: visible">
        <filter [id]="id" x="-60%" y="-100%" width="220%" height="300%"><feGaussianBlur stdDeviation="16" /></filter>
        @for (p of plates(); track p.i) {
          <g class="p" [attr.data-on]="p.on || null" [style.--y]="p.y">
            <ellipse class="g" cx="0" cy="79" rx="70" ry="24" [attr.filter]="'url(#' + id + ')'" />
            <g transform="translate(0 9) matrix(1 .5 -1 .5 0 0)">
              <rect class="e" width="104" height="104" rx="9" />
              <rect class="a ae" width="104" height="104" rx="9" />
            </g>
            <g transform="matrix(1 .5 -1 .5 0 0)">
              <rect class="f" width="104" height="104" rx="9" />
              <rect class="a af" width="104" height="104" rx="9" />
              @if (p.d) {
                <path class="i" transform="translate(34 34) scale(1.5)" [attr.d]="p.d" />
              }
            </g>
          </g>
        }
      </svg>
      <div class="l" role="tablist" aria-orientation="vertical" [attr.aria-label]="name() || null"
        style="position: absolute; top: 50%; left: 54.333cqi; translate: 0 -50%; display: grid; grid-template-columns: minmax(0, 1fr); inline-size: 41.333cqi; box-sizing: border-box; padding: 1.333cqi; border-radius: 3cqi"
        [style.--i]="active()" (keydown)="key($event)" (focusin)="focused.set(true)" (focusout)="blur($event)">
        <span class="c" aria-hidden="true"></span>
        @for (it of list(); track $index; let i = $index) {
          <button type="button" role="tab" class="r" [attr.aria-selected]="i === active()" [tabIndex]="i === active() ? 0 : -1"
            [attr.aria-label]="t().tab(it.title, it.hint)" (click)="pick(i)">
            <span class="t">{{ it.title }}</span>
            @if (it.hint) {
              <span class="h">{{ it.hint }}</span>
            }
          </button>
        }
      </div>
    </div>
  `,
  styles: `
    @layer ui {
      :host { display: block; position: relative; inline-size: min(560px, 100%); aspect-ratio: 3 / 2; }
    }
    :host {
      --_m: var(--ui-motion-scale, 1);
      --_a: var(--ui-layer-stack-accent, var(--ui-accent));
      --_io: cubic-bezier(0.65, 0, 0.25, 1);
      box-sizing: border-box;
      color: var(--ui-text);
      font-family: var(--ui-font-sans);
    }
    :host::before { content: 'x x x x x x x x' / ''; display: block; block-size: 0; overflow: hidden; font-size: 0; word-spacing: 80px; }
    .p { transform: translate(168px, calc(var(--y) * 1px)); transition: transform calc(560ms * var(--_m)) var(--_io); }
    .g {
      opacity: 0;
      fill: light-dark(color-mix(in srgb, var(--_a) 28%, transparent), color-mix(in srgb, var(--_a) 30%, transparent));
      transition: opacity calc(180ms * var(--_m)) ease;
    }
    .e, .f { stroke: var(--ui-hairline); stroke-width: 1; }
    .e { fill: var(--ui-layer-stack-edge, light-dark(color-mix(in srgb, var(--ui-text) 9%, transparent), color-mix(in srgb, var(--ui-bg-canvas) 50%, var(--ui-text) 5%))); }
    .f {
      fill: var(--ui-layer-stack-face, light-dark(color-mix(in srgb, var(--ui-bg-surface) 60%, transparent), color-mix(in srgb, var(--ui-text) 4%, transparent)));
    }
    .a { opacity: 0; transition: opacity calc(180ms * var(--_m)) ease; }
    .ae { fill: light-dark(color-mix(in srgb, var(--_a) 88%, var(--ui-text)), color-mix(in oklab, var(--_a) 76%, var(--ui-bg-canvas))); }
    .af {
      fill: light-dark(color-mix(in srgb, var(--_a) 9%, var(--ui-bg-canvas)), color-mix(in srgb, var(--_a) 20%, var(--ui-bg-canvas)));
      stroke: var(--_a);
      stroke-width: 1.6;
    }
    .i {
      opacity: 0;
      fill: none;
      stroke: var(--_a);
      stroke-width: 1.5;
      stroke-linecap: round;
      stroke-linejoin: round;
      transition: opacity calc(160ms * var(--_m)) ease;
    }
    [data-on] :is(.g, .a, .i) { opacity: 1; transition-duration: calc(240ms * var(--_m)); transition-delay: calc(180ms * var(--_m)); }
    [data-on] .i { transition-delay: calc(260ms * var(--_m)); }
    .l { background: var(--ui-layer-stack-tray, light-dark(var(--ui-bg-subtle), color-mix(in srgb, var(--ui-bg-canvas) 65%, var(--ui-gray-1050)))); }
    .c {
      position: absolute;
      top: 1.333cqi;
      left: 1.333cqi;
      right: 1.333cqi;
      block-size: 8.667cqi;
      border-radius: 2cqi;
      background: var(--ui-layer-stack-card, var(--ui-bg-surface));
      box-shadow: var(--ui-shadow-sm);
      translate: 0 calc(var(--i) * 8.667cqi);
      transition: translate calc(460ms * var(--_m)) var(--_io);
    }
    .r {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1.667cqi;
      box-sizing: border-box;
      inline-size: 100%;
      block-size: 8.667cqi;
      margin: 0;
      padding: 0 2.333cqi;
      border: 0;
      border-radius: 2cqi;
      background: none;
      color: inherit;
      font: inherit;
      line-height: 1.3;
      text-align: start;
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
    }
    .r:focus { outline: 0; }
    .l .r:focus-visible { outline: var(--ui-focus-width, 2px) solid var(--ui-focus-ring); outline-offset: -2px; }
    .t {
      min-inline-size: 0;
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      overflow: clip;
      overflow-clip-margin: 2px;
      text-wrap: balance;
      font-size: 2.333cqi;
      line-height: 1.2;
      font-weight: var(--ui-weight-medium, 500);
      letter-spacing: -0.01em;
      transition: color calc(160ms * var(--_m)) ease;
    }
    [aria-selected='true'] .t { color: var(--_a); transition-delay: calc(160ms * var(--_m)); }
    .h { flex: none; font-size: 2cqi; color: var(--ui-text-muted); }
    @media (forced-colors: active) {
      .c { outline: 1px solid CanvasText; }
      .l { outline: 1px solid transparent; }
    }
  `,
})
export class UiLayerStack {
  /** Up to five entries, top layer first; any more are left out. */
  readonly items = input<readonly LayerStackItem[]>(LAYER_STACK_ITEMS);
  /** The chosen entry. Bind it two-way to follow the autoplay steps and the user's picks. */
  readonly index = model(0);
  /** Time on each entry while it steps by itself, in ms. */
  readonly interval = input(2600, { transform: numberAttribute });
  /** The list's accessible name. Defaults to `labels.list`. */
  readonly label = input<string>();
  /** The list name and the way each entry's name is built, for translation. */
  readonly labels = input<Partial<LayerStackLabels>>({});
  /** Emits the index when the user picks an entry with a click, a tap or a key; never on autoplay steps. */
  readonly picked = output<number>();

  protected readonly id = `ui-layer-stack-${++uid}`;
  protected readonly list = computed(() => this.items().slice(0, MAX));
  protected readonly t = computed(() => ({ ...LABELS, ...this.labels() }));
  protected readonly name = computed(() => this.label() ?? this.t().list);
  protected readonly active = computed(() => {
    const n = this.list().length;
    const i = Math.trunc(Number(this.index()) || 0);
    return n ? Math.min(Math.max(i, 0), n - 1) : 0;
  });
  protected readonly plates = computed(() => {
    const items = this.list();
    const n = items.length;
    const a = this.active();
    const shift = 13 * (MAX - n);
    return items
      .map((it, i) => ({
        i,
        on: i === a,
        d: it.icon ? ICONS[it.icon] : '',
        y: 109 + 26 * i + shift - (i < a ? 58 : i === a && i < n - 1 ? 34 : 0),
      }))
      .reverse();
  });

  private readonly doc = inject(DOCUMENT);
  private readonly win = this.doc.defaultView;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly reduce = this.browser ? this.win?.matchMedia?.('(prefers-reduced-motion: reduce)') : undefined;

  private readonly still = signal(true);
  private readonly seen = signal(false);
  private readonly visible = signal(true);
  private readonly hovered = signal(false);
  protected readonly focused = signal(false);
  private readonly stopped = signal(false);
  private readonly live = computed(
    () => !this.still() && this.seen() && this.visible() && !this.hovered() && !this.focused() && !this.stopped() && this.list().length > 1,
  );

  constructor() {
    effect((onCleanup) => {
      if (!this.live()) return;
      const at = this.active();
      const timer = setTimeout(() => {
        if (this.isStill()) this.still.set(true);
        else this.index.set((at + 1) % untracked(this.list).length);
      }, Math.max(this.interval(), 200));
      onCleanup(() => clearTimeout(timer));
    });

    let io: IntersectionObserver | undefined;
    const onMotion = () => this.still.set(this.isStill());
    const onVisibility = () => {
      onMotion();
      this.visible.set(this.doc.visibilityState !== 'hidden');
    };
    afterNextRender(() => {
      onMotion();
      onVisibility();
      this.reduce?.addEventListener('change', onMotion);
      this.doc.addEventListener('visibilitychange', onVisibility);
      if (this.win?.IntersectionObserver) {
        io = new this.win.IntersectionObserver((entries) => {
          onMotion();
          this.seen.set(entries[entries.length - 1].isIntersecting);
        });
        io.observe(this.host);
      } else this.seen.set(true);
      if (isDevMode() && !this.name().trim() && !this.host.hasAttribute('aria-labelledby')) {
        console.warn('ui-layer-stack: the list has no accessible name. Set label or labels.list.', this.host);
      }
    });

    inject(DestroyRef).onDestroy(() => {
      io?.disconnect();
      this.reduce?.removeEventListener('change', onMotion);
      this.doc.removeEventListener('visibilitychange', onVisibility);
    });
  }

  protected pick(i: number): void {
    this.stopped.set(true);
    if (i === this.active()) return;
    this.index.set(i);
    this.picked.emit(i);
  }

  protected key(e: KeyboardEvent): void {
    const n = this.list().length;
    const a = this.active();
    const to =
      e.key === 'ArrowDown' ? (a + 1) % n : e.key === 'ArrowUp' ? (a - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
    if (to < 0 || !n) return;
    e.preventDefault();
    this.pick(to);
    (e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role=tab]')[to]?.focus();
  }

  protected hover(e: PointerEvent, on: boolean): void {
    if (e.pointerType !== 'touch') this.hovered.set(on);
  }

  protected blur(e: FocusEvent): void {
    const to = e.relatedTarget as Node | null;
    if (!to || !(e.currentTarget as HTMLElement).contains(to)) this.focused.set(false);
  }

  private isStill(): boolean {
    const scale = this.win?.getComputedStyle(this.host).getPropertyValue('--ui-motion-scale').trim();
    return !!this.reduce?.matches || (!!scale && parseFloat(scale) === 0);
  }
}
