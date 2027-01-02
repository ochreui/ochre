// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
/**
 * Site Search, from Ochre (https://ochreui.dev).
 * Needs ochre.css (the --ui-* tokens), which `npx ochreui init` adds once.
 *
 * <ui-site-search [items]="pages" [synonyms]="otherNames" (pick)="go($event)" />
 *
 * A search button with a ⌘K hint that opens a search palette: typo-tolerant matching, other names,
 * grouped results with the matched letters marked, "Did you mean", recent picks and a polite result count.
 * Items can load on first open. The matcher is exported as plain functions, usable without the component.
 *
 * Public styling hooks (set them on the element or any ancestor):
 *   --ui-site-search-width   palette width (default 600px)
 *   --ui-site-search-top     space above the palette (default 12vh)
 *   --ui-site-search-mark    background of matched letters (default --ui-accent-soft)
 */
import {
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  afterRenderEffect,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  isDevMode,
  model,
  numberAttribute,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

/** One thing people can find. Give it a `url` (and `section` for an anchor), or a `value` your app understands. */
export interface SiteSearchItem<V = unknown> {
  title: string;
  /** Shown under the title, and searched. */
  description?: string;
  /** Results are grouped under this heading. */
  group?: string;
  url?: string;
  /** An anchor on the page, such as `installation`. */
  section?: string;
  value?: V;
  /** Stable key for synonyms, recent picks and featured items. Default: `url` (+ `#section`), else `title`. */
  id?: string;
  /** Longer text searched below the title; a snippet shows when only it matches. */
  content?: string;
  /** Other names people type ("modal" for Dialog). */
  keywords?: readonly string[];
  /** Other names for which this item is the closest fit; it leads among equal matches. */
  lead?: readonly string[];
  /** Names inside the item, such as field or option names, shown as "Matches x". */
  terms?: readonly string[];
  /** A short glyph for the row tile. Default: # for sections, ▤ otherwise. */
  icon?: string;
  /** A small pill after the title, such as "New". */
  badge?: string;
  /** Added to the score: a positive number ranks the item higher. */
  boost?: number;
}

/** Other names that lead to items: `{ terms: ['modal', 'popup'], to: 'dialog' }`. The first target is the closest fit. */
export interface SiteSearchSynonym {
  terms: readonly string[];
  to: string | readonly string[];
}

/** Advanced ranking knobs, shared by the component and `prepareSearch`. */
export interface SiteSearchTuning<T extends SiteSearchItem = SiteSearchItem> {
  /** Extra filler words dropped from queries, such as your product name. */
  stopWords?: readonly string[];
  /** Weight of a title match (default 1), for items whose titles hold common words. */
  titleWeight?: (item: T, query: string) => number;
  /** Whether "Did you mean" may suggest this item. Default: every item. */
  suggests?: (item: T) => boolean;
}

/** A run of text, marked when it matched the query. */
export interface SearchSeg {
  text: string;
  mark: boolean;
}

export interface SiteSearchHit<T extends SiteSearchItem = SiteSearchItem> {
  item: T;
  score: number;
  title: SearchSeg[];
  /** Why it matched when the title alone doesn't say: a snippet, a term or another name. */
  detail: SearchSeg[];
  /** True when some query word only matched with a typo. */
  typo: boolean;
}

export interface SearchWord {
  w: string;
  stem: string;
  /** Start in the original text, for highlighting. */
  at: number;
  /** Length in the original text, when folding changed it (ß to ss). */
  n?: number;
}

export interface SearchWordMatch {
  /** 1 exact, 0.9 same stem, 0.8 prefix, 0.5 inside, 0.45 or less for a typo. */
  q: number;
  word: SearchWord;
  len: number;
  offset: number;
}

interface Entry<T> {
  item: T;
  titleN: string;
  title: SearchWord[];
  desc: SearchWord[];
  content: SearchWord[];
  terms: SearchWord[][];
  keywordText: string[];
  keywords: SearchWord[][];
  lead: SearchWord[];
  boost: number;
}

export interface SiteSearchIndex<T extends SiteSearchItem = SiteSearchItem> {
  entries: Entry<T>[];
  /** Every distinct title word, for "Did you mean". */
  vocabulary: { word: string; item: T }[];
  stop: ReadonlySet<string>;
  titleWeight?: (item: T, query: string) => number;
}

export interface SiteSearchOptions<T extends SiteSearchItem = SiteSearchItem> {
  /** Hides items the visitor can't see. */
  visible?: (item: T) => boolean;
  limit?: number;
  /** Before another name in a hit's detail. Default 'Also known as '. */
  keywordLabel?: string;
  /** Before a term in a hit's detail. Default 'Matches '. */
  termLabel?: string;
}

const STOP = ['a', 'an', 'the', 'for', 'of', 'in', 'to', 'with', 'how', 'and', 'or'];
const SAME: Record<string, string> = { ł: 'l', đ: 'd', ø: 'o', ħ: 'h', ı: 'i' };
const WIDE: Record<string, string> = { ß: 'ss', æ: 'ae', œ: 'oe', þ: 'th' };
const WORD = /[\p{L}\p{N}][\p{L}\p{N}\p{M}]*(?:\+\+|#(?![\p{L}\p{N}]))?/gu;
/** Scripts written without spaces between words: matched inside words, never with typos. */
const UNSPACED = /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Thai}\p{sc=Lao}\p{sc=Khmer}\p{sc=Myanmar}]/u;

/** Lower case without accents, one output character per input character so offsets survive. */
export function foldText(text: string): string {
  let out = '';
  for (const c of text) {
    const f = c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const one = f.length === c.length ? f : c.toLowerCase().length === c.length ? c.toLowerCase() : c;
    out += SAME[one] ?? one;
  }
  return out;
}

/** A light stemmer, so theme and theming, table and tables meet. */
export function searchStem(w: string): string {
  for (const [end, to] of [['ings', ''], ['ing', ''], ['ies', 'y'], ['es', ''], ['s', ''], ['ed', ''], ['e', '']] as const) {
    if (w.endsWith(end) && w.length - end.length >= 3) return w.slice(0, -end.length) + to;
  }
  return w;
}

export function searchWords(text: string): SearchWord[] {
  const out: SearchWord[] = [];
  for (const m of foldText(text).matchAll(WORD)) {
    const w = m[0].replace(/[ßæœþ]/g, (c) => WIDE[c]);
    out.push(w.length === m[0].length ? { w, stem: searchStem(w), at: m.index } : { w, stem: searchStem(w), at: m.index, n: m[0].length });
  }
  return out;
}

