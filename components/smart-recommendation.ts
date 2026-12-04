// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Smart Recommendation, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens, .ui-sr, .ui-icon and the ui-rise keyframes), which `npx ochreui init` adds once.
 *
 * <ui-smart-recommendation [options]="modes" (accept)="save($event.id)" (undo)="revert($event.id)" />
 * A suggestion card: what to do, why, and how sure the app is. The first option is the recommendation;
 * the others are one menu away. Accept commits the option shown and offers Undo. The header folds the reason.
 * For a reason with markup, add <ng-template uiRecommendationReason let-o>…</ng-template> inside.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-smart-recommendation-width   widest the card grows (default 440px; it shrinks with its container)
 *   --ui-smart-recommendation-radius  corners (default 10px; Classic a 16px card in a 22px tray)
 */
import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DOCUMENT,
  Directive,
  ElementRef,
  Injector,
  TemplateRef,
  afterNextRender,
  computed,
  contentChild,
  effect,
  inject,
  input,
  isDevMode,
  model,
  output,
  signal,
} from '@angular/core';

export type RecommendationSignal = 0 | 1 | 2 | 3;

export interface Recommendation {
  id: string;
  /** The option's name, in the menu, the Accept button and the status. */
  label: string;
  /** Why: one or two sentences. Use a `uiRecommendationReason` template for markup. */
  reason: string;
  /** How sure the app is, from 0 (no signal) to 3 (strong). */
  signal: RecommendationSignal;
}

/** Every visible and spoken string, for translation. */
export interface SmartRecommendationLabels {
  alternatives: string;
  accept: (label: string) => string;
  accepted: (label: string) => string;
  undo: string;
  /** The badge on the first option in the menu. */
  recommended: string;
  /** The header badge while another option is shown. */
  alternative: string;
  /** The words for signal 0, 1, 2 and 3. */
  signal: readonly [string, string, string, string];
}

const LABELS: SmartRecommendationLabels = {
  alternatives: 'Alternatives',
  accept: (l) => `Accept ${l}`,
  accepted: (l) => `${l} accepted`,
  undo: 'Undo',
  recommended: 'Recommended',
  alternative: 'Alternative',
  signal: ['No signal', 'Weak signal', 'Moderate signal', 'Strong signal'],
};

/** A reason with markup: `<ng-template uiRecommendationReason let-o>…</ng-template>`. */
@Directive({ selector: 'ng-template[uiRecommendationReason]' })
export class UiRecommendationReason {
  readonly template = inject<TemplateRef<{ $implicit: Recommendation }>>(TemplateRef);

  static ngTemplateContextGuard(_dir: UiRecommendationReason, ctx: unknown): ctx is { $implicit: Recommendation } {
    return true;
  }
}

const ICON = 'flex: none; inline-size: var(--ui-icon-md); block-size: var(--ui-icon-md)';
const BTN =
  'position: relative; display: inline-flex; align-items: center; gap: var(--ui-space-1-5); box-sizing: border-box; block-size: var(--_bh); margin: 0; padding: 0 calc(9px + 2px * var(--_t) + var(--_bt, 0px)); border: 1px solid var(--_bc, transparent); border-radius: calc(var(--ui-radius-sm) + 4px * var(--_t)); background: var(--_g, none) var(--_bg); box-shadow: var(--_sh); color: var(--_fg, var(--ui-text)); font: inherit; font-weight: calc(500 - 100 * var(--_t)); white-space: nowrap; cursor: pointer; -webkit-tap-highlight-color: transparent; --_d: calc((140ms + 20ms * var(--_t)) * var(--_ms)) var(--ui-ease-out); transition: background-color var(--_d), box-shadow var(--_d), transform calc(160ms * var(--_ms)) var(--ui-ease-out);';
