import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { localBackend } from '../src/backend.js';
import { createHttpApi, tokenChecker } from '../src/http/server.js';
import { remoteBackend } from '../src/remote.js';
import { makeService, JANA, PETR } from './fixture.js';

process.env.WA_LOG_LEVEL = 'silent';
const TOKEN = 'test-token';
const SCOPE = `+${JANA},group:Family`;
let server;
let base;
let fake;

before(async () => {
  fake = makeService();
  server = createHttpApi({ backend: localBackend(fake.service), service: fake.service, token: TOKEN });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => {
  server.closeAllConnections();
  server.close();
});

function request(path, { method = 'GET', token = TOKEN, scope, body } = {}) {
  const headers = {};
  if (token) headers.authorization = `Bearer ${token}`;
  if (scope) headers['x-wa-scope'] = scope;
  return fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
}

test('the API refuses to start without a token and refuses requests with a wrong one', async () => {
  assert.throws(() => tokenChecker(''), { code: 'BAD_INPUT' });
  assert.equal((await request('/v1/status', { token: null })).status, 401);
  const res = await request('/v1/status', { token: 'wrong' });
  assert.equal(res.status, 401);
  assert.equal((await res.json()).error.code, 'UNAUTHORIZED');
});

test('status and tool list need no scope', async () => {
  assert.equal((await (await request('/v1/status')).json()).state, 'open');
  const tools = await (await request('/v1/tools')).json();
  assert.ok(tools.some((t) => t.name === 'whatsapp_send_message'));
});

test('tool calls use the X-WA-Scope header and map errors to HTTP statuses', async () => {
  const ok = await request('/v1/tools/whatsapp_get_messages', { method: 'POST', scope: SCOPE, body: { chat: `+${JANA}` } });
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).messages.length, 2);
  const denied = await request('/v1/tools/whatsapp_get_messages', { method: 'POST', scope: SCOPE, body: { chat: `+${PETR}` } });
  assert.equal(denied.status, 403);
  assert.equal((await denied.json()).error.code, 'ACCESS_DENIED');
  assert.equal((await request('/v1/tools/whatsapp_list_chats', { method: 'POST', body: {} })).status, 400);
  assert.equal((await request('/v1/nothing')).status, 404);
  const broken = await fetch(`${base}/v1/tools/whatsapp_list_chats`, { method: 'POST', headers: { authorization: `Bearer ${TOKEN}`, 'x-wa-scope': SCOPE }, body: '{' });
  assert.equal(broken.status, 400);
});

test('SSE sends the state first, then in-scope messages only', async () => {
  const controller = new AbortController();
  const res = await fetch(`${base}/v1/events`, { headers: { authorization: `Bearer ${TOKEN}`, 'x-wa-scope': SCOPE }, signal: controller.signal });
  assert.equal(res.headers.get('content-type'), 'text/event-stream');
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  const readUntil = async (needle) => {
    while (!text.includes(needle)) text += decoder.decode((await reader.read()).value);
  };
  await readUntil('event: state');
  fake.client.emit('message', { id: 'out', chat: `${PETR}@s.whatsapp.net`, fromMe: false, at: 1, text: 'no', type: 'text' });
  fake.client.emit('message', { id: 'in', chat: '99@lid', from: '99@lid', fromMe: false, at: 1, text: 'yes', type: 'text' });
  await readUntil('"id":"in"');
  const timer = (chat) => fake.store.recordEphemeral({ chat, seconds: 86400, by: null, changedAt: null, at: 1, source: 'notice' });
  fake.client.emit('ephemeral', timer(`${PETR}@s.whatsapp.net`));
  fake.client.emit('ephemeral', timer('99@lid'));
  await readUntil('event: disappearing');
  await readUntil('"timer":"24h"');
  controller.abort();
  assert.ok(text.startsWith('event: state\ndata: {"state":"open"}'));
  assert.ok(!text.includes('"id":"out"'));
  assert.ok(!text.includes(PETR));
});

test('SSE with a scope beyond the config is refused before streaming', async () => {
  const res = await request('/v1/events', { scope: '+15550001111' });
  assert.equal(res.status, 403);
});

test('remoteBackend talks to the API and rebuilds its errors', async () => {
  const remote = remoteBackend({ apiUrl: `${base}/`, token: TOKEN });
  assert.ok((await remote.listTools()).length > 5);
  const chats = await remote.callTool('whatsapp_list_chats', {}, SCOPE);
  assert.deepEqual(chats.map((c) => c.chat), ['1@g.us', `+${JANA}`]);
  await assert.rejects(remote.callTool('whatsapp_get_messages', { chat: `+${PETR}` }, SCOPE), { code: 'ACCESS_DENIED', status: 403 });
  await assert.rejects(remoteBackend({ apiUrl: base, token: 'wrong' }).listTools(), { code: 'UNAUTHORIZED' });
  await assert.rejects(remoteBackend({ apiUrl: 'http://127.0.0.1:1', token: TOKEN }).listTools(), { code: 'WHATSAPP_ERROR' });
});
