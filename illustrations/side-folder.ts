// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Side Folder, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens), which `npx ochreui init` adds once.
 *
 * <ui-side-folder />
 * A glassy blue folder standing on its side, three pages peeking out past its frosted front pocket.
 * Point at the folder and the pocket swings toward you on its hinge while each page slides further out;
 * move away and it all eases back. Pure CSS: no timers, no loops, nothing runs while it sits still.
 * It is 3 : 2 and up to 560px wide; every detail scales with its width. Touch screens see it closed.
 * Screen readers hear one image named by `label`; an empty label hides it as pure decoration.
 * The drawing is made for light surfaces and looks the same in dark mode.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-side-folder-back          back cover (default: sky blue)
 *   --ui-side-folder-back-sheen    soft light across the back cover
 *   --ui-side-folder-glass-1       pocket glass at the top (translucent)
 *   --ui-side-folder-glass-2       pocket glass at the bottom (translucent, deeper)
 *   --ui-side-folder-rim           pocket rim
 *   --ui-side-folder-paper-1       paper at the top
 *   --ui-side-folder-paper-2       paper at the bottom
 *   --ui-side-folder-paper-edge    paper outline
 *   --ui-side-folder-line          placeholder lines
 *   --ui-side-folder-shadow        shadow under the folder
 */
import { Component, computed, input } from '@angular/core';

const POCKET =
  'M0 32Q0 0 32 0H296Q328 0 328 32V310C328 330 334 339 346 348L362 360C374 369 380 378 380 394V488Q380 520 348 520H32Q0 520 0 488Z';

let nextId = 0;

