// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Filter Menu, from Ochre (https://ochreui.dev).
 * Needs ochre.css (the --ui-* tokens, .ui-btn-icon, .ui-sr and the shared keyframes), which `npx ochreui init` adds once.
 *
 * <ui-filter-menu [groups]="groups" [formField]="form.filters" />
 * Grouped checkbox filters in one card, with a removable chip per pick and Clear all.
 * The value is `{ [groupId]: optionId[] }`, via [(value)], signal forms, reactive forms or ngModel.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-filter-menu-width   widest the card grows (default 400px; Classic adds its 20px tray)
 *   --ui-filter-menu-radius  card corners (default 10px; Classic 20px)
 *   --ui-filter-menu-fill    checked box fill (default: blue; Classic: ink)
 *   --ui-checkbox-edge       unchecked box edge, shared with Checkbox (default: faint; var(--ui-border-input) gives 3:1)
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  computed,
  forwardRef,
  inject,
  input,
  isDevMode,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { FormValueControl } from '@angular/forms/signals';

export interface FilterOption {
  readonly id: string;
  readonly label: string;
  /** A small square before the label, any CSS color, such as `var(--ui-hue-green)`. */
  readonly color?: string;
}

export interface FilterGroup {
  readonly id: string;
  readonly label: string;
  readonly options: readonly FilterOption[];
  /** Put in front of this group's chips, such as "Priority: ". */
  readonly chipPrefix?: string;
}

/** Picked option ids per group id, in option order. Groups with nothing picked are left out. */
export type FilterValue = Readonly<Record<string, readonly string[]>>;

export interface FilterMenuLabels {
  heading: string;
  clearAll: string;
  remove: (chip: string) => string;
  more: (count: number, chips: readonly string[]) => string;
  less: string;
  picked: (count: number) => string;
  options: (count: number) => string;
  navigate: string;
  select: string;
  cleared: string;
  added: (chip: string) => string;
  removed: (chip: string) => string;
}

const LABELS: FilterMenuLabels = {
  heading: 'Filters',
  clearAll: 'Clear all',
  remove: (c) => `Remove ${c}`,
  more: (n, chips) => `+${n} more: ${chips.join(', ')}`,
  less: 'Show less',
  picked: (n) => (n === 1 ? '1 filter' : `${n} filters`),
  options: (n) => (n === 1 ? '1 option' : `${n} options`),
  navigate: 'to navigate',
  select: 'to select',
  cleared: 'All filters cleared',
  added: (c) => `${c} added`,
  removed: (c) => `${c} removed`,
};

interface Chip {
  readonly key: string;
  readonly group: FilterGroup;
  readonly option: FilterOption;
  readonly text: string;
}

interface Row {
  readonly key: string;
  readonly group: FilterGroup;
  readonly option?: FilterOption;
  readonly label: string;
}

const gKey = (g: FilterGroup) => `g\n${g.id}`;
const oKey = (g: FilterGroup, o: FilterOption) => `o\n${g.id}\n${o.id}`;
const EMPTY: FilterValue = {};

let nextId = 0;

const tray = (clean: string, delta: string) => `calc(${clean} + ${delta} * var(--_t))`;
const ms = (d: string) => `calc(${d} * var(--_m))`;
const CLIP = 'min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap';
const DROP = '0 1px 1px color-mix(in srgb, var(--ui-gray-1000) 6%, transparent)';
const ROW = `display: flex; align-items: center; inline-size: 100%; box-sizing: border-box; border-radius: ${tray('var(--ui-radius-sm)', '4px')}; text-align: start; transition: background-color calc(var(--_hd) * var(--_m)) var(--ui-ease-out)`;
const SOFT = 'color-mix(in srgb, var(--ui-text-muted) calc(40% * var(--_t)), var(--ui-text))';
const CHIP = `flex: none; display: inline-flex; align-items: center; gap: var(--ui-space-0-5); box-sizing: border-box; block-size: var(--_ch); padding-inline: ${tray('var(--ui-space-2)', '3px')} ${tray('3px', '1px')}; border-radius: ${tray('var(--ui-radius-sm)', '4px')}; background: var(--_cb); color: ${SOFT}; font: ${tray('var(--ui-text-sm)', '1px')} / ${tray('var(--ui-leading-xs)', '2.6px')} var(--ui-font-sans); font-weight: ${tray('var(--ui-weight-medium)', '-100')}`;
const SMALL = `font-size: ${tray('var(--ui-text-sm)', '0.5px')}; line-height: ${tray('var(--ui-leading-xs)', '2.6px')}`;
const COUNT = `flex: none; ${SMALL}; font-weight: var(--ui-weight-regular); font-variant-numeric: tabular-nums`;
const ICON = 'fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round';
const KEY = tray('var(--ui-space-4)', '6px');

