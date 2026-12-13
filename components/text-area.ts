// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Text Area, from Ochre (https://ochreui.dev).
 * Needs ochre.css (the --ui-* tokens and shared keyframes), which `npx ochreui init` adds once.
 *
 * <ui-text-area label="Notes" hint="…" counter expandable><textarea uiTextarea [formField]="form.notes"></textarea></ui-text-area>
 * Your own <textarea> goes inside, so any Angular forms API works on it. It grows between minRows and maxRows.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-text-field-edge         resting edge (default: the hairline), shared with Text Field
 *   --ui-text-field-edge-hover   edge on hover
 *   --ui-text-field-edge-focus   edge while focused (default: the input border, 3:1 or more)
 *   --ui-text-area-radius        corners (default 8px; Classic 10px)
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  Directive,
  ElementRef,
  Injector,
  LOCALE_ID,
  afterNextRender,
  afterRenderEffect,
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
  untracked,
  viewChild,
} from '@angular/core';
import { FORM_FIELD } from '@angular/forms/signals';

export interface TextAreaLabels {
  optional: string;
  moreRoom: string;
  lessRoom: string;
}

const LABELS: TextAreaLabels = { optional: 'Optional', moreRoom: 'More room', lessRoom: 'Less room' };

let nextId = 0;

/** Whether `now` is `was` with text added in one place (typing or a paste), nothing taken out. */
function inserted(was: string, now: string) {
  if (now.length < was.length) return false;
  let i = 0;
  while (i < was.length && was[i] === now[i]) i++;
  return now.endsWith(was.slice(i));
}

/** Put it on the `<textarea>` inside a `<ui-text-area>`. It takes the field's label, description, error state and height. */
@Directive({
  selector: 'textarea[uiTextarea]',
  host: {
    class: 'ui-textarea',
    dir: 'auto',
    style: 'outline: 0',
    '[id]': 'id()',
    '[attr.rows]': 'field.minRows()',
    '[attr.aria-describedby]': 'describedBy()',
    '[attr.aria-invalid]': 'field.invalid() || null',
    '[attr.aria-keyshortcuts]': "field.submitShortcut() ? 'Meta+Enter Control+Enter' : null",
    '(input)': 'read(); field.typed()',
    '(keydown)': 'field.key($event)',
  },
})
export class UiTextarea {
  readonly id = input(`ui-text-area-${nextId++}`);
  /** Your own descriptions, kept alongside the field's. Set it as `aria-describedby="…"`, not `[attr.aria-describedby]`. */
  readonly ariaDescribedby = input<string>(undefined, { alias: 'aria-describedby' });

  readonly el = inject<ElementRef<HTMLTextAreaElement>>(ElementRef).nativeElement;
  protected readonly field = inject(UiTextArea);
  private readonly destroy = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private initial: unknown;
  readonly value = signal('');
  readonly disabled = signal(false);
  readonly readOnly = signal(false);
  readonly maxLength = signal(-1);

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
      watch.observe(el, { attributes: true, attributeFilter: ['disabled', 'readonly', 'maxlength'] });
      this.destroy.onDestroy(() => watch.disconnect());
    });
  }

  read() {
    const el = this.el;
    this.value.set(el.value);
    this.disabled.set(el.disabled);
    this.readOnly.set(el.readOnly);
    this.maxLength.set(el.maxLength);
  }

  /** A native form reset; a signal form field puts back its first value and ends pristine and untouched. */
  protected reset(e: Event) {
    if (e.target !== this.el.form) return;
    setTimeout(() => {
      if (!e.defaultPrevented) this.injector.get(FORM_FIELD, null, { self: true, optional: true })?.state().reset(this.initial);
      this.read();
      this.field.fit();
    });
  }
}

