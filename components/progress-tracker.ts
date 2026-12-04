// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Progress Tracker, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens and the ui-rise / ui-fade-in keyframes), which `npx ochreui init` adds once.
 *
 * <ui-progress-tracker title="Set up your workspace" [(steps)]="steps" />
 * An onboarding checklist: a title, a "done/total" count, a thin bar and one checkbox row per step.
 * Ticking a step pops its dot, draws the tick, strikes the label, fills the bar and rolls the count.
 * `autoPlay` ticks the open steps one by one, holds, and starts over; any click, key or focus inside stops it.
 * Icons go in an `<ng-template uiProgressStepIcon let-step>`, shown between the dot and the label.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-progress-tracker-fill    bar fill and done dot (default: blue; ink with data-ui-look="tray")
 *   --ui-progress-tracker-tick    the tick on a done dot (default: white; the text colour on ink in tray)
 *   --ui-progress-tracker-track   the bar's groove (default: a pale grey)
 *   --ui-progress-tracker-ring    an open dot's edge (default: a faint grey)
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
  booleanAttribute,
  computed,
  contentChild,
  effect,
  inject,
  input,
  isDevMode,
  model,
  numberAttribute,
  output,
  signal,
} from '@angular/core';

export interface ProgressStep {
  id: string;
  label: string;
  done?: boolean;
}

export interface ProgressTrackerLabels {
  /** The progress bar's spoken name. The title is already the heading, so it is not repeated. */
  progress: string;
  /** The bar's spoken value. `{done}` and `{total}` are filled in. */
  valueText: string;
}

export interface ProgressStepToggle {
  step: ProgressStep;
  done: boolean;
}

const LABELS: ProgressTrackerLabels = { progress: 'Progress', valueText: '{done} of {total} done' };

/** `<ng-template uiProgressStepIcon let-step>`: an icon for each step, drawn between the dot and the label. */
@Directive({ selector: 'ng-template[uiProgressStepIcon]' })
export class UiProgressStepIcon {
  readonly template = inject<TemplateRef<{ $implicit: ProgressStep }>>(TemplateRef);
  static ngTemplateContextGuard(_dir: UiProgressStepIcon, ctx: unknown): ctx is { $implicit: ProgressStep } {
    return true;
  }
}

