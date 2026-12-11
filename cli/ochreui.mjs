#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const REGISTRY = process.env.OCHREUI_REGISTRY ?? join(dirname(fileURLToPath(import.meta.url)), '..', 'registry');
const CONFIG = 'ochre.json';
const API = (process.env.OCHREUI_API ?? 'https://ochreui.dev').replace(/\/+$/, '');
const CONFIG_DIR = join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'ochreui');
const KEY_FILE = join(CONFIG_DIR, 'key');
const TELEMETRY_FILE = join(CONFIG_DIR, 'telemetry.json');
const tty = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = (code) => (s) => (tty ? `\x1b[${code}m${s}\x1b[0m` : s);
const bold = paint(1);
const dim = paint(2);
const red = paint(31);
const green = paint(32);
const yellow = paint(33);

class CliError extends Error {}

const HELP = `${bold('ochreui')}: add Ochre components to an Angular app as files you own.

${bold('Usage')}
  npx ochreui@latest add <component...>   Copy components into your app (runs init first if needed)
  npx ochreui@latest init                 Add the design tokens and create ochre.json
  npx ochreui@latest list                 Show every component you can add
  npx ochreui@latest add skill            Add the Ochre skill for Claude Code and other agents
  npx ochreui@latest add skill --pro      Add the Ochre Pro skill (needs a Pro licence)
  npx ochreui@latest mcp [--pro]          Connect the Ochre MCP server to Cursor, VS Code, Claude Code and Windsurf
  npx ochreui@latest plugin [--pro]       Install the Ochre plugin for Claude Code
  npx ochreui@latest diff <component>     Show what changed upstream since your copy
  npx ochreui@latest update [component...] Update copies you haven't edited
  npx ochreui@latest telemetry [on|off]   Show or change anonymous usage data

${bold('Options')}
  --project <name>    Angular project to use (default: the first application)
  --path <dir>        Where components go (default: <sourceRoot>/app/ui)
  --overwrite         add: replace an existing file that differs
  --force             update: replace files you have edited
  --dry-run           Show what would change, write nothing
  --yes               mcp, plugin: make the changes (without it they only show what they would do)
  --pro               mcp, plugin, add skill: the licensed Pro version, with your access key
  --cwd <dir>         Run in another directory

${bold('Pro components')}
  Set OCHRE_KEY to your access key, or save it in ~/.config/ochreui/key.
  Create a key at https://ochreui.dev/account.

${bold('Telemetry')}
  Anonymous usage data (command, component names, versions, OS). Off: ochreui telemetry off,
  OCHRE_TELEMETRY=0 or DO_NOT_TRACK=1. Always off in CI. https://ochreui.dev/docs/telemetry

Docs: https://ochreui.dev/docs/installation`;

function parseArgs(argv) {
  const flags = { project: undefined, path: undefined, overwrite: false, force: false, dryRun: false, yes: false, pro: false, cwd: process.cwd() };
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const value = () => {
      const v = argv[++i];
      if (!v || v.startsWith('--')) throw new CliError(`${a} needs a value.`);
      return v;
    };
    if (a === '--project') flags.project = value();
    else if (a === '--path') flags.path = value();
    else if (a === '--cwd') flags.cwd = resolve(value());
    else if (a === '--overwrite') flags.overwrite = true;
    else if (a === '--force') flags.force = true;
    else if (a === '--dry-run') flags.dryRun = true;
    else if (a === '--yes' || a === '-y') flags.yes = true;
    else if (a === '--pro') flags.pro = true;
    else if (a === '-h' || a === '--help') rest.unshift('help');
    else if (a.startsWith('--')) throw new CliError(`Unknown option ${a}. Run ochreui --help.`);
    else rest.push(a);
  }
  return { command: rest[0] ?? 'help', names: rest.slice(1), flags };
}

const normalize = (text) => text.replace(/\r\n/g, '\n');
const hash = (text) => createHash('sha256').update(normalize(text)).digest('hex').slice(0, 16);
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));
const writeJson = (file, data) => writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
const posix = (p) => p.split('\\').join('/');

function stripJsonComments(text) {
  let out = '';
  let inString = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      out += c;
      if (c === '\\') out += text[++i] ?? '';
      else if (c === '"') inString = false;
    } else if (c === '"') {
      inString = true;
      out += c;
    } else if (c === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i++;
      out += '\n';
    } else if (c === '/' && text[i + 1] === '*') {
      i = text.indexOf('*/', i + 2);
      if (i < 0) break;
      i++;
    } else out += c;
  }
  return out.replace(/,(\s*[}\]])/g, '$1');
}

function loadRegistry() {
  const index = readJson(join(REGISTRY, 'index.json'));
  const byName = new Map(index.items.map((item) => [item.name, item]));
  return { index, byName };
}

