// get_example and get_recipe: complete, compiled Angular files from docs.json, each with its install command.

const fenced = (code) => {
  const tick = '`'.repeat(Math.max(3, ...[...code.matchAll(/`+/g)].map((m) => m[0].length + 1)));
  return `${tick}ts\n${code}\n${tick}`;
};
const isString = (v) => v === undefined || typeof v === 'string';
const key = (s) => s.trim().toLowerCase().replace(/[\s_]+/g, '-');

/** The main example of a component page (its "## Usage" block), or undefined. */
export const usageOf = (markdown) => markdown?.match(/## Usage\n\n```ts\n([\s\S]*?)\n```(?=\n\n## |\s*$)/)?.[1];

/** The last lines of every answer: what to install, dependencies included, and the check to run. */
function footer(docs, code) {
  const find = (slug) => docs.components.find((c) => c.slug === slug);
  const slugs = [...new Set([...code.matchAll(/from '\.\/ui\/([a-z0-9-]+)'/g)].map((m) => m[1]))];
  const deps = new Set();
  const visit = (slug) => {
    for (const d of find(slug)?.api?.dep ?? []) if (!deps.has(d)) deps.add(d), visit(d);
  };
  slugs.forEach(visit);
  const extra = [...deps].filter((d) => !slugs.includes(d));
  const keyed = slugs.some((s) => find(s)?.pro) ? 'OCHRE_KEY=<your access key> ' : '';
  return `The file goes in \`src/app/\`, next to the \`ui\` folder.
Install what it imports: \`${keyed}npx ochreui@latest add ${slugs.join(' ')}\`${extra.length ? ` (it also adds ${extra.join(', ')})` : ''}.
After adapting it, call check_usage on your version (with the installed slugs) and fix what it reports.
`;
}

const page = (docs, heading, code) => `# ${heading}\n\n${fenced(code)}\n\n${footer(docs, code)}`;

/**
 * One use case of a component as a complete file. Without a known use_case: the list of them, then the main one.
 * `markdown` is the component's page with its usage (the licensed page for a Pro component).
 */
export function getExample(docs, c, useCase, markdown = c.markdown) {
  if (!isString(useCase)) return { error: '"use_case" must be one of the ids get_example lists, e.g. "usage".' };
  const usage = usageOf(markdown);
  if (!usage) return { error: `${c.name} has no separate example. Call get_component with "${c.slug}" for its page and files.` };
  const all = [{ id: 'usage', title: 'The main example', code: usage }, ...(c.examples ?? [])];
  const asked = useCase?.trim() ? useCase : undefined;
  const hit = asked && all.find((e) => e.id === key(asked));
  if (hit) return { text: page(docs, `${c.name}: ${hit.title}`, hit.code) };
  const intro = asked ? `${c.name} has no use case "${asked.slice(0, 80)}". It has` : `${c.name} has`;
  return {
    text: `${intro} ${all.length} example${all.length === 1 ? '' : 's'}; pass an id as use_case to get that file.
${all.map((e) => `- ${e.id}: ${e.title}`).join('\n')}

${page(docs, `${c.name}: ${all[0].title}`, usage)}`,
  };
}

/** One whole screen as a complete file, or the list of recipes. */
export function getRecipe(docs, slug) {
  if (!isString(slug)) return { error: '"slug" must be a recipe slug from get_recipe without arguments.' };
  const recipes = docs.recipes ?? [];
  const list = recipes.map((r) => `- ${r.slug}: ${r.title} (Free). ${r.description} Uses ${r.components.join(', ')}.`).join('\n');
  if (!slug?.trim()) return { text: `${recipes.length} recipes: whole screens in one file, with sample data to replace by yours. Call get_recipe with a slug for the code.\n\n${list}\n` };
  const r = recipes.find((x) => x.slug === key(slug));
  if (!r) return { error: `Unknown recipe "${slug.slice(0, 80)}". Recipes:\n${list}` };
  return { text: `# ${r.title}\n\n${r.description} Uses ${r.components.join(', ')}.\n\n${fenced(r.code)}\n\n${footer(docs, r.code)}` };
}
