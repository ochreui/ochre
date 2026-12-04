// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Agent Team, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens), which `npx ochreui init` adds once.
 *
 * <ui-agent-team prompt="Set up a crew to clear my support queue" [members]="members" />
 * A decorative card scene that loops by itself: a prompt types into a pill, the send button presses, a soft glow
 * blooms, three dashed lines draw down and three agents pop in, each with a status dot, a role and up to two tools.
 * It holds, fades back and starts over. It scales as one picture (3 : 2, at most 560px wide), pauses off-screen
 * and in hidden tabs, and shows the finished scene, still, with reduced motion.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-agent-team-surface   pill, avatar ring and chip fill (default: the surface)
 *   --ui-agent-team-ink       prompt and role text (default: the text colour)
 *   --ui-agent-team-line      dashed lines (default: the border colour)
 *   --ui-agent-team-accent    send button (default: the accent)
 *   --ui-agent-team-dot       status dot (default: green)
 *   --ui-agent-team-glow-a    glow at the inline start (default: a faint pink)
 *   --ui-agent-team-glow-b    glow at the inline end (default: a faint violet)
 *   --ui-agent-team-tool-bg   tool discs (default: white in both themes)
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
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export type AgentTeamTool = 'mail' | 'chat' | 'crm' | 'calendar' | 'search' | 'docs';

export interface AgentTeamMember {
  /** The role under the avatar, one line. */
  role: string;
  /** An image URL. Left out, the agent gets one of three drawn avatars. */
  avatar?: string;
  /** Up to two tool glyphs, drawn overlapping in the chip. */
  tools?: readonly AgentTeamTool[];
}

/** Three agents, inline start to end. */
export type AgentTeamMembers = readonly [AgentTeamMember, AgentTeamMember, AgentTeamMember];

export interface AgentTeamLabels {
  /** Used when `prompt` is left out. */
  prompt: string;
  /** The one sentence screen readers hear, used when `label` is left out. */
  label: (prompt: string, roles: readonly string[]) => string;
}

const LABELS: AgentTeamLabels = {
  prompt: 'Set up a crew to clear my support queue',
  label: (p, r) => `The prompt "${p}" sets up a team of three agents: ${r.slice(0, -1).join(', ')} and ${r[r.length - 1]}.`,
};

type Phase = 'empty' | 'typing' | 'sent' | 'team' | 'exit';

const LINES = [
  'M300 112C300 122 296 125.4 286 128L124 170C108 174.2 102 182 102 196',
  'M300 112V196',
  'M300 112C300 122 304 125.4 314 128L476 170C492 174.2 498 182 498 196',
];

let uid = 0;