const SEC =
  BTN +
  ' flex: none; --_bg: color-mix(in srgb, var(--_tb, light-dark(var(--ui-bg-surface), color-mix(in srgb, var(--ui-text) 5%, var(--ui-bg-surface)))) calc(100% * var(--_t)), var(--ui-bg-surface)); --_sh: 0 0 0 calc(.5px + .5px * var(--_t)) color-mix(in srgb, var(--ui-border) calc(100% * var(--_t)), var(--_e)), 0 var(--_y) var(--_y) calc(-1 * var(--_y)) var(--_s), 0 1px var(--_bl, 2px) var(--_s)';
const BADGE = 'flex: none; font-weight: var(--ui-weight-medium); white-space: nowrap';

const S = {
  card: 'box-sizing: border-box; padding: calc(6px * var(--_t)) calc(8px * var(--_t)) calc(8px * var(--_t)); border: calc(1px * var(--_t)) solid color-mix(in srgb, var(--ui-border) calc(100% * var(--_t)), transparent); border-radius: var(--_r); background: var(--ui-bg-surface); box-shadow: 0 calc(1px * var(--_t)) calc(2px * var(--_t)) var(--_s)',
  head: 'display: flex; align-items: center; gap: calc(var(--ui-space-2) + 2px * var(--_t)); box-sizing: border-box; inline-size: 100%; block-size: var(--_hh); margin: 0; padding: 0 calc(12px - 2px * var(--_t)) 0 calc(16px - 6px * var(--_t)); border: 0; border-radius: calc(var(--_r) - 4px * var(--_t)) calc(var(--_r) - 4px * var(--_t)) calc(12px * var(--_t)) calc(12px * var(--_t)); background: var(--_hb, transparent); color: var(--ui-text); font: inherit; font-size: calc(var(--ui-text-base) + 2px * var(--_t)); font-weight: var(--ui-weight-medium); text-align: start; cursor: pointer; -webkit-tap-highlight-color: transparent; transition: background-color calc(140ms * var(--_ms)) var(--ui-ease-out)',
  spark: `${ICON}; fill: var(--ui-hue-blue)`,
  box: `${ICON}; color: light-dark(color-mix(in oklab, color-mix(in srgb, var(--ui-hue-blue), var(--ui-hue-cyan)) 75%, var(--ui-bg-surface)), var(--ui-hue-blue))`,
  title: 'flex: 0 1 auto; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap',
  alt: `${BADGE}; padding: calc(1px * var(--_t)) calc(6px + 2px * var(--_t)); border-radius: calc(5px + 99px * var(--_t)); background: var(--ui-purple-soft); color: var(--_pu); font-size: calc(var(--ui-text-sm) - .5px * var(--_t)); line-height: calc(20px - 1.43px * var(--_t)); --ui-rise-distance: 2px`,
  chev: 'display: grid; place-items: center; flex: none; inline-size: calc(20px - 4px * var(--_t)); block-size: calc(20px - 4px * var(--_t)); margin-inline-start: auto; color: var(--_cc, var(--_ic)); transition: color calc(140ms * var(--_ms)), rotate calc(280ms * var(--_ms)) var(--ui-ease-out)',
  chevIcon: `${ICON}; stroke-width: 1.25px`,
  body: 'display: grid; transition: grid-template-rows calc(340ms * var(--_ms)) var(--ui-ease-out), visibility 0s',
  clip: 'min-block-size: 0; overflow: hidden',
  reason: 'margin: 0; padding: 0 calc(16px - 6px * var(--_t)) calc(14px - 6px * var(--_t)); color: color-mix(in srgb, var(--ui-text-muted) calc(100% - 45% * var(--_t)), var(--ui-text)); font-size: calc(var(--ui-text-base) + 1px * var(--_t)); line-height: calc(20px + 1px * var(--_t)); overflow-wrap: anywhere; --ui-rise-distance: 2px',
  foot: 'display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2) var(--ui-space-3); box-sizing: border-box; min-block-size: calc(50px * var(--_t)); padding-block: calc(10px - 2px * var(--_t)); padding-inline: var(--ui-space-4) calc(10px - 2px * var(--_t)); border-block-start: calc(1px * var(--_f)) solid var(--ui-border)',
  sig: 'display: inline-flex; align-items: center; gap: var(--ui-space-2); min-inline-size: 0; color: var(--ui-text-muted); font-size: calc(var(--ui-text-sm) + 1px * var(--_t)); line-height: calc(16px + 2.57px * var(--_t)); white-space: nowrap',
  bars: 'display: inline-flex; flex: none; direction: ltr; align-items: flex-end; gap: 2px; block-size: calc(11px + 1px * var(--_t))',
  acts: 'display: flex; flex: 0 1 auto; align-items: center; gap: calc(var(--ui-space-2) - 2px * var(--_t)); min-inline-size: 0; margin-inline-start: auto',
  anchor: 'position: relative; display: flex; flex: none',
  sec: SEC,
  secIcon: `${SEC}; padding-inline-start: calc(7px + 4px * var(--_t) + var(--_bt, 0px))`,
  icon: `${ICON}; color: var(--_ic); stroke-width: 1.25px`,
  pri:
    BTN +
    ' flex: 0 1 auto; min-inline-size: 0; --_fg: var(--ui-text-on-neutral); --_bg: color-mix(in srgb, var(--ui-bg-neutral-solid) calc(var(--_a, 100%) + (100% - var(--_a, 100%)) * var(--_t)), var(--ui-bg-surface)); --_g: linear-gradient(color-mix(in srgb, var(--ui-gray-0) calc(var(--_hi, 12%) * var(--_t)), transparent), color-mix(in srgb, var(--ui-gray-1000) calc(5% * var(--_t)), transparent)); --_sh: 0 0 0 calc(1px * var(--_t)) var(--ui-gray-1000), 0 calc(2px * var(--_t)) calc(4px * var(--_t)) color-mix(in srgb, var(--ui-gray-1000) calc(16% * var(--_t)), transparent), inset 0 calc(1px * var(--_t)) color-mix(in srgb, var(--ui-gray-0) calc(14% * var(--_t)), transparent)',
  cut: 'min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap',
  ok: 'display: inline-flex; align-items: center; gap: var(--ui-space-1-5); box-sizing: border-box; min-inline-size: 0; block-size: calc(28px - 9.43px * var(--_t)); padding: 0 calc(10px - 6px * var(--_t)) 0 calc(8px - 8px * var(--_t)); border-radius: var(--ui-radius-sm); background: color-mix(in srgb, var(--ui-success-soft) calc(100% * var(--_f)), transparent); color: var(--_ok); font-weight: var(--ui-weight-medium); white-space: nowrap; --ui-rise-distance: 2px',
  okIcon: 'flex: none; inline-size: calc(16px - 2px * var(--_t)); block-size: calc(16px - 2px * var(--_t))',
  menu: 'position: absolute; z-index: var(--ui-z-popover); display: flex; flex-direction: column; gap: 2px; box-sizing: border-box; inline-size: calc(248px + 12px * var(--_t)); padding: var(--ui-space-1); border-radius: calc(10px + 2px * var(--_t)); background: color-mix(in srgb, var(--ui-bg-overlay) calc(100% * var(--_t)), var(--ui-bg-surface)); box-shadow: 0 0 0 calc(.5px + .5px * var(--_t)) color-mix(in srgb, var(--ui-border) calc(100% * var(--_t)), var(--_e)), 0 12px calc(28px + 2px * var(--_t)) calc(-10px + 2px * var(--_t)) var(--_md), 0 1px 2px color-mix(in srgb, var(--_s) calc(100% * var(--_f)), transparent)',
  item: 'display: flex; align-items: center; gap: 10px; box-sizing: border-box; inline-size: 100%; block-size: var(--_ih); margin: 0; padding: 0 10px 0 calc(8px + 2px * var(--_t)); border: 0; border-radius: calc(var(--ui-radius-sm) + 2px * var(--_t)); background: var(--_ib, transparent); box-shadow: var(--_ik, none); color: var(--ui-text); font: inherit; text-align: start; cursor: pointer; -webkit-tap-highlight-color: transparent; transition: background-color calc(90ms * var(--_f) * var(--_ms))',
  lab: 'display: flex; flex: 1; align-items: center; gap: var(--ui-space-2); min-inline-size: 0',
  rec: `${BADGE}; padding: 0 calc(5px + 1px * var(--_t)); border-radius: calc(5px + 99px * var(--_t)); background: var(--_rb); color: var(--_rc); font-size: calc(var(--ui-text-xs) - .5px * var(--_t)); line-height: calc(18px - 2px * var(--_t))`,
} as const;

