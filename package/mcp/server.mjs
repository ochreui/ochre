#!/usr/bin/env node
// Ochre MCP server over stdio. Docs come from the installed package version.
// Start command for any MCP client: npx -y -p ochreui ochre-mcp
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { handleMessage } from './core.mjs';

const docs = JSON.parse(readFileSync(new URL('./docs.json', import.meta.url), 'utf8'));
const send = (m) => process.stdout.write(JSON.stringify(m) + '\n');

createInterface({ input: process.stdin }).on('line', (raw) => {
  if (!raw.trim()) return;
  let msg;
  try {
    msg = JSON.parse(raw);
  } catch {
    return send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
  }
  for (const m of Array.isArray(msg) ? msg : [msg]) {
    const res = handleMessage(docs, m);
    if (res) send(res);
  }
});
