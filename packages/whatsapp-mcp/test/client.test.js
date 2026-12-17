import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdtempSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../src/store.js';
import { WhatsAppClient } from '../src/whatsapp/client.js';

const PN = '420777123456';

function fakeSocket() {
  const sock = {
    ev: new EventEmitter(),
    user: { id: `${PN}:5@s.whatsapp.net` },
    sent: [],
    ended: false,
    end() { this.ended = true; },
    async logout() { this.loggedOut = true; },
    async requestPairingCode(phone) { this.pairedPhone = phone; return 'ABCD1234'; },
    async onWhatsApp(...jids) { return jids.filter((j) => j.startsWith(PN)).map((jid) => ({ jid, exists: true })); },
    async sendMessage(jid, content, options) {
      this.sent.push({ jid, content, options });
      return { key: { remoteJid: jid, id: `S${this.sent.length}`, fromMe: true }, message: { conversation: content.text }, messageTimestamp: 50 };
    },
    async groupFetchAllParticipating() { return { '1@g.us': { id: '1@g.us', subject: 'Family', participants: [] } }; },
    async groupMetadata(id) { return { id, subject: 'Family', participants: [] }; },
    async fetchMessageHistory(...args) { this.history = args; return 'req'; },
  };
  sock.update = (u) => sock.ev.emit('connection.update', u);
  return sock;
}

function setup({ session = false } = {}) {
  const dataDir = mkdtempSync(join(tmpdir(), 'wa-client-'));
  if (session) {
    mkdirSync(join(dataDir, 'auth'));
    writeFileSync(join(dataDir, 'auth', 'creds.json'), JSON.stringify({ me: { id: `${PN}@s.whatsapp.net` }, account: {} }));
  }
  const sockets = [];
  const timers = { pending: [], set(fn, ms) { const t = { fn, ms }; this.pending.push(t); return t; }, clear(t) { this.pending = this.pending.filter((x) => x !== t); } };
  const store = new Store(':memory:');
  const client = new WhatsAppClient({
    dataDir, store, timers,
    makeSocket: async () => { const s = fakeSocket(); sockets.push(s); return s; },
  });
  return { client, store, sockets, timers, dataDir };
}

test('start without a saved session stays logged out and opens no socket', async () => {
  const { client, sockets } = setup();
  await client.start();
  assert.equal(client.state, 'logged_out');
  assert.equal(sockets.length, 0);
});

test('login by QR resolves with the first QR, then status turns open', async () => {
  const { client, sockets } = setup();
  const login = client.login({ method: 'qr' });
  await new Promise(setImmediate);
  sockets[0].update({ qr: 'QR1' });
  assert.deepEqual(await login, { method: 'qr', qr: 'QR1' });
  assert.equal(client.status().qr, 'QR1');
  sockets[0].update({ connection: 'open' });
  assert.deepEqual(client.status(), { state: 'open', phone: PN, qr: null, sync: null });
  assert.deepEqual(await client.login(), { state: 'open', phone: PN });
});

test('login by pairing code asks WhatsApp for a code for that phone', async () => {
  const { client, sockets } = setup();
  const login = client.login({ method: 'code', phone: '+420 777 123 456' });
  await new Promise(setImmediate);
  sockets[0].update({ qr: 'QR1' });
  assert.deepEqual(await login, { method: 'code', code: 'ABCD1234' });
  assert.equal(sockets[0].pairedPhone, PN);
});

test('reconnects with backoff, restarts at once on 515, forgets the session on 401', async () => {
  const { client, sockets, timers, dataDir } = setup({ session: true });
  await client.start();
  sockets[0].update({ connection: 'open' });
  sockets[0].update({ connection: 'close', lastDisconnect: { error: { output: { statusCode: 408 } } } });
  assert.equal(client.state, 'connecting');
  assert.equal(timers.pending[0].ms, 1000);
  await timers.pending.shift().fn();
  sockets[1].update({ connection: 'close', lastDisconnect: { error: { output: { statusCode: 515 } } } });
  assert.equal(timers.pending[0].ms, 0);
  await timers.pending.shift().fn();
  let loggedOut = false;
  client.on('logged_out', () => { loggedOut = true; });
  sockets[2].update({ connection: 'close', lastDisconnect: { error: { output: { statusCode: 401 } } } });
  assert.equal(client.state, 'logged_out');
  assert.ok(loggedOut);
  assert.equal(existsSync(join(dataDir, 'auth')), false);
});