/** Edit distance between two names, so a typo like "progres-tracker" still finds its component. */
function distance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = row;
  }
  return prev[b.length];
}

/** The access key: OCHRE_KEY, else the key file. Never written to ochre.json, which gets committed. */
function accessKey() {
  const fromEnv = process.env.OCHRE_KEY?.trim();
  if (fromEnv) return fromEnv;
  return existsSync(KEY_FILE) ? readFileSync(KEY_FILE, 'utf8').trim() || null : null;
}

const SAFE_FILE = /^[a-z0-9][A-Za-z0-9/_.-]*$/;

/** Downloads a Pro item with its file contents. Null when the server has no such item. */
async function fetchPro(name, plan = 'pro') {
  const key = accessKey();
  if (!key) {
    const where = plan === 'complete' ? 'part of Ochre Complete' : 'an Ochre Pro item';
    throw new CliError(`${name} is ${where}. Get it at https://ochreui.dev/pricing, then create an access key at https://ochreui.dev/account and set OCHRE_KEY (or save it in ${KEY_FILE}).`);
  }
  let res;
  try {
    res = await fetch(`${API}/api/pro/registry/${encodeURIComponent(name)}`, { headers: { authorization: `Bearer ${key}`, accept: 'application/json' }, signal: AbortSignal.timeout(20_000) });
  } catch (e) {
    throw new CliError(`Could not reach ${API} to download ${name}: ${e.cause?.message ?? e.message}`);
  }
  const body = await res.json().catch(() => null);
  if (res.status === 401) throw new CliError(`Your access key was refused: ${body?.error?.message ?? 'check it on https://ochreui.dev/account.'}`);
  if (res.status === 403 && body?.error?.code === 'complete_required') throw new CliError(body.error.message);
  if (res.status === 403) throw new CliError(`${name} is ${plan === 'complete' ? 'part of Ochre Complete' : 'a Pro component'}, and the account behind your key has no active ${plan === 'complete' ? 'licence' : 'Pro licence'}. See https://ochreui.dev/pricing.`);
  if (res.status === 404) return null;
  if (!res.ok || !Array.isArray(body?.item?.files)) throw new CliError(`Downloading ${name} failed (HTTP ${res.status}). Try again later.`);
  for (const f of body.item.files) {
    if (typeof f.name !== 'string' || !SAFE_FILE.test(f.name) || f.name.includes('..') || isAbsolute(f.name) || typeof f.content !== 'string') {
      throw new CliError(`Downloading ${name} failed: the server sent an unexpected file.`);
    }
  }
  return { ...body.item, pro: true };
}

/** Puts the Pro items among `names` into the registry, downloaded with the key. Unknown names are tried too when a key is set. */
async function withPro(registry, names) {
  for (const name of names) {
    const local = registry.byName.get(name) ?? (name === PRO_SKILL ? { name, pro: true, plan: 'pro' } : undefined);
    if (local && !local.pro) continue;
    if (!local && !accessKey()) continue;
    const item = await fetchPro(name, local?.plan);
    if (item) registry.byName.set(name, item);
    else if (local) throw new CliError(`${local.title ?? name} is not available for download yet.`);
  }
}

/** A registry file's text: inline for downloaded Pro items, else from the bundled registry. */
const fileText = (file) => file.content ?? readFileSync(join(REGISTRY, file.name), 'utf8');

function findItem(registry, name) {
  const item = registry.byName.get(name);
  if (item) return item;
  const close = [...registry.byName.keys()].filter((n) => n.includes(name) || name.includes(n) || distance(n, name) <= 2);
  throw new CliError(`There is no component called "${name}".${close.length ? ` Did you mean ${close.join(', ')}?` : ''} Run ochreui list.`);
}

function findWorkspace(cwd) {
  let dir = cwd;
  while (true) {
    if (existsSync(join(dir, 'angular.json'))) return dir;
    const up = dirname(dir);
    if (up === dir) throw new CliError('No angular.json found here or above. Run this inside an Angular workspace.');
    dir = up;
  }
}

function pickProject(workspace, wanted) {
  const projects = workspace.projects ?? {};
  if (wanted) {
    if (!projects[wanted]) throw new CliError(`No project called "${wanted}" in angular.json. Found: ${Object.keys(projects).join(', ')}.`);
    return [wanted, projects[wanted]];
  }
  const app = Object.entries(projects).find(([, p]) => p.projectType === 'application');
  if (!app) throw new CliError('No application in angular.json. Pass --project <name>.');
  return app;
}

function checkAngular(root, item) {
  if (!item.angular) return;
  const pkgFile = join(root, 'package.json');
  if (!existsSync(pkgFile)) return;
  const pkg = readJson(pkgFile);
  const range = pkg.dependencies?.['@angular/core'] ?? pkg.devDependencies?.['@angular/core'];
  const major = Number(String(range ?? '').match(/\d+/)?.[0]);
  if (major && major < item.angular) {
    throw new CliError(`${item.title} needs Angular ${item.angular} or later; this app uses @angular/core ${range}.`);
  }
}

