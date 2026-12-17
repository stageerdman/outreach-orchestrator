import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Store } from '../src/store.js';
import { normalizeMessage, lidPairsOf, normalizeGroup } from '../src/whatsapp/normalize.js';

const PN = '420777123456';
const msg = (chat, id, at, text, extra = {}) => ({ id, chat, from: chat, fromMe: false, at, text, type: 'text', ...extra });

test('store: phone lookup merges the phone chat and its lid chats, chronological, with cursors', () => {
  const s = new Store(':memory:');
  s.addLid('99@lid', PN);
  s.upsertMessages([
    msg(`${PN}@s.whatsapp.net`, 'a', 1000, 'hello'),
    msg('99@lid', 'b', 2000, 'from lid'),
    msg('5@lid', 'c', 1500, 'someone else'),
    msg('99@lid', 'd', 3000, 'latest'),
  ]);
  const jids = s.chatJidsForPhone(PN);
  assert.deepEqual(s.messages(jids).map((m) => m.id), ['a', 'b', 'd']);
  assert.deepEqual(s.messages(jids, { limit: 2 }).map((m) => m.id), ['b', 'd']);
  assert.deepEqual(s.messages(jids, { before: 3000 }).map((m) => m.id), ['a', 'b']);
  assert.deepEqual(s.messages(jids, { after: 1000 }).map((m) => m.id), ['b', 'd']);
  assert.equal(s.phoneForJid('99@lid'), PN);
  assert.equal(s.oldestMessage(jids).id, 'a');
});

test('store: search is scoped to given chats and treats % and _ literally', () => {
  const s = new Store(':memory:');
  s.upsertMessages([msg('1@lid', 'a', 1, '50% off'), msg('1@lid', 'b', 2, '50 off'), msg('2@lid', 'c', 3, '50% off')]);
  assert.deepEqual(s.search('50%', ['1@lid']).map((m) => m.id), ['a']);
  assert.deepEqual(s.search('OFF', ['1@lid']).map((m) => m.id), ['b', 'a']);
});

test('store: groups by jid and by name, chats list with phone and contact name', () => {
  const s = new Store(':memory:');
  s.upsertGroups([{ jid: '1@g.us', name: 'Family', participants: [{ jid: `${PN}@s.whatsapp.net`, phone: PN }] }]);
  assert.equal(s.findGroup({ name: 'family' }).jid, '1@g.us');
  assert.equal(s.findGroup({ jid: '1@g.us' }).participants[0].phone, PN);
  assert.equal(s.findGroup({ name: 'nope' }), null);
  s.addLid('99@lid', PN);
  s.upsertContacts([{ jid: '99@lid', name: 'Jana' }]);
  s.upsertMessages([msg('99@lid', 'x', 5, 'hi')]);
  const chats = s.listChats();
  assert.deepEqual(chats[0], { jid: '99@lid', name: 'Jana', isGroup: false, phone: PN, lastAt: 5 });
  assert.equal(chats[1].isGroup, true);
});

test('normalize: text, captions, wrappers, and skipped messages', () => {
  const key = { remoteJid: `${PN}@s.whatsapp.net`, id: 'X', fromMe: false };
  assert.deepEqual(normalizeMessage({ key, message: { conversation: 'hi' }, messageTimestamp: 10 }), {
    id: 'X', chat: `${PN}@s.whatsapp.net`, from: `${PN}@s.whatsapp.net`, fromMe: false, at: 10000, text: 'hi', type: 'text',
  });
  const wrapped = { key, message: { ephemeralMessage: { message: { imageMessage: { caption: 'pic' } } } }, messageTimestamp: { toNumber: () => 2 } };
  assert.deepEqual([normalizeMessage(wrapped).type, normalizeMessage(wrapped).text, normalizeMessage(wrapped).at], ['image', 'pic', 2000]);
  assert.equal(normalizeMessage({ key, message: { reactionMessage: { text: '👍' } } }), null);
  assert.equal(normalizeMessage({ key, message: { protocolMessage: {} } }), null);
  assert.equal(normalizeMessage({ key: { ...key, remoteJid: 'status@broadcast' }, message: { conversation: 'x' } }), null);
  const group = normalizeMessage({ key: { remoteJid: '1@g.us', id: 'G', participant: '7:3@lid' }, message: { conversation: 'yo' } });
  assert.equal(group.from, '7@lid');
});

test('normalize: lid pairs from alt jids, and group participants', () => {
  const pairs = lidPairsOf({ key: { remoteJid: '99@lid', remoteJidAlt: `${PN}@s.whatsapp.net`, participant: `1@s.whatsapp.net`, participantAlt: '2@lid' } });
  assert.deepEqual(pairs, [{ lid: '99@lid', pn: PN }, { lid: '2@lid', pn: '1' }]);
  const g = normalizeGroup({ id: '1@g.us', subject: 'Team', participants: [{ id: '9@lid', phoneNumber: `${PN}@s.whatsapp.net`, admin: 'admin' }] });
  assert.deepEqual(g, { jid: '1@g.us', name: 'Team', participants: [{ jid: '9@lid', phone: PN, admin: 'admin' }] });
});
