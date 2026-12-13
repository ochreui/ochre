// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * OTP Input, from Ochre (https://ochreui.dev).
 * Needs ochre.css (the --ui-* tokens and shared keyframes), which `npx ochreui init` adds once.
 *
 * <ui-otp-input separator [status]="status()" [resendIn]="30" (completed)="verify($event)" (resend)="send()">
 *   <input uiOtp [formField]="form.code" />
 * </ui-otp-input>
 * One real <input> holds the code, so autofill, paste, password managers and Angular forms work; the boxes only draw it.
 * `completed` fires when the last box fills; your app then sets `status` to `verifying`, `error` or `success`.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-otp-input-box          widest box (default 40px; Classic 48px); boxes shrink to fit
 *   --ui-otp-input-radius       corners (default a fifth of the box width)
 *   --ui-otp-input-ring         focus ring and caret (default: the focus colour)
 *   --ui-text-field-edge        resting edge, shared with Text Field
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  Directive,
  ElementRef,
  Injector,
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  computed,
  contentChild,
  effect,
  inject,
  input,
  linkedSignal,
  numberAttribute,
  output,
  signal,
  untracked,
} from '@angular/core';
import { FORM_FIELD } from '@angular/forms/signals';

export type OtpStatus = 'idle' | 'verifying' | 'error' | 'success';
export type OtpMode = 'numeric' | 'alphanumeric';
export type OtpAlign = 'start' | 'center';

export interface OtpInputLabels {
  name: string;
  digits: (n: number) => string;
  characters: (n: number) => string;
  verifying: string;
  verified: string;
  error: string;
  noCode: string;
  resendIn: string;
  resend: string;
  canResend: string;
  resent: string;
}

const LABELS: OtpInputLabels = {
  name: 'Verification code',
  digits: (n) => `${n} digits`,
  characters: (n) => `${n} characters`,
  verifying: 'Verifying code',
  verified: 'Verified',
  error: "That code didn't work. Try again.",
  noCode: "Didn't get a code?",
  resendIn: 'Resend in',
  resend: 'Resend code',
  canResend: 'You can resend the code now',
  resent: 'A new code is on its way',
};

let nextId = 0;

const ascii = (s: string) => s.replace(/[\uff01-\uff5e]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));

/** Put it on the `<input>` inside a `<ui-otp-input>`. It owns the editing: one character per box, paste, autofill and arrows. */
@Directive({
  selector: 'input[uiOtp]',
  host: {
    type: 'text',
    autocomplete: 'one-time-code',
    autocorrect: 'off',
    spellcheck: 'false',
    enterkeyhint: 'done',
    dir: 'ltr',
    style:
      'position: absolute; inset: 0; z-index: 1; box-sizing: border-box; inline-size: 100%; block-size: 100%; margin: 0; padding: 0; ' +
      'border: 0; outline: 0; background: none; color: transparent; caret-color: transparent; font-size: 16px; letter-spacing: -1em; ' +
      'cursor: text; appearance: none; forced-color-adjust: none',
    '[id]': 'id()',
    '[attr.inputmode]': 'field.mode() === "numeric" ? "numeric" : "text"',
    '[attr.pattern]': 'field.mode() === "numeric" ? "[0-9]*" : null',
    '[attr.autocapitalize]': 'field.mode() === "numeric" ? "off" : "characters"',
    '[attr.aria-label]': 'name()',
    '[attr.aria-invalid]': 'field.showError() || null',
    '[attr.aria-describedby]': 'describedBy()',
    '(beforeinput)': 'edit($event)',
    '(input)': 'typed($event)',
    '(compositionend)': 'typed()',
    '(keydown)': 'key($event)',
    '(focus)': 'go(value().length)',
  },
})
export class UiOtp {
  readonly id = input(`ui-otp-input-${nextId++}`);
  /** Your own name for the field. Without it, the label (or "Verification code") and the length: "Backup code, 8 characters". */
  readonly ariaLabel = input<string>(undefined, { alias: 'aria-label' });
  /** Your own descriptions, kept alongside the field's. Set it as `aria-describedby="…"`, not `[attr.aria-describedby]`. */
  readonly ariaDescribedby = input<string>(undefined, { alias: 'aria-describedby' });