@Component({
  selector: 'ui-side-folder',
  host: {
    '[attr.role]': "name() ? 'img' : null",
    '[attr.aria-label]': 'name() || null',
    '[attr.aria-hidden]': "name() ? null : 'true'",
  },
  template: `
    <div class="q">
      <div class="s" aria-hidden="true">
        <svg viewBox="0 0 440 520" focusable="false">
          <defs>
            <linearGradient [id]="id + 'h'" x2="0.6" y2="1">
              <stop class="h1" /><stop class="h2" offset="0.45" /><stop class="h3" offset="1" />
            </linearGradient>
          </defs>
          <rect class="bk" y="18" width="440" height="486" rx="36" />
          <rect y="18" width="440" height="486" rx="36" [attr.fill]="url('h')" />
        </svg>
        <svg viewBox="0 0 440 520" focusable="false">
          <defs>
            <linearGradient [id]="id + 'p'" x2="0" y2="1"><stop class="p1" /><stop class="p2" offset="1" /></linearGradient>
            <filter [id]="id + 'f'" x="-10%" y="-10%" width="120%" height="125%">
              <feDropShadow dy="3" stdDeviation="2" />
            </filter>
          </defs>
          <g transform="scale(1.15)">
            @for (d of docs; track d) {
              <g class="pg" [class]="d">
                <rect class="pp" x="0.6" y="0.6" width="278.8" height="348.8" rx="19.4" stroke-width="1.2" [attr.fill]="url('p')" [attr.filter]="url('f')" />
                @for (w of lines; track $index) {
                  <rect class="ln" x="30" [attr.y]="87 + 28 * $index" [attr.width]="w" height="9" rx="4.5" />
                }
              </g>
            }
          </g>
        </svg>
        <div class="p" [style.mask-image]="mask">
          <svg viewBox="0 0 380 520" preserveAspectRatio="none" focusable="false">
            <defs>
              <linearGradient [id]="id + 'g'" x2="0" y2="1">
                <stop class="g1" /><stop class="g1" offset="0.72" /><stop class="g2" offset="1" />
              </linearGradient>
            </defs>
            <path class="fb" [attr.d]="pocket" />
            <path [attr.d]="pocket" [attr.fill]="url('g')" class="rm" stroke-width="5" />
          </svg>
        </div>
      </div>
    </div>
  `,
  styles: `
    @layer ui {
      :host { display: block; position: relative; overflow: hidden; inline-size: min(560px, 100%); aspect-ratio: 3 / 2; }
    }
    :host {
      --_e: cubic-bezier(0.22, 1, 0.36, 1);
      --_t: calc(600ms * var(--ui-motion-scale, 1));
      --_sh: var(--ui-side-folder-shadow, rgb(36 118 186 / 0.2));
      box-sizing: border-box;
    }
    :host::before { content: 'x x x x x x x x' / ''; display: block; block-size: 0; overflow: hidden; font-size: 0; word-spacing: 80px; }
    .q { position: absolute; inset: 0; container-type: inline-size; }
    .s {
      position: absolute; inset-inline-start: 50%; top: 50%; box-sizing: border-box;
      inline-size: 37cqw; aspect-ratio: 440 / 520; translate: -50% -50%;
      perspective: 260cqw; direction: ltr; forced-color-adjust: none;
      transition: scale var(--_t) var(--_e);
    }
    svg { position: absolute; inset: 0; display: block; inline-size: 100%; block-size: 100%; overflow: visible; }
    .s > svg:first-child {
      filter: drop-shadow(0 2cqw 2.37cqw var(--_sh)) drop-shadow(0 0.67cqw 1cqw var(--_sh)) drop-shadow(0 0.17cqw 0.33cqw var(--_sh));
    }
    .bk { fill: var(--ui-side-folder-back, #56b5eb); }
    .h1 { stop-color: var(--ui-side-folder-back-sheen, rgb(255 255 255 / 0.2)); }
    .h2 { stop-color: rgb(255 255 255 / 0); }
    .h3 { stop-color: rgb(16 72 128 / 0.04); }
    .p1 { stop-color: var(--ui-side-folder-paper-1, #fff); }
    .p2 { stop-color: var(--ui-side-folder-paper-2, #ebf2f9); }
    .pp { stroke: var(--ui-side-folder-paper-edge, #d6dce3); }
    feDropShadow { flood-color: rgb(24 56 92 / 0.13); }
    .ln { fill: var(--ui-side-folder-line, #dfe2e6); }
    .pg {
      transform-box: fill-box; transform-origin: center;
      transition: transform calc(550ms * var(--ui-motion-scale, 1)) var(--_e);
    }
    .a { transform: translate(83px, 43px) rotate(3deg); }
    .b { transform: translate(78px, 68px) rotate(4deg); }
    .c { transform: translate(73px, 56px) rotate(-2deg); }
    .p {
      position: absolute; inset-block: 0; inset-inline-start: 0; inline-size: 86.36%; box-sizing: border-box;
      transform-origin: left center; transition: transform var(--_t) var(--_e);
      backdrop-filter: blur(1.665cqw);
      mask-size: 100% 100%; mask-repeat: no-repeat;
    }
    .g1 { stop-color: var(--ui-side-folder-glass-1, rgb(104 196 246 / 0.5)); }
    .g2 { stop-color: var(--ui-side-folder-glass-2, rgb(52 118 166 / 0.72)); }
    .rm { stroke: var(--ui-side-folder-rim, rgb(255 255 255 / 0.32)); }
    .fb { display: none; fill: rgb(214 236 248 / 0.85); }
    @supports not (backdrop-filter: blur(1px)) { .fb { display: inline; } }
    @media (hover: hover) {
      .s:hover { scale: 1.03; }
      .s:hover .p { transform: translateZ(1.11cqw) rotateY(-12deg); }
      .s:hover .a { transform: translate(100px, 35px) rotate(6deg); }
      .s:hover .b { transform: translate(93px, 75px) rotate(7deg); }
      .s:hover .c { transform: translate(95px, 54px) rotate(0deg); }
    }
  `,
})
export class UiSideFolder {
  /** What screen readers hear. Set it to "" when the text around already says it all. */
  readonly label = input('Blue folder lying on its side, three pages tucked behind its frosted front flap');

  protected readonly name = computed(() => this.label().trim());
  protected readonly id = `ui-sf${nextId++}-`;
  protected readonly docs = ['a', 'b', 'c'] as const;
  protected readonly lines = [78, 180, 140, 175, 126, 168, 110];
  protected readonly pocket = POCKET;
  protected readonly mask = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 380 520' preserveAspectRatio='none'%3E%3Cpath d='${POCKET}'/%3E%3C/svg%3E")`;

  protected url(key: string) {
    return `url(#${this.id}${key})`;
  }
}
