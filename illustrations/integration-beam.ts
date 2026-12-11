// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Integration Beam, from Ochre (https://ochreui.dev).
 * Needs ochre.css (the --ui-* tokens), which `npx ochreui init` adds once.
 *
 * <ui-integration-beam [left]="[{ name: 'Forms' }]" [right]="[{ name: 'Ledger' }]" [center]="{ name: 'Relay' }" [(paused)]="paused">
 *   <ng-template uiBeamLogo="Relay"><svg viewBox="0 0 36 36">…</svg></ng-template>
 *   <ng-template uiBeamLogo="Forms"><svg viewBox="0 0 28 28">…</svg></ng-template>
 * </ui-integration-beam>
 * Your product as a hub, joined by curved beams to the tools that feed it and the tools it feeds, with pulses
 * running in and out. Hover or focus a tool to highlight its beam; click it to pause it.
 * Below 460px wide it stacks vertically. Still under reduced motion.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-integration-beam-line   resting beam colour (default: the text colour at 12%, 7% in dark mode)
 */
import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DOCUMENT,
  DestroyRef,
  Directive,
  ElementRef,
  TemplateRef,
  afterNextRender,
  afterRenderEffect,
  computed,
  contentChildren,
  effect,
  inject,
  input,
  isDevMode,
  model,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from '@angular/core';

export interface BeamTool {
  name: string;
}

export interface BeamHub {
  name: string;
}

/** Every string the scene shows or speaks. `{n}`, `{total}`, `{name}`, `{hub}` and `{tools}` are filled in. */
export interface IntegrationBeamLabels {
  connected: string;
  syncing: string;
  allPaused: string;
  paused: string;
  group: string;
  announcePaused: string;
  announceConnected: string;
}

const LABELS: IntegrationBeamLabels = {
  connected: '{n} connected',
  syncing: 'Syncing…',
  allPaused: 'All paused',
  paused: 'Paused',
  group: '{hub} connected to {tools}',
  announcePaused: '{name} paused. {n} of {total} connected.',
  announceConnected: '{name} connected. {n} of {total} connected.',
};

const LEFT: BeamTool[] = [{ name: 'Chatline' }, { name: 'Notebook' }, { name: 'Mailroom' }];
const RIGHT: BeamTool[] = [{ name: 'Pipeline' }, { name: 'Tracker' }, { name: 'Vault' }];

const TRAVEL = 1500;
const STAGGER = 280;
const REST = 1510;
const SEG = 76;
const GLIDE = 460;

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));

type Pt = readonly [number, number];
const curve = (a: Pt, b: Pt, v: boolean) => {
  const r = (n: number) => Math.round(n * 10) / 10;
  if (v) {
    const m = r((a[1] + b[1]) / 2);
    return `M${r(a[0])} ${r(a[1])}C${r(a[0])} ${m} ${r(b[0])} ${m} ${r(b[0])} ${r(b[1])}`;
  }
  const m = r((a[0] + b[0]) / 2);
  return `M${r(a[0])} ${r(a[1])}C${m} ${r(a[1])} ${m} ${r(b[1])} ${r(b[0])} ${r(b[1])}`;
};

/** A logo for the tool or hub whose name matches `uiBeamLogo`. It fills 28 × 28 on a tool, 36 × 36 on the hub, drawn in the current colour there. */
@Directive({ selector: 'ng-template[uiBeamLogo]' })
export class UiBeamLogo {
  readonly uiBeamLogo = input.required<string>();
  readonly template = inject<TemplateRef<unknown>>(TemplateRef);
}

let nextId = 0;

