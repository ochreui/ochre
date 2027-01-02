// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Toaster, from Ochre (https://ochreui.dev).
 * Needs ochre.css (tokens, .ui-btn-icon, .ui-sr and the ui-spin / ui-draw / ui-fade-in keyframes), added once by `npx ochreui init`.
 *
 * <ui-toaster />                                     once, in app.html
 * inject(UiToasts).success('Invoice sent', { description: 'Northwind Studio gets it by email' });
 * Short messages at the edge of the screen that go away by themselves. They stack like a small deck, fan out on hover
 * or focus, pause while someone reads them, and can be swiped away. F8 jumps to the newest one. Screen readers hear each once.
 * `look="pill"` shows one short dark line instead, for messages such as "Saved".
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-toaster-width    widest a toast gets (default 356px, a pill 480px; never closer than 12px to the sides)
 *   --ui-toaster-radius   corners of a toast (default 10px; Classic 14px)
 *   --ui-toaster-offset   distance from the edges (default 24px, inline 20px; always 12px under 600px)
 */
import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  ErrorHandler,
  PLATFORM_ID,
  Service,
  Signal,
  TemplateRef,
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  isDevMode,
  linkedSignal,
  numberAttribute,
  output,
  signal,
  untracked,
} from '@angular/core';

export type UiToastKind = 'default' | 'success' | 'error' | 'info' | 'warning' | 'loading';
export type UiToastPosition = 'top-start' | 'top-center' | 'top-end' | 'bottom-start' | 'bottom-center' | 'bottom-end';
/** `card`: a title, a description and a deck. `pill`: one short dark line at a time, for "Saved". */
export type UiToasterLook = 'card' | 'pill';
export type UiToastDismissReason ='timeout' | 'close' | 'swipe' | 'escape' | 'action' | 'api';

export interface UiToastText {
  title: string;
  description?: string;
}
/** A title, a title with a description, or a function of the promise's result that returns one. */
export type UiToastMessage<T> = string | UiToastText | ((value: T) => string | UiToastText);

export interface UiToastAction {
  label: string;
  /** Runs on click, tap or Enter. The toast closes afterwards unless this returns false. */
  run: (toast: UiToastRef) => unknown;
}

export interface UiToastOptions {
  /** An existing id updates that toast in place. */
  id?: string;
  description?: string;
  kind?: UiToastKind;
  action?: UiToastAction;
  /** Milliseconds on screen. Infinity keeps it until it is closed. Default: the toaster's duration. */
  duration?: number;
  /** Your own icon. null shows none, even for a kind. */
  icon?: TemplateRef<unknown> | null;
  /** Replaces the title and description on screen; the title still names the toast for screen readers. */
  template?: TemplateRef<UiToastContext>;
  /** The name of the ui-toaster that shows it. Default: the one without a name. */
  toaster?: string;
  /** How it is read out. Default: errors assertive, the rest polite. */
  politeness?: 'polite' | 'assertive' | 'off';
  /** Called once when it starts to leave, with the reason. */
  dismissed?: (toast: UiToast, reason: UiToastDismissReason) => void;
}

export interface UiToast {
  readonly id: string;
  readonly title: string;
  readonly description?: string;
  readonly kind: UiToastKind;
  readonly action?: UiToastAction;
  readonly icon?: TemplateRef<unknown> | null;
  readonly template?: TemplateRef<UiToastContext>;
  readonly toaster?: string;
  readonly duration?: number;
  readonly politeness?: 'polite' | 'assertive' | 'off';
  /** Goes up on every change of content, so you can tell an update from a new toast. */
  readonly version: number;
  /** True from the moment it starts to leave. */
  readonly closing: boolean;
}

export interface UiToastRef {
  readonly id: string;
  update(patch: Partial<UiToastText & UiToastOptions>): void;
  dismiss(): void;
  /** Settles once, with the reason, after the toast has left. */
  readonly closed: Promise<UiToastDismissReason>;
}

export interface UiToastContext {
  $implicit: UiToast;
  dismiss: () => void;
}

export interface ToasterLabels {
  /** The region's name: "Notifications (F8)". */
  region: (label: string, hotkey: string | null) => string;
  /** The × button's name. */
  close: (title: string) => string;
  /** Read after a toast with an action. */
  actionHint: (action: string, hotkey: string | null) => string;
  /** A last list item for screen readers while toasts wait for room. */
  waiting: (count: number) => string;
  /** Read when the hotkey finds nothing to show. */
  empty: string;
}

const LABELS: ToasterLabels = {
  region: (label, hotkey) => (hotkey ? `${label} (${hotkey})` : label),
  close: (title) => `Dismiss: ${title}`,
  actionHint: (action, hotkey) => (hotkey ? `${action}. Press ${hotkey} to reach it.` : `${action}.`),
  waiting: (n) => `${n} more notification${n === 1 ? '' : 's'} waiting`,
  empty: 'No notifications',
};

const KINDS: readonly string[] = ['default', 'success', 'error', 'info', 'warning', 'loading'];
const POSITIONS: readonly string[] = ['top-start', 'top-center', 'top-end', 'bottom-start', 'bottom-center', 'bottom-end'];
const TONE: Record<string, string> = { success: 'var(--ui-success)', error: 'var(--ui-danger)', info: 'var(--ui-info)', warning: 'var(--ui-warning)' };
const PEEK = 10;
const SHRINK = 0.05;
const DEEPEST = 2;
const GUESS = 64;
const LIMIT = 50;
const EXIT = 400;
const SPEAK = 150;
const STALE = 5000;

let nextId = 0;

/** The focused element, followed into open shadow roots. */
function focusIn(el: Element): Element | null {
  let at = el.ownerDocument.activeElement;
  while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement;
  return at;
}

const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v));
/** Joins two sentences, adding a full stop when the first has none. */
const join = (a: string, b: string) => (a ? a + (/[.!?…:;]$/.test(a) ? ' ' : '. ') + b : b);
const own = <K extends string>(o: object, k: K) => Object.prototype.hasOwnProperty.call(o, k);

interface Rec {
  toast: UiToast;
  ref: UiToastRef;
  done: (reason: UiToastDismissReason) => void;
  reason?: UiToastDismissReason;
  dismissed?: UiToastOptions['dismissed'];
  left?: number;
  at: number;
  timer?: ReturnType<typeof setTimeout>;
  bumps: number;
}

/** Raises toasts from anywhere: `inject(UiToasts).show('Saved')`. A `<ui-toaster>` on the page shows them. */
@Service()
export class UiToasts {
  private readonly browser = inject(PLATFORM_ID) === 'browser';
  private readonly win = inject(DOCUMENT).defaultView;
  private readonly errors = inject(ErrorHandler);
  private readonly list = signal<readonly UiToast[]>([]);
  private readonly recs = new Map<string, Rec>();
  private readonly hosts = signal<readonly UiToaster[]>([]);
  private readonly unseen = new Set<Rec>();
  private lonely?: ReturnType<typeof setTimeout>;

  /** Every toast, newest first, closing ones included. */
  readonly toasts: Signal<readonly UiToast[]> = this.list.asReadonly();

  show(title: string, options?: UiToastOptions | null): UiToastRef {
    return untracked(() => this.add(title, options ?? {}));
  }
  success(title: string, options?: UiToastOptions | null): UiToastRef {
    return this.show(title, { ...options, kind: 'success' });
  }
  error(title: string, options?: UiToastOptions | null): UiToastRef {
    return this.show(title, { ...options, kind: 'error' });
  }
  info(title: string, options?: UiToastOptions | null): UiToastRef {
    return this.show(title, { ...options, kind: 'info' });
  }
  warning(title: string, options?: UiToastOptions | null): UiToastRef {
    return this.show(title, { ...options, kind: 'warning' });
  }
  loading(title: string, options?: UiToastOptions | null): UiToastRef {
    return this.show(title, { ...options, kind: 'loading' });
  }

  /** A loading toast that turns into success or error when the work settles. Returns the same promise. */
  promise<T>(
    work: Promise<T> | (() => Promise<T>),
    messages: { loading: UiToastMessage<void>; success: UiToastMessage<T>; error: UiToastMessage<unknown> },
    options?: UiToastOptions | null,
  ): Promise<T> {
    let p: Promise<T>;
    try {
      p = Promise.resolve(typeof work === 'function' ? work() : work);
    } catch (e) {
      p = Promise.reject(e);
    }
    const first = this.text(messages?.loading, undefined) ?? { title: '' };
    const ref = this.show(first.title, { ...options, description: first.description, kind: 'loading' });
    const rec = this.recs.get(ref.id);
    const settle = (kind: UiToastKind, msg: UiToastMessage<never> | undefined, value: unknown) => {
      if (!rec || this.recs.get(ref.id) !== rec || rec.toast.closing) return;
      const x = this.text(msg as UiToastMessage<unknown>, value);
      untracked(() => this.patch(rec, { kind, ...(x ? { title: x.title, description: x.description } : {}) }));
    };
    p.then(
      (v) => settle('success', messages?.success as UiToastMessage<never>, v),
      (e) => settle('error', messages?.error as UiToastMessage<never>, e),
    );
    return p;
  }

