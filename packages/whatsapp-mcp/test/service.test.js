import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeService, JANA, PETR, DENIED, FAMILY, WORK } from './fixture.js';

const SCOPE = `+${JANA},group:Family`;

test('scoped operations refuse without a declared scope', () => {
  const { service } = makeService();
  assert.throws(() => service.listChats(null), { code: 'BAD_INPUT' });
  assert.throws(() => service.getMessages(service.scopeFor(''), { chat: `+${JANA}` }), { code: 'BAD_INPUT' });
});

test('a scope that asks for more than the config allows is refused whole', () => {
  const { service } = makeService();
  assert.throws(() => service.scopeFor(`+${JANA},+15550001111`), { code: 'ACCESS_DENIED', details: { refused: ['+15550001111'] } });
  assert.throws(() => service.scopeFor(`+${DENIED}`), { code: 'ACCESS_DENIED' });
  assert.throws(() => service.scopeFor('group:Strangers'), { code: 'ACCESS_DENIED' });
  assert.throws(() => service.scopeFor('*'), { code: 'ACCESS_DENIED' });
  assert.deepEqual(service.scopeFor('+420*').describe(), { numbers: ['+420*'], groups: [] });
});

test('getMessages merges a person\'s phone and lid chats, oldest first', () => {
  const { service } = makeService();
  const result = service.getMessages(service.scopeFor(SCOPE), { chat: `+${JANA}` });
  const { disappearing, ...chat } = result.chat;
  assert.deepEqual(chat, { type: 'person', chat: `+${JANA}`, name: null });
  assert.equal(disappearing.state, 'unknown');
  assert.equal(result.warning, undefined);
  assert.deepEqual(result.messages.map((m) => m.text), ['hello from lid', 'hello back']);
  assert.equal(result.messages[0].sender, `+${JANA}`);
  assert.equal(result.messages[0].senderName, 'Jana');
  assert.deepEqual(service.getMessages(service.scopeFor(SCOPE), { chat: `+${JANA}`, after: 1500 }).messages.map((m) => m.id), ['a2']);
  assert.throws(() => service.getMessages(service.scopeFor(SCOPE), { chat: `+${JANA}`, before: 'soon' }), { code: 'BAD_INPUT' });
});

test('chats outside the session scope are refused, and refusal comes before existence', () => {
  const { service } = makeService();
  const scope = service.scopeFor(SCOPE);
  assert.throws(() => service.getMessages(scope, { chat: `+${PETR}` }), { code: 'ACCESS_DENIED' });
  assert.throws(() => service.getMessages(scope, { chat: 'group:Work' }), { code: 'ACCESS_DENIED' });
  assert.throws(() => service.getMessages(scope, { chat: 'group:Nobody' }), { code: 'ACCESS_DENIED' });
  assert.throws(() => service.getMessages(scope, { chat: '' }), { code: 'BAD_INPUT' });
  assert.equal(service.getMessages(scope, { chat: `group:${FAMILY}` }).messages[0].text, 'hello family');
});

test('listChats, listGroups and search only show what the scope covers', () => {
  const { service } = makeService();
  const scope = service.scopeFor(SCOPE);
  assert.deepEqual(service.listChats(scope).map((c) => [c.type, c.chat, c.name]), [
    ['group', FAMILY, 'Family'],
    ['person', `+${JANA}`, 'Jana'],
  ]);
  assert.deepEqual(service.listChats(scope, { limit: 1 }).length, 1);
  assert.deepEqual(service.listGroups(scope).map((g) => g.name), ['Family']);
  assert.deepEqual(service.searchMessages(scope, { query: 'hello' }).map((m) => m.id), ['f1', 'a2', 'a1']);
  assert.deepEqual(service.searchMessages(service.scopeFor('+420*'), { query: 'hello' }).map((m) => m.id), ['p1', 'a2', 'a1']);
  assert.throws(() => service.searchMessages(scope, { query: ' ' }), { code: 'BAD_INPUT' });
});

