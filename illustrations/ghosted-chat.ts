// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Ghosted Chat, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens), which `npx ochreui init` adds once.
 *
 * <ui-ghosted-chat />
 * A small card illustration: three chat messages sent, seen and never answered. They arrive one by one
 * the first time a third of the picture is in view, and a red shine runs through the last one every few
 * seconds. On hover the status lines fade, the messages rise and a thumbs-down reply pops in.
 * The whole drawing scales with its width (3:2, up to 560px). Screen readers hear one image with `label`.
 * The shine waits while the picture is off-screen or in a hidden tab. With reduced motion it is still.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-ghosted-chat-bubble   message fill (default: the surface)
 *   --ui-ghosted-chat-ink      message text (default: the text colour, a little softer for the first two)
 *   --ui-ghosted-chat-status   status line and receipt (default: the muted text colour)
 *   --ui-ghosted-chat-reply    reply bubble (default: a deep blue)
 *   --ui-ghosted-chat-shine    the shine on the last message (default: red)
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';

export interface GhostedChatLabels {
  /** The muted line above the messages. */
  status: string;
  /** The three messages, top to bottom. The second wraps over two lines. */
  first: string;
  second: string;
  last: string;
  /** The receipt under the last message. */
  receipt: string;
}

const LABELS: GhostedChatLabels = {
  status: 'No messages yet',
  first: 'Hi crew!',
  second: 'Do you have fifteen minutes for a quick call?',
  last: 'Ping!?',
  receipt: 'Seen',
};

