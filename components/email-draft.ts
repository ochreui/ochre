// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Email Draft, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens and shared keyframes), which `npx ochreui init` adds once.
 *
 * <ui-email-draft reference="INV-2041" status="Due in 3 days" amount="€1,240" account="Harbor & Co" agent="Billing agent"
 *   [contacts]="contacts" [tones]="tones" [(attachment)]="file" [link]="link" [(state)]="state" [error]="error()"
 *   (send)="deliver($event)" />
 * An email an agent wrote, for a person to check: pick the recipient and the tone, edit the text in place,
 * drop or re-add the attachment, then send or discard it, with Undo. You drive delivery: Send sets `state`
 * to 'sending' and emits the email; set 'sent' when it went out, or 'draft' plus `error` when it failed.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-email-draft-max   widest the card grows (default 480px; Classic 520px)
 */
import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  booleanAttribute,
  computed,
  effect,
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

export interface DraftContact {
  name: string;
  email: string;
  /** Two letters for the avatar in the list. Default: the first letters of the first two words of `name`. */
  initials?: string;
  /** How a greeting addresses them ("Maya", "team"). The component never reads it; your tone bodies may. */
  greeting?: string;
}

export interface DraftTone {
  id: string;
  label: string;
  /** The text for this tone, written for the chosen recipient. */
  body: (to: DraftContact) => string;
}

export interface DraftLink {
  label: string;
  href: string;
}

export type EmailDraftState = 'draft' | 'sending' | 'sent' | 'discarded';
export type EmailDraftStatusTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export interface EmailDraftPayload {
  to: DraftContact;
  body: string;
  attachment: string | null;
  tone: string | null;
  link: DraftLink | null;
}

/** Every visible and spoken string, so the card can be translated. */
export interface EmailDraftLabels {
  to: string;
  recipient: string;
  attach: (file: string) => string;
  remove: (file: string) => string;
  tone: string;
  edit: string;
  body: string;
  clickToEdit: string;
  /** The hint after the shortcut key, which is ⌘ on Apple devices and Ctrl elsewhere. */
  shortcut: (key: string) => string;
  /** Replaces the hint while the text is empty, saying why Send does nothing. */
  emptyHint: string;
  discard: string;
  send: string;
  sending: string;
  sentTo: string;
  with: string;
  discarded: string;
  restored: string;
  undo: string;
  retry: string;
  ready: string;
  sentChip: string;
  discardedChip: string;
}

export const EMAIL_DRAFT_LABELS: EmailDraftLabels = {
  to: 'To',
  recipient: 'Recipient',
  attach: (f) => `Attach ${f}`,
  remove: (f) => `Remove ${f}`,
  tone: 'Tone',
  edit: 'Edit text',
  body: 'Email text',
  clickToEdit: 'Click to edit',
  shortcut: (k) => `${k} Enter to send`,
  emptyHint: 'Write the email to send it',
  discard: 'Discard',
  send: 'Send email',
  sending: 'Sending',
  sentTo: 'Sent to',
  with: 'with',
  discarded: 'Draft discarded',
  restored: 'Draft restored',
  undo: 'Undo',
  retry: 'Retry',
  ready: 'Ready for review',
  sentChip: 'Sent',
  discardedChip: 'Discarded',
};

let nextId = 0;

const sameContact = (a: DraftContact | null | undefined, b: DraftContact | null | undefined) =>
  !!a && !!b && a.email === b.email && a.name === b.name;

const initialsOf = (c: DraftContact) =>
  c.initials ??
  c.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

/** Discard, Send, Undo and Retry inside UiEmailDraft. */
@Component({
  selector: 'button[uiEmailDraftBtn]',
  host: { '[attr.data-kind]': 'kind()', '[attr.aria-busy]': 'busy() || null' },
  template: `@if (busy()) {<svg class="sp" viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="6" /><path d="M7 1a6 6 0 0 1 6 6" /></svg>}<ng-content />`,
  styles: `
    :host {
      --_h: calc(var(--ui-space-6) + var(--ui-space-1) + var(--ui-space-2) * var(--_t));
      --_bg: var(--ui-bg-surface);
      --_r: var(--_hl);
      --_g: none;
      display: inline-flex;
      flex: none;
      align-items: center;
      justify-content: center;
      gap: calc(var(--ui-space-1-5) + 1px * var(--_t));
      box-sizing: border-box;
      block-size: var(--_h);
      padding: 0 calc(var(--ui-space-2-5) + var(--ui-space-1) * var(--_t));
      border: 0;
      border-radius: calc(var(--ui-radius-sm) + var(--ui-space-1) * var(--_t));
      background: var(--_g) var(--_bg);
      box-shadow: inset 0 0 0 1px var(--_r), var(--_sh, 0 0 #0000);
      color: var(--_c, var(--ui-text));
      font: var(--ui-text-base) / var(--ui-leading-base) var(--ui-font-sans);
      font-weight: calc(var(--ui-weight-medium) - 100 * var(--_t));
      white-space: nowrap;
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
      transition: calc(160ms * var(--ui-motion-scale)) var(--ui-ease-out);
      transition-property: background-color, box-shadow, color, scale;
    }
    :host([data-kind='secondary']) { --_sh: 0 1px 2px calc(-1px + 1px * var(--_t)) color-mix(in srgb, var(--ui-text) calc(8% * var(--_f)), transparent); }
    :host([data-kind='primary']) {
      --_bg: color-mix(in srgb, var(--ui-bg-neutral-solid) calc(94% + 6% * var(--_t)), var(--ui-bg-surface));
      --_r: color-mix(in srgb, var(--ui-bg-neutral-solid) calc(100% * var(--_t)), transparent);
      --_c: var(--ui-text-on-neutral);
      --_g: linear-gradient(color-mix(in srgb, var(--ui-gray-0) calc(var(--_hi, 14%) * var(--_t)), transparent), color-mix(in srgb, var(--ui-gray-1000) calc(var(--_lo, 10%) * var(--_t)), transparent));
      --_sh: inset 0 1px color-mix(in srgb, var(--ui-gray-0) calc(18% * var(--_t)), transparent);
    }
    :host([data-kind='quiet']) {
      --_h: calc(var(--ui-space-6) + var(--ui-space-1) - 1.4px * var(--_t));
      --_bg: transparent;
      --_r: transparent;
      padding-inline: calc(var(--ui-space-2-5) - var(--ui-space-0-5) * var(--_t));
      font-size: calc(var(--ui-text-base) + 1px * var(--_t));
    }
    @media (hover: hover) {
      :host(:hover:not([aria-disabled='true'])) { --_bg: color-mix(in srgb, var(--ui-text) 3%, var(--ui-bg-surface)); }
      :host([data-kind='primary']:hover:not([aria-disabled='true'])) { --_bg: var(--ui-bg-neutral-solid); --_hi: 22%; --_lo: 0%; }
      :host([data-kind='quiet']:hover) { --_bg: color-mix(in srgb, var(--ui-text) 4%, transparent); }
    }
    :host(:active:not([aria-disabled='true'])) { scale: calc(0.97 + 0.01 * var(--_t)); }
    :host([aria-disabled='true']) { cursor: default; }
    :host(.off) { opacity: var(--ui-disabled-opacity); }
    :host(:focus-visible) { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    .sp { inline-size: var(--ui-icon-sm); block-size: var(--ui-icon-sm); fill: none; stroke: currentColor; animation: ui-spin 700ms linear infinite; }
    circle { opacity: 0.3; }
    @media (pointer: coarse) { :host { block-size: calc(var(--_h) + 6px * var(--_f)); } }
    @media (prefers-reduced-motion: reduce) { .sp { animation: none; } }
    @container style(--ui-motion-scale: 0) { .sp { animation: none; } }
    @media (forced-colors: active) {
      :host { border: 1px solid ButtonText; }
      :host(.off) { color: GrayText; }
    }
  `,
})
export class UiEmailDraftButton {
  readonly kind = input<'primary' | 'secondary' | 'quiet'>('secondary', { alias: 'uiEmailDraftBtn' });
  readonly busy = input(false);
}

