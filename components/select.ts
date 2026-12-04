// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Select, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens and shared keyframes), which `npx ochreui init` adds once,
 * and overlay.ts (`npx ochreui add overlay`), which places the list and closes it.
 *
 * <ui-select label="Region"><button uiSelect [formField]="form.region"></button>
 *   @for (r of regions; track r.id) {<ui-option [value]="r.id" [description]="r.note">{{ r.name }}</ui-option>}
 * </ui-select>
 * Your own <button> is the field. The directive on it owns the value, so signal forms, reactive forms, ngModel
 * and [(value)] all work, and the shown label can differ from the value. The list opens in the top layer,
 * below the field or above it when there is no room, with type-ahead, icons and a quieter second line.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-text-field-edge              resting edge (default: the hairline), shared with Text Field
 *   --ui-text-field-edge-hover        edge on hover
 *   --ui-text-field-edge-focus        edge while the list is open (default: the input border, 3:1 or more)
 *   --ui-text-field-radius            corners (default 7px; Classic 10px)
 *   --ui-select-panel-max-height      tallest the list gets before it scrolls (default 288px)
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  Directive,
  ElementRef,
  PLATFORM_ID,
  Signal,
  afterEveryRender,
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  computed,
  contentChild,
  contentChildren,
  effect,
  forwardRef,
  inject,
  input,
  isDevMode,
  model,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { OverlayOptions, OverlayRef, placeOverlay } from './overlay';

export type SelectSize = 'sm' | 'md' | 'lg';

export interface SelectLabels {
  optional: string;
  placeholder: string;
}

const LABELS: SelectLabels = { optional: 'Optional', placeholder: 'Choose…' };
const OFFSET = 4;
const MIN_ROOM = 160;
const TYPEAHEAD_MS = 650;

let nextId = 0;

/** Marks the 16px icon of an option: `<svg uiOptionIcon>`. The chosen option's icon is repeated in the field. */
@Directive({
  selector: '[uiOptionIcon]',
  host: {
    class: 'ui-icon',
    'aria-hidden': 'true',
    style: 'inline-size: var(--ui-icon-md); block-size: var(--ui-icon-md); color: var(--_ic, var(--ui-icon))',
  },
})
export class UiOptionIcon {
  readonly el = inject<ElementRef<Element>>(ElementRef).nativeElement;
}

/** One choice in a `<ui-select>`. Its text is the label; `description` adds a quieter second line. */
@Component({
  selector: 'ui-option',
  host: {
    role: 'option',
    '[id]': 'id',
    '[attr.aria-selected]': 'selected()',
    '[attr.aria-disabled]': 'disabled() || null',
    '[attr.aria-labelledby]': 'id + "-l"',
    '[attr.aria-describedby]': 'description() ? id + "-d" : null',
    '[attr.data-active]': 'active() || null',
    '(pointermove)': 'field.hover(this, $event)',
    '(click)': 'field.pick(this)',
  },
  template: `
    <ng-content select="[uiOptionIcon]" />
    <span class="text">
      <span #label class="label" [id]="id + '-l'"><ng-content /></span>
      @if (description()) {<span class="desc" [id]="id + '-d'">{{ description() }}</span>}
    </span>
    <span class="check" aria-hidden="true">
      @if (selected()) {<svg class="ui-icon" viewBox="0 0 16 16"><path class="ui-draw" pathLength="1" d="M3.5 8.5l3 3 6-7" /></svg>}
    </span>
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      position: relative;
      display: flex;
      align-items: center;
      gap: var(--ui-space-2);
      box-sizing: border-box;
      min-block-size: calc(var(--ui-space-8) + 2px * var(--_t));
      padding: calc(var(--ui-space-1-5) + 1px * var(--_t)) calc(var(--ui-space-2) + 2px * var(--_t));
      border-radius: calc(var(--ui-radius-sm) + 3px * var(--_t));
      color: var(--ui-text);
      font-size: calc(var(--ui-text-base) + 0.5px * var(--_t));
      line-height: var(--ui-leading-base);
      cursor: pointer;
      user-select: none;
      -webkit-tap-highlight-color: transparent;
    }
    .text { display: flex; flex: 1; flex-direction: column; min-inline-size: 0; }
    .label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    :host([aria-selected='true']) .label { font-weight: var(--ui-weight-medium); }
    .desc { color: var(--ui-text-muted); font-size: var(--ui-text-sm); line-height: var(--ui-leading-xs); }
    .check { display: flex; flex: none; align-items: center; justify-content: center; inline-size: var(--ui-icon-md); block-size: var(--ui-icon-md); }
    svg { inline-size: var(--ui-icon-sm); block-size: var(--ui-icon-sm); stroke-width: calc(var(--ui-icon-stroke) + 0.25px); }
    :host([aria-disabled]) { --_ic: var(--ui-text-disabled); color: var(--ui-text-disabled); cursor: default; }
    :host([aria-disabled]) .desc { color: inherit; }
    @media (pointer: coarse) {
      :host { min-block-size: var(--ui-space-10); }
      .label { font-size: calc(var(--ui-text-md) + 1px); }
    }
    @media (forced-colors: active) {
      :host([data-active]) { --_ic: HighlightText; forced-color-adjust: none; color: HighlightText; }
      :host([aria-disabled]) { --_ic: GrayText; color: GrayText; }
    }
  `,
})
export class UiOption {
  /** What the form gets when this option is picked. */
  readonly value = input<unknown>();
  /** Shown dimmed; the pointer, the keys and type-ahead skip it. */
  readonly disabled = input(false, { transform: booleanAttribute });
  /** A quieter second line, heard after a pause. */
  readonly description = input<string>();
  /** What type-ahead matches and the field shows. Default: the option's text. */
  readonly textValue = input<string>();

  readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  readonly icon = contentChild(UiOptionIcon);
  protected readonly field = inject(UiSelect);
  readonly id = `${this.field.listId}-${nextId++}`;
  private readonly label = viewChild.required<ElementRef<HTMLElement>>('label');
  private readonly content = signal('');
  readonly text = computed(() => (this.textValue() ?? this.content()).trim());
  readonly selected: Signal<boolean> = computed(() => this.field.selected() === this);
  protected readonly active = computed(() => this.field.activeOption() === this);

  constructor() {
    afterEveryRender(() => this.content.set(this.label().nativeElement.textContent ?? ''));
  }
}

/** Put it on the `<button>` inside a `<ui-select>`; leave the button empty. It owns the value, the ARIA and the keys. */
@Directive({
  selector: 'button[uiSelect]',
  exportAs: 'uiSelect',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => UiSelectTrigger), multi: true }],
  host: {
    type: 'button',
    role: 'combobox',
    'aria-haspopup': 'listbox',
    style:
      'position: absolute; inset: 0; box-sizing: border-box; margin: 0; padding: 0 var(--_pe) 0 var(--_ps); border: 0; border-radius: inherit; outline: 0; background: none; color: var(--_fg); font: inherit; text-align: start; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; cursor: inherit; touch-action: manipulation; -webkit-tap-highlight-color: transparent',
    '[id]': 'id()',
    '[attr.name]': 'null',
    '[attr.required]': 'null',
    '[attr.aria-expanded]': 'open()',
    '[attr.aria-controls]': 'open() ? field.listId : null',
    '[attr.aria-activedescendant]': 'open() ? (field.activeOption()?.id ?? null) : null',
    '[attr.aria-describedby]': 'describedBy()',
    '[attr.aria-invalid]': 'field.invalid() || null',
    '[attr.aria-required]': 'required() || null',
    '[textContent]': 'field.display()',
    '(click)': 'field.toggle()',
    '(keydown)': 'field.key($event)',
    '(keyup)': 'keyup($event)',
    '(blur)': 'blurred()',
    '(document:reset)': 'formReset($event)',
  },
})
export class UiSelectTrigger<T = unknown> implements ControlValueAccessor {
  /** The chosen value; `null` shows the placeholder. Bind `[(value)]`, `[formField]`, `formControlName` or `ngModel`. */
  readonly value = model<T | null>(null);
  /** Whether the list is showing. Bind `[(open)]` to open it from code. */
  readonly open = model(false);
  /** Shown in grey while nothing is chosen. Default: `labels.placeholder`. */
  readonly placeholder = input<string>();
  /** How a value is matched to an option, for object values. Default: `Object.is`. */
  readonly compareWith = input<(a: T, b: T) => boolean>(Object.is);
  /** Submits the value as text with a native form, through a hidden input. */
  readonly name = input<string>();
  /** Sets `aria-required`. Signal forms set it from the schema. */
  readonly required = input(false, { transform: booleanAttribute });
  readonly id = input(`ui-select-${nextId++}`);
  /** Your own descriptions, kept alongside the field's. Set it as `aria-describedby="…"`, not `[attr.aria-describedby]`. */
  readonly ariaDescribedby = input<string>(undefined, { alias: 'aria-describedby' });