@Component({
  selector: 'ui-text-area',
  host: {
    '[attr.data-invalid]': 'invalid() || null',
    '[attr.data-readonly]': 'control()?.readOnly() || null',
    '[attr.data-disabled]': 'control()?.disabled() || null',
    '[attr.data-expandable]': 'expandable() || null',
  },
  template: `
    @if (label()) {
      <div class="top">
        <label [for]="control()?.id()">{{ label() }}@if (optional()) {<span class="ui-sr"> ({{ t().optional }})</span>}</label>
        @if (optional()) {<span class="opt" aria-hidden="true">{{ t().optional }}</span>}
      </div>
    }
    <div class="box" [attr.data-nudge]="nudge() || null" (animationend)="$event.target === $event.currentTarget && nudge.set(false)" (animationcancel)="$event.target === $event.currentTarget && nudge.set(false)">
      <ng-content select="textarea" />
      @if (expandable()) {
        <button type="button" class="ui-btn-icon corner" [attr.aria-label]="expanded() ? t().lessRoom : t().moreRoom" [attr.aria-controls]="control()?.id()" [disabled]="control()?.disabled()" (click)="toggle()">
          @if (expanded()) {
            <svg class="ui-icon" [class.ui-enter]="swapped" viewBox="0 0 16 16" aria-hidden="true"><path d="M13.5 2.5l-4 4M9.5 3v3.5H13M2.5 13.5l4-4M3 9.5h3.5V13" /></svg>
          } @else {
            <svg class="ui-icon" [class.ui-enter]="swapped" viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 6.5l4-4M10 2.5h3.5V6M6.5 9.5l-4 4M2.5 10v3.5H6" /></svg>
          }
        </button>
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
      --_e: var(--ui-text-field-edge, var(--ui-hairline));
      --_w: calc(0.5px + 0.5px * var(--_t));
      --_fill: var(--ui-bg-surface);
      --_py: calc(var(--ui-space-1-5) + 1px * var(--_t));
      --_px: calc(var(--ui-space-2-5) - 1px + 2px * var(--_t));
        --_lh: calc(var(--ui-leading-base) + 1px * var(--_t));
      --_b: calc(var(--ui-space-6) + 2px);
      display: flex;
      flex-direction: column;
      gap: calc(var(--ui-space-1-5) + 1px * var(--_t));
      min-inline-size: 0;
      color: var(--ui-text);
      font: var(--ui-text-base) / var(--ui-leading-base) var(--ui-font-sans);
    }
    :host([data-expandable]) .box { padding-inline-end: calc(var(--_b) + var(--ui-space-2) + 1px - var(--_px)); }
    .top { display: flex; align-items: baseline; gap: var(--ui-space-1-5); padding-inline: calc(2px * var(--_t)); }
    label { font-weight: var(--ui-weight-medium); }
    .opt, .foot { color: var(--ui-text-muted); font-size: calc(var(--ui-text-sm) + 0.5px * var(--_t)); line-height: calc(var(--ui-leading-xs) + 1px * var(--_t)); }
    .box {
      --ui-text-placeholder: color-mix(in srgb, var(--ui-text) var(--_pd), var(--_ph));
      position: relative;
      display: flex;
      border: 1px solid transparent;
      border-radius: var(--ui-text-area-radius, calc(var(--ui-radius-md) + 2px * var(--_t)));
      background: var(--_fill);
      box-shadow: 0 0 0 var(--_w) var(--_e), 0 1px 2px color-mix(in srgb, var(--ui-gray-1000) 6%, transparent);
      font-size: calc(var(--ui-text-base) + 0.5px * var(--_t));
      transition: var(--ui-duration-2) var(--ui-ease-out);
      transition-property: box-shadow, background;
    }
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
    :host([data-disabled]) .corner { opacity: 1; }
    .box[data-nudge] { animation: ui-nudge calc(320ms * var(--ui-motion-scale)) var(--ui-ease-out); }
    .corner { --_s: var(--_b); position: absolute; inset-block-start: calc(var(--ui-space-1) - 1px); inset-inline-end: calc(var(--ui-space-1) - 1px); }
    .foot { display: flex; gap: var(--ui-space-3); padding-inline: calc(2px * var(--_t)); }
    p { flex: 1; margin: 0; }
    :host([data-invalid]) p { color: var(--ui-danger); }
    .count { margin-inline-start: auto; font-variant-numeric: tabular-nums; }
    .count[data-state='full'] { color: var(--ui-text); }
    .count[data-state='over'] { color: var(--ui-danger); }
    @media (pointer: coarse) {
      :host { --_b: var(--ui-space-8); --_lh: calc(var(--ui-text-field-touch) * 1.5); }
      .box { font-size: var(--ui-text-field-touch); }
    }
    @media (prefers-reduced-motion: reduce) {
      .box[data-nudge] { animation: none; }
    }
    @media (forced-colors: active) {
      .box { border-color: CanvasText; }
      .box:focus-within { outline: 2px solid Highlight; }
      :host([data-invalid]) .box { outline: 1px solid CanvasText; }
    }
  `,
})
export class UiTextArea {
  /** Shown above the field. Clicking it focuses the text. */
  readonly label = input<string>();
  /** A quiet line under the field. The error takes its place while there is one. */
  readonly hint = input<string>();
  /** Marks the field invalid and shows this message where the hint was. */
  readonly error = input<string | null | undefined>();
  /** Adds "Optional" after the label. */
  readonly optional = input(false, { transform: booleanAttribute });
  /** Shows "120/2,000" under the field. Needs `maxlength` on the textarea. */
  readonly counter = input(false, { transform: booleanAttribute });
  /** Height while empty, in lines. */
  readonly minRows = input(3, { transform: (v: unknown) => numberAttribute(v, 3) });
  /** The field grows with the text up to this many lines, then scrolls. */
  readonly maxRows = input(10, { transform: (v: unknown) => numberAttribute(v, 10) });
  /** A corner button that gives the field more room, and takes it back. */
  readonly expandable = input(false, { transform: booleanAttribute });
  /** Lines while expanded. */
  readonly expandedRows = input(16, { transform: (v: unknown) => numberAttribute(v, 16) });
  /** Whether the field has more room. Bind `[(expanded)]` to control it. */
  readonly expanded = model(false);
  /** ⌘+Enter or Ctrl+Enter emits `submitted`. Enter alone still starts a new line. */
  readonly submitShortcut = input(false, { transform: booleanAttribute });
  /** Words for the tag and the corner button, to translate them. */
  readonly labels = input<Partial<TextAreaLabels>>({});
  /** The value, when ⌘+Enter or Ctrl+Enter is pressed with `submitShortcut`. */
  readonly submitted = output<string>();