  readonly el = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  protected readonly field = inject(UiOtpInput);
  private readonly destroy = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private initial: unknown;
  readonly value = signal('');
  readonly disabled = signal(false);
  private readonly at = signal(0);
  /** The active box: never past the first empty one. */
  readonly pos = computed(() => Math.min(this.at(), this.value().length, this.field.length() - 1));
  private readonly labelled = this.el.hasAttribute('aria-labelledby');
  private native?: PropertyDescriptor;
  private own = false;

  protected readonly name = computed(() => {
    if (this.ariaLabel()) return this.ariaLabel();
    if (this.labelled) return null;
    return [this.field.label() || this.field.t().name, this.field.count()].filter(Boolean).join(', ');
  });
  protected readonly describedBy = computed(
    () => [this.ariaDescribedby(), this.field.message() ? this.field.msgId : ''].filter(Boolean).join(' ') || null,
  );

  constructor() {
    const el = this.el;
    const native = (this.native = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value'));
    if (native?.set && native.get) {
      Object.defineProperty(el, 'value', {
        configurable: true,
        get: () => native.get!.call(el),
        set: (v: string) => {
          native.set!.call(el, v);
          queueMicrotask(() => this.read());
        },
      });
    }
    afterNextRender(() => {
      this.read();
      const root = el.getRootNode();
      const reset = (e: Event) => this.reset(e);
      root.addEventListener('reset', reset);
      this.destroy.onDestroy(() => root.removeEventListener('reset', reset));
      this.initial = this.injector.get(FORM_FIELD, null, { self: true, optional: true })?.state().value();
      if (el.hasAttribute('autofocus')) el.focus({ preventScroll: true });
      const view = el.ownerDocument.defaultView;
      if (!view?.MutationObserver) return;
      const watch = new view.MutationObserver(() => this.read());
      watch.observe(el, { attributes: true, attributeFilter: ['disabled'] });
      this.destroy.onDestroy(() => watch.disconnect());
    });
  }

  read() {
    this.value.set(this.el.value);
    this.disabled.set(this.el.disabled);
  }

  private clean(text: string) {
    text = ascii(text);
    return this.field.mode() === 'numeric' ? text.replace(/\D/g, '') : text.replace(/[^a-z0-9]/gi, '').toUpperCase();
  }

  /** Moves the active box (clamped to the first empty one) and selects its character, so typing replaces it. */
  go(i: number) {
    this.at.set(Math.max(0, i));
    const a = this.pos();
    if (this.el.ownerDocument.activeElement === this.el) this.el.setSelectionRange(a, a + (a < this.value().length ? 1 : 0));
  }

  /** Writes a value the way typing would, so every kind of form sees it. */
  write(next: string, at: number, inputType = 'insertText') {
    if (this.native?.set) this.native.set.call(this.el, next);
    else this.el.value = next;
    this.value.set(next);
    this.go(at);
    this.own = true;
    this.el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType }));
    this.own = false;
  }

  protected edit(e: InputEvent) {
    if (e.isComposing) return;
    e.preventDefault();
    const el = this.el;
    if (el.readOnly || el.disabled) return;
    const n = this.field.length();
    const prev = this.value();
    const all = prev.length > 1 && el.selectionStart === 0 && el.selectionEnd === prev.length;
    const base = all ? '' : prev;
    let a = all ? 0 : this.pos();
    let next: string;
    const type = e.inputType;
    if (type.startsWith('insert')) {
      const clean = this.clean(e.data ?? e.dataTransfer?.getData('text') ?? '');
      if (!clean) return;
      if (clean.length >= n) [next, a] = [clean.slice(0, n), 0];
      else next = (base.slice(0, a) + clean + base.slice(a + clean.length)).slice(0, n);
      this.field.burst.set(clean.length > 1 ? a : -1);
      a += clean.length;
    } else if (type.startsWith('delete')) {
      this.field.burst.set(-1);
      if (all) next = '';
      else if (type.includes('Backward') && !base[a]) {
        if (!a) return;
        next = base.slice(0, --a) + base.slice(a + 1);
      } else next = base.slice(0, a) + base.slice(a + 1);
    } else return;
    this.write(next, a, type);
    this.field.edited(prev, next);
  }

  protected typed(e?: Event) {
    if (this.own || (e as InputEvent | undefined)?.isComposing) return;
    const prev = this.value();
    const next = this.clean(this.el.value).slice(0, this.field.length());
    if (next !== this.el.value) this.write(next, next.length);
    else {
      this.value.set(next);
      this.go(next.length);
    }
    this.field.edited(prev, next);
  }

  /** A native form reset; a signal form field puts back its first value and ends pristine and untouched. */
  protected reset(e: Event) {
    if (e.target !== this.el.form) return;
    setTimeout(() => {
      if (!e.defaultPrevented) this.injector.get(FORM_FIELD, null, { self: true, optional: true })?.state().reset(this.initial);
      this.read();
      this.go(this.value().length);
    });
  }

  protected key(e: KeyboardEvent) {
    if (e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
    const a = this.pos();
    const to = { ArrowLeft: a - 1, ArrowRight: a + 1, Home: 0, End: this.value().length }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    this.go(to);
  }
}