/** Static geometry kept inline so the stylesheet stays under budget; --_t switches to Classic values. */
const S = {
  card: `padding: ${tray('0px', 'var(--ui-space-4)')} ${tray('0px', 'var(--ui-space-4)')} ${tray('0px', '10px')}; border-radius: var(--ui-filter-menu-radius, ${tray('10px', '10px')}); background: color-mix(in srgb, var(--ui-bg-surface) calc(100% * var(--_t)), transparent); box-shadow: 0 0 0 calc(1px * var(--_t)) var(--ui-hairline), 0 1px 2px color-mix(in srgb, var(--ui-gray-1000) calc(6% * var(--_t)), transparent)`,
  head: `display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-3); padding-block: ${tray('var(--ui-space-3)', '-12px')} ${tray('8px', '-8px')}; padding-inline: ${tray('var(--ui-space-4)', '-14px')} ${tray('10px', '-8px')}`,
  title: `${CLIP}; font-size: calc(var(--ui-text-md) + 1px); line-height: ${tray('var(--ui-leading-lg)', '-5.4px')}; font-weight: ${tray('var(--ui-weight-medium)', '100')}; letter-spacing: calc(-0.15px * var(--_t))`,
  clear: `flex: none; block-size: ${tray('var(--ui-control-h-sm)', '-1.4px')}; padding-inline: ${tray('var(--ui-space-2)', '-2px')}; border-radius: ${tray('var(--ui-radius-sm)', '2px')}; font-weight: ${tray('var(--ui-weight-medium)', '-100')}; transition: ${ms('160ms')} var(--ui-ease-out); transition-property: color, background-color, opacity`,
  chips: `display: grid; grid-template-rows: var(--_g); transition: grid-template-rows ${ms('320ms')} var(--ui-ease-out)`,
  clip: 'min-inline-size: 0; min-block-size: 0; overflow: clip',
  line: `position: relative; display: flex; flex-wrap: var(--_fw); gap: var(--_lg); padding: ${tray('0px', 'var(--ui-space-3)')} ${tray('var(--ui-space-4)', '-16px')} ${tray('var(--ui-space-3)', '-12px')}`,
  chip: CHIP,
  more: `${CHIP}; padding-inline: var(--ui-space-2)`,
  text: `${CLIP}; max-inline-size: 180px`,
  x: `--_s: var(--_xs); border-radius: ${tray('4px', '2px')}`,
  xIcon: `width: ${tray('var(--ui-icon-xs)', '2px')}; height: ${tray('var(--ui-icon-xs)', '2px')}; stroke-width: ${tray('1.25px', '0.25px')}`,
  list: `margin-inline: calc(-6px * var(--_t)); padding: ${tray('var(--ui-space-1)', '2px')} ${tray('var(--ui-space-1)', '-4px')} ${tray('var(--ui-space-1)', '-4px')}; border-block-start: calc(1px - 1px * var(--_t)) solid var(--ui-hairline)`,
  header: `${ROW}; block-size: ${tray('var(--ui-control-h-md)', '4px')}; padding-inline: ${tray('var(--ui-space-2)', '-2px')} var(--ui-space-2); gap: ${tray('var(--ui-space-2)', '-1px')}; font-size: ${tray('var(--ui-text-base)', '1px')}; font-weight: var(--ui-weight-medium)`,
  chevron: `flex: none; width: var(--ui-icon-md); height: var(--ui-icon-md); ${ICON}; stroke-width: ${tray('1.2px', '0.6px')}; rotate: calc(var(--_rot, -90deg) * var(--_dir)); transition: rotate ${ms('260ms')} var(--ui-ease-out)`,
  name: CLIP,
  count: `${COUNT}; color: var(--ui-text-placeholder)`,
  picked: `${COUNT}; margin-inline-start: auto; color: var(--ui-text-muted)`,
  body: `display: grid; grid-template-rows: var(--_g); padding-block: var(--_pb); transition: ${ms('320ms')} var(--ui-ease-out); transition-property: grid-template-rows, padding`,
  options: `min-block-size: 0; overflow: clip; opacity: var(--_o); transition: opacity ${ms('220ms')} var(--ui-ease-out)`,
  option: `${ROW}; block-size: ${tray('var(--ui-control-h-md)', '2px')}; padding-inline: ${tray('var(--ui-space-8)', '-26px')} ${tray('var(--ui-space-2)', '-2px')}; gap: ${tray('var(--ui-space-2)', '4px')}; color: ${SOFT}`,
  box: `flex: none; display: grid; place-items: center; box-sizing: border-box; width: var(--_bs); height: var(--_bs); border: ${tray('0.5px', '0.5px')} solid var(--_e); border-radius: ${tray('4px', '2px')}; background: var(--_bx); box-shadow: ${DROP}; color: var(--_ck, var(--ui-text-on-neutral)); transition: ${ms(tray('160ms', '20ms'))} var(--ui-ease-out); transition-property: background-color, border-color`,
  check: `width: ${tray('var(--ui-icon-xs)', '2px')}; height: ${tray('var(--ui-icon-xs)', '2px')}; ${ICON}; stroke-width: 2; stroke-dasharray: 1; stroke-dashoffset: var(--_k)`,
  hints: `display: var(--_hn, flex); align-items: center; justify-content: space-between; gap: var(--ui-space-3); box-sizing: border-box; block-size: ${tray('var(--ui-space-8)', '4px')}; padding: ${tray('0px', '10px')} ${tray('var(--ui-space-3)', '-4px')} ${tray('0px', '4px')}; border-block-start: calc(1px - 1px * var(--_t)) solid var(--ui-hairline); color: var(--ui-text-muted); ${SMALL}`,
  hint: `display: flex; align-items: center; gap: ${tray('2px', '4px')}`,
  hintText: `display: inline-block; order: 3; margin-inline-start: ${tray('4px', '-2px')}`,
  key: `display: inline-grid; place-items: center; box-sizing: border-box; width: ${KEY}; height: ${KEY}; border-radius: ${tray('4px', '2px')}; background: var(--ui-bg-surface); box-shadow: 0 0 0 ${tray('0.5px', '0.5px')} var(--ui-hairline), ${DROP}`,
  keyIcon: `width: ${tray('9px', '4px')}; height: ${tray('9px', '4px')}; ${ICON}; stroke-width: 1.4`,
} as const;

