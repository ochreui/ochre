// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Text Reveal, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens and the .ui-sr class), which `npx ochreui init` adds once.
 *
 * <h2 uiTextReveal text="Ship interfaces that feel calm."></h2>
 * Put it on your own heading, paragraph or span and leave the element empty. When it scrolls into view,
 * each word (or letter, with by="char") fades in out of a soft blur while rising into place, one after
 * another. Font, size, colour and wrapping come from your element. Screen readers hear the sentence once.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-text-reveal-rise   how far below its place each piece starts (default 0.35em)
 *   --ui-text-reveal-blur   how blurred each piece starts (default 8px)
 *   --ui-text-reveal-ease   the curve shared by fade, blur and rise (default: a strong ease-out with a long landing)
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  afterNextRender,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  isDevMode,
  numberAttribute,
  signal,
  untracked,
} from '@angular/core';

export type TextRevealBy = 'word' | 'char';

interface Piece {
  text: string;
  i: number;
}

interface Word extends Piece {
  key: string;
  chars: Piece[];
}

type Phase = 'static' | 'wait' | 'shown' | 'done';

function graphemes(word: string): string[] {
  const Seg = (Intl as { Segmenter?: typeof Intl.Segmenter }).Segmenter;
  return Seg ? [...new Seg(undefined, { granularity: 'grapheme' }).segment(word)].map((s) => s.segment) : Array.from(word);
}

@Component({
  selector: '[uiTextReveal]',
  exportAs: 'uiTextReveal',
  host: {
    '[attr.data-wait]': "phase() === 'wait' ? '' : null",
    '[attr.data-shown]': "phase() === 'shown' || phase() === 'done' ? '' : null",
    '[attr.data-done]': "phase() === 'done' ? '' : null",
    '[style.--_d]': "duration() + 'ms'",
    '[style.--_w]': "delay() + 'ms'",
    '[style.--_s]': "stagger() + 'ms'",
  },
  template: `<span class="ui-sr" dir="auto">{{ text() }}</span><span aria-hidden="true" dir="auto" (animationend)="ended($event)" (animationcancel)="ended($event)">@for (w of words(); track w.key; let last = $last) {@if (by() === 'char') {<span class="w">@for (c of w.chars; track c.i) {<span class="p" [style.--i]="c.i">{{ c.text }}</span>}</span>} @else {<span class="p" [style.--i]="w.i">{{ w.text }}</span>}{{ last ? '' : ' ' }}}</span>`,
  styles: `
    .ui-sr { user-select: none; }
    .p, .w { display: inline-block; }
    .w { white-space: nowrap; }
    @media (prefers-reduced-motion: no-preference) {
      :host {
        --_r: var(--ui-text-reveal-rise, 0.35em);
        --_b: blur(var(--ui-text-reveal-blur, 8px));
      }
      :host([data-wait]) .p { opacity: 0; filter: var(--_b); translate: 0 var(--_r); }
      :host([data-shown]:not([data-done])) .p {
        will-change: opacity, filter, translate;
        animation: reveal calc(var(--_d) * var(--ui-motion-scale)) var(--ui-text-reveal-ease, cubic-bezier(0.2, 0.7, 0.2, 1))
          calc((var(--_w) + var(--i) * var(--_s)) * var(--ui-motion-scale)) backwards;
      }
    }
    @keyframes reveal { from { opacity: 0; filter: var(--_b); translate: 0 var(--_r); } }
  `,
})
export class UiTextReveal {
  /** The text to reveal. Runs of spaces and line breaks collapse to one space. */
  readonly text = input.required<string>();
  /** Reveal word by word, or letter by letter (letters of a word never wrap apart). */
  readonly by = input<TextRevealBy>('word');
  /** Milliseconds between two pieces. */
  readonly stagger = input(40, { transform: numberAttribute });
  /** Milliseconds before the first piece. */
  readonly delay = input(0, { transform: numberAttribute });
  /** Milliseconds each piece takes to arrive. */
  readonly duration = input(700, { transform: numberAttribute });
  /** Reveal only the first time it comes into view. Set it to false to hide it again once it has left the view, and replay on return. */
  readonly once = input(true, { transform: booleanAttribute });

  protected readonly phase = signal<Phase>('static');
  private readonly gen = signal(0);

  protected readonly words = computed<Word[]>(() => {
    const gen = this.gen();
    const chars = this.by() === 'char';
    let n = 0;
    return (this.text() ?? '').split(/\s+/).filter(Boolean).map((text, k) => ({
      key: `${gen}.${k}`,
      text,
      i: chars ? n : n++,
      chars: chars ? graphemes(text).map((c) => ({ text: c, i: n++ })) : [],
    }));
  });

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly doc = inject(DOCUMENT);
  private seen = false;
  private io?: IntersectionObserver;

  constructor() {
    const view = this.doc.defaultView;
    const sync = () => {
      const p = this.phase();
      if (p === 'static') return;
      if (this.seen && this.doc.visibilityState !== 'hidden') {
        if (p === 'wait') this.play();
        if (this.once()) stop();
      } else if (!this.seen && !this.once() && p !== 'wait') {
        this.phase.set('wait');
      }
    };
    const stop = () => {
      this.io?.disconnect();
      this.io = undefined;
      this.doc.removeEventListener('visibilitychange', sync);
    };

    afterNextRender(() => {
      if (isDevMode() && !this.text()?.trim()) {
        console.warn('uiTextReveal: the text is empty, so nothing is shown or read. Set text="…".', this.host);
      }
      if (!view?.IntersectionObserver || view.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
      if (parseFloat(view.getComputedStyle(this.host).getPropertyValue('--ui-motion-scale')) === 0) return;
      this.phase.set('wait');
      this.doc.addEventListener('visibilitychange', sync);
      this.io = new view.IntersectionObserver((entries) => {
        this.seen = entries[entries.length - 1].isIntersecting;
        sync();
      });
      this.io.observe(this.host);
    });

    effect(() => {
      this.text();
      this.by();
      untracked(() => this.phase() === 'shown' && this.phase.set('done'));
    });

    inject(DestroyRef).onDestroy(stop);
  }

  /** Plays the reveal again from the start. Does nothing under reduced motion. */
  replay(): void {
    if (this.phase() === 'static' || this.phase() === 'wait') return;
    this.gen.update((g) => g + 1);
    this.play();
  }

  /** Timings that aren't finite numbers make the animation invalid, so it would never end: show the text at rest instead. */
  private play(): void {
    const playable = [this.duration(), this.delay(), this.stagger()].every(Number.isFinite);
    this.phase.set(playable ? 'shown' : 'done');
  }

  protected ended(e: AnimationEvent): void {
    const all = (e.currentTarget as Element).querySelectorAll('.p');
    if (e.target === all[all.length - 1]) this.phase.set('done');
  }
}