/** The recipient row inside UiEmailDraft: the recipient list and the attachment. */
@Component({
  selector: 'ui-email-draft-to',
  host: {
    style:
      'display: flex; align-items: center; gap: var(--ui-space-3); min-inline-size: 0; margin-inline: calc(14px * var(--_t)); padding-block: calc(var(--ui-space-2-5) + 2px * var(--_t)) calc(var(--ui-space-2-5) + 1px * var(--_t)); padding-inline: calc(var(--_i) * var(--_f)) calc(var(--ui-space-3) * var(--_f)); border-block-end: 1px solid var(--_hl); color: var(--ui-text-muted)',
    '(document:pointerdown)': 'outside($event)',
  },
  template: `
    <span class="lb" [id]="uid + 'l'" style="flex: none">{{ t().to }}</span>
    <span class="pk" style="position: relative; display: flex; flex: none; min-inline-size: 0; max-inline-size: calc(100% - 9em); margin-inline-start: calc(var(--ui-space-1) * -1)">
      <button #trigger type="button" class="pill" [id]="uid + 't'" aria-haspopup="listbox" [attr.aria-expanded]="open()"
        [attr.aria-controls]="open() ? uid + 'x' : null" [attr.aria-labelledby]="uid + 'l ' + uid + 't'"
        [title]="value() ? value()!.name + ' <' + value()!.email + '>' : ''" (click)="toggle($event)" (keydown)="triggerKey($event)"
        style="gap: calc(var(--ui-space-1-5) - 2px * var(--_t)); min-inline-size: 0; block-size: calc(var(--_e) - 2px * var(--_t)); padding-inline: calc(var(--ui-space-2-5) - 2px * var(--_t)) var(--ui-space-1-5); border-radius: calc(var(--ui-radius-sm) + 2px * var(--_t))">
        <span dir="auto" style="flex: 0 1 auto; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ui-text); font-weight: calc(var(--ui-weight-medium) - 100 * var(--_t))">{{ value()?.name }}</span>
        <span class="em" style="flex: 0 100 auto; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap"><span class="tr">(</span>{{ value()?.email }}<span class="tr">)</span></span>
        <svg class="ui-icon cv" viewBox="0 0 16 16" aria-hidden="true" [style]="icon" style="color: var(--_ic)"><path d="M4.5 6.5 8 10l3.5-3.5" /></svg>
      </button>
      @if (open()) {
        <div #list class="list" role="listbox" tabindex="-1" [id]="uid + 'x'" [attr.aria-label]="t().recipient"
          [attr.aria-activedescendant]="active() < 0 ? null : uid + 'o' + active()" [attr.data-up]="up() || null"
          (keydown)="listKey($event)" (focusout)="lost($event)"
          style="position: absolute; inset-inline-start: 0; z-index: 5; display: grid; gap: var(--ui-space-0-5); box-sizing: border-box; inline-size: calc(260px - 10px * var(--_t)); max-block-size: min(320px, 50vh); overflow: auto; padding: calc(var(--ui-space-1) + 1px * var(--_t)); border-radius: calc(var(--ui-radius-md) + 2px + 2px * var(--_t)); outline: 0; background: var(--ui-bg-surface); box-shadow: 0 0 0 calc(0.5px + 0.5px * var(--_t)) var(--_hl), 0 calc(12px - 2px * var(--_t)) calc(28px + 2px * var(--_t)) calc(-10px + 10px * var(--_t)) color-mix(in srgb, var(--ui-gray-1000) 14%, transparent), 0 1px 2px var(--_s)">
          @for (c of contacts(); track $index; let i = $index) {
            <div class="opt" role="option" [id]="uid + 'o' + i" [attr.aria-selected]="same(c)" [attr.data-active]="i === active() || null"
              (pointermove)="active.set(i)" (click)="choose(c)"
              style="display: flex; align-items: center; gap: var(--ui-space-2-5); padding: calc(var(--ui-space-1-5) + 1.5px * var(--_t)) var(--ui-space-2); border-radius: calc(var(--ui-radius-sm) + 2px * var(--_t)); color: var(--ui-text); cursor: pointer">
              <span aria-hidden="true" style="display: grid; place-items: center; flex: none; inline-size: calc(var(--ui-space-6) + var(--ui-space-1) - 2px * var(--_t)); aspect-ratio: 1; border-radius: calc(var(--ui-radius-sm) + 7px * var(--_t)); background: color-mix(in srgb, var(--ui-text) 6%, transparent); box-shadow: inset 0 0 0 calc(1px * var(--_t)) var(--_hl); color: var(--ui-text-muted); font-size: calc(10px + 0.5px * var(--_t)); font-weight: calc(var(--ui-weight-medium) + 100 * var(--_t)); line-height: var(--ui-leading-base); letter-spacing: calc(0.5px - 0.5px * var(--_t))">{{ initials(c) }}</span>
              <span style="display: grid; flex: 1; min-inline-size: 0"><span dir="auto">{{ c.name }}</span><small style="color: var(--ui-text-muted); font-size: var(--ui-text-sm); line-height: var(--ui-leading-xs)">{{ c.email }}</small></span>
              @if (same(c)) {
                <svg class="ui-icon" viewBox="0 0 16 16" aria-hidden="true" [style]="icon" style="margin-inline-start: auto; color: color-mix(in srgb, var(--ui-text) calc(100% * var(--_t)), var(--ui-hue-blue))"><path d="m3.5 8.5 3 3 6-7" /></svg>
              }
            </div>
          }
        </div>
      }
    </span>
    @if (file(); as f) {
      <span style="display: flex; flex: 0 1 auto; align-items: center; gap: calc(var(--ui-space-1-5) - 1px * var(--_t)); min-inline-size: 0; margin-inline-start: auto">
        <svg class="ui-icon" viewBox="0 0 16 16" aria-hidden="true" [style]="icon" style="color: var(--_ic)"><path d="m12.5 7.5-4.6 4.6a3 3 0 0 1-4.2-4.2l5-5a2 2 0 0 1 2.8 2.8l-5 5a1 1 0 0 1-1.4-1.4l4.6-4.6" /></svg>
        <span [title]="f" [style]="cut">{{ f }}</span>
        <button type="button" class="x" [attr.aria-label]="t().remove(f)" (click)="drop()"
          style="position: relative; justify-content: center; flex: none; inline-size: var(--_xs); aspect-ratio: 1; margin-inline-start: -2px; border-radius: var(--ui-radius-sm)">
          <svg class="ui-icon" viewBox="0 0 16 16" aria-hidden="true" style="inline-size: calc(var(--ui-icon-sm) - 1px * var(--_t)); block-size: calc(var(--ui-icon-sm) - 1px * var(--_t))"><path d="m4.5 4.5 7 7m0-7-7 7" /></svg>
        </button>
      </span>
    } @else if (addable(); as f) {
      <button type="button" class="add" (click)="add(f)"
        style="flex: 0 1 auto; gap: calc(var(--ui-space-1-5) - 2px * var(--_t)); min-inline-size: 0; block-size: calc(var(--_e) - 3.4px * var(--_t)); margin-inline-start: auto; padding-inline: var(--ui-space-1-5) calc(var(--ui-space-2) - 2px * var(--_t)); border-radius: calc(var(--ui-radius-sm) + 2px * var(--_t)); animation: ui-fade-in calc(220ms * var(--_f) * var(--ui-motion-scale)) var(--ui-ease-out)">
        <svg class="ui-icon" viewBox="0 0 16 16" aria-hidden="true" [style]="icon"><path d="M8 3.5v9M3.5 8h9" /></svg>
        <span [style]="cut">{{ t().attach(f) }}</span>
      </button>
    }
  `,
  styles: `
    :host { --_xs: calc(var(--ui-space-6) - var(--ui-space-1) * var(--_t)); }
    button { display: inline-flex; align-items: center; margin: 0; border: 0; padding: 0; background: none; color: inherit; font: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; transition: calc(160ms * var(--ui-motion-scale)) var(--ui-ease-out); transition-property: background-color, box-shadow, color; }
    button:focus-visible { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    .pill { background: color-mix(in srgb, var(--ui-text) calc(2.5% * var(--_t)), transparent); box-shadow: inset 0 0 0 1px var(--_hl); }
    .pill[aria-expanded='true'] { background: color-mix(in srgb, var(--ui-text) calc(5% - 2.5% * var(--_t)), transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--_hl) calc(100% * var(--_t)), transparent); }
    @media (hover: hover) { .pill:hover { background: color-mix(in srgb, var(--ui-text) calc(5% - 2.5% * var(--_t)), transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--_hl) calc(100% * var(--_t)), transparent); } }
    .cv { transition: rotate calc(220ms * var(--ui-motion-scale)) var(--ui-ease-out); }
    [aria-expanded='true'] .cv { rotate: 180deg; }
    .tr { display: none; }
    @container style(--ui-look-tray: 1) { .tr { display: inline; } .lb { text-transform: lowercase; } }
    .list { inset-block-start: calc(100% + var(--ui-space-1-5)); transform-origin: 0 0; animation: in calc(200ms * var(--ui-motion-scale)) var(--ui-ease-out); }
    .list:dir(rtl) { transform-origin: 100% 0; }
    .list[data-up] { inset-block: auto calc(100% + var(--ui-space-1-5)); transform-origin: 50% 100%; }
    @keyframes in { from { opacity: 0; scale: 0.96; } }
    .opt[data-active] { background: color-mix(in srgb, var(--ui-text) calc(6.5% - 1.5% * var(--_t)), transparent); }
    .x { color: var(--_ic); }
    .x::after { content: ''; position: absolute; inset: -2px; }
    .add { background: color-mix(in srgb, var(--ui-text) 4%, transparent); color: color-mix(in srgb, var(--ui-text) calc(100% * var(--_t)), var(--ui-text-muted)); }
    @media (hover: hover) {
      .x:hover, .add:hover { background: color-mix(in srgb, var(--ui-text) 4%, transparent); color: var(--ui-text); }
      .add:hover { background: color-mix(in srgb, var(--ui-text) 7%, transparent); }
    }
    @container (width < 440px) { .em { display: none; } }
    @media (pointer: coarse) { :host { --_xs: calc(var(--ui-space-8) - 2px - 10px * var(--_t)); } }
    @media (forced-colors: active) {
      .pill, .add, .list { border: 1px solid; }
      .opt[data-active] { forced-color-adjust: none; background: Highlight; color: HighlightText; }
      .opt svg, .opt[data-active] * { color: inherit !important; }
      .opt[data-active] * { background: none !important; }
    }
  `,
})
export class UiEmailDraftTo {
  readonly contacts = input.required<readonly DraftContact[]>();
  readonly value = input<DraftContact | null>(null);
  readonly file = input<string | null>(null);
  readonly addable = input<string | null>(null);
  readonly t = input.required<EmailDraftLabels>();
  readonly locked = input(false);
  readonly pick = output<DraftContact>();
  readonly fileChange = output<string | null>();

