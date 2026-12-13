// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Color Picker, from Ochre (https://ochreui.dev).
 * Needs ochre.css (`npx ochreui init`) and overlay.ts (`npx ochreui add overlay`).
 *
 * <button uiColorPicker label="Project color" [presets]="presets" align="end" [formField]="form.color"></button>
 * <ui-color-picker-panel alpha aria-label="Highlight color" [(value)]="highlight" />
 * A swatch button that opens a card with saturation and brightness, hue, optional opacity, a hex field and presets.
 * The value is a lowercase hex string (signal forms, reactive forms, ngModel or [(value)]); the panel is the card inline.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-color-picker-width        card width (default 256px; Classic 264px)
 *   --ui-color-picker-area-height  saturation and brightness area (default 148px; Classic 152px; touch 168px)
 *   --ui-color-picker-swatch       preset size (default 20px; Classic 22px; touch 28px)
 *   --ui-color-picker-thumb        area thumb (default 12px; touch 16px)
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  Directive,
  ElementRef,
  Injector,
  PLATFORM_ID,
  ViewContainerRef,
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  computed,
  effect,
  forwardRef,
  inject,
  input,
  inputBinding,
  isDevMode,
  linkedSignal,
  model,
  output,
  outputBinding,
  signal,
  untracked,
  type ComponentRef,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ControlValueAccessor, NG_VALUE_ACCESSOR, NgControl } from '@angular/forms';
import { FORM_FIELD } from '@angular/forms/signals';
import { OverlayDismiss, OverlayRef } from './overlay';

export type ColorPreset = string | { value: string; label: string };
export type ColorPickerSize = 'sm' | 'md';
export type ColorPickerSide = 'bottom' | 'top';
export type ColorPickerAlign = 'start' | 'end';

/** Hue 0 to 360; saturation, brightness and alpha 0 to 100. */
export interface ColorHsva {
  h: number;
  s: number;
  v: number;
  a: number;
}

export interface ColorPickerLabels {
  area: string;
  /** `{s}` and `{v}` are replaced by the percentages. */
  areaValue: string;
  hue: string;
  /** `{h}` is the angle, `{name}` one of `hueNames`. */
  hueValue: string;
  /** Red, orange, yellow, green, cyan, blue, purple, pink, red: below 15°, 45°, 70°, 165°, 195°, 255°, 290°, 335°, then up to 360°. */
  hueNames: readonly string[];
  opacity: string;
  /** `{a}` is the percentage. */
  opacityValue: string;
  hex: string;
  presets: string;
}

const LABELS: ColorPickerLabels = {
  area: 'Saturation and brightness',
  areaValue: 'Saturation {s}%, brightness {v}%',
  hue: 'Hue',
  hueValue: '{h}°, {name}',
  hueNames: ['red', 'orange', 'yellow', 'green', 'cyan', 'blue', 'purple', 'pink', 'red'],
  opacity: 'Opacity',
  opacityValue: '{a}%',
  hex: 'Hex color',
  presets: 'Presets',
};
const HUE_EDGES = [15, 45, 70, 165, 195, 255, 290, 335];
const DEFAULT = '#2f7bf6';

type Rgba = [number, number, number, number];

const clamp = (n: number, max = 100) => Math.min(max, Math.max(0, n));
const fill = (text: string, vars: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (all, k) => String(vars[k] ?? all));

/** Reads `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, `rgb()` and `rgba()`, with commas or spaces. Alpha is 0 to 100. */
function parse(text: string): Rgba | null {
  const s = text.trim().toLowerCase();
  const hex = /^#?([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/.exec(s)?.[1];
  if (hex) {
    const full = hex.length < 5 ? [...hex].map((c) => c + c).join('') : hex;
    const at = (i: number) => parseInt(full.slice(i, i + 2), 16);
    return [at(0), at(2), at(4), full.length > 6 ? at(6) / 2.55 : 100];
  }
  const m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*(?:[,/]\s*([\d.]+)(%?)\s*)?\)$/.exec(s);
  if (!m) return null;
  const a = m[4] === undefined ? 100 : m[5] ? +m[4] : +m[4] * 100;
  return [clamp(+m[1], 255), clamp(+m[2], 255), clamp(+m[3], 255), clamp(a)];
}

function rgbOf({ h, s, v }: ColorHsva): [number, number, number] {
  const at = (n: number) => {
    const k = (n + h / 60) % 6;
    return Math.round(2.55 * v * (1 - (s / 100) * Math.max(0, Math.min(k, 4 - k, 1))));
  };
  return [at(5), at(3), at(1)];
}