@Component({
  selector: 'ui-filter-menu',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => UiFilterMenu), multi: true }],
  host: {
    role: 'group',
    '[attr.aria-labelledby]': 'named ? null : uid + "t"',
    '[attr.aria-disabled]': 'off() || null',
    '[attr.data-tray]': 'tray() || null',
    '(focusout)': 'left($event)',
  },
  template: `
    <div class="card" [style]="S.card">
      <div [style]="S.head">
        <span dir="auto" [id]="uid + 't'" [title]="title()" [style]="S.title">{{ title() }}</span>
        <button type="button" class="clear" [style]="S.clear" [disabled]="off() || !chips().length" (click)="clearAll()">{{ t().clearAll }}</button>
      </div>
      <div [class.on]="chips().length" [style]="S.chips">
        <div [style]="S.clip">
          <div #line [class.wrap]="tray() || expanded()" [style]="S.line">
            @for (c of chips(); track c.key; let i = $index) {
              <span class="chip" [class.off]="!tray() && !expanded() && i >= fit()" [class.pop]="fresh() === c.key" [style]="S.chip">
                <span dir="auto" [title]="c.text" [style]="S.text">{{ c.text }}</span>
                <button type="button" class="ui-btn-icon x" [style]="S.x" [attr.aria-label]="t().remove(c.text)" [disabled]="off()" (click)="remove(c)">
                  <svg class="ui-icon" viewBox="0 0 12 12" aria-hidden="true" [style]="S.xIcon"><path d="M3.6 3.6l4.8 4.8M8.4 3.6 3.6 8.4" /></svg>
                </button>
              </span>
            }
            @if (!tray() && chips().length) {
              <button type="button" class="chip more" [style]="S.more" [class.off]="!expanded() && !overflow().length" [attr.aria-expanded]="expanded()" [disabled]="off()"
                [attr.aria-label]="expanded() ? null : t().more(overflow().length, overflow())" (click)="expanded.set(!expanded())">
                {{ expanded() ? t().less : '+' + (overflow().length || chips().length) }}
              </button>
            }
          </div>
        </div>
      </div>
      <div [style]="S.list" (keydown)="key($event)" (focusin)="landed($event)">
        @for (g of view(); track g.group.id; let gi = $index) {
          <section [attr.data-open]="g.open || null">
            <button type="button" class="row" [style]="S.header" [attr.data-key]="g.key" [tabindex]="stop() === g.key ? 0 : -1" [disabled]="off()"
              [attr.aria-expanded]="g.open" [attr.aria-controls]="uid + 'b' + gi" [attr.aria-describedby]="uid + 'd' + gi" (click)="setOpen(g.group, !g.open)">
              <svg viewBox="0 0 16 16" aria-hidden="true" [style]="S.chevron"><path d="M4.5 6.25 8 9.75l3.5-3.5" /></svg>
              <span dir="auto" [id]="uid + 'n' + gi" [title]="g.group.label" [style]="S.name">{{ g.group.label }}</span>
              <span aria-hidden="true" [style]="S.count">{{ g.group.options.length }}</span>
              @for (k of [g.count]; track 'k' + k) {
                @if (k) {<span dir="auto" aria-hidden="true" [class.pop]="live" [style]="S.picked">{{ t().picked(k) }}</span>}
              }
            </button>
            <span class="ui-sr" [id]="uid + 'd' + gi">{{ t().options(g.group.options.length) }}{{ g.count ? ', ' + t().picked(g.count) : '' }}</span>
            <div role="group" [id]="uid + 'b' + gi" [attr.aria-labelledby]="uid + 'n' + gi" [inert]="!g.open" [style]="S.body">
              <div [style]="S.options">
                @for (o of g.options; track o.key) {
                  <button type="button" role="checkbox" class="row" [style]="S.option" [attr.data-key]="o.key" [tabindex]="stop() === o.key ? 0 : -1" [disabled]="off()"
                    [attr.aria-checked]="o.on" (click)="toggle(g.group, o.option)">
                    <span class="box" aria-hidden="true" [style]="S.box"><svg viewBox="0 0 16 16" [style]="S.check"><path pathLength="1" d="M4.2 8.3l2.5 2.5 5.1-5.6" /></svg></span>
                    @if (o.option.color; as c) {<span class="sw" aria-hidden="true" [style.background]="c"></span>}
                    <span dir="auto" [title]="o.option.label" [style]="S.name">{{ o.option.label }}</span>
                  </button>
                }
              </div>
            </div>
          </section>
        }
      </div>
    </div>
    @if (hints() && groups().length) {
      <div aria-hidden="true" [style]="S.hints">
        <span [style]="S.hint">
          <kbd [style]="S.key + '; order: calc(2 * var(--_t))'"><svg viewBox="0 0 12 12" [style]="S.keyIcon"><path d="M6 9.5v-7M3 5.5l3-3 3 3" /></svg></kbd>
          <kbd [style]="S.key + '; order: 1'"><svg viewBox="0 0 12 12" [style]="S.keyIcon"><path d="M6 2.5v7M3 6.5l3 3 3-3" /></svg></kbd>
          <span class="ht" [style]="S.hintText">{{ t().navigate }}</span>
        </span>
        <span [style]="S.hint">
          <kbd [style]="S.key"><svg viewBox="0 0 12 12" [style]="S.keyIcon"><path d="M9.5 2.5v4h-7M4.5 4.5l-2 2 2 2" /></svg></kbd>
          <span class="ht" [style]="S.hintText">{{ t().select }}</span>
        </span>
      </div>
    }
    <span class="ui-sr" role="status">{{ message() }}</span>
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_m: var(--ui-motion-scale, 1);
      --_hd: calc(140ms + 20ms * var(--_t));
      --_on: var(--ui-filter-menu-fill, color-mix(in srgb, var(--ui-bg-neutral-solid) calc(100% * var(--_t)), var(--ui-hue-blue)));
      --_e: var(--ui-checkbox-edge, color-mix(in srgb, var(--ui-text) calc(26% - 12% * var(--_t)), transparent));
      --_bx: color-mix(in srgb, var(--ui-text) calc(6% * var(--_t)), var(--ui-bg-surface));
      --_bs: calc(14px + 6px * var(--_t));
      --_ch: calc(var(--ui-space-6) + 6px * var(--_t));
      --_xs: calc(18px + 4px * var(--_t));
      --_lg: calc(var(--ui-space-1) + 2px * var(--_t));
      --_cb: color-mix(in srgb, var(--ui-text) 8%, var(--ui-bg-surface));
      --_dir: 1;
      --_k: 1;
      --_g: 0fr;
      --_o: 0;
      --_pb: 0px;
      --_fw: nowrap;
      display: block;
      box-sizing: border-box;
      inline-size: 100%;
      max-inline-size: calc(var(--ui-filter-menu-width, 400px) + 20px * var(--_t));
      padding: calc(var(--ui-space-1-5) * var(--_t));
      border-radius: calc(var(--ui-filter-menu-radius, calc(10px + 10px * var(--_t))) + 4px * var(--_t));
      background: color-mix(in srgb, var(--ui-tray-bg) calc(100% * var(--_t)), var(--ui-bg-surface));
      box-shadow: 0 0 0 calc(0.5px - 0.5px * var(--_t)) var(--ui-hairline), 0 1px 2px color-mix(in srgb, var(--ui-gray-1000) calc(6% - 6% * var(--_t)), transparent);
      color: var(--ui-text);
      font: var(--ui-text-base) / calc(var(--ui-leading-base) - 1.4px * var(--_t)) var(--ui-font-sans);
    }
    :host(:dir(rtl)) { --_dir: -1; }
    :host([aria-disabled]) { opacity: var(--ui-disabled-opacity); }
    button { margin: 0; border: 0; background: none; color: inherit; font: inherit; cursor: pointer; }
    button:disabled { cursor: default; }
    button:focus-visible { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset-inset); }
    .clear { color: var(--ui-text-muted); }
    .clear:disabled { opacity: var(--ui-disabled-opacity); }
    @media (hover: hover) { .row:hover:not(:disabled), .clear:hover:not(:disabled), .more:hover, .x:hover:not(:disabled) { --_hd: calc(90ms + 70ms * var(--_t)); --_cb: color-mix(in srgb, var(--ui-text) 13%, var(--ui-bg-surface)); background: color-mix(in srgb, var(--ui-text) 6%, transparent); color: var(--ui-text); } }
    .on, [data-open] { --_g: 1fr; --_rot: 0deg; --_o: 1; --_pb: calc(2px * var(--_t)) calc(var(--ui-space-1) + 2px * var(--_t)); }
    section + section { margin-block-start: calc(2px * var(--_t)); }
    .sw { flex: none; inline-size: 8px; block-size: 8px; border-radius: 2px; forced-color-adjust: none; }
    .wrap { --_fw: wrap; }
    .off { position: absolute; visibility: hidden; }
    .x { color: color-mix(in srgb, var(--ui-text-muted) 80%, transparent); }
    .pop { animation: ui-pop calc(260ms * var(--_m)) var(--ui-ease-spring), ui-fade-in calc(200ms * var(--_m)) var(--ui-ease-out); }
    [aria-checked='true'] { --_e: var(--_on); --_bx: var(--_on); --_k: 0; }
    [aria-checked='true'] path { transition: stroke-dashoffset calc(240ms * var(--_m)) var(--ui-ease-out) calc(40ms * var(--_m)); }
    :host([data-tray]) .ht::first-letter { text-transform: uppercase; }
    @media (pointer: coarse) {
      :host { --_bs: calc(18px + 2px * var(--_t)); --_ch: var(--ui-space-8); --_xs: 26px; --_lg: var(--ui-space-2); --_hn: none; }
    }
    @media (forced-colors: active) {
      :host { --_e: CanvasText; --_bx: Canvas; --_on: Highlight; --_ck: HighlightText; }
      :host, .card, .chip { outline: 1px solid; outline-offset: -1px; }
      .card { outline-width: calc(1px * var(--_t)); }
      .box { forced-color-adjust: none; }
    }
  `,
})
export class UiFilterMenu implements ControlValueAccessor, FormValueControl<FilterValue> {
  /** The groups, top to bottom, each with its options. */
  readonly groups = input.required<readonly FilterGroup[]>();
  /** Picked option ids per group id. Bind `[(value)]`, `[formField]`, `formControlName` or `ngModel`. */
  readonly value = model<FilterValue>(EMPTY);
  /** Ids of the open groups. Leave it unset to start with the first group open. */
  readonly open = model<readonly string[] | undefined>(undefined);
  /** The title on top. Default: "Filters". */
  readonly heading = input<string>();
  /** Shows the keyboard hint row at the bottom. Hidden on touch screens either way. */
  readonly hints = input(true, { transform: booleanAttribute });
  /** Disables every control. Forms set it too. */
  readonly disabled = input(false, { transform: booleanAttribute });
  /** Words for the title, the buttons, the counts and the announcements, to translate them. */
  readonly labels = input<Partial<FilterMenuLabels>>({});
  /** Emits when focus leaves the menu. */
  readonly touch = output<void>();

