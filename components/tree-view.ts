// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Tree View, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens), which `npx ochreui init` adds once.
 *
 * <ui-tree-view aria-label="Project files" [items]="files" [(expanded)]="open" [(value)]="selectedId" (picked)="openFile($event.node)">
 *   <ng-template uiTreeIcon let-node let-open="open"><svg class="ui-icon" viewBox="0 0 16 16">…</svg></ng-template>
 * </ui-tree-view>
 * Folders and files, or any hierarchy, where one row is picked. Branches open with a height glide,
 * guides mark open branches, and the arrow keys, Home/End, Enter, Space, * and typeahead work as in a desktop tree.
 * The picked id works with [(value)], signal forms, reactive forms and ngModel.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-tree-row-h          row height (default 28px; Classic 32px; on touch screens 36px, Classic 40px)
 *   --ui-tree-indent         indent per level (default 16px; Classic and touch 18px)
 *   --ui-tree-hover-bg       row under the pointer
 *   --ui-tree-selected-bg    the picked row
 *   --ui-tree-chevron        chevrons at rest (default: faint)
 *   --ui-tree-guide          guide under an open branch
 *   --ui-tree-guide-active   guide of the branch that holds the picked row
 */
import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  Directive,
  ElementRef,
  TemplateRef,
  afterNextRender,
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
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import type { FormValueControl } from '@angular/forms/signals';

export interface TreeNode<T = unknown> {
  /** Unique across the whole tree. */
  id: string;
  label: string;
  /** A quiet detail at the end of the row, such as "12 KB" or a count. Read as the row's description. */
  meta?: string;
  disabled?: boolean;
  /** Any array, even an empty one, makes the node a branch. */
  children?: readonly TreeNode<T>[];
  /** A free key your `uiTreeIcon` template can switch on. */
  icon?: string;
  data?: T;
}

export interface TreeViewLabels {
  /** Shown inside an open branch with no children. */
  empty: string;
}

export interface TreeIconContext<T = unknown> {
  $implicit: TreeNode<T>;
  open: boolean;
  selected: boolean;
}

export interface TreePick<T = unknown> {
  id: string;
  node: TreeNode<T>;
}

interface Row {
  node: TreeNode;
  depth: number;
  parent: string | null;
}

const LABELS: TreeViewLabels = { empty: 'Empty' };
const TYPEAHEAD_MS = 700;

let nextId = 0;

/** Flattens the rows a reader can reach: every root, and the children of open branches. */
function visibleRows(nodes: readonly TreeNode[], open: ReadonlySet<string>, depth = 1, parent: string | null = null, out: Row[] = []) {
  for (const node of nodes) {
    out.push({ node, depth, parent });
    if (node.children && open.has(node.id)) visibleRows(node.children, open, depth + 1, node.id, out);
  }
  return out;
}

/** Every node by id, with its parent, whether it is shown or not. */
function index(nodes: readonly TreeNode[], parent: string | null = null, out = new Map<string, { node: TreeNode; parent: string | null; n: number }>()) {
  for (const node of nodes) {
    if (isDevMode() && out.has(node.id)) console.warn(`ui-tree-view: the id "${node.id}" is used twice; ids must be unique across the tree.`);
    out.set(node.id, { node, parent, n: out.size });
    if (node.children) index(node.children, node.id, out);
  }
  return out;
}

/** Put it on an `<ng-template>` inside `<ui-tree-view>` to draw each row's icon. It gets the node, `open` and `selected`. */
@Directive({ selector: 'ng-template[uiTreeIcon]' })
export class UiTreeIcon {
  readonly template = inject<TemplateRef<TreeIconContext>>(TemplateRef);

  static ngTemplateContextGuard(_dir: UiTreeIcon, ctx: unknown): ctx is TreeIconContext {
    return true;
  }
}