@Component({
  selector: 'ui-integration-beam',
  imports: [NgTemplateOutlet],
  host: {
    role: 'group',
    style: 'box-sizing: border-box; color: var(--ui-text); font-family: var(--ui-font-sans); -webkit-tap-highlight-color: transparent; --_ms: var(--ui-motion-scale, 1); --_sc: color-mix(in srgb, var(--ui-gray-1000) 6%, transparent); --_g: 0 0 0 3px color-mix(in srgb, var(--ui-accent) 32%, transparent), 0 0 22px 2px color-mix(in srgb, var(--ui-accent) 38%, transparent)',
    '[attr.aria-label]': 'groupLabel() || null',
    '[attr.data-focus]': "active() < 0 ? null : ''",
  },
  template: `
    <svg aria-hidden="true" [attr.viewBox]="'0 0 ' + geo().w + ' ' + geo().h" style="position: absolute; inset: 0; inline-size: 100%; block-size: 100%; overflow: visible; pointer-events: none">
      <defs>
        @for (t of tools(); track $index) {
          <linearGradient #grad [id]="gid + $index" gradientUnits="userSpaceOnUse">
            <stop offset="0" style="stop-color: var(--ui-accent); stop-opacity: 0" />
            <stop offset=".62" style="stop-color: var(--ui-accent)" />
            <stop offset="1" style="stop-color: color-mix(in oklab, var(--ui-accent), var(--ui-gray-0) 70%)" />
          </linearGradient>
        }
      </defs>
      @for (t of tools(); track $index) {
        <path class="ln" [attr.d]="geo().d[$index]" fill="none" stroke-width="1.5" style="transition: stroke calc(300ms * var(--_ms)), opacity calc(300ms * var(--_ms))" [attr.data-off]="off().has(t.name) ? '' : null" [attr.data-f]="active() === $index ? '' : null" />
      }
      @for (t of tools(); track $index) {
        <g #pg class="pg" [attr.data-f]="active() === $index ? '' : null" fill="none" stroke-linecap="round" stroke-dasharray="76 6000" style="transition: opacity calc(240ms * var(--_ms))" [attr.stroke]="'url(#' + gid + $index + ')'">
          <path [attr.d]="geo().d[$index]" stroke-width="4" opacity=".7" style="filter: blur(3px)" />
          <path [attr.d]="geo().d[$index]" stroke-width="2" />
        </g>
      }
    </svg>
    <div class="q">
      <div class="g">
        @for (c of cols(); track c.k) {
          <div class="c" [class.r]="c.k" [style.order]="c.k ? 3 : 1">
            @for (t of c.items; track t.i) {
              <button #tile type="button" class="t" [attr.aria-pressed]="!off().has(t.name)" [attr.aria-label]="t.name"
                [attr.data-off]="off().has(t.name) ? '' : null" [attr.data-f]="active() === t.i ? '' : null" [attr.data-tip]="tip() === t.i ? '' : null"
                (click)="toggle(t.i)" (pointerenter)="enter($event, t.i)" (pointerleave)="leave(t.i)" (focus)="focusIn($event, t.i)" (blur)="foc.set(-1)"
                style="position: relative; display: grid; place-items: center; box-sizing: border-box; margin: 0; padding: 0; border: 0; box-shadow: 0 0 0 1px var(--ui-hairline), 0 1px 2px var(--_sc), 0 8px 18px -10px color-mix(in srgb, var(--ui-gray-1000) 18%, transparent); color: inherit; font: inherit; cursor: pointer; transition: background-color calc(300ms * var(--_ms))">
                <span #glow aria-hidden="true" style="position: absolute; inset: 0; border-radius: inherit; opacity: 0; box-shadow: var(--_g); pointer-events: none"></span>
                <span class="l" aria-hidden="true" style="display: grid; place-items: center; inline-size: 28px; block-size: 28px; transition: scale calc(300ms * var(--_ms)) var(--ui-ease-out), opacity calc(300ms * var(--_ms)), filter calc(300ms * var(--_ms))">
                  <ng-container [ngTemplateOutlet]="logo(t.name) ?? mark" [ngTemplateOutletContext]="{ $implicit: t.name }" />
                </span>
                <span class="tip" aria-hidden="true" style="position: absolute; z-index: 3; box-sizing: border-box; padding: 5px 9px; border-radius: 8px; background: var(--ui-bg-neutral-solid); color: var(--ui-text-on-neutral); font-size: 12px; line-height: 16px; font-weight: 500; white-space: nowrap; pointer-events: none; transition: opacity calc(180ms * var(--_ms)) var(--ui-ease-out), margin calc(260ms * var(--_ms)) var(--ui-ease-out)">{{ t.name }}@if (off().has(t.name)) {<span style="color: color-mix(in srgb, var(--ui-text-on-neutral) 62%, transparent)"> · {{ text().paused }}</span>}</span>
              </button>
            }
          </div>
        }
        <div #hub class="h" style="order: 2; position: relative; display: grid; place-items: center; justify-self: center; box-sizing: border-box; background: light-dark(var(--ui-bg-neutral-solid), var(--ui-bg-subtle)); color: light-dark(var(--ui-text-on-neutral), var(--ui-text)); box-shadow: 0 0 0 1px light-dark(var(--ui-bg-neutral-solid), var(--ui-hairline)), inset 0 1px 0 color-mix(in srgb, var(--ui-gray-0) 12%, transparent), 0 14px 28px -12px color-mix(in srgb, var(--ui-gray-1000) 35%, transparent)">
          <span #ring aria-hidden="true" style="position: absolute; inset: -1px; border-radius: inherit; opacity: 0; box-shadow: var(--_g); pointer-events: none"></span>
          <span aria-hidden="true" style="display: grid; place-items: center; inline-size: 36px; block-size: 36px">
            @if (logo(center().name); as tpl) {
              <ng-container [ngTemplateOutlet]="tpl" />
            } @else {
              <svg viewBox="0 0 36 36" width="36" height="36" style="fill: currentColor">
                <g opacity=".36">
                  <path d="M18 18C13.6 13.8 13.4 7 18 2.6c4.6 4.4 4.4 11.2 0 15.4z" transform="rotate(45 18 18)" />
                  <path d="M18 18C13.6 13.8 13.4 7 18 2.6c4.6 4.4 4.4 11.2 0 15.4z" transform="rotate(135 18 18)" />
                  <path d="M18 18C13.6 13.8 13.4 7 18 2.6c4.6 4.4 4.4 11.2 0 15.4z" transform="rotate(225 18 18)" />
                  <path d="M18 18C13.6 13.8 13.4 7 18 2.6c4.6 4.4 4.4 11.2 0 15.4z" transform="rotate(315 18 18)" />
                </g>
                <path d="M18 18C13.6 13.8 13.4 7 18 2.6c4.6 4.4 4.4 11.2 0 15.4z" />
                <path d="M18 18C13.6 13.8 13.4 7 18 2.6c4.6 4.4 4.4 11.2 0 15.4z" transform="rotate(90 18 18)" />
                <path d="M18 18C13.6 13.8 13.4 7 18 2.6c4.6 4.4 4.4 11.2 0 15.4z" transform="rotate(180 18 18)" />
                <path d="M18 18C13.6 13.8 13.4 7 18 2.6c4.6 4.4 4.4 11.2 0 15.4z" transform="rotate(270 18 18)" />
              </svg>
            }
          </span>
          <span #chip class="ch" [attr.data-sync]="syncing() && live() ? '' : null"
            style="position: absolute; inset-block-start: calc(100% + 12px); left: 50%; translate: -50%; display: inline-flex; align-items: center; gap: 7px; box-sizing: border-box; block-size: 26px; padding: 0 11px 0 10px; border-radius: var(--ui-radius-full); overflow: hidden; white-space: nowrap; background: var(--ui-bg-surface); box-shadow: 0 0 0 1px var(--ui-hairline), 0 1px 2px var(--_sc); color: var(--ui-text); font-size: 12px; line-height: 1.55; font-weight: 500">
            <span class="dot" style="position: relative; flex: none; inline-size: 6px; block-size: 6px; border-radius: 50%; background: var(--ui-accent)"></span>
            <span #lab dir="auto" style="display: block">{{ chipText() }}</span>
          </span>
        </div>
      </div>
    </div>
    <span aria-live="polite" style="position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap">{{ announce() }}</span>

    <ng-template #mark let-n>
      @switch (n) {
        @case ('Chatline') {
          <svg viewBox="0 0 28 28" width="28" height="28"><path style="fill: var(--ui-hue-purple)" d="M8 4h12a6 6 0 0 1 6 6v5a6 6 0 0 1-6 6h-6l-6 4v-4a6 6 0 0 1-6-6v-5a6 6 0 0 1 6-6z" /><g style="fill: var(--ui-gray-0)"><circle cx="9.5" cy="12.5" r="1.6" /><circle cx="14" cy="12.5" r="1.6" /><circle cx="18.5" cy="12.5" r="1.6" /></g></svg>
        }
        @case ('Notebook') {
          <svg viewBox="0 0 28 28" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 3.5H16l5.5 5.5v13.5a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2v-17a2 2 0 0 1 2-2z" /><path d="M15.5 3.5V9.5h6M10 15h8M10 19.5h5" /></svg>
        }
        @case ('Mailroom') {
          <svg viewBox="0 0 28 28" width="28" height="28"><rect x="3" y="6" width="22" height="16" rx="3.5" style="fill: var(--ui-hue-red)" /><path d="M6.5 10l7.5 5.5 7.5-5.5" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="stroke: var(--ui-gray-0)" /></svg>
        }
        @case ('Pipeline') {
          <svg viewBox="0 0 28 28" width="28" height="28"><path style="fill: var(--ui-hue-orange)" d="M4.5 4.5h19a1 1 0 0 1 .8 1.6L17 15.5v6.4a1 1 0 0 1-.5.9l-4 2.3a1 1 0 0 1-1.5-.9v-8.7L3.7 6.1a1 1 0 0 1 .8-1.6z" /></svg>
        }
        @case ('Tracker') {
          <svg viewBox="0 0 28 28" width="28" height="28"><circle cx="14" cy="14" r="11.5" style="fill: var(--ui-hue-blue)" /><path d="M9 14.4l3.4 3.4L19.2 11" fill="none" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" style="stroke: var(--ui-gray-0)" /></svg>
        }
        @case ('Vault') {
          <svg viewBox="0 0 28 28" width="28" height="28"><rect x="3.5" y="4.5" width="21" height="19" rx="4.5" style="fill: var(--ui-hue-green)" /><circle cx="14" cy="14" r="5" fill="none" stroke-width="2.2" style="stroke: var(--ui-gray-0)" /><path d="M14 14l2.6-2.6M8 23.5v1.5M20 23.5v1.5" stroke-width="2.2" stroke-linecap="round" style="stroke: var(--ui-gray-0)" /></svg>
        }
        @default {
          <span style="display: grid; place-items: center; inline-size: 28px; block-size: 28px; border-radius: 50%; background: var(--ui-bg-muted); font-size: 13px; line-height: 1; font-weight: 600">{{ n.charAt(0) }}</span>
        }
      }
    </ng-template>
  `,
  styles: `
    @layer ui {
      :host { position: relative; display: block; inline-size: min(620px, 100%); margin-inline: auto; }
    }
    :host::before { content: 'x x x x x x x x' / ''; display: block; block-size: 0; overflow: hidden; font-size: 0; word-spacing: calc(620px / 7); }
    .q { container-type: inline-size; }
    .g { display: grid; grid-template-columns: 60px 1fr 60px; align-items: center; padding: 6px 0; }
    .c { display: flex; flex-direction: column; gap: 26px; }
    .t {
      --_m: 0px;
      inline-size: 60px;
      block-size: 60px;
      border-radius: 18px;
      background: var(--ui-bg-surface);
    }
    .t:focus-visible { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: 3px; }
    .t[data-off] { background: color-mix(in srgb, var(--ui-bg-muted) 40%, var(--ui-bg-subtle)); }
    .t[data-f] .l { scale: 1.08; }
    .t[data-off] .l { filter: grayscale(1); opacity: 0.4; }
    .tip {
      inset-block-start: 50%;
      translate: 0 -50%;
      opacity: 0;
    }
    .t[data-f], .t[data-tip] { --_m: 4px; }
    .t[data-f] .tip, .t[data-tip] .tip { opacity: 1; }
    .c .tip { inset-inline-start: calc(100% + 6px); margin-inline-start: var(--_m); }
    .r .tip { inset-inline: auto calc(100% + 6px); margin-inline: 0 var(--_m); }
    .h { inline-size: 80px; block-size: 80px; border-radius: 24px; }
    .dot::before { content: ''; position: absolute; inset: -3px; border-radius: 50%; background: color-mix(in srgb, var(--ui-accent) 28%, transparent); opacity: 0; scale: 0.5; }
    .ch[data-sync] .dot::before { animation: ui-ib-dot calc(1100ms * var(--_ms)) var(--ui-ease-in-out) infinite; }
    .ln { stroke: var(--ui-integration-beam-line, light-dark(color-mix(in srgb, var(--ui-text) 12%, transparent), color-mix(in srgb, var(--ui-text) 7%, transparent))); }
    :host([data-focus]) .ln:not([data-f]) { opacity: 0.5; }
    .ln[data-f] { stroke: light-dark(color-mix(in srgb, var(--ui-accent) 42%, transparent), color-mix(in srgb, var(--ui-accent) 58%, transparent)); }
    .ln[data-off] { stroke: var(--ui-border-strong); stroke-dasharray: 3.5; }
    .pg { --_d: 1; opacity: 0; }
    .pg[data-on] { opacity: var(--_d); }
    :host([data-focus]) .pg:not([data-f]) { --_d: 0.33; }
    @keyframes ui-ib-dot { 50% { opacity: 1; scale: 1; } }
    @container (width < 460px) {
      .g { grid-template-columns: 100%; row-gap: 78px; padding: 0 0 4px; }
      .c { flex-direction: row; justify-content: center; gap: 4cqi; }
      .t { inline-size: 56px; block-size: 56px; border-radius: 17px; }
      .h { inline-size: 76px; block-size: 76px; border-radius: 23px; }
      .c .tip { inset: calc(100% + 4px) auto auto 50%; translate: -50%; margin: var(--_m) 0 0; }
      .r .tip { inset: auto auto calc(100% + 4px) 50%; margin: 0 0 var(--_m); }
    }
    @media (forced-colors: active) {
      .t, .h, .ch, .tip { border: 1px solid CanvasText !important; }
      .t[data-off] { border-style: dashed !important; }
      .dot::before { display: none; }
    }
  `,
})
export class UiIntegrationBeam {
  /** Tools that send data in: left of the hub, or above it when stacked. */
  readonly left = input<BeamTool[]>(LEFT);
  /** Tools that receive data: right of the hub, or below it when stacked. */
  readonly right = input<BeamTool[]>(RIGHT);
  /** Your product, in the middle. Its logo comes from a `uiBeamLogo` template with the same name. */
  readonly center = input<BeamHub>({ name: 'Relay' });
  /** Accessible name of the scene. Left unset, it is "{hub} connected to {every tool}". */
  readonly label = input<string | null>(null);
  /** Replaces any shown or spoken string. */
  readonly labels = input<Partial<IntegrationBeamLabels>>({});
  /** Names of the paused tools. Two-way bindable, so a page can preset or read the toggles. */
  readonly paused = model<string[]>([]);