  readonly el = inject<ElementRef<HTMLButtonElement>>(ElementRef).nativeElement;
  protected readonly field = inject(UiSelect);
  readonly disabled = signal(false);
  private onChange: (v: T | null) => void = () => {};
  private onTouched: () => void = () => {};
  private initial: T | null = null;

  protected readonly describedBy = computed(
    () => [this.ariaDescribedby(), ...this.field.describers()].filter(Boolean).join(' ') || null,
  );

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const el = this.el;
      this.initial = this.value();
      const read = () => this.disabled.set(el.disabled);
      read();
      const view = el.ownerDocument.defaultView;
      if (!view?.MutationObserver) return;
      const watch = new view.MutationObserver(read);
      watch.observe(el, { attributes: true, attributeFilter: ['disabled'] });
      destroy.onDestroy(() => watch.disconnect());
    });
  }

  /** True when `a` and `b` are the same value, through `compareWith`. */
  matches(a: unknown, b: unknown) {
    return a === null || b === null ? a === b : this.compareWith()(a as T, b as T);
  }

  /** Sets the value as a pick does: forms hear it, and nothing happens when it already is the value. */
  choose(v: unknown) {
    if (this.matches(v, this.value())) return;
    this.value.set(v as T);
    this.onChange(v as T);
  }

  protected blurred() {
    this.onTouched();
    this.open.set(false);
  }

  /** Space would click the button again on release; the keydown already handled it. */
  protected keyup(event: KeyboardEvent) {
    if (event.key === ' ') event.preventDefault();
  }

  /** With a name, a native form reset puts back the value it started with. */
  protected formReset(event: Event) {
    if (!this.name() || event.target !== this.el.form) return;
    setTimeout(() => {
      if (event.defaultPrevented) return;
      this.open.set(false);
      this.choose(this.initial);
    });
  }

  writeValue(v: T | null | undefined) {
    this.value.set(v ?? null);
  }

  registerOnChange(fn: (v: T | null) => void) {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void) {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean) {
    this.el.disabled = disabled;
    this.disabled.set(disabled);
  }
}

const space = (n: string) => `var(--ui-space-${n})`;
const SIZES: Record<SelectSize, Record<string, string>> = {
  sm: { '--_h0': 'var(--ui-control-h-sm)', '--_ht': `calc(${space('8')} + ${space('0-5')})` },
  md: { '--_h0': 'var(--ui-control-h-md)', '--_ht': `calc(${space('8')} + ${space('1-5')})` },
  lg: { '--_h0': `calc(var(--ui-control-h-md) + ${space('1')})`, '--_ht': `calc(${space('10')} + ${space('0-5')})` },
};

/** The overlay layer, placed at the field's width: below while 160px of room is left there, else where there is more. */
class SelectOverlay extends OverlayRef {
  constructor(
    el: HTMLElement,
    doc: Document,
    private readonly opts: OverlayOptions,
  ) {
    super(el, doc, opts);
  }