@Component({
  selector: 'ui-agent-team',
  host: {
    '[attr.role]': "name() ? 'img' : null",
    '[attr.aria-label]': 'name() || null',
    '[attr.aria-hidden]': "name() ? null : 'true'",
    '[attr.data-phase]': 'phase()',
    '[attr.data-live]': 'live() || null',
  },
  template: `
    <div aria-hidden="true" style="position: absolute; inset: 0; container-type: inline-size">
      <svg class="l" viewBox="0 0 600 400" style="position: absolute; inset: 0; inline-size: 100%; block-size: 100%" fill="none" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="6 7.23" aria-hidden="true">
        <mask [id]="id" mask-type="alpha" maskUnits="userSpaceOnUse" x="0" y="0" width="600" height="400">
          @for (d of lines; track $index) {
            <path class="m" [attr.d]="d" stroke="currentColor" stroke-width="8" stroke-linecap="butt" stroke-dasharray="1 1" pathLength="1" />
          }
        </mask>
        <g [attr.mask]="'url(#' + id + ')'">
          @for (d of lines; track $index) {
            <path [attr.d]="d" />
          }
        </g>
      </svg>
      <div class="g" aria-hidden="true" style="position: absolute; font-size: calc(100cqi / 600); inset-inline-start: 100em; top: 52em; inline-size: 400em; block-size: 68em; border-radius: 99em; background: linear-gradient(90deg, var(--ui-agent-team-glow-a, var(--_ga)), var(--ui-agent-team-glow-b, var(--_gb))); filter: blur(22em)"></div>
      <div class="p" aria-hidden="true" style="position: absolute; font-size: calc(100cqi / 600); inset-inline-start: 110em; top: 60em; display: flex; align-items: center; gap: 12em; inline-size: 380em; block-size: 52em; padding-inline: 20em 8em; box-sizing: border-box; border-radius: 99em; background: var(--_s); box-shadow: var(--_sh)">
        <span style="flex: 1; min-inline-size: 0; overflow: hidden; white-space: nowrap; font-size: 15em; line-height: 1.3; letter-spacing: -0.01em"><span class="x">{{ shown() }}</span><span class="k"
          style="display: inline-block; vertical-align: middle; inline-size: 0.107em; block-size: 1.133em; margin-inline-start: 0.133em; border-radius: 0.067em; background: currentColor"></span></span>
        <span class="b" style="display: grid; place-items: center; flex: none; inline-size: 36em; block-size: 36em; border-radius: 50%">
          <svg viewBox="0 0 24 24" style="inline-size: 18em; block-size: 18em" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 19V5.5M6 11.5l6-6 6 6" />
          </svg>
        </span>
      </div>
      @for (m of team(); track $index; let i = $index) {
        <div [style.--i]="i" aria-hidden="true"
          style="position: absolute; font-size: calc(100cqi / 600); inset-inline-start: calc(3em + 198em * var(--i)); top: 196em; display: flex; flex-direction: column; align-items: center; gap: 14em; inline-size: 198em">
          <div class="a" style="position: relative; inline-size: 84em; block-size: 84em; padding: 5em; box-sizing: border-box; border-radius: 99em; background: var(--_s); box-shadow: var(--_sh)">
            @if (m.avatar) {
              <img [src]="m.avatar" alt="" decoding="async" style="display: block; inline-size: 100%; block-size: 100%; border-radius: 50%; object-fit: cover" />
            } @else {
              <svg viewBox="0 0 64 64" style="display: block; inline-size: 100%; block-size: 100%; clip-path: circle(50%)">
                @switch (i) {
                  @case (0) {
                    <rect width="64" height="64" style="fill: color-mix(in srgb, var(--ui-teal-light) 22%, var(--ui-gray-0))" />
                    <path d="M17 36c0-14 6-22 15-22s15 8 15 22v8H17z" style="fill: color-mix(in srgb, var(--ui-orange-light) 70%, var(--ui-gray-1000))" />
                    <path d="M10 64c1-11 10-17 22-17s21 6 22 17z" style="fill: color-mix(in srgb, var(--ui-indigo-light) 55%, var(--ui-gray-1000))" />
                    <rect x="27" y="36" width="10" height="13" rx="4" style="fill: color-mix(in srgb, var(--ui-orange-light) 30%, var(--ui-gray-0))" />
                    <ellipse cx="32" cy="29" rx="10.5" ry="12.5" style="fill: color-mix(in srgb, var(--ui-orange-light) 24%, var(--ui-gray-0))" />
                    <path d="M20.5 28c1-8 5.5-12 11.5-12s10.5 4 11.5 12c-6-1-10-4-12-7.5-2 3.5-5.5 6.5-11 7.5z" style="fill: color-mix(in srgb, var(--ui-orange-light) 70%, var(--ui-gray-1000))" />
                  }
                  @case (1) {
                    <rect width="64" height="64" style="fill: color-mix(in srgb, var(--ui-gray-500) 30%, var(--ui-gray-0))" />
                    <path d="M10 64c1-11 10-17 22-17s21 6 22 17z" style="fill: color-mix(in srgb, var(--ui-green-light) 35%, var(--ui-gray-800))" />
                    <rect x="27" y="36" width="10" height="13" rx="4" style="fill: color-mix(in srgb, var(--ui-orange-light) 38%, var(--ui-gray-0))" />
                    <ellipse cx="32" cy="29" rx="10.5" ry="12.5" style="fill: color-mix(in srgb, var(--ui-orange-light) 30%, var(--ui-gray-0))" />
                    <path d="M21.5 26c0-7 4.5-10.5 10.5-10.5S42.5 19 42.5 26c-2.5-3-6-4.5-10.5-4.5S24 23 21.5 26z" style="fill: var(--ui-gray-400)" />
                    <g fill="none" stroke-width="1.2" style="stroke: var(--ui-gray-750)">
                      <circle cx="27.5" cy="29" r="3" /><circle cx="36.5" cy="29" r="3" /><path d="M30.5 29h3" />
                    </g>
                  }
                  @default {
                    <rect width="64" height="64" style="fill: color-mix(in srgb, var(--ui-gray-500) 45%, var(--ui-gray-0))" />
                    <path d="M10 64c1-11 10-17 22-17s21 6 22 17z" style="fill: var(--ui-gray-50)" />
                    <rect x="27" y="36" width="10" height="13" rx="4" style="fill: color-mix(in srgb, var(--ui-orange-light) 50%, var(--ui-gray-700))" />
                    <ellipse cx="32" cy="29" rx="10.5" ry="12.5" style="fill: color-mix(in srgb, var(--ui-orange-light) 55%, var(--ui-gray-650))" />
                    <path d="M20.5 27c-1-8 4.5-13 11.5-13s12.5 5 11.5 13c-2-3.5-4.5-5.5-8-5.5-3 1.5-8 1.5-11 0-2 1-3.2 2.8-4 5.5z" style="fill: var(--ui-gray-850)" />
                  }
                }
              </svg>
            }
            <span class="d" style="position: absolute; inset-inline-start: 65.5em; top: 63.5em; inline-size: 11em; block-size: 11em; border-radius: 50%"></span>
          </div>
          <div class="h" style="display: flex; align-items: center; gap: 10em; max-inline-size: 190em; block-size: 42em; padding-inline: 7em 15em; box-sizing: border-box; border-radius: 99em; background: var(--_s); box-shadow: var(--_sh)">
            @if (m.tools?.length) {
              <span style="display: flex; flex: none">
                @for (tool of m.tools!.slice(0, 2); track $index) {
                  <span [style.margin-inline-start.em]="$index ? -8 : null"
                    style="display: grid; place-items: center; inline-size: 26em; block-size: 26em; border-radius: 50%; background: var(--ui-agent-team-tool-bg, var(--ui-gray-0)); box-shadow: 0 0 0 1em var(--ui-hairline), 0 1.5em 3em var(--_k)">
                    <svg viewBox="0 0 16 16" style="inline-size: 14em; block-size: 14em" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                      @switch (tool) {
                        @case ('mail') {
                          <rect x="1.8" y="3.3" width="12.4" height="9.4" rx="1.8" style="stroke: var(--ui-blue-light)" />
                          <path d="M2.6 4.6 8 8.8l5.4-4.2" style="stroke: var(--ui-red-light)" />
                        }
                        @case ('chat') {
                          <path d="M2 3.5A1.5 1.5 0 0 1 3.5 2h6A1.5 1.5 0 0 1 11 3.5v4A1.5 1.5 0 0 1 9.5 9H5.5L3 11V9h0A1 1 0 0 1 2 8z" stroke="none" style="fill: var(--ui-purple-light)" />
                          <path d="M7 8.5A1.5 1.5 0 0 1 8.5 7h4A1.5 1.5 0 0 1 14 8.5v3a1.5 1.5 0 0 1-1 1.4V15l-2.4-2H8.5A1.5 1.5 0 0 1 7 11.5z" stroke="none" style="fill: var(--ui-teal-light)" />
                        }
                        @case ('crm') {
                          <circle cx="8" cy="5.6" r="2.7" stroke="none" style="fill: var(--ui-orange-light)" />
                          <path d="M2.8 14c.5-3 2.6-4.7 5.2-4.7s4.7 1.7 5.2 4.7z" stroke="none" style="fill: var(--ui-amber-light)" />
                        }
                        @case ('calendar') {
                          <rect x="2" y="3" width="12" height="11" rx="2" style="stroke: var(--ui-blue-light)" />
                          <path d="M2.5 6.5h11M5.5 1.8v2.4M10.5 1.8v2.4" style="stroke: var(--ui-red-light)" />
                          <path d="M5.5 9.5h.01M8 9.5h.01M10.5 9.5h.01M5.5 11.8h.01M8 11.8h.01" stroke-width="1.8" style="stroke: var(--ui-gray-650)" />
                        }
                        @case ('search') {
                          <circle cx="7" cy="7" r="4.4" stroke-width="1.8" style="stroke: var(--ui-blue-light)" />
                          <path d="m10.4 10.4 3.6 3.6" stroke-width="2.2" style="stroke: var(--ui-green-light)" />
                        }
                        @default {
                          <path d="M3.5 2.5A1 1 0 0 1 4.5 1.5h5l3 3v9a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1z" stroke="none" style="fill: var(--ui-blue-light)" />
                          <path d="M5.8 8h4.4M5.8 10.8h3" stroke-width="1.3" style="stroke: var(--ui-gray-0)" />
                        }
                      }
                    </svg>
                  </span>
                }
              </span>
            }
            <span [style.padding-inline-start.em]="m.tools?.length ? null : 0.64"
              style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12.5em; font-weight: var(--ui-weight-medium); line-height: 1.59; letter-spacing: -0.01em">{{ m.role }}</span>
          </div>
        </div>
      }
    </div>
  `,
  styles: `
    @layer ui {
      :host { display: block; position: relative; inline-size: min(560px, 100%); max-inline-size: 100%; aspect-ratio: 3 / 2; overflow: hidden; }
    }
    :host {
      --_m: var(--ui-motion-scale, 1);
      --_s: var(--ui-agent-team-surface, var(--ui-bg-surface));
      --_k: light-dark(color-mix(in srgb, var(--ui-gray-1000) 6%, transparent), color-mix(in srgb, var(--ui-gray-1050) 40%, transparent));
      --_sh: 0 0 0 1em var(--ui-hairline), 0 10em 24em var(--_k), 0 2em 5em var(--_k);
      --_ga: light-dark(color-mix(in srgb, var(--ui-hue-pink) 26%, transparent), color-mix(in srgb, var(--ui-hue-pink) 14%, transparent));
      --_gb: light-dark(color-mix(in srgb, var(--ui-hue-purple) 26%, transparent), color-mix(in srgb, var(--ui-hue-purple) 14%, transparent));
      --_dot: var(--ui-agent-team-dot, var(--ui-hue-green));
      --_sp: var(--ui-ease-spring);
      box-sizing: border-box;
      color: var(--ui-agent-team-ink, var(--ui-text));
      font-family: var(--ui-font-sans);
    }
    :host::before { content: 'x x x x x x x x' / ''; display: block; block-size: 0; overflow: hidden; font-size: 0; word-spacing: 80px; }
    :host([data-phase='sent']), :host([data-phase='team']) { --_on: 1; }
    .l { stroke: var(--ui-agent-team-line, light-dark(var(--ui-border), var(--ui-border-strong))); }
    .m { stroke-dashoffset: calc(1 - var(--_on, 0)); transition: stroke-dashoffset calc(700ms * var(--_m)) var(--ui-ease-in-out); }
    .g {
      opacity: var(--_on, 0); scale: calc(0.9 + 0.1 * var(--_on, 0));
      transition: opacity calc(700ms * var(--_m)) var(--ui-ease-out), scale calc(900ms * var(--_m)) var(--ui-ease-out);
    }
    .g:dir(rtl) { rotate: 180deg; }
    :host([data-live]) .k { animation: k 1s step-end infinite; }
    @container style(--ui-motion-scale: 0) { .k { animation: none; } }
    :host([data-phase='exit']) .x { opacity: 0; transition: opacity calc(400ms * var(--_m)) var(--ui-ease-out); }
    .b { background: var(--ui-agent-team-accent, var(--ui-accent)); color: var(--ui-text-on-accent); }
    :host([data-phase='sent']) .b { animation: p calc(380ms * var(--_m)) var(--ui-ease-in-out); }
    .a, .h { --_d: calc((var(--_o, 0ms) + 160ms * var(--i)) * var(--_m)); opacity: 0; translate: 0 10em; scale: 0.92; }
    .h { --_o: 120ms; }
    :host([data-phase='team']) .a, :host([data-phase='team']) .h {
      opacity: 1; translate: none; scale: none;
      transition: opacity calc(360ms * var(--_m)) var(--ui-ease-out) var(--_d), translate calc(520ms * var(--_m)) var(--_sp) var(--_d), scale calc(520ms * var(--_m)) var(--_sp) var(--_d);
    }
    :host([data-phase='exit']) .a, :host([data-phase='exit']) .h { opacity: 0; translate: none; scale: none; transition: opacity calc(500ms * var(--_m)) var(--ui-ease-out); }
    .d { scale: 0; background: var(--_dot); box-shadow: 0 0 0 6.5em color-mix(in srgb, var(--_dot) 20%, var(--_s)), 0 0 0 8.5em var(--_s); }
    :host([data-phase='team']) .d { scale: 1; transition: scale calc(420ms * var(--_m)) var(--_sp) calc((360ms + 160ms * var(--i)) * var(--_m)); }
    :host([data-phase='exit']) .d { transition: scale calc(420ms * var(--_m)) cubic-bezier(0.5, 0, 0.75, -0.4); }
    @keyframes k { 50% { opacity: 0; } }
    @keyframes p { 26%, 42% { scale: 0.86; } }
    @media (forced-colors: active) {
      .p, .a, .h { outline: 1px solid CanvasText; }
      .b { forced-color-adjust: none; background: ButtonText; color: ButtonFace; }
      .d { forced-color-adjust: none; background: CanvasText; box-shadow: 0 0 0 2em Canvas; }
      .l { stroke: GrayText; }
    }
  `,
})
export class UiAgentTeam {
  /** The request that types itself into the pill. Keep it to about 40 characters: a longer one is clipped at the button. */
  readonly prompt = input<string>();
  /** Exactly three agents, inline start to end. */
  readonly members = input.required<AgentTeamMembers>();
  /** The sentence screen readers hear. Defaults to one built from the prompt and the roles; an empty string hides the scene from them. */
  readonly label = input<string>();
  /** The default prompt and label sentence, for translation. */
  readonly labels = input<Partial<AgentTeamLabels>>({});