function missingPackages(root, items) {
  const pkgFile = join(root, 'package.json');
  if (!existsSync(pkgFile)) return [];
  const pkg = readJson(pkgFile);
  const has = (name) => !!(pkg.dependencies?.[name] ?? pkg.devDependencies?.[name] ?? pkg.peerDependencies?.[name]);
  const missing = new Map();
  for (const item of items) for (const name of item.needs ?? []) if (!has(name)) missing.set(name, [...(missing.get(name) ?? []), item.title ?? item.name]);
  return [...missing];
}

function registerStylesheet(root, angularJson, projectName, stylesheet, dryRun, writable) {
  const project = angularJson.projects[projectName];
  const changed = [];
  for (const targetName of ['build', 'test']) {
    const target = project.architect?.[targetName] ?? project.targets?.[targetName];
    if (!target) continue;
    const opts = (target.options ??= {});
    const styles = Array.isArray(opts.styles) ? opts.styles : [];
    const has = styles.some((s) => (typeof s === 'string' ? s : s?.input) === stylesheet);
    if (!has) {
      opts.styles = [stylesheet, ...styles];
      changed.push(targetName);
    }
  }
  if (changed.length && !writable) return { manual: true };
  if (changed.length && !dryRun) writeJson(join(root, 'angular.json'), angularJson);
  return { changed };
}

function context(flags) {
  const root = findWorkspace(flags.cwd);
  const raw = readFileSync(join(root, 'angular.json'), 'utf8');
  let angularJson;
  let writable = true;
  try {
    angularJson = JSON.parse(raw);
  } catch {
    writable = false;
    try {
      angularJson = JSON.parse(stripJsonComments(raw));
    } catch {
      throw new CliError('angular.json could not be read. Fix it, or follow the manual steps at https://ochreui.dev/docs/installation.');
    }
  }
  const configFile = join(root, CONFIG);
  const config = existsSync(configFile) ? readJson(configFile) : null;
  const [projectName, project] = pickProject(angularJson, flags.project ?? config?.project);
  const sourceRoot = project.sourceRoot ?? posix(join(project.root ?? '', 'src'));
  return { root, angularJson, writable, configFile, config, projectName, sourceRoot };
}

function freshConfig(ctx, flags) {
  return {
    project: ctx.projectName,
    paths: { components: posix(flags.path ?? `${ctx.sourceRoot}/app/ui`), styles: `${ctx.sourceRoot}/styles` },
    installed: {},
  };
}

function init(ctx, registry, flags, log = true) {
  const { root, angularJson } = ctx;
  const config = ctx.config ?? freshConfig(ctx, flags);
  if (flags.path) config.paths.components = posix(flags.path);

  const tokens = findItem(registry, 'tokens');
  writeItem(ctx, config, tokens, registry.index.version, { ...flags, overwrite: false, force: false, update: true });
  const stylesheet = `${config.paths.styles}/${tokens.files[0].name}`;
  const result = registerStylesheet(root, angularJson, config.project, stylesheet, flags.dryRun, ctx.writable);
  if (result.manual) {
    say(`${yellow('!')} angular.json has comments, so it was left as is. Add "${stylesheet}" as the first entry of "styles" in the build and test options.`, flags);
  } else if (result.changed.length) {
    say(`${green('✓')} Added ${stylesheet} to the ${result.changed.join(' and ')} styles in angular.json`, flags);
  }

  ctx.config = config;
  if (!flags.dryRun) writeJson(ctx.configFile, config);
  if (log && !ctx.wasConfigured) say(`${green('✓')} Wrote ${CONFIG}`, flags);
  return config;
}

const PRO_SKILL = 'skill-pro';
const SKILL_DIRS = { skill: '.claude/skills/ochre', [PRO_SKILL]: '.claude/skills/ochre-pro' };
const skillDir = (item) => SKILL_DIRS[item.name] ?? SKILL_DIRS.skill;