  protected readonly uid = `ui-email-draft-${nextId++}-`;
  protected readonly open = signal(false);
  protected readonly active = signal(-1);
  protected readonly up = signal(false);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly list = viewChild<ElementRef<HTMLElement>>('list');
  private typed = '';
  private typedAt = 0;

  protected readonly initials = initialsOf;
  protected readonly icon = 'inline-size: calc(var(--ui-icon-md) - 1px * var(--_t)); block-size: calc(var(--ui-icon-md) - 1px * var(--_t))';
  protected readonly cut = 'min-inline-size: 3em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap';
  protected same(c: DraftContact) {
    return sameContact(c, this.value());
  }

  private selected() {
    return Math.max(0, this.contacts().findIndex((c) => this.same(c)));
  }

  protected toggle(e: MouseEvent) {
    if (this.open()) this.close(true);
    else this.show(e.detail ? -1 : this.selected());
  }

  private show(at: number) {
    if (this.locked() || !this.contacts().length) return;
    this.active.set(at);
    this.open.set(true);
    afterNextRender(
      () => {
        const list = this.list()?.nativeElement;
        if (!list) return;
        const r = this.trigger().nativeElement.getBoundingClientRect();
        const view = list.ownerDocument.defaultView;
        this.up.set(!!view && view.innerHeight - r.bottom < list.offsetHeight + 12 && r.top > list.offsetHeight + 12);
        list.focus({ preventScroll: true });
        this.reveal();
      },
      { injector: this.injector },
    );
  }