let nextId = 0;

@Component({
  selector: 'ui-smart-recommendation',
  imports: [NgTemplateOutlet],
  host: {
    role: 'region',
    '[attr.aria-label]': 'title()',
    '[attr.title]': 'null',
    '[attr.data-accepted]': 'accepted() || null',
    '(document:pointerdown)': 'outside($event)',
    style:
      '--_t: var(--ui-look-tray, 0); --_f: calc(1 - var(--_t)); --_y: calc(1px * var(--_f)); --_ms: var(--ui-motion-scale); --_s: color-mix(in srgb, var(--ui-gray-1000) 6%, transparent); --_e: color-mix(in srgb, var(--ui-bg-muted) 88%, var(--ui-bg-surface)); --_r: var(--ui-smart-recommendation-radius, calc(10px + 6px * var(--_t))); --_hh: calc(44px - 4px * var(--_t)); --_bh: calc(28px + 4px * var(--_t)); --_ih: calc(32px + 2px * var(--_t)); --_ok: light-dark(oklch(from var(--ui-hue-green) calc(l - .14) c h), var(--ui-hue-green)); --_g3: light-dark(oklch(from var(--ui-hue-green) calc(l - .08) c h), oklch(from var(--ui-hue-green) calc(l - .1) c h)); --_pu: light-dark(oklch(from var(--ui-hue-purple) calc(l - .01) c h), var(--ui-hue-purple)); --_bl2: light-dark(oklch(from var(--ui-hue-blue) calc(l - .08) c h), oklch(from var(--ui-hue-blue) calc(l + .08) c h)); --_rb: light-dark(color-mix(in srgb, var(--ui-hue-blue) 10%, transparent), color-mix(in srgb, var(--ui-hue-blue) 20%, transparent)); --_rc: var(--_bl2); --_hw: light-dark(color-mix(in srgb, var(--ui-text) 3.5%, transparent), color-mix(in srgb, var(--ui-text) 6%, transparent)); --_hc: light-dark(color-mix(in srgb, var(--ui-text) 4%, transparent), color-mix(in srgb, var(--ui-text) 9%, transparent)); --_iw: light-dark(color-mix(in srgb, var(--ui-text) 4%, transparent), color-mix(in srgb, var(--ui-text) 7%, transparent)); --_ct: light-dark(color-mix(in srgb, var(--ui-hue-blue) 6%, transparent), color-mix(in srgb, var(--ui-hue-blue) 14%, transparent)); --_md: light-dark(color-mix(in srgb, var(--ui-gray-1000) 18%, transparent), color-mix(in srgb, var(--ui-gray-1000) 60%, transparent)); --_ic: light-dark(var(--ui-gray-500), color-mix(in srgb, var(--ui-gray-500), var(--ui-gray-600))); position: relative; display: block; box-sizing: border-box; inline-size: min(var(--ui-smart-recommendation-width, 440px), 100%); min-inline-size: 0; padding: calc(6px * var(--_t)); border-radius: calc(var(--_r) + 6px * var(--_t)); background: color-mix(in srgb, var(--ui-tray-bg) calc(100% * var(--_t)), var(--ui-bg-surface)); box-shadow: 0 0 0 calc(.5px * var(--_f)) var(--_e), 0 var(--_y) var(--_y) calc(-1 * var(--_y)) var(--_s), 0 var(--_y) calc(2 * var(--_y)) var(--_s); color: var(--ui-text); font: var(--ui-text-base) / calc(20px - 1.43px * var(--_t)) var(--ui-font-sans)',
  },
  template: `
    @if (shown(); as o) {
      <div [style]="s.card">
        <button type="button" class="head" [attr.aria-expanded]="open()" [attr.aria-controls]="uid + '-b'" [style]="s.head" (click)="open.set(!open())">
          <svg class="fl" viewBox="0 0 16 16" aria-hidden="true" [style]="s.spark"><path d="M6.4.7c.55 3.3 2.25 5 5.6 5.6-3.35.55-5.05 2.25-5.6 5.6C5.85 8.55 4.15 6.85.8 6.3 4.15 5.7 5.85 4 6.4.7zM12.2 9.3c.25 1.35.95 2.05 2.3 2.3-1.35.25-2.05.95-2.3 2.3-.25-1.35-.95-2.05-2.3-2.3 1.35-.25 2.05-.95 2.3-2.3z" /></svg>
          <svg class="cl ui-icon" viewBox="0 0 16 16" aria-hidden="true" [style]="s.box"><path d="M8.5 3H4.5A1.5 1.5 0 0 0 3 4.5v7A1.5 1.5 0 0 0 4.5 13h7a1.5 1.5 0 0 0 1.5-1.5V7.5M12.5 1.5v4M10.5 3.5h4" /></svg>
          <span dir="auto" [title]="title()" [style]="s.title">{{ title() }}</span>
          @if (isAlt()) {
            <span class="badge" [style]="s.alt" [style.animation]="live() ? 'ui-rise calc(300ms * var(--_f) * var(--_ms)) var(--ui-ease-out)' : null">{{ l().alternative }}</span>
          }
          <span class="chev" aria-hidden="true" [style]="s.chev" [style.rotate]="open() ? '0deg' : 'calc(90deg * var(--_dir))'">
            <svg class="ui-icon" viewBox="0 0 16 16" [style]="s.chevIcon"><path d="M4.5 6.5L8 10l3.5-3.5" /></svg>
          </span>
        </button>
        <div class="body" [id]="uid + '-b'" [inert]="!open()" [attr.data-closed]="open() ? null : ''" [style]="s.body" [style.grid-template-rows]="open() ? '1fr' : '0fr'">
          <div [style]="s.clip">
            @for (k of [o]; track k.id) {
              <p class="reason" dir="auto" [style]="s.reason" [style.animation]="live() ? 'ui-rise calc(360ms * var(--_ms)) var(--ui-ease-out)' : null">
                @if (reasonTpl(); as r) {
                  <ng-container *ngTemplateOutlet="r.template; context: { $implicit: k }" />
                } @else {
                  {{ k.reason }}
                }
              </p>
            }
          </div>
        </div>
      </div>
      <footer [style]="s.foot">
        <span dir="auto" [title]="words(o.signal)" [style]="s.sig">
          <ng-container *ngTemplateOutlet="bars; context: { $implicit: o.signal, menu: false }" />
          {{ words(o.signal) }}
        </span>
        <div class="acts" [style]="s.acts">
          @if (accepted()) {
            <span class="ok" dir="auto" [title]="l().accepted(o.label)" [style]="s.ok" [style.animation]="live() ? 'ui-rise calc(300ms * var(--_ms)) var(--ui-ease-out)' : null">
              <svg class="ui-icon" viewBox="0 0 16 16" aria-hidden="true" [style]="s.okIcon"><path d="M3.5 8.5l3 3 6-7" /></svg>
              <span [style]="s.cut">{{ l().accepted(o.label) }}</span>
            </span>
            <button type="button" class="btn sec undo" [style]="s.secIcon" (click)="revert(o)">
              <svg class="fl ui-icon" viewBox="0 0 16 16" aria-hidden="true" [style]="s.icon"><path d="M6 3.5L3 6.5l3 3M3.5 6.5h6a3.5 3.5 0 0 1 0 7H8" /></svg>
              {{ l().undo }}
            </button>
          } @else {
            @if (options().length > 1) {
              <div class="anchor" [style]="s.anchor" (keydown)="onKey($event)">
                <button type="button" class="btn sec trigger" [id]="uid + '-t'" aria-haspopup="menu" [attr.aria-expanded]="menuOpen()" [style]="s.secIcon" (click)="toggleMenu()">
                  <svg class="fl ui-icon" viewBox="0 0 16 16" aria-hidden="true" [style]="s.icon"><path d="M5 13V3M2.5 5.5L5 3l2.5 2.5M11 3v10M8.5 10.5L11 13l2.5-2.5" /></svg>
                  {{ l().alternatives }}
                </button>
                @if (menuOpen()) {
                  <div class="menu" role="menu" [attr.aria-labelledby]="uid + '-t'" [attr.data-below]="below() || null" [style]="s.menu" [style.inset-inline-end.px]="shift()" (focusout)="leave($event)">
                    @for (m of options(); track m.id; let i = $index) {
                      <button type="button" class="item" role="menuitemradio" [attr.aria-checked]="m.id === o.id" [tabindex]="m.id === o.id ? 0 : -1" [style]="s.item" (click)="pick(m)">
                        <span [style]="s.lab">
                          <span dir="auto" [title]="m.label" [style]="s.cut">{{ m.label }}</span>
                          @if (i === 0) {
                            <span class="badge" [style]="s.rec">{{ l().recommended }}</span>
                          }
                        </span>
                        <ng-container *ngTemplateOutlet="bars; context: { $implicit: m.signal, menu: true }" />
                      </button>
                    }
                  </div>
                }
              </div>
            }
            <button type="button" class="btn pri" [title]="l().accept(o.label)" [style]="s.pri" (click)="commit(o)">
              <span [style]="s.cut">{{ l().accept(o.label) }}</span>
            </button>
          }
        </div>
      </footer>
      <span class="ui-sr" aria-live="polite">{{ said() }}</span>
    }

    <ng-template #bars let-level let-menu="menu">
      <span class="bars" [attr.data-level]="level" [attr.role]="menu ? 'img' : null" [attr.aria-label]="menu ? words(level) : null" [attr.aria-hidden]="menu ? null : 'true'" [title]="menu ? words(level) : ''" [style]="s.bars">
        @for (h of heights; track $index) {
          <span class="bar" [attr.data-on]="$index < (level || 1) ? '' : null" [style.block-size]="h"></span>
        }
      </span>
    </ng-template>
  `,
  styles: `
    :host { --_dir: -1; }
    :host(:dir(rtl)) { --_dir: 1; }
    .cl { display: none; }
    @container style(--ui-look-tray: 1) {
      .cl { display: block; }
      .fl { display: none; }
    }
    .body[data-closed] { visibility: hidden; transition-delay: 0s, calc(340ms * var(--_ms)); }
    .reason ::ng-deep :is(strong, b) { color: var(--ui-text); font-weight: var(--ui-weight-medium); }
    .bar { inline-size: 3px; border-radius: 1px; background: light-dark(var(--ui-border), var(--ui-border-strong)); transition: background-color calc(260ms * var(--_ms)); }
    .menu .bar[data-on] { background: var(--_on); }
    .bars { --_on: var(--ui-text-disabled); }
    [data-level='1'] { --_on: var(--ui-hue-amber); }
    [data-level='2'] { --_on: color-mix(in oklch, var(--ui-hue-amber) 70%, var(--ui-hue-green)); }
    [data-level='3'] { --_on: var(--_g3); }
    .menu { inset-block-end: calc(100% + 6px + 2px * var(--_t)); transform-origin: 50% 100%; --_my: 4px; animation: menu-in calc(180ms * var(--_ms)) var(--ui-ease-out); }
    .menu[data-below] { inset-block: calc(100% + 6px + 2px * var(--_t)) auto; transform-origin: 50% 0; --_my: -4px; }
    @keyframes menu-in { from { opacity: 0; transform: translateY(var(--_my)) scale(.98); } }
    .item[aria-checked='true'] { --_ib: var(--_ct); --_ik: inset 0 0 0 calc(.5px * var(--_f)) color-mix(in srgb, var(--ui-hue-blue) 55%, transparent); }
    @media (hover: hover) {
      .head:hover { --_hb: var(--_hw); --_cc: var(--ui-icon); }
      @container style(--ui-look-tray: 1) { .head:hover { --_hb: var(--_hc); --_cc: var(--_ic); } }
      .item:hover:not([aria-checked='true']) { --_ib: var(--_iw); }
      .pri:hover { --_a: 88%; --_hi: 20%; }
      .sec:hover { --_bl: 3px; --_tb: light-dark(color-mix(in srgb, var(--ui-text) 4%, var(--ui-bg-surface)), color-mix(in srgb, var(--ui-text) 10%, var(--ui-bg-surface))); }
    }
    @media (pointer: fine) {
      .btn:active { transform: scale(calc(.97 + .01 * var(--_t))); }
    }
    :is(.head, .item):focus-visible { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset-inset); }
    .btn:focus-visible { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    @media (pointer: coarse) {
      * { --_hh: calc(48px - 8px * var(--_t)); --_bh: calc(36px - 4px * var(--_t)); --_ih: calc(40px - 6px * var(--_t)); --_bt: calc(4px * var(--_f)); }
      .btn::after { content: ''; position: absolute; inset: calc(-6px * var(--_t)); }
    }
    @media (forced-colors: active) {
      :host { outline: calc(1px * var(--_f)) solid CanvasText; }
      .btn { --_bc: ButtonText; }
      .ok, .menu, .badge { outline: 1px solid CanvasText; }
      .bar { forced-color-adjust: none; background: GrayText; }
      .bars .bar[data-on] { background: CanvasText; }
      .bars[data-level='0'] .bar { background: GrayText; }
      .item[aria-checked='true'] { outline: 1px solid Highlight; outline-offset: -1px; }
    }
  `,
})
export class UiSmartRecommendation {
  /** The first is the recommendation, the rest are alternatives. */
  readonly options = input.required<readonly Recommendation[]>();
  /** The card heading, and the name of its region. */
  readonly title = input('Smart recommendation');
  /** Every visible and spoken string. */
  readonly labels = input<Partial<SmartRecommendationLabels>>({});
  /** Whether the reason shows. The header folds and unfolds it. */
  readonly open = model(true);
  /** The id of the option shown. Unset, or an id not in `options`, shows the first. */
  readonly selected = model<string | undefined>(undefined);
  /** True while the shown option is accepted: the status and Undo replace the buttons. */
  readonly accepted = model(false);
  /** The option, when Accept is pressed. */
  readonly accept = output<Recommendation>();
  /** The option, when its accept is undone. */
  readonly undo = output<Recommendation>();

