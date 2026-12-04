// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Form Field, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens and the .ui-icon and .ui-sr classes), which `npx ochreui init` adds once.
 *
 * <ui-form-field label="Region" hint="Where the runs execute."><select uiFieldControl [formField]="form.region">…</select></ui-form-field>
 * The label, a required mark or "Optional", and one line under the control for the hint, the error or a count,
 * for any control that has none of its own: a native select, a date input, a segmented control, a rating.
 * Your control stays yours, so signal forms, reactive forms and ngModel bind it as usual. Native inputs,
 * selects and textareas get the Text Field look; anything else is left as it is and named with aria-labelledby.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-form-field-gap          space between the label, the control and the line under it (default 6px; Classic 7px)
 *   --ui-form-field-required     colour of the required mark (default: muted text)
 *   --ui-text-field-edge         resting edge of native controls, shared with Text Field
 *   --ui-text-field-edge-hover   edge on hover
 *   --ui-text-field-edge-focus   edge while focused (default: the input border, 3:1 or more)
 *   --ui-text-field-radius       corners (default 7px; Classic 10px)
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
  contentChildren,
  inject,
  input,
  isDevMode,
  signal,
  viewChild,
} from '@angular/core';

export type FormFieldSize = 'sm' | 'md' | 'lg';

export interface FormFieldLabels {
  optional: string;
  required: string;
}

const LABELS: FormFieldLabels = { optional: 'Optional', required: '*' };
const LABELABLE = /^(INPUT|SELECT|TEXTAREA|BUTTON|METER|OUTPUT|PROGRESS)$/;
const UNSTYLED = /^(checkbox|radio|range|color|file|hidden|button|submit|reset|image)$/;

let nextId = 0;

/** Put it on the control inside a `<ui-form-field>`: a native input, select or textarea, or any custom control. */
@Directive({
  selector: '[uiFieldControl]',
  host: {
    '[id]': 'id',
    '[attr.aria-describedby]': 'describedBy()',
    '[attr.aria-labelledby]': 'labelledBy()',
    '[class.ui-fc]': 'styled()',
  },
})
export class UiFieldControl {
  /** Your own descriptions, kept alongside the field's. Set it as `aria-describedby="…"`, not `[attr.aria-describedby]`. */
  readonly ariaDescribedby = input<string>(undefined, { alias: 'aria-describedby' });

  readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly field = inject(UiFormField, { optional: true });
  readonly id = this.el.getAttribute('id') || `ui-form-field-${nextId++}`;
  readonly labelable = LABELABLE.test(this.el.tagName);
  readonly select = this.el.tagName === 'SELECT' && !this.el.hasAttribute('multiple') && !(Number(this.el.getAttribute('size')) > 1);
  private readonly named = this.el.hasAttribute('aria-label') || this.el.hasAttribute('aria-labelledby');
  private readonly mine = new Set<string>();

  readonly disabled = signal(false);
  readonly required = signal(false);
  protected readonly styled = signal(this.native());

  protected readonly describedBy = computed(
    () => [this.ariaDescribedby(), ...(this.field?.describers() ?? [])].filter(Boolean).join(' ') || null,
  );
  protected readonly labelledBy = computed(() => {
    const f = this.field;
    return f && f.label() && !this.labelable && !this.named && f.control() === this ? f.labelId : null;
  });

