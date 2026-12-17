// One WhatsApp connection: login, session, reconnects, and the few socket
// operations the service needs. Everything WhatsApp syncs goes into the store.
// Events: 'state' (state), 'qr' (qr), 'message' (normalized), 'logged_out',
// 'ephemeral' (stored disappearing-messages row, when a chat's timer changes).
import { EventEmitter } from 'node:events';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { logger } from '../log.js';
import { badInput, notFound, notLoggedIn, upstream, wrap } from '../errors.js';
import { digits, isGroupJid, jidUser, normalizeJid } from '../phone.js';
import { hasSession, makeBaileysSocket } from './baileys.js';
import { normalizeMessage, normalizeGroup, lidPair, lidPairsOf, toMillis } from './normalize.js';
import { chatSettingOf, expirationOf, groupSettingOf, settingNoticeOf } from './ephemeral.js';

const log = logger('client');

const LOGIN_TIMEOUT_MS = 60_000;
const LOGIN_WINDOW_MS = 3 * 60_000; // keep issuing fresh QRs this long after login()
const BACKOFF_FIRST_MS = 1000;
const BACKOFF_MAX_MS = 30_000;
const CLOSE = { loggedOut: 401, connectionReplaced: 440, restartRequired: 515 };

const statusCodeOf = (err) => err?.output?.statusCode ?? err?.statusCode ?? null;
const defaultTimers = {
  set: (fn, ms) => setTimeout(fn, ms).unref(),
  clear: (handle) => clearTimeout(handle),
};

export class WhatsAppClient extends EventEmitter {
  #sock = null;
  #state = 'logged_out';
  #qr = null;
  #attempt = 0;
  #retry = null;
  #login = null;
  #loginUntil = 0;
  #stopped = false;
  #sync = null;

  constructor({ dataDir, store, makeSocket = makeBaileysSocket, timers = defaultTimers, now = Date.now }) {
    super();
    this.authDir = join(dataDir, 'auth');
    this.store = store;
    this.makeSocket = makeSocket;
    this.timers = timers;
    this.now = now;
  }

  get state() {
    return this.#state;
  }

  status() {
    const phone = this.#sock?.user?.id ? jidUser(this.#sock.user.id) : null;
    return {
      state: this.#state,
      phone: this.#state === 'open' ? phone : null,
      qr: this.#state === 'waiting_for_qr' ? this.#qr : null,
      sync: this.#sync,
    };
  }

  // Reconnect a saved session; without one, wait for login().
  async start() {
    this.#stopped = false;
    if (hasSession(this.authDir)) await this.#connect();
    else this.#setState('logged_out');
  }

  stop() {
    this.#stopped = true;
    this.#clearRetry();
    this.#endSocket();
    this.#setState('closed');
  }