  protected readonly lines = LINES;
  protected readonly id = `ui-agent-team-${++uid}`;
  protected readonly team = computed(() => this.members().slice(0, 3));

  private readonly t = computed(() => ({ ...LABELS, ...this.labels() }));
  private readonly text = computed(() => this.prompt() ?? this.t().prompt);
  protected readonly name = computed(() => this.label() ?? this.t().label(this.text(), this.team().map((m) => m.role)));

  private readonly doc = inject(DOCUMENT);
  private readonly win = this.doc.defaultView;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly reduce = this.browser ? this.win?.matchMedia?.('(prefers-reduced-motion: reduce)') : undefined;

  /** The finished scene, still: on the server, with reduced motion or with --ui-motion-scale: 0. */
  private readonly still = signal(!this.browser || !!this.reduce?.matches);
  private readonly seen = signal(false);
  private readonly visible = signal(true);
  protected readonly live = computed(() => !this.still() && this.seen() && this.visible());
  protected readonly phase = signal<Phase>(this.still() ? 'team' : 'empty');
  private readonly typed = signal(this.still() ? Infinity : 0);
  protected readonly shown = computed(() => this.text().slice(0, this.typed()));
  private timers: ReturnType<typeof setTimeout>[] = [];

  constructor() {
    effect((onCleanup) => {
      if (this.live()) this.cycle();
      else if (this.still()) {
        this.phase.set('team');
        this.typed.set(Infinity);
      }
      onCleanup(() => this.stop());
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
        console.warn('ui-agent-team: the scene has no label. Give it a prompt and roles, or label="" if it is purely decorative.', this.host);
      }
    });

    inject(DestroyRef).onDestroy(() => {
      this.stop();
      io?.disconnect();
      this.reduce?.removeEventListener('change', onMotion);
      this.doc.removeEventListener('visibilitychange', onVisibility);
    });
  }

  private isStill(): boolean {
    const scale = this.win?.getComputedStyle(this.host).getPropertyValue('--ui-motion-scale').trim();
    return !!this.reduce?.matches || (!!scale && parseFloat(scale) === 0);
  }

  private after(ms: number, fn: () => void): void {
    this.timers.push(setTimeout(() => (this.isStill() ? this.still.set(true) : fn()), ms));
  }

  private stop(): void {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }

  private cycle(): void {
    this.stop();
    this.phase.set('empty');
    this.typed.set(0);
    const n = this.text().length;
    const type = (k: number) => {
      this.typed.set(k);
      this.phase.set('typing');
      if (k < n) this.after(22, () => type(k + 1));
      else this.after(440, () => this.send());
    };
    this.after(520, () => (n ? type(1) : this.send()));
  }

  private send(): void {
    this.phase.set('sent');
    this.after(380, () => {
      this.phase.set('team');
      this.after(3880, () => {
        this.phase.set('exit');
        this.after(587, () => this.cycle());
      });
    });
  }
}
