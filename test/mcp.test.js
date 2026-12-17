import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import { localBackend } from '../src/backend.js';
import { mcpHandler, serveMcp, toContent } from '../src/mcp/server.js';
import { makeService, JANA, PETR } from './fixture.js';

process.env.WA_LOG_LEVEL = 'silent';
const SCOPE = `+${JANA},group:Family`;

function handler(scope = SCOPE) {
  return mcpHandler({ backend: localBackend(makeService().service), scope });
}

const call = (handle, name, args) => handle({ jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name, arguments: args } });
const body = (reply) => JSON.parse(reply.result.content[0].text);

test('initialize and tools/list describe the server and every tool', async () => {
  const handle = handler();
  const init = await handle({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26' } });
  assert.equal(init.result.protocolVersion, '2025-03-26');
  assert.deepEqual(init.result.capabilities, { tools: {} });
  const list = await handle({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  assert.ok(list.result.tools.some((t) => t.name === 'whatsapp_get_messages' && t.inputSchema.required.includes('chat')));
  assert.ok(list.result.tools.every((t) => !('run' in t)));
});

test('tools/call returns results in scope and tool errors as isError', async () => {
  const handle = handler();
  const ok = await call(handle, 'whatsapp_get_messages', { chat: `+${JANA}` });
  assert.equal(ok.result.isError, undefined);
  assert.equal(body(ok).messages.length, 2);
  const denied = await call(handle, 'whatsapp_get_messages', { chat: `+${PETR}` });
  assert.equal(denied.result.isError, true);
  assert.equal(body(denied).error.code, 'ACCESS_DENIED');
  const bad = await call(handle, 'whatsapp_get_messages', { chat: `+${JANA}`, extra: 1 });
  assert.equal(body(bad).error.code, 'BAD_INPUT');
  const unknown = await call(handle, 'whatsapp_nope', {});
  assert.equal(body(unknown).error.code, 'NOT_FOUND');
});

test('a session without a scope can check status but not read', async () => {
  const handle = handler('');
  assert.equal(body(await call(handle, 'whatsapp_status', {})).state, 'open');
  assert.equal(body(await call(handle, 'whatsapp_list_chats', {})).error.code, 'BAD_INPUT');
});

test('protocol errors: unknown method, bad request, notifications get no reply', async () => {
  const handle = handler();
  assert.equal((await handle({ jsonrpc: '2.0', id: 3, method: 'resources/list' })).error.code, -32601);
  assert.equal((await handle({ id: 4, method: 'ping' })).error.code, -32600);
  assert.equal((await handle({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: {} })).error.code, -32602);
  assert.equal(await handle({ jsonrpc: '2.0', method: 'notifications/initialized' }), null);
});

test('toContent turns a login QR into an image block', () => {
  const content = toContent({ method: 'qr', qr: 'Q', qrImage: 'data:image/png;base64,AAAA' });
  assert.deepEqual(content[1], { type: 'image', data: 'AAAA', mimeType: 'image/png' });
  assert.equal(JSON.parse(content[0].text).qrImage, undefined);
});

test('serveMcp answers line by line on stdio and resolves when input ends', async () => {
  const input = new PassThrough();
  const output = new PassThrough();
  const done = serveMcp({ input, output, backend: localBackend(makeService().service), scope: SCOPE });
  input.write('{"jsonrpc":"2.0","id":1,"method":"ping"}\n');
  input.write('not json\n');
  input.end('{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"whatsapp_list_groups","arguments":{}}}\n');
  await done;
  const replies = output.read().toString().trim().split('\n').map((l) => JSON.parse(l));
  const byId = new Map(replies.map((r) => [r.id, r]));
  assert.deepEqual(byId.get(1).result, {});
  assert.equal(byId.get(null).error.code, -32700);
  assert.equal(JSON.parse(byId.get(2).result.content[0].text)[0].name, 'Family');
});