@Component({
  selector: 'ui-progress-tracker',
  imports: [NgTemplateOutlet],
  host: {
    '[style.--_r]': 'ratio()',
    '(pointerdown)': 'stopped.set(true)',
    '(keydown)': 'stopped.set(true)',
    '(focusin)': 'stopped.set(true)',
  },
  template: `
    <div style="display: flex; justify-content: space-between; align-items: baseline; gap: calc(var(--ui-space-3) * var(--z)); padding-inline: var(--hp)">
      <div role="heading" [attr.aria-level]="level()" [title]="title()" style="flex: 1; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--ts); line-height: var(--tl); font-weight: var(--ui-weight-medium); letter-spacing: var(--ls)"><span dir="auto">{{ title() }}</span></div>
      <span aria-hidden="true" dir="ltr" style="flex: none; color: var(--ui-text-muted); font-size: var(--cs); line-height: var(--cl); font-variant-numeric: tabular-nums">@for (n of [done()]; track 'n' + n) {<span style="display: inline-block; color: var(--nc); --ui-rise-distance: .8em; animation: ui-rise calc(560ms * var(--m)) var(--e) both">{{ n }}</span>}/{{ total() }}</span>
    </div>
    <div role="progressbar" [attr.aria-label]="texts().progress" aria-valuemin="0" [attr.aria-valuemax]="total()" [attr.aria-valuenow]="done()" [attr.aria-valuetext]="valueText()" style="overflow: hidden; forced-color-adjust: none; outline: var(--bo, none); outline-offset: -1px; background: var(--ui-progress-tracker-track, var(--tr)); block-size: var(--bh); margin: var(--bm); border-radius: var(--br)">
      <span style="background: var(--f); display: block; block-size: 100%; overflow: hidden; transform: scaleX(var(--_r)); transform-origin: var(--o); transition: transform calc(1100ms * var(--m)) var(--e)">@for (n of [done()]; track 'b' + n) {<span class="b" style="display: block; inline-size: 60%; block-size: 100%; background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--ui-bg-knob) var(--bd, 60%), transparent), transparent)"></span>}</span>
    </div>
    @if (total()) {
      <ul role="list" style="display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--g); margin: 0; padding: 0; list-style: none">
        @for (s of steps(); track s.id; let i = $index) {
          <li [style.animation-delay]="'calc((180ms + ' + i + ' * 90ms) * var(--m))'">
            <button type="button" role="checkbox" [attr.aria-checked]="!!s.done" (click)="toggle(i)" style="display: flex; align-items: center; gap: var(--rg); box-sizing: border-box; inline-size: 100%; block-size: auto; min-block-size: var(--rh, 0); margin: 0; padding: var(--rp); border: 0; border-radius: var(--rr); color: inherit; font: inherit; text-align: start; cursor: pointer; -webkit-tap-highlight-color: transparent; transition: background-color calc(var(--hd) * var(--m))">
              <span class="d" aria-hidden="true" style="display: grid; place-items: center; flex: none; box-sizing: border-box; inline-size: var(--d); block-size: var(--d); border: 1px solid var(--dc, var(--ring)); border-radius: 50%; background: var(--dc, transparent); forced-color-adjust: none; transition: calc(220ms * var(--m)) var(--e); transition-property: background-color, border-color"><svg viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1" style="inline-size: var(--i); stroke: var(--k); stroke-width: var(--sw); stroke-dashoffset: var(--dash, 1); transition: stroke-dashoffset calc(var(--td, 120ms) * var(--m)) var(--e) calc(var(--tw, 0ms) * var(--m))"><path pathLength="1" d="M5.5 12.5 10 17l8.5-9.5" /></svg></span>
              @if (icon(); as ic) {
                <span class="ic" aria-hidden="true" style="display: grid; flex: none; inline-size: calc(var(--ui-icon-lg) - 2px); aspect-ratio: 1"><ng-container [ngTemplateOutlet]="ic.template" [ngTemplateOutletContext]="{ $implicit: s }" /></span>
              }
              <span [title]="s.label" style="color: var(--lc); transition: color calc(300ms * var(--m)) var(--e); flex: 1; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap"><span class="txt" dir="auto" style="position: relative">{{ s.label }}</span></span>
            </button>
          </li>
        }
      </ul>
    }
  `,
  styles: `
    :host {
      --z: 1.12;
      --m: var(--ui-motion-scale);
      --e: var(--ui-ease-out);
      --s: color-mix(in srgb, var(--ui-gray-1000) 6%, transparent);
      --f: var(--ui-progress-tracker-fill, light-dark(var(--ui-hue-blue), color-mix(in srgb, var(--ui-hue-cyan) 55%, var(--ui-hue-blue))));
      --k: var(--ui-progress-tracker-tick, var(--ui-bg-knob));
      --ring: var(--ui-progress-tracker-ring, light-dark(var(--ui-border-strong), color-mix(in srgb, var(--ui-text) 25%, var(--ui-bg-surface))));
      --tr: light-dark(color-mix(in srgb, var(--ui-text) 6.5%, var(--ui-bg-surface)), color-mix(in srgb, var(--ui-text) var(--tk, 8%), var(--ui-bg-surface)));
      --nc: var(--ui-text);
      --o: left;
      --x: 1;
      --pk: 1.08;
      --hd: 90ms;
      /* Clean draws the 13px scale 1.12 times larger. */
      --hp: 11.2px;
      --ts: 16.8px;
      --tl: 26.88px;
      --cs: 13.44px;
      --cl: 17.92px;
      --bh: 4.48px;
      --br: 2.24px;
      --bm: 11.2px 11.2px 8.96px;
      --rp: 6.72px 11.2px;
      --rg: 11.2px;
      --rr: 6.72px;
      --d: 17.92px;
      --i: 13.44px;
      --sw: 2.2;
      --ui-rise-distance: 8.96px;
      display: block;
      box-sizing: border-box;
      inline-size: min(380.8px, 100%);
      padding: 15.68px 6.72px 6.72px;
      border-radius: 11.2px;
      background: var(--ui-bg-surface);
      box-shadow: 0 0 0 .5px color-mix(in srgb, var(--ui-bg-muted) 88%, var(--ui-bg-surface)), 0 1px 1px -1px var(--s), 0 1px 2px var(--s);
      color: var(--ui-text);
      font: calc(var(--ui-text-base) * var(--z)) / calc(var(--ui-leading-base) * var(--z)) var(--ui-font-sans);
      animation: ui-rise calc(520ms * var(--m)) var(--e) both;
    }
    :host(:dir(rtl)) { --o: right; --x: -1; }
    @container style(--ui-look-tray: 1) {
      :host {
        --z: 1;
        --f: var(--ui-progress-tracker-fill, var(--ui-bg-neutral-solid));
        --k: var(--ui-progress-tracker-tick, var(--ui-text-on-neutral));
        --ring: var(--ui-progress-tracker-ring, var(--ui-border-input));
        --tk: 11%;
        --nc: var(--ui-text-muted);
        --pk: 1.06;
        --bd: 25%;
        --hd: 160ms;
        --hp: 6px;
        --ts: 16px;
        --tl: 18.57px;
        --ls: -.01em;
        --cs: 14px;
        --cl: 18.57px;
        --bh: 8px;
        --br: 8px;
        --bm: 16px 6px 12px;
        --g: 2px;
        --rp: 9px 6px;
        --rg: 12px;
        --rr: 12px;
        --d: 20px;
        --i: 14px;
        --sw: 2.4;
        inline-size: min(360px, 100%);
        padding: 22px 16px 14px;
        border: 1px solid var(--ui-border);
        border-radius: 20px;
        box-shadow: 0 1px 2px var(--s), 0 8px 24px var(--s);
        font-size: 15px;
        line-height: 21.75px;
      }
    }
    .txt::after {
      content: '';
      position: absolute;
      inset-inline: 0;
      top: 52%;
      border-top: 1px solid;
      transform: scaleX(var(--sx, 0));
      transform-origin: var(--o);
      transition: transform calc(var(--sd, 380ms) * var(--m)) var(--e) calc(var(--sl, 0ms) * var(--m));
    }
    li { animation: pt-in calc(640ms * var(--m)) var(--e) both; }
    .b { animation: pt-sweep calc(1400ms * var(--m)) linear both, ui-fade-in calc(1400ms * var(--m)) linear reverse both; }
    [aria-checked='true'] .d { animation: pt-pop calc(560ms * var(--m)) var(--e); }
    [aria-checked='true'] { --dc: var(--f); --dash: 0; --td: 420ms; --tw: 160ms; --lc: var(--ui-text-muted); --sx: 1; --sd: 620ms; --sl: 220ms; }
    button { background: none; }
    .ic > ::ng-deep * { inline-size: 100%; block-size: 100%; }
    button:focus-visible { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset-inset); }
    @media (hover: hover) { button:hover { background: color-mix(in srgb, var(--ui-text) 4%, transparent); } }
    @media (pointer: coarse) { :host { --rh: calc(40px * var(--z)); } }
    @keyframes pt-sweep { from { translate: calc(-55% * var(--x)); } to { translate: calc(200% * var(--x)); } }
    @keyframes pt-in { from { opacity: 0; transform: translateY(var(--ui-rise-distance)); filter: blur(4px); } }
    @keyframes pt-pop { from { scale: .9; } 40% { scale: var(--pk); } }
    @media (forced-colors: active) {
      :host { --f: CanvasText; --k: Canvas; --ring: CanvasText; --tr: Canvas; --bo: 1px solid CanvasText; border: 1px solid; }
      .b { visibility: hidden; }
      [aria-checked='true'] { --lc: GrayText; }
    }
  `,
})
export class UiProgressTracker {
  /** The steps, in order. Bind two-way with `[(steps)]`: each toggle writes a new array with a new object for that step. */
  readonly steps = model.required<ProgressStep[]>();
  /** The heading above the bar. */
  readonly title = input('Getting started');
  /** The heading level of the title. */
  readonly level = input(3, { transform: numberAttribute });
  /** Ticks the open steps one by one, holds when all are done, then goes back to the starting state. Waits while off-screen or in a hidden tab. A click, a key or focus inside stops it. */
  readonly autoPlay = input(false, { transform: booleanAttribute });
  /** The pause between two automatic ticks, in ms. The hold at the end lasts two of them. */
  readonly interval = input(2200, { transform: numberAttribute });
  /** Spoken strings, merged over the English defaults. */
  readonly labels = input<Partial<ProgressTrackerLabels>>({});
  /** After someone ticks or unticks a step (not auto play), with the step as it now is. */
  readonly stepToggle = output<ProgressStepToggle>();