  private readonly logos = contentChildren(UiBeamLogo);
  private readonly tiles = viewChildren<ElementRef<HTMLElement>>('tile');
  private readonly glows = viewChildren<ElementRef<HTMLElement>>('glow');
  private readonly groups = viewChildren<ElementRef<SVGGElement>>('pg');
  private readonly grads = viewChildren<ElementRef<SVGLinearGradientElement>>('grad');
  private readonly hub = viewChild.required<ElementRef<HTMLElement>>('hub');
  private readonly ring = viewChild.required<ElementRef<HTMLElement>>('ring');
  private readonly chip = viewChild.required<ElementRef<HTMLElement>>('chip');
  private readonly lab = viewChild.required<ElementRef<HTMLElement>>('lab');

  protected readonly gid = `ui-ib-${nextId++}-`;
  protected readonly text = computed(() => ({ ...LABELS, ...this.labels() }));
  protected readonly tools = computed(() => [...this.left(), ...this.right()]);
  protected readonly cols = computed(() => {
    const n = this.left().length;
    return [
      { k: false, items: this.left().map((t, i) => ({ name: t.name, i })) },
      { k: true, items: this.right().map((t, i) => ({ name: t.name, i: n + i })) },
    ];
  });
  protected readonly off = computed(() => new Set(this.paused()));
  protected readonly live = computed(() => this.tools().filter((t) => !this.off().has(t.name)).length);
  protected readonly groupLabel = computed(
    () => this.label() ?? fill(this.text().group, { hub: this.center().name, tools: this.tools().map((t) => t.name).join(', ') }),
  );
  protected readonly syncing = signal(false);
  protected readonly chipText = computed(() => {
    const l = this.text();
    if (!this.live()) return l.allPaused;
    return this.syncing() ? l.syncing : fill(l.connected, { n: this.live(), total: this.tools().length });
  });
  protected readonly announce = signal('');
  protected readonly tip = signal(-1);
  private readonly hov = signal(-1);
  protected readonly foc = signal(-1);
  protected readonly active = computed(() => (this.foc() >= 0 ? this.foc() : this.hov()));
  protected readonly geo = signal(this.initial());

