// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Code Block, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens and the .ui-btn-icon / .ui-sr primitives), which `npx ochreui init` adds once.
 *
 * <ui-code-block language="ts" filename="agents/reviewer.ts" lineNumbers [highlightLines]="[8, 9]" [code]="source" />
 * Code to read and copy: a header with the file name (or the language) and a copy button, optional line numbers,
 * highlighted lines, and long lines that scroll inside. A small built-in colorizer handles TypeScript / JavaScript,
 * JSON, shell and Python; anything else stays plain text.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-code-block-radius     outer corners (default 10px; Classic 12px)
 *   --ui-code-block-bg         the block (default: the surface; Classic: the subtle tray)
 *   --ui-code-block-well       behind the code (default: the surface)
 *   --ui-code-block-mark       tint of highlighted lines (default: a faint info blue)
 *   --ui-code-block-mark-edge  the 2px edge at the start of highlighted lines
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  afterNextRender,
  booleanAttribute,
  computed,
  inject,
  input,
  isDevMode,
  output,
  signal,
  viewChild,
} from '@angular/core';

export interface CodeBlockLabels {
  /** The copy button's name and tooltip. */
  copy: string;
  /** The button's name and the announcement after a copy. */
  copied: string;
  /** Names the block when it has no file name or language, and ends the scroll region's name. */
  code: string;
  /** Announced when the clipboard refused; the code is selected instead. */
  copyFailed: string;
}

/** The languages that get colors. Any other string shows as plain text, with its name in the header. */
export type CodeBlockLanguage = 'ts' | 'tsx' | 'js' | 'jsx' | 'json' | 'bash' | 'sh' | 'shell' | 'zsh' | 'python' | 'py' | (string & {});

const LABELS: CodeBlockLabels = {
  copy: 'Copy code',
  copied: 'Copied',
  code: 'Code',
  copyFailed: 'Selected. Press Ctrl+C or ⌘C to copy.',
};

const NAMES: Record<string, string> = {
  ts: 'TypeScript', typescript: 'TypeScript', tsx: 'TSX', js: 'JavaScript', javascript: 'JavaScript', jsx: 'JSX',
  json: 'JSON', bash: 'Bash', sh: 'Shell', shell: 'Shell', zsh: 'Zsh', py: 'Python', python: 'Python',
};

type Kind = '' | 'k' | 's' | 'f' | 'n' | 'c';
interface Token { k: Kind; v: string }
type Rules = [RegExp, Kind][];

const STR = String.raw`"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'`;
const words = (list: string) => new RegExp(String.raw`\b(?:${list})\b`, 'y');

