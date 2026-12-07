// Ochre MCP protocol core: JSON-RPC 2.0 message handling, no dependencies.

const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];

const TOOLS = [
  {
    name: 'list_components',
    description: 'List every Ochre Angular component with its slug, category, entry point and one-line description.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'search_components',
    description: 'Find Ochre components for a UI need, e.g. "rewind an agent run" or "date picker". Returns the best matches.',
    inputSchema: {
      type: 'object',
      properties: { query: { type: 'string', description: 'What the UI should do, in plain words.' } },
      required: ['query'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'get_component',
    description:
      'Full docs of one component: import line, selector, a complete usage example, inputs, outputs, data types, templates, CSS variables, keyboard and accessibility. Read this before using a component.',
    inputSchema: {
      type: 'object',
      properties: { slug: { type: 'string', description: 'Component slug from list_components, e.g. "progress-tracker".' } },
      required: ['slug'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'get_setup',
    description: 'How to install Ochre in an Angular app, theme it, switch dark mode, and the rules for using it correctly.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
];

const words = (s) => s.toLowerCase().match(/[a-z0-9]+/g) ?? [];

function search(docs, query) {
  const q = words(query);
  return docs.components
    .map((c) => {
      const name = words(`${c.name} ${c.slug}`);
      const body = words(`${c.description} ${c.keywords}`);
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

const line = (c) => `- ${c.slug}: ${c.name}${c.pro ? ' (Pro)' : ''}. ${c.description} Add with \`npx ochreui@latest add ${c.slug}\`, then import from '${c.entryPoint}'; selector <${c.selector}>.`;
const text = (t, isError = false) => ({ content: [{ type: 'text', text: t }], ...(isError ? { isError: true } : {}) });

function callTool(docs, name, args = {}) {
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
      return text(c.markdown);
    }
    case 'get_setup':
      return text(docs.setup);
    default:
      return null;
  }
}

/**
 * Handles one JSON-RPC message. Returns the response object, or null for notifications.
 * @param {{version:string, setup:string, components:any[]}} docs
 */
export function handleMessage(docs, msg) {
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
        serverInfo: { name: 'ochre', title: 'Ochre', version: docs.version },
        instructions:
          'Ochre is an Angular component library. Use search_components or list_components to find a component, then get_component for its API before writing code. get_setup explains installation, theming and the usage rules.',
      });
    }
    case 'ping':
      return reply({});
    case 'tools/list':
      return reply({ tools: TOOLS });
    case 'tools/call': {
      const result = callTool(docs, msg.params?.name, msg.params?.arguments);
      return result ? reply(result) : fail(-32602, `Unknown tool: ${msg.params?.name}`);
    }
    default:
      return fail(-32601, `Method not found: ${msg.method}`);
  }
}
