// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Comment Thread, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens and shared keyframes), which `npx ochreui init` adds once.
 *
 * <ui-comment-thread [(messages)]="messages" [currentUser]="me" [assistant]="atlas" [replyHandler]="ask" closable (closed)="…" />
 * One conversation on one thing: a header with the count, the messages, and a reply field.
 * A leading /command shows as a chip; an assistant's status line folds open its details.
 * Replies are posted by the thread itself. When `replyHandler` returns a promise, the assistant
 * shows "Thinking…" until it settles, then its answer rises in.
 * Bring your own <input uiThreadReply> inside to bind the draft to a form; otherwise one is drawn.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-comment-thread-width      card width (default 420px, never wider than its container)
 *   --ui-comment-thread-list-min   smallest message list height (default 290px; 250px under 400px wide)
 *   --ui-comment-thread-list-max   list height before it scrolls (default 340px; 280px under 400px wide)
 */
import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  Directive,
  ElementRef,
  LOCALE_ID,
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  computed,
  contentChild,
  inject,
  input,
  isDevMode,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';

export interface ThreadAuthor {
  id: string;
  name: string;
  /** Picture URL. Assistants without one get a gradient mark, people their initial. */
  avatar?: string;
  assistant?: boolean;
}

export type ThreadTone = 'success' | 'info' | 'warning' | 'danger';

export interface ThreadStatus {
  label: string;
  /** Color of the disc before the label. Default `success`. */
  tone?: ThreadTone;
  /** Lines folded under the status; the status becomes a button when there are any. */
  details?: string[];
}

export interface ThreadMessage {
  id: string;
  author: ThreadAuthor;
  createdAt: Date | string | number;
  text?: string;
  /** Shown as a chip before the text, e.g. `edit`. A leading `/word` in `text` is read as one too. */
  command?: string;
  status?: ThreadStatus;
}

export type ThreadReplyHandler = (text: string) => ThreadMessage | Promise<ThreadMessage | void> | void;

export type ThreadTimeUnit = 'minute' | 'hour' | 'day';

export interface CommentThreadLabels {
  count: (n: number) => string;
  close: string;
  messages: string;
  reply: string;
  placeholder: (assistant?: string) => string;
  send: string;
  thinking: string;
  isThinking: (name: string) => string;
  justNow: string;
  ago: (n: number, unit: ThreadTimeUnit) => string;
  failed: string;
  retry: string;
}

const LABELS: CommentThreadLabels = {
  count: (n) => `${n} ${n === 1 ? 'message' : 'messages'}`,
  close: 'Close comment',
  messages: 'Messages',
  reply: 'Reply',
  placeholder: (a) => (a ? `Reply, or ask @${a}…` : 'Reply…'),
  send: 'Send reply',
  thinking: 'Thinking…',
  isThinking: (name) => `${name} is thinking`,
  justNow: 'just now',
  ago: (n, unit) => `${n}${{ minute: 'min', hour: 'h', day: 'd' }[unit]} ago`,
  failed: 'No answer came back.',
  retry: 'Try again',
};

const COMMAND = /^\/(\S+)\s*/;

let nextId = 0;

const T = 'var(--_t)';
const F = 'var(--_f)';
const ELLIPSIS = 'overflow: hidden; text-overflow: ellipsis; white-space: nowrap';
const QUIET = `flex: none; color: var(--ui-text-muted); font-size: calc(12px + .5px * ${T}); line-height: calc(16px + 2.6px * ${T}); white-space: nowrap`;
const SB = `position: relative; display: inline-flex; align-items: center; gap: calc(6px + 1px * ${T}); max-inline-size: 100%; box-sizing: border-box; block-size: var(--_sb); margin: 0; margin-inline-start: calc(-4px * ${T}); padding: 0; padding-inline: calc(6px + 2px * ${T}) calc(4px + 2px * ${T}); border: 0; border-radius: calc(6px + 2px * ${T}); background: var(--_bg, none); color: inherit; font: calc(500 - 100 * ${T}) calc(13px + 1px * ${T}) / 20px var(--ui-font-sans); transition: background-color var(--_hv) var(--ui-ease-out)`;
const INPUT = `box-sizing: border-box; block-size: var(--_ih); padding: 1px calc(2px * ${T}); font-size: calc(13px + 1px * ${T})`;