  protected readonly s = S;
  protected readonly heights = [0, 3, 6].map((n) => `calc(${5 + n}px + 1px * var(--_t))`);
  protected readonly uid = `ui-smart-recommendation-${nextId++}`;
  protected readonly l = computed(() => ({ ...LABELS, ...this.labels() }));
  protected readonly reasonTpl = contentChild(UiRecommendationReason);
  protected readonly shown = computed(() => {
    const list = this.options();
    return list.find((o) => o.id === this.selected()) ?? list[0];
  });
  protected readonly isAlt = computed(() => this.shown() !== this.options()[0]);
  protected readonly menuOpen = signal(false);
  protected readonly shift = signal(0);
  protected readonly below = signal(false);
  protected readonly live = signal(false);
  protected readonly said = signal('');

  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly doc = inject(DOCUMENT);
  private readonly injector = inject(Injector);

  constructor() {
    if (isDevMode()) {
      effect(() => {
        const list = this.options();
        if (!list.length) console.warn('ui-smart-recommendation: pass at least one option; the card renders nothing without one.', this.el);
        if (new Set(list.map((o) => o.id)).size !== list.length) console.warn('ui-smart-recommendation: every option needs its own id.', this.el);
        if (!this.title().trim()) console.warn('ui-smart-recommendation: give it a title; it names the region and the header button.', this.el);
      });
    }
  }

