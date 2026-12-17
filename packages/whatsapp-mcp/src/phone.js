// Phone numbers and WhatsApp IDs (JIDs). Numbers are kept as plain digits
// with country code ("420777123456"); shown to people as "+420777123456".
import { badInput } from './errors.js';

const USER_SERVER = 's.whatsapp.net';

export function digits(phone) {
  const d = String(phone ?? '').replace(/\D/g, '');
  if (d.length < 7 || d.length > 15) throw badInput(`Not a phone number in international format: "${phone}"`);
  return d;
}

export const toE164 = (d) => `+${d}`;
export const phoneJid = (phone) => `${digits(phone)}@${USER_SERVER}`;
export const isGroupJid = (jid) => typeof jid === 'string' && jid.endsWith('@g.us');
export const isLidJid = (jid) => typeof jid === 'string' && jid.endsWith('@lid');
export const isPhoneJid = (jid) => typeof jid === 'string' && jid.endsWith(`@${USER_SERVER}`);

// "420777123456:12@s.whatsapp.net" -> "420777123456" (drops the device part).
export function jidUser(jid) {
  return String(jid).split('@')[0].split(':')[0];
}

export function phoneOfJid(jid) {
  return isPhoneJid(jid) ? jidUser(jid) : null;
}

// Strip the device suffix so every JID of one person compares equal.
export function normalizeJid(jid) {
  if (!jid) return jid;
  const [user, server] = String(jid).split('@');
  return `${user.split(':')[0]}@${server}`;
}