/** The drawn row: boxes, separator, focus ring and the Verified chip. Screen readers skip it; they hear the input. */
@Component({
  selector: 'ui-otp-boxes',
  host: {
    'aria-hidden': 'true',
    dir: 'ltr',
    '[attr.data-nudge]': 'f.nudge() || null',
    '[attr.data-fade]': 'f.fading() || null',
    '[style.--a]': 'pos()',
    '[style.--p]': 'f.sepAt() > 0 && pos() >= f.sepAt() ? 1 : 0',
    '(animationend)': '$event.target === $event.currentTarget && f.nudge.set(false)',
    '(animationcancel)': '$event.target === $event.currentTarget && f.nudge.set(false)',
  },
  template: `
    @for (i of f.slots(); track i) {
      @if (i === f.sepAt()) {<span class="sep"></span>}
      <span class="box" [class.on]="!!f.chars()[i]" [style.--i]="i" [style.--d]="f.burst() >= 0 && i >= f.burst() ? i - f.burst() : 0">
        @if (f.chars()[i]; as c) {<span class="ch">{{ c }}</span>}
      </span>
    }
    <span class="ring">@if (!f.chars()[pos()]) {<span class="caret"></span>}</span>
    <span class="box on chip">
      @if (f.status() === 'success') {
        <svg class="ui-icon" viewBox="0 0 16 16"><path class="ui-draw" pathLength="1" d="M3.5 8.5l3 3 6-7" /></svg>
        <span>{{ f.t().verified }}</span>
      }
    </span>
  `,
  styles: `
    :host {
      position: relative;
      display: flex;
      gap: var(--_g);
    }
    :host([data-nudge]) { animation: ui-nudge var(--ui-duration-5) var(--ui-ease-out); }
    .box {
      position: relative;
      display: grid;
      place-items: center;
      flex: none;
      box-sizing: border-box;
      inline-size: var(--_w);
      block-size: var(--_h);
      overflow: hidden;
      border: var(--_bw) solid transparent;
      border-radius: var(--_rad);
      background: color-mix(in srgb, var(--ui-bg-subtle) calc(var(--_t) * 55%), var(--_fill));
      box-shadow: 0 0 0 var(--_ew) var(--_eb, var(--_e)), 0 1px 1px -0.5px var(--_sh), 0 1px 3px var(--_sh);
      color: var(--_ink);
      font: var(--ui-weight-medium) max(12px, var(--_w) * (0.375 + 0.085 * var(--_t))) / 1 var(--ui-font-sans);
      font-variant-numeric: tabular-nums;
      opacity: var(--_on);
      scale: calc(0.7 + 0.3 * var(--_on));
      transition: var(--ui-duration-3) var(--ui-ease-out);
      transition-property: background, color, box-shadow, opacity, scale;
    }
    .on { background: var(--_fill); --_eb: color-mix(in srgb, var(--ui-text) calc(var(--_t) * 9%), var(--_e)); }
    .box::after {
      content: '';
      display: var(--_band, none);
      position: absolute;
      inset: 0;
      background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--ui-bg-placeholder-sheen) 80%, transparent), transparent);
      animation: ui-sheen calc(1.3s * var(--_m)) calc(var(--i) * 70ms) infinite both;
    }
    .ch { animation: ui-blur-in calc(280ms * var(--_m)) calc(var(--d) * var(--ui-stagger)) var(--ui-ease-out) both; transition: opacity 130ms; }
    :host([data-fade]) .ch { opacity: 0; }
    .sep { align-self: center; inline-size: 8px; border-top: calc(1px + 1px * var(--_t)) solid var(--ui-border-strong); border-radius: 1px; opacity: var(--_on); transition: opacity var(--ui-duration-3); }
    .ring {
      position: absolute;
      inset: 0 auto 0 0;
      display: grid;
      place-items: center;
      inline-size: var(--_w);
      border-radius: var(--_rad);
      outline: 2px solid transparent;
      box-shadow: 0 0 0 calc(1px - var(--_t) * 1px) var(--_r), inset 0 0 0 calc(var(--_t) * 1.5px) var(--_r),
        0 0 0 calc(3px + var(--_t) * 1px) color-mix(in srgb, var(--_r) calc(30% - 20% * var(--_t)), transparent);
      opacity: calc(var(--_ro) * var(--_on));
      translate: calc(var(--a) * (var(--_w) + var(--_g)) + var(--p) * (8px + var(--_g)));
      transition: translate calc(260ms * var(--_m)) var(--ui-ease-out), opacity var(--ui-duration-3);
    }
    .caret {
      block-size: calc(var(--_h) * 0.41);
      border-inline-start: calc(1px + 0.5px * var(--_t)) solid color-mix(in srgb, var(--_r) calc(100% - 60% * var(--_t)), transparent);
      animation: ui-wave calc(1.1s * var(--_m)) infinite;
    }
    .chip {
      position: absolute;
      top: 50%;
      left: 50%;
      grid-auto-flow: column;
      gap: var(--ui-space-1-5);
      inline-size: var(--_cw);
      block-size: calc(var(--_h) - var(--_t) * (var(--_h) - 36px));
      padding-inline: calc(14px + 2px * var(--_t));
      border-radius: calc(var(--_rad) + var(--_t) * 99px);
      --_fill: color-mix(in srgb, var(--ui-bg-surface) calc(var(--_t) * 100%), var(--ui-success-soft));
      --_ink: var(--ui-text);
      font: var(--ui-weight-medium) calc(var(--ui-text-base) + 1px * var(--_t)) / var(--ui-leading-base) var(--ui-font-sans);
      opacity: calc(1 - var(--_on));
      scale: 1;
      translate: -50% -50%;
      interpolate-size: allow-keywords;
      transition: opacity var(--ui-duration-2) calc(120ms * var(--_m)), inline-size calc(460ms * var(--_m)) calc(220ms * var(--_m)) var(--ui-ease-out);
    }
    svg { inline-size: var(--ui-icon-md); stroke-width: calc(2 + 0.4 * var(--_t)); color: var(--ui-success); }
    path { animation-delay: calc(560ms * var(--_m)); }
    .chip span { animation: ui-fade-in var(--ui-duration-3) calc(460ms * var(--_m)) both; }
  `,
})
export class UiOtpBoxes {
  protected readonly f = inject(UiOtpInput);
  protected readonly pos = computed(() => this.f.ctl()?.pos() ?? 0);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  constructor() {
    let was: string[] = [];
    afterRenderEffect(() => {
      const now = this.f.chars();
      const chars = this.host.querySelectorAll('.box:not(.chip)');
      now.forEach((c, i) => {
        if (!was[i] || was[i] === c) return;
        for (const a of chars[i]?.querySelector('.ch')?.getAnimations?.() ?? []) {
          a.currentTime = 0;
          a.play();
        }
      });
      was = now;
    });
  }
}