const S = {
  card: `container-type: inline-size; display: flex; flex-direction: column; overflow: hidden; padding: calc(6px * ${T}); border-radius: calc(10px + 12px * ${T}); background: color-mix(in srgb, var(--ui-tray-bg) calc(100% * ${T}), var(--ui-bg-surface)); box-shadow: 0 0 0 calc(.5px * ${F}) color-mix(in srgb, var(--ui-bg-muted) 88%, var(--ui-bg-surface)), 0 calc(1px * ${F}) calc(1px * ${F}) calc(-1px * ${F}) var(--_sh), 0 calc(1px * ${F}) calc(2px * ${F}) var(--_sh)`,
  head: `display: flex; align-items: center; gap: calc(8px + 2px * ${T}); box-sizing: border-box; min-block-size: calc(49px - 3px * ${T}); padding-block: calc(10px - 4px * ${T}); padding-inline: var(--_px) 10px; border-block-end: calc(1px * ${F}) solid var(--_line)`,
  title: `${ELLIPSIS}; margin: 0; font: var(--ui-weight-medium) calc(13px + 2px * ${T}) / calc(20px + 2px * ${T}) var(--ui-font-sans)`,
  count: `${QUIET}; margin-inline-end: auto`,
  close: `--_s: var(--_xs); position: relative; border-radius: calc(6px + 2px * ${T}); background: var(--_bg, none); color: var(--_cc, var(--_ic)); transition-duration: var(--_hv)`,
  box: `overflow: hidden; border-radius: calc(16px * ${T}); outline: calc(1px * ${T}) solid var(--_pe, var(--ui-border)); outline-offset: -1px; background: var(--ui-bg-surface); box-shadow: 0 calc(1px * ${T}) calc(2px * ${T}) var(--_sh); transition: block-size calc(380ms * var(--_ms)) var(--ui-ease-out), outline-color var(--_hv)`,
  list: `display: grid; align-content: start; gap: calc(16px + 2px * ${T}); box-sizing: border-box; min-block-size: var(--_min); max-block-size: var(--_lock, var(--_max)); padding: 16px var(--_px) calc(12px + 6px * ${T}); overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none; outline: 0`,
  meta: `display: flex; align-items: center; gap: calc(8px + 1px * ${T}); min-inline-size: 0`,
  avatar: `display: grid; place-items: center; flex: none; inline-size: calc(20px + 4px * ${T}); aspect-ratio: 1; overflow: hidden; border-radius: 50%; background: var(--ui-bg-muted); color: var(--ui-text-muted); font-size: calc(10px + 1px * ${T}); font-weight: var(--ui-weight-medium)`,
  mark: 'linear-gradient(135deg, var(--ui-blue-light) 15%, var(--ui-purple-light))',
  img: `inline-size: 100%; block-size: 100%; object-fit: cover; border-radius: 50%; outline: calc(.5px + .5px * ${T}) solid var(--ui-hairline); outline-offset: calc(-.5px - .5px * ${T})`,
  name: `${ELLIPSIS}; font-weight: var(--ui-weight-medium); font-size: calc(13px + 1px * ${T})`,
  time: `${QUIET}; margin-inline-start: auto; padding-inline-start: 8px`,
  body: `margin: calc(4px + 4px * ${T}) 0 0; padding-inline-start: calc(28px * ${F}); color: color-mix(in srgb, var(--ui-text-muted) calc(55% * ${T}), var(--ui-text)); font-size: calc(13px + 1px * ${T}); line-height: calc(20px + 1px * ${T}); white-space: pre-line; overflow-wrap: anywhere`,
  command: `display: inline-block; margin-inline-end: calc(1px * ${F}); padding: 0 calc(5px * ${F}); border-radius: 5px; background: color-mix(in srgb, var(--_line) calc(100% * ${F}), transparent); color: var(--ui-text-muted); font-size: calc(12px + 2px * ${T}); line-height: calc(18px + 3px * ${T}); font-weight: calc(500 - 100 * ${T})`,
  status: `display: flex; flex-direction: column; align-items: flex-start; margin-block-start: calc(4px + 4px * ${T}); padding-inline-start: calc(22px * ${F})`,
  toggle: `${SB}; cursor: pointer`,
  line: SB,
  label: ELLIPSIS,
  disc: `display: grid; place-items: center; flex: none; inline-size: calc(13px + 3px * ${T}); aspect-ratio: 1; margin: calc(1.5px * ${F}); border-radius: 50%; background: var(--_icb, light-dark(var(--_tone), color-mix(in srgb, var(--_tone) calc(100% - 38% * ${T}), var(--ui-bg-canvas)))); color: var(--_icc, light-dark(var(--ui-bg-surface), color-mix(in srgb, var(--ui-text) calc(100% * ${T}), var(--ui-bg-surface))))`,
  check: `inline-size: calc(9px + 3px * ${T}); fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round`,
  icon: 'inline-size: 16px; color: var(--ui-icon)',
  chevron: `inline-size: calc(16px - 2px * ${T}); stroke-width: 1.25; color: color-mix(in srgb, var(--_ic) calc(100% * ${T}), var(--_cc, var(--_ic))); rotate: var(--_r, 0deg); transition: rotate calc(260ms * var(--_ms)) var(--ui-ease-out), color var(--_hv) var(--ui-ease-out)`,
  fold: 'align-self: stretch; display: grid; grid-template-rows: var(--_g, 0fr); transition: grid-template-rows calc(320ms * var(--_ms)) var(--ui-ease-out)',
  details: `display: grid; gap: calc(4px + 2px * ${T}); min-block-size: 0; margin: 0; padding: 0; padding-inline-start: 28px; overflow: clip; overflow-clip-margin: 8px; list-style: none`,
  detail: `position: relative; margin-block-start: calc(var(--k) * (2px + 3px * ${T})); color: var(--ui-text-muted); line-height: calc(20px - 1px * ${T}); opacity: var(--_o, 0); translate: 0 var(--_y, -4px); transition: opacity var(--_d1, calc(160ms * var(--_ms))) var(--ui-ease-out) calc(var(--i) * var(--_dl, 0ms)), translate var(--_d2, calc(220ms * var(--_ms))) var(--ui-ease-out) calc(var(--i) * var(--_dl, 0ms))`,
  elbow: `position: absolute; inset-inline-start: calc(-14.5px - 2px * ${T}); inset-block-start: calc(-3.5px - var(--k) * (3px - 1px * ${T})); inline-size: calc(9px + 1.5px * ${T}); block-size: calc(13.5px - .5px * ${T} + var(--k) * (3px - 1px * ${T})); border: 0 solid color-mix(in srgb, var(--ui-border-strong) calc(100% * ${T}), var(--ui-hairline)); border-inline-start-width: 1px; border-block-end-width: 1px; border-end-start-radius: 5px`,
  composer: `display: flex; align-items: center; gap: calc(8px + 2px * ${T}); margin: 0; padding-block: calc(4px + 5px * ${T}) calc(10px - 1px * ${T}); padding-inline: var(--_px) calc(10px - 1px * ${T}); box-shadow: inset 0 calc(1px * ${F}) var(--_cl, transparent); transition: box-shadow var(--_hv) var(--ui-ease-out)`,
  input: INPUT,
  send: `position: relative; display: grid; place-items: center; flex: none; box-sizing: border-box; inline-size: var(--_ss); block-size: var(--_ss); padding: 0; border: 1px solid transparent; border-radius: calc(6px + 9px * ${T}); opacity: calc(1 - .7 * ${T} * var(--_off, 0)); background: color-mix(in srgb, var(--ui-bg-neutral-solid) calc(100% - 100% * ${F} * var(--_off, 0)), var(--_line)); color: var(--_sc, color-mix(in srgb, var(--ui-text-on-neutral) calc(100% - 100% * ${F} * var(--_off, 0)), var(--ui-text-disabled))); box-shadow: 0 0 0 calc(1px * ${T}) color-mix(in srgb, var(--ui-bg-neutral-solid) 85%, var(--ui-text-muted)), 0 calc(2px * ${T}) calc(4px * ${T}) var(--_sh), inset 0 calc(1px * ${T}) light-dark(transparent, var(--_wash)); cursor: var(--_cur, pointer); transition: var(--_sd, calc((180ms - 20ms * ${T}) * var(--_ms))) var(--ui-ease-out); transition-property: background-color, color, opacity, scale`,
  arrow: `inline-size: calc(16px - 2px * ${T})`,
};

