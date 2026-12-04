// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Scroll Area, from Ochre (https://ochreui.dev).
 * One self-contained file: copy it into your app and it is yours.
 * Needs ochre.css (the --ui-* tokens), which `npx ochreui init` adds once.
 *
 * <ui-scroll-area maxHeight="240" fade label="Release notes"><ul>…</ul></ui-scroll-area>
 * Scrolling stays the browser's own (wheel, touch, keys, find in page, scrollIntoView). On top it draws a slim bar
 * that shows on hover and while scrolling, with a thumb you can drag and a track you can press to page.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-scroll-area-thumb         thumb at rest (default: faint ink)
 *   --ui-scroll-area-thumb-hover   thumb while the pointer is on its track
 *   --ui-scroll-area-thumb-active  thumb while dragged
 *   --ui-scroll-area-fade          longest edge fade (default 24px; Classic 28px)
 */
import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  computed,
  inject,
  input,
  isDevMode,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';

export type ScrollAreaOrientation = 'vertical' | 'horizontal' | 'both';
export type ScrollAreaType = 'hover' | 'scroll' | 'always';
type Axis = 'x' | 'y';

const HIDE_AFTER = 800;
const PAGE = 0.9;

const toLength = (v: unknown) => (v == null || v === '' ? null : /^\d+(\.\d+)?$/.test(String(v)) ? `${v}px` : String(v));