function hexOf([r, g, b, a]: Rgba, alpha: boolean) {
  const two = (n: number) => Math.round(n).toString(16).padStart(2, '0');
  const al = Math.round(a * 2.55);
  return `#${two(r)}${two(g)}${two(b)}${alpha && al < 255 ? two(al) : ''}`;
}

const toHex = (c: ColorHsva, alpha: boolean) => hexOf([...rgbOf(c), c.a], alpha);
const cssOf = (c: ColorHsva, alpha: boolean) => `rgb(${rgbOf(c).join(' ')} / ${alpha ? c.a : 100}%)`;

/** The color as HSV. A grey keeps the hue it had, and black keeps its saturation too. */
function hsvaOf([r, g, b, a]: Rgba, alpha: boolean, prev?: ColorHsva): ColorHsva {
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const next = { h: h * 60, s: max ? (d / max) * 100 : 0, v: max / 2.55, a: alpha ? a : 100 };
  if (prev && (!next.s || !next.v)) next.h = prev.h;
  if (prev && !next.v) next.s = prev.s;
  return next;
}

function read(text: string, alpha: boolean, prev?: ColorHsva): ColorHsva {
  if (prev && toHex(prev, alpha) === text) return prev;
  const c = parse(text);
  return c ? hsvaOf(c, alpha, prev) : (prev ?? hsvaOf(parse(DEFAULT)!, alpha));
}