@Component({
  selector: 'ui-tree-view',
  imports: [NgTemplateOutlet],
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => UiTreeView), multi: true }],
  host: {
    role: 'tree',
    '[attr.aria-disabled]': 'off() || null',
    '[attr.aria-invalid]': 'invalid() || null',
    '[attr.data-no-guides]': '!guides() || null',
    '(keydown)': 'key($event)',
    '(focusin)': 'entered($event)',
    '(focusout)': 'left($event)',
  },
  template: `
    <ng-template #level let-nodes let-depth="depth">
      @for (node of nodes; track node.id; let i = $index, count = $count) {
        @let open = isOpen(node);
        @let selected = node.id === current();
        @let n = uid + '-' + (ids().get(node.id)?.n ?? i);
        <li role="treeitem" style="list-style: none; outline: 0" [attr.data-id]="node.id" [attr.aria-level]="depth" [attr.aria-posinset]="i + 1" [attr.aria-setsize]="count"
          [attr.aria-selected]="selected" [attr.aria-expanded]="node.children ? open : null" [attr.aria-disabled]="node.disabled || null"
          [attr.aria-labelledby]="n + 'l'" [attr.aria-describedby]="node.meta ? n + 'm' : null" [tabIndex]="node.id === stop() ? 0 : -1">
          <div class="row" [style.--_d]="depth - 1" (click)="pick(node)" (mousedown)="node.disabled && $event.preventDefault()" (pointerenter)="tip($event, node)"
            style="display: flex; align-items: center; gap: var(--_g); box-sizing: border-box; block-size: var(--_h); padding-inline: var(--_x) var(--_p); border-radius: calc(var(--ui-radius-sm) + 2px * var(--_t)); background: var(--_s, var(--_v, #0000)); cursor: var(--_cur, pointer); user-select: none; -webkit-tap-highlight-color: transparent; scroll-margin-block: var(--ui-space-1-5); transition: background-color var(--_k)">
            <span class="chev" aria-hidden="true" (click)="chevron($event, node)" style="color: var(--_c, var(--_f)); transition: color var(--_k)">
              @if (node.children) {
                <svg class="ui-icon" viewBox="0 0 16 16" style="inline-size: calc(var(--ui-icon-xs) + 2px * var(--_t)); stroke-width: 2; scale: var(--_r, 1) 1; rotate: calc(var(--_o, 0) * 90deg * var(--_r, 1)); transition: rotate calc(200ms * var(--ui-motion-scale)) var(--ui-ease-out)"><path d="M6 3.5 10.5 8 6 12.5" /></svg>
              }
            </span>
            <span class="ico" aria-hidden="true" style="margin-inline-end: var(--ui-space-1); color: var(--_ic, var(--_n))">
              @if (icon(); as t) {
                <ng-container *ngTemplateOutlet="t.template; context: { $implicit: node, open, selected }" />
              } @else {
                <svg class="ui-icon" viewBox="0 0 16 16"><path [attr.d]="node.children ? (open ? folderOpen : folder) : file" /></svg>
              }
            </span>
            <span class="label" [id]="n + 'l'" style="flex: 1; min-inline-size: 0; font-weight: var(--_w, var(--ui-weight-regular))"><span dir="auto">{{ node.label }}</span></span>
            @if (node.meta) {
              <span class="meta" [id]="n + 'm'" dir="auto" style="flex: none; max-inline-size: 45%; margin-inline-start: var(--ui-space-2); color: var(--_mc, color-mix(in srgb, var(--ui-text-muted) 90%, transparent)); line-height: var(--ui-leading-xs); font-variant-numeric: tabular-nums">{{ node.meta }}</span>
            }
          </div>
          @if (node.children) {
            <div class="fold" [attr.data-open]="open || null">
              <ul role="group" [style.--_d]="depth - 1" [attr.data-near]="node.id === near() || null" style="position: relative; min-block-size: 0; margin: 0; padding: 0; overflow: hidden">
                @if (seen().has(node.id)) {
                  @if (node.children.length) {
                    <ng-container *ngTemplateOutlet="level; context: { $implicit: node.children, depth: depth + 1 }" />
                  } @else {
                    <li role="none" class="empty" [style.--_d]="depth"
                      style="display: flex; align-items: center; block-size: var(--_h); padding-inline-start: calc(var(--_x) + var(--ui-icon-md) + var(--_g)); color: var(--ui-text-muted); list-style: none">{{ t().empty }}</li>
                  }
                }
              </ul>
            </div>
          }
        </li>
      }
    </ng-template>
    <div role="none" style="container-type: inline-size"><ng-container *ngTemplateOutlet="level; context: { $implicit: items(), depth: 1 }" /></div>
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_h: var(--ui-tree-row-h, calc(var(--ui-control-h-sm) + 4px * var(--_t)));
      --_p: calc(var(--ui-space-1-5) + 2px * var(--_t));
      --_i: var(--ui-tree-indent, calc(var(--ui-space-4) + 2px * var(--_t)));
      --_g: calc(var(--ui-space-1) + 1px * var(--_t));
      --_k: calc(90ms * var(--ui-motion-scale)) var(--ui-ease-out);
      --_m: calc(220ms * var(--ui-motion-scale));
      --_n: color-mix(in srgb, var(--ui-icon) 75%, transparent);
      --_f: var(--ui-tree-chevron, rgb(from var(--ui-text-muted) r g b / calc(0.45 + var(--_t) * (0.265 - 0.32 * r / 255))));
      display: block;
      color: var(--ui-text);
      font: calc(var(--ui-text-base) + 0.5px * var(--_t)) / var(--ui-leading-base) var(--ui-font-sans);
    }
    :host::before { content: 'x x x x x x x x' / ''; display: block; block-size: 0; overflow: hidden; font-size: 0; word-spacing: calc(360px / 7); }
    :host([aria-disabled]) { opacity: var(--ui-disabled-opacity); pointer-events: none; }
    :host(:dir(rtl)) { --_r: -1; }
    .row, .empty { --_x: min(calc(var(--_p) + var(--_i) * var(--_d)), 45%); }
    @media (hover: hover) {
      li:not([aria-disabled]) > .row:hover { --_c: var(--_n); --_v: var(--ui-tree-hover-bg, rgb(from var(--ui-text) r g b / calc(0.028 + 0.012 * var(--_t) + 0.017 * r / 255))); }
    }
    [aria-selected='true'] > .row {
      --_s: var(--ui-tree-selected-bg, rgb(from var(--ui-text) r g b / calc(0.059 + 0.033 * r / 255)));
      --_ic: var(--ui-icon-active);
      --_w: calc(var(--ui-weight-regular) + 100 * var(--_t));
    }
    [aria-expanded='true'] > .row { --_o: 1; }
    [aria-disabled] > .row { --_cur: not-allowed; opacity: var(--ui-disabled-opacity); }
    li:focus-visible > .row { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset-inset); }
    .chev, .ico { display: grid; place-items: center; flex: none; inline-size: var(--ui-icon-md); block-size: var(--ui-icon-md); }
    .ico ::ng-deep svg { inline-size: 100%; block-size: 100%; }
    .label, .meta { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
    .meta, .empty { font-size: calc(var(--ui-text-sm) + 0.5px * var(--_t)); }
    .fold { display: grid; grid-template-rows: 0fr; visibility: hidden; transition: grid-template-rows var(--_m) var(--ui-ease-out), visibility 0s var(--_m); }
    [data-open] { grid-template-rows: 1fr; visibility: inherit; transition-delay: 0s; }
    [role='group']::before {
      content: '';
      position: absolute;
      inset-block: var(--ui-space-0-5);
      inset-inline-start: calc(min(calc(var(--_p) + var(--_i) * var(--_d)), 45%) + var(--ui-space-2) - 0.5px);
      border-inline-start: 1px solid var(--ui-tree-guide, rgb(from var(--ui-text) r g b / calc(0.077 + 0.014 * r / 255)));
      transition: border-color calc(160ms * var(--ui-motion-scale)) var(--ui-ease-out);
    }
    [data-near]::before { border-color: var(--ui-tree-guide-active, rgb(from var(--ui-text) r g b / calc(0.215 + 0.048 * r / 255))); }
    :host([data-no-guides]) [role='group']::before { content: none; }
    @container (inline-size < 140px) { .meta { display: none; } }
    @media (pointer: coarse) { :host { --_i: var(--ui-tree-indent, calc(var(--ui-space-4) + 2px)); } }
    @media (forced-colors: active) {
      [aria-selected='true'] > .row { forced-color-adjust: none; --_s: SelectedItem; --_c: SelectedItemText; --_ic: SelectedItemText; --_mc: SelectedItemText; color: SelectedItemText; }
      @media (hover: hover) { .row:hover { outline: 1px dashed CanvasText; outline-offset: -1px; } }
      [aria-disabled] > .row { color: GrayText; }
    }
  `,
})
export class UiTreeView implements ControlValueAccessor, FormValueControl<string | null> {
  /** The nodes at the top level. Ids must be unique across the whole tree. */
  readonly items = input.required<readonly TreeNode[]>();
  /** Ids of the open branches. Bind `[(expanded)]`, or set it once to open some at the start. */
  readonly expanded = model<readonly string[]>([]);
  /** The picked row's id, or `null`. Bind `[(value)]`, `[formField]`, `formControlName` or `ngModel`. */
  readonly value = model<string | null>(null);
  /** The picked row, after a click, Enter or Space, also when it was picked already. Not after a form write. */
  readonly picked = output<TreePick>();
  /** Lines under open branches; the one holding the picked row is darker. */
  readonly guides = input(true, { transform: booleanAttribute });
  /** Turns the whole tree off, as a form control. */
  readonly disabled = input(false, { transform: booleanAttribute });
  /** Sets `aria-invalid`; the message belongs in the field around the tree. Signal forms set it. */
  readonly invalid = input(false, { transform: booleanAttribute });
  /** Words to translate: `empty`. */
  readonly labels = input<Partial<TreeViewLabels>>({});
  /** Emitted when focus leaves the tree. */
  readonly touch = output<void>();

