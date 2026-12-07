// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Enrichment Orbit, from Ochre (https://ochreui.dev).
 * Needs ochre.css (the --ui-* tokens), added once by `npx ochreui init`.
 *
 * <ui-enrichment-orbit />
 * A decorative illustration: a record tile inside two rings, with colour comets running around them and
 * three data nodes orbiting the outer one. 3 : 2 and 560px wide at most.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-enrichment-orbit-ring      ring colour
 *   --ui-enrichment-orbit-face      tile and node face
 *   --ui-enrichment-orbit-ink       the mark in the tile
 *   --ui-enrichment-orbit-glyph     node glyphs (drawn at 55%)
 *   --ui-enrichment-orbit-comet-1   warm end of the comets
 *   --ui-enrichment-orbit-comet-2   middle of the comets
 *   --ui-enrichment-orbit-comet-3   cool end of the comets
 */
import { Component, DOCUMENT, DestroyRef, ElementRef, afterNextRender, computed, inject, input, signal } from '@angular/core';

let nextId = 0;

@Component({
  selector: 'ui-enrichment-orbit',
  host: {
    '[attr.role]': "label() ? 'img' : null",
    '[attr.aria-label]': 'label() || null',
    '[attr.aria-hidden]': "label() ? null : 'true'",
    '[style.--_p]': "awake() ? null : 'paused'",
  },
  template: `
    <div class="c">
        <svg viewBox="0 0 320 240" aria-hidden="true" focusable="false">
          <defs>
            <linearGradient [attr.id]="gid">
              <stop offset="0" class="c1" stop-opacity="0" />
              <stop offset=".2" class="c1" />
              <stop offset=".37" class="c12" />
              <stop offset=".55" class="c2" />
              <stop offset=".8" class="c3" />
              <stop offset="1" class="c3" stop-opacity="0" />
            </linearGradient>
          </defs>
          <g class="ring" fill="none" stroke-width="1.2">
            <circle cx="160" cy="120" r="56" opacity=".45" />
            <circle cx="160" cy="120" r="80" />
          </g>
        </svg>
        @for (k of [epoch()]; track 'epoch:' + k) {
          <div class="spin">
            <svg viewBox="0 0 320 240" aria-hidden="true" focusable="false">
              <path d="M114.11 54.47A80 80 0 0 1 205.89 54.47" fill="none" stroke-width="1.6" stroke-linecap="round" [attr.stroke]="paint" />
            </svg>
          </div>
          <div class="spin ccw">
            <svg viewBox="0 0 320 240" aria-hidden="true" focusable="false">
              <path d="M120.4 80.4A56 56 0 0 1 199.6 80.4" fill="none" stroke-width="1.6" stroke-linecap="round" [attr.stroke]="paint" />
            </svg>
          </div>
          <svg viewBox="0 0 320 240" aria-hidden="true" focusable="false">
            <g class="key">
              <rect class="shade" x="134" y="94" width="52" height="52" rx="12" />
              <rect class="face" x="134.25" y="94.25" width="51.5" height="48.75" rx="11.75" />
              <svg class="ink" x="147" y="107" width="26" height="26" viewBox="0 0 24 24">
                <path d="M10 2.5c.8 5.8 3.6 8.6 9.5 9.5-5.9.9-8.7 3.7-9.5 9.5C9.2 15.7 6.4 12.9.5 12c5.9-.9 8.7-3.7 9.5-9.5Z" />
                <path d="M19.5 1c.3 2 1.4 3.2 3.5 3.5-2.1.3-3.2 1.5-3.5 3.5-.3-2-1.4-3.2-3.5-3.5 2.1-.3 3.2-1.5 3.5-3.5Z" />
              </svg>
            </g>
          </svg>
          @for (a of angles; track a) {
            <div class="spin node" [style.--_a.deg]="a">
              <div class="spin ccw up"><svg viewBox="0 0 320 240" aria-hidden="true" focusable="false">
                <g class="key">
                  <circle class="shade" cx="160" cy="40" r="17" />
                  <ellipse class="face" cx="160" cy="38.85" rx="16.75" ry="15.6" />
                  <g class="glyph" transform="translate(154 34)">
                    <ellipse cx="6" cy="2.6" rx="5" ry="2.1" />
                    <path d="M1 4.9v1.5a5 2.1 0 0 0 10 0V4.9a5 2.1 0 0 1-10 0Zm0 3v1.5a5 2.1 0 0 0 10 0V7.9a5 2.1 0 0 1-10 0Z" />
                  </g>
                </g>
              </svg></div>
            </div>
          }
        }
    </div>
  `,
  styles: `
    @layer ui {
      :host { display: block; position: relative; inline-size: min(560px, 100%); aspect-ratio: 3 / 2; }
    }
    :host {
      --_ring: var(--ui-enrichment-orbit-ring, light-dark(color-mix(in srgb, var(--ui-blue-light) 4%, var(--ui-gray-100)), var(--ui-border-strong)));
      --_face: var(--ui-enrichment-orbit-face, light-dark(var(--ui-bg-surface), color-mix(in srgb, var(--ui-text) 3%, var(--ui-bg-surface))));
      --_c1: var(--ui-enrichment-orbit-comet-1, light-dark(color-mix(in srgb, color-mix(in srgb, var(--ui-orange-light), var(--ui-red-light)) 55%, var(--ui-bg-surface)), color-mix(in srgb, var(--ui-orange-dark) 75%, var(--ui-red-dark))));
      --_c2: var(--ui-enrichment-orbit-comet-2, light-dark(color-mix(in srgb, var(--ui-purple-light) 55%, var(--ui-bg-surface)), var(--ui-purple-dark)));
      --_c3: var(--ui-enrichment-orbit-comet-3, light-dark(color-mix(in srgb, color-mix(in srgb, var(--ui-indigo-light), var(--ui-blue-light)) 55%, var(--ui-bg-surface)), color-mix(in srgb, var(--ui-indigo-dark) 80%, var(--ui-blue-dark))));
      box-sizing: border-box;
    }
    :host::before { content: 'x x x x x x x x' / ''; display: block; block-size: 0; overflow: hidden; font-size: 0; word-spacing: 80px; }
    svg { display: block; }
    .c { position: absolute; inset: 0; container-type: size; overflow: clip; }
    .c > svg, .spin, .spin > svg { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; overflow: visible; }
    .c1 { stop-color: var(--_c1); }
    .c12 { stop-color: color-mix(in srgb, var(--_c1), var(--_c2)); }
    .c2 { stop-color: var(--_c2); }
    .c3 { stop-color: var(--_c3); }
    .ring { stroke: var(--_ring); }
    .key { filter: drop-shadow(0 1.5px 1.5px light-dark(color-mix(in srgb, var(--ui-gray-1000) 7%, transparent), color-mix(in srgb, var(--ui-gray-1050) 55%, transparent))); }
    .shade {
      fill: light-dark(color-mix(in srgb, var(--ui-blue-light) 3%, color-mix(in srgb, var(--ui-gray-100) 40%, var(--ui-gray-50))), color-mix(in srgb, var(--ui-gray-1050) 30%, var(--_face)));
      stroke: light-dark(color-mix(in srgb, var(--ui-text) 6%, transparent), var(--ui-hairline));
      stroke-width: 0.5;
    }
    .face { fill: var(--_face); }
    .ink { fill: var(--ui-enrichment-orbit-ink, var(--ui-text)); }
    .glyph { fill: var(--ui-enrichment-orbit-glyph, var(--ui-text-muted)); opacity: 0.55; }
    .spin {
      animation: ui-eo-spin calc(7s * var(--ui-motion-scale, 1)) linear infinite var(--_p, running);
    }
    .ccw { animation-direction: reverse; }
    .node { transform: rotate(var(--_a)); }
    .node, .up { animation-duration: calc(22s * var(--ui-motion-scale, 1)); }
    .up { transform: rotate(calc(-1 * var(--_a))); transform-origin: 50% calc(50% - 80 * min(100cqi / 320, 100cqb / 240)); }
    .up > .key { transform-box: fill-box; transform-origin: center; scale: max(1, tan(atan2(245px, 100cqi))); }
    @keyframes ui-eo-spin { to { rotate: 360deg; } }
    @media (prefers-reduced-motion: reduce) {
      .spin { animation: none; }
    }
  `,
})
export class UiEnrichmentOrbit {
  /** What a screen reader announces for the illustration. Empty hides it from assistive tech. */
  readonly label = input('A record tile with data nodes orbiting around it');