/** The card body, shared by the picker's floating card and the panel. */
@Component({
  selector: 'ui-color-card',
  host: {
    '[style.--_hue]': 'hsva().h',
    '[style.--_c]': 'solid()',
    '[style.--_ca]': 'css()',
    '[attr.data-readonly]': 'readonly() || null',
  },
  template: `
    <div class="area" role="slider" tabindex="0" dir="ltr" [attr.aria-readonly]="readonly() || null" [style.cursor]="readonly() ? 'default' : null" aria-valuemin="0" aria-valuemax="100" [attr.aria-label]="t().area"
      [attr.aria-valuenow]="round(hsva().s)" [attr.aria-valuetext]="areaText()"
      style="block-size: var(--_ah); border-radius: calc(var(--ui-radius-sm) + 4px * var(--_t)); background: linear-gradient(transparent, black), linear-gradient(90deg, white, hsl(var(--_hue) 100% 50%)); cursor: crosshair"
      (pointerdown)="down($event, 0)" (pointermove)="move($event, 0)" (lostpointercapture)="drag = -1" (keydown)="key($event, 0)">
      <span class="thumb" [style.left.%]="hsva().s" [style.top.%]="100 - hsva().v" style="inline-size: var(--_at)"></span>
    </div>
    <div class="track" role="slider" tabindex="0" dir="ltr" [attr.aria-readonly]="readonly() || null" aria-orientation="horizontal" aria-valuemin="0" aria-valuemax="360"
      [attr.aria-label]="t().hue" [attr.aria-valuenow]="round(hsva().h)" [attr.aria-valuetext]="hueText()" [style.--_f]="hsva().h / 360"
      style="background: linear-gradient(90deg in hsl longer hue, red, red)"
      (pointerdown)="down($event, 1)" (pointermove)="move($event, 1)" (lostpointercapture)="drag = -1" (keydown)="key($event, 1)">
      <span class="thumb" style="background: hsl(var(--_hue) 100% 50%)"></span>
    </div>
    @if (alpha()) {
      <div style="display: flex; align-items: center; gap: var(--ui-space-2)">
        <div class="track" role="slider" tabindex="0" dir="ltr" [attr.aria-readonly]="readonly() || null" aria-orientation="horizontal" aria-valuemin="0" aria-valuemax="100"
          [attr.aria-label]="t().opacity" [attr.aria-valuenow]="round(hsva().a)" [attr.aria-valuetext]="alphaText()" [style.--_f]="hsva().a / 100"
          style="background: linear-gradient(90deg, transparent, var(--_c)), var(--_chk)"
          (pointerdown)="down($event, 2)" (pointermove)="move($event, 2)" (lostpointercapture)="drag = -1" (keydown)="key($event, 2)">
          <span class="thumb" style="background: linear-gradient(var(--_ca), var(--_ca)), var(--ui-bg-knob)"></span>
        </div>
        <span aria-hidden="true" style="min-inline-size: 4ch; color: var(--ui-text-muted); text-align: end">{{ round(hsva().a) }}%</span>
      </div>
    }
    <div style="display: flex; gap: var(--ui-space-2)">
      <span aria-hidden="true" style="flex: none; inline-size: var(--_h); block-size: var(--_h); border-radius: var(--_r); background: linear-gradient(var(--_ca), var(--_ca)), var(--_chk); box-shadow: var(--_in); forced-color-adjust: none"></span>
      <label class="field" [attr.data-invalid]="invalid() || null"
        style="flex: 1; display: flex; align-items: center; gap: var(--ui-space-0-5); box-sizing: border-box; block-size: var(--_h); min-inline-size: 0; padding-inline: calc(7px + 2px * var(--_t)); border: 1px solid transparent; border-radius: var(--_r); cursor: text">
        <span aria-hidden="true" style="color: var(--ui-text-muted)">#</span>
        <input class="ui-input" style="outline: 0" spellcheck="false" autocomplete="off" autocapitalize="off" [attr.aria-label]="t().hex"
          [attr.aria-invalid]="invalid() || null" [value]="text()" [readOnly]="readonly()" (input)="typed($event)" (keydown.enter)="enter($event)" (blur)="draft.set(null); invalid.set(false)" />
      </label>
    </div>
    @if (items().length) {
      <div role="radiogroup" [attr.aria-readonly]="readonly() || null" [attr.aria-label]="t().presets" style="display: flex; flex-wrap: wrap; gap: var(--_pg); padding: var(--ui-space-0-5)" (keydown)="presetKey($event)">
        @for (p of items(); track $index) {
          <button type="button" role="radio" [attr.aria-checked]="$index === checked()" [attr.aria-label]="p.label" [title]="p.label"
            [tabIndex]="$index === stop() ? 0 : -1" [style.--_c]="p.hex" (click)="choose($index)"></button>
        }
      </div>
    }
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_w: calc(0.5px + 0.5px * var(--_t));
      --_in: inset 0 0 0 var(--_w) var(--ui-hairline);
      --_h: calc(var(--ui-control-h-sm) + 4px * var(--_t));
      --_r: calc(var(--ui-radius-sm) + 3px * var(--_t));
      --_ah: var(--ui-color-picker-area-height, calc(148px + 4px * var(--_t)));
      --_at: var(--ui-color-picker-thumb, 12px);
      --_th: calc(10px + 2px * var(--_t));
      --_k: calc(14px + 2px * var(--_t));
      --_p: var(--ui-color-picker-swatch, calc(20px + 2px * var(--_t)));
      --_pg: var(--ui-space-2);
      --_chk: repeating-conic-gradient(var(--ui-bg-muted) 0 25%, var(--ui-bg-surface) 0 50%) 0 0 / 8px 8px;
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: calc(var(--ui-space-3) + 2px * var(--_t));
      padding: calc(11px + 2px * var(--_t));
      color: var(--ui-text);
      font: var(--ui-weight-medium) var(--ui-text-sm) / 20px var(--ui-font-mono);
    }
    [role='slider'] { position: relative; box-shadow: var(--_in); touch-action: none; forced-color-adjust: none; outline-offset: var(--ui-focus-offset); }
    .track { flex: 1; block-size: var(--_th); border-radius: var(--ui-radius-full); cursor: pointer; }
    :host([data-readonly]) .track { cursor: default; }
    .track::before { content: ''; position: absolute; inset: calc(var(--_th) / 2 - 10px) 0; }
    .thumb {
      position: absolute;
      aspect-ratio: 1;
      translate: -50% -50%;
      border-radius: 50%;
      background: var(--_c);
      box-shadow: 0 0 0 2px var(--ui-bg-knob), 0 0 0 2.5px color-mix(in srgb, var(--ui-gray-1000) 18%, transparent), 0 1px 4px color-mix(in srgb, var(--ui-gray-1000) 24%, transparent);
      pointer-events: none;
    }
    .track .thumb { top: 50%; left: calc(5px + (100% - 10px) * var(--_f)); inline-size: var(--_k); }
    [tabindex]:focus-visible { outline: var(--ui-focus-width) solid var(--ui-focus-ring); }
    .field {
      --_e: var(--ui-text-field-edge, var(--ui-hairline));
      box-shadow: 0 0 0 var(--_w) var(--_e), 0 1px 2px color-mix(in srgb, var(--ui-gray-1000) 6%, transparent);
      transition: box-shadow var(--ui-duration-2) var(--ui-ease-out);
    }
    @media (hover: hover) { .field:hover { --_e: var(--ui-text-field-edge-hover, color-mix(in srgb, var(--ui-text) 18%, transparent)); } }
    .field:focus-within { --_w: 1px; --_e: var(--ui-text-field-edge-focus, var(--ui-border-input)); box-shadow: 0 0 0 var(--_w) var(--_e); }
    .field[data-invalid] { --_e: color-mix(in srgb, var(--ui-danger) calc(60% + 10% * var(--_t)), transparent); }
    button {
      inline-size: var(--_p);
      aspect-ratio: 1;
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: var(--_c);
      box-shadow: var(--_in), 0 0 0 2px transparent, 0 0 0 3.5px transparent;
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
      forced-color-adjust: none;
      transition: var(--ui-duration-2) var(--ui-ease-out);
      transition-property: scale, box-shadow;
    }
    [aria-checked='true'] { box-shadow: var(--_in), 0 0 0 2px var(--_bg), 0 0 0 3.5px var(--_c); }
    @media (hover: hover) {
      button:hover { scale: calc(1 + 0.1 * var(--ui-motion-scale)); }
    }
    @media (pointer: coarse) {
      :host {
        --_ah: var(--ui-color-picker-area-height, calc(168px + 8px * var(--_t)));
        --_at: var(--ui-color-picker-thumb, 16px);
        --_th: 14px;
        --_k: 20px;
        --_p: var(--ui-color-picker-swatch, 28px);
        --_pg: var(--ui-space-2-5);
        gap: 14px;
      }
      input { font-size: var(--ui-text-field-touch); }
    }
    @media (forced-colors: active) {
      [aria-checked='true']:not(:focus-visible) { outline: 2px solid CanvasText; outline-offset: 2px; }
    }
  `,
})
class UiColorCard {
  readonly hsva = input.required<ColorHsva>();
  readonly alpha = input(false);
  readonly presets = input<readonly ColorPreset[]>([]);
  readonly labels = input<Partial<ColorPickerLabels>>({});
  readonly readonly = input(false);
  readonly pick = output<ColorHsva>();

