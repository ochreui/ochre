// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Empty State, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens), which `npx ochreui init` adds once.
 *
 * <ui-empty-state heading="No webhooks yet" text="Endpoints you add get a POST when a run finishes.">
 *   <svg uiEmptyStateIcon viewBox="0 0 24 24">…</svg>
 *   <button uiButton variant="secondary" size="sm">Add endpoint</button>
 * </ui-empty-state>
 * What a list, table or panel shows while it has nothing: an icon on a soft tile, a title, one quiet line
 * and the first step. Framed by default; `bare` drops the frame, `tall` fills the parent's height.
 * Anything you put inside that is not the icon, heading or text becomes the row of actions.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-empty-state-bg       frame fill   (default: the subtle well; with data-ui-look="tray" none in light, a faint surface wash in dark)
 *   --ui-empty-state-edge     frame edge   (default: a soft 0.5px ring; a 1px dashed border with data-ui-look="tray")
 *   --ui-empty-state-radius   frame corners (default 12px; 16px with data-ui-look="tray")
 *   --ui-empty-state-measure  widest the text line gets (default 430px)
 */
import {
  Component,
  Directive,
  ElementRef,
  afterNextRender,
  booleanAttribute,
  contentChild,
  inject,
  input,
  isDevMode,
  viewChild,
} from '@angular/core';

export type EmptyStateHeadingLevel = 2 | 3 | 4 | 5 | 6;

/** Your own icon for the tile: `<svg uiEmptyStateIcon viewBox="0 0 24 24">`. Hidden from assistive tech and sized to the tile. */
@Directive({
  selector: 'svg[uiEmptyStateIcon]',
  host: {
    'aria-hidden': 'true',
    focusable: 'false',
    style: 'inline-size: var(--_i); block-size: var(--_i); flex: none',
  },
})
export class UiEmptyStateIcon {}

/** Rich content for the title, such as a name in bold: `<span uiEmptyStateHeading>`. Replaces `heading`. */
@Directive({ selector: '[uiEmptyStateHeading]' })
export class UiEmptyStateHeading {}

/** Rich content for the quiet line, such as a link or a key: `<span uiEmptyStateText>`. Replaces `text`. */
@Directive({ selector: '[uiEmptyStateText]' })
export class UiEmptyStateText {}