  /** Changes a toast in place: its text crossfades and its time starts again. */
  update(id: string, patch: Partial<UiToastText & UiToastOptions>): void {
    untracked(() => {
      const r = this.recs.get(str(id));
      if (!r || r.toast.closing) {
        if (isDevMode() && !r) console.warn(`ui-toaster: no toast with the id "${id}" to update.`);
        return;
      }
      this.patch(r, patch ?? {});
    });
  }

  /** Closes one toast, or every toast without an id. */
  dismiss(id?: string): void {
    untracked(() => {
      if (id != null) this.close(str(id), 'api');
      else for (const t of this.list()) this.close(t.id, 'api');
    });
  }

  /* Used by ui-toaster. */

  /** @internal */
  attach(host: UiToaster) {
    this.hosts.update((all) => [...all, host]);
  }
  /** @internal The first toaster with this name. */
  first(name: string) {
    return this.hosts().find((h) => (h.name() ?? '') === name);
  }
  /** @internal */
  detach(host: UiToaster) {
    this.hosts.update((all) => all.filter((h) => h !== host));
  }
  /** @internal */
  owner(t: UiToast): UiToaster | undefined {
    const name = t.toaster ?? '';
    return this.first(name);
  }
  /** @internal The host that answers a hotkey: the newest one with toasts, else the newest one. */
  keyOwner(e: KeyboardEvent) {
    const all = untracked(this.hosts).filter((h) => h.matches(e));
    return all.filter((h) => h.busy()).at(-1) ?? all.at(-1);
  }
  /** @internal */
  find(id: string) {
    return this.recs.get(id)?.toast;
  }
  /** @internal */
  refOf(id: string) {
    return this.recs.get(id)?.ref;
  }
  /** @internal */
  bumps(id: string) {
    return this.recs.get(id)?.bumps ?? 0;
  }
  /** @internal Starts or stops a toast's clock; `dur` is its full time. */
  tick(id: string, on: boolean, dur: number) {
    const r = this.recs.get(id);
    if (!r) return;
    if (on && r.timer === undefined && !r.toast.closing) {
      r.left ??= dur;
      r.at = this.now();
      r.timer = setTimeout(() => {
        r.timer = undefined;
        r.left = 0;
        untracked(() => this.close(id, 'timeout'));
      }, r.left);
    } else if (!on && r.timer !== undefined) {
      clearTimeout(r.timer);
      r.timer = undefined;
      r.left = Math.max(0, (r.left ?? dur) - (this.now() - r.at));
    }
  }
  /** @internal Time already spent, for the hairline. */
  spent(id: string, dur: number) {
    const r = this.recs.get(id);
    if (!r || r.left === undefined) return 0;
    return Math.max(0, dur - r.left + (r.timer === undefined ? 0 : this.now() - r.at));
  }
  /** @internal */
  close(id: string, reason: UiToastDismissReason): boolean {
    const r = this.recs.get(id);
    if (!r || r.toast.closing) return false;
    r.reason = reason;
    if (r.timer !== undefined) clearTimeout(r.timer);
    r.timer = undefined;
    r.toast = { ...r.toast, closing: true };
    this.commit(this.list().map((t) => (t.id === id ? r.toast : t)));
    const cb = r.dismissed;
    if (cb) this.safely(() => cb(r.toast, reason));
    if (!this.owner(r.toast)) this.finish(id);
    return true;
  }
  /** @internal Removes a toast that has left; with `only`, just that toast and not a newer one with its id. */
  finish(id: string, only?: UiToast) {
    const r = this.recs.get(id);
    if (!r || (only && r.toast !== only)) return;
    if (r.timer !== undefined) clearTimeout(r.timer);
    this.recs.delete(id);
    this.commit(this.list().filter((t) => t.id !== id));
    r.done(r.reason ?? 'api');
  }

  private add(title: string, o: UiToastOptions): UiToastRef {
    let head = str(title);
    let description: string | undefined = str(o.description) || undefined;
    if (!head.trim()) {
      if (description?.trim()) [head, description] = [description, undefined];
      else {
        if (isDevMode()) console.warn('ui-toaster: a toast needs a title; this one was not shown.');
        return this.inert(str(o.id));
      }
    }
    if (!this.browser) {
      if (isDevMode()) console.warn('ui-toaster: toasts are not shown during server rendering; raise them from events or effects in the browser.');
      return this.inert(str(o.id));
    }
    const kind = (KINDS.includes(o.kind as string) ? o.kind : 'default') as UiToastKind;
    const toaster = o.toaster ? str(o.toaster) : undefined;
    if (o.id != null && o.id !== '') {
      const r = this.recs.get(str(o.id));
      if (r && !r.toast.closing) {
        this.patch(r, { ...o, title: head, description, kind });
        return r.ref;
      }
      if (r) this.finish(r.toast.id);
    } else if (!o.action && !o.template && kind !== 'loading') {
      const twin = this.list().find((t) => !t.closing && !t.action && !t.template && t.kind === kind && t.title === head && (t.description ?? '') === (description ?? '') && (t.toaster ?? '') === (toaster ?? ''));
      const r = twin && twin.icon === o.icon ? this.recs.get(twin.id) : undefined;
      if (r) {
        r.bumps++;
        const was = r.dismissed;
        const also = o.dismissed;
        if (typeof also === 'function') r.dismissed = was ? (t, why) => (this.safely(() => was(t, why)), also(t, why)) : also;
        this.patch(r, { ...(own(o, 'duration') ? { duration: o.duration } : {}), ...(own(o, 'politeness') ? { politeness: o.politeness } : {}) });
        return r.ref;
      }
    }
    const id = o.id != null && o.id !== '' ? str(o.id) : `ui-toast-${++nextId}`;
    let done!: (reason: UiToastDismissReason) => void;
    const closed = new Promise<UiToastDismissReason>((resolve) => (done = resolve));
    const ref: UiToastRef = { id, update: (p) => this.update(id, p), dismiss: () => this.dismiss(id), closed };
    const toast: UiToast = { ...this.fields(o), id, title: head, description, kind, toaster, version: 1, closing: false };
    const rec: Rec = { toast, ref, done, dismissed: o.dismissed, at: 0, bumps: 0 };
    this.recs.set(id, rec);
    this.commit([toast, ...this.list()]);
    this.trim(toaster);
    this.watch(rec);
    return ref;
  }

  private fields(o: Partial<UiToastOptions>) {
    const out: { -readonly [K in keyof UiToast]?: UiToast[K] } = {};
    if (own(o, 'action')) out.action = o.action && typeof o.action.run === 'function' ? { ...o.action, label: str(o.action.label) } : undefined;
    if (own(o, 'icon')) out.icon = o.icon;
    if (own(o, 'template')) out.template = o.template;
    if (own(o, 'duration')) out.duration = typeof o.duration === 'number' && !Number.isNaN(o.duration) ? o.duration : undefined;
    if (own(o, 'politeness')) out.politeness = o.politeness;
    return out;
  }

  private patch(r: Rec, p: Partial<UiToastText & UiToastOptions>) {
    const t = r.toast;
    const title = str(p.title).trim() ? str(p.title) : t.title;
    const kind = (KINDS.includes(p.kind as string) ? p.kind : t.kind) as UiToastKind;
    const description = own(p, 'description') ? str(p.description) || undefined : t.description;
    if (own(p, 'dismissed')) r.dismissed = p.dismissed;
    if (r.timer !== undefined) clearTimeout(r.timer);
    r.timer = undefined;
    r.left = undefined;
    r.toast = { ...t, ...this.fields(p), title, description, kind, version: t.version + 1 };
    this.commit(this.list().map((x) => (x.id === t.id ? r.toast : x)));
  }

  private commit(next: readonly UiToast[]) {
    for (const h of untracked(this.hosts)) h.before(next);
    this.list.set(next);
  }

  /** Past the limit, the oldest waiting toast goes; loading ones never do. */
  private trim(toaster: string | undefined) {
    const open = this.list().filter((t) => !t.closing && (t.toaster ?? '') === (toaster ?? ''));
    if (open.length <= LIMIT) return;
    const old = [...open].reverse().find((t) => t.kind !== 'loading');
    if (!old) return;
    if (isDevMode()) console.warn(`ui-toaster: more than ${LIMIT} toasts; the oldest waiting one was dropped.`);
    this.close(old.id, 'api');
  }

