// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Tool Call Card, from Ochre (https://ochreui.dev).
 * Needs ochre.css (`npx ochreui init`).
 *
 * <ui-tool-call-group>
 *   <ui-tool-call-card name="search_docs" icon="search" status="success" summary="Searched the docs" [args]="{ q: 'sso' }" [result]="hits" />
 * </ui-tool-call-group>
 * One line per agent tool call: icon, name, summary, live timer and status. It folds open to the arguments
 * and result as highlighted JSON. The group sums up every call of one assistant turn and folds too.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-tool-call-radius        card corners (default 10px; Classic 12px)
 *   --ui-tool-call-code-string   JSON strings (default: sky blue; Classic teal)
 *   --ui-tool-call-code-number   JSON numbers, true, false and null (default: amber)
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
  contentChild,
  contentChildren,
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

export type ToolCallStatus = 'running' | 'success' | 'error';
export type ToolCallIconName =
  | 'wrench'
  | 'search'
  | 'file'
  | 'database'
  | 'globe'
  | 'terminal'
  | 'code'
  | 'mail'
  | 'calendar'
  | 'chart'
  | 'cloud'
  | 'user';
/** A built-in icon name, or the `d` of your own path drawn with a 2px stroke in a 24 × 24 box. */
export type ToolCallIcon = ToolCallIconName | (string & {});

export interface ToolCallLabels {
  arguments: string;
  result: string;
  copyArguments: string;
  copyResult: string;
  copied: string;
  showAll: string;
  showLess: string;
  waiting: string;
  failed: string;
  retry: string;
  /** Read after the name while the call runs, and announced when it starts. */
  running: string;
  /** Read after the name once it succeeded, and announced then. */
  finished: string;
  /** Announced after the name when the call fails, before the error message. */
  failedAnnouncement: string;
  duration: (ms: number) => string;
}

export interface ToolCallGroupLabels {
  running: string;
  used: (count: number) => string;
  failed: (count: number) => string;
  duration: (ms: number) => string;
}

const seconds = (ms: number) => {
  const s = ms / 1000;
  return s < 60 ? `${s.toFixed(1)}s` : `${Math.floor(s / 60)}m ${String(Math.floor(s % 60)).padStart(2, '0')}s`;
};

const LABELS: ToolCallLabels = {
  arguments: 'Arguments',
  result: 'Result',
  copyArguments: 'Copy arguments',
  copyResult: 'Copy result',
  copied: 'Copied',
  showAll: 'Show all',
  showLess: 'Show less',
  waiting: 'Waiting for result…',
  failed: 'Failed',
  retry: 'Retry',
  running: 'running',
  finished: 'finished',
  failedAnnouncement: 'failed',
  duration: seconds,
};

const GROUP_LABELS: ToolCallGroupLabels = {
  running: 'Using tools…',
  used: (n) => (n === 1 ? 'Used 1 tool' : `Used ${n} tools`),
  failed: (n) => `${n} failed`,
  duration: seconds,
};

const ICONS: Record<ToolCallIconName, string> = {
  wrench: 'M14.6 3.4a5.2 5.2 0 0 0-5.3 6.8l-5.7 5.7a2.1 2.1 0 1 0 3 3l5.7-5.7a5.2 5.2 0 0 0 6.8-5.3l-3 3-3-.5-.5-3z',
  search: 'M17.5 11a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0zM16 16l4.5 4.5',
  file: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4',
  database: 'M5 6c0-1.7 3.1-3 7-3s7 1.3 7 3-3.1 3-7 3-7-1.3-7-3zM5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3',
  globe: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM3.5 12h17M12 3c2.4 2.5 3.6 5.5 3.6 9s-1.2 6.5-3.6 9c-2.4-2.5-3.6-5.5-3.6-9S9.6 5.5 12 3z',
  terminal: 'M5 17l5-5-5-5M12 18h7',
  code: 'M8.5 7.5L4 12l4.5 4.5M15.5 7.5L20 12l-4.5 4.5',
  mail: 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3.5 6.5l8.5 6 8.5-6',
  calendar: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18M8 3v4M16 3v4',
  chart: 'M4 20V11M10 20V5M16 20v-6M3 20h18',
  cloud: 'M7.5 18.5a4.5 4.5 0 0 1-.7-8.95 6 6 0 0 1 11.4 1.45 3.75 3.75 0 0 1-.7 7.5z',
  user: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM4.5 20.5a7.5 7.5 0 0 1 15 0',
};

/** The path drawn for an icon: a built-in name, or your own path data as is. */
export const toolCallIconPath = (icon: ToolCallIcon) => ICONS[icon as ToolCallIconName] ?? icon;

type Token = { k: '' | 'k' | 's' | 'n'; t: string };
const TOKEN = /("(?:[^"\\\n]|\\.)*")(\s*:)?|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|\b(?:true|false|null)\b/g;

/** Objects and JSON strings are pretty-printed and highlighted; anything else is plain text. */
export function formatToolCallValue(value: unknown): { json: boolean; text: string } {
  if (typeof value === 'string') {
    try {
      const parsed: unknown = JSON.parse(value);
      if (parsed && typeof parsed === 'object') return { json: true, text: JSON.stringify(parsed, null, 2) };
    } catch {}
    return { json: false, text: value };
  }
  try {
    const text = JSON.stringify(value, null, 2);
    if (text !== undefined) return { json: true, text };
  } catch {}
  return { json: false, text: String(value) };
}