  protected readonly t = computed(() => ({ ...LABELS, ...this.labels() }));
  protected readonly round = Math.round;
  protected readonly solid = computed(() => cssOf(this.hsva(), false));
  protected readonly css = computed(() => cssOf(this.hsva(), this.alpha()));
  private readonly hex = computed(() => toHex(this.hsva(), this.alpha()));
  protected readonly draft = signal<string | null>(null);
  protected readonly invalid = signal(false);
  protected readonly text = computed(() => this.draft() ?? this.hex().slice(1, 7).toUpperCase());
  protected readonly items = computed(() =>
    this.presets().flatMap((p) => {
      const { value, label } = typeof p === 'string' ? { value: p, label: '' } : p;
      const c = parse(value);
      if (!c) return [];
      const hex = hexOf(c, this.alpha());
      return [{ hex, label: label || hex.toUpperCase() }];
    }),
  );
  protected readonly checked = computed(() => this.items().findIndex((p) => p.hex === this.hex()));
  protected readonly stop = computed(() => Math.max(0, this.checked()));
  protected readonly areaText = computed(() => fill(this.t().areaValue, { s: Math.round(this.hsva().s), v: Math.round(this.hsva().v) }));
  protected readonly hueText = computed(() => {
    const h = Math.round(this.hsva().h);
    const i = HUE_EDGES.findIndex((edge) => h < edge);
    return fill(this.t().hueValue, { h, name: this.t().hueNames[i < 0 ? HUE_EDGES.length : i] ?? '' });
  });
  protected readonly alphaText = computed(() => fill(this.t().opacityValue, { a: Math.round(this.hsva().a) }));
  protected drag = -1;

  private apply(text: string) {
    const c = parse(text);
    if (c) this.pick.emit(hsvaOf(c, this.alpha(), this.hsva()));
    return !!c;
  }

  /** 0 is the area, 1 the hue, 2 the opacity. The thumb follows the pointer, even outside the card. */
  protected down(e: PointerEvent, kind: number) {
    if (e.button || this.readonly()) return;
    const el = e.currentTarget as HTMLElement;
    e.preventDefault();
    el.setPointerCapture?.(e.pointerId);
    el.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    this.drag = kind;
    this.move(e, kind);
  }