/** The lines under the boxes: the error or hint, and the resend countdown. */
@Component({
  selector: 'ui-otp-foot',
  template: `
    <div class="msg" [style.grid-template-rows]="f.message() ? '1fr' : '0fr'">
      <div>
        <p [id]="f.msgId" dir="auto" [style.opacity]="f.message() ? 1 : 0">
          @if (f.showError()) {<svg class="ui-icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.25" /><path d="M8 5v3.5M8 11h0" /></svg>}
          {{ f.text() }}
        </p>
      </div>
    </div>
    @if (f.resendIn() !== undefined) {
      <div class="re">
        {{ f.t().noCode }}
        @if (f.left()) {
          <span>{{ f.t().resendIn }} <b>{{ f.clock() }}</b></span>
        } @else {
          <button type="button" class="ui-btn-xs" [disabled]="f.ctl()?.disabled() || f.locked()" (click)="f.resendNow()">{{ f.t().resend }}</button>
        }
      </div>
    }
  `,
  styles: `
    :host { display: contents; }
    .msg { display: grid; max-inline-size: 100%; transition: grid-template-rows var(--ui-duration-4) var(--ui-ease-out); }
    .msg > div { overflow: hidden; }
    p, .re { margin: 0; color: var(--ui-text-muted); font: calc(var(--ui-text-sm) + 0.5px * var(--_t)) / calc(var(--ui-leading-xs) + 1px * var(--_t)) var(--ui-font-sans); }
    p { display: flex; gap: var(--ui-space-1-5); padding: calc(var(--ui-space-2) + 2px * var(--_t)) calc(2px * var(--_t)) 0; transition: opacity var(--ui-duration-3); }
    p svg { inline-size: calc(var(--ui-icon-sm) + 1px * var(--_t)); block-size: 1lh; color: var(--ui-danger); }
    .re {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: var(--_jc, flex-start);
      gap: var(--ui-space-1) var(--ui-space-2);
      min-block-size: calc(var(--ui-control-h-sm) - 9px * var(--_t));
      margin-block-start: calc(var(--ui-space-3) + 2px * var(--_t));
      padding-inline: calc(2px * var(--_t));
      opacity: var(--_on);
      visibility: var(--_vis, visible);
      transition: var(--ui-duration-3);
      transition-property: opacity, visibility;
    }
    .re > span { color: color-mix(in srgb, var(--ui-text) 50%, var(--ui-text-muted)); }
    b { display: inline-block; color: var(--ui-text); font-weight: inherit; font-variant-numeric: tabular-nums; }
    button {
      height: calc(var(--ui-control-h-sm) - 9px * var(--_t));
      padding: 0 calc(10px - 10px * var(--_t));
      background: none;
      box-shadow: inset 0 0 0 calc(0.5px - 0.5px * var(--_t)) var(--ui-hairline);
      color: color-mix(in srgb, var(--ui-text-link) calc(var(--_t) * 100%), var(--ui-text-muted));
      font: var(--ui-weight-medium) calc(var(--ui-text-base) - 0.5px * var(--_t)) / var(--ui-leading-base) var(--ui-font-sans);
      transition: var(--ui-duration-2);
    }
    @media (hover: hover) {
      button:hover:enabled {
        background: color-mix(in srgb, var(--ui-bg-subtle) calc(100% - var(--_t) * 100%), transparent);
        color: color-mix(in srgb, var(--ui-text-link) calc(var(--_t) * 100%), var(--ui-text));
        text-decoration: underline color-mix(in srgb, currentColor calc(var(--_t) * 100%), transparent);
      }
    }
  `,
})
class UiOtpFoot {
  protected readonly f = inject(UiOtpInput);
}