  constructor() {
    const el = this.el;
    if (this.styled() && el.tagName !== 'SELECT' && !el.hasAttribute('dir')) el.setAttribute('dir', 'auto');
    if (isDevMode() && !this.field) console.warn('uiFieldControl: put it inside a <ui-form-field>.', el);
    afterRenderEffect(() => {
      this.mark('aria-invalid', !!this.field?.invalid());
      this.mark('aria-required', !!this.field?.required());
    });
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      this.read();
      const view = el.ownerDocument.defaultView;
      if (!view?.MutationObserver) return;
      const watch = new view.MutationObserver(() => this.read());
      watch.observe(el, { attributes: true, attributeFilter: ['disabled', 'required', 'type', 'aria-disabled', 'aria-required'] });
      destroy.onDestroy(() => watch.disconnect());
    });
  }

  read() {
    const el = this.el as HTMLElement & { disabled?: boolean; required?: boolean };
    this.disabled.set(!!el.disabled || el.getAttribute('aria-disabled') === 'true');
    this.required.set(!!el.required || (el.getAttribute('aria-required') === 'true' && !this.mine.has('aria-required')));
    this.styled.set(this.native());
  }

  private native() {
    const el = this.el;
    return /^(SELECT|TEXTAREA)$/.test(el.tagName) || (el.tagName === 'INPUT' && !UNSTYLED.test((el as HTMLInputElement).type));
  }

  /** Sets an ARIA state only where the control has none of its own, and removes only what it set. */
  private mark(name: string, on: boolean) {
    if (on && !this.el.hasAttribute(name)) {
      this.mine.add(name);
      this.el.setAttribute(name, 'true');
    } else if (!on && this.mine.delete(name)) {
      this.el.removeAttribute(name);
    }
  }
}

const space = (n: string) => `var(--ui-space-${n})`;
const SIZES: Record<FormFieldSize, Record<string, string>> = {
  sm: { '--_h0': 'var(--ui-control-h-sm)', '--_ht': `calc(${space('8')} + ${space('0-5')})` },
  md: { '--_h0': 'var(--ui-control-h-md)', '--_ht': `calc(${space('8')} + ${space('1-5')})` },
  lg: { '--_h0': `calc(var(--ui-control-h-md) + ${space('1')})`, '--_ht': `calc(${space('10')} + ${space('0-5')})` },
};