  override place() {
    const { el } = this;
    const anchor = this.opts.anchor();
    if (!anchor?.isConnected || !el.hasAttribute('data-open')) return;
    const r = anchor.getBoundingClientRect();
    const root = el.ownerDocument.documentElement;
    el.style.inlineSize = `${r.width}px`;
    el.style.setProperty('--_room', '100vh');
    const height = el.offsetHeight;
    const rtl = el.ownerDocument.defaultView?.getComputedStyle(anchor).direction === 'rtl';
    const view = { width: root.clientWidth, height: root.clientHeight };
    const spot = placeOverlay(r, { width: r.width, height: Math.min(height, MIN_ROOM) }, view, 'bottom', 'start', OFFSET, rtl);
    const shown = Math.min(height, spot.maxHeight);
    el.style.setProperty('--_room', `${spot.maxHeight}px`);
    Object.assign(el.style, {
      left: `${spot.x}px`,
      top: `${spot.side === 'top' ? r.top - OFFSET - shown : spot.y}px`,
      transformOrigin: spot.origin,
    });
    el.dataset['side'] = spot.side;
  }
}

/** The list panel of a `<ui-select>`, in the top layer while open. Used by `UiSelect` only. */
@Component({
  selector: 'ui-select-list',
  template: `<span #glow class="glow" aria-hidden="true"></span><ng-content />`,
  styles: `
    :host {
      --_p: calc(var(--ui-space-1) + 1px * var(--_t));
      --_r: calc(var(--ui-radius-sm) + 3px * var(--_t));
      position: fixed;
      inset: auto;
      z-index: var(--ui-z-popover);
      box-sizing: border-box;
      max-block-size: min(var(--ui-select-panel-max-height, 288px), var(--_room, 288px));
      margin: 0;
      padding: var(--_p);
      overflow-y: auto;
      overscroll-behavior: contain;
      scrollbar-width: thin;
      border: 0;
      border-radius: calc(var(--_r) + var(--_p));
      background: var(--ui-bg-overlay);
      box-shadow: var(--ui-shadow-md);
      color: var(--ui-text);
      text-align: start;
      transition: var(--ui-duration-3) var(--ui-ease-out);
      transition-property: opacity, scale, translate;
    }
    @container style(--ui-look-tray: 1) { :host { box-shadow: var(--ui-shadow-lg); } }
    :host(:not([data-open])) { display: none !important; }
    :host([data-side='top']) { --_y: var(--ui-space-1); }
    :host([data-side='bottom']) { --_y: calc(var(--ui-space-1) * -1); }
    :host([data-enter]) { opacity: 0; scale: 0.98; translate: 0 var(--_y, 0); transition: none; }
    .glow {
      position: absolute;
      inset-inline: var(--_p);
      top: 0;
      border-radius: var(--_r);
      background: color-mix(in srgb, var(--ui-text) 6%, var(--ui-bg-overlay));
      pointer-events: none;
      transition: calc(var(--ui-duration-3) * 0.9) var(--ui-ease-out);
      transition-property: translate, block-size;
    }
    @media (forced-colors: active) {
      :host { border: 1px solid CanvasText; }
      .glow { forced-color-adjust: none; background: Highlight; }
    }
  `,
})
export class UiSelectList {
  readonly glow = viewChild.required<ElementRef<HTMLElement>>('glow');
}

