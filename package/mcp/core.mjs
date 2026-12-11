// Ochre MCP protocol core: JSON-RPC 2.0 message handling, no dependencies.
import { checkUsage } from './check.mjs';
import { getExample, getRecipe } from './examples.mjs';

const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];

const TOOLS = [
  {
    name: 'list_components',
    title: 'List components',
    description: 'List every Ochre Angular component with its slug, install command, import path, selector and one-line description, as a Markdown list. Use this to browse the whole library; for a specific need, use search_components. Then call get_component before writing code.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'search_components',
    title: 'Search components',
    description: 'Find Ochre components for a UI need, e.g. "rewind an agent run" or "date picker". Use this first when you know what the UI should do but not the component\'s name; to browse everything, use list_components. Matches words in names, descriptions and keywords, and returns up to 8 components, best first, as a Markdown list with slug, description, install command, import path and selector. Then call get_component before writing code.',
    inputSchema: {
      type: 'object',
      properties: { query: { type: 'string', description: 'What the UI should do, in a few plain English words, e.g. "date picker". Each word also matches longer words that start with it.' } },
      required: ['query'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_component',
    title: 'Get component',
    description:
      'Full docs of one component: import line, selector, a complete usage example, inputs, outputs, data types, templates, CSS variables, keyboard and accessibility. Read this before using a component. Pro components return their public docs and how to get the code.',
    inputSchema: {
      type: 'object',
      properties: { slug: { type: 'string', description: 'Component slug from search_components or list_components, e.g. "progress-tracker".' } },
      required: ['slug'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_example',
    title: 'Get example',
    description:
      'A complete Angular file for one use case of a component, e.g. "confirm" for dialog, ready to adapt, with its install command. Without use_case: the list of the component\'s examples and the main one. Pro components return how to get their code.',
    inputSchema: {
      type: 'object',
      properties: {
        slug: { type: 'string', description: 'Component slug from search_components or list_components, e.g. "dialog".' },
        use_case: { type: 'string', description: 'Example id from the list this tool returns. Omit to see the list.' },
      },
      required: ['slug'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_recipe',
    title: 'Get recipe',
    description:
      'A whole working screen in one Angular file, built from several Ochre components: an AI chat page, an agent run monitor, an approval inbox, a settings page, a filtered list, a notifications page. Look here before writing a screen. Without slug: the list of recipes.',
    inputSchema: {
      type: 'object',
      properties: { slug: { type: 'string', description: 'Recipe slug from the list, e.g. "ai-chat". Omit to see the list.' } },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_setup',
    title: 'Get setup',
    description: 'How to install Ochre in an Angular app, theme it, switch dark mode, and the rules for using it correctly. Call this once, before adding the first component to an app; for a single component\'s API, use get_component. Takes no input and returns one short Markdown guide with the install commands, requirements and theming attributes.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'check_usage',
    title: 'Check usage',
    description:
      'Check Angular code you just wrote with Ochre components before handing it over: unknown ui-* elements, unknown inputs and outputs, values outside a string union, package imports instead of ./ui/<slug>, components missing from imports: [...], components not installed yet (with the add command), Pro components, and icon-only buttons with no name. Static analysis only. Returns one line per finding, "line N: <problem>. Fix: <fix>".',
    inputSchema: {
      type: 'object',
      properties: {
        code: { type: 'string', description: 'An Angular template, or a whole component .ts file.' },
        installed: { type: 'array', items: { type: 'string' }, description: 'Slugs already added to the app (see ochre.json), e.g. ["button", "dialog"]. Omit to skip the install check.' },
      },
      required: ['code'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
];

const PRO_GET =
  'Full docs of one component or Pro item: import line, selector, a complete usage example, inputs, outputs, data types, templates, CSS variables, keyboard and accessibility. Pro items include their complete source files. Read this before using a component.';

const PRO_DESCRIPTIONS = {
  get_component: PRO_GET,
  get_example: TOOLS.find((t) => t.name === 'get_example').description.replace(/Pro components return .*$/, 'Pro components return their main example.'),
};

/** The tool list, with the recipe slugs taken from the docs so they can't go stale. */
const toolsFor = (docs, pro) =>
  TOOLS.map((t) => {
    const description = (pro && PRO_DESCRIPTIONS[t.name]) || t.description;
    const slugs = t.name === 'get_recipe' ? (docs.recipes ?? []).map((r) => r.slug) : [];
    if (!slugs.length) return { ...t, description };
    const slug = { type: 'string', description: `One of: ${slugs.join(', ')}. Omit to see the list with descriptions.` };
    return { ...t, description, inputSchema: { ...t.inputSchema, properties: { slug } } };
  });

const words = (s) => s.toLowerCase().match(/[a-z0-9]+/g) ?? [];

function search(docs, query) {
  const q = words(query);
  return docs.components
    .map((c) => {
      const name = words(`${c.name} ${c.slug}`);
      const body = words(`${c.description} ${c.keywords ?? ''}`);
      let score = 0;
      for (const w of q) {
        if (name.some((n) => n.startsWith(w))) score += 5;
        score += body.filter((b) => b.startsWith(w)).length;
      }
      return { c, score };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map((r) => r.c);
}

const SITE = 'https://ochreui.dev';

/** Complete items (blocks, screens…) need a Complete or Team licence. */
const licence = (c) => (c.plan === 'complete' ? 'Complete' : 'Pro');

const line = (c) =>
  `- ${c.slug}: ${c.name}${c.pro ? ' (Pro)' : ''}. ${c.description} Add with \`npx ochreui@latest add ${c.slug}\`${c.pro ? ` (needs a ${licence(c)} licence and OCHRE_KEY)` : ''}` +
  (c.entryPoint ? `, then import from '${c.entryPoint}'; selector <${c.selector}>.` : '.');

/** What a Pro page says on the free server: where the code is and how to get it. */
const proNote = (c) => `

## Get ${c.name}

${c.name} is ${c.plan === 'complete' ? 'part of Ochre Complete' : 'an Ochre Pro component'}: this server gives its public docs and API, not its code.
- Buy a licence${c.plan === 'complete' ? ' (Complete or Team)' : ''}: ${SITE}/pricing
- Create an access key: ${SITE}/account/keys
- Add the file: \`OCHRE_KEY=<your key> npx ochreui@latest add ${c.slug}\`
- Or connect the Pro MCP server, which returns the full source: ${SITE}/mcp/pro with the header \`Authorization: Bearer <your key>\` (\`npx ochreui@latest mcp --pro\` sets it up).
`;
/** A Pro component's example on the free server: where its public docs are, and how to get the code. */
const proPointer = (c) => `# ${c.name} (Pro)

${c.description}

Its public docs and API: call get_component with "${c.slug}", or read ${SITE}/components/${c.slug}.md.${proNote(c)}`;

const text = (t, isError = false) => ({ content: [{ type: 'text', text: t }], ...(isError ? { isError: true } : {}) });

const answer = (r) => (r.error ? text(r.error, true) : text(r.text));
const unknownSlug = (docs, slug) => text(`Unknown slug "${slug}". Known: ${docs.components.map((x) => x.slug).join(', ')}.`, true);

function callTool(docs, name, args = {}, opts = {}) {
  switch (name) {
    case 'list_components':
      return text(`Ochre ${docs.version}: ${docs.components.length} component(s).\n\n${docs.components.map(line).join('\n')}\n\nCall get_component with a slug for full docs.`);
    case 'search_components': {
      if (typeof args.query !== 'string' || !args.query.trim()) return text('Pass a non-empty "query".', true);
      const hits = search(docs, args.query);
      return text(
        hits.length
          ? `${hits.map(line).join('\n')}\n\nCall get_component with a slug for full docs.`
          : `No component matches "${args.query}". Call list_components to see everything.`,
      );
    }
    case 'get_component': {
      const c = docs.components.find((x) => x.slug === args.slug);
      if (!c) return unknownSlug(docs, args.slug);
      if (!c.pro) return text(`${c.markdown}\n${CHECK_HINT}\n`);
      if (!opts.proPage) return text(`${c.markdown ?? `# ${c.name} (Pro)\n\n${c.description}\n`}${proNote(c)}\n${CHECK_HINT}\n`);
      const page = opts.proPage(c.slug);
      return page.error ? text(page.error, true) : text(`${page.text}\n${CHECK_HINT}\n`);
    }
    case 'get_example': {
      const c = docs.components.find((x) => x.slug === args.slug);
      if (!c) return unknownSlug(docs, args.slug);
      if (!c.pro) return answer(getExample(docs, c, args.use_case));
      if (!opts.proPage) return text(proPointer(c));
      const page = opts.proPage(c.slug);
      return page.error ? text(page.error, true) : answer(getExample(docs, c, args.use_case, page.text));
    }
    case 'get_recipe':
      return answer(getRecipe(docs, args.slug));
    case 'get_setup':
      return text(`${docs.setup}\n\n${CHECK_HINT}\n`);
    case 'check_usage': {
      return answer(checkUsage(docs, args, { pro: !!opts.proPage }));
    }
    default:
      return null;
  }
}

const CHECK_HINT = 'After writing code with Ochre components, call check_usage with the template or file (and the installed slugs) and fix what it reports.';

const INSTRUCTIONS =
  'Ochre is an Angular component library. Before writing a whole screen, call get_recipe to look for one to start from. Use search_components or list_components to find a component, then get_component for its API before writing code, and get_example for a complete file of one use case. get_setup explains installation, theming and the usage rules. After writing code, call check_usage on it and fix what it reports.';

/**
 * Handles one JSON-RPC message. Returns the response object, or null for notifications.
 * With `opts.proPage` (the licensed server), get_component returns a Pro item's page with its files, and get_example its usage.
 * @param {{version:string, setup:string, components:any[], recipes?:any[]}} docs
 * @param {{name?: string, title?: string, instructions?: string, proPage?: (slug: string) => {text?: string, error?: string}}} [opts]
 */
export function handleMessage(docs, msg, opts = {}) {
  const reply = (result) => ({ jsonrpc: '2.0', id: msg.id, result });
  const fail = (code, message) => ({ jsonrpc: '2.0', id: msg?.id ?? null, error: { code, message } });

  if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return fail(-32600, 'Invalid request');
  const isNotification = msg.id === undefined || msg.id === null;
  if (isNotification) return null;

  switch (msg.method) {
    case 'initialize': {
      const asked = msg.params?.protocolVersion;
      return reply({
        protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: opts.name ?? 'ochre', title: opts.title ?? 'Ochre', version: docs.version },
        instructions: opts.instructions ?? INSTRUCTIONS,
      });
    }
    case 'ping':
      return reply({});
    case 'tools/list':
      return reply({ tools: toolsFor(docs, !!opts.proPage) });
    case 'tools/call': {
      const result = callTool(docs, msg.params?.name, msg.params?.arguments, opts);
      return result ? reply(result) : fail(-32602, `Unknown tool: ${msg.params?.name}`);
    }
    default:
      return fail(-32601, `Method not found: ${msg.method}`);
  }
}
