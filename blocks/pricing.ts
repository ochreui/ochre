// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Pricing, from Ochre (https://ochreui.dev).
 * Needs ochre.css (the --ui-* tokens, .ui-sr and the ui-spin keyframes), which `npx ochreui init` adds once,
 * and the Segmented Control file next to it.
 *
 * <ui-pricing [plans]="plans" highlight="team" currency="EUR" [(billing)]="billing" [busy]="opening()" [error]="failed()"
 *   [comparison]="rows" [guarantee]="refund" [faqs]="faqs" (choose)="checkout($event)" />
 * Plan cards with a monthly/yearly switch, one-time and free plans, then an optional comparison table,
 * guarantee line and FAQ. The buttons hold no payment code: `choose` says which plan and period was picked.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-pricing-radius     card corners (default 14px, Classic 20px)
 *   --ui-pricing-card       card fill (default a step below the surface)
 *   --ui-pricing-highlight  fill of the highlighted card (default the surface)
 *   --ui-pricing-page       opaque fill behind the pinned first column of the table (default the canvas)
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  Injector,
  LOCALE_ID,
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  isDevMode,
  model,
  output,
  signal,
  untracked,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { UiSegment, UiSegmentedControl } from '../components/segmented-control';

export type PricingBilling = 'month' | 'year';
/** Colour of a plan's badge and checks, or of its note. */
export type PricingTone = 'accent' | 'info' | 'success' | 'warning' | 'danger' | 'purple';

export interface PricingPlan {
  /** Unique; sent back in `choose` and used as the key of comparison values. */
  id: string;
  name: string;
  /** A short line under the name, such as who the plan is for. */
  description?: string;
  /** Price of one month, billed monthly. 0 is a free plan. */
  monthly?: number | null;
  /** Price of a whole year, billed yearly. */
  yearly?: number | null;
  /** A one-time price; wins over monthly and yearly. */
  once?: number | null;
  /** A small pill by the name. The highlighted plan shows `labels.popular` without one. */
  badge?: string;
  /** A small chip under the price, such as a per-seat price. */
  note?: string;
  /** Colour of the badge, the checks and the comparison column. Default: accent on the highlighted plan. */
  tone?: PricingTone | null;
  /** Colour of the note chip. Default: grey. */
  noteTone?: PricingTone | null;
  features?: readonly string[];
  /** Button text. Default: `labels.buy`, `labels.start` (free) or `labels.contact` (no price). */
  cta?: string;
  /** A link instead of a button. `choose` still fires; call `event.preventDefault()` to stay or route in-app. */
  href?: string | null;
  /** Takes a whole row, laid out sideways on wide screens. Suits a free plan at the end. */
  wide?: boolean;
}

/** One comparison line: a value per plan id. true is a check, false or missing a dash, text is shown as is. */
export interface PricingRow {
  label: string;
  values: Readonly<Record<string, boolean | string | number | null | undefined>>;
}

export interface PricingFaq {
  question: string;
  answer: string;
}

export interface PricingGuarantee {
  title: string;
  text?: string;
  href?: string;
  /** Text of the link; needs `href`. */
  link?: string;
}

/** A message shown under one plan's button, such as a checkout that failed to open. */
export interface PricingError {
  plan: string;
  message: string;
}

export interface PricingChoice {
  plan: PricingPlan;
  /** What is charged: per month, per year, once, or null for a free plan or one without a price. */
  billing: PricingBilling | 'once' | null;
  /** The amount charged for that period, in major units; null without a price. */
  amount: number | null;
  currency: string;
  event: MouseEvent;
}

export interface PricingLabels {
  plans: string;
  billing: string;
  monthly: string;
  yearly: string;
  /** On the yearly option; `upTo` when plans save different amounts. */
  save: (percent: number, upTo: boolean) => string;
  perMonth: string;
  perYear: string;
  once: string;
  forever: string;
  /** Read after the price, instead of the short units. */
  spoken: (price: string, billing: PricingBilling | 'once' | 'free') => string;
  /** Under a yearly price shown per month. */
  billedYearly: (total: string, saved: string | null) => string;
  /** Yearly is picked but the plan has only a monthly price. */
  monthlyOnly: string;
  /** In place of a missing price. */
  custom: string;
  buy: (plan: string) => string;
  start: string;
  contact: string;
  /** Accessible name of a plan's button; must start with the visible text. */
  action: (cta: string, plan: string) => string;
  current: string;
  /** Read after the highlighted plan's name. */
  highlighted: string;
  popular: string;
  switched: (billing: PricingBilling) => string;
  opening: (plan: string) => string;
  compare: string;
  feature: string;
  included: string;
  excluded: string;
  faq: string;
  empty: string;
}

