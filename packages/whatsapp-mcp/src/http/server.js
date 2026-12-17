// The HTTP API: the same tools as MCP, plus live events over SSE.
//   GET  /v1/status            connection state (no scope needed)
//   GET  /v1/tools             tool list with input schemas
//   POST /v1/tools/:name       JSON body = tool arguments
//   GET  /v1/events            SSE: message (in scope), disappearing (in scope), state, logged_out
// Every request needs "Authorization: Bearer <WA_TOKEN>"; scoped calls also
// send "X-WA-Scope: +420777123456,group:Family".
import { createServer } from 'node:http';
import { createHash, timingSafeEqual } from 'node:crypto';
import { WaError, badInput, notFound, unauthorized } from '../errors.js';
import { reportError } from '../report.js';

const MAX_BODY = 1024 * 1024;
const HEARTBEAT_MS = 25_000;

const digest = (s) => createHash('sha256').update(String(s)).digest();

export function tokenChecker(token) {
  if (!token) throw badInput('The HTTP API needs a token: set WA_TOKEN');
  const expected = digest(token);
  return (header) => {
    const given = /^Bearer (.+)$/.exec(header ?? '')?.[1];
    return !!given && timingSafeEqual(digest(given), expected);
  };
}

function sendJson(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new WaError('TOO_LARGE', 413, 'Request body is over 1 MB');
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString('utf8').trim();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw badInput('Request body is not valid JSON');
  }
}

function openEvents(req, res, service, scopeInput) {
  const scope = service.scopeFor(scopeInput); // throws before headers go out
  res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
  const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  send('state', { state: service.status().state });
  const unsubscribe = service.subscribe(scope, send);
  const beat = setInterval(() => res.write(': ping\n\n'), HEARTBEAT_MS);
  req.on('close', () => {
    clearInterval(beat);
    unsubscribe();
  });
}

export function createHttpApi({ backend, service, token }) {
  const authorized = tokenChecker(token);

  async function route(req, res) {
    if (!authorized(req.headers.authorization)) throw unauthorized();
    const url = new URL(req.url, 'http://localhost');
    const scope = req.headers['x-wa-scope'] || null;
    const path = url.pathname.replace(/\/+$/, '');
    if (req.method === 'GET' && path === '/v1/status') return sendJson(res, 200, await backend.callTool('whatsapp_status', {}, null));
    if (req.method === 'GET' && path === '/v1/tools') return sendJson(res, 200, await backend.listTools());
    if (req.method === 'GET' && path === '/v1/events') return openEvents(req, res, service, scope);
    const tool = /^\/v1\/tools\/([^/]+)$/.exec(path);
    if (req.method === 'POST' && tool) {
      const args = await readJson(req);
      return sendJson(res, 200, await backend.callTool(decodeURIComponent(tool[1]), args, scope));
    }
    throw notFound(`No route ${req.method} ${path}`);
  }

  return createServer((req, res) => {
    route(req, res).catch((err) => {
      const e = reportError(err, { method: req.method, url: req.url });
      if (res.headersSent) return res.end();
      sendJson(res, e.status, { error: e.toJSON() });
    });
  });
}