function tokenize(text: string): Token[] {
  const out: Token[] = [];
  let at = 0;
  for (const m of text.matchAll(TOKEN)) {
    if (m.index > at) out.push({ k: '', t: text.slice(at, m.index) });
    if (m[1]) {
      out.push({ k: m[2] ? 'k' : 's', t: m[1] });
      if (m[2]) out.push({ k: '', t: m[2] });
    } else out.push({ k: 'n', t: m[0] });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ k: '', t: text.slice(at) });
  return out;
}

let nextId = 0;

const ALERT = 'M8 4.8v3.6M8 11h.01';
const SVG = 'flex: none; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round';

/** Calls `set` with whether the element is on screen in a visible tab, now and on every change. */
function watchOnScreen(el: Element, set: (on: boolean) => void): () => void {
  const doc = el.ownerDocument;
  let seen = true;
  const update = () => set(seen && doc.visibilityState !== 'hidden');
  const Io = doc.defaultView?.IntersectionObserver;
  const io = Io && new Io((entries) => {
    seen = entries[entries.length - 1].isIntersecting;
    update();
  });
  io?.observe(el);
  doc.addEventListener('visibilitychange', update);
  update();
  return () => {
    io?.disconnect();
    doc.removeEventListener('visibilitychange', update);
  };
}

@Component({
  selector: 'ui-tool-call-section',
  host: { style: 'display: grid; gap: 6px; min-inline-size: 0' },
  template: `
    <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; min-block-size: calc(28px - 4px * var(--_t))">
      <span class="lb" style="color: var(--ui-text-muted); font: var(--ui-weight-medium) calc(10px + 2px * var(--_t)) / calc(16px + .8px * var(--_t)) var(--ui-font-sans); letter-spacing: calc(.5px * var(--_f))">{{ label() }}</span>
      @if (formatted(); as f) {
        <button type="button" class="cp" [attr.data-copied]="copied() ? '' : null" [attr.aria-label]="copied() ? labels().copied : copyLabel()" [title]="copied() ? labels().copied : copyLabel()" (click)="copy(f.text)"
          style="position: relative; display: grid; place-items: center; flex: none; inline-size: calc(28px - 4px * var(--_t)); block-size: calc(28px - 4px * var(--_t)); padding: 0; border: 0; border-radius: 6px; box-shadow: 0 0 0 calc(.5px * var(--_f)) var(--_e), 0 calc(1px * var(--_f)) calc(2px * var(--_f)) var(--_sh); cursor: pointer; transition: color var(--_d), background-color var(--_d)">
          <svg class="ci" viewBox="0 0 16 16" aria-hidden="true" [style]="icon"><path d="M10.5 3.5V3A1.5 1.5 0 0 0 9 1.5H3A1.5 1.5 0 0 0 1.5 3v6A1.5 1.5 0 0 0 3 10.5h.5" /><rect x="5.5" y="5.5" width="9" height="9" rx="1.75" style="fill: currentColor; fill-opacity: var(--_f)" /></svg>
          <svg class="ok" viewBox="0 0 16 16" aria-hidden="true" [style]="icon + '; color: var(--ui-hue-blue); stroke-width: 1.6'"><path d="M3.5 8.5l3 3 6-7" /></svg>
        </button>
      }
    </div>
    @if (formatted(); as f) {
      <pre #pre class="well" dir="ltr" [attr.data-capped]="capped() && !expanded() ? '' : null" [style.max-block-size.px]="capped() ? (expanded() ? full() : cap()) : null"
        style="position: relative; margin: 0; padding: 10px 12px; overflow: hidden; border-radius: 8px; background: var(--_w); box-shadow: inset 0 0 0 calc(.5px + .5px * var(--_t)) var(--_e); color: var(--ui-text-muted); font: 12px / calc(20px - .8px * var(--_t)) var(--ui-font-mono); white-space: pre-wrap; overflow-wrap: anywhere; transition: max-block-size calc(420ms * var(--_m)) var(--_ease)"><code style="display: block; font: inherit">@for (t of tokens(); track $index) {<span [class]="t.k">{{ t.t }}</span>}</code></pre>
      @if (capped()) {
        <button type="button" class="more" [attr.aria-expanded]="expanded()" (click)="expanded.set(!expanded())"
          style="position: relative; justify-self: start; margin-inline-start: -4px; padding: 2px 4px; border: 0; border-radius: 6px; background: none; font: var(--ui-weight-medium) calc(12px + .5px * var(--_t)) / 16px var(--ui-font-sans); cursor: pointer; transition: color var(--_d)">{{ expanded() ? labels().showLess : labels().showAll }}</button>
      }
    } @else {
      <p dir="auto" style="margin: 0; color: var(--ui-text-muted); font-size: calc(12px + .5px * var(--_t)); line-height: calc(16px + 1.5px * var(--_t))">{{ waiting() }}</p>
    }
  `,
  styles: `
    :host { --_w: color-mix(in srgb, var(--ui-text) 3%, var(--ui-bg-surface)); --_d: calc(160ms * var(--_m)); }
    .lb { text-transform: uppercase; }
    @container style(--ui-look-tray: 1) { .lb { text-transform: none; } }
    .cp { background: color-mix(in srgb, var(--ui-bg-surface) calc(100% * var(--_f)), transparent); color: var(--ui-icon); }
    @media (hover: hover) { .cp:hover { background-color: color-mix(in srgb, var(--ui-text) 4%, color-mix(in srgb, var(--ui-bg-surface) calc(100% * var(--_f)), transparent)); color: var(--ui-icon-active); } }
    .ok, [data-copied] .ci { opacity: 0; scale: .6; filter: blur(2px); }
    [data-copied] .ok { opacity: 1; scale: 1; filter: none; }
    .more { color: var(--ui-text-muted); }
    @media (hover: hover) { .more:hover { color: var(--ui-text); } }
    .more::after { content: ''; position: absolute; inset: -2px 0; }
    :focus-visible { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    .well::after { content: ''; position: absolute; inset: auto 0 0; block-size: 56px; background: linear-gradient(transparent, var(--_w)); opacity: 0; pointer-events: none; transition: opacity calc(240ms * var(--_m)); }
    [data-capped]::after { opacity: 1; }
    .k { color: var(--ui-text); }
    .s { color: var(--ui-tool-call-code-string, color-mix(in oklab, light-dark(oklch(from var(--ui-hue-cyan) calc(l - .09) c h), var(--ui-hue-cyan)) calc(100% * var(--_f)), light-dark(oklch(from var(--ui-hue-teal) calc(l - .125) c h), var(--ui-hue-teal)))); }
    .n { color: var(--ui-tool-call-code-number, light-dark(oklch(from var(--ui-hue-amber) calc(l - .2) c h), var(--ui-hue-amber))); }
    @media (pointer: coarse) { .cp::after { content: ''; position: absolute; inset: -8px; } }
    @media (forced-colors: active) { .cp, .well { border: 1px solid; } }
  `,
})
class ToolCallSection {
  readonly label = input.required<string>();
  readonly copyLabel = input('');
  readonly value = input<unknown>();
  readonly waiting = input('');
  readonly cap = input(220);
  readonly labels = input(LABELS);