  protected readonly uid = `ui-tree-${nextId++}`;
  protected readonly folder = 'M2 4.5A1.5 1.5 0 0 1 3.5 3h2.4l1.6 1.5h5A1.5 1.5 0 0 1 14 6v5.5a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 11.5z';
  protected readonly folderOpen =
    'M2 11.5v-7A1.5 1.5 0 0 1 3.5 3h2.4l1.6 1.5h4A1.5 1.5 0 0 1 13 6v1M2 11.5 3.7 7.9A1.5 1.5 0 0 1 5 7h8.3a.8.8 0 0 1 .7 1.1l-1.5 3.8a1.5 1.5 0 0 1-1.4 1.1h-7.6A1.5 1.5 0 0 1 2 11.5z';
  protected readonly file = 'M9 2H4.5A1.5 1.5 0 0 0 3 3.5v9A1.5 1.5 0 0 0 4.5 14h7a1.5 1.5 0 0 0 1.5-1.5V6zM9 2v4h4';

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly icon = contentChild(UiTreeIcon);
  protected readonly t = computed(() => ({ ...LABELS, ...this.labels() }));
  /** The picked id now. Form writes land here without emitting `valueChange` or `picked`. */
  readonly current = linkedSignal(() => this.value());
  private readonly formDisabled = signal(false);
  protected readonly off = computed(() => this.disabled() || this.formDisabled());
  private readonly open = computed(() => new Set(this.expanded()));
  /** Branches opened at least once: their rows are rendered from then on, so they can glide closed. */
  protected readonly seen = linkedSignal<ReadonlySet<string>, ReadonlySet<string>>({
    source: this.open,
    computation: (open, prev) => new Set([...(prev?.value ?? []), ...open]),
  });
  protected readonly ids = computed(() => index(this.items()));
  /** The rows a reader can reach, in order. The keyboard works on this list. */
  readonly visible = computed(() => visibleRows(this.items(), this.open()));
  private readonly usable = computed(() => this.visible().filter((r) => !r.node.disabled));
  /** The branch whose guide is darker: the one that directly holds the picked row. */
  protected readonly near = computed(() => this.ids().get(this.current() ?? '')?.parent ?? null);
  private readonly active = signal<string | null>(null);
  protected readonly stop = computed(() => {
    if (this.off()) return null;
    const rows = this.usable();
    const has = (id: string | null) => id !== null && rows.some((r) => r.node.id === id);
    const [a, c] = [this.active(), this.current()];
    return has(a) ? a : has(c) ? c : (rows[0]?.node.id ?? null);
  });

