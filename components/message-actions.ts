// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Message Actions, from Ochre (https://ochreui.dev).
 * Needs ochre.css (the --ui-* tokens and shared classes), which `npx ochreui init` adds once.
 *
 * <article uiMessage>
 *   <p uiMessageText [version]="v()">{{ answers[v()] }}</p>
 *   <ui-message-actions [text]="answers[v()]" [versions]="answers" [(version)]="v" (regenerate)="retry()" (feedback)="save($event)" />
 * </article>
 * The quiet row under an assistant's answer: copy, regenerate with versions, thumbs up and down, read aloud.
 * `uiMessage` lights the bar while the message is hovered or focused.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-message-actions-quiet   bar opacity at rest (default 0.6)
 *   --ui-message-actions-size    button size (default 28px, Classic 30px, touch 36px)
 *   --ui-message-actions-bars    read-aloud equalizer color (default --ui-info)
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  Directive,
  ElementRef,
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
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
  viewChild,
} from '@angular/core';

export type MessageActionKey = 'copy' | 'regenerate' | 'feedback' | 'speak';
export type MessageVote = 'up' | 'down' | null;

export interface MessageFeedback {
  kind: MessageVote;
  /** Set when the feedback row is sent: the picked reason, or the words typed under the last one. */
  reason?: string;
}

export interface MessageActionsLabels {
  bar: string;
  copy: string;
  copyTip: string;
  copied: string;
  copyFailed: string;
  regenerate: string;
  regenerateTip: string;
  writing: string;
  regenerating: string;
  versions: string;
  previous: string;
  next: string;
  versionOf: (n: number, total: number) => string;
  good: string;
  bad: string;
  thanks: string;
  markedGood: string;
  markedBad: string;
  ask: string;
  close: string;
  send: string;
  sent: string;
  otherPlaceholder: string;
  otherLabel: string;
  read: string;
  stop: string;
  stopTip: string;
  reading: string;
  finished: string;
  stopped: string;
}

const LABELS: MessageActionsLabels = {
  bar: 'Message actions',
  copy: 'Copy message',
  copyTip: 'Copy',
  copied: 'Copied',
  copyFailed: "Couldn't copy",
  regenerate: 'Regenerate response',
  regenerateTip: 'Regenerate',
  writing: 'Writing…',
  regenerating: 'Regenerating',
  versions: 'Versions',
  previous: 'Previous version',
  next: 'Next version',
  versionOf: (n, total) => `Version ${n} of ${total}`,
  good: 'Good response',
  bad: 'Bad response',
  thanks: 'Thanks!',
  markedGood: 'Marked as good response',
  markedBad: 'Marked as bad response. Tell us what went wrong below',
  ask: 'What went wrong?',
  close: 'Close feedback',
  send: 'Send',
  sent: 'Thanks for the feedback',
  otherPlaceholder: 'Tell us more (optional)',
  otherLabel: 'What went wrong, in your words',
  read: 'Read aloud',
  stop: 'Stop reading',
  stopTip: 'Stop',
  reading: 'Reading aloud',
  finished: 'Finished reading',
  stopped: 'Stopped reading',
};

let nextId = 0;

/** Put it on the element that wraps one assistant message. Hovering or focusing anything inside lights the bar. */
@Directive({
  selector: '[uiMessage]',
  host: {
    'data-ui-message': '',
    '(pointerenter)': 'over.set(true)',
    '(pointerleave)': 'over.set(false)',
    '(focusin)': 'focused.set(true)',
    '(focusout)': 'left($event)',
  },
})
export class UiMessage {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly over = signal(false);
  protected readonly focused = signal(false);
  readonly hot = computed(() => this.over() || this.focused());

  protected left(e: FocusEvent): void {
    if (!this.el.contains(e.relatedTarget as Node | null)) this.focused.set(false);
  }
}

/** Put it on the message body. When `version` changes, the new text sharpens in and the height eases. */
@Directive({
  selector: '[uiMessageText]',
  host: { '[style.color]': "busy() ? 'var(--ui-text-muted)' : null" },
})
export class UiMessageText {
  /** Any value that changes with the shown version, usually its index. */
  readonly version = input<unknown>();
  /** Mutes the text and pulses it slowly while a new version is written. */
  readonly busy = input(false, { transform: booleanAttribute });

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const view = inject(DOCUMENT).defaultView;
    const NONE = {};
    let last: unknown = NONE;
    let height = 0;
    let pulse: Animation | undefined;
    const motion = () => {
      const css = view?.getComputedStyle(el);
      return { scale: Number(css?.getPropertyValue('--ui-motion-scale') || 1), easing: css?.getPropertyValue('--ui-ease-out').trim() || 'ease-out' };
    };
    const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => (height = el.offsetHeight));
    watch?.observe(el);
    inject(DestroyRef).onDestroy(() => {
      watch?.disconnect();
      pulse?.cancel();
    });
    afterRenderEffect(() => {
      const v = this.version();
      untracked(() => {
        const to = el.offsetHeight;
        const { scale, easing } = motion();
        if (last !== NONE && v !== last && scale > 0 && el.animate) {
          el.animate([{ opacity: 0, filter: 'blur(2px)' }, { opacity: 1, filter: 'blur(0)' }], { duration: 260 * scale, easing });
          if (height && height !== to) {
            el.animate([{ height: `${height}px`, overflow: 'hidden' }, { height: `${to}px`, overflow: 'hidden' }], { duration: 420 * scale, easing });
          }
        }
        last = v;
        height = to;
      });
    });
    afterRenderEffect(() => {
      const busy = this.busy();
      untracked(() => {
        pulse?.cancel();
        pulse = undefined;
        if (busy && motion().scale > 0 && el.animate) {
          pulse = el.animate([{ opacity: 1 }, { opacity: 0.55 }, { opacity: 1 }], { duration: 1000, iterations: Infinity, easing: 'ease-in-out' });
        }
      });
    });
  }
}