  protected readonly gid = `ui-eo-${nextId++}`;
  protected readonly paint = `url(#${this.gid})`;
  protected readonly angles = [0, 120, 240];
  /** Bumped when the illustration comes back into view, so the loop starts over. */
  protected readonly epoch = signal(0);
  private readonly seen = signal(true);
  private readonly shown = signal(true);
  /** On screen in a visible tab: the motion only runs then. */
  protected readonly awake = computed(() => this.seen() && this.shown());

  private readonly doc = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  constructor() {
    let io: IntersectionObserver | undefined;
    const update = (seen: boolean, shown: boolean) => {
      const was = this.awake();
      this.seen.set(seen);
      this.shown.set(shown);
      if (!was && this.awake()) this.epoch.update((n) => n + 1);
    };
    const onVisibility = () => update(this.seen(), this.doc.visibilityState !== 'hidden');
    afterNextRender(() => {
      onVisibility();
      this.doc.addEventListener('visibilitychange', onVisibility);
      const Observer = this.doc.defaultView?.IntersectionObserver;
      if (!Observer) return;
      io = new Observer((entries) => update(entries[entries.length - 1].isIntersecting, this.shown()));
      io.observe(this.host);
    });

    inject(DestroyRef).onDestroy(() => {
      io?.disconnect();
      this.doc.removeEventListener('visibilitychange', onVisibility);
    });
  }
}
