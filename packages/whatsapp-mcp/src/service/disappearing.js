// How a chat's disappearing-messages setting is shown to callers. 'unknown'
// means we have not seen the setting since connecting (it may well be on):
// it is never reported as 'off' without proof.
import { toE164 } from '../phone.js';
import { timerLabel } from '../whatsapp/ephemeral.js';

const UNKNOWN = Object.freeze({ state: 'unknown', seconds: null, timer: null, changedBy: null, changedAt: null, source: null });

// row: from store.ephemeral(); phoneOf: jid -> digits | null.
export function presentDisappearing(row, phoneOf) {
  if (!row) return UNKNOWN;
  return {
    state: row.seconds ? 'on' : 'off',
    seconds: row.seconds || null,
    timer: timerLabel(row.seconds),
    changedBy: changedByOf(row.by, phoneOf),
    changedAt: row.changedAt ? new Date(row.changedAt).toISOString() : null,
    source: row.source,
  };
}

function changedByOf(by, phoneOf) {
  if (!by || by === 'me') return by ?? null;
  const phone = phoneOf(by);
  return phone ? toE164(phone) : null;
}

// A sentence for read and send results; undefined when messages stay.
export function disappearingWarning(d) {
  if (d.state !== 'on') return undefined;
  return `Disappearing messages are on in this chat: messages vanish ${d.timer} after sending.`;
}