  private typed = '';
  private typedAt = 0;
  private onChange: (v: string | null) => void = () => {};
  private onTouched: () => void = () => {};

  constructor() {
    afterNextRender(() => {
      const el = this.host;
      if (isDevMode() && !el.hasAttribute('aria-label') && !el.hasAttribute('aria-labelledby')) {
        console.warn('ui-tree-view: give it an aria-label or aria-labelledby that names the tree.', el);
      }
    });
  }

  protected isOpen(node: TreeNode) {
    return !!node.children && this.open().has(node.id);
  }

  /** Focuses the row with the tab stop: the last one used, else the picked one, else the first. */
  focus(options?: FocusOptions) {
    const id = this.stop();
    if (id !== null) this.li(id)?.focus(options);
  }

  /** Opens or closes a branch. Closing around the focused row moves focus up to the branch. */
  setOpen(id: string, open: boolean) {
    const node = this.ids().get(id)?.node;
    if (!node?.children || (open && node.disabled) || this.open().has(id) === open) return;
    this.expanded.set(open ? [...this.expanded(), id] : this.expanded().filter((x) => x !== id));
    if (open || !this.inside(this.active(), id)) return;
    const had = this.host.contains(this.host.ownerDocument.activeElement);
    this.active.set(id);
    if (had) this.li(id)?.focus();
  }