  /** Dev mode: a second after a toast is raised, warns if no toaster shows it. */
  private watch(r: Rec) {
    if (!isDevMode()) return;
    this.unseen.add(r);
    this.lonely ??= setTimeout(() => {
      this.lonely = undefined;
      const lost = [...this.unseen].filter((x) => this.recs.get(x.toast.id) === x && !this.owner(x.toast));
      this.unseen.clear();
      for (const x of lost) console.warn(`ui-toaster: no <ui-toaster> on the page shows "${x.toast.title}". Add one to app.html, with the same name if you gave it a toaster.`);
    }, 1000);
  }

  private safely(fn: () => void) {
    try {
      fn();
    } catch (e) {
      this.errors.handleError(e);
    }
  }

  private inert(id: string): UiToastRef {
    return { id, update: () => {}, dismiss: () => {}, closed: Promise.resolve('api') };
  }

  private text<T>(msg: UiToastMessage<T> | undefined, value: T): UiToastText | null {
    try {
      const x = typeof msg === 'function' ? msg(value) : msg;
      if (x == null) return null;
      return typeof x === 'string' ? { title: x } : { title: str(x.title), description: x.description == null ? undefined : str(x.description) };
    } catch (e) {
      this.errors.handleError(e);
      return null;
    }
  }

  private now() {
    return this.win?.performance?.now() ?? 0;
  }
}

interface View {
  t: UiToast;
  d: number;
  y: number;
  s: number;
  z: number;
  h: number | null;
  back: boolean;
  out: boolean;
  queued: boolean;
  tf: string;
  op: number;
  dur: number;
  line: boolean;
  run: boolean;
  keys: Layer[];
  lines: { k: number }[];
  ctx: UiToastContext;
}

interface Layer {
  k: string;
  t: UiToast;
  ctx: UiToastContext;
  was: boolean;
  at: number;
}

interface Drag {
  id: string;
  li: HTMLElement;
  sw: HTMLElement;
  pointer: number;
  touch: boolean;
  x: number;
  y: number;
  axis: 'x' | 'y' | null;
  d: number;
  v: number;
  at: number;
  k: number;
  w: number;
}

const PILL_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

/** The pill look: one line that rises in, stays, and sinks away. */
@Component({
  selector: 'ui-toast-pill',
  imports: [NgTemplateOutlet],
  host: { class: 'body', '[attr.data-out]': "out() ? '' : null" },
  template: `
    @if (toast().icon; as i) {<span class="ic" aria-hidden="true"><ng-container [ngTemplateOutlet]="i" /></span>}
    @else if (toast().icon !== null) {
      @switch (toast().kind) {
        @case ('default') {}
        @case ('success') {<svg class="ui-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" /></svg>}
        @case ('loading') {<svg class="ui-icon spin" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" pathLength="4" stroke-dasharray="1 3" /></svg>}
        @case ('info') {<svg class="ui-icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" /><path d="M8 7.4v3.4M8 5.1v.1" /></svg>}
        @default {<svg class="ui-icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" /><path d="M8 5v3.6M8 11v.1" /></svg>}
      }
    }
    <span class="tx" dir="auto"><span class="tt">{{ toast().title }}</span>@if (toast().description; as d) {&ngsp;<span class="ds">{{ d }}</span>}</span>
    @if (toast().action; as a) {<button type="button" class="act" (click)="act.emit($event)"><span dir="auto">{{ a.label }}</span></button>}
  `,
  styles: `
    :host { display: flex; align-items: center; gap: 8px; box-sizing: border-box; max-inline-size: 100%; min-block-size: 36px; padding: 8px 14px 8px 12px; border: 1px solid transparent; border-radius: 18px; background: var(--ui-bg-neutral-solid); box-shadow: var(--ui-shadow-md); color: var(--ui-text-on-neutral); font: 13px / 18.6px var(--ui-font-sans); pointer-events: auto; animation: rise calc(264ms * var(--ui-motion-scale)) ${PILL_EASE}; }
    :host(:has(.act)) { padding-inline-end: 6px; }
    :host([data-out]) { animation: sink calc(319ms * var(--ui-motion-scale)) ${PILL_EASE} forwards; }
    :host-context(li:focus-visible) { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    svg, .ic { flex: none; inline-size: 14px; block-size: 14px; }
    .tx { min-inline-size: 0; overflow-wrap: anywhere; }
    .ds { opacity: 0.75; }
    .act { position: relative; flex: none; box-sizing: border-box; block-size: 24px; margin: -4px 0 -4px 4px; padding: 0 9px; border: 1px solid transparent; border-radius: 12px; background: color-mix(in srgb, currentColor 16%, transparent); color: inherit; font: var(--ui-weight-medium) 12px / 16px var(--ui-font-sans); cursor: pointer; -webkit-tap-highlight-color: transparent; transition: background-color calc(140ms * var(--ui-motion-scale)); }
    .act:focus-visible { outline: 2px solid currentColor; outline-offset: 1px; }
    .spin { animation: ui-spin 760ms linear infinite var(--_ps); }
    @keyframes rise { from { opacity: 0; translate: 0 12px; scale: 0.96; } }
    @keyframes sink { to { opacity: 0; translate: 0 6px; } }
    @media (hover: hover) { .act:hover { background: color-mix(in srgb, currentColor 26%, transparent); } }
    @media (pointer: coarse) { .act::after { content: ''; position: absolute; inset: -11px -8px; } }
    @media (prefers-reduced-motion: reduce) { :host, :host([data-out]) { animation: none; } }
    @container style(--ui-motion-scale: 0) { :host, :host([data-out]) { animation: none; } .spin { animation-duration: 2280ms; } }
    @media (forced-colors: active) { .act { border-color: ButtonText; } }
  `,
})
class UiToastPill {
  readonly toast = input.required<UiToast>();
  /** It leaves. */
  readonly out = input(false);
  readonly act = output<MouseEvent>();
}

