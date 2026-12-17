import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Store } from '../src/store.js';
import { chatSettingOf, expirationOf, groupSettingOf, settingNoticeOf, timerLabel } from '../src/whatsapp/ephemeral.js';
import { disappearingWarning, presentDisappearing } from '../src/service/disappearing.js';

const JANA_JID = '420777123456@s.whatsapp.net';
const GROUP = '1@g.us';
const WEEK = 604800;

const notice = (key, protocolMessage, ts = 100) => ({ key, message: { protocolMessage }, messageTimestamp: ts });

test('timerLabel names the WhatsApp timers', () => {
  assert.equal(timerLabel(86400), '24h');
  assert.equal(timerLabel(WEEK), '7d');
  assert.equal(timerLabel(7776000), '90d');
  assert.equal(timerLabel(7200), '2h');
  assert.equal(timerLabel(0), null);
});

test('settingNoticeOf reads 1:1, group, off, stub and sync notices', () => {
  assert.deepEqual(settingNoticeOf(notice({ remoteJid: JANA_JID, fromMe: true }, { type: 3, ephemeralExpiration: WEEK })), {
    chat: JANA_JID, at: 100000, source: 'notice', seconds: WEEK, by: 'me', changedAt: 100000,
  });
  const group = settingNoticeOf(notice({ remoteJid: GROUP, participant: '99@lid' }, { type: 'EPHEMERAL_SETTING', ephemeralExpiration: 86400 }));
  assert.equal(group.chat, GROUP);
  assert.equal(group.by, '99@lid');
  assert.equal(settingNoticeOf(notice({ remoteJid: JANA_JID }, { type: 3 })).seconds, 0);
  const stub = settingNoticeOf({ key: { remoteJid: GROUP, participant: JANA_JID }, messageStubType: 72, messageStubParameters: ['604800'], messageTimestamp: 5 });
  assert.equal(stub.seconds, WEEK);
  assert.equal(stub.by, JANA_JID);
  const sync = settingNoticeOf(notice({ remoteJid: JANA_JID }, { type: 4, ephemeralExpiration: 86400, ephemeralSettingTimestamp: 50 }));
  assert.equal(sync.by, null);
  assert.equal(sync.changedAt, 50000);
  assert.equal(settingNoticeOf({ key: { remoteJid: JANA_JID }, message: { conversation: 'hi' } }), null);
  assert.equal(settingNoticeOf(notice({ remoteJid: 'status@broadcast' }, { type: 3 })), null);
});

test('expirationOf reads the timer a message carries, also inside the ephemeral wrapper', () => {
  const plain = { key: { remoteJid: JANA_JID }, messageTimestamp: 7, message: { extendedTextMessage: { text: 'x', contextInfo: { expiration: WEEK } } } };
  assert.deepEqual(expirationOf(plain), { chat: JANA_JID, seconds: WEEK, by: null, changedAt: null, at: 7000, source: 'message' });
  const wrapped = { key: { remoteJid: GROUP }, messageTimestamp: 7, message: { ephemeralMessage: { message: { extendedTextMessage: { text: 'x', contextInfo: { expiration: 86400, ephemeralSettingTimestamp: 3 } } } } } };
  assert.equal(expirationOf(wrapped).seconds, 86400);
  assert.equal(expirationOf(wrapped).changedAt, 3000);
  // No expiration never proves "off".
  assert.equal(expirationOf({ key: { remoteJid: JANA_JID }, message: { extendedTextMessage: { text: 'x', contextInfo: {} } } }), null);
  assert.equal(expirationOf({ key: { remoteJid: JANA_JID }, message: { conversation: 'x' } }), null);
});

test('chat metadata counts only with a setting time; group metadata always', () => {
  assert.equal(chatSettingOf({ id: JANA_JID, ephemeralExpiration: WEEK }), null);
  assert.equal(chatSettingOf({ id: JANA_JID, ephemeralExpiration: WEEK, ephemeralSettingTimestamp: 9 }).changedAt, 9000);
  assert.deepEqual(groupSettingOf({ id: GROUP, ephemeralDuration: 86400 }, 42), { chat: GROUP, seconds: 86400, by: null, changedAt: null, at: 42, source: 'group' });
  assert.equal(groupSettingOf({ id: GROUP }, 42).seconds, 0);
});

test('store keeps the newest fact and reports only real changes', () => {
  const store = new Store(':memory:');
  const fact = (over) => ({ chat: JANA_JID, seconds: WEEK, by: null, changedAt: null, at: 10, source: 'message', ...over });
  assert.equal(store.recordEphemeral(fact()).seconds, WEEK); // unknown -> known
  assert.equal(store.recordEphemeral(fact({ at: 20, by: 'me', changedAt: 15, source: 'notice' })), null); // same timer
  assert.equal(store.ephemeral([JANA_JID]).by, 'me');
  assert.equal(store.recordEphemeral(fact({ at: 30, changedAt: null })), null);
  assert.equal(store.ephemeral([JANA_JID]).by, 'me', 'a later sighting keeps who changed it');
  assert.equal(store.recordEphemeral(fact({ seconds: 0, at: 5 })), null, 'older fact ignored');
  assert.equal(store.ephemeral([JANA_JID]).seconds, WEEK);
  assert.equal(store.recordEphemeral(fact({ seconds: 0, at: 40, source: 'notice' })).seconds, 0);
  store.recordEphemeral(fact({ chat: '99@lid', seconds: 86400, at: 50 }));
  assert.equal(store.ephemeral([JANA_JID, '99@lid']).seconds, 86400);
  assert.equal(store.ephemeral(['nobody@s.whatsapp.net']), null);
});

test('presentDisappearing says unknown until seen and warns only when on', () => {
  const unknown = presentDisappearing(null, () => null);
  assert.equal(unknown.state, 'unknown');
  assert.equal(disappearingWarning(unknown), undefined);
  const on = presentDisappearing({ seconds: WEEK, by: '99@lid', changedAt: 0, source: 'notice' }, () => '420777123456');
  assert.equal(on.state, 'on');
  assert.equal(on.timer, '7d');
  assert.equal(on.changedBy, '+420777123456');
  assert.match(disappearingWarning(on), /7d/);
  assert.equal(presentDisappearing({ seconds: 0, by: 'me', changedAt: 1000, source: 'notice' }, () => null).state, 'off');
});
