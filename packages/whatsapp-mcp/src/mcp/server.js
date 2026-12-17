// MCP over stdio: newline-delimited JSON-RPC 2.0. Implements what tool
// servers need (initialize, ping, tools/list, tools/call). The session's
// scope is fixed when the server starts (--scope / WA_SCOPE).
import { createInterface } from 'node:readline';
import { reportError } from '../report.js';
import { logger } from '../log.js';

const log = logger('mcp');
const PROTOCOL = '2025-06-18';
const SERVER_INFO = { name: 'whatsapp-mcp-scoped', version: '0.1.0' };
const RPC = { parse: -32700, invalid: -32600, method: -32601, params: -32602 };

class RpcError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

// A tool result as MCP content. A login QR also goes out as an image block
// so clients can show it; the text keeps everything else.
export function toContent(result) {
  const qrImage = result?.qrImage;
  const body = typeof qrImage === 'string' ? { ...result, qrImage: undefined } : result;
  const content = [{ type: 'text', text: JSON.stringify(body ?? null, null, 2) }];
  const png = typeof qrImage === 'string' && qrImage.match(/^data:image\/png;base64,(.+)$/);
  if (png) content.push({ type: 'image', data: png[1], mimeType: 'image/png' });
  return content;
}

export function mcpHandler({ backend, scope }) {
  const methods = {
    initialize: (params) => ({
      protocolVersion: typeof params?.protocolVersion === 'string' ? params.protocolVersion : PROTOCOL,
      capabilities: { tools: {} },
      serverInfo: SERVER_INFO,
      instructions: `WhatsApp access limited to this session's scope: ${scope || '(none declared; set --scope)'}.`,
    }),
    ping: () => ({}),
    'tools/list': async () => ({ tools: await backend.listTools() }),
    'tools/call': async (params) => {
      if (!params || typeof params.name !== 'string') throw new RpcError(RPC.params, 'tools/call needs a tool name');
      try {
        return { content: toContent(await backend.callTool(params.name, params.arguments, scope)) };
      } catch (err) {
        const e = reportError(err, { tool: params.name });
        return { content: [{ type: 'text', text: JSON.stringify({ error: e.toJSON() }, null, 2) }], isError: true };
      }
    },
  };

  // One parsed message in, one reply out (or null for notifications).
  return async function handle(msg) {
    const isRequest = msg && msg.id !== undefined && msg.id !== null;
    try {
      if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') throw new RpcError(RPC.invalid, 'Not a JSON-RPC 2.0 request');
      const method = methods[msg.method];
      if (!isRequest) return null; // notifications (initialized, cancelled) need no answer
      if (!method) throw new RpcError(RPC.method, `Method not found: ${msg.method}`);
      return { jsonrpc: '2.0', id: msg.id, result: await method(msg.params) };
    } catch (err) {
      if (!(err instanceof RpcError)) reportError(err, { method: msg?.method });
      const code = err instanceof RpcError ? err.code : -32603;
      return { jsonrpc: '2.0', id: isRequest ? msg.id : null, error: { code, message: err.message } };
    }
  };
}

// Serves until input ends. Resolves when it does.
export function serveMcp({ input = process.stdin, output = process.stdout, backend, scope }) {
  const handle = mcpHandler({ backend, scope });
  const write = (reply) => reply && output.write(JSON.stringify(reply) + '\n');
  const lines = createInterface({ input, crlfDelay: Infinity });
  const pending = new Set();
  lines.on('line', (line) => {
    if (!line.trim()) return;
    let msg;
    try {
      msg = JSON.parse(line);
    } catch {
      return write({ jsonrpc: '2.0', id: null, error: { code: RPC.parse, message: 'Parse error' } });
    }
    const job = handle(msg).then(write);
    pending.add(job);
    job.finally(() => pending.delete(job));
  });
  log.info('MCP server ready on stdio', { scope: scope || null });
  return new Promise((resolve) => lines.on('close', () => Promise.allSettled([...pending]).then(resolve)));
}
