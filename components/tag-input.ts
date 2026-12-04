// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Tag Input, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens and shared keyframes), which `npx ochreui init` adds once.
 *
 * <ui-tag-input label="Invite people" avatar><input uiTagInput [formField]="form.emails" splitOnSpace [validate]="isEmail" /></ui-tag-input>
 * Your own <input> goes inside. The directive owns the list: what you type is a draft, and Enter, a comma,
 * a semicolon or Tab (Space with `splitOnSpace`) turns it into a chip. Pasting a list adds every piece at once.
 * Works with signal forms, reactive forms, ngModel or [(value)].
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-text-field-edge         resting edge (default: the hairline), shared with Text Field
 *   --ui-text-field-edge-hover   edge on hover
 *   --ui-text-field-edge-focus   edge while focused (default: the input border, 3:1 or more)
 *   --ui-text-field-radius       corners (default 7px; Classic 10px)
 *   --ui-tag-input-max-height    height after which the chips scroll (default: about six rows)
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
  forwardRef,
  inject,
  input,
  isDevMode,
  linkedSignal,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

export interface TagInputLabels {
  optional: string;
  /** Placeholder while there are no chips and the input has none of its own. */
  add: string;
  /** Placeholder once there is a chip. */
  addMore: string;
  /** Name of each ×. `{tag}` is replaced. */
  remove: string;
  added: string;
  /** After a paste. `{n}` is replaced. */
  addedMany: string;
  removed: string;
  duplicate: string;
  /** After a first Backspace on an empty field. */
  armed: string;
  /** When the cap stops an addition. `{n}` is replaced. */
  limit: string;
}

const LABELS: TagInputLabels = {
  optional: 'Optional',
  add: 'Add…',
  addMore: 'Add more…',
  remove: 'Remove {tag}',
  added: '{tag} added',
  addedMany: '{n} added',
  removed: '{tag} removed',
  duplicate: '{tag} is already in the list',
  armed: '{tag} selected. Press Backspace again to remove it.',
  limit: 'You can add up to {n}.',
};

let nextId = 0;

const fill = (text: string, tag: string | number) => text.replace(/\{(tag|n)\}/g, String(tag));
const bound = (v: unknown) => (v == null || v === '' ? undefined : Number(v));
const trimTag = (tag: string) => tag.trim();

/** Put it on the `<input>` inside a `<ui-tag-input>`. It owns the list of chips; the text in the input is a draft. */
@Directive({
  selector: 'input[uiTagInput]',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => UiTag), multi: true }],
  host: {
    class: 'ui-input',
    dir: 'auto',
    autocomplete: 'off',
    spellcheck: 'false',
    style: 'outline: 0; flex: 1 1 calc(var(--ui-space-10) * 2); box-sizing: border-box; min-inline-size: calc(var(--ui-space-10) * 2); block-size: var(--_row); padding-inline: var(--ui-space-1-5)',
    '[id]': 'id()',
    '[attr.name]': 'null',
    '[attr.maxlength]': 'charLimit() ?? null',
    '[attr.placeholder]': 'shownPlaceholder()',
    '[attr.aria-describedby]': 'describedBy()',
    '[attr.aria-invalid]': 'field.invalid() || null',
    '(input)': 'typed($event)',
    '(keydown)': 'key($event)',
    '(paste)': 'paste($event)',
    '(document:reset)': 'formReset($event)',
  },
})
export class UiTag implements ControlValueAccessor {
  /** The chips. Bind `[(value)]`, `[formField]`, `formControlName` or `ngModel`. */
  readonly value = model<string[]>([]);
  /** The chips shown, kept in step with `value` and with what a form writes, without echoing it back. */
  readonly list = linkedSignal(() => this.value());
  /** Checks a value before it becomes a chip. Return `true`, or the message to show. */
  readonly validate = input<(tag: string) => true | string>();
  /** Cleans a value before the check and the duplicate test, e.g. lower-casing an email. Default: trim. */
  readonly normalize = input<(tag: string) => string>(trimTag);
  /** Space also adds a chip. Right for emails and single words, wrong for labels with spaces. */
  readonly splitOnSpace = input(false, { transform: booleanAttribute });
  /** "Design" and "design" are two chips. By default they count as the same one. */
  readonly caseSensitive = input(false, { transform: booleanAttribute });
  /** At most this many chips; shows "3/10" under the field. Signal forms set it from `maxLength()` in the schema. */
  readonly maxLength = input<number | undefined, unknown>(undefined, { transform: bound });
  /** A character limit for what is typed, written in lower case: `maxlength="40"`. */
  readonly charLimit = input<number | undefined, unknown>(undefined, { alias: 'maxlength', transform: bound });
  /** Posts the chips with a native form, one hidden input each. Signal forms set it from the field. */
  readonly name = input<string>();
  /** Shown while there are no chips. Default "Add…". */
  readonly placeholder = input<string>();
  readonly id = input(`ui-tag-input-${nextId++}`);
  /** Your own descriptions, kept alongside the field's. Set it as `aria-describedby="…"`, not `[attr.aria-describedby]`. */
  readonly ariaDescribedby = input<string>(undefined, { alias: 'aria-describedby' });
  /** The values just added (one, or several from a paste). */
  readonly added = output<string[]>();
  /** The value just removed. */
  readonly removed = output<string>();