test('getGroup reads live metadata when connected and the store otherwise', async () => {
  const { service, client } = makeService();
  const scope = service.scopeFor(SCOPE);
  assert.deepEqual((await service.getGroup(scope, { group: 'Family' })).participants, [{ phone: `+${JANA}`, admin: 'admin' }]);
  client.state = 'closed';
  assert.deepEqual((await service.getGroup(scope, { group: FAMILY })).participants, [{ phone: `+${JANA}`, admin: null }]);
  await assert.rejects(service.getGroup(scope, { group: 'Work' }), { code: 'ACCESS_DENIED' });
});

test('checkNumbers refuses numbers outside the scope and reports the rest', async () => {
  const { service } = makeService();
  const scope = service.scopeFor('+420777*');
  assert.deepEqual(await service.checkNumbers(scope, { phones: [`+${JANA}`, PETR] }), [
    { phone: `+${JANA}`, onWhatsApp: true },
    { phone: `+${PETR}`, onWhatsApp: false },
  ]);
  await assert.rejects(service.checkNumbers(scope, { phones: ['+420111222333'] }), { code: 'ACCESS_DENIED' });
  await assert.rejects(service.checkNumbers(scope, { phones: [] }), { code: 'BAD_INPUT' });
});

test('requestOlderHistory pages back from the oldest stored message, at most 50', async () => {
  const { service, client } = makeService();
  const result = await service.requestOlderHistory(service.scopeFor(SCOPE), { chat: `+${JANA}`, count: 500 });
  assert.deepEqual(client.older, { chat: '99@lid', count: 50 });
  assert.equal(result.chat.chat, `+${JANA}`);
});

test('sendMessage sends in scope and quotes a reply', async () => {
  const { service, client } = makeService();
  const scope = service.scopeFor(SCOPE);
  const sent = await service.sendMessage(scope, { to: `+${JANA}`, text: 'hi', replyTo: 'a1' });
  assert.equal(sent.text, 'hi');
  assert.equal(client.sent[0].chat, `${JANA}@s.whatsapp.net`);
  assert.equal(client.sent[0].quoted.id, 'a1');
  await assert.rejects(service.sendMessage(scope, { to: `+${PETR}`, text: 'hi' }), { code: 'ACCESS_DENIED' });
  await assert.rejects(service.sendMessage(scope, { to: `+${JANA}`, text: 'hi', replyTo: 'p1' }), { code: 'NOT_FOUND' });
  await assert.rejects(service.sendMessage(scope, { to: `+${JANA}`, text: '  ' }), { code: 'BAD_INPUT' });
});

test('sendMessage is refused when sending is off or WhatsApp is not connected', async () => {
  const off = makeService({ send: { enabled: false } });
  await assert.rejects(off.service.sendMessage(off.service.scopeFor(SCOPE), { to: `+${JANA}`, text: 'hi' }), { code: 'SEND_DISABLED' });
  const { service, client } = makeService();
  client.state = 'connecting';
  await assert.rejects(service.sendMessage(service.scopeFor(SCOPE), { to: `+${JANA}`, text: 'hi' }), { code: 'NOT_LOGGED_IN' });
  assert.equal(client.sent.length, 0);
});

test('sendMessage respects the rate limit', async () => {
  let now = 0;
  const { service, client } = makeService({ send: { enabled: true, perMinute: 1, perHour: 10, minGapSeconds: 0 }, now: () => now });
  const scope = service.scopeFor(SCOPE);
  await service.sendMessage(scope, { to: `+${JANA}`, text: 'one' });
  await assert.rejects(service.sendMessage(scope, { to: `+${JANA}`, text: 'two' }), { code: 'RATE_LIMITED' });
  now = 61_000;
  await service.sendMessage(scope, { to: `+${JANA}`, text: 'three' });
  assert.deepEqual(client.sent.map((s) => s.text), ['one', 'three']);
});

test('composeLink builds a wa.me link for numbers in scope, even with sending off', () => {
  const { service } = makeService({ send: { enabled: false } });
  const scope = service.scopeFor(SCOPE);
  assert.deepEqual(service.composeLink(scope, { phone: `+${JANA}`, text: 'Hi & bye' }), {
    phone: `+${JANA}`,
    url: `https://wa.me/${JANA}?text=Hi%20%26%20bye`,
  });
  assert.throws(() => service.composeLink(scope, { phone: `+${PETR}` }), { code: 'ACCESS_DENIED' });
});