/** Put it on your own `<input>` inside `<ui-comment-thread>` to bind the draft with signal forms, reactive forms or ngModel. */
@Directive({
  selector: 'input[uiThreadReply]',
  host: {
    class: 'ui-input',
    autocomplete: 'off',
    enterkeyhint: 'send',
    dir: 'auto',
    style: INPUT,
    '[attr.aria-label]': 'ariaLabel() ?? thread.text().reply',
    '[attr.placeholder]': 'placeholder() ?? thread.hint()',
    '(input)': 'thread.draft.set(el.value)',
  },
})
export class UiThreadReply {
  readonly placeholder = input<string>();
  readonly ariaLabel = input<string>(undefined, { alias: 'aria-label' });
  readonly el = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  protected readonly thread = inject(UiCommentThread);

  constructor() {
    const { el, thread } = this;
    const own = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value');
    if (!own?.get || !own.set) return;
    const { get, set } = own;
    Object.defineProperty(el, 'value', {
      configurable: true,
      get: () => get.call(el),
      set: (v: string) => {
        set.call(el, v);
        queueMicrotask(() => thread.draft.set(get.call(el)));
      },
    });
    inject(DestroyRef).onDestroy(() => Reflect.deleteProperty(el, 'value'));
  }
}

@Component({
  selector: 'ui-comment-thread',
  imports: [NgTemplateOutlet],
  host: {
    style: `--_t: var(--ui-look-tray, 0); --_f: calc(1 - var(--_t)); --_ms: var(--ui-motion-scale); --_px: calc(16px + 2px * var(--_t)); --_xs: 28px; --_sb: calc(28px - 2px * var(--_t)); --_ss: calc(28px + 2px * var(--_t)); --_ih: calc(28px + 4px * var(--_t)); --_min: var(--ui-comment-thread-list-min, 290px); --_max: var(--ui-comment-thread-list-max, 340px); --_line: rgb(from var(--ui-text) r g b / calc(.065 + .035 * r / 255)); --_wash: rgb(from var(--ui-text) r g b / calc(.036 + .024 * r / 255)); --_sh: color-mix(in srgb, var(--ui-gray-1000) 6%, transparent); --_ic: color-mix(in srgb, var(--ui-text-placeholder) 85%, var(--ui-bg-surface)); --_hv: calc((160ms - 20ms * var(--_t)) * var(--_ms)); --ui-rise-distance: 4px; color: var(--ui-text); font: var(--ui-text-base) / var(--ui-leading-base) var(--ui-font-sans)`,
  },
  template: `
    <section class="card" [style]="s.card" [attr.aria-labelledby]="uid">
      <header [style]="s.head">
        <h3 [style]="s.title" [id]="uid" [title]="title()" dir="auto">{{ title() }}</h3>
        <span [style]="s.count" dir="auto">{{ text().count(messages().length) }}</span>
        @if (closable()) {
          <button type="button" class="ui-btn-icon x" [style]="s.close" [attr.aria-label]="text().close" (click)="closed.emit()">
            <svg class="ui-icon" style="stroke-width: 1.25" viewBox="0 0 16 16" aria-hidden="true"><path d="m4.5 4.5 7 7m0-7-7 7" /></svg>
          </button>
        }
      </header>
      <div [style]="s.box" [style.block-size.px]="boxH()">
        <div #list class="list" [style]="s.list" role="log" aria-relevant="additions" [attr.tabindex]="scrolls() ? 0 : null" [attr.aria-label]="text().messages" [attr.data-scrolled]="scrolled() || null" [style.--_lock.px]="lock()" (scroll)="scrolled.set(list.scrollTop > 0)" (transitionend)="fit()" (transitioncancel)="fit()">
          @for (r of rows(); track r.m.id) {
            <article style="display: grid; min-inline-size: 0" [attr.data-intro]="intro()[r.m.id]">
              <ng-container *ngTemplateOutlet="meta; context: { $implicit: r.m.author, r }" />
              @if (r.text || r.command) {
                <p [style]="s.body" dir="auto">@if (r.command) {<span class="cmd" [style]="s.command">/{{ r.command }}</span>&ngsp;}{{ r.text }}</p>
              }
              @if (r.m.status; as st) {
                <div [style]="s.status">
                  @if (st.details?.length) {
                    <button type="button" class="sb" [style]="s.toggle" [attr.aria-expanded]="open().has(r.m.id)" [attr.aria-controls]="uid + '-' + $index" (click)="toggle(r.m.id)">
                      <ng-container *ngTemplateOutlet="state; context: { $implicit: st }" />
                      <svg class="ui-icon" [style]="s.chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="m4.5 6.5 3.5 3.5 3.5-3.5" /></svg>
                    </button>
                    <div class="fold" [style]="s.fold" [id]="uid + '-' + $index" [inert]="!open().has(r.m.id)">
                      <ul [style]="s.details">
                        @for (d of st.details; track $index) {
                          <li [style]="s.detail" [style.--i]="$index + 1" [style.--k]="$first ? 1 : 0"><span aria-hidden="true" [style]="s.elbow"></span><span dir="auto">{{ d }}</span></li>
                        }
                      </ul>
                    </div>
                  } @else {
                    <span [style]="s.line"><ng-container *ngTemplateOutlet="state; context: { $implicit: st }" /></span>
                  }
                </div>
              }
            </article>
          }
          @if (thinking() && assistant(); as a) {
            <article style="display: grid" [attr.aria-label]="text().isThinking(a.name)">
              <ng-container *ngTemplateOutlet="meta; context: { $implicit: a }" />
              <p [style]="s.body"><span class="ui-shimmer">{{ text().thinking }}</span></p>
            </article>
          }
          @if (failed() !== null && assistant(); as a) {
            <article class="err" style="display: grid">
              <ng-container *ngTemplateOutlet="meta; context: { $implicit: a }" />
              <p [style]="s.body" [style.color]="'var(--ui-text-muted)'">{{ text().failed }}</p>
              <div [style]="s.status">
                <button type="button" class="sb" [style]="s.toggle" (click)="retry()">
                  <svg class="ui-icon" [style]="s.icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8a5 5 0 1 0 1.5-3.5M3 2.5V5h2.5" /></svg>
                  <span [style]="s.label">{{ text().retry }}</span>
                </button>
              </div>
            </article>
          }
        </div>
      </div>
      <form [style]="s.composer" (submit)="send($event)">
        <ng-content select="input[uiThreadReply]">
          <input #own class="ui-input" [style]="s.input" dir="auto" autocomplete="off" enterkeyhint="send" [attr.aria-label]="text().reply" [placeholder]="hint()" (input)="draft.set(own.value)" />
        </ng-content>
        <button type="submit" class="send" [style]="s.send" [disabled]="!ready()" [attr.aria-label]="text().send">
          <svg class="ui-icon" [style]="s.arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13V3M4 7l4-4 4 4" /></svg>
        </button>
      </form>
    </section>

    <ng-template #meta let-a let-r="r">
      <div class="meta" [style]="s.meta">
        <span [style]="s.avatar" [style.background]="a.assistant && !a.avatar ? s.mark : null" aria-hidden="true">
          @if (a.avatar) {
            <img [style]="s.img" [src]="a.avatar" alt="" width="20" height="20" loading="lazy" />
          } @else if (!a.assistant) {
            {{ a.name.trim().charAt(0) }}
          }
        </span>
        <span [style]="s.name" dir="auto" [title]="a.name">{{ a.name }}</span>
        @if (r?.iso) {
          <time [style]="s.time" [attr.datetime]="r.iso" [title]="r.full">{{ r.ago }}</time>
        }
      </div>
    </ng-template>

    <ng-template #state let-st>
      <span class="ic" [style]="s.disc" [style.--_tone]="'var(--ui-' + (st.tone ?? 'success') + ')'">
        <svg [style]="s.check" viewBox="0 0 12 12" aria-hidden="true"><path d="M3.5 6.2 5.2 7.9 8.5 4.3" /></svg>
      </span>
      <span [style]="s.label" dir="auto" [title]="st.label">{{ st.label }}</span>
    </ng-template>
  `,
  styles: `
    :host { display: block; inline-size: min(var(--ui-comment-thread-width, 420px), 100%); }
    :host::before { content: 'x x x x x x x x' / ''; display: block; block-size: 0; overflow: hidden; font-size: 0; word-spacing: calc(var(--ui-comment-thread-width, 420px) / 7); }
    .list:focus-visible { box-shadow: inset 0 0 0 var(--ui-focus-width) var(--ui-focus-ring); }
    .list[data-scrolled] { mask-image: linear-gradient(transparent, var(--ui-text) 14px); }
    article > * { animation: ui-rise calc(420ms * var(--_ms)) var(--ui-ease-out) both; }
    article > :not(.meta) { animation-delay: calc(80ms * var(--_ms)); }
    [data-intro=late] > * { animation-delay: calc(700ms * var(--_ms)); }
    [data-intro=late] > :not(.meta) { animation-delay: calc(780ms * var(--_ms)); }
    [data-intro=still] > * { animation: none; }
    .err > p { animation: ui-nudge calc(400ms * var(--_ms)) var(--ui-ease-out); }
    @container style(--ui-look-tray: 1) { .cmd { text-transform: capitalize; } }
    @media (hover: hover) { :is(.x, button.sb):hover { --_bg: var(--_wash); --_cc: var(--ui-text); } }
    [aria-expanded=true] { --_r: 180deg; }
    [aria-expanded=true] + .fold { --_g: 1fr; --_o: 1; --_y: 0px; --_d1: calc(320ms * var(--_ms)); --_d2: calc(420ms * var(--_ms)); --_dl: calc(60ms * var(--_ms)); }
    .card:has(form:focus-within) { --_pe: var(--ui-border-strong); --_cl: var(--_line); }
    .send:active:enabled { scale: .94; --_sd: calc(160ms * var(--_ms)); }
    .send:disabled { --_off: 1; --_cur: default; }
    :is(.x, .sb, .send):focus-visible { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    @media (pointer: coarse) {
      * { --_px: calc(12px + 6px * var(--_t)); --_xs: calc(34px - 6px * var(--_t)); --_sb: calc(34px - 8px * var(--_t)); --_ss: calc(34px - 4px * var(--_t)); --_ih: calc(34px - 2px * var(--_t)); }
      :is(.x, .sb, .send)::after { content: ''; position: absolute; inset: min(0px, calc(50% - 22px)); }
    }
    @container (width < 400px) {
      * { --_px: calc(12px + 6px * var(--_t)); --_min: var(--ui-comment-thread-list-min, 250px); --_max: var(--ui-comment-thread-list-max, 280px); }
    }
    @media (forced-colors: active) {
      .card { outline: calc(1px * var(--_f)) solid CanvasText; }
      .send:disabled { --_sc: GrayText; }
      .ic { forced-color-adjust: none; --_icb: CanvasText; --_icc: Canvas; }
    }
  `,
})
export class UiCommentThread {
  /** The conversation, oldest first. Bind `[(messages)]`: the thread appends the replies and answers itself. */
  readonly messages = model<ThreadMessage[]>([]);
  /** Who replies typed here are from. */
  readonly currentUser = input.required<ThreadAuthor>();
  /** Shown thinking while `replyHandler`'s promise is pending, and named in the placeholder. */
  readonly assistant = input<ThreadAuthor>();
  /** Called with each reply. Return a message (or a promise of one) and it is posted as the answer. */
  readonly replyHandler = input<ThreadReplyHandler>();
  /** True while an answer is on the way. The thread sets it; you can set it too. */
  readonly thinking = model(false);
  /** Heading of the card, and the name of its region. */
  readonly title = input('Comment');
  /** Shows the close button, which emits `closed`. */
  readonly closable = input(false, { transform: booleanAttribute });
  /** On first render the messages rise in, and assistant replies follow 700 ms later. */
  readonly staged = input(true, { transform: booleanAttribute });
  /** Every visible and spoken string. */
  readonly labels = input<Partial<CommentThreadLabels>>({});
  /** Each reply, trimmed, right after it is posted. */
  readonly reply = output<string>();
  readonly closed = output<void>();