/** Shows the toasts raised with UiToasts: once in app.html, or `inline` inside a positioned panel. */
@Component({
  selector: 'ui-toaster',
  imports: [NgTemplateOutlet, UiToastPill],
  host: {
    class: 'ui-toaster',
    role: 'region',
    tabindex: '-1',
    style:
      '--_t: var(--ui-look-tray, 0); --_f: calc(1 - var(--_t)); --_ms: var(--ui-motion-scale); --_p: calc(12px + 2px * var(--_t)); --_s: color-mix(in srgb, var(--ui-gray-1000) 6%, transparent); --_ab: light-dark(var(--ui-bg-surface), var(--ui-bg-subtle)); box-sizing: border-box; inline-size: var(--_w); margin-block: 0; padding: 0; border: 0; background: none; overflow: visible; outline: none; color: var(--ui-text); font: var(--ui-text-base) / var(--ui-leading-base) var(--ui-font-sans)',
    '[attr.aria-label]': 'regionLabel()',
    '[attr.popover]': "inline() ? null : 'manual'",
    '[attr.data-x]': 'pos().x',
    '[attr.data-y]': 'pos().y',
    '[attr.data-inline]': "inline() ? '' : null",
    '[attr.data-look]': "pill() ? 'pill' : null",
    '[style.pointer-events]': "pill() ? 'none' : null",
    '[attr.data-empty]': "regionH() ? null : 'true'",
    '[style.position]': "inline() ? 'absolute' : 'fixed'",
    '[style.z-index]': "inline() ? 1 : 'var(--ui-z-toast)'",
    '[style.inset-block-start]': 'place()[0]',
    '[style.inset-block-end]': 'place()[1]',
    '[style.inset-inline-start]': 'place()[2]',
    '[style.inset-inline-end]': 'place()[3]',
    '[style.margin-inline]': "pos().x === 'center' ? 'auto' : '0'",
    '[style.block-size.px]': 'regionH()',
    '[style.max-block-size]': "inline() ? 'none' : 'calc(100dvh - 2 * var(--_o))'",
    '[style.overflow-y]': "tall() ? 'auto' : 'visible'",
    '[style.--_oi]': 'offsetVar()',
    '[style.--_dir]': 'dir()',
    '[style.--_kb.px]': 'kb()',
    '[style.--_vt.px]': 'vt()',
    '[style.--_ps]': "idle() ? 'paused' : 'running'",
    '(pointerenter)': 'enter($event)',
    '(pointerleave)': 'leave($event)',
    '(pointerdown)': 'press($event)',
    '(focusin)': 'focused()',
    '(focusout)': 'blurred($event)',
    '(keydown)': 'key($event)',
  },
  template: `
    <ol style="position: relative; block-size: 100%; margin: 0; padding: 0; list-style: none">
      @for (v of items(); track v.t.id) {
        <li tabindex="0" [attr.data-id]="v.t.id" [attr.data-kind]="v.t.kind" [attr.data-out]="v.out ? '' : null" [attr.inert]="v.out || v.queued ? '' : null"
          [style.--_tf]="pill() ? 'none' : v.tf" [style.--_op]="pill() ? (v.queued ? 0 : 1) : v.op" [style.--_c]="v.back ? 0 : 1" [style.z-index]="v.z" [style.inset-block]="dir() > 0 ? '0 auto' : 'auto 0'"
          [style.transform-origin]="dir() > 0 ? '50% 100%' : '50% 0'" [style.transition]="pill() ? 'none' : v.out ? exitMotion : motion"
          style="position: absolute; inset-inline: 0; box-sizing: border-box; outline: none">
          <div class="sw" (pointerdown)="grab($event, v)" [style.display]="pill() ? 'grid' : null" [style.justify-items]="pill() ? pos().x : null" style="position: relative; touch-action: pan-y">
            @if (pill()) {<ui-toast-pill [toast]="v.t" [out]="v.out" (act)="act(v.t, $event)" />} @else {
            <div class="card" [style.block-size.px]="v.h"
              style="position: relative; box-sizing: border-box; overflow: hidden; border-radius: var(--ui-toaster-radius, calc(var(--ui-radius-md) + 2px + 4px * var(--_t))); background: var(--ui-bg-surface); box-shadow: 0 0 0 calc(.5px + .5px * var(--_t)) color-mix(in srgb, var(--ui-border) calc(100% * var(--_t)), color-mix(in srgb, var(--ui-bg-muted) 88%, var(--ui-bg-surface))), 0 calc(1px * var(--_f)) calc(1px * var(--_f)) calc(-1px * var(--_f)) var(--_s), 0 1px 2px var(--_s), 0 calc(10px - 2px * var(--_t)) 24px calc(4px * var(--_t) - 10px) var(--_s); transition: block-size calc(380ms * var(--_ms)) var(--ui-ease-out)">
              <div class="body" [style.padding-inline-end]="v.t.action ? 'calc(12px - 2px * var(--_t))' : '14px'"
                style="display: flex; gap: calc(8px + 2px * var(--_t)); padding-block: var(--_p); padding-inline-start: var(--_p); opacity: var(--_c); transition: opacity calc(260ms * var(--_ms)) var(--ui-ease-out)">
                @if (v.t.icon !== null && (v.t.icon || v.t.kind !== 'default')) {
                  <span class="ic" aria-hidden="true" [style.color]="tone(v.t.kind)"
                    style="flex: none; display: grid; place-items: center; inline-size: calc(16px + 4px * var(--_t)); block-size: 20px">
                    @if (v.t.icon) {
                      <ng-container [ngTemplateOutlet]="v.t.icon" />
                    } @else {
                      @switch (v.t.kind) {
                        @case ('loading') {
                          <svg class="ui-icon spin" viewBox="0 0 16 16" width="16" height="16"><circle cx="8" cy="8" r="6" pathLength="4" stroke-dasharray="1 3" /></svg>
                        }
                        @case ('success') {
                          <svg class="ui-icon" viewBox="0 0 16 16" width="16" height="16"><circle class="ui-draw" cx="8" cy="8" r="6.5" pathLength="1" transform="rotate(-90 8 8)" stroke-opacity=".35" /><path class="ui-draw" pathLength="1" d="M5.4 8.2l1.8 1.8 3.4-3.7" style="animation-delay: 160ms" /></svg>
                        }
                        @case ('error') {
                          <svg class="ui-icon" viewBox="0 0 16 16" width="16" height="16"><circle class="ui-draw" cx="8" cy="8" r="6.5" pathLength="1" transform="rotate(-90 8 8)" stroke-opacity=".35" /><path class="ui-draw" pathLength="1" d="M6 6l4 4" style="animation-delay: 160ms" /><path class="ui-draw" pathLength="1" d="M10 6l-4 4" style="animation-delay: 260ms" /></svg>
                        }
                        @case ('info') {
                          <svg class="ui-icon" viewBox="0 0 16 16" width="16" height="16"><circle class="ui-draw" cx="8" cy="8" r="6.5" pathLength="1" transform="rotate(-90 8 8)" stroke-opacity=".35" /><path d="M8 7.4v3.4M8 5.1v.1" /></svg>
                        }
                        @case ('warning') {
                          <svg class="ui-icon" viewBox="0 0 16 16" width="16" height="16"><path d="M8 2.1l6.3 11.2H1.7z" stroke-opacity=".35" /><path d="M8 6.4v3.2M8 11.4v.1" /></svg>
                        }
                      }
                    }
                  </span>
                }
                <div class="txt" style="position: relative; flex: 1; display: grid; min-inline-size: 0; overflow-wrap: anywhere">
                  @for (k of v.keys; track k.k) {
                    <div [class.was]="k.was" [attr.aria-hidden]="k.was ? 'true' : null" [style.animation]="k.was ? null : 'ui-fade-in calc(300ms * var(--_ms)) var(--ui-ease-out)'" style="grid-area: 1 / 1">
                      @if (k.t.template) {
                        <ng-container [ngTemplateOutlet]="k.t.template" [ngTemplateOutletContext]="k.ctx" />
                      } @else {
                        <div [class]="k.was ? null : 'tt'" dir="auto" style="font-weight: var(--ui-weight-medium); font-size: calc(var(--ui-text-base) + .5px * var(--_t))">{{ k.t.title }}</div>
                        @if (k.t.description) {
                          <div [class]="k.was ? null : 'ds'" dir="auto" style="margin-block-start: calc(1px * var(--_t)); color: var(--ui-text-muted); line-height: calc(var(--ui-leading-base) - 2px * var(--_t)); white-space: pre-line">{{ k.t.description }}</div>
                        }
                      }
                    </div>
                  }
                </div>
                @if (v.t.action; as a) {
                  <button type="button" class="act" (click)="act(v.t, $event)"
                    style="flex: none; align-self: center; box-sizing: border-box; block-size: 28px; margin: 0; padding: 0 10px; border: 0; border-radius: calc(var(--ui-radius-sm) + 2px * var(--_t)); background: color-mix(in srgb, var(--ui-text) var(--_ap), var(--_ab)); box-shadow: 0 0 0 calc(1px * var(--_f)) color-mix(in srgb, var(--ui-text) 7%, transparent), 0 1px calc(2px * var(--_f)) var(--_s); color: var(--ui-text); font: var(--ui-weight-medium) calc(var(--ui-text-base) - .5px * var(--_t)) / calc(var(--ui-leading-base) - 2px * var(--_t)) var(--ui-font-sans); white-space: nowrap; cursor: pointer; -webkit-tap-highlight-color: transparent; transition: background-color calc(160ms * var(--_ms))"><span dir="auto">{{ a.label }}</span></button>
                }
              </div>
              @if (v.line) {
                @for (k of v.lines; track k.k) {
                  <span class="line" aria-hidden="true" [style.animation-duration.ms]="v.dur" [style.animation-delay.ms]="lineAt(v)" [style.animation-play-state]="v.run ? 'running' : 'paused'"></span>
                }
              }
            </div>
            @if (closeButton()) {
              <button type="button" class="ui-btn-icon x" [attr.aria-label]="l().close(v.t.title)" (click)="shut(v.t, $event)"
                style="position: absolute; inset-block-start: -7px; inset-inline-start: -7px; box-sizing: border-box; inline-size: var(--_xs); block-size: var(--_xs); border-color: var(--ui-border); border-radius: 50%; background: var(--_xb); opacity: calc(var(--_xo) * var(--_c)); scale: calc(.8 + .2 * var(--_xo)); transition: opacity calc(160ms * var(--_ms)) var(--ui-ease-out), scale calc(200ms * var(--_ms)) var(--ui-ease-out), background-color calc(150ms * var(--_ms)), color calc(150ms * var(--_ms))">
                <svg class="ui-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 5l6 6M11 5l-6 6" /></svg>
              </button>
            }
            }
          </div>
        </li>
      }
      @if (waiting()) {
        <li class="ui-sr">{{ l().waiting(waiting()) }}</li>
      }
    </ol>
    <div class="ui-sr" role="status" aria-live="polite" aria-atomic="true">{{ polite() }}</div>
    <div class="ui-sr" role="alert" aria-atomic="true">{{ rude() }}</div>
  `,
  styles: `
    :host { --_o: var(--_oi); --_w: min(var(--ui-toaster-width, 356px), 100% - 24px); }
    @media (max-width: 599.98px) { :host { --_o: 12px; --_w: calc(100% - 24px); } }
    :host([data-look]) { --_w: min(var(--ui-toaster-width, 480px), 100% - 24px); }
    li { --_xo: 0; --_xs: 20px; --_xb: var(--ui-bg-surface); --_ap: calc(6% * var(--_t)); opacity: var(--_op); transform: var(--_tf); }
    @starting-style { li { opacity: 0; transform: translateY(calc(-100% * var(--_dir))); } }
    li:focus-within { --_xo: 1; }
    li:focus-visible .card, .act:focus-visible, .x:focus-visible { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    [data-drag] { cursor: grabbing; user-select: none; }
    .act:active { --_ap: calc(5% + 5% * var(--_t)); }
    .x::after { content: ''; position: absolute; inset: -6px; border-radius: 50%; }
    .spin { animation: ui-spin 760ms linear infinite var(--_ps); }
    .line { position: absolute; inset-inline: var(--_p); inset-block-end: 0; block-size: 1px; background: var(--ui-border); opacity: var(--_c); transform-origin: 0 0; animation: run linear both; }
    :host(:dir(rtl)) .line { transform-origin: 100% 0; }
    @keyframes run { to { scale: 0 1; } }
    .was { position: absolute; inset: 0 0 auto; pointer-events: none; user-select: none; animation: out calc(220ms * var(--_ms)) var(--ui-ease-out) forwards; }
    @keyframes out { to { opacity: 0; visibility: hidden; } }
    @media (hover: hover) {
      li:hover { --_xo: 1; }
      .x:hover { --_xb: light-dark(var(--ui-bg-surface), color-mix(in srgb, var(--ui-text) 9%, var(--ui-bg-surface))); }
    }
    @media (pointer: coarse) { li { --_xo: 1; --_xs: 24px; } .x::after { inset: -8px; } }
    @container style(--ui-motion-scale: 0) { .line { display: none; } .spin { animation-duration: 2280ms; } }
    @media (forced-colors: active) { .card, .act { outline: 1px solid CanvasText; outline-offset: -1px; } .line { background: CanvasText; } }
  `,
})
export class UiToaster {
  /** Corner or edge of the stack. Logical: start is on the right in right-to-left pages. */
  readonly position = input<UiToastPosition>('bottom-end');
  /** Places the stack inside the nearest positioned ancestor instead of the viewport. */
  readonly inline = input(false, { transform: booleanAttribute });
  /** Shows only toasts sent with this `toaster`, for a second, separate stack. */
  readonly name = input<string | undefined>(undefined);
  /** `pill` shows one short line at a time: a new toast takes the place of the last. No ×, hairline or deck. */
  readonly look = input<UiToasterLook>('card');
  /** Default time on screen in ms. Toasts with an action and errors get at least 6000; Infinity keeps them open. */
  readonly duration = input(4000, { transform: numberAttribute });
  /** Toasts shown at once. Older ones wait, with their time stopped, until there is room. */
  readonly visible = input(3, { transform: numberAttribute });
  /** Always shows the stack as a list instead of only on hover and focus. */
  readonly expand = input(false, { transform: booleanAttribute });
  /** Distance from the edges in px. Default 24, inline 20; screens under 600px always use 12. */
  readonly offset = input<number | undefined, unknown>(undefined, { transform: (v: unknown) => (v == null || v === '' ? undefined : numberAttribute(v)) });
  /** Space between toasts in the list, in px. */
  readonly gap = input(10, { transform: numberAttribute });
  /** The key that moves focus to the newest toast, as KeyboardEvent.key or .code, with modifiers ('Alt+T'); a symbol like '?' ignores Shift. null turns it off. */
  readonly hotkey = input<string | null>('F8');
  /** A thin line along the bottom that runs down with the time left. */
  readonly hairline = input(true, { transform: booleanAttribute });
  /** The × button, shown on hover and focus, always on touch screens. */
  readonly closeButton = input(true, { transform: booleanAttribute });
  /** The region's name for screen readers; the hotkey is added. */
  readonly label = input('Notifications');
  /** Your own words for everything the toaster says itself. */
  readonly labels = input<Partial<ToasterLabels>>({});