  protected readonly S = S;
  protected readonly uid = `ui-fm-${nextId++}-`;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly doc = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly line = viewChild<ElementRef<HTMLElement>>('line');
  protected readonly named = this.host.hasAttribute('aria-label') || this.host.hasAttribute('aria-labelledby');
  private readonly formDisabled = signal(false);
  private readonly active = signal<string | undefined>(undefined);
  protected readonly tray = signal(false);
  protected readonly fit = signal(Infinity);
  protected readonly expanded = signal(false);
  protected readonly fresh = signal<string | undefined>(undefined);
  protected readonly message = signal('');
  protected live = false;
  private typed = '';
  private typedAt = 0;
  private onChange: (v: FilterValue) => void = () => {};
  private onTouched: () => void = () => {};

  protected readonly t = computed(() => ({ ...LABELS, ...this.labels() }));
  protected readonly title = computed(() => this.heading() ?? this.t().heading);
  readonly off = computed(() => this.disabled() || this.formDisabled());
  private readonly openIds = computed(() => new Set(this.open() ?? this.groups().slice(0, 1).map((g) => g.id)));

  protected readonly view = computed(() => {
    const value = this.value() ?? EMPTY;
    const open = this.openIds();
    return this.groups().map((group) => {
      const picked = new Set(value[group.id] ?? []);
      const options = group.options.map((option) => ({ option, key: oKey(group, option), on: picked.has(option.id) }));
      return { group, key: gKey(group), open: open.has(group.id), options, count: options.filter((o) => o.on).length };
    });
  });