@Component({
  selector: 'ui-otp-input',
  imports: [UiOtpBoxes, UiOtpFoot],
  host: {
    '[attr.data-status]': 'status()',
    '[attr.data-align]': 'align()',
    '[attr.data-error]': 'showError() || null',
    '[style.--_n]': 'length()',
    '[style.--_k]': 'sepAt() > 0 ? 1 : 0',
  },
  template: `
    <div class="q">
      @if (label()) {
        <label [for]="ctl()?.id()">{{ label() }}</label>
      }
      <div class="row" (pointerdown)="press($event)" (click)="point($event)">
        <ui-otp-boxes />
        <ng-content select="input" />
      </div>
      <ui-otp-foot />
    </div>
    <span class="ui-sr" aria-live="polite">{{ live() }}</span>
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_g: clamp(var(--ui-space-1-5), (100cqi - 335px) * 99, var(--ui-space-2) - 2px * var(--_t));
      --_w: min(var(--ui-otp-input-box, 40px + 8px * var(--_t)), (100cqi - (var(--_n) - 1 + 2 * var(--_k)) * var(--_g) - var(--_k) * 8px) / var(--_n));
      --_h: calc(var(--_w) * (1.1 + 0.08 * var(--_t)));
      --_rad: var(--ui-otp-input-radius, calc(var(--_w) * (0.2 + 0.04 * var(--_t))));
      --_fill: var(--ui-bg-surface);
      --_ink: var(--ui-text);
      --_e0: var(--ui-text-field-edge, var(--ui-hairline));
      --_e: var(--_e0);
      --_ew: calc(0.5px + 0.5px * var(--_t));
      --_sh: color-mix(in srgb, var(--ui-gray-1000) calc(7% - 7% * var(--_t)), transparent);
      --_r0: var(--ui-otp-input-ring, color-mix(in srgb, var(--ui-text) calc(var(--_t) * 100%), var(--ui-focus-ring)));
      --_r: var(--_r0);
      --_m: var(--ui-motion-scale);
      --_on: 1;
      --_bw: 1px;
      --_ro: 0;
      --_cw: 100%;
      display: block;
      align-items: flex-start;
      color: var(--ui-text);
      font: var(--ui-text-base) / var(--ui-leading-base) var(--ui-font-sans);
    }
    :host::before { content: 'x x x x x x x x' / ''; display: block; block-size: 0; overflow: hidden; font-size: 0; word-spacing: calc(max(336px, var(--_n) * (var(--ui-otp-input-box, 40px + 8px * var(--_t)) + 8px) + 24px * var(--_k)) / 7); }
    .q { display: flex; flex-direction: column; align-items: inherit; container-type: inline-size; }
    :host([data-align='center']) { --_jc: center; align-items: center; text-align: center; }
    :host(:has(input:disabled)) { opacity: var(--ui-disabled-opacity); }
    :host([data-status='verifying']) { --_fill: var(--ui-bg-subtle); --_ink: var(--ui-text-muted); --_sh: transparent; --_band: block; }
    :host([data-status='success']) { --_on: 0; --_cw: fit-content; --_vis: hidden; }
    :host([data-error]) {
      --_fill: color-mix(in srgb, var(--ui-bg-surface) calc(var(--_t) * 100%), var(--ui-danger-soft));
      --_ink: color-mix(in srgb, var(--ui-text) calc(var(--_t) * 100%), var(--ui-danger));
      --_e: color-mix(in srgb, var(--ui-danger) calc(var(--_t) * 50%), var(--_e0));
      --_r: color-mix(in srgb, var(--ui-danger) calc(var(--_t) * 100%), var(--_r0));
      --_bw: 2px;
    }
    label { margin-block-end: calc(3px + 4px * var(--_t)); padding-inline: calc(2px * var(--_t)); font-weight: var(--ui-weight-medium); }
    .row { position: relative; padding-block: calc(3px - 3px * var(--_t)); }
    .row:has(:read-write:focus) { --_ro: 1; }
    .row ::ng-deep input::selection { background: transparent; }
  `,
})
export class UiOtpInput {
  /** How many boxes. */
  readonly length = input(6, { transform: numberAttribute });
  /** Digits only, with the number pad on phones; or `alphanumeric`, letters and digits stored in capitals. */
  readonly mode = input<OtpMode>('numeric');
  /** A short dash between two groups: bare `separator` puts it in the middle, a number after that many boxes. */
  readonly separator = input<boolean | number, unknown>(false, {
    transform: (v: unknown) => (v === '' || v === true || v === 'true' ? true : v === false || v == null || v === 'false' ? false : Number(v)),
  });
  /** Set by your app: `verifying` locks the field and shimmers, `error` shakes and shows the message, `success` turns into the Verified chip. */
  readonly status = input<OtpStatus>('idle');
  /** The message shown while `status` is `error`. Default: `labels.error`. */
  readonly error = input<string | null | undefined>();
  /** Empties the boxes about a second after an error, ready for the next try. */
  readonly clearOnError = input(true, { transform: booleanAttribute });
  /** Seconds before the code can be sent again. Set it to show the resend line. */
  readonly resendIn = input<number | undefined, unknown>(undefined, { transform: (v: unknown) => (v == null || v === '' ? undefined : numberAttribute(v)) });
  /** Where the boxes and the lines under them sit. */
  readonly align = input<OtpAlign>('start');
  /** Shown above the boxes. Without it, screen readers hear "Verification code, 6 digits". */
  readonly label = input<string>();
  /** A quiet line under the boxes. The error takes its place while there is one. */
  readonly hint = input<string>();
  /** Words for the name, the messages and the resend line, to translate them. */
  readonly labels = input<Partial<OtpInputLabels>>({});
  /** The last box was filled by the user: start verifying. Not emitted for values written by code. */
  readonly completed = output<string>();
  /** The Resend button was pressed. The countdown has already restarted. */
  readonly resend = output<void>();