  protected readonly icon = `grid-area: 1 / 1; inline-size: calc(16px - 2px * var(--_t)); ${SVG}; stroke-width: 1.3; transition: opacity calc(200ms * var(--_m)), scale calc(320ms * var(--_m)) var(--ui-ease-out), filter calc(320ms * var(--_m)) var(--ui-ease-out)`;
  protected readonly formatted = computed(() => (this.value() === undefined ? null : formatToolCallValue(this.value())));
  protected readonly tokens = computed((): Token[] => {
    const f = this.formatted();
    return !f ? [] : f.json ? tokenize(f.text) : [{ k: '', t: f.text }];
  });
  protected readonly copied = signal(false);
  protected readonly expanded = signal(false);
  protected readonly full = signal(0);
  protected readonly capped = computed(() => this.full() > this.cap());
  private readonly pre = viewChild<ElementRef<HTMLPreElement>>('pre');
  private readonly doc = inject(DOCUMENT);
  private readonly life = inject(DestroyRef);
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    afterRenderEffect((onCleanup) => {
      const pre = this.pre()?.nativeElement;
      if (!pre?.firstElementChild || typeof ResizeObserver === 'undefined') return;
      const ro = new ResizeObserver(() => this.full.set(pre.scrollHeight));
      ro.observe(pre.firstElementChild);
      onCleanup(() => ro.disconnect());
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected copy(text: string) {
    this.doc.defaultView?.navigator.clipboard?.writeText(text).then(
      () => {
        if (this.life.destroyed) return; // the clipboard answered after the card left
        this.copied.set(true);
        clearTimeout(this.timer);
        this.timer = setTimeout(() => this.copied.set(false), 1400);
      },
      () => {},
    );
  }
}

/** Your own mark in place of the icon, such as a brand logo: `<svg uiToolCallIcon viewBox="0 0 24 24">…</svg>`. */
@Directive({ selector: '[uiToolCallIcon]', host: { 'aria-hidden': 'true', style: 'display: block; flex: none; inline-size: calc(16px - 2px * var(--_t)); block-size: calc(16px - 2px * var(--_t))' } })
export class UiToolCallIcon {}

@Component({
  selector: 'ui-tool-call-card',
  imports: [ToolCallSection],
  host: {
    style:
      '--_t: var(--ui-look-tray, 0); --_f: calc(1 - var(--_t)); --_m: var(--ui-motion-scale); --_ease: cubic-bezier(.22, 1, .36, 1); --_r: var(--ui-tool-call-radius, calc(10px + 2px * var(--_t))); --_e: color-mix(in srgb, color-mix(in srgb, var(--ui-bg-muted) 88%, var(--ui-bg-surface)) calc(100% * var(--_f)), var(--ui-hairline)); --_sh: color-mix(in srgb, var(--ui-bg-scrim) 15%, transparent); --_red: color-mix(in oklab, var(--ui-hue-red), var(--ui-danger)); position: relative; border-radius: var(--_r); color: var(--ui-text); font: var(--ui-text-base) / var(--ui-leading-base) var(--ui-font-sans)',
    '[attr.data-status]': 'status()',
    '[attr.data-open]': 'open() ? "" : null',
  },
  template: `
    <span class="ui-sr" role="status" aria-live="polite">{{ live() }}</span>
    <div class="q">
      <button #head type="button" class="head" [attr.aria-expanded]="open()" [attr.aria-controls]="uid" (click)="toggle()"
        style="display: flex; align-items: center; gap: var(--_g); box-sizing: border-box; inline-size: 100%; min-block-size: var(--_hh); margin: 0; padding: calc(8px * var(--_t)) calc(var(--_px) * var(--_f) + 10px * var(--_t)) calc(8px * var(--_t)) calc(var(--_px) * var(--_f) + 9px * var(--_t)); border: 0; color: inherit; font: inherit; text-align: start; cursor: pointer; -webkit-tap-highlight-color: transparent">
        <span aria-hidden="true" style="display: grid; place-items: center; flex: none; inline-size: calc(16px + 10px * var(--_t)); aspect-ratio: 1; border-radius: 7px; background: color-mix(in srgb, var(--ui-bg-subtle) calc(100% * var(--_t)), transparent); box-shadow: inset 0 0 0 calc(1px * var(--_t)) var(--ui-hairline); color: color-mix(in srgb, var(--ui-text) calc(45% + 55% * var(--_t)), var(--ui-text-muted))">
<ng-content select="[uiToolCallIcon]" />
          @if (!customIcon()) {<svg viewBox="0 0 24 24" [style]="svg + '; inline-size: calc(16px - 2px * var(--_t)); stroke-width: 2.1'"><path [attr.d]="iconPath()" /></svg>}
        </span>
        <span style="display: flex; align-items: baseline; gap: 8px; flex: 1; min-inline-size: 0">
          <code dir="ltr" [title]="name()" [style]="clip + '; flex: none; max-inline-size: 100%; font: var(--ui-weight-medium) calc(12px + .5px * var(--_t)) / calc(20px - 2.5px * var(--_t)) var(--ui-font-mono)'">{{ name() }}</code>
          @if (summary()) {
            <span dir="auto" [title]="summary()" [style]="clip + '; flex: 1 1 0; min-inline-size: 0; color: var(--ui-text-muted); font-size: calc(13px + .5px * var(--_t)); line-height: calc(20px - 1.1px * var(--_t)); letter-spacing: calc(-.081px * var(--_t))'">{{ summary() }}</span>
          }
        </span>
        <span class="st" style="display: grid; flex: none; color: var(--ui-text-muted); font-size: calc(12px + .5px * var(--_t)); line-height: calc(16px + 1.5px * var(--_t)); font-variant-numeric: tabular-nums; white-space: nowrap">
          @switch (status()) {
            @case ('running') {
              <span animate.enter="in" animate.leave="out" [style]="stat">
                <span class="spin" aria-hidden="true" style="display: flex; flex: none; margin: -1px; color: var(--ui-hue-blue)"><svg viewBox="0 0 16 16" [style]="svg + '; inline-size: 16px; stroke-width: 2'"><circle cx="8" cy="8" r="6" style="stroke: var(--ui-border)" /><circle cx="8" cy="8" r="6" pathLength="4" stroke-dasharray="1 3" /></svg></span>{{ time() }}<span class="ui-sr">{{ l().running }}</span>
              </span>
            }
            @case ('success') {
              <span animate.enter="in" animate.leave="out" [style]="stat">
                <svg class="ok" viewBox="0 0 16 16" aria-hidden="true" [style]="svg + '; inline-size: 14px; stroke-width: calc(2px - .6px * var(--_t))'"><circle cx="8" cy="8" r="7" style="fill: var(--ui-hue-blue); fill-opacity: var(--_f); stroke: none; transform-origin: center" /><path d="M5.2 8.3l1.9 1.9 3.8-4" pathLength="1" style="stroke: color-mix(in srgb, var(--ui-bg-knob) calc(100% * var(--_f)), var(--ui-text)); stroke-dasharray: 1; scale: calc(1 + .45 * var(--_t)); transform-origin: center" /></svg>{{ time() }}<span class="ui-sr">{{ l().finished }}</span>
              </span>
            }
            @default {
              <span animate.enter="in" animate.leave="out" [style]="stat + '; color: var(--_red); font-weight: calc(500 - 100 * var(--_t))'">
                <svg viewBox="0 0 16 16" aria-hidden="true" [style]="svg + '; inline-size: 14px; stroke-width: 2'"><circle cx="8" cy="8" r="7" [style]="disc" /><path [attr.d]="alert" [style]="glyph" /></svg>{{ l().failed }}
              </span>
            }
          }
        </span>
        <svg class="chev" viewBox="0 0 16 16" aria-hidden="true" [style]="svg + '; inline-size: calc(12px + 2px * var(--_t)); stroke-width: 1.5'"><path d="M4.5 6.25L8 9.75l3.5-3.5" /></svg>
      </button>
      <div class="body" [id]="uid" [attr.inert]="open() ? null : ''">
        <div style="overflow: hidden; min-block-size: 0">
          <div class="pad" style="display: grid; gap: calc(14px - 2px * var(--_t)); padding: 12px calc(var(--_px) * var(--_f) + 12px * var(--_t)) calc(14px - 2px * var(--_t)); border-block-start: 1px solid var(--_e)">
            @if (status() === 'error' && (error() || retryable())) {
              <div class="err" style="display: flex; align-items: center; gap: 8px; padding: calc(8px + 1px * var(--_t)) calc(8px + 2px * var(--_t)) calc(8px + 1px * var(--_t)) calc(12px - 1px * var(--_t)); border-radius: 8px; background: color-mix(in srgb, var(--ui-hue-red) calc(5% + 3% * var(--_t)), var(--ui-bg-surface)); box-shadow: inset 0 0 0 calc(.5px + .5px * var(--_t)) color-mix(in srgb, var(--ui-hue-red) 22%, transparent); color: var(--_red); font-size: calc(13px + .5px * var(--_t)); line-height: calc(20px - 1.15px * var(--_t))">
                <svg viewBox="0 0 16 16" aria-hidden="true" [style]="svg + '; align-self: flex-start; inline-size: calc(16px - 2px * var(--_t)); margin-block-start: calc(6px - 2px * var(--_t)); stroke-width: 2'"><circle cx="8" cy="8" r="7" [style]="disc" /><path [attr.d]="alert" [style]="glyph" /></svg>
                <p dir="auto" style="flex: 1; min-inline-size: 0; margin: 0; white-space: pre-line; overflow-wrap: anywhere">{{ error() }}</p>
                @if (retryable()) {
                  <button type="button" class="retry" (click)="retryIt()"
                    style="position: relative; display: inline-flex; align-items: center; flex: none; gap: calc(6px - 1px * var(--_t)); block-size: calc(28px - 2px * var(--_t)); margin-block: calc(-3px * var(--_t)); padding: 0 10px 0 calc(6px + 2px * var(--_t)); border: 0; border-radius: calc(6px + 1px * var(--_t)); color: var(--ui-text); font: var(--ui-weight-medium) calc(13px - .5px * var(--_t)) / 1 var(--ui-font-sans); cursor: pointer; transition: background-color calc(160ms * var(--_m)), box-shadow calc(200ms * var(--_m))">
                    <svg viewBox="0 0 16 16" aria-hidden="true" [style]="svg + '; inline-size: calc(16px - 3px * var(--_t)); color: var(--ui-icon); stroke-width: 1.4'"><path d="M2.75 8a5.25 5.25 0 1 0 1.6-3.8L2.75 5.75" /><path d="M2.75 2.5v3.25H6" /></svg>{{ l().retry }}
                  </button>
                }
              </div>
            }
            @if (args() !== undefined) {
              <ui-tool-call-section [label]="l().arguments" [copyLabel]="l().copyArguments" [value]="args()" [cap]="maxCodeHeight()" [labels]="l()" />
            }
            @if (status() !== 'error' && (result() !== undefined || status() === 'running')) {
              <ui-tool-call-section [label]="l().result" [copyLabel]="l().copyResult" [value]="result()" [waiting]="l().waiting" [cap]="maxCodeHeight()" [labels]="l()" />
            }
          </div>
        </div>
      </div>
    </div>
  `,
  styles: `
    :host { --_g: 10px; --_hh: 44px; --_px: 14px; display: block; background: var(--ui-bg-surface); box-shadow: 0 0 0 calc(.5px * var(--_f)) var(--_e), 0 calc(1px * var(--_f)) 1px calc(-1px * var(--_f)) var(--_sh), 0 1px 2px var(--_sh); }
    :host::before { content: 'x x x x x x x x' / ''; display: block; block-size: 0; overflow: hidden; font-size: 0; word-spacing: calc(460px / 7); }
    .q { container-type: inline-size; }
    :host::after { content: ''; position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 calc(1px * var(--_t)) var(--_e); pointer-events: none; }
    .head { border-radius: var(--_r); background: none; transition: background-color calc(160ms * var(--_m)), border-radius 0s calc(380ms * var(--_m)); }
    :host([data-open]) .head { border-end-start-radius: 0; border-end-end-radius: 0; transition-delay: 0s; }
    :focus-visible { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    .chev { color: var(--ui-icon); transition: rotate calc(360ms * var(--_m)) var(--_ease), color calc(160ms * var(--_m)); }
    @media (hover: hover) { .head:hover { background: rgb(from var(--ui-text) r g b / calc(.028 + .02 * r / 255 + .01 * var(--_t))); } .head:hover .chev { color: color-mix(in srgb, var(--ui-icon) calc(100% * var(--_t)), var(--ui-icon-active)); } }
    :host([data-open]) .chev { rotate: .5turn; }
    .body { display: grid; grid-template-rows: 0fr; opacity: 0; transition: grid-template-rows calc(380ms * var(--_m)) var(--_ease), opacity calc(240ms * var(--_m)) var(--_ease); }
    :host([data-open]) .body { grid-template-rows: 1fr; opacity: 1; transition-duration: calc(380ms * var(--_m)), 0s; }
    .retry { background: var(--ui-bg-surface); box-shadow: 0 0 0 .5px var(--_e), 0 1px 2px var(--_sh); }
    @media (hover: hover) { .retry:hover { background: color-mix(in srgb, var(--ui-hue-red) 4%, var(--ui-bg-surface)); } }
    .retry:active { box-shadow: 0 0 0 .5px var(--_e); }
    .spin { animation: ui-spin .8s linear infinite; }
    .ok circle { animation: pop calc(460ms * var(--_m)) var(--ui-ease-spring) both; }
    .ok path { animation: ui-draw calc(360ms * var(--_m)) calc((160ms - 80ms * var(--_t)) * var(--_m)) var(--_ease) both; }
    .in { animation: in calc(360ms * var(--_m)) var(--ui-ease-out); }
    .out { animation: in calc(360ms * var(--_m)) var(--ui-ease-out) reverse both; }
    @keyframes in { from { opacity: 0; filter: blur(2px); } }
    @keyframes pop { from { scale: calc(.6 + .4 * var(--_t)); } }
    @container (width < 360px) { .head, .pad { --_px: 12px; --_g: 8px; } }
    @media (pointer: coarse) { :host { --_hh: 52px; } .retry::after { content: ''; position: absolute; inset: -8px; } }
    @media (prefers-reduced-motion: reduce) { .spin { animation: none; } }
    @container style(--ui-motion-scale: 0) { .spin { animation: none; } }
    @media (forced-colors: active) { :host::after, .retry { border: 1px solid; } .err { border: 2px solid; } }
  `,
})
export class UiToolCallCard {
  /** The tool name as the agent calls it, shown in monospace. Also the card's name for screen readers. */
  readonly name = input.required<string>();
  /** `running` shows a spinner and a live timer; `success` a check and the duration; `error` "Failed". */
  readonly status = input<ToolCallStatus>('running');
  /** A short human summary after the name; it truncates. Present progressive while running, past tense once done. */
  readonly summary = input<string>();
  /** A built-in icon name, or your own 24 × 24 path data. The group shows it too. */
  readonly icon = input<ToolCallIcon>('wrench');
  /** The arguments. Objects and JSON strings are pretty-printed and highlighted; the section is hidden when undefined. */
  readonly args = input<unknown>();
  /** What the tool returned, shown like `args`. While running without one, "Waiting for result…" shows. */
  readonly result = input<unknown>();
  /** The error message, shown in the body when the status is `error`. */
  readonly error = input<string>();
  /** When the call started (ms since epoch). The live timer counts from here instead of from when it became running. */
  readonly startedAt = input<number>();
  /** The final duration in ms. Without it, the time measured while running is kept. */
  readonly duration = input<number>();
  /** Whether the body is open. Bind `[(open)]`, or set `[open]="true"` to start open. */
  readonly open = model(false);
  /** Opens the card when the call fails and closes it again when it reruns, unless someone toggled it by hand. */
  readonly openOnError = input(true, { transform: booleanAttribute });
  /** Shows a Retry button next to the error message. Listen to `(retry)`. */
  readonly retryable = input(false, { transform: booleanAttribute });
  /** Height in px after which arguments and result are capped with a fade and a "Show all" button. */
  readonly maxCodeHeight = input(220, { transform: numberAttribute });
  /** Every visible and spoken string, and the duration format. */
  readonly labels = input<Partial<ToolCallLabels>>({});
  /** Retry was pressed. Set the status back to `running` and rerun the call. */
  readonly retry = output<void>();

  protected readonly uid = `ui-tool-call-${nextId++}`;
  protected readonly svg = SVG;
  protected readonly alert = ALERT;
  protected readonly clip = 'overflow: hidden; text-overflow: ellipsis; white-space: nowrap';
  protected readonly stat = 'grid-area: 1 / 1; justify-self: end; display: flex; align-items: center; gap: 6px';
  protected readonly disc = 'fill: var(--ui-hue-red); fill-opacity: var(--_f); stroke-width: calc(1.5px * var(--_t))';
  protected readonly glyph = 'stroke: color-mix(in srgb, var(--ui-bg-knob) calc(100% * var(--_f)), currentColor)';
  protected readonly l = computed(() => ({ ...LABELS, ...this.labels() }));
  /** The path of the icon, for the group's tiles. */
  readonly iconPath = computed(() => toolCallIconPath(this.icon()));
  protected readonly customIcon = contentChild(UiToolCallIcon);
  private readonly now = signal(Date.now());
  /** On screen in a visible tab: the live timer only ticks then. */
  private readonly awake = signal(true);
  private readonly since = signal(Date.now());
  private readonly measured = signal<number | undefined>(undefined);
  private readonly spent = signal(0);
  /** Milliseconds of the current run: live while running, then the final duration. */
  readonly elapsed = computed(() =>
    this.status() === 'running' ? Math.max(0, this.now() - (this.startedAt() ?? this.since())) : (this.duration() ?? this.measured()),
  );
  /** All runs together, retries included. The group adds these up. */
  readonly total = computed(() => this.spent() + (this.elapsed() ?? 0));
  protected readonly time = computed(() => {
    const ms = this.elapsed();
    return ms === undefined ? '' : this.l().duration(ms);
  });
  protected readonly live = signal('');
  private readonly head = viewChild.required<ElementRef<HTMLButtonElement>>('head');
  private last?: ToolCallStatus;
  private lastFinal = 0;
  private autoOpened = false;
  private toggled = false;

  constructor() {
    effect((onCleanup) => {
      const status = this.status();
      untracked(() => this.step(status));
      if (status !== 'running' || !this.awake()) return;
      untracked(() => this.now.set(Date.now()));
      const id = setInterval(() => this.now.set(Date.now()), 100);
      onCleanup(() => clearInterval(id));
    });
    effect(() => {
      if (this.status() !== 'running') this.lastFinal = this.elapsed() ?? 0;
    });
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    let unwatch = () => {};
    afterNextRender(() => {
      unwatch = watchOnScreen(host, (on) => this.awake.set(on));
      if (isDevMode() && !this.name().trim()) console.warn('ui-tool-call-card: give it a name, the tool name the agent called.');
    });
    inject(DestroyRef).onDestroy(() => unwatch());
  }

  protected retryIt() {
    this.head().nativeElement.focus();
    this.retry.emit();
  }

  protected toggle() {
    this.toggled = true;
    this.open.set(!this.open());
  }

  private step(status: ToolCallStatus) {
    const prev = this.last;
    this.last = status;
    if (status === prev) return;
    const at = Date.now();
    if (status === 'running') {
      if (prev) this.spent.update((v) => v + this.lastFinal);
      this.since.set(at);
      this.now.set(at);
      this.measured.set(undefined);
      if (this.autoOpened && !this.toggled) this.open.set(false);
      this.autoOpened = false;
    } else if (prev === 'running') {
      this.measured.set(Math.max(0, at - (this.startedAt() ?? this.since())));
    }
    if (status === 'error' && this.openOnError() && !this.toggled && !this.open()) {
      this.open.set(true);
      this.autoOpened = true;
    }
    if (prev === undefined) return;
    const l = this.l();
    const error = this.error();
    this.live.set(
      `${this.name()} ${status === 'running' ? l.running : status === 'success' ? l.finished : l.failedAnnouncement + (error ? `: ${error}` : '')}`,
    );
  }
}

@Component({
  selector: 'ui-tool-call-group',
  host: {
    style:
      '--_t: var(--ui-look-tray, 0); --_f: calc(1 - var(--_t)); --_m: var(--ui-motion-scale); --_ease: cubic-bezier(.22, 1, .36, 1); color: var(--ui-text); font: calc(13px + .5px * var(--_t)) / calc(20px - 1.1px * var(--_t)) var(--ui-font-sans)',
    '[attr.data-open]': 'open() ? "" : null',
    '[attr.data-running]': 'running() ? "" : null',
    '[style.--_p]': "awake() ? null : 'paused'",
  },
  template: `
    <span class="ui-sr" role="status" aria-live="polite">{{ live() }}</span>
    <button type="button" class="head" [attr.aria-expanded]="open()" [attr.aria-controls]="uid" (click)="open.set(!open())"
      style="display: inline-flex; align-items: center; justify-self: start; gap: calc(8px + 1px * var(--_t)); box-sizing: border-box; max-inline-size: calc(100% + 6px * var(--_f)); min-block-size: calc(32px + 4px * var(--_t)); margin: 0; margin-inline-start: calc(-6px * var(--_f)); padding: 4px 10px; padding-inline-start: calc(6px - 1px * var(--_t)); border: 0; border-radius: calc(8px + 2px * var(--_t)); color: inherit; font: inherit; text-align: start; cursor: pointer; -webkit-tap-highlight-color: transparent; transition: background-color calc(160ms * var(--_m))">
      <span aria-hidden="true" style="display: flex; flex: none; padding: .5px">
        @for (c of tiles(); track c) {
          <span class="tile" animate.enter="pop" [style]="tile"><svg viewBox="0 0 24 24" [style]="svg"><path [attr.d]="c.iconPath()" /></svg></span>
        }
        @if (more()) {<span class="tile" [style]="tile">+{{ more() }}</span>}
      </span>
      <span style="display: flex; align-items: baseline; gap: calc(6px - 1px * var(--_t)); min-inline-size: 0; white-space: nowrap">
        @for (k of [head()]; track 'head:' + k) {
          <span class="lb" dir="auto" animate.enter="in" style="overflow: hidden; text-overflow: ellipsis; font-weight: var(--ui-weight-medium)">{{ text() }}</span>
          @if (failed()) {<bdi animate.enter="in" [style]="meta + '; color: color-mix(in oklab, var(--ui-hue-red), var(--ui-danger))'"> · {{ l().failed(failed()) }}</bdi>}
          @if (total()) {<bdi animate.enter="in" [style]="meta"> · {{ l().duration(total()) }}</bdi>}
        }
      </span>
      <svg class="chev" viewBox="0 0 16 16" aria-hidden="true" [style]="svg + '; inline-size: calc(12px + 2px * var(--_t)); stroke-width: 1.5'"><path d="M4.5 6.25L8 9.75l3.5-3.5" /></svg>
    </button>
    <div class="list" [id]="uid" [attr.inert]="open() ? null : ''">
      <div style="overflow: hidden; min-block-size: 0; margin-inline: -4px">
        <div style="display: grid; gap: 8px; padding: calc(6px + 2px * var(--_t)) 4px calc(6px - 2px * var(--_t))"><ng-content /></div>
      </div>
    </div>
  `,
  styles: `
    :host { display: grid; }
    .head { background: none; }
    .head:focus-visible { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    .tile + .tile { margin-inline-start: calc(-4px - 1px * var(--_t)); }
    .pop { animation: pop calc(420ms * var(--_m)) var(--ui-ease-out); }
    .lb { color: color-mix(in srgb, var(--ui-text-muted) calc(100% * var(--_t)), var(--ui-text)); }
    .in { animation: in calc(360ms * var(--_m)) var(--ui-ease-out); }
    :host([data-running]) .lb {
      background: linear-gradient(100deg, var(--ui-text-muted) 40%, color-mix(in srgb, var(--ui-text-muted) 40%, var(--ui-bg-canvas)) 50%, var(--ui-text-muted) 60%) 0 0 / 250% 100%;
      -webkit-background-clip: text; background-clip: text; color: transparent; animation: in calc(360ms * var(--_m)) var(--ui-ease-out), sh 1.8s linear infinite var(--_p, running);
    }
    .chev { color: var(--ui-icon); transition: rotate calc(360ms * var(--_m)) var(--_ease), color calc(160ms * var(--_m)); }
    @media (hover: hover) { .head:hover { background: rgb(from var(--ui-text) r g b / calc((.055 + .035 * r / 255) * var(--_f))); } .head:hover .chev { color: color-mix(in srgb, var(--ui-icon) calc(100% * var(--_t)), var(--ui-icon-active)); } }
    :host([data-open]) .chev { rotate: .5turn; }
    .list { display: grid; grid-template-rows: 0fr; opacity: 0; transition: grid-template-rows calc(380ms * var(--_m)) var(--_ease), opacity calc(240ms * var(--_m)) var(--_ease), margin calc(380ms * var(--_m)) var(--_ease); }
    :host([data-open]) .list { grid-template-rows: 1fr; opacity: 1; margin-block-end: -4px; }
    @keyframes pop { from { opacity: 0; scale: .6; } }
    @keyframes in { from { opacity: 0; filter: blur(2px); } }
    @keyframes sh { from { background-position: 100% 0; } to { background-position: -50% 0; } }
    @media (prefers-reduced-motion: reduce) { :host([data-running]) .lb { animation: none; background: none; color: var(--ui-text-muted); } }
    @container style(--ui-motion-scale: 0) { :host([data-running]) .lb { animation: none; background: none; color: var(--ui-text-muted); } }
    @media (forced-colors: active) { .tile { border: 1px solid; } }
  `,
})
export class UiToolCallGroup {
  /** The header once nothing runs. Default: "Used N tools". */
  readonly label = input<string>();
  /** Total time in ms. Default: the cards' times added up, retries included, live while any card runs. */
  readonly duration = input<number>();
  /** Whether the list is open. Bind `[(open)]`, or set `[open]="true"` to start open. */
  readonly open = model(false);
  /** Every visible and spoken string, and the duration format. */
  readonly labels = input<Partial<ToolCallGroupLabels>>({});

  protected readonly uid = `ui-tool-call-group-${nextId++}`;
  protected readonly svg = `${SVG}; inline-size: 12px; stroke-width: 2.25`;
  protected readonly tile =
    'display: grid; place-items: center; box-sizing: border-box; inline-size: calc(22px + 2px * var(--_t)); aspect-ratio: 1; border-radius: calc(6px + 1px * var(--_t)); background: color-mix(in srgb, var(--ui-bg-subtle) calc(100% * var(--_t)), var(--ui-bg-surface)); box-shadow: 0 0 0 calc(.5px * var(--_f)) color-mix(in srgb, var(--ui-bg-muted) 88%, var(--ui-bg-surface)), inset 0 0 0 calc(1px * var(--_t)) var(--ui-hairline), 0 0 0 calc(2px * var(--_t)) var(--ui-bg-canvas), 0 1px 2px calc(-1px * var(--_t)) color-mix(in srgb, var(--ui-bg-scrim) 15%, transparent); color: color-mix(in srgb, var(--ui-text) calc(100% * var(--_t)), var(--ui-icon)); font-size: 10px; font-weight: var(--ui-weight-medium)';
  protected readonly meta = 'flex: none; color: var(--ui-text-muted); font-weight: var(--ui-weight-regular)';
  private readonly cards = contentChildren(UiToolCallCard);
  protected readonly l = computed(() => ({ ...GROUP_LABELS, ...this.labels() }));
  protected readonly running = computed(() => this.cards().some((c) => c.status() === 'running'));
  protected readonly failed = computed(() => this.cards().filter((c) => c.status() === 'error').length);
  protected readonly total = computed(() => this.duration() ?? this.cards().reduce((sum, c) => sum + c.total(), 0));
  protected readonly text = computed(() => (this.running() ? this.l().running : (this.label() ?? this.l().used(this.cards().length))));
  protected readonly head = computed(() => `${this.text()}\n${this.failed()}`);
  protected readonly tiles = computed(() => {
    const cards = this.cards();
    return cards.length > 5 ? cards.slice(0, 4) : cards;
  });
  protected readonly more = computed(() => this.cards().length - this.tiles().length);
  protected readonly live = signal('');
  /** On screen in a visible tab: the running shimmer only plays then. */
  protected readonly awake = signal(true);

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    let unwatch = () => {};
    afterNextRender(() => (unwatch = watchOnScreen(host, (on) => this.awake.set(on))));
    inject(DestroyRef).onDestroy(() => unwatch());
    let was: boolean | undefined;
    effect(() => {
      const running = this.running();
      if (running === was) return;
      const first = was === undefined;
      was = running;
      if (first) return;
      untracked(() => {
        const failed = this.failed();
        this.live.set(running ? this.l().running : `${this.text()}${failed ? `, ${this.l().failed(failed)}` : ''}`);
      });
    });
  }
}