const LABELS: PricingLabels = {
  plans: 'Plans',
  billing: 'Billing period',
  monthly: 'Monthly',
  yearly: 'Yearly',
  save: (p, upTo) => `Save ${upTo ? 'up to ' : ''}${p}%`,
  perMonth: '/month',
  perYear: '/year',
  once: 'once',
  forever: 'forever',
  spoken: (p, b) => (b === 'free' ? `${p}, free` : b === 'once' ? `${p}, one-time payment` : `${p} per ${b}`),
  billedYearly: (t, s) => `${t} billed yearly${s ? `, you save ${s}` : ''}`,
  monthlyOnly: 'Billed monthly only',
  custom: 'Custom',
  buy: (p) => `Get ${p}`,
  start: 'Get started',
  contact: 'Contact sales',
  action: (c, p) => (c.toLowerCase().includes(p.toLowerCase()) ? c : `${c}, ${p}`),
  current: 'Your current plan',
  highlighted: 'recommended',
  popular: 'Most popular',
  switched: (b) => (b === 'year' ? 'Showing yearly prices' : 'Showing monthly prices'),
  opening: (p) => `Opening checkout for ${p}`,
  compare: 'Compare plans',
  feature: 'Feature',
  included: 'Included',
  excluded: 'Not included',
  faq: 'Questions',
  empty: 'No plans to show yet.',
};

interface Card {
  plan: PricingPlan;
  hi: boolean;
  price: string;
  unit: string;
  spoken: string;
  sub: string;
  billing: PricingBilling | 'once' | null;
  amount: number | null;
  cta: string;
  name: string;
  title: string;
  label: string | null;
  tone: PricingTone | null;
  vars: string | null;
}

const TONES: readonly string[] = ['accent', 'info', 'success', 'warning', 'danger', 'purple'];
const toned = (t: unknown) => (TONES.includes(t as string) ? (t as PricingTone) : null);
const tint = (t: PricingTone | null) => (t ? `--_a: var(--ui-${t}); --_as: var(--ui-${t}-soft)` : null);
const ok = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0;
const items = <T>(v: readonly T[] | null | undefined): T[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);

/** Intl throws on a malformed locale such as en_US: try it, then with dashes, then English. */
function goodLocale(locale: string): string {
  for (const l of [locale, String(locale).replace(/_/g, '-')]) {
    try {
      new Intl.NumberFormat(l);
      return l;
    } catch {}
  }
  return 'en';
}