  protected readonly s = S;
  protected readonly uid = `ui-comment-thread-${nextId++}`;
  readonly text = computed<CommentThreadLabels>(() => ({ ...LABELS, ...this.labels() }));
  readonly hint = computed(() => this.text().placeholder(this.assistant()?.name));
  readonly draft = signal('');
  protected readonly ready = computed(() => !!this.draft().trim() && !this.thinking());
  protected readonly open = signal<ReadonlySet<string>>(new Set());
  protected readonly scrolled = signal(false);
  protected readonly scrolls = signal(false);
  protected readonly lock = signal<number | null>(null);
  protected readonly boxH = signal<number | null>(null);
  protected readonly failed = signal<string | null>(null);
  private readonly now = signal(Date.now());
  private readonly locale = inject(LOCALE_ID);
  private readonly fmt = new Intl.DateTimeFormat(this.locale, { dateStyle: 'medium', timeStyle: 'short' });
  private readonly projected = contentChild(UiThreadReply);
  private readonly own = viewChild<ElementRef<HTMLInputElement>>('own');
  private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');
  private first?: Record<string, 'late' | 'still'>;

  protected readonly intro = computed(() => {
    const list = this.messages();
    const pick = (m: ThreadMessage, i: number) => (!this.staged() ? 'still' : i && m.author.assistant ? 'late' : null);
    return (this.first ??= Object.fromEntries(list.flatMap((m, i) => (pick(m, i) ? [[m.id, pick(m, i)!]] : []))));
  });