  readonly ctl = contentChild(UiOtp);
  readonly t = computed(() => ({ ...LABELS, ...this.labels() }));
  readonly msgId = `ui-otp-input-msg-${nextId++}`;
  readonly burst = signal(-1);
  readonly nudge = signal(false);
  readonly fading = signal(false);
  protected readonly live = signal('');
  readonly left = signal(0);
  private readonly dismissed = signal(false);

  readonly count = computed(() => (this.mode() === 'numeric' ? this.t().digits : this.t().characters)(this.length()));
  readonly slots = computed(() => Array.from({ length: this.length() }, (_, i) => i));
  readonly chars = computed(() => [...(this.ctl()?.value() ?? '').slice(0, this.length())]);
  readonly sepAt = computed(() => {
    const [s, n] = [this.separator(), this.length()];
    const k = s === true ? Math.floor(n / 2) : s === false ? 0 : s;
    return k > 0 && k < n ? k : -1;
  });
  readonly locked = computed(() => this.status() === 'verifying' || this.status() === 'success');
  readonly showError = computed(() => this.status() === 'error' && !this.dismissed());
  readonly message = computed(() => (this.showError() ? this.error() || this.t().error : this.hint() || ''));
  readonly text = linkedSignal<string, string>({ source: this.message, computation: (m, prev) => m || prev?.value || '' });
  readonly clock = computed(() => `${Math.floor(this.left() / 60)}:${String(this.left() % 60).padStart(2, '0')}`);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly doc = inject(DOCUMENT);
  private timers: ReturnType<typeof setTimeout>[] = [];
  private tick?: ReturnType<typeof setTimeout>;
  private end = 0;
  /** On screen: the countdown digits only redraw then, and catch up when it comes back. */
  private readonly seen = signal(true);
  private ownLock = false;