function itemTarget(config, item, file) {
  if (item.type === 'skill') return posix(join(skillDir(item), file.name.replace(/^skill(-pro)?\//, '')));
  return posix(join(item.type === 'styles' ? config.paths.styles : config.paths.components, file.name));
}

function writeItem(ctx, config, item, version, flags) {
  const record = { version, files: {} };
  const previous = config.installed[item.name];
  for (const file of item.files) {
    const target = itemTarget(config, item, file);
    const abs = join(ctx.root, target);
    const next = fileText(file);
    if (existsSync(abs)) {
      const current = readFileSync(abs, 'utf8');
      if (normalize(current) === normalize(next)) {
        record.files[target] = hash(next);
        say(`${dim('·')} ${target} is already up to date`, flags);
        continue;
      }
      const recorded = previous?.files?.[target];
      const edited = recorded !== hash(current);
      if (!flags.overwrite && !(flags.update && (!edited || flags.force))) {
        record.files[target] = recorded ?? 'edited';
        say(
          `${yellow('!')} ${target} already exists and differs${edited ? ' (you edited it)' : ''}. ` +
            `Kept your file. See the changes with ${bold(`ochreui diff ${item.name}`)}, or replace it with ${bold('--overwrite')}.`,
          flags,
        );
        continue;
      }
    }
    if (!flags.dryRun) {
      mkdirSync(dirname(abs), { recursive: true });
      writeFileSync(abs, next);
    }
    record.files[target] = hash(next);
    say(`${green('✓')} ${flags.dryRun ? 'Would write' : 'Wrote'} ${target}`, flags);
  }
  config.installed[item.name] = record;
}

function say(message, flags) {
  console.log(flags.dryRun ? `${dim('[dry run]')} ${message}` : message);
}

function resolveWithDeps(registry, names) {
  const order = [];
  const visit = (name) => {
    const item = findItem(registry, name);
    if (order.includes(item)) return;
    for (const dep of item.dependencies ?? []) visit(dep);
    order.push(item);
  };
  names.forEach(visit);
  return order;
}

async function add(names, flags) {
  if (!names.length) throw new CliError('Name at least one component, e.g. ochreui add progress-tracker. Run ochreui list to see them all.');
  if (flags.pro) {
    if (!names.includes('skill')) throw new CliError('--pro goes with add skill: npx ochreui@latest add skill --pro. Pro components need no flag, only OCHRE_KEY.');
    names = names.map((n) => (n === 'skill' ? PRO_SKILL : n));
  }
  const registry = loadRegistry();
  await withPro(registry, names);
  const items = resolveWithDeps(registry, names);
  const ctx = context(flags);
  ctx.wasConfigured = !!ctx.config;
  for (const item of items) checkAngular(ctx.root, item);
  const config = items.every((i) => i.type === 'skill') ? (ctx.config ?? freshConfig(ctx, flags)) : init(ctx, registry, flags);
  for (const item of items) if (item.name !== 'tokens') writeItem(ctx, config, item, registry.index.version, flags);
  if (!flags.dryRun) writeJson(ctx.configFile, config);

  for (const [name, users] of missingPackages(ctx.root, items)) {
    say(`${yellow('!')} ${users.join(', ')} ${users.length > 1 ? 'import' : 'imports'} ${name}, which this app doesn't list. Install it: ${bold(`npm install ${name}`)}`, flags);
  }

  for (const skill of items.filter((i) => i.type === 'skill')) {
    const dir = skillDir(skill);
    if (skill.name === PRO_SKILL) {
      console.log(`\n${bold('Ochre Pro skill')}: Claude Code picks up ${dir} on its own. It is licensed to your team: keep it in private repositories only.`);
      continue;
    }
    console.log(`\n${bold('Agent skill')}: Claude Code picks up ${dir} on its own. Commit the folder to share it with your team.`);
    console.log(dim(`  Other agents: paste ${dir}/INSTRUCTIONS.md into AGENTS.md or CLAUDE.md.`));
  }

  const components = items.filter((i) => i.exports?.length && (i.type === 'component' || names.includes(i.name)));
  if (components.length) {
    console.log('');
    for (const c of components) {
      const file = itemTarget(config, c, c.files[0]);
      const from = posix(relative(`${ctx.sourceRoot}/app`, file)).replace(/\.ts$/, '');
      console.log(`${bold(c.title)}: import { ${c.exports.join(', ')} } from '${from.startsWith('.') ? from : `./${from}`}';`);
      if (c.type === 'component') console.log(dim(`  Docs: https://ochreui.dev/components/${c.name}`));
    }
  }
}

function list() {
  const { index } = loadRegistry();
  const items = index.items.filter((i) => i.type !== 'styles');
  const width = Math.max(...items.map((i) => i.name.length));
  console.log(bold(`Ochre ${index.version}\n`));
  for (const i of items) console.log(`  ${i.name.padEnd(width)}  ${dim(i.description)}${i.pro ? yellow('  Pro') : ''}`);
  console.log(`\nAdd one with ${bold('npx ochreui@latest add <name>')}`);
}

function diffLines(a, b) {
  const x = a.split('\n');
  const y = b.split('\n');
  const n = x.length;
  const m = y.length;
  const lcs = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) lcs[i][j] = x[i] === y[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
  const ops = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (x[i] === y[j]) ops.push([' ', x[i++], j++]);
    else if (lcs[i + 1][j] >= lcs[i][j + 1]) ops.push(['-', x[i++]]);
    else ops.push(['+', y[j++]]);
  }
  while (i < n) ops.push(['-', x[i++]]);
  while (j < m) ops.push(['+', y[j++]]);
  return ops;
}

function printDiff(ops, context = 3) {
  const keep = new Set();
  ops.forEach(([op], k) => {
    if (op !== ' ') for (let d = -context; d <= context; d++) keep.add(k + d);
  });
  let gap = false;
  ops.forEach(([op, line], k) => {
    if (!keep.has(k)) {
      if (!gap) console.log(dim('  …'));
      gap = true;
      return;
    }
    gap = false;
    console.log(op === '+' ? green(`+ ${line}`) : op === '-' ? red(`- ${line}`) : dim(`  ${line}`));
  });
}

async function diff(names, flags) {
  if (names.length !== 1) throw new CliError('Name one component, e.g. ochreui diff progress-tracker.');
  const registry = loadRegistry();
  await withPro(registry, names);
  const item = findItem(registry, names[0]);
  const ctx = context(flags);
  if (!ctx.config?.installed?.[item.name]) throw new CliError(`${item.name} isn't installed here. Add it with ochreui add ${item.name}.`);
  for (const file of item.files) {
    const target = itemTarget(ctx.config, item, file);
    const abs = join(ctx.root, target);
    if (!existsSync(abs)) {
      console.log(`${yellow('!')} ${target} is missing. ochreui add ${item.name} puts it back.`);
      continue;
    }
    const mine = normalize(readFileSync(abs, 'utf8'));
    const theirs = normalize(fileText(file));
    if (mine === theirs) {
      console.log(`${green('✓')} ${target} matches Ochre ${registry.index.version}`);
      continue;
    }
    console.log(bold(`${target}: ${red('- your copy')}  ${green('+ Ochre ' + registry.index.version)}`));
    printDiff(diffLines(mine, theirs));
  }
}

async function update(names, flags) {
  const registry = loadRegistry();
  const ctx = context(flags);
  if (!ctx.config) throw new CliError('Nothing to update: no ochre.json here. Start with ochreui add <component>.');
  const installed = Object.keys(ctx.config.installed);
  const targets = names.length ? names : installed;
  const missing = targets.filter((n) => !installed.includes(n));
  if (missing.length) throw new CliError(`Not installed here: ${missing.join(', ')}.`);
  const ready = [];
  for (const name of targets) {
    try {
      await withPro(registry, [name]);
      ready.push(name);
    } catch (e) {
      // When updating everything, a Pro item that can't be downloaded is skipped, not fatal.
      if (names.length || !(e instanceof CliError)) throw e;
      say(`${yellow('!')} Skipped ${name}: ${e.message}`, flags);
    }
  }
  for (const name of ready) writeItem(ctx, ctx.config, findItem(registry, name), registry.index.version, { ...flags, update: true });
  if (!flags.dryRun) writeJson(ctx.configFile, ctx.config);
}


// ---- One-click AI install: `ochreui mcp` and `ochreui plugin`

/** An executable on PATH, or null. */
function which(cmd) {
  const exts = process.platform === 'win32' ? (process.env.PATHEXT ?? '.EXE;.CMD;.BAT').split(';') : [''];
  for (const dir of (process.env.PATH ?? '').split(delimiter)) {
    if (!dir) continue;
    for (const ext of exts) {
      const file = join(dir, cmd + ext);
      try {
        if (statSync(file).isFile()) return file;
      } catch {}
    }
  }
  return null;
}

/** Runs a command without a shell (no quoting, nothing in shell history); returns its status and output. */
function exec(bin, args) {
  const r = spawnSync(bin, args, { encoding: 'utf8', shell: process.platform === 'win32' && /\.(cmd|bat)$/i.test(bin) });
  return { ok: r.status === 0, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() };
}

const tilde = (file) => {
  const home = homedir();
  return file.startsWith(home + sep) ? `~${file.slice(home.length)}` : file;
};
const mask = (key) => `${key.slice(0, 9)}…`;
const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** The project root for project-level files: the Angular workspace above --cwd, else --cwd itself. */
function projectRoot(cwd) {
  try {
    return findWorkspace(cwd);
  } catch {
    return cwd;
  }
}

/** Refuses a key the Pro server won't take, before anything is written; a network error only warns. */
async function checkProKey(url, key) {
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'ochreui', version: '1' } } }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (e) {
    console.log(`${yellow('!')} Could not reach ${url} to check your key (${e.cause?.message ?? e.message}). Continuing.`);
    return;
  }
  if (res.status === 401) throw new CliError(`Your access key was refused by ${url}. Check it at https://ochreui.dev/account/keys.`);
  if (res.status === 403) throw new CliError('The account behind your key has no active Pro licence. See https://ochreui.dev/pricing, or run without --pro for the free server.');
}

