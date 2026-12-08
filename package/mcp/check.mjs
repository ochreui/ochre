// check_usage: static checks of Angular code that uses Ochre components. No compiler and no code execution.

const SITE = 'https://ochreui.dev';
const MAX_CODE = 200_000;
const MAX_LINES = 200;
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const DOM_PROPS = new Set(
  'id title hidden tabIndex tabindex lang dir className innerHTML innerText textContent outerHTML slot accessKey draggable spellcheck translate inert role style class contentEditable autofocus nonce'.split(' '),
);
const NG_INPUTS = new Set(
  'ngModel ngModelOptions formControl formControlName formGroup formGroupName formArrayName formField ngClass ngStyle ngTemplateOutlet ngTemplateOutletContext ngComponentOutlet routerLink routerLinkActive routerLinkActiveOptions queryParams queryParamsHandling fragment state preserveFragment skipLocationChange replaceUrl relativeTo ngSkipHydration ngNonBindable ngProjectAs'.split(' '),
);
const DOM_EVENTS = new Set(
  `click dblclick auxclick contextmenu mousedown mouseup mouseenter mouseleave mousemove mouseover mouseout wheel
  pointerdown pointerup pointermove pointerenter pointerleave pointercancel pointerover pointerout gotpointercapture lostpointercapture
  touchstart touchend touchmove touchcancel keydown keyup keypress focus blur focusin focusout input beforeinput change submit reset
  invalid select selectionchange scroll scrollend resize load error abort copy cut paste drag dragstart dragend dragenter dragleave dragover drop
  animationstart animationend animationiteration animationcancel transitionstart transitionend transitionrun transitioncancel
  compositionstart compositionupdate compositionend toggle beforetoggle close cancel`.split(/\s+/),
);
const THIRD_PARTY = /^(app|mat|cdk|ng|router|form|my|tui|nz|p)[A-Z]/;
const NAME_ATTRS = ['aria-label', 'aria-labelledby', 'attr.aria-label', 'attr.aria-labelledby', 'title', 'label'];

const cache = new WeakMap();

/** One compound selector: tag, attributes and :not() parts. */
function parseCompound(s) {
  const c = { tag: s.match(/^[a-zA-Z][\w-]*/)?.[0]?.toLowerCase(), attrs: [], not: [] };
  for (const m of s.matchAll(/\[([^\]=]+)(?:=["']?([^\]"']*)["']?)?\]/g)) c.attrs.push({ name: m[1], value: m[2] });
  for (const m of s.matchAll(/:not\(([^)]*)\)/g)) c.not.push(parseCompound(m[1]));
  return c;
}

function index(docs) {
  if (cache.has(docs)) return cache.get(docs);
  const dirs = [];
  const bySlug = new Map();
  const owner = new Map();
  const exporters = new Map();
  for (const comp of docs.components) {
    bySlug.set(comp.slug, comp);
    for (const x of comp.api?.x ?? []) exporters.set(x, [...(exporters.get(x) ?? []), comp.slug]);
    for (const d of comp.api?.d ?? []) {
      if (!d.s) continue;
      if (!owner.has(d.c)) owner.set(d.c, comp.slug);
      dirs.push({ ...d, slug: comp.slug, pro: !!comp.pro, sel: d.s.split(',').map((p) => parseCompound(p.trim())) });
    }
  }
  const tags = new Map();
  const attrHosts = new Map();
  for (const d of dirs)
    for (const s of d.sel) {
      if (s.tag?.startsWith('ui-') && !s.attrs.length) tags.set(s.tag, [...(tags.get(s.tag) ?? []), d]);
      for (const a of s.attrs) if (s.tag && /^ui[A-Z]/.test(a.name)) attrHosts.set(a.name, [...new Set([...(attrHosts.get(a.name) ?? []), s.tag])]);
    }
  const uiAttrs = new Set(docs.components.flatMap((c) => c.api?.sl ?? []));
  for (const d of dirs) for (const n of [...d.sel.flatMap((s) => s.attrs.map((a) => a.name)), ...Object.keys(d.i ?? {}), ...Object.keys(d.m ?? {})]) if (/^ui[A-Z]/.test(n)) uiAttrs.add(n);
  for (const x of exporters.keys()) if (/^Ui[A-Z]/.test(x)) uiAttrs.add(`u${x.slice(1)}`);
  const byKey = new Map();
  for (const d of dirs) for (const s of d.sel) byKey.set(s.attrs[0]?.name ?? s.tag, [...new Set([...(byKey.get(s.attrs[0]?.name ?? s.tag) ?? []), d])]);
  const idx = { dirs, bySlug, owner, exporters, tags, attrHosts, uiAttrs, byKey };
  cache.set(docs, idx);
  return idx;
}