  protected readonly icon = contentChild(UiProgressStepIcon);
  protected readonly texts = computed(() => ({ ...LABELS, ...this.labels() }));
  readonly done = computed(() => this.steps().filter((s) => s.done).length);
  readonly total = computed(() => this.steps().length);
  protected readonly ratio = computed(() => (this.total() ? this.done() / this.total() : 0));
  protected readonly valueText = computed(() =>
    this.texts().valueText.replace('{done}', `${this.done()}`).replace('{total}', `${this.total()}`),
  );

  /** True once someone has clicked, pressed a key or moved focus inside; auto play then stays off. */
  readonly stopped = signal(false);
  private readonly ready = signal(false);
  private readonly seen = signal(true);
  private readonly shown = signal(true);
  /** On screen in a visible tab: auto play waits while it is not. */
  protected readonly inView = computed(() => this.seen() && this.shown());
  private start: ProgressStep[] = [];
  private written?: ProgressStep[];

  constructor() {
    const doc = inject(DOCUMENT);
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const onVisibility = () => this.shown.set(doc.visibilityState !== 'hidden');
    let io: IntersectionObserver | undefined;
    inject(DestroyRef).onDestroy(() => {
      io?.disconnect();
      doc.removeEventListener('visibilitychange', onVisibility);
    });
    afterNextRender(() => {
      this.ready.set(true);
      onVisibility();
      doc.addEventListener('visibilitychange', onVisibility);
      const view = doc.defaultView;
      if (view?.IntersectionObserver) {
        io = new view.IntersectionObserver((entries) => this.seen.set(entries[entries.length - 1].isIntersecting));
        io.observe(host);
      }
      if (isDevMode() && this.steps().some((s) => !s.label?.trim())) {
        console.warn('ui-progress-tracker: every step needs a label; it is the checkbox name.');
      }
    });
    effect((onCleanup) => {
      if (!this.ready() || !this.inView() || !this.autoPlay() || this.stopped()) return;
      const steps = this.steps();
      if (steps !== this.written) this.start = steps;
      const next = steps.findIndex((s) => !s.done);
      if (next < 0 && !this.start.some((s) => !s.done)) return;
      const ms = Math.max(0, this.interval());
      const timer = setTimeout(() => (next < 0 ? this.write(this.start) : this.write(this.flip(steps, next))), next < 0 ? ms * 2 : ms);
      onCleanup(() => clearTimeout(timer));
    });
  }

  protected toggle(i: number): void {
    const steps = this.flip(this.steps(), i);
    this.write(steps);
    this.stepToggle.emit({ step: steps[i], done: !!steps[i].done });
  }

  private flip(steps: ProgressStep[], i: number): ProgressStep[] {
    return steps.map((s, j) => (j === i ? { ...s, done: !s.done } : s));
  }

  private write(steps: ProgressStep[]): void {
    this.written = steps;
    this.steps.set(steps);
  }
}