  close(refocus: boolean) {
    if (!this.open()) return;
    this.open.set(false);
    if (refocus) this.trigger().nativeElement.focus();
  }

  protected choose(c: DraftContact) {
    this.pick.emit(c);
    this.close(true);
  }

  protected triggerKey(e: KeyboardEvent) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    this.show(e.key === 'ArrowUp' ? this.contacts().length - 1 : this.selected());
  }

  protected listKey(e: KeyboardEvent) {
    const n = this.contacts().length;
    const at = this.active();
    let next = -1;
    switch (e.key) {
      case 'ArrowDown':
        next = at < 0 ? this.selected() : Math.min(n - 1, at + 1);
        break;
      case 'ArrowUp':
        next = at < 0 ? this.selected() : Math.max(0, at - 1);
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = n - 1;
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        if (at >= 0) this.choose(this.contacts()[at]);
        else this.close(true);
        return;
      case 'Escape':
        e.preventDefault();
        e.stopPropagation();
        this.close(true);
        return;
      case 'Tab':
        if (e.shiftKey) e.preventDefault();
        this.close(true);
        return;
      default:
        if (e.key.length !== 1 || e.metaKey || e.ctrlKey || e.altKey) return;
        next = this.find(e.key, at);
        if (next < 0) return;
    }
    e.preventDefault();
    this.active.set(next);
    this.reveal();
  }

  private find(key: string, at: number) {
    const now = Date.now();
    this.typed = (now - this.typedAt < 500 ? this.typed : '') + key.toLowerCase();
    this.typedAt = now;
    const list = this.contacts();
    const from = this.typed.length > 1 ? Math.max(at, 0) : at + 1;
    for (let k = 0; k < list.length; k++) {
      const i = (from + k) % list.length;
      if (list[i].name.toLowerCase().startsWith(this.typed)) return i;
    }
    return -1;
  }

  private reveal() {
    afterNextRender(() => this.list()?.nativeElement.querySelector('[data-active]')?.scrollIntoView?.({ block: 'nearest' }), {
      injector: this.injector,
    });
  }

  protected lost(e: FocusEvent) {
    const to = e.relatedTarget as Node | null;
    if (to && !this.list()?.nativeElement.contains(to)) this.close(false);
  }

  protected outside(e: PointerEvent) {
    if (this.open() && !this.el.querySelector('.pk')!.contains(e.target as Node)) this.close(false);
  }

  protected drop() {
    if (this.locked()) return;
    this.fileChange.emit(null);
    this.focusLater('.add');
  }

  protected add(f: string) {
    if (this.locked()) return;
    this.fileChange.emit(f);
    this.focusLater('.x');
  }

  private focusLater(sel: string) {
    afterNextRender(() => this.el.querySelector<HTMLElement>(sel)?.focus(), { injector: this.injector });
  }
}