  protected words(level: number) {
    return this.l().signal[Math.max(0, Math.min(3, level))];
  }

  protected toggleMenu(at: 'checked' | 'first' | 'last' = 'checked') {
    if (this.menuOpen()) return this.closeMenu(true);
    this.shift.set(0);
    this.below.set(false);
    this.menuOpen.set(true);
    afterNextRender(
      () => {
        const menu = this.menu();
        if (!menu) return;
        const trigger = menu.parentElement!;
        const foot = this.el.querySelector('footer')!;
        const view = this.doc.defaultView!;
        const rtl = view.getComputedStyle(this.el).direction === 'rtl';
        const t = trigger.getBoundingClientRect();
        if (rtl ? t.left + menu.offsetWidth > this.doc.documentElement.clientWidth : t.right - menu.offsetWidth < 0) {
          const f = foot.getBoundingClientRect();
          const cs = view.getComputedStyle(foot);
          this.shift.set(-Math.round(rtl ? t.left - f.left - parseFloat(cs.paddingLeft) : f.right - parseFloat(cs.paddingRight) - t.right));
        }
        if (t.top - menu.offsetHeight - 8 < 0) this.below.set(true);
        const items = this.items();
        const i = at === 'first' ? 0 : at === 'last' ? items.length - 1 : items.findIndex((b) => b.tabIndex === 0);
        items[Math.max(0, i)]?.focus();
      },
      { injector: this.injector },
    );
  }