@Component({
  selector: 'ui-empty-state',
  host: {
    '[attr.data-bare]': 'bare() || null',
    '[attr.data-tall]': 'tall() || null',
  },
  template: `
    @if (icon()) {
      <span class="tile" aria-hidden="true"><ng-content select="[uiEmptyStateIcon]"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M13.5 3H7.5A2.5 2.5 0 0 0 5 5.5v13A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5v-10M13.5 3 19 8.5M13.5 3v4A1.5 1.5 0 0 0 15 8.5h4M9 13h6M9 16.5h4" /></svg></ng-content></span>
    }
    <p #title class="title" dir="auto" [attr.role]="headingLevel() ? 'heading' : null" [attr.aria-level]="headingLevel()"><ng-content select="[uiEmptyStateHeading]">{{ heading() }}</ng-content></p>
    @if (text() || richText()) {
      <p class="text" dir="auto"><ng-content select="[uiEmptyStateText]">{{ text() }}</ng-content></p>
    }
    <div class="actions"><ng-content /></div>
  `,
  styles: `
    :host {
      --_t: var(--ui-look-tray, 0);
      --_i: calc(var(--ui-icon-md) + var(--ui-space-0-5) * (1 + var(--_t)));
      --_e: var(--ui-empty-state-edge, color-mix(in srgb, var(--ui-border) calc(100% * var(--_t)), light-dark(color-mix(in srgb, var(--ui-text) 6%, transparent), var(--ui-hairline))));
      display: flex;
      flex-direction: column;
      align-items: center;
      box-sizing: border-box;
      padding: var(--ui-space-12) var(--ui-space-6) calc(var(--ui-space-12) + var(--ui-space-1));
      border: calc(1px * var(--_t)) solid var(--_e);
      border-radius: var(--ui-empty-state-radius, calc(var(--ui-radius-lg) + var(--ui-space-1) * var(--_t)));
      background: var(--ui-empty-state-bg, color-mix(in srgb, var(--ui-bg-subtle) calc(100% - 100% * var(--_t)), light-dark(transparent, color-mix(in srgb, var(--ui-bg-surface) 60%, transparent))));
      box-shadow: inset 0 0 0 calc(0.5px - 0.5px * var(--_t)) var(--_e);
      color: var(--ui-text);
      font-family: var(--ui-font-sans);
      text-align: center;
    }
    @container style(--ui-look-tray: 1) { :host { border-style: dashed; } }
    :host([data-bare]) { padding: 0; border-width: 0; background: none; box-shadow: none; }
    :host([data-tall]) { min-block-size: 100%; justify-content: center; }
    .tile {
      display: grid;
      place-items: center;
      flex: none;
      box-sizing: border-box;
      inline-size: calc(var(--ui-space-10) + var(--ui-space-0-5) * (1 + var(--_t)));
      block-size: calc(var(--ui-space-10) + var(--ui-space-0-5) * (1 + var(--_t)));
      border: calc(1px * var(--_t)) solid var(--ui-border);
      border-radius: calc(var(--ui-radius-lg) - 1px + 1px * var(--_t));
      background: color-mix(in srgb, var(--ui-bg-surface) calc(100% * var(--_t)), color-mix(in srgb, var(--ui-text) 5%, transparent));
      color: var(--ui-icon);
    }
    @container style(--ui-look-tray: 1) { .tile { box-shadow: 0 1px 2px color-mix(in srgb, var(--ui-bg-scrim) 15%, transparent); } }
    .tile > svg { inline-size: var(--_i); block-size: var(--_i); }
    p { margin: 0; max-inline-size: 100%; overflow-wrap: anywhere; letter-spacing: calc(-0.01em * var(--_t)); }
    .title {
      margin-block-start: var(--ui-space-4);
      font-size: calc(var(--ui-text-base) + 1px * var(--_t));
      line-height: calc(var(--ui-leading-base) + 1px * var(--_t));
      font-weight: var(--ui-weight-medium);
    }
    .title:first-child { margin-block-start: 0; }
    .text {
      margin-block-start: var(--ui-space-1);
      max-inline-size: min(100%, var(--ui-empty-state-measure, 430px));
      color: var(--ui-text-muted);
      font-size: calc(var(--ui-text-base) + 0.5px * var(--_t));
      line-height: var(--ui-leading-base);
      text-wrap: balance;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: var(--ui-space-2);
      max-inline-size: 100%;
      margin-block-start: calc(var(--ui-space-4) + var(--ui-space-0-5) * (1 + var(--_t)));
    }
    .actions:empty { display: none; }
    @media (max-width: 559.98px) {
      :host(:not([data-bare])) { padding: calc(var(--ui-space-8) + var(--ui-space-1)) calc(var(--ui-space-4) + var(--ui-space-0-5)) var(--ui-space-10); }
    }
    @media (forced-colors: active) {
      :host(:not([data-bare])), .tile { border-width: 1px; }
    }
  `,
})
export class UiEmptyState {
  /** What is empty, in a few words: "No webhooks yet". For rich content, project `<span uiEmptyStateHeading>` instead. */
  readonly heading = input<string>();
  /** Makes the title a heading of this level, so screen-reader users can jump to it. Left out, it is a paragraph. */
  readonly headingLevel = input<EmptyStateHeadingLevel | null, EmptyStateHeadingLevel | `${EmptyStateHeadingLevel}` | null | undefined>(null, {
    transform: (v) => (v ? (Number(v) as EmptyStateHeadingLevel) : null),
  });
  /** One line on what will show up here, or how to get there. Balanced over two lines when it wraps. */
  readonly text = input<string>();
  /** Shows the soft tile with your `svg[uiEmptyStateIcon]`, or a document glyph. `false` leaves the tile out. */
  readonly icon = input(true, { transform: booleanAttribute });
  /** No frame and no padding, for a panel or page where it is the only content. */
  readonly bare = input(false, { transform: booleanAttribute });
  /** Fills the parent's height and centres itself in it. The parent needs a height. */
  readonly tall = input(false, { transform: booleanAttribute });

  protected readonly richText = contentChild(UiEmptyStateText);
  private readonly title = viewChild.required<ElementRef<HTMLElement>>('title');

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterNextRender(() => {
      if (isDevMode() && !this.title().nativeElement.textContent?.trim()) {
        console.warn('ui-empty-state: give it a heading, so people know what is empty.', host);
      }
    });
  }
}