  readonly el = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  protected readonly field = inject(UiTagInput);
  private readonly injector = inject(Injector);
  private readonly destroy = inject(DestroyRef);
  readonly disabled = signal(false);
  readonly readOnly = signal(false);
  readonly armed = signal(false);
  readonly flash = signal<{ tag: string; n: number } | null>(null);
  readonly note = signal('');
  private readonly draft = signal('');
  private readonly rejected = signal('');
  private readonly over = signal(false);
  private flashes = 0;
  private initial: string[] = [];
  private onChange: (v: string[]) => void = () => {};
  private onTouched: () => void = () => {};

  readonly full = computed(() => this.maxLength() !== undefined && this.list().length >= this.maxLength()!);
  readonly issue = computed(
    () => this.rejected() || (this.over() && this.full() && this.draft().trim() ? fill(this.field.l().limit, this.maxLength()!) : ''),
  );
  readonly locked = computed(() => this.disabled() || this.readOnly());
  protected readonly shownPlaceholder = computed(() =>
    this.full() ? '' : this.list().length ? this.field.l().addMore : (this.placeholder() ?? this.field.l().add),
  );
  protected readonly describedBy = computed(
    () => [this.ariaDescribedby(), ...this.field.describers()].filter(Boolean).join(' ') || null,
  );

  constructor() {
    afterNextRender(() => {
      const el = this.el;
      this.initial = this.list();
      const read = () => {
        this.disabled.set(el.disabled);
        this.readOnly.set(el.readOnly);
      };
      read();
      const view = el.ownerDocument.defaultView;
      if (!view?.MutationObserver) return;
      const watch = new view.MutationObserver(read);
      watch.observe(el, { attributes: true, attributeFilter: ['disabled', 'readonly'] });
      this.destroy.onDestroy(() => watch.disconnect());
    });
  }

  private same(a: string, b: string) {
    return this.caseSensitive() ? a === b : a.toLocaleLowerCase() === b.toLocaleLowerCase();
  }

  private write(text: string) {
    if (this.el.value !== text) this.el.value = text;
    this.draft.set(text);
  }

  private set(list: string[]) {
    this.list.set(list);
    this.value.set(list);
    this.onChange(list);
  }

  private say(text: string) {
    this.note.set(this.note() === text ? text + ' ' : text);
  }

