// Every WhatsApp operation the package offers, in one place. Both faces
// (MCP and HTTP) call these and nothing else, so access rules live here:
// each scoped operation takes the caller's Scope and refuses without one.
import { Scope, requireScope } from '../access/scope.js';
import { accessDenied, badInput, notFound, notLoggedIn, sendDisabled } from '../errors.js';
import { digits, isGroupJid, toE164 } from '../phone.js';
import { qrDataUrl } from '../qr.js';
import { canSee, chatTarget } from './resolve.js';
import { disappearingWarning, presentDisappearing } from './disappearing.js';

const MAX_OLDER = 50;

function toTime(value, field) {
  if (value === undefined || value === null || value === '') return undefined;
  const t = typeof value === 'number' ? value : Date.parse(value);
  if (!Number.isFinite(t)) throw badInput(`${field} must be a date (ISO text) or milliseconds since 1970`);
  return t;
}

export class WaService {
  constructor({ config, client, store, limiter, renderQr = qrDataUrl }) {
    Object.assign(this, { config, client, store, limiter, renderQr });
  }

  // A caller's declared scope ("+420777123456,group:Family"), checked
  // against the config policy. Throws ACCESS_DENIED if it asks for more.
  scopeFor(input) {
    return new Scope(this.config.policy, input, { findGroup: (p) => this.store.findGroup(p) });
  }

  // --- session ---

