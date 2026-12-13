// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Text Field, from Ochre (https://ochreui.dev).
 * Needs ochre.css (tokens and shared keyframes), added once by `npx ochreui init`.
 *
 * <ui-text-field label="Name" hint="…" [error]="…"><input uiInput [formField]="form.name" /></ui-text-field>
 * Your own <input> goes inside, so every kind of form, autofill and password managers work on it directly.
 * The field adds the label, hint or error, prefix and suffix, and the clear, show-password and copy buttons.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-text-field-edge         resting edge (default: the hairline)
 *   --ui-text-field-edge-hover   edge on hover
 *   --ui-text-field-edge-focus   edge while focused (default: the input border)
 *   --ui-text-field-radius       corners (default 7px; Classic 10px)
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  Directive,
  ElementRef,
  Injector,
  afterRenderEffect,
  afterNextRender,
  booleanAttribute,
  computed,
  contentChild,
  effect,
  inject,
  input,
  isDevMode,
  LOCALE_ID,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FORM_FIELD } from '@angular/forms/signals';

export type TextFieldSize = 'sm' | 'md' | 'lg';

export interface TextFieldLabels {
  optional: string;
  clear: string;
  show: string;
  hide: string;
  copy: string;
  copied: string;
  pressToCopy: string;
}

const LABELS: TextFieldLabels = {
  optional: 'Optional',
  clear: 'Clear',
  show: 'Show password',
  hide: 'Hide password',
  copy: 'Copy',
  copied: 'Copied',
  pressToCopy: 'Selected. Press Ctrl+C or ⌘C to copy.',
};

let nextId = 0;

/** Put it on the `<input>` inside a `<ui-text-field>`. It takes the field's label, description and error state. */
@Directive({
  selector: 'input[uiInput]',
  host: {
    class: 'ui-input',
    dir: 'auto',
    style: 'outline: 0',
    '[id]': 'id()',
    '[attr.aria-describedby]': 'describedBy()',
    '[attr.aria-invalid]': 'field.invalid() || null',
    '(input)': 'read()',
    '(keydown.escape)': 'field.escape($event)',
  },
})
export class UiInput {
  readonly id = input(`ui-text-field-${nextId++}`);
  /** Your own descriptions, kept alongside the field's. Set it as `aria-describedby="…"`, not `[attr.aria-describedby]`. */
  readonly ariaDescribedby = input<string>(undefined, { alias: 'aria-describedby' });

  readonly el = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  protected readonly field = inject(UiTextField);
  private readonly destroy = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private initial: unknown;
  readonly value = signal('');
  readonly disabled = signal(false);
  readonly readOnly = signal(false);
  readonly maxLength = signal(-1);
  readonly secret = signal(false);

  protected readonly describedBy = computed(
    () => [this.ariaDescribedby(), ...this.field.describers()].filter(Boolean).join(' ') || null,
  );

  constructor() {
    const el = this.el;
    const native = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value');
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
      const view = el.ownerDocument.defaultView;
      if (!view?.MutationObserver) return;
      const watch = new view.MutationObserver(() => this.read());
      watch.observe(el, { attributes: true, attributeFilter: ['disabled', 'readonly', 'maxlength', 'type'] });
      this.destroy.onDestroy(() => watch.disconnect());
    });
  }

  read() {
    const el = this.el;
    this.value.set(el.value);
    this.disabled.set(el.disabled);
    this.readOnly.set(el.readOnly);
    this.maxLength.set(el.maxLength);
    this.secret.set(el.type === 'password' || this.field.revealed());
  }

  /** A native form reset; a signal form field puts back its first value and ends pristine and untouched. */
  protected reset(e: Event) {
    if (e.target !== this.el.form) return;
    setTimeout(() => {
      if (!e.defaultPrevented) this.injector.get(FORM_FIELD, null, { self: true, optional: true })?.state().reset(this.initial);
      this.read();
    });
  }
}