/**
 * Editor config files that get an Ochre entry. User-level files hold the key itself (they live outside any
 * repository); project files, which get committed, reference OCHRE_KEY instead.
 */
function mcpTargets(root, url, name, key) {
  const home = homedir();
  const auth = (scope) => (key ? (scope === 'user' ? `Bearer ${key}` : 'Bearer ${env:OCHRE_KEY}') : null);
  const withAuth = (entry, scope) => (key ? { ...entry, headers: { Authorization: auth(scope) } } : entry);
  return [
    { tool: 'Cursor', scope: 'user', dir: join(home, '.cursor'), file: join(home, '.cursor', 'mcp.json'), list: 'mcpServers', entry: withAuth({ url }, 'user') },
    { tool: 'Cursor', scope: 'project', dir: join(root, '.cursor'), file: join(root, '.cursor', 'mcp.json'), list: 'mcpServers', entry: withAuth({ url }, 'project') },
    { tool: 'VS Code', scope: 'project', dir: join(root, '.vscode'), file: join(root, '.vscode', 'mcp.json'), list: 'servers', entry: withAuth({ type: 'http', url }, 'project') },
    { tool: 'Windsurf', scope: 'user', dir: join(home, '.codeium', 'windsurf'), file: join(home, '.codeium', 'windsurf', 'mcp_config.json'), list: 'mcpServers', entry: withAuth({ serverUrl: url }, 'user') },
  ].map((t) => ({ ...t, name, found: existsSync(t.dir) }));
}