  protected move(e: PointerEvent, kind: number) {
    if (this.drag !== kind) return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const c = this.hsva();
    if (!kind) {
      this.pick.emit({ ...c, s: clamp(((e.clientX - r.left) / r.width) * 100), v: clamp(100 - ((e.clientY - r.top) / r.height) * 100) });
      return;
    }
    const f = clamp((e.clientX - r.left - 5) / (r.width - 10), 1);
    this.pick.emit(kind === 1 ? { ...c, h: f * 360 } : { ...c, a: f * 100 });
  }

  protected key(e: KeyboardEvent, kind: number) {
    if (this.readonly()) return;
    const c = this.hsva();
    const n = e.shiftKey ? 10 : 1;
    const d: Record<string, [number, number]> = {
      ArrowLeft: [-n, 0],
      ArrowRight: [n, 0],
      ArrowUp: [0, n],
      ArrowDown: [0, -n],
      PageUp: [0, 10],
      PageDown: [0, -10],
    };
    const step = d[e.key];
    let next: ColorHsva;
    if (!kind) {
      const s = e.key === 'Home' ? 0 : e.key === 'End' ? 100 : step ? Math.round(c.s) + step[0] : NaN;
      if (Number.isNaN(s)) return;
      next = { ...c, s: clamp(s), v: clamp(Math.round(c.v) + (step?.[1] ?? 0)) };
    } else {
      const [k, max] = kind === 1 ? (['h', 360] as const) : (['a', 100] as const);
      const v = e.key === 'Home' ? 0 : e.key === 'End' ? max : step ? Math.round(c[k]) + (step[0] || step[1]) : NaN;
      if (Number.isNaN(v)) return;
      next = { ...c, [k]: clamp(v, max) };
    }
    e.preventDefault();
    this.pick.emit(next);
  }

  /** Six or eight digits and rgb() apply as you type; three digits wait for Enter. */
  protected typed(e: Event) {
    if ((e as InputEvent).isComposing) return;
    const text = (e.target as HTMLInputElement).value;
    this.draft.set(text);
    this.invalid.set(false);
    if (/^#?([\da-f]{6}|[\da-f]{8})$|^rgba?\(/i.test(text.trim())) this.apply(text);
  }

  protected enter(e: Event) {
    if ((e as KeyboardEvent).isComposing) return;
    if (this.apply((e.target as HTMLInputElement).value)) this.draft.set(null);
    else this.invalid.set(true);
  }

  protected choose(i: number) {
    if (this.readonly()) return;
    const p = this.items()[i];
    if (p) this.apply(p.hex);
  }

  protected presetKey(e: KeyboardEvent) {
    if (this.readonly()) return;
    const group = e.currentTarget as HTMLElement;
    const total = this.items().length;
    const back = group.ownerDocument.defaultView?.getComputedStyle(group).direction === 'rtl' ? -1 : 1;
    const moves: Record<string, number> = { ArrowRight: back, ArrowDown: 1, ArrowLeft: -back, ArrowUp: -1 };
    const i = e.key === 'Home' ? 0 : e.key === 'End' ? total - 1 : e.key in moves ? (this.stop() + moves[e.key] + total) % total : -1;
    if (i < 0) return;
    e.preventDefault();
    this.choose(i);
    (group.children[i] as HTMLElement | undefined)?.focus();
  }
}

/** Shared by the picker and the panel: the value, its HSV state and the form wiring. */
@Directive()
export abstract class UiColorControl implements ControlValueAccessor {
  /** Lowercase `#rrggbb`, or `#rrggbbaa` with `alpha` below 100%. Also reads `#rgb`, uppercase and `rgb()`. Bind `[(value)]`, `[formField]`, `formControlName` or `ngModel`. */
  readonly value = model(DEFAULT);
  /** Adds the opacity slider and its percentage. Without it, opacity in an incoming value is dropped. */
  readonly alpha = input(false, { transform: booleanAttribute });
  /** Round swatches under the sliders. A label is read out and shown as the tooltip; a plain string reads as its hex. */
  readonly presets = input<readonly ColorPreset[]>([]);
  /** Words read out by screen readers, to translate them. */
  readonly labels = input<Partial<ColorPickerLabels>>({});
  readonly disabled = input(false, { transform: booleanAttribute });
  /** Shows the color without letting it change: the button won't open, the panel won't take input. Signal forms set it from the schema. */
  readonly readonly = input(false, { transform: booleanAttribute });