@Component({
  selector: 'ui-scroll-area',
  host: {
    '[attr.data-orientation]': 'orientation()',
    '[attr.data-type]': 'type()',
    '[attr.data-fade]': 'fade() || null',
    '[attr.data-overflow-x]': 'overflowX() || null',
    '[attr.data-overflow-y]': 'overflowY() || null',
    '[attr.data-scrolling]': 'scrolling() || null',
    '[attr.data-dragging]': 'dragging() ? "" : null',
    '[style.max-block-size]': 'maxHeight()',
  },
  template: `
    <div #vp class="vp" style="flex: 1 1 auto; min-block-size: 0; overscroll-behavior: contain; scrollbar-width: none; outline: 0"
      [style.overflow]="overflow()" [attr.role]="named() ? 'region' : null" [attr.aria-label]="label() || null"
      [attr.aria-labelledby]="labelledBy() || null" [attr.tabindex]="overflowX() || overflowY() || held() ? 0 : null"
      [style.contain]="orientation() === 'vertical' ? null : 'inline-size'" (focus)="held.set(true)" (blur)="held.set(false)">
      <div #ct style="min-inline-size: 100%" [style.inline-size]="orientation() === 'vertical' ? null : 'max-content'"><ng-content /></div>
    </div>
    @if (overflowY()) {
      <div class="tr" data-axis="y" aria-hidden="true" style="inset-block-start: var(--_g); inset-inline-end: 0; inline-size: var(--_bar)"
        [style.inset-block-end]="overflowX() ? 'calc(var(--_bar) + var(--_g))' : 'var(--_g)'" [attr.data-active]="dragging() === 'y' || null" (pointerdown)="press($event, 'y')">
        <div #ty class="th" style="--_l: max(var(--ui-space-6), var(--_ry, 1) * 100%); inset-block-start: calc((100% - var(--_l)) * var(--_py, 0)); inset-inline-end: var(--_g); block-size: var(--_l)"></div>
      </div>
    }
    @if (overflowX()) {
      <div class="tr" data-axis="x" aria-hidden="true" style="inset-inline-start: var(--_g); inset-block-end: 0; block-size: var(--_bar)"
        [style.inset-inline-end]="overflowY() ? 'calc(var(--_bar) + var(--_g))' : 'var(--_g)'" [attr.data-active]="dragging() === 'x' || null" (pointerdown)="press($event, 'x')">
        <div #tx class="th" style="--_l: max(var(--ui-space-6), var(--_rx, 1) * 100%); inset-inline-start: calc((100% - var(--_l)) * var(--_px, 0)); inset-block-end: var(--_g); inline-size: var(--_l)"></div>
      </div>
    }
  `,
  styles: `
    @property --_sa-t { syntax: '<length>'; inherits: false; initial-value: 0px; }
    @property --_sa-b { syntax: '<length>'; inherits: false; initial-value: 0px; }
    @property --_sa-s { syntax: '<length>'; inherits: false; initial-value: 0px; }
    @property --_sa-e { syntax: '<length>'; inherits: false; initial-value: 0px; }
    @property --_sa-dt { syntax: '<length>'; inherits: false; initial-value: 0px; }
    @property --_sa-db { syntax: '<length>'; inherits: false; initial-value: 0px; }
    @property --_sa-ds { syntax: '<length>'; inherits: false; initial-value: 0px; }
    @property --_sa-de { syntax: '<length>'; inherits: false; initial-value: 0px; }
    :host {
      --_t: var(--ui-look-tray, 0);
      --_f: var(--ui-scroll-area-fade, calc(var(--ui-space-6) + var(--_t) * 4px));
      --_w: calc(5px + var(--_t) * 1px);
      --_c: var(--ui-scroll-area-thumb, color-mix(in oklab, var(--ui-text) calc(22% + var(--_t) * 2%), transparent));
      --_to: to right;
      --_g: var(--ui-space-0-5);
      --_bar: calc(var(--ui-space-2) + 2px);
      --_in: calc(120ms * var(--ui-motion-scale));
      position: relative;
      display: flex;
      flex-direction: column;
      isolation: isolate;
      min-inline-size: 0;
    }
    :host(:dir(rtl)) { --_to: to left; }
    @layer ui {
      :host(:not([data-orientation='vertical'])) { inline-size: -webkit-fill-available; inline-size: -moz-available; inline-size: stretch; }
    }
    :host(:has(> .vp:focus-visible)) { outline: var(--ui-focus-width) solid var(--ui-focus-ring); outline-offset: var(--ui-focus-offset-inset); }
    .vp::-webkit-scrollbar { display: none; }
    :host([data-fade]) .vp {
      --_sa-t: min(var(--_sa-dt), var(--_f));
      --_sa-b: min(var(--_sa-db), var(--_f));
      --_sa-s: min(var(--_sa-ds), var(--_f));
      --_sa-e: min(var(--_sa-de), var(--_f));
      mask: linear-gradient(#0000, #000 var(--_sa-t), #000 calc(100% - var(--_sa-b)), #0000),
        linear-gradient(var(--_to), #0000, #000 var(--_sa-s), #000 calc(100% - var(--_sa-e)), #0000);
      mask-composite: intersect;
      transition: var(--ui-duration-2) var(--ui-ease-out);
      transition-property: --_sa-t, --_sa-b, --_sa-s, --_sa-e;
    }
    .tr { position: absolute; z-index: 1; opacity: 0; pointer-events: none; transition: opacity calc(280ms * var(--ui-motion-scale)) var(--ui-ease-out); }
    :host(:is([data-type='always'], [data-scrolling], [data-dragging])) .tr { opacity: 1; pointer-events: auto; transition-duration: var(--_in); }
    @media (hover: hover) {
      :host([data-type='hover']:hover) .tr { opacity: 1; pointer-events: auto; transition-duration: var(--_in); }
    }
    @media (hover: hover) { .tr:hover { --_w: calc(7px + var(--_t) * 1px); --_c: var(--ui-scroll-area-thumb-hover, color-mix(in oklab, var(--ui-text) calc(38% + var(--_t) * 2%), transparent)); } }
    .tr[data-active] { --_w: calc(7px + var(--_t) * 1px); --_c: var(--ui-scroll-area-thumb-active, color-mix(in oklab, var(--ui-text) calc(50% + var(--_t) * 4%), transparent)); }
    .th { position: absolute; border-radius: var(--ui-radius-full); background: var(--_c); transition: var(--ui-duration-2) var(--ui-ease-out); transition-property: inline-size, background-color; }
    [data-axis='y'] > .th { inline-size: var(--_w); }
    [data-axis='x'] > .th { block-size: var(--_w); transition-property: block-size, background-color; }
    @media (pointer: coarse) {
      :host { --_w: 4px; }
      .tr { pointer-events: none !important; }
    }
    @media (forced-colors: active) {
      .th { forced-color-adjust: none; background: CanvasText; }
      .tr[data-active] .th { background: Highlight; }
      @media (hover: hover) { .tr:hover .th { background: Highlight; } }
    }
  `,
})
export class UiScrollArea {
  /** Which way it scrolls; the other axis is clipped. */
  readonly orientation = input<ScrollAreaOrientation>('vertical');
  /** When the bar shows: on hover or while scrolling, only while scrolling, or always (while there is something to scroll). */
  readonly type = input<ScrollAreaType>('hover');
  /** Soft fades at the edges that have more to scroll. Each shrinks to nothing as you reach that end. */
  readonly fade = input(false, { transform: booleanAttribute });
  /** How tall it grows before it scrolls: a number in px, or any CSS length. Or size it yourself with a class or style. */
  readonly maxHeight = input<string | null, unknown>(null, { transform: toLength });
  /** Names the scroll region for screen readers. */
  readonly label = input<string>();
  /** The id of a visible heading that names the region, instead of `label`. */
  readonly labelledBy = input<string>();
  /** The scrolling element's own `scroll` event. */
  readonly scrolled = output<Event>();

  private readonly vp = viewChild.required<ElementRef<HTMLDivElement>>('vp');
  private readonly ct = viewChild.required<ElementRef<HTMLDivElement>>('ct');
  private readonly ty = viewChild<ElementRef<HTMLDivElement>>('ty');
  private readonly tx = viewChild<ElementRef<HTMLDivElement>>('tx');
  /** The element that scrolls: use it for `scrollTo`, `scrollTop`, or as an IntersectionObserver root. */
  readonly viewport = computed(() => this.vp().nativeElement);