  constructor() {
    let was: string | undefined;
    effect(() => {
      const s = this.status();
      const key = s === 'error' ? `error:${this.error()}` : s;
      untracked(() => {
        if (was !== undefined && key !== was) this.enter(s);
        was = key;
      });
    });
    effect(() => {
      const lock = this.locked();
      const el = this.ctl()?.el;
      if (!el) return;
      if (lock && !el.readOnly) el.readOnly = this.ownLock = true;
      else if (!lock && this.ownLock) el.readOnly = this.ownLock = false;
    });
    afterRenderEffect(() => {
      this.resendIn();
      untracked(() => this.restartCountdown(false));
    });
    effect(() => {
      if (this.seen() && this.end) untracked(() => this.left.set(this.remaining()));
    });
    let io: IntersectionObserver | undefined;
    afterNextRender(() => {
      const W = this.doc.defaultView?.IntersectionObserver;
      if (!W) return;
      io = new W((e) => this.seen.set(e[e.length - 1].isIntersecting));
      io.observe(this.host);
    });
    inject(DestroyRef).onDestroy(() => {
      this.stop();
      clearTimeout(this.tick);
      io?.disconnect();
    });
  }

  private enter(s: OtpStatus) {
    this.stop();
    if (s === 'error') {
      this.dismissed.set(false);
      this.nudge.set(true);
      this.say(this.message());
      if (this.clearOnError()) {
        this.timers.push(
          setTimeout(() => {
            this.fading.set(true);
            this.timers.push(setTimeout(() => this.clear(), 130));
          }, 870),
        );
      }
    } else this.say(s === 'verifying' ? this.t().verifying : s === 'success' ? this.t().verified : '');
  }