/** What adding the entry to `t.file` would do: add, update, nothing, or by hand (comments or broken JSON). */
function planJson(t) {
  if (!existsSync(t.file)) return { action: 'add', data: { [t.list]: { [t.name]: t.entry } } };
  const raw = readFileSync(t.file, 'utf8');
  let data;
  try {
    data = raw.trim() ? JSON.parse(raw) : {};
  } catch {
    let readable = true;
    try {
      JSON.parse(stripJsonComments(raw));
    } catch {
      readable = false;
    }
    return { action: 'manual', why: readable ? 'it has comments, so it was left as is' : 'it is not valid JSON' };
  }
  if (typeof data !== 'object' || !data || Array.isArray(data)) return { action: 'manual', why: 'it is not a JSON object' };
  const servers = data[t.list] && typeof data[t.list] === 'object' ? data[t.list] : {};
  if (sameJson(servers[t.name], t.entry)) return { action: 'same' };
  const action = servers[t.name] ? 'update' : 'add';
  return { action, data: { ...data, [t.list]: { ...servers, [t.name]: t.entry } } };
}

const shown = (entry, key) => (key ? JSON.stringify(entry).replace(key, mask(key)) : JSON.stringify(entry));

async function mcp(flags) {
  const pro = flags.pro;
  const url = `${API}/mcp${pro ? '/pro' : ''}`;
  const name = pro ? 'ochre-pro' : 'ochre';
  const key = pro ? accessKey() : null;
  if (pro && !key) throw new CliError(`--pro needs your access key: set OCHRE_KEY (or save it in ${KEY_FILE}). Create one at https://ochreui.dev/account/keys.`);
  if (pro) await checkProKey(url, key);
  const apply = flags.yes && !flags.dryRun;
  const root = projectRoot(flags.cwd);
  console.log(bold(`${pro ? 'Ochre Pro' : 'Ochre'} MCP server: ${url}\n`));

  let changes = 0;
  const notes = new Set();
  for (const t of mcpTargets(root, url, name, key)) {
    const where = `${t.tool} (${t.scope === 'user' ? 'user' : 'this project'})`;
    const file = t.scope === 'user' ? tilde(t.file) : posix(relative(root, t.file)) || t.file;
    if (!t.found) {
      console.log(`${dim('·')} ${where}: not found ${dim(`(no ${tilde(t.dir)})`)}`);
      continue;
    }
    const plan = planJson(t);
    if (plan.action === 'same') {
      console.log(`${green('✓')} ${where}: ${file} already has "${name}"`);
      continue;
    }
    if (plan.action === 'manual') {
      console.log(`${yellow('!')} ${where}: ${file} ${plan.why}. Add this under "${t.list}":\n    "${name}": ${shown(t.entry, key)}`);
      continue;
    }
    changes++;
    if (apply) {
      mkdirSync(dirname(t.file), { recursive: true });
      writeFileSync(t.file, JSON.stringify(plan.data, null, 2) + '\n');
    }
    console.log(`${green('+')} ${where}: ${apply ? (plan.action === 'add' ? 'added' : 'updated') : `would ${plan.action}`} "${name}" in ${file}`);
    if (key && t.scope === 'user') notes.add(`${tilde(t.file)} holds your key: it is your own settings file, outside any repository.`);
    if (key && t.scope === 'project') notes.add(`${file} reads the key from OCHRE_KEY, never the key itself: start ${t.tool} from a shell where OCHRE_KEY is set.`);
  }

  // Claude Code: its own command, with the key read from OCHRE_KEY when it connects.
  const args = ['mcp', 'add', '--transport', 'http', name, url, ...(key ? ['--header', 'Authorization: Bearer ${OCHRE_KEY}'] : [])];
  const printed = `claude ${args.map((a) => (/[\s$]/.test(a) ? `'${a}'` : a)).join(' ')}`;
  const claude = which('claude');
  if (!claude) {
    console.log(`${dim('·')} Claude Code: not found. When it is installed, run:\n    ${printed}`);
  } else if (exec(claude, ['mcp', 'get', name]).ok) {
    console.log(`${green('✓')} Claude Code: "${name}" is already set up ${dim(`(claude mcp remove ${name} to start over)`)}`);
  } else if (!apply) {
    changes++;
    console.log(`${green('+')} Claude Code: would run ${printed}`);
  } else {
    changes++;
    const r = exec(claude, args);
    if (r.ok) console.log(`${green('✓')} Claude Code: added "${name}"`);
    else console.log(`${yellow('!')} Claude Code: the command failed${r.out ? `: ${r.out.split('\n')[0]}` : ''}. Run it yourself:\n    ${printed}`);
    if (key) notes.add('Claude Code reads the key from OCHRE_KEY when it starts: export it in your shell profile.');
  }

  // Cursor reads project rules from .cursor/rules: add Ochre's when the project uses Cursor.
  const rules = join(root, '.cursor', 'rules', 'ochre.mdc');
  if (existsSync(join(root, '.cursor')) && !existsSync(rules)) {
    changes++;
    if (!apply) console.log(`${green('+')} Cursor rules: would add .cursor/rules/ochre.mdc`);
    else {
      const text = await fetch(`${API}/rules/ochre.mdc`, { signal: AbortSignal.timeout(10_000) })
        .then((r) => (r.ok ? r.text() : null))
        .catch(() => null);
      if (text?.startsWith('---')) {
        mkdirSync(dirname(rules), { recursive: true });
        writeFileSync(rules, text);
        console.log(`${green('✓')} Cursor rules: added .cursor/rules/ochre.mdc`);
      } else console.log(`${yellow('!')} Cursor rules: could not download ${API}/rules/ochre.mdc. Save it into .cursor/rules/ yourself.`);
    }
  }

  for (const n of notes) console.log(dim(`  ${n}`));
  if (!changes) console.log(`\n${green('✓')} Nothing to change.`);
  else if (!apply) console.log(`\nNothing was changed. Run again with ${bold('--yes')} to apply.`);
  else console.log(`\nRestart your editors (or reload their MCP servers) to connect.${pro ? '' : ` Pro licence? ${bold('npx ochreui@latest mcp --pro')}`}`);
}