/** Edit distance where swapping two neighbours counts as one edit. */
function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}

/** The closest known name, or undefined when nothing is close. */
const guesses = new Map();
function closest(name, known) {
  const list = [...known];
  const key = `${name}\n${list.join(' ')}`;
  if (!guesses.has(key)) {
    if (guesses.size > 500) guesses.clear();
    guesses.set(key, nearest(name, list));
  }
  return guesses.get(key);
}

function nearest(name, known) {
  const norm = (s) => s.toLowerCase().replace(/[-_]/g, '');
  const max = Math.max(1, Math.floor(name.length / 3));
  const n = norm(name);
  if (n.length > 64) return undefined;
  let best;
  let score = Infinity;
  for (const k of known) {
    const kn = norm(k);
    if (Math.abs(kn.length - n.length) > max) continue;
    const d = kn === n ? 0 : distance(n, kn);
    if (d < score) [best, score] = [k, d];
  }
  return score <= max ? best : undefined;
}

/** Line number (1-based) of an offset, by binary search over the line starts. */
function lineIndex(text) {
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) starts.push(i + 1);
  return (offset) => {
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid] <= offset) lo = mid;
      else hi = mid - 1;
    }
    return lo + 1;
  };
}

/** Elements of an Angular template with their attributes, line numbers and whether they hold text. */
function parseTemplate(tpl, base) {
  const els = [];
  const open = [];
  const lineOf = lineIndex(tpl);
  const line = (at) => base + lineOf(at) - 1;
  let i = 0;
  // Text found inside an element also names its ancestors, passed up as they close.
  const close = (at) => {
    while (open.length > at) {
      const e = open.pop();
      if (e.text && open.length) open[open.length - 1].text = true;
    }
  };
  const text = (s) => {
    const t = s
      .replace(/@let\b[^;]*;/g, '')
      .replace(/@(?:if|else if|else|for|switch|case|default|empty|defer|placeholder|loading|error)\b[^{]*\{/g, '')
      .replace(/[{}]/g, '');
    if (t.trim() && open.length) open[open.length - 1].text = true;
  };
  while (i < tpl.length) {
    if (tpl.startsWith('<!--', i)) {
      const end = tpl.indexOf('-->', i);
      i = end < 0 ? tpl.length : end + 3;
    } else if (tpl.startsWith('{{', i)) {
      const end = tpl.indexOf('}}', i);
      if (open.length) open[open.length - 1].text = true;
      i = end < 0 ? tpl.length : end + 2;
    } else if (tpl[i] === '<' && tpl[i + 1] === '/') {
      const m = tpl.slice(i).match(/^<\/([\w-]+)\s*>/);
      if (m) {
        const at = open.findLastIndex((e) => e.tag === m[1].toLowerCase());
        if (at >= 0) close(at);
      }
      i += m ? m[0].length : 2;
    } else if (tpl[i] === '<' && /[a-zA-Z]/.test(tpl[i + 1] ?? '')) {
      const tag = tpl.slice(i + 1).match(/^[\w-]+/)[0];
      const el = { tag: tag.toLowerCase(), rawTag: tag, line: line(i), attrs: [], text: false };
      i += 1 + tag.length;
      let selfClose = false;
      while (i < tpl.length) {
        while (/\s/.test(tpl[i] ?? '')) i++;
        if (tpl[i] === '>') { i++; break; }
        if (tpl.startsWith('/>', i)) { i += 2; selfClose = true; break; }
        const start = i;
        while (i < tpl.length && !/[\s=>]/.test(tpl[i]) && !tpl.startsWith('/>', i)) i++;
        const raw = tpl.slice(start, i);
        let value;
        let j = i;
        while (/\s/.test(tpl[j] ?? '')) j++;
        if (tpl[j] === '=') {
          j++;
          while (/\s/.test(tpl[j] ?? '')) j++;
          const q = tpl[j];
          if (q === '"' || q === "'") {
            const end = tpl.indexOf(q, j + 1);
            value = tpl.slice(j + 1, end < 0 ? tpl.length : end);
            i = end < 0 ? tpl.length : end + 1;
          } else {
            const m = tpl.slice(j).match(/^[^\s>]+/);
            value = m?.[0] ?? '';
            i = j + value.length;
          }
        }
        if (!raw) { i++; continue; }
        el.attrs.push({ ...attrKind(raw), value, line: line(start) });
      }
      els.push(el);
      if (!selfClose && !VOID.has(el.tag)) open.push(el);
    } else {
      const next = tpl.slice(i + 1).search(/<|\{\{/);
      const end = next < 0 ? tpl.length : i + 1 + next;
      text(tpl.slice(i, end));
      i = end;
    }
  }
  close(0);
  return els;
}

function attrKind(raw) {
  let m;
  if ((m = raw.match(/^\[\((.+)\)\]$/))) return { kind: 'two', name: m[1], raw };
  if ((m = raw.match(/^\[(.+)\]$/))) return { kind: 'prop', name: m[1], raw };
  if ((m = raw.match(/^\((.+)\)$/))) return { kind: 'event', name: m[1], raw };
  if (/^[*#@]|^let-|^i18n|^bind-|^on-|^bindon-/.test(raw)) return { kind: 'skip', name: raw, raw };
  return { kind: 'static', name: raw, raw };
}

function matches(c, el) {
  if (c.tag && c.tag !== el.tag) return false;
  const names = (el.names ??= new Map(el.attrs.filter((a) => a.kind !== 'event' && a.kind !== 'skip').map((a) => [a.name, a])));
  for (const a of c.attrs) {
    const has = names.get(a.name);
    if (!has || (a.value !== undefined && (has.kind !== 'static' || has.value !== a.value))) return false;
  }
  if (c.attrs.length === 0 && !c.tag) return false;
  return !c.not.some((n) => matches(n, el));
}

/** String literals of a bound expression made only of literals ('a', or cond ? 'a' : 'b'). */
function literals(kind, value) {
  if (value === undefined) return kind === 'static' ? [''] : null;
  if (kind === 'static') return [value];
  const v = value.trim();
  let m;
  if ((m = v.match(/^'([^']*)'$/))) return [m[1]];
  if ((m = v.match(/^[^'"?]+\?\s*'([^']*)'\s*:\s*'([^']*)'$/))) return [m[1], m[2]];
  return null;
}

const tagOf = (el) => `<${el.rawTag}${el.tag.startsWith('ui-') ? '' : ` ${el.attrs.find((a) => /^ui[A-Z]/.test(a.name))?.name ?? ''}`.trimEnd()}>`;
const q = (list) => list.map((v) => `"${v}"`).join(', ');
const addCmd = (idx, slug) => {
  const c = idx.bySlug.get(slug);
  const deps = [];
  const visit = (s) => {
    for (const d of idx.bySlug.get(s)?.api?.dep ?? []) if (!deps.includes(d)) deps.push(d), visit(d);
  };
  visit(slug);
  return `\`${c?.pro ? 'OCHRE_KEY=<your access key> ' : ''}npx ochreui@latest add ${slug}\`${deps.length ? ` (it also adds ${deps.join(', ')})` : ''}`;
};

function checkElement(idx, el, out) {
  const candidates = new Set([el.tag, ...el.attrs.map((a) => a.name)].flatMap((k) => idx.byKey.get(k) ?? []));
  const hit = [...candidates].filter((d) => d.sel.some((c) => matches(c, el)));
  if (el.tag.startsWith('ui-') && !hit.some((d) => d.sel.some((c) => c.tag === el.tag))) {
    const guess = closest(el.tag, idx.tags.keys());
    out.push({
      line: el.line,
      text: `<${el.rawTag}> is not an Ochre component. Fix: ${guess ? `did you mean <${guess}>? Rename the tag` : 'call search_components to find the right one, or ignore this if the tag is your own component'}`,
    });
  }
  for (const a of el.attrs) {
    if (a.kind === 'static' && /^ui[A-Z]/.test(a.name) && !idx.uiAttrs.has(a.name)) {
      const guess = closest(a.name, idx.uiAttrs);
      if (guess) out.push({ line: a.line, text: `${a.name} is not an Ochre directive or slot. Fix: use ${guess}` });
    }
    const hosts = idx.attrHosts.get(a.name);
    if (hosts && a.kind === 'static' && !hit.some((d) => d.sel.some((c) => c.attrs.some((x) => x.name === a.name))))
      out.push({ line: a.line, text: `${a.name} only works on ${hosts.map((t) => `<${t}>`).join(' or ')}, not on <${el.rawTag}>. Fix: put ${a.name} on a ${hosts.map((t) => `<${t}>`).join(' or ')}` });
  }
  if (!hit.length) return [];
  const loose = hit.some((d) => d.p);
  const inputs = new Map();
  const models = new Map();
  const outputs = new Set();
  for (const d of hit) {
    for (const [k, v] of Object.entries(d.i ?? {})) inputs.set(k, v);
    for (const [k, v] of Object.entries(d.m ?? {})) models.set(k, v), outputs.add(`${k}Change`);
    for (const o of d.o ?? []) outputs.add(o);
    for (const c of d.sel) for (const x of c.attrs) if (!inputs.has(x.name) && !models.has(x.name)) inputs.set(x.name, 0);
  }
  const known = [...inputs.keys(), ...models.keys()];
  const where = tagOf(el);
  const isUi = el.tag.startsWith('ui-');
  for (const a of el.attrs) {
    if (a.kind === 'skip' || (a.name.includes('.') && a.kind !== 'event')) continue;
    if (a.kind === 'event') {
      if (outputs.has(a.name) || loose || a.name.includes('.') || DOM_EVENTS.has(a.name) || THIRD_PARTY.test(a.name)) continue;
      const guess = closest(a.name, outputs);
      if (guess || (isUi && !DOM_EVENTS.has(a.name.toLowerCase())))
        out.push({ line: a.line, text: `${where} has no output "${a.name}". Fix: ${guess ? `use (${guess})` : outputs.size ? `its outputs are ${q([...outputs])}` : 'it has no outputs; remove the binding'}` });
      continue;
    }
    const allowed = models.has(a.name) ? models.get(a.name) : inputs.get(a.name);
    if (inputs.has(a.name) || models.has(a.name)) {
      if (a.kind === 'two' && !models.has(a.name) && !loose)
        out.push({ line: a.line, text: `${a.name} on ${where} is an input, not a model, so [(${a.name})] can't write back. Fix: use [${a.name}]="…"${outputs.has(`${a.name}Change`) ? ` with (${a.name}Change)` : ''}` });
      const vals = Array.isArray(allowed) ? literals(a.kind, a.value) : null;
      const bad = vals?.find((v) => !allowed.includes(v));
      if (bad !== undefined) {
        const guess = closest(bad, allowed);
        out.push({ line: a.line, text: `${a.name}="${bad}" is not a valid ${a.name} for ${where}; allowed: ${q(allowed)}. Fix: ${guess && a.kind === 'static' ? `${a.name}="${guess}"` : `replace "${bad}" with one of the allowed values`}` });
      }
      continue;
    }
    if (loose || idx.uiAttrs.has(a.name) || DOM_PROPS.has(a.name) || NG_INPUTS.has(a.name) || THIRD_PARTY.test(a.name) || /^(aria|data)-/.test(a.name) || /^aria[A-Z]/.test(a.name)) continue;
    const guess = closest(a.name, known);
    const camel = /[A-Z]/.test(a.name);
    if (guess || (isUi && (a.kind !== 'static' || camel)))
      out.push({
        line: a.line,
        text: `${where} has no input "${a.name}". Fix: ${guess ? `use ${a.kind === 'static' ? guess : a.raw.replace(a.name, guess)}` : known.length ? `remove it; its inputs are ${q(known.slice(0, 12))}${known.length > 12 ? ' …' : ''}` : 'remove it; it takes no inputs'}`,
      });
  }
  const present = new Set(el.attrs.filter((a) => a.kind !== 'event').map((a) => a.name));
  for (const d of hit) for (const r of d.r ?? []) if (!present.has(r)) out.push({ line: el.line, text: `${where} is missing its required input "${r}". Fix: add [${r}]="…"` });
  if (hit.some((d) => d.n) && !el.text && !NAME_ATTRS.some((n) => present.has(n)))
    out.push({ line: el.line, text: `${where} has no text, so it has no accessible name. Fix: add aria-label="…" that says what it does` });
  return hit;
}

/** Index of the parenthesis closing the one at `at`, skipping strings. */
function metaEnd(code, at) {
  let depth = 0;
  for (let i = at; i < code.length; i++) {
    const ch = code[i];
    if (ch === "'" || ch === '"' || ch === '`') {
      for (i++; i < code.length && code[i] !== ch; i++) if (code[i] === '\\') i++;
    } else if (ch === '(') depth++;
    else if (ch === ')' && --depth === 0) return i;
  }
  return code.length - 1;
}

/** Template sources of a file: each @Component's inline template with its imports, or the whole code when it is a template. */
function components(code) {
  const lineAt = lineIndex(code);
  const found = [];
  for (const m of code.matchAll(/@Component\s*\(/g)) {
    const meta = code.slice(m.index, metaEnd(code, m.index + m[0].length - 1) + 1);
    const tm = meta.match(/\btemplate\s*:\s*(`|'|")/);
    const imports = meta.match(/\bimports\s*:\s*\[([^\]]*)\]/);
    // Imports built elsewhere (a constant or a spread) can't be read, so they skip the imports check.
    const opaque = /\bimports\s*:\s*[^\s[]/.test(meta) || !!imports?.[1].includes('...');
    const comp = { line: lineAt(m.index), imports: imports ? imports[1].match(/[A-Za-z_$][\w$]*/g) ?? [] : [], opaque };
    const url = meta.match(/\btemplateUrl\s*:/);
    if (tm && (!url || tm.index < url.index)) {
      const start = m.index + tm.index + tm[0].length;
      let end = start;
      while (end < code.length && code[end] !== tm[1]) end += code[end] === '\\' ? 2 : 1;
      comp.template = code.slice(start, end);
      comp.base = lineAt(start);
    } else if (url) comp.templateUrl = true;
    found.push(comp);
  }
  return found;
}

/**
 * Checks code that uses Ochre: a template or a whole component file. Returns one line per finding.
 * @param {{components: any[]}} docs
 * @param {{code?: unknown, installed?: unknown}} args
 * @param {{pro?: boolean}} [opts] pro: the licensed server, whose callers already hold a key.
 */
export function checkUsage(docs, args = {}, opts = {}) {
  const { code, installed } = args;
  if (typeof code !== 'string' || !code.trim()) return { error: 'Pass "code": the template or component file you wrote.' };
  if (code.length > MAX_CODE) return { error: `"code" is too long (${code.length} characters); check one file at a time.` };
  if (installed !== undefined && (!Array.isArray(installed) || installed.some((s) => typeof s !== 'string')))
    return { error: '"installed" must be a list of slugs, e.g. ["button", "dialog"].' };
  const idx = index(docs);
  const out = [];
  const used = new Map();
  const use = (slug, line) => used.has(slug) || used.set(slug, line);
  const isFile = /@Component\s*\(/.test(code) || /^\s*import\s/m.test(code);

  const lineAt = lineIndex(code);
  const imported = new Map();
  for (const m of code.matchAll(/import\s+(?:type\s+)?\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g)) {
    const line = lineAt(m.index);
    const path = m[2];
    const names = m[1].split(',').map((s) => s.trim().replace(/^type\s+/, '')).filter(Boolean).map((s) => {
      const [name, local] = s.split(/\s+as\s+/);
      return { name, local: local ?? name };
    });
    for (const n of names) imported.set(n.local, { ...n, path, line });
    if (path === 'ochreui' || path.startsWith('ochreui/')) {
      const groups = new Map();
      for (const n of names) {
        const slug = idx.owner.get(n.name) ?? idx.exporters.get(n.name)?.[0] ?? (path.startsWith('ochreui/') && idx.bySlug.has(path.slice(8)) ? path.slice(8) : undefined);
        if (!slug || !idx.bySlug.get(slug).api?.x?.includes(n.name)) {
          out.push({ line, text: `${n.name} is not exported by any Ochre component. Fix: remove it, or call search_components to find the right one` });
          continue;
        }
        groups.set(slug, [...(groups.get(slug) ?? []), n.name]);
        use(slug, line);
      }
      if (groups.size)
        out.push({
          line,
          text: `Ochre is copied into the app, not imported from the "${path}" package. Fix: ${[...groups].map(([s, ns]) => `import { ${ns.join(', ')} } from './ui/${s}';`).join(' ')} (after ${[...groups.keys()].map((s) => addCmd(idx, s)).join(', ')})`,
        });
      continue;
    }
    const slugMatch = path.match(/(?:^|\/)ui\/([a-z0-9-]+?)(?:\.ts)?$/);
    if (!slugMatch) continue;
    const slug = slugMatch[1];
    const comp = idx.bySlug.get(slug);
    if (!comp) {
      const guess = closest(slug, idx.bySlug.keys());
      if (guess) out.push({ line, text: `There is no Ochre component "${slug}". Fix: import from '${path.replace(/[a-z0-9-]+(\.ts)?$/, guess)}'` });
      continue;
    }
    use(slug, line);
    for (const n of names) {
      if (comp.api?.x?.includes(n.name)) continue;
      const elsewhere = idx.owner.get(n.name) ?? idx.exporters.get(n.name)?.[0];
      const guess = closest(n.name, comp.api?.x ?? []);
      out.push({
        line,
        text: `${path} does not export ${n.name}. Fix: ${elsewhere ? `import ${n.name} from './ui/${elsewhere}'` : guess ? `use ${guess}` : `its exports are ${q((comp.api?.x ?? []).filter((x) => /^Ui/.test(x)))}`}`,
      });
    }
  }

  const sources = isFile ? components(code) : [{ template: code, base: 1, line: 1 }];
  for (const src of sources) {
    if (src.templateUrl) out.push({ line: src.line, note: true, text: 'note: the template is in templateUrl, which this tool cannot read. Fix: call check_usage again with the HTML file' });
    if (src.template === undefined) continue;
    const needed = new Map();
    for (const el of parseTemplate(src.template, src.base))
      for (const d of checkElement(idx, el, out)) {
        use(d.slug, el.line);
        if (!needed.has(d.c)) needed.set(d.c, { line: el.line, d });
      }
    if (!isFile || src.opaque) continue;
    for (const [cls, { line, d }] of needed) {
      const locals = [...imported.values()].filter((n) => n.name === cls).map((n) => n.local);
      const listed = d.p ? (idx.bySlug.get(d.slug).api?.x ?? []).some((x) => src.imports.includes(x)) : [cls, ...locals].some((n) => src.imports.includes(n));
      if (listed) continue;
      const tsImport = locals.length ? '' : ` and \`import { ${cls} } from './ui/${idx.owner.get(cls) ?? d.slug}';\``;
      out.push({ line, text: `${cls} is used in the template but missing from the component's imports. Fix: add ${cls} to imports: [...]${tsImport}` });
    }
  }

  if (Array.isArray(installed)) {
    const have = new Set();
    const add = (s) => {
      if (have.has(s)) return;
      have.add(s);
      for (const d of idx.bySlug.get(s)?.api?.dep ?? []) add(d);
    };
    installed.forEach(add);
    for (const [slug, line] of used) if (!have.has(slug)) out.push({ line, text: `${slug} is not installed in this app. Fix: run ${addCmd(idx, slug)}` });
  }
  for (const [slug, line] of used) {
    const c = idx.bySlug.get(slug);
    if (!c?.pro) continue;
    out.push({
      line,
      note: true,
      text: opts.pro
        ? `note: ${c.name} is an Ochre Pro component. Fix: add it with your access key: ${addCmd(idx, slug)}`
        : `note: ${c.name} is an Ochre Pro component and needs a licence (${SITE}/pricing); this server only knows its public API. Fix: with an access key from ${SITE}/account/keys, run ${addCmd(idx, slug)}`,
    });
  }

  const seen = new Set();
  const unique = out.sort((a, b) => a.line - b.line).filter((f) => !seen.has(f.line + f.text) && seen.add(f.line + f.text));
  const lines = unique.slice(0, MAX_LINES).map((f) => `line ${f.line}: ${f.text}.`.replace(/\.\.$/, '.'));
  if (unique.length > MAX_LINES) lines.push(`… and ${unique.length - MAX_LINES} more; fix these and check again.`);
  const problems = unique.filter((f) => !f.note).length;
  const notes = unique.length - problems;
  const summary = problems
    ? `${problems} problem${problems === 1 ? '' : 's'} found${notes ? ` (and ${notes} note${notes === 1 ? '' : 's'})` : ''}.`
    : `No problems found${notes ? ` (${notes} note${notes === 1 ? '' : 's'} above)` : ''}.`;
  return { text: [...lines, summary].join('\n') };
}