  private readonly svc = inject(UiToasts);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly doc = inject(DOCUMENT);
  private readonly win = this.doc.defaultView;
  private readonly errors = inject(ErrorHandler);
  private readonly browser = inject(PLATFORM_ID) === 'browser';

  protected readonly l = computed<ToasterLabels>(() => {
    const mine = this.labels() ?? {};
    const pick = <K extends keyof ToasterLabels>(k: K): ToasterLabels[K] => (typeof mine[k] === typeof LABELS[k] ? mine[k]! : LABELS[k]);
    return { region: pick('region'), close: pick('close'), actionHint: pick('actionHint'), waiting: pick('waiting'), empty: pick('empty') };
  });
  protected readonly regionLabel = computed(() => this.l().region(this.label(), this.hotkey() || null));
  protected readonly pos = computed(() => {
    const [y, x] = (POSITIONS.includes(this.position()) ? this.position() : 'bottom-end').split('-');
    return { y, x };
  });
  protected readonly dir = computed(() => (this.pos().y === 'top' ? 1 : -1));
  protected readonly offsetVar = computed(() => {
    const o = this.offset();
    return o !== undefined && !Number.isNaN(o) ? `${Math.max(0, o)}px` : `var(--ui-toaster-offset, ${this.inline() ? 20 : 24}px)`;
  });
  protected readonly place = computed(() => {
    const { x, y } = this.pos();
    const fixed = !this.inline();
    const side = fixed ? 'calc(var(--_o) + max(env(safe-area-inset-left), env(safe-area-inset-right)))' : 'var(--_o)';
    return [
      y === 'top' ? (fixed ? 'calc(var(--_o) + env(safe-area-inset-top) + var(--_vt))' : 'var(--_o)') : 'auto',
      y === 'bottom' ? (fixed ? 'calc(var(--_o) + env(safe-area-inset-bottom) + var(--_kb))' : 'var(--_o)') : 'auto',
      x === 'start' ? side : x === 'center' ? '0' : 'auto',
      x === 'end' ? side : x === 'center' ? '0' : 'auto',
    ];
  });
  protected readonly pill = computed(() => this.look() === 'pill');
  private readonly cap = computed(() => {
    if (this.pill()) return 1;
    const n = Math.floor(this.visible());
    return Number.isNaN(n) ? 3 : Math.max(1, n);
  });
  private readonly gapPx = computed(() => {
    const g = this.gap();
    return Number.isNaN(g) ? 10 : Math.max(0, g);
  });

  private readonly hovered = signal(false);
  private readonly keyed = signal(false);
  private readonly tapped = signal(false);
  private readonly hidden = signal(false);
  private readonly away = signal(false);
  private readonly dragging = signal(false);
  private readonly offscreen = signal(false);
  protected readonly kb = signal(0);
  protected readonly vt = signal(0);
  private readonly vh = signal(Infinity);
  private readonly heights = signal<ReadonlyMap<string, number>>(new Map());
  protected readonly polite = signal('');
  protected readonly rude = signal('');

  protected readonly idle = computed(() => this.hidden() || this.offscreen());
  private readonly fanned = computed(() => this.expand() || this.hovered() || this.keyed() || this.tapped());
  private readonly paused = computed(() => this.idle() || this.away() || this.hovered() || this.keyed() || this.tapped() || this.dragging());
  private readonly mine = computed(() => this.svc.toasts().filter((t) => this.svc.owner(t) === this));
  private readonly live = computed(() => this.mine().filter((t) => !t.closing));
  /** @internal */
  readonly busy = computed(() => this.live().length > 0);
  protected readonly waiting = computed(() => Math.max(0, this.live().length - this.cap()));
  private readonly running = computed(() => {
    const on = new Map<string, number>();
    if (!this.paused()) for (const t of this.live().slice(0, this.cap())) if (t.kind !== 'loading' && this.durOf(t) !== Infinity) on.set(t.id, t.version);
    return on;
  });