  protected onKey(e: KeyboardEvent) {
    const items = this.items();
    const i = items.indexOf(this.doc.activeElement as HTMLElement);
    if (e.key === 'Escape' && this.menuOpen()) {
      e.preventDefault();
      this.closeMenu(true);
    } else if (e.key === 'Tab') {
      this.menuOpen.set(false);
    } else if (i < 0 && !this.menuOpen() && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      this.toggleMenu(e.key === 'ArrowDown' ? 'first' : 'last');
    } else if (i >= 0) {
      const n = items.length;
      const next = { ArrowDown: i + 1, ArrowUp: i - 1 + n, Home: 0, End: n - 1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      items[next % n].focus();
    }
  }

  protected leave(e: FocusEvent) {
    const to = e.relatedTarget as Node | null;
    if (to && !this.menu()?.parentElement?.contains(to)) this.menuOpen.set(false);
  }

  protected outside(e: Event) {
    if (this.menuOpen() && !this.menu()?.parentElement?.contains(e.target as Node)) this.menuOpen.set(false);
  }

  protected pick(o: Recommendation) {
    if (o !== this.shown()) {
      this.live.set(true);
      this.selected.set(o.id);
    }
    this.closeMenu(true);
  }

  protected commit(o: Recommendation) {
    this.live.set(true);
    this.accepted.set(true);
    this.said.set(this.l().accepted(o.label));
    this.accept.emit(o);
    this.focusLater('.undo');
  }

  protected revert(o: Recommendation) {
    this.accepted.set(false);
    this.said.set('');
    this.undo.emit(o);
    this.focusLater('.pri');
  }

  private closeMenu(refocus: boolean) {
    this.menuOpen.set(false);
    if (refocus) this.el.querySelector<HTMLElement>('.trigger')?.focus();
  }

  private focusLater(sel: string) {
    afterNextRender(() => this.el.querySelector<HTMLElement>(sel)?.focus(), { injector: this.injector });
  }

  private menu() {
    return this.el.querySelector<HTMLElement>('.menu');
  }

  private items() {
    return [...this.el.querySelectorAll<HTMLElement>('.item')];
  }
}