  private readonly doc = inject(DOCUMENT);
  private readonly win = this.doc.defaultView;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly ready = signal(false);
  private readonly seen = signal(true);
  private readonly shown = signal(true);
  private readonly still = signal(false);
  private readonly running = computed(() => this.ready() && this.seen() && this.shown() && !this.still());

  private raf = 0;
  private t0 = -1;
  private cyc = -1;
  private prev = -1;
  private stacked: boolean | null = null;
  private centers: Pt[] = [];
  private glideEnd = 0;
  private checkAt = 0;
  private nap: ReturnType<typeof setTimeout> | undefined;
  private tipTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    let ro: ResizeObserver | undefined;
    let io: IntersectionObserver | undefined;
    const mq = this.win?.matchMedia?.('(prefers-reduced-motion: reduce)');
    const onVisibility = () => this.shown.set(this.doc.visibilityState !== 'hidden');
    const onMotion = () =>
      this.still.set(!!mq?.matches || this.scale() === 0);

    afterNextRender(() => {
      if (isDevMode() && !this.groupLabel()) console.warn('ui-integration-beam: give the scene a label.', this.host);
      onVisibility();
      onMotion();
      this.doc.addEventListener('visibilitychange', onVisibility);
      mq?.addEventListener?.('change', onMotion);
      const RO = this.win?.ResizeObserver;
      if (RO) {
        ro = new RO(() => this.measure(false));
        ro.observe(this.host);
      }
      this.measure(false);
      const IO = this.win?.IntersectionObserver;
      if (IO) {
        io = new IO((entries) => this.seen.set(entries[entries.length - 1].isIntersecting), { threshold: [0] });
        io.observe(this.host);
      }
      this.ready.set(true);
    });

