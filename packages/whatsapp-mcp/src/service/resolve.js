// Turns what a caller names ("+420777123456", "group:Family", a jid) into
// the chat it means, and decides whether a scope may see a stored chat.
// Access is checked before existence, so a refusal never reveals whether
// a number or group is known.
import { accessDenied, badInput, notFound } from '../errors.js';
import { parseGroupPattern } from '../access/patterns.js';
import { digits, isGroupJid, normalizeJid } from '../phone.js';

const GROUP_PREFIX = /^group:/i;

// -> {type:'group', jid, name, jids} | {type:'person', phone, jid, jids}
export function chatTarget(store, scope, chat) {
  const raw = String(chat ?? '').trim();
  if (!raw) throw badInput('Name a chat: a phone number like +420777123456, or group:Name');
  if (GROUP_PREFIX.test(raw) || isGroupJid(raw)) return groupTarget(store, scope, raw);
  return personTarget(store, scope, raw);
}

function groupTarget(store, scope, raw) {
  const pattern = parseGroupPattern(raw.replace(GROUP_PREFIX, ''));
  if (pattern.any) throw badInput('Name one group, not "*"');
  const known = store.findGroup(pattern);
  const group = known || { jid: pattern.jid, name: pattern.jid ? undefined : pattern.text };
  if (!scope.allowsGroup(group)) throw accessDenied(`Group "${pattern.text}" is outside this session's scope`, { chat: raw });
  if (!group.jid) throw notFound(`No group named "${pattern.text}" has synced yet`);
  return { type: 'group', jid: group.jid, name: group.name ?? null, jids: [group.jid] };
}

function personTarget(store, scope, raw) {
  const phone = raw.includes('@') ? store.phoneForJid(normalizeJid(raw)) : digits(raw);
  if (!phone) throw notFound(`No phone number is known for ${raw}`);
  if (!scope.allowsNumber(phone)) throw accessDenied(`+${phone} is outside this session's scope`, { chat: raw });
  return { type: 'person', phone, jid: `${phone}@s.whatsapp.net`, jids: store.chatJidsForPhone(phone) };
}

// May this scope see the stored chat `jid` (for listings and live events)?
export function canSee(store, scope, jid, name) {
  if (isGroupJid(jid)) return scope.allowsGroup(store.getGroup(jid) || { jid, name });
  const phone = store.phoneForJid(jid);
  return !!phone && scope.allowsNumber(phone);
}