  /** Picked options in group order, then option order. */
  protected readonly chips = computed<Chip[]>(() =>
    this.view().flatMap((g) =>
      g.options.filter((o) => o.on).map((o) => ({ key: o.key, group: g.group, option: o.option, text: (g.group.chipPrefix ?? '') + o.option.label })),
    ),
  );
  protected readonly overflow = computed(() => (this.tray() ? [] : this.chips().slice(this.fit()).map((c) => c.text)));

  /** Every reachable row, in arrow-key order: each header, then the options of open groups. */
  private readonly rows = computed<Row[]>(() =>
    this.view().flatMap((g) => [
      { key: g.key, group: g.group, label: g.group.label },
      ...(g.open ? g.options.map((o) => ({ key: o.key, group: g.group, option: o.option, label: o.option.label })) : []),
    ]),
  );
  /** The row that Tab lands on: the last one focused, or the first. */
  protected readonly stop = computed(() => {
    const rows = this.rows();
    const a = this.active();
    return rows.some((r) => r.key === a) ? a : rows[0]?.key;
  });

  constructor() {
    afterRenderEffect(() => {
      this.chips();
      this.expanded();
      this.measure();
    });
    afterNextRender(() => {
      this.live = true;
      const view = this.doc.defaultView;
      const ro = view?.ResizeObserver && new view.ResizeObserver(() => this.measure());
      ro?.observe(this.host);
      const line = this.line()?.nativeElement;
      if (line) ro?.observe(line);
      this.doc.fonts?.ready.then(() => this.measure());
      this.injector.get(DestroyRef).onDestroy(() => ro?.disconnect());
      if (isDevMode() && !this.named && !this.title().trim()) {
        console.warn('ui-filter-menu: give it a heading, or an aria-label that names the filters.', this.host);
      }
    });
  }