@Component({
  selector: 'ui-email-draft',
  imports: [NgTemplateOutlet, UiEmailDraftButton, UiEmailDraftTo],
  host: {
    role: 'group',
    style:
      'display: block; box-sizing: border-box; inline-size: 100%; max-inline-size: var(--ui-email-draft-max, calc(480px + 40px * var(--_t))); padding: calc(var(--ui-space-1-5) * var(--_t)); border-radius: calc(var(--ui-radius-md) + 2px + 10px * var(--_t)); background: color-mix(in srgb, var(--ui-tray-bg) calc(100% * var(--_t)), var(--ui-bg-surface)); box-shadow: 0 0 0 calc(0.5px * var(--_f)) var(--_hl), 0 1px 1px -1px var(--_d), 0 1px 2px var(--_d); color: var(--ui-text); font: var(--ui-text-base) / var(--ui-leading-base) var(--ui-font-sans); animation: ui-fade-in calc(320ms * var(--ui-motion-scale)) var(--ui-ease-out)',
    '[attr.aria-labelledby]': 'ariaLabel() ? null : labelledBy()',
    '[attr.aria-label]': 'ariaLabel() || null',
    '[attr.data-phase]': 'state()',
    '(focusin)': 'inside = true',
    '(focusout)': 'inside = host.contains($any($event).relatedTarget)',
  },
  template: `
    <div class="q">
      <header style="display: grid; gap: calc(2px * var(--_t)); padding: calc(var(--ui-space-3) - 4px * var(--_t)) calc(var(--_i) * var(--_f) + 10px * var(--_t)) calc(var(--ui-space-3) - 2px * var(--_t)); border-block-end: calc(1px * var(--_f)) solid var(--_hl)">
        <div style="display: flex; align-items: center; gap: var(--ui-space-2); min-inline-size: 0; font: var(--ui-weight-medium) calc(var(--ui-text-md) + 1px) / var(--ui-leading-lg) var(--ui-font-sans); letter-spacing: calc(-0.15px * var(--_t))">
          @if (reference()) {<span [id]="uid + 'r'" [title]="reference()" [style]="cut">{{ reference() }}</span>}
          @if (status()) {<span dir="auto" [title]="status()" [style]="chip" [style.background]="tint(statusTone())[0]" [style.color]="tint(statusTone())[1]">{{ status() }}</span>}
          @if (amount()) {<span style="margin-inline-start: auto; padding-inline-start: var(--ui-space-2); font-variant-numeric: tabular-nums; white-space: nowrap">{{ amount() }}</span>}
        </div>
        @if (account()) {<span dir="auto" [id]="uid + 'a'" style="color: var(--ui-text-muted); font-size: calc(var(--ui-text-sm) + 1px * var(--_t)); line-height: calc(var(--ui-leading-xs) + 1px * var(--_t))">{{ account() }}</span>}
      </header>
      <div class="pn" [style.opacity]="busy() ? 0.6 : null"
        style="position: relative; border: calc(1px * var(--_t)) solid var(--ui-bg-muted); border-radius: calc(16px * var(--_t)); background: var(--ui-bg-surface); box-shadow: 0 calc(1px * var(--_t)) calc(2px * var(--_t)) var(--_s); transition: opacity calc(220ms * var(--ui-motion-scale)) var(--ui-ease-out)">
        <div #fold>
          <div>
            @if (open()) {
              <ui-email-draft-to [contacts]="contacts()" [value]="recipient()" [file]="attachment()" [addable]="lastFile() ?? attachable()"
                [t]="t()" [locked]="busy()" (pick)="to.set($event)" (fileChange)="attachment.set($event)" />
              <div style="padding: calc(14px - 2px * var(--_t)) calc(var(--_i) * var(--_f) + 14px * var(--_t)) calc(2px + 2px * var(--_t))">
                @if (editing()) {
                  <textarea #area class="ta" dir="auto" rows="2" [attr.aria-label]="t().body" aria-keyshortcuts="Meta+Enter Control+Enter"
                    [value]="body()" (input)="typed($event)" (keydown)="areaKey($event)" (blur)="stopEdit(false)" [style]="text"
                    style="box-sizing: border-box; inline-size: calc(100% + 12px); overflow: hidden; resize: none; field-sizing: content; background: var(--_w); box-shadow: inset 0 0 0 calc(0.5px + 0.5px * var(--_t)) var(--_hl); font-family: inherit"></textarea>
                } @else {
                  @for (k of [textKey()]; track 'text' + k) {
                    <p class="tx" dir="auto" [title]="t().clickToEdit" (click)="textClick($event)" [style]="text"
                      style="cursor: text; transition: background-color calc(160ms * var(--ui-motion-scale)) var(--ui-ease-out); animation: ui-fade-in calc(280ms * var(--ui-motion-scale)) var(--ui-ease-out)">{{ body() }}{{ link() && body() ? ' ' : '' }}@if (link(); as l) {<a class="ln" [href]="l.href">{{ l.label }}</a>}</p>
                  }
                }
              </div>
              <div style="display: flex; flex-wrap: wrap; align-items: center; gap: calc(var(--ui-space-3) - 2px * var(--_t)); padding-block: calc(14px - 4px * var(--_t)); padding-inline: calc(var(--_i) * var(--_f) + 14px * var(--_t)) calc(var(--ui-space-3) - 2px * var(--_t))">
                <span class="tw" style="display: flex; align-items: center; gap: calc(var(--ui-space-2) - 2px * var(--_t))">
                  @if (tones().length) {
                    <span role="group" [attr.aria-label]="t().tone" style="display: flex; gap: var(--_g, calc(var(--ui-space-1) - 2px * var(--_t)))">
                      @for (o of tones(); track o.id) {
                        <button type="button" class="tn" [attr.aria-pressed]="!editing() && tone() === o.id" (click)="pickTone(o)" [style]="btn">{{ o.label }}</button>
                      }
                    </span>
                  }
                  <button #pen type="button" class="tn pe" [attr.aria-pressed]="editing()" [attr.aria-label]="t().edit" (mousedown)="$event.preventDefault()" (click)="toggleEdit()"
                    [style]="btn + '; inline-size: var(--_e); padding: 0'">
                    <svg class="ui-icon" viewBox="0 0 16 16" aria-hidden="true" style="inline-size: calc(var(--ui-icon-md) - 1px * var(--_t)); block-size: calc(var(--ui-icon-md) - 1px * var(--_t))"><path d="M10.6 3.2a1.4 1.4 0 0 1 2 2L5.8 12l-2.6.8.8-2.6z" /></svg>
                  </button>
                </span>
                <span class="cl"><ng-container *ngTemplateOutlet="hint; context: { $implicit: uid + 'h1' }" /></span>
                <span class="tr"><ng-container *ngTemplateOutlet="actions; context: { $implicit: uid + 'h2' }" /></span>
              </div>
              @if (err(); as e) {
                <div [style]="row" style="margin-inline: calc(14px * var(--_t)); padding-inline: calc(var(--_i) * var(--_f)) calc(var(--ui-space-3) * var(--_f)); border-block-start: 1px solid var(--_hl); color: var(--ui-danger); animation: ui-nudge calc(400ms * var(--ui-motion-scale)) var(--ui-ease-out)">
                  <span class="ti" aria-hidden="true" [style]="tile" style="background: var(--ui-danger-soft)"><svg class="ui-icon" viewBox="0 0 16 16" [style]="small"><path d="M8 4.8v3.7M8 11h.01" /></svg></span>
                  <span style="flex: 1; min-inline-size: 0; overflow-wrap: anywhere">{{ e }}</span>
                  <button type="button" uiEmailDraftBtn="quiet" style="margin-inline-start: auto" (click)="retryIt()">{{ t().retry }}</button>
                </div>
              }
            } @else {
              <div [style]="row" style="padding-inline: calc(var(--_i) * var(--_f) + 12px * var(--_t)) calc(var(--ui-space-3) - 2px * var(--_t)); color: color-mix(in srgb, var(--ui-text) calc(50% * var(--_t)), var(--ui-text-muted)); font-size: calc(var(--ui-text-base) + 1px * var(--_t))">
                <span class="ti" aria-hidden="true" [style]="tile" [style.background]="state() === 'sent' ? 'var(--ui-success-soft)' : 'var(--_w)'"
                  [style.color]="state() === 'sent' ? 'var(--ui-success)' : 'var(--_ic)'">
                  <svg class="ui-icon" viewBox="0 0 16 16" [style]="small">
                    @if (state() === 'sent') {<path d="m3.5 8.5 3 3 6-7" />} @else {<path d="m4.5 4.5 7 7m0-7-7 7" />}
                  </svg>
                </span>
                <span [style]="cut">
                  @if (state() === 'sent') {
                    {{ t().sentTo }} <b dir="auto" style="color: var(--ui-text); font-weight: var(--ui-weight-medium)">{{ recipient()?.name }}</b>@if (attachment(); as f) { {{ t().with }} {{ f }} }
                  } @else {
                    {{ t().discarded }}
                  }
                </span>
                <button type="button" uiEmailDraftBtn="quiet" class="undo" style="margin-inline-start: auto" (click)="undoIt()">{{ t().undo }}</button>
              </div>
            }
          </div>
        </div>
      </div>
      <footer class="ft" style="display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2); box-sizing: border-box; min-block-size: calc(48px * var(--_f)); padding-block: var(--ui-space-2-5) calc(var(--ui-space-2-5) - 4px * var(--_t)); padding-inline: calc(var(--_i) * var(--_f) + 10px * var(--_t)) var(--ui-space-2-5); border-block-start: calc(1px * var(--_f)) solid var(--_hl)">
        @if (agent()) {<span [class.nx]="open()" [title]="agent()" [style]="cut" style="min-inline-size: 0; font-size: calc(var(--ui-text-base) + 1px * var(--_t))">{{ agent() }}</span>}
        @for (k of [phase()]; track 'phase:' + k) {
          <span [style]="chip" [style.background]="tint(k === 'discarded' ? 'neutral' : 'success')[0]" [style.color]="tint(k === 'discarded' ? 'neutral' : 'success')[1]">{{ k === 'sent' ? t().sentChip : k === 'discarded' ? t().discardedChip : t().ready }}</span>
        }
        @if (open()) {
          <span class="cl"><ng-container *ngTemplateOutlet="actions; context: { $implicit: uid + 'h1' }" /></span>
          <span class="tr"><ng-container *ngTemplateOutlet="hint; context: { $implicit: uid + 'h2' }" /></span>
        }
      </footer>
    </div>
    <p class="ui-sr" role="status">{{ said() }}</p>

    <ng-template #hint let-id><span class="hn" dir="auto" [id]="id" style="margin-inline-start: auto; color: var(--ui-text-muted); font-size: var(--ui-text-sm); line-height: var(--ui-leading-xs); white-space: nowrap">{{ empty() ? t().emptyHint : t().shortcut(key) }}</span></ng-template>
    <ng-template #actions let-hint>
      <span style="display: flex; gap: var(--ui-space-2); margin-inline-start: auto">
        <button type="button" uiEmailDraftBtn="secondary" [attr.aria-disabled]="busy() || null" (click)="discardIt()">{{ t().discard }}</button>
        <button type="button" uiEmailDraftBtn="primary" class="send" [busy]="busy()" [class.off]="empty()"
          [attr.aria-disabled]="busy() || empty() || null" [attr.aria-describedby]="empty() ? hint : null" (click)="send()">{{ busy() ? t().sending : t().send }}</button>
      </span>
    </ng-template>
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_f: calc(1 - var(--_t));
      --_i: var(--ui-space-4);
      --_e: calc(var(--ui-space-6) + var(--ui-space-1));
      --_hl: color-mix(in srgb, var(--ui-bg-muted) 88%, var(--ui-bg-surface));
      --_s: color-mix(in srgb, var(--ui-gray-1000) 6%, transparent);
      --_d: color-mix(in srgb, var(--_s) calc(100% * var(--_f)), transparent);
      --_w: color-mix(in srgb, var(--ui-text) 4%, transparent);
      --_ic: light-dark(color-mix(in srgb, var(--ui-icon) 72%, var(--ui-bg-surface)), color-mix(in srgb, var(--ui-icon) 85%, var(--ui-bg-surface)));
    }
    :host::before { content: 'x x x x x x x x' / ''; display: block; block-size: 0; overflow: hidden; font-size: 0; word-spacing: calc(var(--ui-email-draft-max, calc(480px + 40px * var(--_t))) / 7); }
    .q { container-type: inline-size; }
    @media (hover: hover) { .tx:hover { background: var(--_w); } }
    .ln { color: color-mix(in srgb, var(--ui-text) calc(100% * var(--_f)), currentColor); font-weight: calc(var(--ui-weight-medium) - 100 * var(--_t)); text-decoration: underline calc(1px + 0.5px * var(--_t)) color-mix(in srgb, currentColor 30%, transparent); text-underline-offset: calc(3px + 1px * var(--_t)); transition: text-decoration-color calc(160ms * var(--ui-motion-scale)); }
    @media (hover: hover) { .ln:hover { text-decoration-color: currentColor; } }
    a:focus-visible, .tn:focus-visible { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    .ta { border: 0; outline: 0; }
    .tn { --_r: color-mix(in srgb, var(--_hl) calc(100% * var(--_f)), transparent); border: 0; background: none; box-shadow: inset 0 0 0 1px var(--_r); color: var(--ui-text-muted); }
    @media (hover: hover) { .tn:hover { background: color-mix(in srgb, var(--ui-text) calc(3% * var(--_t)), transparent); color: var(--ui-text); } }
    .tn[aria-pressed='true'] { --_r: var(--_hl); background: color-mix(in srgb, var(--ui-text) calc(6.5% - 4% * var(--_t)), transparent); color: var(--ui-text); }
    .tn:active { scale: calc(0.97 + 0.01 * var(--_t)); }
    .pe:not([aria-pressed='true']) { --_r: transparent; }
    .pe { color: var(--_ic); }
    .tr { display: none; }
    .cl { display: contents; }
    @container style(--ui-look-tray: 1) { .cl { display: none; } .tr { display: contents; } }
    @container (width < 420px) { .hn { display: none; } }
    @container (width < 380px) {
      header, .pn, .ft { --_i: 14px; }
      .tw { --_g: 2px; --_p: calc(var(--ui-space-2) + 1px * var(--_t)); }
      .nx { display: none; }
      @container style(--ui-look-tray: 1) { .nx { display: block; } }
    }
    @media (pointer: coarse) { :host { --_e: calc(var(--ui-space-8) + 2px - 6px * var(--_t)); } }
    @media (forced-colors: active) {
      :host { outline: calc(1px * var(--_f)) solid; }
      .tn, .ta, .ti { border: 1px solid; }
      .tn[aria-pressed='true'] { forced-color-adjust: none; background: Highlight; color: HighlightText; }
    }
  `,
})
export class UiEmailDraft {
  /** What the email is about, at the start of the header: an invoice, a subscription, a ticket. Also the card's name. */
  readonly reference = input<string>();
  /** The account or company, under the reference. */
  readonly account = input<string>();
  /** An amount at the end of the header. */
  readonly amount = input<string>();
  /** A short status chip after the reference. */
  readonly status = input<string>();
  readonly statusTone = input<EmailDraftStatusTone>('warning');
  /** Who wrote the draft, at the start of the last row. */
  readonly agent = input<string>();
  /** People the email can go to. The first one is picked until `to` is set. */
  readonly contacts = input.required<readonly DraftContact[]>();
  /** The recipient. `null` means the first contact. */
  readonly to = model<DraftContact | null>(null);
  /** Text variants. The row of tone buttons is hidden when there are none. */
  readonly tones = input<readonly DraftTone[]>([]);
  /** The pressed tone's id; `null` once the text is edited by hand. With tones and no body, the first tone is picked. */
  readonly tone = model<string | null>(null);
  /** The email text, whether a tone wrote it or the reviewer did. */
  readonly body = model('');
  /** The attached file's name; `null` when there is none. Removing it keeps the name so it can be added back. */
  readonly attachment = model<string | null>(null);
  /** A file that can be attached while `attachment` is null, for drafts that start without it. */
  readonly attachable = input<string | null>(null);
  /** A link shown after the text and sent along in the payload. */
  readonly link = input<DraftLink | null>(null);
  /** draft, sending (after Send, until you set sent or draft), sent or discarded. */
  readonly state = model<EmailDraftState>('draft');
  /** Why the last send failed. Shown above the last row with Retry until the next edit or send. */
  readonly error = input<string | null>(null);
  /** ⌘ Enter or Ctrl Enter in the text sends it. */
  readonly submitShortcut = input(true, { transform: booleanAttribute });
  readonly labels = input<Partial<EmailDraftLabels>>({});
  /** A name for the card when there is no reference. */
  readonly ariaLabel = input<string>(undefined, { alias: 'aria-label' });