@Component({
  selector: 'ui-select',
  imports: [UiSelectList],
  host: {
    '[attr.data-size]': 'size()',
    '[attr.data-open]': 'open() || null',
    '[attr.data-invalid]': 'invalid() || null',
    '[attr.data-disabled]': 'trigger()?.disabled() || null',
    '[attr.data-empty]': '!selected() || null',
    '[attr.data-icon]': '!!selected()?.icon() || null',
    '[style]': 'sizes[size()]',
  },
  template: `
    @if (label()) {
      <div class="top">
        <label [id]="labelId" [for]="trigger()?.id()" (click)="focusTrigger($event)">{{ label() }}@if (optional()) {<span class="ui-sr"> ({{ t().optional }})</span>}</label>
        @if (optional()) {<span class="opt" aria-hidden="true">{{ t().optional }}</span>}
      </div>
    }
    <div #box class="box" [attr.title]="clipped() ? display() : null" [attr.data-nudge]="nudge() || null" (animationend)="$event.target === $event.currentTarget && nudge.set(false)" (animationcancel)="$event.target === $event.currentTarget && nudge.set(false)">
      <ng-content select="button" />
      <span #icon class="icon" aria-hidden="true"></span>
      <svg class="chev ui-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 6.25 8 9.75l3.5-3.5" /></svg>
    </div>
    <ui-select-list #panel popover="manual" role="listbox" [id]="listId" [attr.aria-labelledby]="label() ? labelId : null"
      [attr.aria-label]="label() ? null : trigger()?.el?.getAttribute('aria-label')" [attr.data-kbd]="kbd() || null" (pointerdown)="$event.preventDefault()">
      <ng-content select="ui-option" />
    </ui-select-list>
    <div class="foot" [class.ui-sr]="!message()">
      <p #msg [id]="messageId" dir="auto" aria-live="polite">{{ message() }}</p>
    </div>
    @if (trigger()?.name(); as name) {<input type="hidden" [name]="name" [value]="submitted()" />}
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_h: calc(var(--_h0) + var(--ui-space-1) * var(--_t));
      --_e: var(--ui-text-field-edge, var(--ui-hairline));
      --_w: calc(0.5px + 0.5px * var(--_t));
      --_fill: var(--ui-bg-surface);
      --_s: calc(var(--ui-space-2-5) + 2px * var(--_t) - 1px);
      --_x: calc(var(--ui-space-2) + 2px * var(--_t) - 1px);
      --_ps: var(--_s);
      --_pe: calc(var(--_x) + var(--ui-icon-md) + var(--ui-space-2));
      --_fg: var(--ui-text);
      display: flex;
      flex-direction: column;
      gap: calc(var(--ui-space-1-5) + 1px * var(--_t));
      min-inline-size: 0;
      color: var(--ui-text);
      font: var(--ui-text-base) / var(--ui-leading-base) var(--ui-font-sans);
    }
    :host([data-icon]) { --_ps: calc(var(--_s) + var(--ui-icon-md) + var(--ui-space-2)); }
    :host([data-empty]) { --_fg: var(--ui-text-placeholder); }
    .top { display: flex; align-items: baseline; gap: var(--ui-space-1-5); padding-inline: calc(2px * var(--_t)); }
    label { font-weight: var(--ui-weight-medium); }
    .opt, .foot { color: var(--ui-text-muted); font-size: calc(var(--ui-text-sm) + 0.5px * var(--_t)); line-height: calc(var(--ui-leading-xs) + 1px * var(--_t)); }
    .box {
      position: relative;
      box-sizing: border-box;
      block-size: var(--_h);
      border: 1px solid transparent;
      border-radius: var(--ui-text-field-radius, calc(var(--ui-radius-sm) + 1px + 3px * var(--_t)));
      background: var(--_fill);
      box-shadow: 0 0 0 var(--_w) var(--_e), 0 1px 2px color-mix(in srgb, var(--ui-gray-1000) 6%, transparent);
      font-size: calc(var(--ui-text-base) + 0.5px * var(--_t));
      cursor: pointer;
      transition: var(--ui-duration-2) var(--ui-ease-out);
      transition-property: box-shadow, background;
    }
    @media (hover: hover) { .box:hover { --_e: var(--ui-text-field-edge-hover, color-mix(in srgb, var(--ui-text) 18%, transparent)); } }
    .box:has(:focus-visible) { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    :host([data-open]) .box { --_w: 1px; --_e: var(--ui-text-field-edge-focus, var(--ui-border-input)); }
    :host([data-invalid]) .box {
      --_w: 1px;
      --_e: color-mix(in srgb, var(--ui-danger) 55%, transparent);
      --_fill: color-mix(in srgb, var(--ui-danger-soft) calc(50% * var(--_t)), var(--ui-bg-surface));
    }
    :host([data-invalid][data-open]) .box { --_e: var(--ui-danger); }
    :host([data-disabled]) { opacity: var(--ui-disabled-opacity); }
    :host([data-disabled]) .box { cursor: not-allowed; --_e: var(--ui-hairline); }
    .box[data-nudge] { animation: ui-nudge calc(var(--ui-duration-4) * 1.07) var(--ui-ease-out); }
    .icon, .chev { position: absolute; inset-block: 0; margin-block: auto; color: var(--ui-icon); pointer-events: none; }
    .icon { display: flex; align-items: center; inset-inline-start: var(--_s); }
    .chev { inset-inline-end: calc(var(--_x) + 1px); inline-size: var(--ui-icon-sm); block-size: var(--ui-icon-sm); transition: rotate calc(var(--ui-duration-4) * 0.8) var(--ui-ease-out); }
    :host([data-open]) .chev { rotate: 180deg; }
    .foot { padding-inline: calc(2px * var(--_t)); }
    p { margin: 0; }
    :host([data-invalid]) p { color: var(--ui-danger); }
    @media (pointer: coarse) {
      :host { --_h: calc(var(--_ht) + var(--ui-space-1) * var(--_t)); }
      .box { font-size: var(--ui-text-field-touch); }
    }
    @media (forced-colors: active) {
      .box { border-color: CanvasText; }
      :host([data-invalid]) .box { outline: 1px solid CanvasText; }
      :host([data-open]) .box { outline: 2px solid Highlight; }
    }
  `,
})
export class UiSelect {
  /** Shown above the field, and the name of the field and of its list. Clicking it focuses the field. */
  readonly label = input<string>();
  /** A quiet line under the field. The error takes its place while there is one. */
  readonly hint = input<string>();
  /** Marks the field invalid and shows this message where the hint was. */
  readonly error = input<string | null | undefined>();
  /** 28, 32 or 36px tall; Classic 32, 36 or 40px. Taller, with 16px text, on touch screens. */
  readonly size = input<SelectSize>('md');
  /** Adds "Optional" after the label. */
  readonly optional = input(false, { transform: booleanAttribute });
  /** Words to translate: the "Optional" tag and the default placeholder. */
  readonly labels = input<Partial<SelectLabels>>({});

