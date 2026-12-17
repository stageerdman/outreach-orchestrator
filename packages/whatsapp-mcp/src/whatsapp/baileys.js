// The one place that touches the Baileys library. Imported lazily so the
// rest of the package (and its tests) loads without it.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { logger } from '../log.js';

const log = logger('baileys');
const noop = () => {};

// Baileys logs a lot at info level; keep only its warnings and errors.
function quietLogger() {
  const adapt = (fn) => (obj, msg) => {
    if (typeof obj === 'string') return fn(obj);
    const err = obj?.err instanceof Error ? obj.err : obj instanceof Error ? obj : undefined;
    fn(msg || err?.message || 'baileys', { err });
  };
  const self = { level: 'warn', trace: noop, debug: noop, info: noop, warn: adapt(log.warn), error: adapt(log.error) };
  self.child = () => self;
  return self;
}

// A saved session exists once WhatsApp accepted this device. A pairing code
// that was requested but never confirmed does not count.
export function hasSession(authDir) {
  const file = join(authDir, 'creds.json');
  if (!existsSync(file)) return false;
  try {
    const creds = JSON.parse(readFileSync(file, 'utf8'));
    return !!creds.me?.id && !(creds.pairingCode && !creds.account);
  } catch {
    return false; // half-written or corrupt: treat as logged out, login rewrites it
  }
}

export async function makeBaileysSocket({ authDir }) {
  const baileys = await import('baileys');
  const { makeWASocket, useMultiFileAuthState, fetchLatestWaWebVersion, Browsers, makeCacheableSignalKeyStore } = baileys;
  const { state, saveCreds } = await useMultiFileAuthState(authDir);
  const quiet = quietLogger();
  const { version } = await fetchLatestWaWebVersion().catch((err) => {
    log.warn('Could not fetch the latest WhatsApp Web version; using the built-in one', { err });
    return {};
  });
  const sock = makeWASocket({
    version,
    auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, quiet) },
    logger: quiet,
    browser: Browsers.macOS('Desktop'),
    syncFullHistory: true,
    markOnlineOnConnect: false,
  });
  sock.ev.on('creds.update', saveCreds);
  return sock;
}