  /** Send was pressed. `state` is now 'sending': set it to 'sent' when delivery is accepted, or back to 'draft' with an `error`. */
  readonly send$ = output<EmailDraftPayload>({ alias: 'send' });
  readonly discard = output<void>();
  /** Undo was pressed after a send or a discard; the draft is back as it was. */
  readonly undo = output<'sent' | 'discarded'>();

  protected readonly uid = `ui-email-draft-${nextId++}-`;
  protected readonly cut = 'overflow: hidden; text-overflow: ellipsis; white-space: nowrap';
  protected readonly chip =
    'flex: none; padding: 2px calc(var(--ui-space-1-5) + 2px * var(--_t)); border-radius: calc(5px + 3px * var(--_t)); font: var(--ui-weight-medium) calc(var(--ui-text-sm) + 0.5px * var(--_t)) / calc(var(--ui-leading-xs) + 2.6px * var(--_t)) var(--ui-font-sans); letter-spacing: 0; white-space: nowrap; animation: ui-fade-in calc(260ms * var(--ui-motion-scale)) var(--ui-ease-out)';
  protected readonly text =
    'display: block; margin: -4px -6px; padding: 4px 6px; border-radius: calc(var(--ui-radius-sm) + 2px * var(--_t)); color: color-mix(in srgb, var(--ui-text) calc(100% - 50% * var(--_t)), var(--ui-text-muted)); font-size: calc(var(--ui-text-base) + 2px * var(--_t)); line-height: calc(var(--ui-leading-base) + 4px * var(--_t)); white-space: pre-wrap; overflow-wrap: anywhere';
  protected readonly btn =
    'display: inline-grid; place-items: center; box-sizing: border-box; block-size: var(--_e); margin: 0; padding: 0 var(--_p, calc(var(--ui-space-2-5) - 1px * var(--_t))); border-radius: calc(var(--ui-radius-sm) + 2px * var(--_t)); font: inherit; font-size: calc(var(--ui-text-base) - 0.5px * var(--_t)); font-weight: calc(var(--ui-weight-medium) - 100 * var(--_t)); cursor: pointer; -webkit-tap-highlight-color: transparent; transition: calc(160ms * var(--ui-motion-scale)) var(--ui-ease-out); transition-property: background-color, box-shadow, color, scale';
  protected readonly row = 'display: flex; align-items: center; gap: var(--ui-space-2-5); padding-block: var(--ui-space-3)';
  protected readonly tile =
    'display: grid; place-items: center; flex: none; inline-size: calc(var(--ui-space-6) + 2px * var(--_t)); aspect-ratio: 1; border-radius: calc(var(--ui-radius-sm) + 7px * var(--_t))';
  protected readonly small = 'inline-size: var(--ui-icon-sm); block-size: var(--ui-icon-sm)';
  protected tint(tone: EmailDraftStatusTone): [string, string] {
    if (tone === 'neutral') return ['var(--_w)', 'var(--ui-text-muted)'];
    const ink = `var(--ui-${tone})`;
    return [
      `var(--ui-${tone}-soft)`,
      tone === 'warning' ? `color-mix(in srgb, ${ink} calc(100% * var(--_t)), light-dark(oklch(from var(--ui-hue-amber) calc(l - .2) calc(c * .7) h), var(--ui-hue-amber)))` : ink,
    ];
  }
  protected readonly t = computed<EmailDraftLabels>(() => ({ ...EMAIL_DRAFT_LABELS, ...this.labels() }));
  protected readonly recipient = computed(() => this.to() ?? this.contacts()[0] ?? null);
  protected readonly toneDef = computed(() => this.tones().find((o) => o.id === this.tone()) ?? null);
  protected readonly open = computed(() => this.state() === 'draft' || this.state() === 'sending');
  protected readonly busy = computed(() => this.state() === 'sending');
  protected readonly empty = computed(() => !this.body().trim());
  protected readonly phase = computed(() => (this.open() ? 'ready' : this.state()));
  protected readonly editing = signal(false);
  protected readonly textKey = signal(0);
  protected readonly said = signal('');
  protected readonly err = linkedSignal(() => this.error());
  protected readonly lastFile = linkedSignal<string | null, string | null>({
    source: this.attachment,
    computation: (file, prev) => file ?? prev?.value ?? null,
  });
  protected readonly labelledBy = computed(() => [this.reference() ? this.uid + 'r' : '', this.account() ? this.uid + 'a' : ''].join(' ').trim() || null);

