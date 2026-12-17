// Local copy of what WhatsApp synced: chats, messages, groups, and the map
// from hidden "lid" ids to phone numbers. One SQLite file in the data dir.
// A person's 1:1 chat may live under their phone jid, a lid, or both, so
// lookups by phone always go through chatJidsForPhone().
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { isGroupJid, isLidJid, phoneOfJid, normalizeJid } from './phone.js';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS chats (jid TEXT PRIMARY KEY, name TEXT, is_group INTEGER NOT NULL, last_at INTEGER);
CREATE TABLE IF NOT EXISTS messages (
  chat TEXT NOT NULL, id TEXT NOT NULL, from_jid TEXT, from_me INTEGER NOT NULL,
  at INTEGER NOT NULL, text TEXT, type TEXT NOT NULL, PRIMARY KEY (chat, id));
CREATE INDEX IF NOT EXISTS messages_chat_at ON messages (chat, at);
CREATE TABLE IF NOT EXISTS groups (jid TEXT PRIMARY KEY, name TEXT, participants TEXT NOT NULL, updated_at INTEGER);
CREATE TABLE IF NOT EXISTS lids (lid TEXT PRIMARY KEY, pn TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS lids_pn ON lids (pn);
CREATE TABLE IF NOT EXISTS contacts (jid TEXT PRIMARY KEY, name TEXT);
CREATE TABLE IF NOT EXISTS ephemeral (
  chat TEXT PRIMARY KEY, seconds INTEGER NOT NULL, changed_by TEXT, changed_at INTEGER,
  seen_at INTEGER NOT NULL, source TEXT NOT NULL);
`;

const MAX_LIMIT = 500;
const clampLimit = (limit, fallback) => Math.min(Math.max(Number(limit) || fallback, 1), MAX_LIMIT);
const placeholders = (list) => list.map(() => '?').join(',');

function messageRow(r) {
  return { id: r.id, chat: r.chat, from: r.from_jid, fromMe: !!r.from_me, at: r.at, text: r.text, type: r.type };
}

function ephemeralRow(r) {
  return { chat: r.chat, seconds: r.seconds, by: r.changed_by, changedAt: r.changed_at, at: r.seen_at, source: r.source };
}

export class Store {
  constructor(file) {
    if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    this.db.exec('PRAGMA journal_mode = WAL');
    this.db.exec(SCHEMA);
  }

  close() {
    this.db.close();
  }

  #tx(fn) {
    this.db.exec('BEGIN');
    try {
      fn();
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  // messages: normalized {id, chat, from, fromMe, at, text, type}
  upsertMessages(messages) {
    const insert = this.db.prepare(
      `INSERT INTO messages (chat, id, from_jid, from_me, at, text, type) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (chat, id) DO UPDATE SET text = excluded.text, type = excluded.type`,
    );
    const touch = this.db.prepare(
      `INSERT INTO chats (jid, is_group, last_at) VALUES (?, ?, ?)
       ON CONFLICT (jid) DO UPDATE SET last_at = max(coalesce(last_at, 0), excluded.last_at)`,
    );
    this.#tx(() => {
      for (const m of messages) {
        insert.run(m.chat, m.id, m.from ?? null, m.fromMe ? 1 : 0, m.at, m.text ?? null, m.type);
        touch.run(m.chat, isGroupJid(m.chat) ? 1 : 0, m.at);
      }
    });
  }

  #chatStatement() {
    return this.db.prepare(
      `INSERT INTO chats (jid, name, is_group, last_at) VALUES (?, ?, ?, ?)
       ON CONFLICT (jid) DO UPDATE SET name = coalesce(excluded.name, name),
         last_at = max(coalesce(last_at, 0), coalesce(excluded.last_at, 0))`,
    );
  }

  // chats: {jid, name?, lastAt?}
  upsertChats(chats) {
    const stmt = this.#chatStatement();
    this.#tx(() => {
      for (const c of chats) stmt.run(c.jid, c.name ?? null, isGroupJid(c.jid) ? 1 : 0, c.lastAt ?? null);
    });
  }

  // contacts: {jid, name}
  upsertContacts(contacts) {
    const stmt = this.db.prepare(
      `INSERT INTO contacts (jid, name) VALUES (?, ?) ON CONFLICT (jid) DO UPDATE SET name = coalesce(excluded.name, name)`,
    );
    this.#tx(() => {
      for (const c of contacts) if (c.name) stmt.run(normalizeJid(c.jid), c.name);
    });
  }

  // groups: {jid, name, participants: [{jid, phone, admin}]}
  upsertGroups(groups, now = Date.now()) {
    const stmt = this.db.prepare(
      `INSERT INTO groups (jid, name, participants, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT (jid) DO UPDATE SET name = coalesce(excluded.name, name),
         participants = excluded.participants, updated_at = excluded.updated_at`,
    );
    const chat = this.#chatStatement();
    this.#tx(() => {
      for (const g of groups) {
        stmt.run(g.jid, g.name ?? null, JSON.stringify(g.participants ?? []), now);
        chat.run(g.jid, g.name ?? null, 1, null);
      }
    });
  }

  addLid(lidJid, phoneDigits) {
    if (!isLidJid(lidJid) || !phoneDigits) return;
    this.db
      .prepare('INSERT INTO lids (lid, pn) VALUES (?, ?) ON CONFLICT (lid) DO UPDATE SET pn = excluded.pn')
      .run(normalizeJid(lidJid), phoneDigits);
  }

  // fact from whatsapp/ephemeral.js. Older facts never replace newer ones;
  // for the same timer the newest known change (who/when) is kept.
  // -> the stored row when the timer is new or changed, else null.
  recordEphemeral(fact) {
    const old = this.#ephemeralOf(fact.chat);
    if (old && fact.at < old.at) return null;
    const sameTimer = old?.seconds === fact.seconds;
    const newerChange = !sameTimer || (fact.changedAt ?? -1) > (old.changedAt ?? -1);
    const { by, changedAt } = newerChange ? fact : old;
    this.db
      .prepare(
        `INSERT INTO ephemeral (chat, seconds, changed_by, changed_at, seen_at, source) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT (chat) DO UPDATE SET seconds = excluded.seconds, changed_by = excluded.changed_by,
           changed_at = excluded.changed_at, seen_at = excluded.seen_at, source = excluded.source`,
      )
      .run(fact.chat, fact.seconds, by ?? null, changedAt ?? null, fact.at, fact.source);
    return sameTimer ? null : this.#ephemeralOf(fact.chat);
  }

  #ephemeralOf(chat) {
    const r = this.db.prepare('SELECT * FROM ephemeral WHERE chat = ?').get(chat);
    return r ? ephemeralRow(r) : null;
  }

  // Newest known setting across the jids of one chat, or null (unknown).
  ephemeral(jids) {
    if (!jids.length) return null;
    const r = this.db
      .prepare(`SELECT * FROM ephemeral WHERE chat IN (${placeholders(jids)}) ORDER BY seen_at DESC LIMIT 1`)
      .get(...jids);
    return r ? ephemeralRow(r) : null;
  }

  // Every jid a 1:1 chat with this number may be stored under.
  chatJidsForPhone(d) {
    const lids = this.db.prepare('SELECT lid FROM lids WHERE pn = ?').all(d).map((r) => r.lid);
    return [`${d}@s.whatsapp.net`, ...lids];
  }

  phoneForJid(jid) {
    if (!isLidJid(jid)) return phoneOfJid(jid);
    return this.db.prepare('SELECT pn FROM lids WHERE lid = ?').get(normalizeJid(jid))?.pn ?? null;
  }

  // Newest `limit` messages in the window, returned oldest first.
  messages(jids, { limit, before, after } = {}) {
    if (!jids.length) return [];
    const rows = this.db
      .prepare(
        `SELECT * FROM messages WHERE chat IN (${placeholders(jids)}) AND at < ? AND at > ?
         ORDER BY at DESC, id DESC LIMIT ?`,
      )
      .all(...jids, before ?? Number.MAX_SAFE_INTEGER, after ?? -1, clampLimit(limit, 50));
    return rows.reverse().map(messageRow);
  }

  // Case-insensitive text search, newest first.
  search(query, jids, limit) {
    if (!jids.length || !query) return [];
    const like = `%${String(query).replace(/[\\%_]/g, (c) => '\\' + c)}%`;
    return this.db
      .prepare(
        `SELECT * FROM messages WHERE chat IN (${placeholders(jids)}) AND text LIKE ? ESCAPE '\\'
         ORDER BY at DESC LIMIT ?`,
      )
      .all(...jids, like, clampLimit(limit, 20))
      .map(messageRow);
  }

  messageById(jids, id) {
    if (!jids.length || !id) return null;
    const row = this.db.prepare(`SELECT * FROM messages WHERE chat IN (${placeholders(jids)}) AND id = ?`).get(...jids, id);
    return row ? messageRow(row) : null;
  }

  oldestMessage(jids) {
    if (!jids.length) return null;
    const row = this.db
      .prepare(`SELECT * FROM messages WHERE chat IN (${placeholders(jids)}) ORDER BY at ASC LIMIT 1`)
      .get(...jids);
    return row ? messageRow(row) : null;
  }

  // All chats, newest first, each with its phone (for 1:1) and best name.
  listChats() {
    return this.db
      .prepare(
        `SELECT c.jid, coalesce(c.name, k.name) AS name, c.is_group, c.last_at FROM chats c
         LEFT JOIN contacts k ON k.jid = c.jid ORDER BY coalesce(c.last_at, 0) DESC`,
      )
      .all()
      .map((r) => ({
        jid: r.jid,
        name: r.name ?? null,
        isGroup: !!r.is_group,
        phone: r.is_group ? null : this.phoneForJid(r.jid),
        lastAt: r.last_at ?? null,
      }));
  }

  contactName(jid) {
    return this.db.prepare('SELECT name FROM contacts WHERE jid = ?').get(normalizeJid(jid))?.name ?? null;
  }

  getGroup(jid) {
    const r = this.db.prepare('SELECT * FROM groups WHERE jid = ?').get(jid);
    return r ? { jid: r.jid, name: r.name, participants: JSON.parse(r.participants), updatedAt: r.updated_at } : null;
  }

  listGroups() {
    return this.db
      .prepare('SELECT jid FROM groups ORDER BY name COLLATE NOCASE')
      .all()
      .map((r) => this.getGroup(r.jid));
  }

  // pattern from access/patterns.js: {jid} or {name}
  findGroup(pattern) {
    if (pattern.jid) return this.getGroup(pattern.jid);
    if (!pattern.name) return null;
    const r = this.db.prepare('SELECT jid FROM groups WHERE lower(name) = ?').get(pattern.name);
    return r ? this.getGroup(r.jid) : null;
  }
}