/** Whole amounts without cents, others rounded to the currency's digits, tiny ones to two significant digits; an unknown currency falls back to its code. */
export function pricingFormat(locale: string, currency: string): (n: number) => string {
  const lang = goodLocale(locale);
  let known = true;
  try {
    new Intl.NumberFormat(lang, { style: 'currency', currency });
  } catch {
    known = false;
  }
  const make = (o: Intl.NumberFormatOptions) => {
    const n = new Intl.NumberFormat(lang, known ? { style: 'currency', currency, ...o } : o);
    return (v: number) => (known ? n.format(v) : `${n.format(v)} ${currency}`.trim());
  };
  const d = known ? (new Intl.NumberFormat(lang, { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2) : 2;
  const whole = make({ minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const part = make({ minimumFractionDigits: d, maximumFractionDigits: d });
  const tiny = make({ maximumSignificantDigits: 2 });
  return (v) => {
    const r = Math.round(v * 10 ** d) / 10 ** d;
    return r === 0 && v > 0 ? tiny(v) : (Number.isInteger(r) ? whole : part)(r);
  };
}

const CHECK = 'M4 8.5l2.5 2.5L12 5.5';
let nextId = 0;

/** A plan's button or link, and the message under it. */
@Component({
  selector: 'div[uiPricingAct]',
  template: `
    @let c = card();
    @if (mine()) {
      <button type="button" class="cta" disabled>{{ t().current }}</button>
    } @else if (c.plan.href) {
      <a class="cta" [href]="c.plan.href" [attr.aria-label]="c.name" [attr.aria-busy]="spin() || null" [attr.aria-disabled]="busy() != null || null" (click)="bought.emit($event)">@if (spin()) {<span class="spin" aria-hidden="true"></span>}{{ c.cta }}</a>
    } @else {
      <button type="button" class="cta" [attr.aria-label]="c.name" [attr.aria-busy]="spin() || null" [attr.aria-disabled]="busy() != null || null" (click)="bought.emit($event)">@if (spin()) {<span class="spin" aria-hidden="true"></span>}{{ c.cta }}</button>
    }
    @if (error()) {<p class="er" dir="auto">{{ error() }}</p>}
  `,
  styles: `
    :host { display: grid; padding: 0 var(--_q) var(--_q); }
    .cta { display: flex; align-items: center; justify-content: center; gap: var(--ui-space-2); box-sizing: border-box; inline-size: 100%; min-block-size: 40px; padding: 4px var(--ui-space-5); border: 1px solid #0000; border-radius: var(--ui-radius-full); background: var(--_cb); color: var(--_cf); font: inherit; font-weight: var(--ui-weight-medium); text-align: center; text-decoration: none; overflow-wrap: anywhere; cursor: pointer; -webkit-tap-highlight-color: transparent; transition: background-color var(--ui-duration-2) var(--ui-ease-out), scale var(--ui-duration-2) var(--ui-ease-out); }
    @media (hover: hover) { .cta:hover { background-color: var(--_ch); } }
    .cta:active:not(:disabled) { scale: .98; }
    .cta:disabled { cursor: default; opacity: var(--ui-disabled-opacity); }
    .cta[aria-busy] { cursor: progress; }
    .spin { flex: none; inline-size: 14px; block-size: 14px; box-sizing: border-box; border: 2px solid; border-inline-end-color: #0000; border-radius: 50%; animation: ui-spin calc(700ms * var(--ui-motion-scale)) linear infinite; }
    .er { margin: 6px 0 0; color: var(--ui-danger); font-size: var(--ui-text-base); line-height: 18px; text-align: center; overflow-wrap: anywhere; }
    @media (pointer: coarse) { .cta { min-block-size: 44px; } }
    @media (forced-colors: active) { .cta { border-color: CanvasText; } .spin { forced-color-adjust: none; } }
  `,
})
class UiPricingAct {
  readonly card = input.required<Card>();
  readonly t = input.required<PricingLabels>();
  readonly busy = input<string | null>(null);
  readonly mine = input(false);
  readonly error = input<string | null>(null);
  readonly bought = output<MouseEvent>();
  protected readonly spin = computed(() => this.busy() === this.card().plan.id);
}

/** One plan card; the parent works out every string it shows. */
@Component({
  selector: 'li[uiPricingPlan]',
  imports: [UiPricingAct],
  host: { '[class.hi]': 'card().hi', '[class.wide]': 'card().plan.wide', '[attr.data-plan]': 'card().plan.id', '[attr.data-tone]': 'card().tone', '[style]': 'card().vars', '[attr.data-lead]': 'lead()' },
  template: `
    @let c = card();
    <div class="head">
      <div class="top" style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-1) var(--ui-space-2); justify-self: stretch; font-size: 18px; line-height: 22px; font-weight: var(--ui-weight-medium); overflow-wrap: break-word">
        @switch (level()) {
          @case (2) {<h2 class="nm" dir="auto" [attr.aria-label]="c.label">{{ c.title }}</h2>}
          @case (4) {<h4 class="nm" dir="auto" [attr.aria-label]="c.label">{{ c.title }}</h4>}
          @case (5) {<h5 class="nm" dir="auto" [attr.aria-label]="c.label">{{ c.title }}</h5>}
          @case (6) {<h6 class="nm" dir="auto" [attr.aria-label]="c.label">{{ c.title }}</h6>}
          @default {<h3 class="nm" dir="auto" [attr.aria-label]="c.label">{{ c.title }}</h3>}
        }
        @if (c.plan.badge || (c.hi ? t().popular : '')) {<span class="pill" dir="auto">{{ c.plan.badge || t().popular }}</span>}
      </div>
      <p style="display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px; margin-block-start: var(--_pm, var(--ui-space-4))"><span aria-hidden="true" dir="auto" style="font-size: 36px; line-height: 42px; font-weight: var(--ui-weight-medium); letter-spacing: -.02em; font-variant-numeric: tabular-nums; overflow-wrap: anywhere">{{ c.price }}</span>@if (c.unit) {<span class="mu" aria-hidden="true" dir="auto" style="font-size: var(--ui-text-lg); font-weight: var(--ui-weight-medium)">{{ c.unit }}</span>}<span class="ui-sr">{{ c.spoken || c.price }}</span></p>
      @if (c.sub) {<p class="mu" dir="auto" style="font-size: var(--ui-text-sm); line-height: 18px">{{ c.sub }}</p>}
      @if (c.plan.description) {<p class="mu" style="margin-block-start: var(--_dm, var(--ui-space-1)); line-height: var(--_dl, inherit)" dir="auto">{{ c.plan.description }}</p>}
      @if (c.plan.note) {<span class="pill" dir="auto" [class.tn]="!!note()" [style]="note()" style="margin-block-start: var(--ui-space-2)">{{ c.plan.note }}</span>}
    </div>
    @if (divider() && !c.plan.wide) {<span class="dv" aria-hidden="true"></span>}
    @if (c.plan.features?.length) {
      <ul class="feats" style="gap: var(--_fg, var(--ui-space-3)); flex: 1; margin: 0; padding: 0 var(--_q); list-style: none">
        @for (f of c.plan.features; track $index) {<li dir="auto" style="display: flex; gap: var(--ui-space-2); overflow-wrap: anywhere"><svg class="disc" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path [attr.d]="check" /></svg>{{ f }}</li>}
      </ul>
    } @else {<span style="flex: 1"></span>}
    <div uiPricingAct class="act" [card]="c" [t]="t()" [busy]="busy()" [mine]="current().includes(c.plan.id)" [error]="error()" (bought)="bought.emit($event)"></div>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: var(--ui-space-6); box-sizing: border-box; min-inline-size: 0; padding: var(--_p); border-radius: var(--_r); background: var(--_bg); --_c: var(--_bg); --_cb: color-mix(in srgb, var(--ui-text) 7%, var(--_c)); --_ch: color-mix(in srgb, var(--ui-text) 12%, var(--_c)); --_cf: var(--ui-text); }
    :host(.hi) { --_c: var(--_hb); --_cb: var(--ui-accent); --_ch: var(--ui-accent-hover); --_cf: var(--ui-text-on-accent); background: var(--_hb); box-shadow: 0 0 0 1px color-mix(in srgb, var(--ui-accent) 28%, var(--ui-hairline)); }
    :host([data-lead]) { order: -1; }
    @container (width >= 520px) { :host([data-lead='5']) { order: 0; } }
    @container (width >= 700px) { :host([data-lead='7']) { order: 0; } :host(.wide) { grid-column: 1 / -1; display: grid; grid-template-columns: 200px minmax(0, 1fr) auto; align-items: center; } :host(.wide) .feats { display: grid; grid-template-columns: 1fr 1fr; } :host(.wide) .act { padding: 0; } :host(.sp.wide) { grid-template-columns: 210px minmax(0, 1fr) auto; gap: var(--ui-space-8); padding: calc(var(--_p) + 8px * (1 - var(--_t))); } }
    :host { --_pm: initial; --_dm: initial; --_dl: initial; --_fg: initial; }
    :host(.sp) { --_pm: var(--ui-space-5); --_dm: 0; --_dl: 18px; }
    :host(.sp.wide) { --_pm: 0; --_fg: 10px 28px; }
    p, .nm { margin: 0; }
    .nm { font: inherit; }
    .top > * { min-inline-size: 0; }
    .mu { color: var(--ui-text-muted); overflow-wrap: anywhere; }
    .feats { display: flex; flex-direction: column; }
    .head { display: grid; justify-items: start; gap: var(--ui-space-1); padding: var(--_q); border-radius: calc(var(--_r) - 6px); background: color-mix(in srgb, var(--ui-bg-surface) calc(var(--_t) * 100%), #0000); box-shadow: 0 0 0 calc(1px * var(--_t)) var(--ui-hairline), 0 1px calc(2px * var(--_t)) color-mix(in srgb, var(--ui-gray-1000) calc(5% * var(--_t)), #0000); }
    .pill { overflow-wrap: anywhere; padding: 2px 8px; border-radius: var(--ui-radius-full); background: var(--ui-bg-muted); color: var(--ui-text-muted); font-size: var(--ui-text-xs); line-height: 16px; font-weight: var(--ui-weight-medium); }
    :host(.sp) .pill { padding-inline: 7px; font-size: var(--ui-text-sm); }
    :host([data-tone]) .top > .pill, .tn { background: var(--_as); color: color-mix(in srgb, var(--_a) 80%, var(--ui-text)); }
    .dv { margin: 0 var(--_q); border-block-start: 1px solid var(--ui-hairline); mask-image: linear-gradient(90deg, #0000, #000 18%, #000 82%, #0000); }
    .disc { flex: none; box-sizing: border-box; inline-size: 18px; block-size: 18px; margin-block-start: 1px; padding: 3.5px; border: 1px solid #0000; border-radius: 50%; background: var(--ui-bg-muted); stroke: var(--ui-text); }
    :host([data-tone]) .disc { background: var(--_as); stroke: var(--_a); }
    @media (forced-colors: active) {
      :host { border: 1px solid CanvasText; }
      :host(.hi) { outline: 1px solid CanvasText; outline-offset: 2px; }
      .disc { border-color: CanvasText; }
      .dv { mask-image: none; }
    }
  `,
})
class UiPricingPlan {
  readonly card = input.required<Card>();
  readonly t = input.required<PricingLabels>();
  readonly busy = input<string | null>(null);
  readonly current = input<readonly string[]>([]);
  readonly level = input(3);
  readonly divider = input(false);
  /** '1', '5' or '7': first while the grid is one column (always, under 520px, under 700px). */
  readonly lead = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly bought = output<MouseEvent>();
  protected readonly check = CHECK;
  protected readonly note = computed(() => tint(toned(this.card().plan.noteTone)));
}

/** The comparison table, in a scroll area that takes focus when it overflows. */
@Component({
  selector: 'div[uiPricingTable]',
  host: { '[attr.data-more]': 'more() || null', '(scroll)': 'measure()', '[attr.tabindex]': 'over() ? 0 : null', '[attr.role]': 'over() ? "region" : null', '[attr.aria-labelledby]': 'over() ? named() : null' },
  template: `
    <table [attr.aria-labelledby]="over() ? null : named()" [style]="'--_n: ' + cards().length">
      <thead>
        <tr><th scope="col"><span class="ui-sr">{{ t().feature }}</span></th>@for (c of cards(); track $index) {<th scope="col" dir="auto" [class.hi]="c.hi">{{ c.title }}</th>}</tr>
      </thead>
      <tbody>
        @for (r of rows(); track $index) {
          <tr>
            <th scope="row" dir="auto">{{ r.label }}</th>
            @for (c of cards(); track $index) {
              @let v = r.values?.[c.plan.id];
              <td dir="auto" [attr.data-tone]="c.tone" [style]="c.vars">
                @if (v === true) {<svg class="disc" viewBox="0 0 16 16" aria-hidden="true"><path [attr.d]="check" /></svg><span class="ui-sr">{{ t().included }}</span>}
                @else if (v === false || v == null || v === '') {<span class="no" aria-hidden="true"></span><span class="ui-sr">{{ t().excluded }}</span>}
                @else { {{ v }} }
              </td>
            }
          </tr>
        }
      </tbody>
    </table>
  `,
  styles: `
    :host { display: block; position: relative; overflow-x: auto; border-radius: 4px; }
    :host([data-more]) { mask-image: linear-gradient(to left, #0000, #000 40px); }
    :host([data-more]:dir(rtl)) { mask-image: linear-gradient(to right, #0000, #000 40px); }
    :host(:focus-visible) { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    table { inline-size: 100%; min-inline-size: calc(160px + var(--_n) * 96px); border-collapse: collapse; }
    th, td { padding: 11px var(--ui-space-2); text-align: center; overflow-wrap: anywhere; }
    tbody > tr > * { box-shadow: inset 0 1px 0 var(--ui-hairline); }
    thead th { padding-block-start: 0; font-weight: var(--ui-weight-medium); }
    th:first-child { position: sticky; inset-inline-start: 0; z-index: 1; inline-size: 34%; padding-inline-start: 0; background: var(--ui-pricing-page, var(--ui-bg-canvas)); font-weight: var(--ui-weight-regular); text-align: start; }
    td { color: var(--ui-text-muted); font-variant-numeric: tabular-nums; }
    .disc { box-sizing: border-box; inline-size: 18px; block-size: 18px; padding: 3.5px; border: 1px solid #0000; border-radius: 50%; background: var(--ui-bg-muted); fill: none; stroke: var(--ui-text); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; vertical-align: middle; }
    [data-tone] .disc { background: var(--_as); stroke: var(--_a); }
    .no { display: inline-block; inline-size: 10px; block-size: 2px; vertical-align: middle; background: var(--ui-text-muted); opacity: .5; }
    @media (forced-colors: active) { .disc { border-color: CanvasText; } .no { background: CanvasText; opacity: 1; } }
  `,
})
class UiPricingTable {
  readonly cards = input.required<readonly Card[]>();
  readonly rows = input.required<readonly PricingRow[]>();
  readonly t = input.required<PricingLabels>();
  readonly named = input.required<string>();
  protected readonly check = CHECK;
  protected readonly over = signal(false);
  protected readonly more = signal(false);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  constructor() {
    const el = this.el;
    let ro: ResizeObserver | undefined;
    afterNextRender(() => {
      const win = el.ownerDocument.defaultView;
      if (!win?.ResizeObserver) return;
      ro = new win.ResizeObserver(() => this.measure());
      ro.observe(el);
      if (el.firstElementChild) ro.observe(el.firstElementChild);
    });
    inject(DestroyRef).onDestroy(() => ro?.disconnect());
  }

  protected measure() {
    const { scrollWidth: w, clientWidth: c, scrollLeft: x } = this.el;
    this.over.set(w > c + 1);
    this.more.set(Math.abs(x) + c < w - 1);
  }
}

@Component({
  selector: 'ui-pricing',
  imports: [NgTemplateOutlet, UiSegmentedControl, UiSegment, UiPricingPlan, UiPricingTable],
  host: { '[attr.data-billing]': 'billing()' },
  template: `
    <div style="container-type: inline-size">
      @if (switchable()) {
        <div style="display: flex; justify-content: center; margin-block-end: var(--ui-space-6)">
          <ui-segmented-control [attr.aria-label]="t().billing" [value]="billing()" (valueChange)="pick($event)">
            <button uiSegment value="month">{{ t().monthly }}</button>
            <button uiSegment value="year">{{ t().yearly }}@if (save(); as s) {<span class="sv">{{ s }}</span>}</button>
          </ui-segmented-control>
        </div>
      }
      @if (cards().length) {
        <ul class="grid" [attr.data-n]="n()" [attr.aria-label]="t().plans">
          @for (c of shown(); track c.plan) {
            <li uiPricingPlan [class.sp]="spacious()" [card]="c" [t]="t()" [busy]="busy()" [current]="mine()" [level]="level()" [divider]="divider()" [lead]="c.hi && highlightFirst() && stacked() == null ? lead() : null" [error]="error()?.plan === c.plan.id ? error()!.message : null" (bought)="buy($event, c)"></li>
          }
        </ul>
      } @else {
        <p class="mu" style="padding: var(--ui-space-8) 0; text-align: center">{{ t().empty }}</p>
      }
      @if (guarantee(); as g) {
        <div class="gu">
          <svg viewBox="0 0 24 24" aria-hidden="true" style="flex: none; box-sizing: border-box; inline-size: 48px; block-size: 48px; padding: 13px; border-radius: 13px; background: var(--ui-bg-surface); box-shadow: 0 0 0 1px var(--ui-hairline), var(--ui-shadow-sm); fill: none; stroke: var(--ui-accent); stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round"><path d="M12 3l7 3v5.5c0 4.2-2.9 7.9-7 9.5-4.1-1.6-7-5.3-7-9.5V6z" /><path d="M9 12l2 2 4-4.5" /></svg>
          <p class="mu" dir="auto" style="font-size: 15px; line-height: 24px"><strong style="color: var(--ui-text); font-weight: var(--ui-weight-medium)">{{ g.title }}</strong> {{ g.text }} @if (g.href && g.link) {<a [href]="g.href">{{ g.link }}</a>}</p>
        </div>
      }
      <ng-template #hd let-id="id" let-text="text">
        @switch (level()) {
          @case (2) {<h2 class="sh" [id]="id">{{ text }}</h2>}
          @case (4) {<h4 class="sh" [id]="id">{{ text }}</h4>}
          @case (5) {<h5 class="sh" [id]="id">{{ text }}</h5>}
          @case (6) {<h6 class="sh" [id]="id">{{ text }}</h6>}
          @default {<h3 class="sh" [id]="id">{{ text }}</h3>}
        }
      </ng-template>
      @if (rows().length && cards().length) {
        <section class="sec">
          <ng-container *ngTemplateOutlet="hd; context: { id: uid + 'c', text: t().compare }" />
          <div uiPricingTable [cards]="cards()" [rows]="rows()" [t]="t()" [named]="uid + 'c'"></div>
        </section>
      }
      @if (questions().length) {
        <section class="sec">
          <ng-container *ngTemplateOutlet="hd; context: { id: uid + 'f', text: t().faq }" />
          <div style="max-inline-size: 640px; margin-inline: auto">
            @for (f of questions(); track $index; let i = $index) {
              <details [attr.name]="uid + 'f'" [open]="i === 0">
                <summary dir="auto">{{ f.question }}<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6.25h8L8 10.75z" /></svg></summary>
                <p class="mu" dir="auto">{{ f.answer }}</p>
              </details>
            }
          </div>
        </section>
      }
      <p class="ui-sr" role="status">{{ said() }}</p>
    </div>
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_r: var(--ui-pricing-radius, calc(14px + 6px * var(--_t)));
      --_bg: var(--ui-pricing-card, color-mix(in srgb, var(--ui-tray-bg) calc(var(--_t) * 100%), light-dark(var(--ui-bg-subtle), color-mix(in srgb, var(--ui-bg-surface) 55%, var(--ui-bg-canvas)))));
      --_hb: var(--ui-pricing-highlight, color-mix(in srgb, var(--ui-tray-bg) calc(var(--_t) * 100%), light-dark(var(--ui-bg-surface), var(--ui-bg-subtle))));
      --_p: calc(20px - 14px * var(--_t));
      --_q: calc(14px * var(--_t));
      display: block; box-sizing: border-box; color: var(--ui-text); font: var(--ui-text-base) / 20px var(--ui-font-sans); interpolate-size: allow-keywords;
    }
    :host::before { content: 'x x x x x x x x' / ''; display: block; block-size: 0; overflow: hidden; font-size: 0; word-spacing: calc(1000px / 7); }
    p, .sh { margin: 0; }
    .mu { color: var(--ui-text-muted); overflow-wrap: anywhere; }
    .grid { display: grid; gap: var(--ui-space-2); max-inline-size: 440px; margin: 0 auto; padding: 0; list-style: none; }
    @container (width >= 520px) { .grid:is([data-n='2'], [data-n='4'], [data-n='6']) { grid-template-columns: repeat(2, minmax(0, 1fr)); max-inline-size: none; } .grid[data-n='m'] { grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); max-inline-size: none; } }
    @container (width >= 700px) { .grid:is([data-n='3'], [data-n='5'], [data-n='6']) { grid-template-columns: repeat(3, minmax(0, 1fr)); max-inline-size: none; } }
    @container (width >= 900px) { .grid[data-n='4'] { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
    .gu { display: flex; align-items: center; gap: var(--ui-space-5); box-sizing: border-box; max-inline-size: 720px; margin: var(--ui-space-12) auto 0; padding: var(--ui-space-5) var(--ui-space-6); border: 1px solid var(--ui-hairline); border-radius: calc(var(--_r) + 6px); background: var(--_bg); }
    a { border-radius: 2px; color: var(--ui-text); text-decoration: underline; text-decoration-color: color-mix(in srgb, currentColor 40%, #0000); text-underline-offset: 3px; }
    @media (hover: hover) { a:hover { text-decoration-color: currentColor; } }
    .sec { margin-block-start: var(--ui-space-12); }
    .sh { margin-block-end: var(--ui-space-6); font-size: var(--ui-text-2xl); line-height: 1.25; font-weight: var(--ui-weight-medium); letter-spacing: var(--ui-tracking-tight); text-align: center; }
    details { border-block-end: 1px solid var(--ui-hairline); }
    summary { display: flex; justify-content: space-between; align-items: center; gap: var(--ui-space-4); padding: 16px 0; border-radius: 4px; font-size: 15px; line-height: 22px; list-style: none; cursor: pointer; }
    summary::-webkit-details-marker { display: none; }
    summary svg { flex: none; inline-size: 16px; block-size: 16px; fill: var(--ui-icon); transition: rotate var(--ui-duration-3) var(--ui-ease-out); }
    [open] svg { rotate: 180deg; }
    details::details-content { block-size: 0; overflow: clip; transition: block-size var(--ui-duration-4) var(--ui-ease-out), content-visibility var(--ui-duration-4) allow-discrete; }
    [open]::details-content { block-size: auto; }
    details p { padding-block-end: 18px; }
    @container (width < 560px) { .gu { flex-direction: column; align-items: flex-start; } }
    .sv { margin-inline-start: 6px; color: var(--ui-accent); font-size: var(--ui-text-xs); font-weight: var(--ui-weight-medium); }
    @media (forced-colors: active) { .gu { border-color: CanvasText; } summary svg { fill: CanvasText; } .sv { color: inherit; } }
  `,
})
export class UiPricing {
  readonly plans = input.required<readonly PricingPlan[]>();
  /** Id of the plan to set apart: raised card, accent button, a badge, and "recommended" read after its name. */
  readonly highlight = input<string | null>(null);
  /** Monthly or yearly prices; the switch shows when plans have both. */
  readonly billing = model<PricingBilling>('year');
  /** With yearly billing, show the price per month (and the yearly total under it) or per year. */
  readonly yearlyAs = input<PricingBilling>('month');
  /** ISO 4217 code. An unknown one shows the number followed by the code. */
  readonly currency = input('USD');
  /** For the price format. Default: the app's LOCALE_ID; a malformed one falls back to English. */
  readonly locale = input<string | null>(null);
  /** Id of the plan whose checkout is opening: its button spins, and every button ignores clicks until it is null. */
  readonly busy = input<string | null>(null);
  /** Id or ids of the plans the visitor already has: their buttons are disabled and say so. */
  readonly current = input<string | readonly string[] | null>(null);
  /** A message under one plan's button, such as a checkout that could not open; read out when it appears. */
  readonly error = input<PricingError | null>(null);
  /** A fading hairline between the price and the features of each card (not on wide plans). */
  readonly divider = input(false, { transform: booleanAttribute });
  /** While the cards stack in one column, put the highlighted plan first, for sight, reading and Tab order alike. */
  readonly highlightFirst = input(false, { transform: booleanAttribute });
  /** Roomier cards: larger badges, more space above the price, and a wider, airier wide plan. */
  readonly spacious = input(false, { transform: booleanAttribute });
  readonly comparison = input<readonly PricingRow[]>([]);
  readonly guarantee = input<PricingGuarantee | null>(null);
  readonly faqs = input<readonly PricingFaq[]>([]);
  /** Every visible and spoken string, for translation. */
  readonly labels = input<Partial<PricingLabels>>({});
  /** Level of the plan names and section headings, 2 to 6: one below the heading that introduces the block. */
  readonly headingLevel = input(3);
  /** A plan's button or link was clicked: open your checkout. Fires once per double click or double tap. */
  readonly choose = output<PricingChoice>();

  protected readonly t = computed<PricingLabels>(() => {
    const l = this.labels();
    return { ...LABELS, ...Object.fromEntries(Object.entries(l && typeof l === 'object' ? l : {}).filter(([, v]) => v != null)) };
  });
  protected readonly level = computed(() => Math.min(6, Math.max(2, Math.round(Number(this.headingLevel())) || 3)));
  protected readonly rows = computed(() => items(this.comparison()));
  protected readonly questions = computed(() => items(this.faqs()));
  protected readonly uid = `ui-pricing-${nextId++}-`;
  protected readonly said = signal('');

  private readonly win = inject(DOCUMENT).defaultView;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly appLocale = inject(LOCALE_ID);
  private last = -Infinity;

  private readonly code = computed(() => String(this.currency() || 'USD').trim().toUpperCase());
  private readonly format = computed(() => pricingFormat(this.locale() || this.appLocale, this.code()));
  private readonly list = computed(() => (Array.isArray(this.plans()) ? this.plans().filter((p) => p && p.id != null && p.name != null) : []));

  /** Whole percent saved by paying yearly, per plan. */
  private readonly savings = computed(() =>
    this.list().map((p) => (!ok(p.once) && ok(p.monthly) && p.monthly > 0 && ok(p.yearly) ? Math.floor((1 - p.yearly / (p.monthly * 12)) * 100 + 1e-9) : 0)),
  );
  protected readonly switchable = computed(() => {
    const l = this.list().filter((p) => !ok(p.once));
    return l.some((p) => ok(p.monthly) && p.monthly > 0) && l.some((p) => ok(p.yearly) && p.yearly > 0);
  });
  protected readonly save = computed(() => {
    const s = this.savings().filter((v) => v > 0);
    return s.length ? this.t().save(Math.max(...s), new Set(s).size > 1) : '';
  });
  protected readonly mine = computed(() => {
    const c = this.current();
    return (Array.isArray(c) ? c : c == null ? [] : [c]).map(String);
  });
  protected readonly lead = computed(() => {
    const n = this.n();
    return n === 1 ? '1' : n === 3 || n === 5 ? '7' : '5';
  });
  /** Width of the plans' container in layout px; null until measured (and on the server). */
  private readonly width = signal<number | null>(null);
  /** Whether the plans stack in one column, as the container queries do; null until measured. */
  protected readonly stacked = computed(() => {
    const w = this.width();
    const l = this.lead();
    return w == null ? null : l === '1' || w < (l === '7' ? 700 : 520);
  });
  /** The cards in DOM order: the highlighted one first while they stack, if asked. */
  protected readonly shown = computed(() => {
    const c = this.cards();
    const i = this.highlightFirst() && this.stacked() ? c.findIndex((x) => x.hi) : -1;
    return i > 0 ? [c[i], ...c.slice(0, i), ...c.slice(i + 1)] : c;
  });
  protected readonly n = computed(() => {
    const n = this.list().filter((p) => !p.wide).length;
    return n > 6 ? 'm' : n;
  });

  protected readonly cards = computed<Card[]>(() => {
    const t = this.t();
    const f = this.format();
    const yearly = this.billing() === 'year' && this.switchable();
    return this.list().map((plan) => {
      const { monthly: m, yearly: y, once: o } = plan;
      let amount: number | null = null;
      let billing: PricingBilling | 'once' | null = null;
      let shown = 0;
      let per: PricingBilling | 'once' = 'month';
      let sub = '';
      if (ok(o)) [amount, billing, shown, per] = [o, 'once', o, 'once'];
      else if (yearly && ok(y)) {
        const perMonth = this.yearlyAs() === 'month';
        const saved = ok(m) ? m * 12 - y : 0;
        [amount, billing, shown, per] = [y, 'year', perMonth ? y / 12 : y, perMonth ? 'month' : 'year'];
        if (perMonth && y > 0) sub = t.billedYearly(f(y), saved > 0 ? f(saved) : null);
      } else if (ok(m)) {
        [amount, billing, shown] = [m, 'month', m];
        if (yearly && m > 0) sub = t.monthlyOnly;
      } else if (ok(y)) [amount, billing, shown, per] = [y, 'year', y, 'year'];
      const free = amount === 0;
      const price = amount == null ? t.custom : f(shown);
      const title = String(plan.name);
      const cta = String(plan.cta || (amount == null ? t.contact : free ? t.start : t.buy(title)));
      const hi = plan.id === this.highlight();
      const tone = toned(plan.tone) ?? (hi ? 'accent' : null);
      return {
        plan,
        hi,
        price,
        unit: amount == null ? '' : free ? t.forever : per === 'once' ? t.once : per === 'year' ? t.perYear : t.perMonth,
        spoken: amount == null ? '' : t.spoken(price, free ? 'free' : per),
        sub,
        billing: free ? null : billing,
        amount,
        cta,
        name: t.action(cta, title),
        title,
        label: hi ? `${title}, ${t.highlighted}` : null,
        tone,
        vars: tint(tone),
      };
    });
  });

  constructor() {
    const destroy = inject(DestroyRef);
    const injector = inject(Injector);
    let ro: ResizeObserver | undefined;
    afterRenderEffect(() => {
      const box = this.highlightFirst() && !ro ? this.host.firstElementChild : null;
      const RO = this.win?.ResizeObserver;
      if (!box || !RO) return;
      ro = new RO((es) => {
        const e = es?.[0];
        if (!e) return;
        const was = untracked(this.stacked);
        const a = box.ownerDocument.activeElement as HTMLElement | null;
        this.width.set(e.contentBoxSize?.[0]?.inlineSize ?? e.contentRect.width);
        // A card moved in the DOM loses focus; give it back.
        if (a && box.contains(a) && untracked(this.stacked) !== was) {
          afterNextRender(() => a.isConnected && !box.contains(a.ownerDocument.activeElement) && a.focus({ preventScroll: true }), { injector });
        }
      });
      ro.observe(box);
    });
    destroy.onDestroy(() => ro?.disconnect());
    let failed = '';
    effect(() => {
      const m = this.error()?.message ?? '';
      untracked(() => {
        if (m) this.said.set((failed = String(m)));
        else if (failed && this.said() === failed) this.said.set((failed = ''));
      });
    });
    let opening = '';
    effect(() => {
      const id = this.busy();
      const plan = id == null ? null : untracked(this.list).find((p) => p.id === id);
      untracked(() => {
        if (plan) this.said.set((opening = this.t().opening(String(plan.name))));
        else if (id == null && opening && this.said() === opening) this.said.set('');
      });
    });
    if (isDevMode()) {
      effect(() => {
        const ids = this.list().map((p) => p.id);
        const h = this.highlight();
        if (new Set(ids).size !== ids.length) console.warn('ui-pricing: plan ids must be unique.', this.host);
        if (h != null && !ids.includes(h)) console.warn(`ui-pricing: highlight "${h}" is not a plan id.`, this.host);
      });
    }
  }

  protected pick(v: PricingBilling | null) {
    if (v !== 'month' && v !== 'year') return;
    this.billing.set(v);
    this.said.set(this.t().switched(v));
  }

  protected buy(e: MouseEvent, c: Card) {
    if (c.plan.href && (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)) return;
    const now = this.win?.performance?.now() ?? e.timeStamp;
    if (this.busy() != null || e.detail > 1 || now - this.last < 500) {
      e.preventDefault();
      return;
    }
    this.last = now;
    this.choose.emit({ plan: c.plan, billing: c.billing, amount: c.amount, currency: this.code(), event: e });
  }
}