  protected readonly control = contentChild(UiTextarea);
  protected readonly t = computed(() => ({ ...LABELS, ...this.labels() }));
  protected readonly num = new Intl.NumberFormat(inject(LOCALE_ID));
  protected readonly messageId = `ui-text-area-msg-${nextId++}`;
  protected readonly countId = `${this.messageId}-count`;

  readonly invalid = computed(() => !!this.error());
  protected readonly message = computed(() => this.error() || this.hint() || '');
  protected readonly limit = computed(() => this.control()?.maxLength() ?? -1);
  protected readonly length = computed(() => this.control()?.value().length ?? 0);
  protected readonly countState = computed(() => {
    const [n, max] = [this.length(), this.limit()];
    return n > max ? 'over' : n === max ? 'full' : null;
  });
  readonly describers = computed(() => [
    this.message() ? this.messageId : '',
    this.counter() && this.limit() >= 0 ? this.countId : '',
  ]);

  protected readonly nudge = signal(false);
  protected swapped = false;
  private readonly msg = viewChild<ElementRef<HTMLElement>>('msg');
  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private timer?: ReturnType<typeof setTimeout>;
  private fitted = '';
  private fittedText = '';
  private metrics?: { line: number; pad: number };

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
    let open: boolean | undefined;
    afterRenderEffect(() => {
      this.control()?.value();
      this.minRows();
      this.maxRows();
      this.expandedRows();
      const now = this.expanded();
      const toggled = open !== undefined && now !== open;
      open = now;
      untracked(() => {
        if (toggled || this.fitted !== this.state()) this.fit(toggled);
      });
    });
    afterNextRender(() => {
      const c = this.control();
      if (isDevMode() && c && !this.label() && !c.el.ariaLabel && !c.el.hasAttribute('aria-labelledby')) {
        console.warn('ui-text-area: give it a label, or an aria-label on the textarea.', c.el);
      }
      const view = this.doc.defaultView;
      if (!c || !view?.ResizeObserver) return;
      let width = 0;
      let frame = 0;
      const refit = () => {
        this.metrics = undefined;
        this.fit();
      };
      const watch = new view.ResizeObserver(([entry]) => {
        if (entry.contentRect.width === width) return;
        width = entry.contentRect.width;
        view.cancelAnimationFrame(frame);
        frame = view.requestAnimationFrame(refit);
      });
      watch.observe(c.el);
      this.doc.fonts?.ready.then(refit);
      this.destroyRef.onDestroy(() => {
        watch.disconnect();
        view.cancelAnimationFrame(frame);
      });
    });
    this.destroyRef.onDestroy(() => clearTimeout(this.timer));
  }

  /** Sets the height for the current text: grows between minRows and maxRows, or holds expandedRows while expanded. */
  fit(animate = false) {
    const el = this.control()?.el;
    const m = this.measure();
    if (!el || !m) return;
    const [from, top] = [el.offsetHeight, el.scrollTop];
    el.removeAttribute('data-grow');
    el.style.overflowY = 'hidden';
    el.style.height = '0';
    const content = el.scrollHeight;
    const to = this.height(content, m);
    if (animate && from && from !== to && this.motion()) {
      el.style.height = `${from}px`;
      void el.offsetHeight;
      el.setAttribute('data-grow', '');
      clearTimeout(this.timer);
      this.timer = setTimeout(() => el.removeAttribute('data-grow'), 400 * this.motion());
    }
    el.style.height = `${to}px`;
    el.style.overflowY = content > to + 1 ? 'auto' : 'hidden';
    el.scrollTop = top;
    this.done();
  }

  /** An insertion can only add lines, so it grows straight to the text; anything else measures from scratch. */
  typed() {
    const el = this.control()?.el;
    const m = this.metrics;
    const text = this.control()?.value() ?? '';
    if (!el || !m || !inserted(this.fittedText, text) || this.fitted !== this.state(this.fittedText)) return this.fit();
    const content = el.scrollHeight;
    if (content > el.clientHeight) {
      const to = this.height(content, m);
      el.removeAttribute('data-grow');
      el.style.height = `${to}px`;
      el.style.overflowY = content > to + 1 ? 'auto' : 'hidden';
    }
    this.done();
  }

  private measure() {
    const el = this.control()?.el;
    const view = this.doc.defaultView;
    if (!this.metrics && el && view) {
      const cs = view.getComputedStyle(el);
      const line = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2;
      if (line) this.metrics = { line, pad: parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) };
    }
    return this.metrics;
  }

  private height(content: number, { line, pad }: { line: number; pad: number }) {
    const rows = (n: number) => Math.max(1, n) * line + pad;
    const min = rows(this.minRows());
    const compact = Math.min(Math.max(content, min), Math.max(rows(this.maxRows()), min));
    return this.expanded() && this.expandable() ? Math.max(rows(this.expandedRows()), compact) : compact;
  }

  private done() {
    this.fittedText = this.control()?.value() ?? '';
    this.fitted = this.state();
  }

  private state(text = this.control()?.value()) {
    return [text, this.expanded(), this.minRows(), this.maxRows(), this.expandedRows()].join('|');
  }

  key(event: Event) {
    const e = event as KeyboardEvent;
    const el = this.control()?.el;
    if (!el || el.readOnly || !this.submitShortcut() || e.key !== 'Enter' || !(e.metaKey || e.ctrlKey) || e.altKey || e.repeat || e.isComposing) return;
    e.preventDefault();
    this.submitted.emit(el.value);
  }

  protected toggle() {
    this.swapped = true;
    this.expanded.update((v) => !v);
  }

  /** 0 under reduced motion, otherwise the app's motion scale (1 by default). */
  private motion() {
    const view = this.doc.defaultView;
    if (!view?.matchMedia || view.matchMedia('(prefers-reduced-motion: reduce)').matches) return 0;
    const scale = parseFloat(view.getComputedStyle(this.host).getPropertyValue('--ui-motion-scale'));
    return Number.isNaN(scale) ? 1 : scale;
  }
}