test('connection replaced (440) closes without reconnecting', async () => {
  const { client, sockets, timers } = setup({ session: true });
  await client.start();
  sockets[0].update({ connection: 'close', lastDisconnect: { error: { output: { statusCode: 440 } } } });
  assert.equal(client.state, 'closed');
  assert.equal(timers.pending.length, 0);
});

test('synced history, live messages and groups land in the store', async () => {
  const { client, store, sockets } = setup({ session: true });
  await client.start();
  const live = [];
  client.on('message', (m) => live.push(m.id));
  const s = sockets[0];
  s.ev.emit('messaging-history.set', {
    chats: [{ id: '99@lid', name: 'Jana', conversationTimestamp: 3 }],
    contacts: [], lidPnMappings: [{ lid: '99@lid', pn: `${PN}@s.whatsapp.net` }],
    messages: [{ key: { remoteJid: '99@lid', id: 'h1' }, message: { conversation: 'old' }, messageTimestamp: 1 }],
    progress: 40, isLatest: false,
  });
  s.ev.emit('messages.upsert', { type: 'notify', messages: [{ key: { remoteJid: '99@lid', id: 'n1' }, message: { conversation: 'new' }, messageTimestamp: 2 }] });
  assert.deepEqual(store.messages(store.chatJidsForPhone(PN)).map((m) => m.text), ['old', 'new']);
  assert.deepEqual(live, ['n1']);
  assert.deepEqual(client.status().sync, { progress: 40, isLatest: false });
  s.update({ connection: 'open' });
  await new Promise(setImmediate);
  assert.equal(store.findGroup({ name: 'family' }).jid, '1@g.us');
});

test('disappearing-messages facts from notices, chats and groups land in the store and emit ephemeral', async () => {
  const { client, store, sockets } = setup({ session: true });
  await client.start();
  const events = [];
  client.on('ephemeral', (row) => events.push([row.chat, row.seconds, row.source]));
  const s = sockets[0];
  const jid = `${PN}@s.whatsapp.net`;
  s.ev.emit('messages.upsert', { type: 'notify', messages: [{ key: { remoteJid: jid, fromMe: true, id: 'e1' }, message: { protocolMessage: { type: 3, ephemeralExpiration: 604800 } }, messageTimestamp: 10 }] });
  assert.equal(store.ephemeral([jid]).by, 'me');
  s.ev.emit('chats.update', [{ id: jid, ephemeralExpiration: 0, ephemeralSettingTimestamp: 20 }]);
  assert.equal(store.ephemeral([jid]).seconds, 0);
  s.groupFetchAllParticipating = async () => ({ '1@g.us': { id: '1@g.us', subject: 'Family', participants: [], ephemeralDuration: 86400 } });
  s.update({ connection: 'open' });
  await new Promise(setImmediate);
  assert.deepEqual(events, [[jid, 604800, 'notice'], [jid, 0, 'chat'], ['1@g.us', 86400, 'group']]);
});

test('sendText with expiresIn asks Baileys for a disappearing message', async () => {
  const { client, sockets } = setup({ session: true });
  await client.start();
  sockets[0].update({ connection: 'open' });
  await client.sendText(`${PN}@s.whatsapp.net`, 'hi', undefined, { expiresIn: 86400 });
  await client.sendText(`${PN}@s.whatsapp.net`, 'hi');
  assert.equal(sockets[0].sent[0].options.ephemeralExpiration, 86400);
  assert.equal(sockets[0].sent[1].options?.ephemeralExpiration, undefined);
});

test('operations need an open connection, then send, check numbers and page history', async () => {
  const { client, store, sockets } = setup({ session: true });
  await client.start();
  await assert.rejects(client.sendText('x@s.whatsapp.net', 'hi'), { code: 'NOT_LOGGED_IN' });
  sockets[0].update({ connection: 'open' });
  const sent = await client.sendText(`${PN}@s.whatsapp.net`, 'hi');
  assert.equal(sent.fromMe, true);
  assert.equal(store.messages([`${PN}@s.whatsapp.net`])[0].text, 'hi');
  assert.deepEqual(await client.onWhatsApp([PN, '111111111']), [
    { phone: PN, exists: true, jid: `${PN}@s.whatsapp.net` },
    { phone: '111111111', exists: false, jid: null },
  ]);
  const older = await client.fetchOlder(`${PN}@s.whatsapp.net`, 50);
  assert.equal(older.requested, 50);
  assert.deepEqual(sockets[0].history, [50, { remoteJid: `${PN}@s.whatsapp.net`, id: 'S1', fromMe: true }, 50]);
  await client.logout();
  assert.equal(sockets[0].loggedOut, true);
  assert.equal(client.state, 'logged_out');
});