  protected readonly overflowX = signal(false);
  protected readonly overflowY = signal(false);
  protected readonly scrolling = signal(false);
  protected readonly dragging = signal<Axis | null>(null);
  protected readonly held = signal(false);
  protected readonly named = computed(() => !!(this.label() || this.labelledBy()));
  protected readonly overflow = computed(() => ({ vertical: 'hidden auto', horizontal: 'auto hidden', both: 'auto' })[this.orientation()]);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private timer?: ReturnType<typeof setTimeout>;
  private warned = false;

  constructor() {
    const destroy = inject(DestroyRef);
    afterRenderEffect(() => {
      this.orientation();
      untracked(() => this.measure());
    });
    afterRenderEffect(() => {
      this.ty();
      this.tx();
      untracked(() => this.paint());
    });
    afterNextRender(() => {
      const vp = this.vp().nativeElement;
      const view = vp.ownerDocument.defaultView;
      const onScroll = (e: Event) => {
        this.paint();
        this.scrolling.set(true);
        clearTimeout(this.timer);
        this.timer = setTimeout(() => this.scrolling.set(false), HIDE_AFTER);
        this.scrolled.emit(e);
      };
      vp.addEventListener('scroll', onScroll, { passive: true });
      const ro = view?.ResizeObserver ? new view.ResizeObserver(() => this.measure()) : undefined;
      ro?.observe(vp);
      ro?.observe(this.ct().nativeElement);
      destroy.onDestroy(() => {
        clearTimeout(this.timer);
        ro?.disconnect();
        vp.removeEventListener('scroll', onScroll);
      });
    });
  }

  private measure() {
    const vp = this.vp().nativeElement;
    const o = this.orientation();
    const y = o !== 'horizontal' && vp.scrollHeight - vp.clientHeight > 0.5;
    const x = o !== 'vertical' && vp.scrollWidth - vp.clientWidth > 0.5;
    this.overflowY.set(y);
    this.overflowX.set(x);
    this.paint();
    if (isDevMode() && (x || y) && !this.named() && !this.warned) {
      this.warned = true;
      console.warn('ui-scroll-area: it can be scrolled from the keyboard, so give it a label or labelledBy.', this.host);
    }
  }

  private paint() {
    const vp = this.vp().nativeElement;
    const maxY = Math.max(0, vp.scrollHeight - vp.clientHeight);
    const maxX = Math.max(0, vp.scrollWidth - vp.clientWidth);
    const top = Math.min(maxY, Math.max(0, vp.scrollTop));
    const left = Math.min(maxX, Math.abs(vp.scrollLeft));
    const y = this.ty()?.nativeElement.style;
    const x = this.tx()?.nativeElement.style;
    y?.setProperty('--_ry', `${vp.clientHeight / (vp.scrollHeight || 1)}`);
    y?.setProperty('--_py', `${maxY ? top / maxY : 0}`);
    x?.setProperty('--_rx', `${vp.clientWidth / (vp.scrollWidth || 1)}`);
    x?.setProperty('--_px', `${maxX ? left / maxX : 0}`);
    vp.style.setProperty('--_sa-dt', `${top}px`);
    vp.style.setProperty('--_sa-db', `${maxY - top}px`);
    vp.style.setProperty('--_sa-ds', `${left}px`);
    vp.style.setProperty('--_sa-de', `${maxX - left}px`);
  }

  protected press(e: PointerEvent, axis: Axis) {
    if (e.button !== 0 || e.pointerType === 'touch') return;
    e.preventDefault();
    const vp = this.vp().nativeElement;
    const track = e.currentTarget as HTMLElement;
    const thumb = track.firstElementChild as HTMLElement;
    const y = axis === 'y';
    const at = y ? e.clientY : e.clientX;
    const r = thumb.getBoundingClientRect();
    if (e.target !== thumb) {
      const page = (y ? vp.clientHeight : vp.clientWidth) * PAGE * (at < (y ? r.top : r.left) ? -1 : 1);
      const view = vp.ownerDocument.defaultView;
      const reduce = view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches || parseFloat(view?.getComputedStyle(vp).getPropertyValue('--ui-motion-scale') ?? '') === 0;
      vp.scrollBy({ [y ? 'top' : 'left']: page, behavior: reduce ? 'instant' : 'smooth' });
      return;
    }
    const t = track.getBoundingClientRect();
    const free = y ? t.height - r.height : t.width - r.width;
    const max = y ? vp.scrollHeight - vp.clientHeight : vp.scrollWidth - vp.clientWidth;
    const ratio = free > 0 ? max / free : 0;
    const start = y ? vp.scrollTop : vp.scrollLeft;
    const move = (m: PointerEvent) => {
      const to = start + ((y ? m.clientY : m.clientX) - at) * ratio;
      if (y) vp.scrollTop = to;
      else vp.scrollLeft = to;
    };
    const end = () => {
      this.dragging.set(null);
      thumb.removeEventListener('pointermove', move);
      thumb.removeEventListener('lostpointercapture', end);
    };
    thumb.setPointerCapture(e.pointerId);
    thumb.addEventListener('pointermove', move);
    thumb.addEventListener('lostpointercapture', end);
    this.dragging.set(axis);
  }
}
