// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Kbd, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens), which `npx ochreui init` adds once.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-kbd-bg      chip fill   (default: a faint wash of the text color; --ui-bg-overlay with data-ui-look="tray")
 *   --ui-kbd-edge    chip ring   (default: a faint ring of the text color; --ui-border with data-ui-look="tray")
 *
 * With data-ui-look="tray" the chip is a keycap: 2px larger, muted text and a darker bottom edge.
 */
import { Component, DOCUMENT, ElementRef, PLATFORM_ID, afterEveryRender, computed, inject, input, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export type KbdPlatform = 'mac' | 'other';
export type KbdSize = 'sm' | 'md';

export interface KbdKey {
  /** What is drawn. */
  glyph: string;
  /** What screen readers hear. */
  spoken: string;
  /** A symbol such as ⌘ or ↵, drawn a little larger so it looks the same size as a letter. */
  symbol: boolean;
}

type Named = [mac: string, macSpoken: string, other: string, otherSpoken: string];

const NAMED: Record<string, Named> = {
  mod: ['⌘', 'Command', 'Ctrl', 'Control'],
  cmd: ['⌘', 'Command', '⌘', 'Command'],
  ctrl: ['⌃', 'Control', 'Ctrl', 'Control'],
  alt: ['⌥', 'Option', 'Alt', 'Alt'],
  shift: ['⇧', 'Shift', 'Shift', 'Shift'],
  enter: ['↵', 'Return', 'Enter', 'Enter'],
  esc: ['Esc', 'Escape', 'Esc', 'Escape'],
  tab: ['⇥', 'Tab', 'Tab', 'Tab'],
  space: ['Space', 'Space', 'Space', 'Space'],
  backspace: ['⌫', 'Backspace', 'Backspace', 'Backspace'],
  delete: ['⌦', 'Delete', 'Del', 'Delete'],
  up: ['↑', 'Up arrow', '↑', 'Up arrow'],
  down: ['↓', 'Down arrow', '↓', 'Down arrow'],
  left: ['←', 'Left arrow', '←', 'Left arrow'],
  right: ['→', 'Right arrow', '→', 'Right arrow'],
  pageup: ['PgUp', 'Page up', 'PgUp', 'Page up'],
  pagedown: ['PgDn', 'Page down', 'PgDn', 'Page down'],
  home: ['Home', 'Home', 'Home', 'Home'],
  end: ['End', 'End', 'End', 'End'],
};

const PUNCTUATION: Record<string, string> = {
  '.': 'Period',
  ',': 'Comma',
  '/': 'Slash',
  '\\': 'Backslash',
  '?': 'Question mark',
  '!': 'Exclamation mark',
  ';': 'Semicolon',
  ':': 'Colon',
  "'": 'Quote',
  '`': 'Backtick',
  '-': 'Minus',
  '=': 'Equals',
  '+': 'Plus',
  '[': 'Left bracket',
  ']': 'Right bracket',
};

const SYMBOL = /^[⌘⌃⌥⇧↵⇥⌫⌦↑↓←→]$/;

/** Turns one key name into what is drawn and what is read. */
export function resolveKey(key: string, platform: KbdPlatform): KbdKey {
  const named = NAMED[key === ' ' ? 'space' : key.toLowerCase()];
  if (named) {
    const [glyph, spoken] = platform === 'mac' ? [named[0], named[1]] : [named[2], named[3]];
    return { glyph, spoken, symbol: SYMBOL.test(glyph) };
  }
  const glyph = key.length === 1 ? key.toUpperCase() : key;
  return { glyph, spoken: PUNCTUATION[key] ?? glyph, symbol: false };
}

function detectPlatform(nav?: Navigator & { userAgentData?: { platform?: string } }): KbdPlatform {
  return /mac|iphone|ipad|ipod/i.test(nav?.userAgentData?.platform || nav?.platform || '') ? 'mac' : 'other';
}

@Component({
  selector: 'kbd[ui-kbd]',
  host: {
    class: 'ui-kbd',
    '[attr.data-size]': 'size()',
    '[attr.data-platform]': 'resolved()',
    '[attr.data-empty]': '!parts().length && blank() ? "" : null',
  },
  template: `
    @if (parts().length) {
      <span class="keys" aria-hidden="true">
        @for (k of parts(); track $index) {
          <span [class.sym]="k.symbol">{{ k.glyph }}</span>
        }
      </span>
      <span class="sr">{{ spoken() }}</span>
    } @else {
      <ng-content />
    }
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_d: calc(1px * var(--_t));
      --_h: var(--ui-space-4);
      --_px: var(--ui-space-1);
      --_fs: calc(var(--ui-text-sm) * 0.875 + 0.5px * var(--_t));
      --_edge: var(--ui-kbd-edge, color-mix(in srgb, var(--ui-border) calc(var(--_t) * 100%), color-mix(in srgb, currentColor 8%, transparent)));
      display: inline-flex;
      align-items: center;
      justify-content: center;
      box-sizing: border-box;
      block-size: calc(var(--_h) + 2 * var(--_d));
      min-inline-size: calc(var(--_h) + 2 * var(--_d));
      padding: 0 calc(var(--_px) + var(--_d));
      border-radius: calc(var(--_px) + var(--_d));
      background: var(--ui-kbd-bg, color-mix(in srgb, var(--ui-bg-overlay) calc(var(--_t) * 100%), color-mix(in srgb, currentColor 10%, transparent)));
      box-shadow: inset 0 calc(-1px * var(--_t)) 0 var(--ui-border-strong), inset 0 0 0 calc(0.5px + 0.5px * var(--_t)) var(--_edge);
      color: color-mix(in srgb, var(--ui-text-muted) calc(var(--_t) * 100%), currentColor);
      font-family: var(--ui-font-sans);
      font-size: var(--_fs);
      font-weight: var(--ui-weight-medium);
      line-height: 1;
      letter-spacing: 0.02em;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      vertical-align: middle;
      user-select: none;
    }
    :host([data-size='md']) {
      --_h: var(--ui-space-5);
      --_px: calc(var(--ui-space-1) + 1px);
      --_fs: var(--ui-text-sm);
    }
    :host(:empty),
    :host([data-empty]) { display: none; }
    .keys { display: flex; align-items: center; gap: 1px; direction: ltr; unicode-bidi: isolate; }
    :host([data-platform='other']) .keys { gap: 3px; }
    .sym { font-size: 1.1em; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    @media (prefers-contrast: more) {
      :host { --_edge: var(--ui-kbd-edge, color-mix(in srgb, var(--ui-border-strong) calc(var(--_t) * 100%), color-mix(in srgb, currentColor 45%, transparent))); }
    }
    @media (forced-colors: active) {
      :host { border: 1px solid CanvasText; box-shadow: none; }
    }
  `,
})
export class UiKbd {
  /** One key or a combo, in the order people press them: `'esc'` or `['mod', 'shift', 'a']`. `mod` is ⌘ on a Mac and Ctrl elsewhere. */
  readonly keys = input<string | readonly string[]>();
  /** `sm` for menus and running text, `md` for shortcut lists. */
  readonly size = input<KbdSize>('sm');
  /** Forces Mac symbols or Windows and Linux words. Detected from the browser when left out. */
  readonly platform = input<KbdPlatform>();

  private readonly detected: KbdPlatform = isPlatformBrowser(inject(PLATFORM_ID)) ? detectPlatform(inject(DOCUMENT).defaultView?.navigator) : 'other';
  protected readonly resolved = computed(() => this.platform() ?? this.detected);
  protected readonly parts = computed(() => {
    const keys = this.keys();
    const list = keys === undefined ? [] : typeof keys === 'string' ? [keys] : keys;
    return list.filter((k) => k !== '').map((k) => resolveKey(k, this.resolved()));
  });
  protected readonly spoken = computed(() => this.parts().map((k) => k.spoken).join(' '));
  protected readonly blank = signal(false);

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterEveryRender({ read: () => this.blank.set(!host.textContent?.trim()) });
  }
}
