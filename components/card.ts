// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Card, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens), which `npx ochreui init` adds once.
 *
 * <section uiCard> <ui-card-header> <h3 uiCardTitle>…</h3> <p uiCardDescription>…</p> </ui-card-header>
 *   <div uiCardContent>…</div> <div uiCardFooter>Status <button uiCardEnd>Open</button></div> </section>
 * Put uiCard on your own element (div, section, article, li), so the semantics stay yours.
 * `interactive` makes the whole card one click target: the link or button marked uiCardLink in the title
 * stretches over it. `selected` shows it as picked; say so with aria-pressed or aria-current on that link.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-card-radius          corners (default 10px; Classic 16px panel in a 20px tray)
 *   --ui-card-padding         inner space (default 16px)
 *   --ui-card-gap             space between header, content and footer (default 12px)
 *   --ui-card-bg              fill (default --ui-bg-surface)
 *   --ui-card-bg-selected     selected fill (default a step grayer; Classic: the tray around the panel)
 *   --ui-card-edge            resting edge (default a soft grey ring; on grey surfaces set --ui-card-edge: var(--ui-hairline))
 *   --ui-card-edge-hover      edge while the pointer is over an interactive card
 *   --ui-card-edge-selected   edge of a selected card
 */
import {
  Component,
  Directive,
  ElementRef,
  ViewEncapsulation,
  afterNextRender,
  booleanAttribute,
  computed,
  contentChild,
  inject,
  input,
  isDevMode,
  signal,
} from '@angular/core';

let nextId = 0;

/** The title, inside `<ui-card-header>`: an `h2`–`h4`, or a `p` in a list of choices. */
@Directive({
  selector: '[uiCardTitle]',
  host: {
    class: 'ui-card-title',
    style: 'overflow-wrap: anywhere',
    '[id]': 'id()',
  },
})
export class UiCardTitle {
  readonly id = input(`ui-card-title-${nextId++}`);
}

/** A quiet line or two under the title. An empty one takes no room. */
@Directive({
  selector: '[uiCardDescription]',
  host: { class: 'ui-card-description', style: 'overflow-wrap: anywhere', '[id]': 'id()' },
})
export class UiCardDescription {
  readonly id = input(`ui-card-description-${nextId++}`);
}

/** Something small before the title: an icon, a logo, an avatar or a tile. */
@Directive({ selector: '[uiCardIcon]', host: { class: 'ui-card-icon', style: 'flex: none' } })
export class UiCardIcon {}

/** At the end of the title line, centred on it: an icon button, a menu, a badge. */
@Directive({ selector: '[uiCardAction]', host: { class: 'ui-card-action', style: 'flex: none' } })
export class UiCardAction {}

/** The body. */
@Directive({ selector: '[uiCardContent]', host: { class: 'ui-card-content', style: 'min-width: 0' } })
export class UiCardContent {}

/** A bottom row in small quiet text: status at the start, buttons at the end. Last inside the card. */
@Directive({
  selector: '[uiCardFooter]',
  host: {
    class: 'ui-card-footer',
    style: 'display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2); box-sizing: border-box; min-height: var(--_fh); padding: calc(var(--ui-space-1) * var(--_t)) 0 0; padding-inline: calc(var(--_p) * var(--_t)) calc(var(--ui-space-0-5) * var(--_t)); color: var(--ui-text-muted); font-size: calc(var(--ui-text-sm) + .5px * var(--_t)); line-height: calc(var(--ui-leading-xs) + 2px * var(--_t))',
  },
})
export class UiCardFooter {}

/** Pushes a footer item, and everything after it, to the end of the row. */
@Directive({ selector: '[uiCardEnd]', host: { class: 'ui-card-end', style: 'margin-inline-start: auto' } })
export class UiCardEnd {}

/** The title's link or button. On an interactive card it covers the whole card and carries its focus ring. */
@Directive({
  selector: 'a[uiCardLink], button[uiCardLink]',
  host: { class: 'ui-card-link', '[attr.aria-describedby]': 'describedBy()' },
})
export class UiCardLink {
  /** Your own descriptions, kept alongside the card's. Set it as `aria-describedby="…"`. */
  readonly ariaDescribedby = input<string>(undefined, { alias: 'aria-describedby' });

  readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly card = inject(UiCard, { optional: true });
  protected readonly describedBy = computed(() => {
    const desc = this.card?.interactive() ? this.card.description()?.id() : '';
    return [this.ariaDescribedby(), desc].filter(Boolean).join(' ') || null;
  });
}

