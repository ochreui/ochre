// Ochre MCP protocol core: JSON-RPC 2.0 message handling, no dependencies.
import { checkUsage } from './check.mjs';

const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];

const TOOLS = [
  {
    name: 'list_components',
    title: 'List components',
    description: 'List every Ochre Angular component with its slug, category, entry point and one-line description.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'search_components',
    title: 'Search components',
    description: 'Find Ochre components for a UI need, e.g. "rewind an agent run" or "date picker". Returns the best matches.',
    inputSchema: {
      type: 'object',
      properties: { query: { type: 'string', description: 'What the UI should do, in plain words.' } },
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
      properties: { slug: { type: 'string', description: 'Component slug from list_components, e.g. "progress-tracker".' } },
      required: ['slug'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_setup',
    title: 'Get setup',
    description: 'How to install Ochre in an Angular app, theme it, switch dark mode, and the rules for using it correctly.',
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

const line = (c) =>
  `- ${c.slug}: ${c.name}${c.pro ? ' (Pro)' : ''}. ${c.description} Add with \`npx ochreui@latest add ${c.slug}\`${c.pro ? ' (needs a Pro licence and OCHRE_KEY)' : ''}` +
  (c.entryPoint ? `, then import from '${c.entryPoint}'; selector <${c.selector}>.` : '.');

/** What a Pro page says on the free server: where the code is and how to get it. */
const proNote = (c) => `

## Get ${c.name}

${c.name} is an Ochre Pro component: this server gives its public docs and API, not its code.
- Buy a licence: ${SITE}/pricing
- Create an access key: ${SITE}/account/keys
- Add the file: \`OCHRE_KEY=<your key> npx ochreui@latest add ${c.slug}\`
- Or connect the Pro MCP server, which returns the full source: ${SITE}/mcp/pro with the header \`Authorization: Bearer <your key>\` (\`npx ochreui@latest mcp --pro\` sets it up).
`;
const text = (t, isError = false) => ({ content: [{ type: 'text', text: t }], ...(isError ? { isError: true } : {}) });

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
      if (!c) return text(`Unknown slug "${args.slug}". Known: ${docs.components.map((x) => x.slug).join(', ')}.`, true);
      if (!c.pro) return text(`${c.markdown}\n${CHECK_HINT}\n`);
      if (!opts.proPage) return text(`${c.markdown ?? `# ${c.name} (Pro)\n\n${c.description}\n`}${proNote(c)}\n${CHECK_HINT}\n`);
      const page = opts.proPage(c.slug);
      return page.error ? text(page.error, true) : text(`${page.text}\n${CHECK_HINT}\n`);
    }
    case 'get_setup':
      return text(`${docs.setup}\n\n${CHECK_HINT}\n`);
    case 'check_usage': {
      const r = checkUsage(docs, args, { pro: !!opts.proPage });
      return r.error ? text(r.error, true) : text(r.text);
    }
    default:
      return null;
  }
}

const CHECK_HINT = 'After writing code with Ochre components, call check_usage with the template or file (and the installed slugs) and fix what it reports.';

const INSTRUCTIONS =
  'Ochre is an Angular component library. Use search_components or list_components to find a component, then get_component for its API before writing code. get_setup explains installation, theming and the usage rules. After writing code, call check_usage on it and fix what it reports.';

/**
 * Handles one JSON-RPC message. Returns the response object, or null for notifications.
 * With `opts.proPage` (the licensed server), get_component returns a Pro item's page with its files.
 * @param {{version:string, setup:string, components:any[]}} docs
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
      return reply({ tools: opts.proPage ? TOOLS.map((t) => (t.name === 'get_component' ? { ...t, description: PRO_GET } : t)) : TOOLS });
    case 'tools/call': {
      const result = callTool(docs, msg.params?.name, msg.params?.arguments, opts);
      return result ? reply(result) : fail(-32602, `Unknown tool: ${msg.params?.name}`);
    }
    default:
      return fail(-32601, `Method not found: ${msg.method}`);
  }
}