  protected readonly formDisabled = signal(false);
  readonly isDisabled = computed(() => this.disabled() || this.formDisabled());
  protected readonly locked = computed(() => this.isDisabled() || this.readonly());
  private readonly current = linkedSignal(() => this.value());
  protected readonly hsva = linkedSignal<{ text: string; alpha: boolean }, ColorHsva>({
    source: () => ({ text: this.current(), alpha: this.alpha() }),
    computation: ({ text, alpha }, prev) => read(text, alpha, prev?.value),
  });
  /** The color now, normalized: lowercase `#rrggbb` or `#rrggbbaa`. */
  readonly hex = computed(() => toHex(this.hsva(), this.alpha()));
  protected onChange: (v: string) => void = () => {};
  protected onTouched: () => void = () => {};

  protected pick(next: ColorHsva) {
    if (this.readonly()) return;
    this.hsva.set(next);
    const hex = toHex(next, this.alpha());
    if (hex === this.current()) return;
    this.current.set(hex);
    this.value.set(hex);
    this.onChange(hex);
  }

  writeValue(v: unknown) {
    this.current.set(typeof v === 'string' ? v : DEFAULT);
  }

  registerOnChange(fn: (v: string) => void) {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void) {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean) {
    this.formDisabled.set(disabled);
  }
}

/** The floating card: the top-layer host of the picker's card body. */
@Component({
  selector: 'ui-color-picker-card',
  imports: [UiColorCard],
  host: {
    popover: 'manual',
    tabindex: '-1',
    role: 'dialog',
    '[id]': 'cardId()',
    '[attr.aria-label]': 'label()',
  },
  template: `<ui-color-card [hsva]="hsva()" [alpha]="alpha()" [presets]="presets()" [labels]="labels()" (pick)="pick.emit($event)" />`,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_bg: var(--ui-bg-overlay);
      --_y: 0;
      position: fixed;
      inset: auto;
      z-index: var(--ui-z-popover);
      box-sizing: border-box;
      inline-size: var(--ui-color-picker-width, calc(256px + 8px * var(--_t)));
      max-inline-size: calc(100vw - 16px);
      max-block-size: calc(100dvh - 16px);
      margin: 0;
      padding: 0;
      overflow: auto;
      overscroll-behavior: contain;
      border: 1px solid transparent;
      border-radius: calc(var(--ui-radius-lg) + 4px * var(--_t));
      outline: none;
      background: var(--_bg);
      box-shadow: var(--ui-shadow-md);
      color: var(--ui-text);
      transition: var(--ui-duration-3) var(--ui-ease-out);
      transition-property: opacity, scale, translate;
    }
    :host(:not([data-open])) { display: none !important; }
    :host([data-side='top']) { --_y: 4px; }
    :host([data-side='bottom']) { --_y: -4px; }
    :host([data-enter]) { opacity: 0; scale: 0.96; translate: 0 var(--_y); transition: none; }
  `,
})
class UiColorPickerCard {
  readonly hsva = input.required<ColorHsva>();
  readonly alpha = input(false);
  readonly presets = input<readonly ColorPreset[]>([]);
  readonly labels = input<Partial<ColorPickerLabels>>({});
  readonly label = input('');
  readonly cardId = input('');
  readonly pick = output<ColorHsva>();
}

let nextId = 0;

/** Put it on your own `<button>`: it draws the swatch and the hex, and opens the card next to it. */
@Component({
  selector: 'button[uiColorPicker]',
  exportAs: 'uiColorPicker',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => UiColorPicker), multi: true }],
  host: {
    type: 'button',
    '[attr.aria-haspopup]': "readonly() ? null : 'dialog'",
    '[attr.aria-expanded]': 'readonly() ? null : open()',
    '[attr.data-readonly]': 'readonly() || null',
    '[attr.aria-controls]': 'open() ? cardId : null',
    '[attr.aria-label]': 'ariaLabel() ?? (showValue() ? null : label() + ": " + face())',
    '[attr.name]': 'null',
    '[attr.data-size]': 'size()',
    '[attr.data-bare]': '!showValue() || null',
    '[style.--_c]': 'swatch()',
    '[disabled]': 'isDisabled()',
    '(click)': 'toggle()',
    '(keydown.arrowdown)': 'arrow($event)',
    '(blur)': 'open() || onTouched()',
  },
  template: `<span class="sw" aria-hidden="true"></span>@if (showValue()) {<span class="hex"><span class="ui-sr">{{ label() }}: </span>{{ face() }}</span>}@if (name()) {<input type="hidden" [name]="name()" [value]="hex()" />}`,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_e: var(--ui-text-field-edge, var(--ui-hairline));
      --_w: calc(0.5px + 0.5px * var(--_t));
      --_h: calc(var(--ui-control-h-sm) + 4px * var(--_t));
      --_s: calc(16px + 2px * var(--_t));
      display: inline-flex;
      flex-shrink: 0;
      align-items: center;
      gap: var(--ui-space-1-5);
      box-sizing: border-box;
      block-size: var(--_h);
      margin: 0;
      padding-block: 0;
      padding-inline: calc(5px + 2px * var(--_t)) calc(9px + 2px * var(--_t));
      border: 1px solid transparent;
      border-radius: calc(var(--ui-radius-sm) + 3px * var(--_t));
      background: var(--ui-bg-overlay);
      box-shadow: 0 0 0 var(--_w) var(--_e), 0 1px 2px color-mix(in srgb, var(--ui-gray-1000) 6%, transparent);
      color: var(--ui-text);
      font: var(--ui-weight-medium) var(--ui-text-sm) / 20px var(--ui-font-mono);
      white-space: nowrap;
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
      transition: box-shadow var(--ui-duration-2) var(--ui-ease-out);
    }
    :host([aria-expanded='true']) { --_e: var(--ui-text-field-edge-hover, color-mix(in srgb, var(--ui-text) 18%, transparent)); }
    @media (hover: hover) { :host(:hover) { --_e: var(--ui-text-field-edge-hover, color-mix(in srgb, var(--ui-text) 18%, transparent)); } }
    :host(:focus-visible) { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    :host(:disabled) { --_e: var(--ui-hairline); opacity: var(--ui-disabled-opacity); cursor: not-allowed; }
    :host([data-readonly]) { --_e: var(--ui-text-field-edge, var(--ui-hairline)); cursor: default; }
    :host([data-size='sm']) { --_h: calc(var(--ui-control-h-sm) - 4px + 4px * var(--_t)); --_s: calc(14px + 2px * var(--_t)); padding-inline: calc(4px + 2px * var(--_t)) calc(7px + 2px * var(--_t)); }
    :host([data-bare]) { justify-content: center; inline-size: var(--_h); padding: 0; }
    .sw { flex: none; inline-size: var(--_s); block-size: var(--_s); border-radius: calc(4px + 2px * var(--_t)); background: var(--_c); box-shadow: inset 0 0 0 var(--_w) var(--ui-hairline); forced-color-adjust: none; }
  `,
})
export class UiColorPicker extends UiColorControl {
  /** Shows the card. Bind `[(open)]`: it turns false on the button, a press outside, Escape or Tab out. True from the start opens it without moving focus. */
  readonly open = model(false);
  /** Names the button ("Project color: #2F7BF6") and the card. */
  readonly label = input('Color');
  /** The hex next to the swatch. Off gives a square, swatch-only button. */
  readonly showValue = input(true, { transform: booleanAttribute });
  /** 28 or 24px tall; Classic 32 or 28px. Taller on touch screens. */
  readonly size = input<ColorPickerSize>('md');
  /** Preferred side. It flips when the other side has more room. */
  readonly side = input<ColorPickerSide>('bottom');
  /** Which edges line up. Start is the left edge, or the right one in right-to-left pages. Switches when it would stick out. */
  readonly align = input<ColorPickerAlign>('start');
  /** Submits the hex with a native form, through a hidden input. */
  readonly name = input<string>();
  readonly ariaLabel = input<string>(undefined, { alias: 'aria-label' });