@Component({
  selector: 'ui-ghosted-chat',
  host: {
    '[attr.role]': "label() ? 'img' : null",
    '[attr.aria-label]': 'label() || null',
    '[attr.aria-hidden]': "label() ? null : 'true'",
    '[attr.data-phase]': 'phase()',
    '[attr.data-asleep]': "awake() ? null : ''",
  },
  template: `
    <div aria-hidden="true" style="position: absolute; inset: 0; container-type: inline-size">
      <div style="position: absolute; inset: 0 auto auto 0; box-sizing: border-box; display: flex; flex-direction: column; align-items: center; width: 360px; height: 240px; padding: 22px 22px 0; direction: ltr; scale: tan(atan2(100cqi, 360px)); transform-origin: 0 0">
        <div style="position: relative; box-sizing: border-box; display: flex; flex-direction: column; align-items: center; flex: none; width: 316px; height: 218px; gap: 14px; scale: 0.86; transform-origin: 50% 45%">
          <div class="st">{{ t().status }}</div>
          <div class="k" style="align-self: stretch; box-sizing: border-box; display: flex; flex-direction: column; align-items: flex-end; gap: 5px; padding-right: 14px; transition: translate calc(400ms * var(--_m)) cubic-bezier(0.4, 0, 0.2, 1)">
            <div class="b e">{{ t().first }}</div>
            <div class="b e">{{ t().second }}</div>
            <div class="e" style="position: relative; display: flex">
              <i style="position: absolute; left: calc(50% - 29.5px); top: 12.25px; width: 59px; height: 22px; border-radius: 50%; filter: blur(12px); opacity: 0.6;
                background: linear-gradient(60deg, color-mix(in srgb, var(--ui-red-light) 60%, transparent) 25%, color-mix(in srgb, var(--ui-purple-light) 38%, transparent) 65%, color-mix(in srgb, var(--ui-blue-light) 25%, transparent))"></i>
              <div class="b" style="max-width: none; padding: 6px 11px; color: var(--_ink); box-shadow: 0 0 0 1px color-mix(in srgb, var(--ui-text) 3%, transparent)"><span class="s">{{ t().last }}</span></div>
            </div>
            <div class="rd">{{ t().receipt }}</div>
          </div>
          <div class="re" style="position: absolute; left: 64px; top: 119.5px; box-sizing: border-box; padding: 6px 12px; border: 1px solid var(--_rp); border-radius: 14px 14px 14px 4px; background: var(--_rp); transform-origin: 0 100%;
            box-shadow: 0 4px 12px light-dark(color-mix(in srgb, var(--_rp) 30%, transparent), color-mix(in srgb, var(--ui-gray-1050) 60%, transparent));
            transition: opacity calc(350ms * var(--_m)) cubic-bezier(0.26, 0.1, 0.24, 1), translate calc(450ms * var(--_m)) var(--ui-ease-spring), scale calc(450ms * var(--_m)) var(--ui-ease-spring)">
            <svg viewBox="0 0 20 20" stroke-width=".6" stroke-linejoin="round"
              style="display: block; width: 19px; height: 19px; margin: -1.25px 0; fill: var(--ui-amber-dark); stroke: color-mix(in srgb, var(--ui-orange-light) 70%, var(--ui-gray-1000))">
              <path d="M2.6 5.6Q2.6 2.6 5.6 2.6h6v10h-3Q5.8 12.6 4.3 11 2.6 9.4 2.6 7.6Z" />
              <rect x="7.6" y="9.2" width="3.3" height="8.8" rx="1.65" />
              <rect x="10.2" y="2.4" width="6.4" height="2.7" rx="1.35" />
              <rect x="10.2" y="5.1" width="6.9" height="2.7" rx="1.35" />
              <rect x="10.2" y="7.8" width="6.6" height="2.7" rx="1.35" />
              <rect x="10.2" y="10.5" width="5.6" height="2.5" rx="1.25" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: `
    @layer ui {
      :host { display: block; position: relative; inline-size: min(560px, 100%); max-inline-size: 100%; aspect-ratio: 3 / 2; overflow: hidden; }
    }
    :host {
      --_m: var(--ui-motion-scale, 1);
      --_bg: var(--ui-ghosted-chat-bubble, var(--ui-bg-surface));
      --_ink: var(--ui-ghosted-chat-ink, var(--ui-text));
      --_rp: var(--ui-ghosted-chat-reply, oklch(from var(--ui-blue-light) 0.555 calc(c * 1.08) h));
      --_sh: var(--ui-ghosted-chat-shine, var(--ui-hue-red));
      box-sizing: border-box;
      font-family: var(--ui-font-sans);
      user-select: none;
      -webkit-user-select: none;
    }
    :host::before { content: 'x x x x x x x x' / ''; display: block; block-size: 0; overflow: hidden; font-size: 0; word-spacing: 80px; }
    .st, .rd {
      color: var(--ui-ghosted-chat-status, var(--ui-text-muted));
      font-size: 11px; line-height: 1.4; letter-spacing: 0.01em; white-space: nowrap;
      transition: opacity var(--ui-duration-4) ease-out;
      --_d: 100ms;
    }
    .rd { margin-top: 8px; font-size: 10.5px; letter-spacing: 0; --_d: 3200ms; }
    .b {
      position: relative; box-sizing: border-box; max-width: 68%; padding: 7px 12px;
      border: 1px solid var(--ui-hairline); border-radius: 14px 14px 4px;
      background: var(--_bg); box-shadow: 0 1.5px 3px color-mix(in srgb, var(--ui-gray-1000) 9%, transparent);
      color: color-mix(in srgb, var(--_ink) 78%, var(--_bg));
      font-size: 12.5px; line-height: 1.3; font-weight: var(--ui-weight-medium); text-wrap: balance;
    }
    .e { transform-origin: 100% 100%; }
    .s {
      background: linear-gradient(90deg, var(--_ink) 41%, color-mix(in srgb, var(--_sh) 60%, var(--ui-gray-1000)) 44%, var(--_sh) 51%,
        color-mix(in srgb, var(--_sh) 50%, var(--ui-gray-1000)) 54%, var(--_ink) 56%) 20% 0 / 400% 100%;
      -webkit-background-clip: text; background-clip: text; color: transparent;
    }
    :host([data-phase='in']:not([data-asleep])) .s { animation: ui-gc-s calc(4500ms * var(--_m)) linear infinite; }
    .re { opacity: 0; translate: 0 14px; scale: 0.92; }
    @media (hover: hover) {
      :host(:hover) .st, :host(:hover) .rd { opacity: 0; }
      :host(:hover) .k { translate: 0 -12px; }
      :host(:hover) .re { opacity: 1; translate: none; scale: none; }
    }
    :host([data-phase='wait']) .st, :host([data-phase='wait']) .e, :host([data-phase='wait']) .rd { opacity: 0; }
    :host([data-phase='in']) .st, :host([data-phase='in']) .rd { animation: ui-gc-f calc(500ms * var(--_m)) calc(var(--_d) * var(--_m)) ease-out backwards; }
    :host([data-phase='in']) .e { animation: ui-gc-e calc(620ms * var(--_m)) calc(var(--_d) * var(--_m)) cubic-bezier(0.22, 1, 0.4, 1) backwards; }
    .e:nth-child(1) { --_d: 500ms; }
    .e:nth-child(2) { --_d: 1300ms; }
    .e:nth-child(3) { --_d: 2300ms; }
    @keyframes ui-gc-f { from { opacity: 0; } }
    @keyframes ui-gc-e { from { opacity: 0; scale: 0.92; translate: 0 10px; } }
    @keyframes ui-gc-s { 0%, 9.33% { background-position: 76% 0; } 26.67%, 100% { background-position: 20% 0; } }
    @media (forced-colors: active) {
      .s { background: none; color: CanvasText; }
      i { display: none; }
    }
  `,
})
export class UiGhostedChat {
  /** What screen readers hear for the whole picture. Leave it empty to hide the picture from them. */
  readonly label = input('A one-sided chat: three messages seen, none answered');
  /** The texts in the drawing, for translation. Keep them about as long as the defaults. */
  readonly labels = input<Partial<GhostedChatLabels>>({});

  protected readonly t = computed(() => ({ ...LABELS, ...this.labels() }));
  /** `idle` until the first render (server HTML shows the rest pose), `wait` until in view, then `in`. */
  protected readonly phase = signal<'idle' | 'wait' | 'in'>('idle');
  private readonly seen = signal(true);
  private readonly shown = signal(true);
  /** On screen in a visible tab: the shine only runs then, and starts over when it comes back. */
  protected readonly awake = computed(() => this.seen() && this.shown());

  private readonly doc = inject(DOCUMENT);
  private readonly win = this.doc.defaultView;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  constructor() {
    let io: IntersectionObserver | undefined;
    const onVisibility = () => this.shown.set(this.doc.visibilityState !== 'hidden');
    afterNextRender(() => {
      onVisibility();
      this.doc.addEventListener('visibilitychange', onVisibility);
      const Observer = this.win?.IntersectionObserver;
      if (!Observer) {
        this.phase.set('in');
        return;
      }
      this.phase.set('wait');
      io = new Observer(
        (entries) => {
          const e = entries[entries.length - 1];
          this.seen.set(e.isIntersecting);
          if (this.phase() !== 'wait' || !e.isIntersecting) return;
          const view = e.rootBounds?.height ?? this.win?.innerHeight ?? 0;
          if (e.intersectionRatio >= 0.349 || (view > 0 && e.intersectionRect.height >= 0.35 * view)) this.phase.set('in');
        },
        { threshold: [0, ...Array.from({ length: 10 }, (_, i) => 0.35 / 2 ** i)] },
      );
      io.observe(this.host);
    });

    inject(DestroyRef).onDestroy(() => {
      io?.disconnect();
      this.doc.removeEventListener('visibilitychange', onVisibility);
    });
  }

  /** Plays the entry again from the start, for a Replay button. */
  replay(): void {
    if (this.phase() === 'idle') return;
    this.phase.set('wait');
    afterNextRender(
      () => {
        void this.host.offsetWidth;
        this.phase.set('in');
      },
      { injector: this.injector },
    );
  }
}
