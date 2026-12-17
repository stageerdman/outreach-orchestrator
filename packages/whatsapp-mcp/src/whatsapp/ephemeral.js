// Reads the disappearing-messages setting out of what WhatsApp sends. Pure:
// no Baileys import. Every reader returns a "fact" or null:
//   {chat, seconds (0 = off), by ('me' | jid | null), changedAt (ms | null),
//    at (ms: when the fact was true), source ('notice'|'message'|'chat'|'group')}
// A message WITHOUT an expiration never proves the timer is off: clients
// may omit it, so only explicit facts move the state.
import { normalizeJid } from '../phone.js';
import { toMillis, unwrap } from './normalize.js';

const PROTOCOL = { EPHEMERAL_SETTING: 3, EPHEMERAL_SYNC_RESPONSE: 4 };
const STUB_CHANGE_EPHEMERAL_SETTING = 72;
const DAY = 86400;
const HOUR = 3600;

const isSkipped = (jid) => !jid || jid === 'status@broadcast';
const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj ?? {}, key) && obj[key] !== null && obj[key] !== undefined;
const num = (v) => Number(v?.toNumber ? v.toNumber() : v) || 0;
const protocolType = (t) => (typeof t === 'string' ? PROTOCOL[t] : t);

// 86400 -> '24h', 604800 -> '7d', 7776000 -> '90d'; null when off.
export function timerLabel(seconds) {
  if (!seconds) return null;
  if (seconds === DAY) return '24h';
  if (seconds % DAY === 0) return `${seconds / DAY}d`;
  if (seconds % HOUR === 0) return `${seconds / HOUR}h`;
  return `${seconds}s`;
}

function authorOf(key) {
  return key.fromMe ? 'me' : normalizeJid(key.participant || key.remoteJid);
}

// "X turned on/off disappearing messages", live or from history.
export function settingNoticeOf(raw) {
  const key = raw?.key;
  if (!key || isSkipped(key.remoteJid)) return null;
  const at = toMillis(raw.messageTimestamp);
  const base = { chat: normalizeJid(key.remoteJid), at, source: 'notice' };
  const proto = unwrap(raw.message)?.protocolMessage;
  const type = protocolType(proto?.type);
  if (type === PROTOCOL.EPHEMERAL_SETTING) {
    return { ...base, seconds: num(proto.ephemeralExpiration), by: authorOf(key), changedAt: at };
  }
  if (type === PROTOCOL.EPHEMERAL_SYNC_RESPONSE) {
    const ts = num(proto.ephemeralSettingTimestamp);
    return { ...base, seconds: num(proto.ephemeralExpiration), by: null, changedAt: ts ? ts * 1000 : null };
  }
  if (raw.messageStubType === STUB_CHANGE_EPHEMERAL_SETTING) {
    return { ...base, seconds: num(raw.messageStubParameters?.[0]), by: authorOf(key), changedAt: at };
  }
  return null;
}

// A normal message whose contextInfo carries the chat's timer.
export function expirationOf(raw) {
  const key = raw?.key;
  if (!key || isSkipped(key.remoteJid)) return null;
  const content = unwrap(raw.message);
  const info = Object.values(content || {}).find((v) => v?.contextInfo)?.contextInfo;
  const seconds = num(info?.expiration);
  const settingTs = has(info, 'ephemeralSettingTimestamp') ? num(info.ephemeralSettingTimestamp) : 0;
  if (!seconds && !settingTs) return null;
  return {
    chat: normalizeJid(key.remoteJid),
    seconds,
    by: null,
    changedAt: settingTs ? settingTs * 1000 : null,
    at: toMillis(raw.messageTimestamp),
    source: 'message',
  };
}

// Baileys chat objects (history sync, chats.upsert/update). Only trusted when
// they say when the setting changed; without that time a stale value could
// overwrite a newer one, and the message it came from is read anyway.
export function chatSettingOf(chat) {
  if (!chat?.id || isSkipped(chat.id) || !has(chat, 'ephemeralSettingTimestamp')) return null;
  const ts = num(chat.ephemeralSettingTimestamp) * 1000;
  if (!ts) return null;
  return { chat: normalizeJid(chat.id), seconds: num(chat.ephemeralExpiration), by: null, changedAt: ts, at: ts, source: 'chat' };
}

// Group metadata fetched from the server is the current truth.
export function groupSettingOf(meta, now) {
  if (!meta?.id) return null;
  return { chat: meta.id, seconds: num(meta.ephemeralDuration), by: null, changedAt: null, at: now, source: 'group' };
}