  protected readonly items = linkedSignal<unknown, View[]>({
    source: () => [this.mine(), this.heights(), this.fanned(), this.running(), this.dir(), this.cap(), this.gapPx(), this.hairline()],
    computation: (_, prev) => {
      const before = new Map((prev?.value ?? []).map((v) => [v.t.id, v]));
      const heights = this.heights();
      const open = this.fanned();
      const dir = this.dir();
      const live = this.live();
      const cap = this.cap();
      const gap = this.gapPx();
      const run = this.running();
      const fh = heights.get(live[0]?.id) ?? GUESS;
      const parked = Math.min(DEEPEST, cap - 1);
      let shown = 0;
      let y = 0;
      return this.mine().map((t) => {
        const h = heights.get(t.id) ?? null;
        const dur = this.durOf(t);
        const p = before.get(t.id);
        const ctx = p?.t === t ? p.ctx : { $implicit: t, dismiss: () => this.svc.close(t.id, 'close') };
        const base = { t, h, dur, line: this.hairline() && t.kind !== 'loading' && dur !== Infinity, run: run.get(t.id) === t.version, keys: this.layers(p?.keys, t, ctx), lines: [{ k: t.version }], ctx };
        if (t.closing) {
          const was = before.get(t.id);
          const at = was && !was.out ? was : null;
          const ly = at ? at.y : was?.y ?? 0;
          const ls = at ? at.s : was?.s ?? 1;
          return { ...base, d: was?.d ?? 0, y: ly, s: ls, z: was?.z ?? 1, h: was?.h ?? h, back: false, out: true, queued: !!was?.queued, tf: `translateY(${dir * (ly - 10)}px) scale(${ls * 0.96})`, op: 0 };
        }
        if (shown >= cap) {
          const ty = parked * PEEK;
          const s = 1 - parked * SHRINK;
          return { ...base, d: shown++, y: ty, s, z: 0, h: fh, back: true, out: false, queued: true, tf: `translateY(${dir * ty}px) scale(${s})`, op: 0 };
        }
        const d = shown++;
        const deep = Math.min(d, DEEPEST);
        const ty = open ? y : deep * PEEK;
        const s = open ? 1 : 1 - deep * SHRINK;
        y += (h ?? GUESS) + gap;
        return { ...base, d, y: ty, s, z: 100 - d, h: !open && d ? fh : h, back: !open && d > 0, out: false, queued: false, tf: `translateY(${dir * ty}px) scale(${s})`, op: !open && d > DEEPEST ? 0 : 1 };
      });
    },
  });
  protected readonly regionH = computed(() => {
    const vs = this.items().filter((v) => !v.out && !v.queued);
    if (!vs.length) return 0;
    if (this.fanned()) return vs.reduce((sum, v) => sum + (v.h ?? GUESS), 0) + this.gapPx() * (vs.length - 1);
    return (vs[0].h ?? GUESS) + PEEK * (Math.min(vs.length, DEEPEST + 1) - 1);
  });
  protected readonly tall = computed(() => !this.inline() && this.regionH() > this.vh() - 24);

  protected readonly motion = 'transform calc(440ms * var(--_ms)) var(--ui-ease-out), opacity calc(320ms * var(--_ms)) var(--ui-ease-out)';
  protected readonly exitMotion = 'transform calc(380ms * var(--_ms)) var(--ui-ease-out), opacity calc(260ms * var(--_ms)) var(--ui-ease-out)';
  private back: HTMLElement | null = null;
  private byPointer = false;
  private drag: Drag | null = null;
  private swallow: { el: HTMLElement; at: number } | null = null;
  private shutAt = -Infinity;
  private readonly exits = new Map<UiToast, ReturnType<typeof setTimeout>>();
  private readonly said = new Map<string, number>();
  private readonly seenBumps = new Map<string, number>();
  private readonly starts = new Map<string, [version: number, at: number]>();
  private readonly pending = new Set<string>();
  private readonly holds = { polite: new Set<string>(), rude: new Set<string>() };
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private readonly clears: Partial<Record<'polite' | 'rude', ReturnType<typeof setTimeout>>> = {};
  private sayTimer?: ReturnType<typeof setTimeout>;
  private readonly puts: Partial<Record<'polite' | 'rude', ReturnType<typeof setTimeout>>> = {};
  private readonly extra = new Set<HTMLElement>();
  private warnedShort = false;

  constructor() {
    this.svc.attach(this);
    const destroy = inject(DestroyRef);

    effect(() => {
      const run = this.running();
      const mine = this.live();
      untracked(() => {
        for (const t of mine) this.svc.tick(t.id, run.get(t.id) === t.version, this.durOf(t));
      });
    });

    effect(() => {
      const live = this.live();
      untracked(() => {
        for (const t of [...live].reverse()) {
          if (this.said.get(t.id) === t.version) continue;
          this.said.set(t.id, t.version);
          if (t.politeness !== 'off') this.queue(t.id);
        }
      });
    });

    // One pill at a time: the new one takes the place of the last at once.
    effect(() => {
      const old = this.pill() ? this.live().slice(1) : [];
      untracked(() => old.forEach((t) => this.svc.close(t.id, 'api')));
    });

    let count = 0;
    effect(() => {
      const n = this.live().length;
      if (n > count) untracked(() => this.raise());
      count = n;
    });

    const resize = this.win?.ResizeObserver ? new this.win.ResizeObserver((entries) => this.measure(entries.map((e) => e.target as HTMLElement))) : null;
    const watched = new Set<HTMLElement>();
    afterRenderEffect(() => {
      const items = this.items();
      const bodies = [...this.host.querySelectorAll<HTMLElement>('li[data-id] .body')];
      for (const b of watched) if (!b.isConnected) (resize?.unobserve(b), watched.delete(b));
      for (const b of bodies) if (!watched.has(b)) (resize?.observe(b), watched.add(b));
      if (!resize) this.measure(bodies);
      this.lines(untracked(this.running));
      for (const v of items) {
        const n = this.svc.bumps(v.t.id);
        if (n !== (this.seenBumps.get(v.t.id) ?? 0)) {
          this.seenBumps.set(v.t.id, n);
          const scale = this.scale();
          if (scale) this.liOf(v.t.id)?.querySelector<HTMLElement>('.card')?.animate?.([{ scale: '1' }, { scale: '1.02' }, { scale: '1' }], { duration: 200 * scale, easing: 'ease-out' });
        }
      }
    });

    afterNextRender(() => {
      const { doc, win, host } = this;
      doc.addEventListener('keydown', this.onDocKey);
      doc.addEventListener('visibilitychange', this.onVisible);
      doc.addEventListener('pointerdown', this.onDocDown, true);
      host.addEventListener('click', this.onClick, true);
      win?.addEventListener('blur', this.onWinBlur);
      win?.addEventListener('focus', this.onWinFocus);
      win?.addEventListener('resize', this.onResize);
      const vv = win?.visualViewport;
      vv?.addEventListener('resize', this.onViewport);
      vv?.addEventListener('scroll', this.onViewport);
      this.onVisible();
      this.onResize();
      const IO = win?.IntersectionObserver;
      const io = IO ? new IO(([e]) => this.offscreen.set(!e.isIntersecting)) : null;
      io?.observe(host);
      this.raise();
      destroy.onDestroy(() => {
        doc.removeEventListener('keydown', this.onDocKey);
        doc.removeEventListener('visibilitychange', this.onVisible);
        doc.removeEventListener('pointerdown', this.onDocDown, true);
        host.removeEventListener('click', this.onClick, true);
        win?.removeEventListener('blur', this.onWinBlur);
        win?.removeEventListener('focus', this.onWinFocus);
        win?.removeEventListener('resize', this.onResize);
        vv?.removeEventListener('resize', this.onViewport);
        vv?.removeEventListener('scroll', this.onViewport);
        io?.disconnect();
      });
    });

    destroy.onDestroy(() => {
      resize?.disconnect();
      this.endDrag(false);
      for (const t of untracked(this.live)) this.svc.tick(t.id, false, this.durOf(t));
      this.svc.detach(this);
      for (const [t, timer] of this.exits) (clearTimeout(timer), this.svc.finish(t.id, t));
      this.exits.clear();
      this.timers.forEach(clearTimeout);
      clearTimeout(this.sayTimer);
      clearTimeout(this.puts.polite);
      clearTimeout(this.puts.rude);
      clearTimeout(this.clears.polite);
      clearTimeout(this.clears.rude);
      this.extra.forEach((e) => e.remove());
    });

    if (isDevMode()) {
      effect(() => {
        if (!this.regionLabel()?.trim()) console.warn('ui-toaster: the region needs a name; set label.', this.host);
      });
      effect(() => {
        const name = this.name() ?? '';
        if (this.svc.first(name) !== this) console.warn(`ui-toaster: two toasters ${name ? `named "${name}"` : 'without a name'}; the first one shows their toasts.`);
      });
    }
  }

  /** @internal Does this keydown match the hotkey? */
  matches(e: KeyboardEvent) {
    const hk = untracked(this.hotkey);
    if (!hk || typeof hk !== 'string') return false;
    const parts = hk.split('+').map((p) => p.trim().toLowerCase());
    const k = parts.pop();
    if (!k) return false;
    const want = (m: string) => parts.includes(m);
    // A symbol like '?' may need Shift to type, so Shift only counts when it is named.
    const symbol = k.length === 1 && !/[\p{L}\p{N}]/u.test(k);
    if (want('alt') !== e.altKey || (want('ctrl') || want('control')) !== e.ctrlKey || (want('meta') || want('cmd')) !== e.metaKey) return false;
    if (want('shift') !== e.shiftKey && !(symbol && !want('shift'))) return false;
    const key = str(e.key).toLowerCase();
    const code = str(e.code).toLowerCase();
    return key === k || code === k || code === `key${k}` || code === `digit${k}`;
  }