/** Claude Code plugin: the public `ochre` from GitHub, or the licensed `ochre-pro` written to a local marketplace. */
async function plugin(flags) {
  const apply = flags.yes && !flags.dryRun;
  const claude = which('claude');
  let source = 'ochreui/ochre';
  let id = 'ochre@ochre';
  if (flags.pro) {
    const item = await fetchPro('plugin-pro');
    if (!item) throw new CliError('The Ochre Pro plugin is not available for download yet.');
    const dir = join(CONFIG_DIR, 'claude-plugins', 'ochre-pro');
    for (const f of item.files) {
      const target = resolve(dir, f.name.replace(/^plugin-pro\//, ''));
      if (!target.startsWith(dir + sep)) throw new CliError('Downloading the plugin failed: the server sent an unexpected file.');
      if (apply) {
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, f.content);
      }
    }
    console.log(`${green(apply ? '✓' : '+')} ${apply ? 'Wrote' : 'Would write'} the Ochre Pro plugin (${item.files.length} files) to ${tilde(dir)}`);
    console.log(dim('  It reads your key from OCHRE_KEY when Claude Code connects; the key is in none of its files.'));
    source = dir;
    id = 'ochre-pro@ochre-pro';
  }
  const steps = [
    ['plugin', 'marketplace', 'add', source],
    ['plugin', 'install', id],
  ];
  const inSession = `/plugin marketplace add ${source}\n    /plugin install ${id}`;
  if (!claude) {
    console.log(`${dim('·')} Claude Code: not found. In a Claude Code session, run:\n    ${inSession}`);
  } else if (!apply) {
    for (const s of steps) console.log(`${green('+')} Claude Code: would run claude ${s.join(' ')}`);
  } else {
    for (const s of steps) {
      const r = exec(claude, s);
      console.log(r.ok ? `${green('✓')} claude ${s.join(' ')}` : `${yellow('!')} claude ${s.join(' ')}: ${r.out.split('\n')[0] || 'failed'}`);
    }
    console.log(dim('  In a running session, /reload-plugins picks it up.'));
  }
  if (!apply) console.log(`\nNothing was changed. Run again with ${bold('--yes')} to apply.`);
}

/** Why telemetry is off, or null when it is on. */
function telemetryOff() {
  const env = (k) => String(process.env[k] ?? '').trim().toLowerCase();
  if (['0', 'false', 'off', 'no'].includes(env('OCHRE_TELEMETRY'))) return 'OCHRE_TELEMETRY is set';
  if (env('DO_NOT_TRACK') && !['0', 'false'].includes(env('DO_NOT_TRACK'))) return 'DO_NOT_TRACK is set';
  if (env('CI') && !['0', 'false'].includes(env('CI'))) return 'this looks like CI';
  if (readTelemetryFile()?.enabled === false) return 'you turned it off';
  return null;
}

function readTelemetryFile() {
  try {
    return JSON.parse(readFileSync(TELEMETRY_FILE, 'utf8'));
  } catch {
    return null;
  }
}

function writeTelemetryFile(data) {
  mkdirSync(CONFIG_DIR, { recursive: true });
  writeFileSync(TELEMETRY_FILE, JSON.stringify(data, null, 2) + '\n');
}

/** The random install id, created (with a one-time notice) on the first run that sends anything. */
function installId() {
  const file = readTelemetryFile();
  if (file?.id) return file.id;
  const id = randomUUID();
  try {
    writeTelemetryFile({ enabled: true, id });
  } catch {
    return null;
  }
  console.error(dim('Ochre counts which components get added, anonymously, to know what to improve. No paths, no code, nothing about you. Opt out anytime: npx ochreui telemetry off'));
  return id;
}

/** Major version of @angular/core in the app at `cwd`, or undefined. */
function angularMajor(cwd) {
  try {
    const pkg = readJson(join(findWorkspace(cwd), 'package.json'));
    const major = Number(String(pkg.dependencies?.['@angular/core'] ?? pkg.devDependencies?.['@angular/core'] ?? '').match(/\d+/)?.[0]);
    return major > 0 && major < 100 ? major : undefined;
  } catch {
    return undefined;
  }
}

/** Sends one anonymous event. Never throws, never waits more than a second. */
function track(event, items, flags) {
  if (telemetryOff() || flags.dryRun) return Promise.resolve();
  const id = installId();
  if (!id) return Promise.resolve();
  let cli;
  try {
    cli = loadRegistry().index.version;
  } catch {
    return Promise.resolve();
  }
  const os = ['darwin', 'linux', 'win32'].includes(process.platform) ? process.platform : 'other';
  const body = { event, cli, angular: angularMajor(flags.cwd), os, id, items: items.filter((n) => /^[a-z0-9][a-z0-9-]{0,63}$/.test(n)).slice(0, 50) };
  return fetch(`${API}/api/telemetry`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(1000) })
    .then(() => undefined)
    .catch(() => undefined);
}