  protected readonly cardId = `ui-color-picker-${nextId++}-card`;
  protected readonly face = computed(() => this.hex().toUpperCase());
  protected readonly swatch = computed(() => cssOf(this.hsva(), this.alpha()));

  private readonly el = inject<ElementRef<HTMLButtonElement>>(ElementRef).nativeElement;
  private readonly vcr = inject(ViewContainerRef);
  private readonly doc = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private card?: ComponentRef<UiColorPickerCard>;
  private overlay?: OverlayRef;
  private reason?: OverlayDismiss;
  private shown = false;
  private first = true;
  private initial = '';
  private readonly injector = inject(Injector);

  constructor() {
    super();
    const destroy = inject(DestroyRef);
    afterRenderEffect(() => {
      const on = this.open() && !this.locked();
      untracked(() => this.sync(on));
    });
    afterRenderEffect(() => {
      this.side();
      this.align();
      untracked(() => this.overlay?.place());
    });
    effect(() => {
      if (this.locked() && untracked(this.open)) this.open.set(false);
    });
    afterNextRender(() => {
      this.initial = this.hex();
      const root = this.el.getRootNode();
      const reset = (e: Event) => this.reset(e);
      root.addEventListener('reset', reset);
      destroy.onDestroy(() => root.removeEventListener('reset', reset));
      if (isDevMode() && !this.label() && !this.ariaLabel() && !this.el.hasAttribute('aria-labelledby')) {
        console.warn('button[uiColorPicker]: give it a label or an aria-label.', this.el);
      }
    });
    destroy.onDestroy(() => this.overlay?.hide(false));
  }