  readonly trigger = contentChild(UiSelectTrigger);
  readonly options = contentChildren(UiOption);
  protected readonly sizes = SIZES;
  protected readonly t = computed(() => ({ ...LABELS, ...this.labels() }));
  private readonly uid = nextId++;
  readonly listId = `ui-select-list-${this.uid}`;
  protected readonly labelId = `ui-select-label-${this.uid}`;
  protected readonly messageId = `ui-select-msg-${this.uid}`;

  readonly invalid = computed(() => !!this.error());
  protected readonly message = computed(() => this.error() || this.hint() || '');
  readonly describers = computed(() => (this.message() ? [this.messageId] : []));
  readonly open = computed(() => !!this.trigger()?.open());
  readonly selected: Signal<UiOption | undefined> = computed(() => {
    const t = this.trigger();
    const v = t?.value() ?? null;
    return t ? this.options().find((o) => t.matches(o.value(), v)) : undefined;
  });
  readonly display = computed(() => this.selected()?.text() || this.trigger()?.placeholder() || this.t().placeholder);
  protected readonly submitted = computed(() => String(this.trigger()?.value() ?? ''));
  private readonly active = signal(-1);
  readonly activeOption = computed(() => this.options()[this.active()]);
  protected readonly kbd = signal(false);
  protected readonly clipped = signal(false);
  protected readonly nudge = signal(false);

  private readonly box = viewChild.required<ElementRef<HTMLElement>>('box');
  private readonly icon = viewChild.required<ElementRef<HTMLElement>>('icon');
  private readonly panel = viewChild.required('panel', { read: ElementRef<HTMLElement> });
  private readonly list = viewChild.required(UiSelectList);
  private readonly msg = viewChild<ElementRef<HTMLElement>>('msg');
  private readonly doc = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private overlay?: SelectOverlay;
  private fresh = false;
  private primed = false;
  private buffer = '';
  private timer?: ReturnType<typeof setTimeout>;
  private pointer = '';
  private warned = false;