  status() {
    return { ...this.client.status(), send: this.#sendInfo() };
  }

  async login(_scope, { method, phone } = {}) {
    const result = await this.client.login({ method, phone });
    if (!result.qr) return result;
    return { ...result, qrImage: await this.renderQr(result.qr) };
  }

  async logout() {
    await this.client.logout();
    return { state: this.client.state };
  }

  scope(scope) {
    return { scope: scope?.describe() ?? null, policy: this.config.policy.describe(), send: this.#sendInfo() };
  }

  // --- reading ---

  async checkNumbers(scope, { phones } = {}) {
    requireScope(scope);
    if (!Array.isArray(phones) || !phones.length) throw badInput('phones must be a non-empty list of numbers');
    const list = phones.map(digits);
    const refused = list.filter((d) => !scope.allowsNumber(d));
    if (refused.length) throw accessDenied('Some numbers are outside this session\'s scope', { refused: refused.map(toE164) });
    const found = await this.client.onWhatsApp(list);
    return found.map((r) => ({ phone: toE164(r.phone), onWhatsApp: r.exists }));
  }

  listChats(scope, { limit } = {}) {
    requireScope(scope);
    const people = new Map();
    const chats = [];
    for (const c of this.store.listChats()) {
      if (!canSee(this.store, scope, c.jid, c.name)) continue;
      if (c.isGroup) {
        chats.push({ type: 'group', chat: c.jid, name: c.name, lastAt: c.lastAt, disappearing: this.#disappearing([c.jid]) });
        continue;
      }
      // One person's chat can be stored under a phone jid and lid jids.
      const seen = people.get(c.phone);
      if (seen) {
        seen.name ??= c.name;
        continue;
      }
      const disappearing = this.#disappearing(this.store.chatJidsForPhone(c.phone));
      const person = { type: 'person', chat: toE164(c.phone), name: c.name, lastAt: c.lastAt, disappearing };
      people.set(c.phone, person);
      chats.push(person);
    }
    return chats.slice(0, limit ? Math.max(1, limit) : undefined);
  }

  getMessages(scope, { chat, limit, before, after } = {}) {
    requireScope(scope);
    const target = chatTarget(this.store, scope, chat);
    const window = { limit, before: toTime(before, 'before'), after: toTime(after, 'after') };
    const info = this.#describe(target);
    const messages = this.store.messages(target.jids, window).map((m) => this.#present(m));
    return { chat: info, ...warningOf(info.disappearing), messages };
  }

  searchMessages(scope, { query, chat, limit } = {}) {
    requireScope(scope);
    if (!query || !String(query).trim()) throw badInput('query must not be empty');
    const jids = chat
      ? chatTarget(this.store, scope, chat).jids
      : this.store.listChats().filter((c) => canSee(this.store, scope, c.jid, c.name)).map((c) => c.jid);
    return this.store.search(String(query), jids, limit).map((m) => this.#present(m));
  }

  listGroups(scope) {
    requireScope(scope);
    return this.store.listGroups().filter((g) => scope.allowsGroup(g)).map((g) => this.#presentGroup(g));
  }

  async getGroup(scope, { group } = {}) {
    requireScope(scope);
    const raw = String(group ?? '');
    const target = chatTarget(this.store, scope, /^group:|@g\.us$/i.test(raw) ? raw : `group:${raw}`);
    const fresh = this.client.state === 'open' ? await this.client.groupMetadata(target.jid) : this.store.getGroup(target.jid);
    if (!fresh) throw notFound(`Group ${target.jid} has not synced yet`);
    return this.#presentGroup(fresh);
  }

  // Asks the phone for older messages; they arrive in the store shortly after.
  async requestOlderHistory(scope, { chat, count = MAX_OLDER } = {}) {
    requireScope(scope);
    const target = chatTarget(this.store, scope, chat);
    const oldest = this.store.oldestMessage(target.jids);
    if (!oldest) throw notFound(`No messages stored for ${chat} yet, so there is nothing to page back from`);
    const n = Math.min(Math.max(Number(count) || MAX_OLDER, 1), MAX_OLDER);
    const result = await this.client.fetchOlder(oldest.chat, n);
    return { ...result, chat: this.#describe(target) };
  }

  // --- sending ---

  async sendMessage(scope, { to, text, replyTo } = {}) {
    requireScope(scope);
    if (!this.config.send.enabled) throw sendDisabled();
    if (!text || !String(text).trim()) throw badInput('text must not be empty');
    const target = chatTarget(this.store, scope, to);
    const quoted = replyTo ? this.store.messageById(target.jids, replyTo) : null;
    if (replyTo && !quoted) throw notFound(`Message ${replyTo} is not in this chat`);
    if (this.client.state !== 'open') throw notLoggedIn(this.client.state); // before taking a rate-limit slot
    this.limiter.take();
    // Sent with the chat's timer, so our message vanishes like the others.
    const disappearing = this.#disappearing(target.jids);
    const sent = await this.client.sendText(target.jid, String(text), quoted, { expiresIn: disappearing.seconds });
    return { ...this.#present(sent), disappearing, ...warningOf(disappearing) };
  }

  // A wa.me link that opens WhatsApp with the text filled in; a person
  // presses send. Works with sending turned off.
  composeLink(scope, { phone, text = '' } = {}) {
    requireScope(scope);
    const d = digits(phone);
    if (!scope.allowsNumber(d)) throw accessDenied(`${toE164(d)} is outside this session's scope`);
    const query = text ? `?text=${encodeURIComponent(text)}` : '';
    return { phone: toE164(d), url: `https://wa.me/${d}${query}` };
  }

  // --- live events ---

  // send(event, data) gets 'message' and 'disappearing' (in scope only),
  // 'state' and 'logged_out'. Returns the unsubscribe function.
  subscribe(scope, send) {
    requireScope(scope);
    const handlers = {
      message: (m) => canSee(this.store, scope, m.chat) && send('message', this.#present(m)),
      ephemeral: (row) => canSee(this.store, scope, row.chat) && send('disappearing', this.#describe(this.#targetOf(row.chat))),
      state: (state) => send('state', { state }),
      logged_out: () => send('logged_out', {}),
    };
    for (const [event, fn] of Object.entries(handlers)) this.client.on(event, fn);
    return () => {
      for (const [event, fn] of Object.entries(handlers)) this.client.off(event, fn);
    };
  }

  // --- presentation ---

  #sendInfo() {
    const { enabled, perMinute, perHour, minGapSeconds } = this.config.send;
    return { enabled, perMinute, perHour, minGapSeconds };
  }

  #describe(target) {
    const disappearing = this.#disappearing(target.jids);
    return target.type === 'group'
      ? { type: 'group', chat: target.jid, name: target.name, disappearing }
      : { type: 'person', chat: toE164(target.phone), name: this.store.contactName(target.jid), disappearing };
  }

  // A stored chat jid -> the same target shape chatTarget() gives. Only for
  // chats canSee() already allowed (a 1:1 chat then has a known phone).
  #targetOf(jid) {
    if (isGroupJid(jid)) return { type: 'group', jid, name: this.store.getGroup(jid)?.name ?? null, jids: [jid] };
    const phone = this.store.phoneForJid(jid);
    return { type: 'person', phone, jid: `${phone}@s.whatsapp.net`, jids: this.store.chatJidsForPhone(phone) };
  }

  #disappearing(jids) {
    return presentDisappearing(this.store.ephemeral(jids), (jid) => this.store.phoneForJid(jid));
  }

  #present(m) {
    const sender = m.fromMe ? null : m.from && this.store.phoneForJid(m.from);
    return {
      id: m.id,
      chat: m.chat,
      fromMe: m.fromMe,
      sender: sender ? toE164(sender) : null,
      senderName: m.from ? this.store.contactName(m.from) : null,
      at: m.at,
      time: new Date(m.at).toISOString(),
      type: m.type,
      text: m.text,
    };
  }

  #presentGroup(g) {
    const participants = g.participants.map((p) => ({ phone: p.phone ? toE164(p.phone) : null, admin: p.admin ?? null }));
    return { chat: g.jid, name: g.name, participants, updatedAt: g.updatedAt ?? null, disappearing: this.#disappearing([g.jid]) };
  }
}

function warningOf(disappearing) {
  const warning = disappearingWarning(disappearing);
  return warning ? { warning } : {};
}