  protected readonly rows = computed(() => {
    const now = this.now();
    const t = this.text();
    return this.messages().map((m) => {
      const at = new Date(m.createdAt);
      const valid = !isNaN(at.getTime());
      const lead = m.command === undefined ? COMMAND.exec(m.text ?? '') : null;
      const mins = Math.floor((now - at.getTime()) / 60000);
      const ago =
        mins < 1 ? t.justNow : mins < 60 ? t.ago(mins, 'minute') : mins < 1440 ? t.ago(Math.floor(mins / 60), 'hour') : mins < 10080 ? t.ago(Math.floor(mins / 1440), 'day') : this.fmt.format(at);
      return {
        m,
        command: (m.command ?? lead?.[1])?.replace(/^\//, ''),
        text: lead ? m.text!.slice(lead[0].length) : m.text,
        iso: valid ? at.toISOString() : null,
        full: valid ? this.fmt.format(at) : '',
        ago,
      };
    });
  });

  constructor() {
    const destroy = inject(DestroyRef);
    let seen: [number, boolean, boolean] | undefined;
    let anim = 0;

    afterNextRender(() => {
      const el = this.field();
      if (el) this.draft.set(el.value);
      if (isDevMode() && !this.title().trim()) console.warn('ui-comment-thread: give it a title; it names the region.');
      const timer = setInterval(() => this.now.set(Date.now()), 30000);
      const list = this.list().nativeElement;
      const view = list.ownerDocument.defaultView;
      const ro = view?.ResizeObserver
        ? new view.ResizeObserver(() => {
            this.boxH.set(list.offsetHeight);
            this.fit();
          })
        : null;
      ro?.observe(list);
      destroy.onDestroy(() => {
        clearInterval(timer);
        ro?.disconnect();
        view?.cancelAnimationFrame(anim);
      });
    });

    afterRenderEffect(() => {
      this.rows();
      this.thinking();
      this.failed();
      this.open();
      this.fit();
    });

    afterRenderEffect(() => {
      const now: [number, boolean, boolean] = [this.messages().length, this.thinking(), this.failed() !== null];
      const grew = seen && (now[0] > seen[0] || (now[1] && !seen[1]) || (now[2] && !seen[2]));
      seen = now;
      if (!grew) return;
      const list = this.list().nativeElement;
      const from = list.scrollTop;
      const end = () => list.scrollHeight - list.clientHeight;
      if (end() <= from) return;
      const view = list.ownerDocument.defaultView!;
      if (view.matchMedia('(prefers-reduced-motion: reduce)').matches || parseFloat(view.getComputedStyle(list).getPropertyValue('--ui-motion-scale')) === 0) {
        list.scrollTop = end();
        return;
      }
      const start = performance.now();
      const step = (time: number) => {
        const p = Math.min(1, (time - start) / 140);
        list.scrollTop = from + (end() - from) * (1 - (1 - p) ** 3);
        if (p < 1) anim = view.requestAnimationFrame(step);
      };
      view.cancelAnimationFrame(anim);
      anim = view.requestAnimationFrame(step);
    });
  }

  protected toggle(id: string) {
    this.open.update((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  protected send(event: Event) {
    event.preventDefault();
    const el = this.field();
    const value = (el?.value ?? this.draft()).trim();
    if (!value || this.thinking()) return;
    if (el) {
      el.value = '';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }
    this.draft.set('');
    this.lock.update((h) => h ?? this.list().nativeElement.offsetHeight);
    this.failed.set(null);
    this.post({ id: `${this.uid}-${Date.now().toString(36)}-${nextId++}`, author: this.currentUser(), createdAt: new Date(), text: value });
    this.reply.emit(value);
    this.ask(value);
  }

  protected retry() {
    const value = this.failed();
    this.failed.set(null);
    if (value !== null) this.ask(value);
  }

  private post(message: ThreadMessage) {
    this.messages.update((list) => [...list, message]);
  }

  private async ask(value: string) {
    const result = this.replyHandler()?.(value);
    if (!result || !('then' in result)) {
      if (result) this.post(result);
      return;
    }
    this.thinking.set(true);
    try {
      const answer = await result;
      if (answer) this.post(answer);
    } catch {
      this.failed.set(value);
    } finally {
      this.thinking.set(false);
    }
  }

  protected fit() {
    const list = this.list().nativeElement;
    this.scrolls.set(list.scrollHeight > list.clientHeight);
  }

  private field() {
    return this.projected()?.el ?? this.own()?.nativeElement;
  }
}