  /** Reads the look, and in Clean works out how many chips fit on one line before "+N". */
  private measure() {
    const line = this.line()?.nativeElement;
    const view = this.doc.defaultView;
    if (!line || !view) return;
    const tray = view.getComputedStyle(this.host).getPropertyValue('--ui-look-tray').trim() === '1';
    this.tray.set(tray);
    if (tray) return;
    const cs = view.getComputedStyle(line);
    const px = (v: string) => parseFloat(v) || 0;
    const room = line.clientWidth - px(cs.paddingLeft) - px(cs.paddingRight) + 0.5;
    const gap = px(cs.columnGap);
    if (room <= 1) return this.fit.set(Infinity);
    const z = line.offsetWidth / line.getBoundingClientRect().width || 1;
    const widths = [...line.querySelectorAll<HTMLElement>('.chip:not(.more)')].map((el) => el.getBoundingClientRect().width * z);
    if (widths.reduce((sum, w) => sum + w + gap, -gap) <= room) return this.fit.set(Infinity);
    let used = (line.querySelector('.more')?.getBoundingClientRect().width ?? 0) * z;
    let k = 0;
    while (k < widths.length && used + widths[k] + gap <= room) used += widths[k++] + gap;
    this.fit.set(k);
  }

  private commit(next: FilterValue, said: string) {
    this.value.set(next);
    this.onChange(next);
    this.message.set(this.message() === said ? `${said} ` : said);
  }