test('login returns a QR image; status and scope describe the session', async () => {
  const { service } = makeService();
  const login = await service.login(null, { method: 'qr' });
  assert.equal(login.qr, 'QR-TEXT');
  assert.match(login.qrImage, /^data:image\/png;base64,/);
  assert.equal(service.status().send.enabled, true);
  assert.deepEqual(service.scope(service.scopeFor(SCOPE)).scope, { numbers: [`+${JANA}`], groups: ['group:Family'] });
  assert.equal(service.scope(null).scope, null);
});

const WEEK = 604800;
const fact = (chat, seconds, over = {}) => ({ chat, seconds, by: null, changedAt: null, at: 10, source: 'notice', ...over });

test('a known timer shows on chats, groups and reads, with a warning when on', async () => {
  const { service, store } = makeService();
  const scope = service.scopeFor(SCOPE);
  store.recordEphemeral(fact('99@lid', WEEK, { by: '99@lid', changedAt: 10_000 }));
  store.recordEphemeral(fact(FAMILY, 0, { by: 'me' }));
  const byChat = Object.fromEntries(service.listChats(scope).map((c) => [c.chat, c.disappearing]));
  assert.deepEqual(byChat[`+${JANA}`], { state: 'on', seconds: WEEK, timer: '7d', changedBy: `+${JANA}`, changedAt: new Date(10_000).toISOString(), source: 'notice' });
  assert.equal(byChat[FAMILY].state, 'off');
  const read = service.getMessages(scope, { chat: `+${JANA}` });
  assert.equal(read.chat.disappearing.timer, '7d');
  assert.match(read.warning, /vanish 7d/);
  assert.equal(service.getMessages(scope, { chat: 'group:Family' }).warning, undefined);
  assert.equal((await service.getGroup(scope, { group: 'Family' })).disappearing.state, 'off');
  assert.equal(service.listGroups(scope)[0].disappearing.changedBy, 'me');
});

test('sendMessage sends with the chat timer and warns; unknown sends a normal message', async () => {
  const { service, client, store } = makeService();
  const scope = service.scopeFor(SCOPE);
  const plain = await service.sendMessage(scope, { to: 'group:Family', text: 'hi' });
  assert.equal(plain.disappearing.state, 'unknown');
  assert.equal(plain.warning, undefined);
  assert.equal(client.sent[0].options.expiresIn, null);
  store.recordEphemeral(fact(`${JANA}@s.whatsapp.net`, 86400));
  const sent = await service.sendMessage(scope, { to: `+${JANA}`, text: 'hi' });
  assert.equal(client.sent[1].options.expiresIn, 86400);
  assert.match(sent.warning, /24h/);
});

test('subscribe sends disappearing changes only for chats in scope', () => {
  const { service, client, store } = makeService();
  const events = [];
  service.subscribe(service.scopeFor(SCOPE), (event, data) => events.push([event, data.chat, data.disappearing?.state]));
  for (const row of [fact('99@lid', WEEK), fact(`${PETR}@s.whatsapp.net`, WEEK), fact(WORK, WEEK), fact(FAMILY, 0)]) {
    client.emit('ephemeral', store.recordEphemeral(row));
  }
  assert.deepEqual(events, [['disappearing', `+${JANA}`, 'on'], ['disappearing', FAMILY, 'off']]);
});

test('subscribe forwards only in-scope messages, plus state and logout, until unsubscribed', () => {
  const { service, client } = makeService();
  const events = [];
  const stop = service.subscribe(service.scopeFor(SCOPE), (event, data) => events.push([event, data.id ?? data.state ?? null]));
  client.emit('message', { id: 'x1', chat: '99@lid', from: '99@lid', fromMe: false, at: 1, text: 'in', type: 'text' });
  client.emit('message', { id: 'x2', chat: `${PETR}@s.whatsapp.net`, fromMe: false, at: 1, text: 'out', type: 'text' });
  client.emit('message', { id: 'x3', chat: '2@g.us', fromMe: false, at: 1, text: 'out', type: 'text' });
  client.emit('state', 'closed');
  client.emit('logged_out');
  stop();
  client.emit('message', { id: 'x4', chat: '99@lid', fromMe: false, at: 1, text: 'late', type: 'text' });
  assert.deepEqual(events, [['message', 'x1'], ['state', 'closed'], ['logged_out', null]]);
});