@Component({
  selector: 'ui-form-field',
  exportAs: 'uiFormField',
  host: {
    '[attr.data-size]': 'size()',
    '[attr.data-invalid]': 'invalid() || null',
    '[attr.data-disabled]': 'control()?.disabled() || null',
    '[style]': 'sizes[size()]',
  },
  template: `
    @if (label()) {
      <div class="top">
        <label [id]="labelId" [attr.for]="labelable() ? controlId() : null" (click)="focusControl()">{{ label() }}@if (isRequired()) {<span class="req" aria-hidden="true">{{ t().required }}</span>}@if (optional()) {<span class="ui-sr"> ({{ t().optional }})</span>}</label>
        @if (optional()) {<span class="opt" aria-hidden="true">{{ t().optional }}</span>}
      </div>
    }
    <div class="ctl">
      <ng-content />
      @if (control()?.select) {<svg class="ui-icon chev" viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 7 8 9.5 10.5 7" /></svg>}
    </div>
    <div class="foot" [class.ui-sr]="!message() && !counter() && !(error() === true && hint())">
      <p #msg [id]="messageId" dir="auto" aria-live="polite">{{ message() }}</p>
      @if (counter()) {<span class="count" [id]="countId">{{ counter() }}</span>}
    </div>
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_h: calc(var(--_h0) + var(--ui-space-1) * var(--_t));
      --_px: calc(var(--ui-space-2-5) + 2px * var(--_t) - 1px);
      display: flex;
      flex-direction: column;
      gap: var(--ui-form-field-gap, calc(var(--ui-space-1-5) + 1px * var(--_t)));
      min-inline-size: 0;
      color: var(--ui-text);
      font: var(--ui-text-base) / var(--ui-leading-base) var(--ui-font-sans);
    }
    :host([data-disabled]) { opacity: var(--ui-disabled-opacity); }
    .top { display: flex; align-items: baseline; gap: var(--ui-space-1-5); padding-inline: calc(2px * var(--_t)); }
    label { min-inline-size: 0; font-weight: var(--ui-weight-medium); overflow-wrap: anywhere; }
    .req { margin-inline-start: 2px; color: var(--ui-form-field-required, var(--ui-text-muted)); font-weight: var(--ui-weight-regular); }
    .opt, .foot { color: var(--ui-text-muted); font-size: calc(var(--ui-text-sm) + 0.5px * var(--_t)); line-height: calc(var(--ui-leading-xs) + 1px * var(--_t)); }
    .opt { flex: none; font-size: var(--ui-text-sm); line-height: var(--ui-leading-xs); }
    .ctl { position: relative; display: grid; justify-items: start; min-inline-size: 0; }
    .chev { position: absolute; inset-block: 0; inset-inline-end: calc(var(--_px) + 1px); inline-size: 16px; block-size: 16px; margin-block: auto; color: var(--ui-text-muted); pointer-events: none; }
    .foot { display: flex; gap: var(--ui-space-3); padding-inline: calc(2px * var(--_t)); }
    p { flex: 1; min-inline-size: 0; min-block-size: 1lh; margin: 0; overflow-wrap: anywhere; }
    :host([data-invalid]) p { color: var(--ui-danger); }
    .count { flex: none; margin-inline-start: auto; font-size: var(--ui-text-sm); font-variant-numeric: tabular-nums; white-space: nowrap; }
    :host ::ng-deep .ui-fc {
      --_e: var(--ui-text-field-edge, var(--ui-hairline));
      --_w: calc(0.5px + 0.5px * var(--_t));
      --_fill: var(--ui-bg-surface);
      box-sizing: border-box;
      inline-size: 100%;
      min-inline-size: 0;
      block-size: var(--_h);
      margin: 0;
      padding: 0 var(--_px);
      border: 1px solid transparent;
      border-radius: var(--ui-text-field-radius, calc(var(--ui-radius-sm) + 1px + 3px * var(--_t)));
      outline: 0;
      background: var(--_fill);
      box-shadow: 0 0 0 var(--_w) var(--_e), 0 1px 2px color-mix(in srgb, var(--ui-gray-1000) 6%, transparent);
      color: inherit;
      font: inherit;
      font-size: calc(var(--ui-text-base) + 0.5px * var(--_t));
      appearance: none;
      transition: var(--ui-duration-2) var(--ui-ease-out);
      transition-property: box-shadow, background;
    }
    :host ::ng-deep select.ui-fc { padding-inline-end: calc(var(--_px) + var(--ui-space-5)); }
    :host ::ng-deep textarea.ui-fc { display: block; block-size: auto; padding-block: calc(var(--ui-space-1-5) + 1px * var(--_t)); overflow: auto; resize: none; }
    :host ::ng-deep .ui-fc::placeholder { color: var(--ui-text-placeholder); }
    @media (hover: hover) { :host ::ng-deep .ui-fc:hover { --_e: var(--ui-text-field-edge-hover, color-mix(in srgb, var(--ui-text) 18%, transparent)); } }
    :host ::ng-deep .ui-fc:focus { --_w: 1px; --_e: var(--ui-text-field-edge-focus, var(--ui-border-input)); }
    :host([data-invalid]) ::ng-deep .ui-fc {
      --_w: 1px;
      --_e: color-mix(in srgb, var(--ui-danger) 55%, transparent);
      --_fill: color-mix(in srgb, var(--ui-danger-soft) calc(50% * var(--_t)), var(--ui-bg-surface));
    }
    :host([data-invalid]) ::ng-deep .ui-fc:focus { --_e: var(--ui-danger); }
    :host ::ng-deep .ui-fc[readonly] { --_fill: var(--ui-bg-subtle); }
    :host ::ng-deep .ui-fc:disabled { --_e: var(--ui-hairline); cursor: not-allowed; }
    @media (pointer: coarse) {
      :host { --_h: calc(var(--_ht) + var(--ui-space-1) * var(--_t)); }
      :host ::ng-deep .ui-fc { font-size: var(--ui-text-field-touch); }
    }
    @media (forced-colors: active) {
      :host ::ng-deep .ui-fc { border-color: CanvasText; }
      :host([data-invalid]) ::ng-deep .ui-fc { outline: 1px solid CanvasText; }
      :host ::ng-deep .ui-fc:focus { outline: 2px solid Highlight; }
    }
  `,
})
export class UiFormField {
  /** Shown above the control. Clicking it focuses the control. */
  readonly label = input<string>();
  /** A quiet line under the control. The error takes its place while there is one. */
  readonly hint = input<string>();
  /** Marks the field invalid and shows this message where the hint was. `true` marks it invalid with no message. */
  readonly error = input<string | boolean | null | undefined>();
  /** Adds the required mark and `aria-required`. The mark also shows when the control itself is required. */
  readonly required = input(false, { transform: booleanAttribute });
  /** Adds "Optional" after the label, for forms where most fields are required. */
  readonly optional = input(false, { transform: booleanAttribute });
  /** Text at the end of the line under the control, such as "12/40". You build it. */
  readonly counter = input<string>();
  /** The id of a control you can't mark with `uiFieldControl`. */
  readonly htmlFor = input<string>(undefined, { alias: 'for' });
  /** Height of native inputs and selects: 28, 32 or 36px; Classic 32, 36 or 40px. Taller, with 16px text, on touch screens. */
  readonly size = input<FormFieldSize>('md');
  /** Words to translate: the "Optional" tag and the required mark. */
  readonly labels = input<Partial<FormFieldLabels>>({});