  constructor() {
    const destroy = inject(DestroyRef);
    let was: boolean | undefined;
    effect(() => {
      const now = this.invalid();
      if (now && was === false) this.nudge.set(true);
      was = now;
    });
    effect(() => {
      if (this.trigger()?.disabled()) untracked(() => this.close());
    });
    let shown: string | undefined;
    afterRenderEffect(() => {
      const text = this.message();
      const p = this.msg()?.nativeElement;
      const motion = this.motion();
      if (shown !== undefined && text !== shown && p?.animate && motion) {
        p.animate([{ opacity: 0, filter: 'blur(2px)', transform: 'translateY(-2px)' }, {}], { duration: 260 * motion, easing: 'ease-out' });
      }
      shown = text;
    });
    afterRenderEffect(() => {
      const on = this.open();
      untracked(() => this.sync(on));
    });
    afterRenderEffect(() => {
      const option = this.activeOption();
      if (this.open()) untracked(() => this.glide(option));
    });
    afterRenderEffect(() => {
      const icon = this.selected()?.icon()?.el.cloneNode(true) as Element | undefined;
      icon?.removeAttribute('id');
      this.icon().nativeElement.replaceChildren(...(icon ? [icon] : []));
    });
    afterRenderEffect(() => {
      this.display();
      untracked(() => this.measure());
    });
    afterRenderEffect(() => {
      const t = this.trigger();
      const v = t?.value() ?? null;
      if (isDevMode() && !this.warned && v !== null && this.options().length && !this.selected()) {
        this.warned = true;
        console.warn('ui-select: the value matches none of the options, so the placeholder shows.', v);
      }
    });
    afterNextRender(() => {
      const el = this.trigger()?.el;
      if (isDevMode() && el && !this.label() && !el.hasAttribute('aria-label') && !el.hasAttribute('aria-labelledby')) {
        console.warn('ui-select: give it a label, or an aria-label on the button.', el);
      }
      const view = this.doc.defaultView;
      if (!el || !view?.ResizeObserver) return;
      const watch = new view.ResizeObserver(() => this.measure());
      watch.observe(el);
      destroy.onDestroy(() => watch.disconnect());
    });
    destroy.onDestroy(() => {
      clearTimeout(this.timer);
      this.overlay?.hide(false);
    });
  }

  toggle() {
    if (this.open()) this.close();
    else this.show(false);
  }

  /** Opens the list with the chosen option active. `keyboard` shows the ring on the active option. */
  show(keyboard: boolean) {
    const t = this.trigger();
    if (!t || t.disabled()) return;
    this.kbd.set(keyboard);
    if (!t.open()) this.prime();
    t.open.set(true);
  }

  close() {
    this.trigger()?.open.set(false);
  }

  pick(option: UiOption) {
    if (option.disabled()) return;
    this.trigger()?.choose(option.value());
    this.close();
  }

  hover(option: UiOption, event: PointerEvent) {
    const at = `${event.clientX},${event.clientY}`;
    if (option.disabled() || at === this.pointer) return;
    this.pointer = at;
    this.kbd.set(false);
    this.active.set(this.options().indexOf(option));
  }

  key(e: KeyboardEvent) {
    const t = this.trigger();
    if (!t || t.disabled() || e.isComposing) return;
    const open = t.open();
    const k = e.key;
    const go = (fn: () => unknown) => {
      e.preventDefault();
      fn();
    };
    if (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && (k !== ' ' || this.buffer)) return go(() => this.type(k));
    switch (k) {
      case 'ArrowDown':
      case 'ArrowUp':
        if (!open) return go(() => this.show(true));
        if (e.altKey && k === 'ArrowUp') return go(() => this.choose());
        return go(() => this.move(this.next(this.active(), k === 'ArrowDown' ? 1 : -1)));
      case 'Home':
      case 'PageUp':
        if (open) go(() => this.move(this.next(-1, 1)));
        return;
      case 'End':
      case 'PageDown':
        if (open) go(() => this.move(this.next(this.options().length, -1)));
        return;
      case 'Enter':
      case ' ':
        return go(() => (open ? this.choose() : this.show(true)));
    }
  }

  protected focusTrigger(event: MouseEvent) {
    event.preventDefault();
    this.trigger()?.el.focus();
  }

