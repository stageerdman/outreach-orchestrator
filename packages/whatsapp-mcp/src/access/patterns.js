// Matching rules shared by the config policy and session scopes.
// Numbers: "*" (any), "+420*" (prefix), "+420777123456" (exact).
// Groups:  "*" (any), "1203...@g.us" (exact id), "Family" (name, any case).
import { badInput } from '../errors.js';

const NUMBER_PATTERN = /^\+?[\d ()-]+\*?$|^\*$/;

export function parseNumberPattern(raw) {
  const text = String(raw).trim();
  if (!NUMBER_PATTERN.test(text)) throw badInput(`Not a number pattern: "${raw}" (use +420777123456, +420* or *)`);
  if (text === '*') return { any: true, text };
  const prefix = text.endsWith('*');
  const d = text.replace(/\D/g, '');
  return { digits: d, prefix, text: prefix ? `+${d}*` : `+${d}` };
}

export function numberMatches(pattern, d) {
  if (pattern.any) return true;
  return pattern.prefix ? d.startsWith(pattern.digits) : d === pattern.digits;
}

// Does pattern `outer` match every number `inner` can match?
export function numberCovers(outer, inner) {
  if (outer.any) return true;
  if (inner.any) return false;
  if (!outer.prefix) return !inner.prefix && inner.digits === outer.digits;
  return inner.digits.startsWith(outer.digits);
}

export function parseGroupPattern(raw) {
  const text = String(raw).trim();
  if (!text) throw badInput('Empty group pattern');
  if (text === '*') return { any: true, text };
  if (text.endsWith('@g.us')) return { jid: text, text };
  return { name: text.toLowerCase(), text };
}

export function groupMatches(pattern, group) {
  if (pattern.any) return true;
  if (pattern.jid) return pattern.jid === group.jid;
  return !!group.name && pattern.name === group.name.toLowerCase();
}
