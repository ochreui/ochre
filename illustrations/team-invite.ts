// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Team Invite, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens), which `npx ochreui init` adds once.
 *
 * <ui-team-invite [avatars]="[{ name: 'Ines' }, { name: 'Bruno' }, { name: 'Clara' }]" />
 * A decorative card scene that loops by itself: two linked teammates, a dashed line to an empty slot, and a cursor
 * that picks up a third avatar and drops it in. The slot dissolves, the line turns solid and the newcomer comes
 * online. It holds, fades back and starts over. It scales as one picture (3 : 2, at most 560px wide), pauses
 * off-screen and in hidden tabs, and shows the waiting scene, still, with reduced motion or --ui-motion-scale: 0
 * (also when it is set after the page has loaded).
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-team-invite-surface       avatar ring (default: the surface)
 *   --ui-team-invite-line          links and slot ring (default: the border colour)
 *   --ui-team-invite-plus          the + in the slot (default: a faint muted grey)
 *   --ui-team-invite-dot           status dots; the halo is mixed from it (default: green)
 *   --ui-team-invite-cursor        cursor fill (default: a near-black navy in both themes)
 *   --ui-team-invite-cursor-edge   cursor outline (default: white in both themes)
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  afterNextRender,
  afterRenderEffect,
  computed,
  inject,
  input,
  isDevMode,
  signal,
} from '@angular/core';
import { NgTemplateOutlet, isPlatformBrowser } from '@angular/common';

export interface TeamInviteAvatar {
  /** A square portrait URL, cropped to a circle. Left out, the person gets one of three drawn avatars. */
  src?: string;
  /** The first name screen readers hear in the label. */
  name?: string;
}

/** The two linked teammates, then the one being invited. */
export type TeamInviteAvatars = readonly [TeamInviteAvatar, TeamInviteAvatar, TeamInviteAvatar];

export interface TeamInviteLabels {
  /** Stand-ins for missing names, in avatar order. */
  unnamed: readonly [string, string, string];
  /** The one sentence screen readers hear, used when `label` is left out. */
  label: (names: readonly [string, string, string]) => string;
}

const LABELS: TeamInviteLabels = {
  unnamed: ['One teammate', 'another', 'a new teammate'],
  label: ([a, b, c]) => `${a} and ${b} are linked; ${c} is dragged into the open spot and joins them`,
};