/** Marks an icon or text placed before the value: `<svg uiTextFieldPrefix>`. */
@Directive({ selector: '[uiTextFieldPrefix]', host: { class: 'ui-tf-affix', 'aria-hidden': 'true' } })
export class UiTextFieldPrefix {}

/** Marks an icon or text placed after the value: `<span uiTextFieldSuffix>`. */
@Directive({ selector: '[uiTextFieldSuffix]', host: { class: 'ui-tf-affix', 'aria-hidden': 'true' } })
export class UiTextFieldSuffix {}

const space = (n: string) => `var(--ui-space-${n})`;
const SIZES: Record<TextFieldSize, Record<string, string>> = {
  sm: { '--_h0': 'var(--ui-control-h-sm)', '--_ht': `calc(${space('8')} + ${space('0-5')})` },
  md: { '--_h0': 'var(--ui-control-h-md)', '--_ht': `calc(${space('8')} + ${space('1-5')})` },
  lg: { '--_h0': `calc(var(--ui-control-h-md) + ${space('1')})`, '--_ht': `calc(${space('10')} + ${space('0-5')})` },
};

@Component({
  selector: 'ui-text-field',
  host: {
    '[attr.data-size]': 'size()',
    '[attr.data-invalid]': 'invalid() || null',
    '[attr.data-readonly]': 'control()?.readOnly() || null',
    '[attr.data-disabled]': 'control()?.disabled() || null',
    '[style]': 'sizes[size()]',
  },
  template: `
    @if (label()) {
      <div class="top">
        <label [for]="control()?.id()">{{ label() }}@if (optional()) {<span class="ui-sr"> ({{ t().optional }})</span>}</label>
        @if (optional()) {<span class="opt" aria-hidden="true">{{ t().optional }}</span>}
      </div>
    }
    <div class="box" [attr.data-nudge]="nudge() || null" (pointerdown)="focusInput($event)" (animationend)="$event.target === $event.currentTarget && nudge.set(false)" (animationcancel)="$event.target === $event.currentTarget && nudge.set(false)">
      @if (prefix()) {<span class="ui-tf-affix pre" aria-hidden="true"><span><bdi>{{ prefix() }}</bdi></span></span>}
      <ng-content select="[uiTextFieldPrefix]" />
      <ng-content select="input" />
      @if (suffix()) {<span class="ui-tf-affix" aria-hidden="true">{{ suffix() }}</span>}
      <ng-content select="[uiTextFieldSuffix]" />
      @if (clearable() && control()?.value() && editable()) {
        <button type="button" class="ui-btn-icon" tabindex="-1" [attr.aria-label]="t().clear" (click)="clear()">
          <svg class="ui-icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="currentColor" stroke="none" opacity=".85" /><path class="x" d="M6 6l4 4M10 6l-4 4" /></svg>
        </button>
      }
      @if (control()?.secret()) {
        <button type="button" class="ui-btn-icon" [attr.aria-label]="revealed() ? t().hide : t().show" [disabled]="control()?.disabled()" (click)="reveal()">
          @if (revealed()) {
            <svg class="ui-icon" [class.ui-enter]="swapped" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 2.5l11 11M6.6 3.7A6.8 6.8 0 0 1 8 3.5c3.5 0 6 3.4 6.5 4.5-.3.6-1 1.7-2 2.6M4.3 4.9C2.9 5.9 1.9 7.3 1.5 8c.5 1.1 3 4.5 6.5 4.5 1 0 1.9-.3 2.7-.7M6.6 6.6a2 2 0 0 0 2.8 2.8" /></svg>
          } @else {
            <svg class="ui-icon" [class.ui-enter]="swapped" viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 8c.5-1.1 3-4.5 6.5-4.5s6 3.4 6.5 4.5c-.5 1.1-3 4.5-6.5 4.5S2 9.1 1.5 8z" /><circle cx="8" cy="8" r="2" /></svg>
          }
        </button>
      }
      @if (copyable()) {
        <button type="button" class="ui-btn-icon" [class.ok]="copied()" [attr.aria-label]="copied() ? t().copied : t().copy" [disabled]="control()?.disabled()" (click)="copy()">
          @if (copied()) {
            <svg class="ui-icon" [class.ui-enter]="swapped" viewBox="0 0 16 16" aria-hidden="true"><path class="ui-draw" pathLength="1" d="M3.5 8.5l3 3 6-7" /></svg>
          } @else {
            <svg class="ui-icon" [class.ui-enter]="swapped" viewBox="0 0 16 16" aria-hidden="true"><rect x="5.5" y="5.5" width="8" height="8" rx="1.5" /><path d="M10.5 3.5V3a.5.5 0 0 0-.5-.5H3a.5.5 0 0 0-.5.5v7a.5.5 0 0 0 .5.5h.5" /></svg>
          }
        </button>
        <span class="ui-sr" role="status">{{ copied() ? t().copied : note() }}</span>
      }
    </div>
    <div class="foot" [class.ui-sr]="!message() && !counter()">
      <p #msg [id]="messageId" dir="auto" aria-live="polite">{{ message() }}</p>
      @if (counter() && limit() >= 0) {<span class="count" [id]="countId" [attr.data-state]="countState()">{{ num.format(length()) }}/{{ num.format(limit()) }}</span>}
    </div>
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_ph: var(--ui-text-placeholder);
      --_pd: 0%;
      --_h: calc(var(--_h0) + var(--ui-space-1) * var(--_t));
      --_e: var(--ui-text-field-edge, var(--ui-hairline));
      --_w: calc(0.5px + 0.5px * var(--_t));
      --_fill: var(--ui-bg-surface);
      display: flex;
      flex-direction: column;
      gap: calc(var(--ui-space-1-5) + 1px * var(--_t));
      min-inline-size: 0;
      color: var(--ui-text);
      font: var(--ui-text-base) / var(--ui-leading-base) var(--ui-font-sans);
    }
    .top { display: flex; align-items: baseline; gap: var(--ui-space-1-5); padding-inline: calc(2px * var(--_t)); }
    label { font-weight: var(--ui-weight-medium); }
    .opt, .foot { color: var(--ui-text-muted); font-size: calc(var(--ui-text-sm) + 0.5px * var(--_t)); line-height: calc(var(--ui-leading-xs) + 1px * var(--_t)); }
    .box {
      --ui-text-placeholder: color-mix(in srgb, var(--ui-text) var(--_pd), var(--_ph));
      display: flex;
      align-items: center;
      gap: var(--ui-space-1-5);
      box-sizing: border-box;
      block-size: var(--_h);
      padding-inline: calc(var(--ui-space-2-5) + 2px * var(--_t) - 1px) calc(var(--ui-space-1-5) - 1px);
      border: 1px solid transparent;
      border-radius: var(--ui-text-field-radius, calc(var(--ui-radius-sm) + 1px + 3px * var(--_t)));
      background: var(--_fill);
      box-shadow: 0 0 0 var(--_w) var(--_e), 0 1px 2px color-mix(in srgb, var(--ui-gray-1000) 6%, transparent);
      font-size: calc(var(--ui-text-base) + 0.5px * var(--_t));
      cursor: text;
      transition: var(--ui-duration-2) var(--ui-ease-out);
      transition-property: box-shadow, background;
    }
    .box:not(:has(.ui-btn-icon)) { padding-inline-end: calc(var(--ui-space-2-5) + 2px * var(--_t) - 1px); }
    @media (hover: hover) { .box:hover { --_e: var(--ui-text-field-edge-hover, color-mix(in srgb, var(--ui-text) 18%, transparent)); } }
    .box:focus-within { --_w: 1px; --_e: var(--ui-text-field-edge-focus, var(--ui-border-input)); }
    :host([data-invalid]) .box {
      --_w: 1px;
      --_e: color-mix(in srgb, var(--ui-danger) 55%, transparent);
      --_fill: color-mix(in srgb, var(--ui-danger-soft) calc(50% * var(--_t)), var(--ui-bg-surface));
      --_pd: calc(10% * var(--_t));
    }
    :host([data-invalid]) .box:focus-within { --_e: var(--ui-danger); }
    :host([data-readonly]) .box { --_fill: var(--ui-bg-subtle); --_pd: 10%; }
    :host([data-disabled]) { opacity: var(--ui-disabled-opacity); }
    :host([data-disabled]) .box { cursor: not-allowed; --_e: var(--ui-hairline); }
    .box[data-nudge] { animation: ui-nudge calc(320ms * var(--ui-motion-scale)) var(--ui-ease-out); }
    .pre { display: flex; max-inline-size: 70%; margin-inline-end: calc(var(--ui-space-1-5) * -1); }
    .pre > span { overflow: hidden; direction: rtl; text-overflow: ellipsis; white-space: nowrap; }
    .ok { color: var(--ui-success); }
    .x { stroke: var(--_fill); }
    .foot { display: flex; gap: var(--ui-space-3); padding-inline: calc(2px * var(--_t)); }
    p { flex: 1; margin: 0; }
    :host([data-invalid]) p { color: var(--ui-danger); }
    .count { margin-inline-start: auto; font-variant-numeric: tabular-nums; }
    .count[data-state='full'] { color: var(--ui-text); }
    .count[data-state='over'] { color: var(--ui-danger); }
    @media (pointer: coarse) {
      :host { --_h: calc(var(--_ht) + var(--ui-space-1) * var(--_t)); }
      .box { font-size: var(--ui-text-field-touch); }
    }
    @media (forced-colors: active) {
      .box { border-color: CanvasText; }
      .box:focus-within { outline: 2px solid Highlight; }
      :host([data-invalid]) .box { outline: 1px solid CanvasText; }
    }
  `,
})
export class UiTextField {
  /** Shown above the input. Clicking it focuses the input. */
  readonly label = input<string>();
  /** A quiet line under the input. The error takes its place while there is one. */
  readonly hint = input<string>();
  /** Marks the field invalid and shows this message where the hint was. */
  readonly error = input<string | null | undefined>();
  /** Short text inside the box before the value, such as "https://". For an icon, use `uiTextFieldPrefix`. */
  readonly prefix = input<string>();
  /** Short text after the value, such as "USD" or "%". For an icon, use `uiTextFieldSuffix`. */
  readonly suffix = input<string>();
  /** 28, 32 or 36px tall; Classic 32, 36 or 40px. Taller, with 16px text, on touch screens. */
  readonly size = input<TextFieldSize>('md');
  /** Adds "Optional" after the label. */
  readonly optional = input(false, { transform: booleanAttribute });
  /** A small × (and Escape) that empties the field while it has a value. */
  readonly clearable = input(false, { transform: booleanAttribute });
  /** A button that copies the value. Pair it with `readonly`. */
  readonly copyable = input(false, { transform: booleanAttribute });
  /** Shows "12/40" under the input. Needs `maxlength` on the input. */
  readonly counter = input(false, { transform: booleanAttribute });
  /** Words for the tag and the buttons, to translate them. */
  readonly labels = input<Partial<TextFieldLabels>>({});
  /** After the × or Escape emptied the field. */
  readonly cleared = output<void>();

