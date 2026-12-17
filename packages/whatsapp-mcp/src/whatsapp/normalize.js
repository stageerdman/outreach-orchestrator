// Turns Baileys' raw WAMessage objects into the flat shape the store and
// the tools use. Pure: no Baileys import, so it is cheap to test.
import { isLidJid, isPhoneJid, jidUser, normalizeJid } from '../phone.js';

const WRAPPERS = ['ephemeralMessage', 'viewOnceMessage', 'viewOnceMessageV2', 'viewOnceMessageV2Extension', 'documentWithCaptionMessage', 'editedMessage'];
const SKIPPED = new Set(['protocolMessage', 'reactionMessage', 'senderKeyDistributionMessage', 'messageContextInfo']);

const MEDIA = {
  imageMessage: 'image',
  videoMessage: 'video',
  audioMessage: 'audio',
  documentMessage: 'document',
  stickerMessage: 'sticker',
  contactMessage: 'contact',
  locationMessage: 'location',
  pollCreationMessage: 'poll',
};

export function unwrap(content) {
  let inner = content;
  for (let depth = 0; inner && depth < 5; depth++) {
    const key = WRAPPERS.find((k) => inner[k]?.message);
    if (!key) break;
    inner = inner[key].message;
  }
  return inner;
}

function textAndType(content) {
  if (content.conversation) return { text: content.conversation, type: 'text' };
  if (content.extendedTextMessage?.text) return { text: content.extendedTextMessage.text, type: 'text' };
  const key = Object.keys(MEDIA).find((k) => content[k]);
  if (!key) return null;
  const m = content[key];
  const text = m.caption || m.fileName || m.displayName || m.name || null;
  return { text, type: MEDIA[key] };
}

export const toMillis = (ts) => Number(ts?.toNumber ? ts.toNumber() : ts || 0) * 1000;

// -> {id, chat, from, fromMe, at, text, type} or null when nothing to keep.
export function normalizeMessage(raw) {
  const key = raw?.key;
  if (!key?.remoteJid || !key.id || key.remoteJid === 'status@broadcast') return null;
  const content = unwrap(raw.message);
  if (!content || Object.keys(content).every((k) => SKIPPED.has(k))) return null;
  const body = textAndType(content);
  if (!body) return null;
  const chat = normalizeJid(key.remoteJid);
  return {
    id: key.id,
    chat,
    from: key.fromMe ? null : normalizeJid(key.participant || key.remoteJid),
    fromMe: !!key.fromMe,
    at: toMillis(raw.messageTimestamp),
    ...body,
  };
}

// A jid and its "alt" twin reveal which lid belongs to which phone number.
// -> {lid: "...@lid", pn: digits} | null, whichever order the two come in.
export function lidPair(a, b) {
  if (isLidJid(a) && isPhoneJid(b)) return { lid: normalizeJid(a), pn: jidUser(b) };
  if (isPhoneJid(a) && isLidJid(b)) return { lid: normalizeJid(b), pn: jidUser(a) };
  return null;
}

export function lidPairsOf(raw) {
  const key = raw?.key || {};
  return [lidPair(key.remoteJid, key.remoteJidAlt), lidPair(key.participant, key.participantAlt)].filter(Boolean);
}

// Baileys group metadata -> {jid, name, participants: [{jid, phone, admin}]}
export function normalizeGroup(meta) {
  return {
    jid: meta.id,
    name: meta.subject || null,
    participants: (meta.participants || []).map((p) => ({
      jid: normalizeJid(p.id),
      phone: isPhoneJid(p.id) ? jidUser(p.id) : isPhoneJid(p.phoneNumber) ? jidUser(p.phoneNumber) : null,
      admin: p.admin || null,
    })),
  };
}