/** The query's words without filler words, unless nothing else is left. */
export function searchTerms(q: string, stop: ReadonlySet<string> = new Set(STOP)): string[] {
  const all = searchWords(q).map((x) => x.w);
  const kept = all.filter((w) => !stop.has(w));
  return [...new Set(kept.length ? kept : all)];
}

/** Typos allowed for a word of this length: none under 4 letters. */
export const typoBudget = (len: number) => (len < 4 ? 0 : len < 7 ? 1 : 2);

/** Edit distance (with swaps) between q and the closest prefix of w, or w itself with whole = true. */
export function editDistance(q: string, w: string, whole = false): { d: number; len: number } {
  const n = q.length;
  const m = w.length;
  let prev2: number[] = [];
  let prev = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i++) {
    const row = [i];
    for (let j = 1; j <= m; j++) {
      const cost = q[i - 1] === w[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && q[i - 1] === w[j - 2] && q[i - 2] === w[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      row.push(v);
    }
    prev2 = prev;
    prev = row;
  }
  if (whole) return { d: prev[m], len: m };
  let best = { d: prev[0], len: 0 };
  for (let j = 1; j <= m; j++) if (prev[j] < best.d || (prev[j] === best.d && Math.abs(j - n) < Math.abs(best.len - n))) best = { d: prev[j], len: j };
  return best;
}

/** A bare word against one that only shares its stem by losing an e: them and theme(s), not and notes; box and boxes still meet. */
const lostE = (bare: string, other: string, stem: string) => bare === stem && other.startsWith(stem + 'e') && !/(s|x|z|ch|sh)$/.test(stem);

function sameStem(q: string, x: SearchWord): boolean {
  const qs = searchStem(q);
  return x.stem === qs && !lostE(x.w, q, qs) && !lostE(q, x.w, qs);
}

function matchWord(q: string, x: SearchWord, fuzzy: boolean, cap = 2): SearchWordMatch | null {
  if (x.w === q) return { q: 1, word: x, len: q.length, offset: 0 };
  if (UNSPACED.test(q)) {
    const i = x.w.indexOf(q);
    return i < 0 ? null : { q: i ? 0.5 : 0.8, word: x, len: q.length, offset: i };
  }
  if (q.length >= 3 && sameStem(q, x)) return { q: 0.9, word: x, len: Math.min(q.length, x.w.length), offset: 0 };
  if (x.w.startsWith(q)) return { q: 0.8, word: x, len: q.length, offset: 0 };
  if (q.length >= 3) {
    const i = x.w.indexOf(q);
    if (i > 0) return { q: 0.5, word: x, len: q.length, offset: i };
  }
  const max = fuzzy ? Math.min(cap, typoBudget(q.length)) : 0;
  if (!max || Math.abs(x.w.length - q.length) > max + 6) return null;
  const d = editDistance(q, x.w);
  // A typo in a word's first letter, or most of a short word, is too loose.
  if (d.d > max || d.len < 3 || q[0] !== x.w[0]) return null;
  return { q: 0.45 - 0.1 * (d.d - 1), word: x, len: d.len, offset: 0 };
}

function best(q: string, list: SearchWord[], fuzzy: boolean, cap = 2): SearchWordMatch | null {
  let top: SearchWordMatch | null = null;
  for (const x of list) {
    const m = matchWord(q, x, fuzzy, cap);
    if (m && (!top || m.q > top.q)) top = m;
    if (top?.q === 1) break;
  }
  return top;
}

/** The key synonyms, recent picks and featured items use. */
export const siteSearchKey = (it: SiteSearchItem) => it.id ?? (it.url != null ? it.url + (it.section ? '#' + it.section : '') : it.title);

/** Builds the index once; search it as often as you like. */
export function prepareSearch<T extends SiteSearchItem>(items: readonly T[], synonyms: readonly SiteSearchSynonym[] = [], tuning: SiteSearchTuning<T> = {}): SiteSearchIndex<T> {
  const extra = new Map<T, { k: string[]; lead: string[] }>();
  for (const s of synonyms) {
    [s.to].flat().forEach((to, i) => {
      const it = items.find((x) => siteSearchKey(x) === to);
      if (!it) return;
      const e = extra.get(it) ?? { k: [], lead: [] };
      e.k.push(...s.terms);
      if (!i) e.lead.push(...s.terms);
      extra.set(it, e);
    });
  }
  const entries = items.map((item) => {
    const x = extra.get(item);
    const keywordText = [...(item.keywords ?? []), ...(x?.k ?? [])];
    const title = searchWords(item.title);
    return {
      item,
      titleN: title.map((w) => w.w).join(' '),
      title,
      desc: searchWords(item.description ?? ''),
      content: searchWords(item.content ?? ''),
      terms: (item.terms ?? []).map(searchWords),
      keywordText,
      keywords: keywordText.map(searchWords),
      lead: [...(item.lead ?? []), ...(x?.lead ?? [])].flatMap(searchWords),
      boost: item.boost ?? 0,
    };
  });
  const vocabulary: { word: string; item: T }[] = [];
  for (const e of entries) {
    if (tuning.suggests && !tuning.suggests(e.item)) continue;
    for (const word of new Set([e.titleN, ...e.title.map((w) => w.w)])) if (word.length >= 3) vocabulary.push({ word, item: e.item });
  }
  vocabulary.sort((a, b) => (b.item.boost ?? 0) - (a.item.boost ?? 0));
  return { entries, vocabulary, stop: new Set([...STOP, ...(tuning.stopWords ?? [])]), titleWeight: tuning.titleWeight };
}

function scoreEntry<T extends SiteSearchItem>(p: Entry<T>, qs: string[], qn: string, tw: number, o: SiteSearchOptions<T>): SiteSearchHit<T> | null {
  let score = 0;
  const titleMarks: SearchWordMatch[] = [];
  const bodyMarks: SearchWordMatch[] = [];
  let via: { label: string; text: string; m: SearchWordMatch } | null = null;
  let titleWords = 0;
  let typo = false;
  for (const q of qs) {
    const t = best(q, p.title, true);
    const k = p.keywords.length ? best(q, p.keywords.flat(), true, 1) : null;
    const lead = p.lead.length ? best(q, p.lead, false) : null;
    const term = p.terms.length ? best(q, p.terms.flat(), q.length >= 4, 1) : null;
    const c = best(q, p.desc, q.length >= 5, 1);
    const b = p.content.length ? best(q, p.content, q.length >= 5, 1) : null;
    const options = [
      t && { s: 10 * tw * t.q, m: t, f: 'title' as const },
      k && { s: 7 * k.q + (lead && lead.q >= k.q ? 1 : 0), m: k, f: 'keyword' as const },
      term && { s: 4 * term.q, m: term, f: 'term' as const },
      c && { s: 3 * c.q, m: c, f: 'desc' as const },
      b && { s: 3 * b.q, m: b, f: 'content' as const },
    ].filter((x) => !!x);
    if (!options.length) return null;
    const top = options.reduce((a, x) => (x.s > a.s ? x : a));
    score += top.s;
    if (top.m.q < 0.5) typo = true;
    if (t) titleMarks.push(t);
    if (top.f === 'title' && top.m.q >= 0.8) titleWords++;
    else if (top.f === 'content') bodyMarks.push(top.m);
    else if (top.f === 'keyword' && !via) via = { label: o.keywordLabel ?? 'Also known as ', text: p.keywordText[p.keywords.findIndex((ws) => ws.includes(top.m.word))], m: top.m };
    else if (top.f === 'term' && !via) via = { label: o.termLabel ?? 'Matches ', text: p.item.terms![p.terms.findIndex((ws) => ws.includes(top.m.word))], m: top.m };
  }
  if (p.titleN === qn || (titleWords === p.title.length && titleWords === qs.length)) score += 30;
  else if (p.titleN.startsWith(qn)) score += 6;
  score += 4 * (titleWords / Math.max(1, p.title.length));
  score += p.boost;
  const detail = via
    ? [{ text: via.label, mark: false }, ...markSegments(via.text, [via.m])]
    : bodyMarks.length
      ? snippet(p.item.content ?? '', bodyMarks)
      : [{ text: p.item.description ?? '', mark: false }];
  return { item: p.item, score, title: markSegments(p.item.title, titleMarks), detail, typo };
}

/** Splits text into marked and plain runs from the matched word ranges. */
export function markSegments(text: string, marks: SearchWordMatch[], from = 0, to = text.length): SearchSeg[] {
  const ranges = marks
    .map((m): [number, number] => (m.word.n ? [m.word.at, m.word.at + m.word.n] : [m.word.at + m.offset, m.word.at + m.offset + m.len]))
    .filter(([a, b]) => b > from && a < to)
    .sort((a, b) => a[0] - b[0]);
  const out: SearchSeg[] = [];
  let at = from;
  for (const [a, b] of ranges) {
    const s = Math.max(a, at);
    const e = Math.min(b, to);
    if (e <= s) continue;
    if (s > at) out.push({ text: text.slice(at, s), mark: false });
    out.push({ text: text.slice(s, e), mark: true });
    at = e;
  }
  if (at < to) out.push({ text: text.slice(at, to), mark: false });
  return out;
}

function snippet(body: string, marks: SearchWordMatch[]): SearchSeg[] {
  const first = Math.min(...marks.map((m) => m.word.at));
  const from = first < 40 ? 0 : body.lastIndexOf(' ', first - 20) + 1;
  const out = markSegments(body, marks, from);
  if (from > 0) out.unshift({ text: '…', mark: false });
  return out;
}

/** Every item that matches all query words, best first. Typo matches only show when nothing matches as typed. */
export function searchItems<T extends SiteSearchItem>(index: SiteSearchIndex<T>, query: string, opts: SiteSearchOptions<T> = {}): SiteSearchHit<T>[] {
  const qs = searchTerms(query, index.stop);
  if (!qs.length) return [];
  const qn = qs.join(' ');
  let hits: SiteSearchHit<T>[] = [];
  for (const p of index.entries) {
    if (opts.visible && !opts.visible(p.item)) continue;
    const h = scoreEntry(p, qs, qn, index.titleWeight?.(p.item, query) ?? 1, opts);
    if (h) hits.push(h);
  }
  if (hits.some((h) => !h.typo)) hits = hits.filter((h) => !h.typo);
  hits.sort((a, b) => b.score - a.score || a.item.title.length - b.item.title.length || a.item.title.localeCompare(b.item.title));
  return hits.slice(0, opts.limit ?? 40);
}

/** An item whose title is close to what was typed, for "Did you mean". */
export function suggestItem<T extends SiteSearchItem>(index: SiteSearchIndex<T>, query: string, visible?: (item: T) => boolean): T | null {
  const qs = searchTerms(query, index.stop);
  if (!qs.length) return null;
  let top: { item: T; d: number } | null = null;
  for (const { word, item } of index.vocabulary) {
    if (visible && !visible(item)) continue;
    for (const q of [qs.join(' '), ...qs]) {
      if (q.length < 3 || UNSPACED.test(q)) continue;
      const d = editDistance(q, word, true).d;
      if (d <= Math.max(2, Math.floor(q.length / 3)) && (!top || d < top.d)) top = { item, d };
    }
  }
  return top?.item ?? null;
}

/** Groups hits, at most `per` each, the best group first; `order` breaks ties. */
export function groupHits<T extends SiteSearchItem>(hits: SiteSearchHit<T>[], per: number | Record<string, number> = 6, order: readonly string[] = []): { group: string; hits: SiteSearchHit<T>[] }[] {
  const names = [...new Set([...order, ...hits.map((h) => h.item.group ?? '')])];
  return names
    .map((group) => ({ group, hits: hits.filter((h) => (h.item.group ?? '') === group).slice(0, typeof per === 'number' ? per : (per[group] ?? 6)) }))
    .filter((g) => g.hits.length)
    .sort((a, b) => b.hits[0].score - a.hits[0].score);
}

export interface SiteSearchLabels {
  /** The button's text. */
  trigger: string;
  placeholder: string;
  /** The palette's accessible name. */
  dialog: string;
  results: string;
  recent: string;
  clear: string;
  featured: string;
  /** Names the trailing rows (did you mean, extras). */
  more: string;
  /** The close button: Esc on a keyboard, this word on touch. */
  close: string;
  alsoKnownAs: string;
  term: string;
  /** Shown while lazy items load. */
  loading: string;
  /** Shown when lazy items failed to load, before the retry button. */
  failed: string;
  retry: string;
  didYouMean: (title: string) => [before: string, after: string];
  empty: (query: string) => string;
  count: (n: number) => string;
}

const LABELS: SiteSearchLabels = {
  trigger: 'Search…',
  placeholder: 'Search',
  dialog: 'Search',
  results: 'Results',
  recent: 'Recent',
  clear: 'Clear',
  featured: 'Popular',
  more: 'More',
  close: 'Close',
  alsoKnownAs: 'Also known as ',
  term: 'Matches ',
  loading: 'Loading…',
  failed: 'Couldn’t load search.',
  retry: 'Try again',
  didYouMean: () => ['Did you mean ', '?'],
  empty: (q) => `No results for “${q}”.`,
  count: (n) => (n ? `${n} result${n === 1 ? '' : 's'}` : 'No results'),
};

type Kind = 'hit' | 'recent' | 'featured' | 'suggest' | 'extra';
interface Row {
  kind: Kind;
  item: SiteSearchItem;
  icon: string;
  title: SearchSeg[];
  detail: SearchSeg[];
}
interface Section {
  name: string;
  id: string;
  rows: { r: Row; i: number }[];
}

const plain = (text = ''): SearchSeg[] => [{ text, mark: false }];
const glyph = (it: SiteSearchItem) => it.icon ?? (it.section ? '#' : '▤');
const MODS: Record<string, [mac: string, other: string, aria: string]> = { mod: ['⌘', 'Ctrl', ''], shift: ['⇧', 'Shift', 'Shift'], alt: ['⌥', 'Alt', 'Alt'] };
const SEARCH_ICON = '<svg class="ui-icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.25" /><path d="M10.25 10.25 13.5 13.5" /></svg>';
const TITLE = '@for (s of x.r.title; track $index) {@if (s.mark) {<mark>{{ s.text }}</mark>} @else {{{ s.text }}}}';
const DETAIL = '@for (s of x.r.detail; track $index) {@if (s.mark) {<mark>{{ s.text }}</mark>} @else {{{ s.text }}}}';

let nextId = 0;

/** The palette's scrolling body: notes, headings and the listbox of rows. */
@Component({
  selector: 'div[uiSiteSearchList]',
  template: `
    @if (recent()) {
      <div class="head">
        <span [id]="uid() + '-recent'">{{ labels().recent }}</span>
        <button type="button" class="clear" (click)="cleared.emit()">{{ labels().clear }}</button>
      </div>
    }
    @if (note(); as n) {
      <p class="empty">{{ n }}@if (failed()) {<button type="button" class="retry" (click)="retried.emit()">{{ labels().retry }}</button>}</p>
    }
    <div role="listbox" [id]="uid() + '-list'" [attr.aria-label]="labels().results">
      @for (sec of sections(); track sec.id; let first = $first) {
        @if (!sec.name) {
          @if (!first) {
            <div class="rule"></div>
          }
        } @else if (!(first && sec.id === 'recent')) {
          <div class="head" [class.gap]="!first" [id]="uid() + '-' + sec.id">{{ sec.name }}</div>
        }
        <div role="group" [attr.aria-labelledby]="sec.name ? uid() + '-' + sec.id : null" [attr.aria-label]="sec.name ? null : labels().more">
          @for (x of sec.rows; track x.i) {
            <div [id]="uid() + '-o' + x.i" role="option" class="hit" [class.on]="x.i === active()" [attr.aria-selected]="x.i === active()"
              (pointermove)="onPointer($event, x.i)" (click)="chosen.emit(x.r)">
              <span class="tile" aria-hidden="true">{{ x.r.icon }}</span>
              <span class="text">
                <span class="t"><bdi>${TITLE}</bdi></span>
                <span class="d"><bdi>${DETAIL}</bdi></span>
              </span>
              @if (x.r.item.badge) {
                <span class="badge">{{ x.r.item.badge }}</span>
              }
              <span class="enter" aria-hidden="true">↵</span>
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: `
    :host { display: block; min-block-size: 0; padding: var(--ui-space-1-5); overflow-y: auto; overscroll-behavior: contain; }
    .head { display: flex; align-items: center; justify-content: space-between; min-block-size: 24px; padding: var(--ui-space-1) var(--ui-space-2-5) 2px; color: var(--ui-text-muted); font-size: var(--ui-text-xs); font-weight: var(--ui-weight-medium); }
    .gap, .rule { margin-block-start: var(--ui-space-1); }
    .rule { border-block-start: 1px solid var(--ui-border); }
    button { position: relative; min-block-size: 24px; padding: 2px 6px; border: 0; border-radius: var(--ui-radius-sm); background: none; color: inherit; font: inherit; cursor: pointer; }
    .clear { margin-inline-end: -6px; }
    .retry { margin-inline-start: var(--ui-space-1); color: var(--ui-text); font-weight: var(--ui-weight-medium); }
    @media (hover: hover) { button:hover { color: var(--ui-text); background: var(--ui-bg-subtle); } }
    .hit { display: flex; align-items: center; gap: var(--ui-space-3); padding: var(--ui-space-2) var(--ui-space-2-5); border-radius: var(--ui-radius-md); cursor: pointer; }
    .on { background: var(--ui-bg-subtle); }
    .tile { display: grid; flex: none; place-items: center; inline-size: 28px; block-size: 28px; border-radius: var(--ui-radius-sm); background: var(--ui-bg-subtle); box-shadow: inset 0 0 0 1px var(--ui-border); color: var(--ui-text-muted); font-size: var(--ui-text-sm); }
    .text { display: grid; flex: 1; min-inline-size: 0; }
    .t, .d { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .t { font-weight: var(--ui-weight-medium); }
    .d { color: var(--ui-text-muted); font-size: var(--ui-text-sm); line-height: var(--ui-leading-sm); }
    .badge { flex: none; padding: 0 6px; border-radius: var(--ui-radius-full); background: var(--ui-accent-soft); color: var(--ui-accent); font-size: 10px; font-weight: var(--ui-weight-semibold); line-height: 16px; }
    mark { border-radius: 2px; background: var(--ui-site-search-mark, var(--ui-accent-soft)); color: inherit; }
    .enter { color: var(--ui-text-placeholder); opacity: 0; }
    .on .enter { opacity: 1; }
    .enter:dir(rtl) { scale: -1 1; }
    .empty { margin: 0; padding: var(--ui-space-5) var(--ui-space-4) var(--ui-space-3); color: var(--ui-text-muted); text-align: center; }
    @media (forced-colors: active) {
      .on { outline: 2px solid Highlight; outline-offset: -2px; }
      mark { background: Mark; color: MarkText; }
    }
    @media (max-width: 480px) { .hit { gap: var(--ui-space-2-5); padding-inline: var(--ui-space-2); } }
    @media (pointer: coarse) { button::after { content: ''; position: absolute; inset: -10px -4px; } }
  `,
})
class UiSiteSearchList {
  readonly sections = input.required<Section[]>();
  readonly active = input(0);
  readonly uid = input.required<string>();
  readonly labels = input.required<SiteSearchLabels>();
  readonly recent = input(false);
  readonly note = input('');
  readonly failed = input(false);
  readonly chosen = output<Row>();
  readonly hovered = output<number>();
  readonly cleared = output<void>();
  readonly retried = output<void>();
  /** Only a pointer that really moved takes the highlight, not rows scrolling under a still one. */
  protected onPointer(e: PointerEvent, i: number): void {
    if (e.pointerType !== 'touch' && (e.movementX || e.movementY)) this.hovered.emit(i);
  }
}

@Component({
  selector: 'ui-site-search',
  exportAs: 'uiSiteSearch',
  imports: [UiSiteSearchList],
  host: { '(document:keydown)': 'onGlobalKey($event)', '[attr.title]': 'null' },
  template: `
    @if (trigger()) {
      <button #btn type="button" class="trigger" aria-haspopup="dialog" [attr.aria-keyshortcuts]="ariaKeys()" (click)="show()" (pointerenter)="load()" (focus)="load()">
        ${SEARCH_ICON}
        <span class="label"><bdi>{{ t().trigger }}</bdi></span>
        @if (keys().length) {
          <span class="keys" [style.visibility]="mac() === null ? 'hidden' : null" aria-hidden="true">@for (k of keys(); track $index) {<kbd>{{ k }}</kbd>}</span>
        }
      </button>
    }
    <dialog #dlg class="dialog" [attr.aria-label]="t().dialog" (close)="onClose()" (cancel)="composing ? $event.preventDefault() : undefined" (pointerdown)="onDown($event)" (click)="onBackdrop($event)">
      <div class="box" (mousedown)="keepField($event)">
        <div class="field">
          ${SEARCH_ICON}
          <input #input class="ui-input" type="search" role="combobox" aria-autocomplete="list" [attr.aria-controls]="uid + '-list'"
            [attr.aria-activedescendant]="rows().length ? uid + '-o' + active() : null" [attr.aria-expanded]="rows().length > 0" [attr.aria-label]="t().placeholder"
            autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" [placeholder]="t().placeholder"
            [value]="query()" (input)="onInput($any($event.target).value)" (keydown)="onKey($event)" (compositionstart)="composing = true" (compositionend)="composing = false" />
          <button type="button" class="close" [attr.aria-label]="t().close" (click)="hide()"><kbd>Esc</kbd><span>{{ t().close }}</span></button>
        </div>
        <div #scroller uiSiteSearchList [sections]="sections()" [active]="active()" [uid]="uid" [labels]="t()" [recent]="startScreen() && recentRows().length > 0"
          [note]="note()" [failed]="state() === 'failed'" (chosen)="choose($event)" (hovered)="active.set($event)" (cleared)="clearRecent()" (retried)="retry()"></div>
        <p class="ui-sr" aria-live="polite">{{ announced() }}</p>
      </div>
    </dialog>
  `,
  styles: `
    :host { --_t: var(--ui-look-tray, 0); display: block; }
    .trigger {
      display: flex; align-items: center; gap: var(--ui-space-2); box-sizing: border-box; inline-size: 100%; block-size: var(--ui-control-h-md); padding: 0 var(--ui-space-1-5) 0 var(--ui-space-2-5);
      border: 0; border-radius: var(--ui-radius-md); background: var(--ui-bg-surface); box-shadow: 0 0 0 calc(1px * var(--_t)) var(--ui-border), var(--ui-shadow-sm);
      color: var(--ui-text-placeholder); font: inherit; font-size: var(--ui-text-base); text-align: start; cursor: pointer; transition: box-shadow var(--ui-duration-2) var(--ui-ease-out);
    }
    @media (hover: hover) { .trigger:hover { box-shadow: 0 0 0 calc(1px * var(--_t)) var(--ui-border), var(--ui-shadow-md); } }
    .label { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .keys { display: inline-flex; gap: 3px; direction: ltr; }
    svg { inline-size: var(--ui-icon-md); block-size: var(--ui-icon-md); }
    kbd {
      flex: none; box-sizing: border-box; min-inline-size: 20px; padding: 1px 5px; border-radius: var(--ui-radius-sm); background: var(--ui-bg-subtle);
      box-shadow: inset 0 0 0 1px var(--ui-border); color: var(--ui-text-muted); font: var(--ui-text-xs) var(--ui-font-sans); text-align: center;
    }
    .dialog {
      box-sizing: border-box; inline-size: min(var(--ui-site-search-width, 600px), 100vw - 32px); max-inline-size: none;
      max-block-size: min(520px, 80dvh, var(--_vh, 100dvh) - var(--ui-site-search-top, 12vh) - 16px); margin: var(--ui-site-search-top, 12vh) auto auto; padding: 0; border: 0;
      border-radius: calc(var(--ui-radius-xl) + 4px * var(--_t)); background: var(--ui-bg-overlay); box-shadow: 0 0 0 calc(1px * var(--_t)) var(--ui-border), var(--ui-shadow-lg);
      overflow: hidden; color: var(--ui-text); font: var(--ui-text-base) / var(--ui-leading-base) var(--ui-font-sans);
      text-align: start; text-indent: 0; text-transform: none; letter-spacing: normal; word-spacing: normal; white-space: normal;
    }
    .dialog[open] { animation: pop var(--ui-duration-3) var(--ui-ease-out); }
    @keyframes pop { from { opacity: 0; transform: translateY(var(--ui-rise-distance)) scale(0.98); } }
    .dialog::backdrop { background: var(--ui-bg-scrim); }
    .box { display: flex; flex-direction: column; max-block-size: inherit; }
    .field { display: flex; flex: none; align-items: center; gap: var(--ui-space-2-5); padding-inline: var(--ui-space-4); border-block-end: 1px solid var(--ui-border); color: var(--ui-text-muted); }
    input { block-size: 52px; color: var(--ui-text); font-size: var(--ui-text-md); }
    .close { display: flex; padding: 0; border: 0; border-radius: var(--ui-radius-sm); background: none; color: inherit; font: inherit; cursor: pointer; }
    .close span { display: none; }
    @media (forced-colors: active) { .dialog { border: 1px solid CanvasText; } }
    @media (max-width: 480px) {
      .dialog { inline-size: calc(100vw - 16px); margin-block-start: 8px; max-block-size: min(520px, var(--_vh, 100dvh) - 16px); }
      .field { padding-inline: var(--ui-space-3); }
    }
    @media (pointer: coarse) {
      input { font-size: max(16px, var(--ui-text-md)); }
      .close kbd { display: none; }
      .close span { display: inline; padding: 6px 2px; }
    }
  `,
})
export class UiSiteSearch<V = unknown> {
  /** What can be found: an array, or a function that loads it on first open (so a big index stays out of the first page load). */
  readonly items = input<readonly SiteSearchItem<V>[] | (() => Promise<readonly SiteSearchItem<V>[]>)>([]);
  /** Other names that lead to items, matched against each item's id, url or title. */
  readonly synonyms = input<readonly SiteSearchSynonym[]>([]);
  /** Shown before anything is typed, after the recent picks. */
  readonly featured = input<readonly SiteSearchItem<V>[]>([]);
  /** Hides items the visitor can't see, in results, recent picks and suggestions. */
  readonly filter = input<((item: SiteSearchItem<V>) => boolean) | null>(null);
  /** Extra rows after the results for a query, such as "Ask about …". Picked like an item, never remembered. */
  readonly extras = input<((query: string) => readonly SiteSearchItem<V>[]) | null>(null);
  /** Group headings in this order when scores tie. */
  readonly groupOrder = input<readonly string[]>([]);
  /** Most results per group: a number or one per group name. */
  readonly perGroup = input<number | Record<string, number>>(6);
  /** Ranking knobs: extra filler words, title weights, which items "Did you mean" may suggest. */
  readonly tuning = input<SiteSearchTuning<SiteSearchItem<V>>>({});
  /** The shortcut that opens the palette from anywhere: `'mod+k'`, `'/'`, `'mod+shift+f'`; null turns it off. */
  readonly shortcut = input<string | null>('mod+k');
  /** localStorage key for recent picks; null keeps none. */
  readonly recentKey = input<string | null>('ui-site-search-recent');
  readonly recentLimit = input(5, { transform: numberAttribute });
  /** Shows the built-in search button. Turn it off to open the palette from your own button with `show()`. */
  readonly trigger = input(true, { transform: booleanAttribute });
  /** Puts focus back on the trigger after a pick. Turn it off when your app moves focus itself after navigating. */
  readonly returnFocusOnPick = input(true, { transform: booleanAttribute });
  readonly open = model(false);
  readonly labels = input<Partial<SiteSearchLabels>>({});
  /** An item or extra row was picked. Your app navigates: `router.navigate([item.url], { fragment: item.section })`. */
  readonly pick = output<SiteSearchItem<V>>();
  /** A query found nothing, after a 1 s pause or when the palette closes; once per query. */
  readonly missed = output<string>();

  protected readonly t = computed<SiteSearchLabels>(() => ({ ...LABELS, ...this.labels() }));
  protected readonly uid = `ui-site-search-${nextId++}`;
  private readonly doc = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');
  private readonly input = viewChild.required<ElementRef<HTMLInputElement>>('input');
  private readonly scroller = viewChild.required('scroller', { read: ElementRef<HTMLElement> });
  private readonly btn = viewChild<ElementRef<HTMLButtonElement>>('btn');

  /** Null until read in the browser, so the server never draws the wrong key. */
  protected readonly mac = signal<boolean | null>(null);
  protected readonly query = signal('');
  protected readonly active = signal(0);
  protected readonly announced = signal('');
  private readonly stored = signal<SiteSearchItem<V>[]>([]);
  private readonly loaded = signal<{ from: unknown; list: readonly SiteSearchItem<V>[] } | null>(null);
  private readonly failure = signal<{ from: unknown; failed: boolean } | null>(null);

  private readonly combo = computed(() => {
    const parts = (this.shortcut() ?? '').toLowerCase().split('+').map((p) => p.trim()).filter(Boolean);
    return parts.length ? { mods: parts.slice(0, -1), key: parts.at(-1)! } : null;
  });
  protected readonly keys = computed(() => {
    const c = this.combo();
    const mac = !!this.mac();
    return c ? [...c.mods.map((m) => MODS[m]?.[mac ? 0 : 1] ?? m), c.key.length === 1 ? c.key.toUpperCase() : c.key] : [];
  });
  protected readonly ariaKeys = computed(() => {
    const c = this.combo();
    return c ? [...c.mods.map((m) => (m === 'mod' ? (this.mac() ? 'Meta' : 'Control') : (MODS[m]?.[2] ?? m))), c.key.length === 1 ? c.key.toUpperCase() : c.key].join('+') : null;
  });

  private readonly source = computed(() => {
    const items = this.items();
    if (typeof items !== 'function') return Array.isArray(items) ? items : [];
    const l = this.loaded();
    return l?.from === items ? l.list : null;
  });
  /** 'idle' and 'loading' only for lazy items. */
  protected readonly state = computed(() => {
    const items = this.items();
    if (this.source()) return 'ready';
    const f = this.failure();
    return f?.from !== items ? 'idle' : f.failed ? 'failed' : 'loading';
  });
  private readonly index = computed(() => {
    const s = this.source();
    return s ? prepareSearch(s, this.synonyms(), this.tuning()) : null;
  });
  private readonly visible = (it: SiteSearchItem<V>) => this.filter()?.(it) ?? true;
  protected readonly startScreen = computed(() => !this.query().trim());
  private readonly hits = computed(() => {
    const ix = this.index();
    const q = this.query();
    const t = this.t();
    return ix && q.trim() ? searchItems(ix, q, { visible: this.visible, keywordLabel: t.alsoKnownAs, termLabel: t.term }) : [];
  });
  /** True once the items are in and nothing matched. */
  protected readonly miss = computed(() => !this.startScreen() && !!this.index() && !this.hits().length);
  /** Stored picks mapped to the live items once they are in; picks that no longer exist drop out. */
  protected readonly recentRows = computed(() => {
    const src = this.source();
    const live = src && new Map(src.map((it) => [siteSearchKey(it), it]));
    return this.stored().flatMap((s) => {
      const it = live ? live.get(siteSearchKey(s)) : s;
      return it && this.visible(it) ? [it] : [];
    });
  });
  protected readonly note = computed(() => {
    const t = this.t();
    const st = this.state();
    if (st === 'failed') return t.failed;
    if (this.startScreen()) return '';
    return st === 'ready' ? (this.miss() ? t.empty(this.query().trim()) : '') : t.loading;
  });

  protected readonly sections = computed<Section[]>(() => {
    const t = this.t();
    const out: { name: string; id: string; rows: Row[] }[] = [];
    const q = this.query().trim();
    const ix = this.index();
    if (!q) {
      const recent = this.recentRows();
      if (recent.length) out.push({ name: t.recent, id: 'recent', rows: recent.map((it) => this.row('recent', it, '↺')) });
      const seen = new Set(recent.map(siteSearchKey));
      const featured = this.featured().filter((it) => !seen.has(siteSearchKey(it)) && this.visible(it));
      if (featured.length) out.push({ name: t.featured, id: 'featured', rows: featured.map((it) => this.row('featured', it)) });
    } else if (ix) {
      const hits = this.hits();
      groupHits(hits, this.perGroup(), this.groupOrder()).forEach((g, n) =>
        out.push({ name: g.group, id: 'g' + n, rows: g.hits.map((h) => ({ kind: 'hit', item: h.item, icon: glyph(h.item), title: h.title, detail: h.detail })) }),
      );
      const extra: Row[] = [];
      if (!hits.length || hits.every((h) => h.typo)) {
        const near = suggestItem(ix, q, this.visible);
        if (near && near !== hits[0]?.item) {
          const [a, b] = t.didYouMean(near.title);
          extra.push({ kind: 'suggest', item: near, icon: '↪', title: [...plain(a), { text: near.title, mark: true }, ...plain(b)], detail: plain(near.description) });
        }
      }
      for (const it of this.extras()?.(q) ?? []) extra.push(this.row('extra', it));
      if (extra.length) out.push({ name: '', id: 'more', rows: extra });
    }
    let i = 0;
    return out.map((s) => ({ ...s, rows: s.rows.map((r) => ({ r, i: i++ })) }));
  });
  protected readonly rows = computed(() => this.sections().flatMap((s) => s.rows.map((x) => x.r)));
  /** Results actually listed, after the per-group limits. */
  private readonly listed = computed(() => this.rows().filter((r) => r.kind === 'hit').length);

  protected composing = false;
  private downOnBackdrop = false;
  private returnTo: HTMLElement | null = null;
  private picked = false;
  private shown = false;
  private loading: Promise<void> | null = null;
  private loadingFrom: unknown = null;
  private announceTimer: ReturnType<typeof setTimeout> | undefined;
  private missTimer: ReturnType<typeof setTimeout> | undefined;
  private pendingMiss = '';
  private readonly sentMisses = new Set<string>();
  private stopViewport: (() => void) | null = null;

  constructor() {
    if (this.browser) {
      const nav = this.doc.defaultView?.navigator as (Navigator & { userAgentData?: { platform?: string } }) | undefined;
      this.mac.set(/Mac|iPhone|iPad/i.test(nav?.userAgentData?.platform || nav?.platform || nav?.userAgent || ''));
    }
    // Announce the count once typing pauses, never the same words twice in a row; a failed load at once.
    effect(() => {
      const q = this.query().trim();
      const n = this.listed();
      const st = this.state();
      const t = this.t();
      clearTimeout(this.announceTimer);
      const say = (text: string) => untracked(this.announced) !== text && this.announced.set(text);
      if (st === 'failed') say(t.failed);
      else if (q && st !== 'idle') this.announceTimer = setTimeout(() => say(st === 'ready' ? t.count(n) : t.loading), 700);
    });
    effect(() => {
      const q = this.query().trim();
      const miss = this.miss();
      clearTimeout(this.missTimer);
      this.pendingMiss = miss ? q : '';
      if (miss) this.missTimer = setTimeout(() => this.sendMiss(), 1000);
    });
    afterRenderEffect(() => {
      const want = this.open();
      untracked(() => (want ? this.show() : this.hide()));
    });
    if (isDevMode() && this.browser)
      afterRenderEffect(() => {
        if (this.trigger() && !this.t().trigger.trim() && !this.host.hasAttribute('aria-label')) console.warn('ui-site-search: the search button has no name; set labels.trigger.', this.host);
      });
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.announceTimer);
      clearTimeout(this.missTimer);
      this.stopViewport?.();
    });
  }

  /** Loads lazy items, once; after a failure the next call tries again. Called on hover, focus and open. */
  load(): Promise<void> {
    const items = this.items();
    if (typeof items !== 'function') return Promise.resolve();
    if (this.loadingFrom !== items) this.loading = null;
    this.loadingFrom = items;
    if (!this.loading) {
      this.failure.set({ from: items, failed: false });
      this.loading = Promise.resolve()
        .then(items)
        .then(
          (list) => {
            if (!Array.isArray(list) && isDevMode()) console.warn('ui-site-search: the items loader resolved to something other than an array; searching nothing.', list);
            this.loaded.set({ from: items, list: Array.isArray(list) ? list : [] });
          },
          (err) => {
            if (this.loadingFrom === items) this.loading = null;
            this.failure.set({ from: items, failed: true });
            if (isDevMode()) console.warn('ui-site-search: the items failed to load.', err);
          },
        );
    }
    return this.loading;
  }

  /** Opens the palette and focuses the field. */
  show(): void {
    const d = this.dlg().nativeElement;
    void this.load();
    if (!d.hasAttribute('open')) {
      const active = this.doc.activeElement as HTMLElement | null;
      this.returnTo = active && active !== this.doc.body ? active : (this.btn()?.nativeElement ?? null);
      this.picked = false;
      this.composing = false;
      this.stored.set(this.readRecent());
      this.active.set(0);
      this.announced.set('');
      if (d.showModal) d.showModal();
      else d.setAttribute('open', '');
      this.shown = true;
      this.trackViewport();
      this.open.set(true);
    }
    this.input().nativeElement.focus();
  }

  hide(): void {
    const d = this.dlg().nativeElement;
    if (!d.hasAttribute('open')) return;
    if (d.close) d.close();
    else d.removeAttribute('open');
    this.onClose();
  }

  protected onGlobalKey(e: KeyboardEvent): void {
    const c = this.combo();
    if (!c || e.defaultPrevented || e.isComposing || !e.key) return;
    const k = e.key.toLowerCase();
    const letter = (x: string) => /^[a-z]$/.test(x);
    // Layouts without Latin letters, and ⌥ on a Mac, still press the same physical key.
    if (k !== c.key && !(letter(c.key) && !letter(k) && e.code === 'Key' + c.key.toUpperCase())) return;
    const want = (m: string) => c.mods.includes(m);
    const mac = !!this.mac();
    // A lone printable key may need Shift on some layouts (/ on German, French and Spanish keyboards).
    const anyShift = !c.mods.length && c.key.length === 1;
    if ((mac ? e.metaKey : e.ctrlKey) !== want('mod') || (mac ? e.ctrlKey : e.metaKey) || e.altKey !== want('alt') || (!anyShift && e.shiftKey !== want('shift'))) return;
    const el = e.target as HTMLElement | null;
    if (!c.mods.length && el?.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
    e.preventDefault();
    this.show();
  }

  protected onInput(value: string): void {
    this.query.set(value);
    this.active.set(0);
    this.scroller().nativeElement.scrollTop = 0;
  }

  protected onKey(e: KeyboardEvent): void {
    if (e.isComposing || e.keyCode === 229) return;
    const n = this.rows().length;
    const at = this.active();
    let next: number;
    if (e.key === 'Escape') {
      // One Esc closes, even with text in the field.
      e.preventDefault();
      this.hide();
      return;
    }
    if (!n) return;
    if (e.key === 'ArrowDown') next = (at + 1) % n;
    else if (e.key === 'ArrowUp') next = (at - 1 + n) % n;
    else if ((e.key === 'Home' || e.key === 'End') && (e.ctrlKey || e.metaKey)) next = e.key === 'Home' ? 0 : n - 1;
    else if (e.key === 'PageDown') next = Math.min(n - 1, at + 5);
    else if (e.key === 'PageUp') next = Math.max(0, at - 5);
    else if (e.key === 'Enter') {
      e.preventDefault();
      this.choose(this.rows()[at]);
      return;
    } else return;
    e.preventDefault();
    this.active.set(next);
    this.dlg().nativeElement.querySelector<HTMLElement>(`#${this.uid}-o${next}`)?.scrollIntoView?.({ block: 'nearest' });
  }

  protected onDown(e: PointerEvent): void {
    this.downOnBackdrop = e.target === this.dlg().nativeElement;
  }

  /** A press on the results keeps the focus in the field, so typing goes on. */
  protected keepField(e: MouseEvent): void {
    if (e.target !== this.input().nativeElement) e.preventDefault();
  }

  /** Closes on a click that both started and ended on the backdrop, never at the end of a text selection drag. */
  protected onBackdrop(e: MouseEvent): void {
    const down = this.downOnBackdrop;
    this.downOnBackdrop = false;
    if (down && e.target === this.dlg().nativeElement) this.hide();
  }

  /** Runs once per close: from hide(), or from the dialog's own close (Esc on a button). */
  protected onClose(): void {
    if (!this.shown || this.dlg().nativeElement.hasAttribute('open')) return;
    this.shown = false;
    clearTimeout(this.missTimer);
    clearTimeout(this.announceTimer);
    this.sendMiss();
    this.stopViewport?.();
    this.query.set('');
    this.active.set(0);
    this.announced.set('');
    this.open.set(false);
    if (!this.picked || this.returnFocusOnPick()) this.returnTo?.focus();
    this.returnTo = null;
  }

  protected clearRecent(): void {
    this.writeRecent([]);
    this.stored.set([]);
    this.active.set(0);
    this.input().nativeElement.focus();
  }

  protected retry(): void {
    void this.load();
    this.input().nativeElement.focus();
  }

  protected choose(r: Row | undefined): void {
    if (!r) return;
    if (r.kind === 'suggest') {
      this.onInput(r.item.title);
      this.input().nativeElement.focus();
      return;
    }
    const it = r.item as SiteSearchItem<V>;
    if (r.kind !== 'extra') this.remember(it);
    this.picked = true;
    this.hide();
    this.pick.emit(it);
  }

  private row(kind: Kind, item: SiteSearchItem<V>, icon = glyph(item)): Row {
    return { kind, item, icon, title: plain(item.title), detail: plain(item.description) };
  }

  private sendMiss(): void {
    const q = this.pendingMiss;
    this.pendingMiss = '';
    if (!q || this.sentMisses.has(q)) return;
    this.sentMisses.add(q);
    this.missed.emit(q);
  }

  private storage(): Storage | null {
    try {
      return this.browser && this.recentKey() ? (this.doc.defaultView?.localStorage ?? null) : null;
    } catch {
      return null;
    }
  }

  /** Recent picks from storage, ignoring anything malformed. */
  private readRecent(): SiteSearchItem<V>[] {
    try {
      const list: unknown = JSON.parse(this.storage()?.getItem(this.recentKey()!) ?? '[]');
      const ok = (p: SiteSearchItem<V>) => !!p && typeof p.title === 'string' && (typeof p.url === 'string' || typeof p.id === 'string' || p.value !== undefined);
      return Array.isArray(list) ? list.filter(ok).slice(0, this.recentLimit()) : [];
    } catch {
      return [];
    }
  }

  private writeRecent(list: SiteSearchItem<V>[]): void {
    try {
      this.storage()?.setItem(this.recentKey()!, JSON.stringify(list));
    } catch {
      // Storage full or blocked: recent picks are a nicety.
    }
  }

  private remember(it: SiteSearchItem<V>): void {
    if (!this.storage() || this.recentLimit() < 1) return;
    const { title, description, group, url, section, value, id, icon, badge } = it;
    const key = siteSearchKey(it);
    this.writeRecent([{ title, description, group, url, section, value, id, icon, badge }, ...this.readRecent().filter((r) => siteSearchKey(r) !== key)].slice(0, this.recentLimit()));
  }

  /** Keeps the palette above the on-screen keyboard. */
  private trackViewport(): void {
    const vv = this.doc.defaultView?.visualViewport;
    const d = this.dlg().nativeElement;
    if (!vv) return;
    const fit = () => d.style.setProperty('--_vh', `${vv.height}px`);
    fit();
    vv.addEventListener('resize', fit);
    this.stopViewport = () => {
      vv.removeEventListener('resize', fit);
      d.style.removeProperty('--_vh');
      this.stopViewport = null;
    };
  }
}