  protected readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected inside = false;
  private readonly doc = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly area = viewChild<ElementRef<HTMLTextAreaElement>>('area');
  private readonly penEl = viewChild<ElementRef<HTMLButtonElement>>('pen');
  private readonly foldEl = viewChild.required<ElementRef<HTMLElement>>('fold');
  private snapshot: { to: DraftContact | null; tone: string | null; body: string; attachment: string | null } | null = null;
  protected readonly key = /Mac|iPhone|iPad|iPod/.test(this.doc.defaultView?.navigator.platform ?? '') ? '⌘' : 'Ctrl';

  constructor() {
    effect(() => {
      const tone = this.toneDef();
      const to = this.recipient();
      if (tone && to && untracked(this.state) === 'draft') untracked(() => this.body.set(tone.body(to)));
    });

    effect(() => {
      const e = this.err();
      if (e) untracked(() => this.said.set(e));
    });

    let was = untracked(this.state);
    effect(() => {
      const now = this.state();
      const before = was;
      was = now;
      if (now === before) return;
      untracked(() => {
        const inside = this.inside;
        if (now === 'sent' || now === 'discarded') {
          this.snapshot ??= this.take();
          this.editing.set(false);
          this.said.set(this.receipt(now));
          if (inside) this.focus('.undo');
        } else if (now === 'draft' && before === 'sending') {
          this.err.set(this.error());
          if (inside) this.focus('.send');
        }
      });
    });

    afterNextRender(() => {
      if (isDevMode() && !this.reference() && !this.ariaLabel()) {
        console.warn('ui-email-draft: give it a reference or an aria-label, so the card has a name.', this.host);
      }
      if (isDevMode() && !this.contacts().length) console.warn('ui-email-draft: contacts is empty, so there is no one to send to.', this.host);
      this.glide();
    });
  }