/** The top row: `[uiCardIcon]`, then title, description and anything more, then `[uiCardAction]`. */
@Component({
  selector: 'ui-card-header',
  host: { style: 'display: flex; align-items: flex-start; gap: var(--ui-space-3); min-width: 0' },
  template: `<ng-content select="[uiCardIcon]" /><div class="ui-card-text" style="display: grid; gap: var(--ui-space-0-5); flex: 1; min-width: 0"><ng-content select="[uiCardTitle]" /><ng-content select="[uiCardDescription]" /><ng-content /></div><div class="ui-card-actions" style="display: flex; align-items: center; gap: var(--ui-space-1); flex: none; height: var(--ui-leading-base); margin-inline-end: calc(-1 * var(--ui-space-1-5) - var(--ui-space-0-5) * var(--_t))"><ng-content select="[uiCardAction]" /></div>`,
})
export class UiCardHeader {}

@Component({
  selector: '[uiCard]',
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'ui-card',
    '[attr.data-interactive]': 'interactive() ? "" : null',
    '[attr.data-selected]': 'selected() ? "" : null',
    '[attr.data-hover]': 'interactive() && hover() ? "" : null',
    '[attr.aria-labelledby]': 'labelledBy()',
    '[attr.aria-label]': 'label()',
    '(pointerenter)': 'hover.set($event.pointerType === "mouse")',
    '(pointerleave)': 'hover.set(false)',
  },
  template: `<div class="ui-card-panel" style="display: flex; flex-direction: column; flex: 1; gap: var(--_g); padding: calc(var(--_p) * var(--_t)); border-radius: var(--_r); background: color-mix(in srgb, var(--_bg) calc(var(--_t) * 100%), transparent); box-shadow: 0 0 0 calc(1px * var(--_t)) var(--_e), 0 calc(var(--_y) * var(--_t)) calc(var(--_b) * var(--_t)) calc(var(--_x) * var(--_t)) var(--_s), 0 calc(1px * var(--_t)) calc(2px * var(--_t)) var(--_s)"><ng-content /></div><ng-content select="[uiCardFooter]" />`,
  styles: `
    .ui-card {
      --_t: var(--ui-look-tray, 0);
      --_f: calc(1 - var(--_t));
      --_k: 1;
      --_r: var(--ui-card-radius, calc(var(--ui-radius-md) + 2px + 6px * var(--_t)));
      --_ro: calc(var(--_r) + var(--ui-tray-padding));
      --_p: var(--ui-card-padding, var(--ui-space-4));
      --_g: var(--ui-card-gap, var(--ui-space-3));
      --_e: var(--ui-card-edge, color-mix(in srgb, var(--ui-bg-muted) 88%, var(--ui-bg-surface)));
      --_s: color-mix(in srgb, var(--ui-gray-1000) 6%, transparent);
      --_bg: var(--ui-card-bg, var(--ui-bg-surface));
      --_h0: color-mix(in srgb, var(--ui-tray-bg) calc(var(--_t) * 100%), var(--_bg));
      --_h: var(--_h0);
      --_y: calc(1px * var(--_f) * var(--_k));
      --_b: var(--_y);
      --_x: calc(-1 * var(--_y));
      --_fh: calc(var(--ui-space-6) + var(--ui-space-1) + var(--ui-space-3) * var(--_t));
      position: relative;
      display: flex;
      flex-direction: column;
      gap: calc(var(--_g) * var(--_f));
      box-sizing: border-box;
      min-width: 0;
      padding: calc(var(--_p) * var(--_f) + var(--ui-tray-padding));
      border-radius: var(--_ro);
      background: var(--_h);
      box-shadow: 0 0 0 calc(.5px * var(--_f)) var(--_e), 0 calc(var(--_y) * var(--_f)) calc(var(--_b) * var(--_f)) calc(var(--_x) * var(--_f)) var(--_s), 0 calc(1px * var(--_f)) calc(2px * var(--_f)) var(--_s);
      color: var(--ui-text);
      font: var(--ui-text-base) / var(--ui-leading-base) var(--ui-font-sans);
    }
    .ui-card, .ui-card-panel { transition: calc(160ms * var(--ui-motion-scale)); transition-property: box-shadow, background-color; }
    .ui-card[data-interactive] { cursor: pointer; }
    .ui-card[data-hover]:not(:has(.ui-card-link:disabled)) { --_y: calc(2px * var(--_k)); --_b: calc(6px * var(--_k)); --_x: calc(-1px * var(--_k)); }
    .ui-card[data-hover]:not([data-selected]) { --_e: var(--ui-card-edge-hover, color-mix(in srgb, var(--ui-text) 5%, var(--ui-bg-muted))); }
    .ui-card[data-selected] {
      --_k: var(--_t);
      --_e: var(--ui-card-edge-selected, color-mix(in srgb, var(--ui-text) 9%, var(--ui-bg-muted)));
      --_h: var(--ui-card-bg-selected, color-mix(in srgb, var(--ui-text) calc(5% * var(--_t)), color-mix(in srgb, var(--ui-bg-muted) calc(45% * var(--_f)), light-dark(var(--_h0), color-mix(in srgb, var(--ui-text) calc(5% * var(--_t)), var(--_h0))))));
    }
    .ui-card:has(.ui-card-link:disabled), .ui-card-link:disabled { cursor: default; }
    .ui-card-description:empty, .ui-card-actions:empty { display: none; }
    :where(.ui-card-title, .ui-card-description):not(z):not(z) { margin: 0; color: var(--ui-text-muted); }
    :where(.ui-card-title):not(z):not(z) { color: var(--ui-text); font: var(--ui-weight-medium) calc(var(--ui-text-base) + 1px * var(--_t)) / var(--ui-leading-base) var(--ui-font-sans); letter-spacing: calc(-.01em * var(--_t)); }
    .ui-card-link { all: unset; cursor: pointer; text-align: start; -webkit-tap-highlight-color: transparent; }
    .ui-card[data-interactive] .ui-card-link::after { content: ''; position: absolute; inset: 0; z-index: 0; border-radius: var(--_ro); }
    .ui-card-link:focus-visible::after, .ui-card:not([data-interactive]) .ui-card-link:focus-visible { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset); }
    .ui-card[data-interactive] :is(a, button, input, select, textarea, label, [tabindex]):not(.ui-card-link) { position: relative; z-index: 1; }
    @media (pointer: coarse) {
      .ui-card { --_fh: calc(var(--ui-space-8) + var(--ui-space-1) + var(--ui-space-1) * var(--_t)); }
    }
    @media (forced-colors: active) {
      .ui-card { outline: calc(1px * var(--_f)) solid CanvasText; outline-offset: -1px; }
      .ui-card-panel { outline: calc(1px * var(--_t)) solid CanvasText; outline-offset: -1px; }
      .ui-card[data-selected] { outline: 2px solid Highlight; outline-offset: -2px; }
    }
  `,
})
export class UiCard {
  /** The whole card is one click target: the `uiCardLink` in its title stretches over it. Other buttons inside stay their own targets. */
  readonly interactive = input(false, { transform: booleanAttribute });
  /** Shown as picked: a grayer fill and a firmer edge. Say it with aria-pressed or aria-current on the title's link too. */
  readonly selected = input(false, { transform: booleanAttribute });
  /** Your own label reference. Without one, a `section` or `article` card is labelled by its title. */
  readonly ariaLabelledby = input<string>(undefined, { alias: 'aria-labelledby' });
  /** Your own name for the card. A `section` or `article` card with one is not labelled by its title. */
  readonly ariaLabel = input<string>(undefined, { alias: 'aria-label' });