  // -> {state:'open', phone} | {method:'qr', qr} | {method:'code', code}
  async login({ method = 'qr', phone } = {}) {
    if (method !== 'qr' && method !== 'code') throw badInput(`Unknown login method "${method}" (use qr or code)`);
    if (method === 'code' && !phone) throw badInput('Pairing by code needs the phone number of the WhatsApp account');
    if (this.#state === 'open') return { state: 'open', phone: this.status().phone };
    if (this.#login) return this.#login.promise;
    if (method === 'qr' && this.#qr && this.#state === 'waiting_for_qr') return { method: 'qr', qr: this.#qr };

    this.#loginUntil = this.now() + LOGIN_WINDOW_MS;
    const pending = { method, phone: phone && digits(phone) };
    pending.promise = new Promise((resolve, reject) => Object.assign(pending, { resolve, reject }));
    pending.timer = this.timers.set(
      () => this.#settleLogin(null, upstream('WhatsApp did not offer a login within 60 s; try again')),
      LOGIN_TIMEOUT_MS,
    );
    this.#login = pending;
    if (this.#state === 'waiting_for_qr') this.#offerLogin(this.#sock, this.#qr);
    else if (!this.#sock) await this.#connect().catch((err) => this.#settleLogin(null, wrap(err, 'Connecting for login')));
    return pending.promise;
  }

  // Unlink this device from the phone and delete the saved session.
  async logout() {
    if (this.#sock && this.#state === 'open') {
      await this.#sock.logout().catch((err) => log.warn('Logout request failed; clearing the local session anyway', { err }));
    }
    this.#forgetSession();
  }

  // --- operations (need an open connection) ---

  // phones: digits[] -> [{phone, exists, jid}]
  async onWhatsApp(phones) {
    const sock = this.#requireOpen();
    const found = await sock
      .onWhatsApp(...phones.map((d) => `${d}@s.whatsapp.net`))
      .catch((err) => { throw wrap(err, 'Checking numbers on WhatsApp'); });
    const byPhone = new Map((found || []).map((r) => [jidUser(r.jid), r]));
    return phones.map((d) => ({ phone: d, exists: !!byPhone.get(d)?.exists, jid: byPhone.get(d)?.jid ?? null }));
  }

  // replyTo: a normalized message from the store, quoted in the reply.
  // expiresIn: the chat's disappearing timer in seconds, so the message
  // vanishes like the rest of the chat.
  async sendText(jid, text, replyTo, { expiresIn } = {}) {
    const sock = this.#requireOpen();
    const options = {
      ...(replyTo ? { quoted: quotedOf(replyTo) } : {}),
      ...(expiresIn ? { ephemeralExpiration: expiresIn } : {}),
    };
    const sent = await sock.sendMessage(jid, { text }, options).catch((err) => { throw wrap(err, `Sending to ${jid}`); });
    const [message] = this.#ingest([sent]);
    return message ?? { id: sent?.key?.id, chat: jid, fromMe: true, at: this.now(), text, type: 'text' };
  }

  // Asks the phone for `count` messages older than the oldest one we hold.
  // They arrive later through history sync and land in the store.
  async fetchOlder(chatJid, count) {
    const sock = this.#requireOpen();
    const oldest = this.store.oldestMessage([chatJid]);
    if (!oldest) throw notFound(`No messages stored for ${chatJid} yet, so there is nothing to page back from`);
    const key = { remoteJid: chatJid, id: oldest.id, fromMe: oldest.fromMe };
    await sock
      .fetchMessageHistory(count, key, Math.floor(oldest.at / 1000))
      .catch((err) => { throw wrap(err, `Requesting older history for ${chatJid}`); });
    return { chat: chatJid, requested: count, olderThan: oldest.at };
  }

  async groupMetadata(jid) {
    const sock = this.#requireOpen();
    const meta = await sock.groupMetadata(jid).catch((err) => { throw wrap(err, `Reading group ${jid}`); });
    this.#storeGroups([meta]);
    return this.store.getGroup(jid);
  }

  // --- connection lifecycle ---

  async #connect() {
    this.#clearRetry();
    this.#setState('connecting');
    const sock = await this.makeSocket({ authDir: this.authDir });
    this.#sock = sock;
    this.#wire(sock);
  }

  #wire(sock) {
    const on = (event, fn) =>
      sock.ev.on(event, (data) => {
        if (sock !== this.#sock) return; // a replaced socket's late events
        try {
          fn(data);
        } catch (err) {
          log.error('Handling a WhatsApp event failed', { event, err });
        }
      });
    on('connection.update', (u) => this.#onConnection(sock, u));
    on('messaging-history.set', (h) => this.#onHistory(h));
    on('messages.upsert', ({ messages, type }) => {
      const stored = this.#ingest(messages || []);
      if (type === 'notify') for (const m of stored) this.emit('message', m);
    });
    on('chats.upsert', (chats) => this.#storeChats(chats));
    on('chats.update', (chats) => this.#recordEphemeral(chats.map(chatSettingOf)));
    on('contacts.upsert', (contacts) => this.store.upsertContacts(contacts.map(contactOf)));
    on('contacts.update', (contacts) => this.store.upsertContacts(contacts.map(contactOf)));
    on('groups.upsert', (groups) => this.#storeGroups(groups));
    on('groups.update', (updates) => updates.forEach((g) => this.#refreshGroup(g.id)));
    on('group-participants.update', ({ id }) => this.#refreshGroup(id));
    on('lid-mapping.update', ({ lid, pn }) => this.#addLid(lidPair(lid, pn)));
  }

  #onConnection(sock, { connection, lastDisconnect, qr }) {
    if (qr) {
      this.#qr = qr;
      this.#setState('waiting_for_qr');
      this.emit('qr', qr);
      if (this.#login) this.#offerLogin(sock, qr);
    }
    if (connection === 'open') {
      this.#attempt = 0;
      this.#qr = null;
      this.#setState('open');
      this.#settleLogin({ state: 'open', phone: this.status().phone });
      this.#refreshAllGroups(sock);
    }
    if (connection === 'close') this.#onClose(statusCodeOf(lastDisconnect?.error), lastDisconnect?.error);
  }

  #offerLogin(sock, qr) {
    const pending = this.#login;
    if (pending.method === 'qr') return this.#settleLogin({ method: 'qr', qr });
    if (pending.codeRequested) return;
    pending.codeRequested = true;
    sock
      .requestPairingCode(pending.phone)
      .then((code) => this.#settleLogin({ method: 'code', code }))
      .catch((err) => this.#settleLogin(null, wrap(err, 'Requesting a pairing code')));
  }

  #settleLogin(result, error) {
    const pending = this.#login;
    if (!pending) return;
    this.#login = null;
    this.timers.clear(pending.timer);
    if (error) pending.reject(error);
    else pending.resolve(result);
  }

  #onClose(code, err) {
    this.#sock = null;
    this.#qr = null;
    if (this.#stopped) return;
    log.info('WhatsApp connection closed', { code, reason: err?.message });
    if (code === CLOSE.loggedOut) {
      this.#settleLogin(null, upstream('WhatsApp logged this device out'));
      return this.#forgetSession();
    }
    if (code === CLOSE.connectionReplaced) {
      this.#settleLogin(null, upstream('Another client took over this WhatsApp session'));
      return this.#setState('closed');
    }
    const loginActive = this.now() < this.#loginUntil;
    if (!hasSession(this.authDir) && !loginActive) {
      this.#settleLogin(null, upstream('Login was not completed'));
      return this.#setState('logged_out');
    }
    if (code === CLOSE.restartRequired) return this.#reconnectIn(0);
    this.#reconnectIn(Math.min(BACKOFF_FIRST_MS * 2 ** this.#attempt++, BACKOFF_MAX_MS));
  }

  #reconnectIn(ms) {
    this.#setState('connecting');
    this.#clearRetry();
    this.#retry = this.timers.set(() => {
      this.#retry = null;
      this.#connect().catch((err) => {
        log.error('Reconnect failed', { err });
        this.#onClose(null, err);
      });
    }, ms);
  }

  #forgetSession() {
    this.#clearRetry();
    this.#endSocket();
    rmSync(this.authDir, { recursive: true, force: true });
    this.#setState('logged_out');
    this.emit('logged_out');
  }

  #endSocket() {
    const sock = this.#sock;
    this.#sock = null;
    this.#qr = null;
    if (sock) sock.end(undefined);
  }

  #clearRetry() {
    if (this.#retry) this.timers.clear(this.#retry);
    this.#retry = null;
  }

  #setState(state) {
    if (state === this.#state) return;
    this.#state = state;
    this.emit('state', state);
  }

  #requireOpen() {
    if (this.#state !== 'open' || !this.#sock) throw notLoggedIn(this.#state);
    return this.#sock;
  }

  // --- sync into the store ---

  #onHistory({ chats = [], contacts = [], messages = [], lidPnMappings = [], progress, isLatest }) {
    lidPnMappings.forEach(({ lid, pn }) => this.#addLid(lidPair(lid, pn)));
    this.#storeChats(chats);
    this.store.upsertContacts(contacts.map(contactOf));
    this.#ingest(messages);
    this.#sync = { progress: progress ?? null, isLatest: !!isLatest };
  }

  #ingest(raws) {
    raws.flatMap(lidPairsOf).forEach((pair) => this.#addLid(pair));
    const messages = raws.map(normalizeMessage).filter(Boolean);
    if (messages.length) this.store.upsertMessages(messages);
    this.#recordEphemeral(raws.map((raw) => settingNoticeOf(raw) ?? expirationOf(raw)));
    return messages;
  }

  #storeChats(chats) {
    this.store.upsertChats(chats.map(chatOf));
    this.#recordEphemeral(chats.map(chatSettingOf));
  }

  #storeGroups(metas) {
    this.store.upsertGroups(metas.map(normalizeGroup));
    this.#recordEphemeral(metas.map((meta) => groupSettingOf(meta, this.now())));
  }

  // Oldest first, so a batch ends on its newest fact.
  #recordEphemeral(facts) {
    const known = facts.filter(Boolean).sort((a, b) => a.at - b.at);
    for (const fact of known) {
      const changed = this.store.recordEphemeral(fact);
      if (changed) this.emit('ephemeral', changed);
    }
  }

  #addLid(pair) {
    if (pair) this.store.addLid(pair.lid, pair.pn);
  }

  #refreshGroup(jid) {
    if (!jid || this.#state !== 'open') return;
    this.groupMetadata(jid).catch((err) => log.warn('Refreshing group failed', { jid, err }));
  }

  #refreshAllGroups(sock) {
    sock
      .groupFetchAllParticipating()
      .then((all) => this.#storeGroups(Object.values(all || {})))
      .catch((err) => log.warn('Fetching groups failed', { err }));
  }
}

function chatOf(c) {
  return { jid: normalizeJid(c.id), name: c.name ?? null, lastAt: c.conversationTimestamp ? toMillis(c.conversationTimestamp) : null };
}

function contactOf(c) {
  return { jid: c.id, name: c.name || c.notify || c.verifiedName || null };
}

function quotedOf(m) {
  return {
    key: { remoteJid: m.chat, id: m.id, fromMe: m.fromMe, ...(isGroupJid(m.chat) && m.from ? { participant: m.from } : {}) },
    message: { conversation: m.text ?? '' },
  };
}