  toggle() {
    if (this.locked()) return;
    if (this.open()) this.dismiss('trigger');
    else this.open.set(true);
  }

  protected arrow(e: Event) {
    if (this.open() || this.locked()) return;
    e.preventDefault();
    this.open.set(true);
  }

  /** A native form reset puts back the first color; signal forms end pristine, form directives reset their own. */
  protected reset(e: Event) {
    if (e.target !== this.el.form) return;
    setTimeout(() => {
      if (e.defaultPrevented) return;
      const opts = { self: true, optional: true } as const;
      const signalField = this.injector.get(FORM_FIELD, null, opts);
      if (signalField) return signalField.state().reset(this.initial);
      if (!(this.injector.get(NgControl, null, opts) as { formDirective?: unknown } | null)?.formDirective) this.pick(read(this.initial, this.alpha(), this.hsva()));
    });
  }

  private dismiss(reason: OverlayDismiss) {
    if (!this.open()) return;
    this.reason = reason;
    this.open.set(false);
  }

  private sync(on: boolean) {
    const focus = !this.first;
    this.first = false;
    if (!this.browser) return;
    if (!on) {
      if (!this.shown) return;
      const reason = this.reason;
      this.reason = undefined;
      this.shown = false;
      this.overlay?.hide(reason !== 'outside' && reason !== 'focus-out');
      this.onTouched();
      return;
    }
    if (!this.card) {
      this.card = this.vcr.createComponent(UiColorPickerCard, {
        bindings: [
          inputBinding('hsva', this.hsva),
          inputBinding('alpha', this.alpha),
          inputBinding('presets', this.presets),
          inputBinding('labels', this.labels),
          inputBinding('label', this.label),
          inputBinding('cardId', () => this.cardId),
          outputBinding<ColorHsva>('pick', (c) => this.pick(c)),
        ],
      });
      this.overlay = new OverlayRef(this.card.location.nativeElement, this.doc, {
        anchor: () => this.el,
        trigger: () => this.el,
        side: () => this.side(),
        align: () => this.align(),
        offset: () => 6,
        dismiss: (reason) => this.dismiss(reason),
      });
    }
    this.card.changeDetectorRef.detectChanges();
    this.shown = true;
    this.overlay!.show(focus);
  }
}

/** The same card without the button, placed right in a form or a settings page. Name it with `aria-label`. */
@Component({
  selector: 'ui-color-picker-panel',
  imports: [UiColorCard],
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => UiColorPickerPanel), multi: true }],
  host: {
    role: 'group',
    '[attr.aria-disabled]': 'isDisabled() || null',
    '[attr.data-readonly]': 'readonly() || null',
    '[inert]': 'isDisabled()',
    '(focusout)': 'left($event)',
  },
  template: `<ui-color-card [hsva]="hsva()" [alpha]="alpha()" [presets]="presets()" [labels]="labels()" [readonly]="readonly()" (pick)="pick($event)" />`,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_bg: var(--ui-bg-surface);
      display: block;
      box-sizing: border-box;
      inline-size: min(var(--ui-color-picker-width, calc(256px + 8px * var(--_t))), 100%);
      border: 1px solid transparent;
      border-radius: calc(var(--ui-radius-lg) + 4px * var(--_t));
      background: var(--_bg);
      box-shadow: var(--ui-shadow-sm);
    }
    :host([aria-disabled]) { opacity: var(--ui-disabled-opacity); }
  `,
})
export class UiColorPickerPanel extends UiColorControl {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  constructor() {
    super();
    afterNextRender(() => {
      if (isDevMode() && !this.el.hasAttribute('aria-label') && !this.el.hasAttribute('aria-labelledby')) {
        console.warn('ui-color-picker-panel: give it an aria-label or an aria-labelledby.', this.el);
      }
    });
  }

  protected left(e: FocusEvent) {
    if (!this.el.contains(e.relatedTarget as Node | null)) this.onTouched();
  }
}