  private inside(id: string | null, branch: string) {
    for (let p = this.ids().get(id ?? '')?.parent; p; p = this.ids().get(p)?.parent) if (p === branch) return true;
    return false;
  }

  private li(id: string) {
    return Array.from(this.host.querySelectorAll<HTMLElement>('li[role=treeitem]')).find((el) => el.dataset['id'] === id);
  }

  private select(node: TreeNode) {
    if (node.id !== this.current()) {
      this.current.set(node.id);
      this.value.set(node.id);
      this.onChange(node.id);
    }
    this.picked.emit({ id: node.id, node });
  }

  protected pick(node: TreeNode) {
    if (node.disabled || this.off()) return;
    this.select(node);
    if (node.children) this.setOpen(node.id, !this.open().has(node.id));
  }

  protected chevron(e: MouseEvent, node: TreeNode) {
    if (!node.children) return;
    e.stopPropagation();
    if (!node.disabled && !this.off()) this.setOpen(node.id, !this.open().has(node.id));
  }

  /** The native tooltip only when the label is cut off. */
  protected tip(e: PointerEvent, node: TreeNode) {
    const label = (e.currentTarget as HTMLElement).querySelector<HTMLElement>('.label');
    if (!label) return;
    if (label.scrollWidth > label.clientWidth) label.title = node.label;
    else label.removeAttribute('title');
  }

  private move(id: string) {
    this.active.set(id);
    const li = this.li(id);
    li?.focus({ preventScroll: true });
    li?.querySelector('.row')?.scrollIntoView?.({ block: 'nearest' });
  }

  protected entered(e: FocusEvent) {
    const id = (e.target as HTMLElement).dataset?.['id'];
    if (id !== undefined && !this.ids().get(id)?.node.disabled) this.active.set(id);
  }

  protected left(e: FocusEvent) {
    if (this.host.contains(e.relatedTarget as Node | null)) return;
    this.onTouched();
    this.touch.emit();
  }

  protected key(e: KeyboardEvent) {
    if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || this.off()) return;
    const id = (e.target as HTMLElement).dataset?.['id'];
    const rows = this.usable();
    const i = rows.findIndex((r) => r.node.id === id);
    const row = rows[i];
    if (!row) return;
    const { node } = row;
    const open = this.open().has(node.id);
    const rtl = this.host.ownerDocument.defaultView?.getComputedStyle(this.host).direction === 'rtl';
    const typing = this.typed !== '' && Date.now() - this.typedAt < TYPEAHEAD_MS;
    let to: Row | undefined;
    switch (e.key) {
      case 'ArrowDown':
        to = rows[i + 1];
        break;
      case 'ArrowUp':
        to = rows[i - 1];
        break;
      case 'Home':
        to = rows[0];
        break;
      case 'End':
        to = rows[rows.length - 1];
        break;
      case rtl ? 'ArrowLeft' : 'ArrowRight':
        if (!node.children) break;
        if (!open) this.setOpen(node.id, true);
        else if (rows[i + 1]?.parent === node.id) to = rows[i + 1];
        break;
      case rtl ? 'ArrowRight' : 'ArrowLeft':
        if (node.children && open) this.setOpen(node.id, false);
        else if (row.parent !== null) to = this.visible().find((r) => r.node.id === row.parent);
        break;
      case 'Enter':
        this.pick(node);
        break;
      case '*':
        for (const r of rows) if (r.parent === row.parent && r.node.children) this.setOpen(r.node.id, true);
        break;
      default:
        if (e.key === ' ' && !typing) {
          this.select(node);
          break;
        }
        if (e.key.length !== 1) return;
        to = this.find(rows, i, e.key);
    }
    e.preventDefault();
    if (to) this.move(to.node.id);
  }

  private find(rows: Row[], i: number, key: string) {
    const now = Date.now();
    this.typed = (now - this.typedAt > TYPEAHEAD_MS ? '' : this.typed) + key.toLowerCase();
    this.typedAt = now;
    const same = [...this.typed].every((c) => c === this.typed[0]);
    const q = same ? this.typed[0] : this.typed;
    const from = same ? i + 1 : i;
    for (let k = 0; k < rows.length; k++) {
      const r = rows[(from + k) % rows.length];
      if (r.node.label.trim().toLowerCase().startsWith(q)) return r;
    }
    return undefined;
  }

  writeValue(v: unknown) {
    this.current.set(v === null || v === undefined || v === '' ? null : String(v));
  }

  registerOnChange(fn: (v: string | null) => void) {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void) {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean) {
    this.formDisabled.set(disabled);
  }
}