  /** The nearest enabled option from `from` in `dir`, or `from` itself when there is none. */
  private next(from: number, dir: 1 | -1) {
    const list = this.options();
    for (let i = from + dir; i >= 0 && i < list.length; i += dir) if (!list[i].disabled()) return i;
    return from >= 0 && from < list.length ? from : -1;
  }

  /** Makes the chosen option active, else the first enabled one. */
  private prime() {
    const selected = this.selected();
    this.active.set(selected && !selected.disabled() ? this.options().indexOf(selected) : this.next(-1, 1));
    this.primed = true;
  }

  private move(i: number) {
    this.kbd.set(true);
    this.active.set(i);
  }

  private choose() {
    const option = this.activeOption();
    if (option) this.pick(option);
    else this.close();
  }

  /** Type-ahead: letters typed within 650ms join; one letter again cycles through the matches. Closed, it picks. */
  private type(char: string) {
    clearTimeout(this.timer);
    this.buffer += char.toLowerCase();
    this.timer = setTimeout(() => (this.buffer = ''), TYPEAHEAD_MS);
    const list = this.options();
    const open = this.open();
    const from = open ? this.active() : list.indexOf(this.selected()!);
    const all = this.buffer;
    const same = [...all].every((c) => c === all[0]);
    const find = (needle: string, start: number) => {
      for (let i = 0; i < list.length; i++) {
        const o = list[(start + i + list.length) % list.length];
        if (!o.disabled() && o.text().toLowerCase().startsWith(needle)) return o;
      }
      return undefined;
    };
    const hit = all.length > 1 ? (find(all, Math.max(from, 0)) ?? (same ? find(all[0], from + 1) : undefined)) : find(all, from + 1);
    if (!hit) return;
    if (open) this.move(list.indexOf(hit));
    else this.trigger()?.choose(hit.value());
  }

  private sync(on: boolean) {
    if (!this.browser) return;
    this.overlay ??= new SelectOverlay(this.panel().nativeElement, this.doc, {
      anchor: () => this.box().nativeElement,
      trigger: () => this.trigger()?.el ?? null,
      side: () => 'bottom',
      align: () => 'start',
      offset: () => OFFSET,
      dismiss: () => this.close(),
    });
    if (!on) {
      this.overlay.hide(false);
      this.kbd.set(false);
      this.primed = false;
      return;
    }
    if (!this.primed) this.prime();
    this.primed = false;
    this.fresh = true;
    this.overlay.show(false);
  }

  /** Slides the soft highlight to the active row, and keeps that row in view. Placed at once on open. */
  private glide(option?: UiOption) {
    const glow = this.list().glow().nativeElement;
    const panel = this.panel().nativeElement;
    const fresh = this.fresh;
    this.fresh = false;
    glow.style.opacity = option ? '' : '0';
    if (!option) return;
    const row = option.el;
    if (fresh) glow.style.transition = 'none';
    glow.style.translate = `0 ${row.offsetTop}px`;
    glow.style.blockSize = `${row.offsetHeight}px`;
    if (fresh) {
      void glow.offsetWidth;
      glow.style.transition = '';
    }
    if (!fresh && !this.kbd()) return;
    const pad = parseFloat(this.doc.defaultView?.getComputedStyle(panel).paddingTop ?? '') || 0;
    const top = row.offsetTop - pad;
    const bottom = row.offsetTop + row.offsetHeight + pad;
    if (top < panel.scrollTop) panel.scrollTop = top;
    else if (bottom > panel.scrollTop + panel.clientHeight) panel.scrollTop = bottom - panel.clientHeight;
  }

  /** A `title` with the whole choice, only while it is cut off. */
  private measure() {
    const el = this.trigger()?.el;
    this.clipped.set(!!el && el.scrollWidth > el.clientWidth);
  }

  /** 0 under reduced motion, otherwise the app's motion scale (1 by default). */
  private motion() {
    const view = this.doc.defaultView;
    if (!view?.matchMedia || view.matchMedia('(prefers-reduced-motion: reduce)').matches) return 0;
    const scale = parseFloat(view.getComputedStyle(this.host).getPropertyValue('--ui-motion-scale'));
    return Number.isNaN(scale) ? 1 : scale;
  }
}