  protected readonly control = contentChild(UiInput);
  protected readonly sizes = SIZES;
  protected readonly t = computed(() => ({ ...LABELS, ...this.labels() }));
  protected readonly num = new Intl.NumberFormat(inject(LOCALE_ID));
  protected readonly messageId = `ui-text-field-msg-${nextId++}`;
  protected readonly countId = `${this.messageId}-count`;

  readonly invalid = computed(() => !!this.error());
  protected readonly message = computed(() => this.error() || this.hint() || '');
  protected readonly limit = computed(() => this.control()?.maxLength() ?? -1);
  protected readonly length = computed(() => this.control()?.value().length ?? 0);
  protected readonly countState = computed(() => {
    const [n, max] = [this.length(), this.limit()];
    return n > max ? 'over' : n === max ? 'full' : null;
  });
  protected readonly editable = computed(() => !this.control()?.readOnly() && !this.control()?.disabled());
  readonly describers = computed(() => [
    this.message() ? this.messageId : '',
    this.counter() && this.limit() >= 0 ? this.countId : '',
  ]);

  readonly revealed = signal(false);
  protected readonly copied = signal(false);
  protected readonly nudge = signal(false);
  protected readonly note = signal('');
  protected swapped = false;
  private readonly msg = viewChild<ElementRef<HTMLElement>>('msg');