    effect(() => {
      const run = this.running();
      untracked(() => (run ? this.start() : this.stop()));
    });

    let lastText = '';
    let lastWidth = 0;
    afterRenderEffect(() => {
      const t = this.chipText();
      const chip = this.chip().nativeElement;
      chip.getAnimations?.().forEach((a) => a.cancel());
      const w = chip.offsetWidth;
      if (lastText && t !== lastText && !this.still() && typeof chip.animate === 'function') {
        const ms = this.scale();
        const ease = 'cubic-bezier(0.16, 1, 0.3, 1)';
        if (lastWidth && w && lastWidth !== w) chip.animate([{ width: `${lastWidth}px` }, { width: `${w}px` }], { duration: 320 * ms, easing: ease });
        this.lab().nativeElement.animate(
          [{ translate: '0 6px', opacity: 0, filter: 'blur(2px)' }, { translate: '0 0', opacity: 1, filter: 'blur(0)' }],
          { duration: 320 * ms, easing: ease },
        );
      }
      lastText = t;
      lastWidth = w;
    });

    afterRenderEffect(() => {
      this.tools();
      untracked(() => this.measure(false));
    });

    inject(DestroyRef).onDestroy(() => {
      this.stop();
      if (this.raf) this.win?.cancelAnimationFrame(this.raf);
      clearTimeout(this.nap);
      ro?.disconnect();
      io?.disconnect();
      clearTimeout(this.tipTimer);
      this.doc.removeEventListener('visibilitychange', onVisibility);
      mq?.removeEventListener?.('change', onMotion);
    });
  }

  protected logo(name: string) {
    return this.logos().find((l) => l.uiBeamLogo() === name)?.template ?? null;
  }

  protected toggle(i: number) {
    const t = this.tools()[i];
    if (!t) return;
    const was = this.off().has(t.name);
    this.paused.update((p) => (was ? p.filter((n) => n !== t.name) : [...p, t.name]));
    const l = this.text();
    this.announce.set(fill(was ? l.announceConnected : l.announcePaused, { name: t.name, n: this.live(), total: this.tools().length }));
    this.tip.set(i);
    clearTimeout(this.tipTimer);
    this.tipTimer = setTimeout(() => this.tip.set(-1), 1400);
  }

  protected enter(e: PointerEvent, i: number) {
    if (e.pointerType !== 'touch') this.hov.set(i);
  }

  protected leave(i: number) {
    if (this.hov() === i) this.hov.set(-1);
  }

  protected focusIn(e: FocusEvent, i: number) {
    let visible = true;
    try {
      visible = (e.target as HTMLElement).matches(':focus-visible');
    } catch {}
    if (visible) this.foc.set(i);
  }

  private scale() {
    const v = parseFloat(this.win?.getComputedStyle(this.host).getPropertyValue('--ui-motion-scale') ?? '');
    return Number.isFinite(v) ? v : 1;
  }

  private initial() {
    const l = this.left().length;
    const r = this.right().length;
    const col = (n: number) => (n ? n * 60 + (n - 1) * 26 : 0);
    const h = Math.max(col(l), col(r), 80);
    const hub: Pt = [310, 6 + h / 2];
    const at = (n: number, k: number) => 6 + (h - col(n)) / 2 + 30 + 86 * k;
    const d = [
      ...Array.from({ length: l }, (_, k) => curve([30, at(l, k)], hub, false)),
      ...Array.from({ length: r }, (_, k) => curve(hub, [590, at(r, k)], false)),
    ];
    return { w: 620, h: h + 12, d };
  }

  private measure(gliding: boolean) {
    const tiles = this.tiles().map((t) => t.nativeElement);
    const hr = this.host.getBoundingClientRect();
    if (!hr.width || tiles.length !== this.tools().length) return;
    const k = this.host.offsetWidth / hr.width || 1;
    const c = (el: Element): Pt => {
      const r = el.getBoundingClientRect();
      return [(r.left + r.width / 2 - hr.left) * k, (r.top + r.height / 2 - hr.top) * k];
    };
    const v = this.host.offsetWidth < 460;
    const els = [...tiles, this.hub().nativeElement];
    if (!gliding && this.stacked !== null && v !== this.stacked && !this.still() && this.centers.length === els.length) {
      const old = this.centers;
      els.forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
      els.forEach((el, k) => {
        const [x, y] = c(el);
        const dx = old[k][0] - x;
        const dy = old[k][1] - y;
        el.animate?.([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], { duration: GLIDE * this.scale(), easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
      });
      this.glideEnd = (this.win?.performance?.now() ?? 0) + GLIDE * this.scale() + 20;
      this.kick();
    }
    this.stacked = v;
    const pts = els.map(c);
    if (!gliding) this.centers = pts;
    const hub = pts[pts.length - 1];
    const n = this.left().length;
    this.geo.set({ w: this.host.offsetWidth, h: this.host.offsetHeight, d: tiles.map((_, i) => (i < n ? curve(pts[i], hub, v) : curve(hub, pts[i], v))) });
  }

  private start() {
    this.t0 = -1;
    this.cyc = -1;
    this.prev = -1;
    this.kick();
  }

  private stop() {
    clearTimeout(this.nap);
    this.groups().forEach((g) => g.nativeElement.removeAttribute('data-on'));
    this.syncing.set(false);
  }

  private kick() {
    clearTimeout(this.nap);
    if (!this.raf && this.win) this.raf = this.win.requestAnimationFrame(this.frame);
  }

  private readonly frame = (now: number) => {
    this.raf = 0;
    if (now >= this.checkAt) {
      this.checkAt = now + 500;
      if (this.scale() === 0) {
        this.still.set(true);
        return;
      }
    }
    const gliding = now < this.glideEnd;
    if (gliding) this.measure(true);
    else if (this.glideEnd) {
      this.glideEnd = 0;
      this.measure(true);
    }
    const run = untracked(this.running);
    const left = run ? this.step(now) : 0;
    if (left > 50 && !gliding) this.nap = setTimeout(() => this.kick(), Math.min(500, left - 20));
    else if (run || gliding) this.kick();
  };

  private plan() {
    const nl = this.left().length;
    const nr = this.right().length;
    const dep: number[] = [];
    for (let k = 0; k < nl; k++) dep.push(k * STAGGER);
    const lastLand = nl ? (nl - 1) * STAGGER + TRAVEL : 0;
    for (let j = 0; j < nr; j++) dep.push(j < nl ? dep[j] + TRAVEL : nl ? lastLand + (j - nl + 1) * STAGGER : TRAVEL + j * STAGGER);
    const on = TRAVEL;
    const end = nr ? Math.max(...dep.slice(nl).map((d) => d + TRAVEL)) : lastLand;
    return { dep, on, end, period: end + REST };
  }

  private step(now: number) {
    if (this.t0 < 0) this.t0 = now;
    const { dep, on, end, period } = this.plan();
    const t = now - this.t0;
    const cyc = Math.floor(t / period);
    const ph = t - cyc * period;
    if (cyc !== this.cyc) {
      if (this.cyc >= 0) this.events(dep, on, end, this.prev, Infinity);
      this.cyc = cyc;
      this.prev = -1;
    }
    this.events(dep, on, end, this.prev, ph);
    this.prev = ph;
    const rest = ph >= end ? period - ph : 0;

    const tools = this.tools();
    const off = untracked(this.off);
    const groups = this.groups();
    const grads = this.grads();
    tools.forEach((tool, i) => {
      const g = groups[i]?.nativeElement;
      if (!g) return;
      const local = ph - dep[i];
      const live = !off.has(tool.name) && local >= 0 && local < TRAVEL;
      g.toggleAttribute('data-on', live);
      const path = g.lastElementChild as SVGPathElement | null;
      if (!live || !path || typeof path.getTotalLength !== 'function') return;
      const len = path.getTotalLength();
      const s = (len + SEG + 24) * ((1 - Math.cos((Math.PI * local) / TRAVEL)) / 2);
      g.setAttribute('stroke-dashoffset', String(SEG - s));
      const a = path.getPointAtLength(Math.min(Math.max(s - SEG, 0), len));
      const b = path.getPointAtLength(Math.min(Math.max(s, 0), len));
      const grad = grads[i]?.nativeElement;
      grad?.setAttribute('x1', String(a.x));
      grad?.setAttribute('y1', String(a.y));
      grad?.setAttribute('x2', String(b.x === a.x && b.y === a.y ? b.x + 0.01 : b.x));
      grad?.setAttribute('y2', String(b.y));
    });
    return rest;
  }

  private events(dep: number[], on: number, end: number, from: number, to: number) {
    const hit = (at: number) => from < at && at <= to;
    const off = untracked(this.off);
    const tools = this.tools();
    const nl = this.left().length;
    if (hit(on)) this.syncing.set(true);
    tools.forEach((tool, i) => {
      if (!hit(dep[i] + TRAVEL) || off.has(tool.name)) return;
      this.flash(i < nl ? this.ring().nativeElement : this.glows()[i]?.nativeElement);
    });
    if (hit(end)) this.syncing.set(false);
  }

  private flash(el: HTMLElement | undefined) {
    el?.animate?.(
      [
        { opacity: 0, scale: 0.96 },
        { opacity: 1, scale: 1, offset: 0.2, easing: 'cubic-bezier(0.5, 1, 0.89, 1)' },
        { opacity: 0, scale: 1.14 },
      ],
      { duration: 760 * this.scale() },
    );
  }
}