  /** @internal Called before the list changes: keeps focus off a toast that is about to leave or wait. */
  before(next: readonly UiToast[]) {
    untracked(() => {
      const mine = next.filter((t) => this.svc.owner(t) === this);
      const now = untracked(this.items);
      const scale = this.scale();
      for (const t of mine) {
        if (!t.closing || this.exits.has(t)) continue;
        const v = now.find((x) => x.t.id === t.id);
        const timer = setTimeout(() => {
          this.exits.delete(t);
          this.svc.finish(t.id, t);
        }, v && !v.out && !v.queued ? EXIT * scale : 0);
        this.exits.set(t, timer);
      }
      const open = new Set(mine.filter((t) => !t.closing).map((t) => t.id));
      for (const k of ['polite', 'rude'] as const) {
        const ids = this.holds[k];
        if (ids.size && ![...ids].some((id) => open.has(id))) this.say(k, '', []);
      }
      const ids = new Set(mine.map((t) => t.id));
      for (const id of this.said.keys()) if (!ids.has(id)) (this.said.delete(id), this.seenBumps.delete(id));
      for (const id of this.starts.keys()) if (!ids.has(id)) this.starts.delete(id);
      this.refocus(mine, now);
      if (!open.size) {
        this.tapped.set(false);
        const at = focusIn(this.host);
        if (!at || !this.host.contains(at)) this.keyed.set(false);
      }
    });
  }

  /** Moves focus off a toast that leaves or waits: to the one taking its place, else back, else the region. */
  private refocus(mine: readonly UiToast[], now: readonly View[]) {
    const shown = mine.filter((t) => !t.closing).slice(0, this.cap()).map((t) => t.id);
    const at = focusIn(this.host);
    const li = at && this.host.contains(at) ? at.closest<HTMLElement>('li[data-id]') : null;
    const id = li?.getAttribute('data-id');
    if (!li || !id || shown.includes(id)) return;
    const was = now.filter((v) => !v.out && !v.queued).findIndex((v) => v.t.id === id);
    const stay = shown.map((x) => this.liOf(x)).filter((x): x is HTMLElement => !!x && !x.hasAttribute('inert'));
    const target = stay[Math.min(Math.max(was, 0), stay.length - 1)];
    if (target) return target.focus({ preventScroll: true });
    if (!shown.length && this.back?.isConnected) {
      const b = this.back;
      this.back = null;
      b.focus();
      if (focusIn(this.host) === b) return;
    }
    this.host.focus({ preventScroll: true });
  }

  /** The text on screen, plus the previous text while it fades out. */
  private layers(prev: readonly Layer[] | undefined, t: UiToast, ctx: UiToastContext): Layer[] {
    const k = `${t.title}\u0000${t.description ?? ''}\u0000${t.template ? t.version : ''}`;
    const cur = prev?.[0];
    const now = this.now();
    if (cur?.k === k) {
      const old = prev?.[1];
      return [{ ...cur, t, ctx }, ...(old && now - old.at < 400 ? [old] : [])];
    }
    return [{ k, t, ctx, was: false, at: now }, ...(cur ? [{ ...cur, k: `was\u0000${cur.k}`, was: true, at: now }] : [])];
  }

  protected tone(kind: UiToastKind) {
    return TONE[kind] ?? 'var(--ui-icon)';
  }

  /** The hairline's start, fixed per version so its animation never jumps. */
  protected lineAt(v: View) {
    const was = this.starts.get(v.t.id);
    if (was?.[0] === v.t.version) return was[1];
    const at = -this.svc.spent(v.t.id, v.dur);
    this.starts.set(v.t.id, [v.t.version, at]);
    return at;
  }

  protected act(t: UiToast, e: MouseEvent) {
    const current = this.svc.find(t.id);
    const a = current?.action;
    if (!current || current.closing || !a) return;
    let keep: unknown;
    try {
      keep = a.run(this.svc.refOf(t.id)!);
    } catch (err) {
      this.errors.handleError(err);
    }
    if (keep === false) return;
    if (e.detail) this.shutAt = this.now();
    this.svc.close(t.id, 'action');
  }

  protected shut(t: UiToast, e: MouseEvent) {
    if (e.detail) this.shutAt = this.now();
    this.svc.close(t.id, 'close');
  }

  protected enter(e: PointerEvent) {
    if (e.pointerType !== 'touch') this.hovered.set(true);
    this.sync();
  }

  protected leave(e: PointerEvent) {
    if (e.pointerType === 'touch') return;
    this.hovered.set(false);
    if (this.byPointer) this.keyed.set(false);
    this.sync();
  }

  protected press(e: PointerEvent) {
    this.byPointer = true;
    if (e.pointerType === 'touch' && !this.fanned() && !(e.target as Element).closest?.('button')) this.tapped.set(true);
    this.sync();
  }

  protected focused() {
    const keyboard = !this.byPointer;
    if (keyboard) this.keyed.set(true);
    this.sync();
  }

  protected blurred(e: FocusEvent) {
    const to = e.relatedTarget as Node | null;
    if (to && this.host.contains(to)) return;
    this.keyed.set(false);
    this.byPointer = false;
    this.sync();
  }

  protected key(e: KeyboardEvent) {
    this.byPointer = false;
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    if (this.drag?.axis) {
      e.preventDefault();
      this.endDrag(false);
      return;
    }
    const li = (e.target as Element).closest?.('li[data-id]');
    const id = li?.getAttribute('data-id');
    if (!id) return;
    e.preventDefault();
    e.stopPropagation();
    this.svc.close(id, 'escape');
  }

  protected grab(e: PointerEvent, v: View) {
    if (e.button !== 0 || v.out || v.queued || this.drag) return;
    if (!this.fanned() && v.d > 0) return;
    const sw = e.currentTarget as HTMLElement;
    const li = sw.parentElement as HTMLElement;
    const rect = sw.getBoundingClientRect().width;
    const w = sw.offsetWidth;
    this.drag = { id: v.t.id, li, sw, pointer: e.pointerId, touch: e.pointerType === 'touch', x: e.clientX, y: e.clientY, axis: null, d: 0, v: 0, at: this.now(), k: rect && w ? w / rect : 1, w: w || 356 };
    sw.addEventListener('pointermove', this.onMove);
    sw.addEventListener('pointerup', this.onUp);
    sw.addEventListener('pointercancel', this.onCancel);
  }