const TS: Rules = [
  [/\/\/.*|\/\*[\s\S]*?(?:\*\/|$)/y, 'c'],
  [/`(?:\\[\s\S]|[^`\\])*`?/y, 's'],
  [new RegExp(STR, 'y'), 's'],
  [words('abstract|as|async|await|break|case|catch|class|const|continue|debugger|declare|default|delete|do|else|enum|export|extends|finally|for|from|function|if|implements|import|in|instanceof|interface|keyof|let|new|of|private|protected|public|readonly|return|satisfies|static|super|switch|this|throw|try|type|typeof|var|void|while|yield'), 'k'],
  [/\b(?:true|false|null|undefined|NaN|Infinity)\b|\b0[xXbBoO][\da-fA-F_]+n?\b|\b\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?n?\b/y, 'n'],
  [/[A-Za-z_$][\w$]*(?=\s*(?:<[^<>()]*>)?\()/y, 'f'],
  [/[A-Za-z_$][\w$]*/y, ''],
];

const RULES: Record<string, Rules> = {
  ts: TS,
  json: [
    [/"(?:\\.|[^"\\\n])*"(?=\s*:)/y, 'k'],
    [/"(?:\\.|[^"\\\n])*"/y, 's'],
    [/-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|\b(?:true|false|null)\b/y, 'n'],
  ],
  sh: [
    [/(?<=^|\s)#.*/my, 'c'],
    [new RegExp(STR, 'y'), 's'],
    [/\$\{[^}\n]*\}|\$\w+|\$[@#?$!*-]/y, 'k'],
    [/(?<=(?:^[ \t]*(?:\$[ \t]+)?)|(?:[|;&(][ \t]*))[\w./~+-]+(?![\w./~+-]*=)/my, 'f'],
    [/[^\s|;&<>()"'$`]+/y, ''],
  ],
  py: [
    [/#.*/y, 'c'],
    [/(?:[rRbBuUfF]{1,2})?(?:"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')/y, 's'],
    [/@[\w.]+/y, 'k'],
    [words('and|as|assert|async|await|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|nonlocal|not|or|pass|raise|return|try|while|with|yield'), 'k'],
    [/\b(?:True|False|None)\b|\b\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?j?\b/y, 'n'],
    [/[A-Za-z_]\w*(?=\()/y, 'f'],
    [/[A-Za-z_]\w*/y, ''],
  ],
};

const ALIASES: Record<string, string> = {
  ts: 'ts', tsx: 'ts', js: 'ts', jsx: 'ts', mjs: 'ts', cjs: 'ts', typescript: 'ts', javascript: 'ts',
  json: 'json', jsonc: 'json', bash: 'sh', sh: 'sh', shell: 'sh', zsh: 'sh', console: 'sh', py: 'py', python: 'py',
};

/** Splits code into lines of colored tokens; it reruns only when `code` or `language` change. */
function tokenize(code: string, language = ''): Token[][] {
  const rules = RULES[ALIASES[language.toLowerCase()]] ?? [];
  const lines: Token[][] = [[]];
  const push = (k: Kind, v: string) =>
    v.split('\n').forEach((part, i) => {
      if (i) lines.push([]);
      const line = lines[lines.length - 1];
      const last = line[line.length - 1];
      if (!part) return;
      if (last?.k === k) last.v += part;
      else line.push({ k, v: part });
    });
  let pos = 0;
  next: while (pos < code.length) {
    for (const [re, k] of rules) {
      re.lastIndex = pos;
      const m = re.exec(code)?.[0];
      if (m) {
        push(k, m);
        pos += m.length;
        continue next;
      }
    }
    push('', code[pos++]);
  }
  return lines;
}

const HUES: Record<Kind, string | null> = {
  '': null,
  k: 'var(--ui-purple)',
  s: 'light-dark(oklch(from var(--ui-hue-teal) calc(l - .14) c h), var(--ui-hue-teal))',
  f: 'var(--ui-code-number)',
  n: 'var(--ui-code-attr)',
  c: 'var(--ui-code-comment)',
};

let nextId = 0;

@Component({
  selector: 'ui-code-block',
  host: {
    '[attr.data-numbers]': 'lineNumbers() || null',
    '[attr.data-wrap]': 'wrap() || null',
  },
  template: `
    <figure [attr.aria-labelledby]="name() ? nameId : null" [attr.aria-label]="name() ? null : t().code" style="position: relative; display: flex; flex-direction: column; margin: 0; padding: calc(3px * var(--_t)); overflow: hidden; border-radius: var(--_r); background: var(--ui-code-block-bg, color-mix(in srgb, var(--ui-bg-subtle) calc(100% * var(--_t)), var(--ui-bg-surface))); box-shadow: 0 0 0 calc(0.5px - 0.5px * var(--_t)) var(--ui-hairline); color: var(--ui-text)">
      @if (name() || copyable()) {
        <figcaption class="head" style="display: flex; flex: none; align-items: center; gap: var(--ui-space-2); block-size: calc(var(--ui-space-8) + 4px - 4px * var(--_t)); padding-inline: calc(var(--ui-space-3) + 2px - 1px * var(--_t)) calc(var(--ui-space-1-5) - 3px * var(--_t)); box-shadow: inset 0 calc(-0.5px + 0.5px * var(--_t)) var(--ui-hairline); font: var(--ui-weight-medium) calc(var(--ui-text-sm) + 0.5px * var(--_t)) / var(--ui-leading-xs) var(--ui-font-sans)">
          <span [id]="nameId" dir="auto" [attr.title]="name() || null" style="flex: 1; min-inline-size: 0; overflow: hidden; color: var(--ui-text-muted); text-overflow: ellipsis; white-space: nowrap">{{ name() }}</span>
          @if (copyable()) {
            <button type="button" class="ui-btn-icon copy" [attr.data-copied]="done() || null" [attr.aria-label]="done() ? t().copied : t().copy" [title]="done() ? t().copied : t().copy" (click)="copy()">
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10.5 4.5V4A1.5 1.5 0 0 0 9 2.5H4A1.5 1.5 0 0 0 2.5 4v5A1.5 1.5 0 0 0 4 10.5h.5" /><rect x="5.5" y="5.5" width="8" height="8" rx="1.75" style="fill: currentColor; fill-opacity: calc(1 - var(--_t))" /></svg>
              <svg viewBox="0 0 16 16" aria-hidden="true" style="stroke-width: calc(var(--ui-icon-stroke) + 0.3px)"><path d="M3.5 8.5l3 3 6-7" /></svg>
            </button>
          }
        </figcaption>
      }
      @if (copyable()) {<span class="ui-sr" role="status">{{ status() }}</span>}
      <div #scroller class="scroll" dir="ltr" [style.max-height]="maxH()" [attr.tabindex]="scrolls() ? 0 : null" [attr.role]="scrolls() ? 'region' : null" [attr.aria-label]="scrolls() ? regionName() : null" style="flex: 1 1 auto; min-block-size: 0; overflow: auto; overscroll-behavior-x: contain; scrollbar-width: thin; border-radius: calc(var(--_r) - 4px + 1px * var(--_t)); background: var(--_w); box-shadow: 0 0 0 calc(1px * var(--_t)) color-mix(in srgb, var(--ui-text) calc(7% * var(--_t)), transparent), 0 calc(1px * var(--_t)) calc(2px * var(--_t)) color-mix(in srgb, var(--ui-gray-1000) calc(7% * var(--_t)), transparent)">
        <pre style="margin: 0; padding-block: calc(var(--ui-space-2-5) + 2px * var(--_t)); font: calc(var(--ui-text-code) - 0.5px + 0.5px * var(--_t)) / var(--ui-leading-code) var(--ui-font-mono); tab-size: 2"><code #body [style.--_d]="digits()" [style.inline-size]="wrap() ? null : 'max-content'" style="display: block; min-inline-size: 100%; font: inherit">@for (line of lines(); track $index) {<span class="ln" [attr.data-marked]="marks().has($index + 1) || null">@if (lineNumbers()) {<span class="no" aria-hidden="true">{{ $index + 1 }}</span>}<span class="tx">@for (tok of line; track $index) {<span [style.color]="hues[tok.k]">{{ tok.v }}</span>}{{ nl }}</span></span>}</code></pre>
      </div>
    </figure>
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_r: var(--ui-code-block-radius, calc(var(--ui-radius-md) + 2px + 2px * var(--_t)));
      --_w: var(--ui-code-block-well, var(--ui-bg-surface));
      --_mk: var(--ui-code-block-mark, color-mix(in srgb, var(--ui-info) 8%, transparent));
      display: block;
      min-inline-size: 0;
    }
    .copy {
      position: relative;
      border-radius: calc(var(--ui-radius-sm) + 1px * var(--_t));
      transition-duration: calc((140ms + 20ms * var(--_t)) * var(--ui-motion-scale));
    }
    .copy:focus-visible { outline-offset: var(--ui-focus-offset); }
    .copy[data-copied] { color: var(--ui-icon-active); }
    .copy > svg {
      grid-area: 1 / 1;
      inline-size: calc(var(--ui-icon-md) - 1px);
      block-size: calc(var(--ui-icon-md) - 1px);
      fill: none;
      stroke: currentColor;
      stroke-width: var(--ui-icon-stroke);
      stroke-linecap: round;
      stroke-linejoin: round;
      transition: opacity var(--ui-duration-3) ease-out, filter var(--ui-duration-3) ease-out, scale calc(320ms * var(--ui-motion-scale)) var(--ui-ease-out);
    }
    .copy > svg + svg, .copy[data-copied] > svg:first-child { opacity: 0; scale: 0.6; filter: blur(2px); }
    .copy[data-copied] > svg + svg { opacity: 1; scale: 1; filter: blur(0); }
    .scroll:focus-visible { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset-inset); }
    .ln { display: flex; padding-inline: calc(var(--ui-space-3) + 2px + 2px * var(--_t)); }
    :host([data-numbers]) .ln { padding-inline-start: 0; }
    .tx { flex: 1; white-space: pre; }
    :host([data-wrap]) .tx { min-inline-size: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
    .no {
      position: sticky;
      left: 0;
      flex: none;
      box-sizing: content-box;
      min-inline-size: calc(var(--_d) * 1ch);
      padding-inline: calc(var(--ui-space-4) + 2px * var(--_t)) calc(var(--ui-space-3) + 2px);
      background: var(--_w);
      color: var(--ui-text-placeholder);
      font-variant-numeric: tabular-nums;
      text-align: end;
      user-select: none;
    }
    [data-marked] { background: var(--_mk); }
    [data-marked], [data-marked] .no { box-shadow: inset 2px 0 var(--ui-code-block-mark-edge, color-mix(in srgb, var(--ui-info) 55%, var(--_w))); }
    [data-marked] .no { background: linear-gradient(var(--_mk), var(--_mk)) var(--_w); color: var(--ui-text-muted); }
    @media (pointer: coarse) {
      .copy { --_s: calc(var(--ui-space-6) + 2px * var(--_t)); }
      .copy::after { content: ''; position: absolute; inset: calc(-6px + 1px * var(--_t)); }
    }
    @media (forced-colors: active) {
      figure { border: 1px solid; }
      .head { border-block-end: 1px solid; }
      [data-marked] { forced-color-adjust: none; background: Mark; color: MarkText; }
      [data-marked] *, [data-marked] .no { background: Mark; color: inherit !important; }
    }
  `,
})
export class UiCodeBlock {
  /** The code, copied exactly as given. One trailing newline is not drawn as an empty last line. */
  readonly code = input.required<string>();
  /** Colors TypeScript / JavaScript, JSON, shell and Python; named in the header when there is no `filename`. */
  readonly language = input<CodeBlockLanguage>('');
  /** Shown in the header instead of the language. Long names end in "…", with the full name as a tooltip. */
  readonly filename = input('');
  /** A number before every line. It stays put while long lines scroll, and is left out of selections. */
  readonly lineNumbers = input(false, { transform: booleanAttribute });
  /** Lines to mark, counted from 1. */
  readonly highlightLines = input<readonly number[]>([]);
  /** Long lines wrap instead of scrolling sideways. */
  readonly wrap = input(false, { transform: booleanAttribute });
  /** Past this height the code scrolls inside: a number is px, a string is any CSS length. */
  readonly maxHeight = input<number | string | null>(null);
  /** The copy button. Without it, a file name or a language, there is no header. */
  readonly copyable = input(true, { transform: booleanAttribute });
  /** Words for the button and the announcements, to translate them. */
  readonly labels = input<Partial<CodeBlockLabels>>({});
  /** After the code reached the clipboard, with the code. */
  readonly copied = output<string>();

  protected readonly t = computed(() => ({ ...LABELS, ...this.labels() }));
  protected readonly name = computed(() => this.filename() || NAMES[this.language().toLowerCase()] || this.language());
  protected readonly regionName = computed(() => (this.name() ? `${this.name()}, ${this.t().code}` : this.t().code));
  protected readonly lines = computed(() => tokenize(this.code().replace(/\r\n?/g, '\n').replace(/\n$/, ''), this.language()));
  protected readonly digits = computed(() => String(this.lines().length).length);
  protected readonly marks = computed(() => new Set(this.highlightLines()));
  protected readonly maxH = computed(() => {
    const h = this.maxHeight();
    return h == null || h === '' ? null : typeof h === 'number' ? `${h}px` : h;
  });
  protected readonly nl = '\n';
  protected readonly hues = HUES;
  protected readonly nameId = `ui-code-block-${nextId++}`;

  protected readonly scrolls = signal(false);
  protected readonly done = signal(false);
  protected readonly status = signal('');

  private readonly scroller = viewChild.required<ElementRef<HTMLElement>>('scroller');
  private readonly body = viewChild.required<ElementRef<HTMLElement>>('body');
  private readonly doc = inject(DOCUMENT);
  private timer?: ReturnType<typeof setTimeout>;
  private warned = false;

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const el = this.scroller().nativeElement;
      const view = this.doc.defaultView;
      const measure = () => {
        const over = el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
        this.scrolls.set(over);
        if (isDevMode() && over && !this.name() && !this.warned) {
          this.warned = true;
          console.warn('ui-code-block: it scrolls, so it is a keyboard stop; give it a filename or a language to name it.', el);
        }
      };
      measure();
      const ro = view?.ResizeObserver ? new view.ResizeObserver(measure) : undefined;
      ro?.observe(el);
      ro?.observe(this.body().nativeElement);
      destroy.onDestroy(() => ro?.disconnect());
    });
    destroy.onDestroy(() => clearTimeout(this.timer));
  }

  /** Copies the code. If the clipboard refuses, selects it and says how to copy by hand. */
  async copy() {
    const code = this.code();
    try {
      const clipboard = this.doc.defaultView?.navigator.clipboard;
      if (!clipboard) throw new Error('No clipboard');
      await clipboard.writeText(code);
    } catch {
      const range = this.doc.createRange();
      range.selectNodeContents(this.body().nativeElement);
      const sel = this.doc.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
      this.status.set(this.t().copyFailed);
      if (!this.done()) this.settle();
      return;
    }
    this.copied.emit(code);
    this.status.set(this.t().copied);
    if (this.done()) return;
    this.done.set(true);
    this.settle();
  }

  private settle() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.done.set(false);
      this.status.set('');
    }, 1400);
  }
}
