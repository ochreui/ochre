// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Toggle Group, from Ochre (https://ochreui.dev).
 * Needs ochre.css (the --ui-* tokens), added once by `npx ochreui init`.
 *
 * <ui-toggle-group aria-label="Show runs" [(value)]="status"><button uiToggle value="running">Running</button>…</ui-toggle-group>
 * A row of toggle buttons with one tab stop. `multiple` keeps a list in item order; `single` keeps one value
 * or null. Works with [formField], formControl and ngModel.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-toggle-group-radius   item corners (default 6px; Classic 9px chips, 7px track items)
 *   --ui-toggle-group-track    track fill (default: the subtle background)
 *   --ui-toggle-group-on       pressed fill of a chip (default: ink at 8%)
 *   --ui-toggle-group-press    scale while held (default 0.96)
 */
import {
  Component,
  Directive,
  ElementRef,
  OnInit,
  afterNextRender,
  booleanAttribute,
  computed,
  contentChildren,
  forwardRef,
  inject,
  input,
  isDevMode,
  linkedSignal,
  model,
  output,
  signal,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

export type ToggleGroupType = 'multiple' | 'single';
export type ToggleGroupVariant = 'chips' | 'track';
export type ToggleGroupSize = 'sm' | 'md' | 'lg';
/** A list of values for `multiple`, one value or `null` for `single`. */
export type ToggleGroupValue = readonly string[] | string | null;

const space = (n: string) => `var(--ui-space-${n})`;
/** Per size: height, padding, type and icon in Clean. Classic adds 2px of height and padding and half a pixel of type. */
const SIZES: Record<ToggleGroupSize, Record<string, string>> = {
  sm: { '--_h': space('6'), '--_p': space('2'), '--_fs': 'var(--ui-text-sm)', '--_lh': `calc(${space('4')} + ${space('1')} * var(--_t))`, '--_i': 'var(--ui-icon-sm)' },
  md: { '--_h': `calc(${space('6')} + ${space('1')})`, '--_p': space('2-5'), '--_fs': 'var(--ui-text-base)', '--_lh': 'var(--ui-leading-base)', '--_i': 'var(--ui-icon-md)' },
  lg: { '--_h': space('8'), '--_p': space('3'), '--_fs': 'var(--ui-text-base)', '--_lh': 'var(--ui-leading-base)', '--_i': 'var(--ui-icon-md)' },
};

/** One item: put it on a native `<button>` inside `<ui-toggle-group>`. */
@Component({
  selector: 'button[uiToggle]',
  host: {
    type: 'button',
    '[attr.aria-pressed]': 'pressed()',
    '[tabindex]': 'group.tabStop() === this ? 0 : -1',
    '[disabled]': 'off()',
    '[attr.aria-label]': 'label() ?? null',
    '[attr.title]': 'label() ?? null',
    '[attr.data-icon-only]': 'iconOnly() || null',
    '[attr.data-variant]': 'group.variant()',
    '[attr.data-size]': 'group.size()',
    '[style]': 'sizes[group.size()]',
    '(click)': 'group.toggle(this)',
    '(focus)': 'group.active.set(this)',
  },
  template: '<ng-content select="[uiToggleIcon]" /><span #text class="t" dir="auto"><ng-content /></span>',
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_k: calc(1 + .6 * var(--_t));
      --_d: calc(var(--ui-duration-1) * var(--_k));
      --_hh: calc(var(--_h) + 2px * var(--_t));
      --_w: calc(.5px + .5px * var(--_t));
      --_e1: color-mix(in srgb, var(--ui-text) calc(5% + 9% * var(--_t)), transparent);
      --_e: color-mix(in srgb, var(--ui-border) calc(var(--_t) * 100%), var(--_e1));
      --_drop: 0 1px 2px color-mix(in srgb, var(--ui-gray-1000) calc(6% * var(--_t)), transparent);
      --_on: var(--ui-toggle-group-on, color-mix(in srgb, var(--ui-text) 8%, transparent));
      --_b: transparent;
      --_f: var(--ui-text-muted);
      position: relative;
      isolation: isolate;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: var(--ui-space-1-5);
      flex: none;
      box-sizing: border-box;
      block-size: var(--_hh);
      min-inline-size: var(--_hh);
      max-inline-size: 100%;
      margin: 0;
      padding: 0 calc(var(--_p) + 2px * var(--_t));
      border: 0;
      border-radius: var(--ui-toggle-group-radius, calc(var(--ui-radius-sm) + 3px * var(--_t)));
      background: var(--_b);
      box-shadow: inset 0 0 0 var(--_w) var(--_e), var(--_drop);
      color: var(--_f);
      font: var(--ui-weight-medium) calc(var(--_fs) + .5px * var(--_t)) / var(--_lh) var(--ui-font-sans);
      white-space: nowrap;
      cursor: pointer;
      scroll-snap-align: start;
      transition: color var(--_d), background-color var(--_d), box-shadow var(--_d), transform calc(var(--ui-duration-2) * var(--_k));
      transition-timing-function: var(--ui-ease-out);
    }
    :host::before {
      content: '';
      position: absolute;
      inset: 0;
      z-index: -1;
      border-radius: inherit;
      background: var(--_on);
      box-shadow: var(--_onsh);
      opacity: 0;
      scale: calc(.88 - .02 * var(--_t));
      transition: opacity var(--_d) var(--ui-ease-out), scale calc(var(--ui-duration-3) * var(--_k)) var(--ui-ease-out);
    }
    :host([aria-pressed=true]) { --_f: var(--ui-text); --_e: var(--_e1); --_drop: 0 0 transparent; }
    :host([aria-pressed=true])::before { opacity: 1; scale: 1; }
    :host([data-variant=track]) {
      --_hh: calc(var(--_h) + 2px * var(--_t) - 4px * (1 - var(--_t)));
      --_w: 0px;
      --_drop: 0 0 transparent;
      --_on: light-dark(var(--ui-bg-surface), color-mix(in srgb, var(--ui-text) 7%, var(--ui-bg-subtle)));
      --_onsh: 0 0 0 .5px var(--ui-hairline), 0 1px 2px color-mix(in srgb, var(--ui-gray-1000) 8%, transparent), 0 2px 8px -2px color-mix(in srgb, var(--ui-gray-1000) calc(10% * var(--_t)), transparent);
      border-radius: var(--ui-toggle-group-radius, calc(var(--ui-radius-sm) + 1px * var(--_t)));
    }
    :host([data-icon-only]) { padding: 0; }
    .t { display: block; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; }
    .t:empty { display: none; }
    @media (hover: hover) {
      :host(:hover:not(:disabled)) { --_f: var(--ui-text); }
      :host([data-variant=chips]:hover:not(:disabled, [aria-pressed=true])) { --_b: color-mix(in srgb, var(--ui-text) 4%, transparent); --_e: var(--_e1); }
      :host([data-variant=chips][aria-pressed=true]:hover:not(:disabled)) { --_on: color-mix(in srgb, var(--ui-text) 11%, transparent); }
    }
    @media (prefers-reduced-motion: no-preference) {
      :host(:active:not(:disabled)) { transform: scale(var(--ui-toggle-group-press, .96)); }
    }
    @container style(--ui-motion-scale: 0) {
      :host(:active) { transform: none; }
    }
    @media (pointer: coarse) {
      :host { block-size: max(var(--_hh), var(--ui-space-8) + var(--ui-space-1)); min-inline-size: max(var(--_hh), var(--ui-space-8) + var(--ui-space-1)); }
      :host::after { content: ''; position: absolute; inset: calc(var(--ui-space-1) * -1) 0; }
    }
    :host(:focus-visible) { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    :host([data-variant=track]:focus-visible) { outline-offset: var(--ui-focus-offset-inset); }
    :host(:disabled) { opacity: var(--ui-disabled-opacity); cursor: not-allowed; }
    @media (forced-colors: active) {
      :host { border: 1px solid; }
      :host::before { content: none; }
      :host([aria-pressed=true]:not(:disabled)) { forced-color-adjust: none; background: Highlight; color: HighlightText; }
      :host(:disabled) { color: GrayText; }
    }
  `,
})
export class UiToggle implements OnInit {
  /** What this item stands for in the group's value. */
  readonly value = input.required<string>();
  /** Its accessible name and tooltip. Required when the item is only an icon. */
  readonly label = input<string>();
  /** Turns this item off; arrow keys skip it. */
  readonly disabled = input(false, { transform: booleanAttribute });
  /** False until the inputs are in: `@for` sets each item's value after the previous item has rendered. */
  readonly ready = signal(false);

  protected readonly group: UiToggleGroup = inject(UiToggleGroup);
  protected readonly sizes = SIZES;
  readonly el = inject<ElementRef<HTMLButtonElement>>(ElementRef).nativeElement;
  readonly pressed = computed(() => this.group.selected().has(this.value()));
  readonly off = computed(() => this.disabled() || this.group.isDisabled());
  protected readonly iconOnly = signal(false);

  ngOnInit() {
    this.ready.set(true);
  }

  constructor() {
    afterNextRender(() => {
      const empty = !this.el.querySelector('.t')?.textContent?.trim();
      this.iconOnly.set(empty);
      if (isDevMode() && empty && !this.label() && !this.el.hasAttribute('aria-label')) {
        console.warn('uiToggle: an item that is only an icon needs a label.', this.el);
      }
    });
  }
}

/** Marks the icon inside a toggle: `<svg uiToggleIcon>`. Sized to the item and hidden from screen readers. */
@Directive({
  selector: '[uiToggleIcon]',
  host: {
    'aria-hidden': 'true',
    style: 'flex: none',
    '[style.width]': '"var(--_i)"',
    '[style.height]': '"var(--_i)"',
  },
})
export class UiToggleIcon {}

@Component({
  selector: 'ui-toggle-group',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => UiToggleGroup), multi: true }],
  host: {
    role: 'group',
    '[attr.data-type]': 'type()',
    '[attr.data-variant]': 'variant()',
    '[attr.data-size]': 'size()',
    '[attr.aria-disabled]': 'isDisabled() || null',
    '(keydown)': 'key($event)',
    '(focusout)': 'left($event)',
  },
  template: '<ng-content />',
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      display: flex;
      flex-wrap: wrap;
      gap: var(--ui-space-2);
      box-sizing: border-box;
      inline-size: fit-content;
      max-inline-size: 100%;
      min-inline-size: 0;
    }
    :host([data-size='sm']) { gap: var(--ui-space-1-5); }
    :host([data-variant='track']) {
      flex-wrap: nowrap;
      gap: 0;
      padding: var(--ui-space-0-5);
      border-radius: calc(var(--ui-toggle-group-radius, calc(var(--ui-radius-sm) + 1px * var(--_t))) + var(--ui-space-0-5));
      background: var(--ui-toggle-group-track, var(--ui-bg-subtle));
      overflow-x: auto;
      overscroll-behavior-x: contain;
      scrollbar-width: none;
      scroll-snap-type: x proximity;
    }
    @media (pointer: coarse) {
      :host([data-variant='track']) ::ng-deep [uiToggle] { block-size: var(--ui-space-10); min-inline-size: var(--ui-control-h-touch-min); }
    }
    @media (forced-colors: active) {
      :host([data-variant='track']) { border: 1px solid; }
    }
  `,
})
export class UiToggleGroup<V extends ToggleGroupValue = ToggleGroupValue> implements ControlValueAccessor {
  /** `multiple`: any number on, the value is a list in item order. `single`: one or none, the value is a string or `null`. */
  readonly type = input<ToggleGroupType>('multiple');
  /** The pressed items. Bind `[(value)]`, `[formField]`, `formControlName` or `ngModel`. */
  readonly value = model<V>(null as V);
  /** The pressed items now. Form writes land here without emitting `valueChange`. */
  readonly current = linkedSignal(() => this.value());
  /** Separate chips that wrap, or a compact track that scrolls sideways. */
  readonly variant = input<ToggleGroupVariant>('chips');
  /** 24, 28 or 32px tall; Classic 2px taller. At least 36px on touch screens. */
  readonly size = input<ToggleGroupSize>('md');
  /** Turns every item off and takes the group out of the tab order. */
  readonly disabled = input(false, { transform: booleanAttribute });
  /** Emitted when focus leaves the group, which marks a form field as touched. */
  readonly touch = output<void>();

  private readonly options = contentChildren(UiToggle, { descendants: true });
  readonly items = computed(() => this.options().filter((i) => i.ready()));
  readonly active = signal<UiToggle | null>(null);
  private readonly formDisabled = signal(false);
  readonly isDisabled = computed(() => this.disabled() || this.formDisabled());
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private onChange: (v: V) => void = () => {};
  private onTouched: () => void = () => {};

  readonly selected = computed(() => {
    const v = this.current();
    const list = v == null ? [] : typeof v === 'string' ? [v] : v;
    return new Set(this.type() === 'single' ? list.slice(0, 1) : list);
  });

  readonly tabStop = computed(() => {
    if (this.isDisabled()) return null;
    const items = this.items().filter((i) => !i.off());
    const active = this.active();
    return (active && items.includes(active) ? active : null) ?? items.find((i) => i.pressed()) ?? items[0] ?? null;
  });

  constructor() {
    afterNextRender(() => {
      const h = this.host;
      if (isDevMode() && !h.hasAttribute('aria-label') && !h.hasAttribute('aria-labelledby')) {
        console.warn('ui-toggle-group: name the group with aria-label or aria-labelledby.', h);
      }
    });
  }

  /** Turns one item on or off, as a click does. */
  toggle(item: UiToggle) {
    if (item.off()) return;
    this.active.set(item);
    const v = item.value();
    const set = this.selected();
    let next: ToggleGroupValue;
    if (this.type() === 'single') next = set.has(v) ? null : v;
    else {
      const on = new Set(set);
      if (!on.delete(v)) on.add(v);
      const known = this.items().map((i) => i.value());
      next = [...known.filter((k) => on.has(k)), ...[...on].filter((k) => !known.includes(k))];
    }
    this.current.set(next as V);
    this.value.set(next as V);
    this.onChange(next as V);
  }

  /** Moves focus to the tab stop: the last used item, else the first pressed one, else the first. */
  focus(options?: FocusOptions) {
    this.tabStop()?.el.focus(options);
  }

  protected key(e: KeyboardEvent) {
    const items = this.items().filter((i) => !i.off());
    const at = items.findIndex((i) => i.el === e.target);
    if (at < 0 || e.altKey || e.ctrlKey || e.metaKey) return;
    const rtl = this.host.ownerDocument.defaultView?.getComputedStyle(this.host).direction === 'rtl';
    const n = items.length;
    const to = (
      {
        ArrowDown: at + 1,
        ArrowUp: at - 1,
        ArrowRight: rtl ? at - 1 : at + 1,
        ArrowLeft: rtl ? at + 1 : at - 1,
        Home: 0,
        End: n - 1,
      } as Record<string, number>
    )[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const item = items[(to + n) % n];
    this.active.set(item);
    item.el.focus();
  }

  protected left(e: FocusEvent) {
    if (this.host.contains(e.relatedTarget as Node | null)) return;
    this.touch.emit();
    this.onTouched();
  }

  writeValue(v: V) {
    this.current.set(v ?? (null as V));
  }

  registerOnChange(fn: (v: V) => void) {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void) {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean) {
    this.formDisabled.set(disabled);
  }
}