@Component({
  selector: 'ui-team-invite',
  imports: [NgTemplateOutlet],
  host: {
    '[attr.role]': "name() ? 'img' : null",
    '[attr.aria-label]': 'name() || null',
    '[attr.aria-hidden]': "name() ? null : 'true'",
    '[attr.data-run]': 'live() || null',
  },
  template: `
    <div aria-hidden="true" style="position: absolute; inset: 0; container-type: inline-size">
      <div style="position: absolute; inset: 0; font-size: calc(100cqi / 600)">
        <svg class="l" viewBox="0 0 600 400" fill="none" stroke-width="2.4" stroke-linecap="round" style="position: absolute; inset: 0; inline-size: 100%; block-size: 100%; overflow: visible">
          <path d="M162 159C206.2 159 213.8 105 258 105" />
          <path class="x q" d="M162 159C201.6 159 208.4 245 248 245" stroke-dasharray="6 7.23" />
          <path class="x o" d="M162 159C201.6 159 208.4 245 248 245" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1" />
          <g class="x s" style="transform-box: fill-box; transform-origin: center">
            <circle cx="290" cy="245" r="40" stroke-dasharray="6 7.23" />
            <path class="p" d="M279 245h22M290 234v22" stroke-width="1.8" />
          </g>
        </svg>
        @for (i of [0, 1]; track i) {
          <div class="a" [style]="disc" [style.left.em]="i ? 258 : 78" [style.top.em]="i ? 63 : 117">
            <ng-container *ngTemplateOutlet="face; context: { $implicit: people()[i], i }" />
          </div>
        }
        <div class="x v" style="position: absolute; left: 456em; top: 281em">
          <div class="x a n" [style]="disc" style="left: -42em; top: -42em">
            <ng-container *ngTemplateOutlet="face; context: { $implicit: people()[2], i: 2 }" />
          </div>
          <svg class="x c" viewBox="0 0 20 24" stroke-width="1.6" stroke-linejoin="round"
            style="position: absolute; left: 11.3em; top: 13.4em; inline-size: 40em; block-size: 48em; overflow: visible; transform-origin: 3.8em 4em; filter: drop-shadow(0 3em 7em color-mix(in srgb, var(--ui-gray-1000) 22%, transparent))">
            <path d="M2.61 2.15Q1.5 1.3 1.63 2.69L3.25 20.81Q3.5 23.6 5.36 21.5L7.17 19.45Q8.1 18.4 9.46 18.08Q13.45 17.98 17.08 16.32Q20.2 15.6 17.66 13.66Q11.05 6.71 2.61 2.15Z" />
          </svg>
        </div>
      </div>
    </div>
    <ng-template #face let-p let-i="i">
      @if (p?.src) {
        <img [src]="p.src" alt="" draggable="false" decoding="async" style="display: block; inline-size: 100%; block-size: 100%; border-radius: 50%; object-fit: cover" />
      } @else {
        <svg viewBox="0 0 64 64" style="display: block; inline-size: 100%; block-size: 100%; clip-path: circle(50%)">
          @switch (i) {
            @case (0) {
              <rect width="64" height="64" style="fill: color-mix(in srgb, var(--ui-orange-light) 16%, var(--ui-gray-150))" />
              <path d="M17 31c0-14 6.5-21 15-21s15 7 15 21v24H17z" style="fill: color-mix(in srgb, var(--ui-orange-light) 35%, var(--ui-gray-900))" />
              <path d="M6 64c1.5-11 11-17 26-17s24.5 6 26 17z" style="fill: color-mix(in srgb, var(--ui-red-light) 80%, var(--ui-gray-1000))" />
              <rect x="27" y="35" width="10" height="13" rx="4" style="fill: color-mix(in srgb, var(--ui-orange-light) 34%, var(--ui-gray-0))" />
              <ellipse cx="32" cy="28" rx="11" ry="13.5" style="fill: color-mix(in srgb, var(--ui-orange-light) 24%, var(--ui-gray-0))" />
              <path d="M20.5 27c.5-9.5 5.5-14 11.5-14s11 4.5 11.5 14c-5-1.5-9-4.5-11.5-8.5-2.5 4-6 7-11.5 8.5z" style="fill: color-mix(in srgb, var(--ui-orange-light) 35%, var(--ui-gray-900))" />
            }
            @case (1) {
              <rect width="64" height="64" style="fill: color-mix(in srgb, var(--ui-blue-light) 14%, var(--ui-gray-400))" />
              <path d="M6 64c1.5-11 11-17 26-17s24.5 6 26 17z" style="fill: color-mix(in srgb, var(--ui-blue-light) 18%, var(--ui-gray-100))" />
              <path d="M27 47l5 7 5-7z" style="fill: color-mix(in srgb, var(--ui-orange-light) 30%, var(--ui-gray-0))" />
              <rect x="27" y="35" width="10" height="13" rx="4" style="fill: color-mix(in srgb, var(--ui-orange-light) 34%, var(--ui-gray-0))" />
              <ellipse cx="32" cy="28" rx="11" ry="13.5" style="fill: color-mix(in srgb, var(--ui-orange-light) 28%, var(--ui-gray-0))" />
              <path d="M20.5 26c-.5-9 5-13.5 11.5-13.5S44 17 43.5 26c-1.5-3.5-3-5.5-5.5-6-3.5 1.5-9.5 1.5-13 0-2.5.5-3.5 2.5-4.5 6z" style="fill: var(--ui-gray-850)" />
            }
            @default {
              <rect width="64" height="64" style="fill: color-mix(in srgb, var(--ui-indigo-light) 45%, var(--ui-gray-100))" />
              <circle cx="32" cy="11.5" r="5.5" style="fill: var(--ui-gray-850)" />
              <path d="M6 64c1.5-11 11-17 26-17s24.5 6 26 17z" style="fill: color-mix(in srgb, var(--ui-indigo-light) 25%, var(--ui-gray-1000))" />
              <rect x="27" y="35" width="10" height="13" rx="4" style="fill: color-mix(in srgb, var(--ui-orange-light) 34%, color-mix(in srgb, var(--ui-blue-dark) 28%, var(--ui-gray-0)))" />
              <ellipse cx="32" cy="28" rx="11" ry="13.5" style="fill: color-mix(in srgb, var(--ui-orange-light) 24%, color-mix(in srgb, var(--ui-blue-dark) 18%, var(--ui-gray-0)))" />
              <path d="M20.5 26.5c0-9 5-13.5 11.5-13.5s11.5 4.5 11.5 13.5c-3-4.5-7-6.5-11.5-6.5S23.5 22 20.5 26.5z" style="fill: var(--ui-gray-850)" />
            }
          }
        </svg>
      }
      <span class="d"></span>
    </ng-template>
  `,
  styles: `
    @layer ui {
      :host { display: block; position: relative; overflow: hidden; inline-size: min(560px, 100%); aspect-ratio: 3 / 2; }
    }
    :host {
      --_t: calc(4.4s * var(--ui-motion-scale, 1));
      --_s: var(--ui-team-invite-surface, var(--ui-bg-surface));
      --_k: light-dark(color-mix(in srgb, var(--ui-gray-1000) 6%, transparent), color-mix(in srgb, var(--ui-gray-1050) 40%, transparent));
      --_hl: color-mix(in srgb, var(--ui-hairline) 45%, transparent);
      --_sh: 0 0 0 1em var(--_hl), 0 10em 24em var(--_k), 0 2em 5em var(--_k);
      --_lf: 0 0 0 1em var(--_hl), 0 18em 34em var(--_k), 0 3em 8em var(--_k);
      --_dot: var(--ui-team-invite-dot, color-mix(in srgb, var(--ui-hue-green) 55%, var(--ui-green-dark)));
      box-sizing: border-box;
    }
    :host::before { content: 'x x x x x x x x' / ''; display: block; block-size: 0; overflow: hidden; font-size: 0; word-spacing: 80px; }
    .l { stroke: var(--ui-team-invite-line, light-dark(var(--ui-border), var(--ui-border-strong))); }
    .p { stroke: var(--ui-team-invite-plus, light-dark(color-mix(in srgb, var(--ui-text-muted) 35%, transparent), color-mix(in srgb, var(--ui-text-muted) 45%, transparent))); }
    .d {
      position: absolute; left: 65.5em; top: 63.5em; inline-size: 11em; block-size: 11em; border-radius: 50%;
      background: var(--_dot); box-shadow: 0 0 0 6.5em color-mix(in srgb, var(--_dot) 20%, var(--_s)), 0 0 0 8.5em var(--_s);
    }
    .c { fill: var(--ui-team-invite-cursor, color-mix(in srgb, var(--ui-gray-1000) 84%, var(--ui-blue-light))); stroke: var(--ui-team-invite-cursor-edge, var(--ui-gray-0)); }
    .q { animation: q var(--_t) linear infinite; }
    .o { animation: o var(--_t) linear infinite; }
    .s { animation: s var(--_t) linear infinite; }
    .v { animation: v var(--_t) cubic-bezier(.3, .3, .2, 1) infinite; }
    .n { animation: n var(--_t) cubic-bezier(.45, 0, .25, 1) infinite; }
    .n .d { scale: 0; animation: d var(--_t) cubic-bezier(.2, .8, .4, 1) infinite; }
    .c { animation: c var(--_t) cubic-bezier(.2, .9, .3, 1) infinite; }
    :host(:not([data-run])) .x, :host(:not([data-run])) .d { animation: none; }
    @keyframes q { 45.91% { opacity: 1; } 50.23%, 91.82% { opacity: 0; } }
    @keyframes o { 44.09% { stroke-dashoffset: 1; } 54.32% { stroke-dashoffset: 0; } 87.95% { opacity: 1; } 94.09% { stroke-dashoffset: 0; opacity: 0; } 95% { stroke-dashoffset: 1; opacity: 0; } }
    @keyframes s { 30% { opacity: 1; scale: 1; } 42.05%, 90% { opacity: 0; scale: 1.12; } }
    @keyframes v { 15.91% { translate: 0; } 42.05%, 93.86% { translate: -166em -36em; } 95% { translate: 0; } }
    @keyframes n {
      12.05% { scale: 1; box-shadow: var(--_sh); }
      15.91% { scale: 1.07; box-shadow: var(--_lf); }
      40% { scale: 1.07; box-shadow: var(--_lf); animation-timing-function: cubic-bezier(.2, .9, .3, 1); }
      45.68% { scale: 1; box-shadow: var(--_sh); } 87.95% { opacity: 1; } 94.09%, 95% { opacity: 0; }
    }
    @keyframes d { 48.18% { scale: 0; } 52.05% { scale: 1.25; } 55.68%, 94.1% { scale: 1; } 94.6% { scale: 0; } }
    @keyframes c {
      10.91% { scale: 1; } 12.95%, 41.82% { scale: .86; } 46.14% { scale: 1; }
      47.05% { translate: 0; opacity: 1; } 61.36% { translate: 70em 44em; opacity: 0; } 95% { translate: 19em 13.5em; opacity: 0; }
    }
    @media (forced-colors: active) {
      .a { outline: 1em solid CanvasText; }
      .d { forced-color-adjust: none; background: CanvasText; box-shadow: 0 0 0 2.5em Canvas, 0 0 0 6.5em CanvasText, 0 0 0 8.5em Canvas; }
      .l, .p { stroke: CanvasText; }
      .q, .s circle { stroke: GrayText; }
      .c { fill: CanvasText; stroke: Canvas; }
    }
  `,
})
export class UiTeamInvite {
  /** Exactly three people: the two linked teammates, then the one being invited. */
  readonly avatars = input.required<TeamInviteAvatars>();
  /** The sentence screen readers hear. Defaults to one built from the names; an empty string hides the scene from them. */
  readonly label = input<string>();
  /** The stand-in names and the label sentence, for translation. */
  readonly labels = input<Partial<TeamInviteLabels>>({});