  readonly title = contentChild(UiCardTitle);
  readonly description = contentChild(UiCardDescription);
  private readonly link = contentChild(UiCardLink);
  protected readonly hover = signal(false);

  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly region = /^(SECTION|ARTICLE)$/.test(this.el.tagName);
  protected label() {
    return this.ariaLabel() ?? this.el.getAttribute('aria-label');
  }
  protected labelledBy() {
    return this.ariaLabelledby() ?? ((this.region && !this.label() && this.title()?.id()) || null);
  }

  constructor() {
    afterNextRender(() => {
      if (!isDevMode()) return;
      const link = this.link()?.el;
      if (this.region && !this.labelledBy() && !this.label()) console.warn('ui-card: a section or article card needs a [uiCardTitle] or an aria-label.', this.el);
      if (this.interactive() && !link) console.warn('ui-card: an interactive card needs an <a uiCardLink> or <button uiCardLink> in its title.', this.el);
      if (link && !link.textContent?.trim() && !link.ariaLabel && !link.hasAttribute('aria-labelledby')) {
        console.warn('ui-card: the card link has no name. Give it text or an aria-label.', link);
      }
      if (this.selected() && link && !link.hasAttribute('aria-pressed') && !link.hasAttribute('aria-current')) {
        console.warn('ui-card: say that the card is selected with aria-pressed or aria-current on its link.', link);
      }
    });
  }
}