  private readonly onMove = (e: PointerEvent) => {
    const g = this.drag;
    if (!g || e.pointerId !== g.pointer) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (!g.axis) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
      g.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      if (g.axis === 'y' && g.touch) return this.endDrag(false);
      try {
        g.sw.setPointerCapture(g.pointer);
      } catch {}
      g.li.setAttribute('data-drag', '');
      this.dragging.set(true);
      this.sync();
    }
    let d = (g.axis === 'x' ? dx : dy) * g.k;
    if (g.axis === 'y' && Math.sign(d) === this.dir()) d *= 0.15;
    const now = this.now();
    if (now > g.at) g.v = (d - g.d) / (now - g.at);
    g.d = d;
    g.at = now;
    g.sw.style.transition = 'none';
    g.sw.style.translate = g.axis === 'x' ? `${d}px 0px` : `0px ${d}px`;
    g.sw.style.opacity = String(Math.max(0.3, 1 - Math.abs(d) / g.w));
  };

  private readonly onUp = (e: PointerEvent) => {
    const g = this.drag;
    if (!g || e.pointerId !== g.pointer) return;
    if (!g.axis) return this.endDrag(false);
    this.swallow = { el: g.sw, at: this.now() };
    const toward = g.axis === 'x' || Math.sign(g.d) === -this.dir();
    const far = Math.abs(g.d) >= 64 || (Math.abs(g.v) >= 0.45 && Math.abs(g.d) >= 16 && Math.sign(g.v) === Math.sign(g.d));
    this.endDrag(toward && far);
  };

  private readonly onCancel = () => this.endDrag(false);

  /** Ends a drag: flies the toast out and closes it, or springs it back. */
  private endDrag(out: boolean) {
    const g = this.drag;
    if (!g) return;
    this.drag = null;
    g.sw.removeEventListener('pointermove', this.onMove);
    g.sw.removeEventListener('pointerup', this.onUp);
    g.sw.removeEventListener('pointercancel', this.onCancel);
    g.li.removeAttribute('data-drag');
    const ms = this.scale();
    const sign = Math.sign(g.d) || 1;
    if (out) {
      g.sw.style.transition = `translate ${300 * ms}ms var(--ui-ease-out), opacity ${240 * ms}ms var(--ui-ease-out)`;
      g.sw.style.translate = g.axis === 'x' ? `${sign * 300}px 0px` : `0px ${sign * 300}px`;
      g.sw.style.opacity = '0';
      this.svc.close(g.id, 'swipe');
    } else if (g.axis) {
      g.sw.style.transition = `translate ${460 * ms}ms var(--ui-ease-out), opacity ${260 * ms}ms var(--ui-ease-out)`;
      g.sw.style.translate = '';
      g.sw.style.opacity = '';
    }
    this.dragging.set(false);
    this.sync();
  }

  private readonly onClick = (e: MouseEvent) => {
    const s = this.swallow;
    this.swallow = null;
    const stop = (s && this.now() - s.at < 800 && e.composedPath().includes(s.el)) || (e.detail > 1 && this.now() - this.shutAt < 600);
    if (!stop) return;
    e.stopImmediatePropagation();
    e.preventDefault();
  };

  private readonly onDocKey = (e: KeyboardEvent) => {
    if (e.defaultPrevented || !this.matches(e) || this.svc.keyOwner(e) !== this) return;
    e.preventDefault();
    const at = focusIn(this.host) as HTMLElement | null;
    if (at && this.host.contains(at)) {
      const b = this.back;
      this.back = null;
      if (b?.isConnected) b.focus();
      return;
    }
    const first = untracked(this.items).find((v) => !v.out && !v.queued);
    const li = first && this.liOf(first.t.id);
    if (!li) {
      this.say('polite', this.l().empty, []);
      return;
    }
    this.back = at && at !== this.doc.body ? at : null;
    this.byPointer = false;
    li.focus({ preventScroll: !this.inline() });
  };

  private readonly onDocDown = (e: Event) => {
    if (this.tapped() && !e.composedPath().includes(this.host)) {
      this.tapped.set(false);
      this.sync();
    }
  };

  private readonly onVisible = () => {
    this.hidden.set(this.doc.visibilityState === 'hidden');
    this.sync();
  };
  private readonly onWinBlur = () => {
    this.away.set(true);
    this.sync();
  };
  private readonly onWinFocus = () => {
    this.away.set(false);
    this.sync();
  };
  private readonly onResize = () => this.vh.set(this.win?.innerHeight ?? Infinity);
  private readonly onViewport = () => {
    const vv = this.win?.visualViewport;
    if (!vv || !this.win) return;
    this.kb.set(Math.max(0, this.win.innerHeight - vv.height - vv.offsetTop));
    this.vt.set(Math.max(0, vv.offsetTop));
  };

  /** Applies a pause or resume at once, not on the next render. */
  private sync() {
    const run = untracked(this.running);
    for (const t of untracked(this.live)) this.svc.tick(t.id, run.get(t.id) === t.version, this.durOf(t));
    this.lines(run);
  }

  /** Pauses or runs each hairline through its animation, so it stops at once even in a hidden tab. */
  private lines(run: ReadonlyMap<string, number>) {
    for (const li of this.host.querySelectorAll<HTMLElement>('li[data-id]')) {
      const t = this.svc.find(li.getAttribute('data-id') ?? '');
      const on = !!t && run.get(t.id) === t.version;
      for (const a of li.querySelector('.line')?.getAnimations?.() ?? []) {
        if (on && a.playState === 'paused') a.play();
        else if (!on && a.playState === 'running') a.pause();
      }
    }
  }

  private durOf(t: UiToast) {
    let d = t.duration ?? this.duration();
    if (typeof d !== 'number' || Number.isNaN(d)) d = 4000;
    if (d === Infinity) return d;
    const least = this.pill() ? 1800 : 2000;
    if (d < least) {
      if (isDevMode() && !this.warnedShort) {
        this.warnedShort = true;
        console.warn(`ui-toaster: a toast needs at least ${least} ms to be read; shorter durations are raised to ${least}.`);
      }
      d = least;
    }
    return t.action || t.kind === 'error' ? Math.max(d, 6000) : d;
  }

  private measure(bodies: HTMLElement[]) {
    const next = new Map(untracked(this.heights));
    let changed = false;
    for (const b of bodies) {
      const id = b.closest('li')?.getAttribute('data-id');
      const h = b.offsetHeight;
      if (!id || !h || next.get(id) === h) continue;
      next.set(id, h);
      changed = true;
    }
    for (const id of next.keys()) if (!this.svc.find(id)) (next.delete(id), (changed = true));
    if (changed) this.heights.set(next);
  }

  private liOf(id: string) {
    for (const li of this.host.querySelectorAll<HTMLElement>('li[data-id]')) if (li.getAttribute('data-id') === id) return li;
    return null;
  }

  /** In viewport mode, keeps the stack above menus and dialogs opened after it. */
  private raise() {
    const host = this.host as HTMLElement & { showPopover?: () => void; hidePopover?: () => void };
    if (!this.browser || this.inline() || !host.showPopover || !host.isConnected) return;
    try {
      if (host.matches(':popover-open')) {
        const at = focusIn(host);
        const others = [...this.doc.querySelectorAll(':popover-open, dialog[open]')].some((el) => el !== host);
        if (!others || (at && host.contains(at))) return;
        host.hidePopover?.();
      }
      host.showPopover();
    } catch {}
  }

  /* Announcing: each version once, joined when they come together, never left behind. */

  private queue(id: string) {
    this.pending.delete(id);
    this.pending.add(id);
    if (this.sayTimer === undefined) this.sayTimer = setTimeout(() => this.flush(), SPEAK);
  }

  private flush() {
    this.sayTimer = undefined;
    const out = { polite: [] as [string, string][], rude: [] as [string, string][] };
    for (const id of this.pending) {
      const t = this.svc.find(id);
      if (!t || t.closing || this.svc.owner(t) !== this) continue;
      const loud = t.politeness ? t.politeness === 'assertive' : t.kind === 'error';
      out[loud ? 'rude' : 'polite'].push([id, this.message(t)]);
    }
    this.pending.clear();
    if (out.rude.length) {
      if (out.rude.some(([id]) => this.holds.polite.has(id))) this.say('polite', '', []);
      this.say('rude', out.rude.map(([, m]) => m).reduce(join), out.rude.map(([id]) => id));
    }
    if (out.polite.length) this.say('polite', out.polite.map(([, m]) => m).reduce(join), out.polite.map(([id]) => id));
  }

  private message(t: UiToast) {
    const title = t.title.trim();
    const desc = (t.description ?? '').trim().replace(/\s*\n\s*/g, ' ');
    let s = desc ? join(title, desc) : title;
    if (t.action) s = join(s, this.l().actionHint(t.action.label, this.hotkey() || null));
    return s;
  }

  private say(where: 'polite' | 'rude', text: string, ids: string[]) {
    const region = where === 'polite' ? this.polite : this.rude;
    clearTimeout(this.clears[where]);
    clearTimeout(this.puts[where]);
    this.holds[where] = new Set(ids);
    if (!text) return region.set('');
    const put = () => {
      region.set(text);
      this.clears[where] = setTimeout(() => {
        region.set('');
        this.holds[where].clear();
      }, STALE);
    };
    if (region() === text) {
      region.set('');
      this.puts[where] = setTimeout(put, 60);
    } else put();
    this.inDialog(where, text);
  }

  /** A modal dialog makes our regions inert: say it inside the dialog too. */
  private inDialog(where: 'polite' | 'rude', text: string) {
    let dialog: Element | null = null;
    try {
      dialog = (this.host.getRootNode() as ParentNode).querySelector?.('dialog:modal') ?? this.doc.querySelector('dialog:modal');
    } catch {}
    if (!dialog || dialog.contains(this.host)) return;
    const el = this.doc.createElement('div');
    el.className = 'ui-sr';
    el.setAttribute('role', where === 'polite' ? 'status' : 'alert');
    dialog.append(el);
    this.extra.add(el);
    this.later(() => (el.textContent = text), 60);
    this.later(() => (el.remove(), this.extra.delete(el)), STALE);
  }

  private later(fn: () => void, ms: number) {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      fn();
    }, ms);
    this.timers.add(timer);
  }

  private scale() {
    const v = parseFloat(this.win?.getComputedStyle?.(this.host).getPropertyValue('--ui-motion-scale') ?? '');
    return Number.isNaN(v) ? 1 : Math.max(0, v);
  }

  private now() {
    return this.win?.performance?.now() ?? 0;
  }
}