  protected readonly disc =
    'position: absolute; inline-size: 84em; block-size: 84em; padding: 5em; box-sizing: border-box; border-radius: 99em; background: var(--_s); box-shadow: var(--_sh)';
  protected readonly people = computed(() => this.avatars().slice(0, 3));

  private readonly t = computed(() => ({ ...LABELS, ...this.labels() }));
  protected readonly name = computed(() => {
    const { unnamed, label } = this.t();
    const names = [0, 1, 2].map((i) => this.people()[i]?.name?.trim() || unnamed[i]);
    return this.label() ?? label(names as unknown as readonly [string, string, string]);
  });

  private readonly doc = inject(DOCUMENT);
  private readonly win = this.doc.defaultView;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly reduce = this.browser ? this.win?.matchMedia?.('(prefers-reduced-motion: reduce)') : undefined;

  /** The waiting scene, still: on the server, with reduced motion or with --ui-motion-scale: 0. */
  private readonly still = signal(!this.browser || !!this.reduce?.matches);
  private readonly seen = signal(false);
  private readonly visible = signal(true);
  protected readonly live = computed(() => !this.still() && this.seen() && this.visible());

  constructor() {
    afterRenderEffect(() => {
      this.live();
      for (const a of this.host.getAnimations?.({ subtree: true }) ?? []) a.currentTime = 0;
    });

    let io: IntersectionObserver | undefined;
    const onVisibility = () => this.visible.set(this.doc.visibilityState !== 'hidden');
    const onMotion = () => this.still.set(this.isStill());
    afterNextRender(() => {
      onMotion();
      onVisibility();
      this.reduce?.addEventListener('change', onMotion);
      this.doc.addEventListener('visibilitychange', onVisibility);
      if (this.win?.IntersectionObserver) {
        io = new this.win.IntersectionObserver((entries) => this.seen.set(entries[entries.length - 1].isIntersecting));
        io.observe(this.host);
      } else this.seen.set(true);
      if (isDevMode() && this.label() === undefined && !this.name().trim()) {
        console.warn('ui-team-invite: the scene has no label. Give it names, or label="" if it is purely decorative.', this.host);
      }
    });

    inject(DestroyRef).onDestroy(() => {
      io?.disconnect();
      this.reduce?.removeEventListener('change', onMotion);
      this.doc.removeEventListener('visibilitychange', onVisibility);
    });
  }

  private isStill(): boolean {
    const scale = this.win?.getComputedStyle(this.host).getPropertyValue('--ui-motion-scale').trim();
    return !!this.reduce?.matches || (!!scale && parseFloat(scale) === 0);
  }
}