  private readonly controls = contentChildren(UiFieldControl, { descendants: true });
  readonly control = computed(() => this.controls()[0]);
  protected readonly sizes = SIZES;
  protected readonly t = computed(() => ({ ...LABELS, ...this.labels() }));
  readonly labelId = `ui-form-field-label-${nextId++}`;
  readonly messageId = `${this.labelId}-msg`;
  readonly countId = `${this.labelId}-count`;

  readonly invalid = computed(() => !!this.error());
  protected readonly message = computed(() => {
    const e = this.error();
    return (typeof e === 'string' && e) || (e === true ? '' : this.hint()) || '';
  });
  protected readonly isRequired = computed(() => this.required() || !!this.control()?.required());
  protected readonly controlId = computed(() => this.htmlFor() ?? this.control()?.id);
  protected readonly labelable = computed(() => !!this.htmlFor() || !!this.control()?.labelable);
  /** The ids that describe the control: the message and the count, when they have text. */
  readonly describers = computed(() => [this.message() ? this.messageId : '', this.counter() ? this.countId : '']);

  private readonly msg = viewChild<ElementRef<HTMLElement>>('msg');
  private readonly doc = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  constructor() {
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
      if (!isDevMode()) return;
      const el = this.control()?.el;
      if (!el && !this.htmlFor()) console.warn('ui-form-field: mark the control with uiFieldControl, or give the field `for`.', this.host);
      if (el && !this.label() && !el.hasAttribute('aria-label') && !el.hasAttribute('aria-labelledby')) {
        console.warn('ui-form-field: give it a label, or an aria-label on the control.', el);
      }
    });
  }

  /** Clicking the label focuses a control that a label can't point at, such as a segmented control or a rating. */
  protected focusControl() {
    const c = this.control();
    if (this.labelable() || !c || c.disabled()) return;
    const el = c.el;
    const target =
      el.querySelector<HTMLElement>('[tabindex="0"], :checked') ??
      el.querySelector<HTMLElement>('input:not([type=hidden]), button:not(:disabled), select, textarea, [tabindex]:not([tabindex="-1"])');
    (target ?? el).focus();
  }

  /** 0 under reduced motion, otherwise the app's motion scale (1 by default). */
  private motion() {
    const view = this.doc.defaultView;
    if (!view?.matchMedia || view.matchMedia('(prefers-reduced-motion: reduce)').matches) return 0;
    const scale = parseFloat(view.getComputedStyle(this.host).getPropertyValue('--ui-motion-scale'));
    return Number.isNaN(scale) ? 1 : scale;
  }
}