  /** Turns text into chips. `final` adds the last piece too; otherwise it stays as the draft. */
  commit(text = this.el.value, final = true) {
    const parts = text.split(this.splitOnSpace() ? /[,;\n\r\s]+/ : /[,;\n\r]+/);
    const tail = final ? '' : parts.pop()!.trimStart();
    const list = [...this.list()];
    const added: string[] = [];
    let left: string[] = [];
    let message = '';
    let over = false;
    let dup: string | undefined;
    for (let i = 0; i < parts.length; i++) {
      const tag = this.normalize()(parts[i]);
      if (!tag) continue;
      const known = list.find((t) => this.same(t, tag));
      if (known !== undefined) {
        dup = known;
        continue;
      }
      const ok = list.length >= (this.maxLength() ?? Infinity) ? null : (this.validate()?.(tag) ?? true);
      if (ok !== true) {
        [over, message, left] = [ok === null, ok ?? '', parts.slice(i)];
        break;
      }
      list.push(tag);
      added.push(tag);
    }
    this.write([...left.map((s) => s.trim()).filter(Boolean), ...(tail ? [tail] : [])].join(this.splitOnSpace() ? ' ' : ', '));
    this.rejected.set(message);
    this.over.set(over);
    if (dup !== undefined) this.blink(dup);
    if (!added.length) return;
    this.set(list);
    this.say(added.length === 1 ? fill(this.field.l().added, added[0]) : fill(this.field.l().addedMany, added.length));
    this.added.emit(added);
    afterNextRender(() => this.el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }), { injector: this.injector });
  }

  private blink(tag: string) {
    this.flash.set({ tag, n: this.flashes++ });
    this.say(fill(this.field.l().duplicate, tag));
  }

  /** Removes the chip at `index`. With `keyboard`, focus moves to the next chip (or the input) first. */
  removeAt(index: number, keyboard = false) {
    const list = this.list();
    const tag = list[index];
    if (tag === undefined || this.locked()) return;
    const next = keyboard && index + 1 < list.length ? this.field.chip(index + 1) : this.el;
    next?.focus();
    this.armed.set(false);
    this.set(list.filter((_, i) => i !== index));
    this.say(fill(this.field.l().removed, tag));
    this.removed.emit(tag);
  }

  protected typed(event: Event) {
    if ((event as InputEvent).isComposing) return;
    this.armed.set(false);
    this.rejected.set('');
    this.over.set(false);
    const text = this.el.value;
    if ((this.splitOnSpace() ? /[,;\n\r\s]/ : /[,;\n\r]/).test(text)) this.commit(text, false);
    else this.draft.set(text);
  }

  protected paste(event: ClipboardEvent) {
    const text = event.clipboardData?.getData('text') ?? '';
    if (this.locked() || !(this.splitOnSpace() ? /[,;\n\r\s]/ : /[,;\n\r]/).test(text.trim())) return;
    event.preventDefault();
    const el = this.el;
    this.commit(el.value.slice(0, el.selectionStart ?? 0) + text + el.value.slice(el.selectionEnd ?? el.value.length));
  }

  protected key(e: KeyboardEvent) {
    if (e.isComposing || this.locked()) return;
    const text = this.el.value;
    const armed = this.armed();
    if (e.key !== 'Backspace') this.armed.set(false);
    const back = this.field.rtl() ? 'ArrowRight' : 'ArrowLeft';
    switch (e.key) {
      case 'Enter':
        if (!text) return;
        e.preventDefault();
        return this.commit();
      case 'Tab':
        if (e.shiftKey || !text.trim()) return;
        this.commit();
        if (this.el.value) e.preventDefault();
        return;
      case 'Backspace': {
        const n = this.list().length;
        if (text || !n) return;
        e.preventDefault();
        if (armed) return this.removeAt(n - 1);
        this.armed.set(true);
        return this.say(fill(this.field.l().armed, this.list()[n - 1]));
      }
      case 'Escape':
        if (!text && !armed && !this.issue()) return;
        e.preventDefault();
        e.stopPropagation();
        this.write('');
        this.rejected.set('');
        this.over.set(false);
        return;
      case back:
        if (this.el.selectionStart || this.el.selectionEnd || !this.list().length) return;
        e.preventDefault();
        if (text.trim()) this.commit();
        this.field.chip(this.list().length - 1)?.focus();
    }
  }

  /** Keys on a chip's ×, which is the chip's focus stop. */
  chipKey(e: KeyboardEvent, index: number) {
    const n = this.list().length;
    const [back, fwd] = this.field.rtl() ? ['ArrowRight', 'ArrowLeft'] : ['ArrowLeft', 'ArrowRight'];
    const go = (target?: HTMLElement | null) => {
      e.preventDefault();
      target?.focus();
    };
    switch (e.key) {
      case back:
        return go(this.field.chip(Math.max(0, index - 1)));
      case fwd:
        return go(index + 1 < n ? this.field.chip(index + 1) : this.el);
      case 'Home':
        return go(this.field.chip(0));
      case 'End':
      case 'Escape':
        return go(this.el);
      case 'Backspace':
      case 'Delete':
        e.preventDefault();
        return this.removeAt(index, true);
      default:
        if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) this.el.focus();
    }
  }

  /** Focus left the whole field: add what was typed, and mark it touched. */
  leave() {
    this.armed.set(false);
    if (this.el.value.trim() && !this.locked()) this.commit();
    this.onTouched();
  }

  /** A native form reset puts back the chips it started with. */
  protected formReset(e: Event) {
    if (!(e.target as Element | null)?.contains?.(this.el)) return;
    setTimeout(() => {
      if (e.defaultPrevented) return;
      this.write('');
      this.rejected.set('');
      this.over.set(false);
      this.armed.set(false);
      if (this.list().join('\n') !== this.initial.join('\n')) this.set(this.initial);
    });
  }

  writeValue(v: unknown) {
    const list: string[] = [];
    for (const tag of Array.isArray(v) ? v.map(String) : []) if (!list.some((t) => this.same(t, tag))) list.push(tag);
    this.list.set(list);
    this.rejected.set('');
    this.over.set(false);
    this.armed.set(false);
  }

  registerOnChange(fn: (v: string[]) => void) {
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

@Component({
  selector: 'ui-tag-input',
  host: {
    '[attr.data-invalid]': 'invalid() || null',
    '[attr.data-readonly]': 'c()?.readOnly() || null',
    '[attr.data-disabled]': 'c()?.disabled() || null',
    '[style.opacity]': "c()?.disabled() ? 'var(--ui-disabled-opacity)' : null",
    '(focusout)': 'leave($event)',
  },
  template: `
    @if (label()) {
      <div style="display: flex; align-items: baseline; gap: var(--ui-space-1-5); padding-inline: calc(2px * var(--_t))">
        <label [for]="c()?.id()" style="font-weight: var(--ui-weight-medium)">{{ label() }}@if (optional()) {<span class="ui-sr"> ({{ l().optional }})</span>}</label>
        @if (optional()) {<span aria-hidden="true" [style]="SMALL">{{ l().optional }}</span>}
      </div>
    }
    <div #box class="box" [style]="BOX" (pointerdown)="focusInput($event)">
      @for (tag of tags(); track tag; let i = $index, last = $last) {
        <span class="chip" [title]="tag" [style]="CHIP" [style.padding-inline]="pad()" [attr.data-armed]="(last && c()?.armed()) || null">
          @if (avatar()) {<span aria-hidden="true" [style]="AV">{{ initial(tag) }}</span>}
          <span dir="auto" style="overflow: hidden; text-overflow: ellipsis">{{ tag }}</span>
          @if (editable()) {
            <button type="button" class="ui-btn-icon x" tabindex="-1" [attr.aria-label]="fmt(l().remove, tag)" (click)="c()?.removeAt(i, $event.detail === 0)" (keydown)="c()?.chipKey($event, i)">
              <svg class="ui-icon" viewBox="0 0 12 12" aria-hidden="true" style="width: var(--ui-space-2-5); height: var(--ui-space-2-5)"><path d="M3 3l6 6M9 3l-6 6" /></svg>
            </button>
          }
        </span>
      }
      <ng-content select="input" />
    </div>
    <div [style]="SMALL + '; display: flex; gap: var(--ui-space-3); padding-inline: calc(2px * var(--_t))'" [class.ui-sr]="!message() && cap() === undefined">
      <p #msg [id]="messageId" dir="auto" aria-live="polite" style="flex: 1; margin: 0" [style.color]="invalid() ? 'var(--ui-danger)' : null">{{ message() }}</p>
      @if (cap() !== undefined) {<span [style.color]="c()?.full() ? 'var(--ui-text)' : null" style="margin-inline-start: auto; font-variant-numeric: tabular-nums">{{ num.format(tags().length) }}/{{ num.format(cap()!) }}</span>}
    </div>
    <span class="ui-sr" role="status" [id]="liveId">{{ c()?.note() }}</span>
    @if (c()?.name(); as n) {
      @for (tag of tags(); track $index) {<input type="hidden" [name]="n" [value]="tag" />}
    }
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_h: calc(var(--ui-control-h-md) + var(--ui-space-1) * var(--_t));
      --_row: var(--ui-space-6);
      --_e: var(--ui-text-field-edge, var(--ui-hairline));
      --_w: calc(0.5px + 0.5px * var(--_t));
      --_d: calc(140ms * var(--ui-motion-scale));
      --_well: light-dark(var(--ui-bg-surface), color-mix(in srgb, var(--ui-text) calc(3.5% * (1 - var(--_t))), var(--ui-bg-surface)));
      --_fill: var(--_well);
      --_chip: light-dark(var(--ui-bg-subtle), color-mix(in srgb, var(--ui-bg-muted) calc(100% * (1 - var(--_t))), var(--ui-bg-subtle)));
      --ui-text-placeholder: light-dark(color-mix(in srgb, var(--ui-text-muted) 68%, var(--_fill)), color-mix(in srgb, var(--ui-text-muted) 57%, var(--_fill)));
      display: flex;
      flex-direction: column;
      gap: calc(var(--ui-space-1-5) + 1px * var(--_t));
      min-inline-size: 0;
      color: var(--ui-text);
      font: var(--ui-text-base) / var(--ui-leading-base) var(--ui-font-sans);
    }
    .box {
      background: var(--_fill);
      box-shadow: 0 0 0 var(--_w) var(--_e), 0 1px 2px color-mix(in srgb, var(--ui-gray-1000) 6%, transparent);
      font-size: calc(var(--ui-text-base) + 0.5px * var(--_t));
      cursor: text;
      transition: var(--_d) var(--ui-ease-out);
      transition-property: box-shadow, background;
    }
    @media (hover: hover) { .box:hover { --_e: var(--ui-text-field-edge-hover, color-mix(in srgb, var(--ui-text) 18%, transparent)); } }
    .box:focus-within { --_w: 1px; --_e: var(--ui-text-field-edge-focus, var(--ui-border-input)); }
    :host([data-invalid]) .box {
      --_w: 1px;
      --_e: color-mix(in srgb, var(--ui-danger) 42%, transparent);
      --_fill: color-mix(in srgb, var(--ui-danger-soft) calc(50% * var(--_t)), var(--_well));
    }
    :host([data-readonly]) .box { --_fill: var(--ui-bg-subtle); }
    :host([data-disabled]) .box { cursor: not-allowed; --_e: var(--ui-hairline); }
    .chip {
      background: var(--_chip);
      box-shadow: inset 0 0 0 var(--_cw, calc(0.5px + 0.5px * var(--_t))) var(--_cr, light-dark(var(--ui-border), color-mix(in srgb, var(--ui-border-strong) calc(100% * (1 - var(--_t))), var(--ui-border))));
      font-size: calc(var(--ui-text-code) + 0.5px * var(--_t));
      transition: var(--_d) var(--ui-ease-out);
      transition-property: background-color, box-shadow;
    }
    .chip:has(.x:focus-visible) { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    .chip[data-armed] { --_cw: 1px; --_cr: color-mix(in srgb, var(--ui-text) 8%, var(--ui-border)); background: light-dark(color-mix(in srgb, var(--ui-text) 6%, var(--_chip)), color-mix(in srgb, var(--ui-text) 9%, var(--_chip))); }
    .x { --_s: calc(var(--ui-space-5) - var(--ui-space-0-5)); color: color-mix(in srgb, var(--ui-text-muted) 74%, var(--_chip)); position: relative; border-radius: var(--ui-space-1); outline: 0 !important; transition-duration: var(--_d); }
    @media (hover: hover) { .chip .x:hover { background: light-dark(color-mix(in srgb, var(--ui-text) 12%, transparent), color-mix(in srgb, var(--ui-text) 15%, transparent)); } }
    .x::before { content: ''; position: absolute; inset: calc(var(--ui-space-1) * -1 - 1px); }
    @media (pointer: coarse) {
      :host { --_h: calc(var(--ui-space-8) + var(--ui-space-1-5) + var(--ui-space-1) * var(--_t)); --_row: calc(var(--ui-space-6) + var(--ui-space-1-5)); }
      .box { font-size: var(--ui-text-field-touch); }
      .chip { font-size: var(--ui-text-md); }
      .x { --_s: var(--ui-space-6); }
    }
    @media (forced-colors: active) {
      .box { border: 1px solid CanvasText; }
      .box:has(input:focus) { outline: 2px solid Highlight; }
      :host([data-invalid]) .box { outline: 1px solid CanvasText; }
      .chip { outline: 1px solid transparent; outline-offset: -1px; }
      .chip[data-armed] { outline: 2px solid Highlight; }
    }
  `,
})
export class UiTagInput {
  /** Shown above the field. Clicking it focuses the input. */
  readonly label = input<string>();
  /** A quiet line under the field. A message takes its place while there is one. */
  readonly hint = input<string>();
  /** Marks the field invalid and shows this message where the hint was. */
  readonly error = input<string | null | undefined>();
  /** Adds "Optional" after the label. */
  readonly optional = input(false, { transform: booleanAttribute });
  /** A small circle with the first letter on every chip, for people. */
  readonly avatar = input(false, { transform: booleanAttribute });
  /** Words for the tag, the buttons and the announcements, to translate them. */
  readonly labels = input<Partial<TagInputLabels>>({});

  protected readonly c = contentChild(UiTag);
  readonly l = computed(() => ({ ...LABELS, ...this.labels() }));
  protected readonly num = new Intl.NumberFormat(inject(LOCALE_ID));
  protected readonly messageId = `ui-tag-input-msg-${nextId++}`;
  protected readonly liveId = `${this.messageId}-live`;

  protected readonly tags = computed(() => this.c()?.list() ?? []);
  protected readonly cap = computed(() => this.c()?.maxLength());
  readonly invalid = computed(() => !!this.error() || !!this.c()?.issue());
  protected readonly message = computed(() => this.error() || this.c()?.issue() || this.hint() || '');
  protected readonly editable = computed(() => !!this.c() && !this.c()!.locked());
  readonly describers = computed(() => [this.message() ? this.messageId : '', this.liveId]);
  protected readonly pad = computed(() => {
    const [tight, roomy] = ['calc(var(--ui-space-1) - 1px)', 'var(--ui-space-2)'];
    return `${this.avatar() ? tight : roomy} ${this.editable() ? tight : roomy}`;
  });
  protected readonly BOX =
    'display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-1); box-sizing: border-box; min-block-size: var(--_h); max-block-size: var(--ui-tag-input-max-height, calc(var(--ui-space-6) * (6.5 + 0.5 * var(--_t)))); overflow-y: auto; scrollbar-width: thin; padding: calc(var(--ui-space-1) - 1px + 2px * var(--_t)) calc(var(--ui-space-1) + 2px * var(--_t)); border-radius: var(--ui-text-field-radius, calc(var(--ui-radius-sm) + 1px + 3px * var(--_t)))';
  protected readonly CHIP =
    'display: inline-flex; align-items: center; gap: calc(var(--ui-space-1) + 1px); box-sizing: border-box; max-inline-size: 100%; block-size: var(--_row); border-radius: calc(var(--ui-radius-sm) - 1px + 2px * var(--_t)); white-space: nowrap; cursor: default';
  protected readonly SMALL =
    'color: color-mix(in srgb, var(--ui-text-muted) 90%, var(--_fill)); font-size: calc(var(--ui-text-sm) + 0.5px * var(--_t)); line-height: calc(var(--ui-leading-xs) + 1px * var(--_t))';
  protected readonly AV =
    'display: grid; place-items: center; flex: none; inline-size: calc(var(--ui-space-5) - var(--ui-space-0-5)); block-size: calc(var(--ui-space-5) - var(--ui-space-0-5)); border-radius: 50%; background: color-mix(in srgb, var(--ui-text) 8%, transparent); color: color-mix(in srgb, var(--ui-text) 25%, var(--ui-text-muted)); font-size: calc(var(--ui-text-xs) - 1px); font-weight: var(--ui-weight-medium); line-height: 1';

  private readonly box = viewChild.required<ElementRef<HTMLElement>>('box');
  private readonly msg = viewChild<ElementRef<HTMLElement>>('msg');
  private readonly doc = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  constructor() {
    let shown: string | undefined;
    afterRenderEffect(() => {
      const text = this.message();
      const p = this.msg()?.nativeElement;
      const motion = this.motion();
      if (shown !== undefined && text !== shown && p?.animate && motion) {
        p.animate([{ opacity: 0, filter: 'blur(2px)', transform: 'translateY(-3px)' }, {}], { duration: 260 * motion, easing: this.sharp() });
      }
      shown = text;
    });
    let before: Set<string> | undefined;
    afterRenderEffect(() => {
      const tags = this.tags();
      const motion = this.motion();
      const chips = this.box().nativeElement.querySelectorAll<HTMLElement>('.chip');
      tags.forEach((tag, i) => {
        if (before && !before.has(tag) && motion && typeof chips[i]?.animate === 'function') this.pop(chips[i], motion);
      });
      before = new Set(tags);
    });
    let flashing: Animation[] = [];
    afterRenderEffect(() => {
      const f = this.c()?.flash();
      const chip = f && this.box().nativeElement.querySelectorAll<HTMLElement>('.chip')[untracked(this.tags).indexOf(f.tag)];
      const motion = untracked(() => this.motion());
      if (!chip?.animate || !motion) return;
      flashing.forEach((a) => a.cancel());
      const tint = {
        backgroundColor: 'light-dark(color-mix(in srgb, var(--ui-focus-ring) 10%, var(--_chip)), color-mix(in srgb, var(--ui-focus-ring) 18%, var(--_chip)))',
        boxShadow: 'inset 0 0 0 1px color-mix(in srgb, var(--ui-focus-ring) 15%, var(--ui-border))',
        easing: 'ease-out',
      };
      flashing = [
        chip.animate([{ easing: this.sharp() }, { ...tint, offset: 0.19 }, { ...tint, offset: 0.64 }, {}], 700 * motion),
        this.pop(chip, motion, 700 * motion),
      ];
    });
    afterNextRender(() => {
      const c = this.c();
      if (isDevMode() && c && !this.label() && !c.el.ariaLabel && !c.el.hasAttribute('aria-labelledby')) {
        console.warn('ui-tag-input: give it a label, or an aria-label on the input.', c.el);
      }
    });
  }

  /** The × of the chip at `index`, which is where keyboard focus goes for that chip. */
  chip(index: number) {
    return this.box().nativeElement.querySelectorAll<HTMLElement>('.x')[index] ?? null;
  }

  rtl() {
    return this.doc.defaultView?.getComputedStyle(this.host).direction === 'rtl';
  }

  protected fmt(text: string, tag: string) {
    return fill(text, tag);
  }

  protected initial(tag: string) {
    return [...tag.trim()][0]?.toLocaleUpperCase() ?? '';
  }

  protected focusInput(event: PointerEvent) {
    const el = this.c()?.el;
    const target = event.target as Element;
    if (!el || target === el || target.closest('button, a, input')) return;
    event.preventDefault();
    const chip = target.closest('.chip');
    const x = chip?.querySelector<HTMLElement>('.x');
    (x ?? el).focus();
  }

  protected leave(event: FocusEvent) {
    if (!this.host.contains(event.relatedTarget as Node | null)) this.c()?.leave();
  }

  private pop(chip: HTMLElement, motion: number, delay = 0) {
    return chip.animate([{ opacity: 0, filter: 'blur(2px)', transform: 'scale(0.85)' }, {}], { duration: 220 * motion, delay, easing: this.sharp() });
  }

  /** The sharp ease-out shared by the chip pop, the duplicate flash and the message swap. */
  private sharp() {
    return this.doc.defaultView?.getComputedStyle(this.host).getPropertyValue('--ui-ease-out').trim() || 'ease-out';
  }

  /** 0 under reduced motion, otherwise the app's motion scale (1 by default). */
  private motion() {
    const view = this.doc.defaultView;
    if (!view?.matchMedia || view.matchMedia('(prefers-reduced-motion: reduce)').matches) return 0;
    const scale = parseFloat(view.getComputedStyle(this.host).getPropertyValue('--ui-motion-scale'));
    return Number.isNaN(scale) ? 1 : scale;
  }
}