  private stop() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.fading.set(false);
  }

  private clear() {
    this.fading.set(false);
    const c = this.ctl();
    if (c?.value()) c.write('', 0, 'deleteContent');
  }

  private say(text: string) {
    this.live.set(text && text === this.live() ? `${text} ` : text);
  }

  /** Called by the input after each change the user made. */
  edited(prev: string, next: string) {
    this.stop();
    if (this.status() === 'error') this.dismissed.set(true);
    const n = this.length();
    if (next.length === n && prev.length < n) this.completed.emit(next);
  }

  /** Starts the resend countdown again, for apps that send a new code from somewhere else. */
  restartCountdown(announce = true) {
    const s = this.resendIn();
    clearTimeout(this.tick);
    if (s === undefined) return;
    const end = (this.end = Date.now() + s * 1000);
    this.left.set(s);
    if (announce) this.say(this.t().resent);
    if (s <= 0) return;
    const next = () => {
      const ms = end - Date.now();
      this.tick = setTimeout(() => {
        const left = this.remaining();
        if (this.seen() || !left) this.left.set(left);
        if (left) next();
        else this.say(this.t().canResend);
      }, Math.max(0, ms % 1000 || 1000));
    };
    next();
  }

  private remaining() {
    return Math.max(0, Math.ceil((this.end - Date.now()) / 1000));
  }

  resendNow() {
    this.resend.emit();
    this.restartCountdown();
    this.ctl()?.el.focus({ preventScroll: true });
  }

  protected press(e: PointerEvent) {
    const el = this.ctl()?.el;
    if (!el || e.pointerType !== 'mouse' || e.button || el.disabled) return;
    e.preventDefault();
    el.focus({ preventScroll: true });
  }

  protected point(e: MouseEvent) {
    const c = this.ctl();
    const boxes = this.host.querySelectorAll('ui-otp-boxes .box:not(.chip)');
    if (!c || !boxes?.length || this.doc.activeElement !== c.el) return;
    let best = 0;
    boxes.forEach((b, i) => {
      const r = b.getBoundingClientRect();
      if (e.clientX >= r.left - 4) best = i;
    });
    c.go(best);
  }
}