/** Internal: the tooltip above a bar button. The bar shows it by setting --_o to 1, after the --_w delay. */
@Component({
  selector: 'ui-message-tip',
  host: { 'aria-hidden': 'true' },
  template: `@for (s of [text()]; track 'tip:' + s) {<span style="animation: ui-fade-in calc(220ms * var(--ui-motion-scale)) var(--ui-ease-out)">{{ s }}</span>}`,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_o: 0;
      --_w: 0s;
      position: absolute;
      bottom: calc(100% + 6px);
      left: 50%;
      z-index: 2;
      display: grid;
      padding: calc(2px + 1px*var(--_t)) calc(8px - 1px*var(--_t));
      border-radius: 6px;
      background: color-mix(in srgb, var(--ui-bg-neutral-solid) calc(100%*var(--_t)), var(--ui-bg-surface));
      box-shadow: 0 0 0 1px color-mix(in srgb, var(--ui-hairline) calc(100% - 100%*var(--_t)), transparent), 0 4px 12px -2px color-mix(in srgb, var(--ui-bg-scrim) calc(30% - 30%*var(--_t)), transparent);
      color: color-mix(in srgb, var(--ui-text-on-neutral) calc(100%*var(--_t)), var(--ui-text));
      font: 500 calc(12px - 0.5px*var(--_t)) / calc(20px - 4px*var(--_t)) var(--ui-font-sans);
      white-space: nowrap;
      pointer-events: none;
      opacity: var(--_o);
      translate: -50% calc(3px*var(--_o) - 3px);
      transition: opacity calc(140ms*var(--ui-motion-scale)) var(--ui-ease-out) var(--_w), translate calc(200ms*var(--ui-motion-scale)) var(--ui-ease-out) var(--_w);
    }
    @media (forced-colors: active) {
      :host { border: 1px solid CanvasText; }
    }
  `,
})
export class UiMessageTip {
  readonly text = input('');
}

/** Internal: the "‹ 2 / 3 ›" switcher that unfolds next to Regenerate. */
@Component({
  selector: 'ui-message-versions',
  host: {
    '[attr.data-open]': 'count() > 1 || null',
    '[inert]': 'count() < 2',
  },
  template: `
    <span style="display: flex; min-width: 0; overflow: clip; overflow-clip-margin: 4px; opacity: var(--_v); transition: opacity calc(260ms*var(--_m)) var(--ui-ease-out) calc(100ms*var(--_m))">
      <span role="group" [attr.aria-label]="labels().versions" style="display: flex; align-items: center; gap: 2px">
        <button type="button" [attr.aria-label]="labels().previous" [attr.aria-disabled]="index() === 0 || null" (click)="step.emit(-1)">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 4 5.5 8l4 4" /></svg>
        </button>
        <span aria-hidden="true" style="display: flex; gap: 2px; color: var(--ui-text-muted); font: 12px / calc(16px + 4px*var(--_t)) var(--ui-font-sans); font-variant-numeric: tabular-nums; white-space: nowrap">
          @for (i of [index()]; track 'v' + i) {
            <b style="color: var(--ui-text); font-weight: 500; animation: ui-fade-in calc(320ms*var(--_m)) var(--ui-ease-out) calc(100ms*var(--_m)) both">{{ i + 1 }}</b>
          }
          <i style="color: var(--ui-text-disabled); font-style: normal">/</i>{{ count() }}
        </span>
        <span class="ui-sr">{{ labels().versionOf(index() + 1, count()) }}</span>
        <button type="button" [attr.aria-label]="labels().next" [attr.aria-disabled]="index() === count() - 1 || null" (click)="step.emit(1)">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6.5 4 4 4-4 4" /></svg>
        </button>
      </span>
    </span>
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_m: var(--ui-motion-scale);
      --_v: 0;
      display: grid;
      grid-template-columns: 0fr;
      transition: grid-template-columns calc(420ms*var(--_m)) var(--ui-ease-out);
    }
    :host([data-open]) { --_v: 1; grid-template-columns: 1fr; }
    button {
      display: grid;
      place-items: center;
      width: 20px;
      height: var(--_s, 28px);
      margin: 0;
      padding: 0;
      border: 0;
      border-radius: calc(6px + 1px*var(--_t));
      background: none;
      color: var(--ui-gray-500);
      cursor: pointer;
      transition: color calc(160ms*var(--_m)) var(--ui-ease-out), background-color calc(160ms*var(--_m)) var(--ui-ease-out);
    }
    @media (hover: hover) {
      button:hover:not([aria-disabled]) { background: color-mix(in srgb, var(--ui-text) calc(3.5% + 2.5%*var(--_t)), transparent); color: var(--ui-text); }
    }
    button:focus-visible { outline: 2px solid var(--ui-focus-ring); outline-offset: 2px; }
    [aria-disabled] { opacity: var(--ui-disabled-opacity); cursor: default; }
    svg {
      width: calc(16px - 2px*var(--_t));
      height: calc(16px - 2px*var(--_t));
      fill: none;
      stroke: currentColor;
      stroke-width: calc(1.35px - 0.2px*var(--_t));
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    svg:dir(rtl) { scale: -1 1; }
    @media (pointer: coarse) {
      button { width: 28px; }
    }
    @media (forced-colors: active) {
      [aria-disabled] { color: GrayText; }
    }
  `,
})
export class UiMessageVersions {
  readonly count = input(1);
  readonly index = input(0);
  readonly labels = input.required<MessageActionsLabels>();
  readonly step = output<number>();
}

/** Internal: the row that thumbs down unfolds: "What went wrong?", quick reasons, Send and an optional text field. */
@Component({
  selector: 'ui-message-feedback',
  host: { '(keydown.escape)': 'closed.emit()' },
  template: `
    <div class="f" [attr.data-open]="open() || null">
      <div [style]="clip">
        <div role="group" [attr.aria-labelledby]="askId" style="container-type: inline-size; margin-top: calc(2px*var(--_t)); padding: calc(10px + 2px*var(--_t)) calc(8px + 6px*var(--_t)) calc(8px + 6px*var(--_t)); border-radius: calc(16px*var(--_t)); background: color-mix(in srgb, var(--ui-bg-surface) calc(100%*var(--_t)), transparent); box-shadow: 0 0 0 1px color-mix(in srgb, var(--ui-hairline) calc(60%*var(--_t)), transparent), 0 1px 3px color-mix(in srgb, var(--ui-bg-scrim) calc(20%*var(--_t)), transparent)">
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; height: var(--_xs); margin-bottom: calc(8px - 2px*var(--_t)); color: var(--ui-text); font: 500 calc(13px - 0.5px*var(--_t)) / 20px var(--ui-font-sans)">
            <span [id]="askId">{{ labels().ask }}</span>
            <button type="button" class="x" [attr.aria-label]="labels().close" (click)="closed.emit()"
              style="display: grid; place-items: center; width: var(--_xs); height: var(--_xs); margin: 0; padding: 0; border: var(--_bd, 0); border-radius: calc(6px + 1px*var(--_t)); background: var(--_bg); color: var(--_fg); cursor: pointer">
              <svg viewBox="0 0 16 16" aria-hidden="true" [style]="icon"><path d="m4.5 4.5 7 7m0-7-7 7" /></svg>
            </button>
          </div>
          <div style="display: flex; flex-wrap: wrap; gap: calc(8px - 2px*var(--_t))">
            @for (r of reasons(); track r) {
              <button type="button" class="c" dir="auto" [attr.aria-pressed]="picked() === r" [disabled]="sent()" (click)="pick(r)" [style]="chip">{{ r }}</button>
            }
            <button type="button" class="s" [disabled]="!picked() && !sent()" [attr.aria-disabled]="sent() || null" [attr.data-sent]="sent() || null" (click)="send()" [style]="send_">
              @for (k of [sent()]; track 'sent:' + k) {
                <span style="display: inline-flex; align-items: center; gap: 4px; animation: ui-blur-in calc(300ms*var(--_m)) var(--ui-ease-out)">
                  @if (k) {
                    <svg viewBox="0 0 16 16" aria-hidden="true" [style]="icon" [style.width.px]="14" [style.height.px]="14"><path d="m3 8.5 3 3 7-7" /></svg>{{ labels().thanks }}
                  } @else {
                    {{ labels().send }}
                  }
                </span>
              }
            </button>
          </div>
          <div class="f" [attr.data-open]="typing() || null" [inert]="!typing()">
            <div [style]="clip">
              <input type="text" dir="auto" [placeholder]="labels().otherPlaceholder" [attr.aria-label]="labels().otherLabel" [value]="words()" [readOnly]="sent()"
                (input)="words.set($any($event.target).value)" (keydown.enter)="send()"
                style="box-sizing: border-box; width: 100%; height: var(--_ih); margin: 8px 0 0; padding: 0 10px; border: var(--_bd, 0); border-radius: calc(6px + 2px*var(--_t)); background: color-mix(in srgb, var(--ui-text) calc(5%*var(--_t)), var(--ui-bg-surface)); box-shadow: inset 0 0 0 1px var(--ui-border-strong); color: var(--ui-text); font: var(--_if, calc(13px - 0.5px*var(--_t))) / 20px var(--ui-font-sans)" />
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_m: var(--ui-motion-scale);
      --_h: calc(28px - 2px*var(--_t));
      --_xs: 24px;
      --_ih: calc(32px - 2px*var(--_t));
      --_cur: pointer;
      display: block;
      font-family: var(--ui-font-sans);
    }
    .f {
      --_v: 0;
      --_od: calc(220ms*var(--_m));
      --_dl: 0s;
      display: grid;
      grid-template-rows: 0fr;
      transition: grid-template-rows calc(420ms*var(--_m)) var(--ui-ease-out);
    }
    .x { --_bg: none; --_fg: var(--ui-gray-500); }
    .c { --_bg: color-mix(in srgb, var(--ui-text) calc(5%*var(--_t)), transparent); --_fg: color-mix(in srgb, var(--ui-text) calc(40%*var(--_t)), var(--ui-text-muted)); }
    .s { --_bg: var(--ui-bg-neutral-solid); --_fg: var(--ui-text-on-neutral); }
    [data-open] { --_v: 1; --_od: calc(320ms*var(--_m)); --_dl: calc(80ms*var(--_m)); grid-template-rows: 1fr; }
    @media (hover: hover) {
      .c:hover:enabled:not([aria-pressed='true']), .x:hover { --_bg: color-mix(in srgb, var(--ui-text) calc(3.5% + 5%*var(--_t)), transparent); --_fg: var(--ui-text); }
    }
    [aria-pressed='true'] {
      --_bg: color-mix(in srgb, var(--ui-info-soft) calc(100%*var(--_t)), color-mix(in srgb, var(--ui-text) 6.5%, transparent));
      --_fg: color-mix(in srgb, var(--ui-info) calc(100%*var(--_t)), var(--ui-text));
    }
    :disabled { --_cur: default; }
    :disabled:not([aria-pressed='true']) { opacity: var(--_dop, var(--ui-disabled-opacity)); }
    [data-sent] { --_bg: var(--ui-success-soft); --_fg: var(--ui-success); --_cur: default; }
    :focus-visible { outline: 2px solid var(--ui-focus-ring); outline-offset: 2px; }
    ::placeholder { color: var(--ui-text-placeholder); }
    @container (max-width: 319px) {
      .s { flex-basis: 100%; }
    }
    @media (pointer: coarse) {
      :host { --_h: 34px; --_xs: 32px; --_ih: 38px; --_if: var(--ui-text-field-touch); }
    }
    @media (forced-colors: active) {
      :host { --_bd: 1px solid CanvasText; }
      [aria-pressed='true'] { forced-color-adjust: none; --_bg: Highlight; --_fg: HighlightText; }
      .s:disabled { color: GrayText; }
    }
  `,
})
export class UiMessageFeedback {
  readonly open = input(false);
  readonly reasons = input<readonly string[]>([]);
  readonly other = input<string | null>(null);
  readonly labels = input.required<MessageActionsLabels>();
  readonly submitted = output<string>({ alias: 'sent' });
  readonly closed = output<void>();
  readonly done = output<void>();

  protected readonly clip =
    'display: grid; min-height: 0; overflow: clip; overflow-clip-margin: 4px; opacity: var(--_v); transition: opacity var(--_od) var(--ui-ease-out) var(--_dl)';
  protected readonly icon =
    'width: calc(16px - 2px*var(--_t)); height: calc(16px - 2px*var(--_t)); fill: none; stroke: currentColor; stroke-width: 1.35; stroke-linecap: round; stroke-linejoin: round';
  private readonly pill =
    'display: inline-flex; align-items: center; justify-content: center; height: var(--_h); margin: 0; border: var(--_bd, 0); border-radius: calc(6px + 2px*var(--_t)); font: inherit; font-size: calc(13px - 1px*var(--_t)); line-height: 20px; cursor: var(--_cur); transition: background-color calc(160ms*var(--_m)) var(--ui-ease-out), color calc(160ms*var(--_m)) var(--ui-ease-out), opacity calc(200ms*var(--_m)) var(--ui-ease-out);';
  protected readonly chip =
    this.pill +
    'padding: 0 calc(10px - 1px*var(--_t)); font-weight: calc(500 - 100*var(--_t)); background: var(--_bg); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ui-hairline) calc(100% - 100%*var(--_t)), transparent); color: var(--_fg)';
  protected readonly send_ =
    this.pill +
    '--_dop: calc(0.3 + 0.02*var(--_t)); min-width: calc(60px - 2px*var(--_t)); margin-inline-start: auto; padding: 0 calc(10px + 1px*var(--_t)); font-weight: 500; background: var(--_bg); color: var(--_fg)';

  protected readonly askId = `ui-message-ask-${nextId++}`;
  protected readonly picked = signal<string | null>(null);
  protected readonly words = signal('');
  protected readonly sent = signal(false);
  protected readonly typing = computed(() => !this.sent() && this.picked() !== null && this.picked() === this.other());
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    effect(() => {
      if (!this.open()) return;
      untracked(() => {
        clearTimeout(this.timer);
        this.picked.set(null);
        this.words.set('');
        this.sent.set(false);
      });
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected pick(r: string): void {
    this.picked.update((p) => (p === r ? null : r));
  }

  protected send(): void {
    const picked = this.picked();
    if (!picked || this.sent()) return;
    const typed = this.typing() ? this.words().trim() : '';
    this.sent.set(true);
    this.submitted.emit(typed || picked);
    this.timer = setTimeout(() => this.done.emit(), 1500);
  }
}

@Component({
  selector: 'ui-message-actions',
  imports: [UiMessageTip, UiMessageVersions, UiMessageFeedback],
  host: {
    '[attr.data-hot]': 'hot() || null',
  },
  template: `
    <div class="bar" role="group" [attr.aria-label]="name()" [attr.data-warm]="warm() || null" (pointerover)="warmUp()" (pointerleave)="coolDown()"
      style="display: flex; align-items: center; gap: var(--_bg); padding-block: calc(4px*var(--_t)); padding-inline: calc(6px*var(--_t)) calc(4px*var(--_t)); transition: opacity calc(240ms*var(--_m)) var(--_e)">
      @for (key of actions(); track key) {
        @switch (key) {
          @case ('copy') {
            <span class="slot" style="position: relative; display: grid">
              <button type="button" class="b ui-hit" [attr.aria-label]="t().copy" (click)="copy()">
                <span class="sw" [class.on]="copyState() === 'ok'" style="display: grid; scale: var(--_z); transition: scale var(--_d) var(--_e)">
                  <svg viewBox="0 0 16 16" aria-hidden="true" style="grid-area: 1 / 1; opacity: var(--_a); scale: calc(0.6 + 0.4*var(--_a)); filter: blur(calc(2px - 2px*var(--_a))); transition: var(--_x)">
                    <g style="fill: currentColor; stroke: none; opacity: calc(1 - var(--_t))">
                      <path d="M3.2 1h5.6A2.2 2.2 0 0 1 11 3.2v.3H5.7a2.2 2.2 0 0 0-2.2 2.2V11h-.3A2.2 2.2 0 0 1 1 8.8V3.2A2.2 2.2 0 0 1 3.2 1Z" />
                      <rect x="5" y="5" width="10" height="10" rx="2.2" />
                    </g>
                    <g style="stroke-width: 1.15px; opacity: var(--_t)">
                      <rect x="5.5" y="5.5" width="9" height="9" rx="1.8" />
                      <path d="M10.5 5.5V3.3a1.8 1.8 0 0 0-1.8-1.8H3.3a1.8 1.8 0 0 0-1.8 1.8v5.4a1.8 1.8 0 0 0 1.8 1.8h2.2" />
                    </g>
                  </svg>
                  <svg viewBox="0 0 16 16" aria-hidden="true" style="grid-area: 1 / 1; opacity: var(--_on); scale: calc(0.6 + 0.4*var(--_on)); filter: blur(calc(2px - 2px*var(--_on))); transition: var(--_x)">
                    <g style="opacity: calc(1 - var(--_t))">
                      <circle cx="8" cy="8" r="6.5" style="fill: var(--ui-success); stroke: none" />
                      <path d="m5.4 8.1 1.8 1.8 3.5-3.7" style="stroke: var(--ui-bg-surface); stroke-width: 1.5px" />
                    </g>
                    <path pathLength="1" d="m3 8.4 3.3 3.3L13 4.6"
                      style="opacity: var(--_t); stroke: var(--ui-success); stroke-width: 1.5px; stroke-dasharray: 1; animation: var(--_draw, none) calc(340ms*var(--_m)) var(--_e) 60ms both" />
                  </svg>
                </span>
              </button>
              <ui-message-tip [attr.data-show]="copyState() ? '' : null" [text]="copyState() === 'ok' ? t().copied : copyState() ? t().copyFailed : t().copyTip" />
            </span>
          }
          @case ('regenerate') {
            <span class="slot" style="position: relative; display: grid">
              <button type="button" class="b ui-hit" [attr.aria-label]="t().regenerate" [attr.data-spin]="busy() || null" (click)="regen()">
                <svg viewBox="0 0 16 16" aria-hidden="true" style="animation: var(--_spin, none) calc(900ms*var(--_m)) linear infinite">
                  <path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M12.2 1.6v2.9H9.3" />
                </svg>
              </button>
              <ui-message-tip [text]="busy() ? t().writing : t().regenerateTip" />
            </span>
            <ui-message-versions [count]="count()" [index]="index()" [labels]="t()" (step)="step($event)" />
          }
          @case ('feedback') {
            <span class="slot" style="position: relative; display: grid">
              <button type="button" class="b v ui-hit" [attr.aria-label]="t().good" [attr.aria-pressed]="vote() === 'up'" (click)="cast('up')">
                <svg viewBox="0 0 16 16" aria-hidden="true"><g [style]="solid"><rect x="1.5" y="7" width="3.3" height="7.5" rx=".9" /><path [attr.d]="thumb" /></g></svg>
              </button>
              <ui-message-tip [text]="vote() === 'up' ? t().thanks : t().good" />
            </span>
            <span class="slot" style="position: relative; display: grid">
              <button #down type="button" class="b v ui-hit" [attr.aria-label]="t().bad" [attr.aria-pressed]="vote() === 'down'" [attr.aria-expanded]="open()"
                [attr.aria-controls]="rowId" (click)="cast('down')" (keydown.escape)="open() ? closeRow(true) : undefined">
                <svg viewBox="0 0 16 16" aria-hidden="true"><g [style]="solid" transform="matrix(1 0 0 -1 0 16)"><rect x="1.5" y="7" width="3.3" height="7.5" rx=".9" /><path [attr.d]="thumb" /></g></svg>
              </button>
              <ui-message-tip [text]="t().bad" />
            </span>
          }
          @case ('speak') {
            <span class="slot" style="position: relative; display: grid">
              <button type="button" class="b sp ui-hit" [attr.aria-label]="playing() ? t().stop : t().read" [attr.aria-pressed]="playing()" (click)="speak()">
                <span class="sw" [class.on]="playing()" style="display: grid; scale: var(--_z); transition: scale var(--_d) var(--_e)">
                  <svg viewBox="0 0 16 16" aria-hidden="true" style="grid-area: 1 / 1; opacity: var(--_a); scale: calc(0.6 + 0.4*var(--_a)); filter: blur(calc(2px - 2px*var(--_a))); transition: var(--_x)">
                    <path [style]="solid" d="M2.5 5.8h2L8 3v10l-3.5-2.8h-2a1 1 0 0 1-1-1V6.8a1 1 0 0 1 1-1Z" />
                    <path d="M10.6 6.1a2.6 2.6 0 0 1 0 3.8m2-5.7a5.3 5.3 0 0 1 0 7.6" />
                  </svg>
                  <span aria-hidden="true" style="grid-area: 1 / 1; display: flex; align-items: center; justify-content: center; gap: 2px; width: 16px; height: 16px; color: var(--ui-message-actions-bars, var(--ui-info)); opacity: var(--_on); scale: calc(0.6 + 0.4*var(--_on)); filter: blur(calc(2px - 2px*var(--_on))); transition: var(--_x)">
                    @for (bar of bars; track $index) {
                      <i [style.--_q]="bar[0]" [style.--_p]="bar[1]" [style.--_l]="bar[2]"></i>
                    }
                  </span>
                </span>
              </button>
              <ui-message-tip [text]="playing() ? t().stopTip : t().read" />
            </span>
          }
        }
      }
    </div>
    @if (actions().includes('feedback')) {
      <ui-message-feedback [id]="rowId" [inert]="!open()" [open]="open()" [reasons]="reasons()" [other]="otherReason()" [labels]="t()"
        (sent)="sent($event)" (closed)="closeRow(true)" (done)="closeRow(false)" />
    }
    <span class="ui-sr" aria-live="polite">{{ live() }}</span>
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_m: var(--ui-motion-scale);
      --_e: var(--ui-ease-out);
      --_d: calc(160ms*var(--_m));
      --_x: opacity calc(200ms*var(--_m)) var(--_e), scale calc(300ms*var(--_m)) var(--_e), filter calc(300ms*var(--_m)) var(--_e);
      --_s: var(--ui-message-actions-size, calc(28px + 2px*var(--_t)));
      --_bg: 2px;
      --_z: 1;
      --_a: 1;
      --_on: 0;
      --_f: calc(1 - var(--_t));
      display: block;
      font-family: var(--ui-font-sans);
    }
    .bar { opacity: var(--ui-message-actions-quiet, 0.6); }
    :host(:focus-within) .bar, :host([data-hot]) .bar { opacity: 1; }
    @media (hover: hover) { :host(:hover) .bar { opacity: 1; } }
    .b {
      display: grid;
      place-items: center;
      width: var(--_s);
      height: var(--_s);
      margin: 0;
      padding: 0;
      border: 0;
      border-radius: calc(6px + 2px*var(--_t));
      background: none;
      color: var(--ui-gray-500);
      cursor: pointer;
      transition: color var(--_d) var(--_e), background-color var(--_d) var(--_e), box-shadow var(--_d) var(--_e);
    }
    @media (hover: hover) {
      .b:hover:not([aria-pressed='true']) { background: color-mix(in srgb, var(--ui-text) calc(3.5% + 2.5%*var(--_t)), transparent); color: var(--ui-text); }
    }
    .b:focus-visible { outline: 2px solid var(--ui-focus-ring); outline-offset: 2px; }
    .b:active { --_z: 0.9; }
    [aria-pressed='true'] {
      --_f: 1;
      background: color-mix(in srgb, var(--ui-text) calc(6.5% - 6.5%*var(--_t)), transparent);
      box-shadow: inset 0 0 0 .5px color-mix(in srgb, var(--ui-hairline) calc(100% - 100%*var(--_t)), transparent), 0 1px 2px color-mix(in srgb, var(--ui-gray-1000) calc(8% - 8%*var(--_t)), transparent);
      color: var(--ui-text);
    }
    .sp[aria-pressed='true'] { background: color-mix(in srgb, var(--ui-info-soft) calc(100%*var(--_t)), color-mix(in srgb, var(--ui-text) 6.5%, transparent)); }
    svg {
      width: 16px;
      height: 16px;
      fill: none;
      stroke: currentColor;
      stroke-width: calc(1.35px - 0.2px*var(--_t));
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .b > svg { scale: var(--_z); transition: scale var(--_d) var(--_e); }
    .v[aria-pressed='true'] > svg { animation: pop calc(420ms*var(--_m)) var(--_e); }
    @keyframes pop { 28% { scale: calc(1.21 + 0.06*var(--_t)); } 70% { scale: 0.97; } }
    [data-spin] { --_spin: ui-spin; }
    .on { --_a: 0; --_on: 1; --_draw: ui-draw; }
    i { width: 2px; height: calc(11px + 1px*var(--_t)); border-radius: 1px; background: currentColor; scale: 1 calc(0.3 + var(--_on)*(var(--_q) - 0.3)); }
    .on i { animation: eq calc(var(--_p)*var(--_m)) ease-in-out var(--_l) infinite; }
    @keyframes eq { 0%, 100% { scale: 1 0.3; } 50% { scale: 1 1; } }
    @media (hover: hover) {
      .slot:hover > ui-message-tip { --_o: 1; --_w: 380ms; }
      [data-warm] .slot:hover > ui-message-tip { --_w: 0s; }
    }
    .slot:has(:focus-visible) > ui-message-tip, [data-show] { --_o: 1; --_w: 0s; }
    @media (pointer: coarse) {
      :host { --_s: var(--ui-message-actions-size, 36px); --_bg: max(2px, var(--ui-control-h-touch-min) - var(--_s)); }
      .bar { opacity: 1; }
    }
    @media (forced-colors: active) {
      [aria-pressed='true'] { forced-color-adjust: none; background: Highlight; color: HighlightText; }
    }
  `,
})
export class UiMessageActions {
  /** The message text. Copy writes it, and an uncontrolled read aloud is timed by its length. */
  readonly text = input('');
  /** Which actions show, in this order. `feedback` is both thumbs. */
  readonly actions = input<readonly MessageActionKey[]>(['copy', 'regenerate', 'feedback', 'speak']);
  /** All versions, or how many there are. From two on, a "‹ 2 / 3 ›" switcher unfolds next to Regenerate. */
  readonly versions = input<number | readonly string[]>(1);
  /** The shown version, 0-based. Unbound, it shows the newest and jumps to each new one. */
  readonly version = model<number | undefined>(undefined);
  /** Keeps the arrow spinning and the bar lit while a new version is written. Presses are ignored meanwhile. */
  readonly regenerating = input(false, { transform: booleanAttribute });
  /** The vote on the shown version. A new version starts without one. */
  readonly vote = model<MessageVote>(null);
  /** Quick reasons in the row that thumbs down opens. Single choice. */
  readonly reasons = input<readonly string[]>(['Not accurate', 'Too long', "Didn't follow instructions", 'Other']);
  /** The reason that unfolds a text field; its words are sent instead. `null` for none. */
  readonly otherReason = input<string | null>('Other');
  /** Read aloud is playing. Bind it to drive real speech; unbound, it plays for `speakDuration` and stops. */
  readonly speaking = model<boolean | undefined>(undefined);
  /** How long an unbound read aloud plays, in ms. Default: 60 ms per character, at least 2.6 s. */
  readonly speakDuration = input<number | undefined, unknown>(undefined, {
    transform: (v: unknown) => (v == null || v === '' ? undefined : numberAttribute(v)),
  });
  /** Faded until the message or the bar is hovered or focused. Touch screens always show it fully. */
  readonly quiet = input(true, { transform: booleanAttribute });
  /** Accessible name of the bar. Default: labels.bar. */
  readonly label = input<string>();
  readonly labels = input<Partial<MessageActionsLabels>>({});

  /** After a successful copy, with the text. */
  readonly copied = output<string>();
  readonly regenerate = output<void>();
  /** The vote at once (`null` when taken back), then `down` with a reason when the row is sent. */
  readonly feedback = output<MessageFeedback>();

  private readonly message = inject(UiMessage, { optional: true });
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly doc = inject(DOCUMENT);
  private readonly life = inject(DestroyRef);
  private readonly down = viewChild<ElementRef<HTMLButtonElement>>('down');
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();

  protected readonly rowId = `ui-message-feedback-${nextId++}`;
  protected readonly thumb = 'm5.8 7.2 2.5-5.3c1.1 0 1.9.9 1.9 2v2.5h2.9a1.6 1.6 0 0 1 1.6 1.9l-1 5a1.6 1.6 0 0 1-1.6 1.2H5.8Z';
  protected readonly solid = 'fill: currentColor; fill-opacity: var(--_f); stroke-width: calc(1.15px*var(--_t))';
  protected readonly bars = [
    ['0.8', '900ms', '0s'],
    ['0.5', '760ms', '-300ms'],
    ['0.8', '1000ms', '-520ms'],
    ['0.5', '820ms', '-140ms'],
  ];
  protected readonly t = computed(() => ({ ...LABELS, ...this.labels() }));
  protected readonly name = computed(() => this.label() ?? this.t().bar);
  protected readonly count = computed(() => {
    const v = this.versions();
    return Math.max(1, typeof v === 'number' ? Math.floor(v) || 1 : v.length);
  });
  protected readonly index = computed(() => Math.min(this.count() - 1, Math.max(0, this.version() ?? this.count() - 1)));
  protected readonly copyState = signal<'ok' | 'fail' | null>(null);
  protected readonly turning = signal(false);
  protected readonly busy = computed(() => this.regenerating() || this.turning());
  protected readonly playing = computed(() => !!this.speaking());
  protected readonly open = signal(false);
  protected readonly warm = signal(false);
  protected readonly live = signal('');
  protected readonly hot = computed(
    () => !this.quiet() || !!this.message?.hot() || this.busy() || this.playing() || this.open() || this.copyState() !== null,
  );
  private free?: boolean;
  private quietStop = false;

  constructor() {
    let seen = 0;
    effect(() => {
      const n = this.count();
      untracked(() => {
        if (seen && n > seen) {
          this.version.set(n - 1);
          this.vote.set(null);
          this.open.set(false);
          this.say(this.t().versionOf(n, n));
        }
        seen = n;
      });
    });
    let first = true;
    effect(() => {
      this.text();
      untracked(() => {
        if (!first && this.playing()) this.stopSpeaking(this.t().stopped);
        first = false;
      });
    });
    let was = false;
    effect(() => {
      const on = this.playing();
      untracked(() => {
        if (was && !on && !this.quietStop) this.say(this.t().finished);
        was = on;
        this.quietStop = false;
      });
    });
    inject(DestroyRef).onDestroy(() => this.timers.forEach((id) => clearTimeout(id)));
    afterNextRender(() => {
      if (!isDevMode()) return;
      if (!this.name()) console.warn('ui-message-actions: give the bar a name with label or labels.bar.', this.el);
      if (!this.text() && this.actions().some((a) => a === 'copy' || a === 'speak')) {
        console.warn('ui-message-actions: set text, so Copy and Read aloud have something to work with.', this.el);
      }
    });
  }

  protected async copy(): Promise<void> {
    const text = this.text();
    try {
      const clipboard = this.doc.defaultView?.navigator.clipboard;
      if (!clipboard) throw new Error('No clipboard');
      await clipboard.writeText(text);
      if (this.life.destroyed) return; // the clipboard answered after the bar left
      this.copyState.set('ok');
      this.copied.emit(text);
      this.say(this.t().copied);
    } catch {
      if (this.life.destroyed) return;
      this.copyState.set('fail');
      this.say(this.t().copyFailed);
    }
    this.later('copy', 1600, () => this.copyState.set(null));
  }

  protected regen(): void {
    if (this.regenerating()) return;
    this.open.set(false);
    this.vote.set(null);
    this.turning.set(true);
    this.later('turn', 900, () => this.turning.set(false));
    this.say(this.t().regenerating);
    this.regenerate.emit();
  }

  protected step(d: number): void {
    const i = this.index() + d;
    if (i < 0 || i >= this.count()) return;
    this.version.set(i);
    this.say(this.t().versionOf(i + 1, this.count()));
  }

  protected cast(kind: 'up' | 'down'): void {
    const next = this.vote() === kind ? null : kind;
    this.vote.set(next);
    this.open.set(next === 'down');
    this.feedback.emit({ kind: next });
    this.say(next === 'up' ? this.t().markedGood : next === 'down' ? this.t().markedBad : '');
  }

  protected sent(reason: string): void {
    this.feedback.emit({ kind: 'down', reason });
    this.say(this.t().sent);
  }

  protected closeRow(always: boolean): void {
    const row = this.doc.getElementById(this.rowId);
    if (always || row?.contains(this.doc.activeElement)) this.down()?.nativeElement.focus();
    this.open.set(false);
  }

  protected speak(): void {
    this.free ??= this.speaking() === undefined;
    if (this.playing()) {
      this.stopSpeaking(this.t().stopped);
      return;
    }
    this.speaking.set(true);
    this.say(this.t().reading);
    if (this.free) {
      this.later('speak', this.speakDuration() ?? Math.max(2600, this.text().length * 60), () => this.speaking.set(false));
    }
  }

  protected warmUp(): void {
    if (this.warm() || this.timers.has('warm')) return;
    this.later('warm', 380, () => this.warm.set(true));
  }

  protected coolDown(): void {
    clearTimeout(this.timers.get('warm'));
    this.timers.delete('warm');
    this.warm.set(false);
  }

  private stopSpeaking(message: string): void {
    clearTimeout(this.timers.get('speak'));
    this.timers.delete('speak');
    this.quietStop = true;
    this.speaking.set(false);
    this.say(message);
  }

  private say(message: string): void {
    this.live.set('');
    if (message) this.later('say', 40, () => this.live.set(message));
  }

  private later(key: string, ms: number, fn: () => void): void {
    clearTimeout(this.timers.get(key));
    this.timers.set(
      key,
      setTimeout(() => {
        this.timers.delete(key);
        fn();
      }, ms),
    );
  }
}
