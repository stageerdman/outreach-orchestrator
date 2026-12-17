// A backend that forwards tool calls to a running `wa-mcp api`. Lets many
// MCP sessions share one WhatsApp connection (only one process may hold it).
import { WaError, upstream } from './errors.js';

export function remoteBackend({ apiUrl, token, fetch = globalThis.fetch }) {
  const base = apiUrl.replace(/\/+$/, '');

  async function request(method, path, { body, scope } = {}) {
    const headers = { authorization: `Bearer ${token ?? ''}` };
    if (scope) headers['x-wa-scope'] = [].concat(scope).join(',');
    if (body !== undefined) headers['content-type'] = 'application/json';
    let res;
    try {
      res = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    } catch (err) {
      throw upstream(`Cannot reach the WhatsApp API at ${base}: ${err.message}`, err);
    }
    const data = await res.json().catch(() => null);
    if (res.ok) return data;
    const e = data?.error;
    if (e?.code) throw new WaError(e.code, res.status, e.message, e.details);
    throw upstream(`The WhatsApp API at ${base} answered ${res.status}`);
  }

  return {
    listTools: () => request('GET', '/v1/tools'),
    callTool: (name, args, scopeInput) =>
      request('POST', `/v1/tools/${encodeURIComponent(name)}`, { body: args ?? {}, scope: scopeInput }),
  };
}