  ngOnInit() {
    if (this.tone() === null && !this.body() && this.tones().length) this.tone.set(this.tones()[0].id);
  }

  protected pickTone(o: DraftTone) {
    if (this.busy()) return;
    this.err.set(null);
    this.tone.set(o.id);
    const to = this.recipient();
    if (to) this.body.set(o.body(to));
    this.textKey.update((k) => k + 1);
  }

  protected textClick(e: MouseEvent) {
    if (!(e.target as HTMLElement).closest('a')) this.startEdit();
  }

  protected toggleEdit() {
    if (this.editing()) this.stopEdit(true);
    else this.startEdit();
  }

  private startEdit() {
    if (this.busy()) return;
    this.editing.set(true);
    afterNextRender(
      () => {
        const ta = this.area()?.nativeElement;
        if (!ta) return;
        this.fit(ta);
        ta.focus();
        ta.setSelectionRange(ta.value.length, ta.value.length);
      },
      { injector: this.injector },
    );
  }

  stopEdit(refocus: boolean) {
    if (!this.editing()) return;
    this.editing.set(false);
    this.textKey.update((k) => k + 1);
    if (refocus) this.penEl()?.nativeElement.focus();
  }

  protected typed(e: Event) {
    const ta = e.target as HTMLTextAreaElement;
    this.body.set(ta.value);
    this.tone.set(null);
    this.err.set(null);
    this.fit(ta);
  }

  private fit(ta: HTMLTextAreaElement) {
    if (this.doc.defaultView?.CSS?.supports?.('field-sizing', 'content')) return;
    ta.style.height = 'auto';
    ta.style.height = `${ta.scrollHeight}px`;
  }

  protected areaKey(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault();
      this.stopEdit(true);
    } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !e.isComposing && this.submitShortcut()) {
      e.preventDefault();
      if (this.empty()) return;
      this.editing.set(false);
      this.textKey.update((k) => k + 1);
      this.send();
      this.focus('.send');
    }
  }

  /** Sends the draft as it is now, as if Send were pressed. */
  send() {
    const to = this.recipient();
    if (this.state() !== 'draft' || this.empty() || !to) return;
    this.snapshot = this.take();
    this.err.set(null);
    this.state.set('sending');
    this.said.set(this.t().sending);
    this.send$.emit({ to, body: this.body(), attachment: this.attachment(), tone: this.tone(), link: this.link() });
  }

  protected retryIt() {
    this.inside = true;
    this.send();
    this.focus('.send');
  }

  protected discardIt() {
    if (this.state() !== 'draft') return;
    this.snapshot = this.take();
    this.err.set(null);
    this.state.set('discarded');
    this.discard.emit();
  }

  protected undoIt() {
    const was = this.state();
    if (was !== 'sent' && was !== 'discarded') return;
    const s = this.snapshot;
    this.snapshot = null;
    if (s) {
      this.to.set(s.to);
      this.tone.set(s.tone);
      this.body.set(s.body);
      this.attachment.set(s.attachment);
    }
    this.state.set('draft');
    this.textKey.update((k) => k + 1);
    this.said.set(this.t().restored);
    this.undo.emit(was);
    this.focus('.send');
  }

  private take() {
    return { to: this.to(), tone: this.tone(), body: this.body(), attachment: this.attachment() };
  }

  private receipt(s: EmailDraftState) {
    const t = this.t();
    const f = this.attachment();
    return s === 'sent' ? [t.sentTo, this.recipient()?.name, f ? `${t.with} ${f}` : ''].filter(Boolean).join(' ') : t.discarded;
  }

  private focus(sel: string) {
    afterNextRender(
      () => {
        const all = [...this.host.querySelectorAll<HTMLElement>(sel)];
        (all.find((el) => el.getClientRects().length) ?? all[0])?.focus();
      },
      { injector: this.injector },
    );
  }

  private glide() {
    const box = this.foldEl().nativeElement;
    const inner = box.firstElementChild as HTMLElement;
    const view = this.doc.defaultView;
    if (!view?.ResizeObserver || !box.animate) return;
    let h = inner.offsetHeight;
    let w = inner.offsetWidth;
    let run: Animation | null = null;
    const ro = new view.ResizeObserver(() => {
      const next = inner.offsetHeight;
      const from = run ? box.getBoundingClientRect().height : h;
      const resized = inner.offsetWidth !== w;
      h = next;
      w = inner.offsetWidth;
      run?.cancel();
      run = null;
      box.style.overflow = '';
      const style = view.getComputedStyle(box);
      const scale = parseFloat(style.getPropertyValue('--ui-motion-scale'));
      if (resized || from === next || scale === 0 || view.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      box.style.overflow = 'clip';
      const a = box.animate([{ height: `${from}px` }, { height: `${next}px` }], {
        duration: 360 * (scale || 1),
        easing: style.getPropertyValue('--ui-ease-out').trim() || 'ease-out',
      });
      run = a;
      a.onfinish = () => {
        if (run !== a) return;
        run = null;
        box.style.overflow = '';
      };
    });
    ro.observe(inner);
    this.destroyRef.onDestroy(() => ro.disconnect());
  }
}