  private readonly doc = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    let was: boolean | undefined;
    effect(() => {
      const now = this.invalid();
      if (now && was === false && this.motion()) this.nudge.set(true);
      was = now;
    });
    let shown: string | undefined;
    afterRenderEffect(() => {
      const text = this.message();
      const p = this.msg()?.nativeElement;
      if (shown !== undefined && text !== shown && p?.animate && this.motion()) {
        p.animate([{ opacity: 0, filter: 'blur(2px)', transform: 'translateY(-2px)' }, {}], { duration: 260 * this.motion(), easing: 'ease-out' });
      }
      shown = text;
    });
    afterNextRender(() => {
      const c = this.control();
      if (isDevMode() && c && !this.label() && !c.el.ariaLabel && !c.el.hasAttribute('aria-labelledby')) {
        console.warn('ui-text-field: give it a label, or an aria-label on the input.', c.el);
      }
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  /** Empties the input the way typing would, so every kind of form sees the change. */
  clear() {
    const c = this.control();
    if (!c) return;
    c.el.value = '';
    c.el.dispatchEvent(new Event('input', { bubbles: true }));
    c.read();
    c.el.focus();
    this.cleared.emit();
  }

  escape(event: Event) {
    if ((event as KeyboardEvent).isComposing || !this.clearable() || !this.control()?.value() || !this.editable()) return;
    event.preventDefault();
    event.stopPropagation();
    this.clear();
  }

  protected focusInput(event: PointerEvent) {
    const el = this.control()?.el;
    if (!el || event.target === el || (event.target as Element).closest('button, a, input, select, textarea')) return;
    event.preventDefault();
    el.focus();
  }

  protected reveal(show = !this.revealed()) {
    const el = this.control()?.el;
    if (!el) return;
    this.swapped = true;
    const [start, end] = [el.selectionStart, el.selectionEnd];
    el.type = show ? 'text' : 'password';
    el.setSelectionRange(start, end);
    this.revealed.set(show);
    if (show) el.form?.addEventListener('submit', () => this.reveal(false), { once: true });
    if (el.animate && this.motion()) el.animate([{ filter: 'blur(3px)', opacity: 0.4 }, {}], { duration: 260 * this.motion(), easing: 'ease-out' });
  }

  /** 0 under reduced motion, otherwise the app's motion scale (1 by default). */
  private motion() {
    const view = this.doc.defaultView;
    if (!view?.matchMedia || view.matchMedia('(prefers-reduced-motion: reduce)').matches) return 0;
    const scale = parseFloat(view.getComputedStyle(this.host).getPropertyValue('--ui-motion-scale'));
    return Number.isNaN(scale) ? 1 : scale;
  }

  protected async copy() {
    const el = this.control()?.el;
    const clipboard = this.doc.defaultView?.navigator.clipboard;
    if (!el) return;
    this.swapped = true;
    try {
      if (!clipboard) throw new Error('No clipboard');
      await clipboard.writeText(el.value);
    } catch {
      el.focus();
      el.select();
      this.note.set(this.t().pressToCopy);
      return;
    }
    this.note.set('');
    this.copied.set(true);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.copied.set(false), 1600);
  }
}