function telemetry([choice]) {
  if (choice === 'off' || choice === 'on') {
    const file = readTelemetryFile() ?? {};
    writeTelemetryFile({ ...file, enabled: choice === 'on', id: file.id ?? randomUUID() });
    console.log(choice === 'off' ? `${green('✓')} Telemetry is off. Nothing will be sent.` : `${green('✓')} Telemetry is on. Thanks: it shows which components to improve.`);
    return;
  }
  if (choice) throw new CliError(`Use ochreui telemetry on, off, or no argument to see the status.`);
  const off = telemetryOff();
  console.log(off ? `Telemetry is off (${off}).` : 'Telemetry is on.');
  console.log(dim('  Sent: the command, component names, the CLI and Angular major versions, the OS family and a random install id.'));
  console.log(dim('  Never sent: file paths, project names, code, environment variables. https://ochreui.dev/docs/telemetry'));
}

try {
  const { command, names, flags } = parseArgs(process.argv.slice(2));
  switch (command) {
    case 'add':
      await add(names, flags);
      await track('add', names, flags);
      break;
    case 'init': {
      const ctx = context(flags);
      ctx.wasConfigured = !!ctx.config;
      init(ctx, loadRegistry(), flags);
      await track('init', [], flags);
      break;
    }
    case 'list':
      list();
      break;
    case 'diff':
      await diff(names, flags);
      await track('diff', names, flags);
      break;
    case 'update':
      await update(names, flags);
      await track('update', names, flags);
      break;
    case 'mcp':
      await mcp(flags);
      await track('mcp', [], { ...flags, dryRun: !flags.yes || flags.dryRun });
      break;
    case 'plugin':
      await plugin(flags);
      await track('plugin', [], { ...flags, dryRun: !flags.yes || flags.dryRun });
      break;
    case 'telemetry':
      telemetry(names);
      break;
    case 'help':
      console.log(HELP);
      break;
    default:
      throw new CliError(`Unknown command "${command}". Run ochreui --help.`);
  }
} catch (e) {
  if (e instanceof CliError) {
    console.error(`${red('✗')} ${e.message}`);
    process.exit(1);
  }
  throw e;
}