  protected toggle(group: FilterGroup, option: FilterOption) {
    if (this.off()) return;
    const value = this.value() ?? EMPTY;
    const cur = value[group.id] ?? [];
    const on = !cur.includes(option.id);
    const set = new Set(on ? [...cur, option.id] : cur.filter((id) => id !== option.id));
    const known = new Set(group.options.map((o) => o.id));
    const list = [...group.options.map((o) => o.id).filter((id) => set.has(id)), ...[...set].filter((id) => !known.has(id))];
    const next: Record<string, readonly string[]> = { ...value };
    if (list.length) next[group.id] = list;
    else delete next[group.id];
    const text = (group.chipPrefix ?? '') + option.label;
    this.fresh.set(on ? oKey(group, option) : undefined);
    this.commit(next, on ? this.t().added(text) : this.t().removed(text));
  }

  protected remove(chip: Chip) {
    const at = this.chips().indexOf(chip);
    this.toggle(chip.group, chip.option);
    afterNextRender(
      () => {
        const left = [...this.host.querySelectorAll<HTMLElement>('.chip:not(.off) > .x')];
        const next = left[Math.min(at, left.length - 1)];
        if (next) next.focus();
        else this.focusRow(this.stop());
      },
      { injector: this.injector },
    );
  }

  protected clearAll() {
    if (this.off()) return;
    this.focusRow(this.stop());
    const value = this.value() ?? EMPTY;
    const next: Record<string, readonly string[]> = { ...value };
    for (const g of this.groups()) {
      const known = new Set(g.options.map((o) => o.id));
      const rest = (value[g.id] ?? []).filter((id) => !known.has(id));
      if (rest.length) next[g.id] = rest;
      else delete next[g.id];
    }
    this.expanded.set(false);
    this.fresh.set(undefined);
    this.commit(next, this.t().cleared);
  }

  protected setOpen(group: FilterGroup, on: boolean) {
    const cur = [...this.openIds()];
    this.open.set(on ? [...cur.filter((id) => id !== group.id), group.id] : cur.filter((id) => id !== group.id));
    const a = this.rows().find((r) => r.key === this.active());
    if (!on && a?.option && a.group === group) this.active.set(gKey(group));
  }

  private focusRow(key: string | undefined) {
    if (key === undefined) return;
    this.active.set(key);
    [...this.host.querySelectorAll<HTMLElement>('[data-key]')].find((el) => el.dataset['key'] === key)?.focus();
  }

  protected landed(e: FocusEvent) {
    const key = (e.target as HTMLElement).dataset?.['key'];
    if (key) this.active.set(key);
  }

  protected key(e: KeyboardEvent) {
    const key = (e.target as HTMLElement).dataset?.['key'];
    const rows = this.rows();
    const i = rows.findIndex((r) => r.key === key);
    if (i < 0 || e.altKey || e.ctrlKey || e.metaKey) return;
    const row = rows[i];
    const last = rows.length - 1;
    const go = (to: number) => {
      e.preventDefault();
      this.focusRow(rows[to].key);
    };
    switch (e.key) {
      case 'ArrowDown':
        return go(Math.min(i + 1, last));
      case 'ArrowUp':
        return go(Math.max(i - 1, 0));
      case 'Home':
        return go(0);
      case 'End':
        return go(last);
      case 'ArrowRight':
      case 'ArrowLeft': {
        e.preventDefault();
        const rtl = (this.host.closest('[dir]')?.getAttribute('dir') ?? this.doc.defaultView?.getComputedStyle(this.host).direction) === 'rtl';
        const isOpen = this.openIds().has(row.group.id);
        if ((e.key === 'ArrowRight') !== rtl) {
          if (row.option) return;
          if (!isOpen) return this.setOpen(row.group, true);
          if (rows[i + 1]?.option) this.focusRow(rows[i + 1].key);
        } else if (row.option) {
          this.focusRow(gKey(row.group));
          this.setOpen(row.group, false);
        } else if (isOpen) this.setOpen(row.group, false);
        return;
      }
    }
    if (e.key.length !== 1 || e.key === ' ') return;
    const now = Date.now();
    this.typed = (now - this.typedAt > 600 ? '' : this.typed) + e.key.toLowerCase();
    this.typedAt = now;
    const from = this.typed.length > 1 ? i : i + 1;
    const hit = [...rows.slice(from), ...rows.slice(0, from)].find((r) => r.label.toLowerCase().startsWith(this.typed));
    if (hit) {
      e.preventDefault();
      this.focusRow(hit.key);
    }
  }

  protected left(e: FocusEvent) {
    if (this.host.contains(e.relatedTarget as Node)) return;
    this.onTouched();
    this.touch.emit();
  }

  writeValue(v: FilterValue | null) {
    this.value.set(v ?? EMPTY);
  }

  registerOnChange(fn: (v: FilterValue) => void) {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void) {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean) {
    this.formDisabled.set(disabled);
  }
}
