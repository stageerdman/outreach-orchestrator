// A service wired to an in-memory store and a fake WhatsApp client, seeded
// with one person (stored under a lid and a phone jid), a second person,
// and two groups. Shared by the service, MCP and HTTP tests.
import { EventEmitter } from 'node:events';
import { Store } from '../src/store.js';
import { parseConfigFile } from '../src/config.js';
import { RateLimiter } from '../src/ratelimit.js';
import { WaService } from '../src/service/service.js';

export const JANA = '420777123456';
export const PETR = '420777999888';
export const DENIED = '420666000111';
export const FAMILY = '1@g.us';
export const WORK = '2@g.us';

class FakeClient extends EventEmitter {
  state = 'open';
  sent = [];
  status() { return { state: this.state, phone: '420700000000', qr: null, sync: null }; }
  async login() { return { method: 'qr', qr: 'QR-TEXT' }; }
  async logout() { this.state = 'logged_out'; }
  async onWhatsApp(list) { return list.map((phone) => ({ phone, exists: phone === JANA })); }
  async groupMetadata(jid) { return { jid, name: 'Family', participants: [{ phone: JANA, admin: 'admin' }] }; }
  async fetchOlder(chat, count) { this.older = { chat, count }; return { requested: count }; }
  async sendText(chat, text, quoted, options) {
    this.sent.push({ chat, text, quoted, options });
    return { id: `S${this.sent.length}`, chat, from: null, fromMe: true, at: 9000, text, type: 'text' };
  }
}

function seed(store) {
  store.addLid('99@lid', JANA);
  store.upsertContacts([{ jid: '99@lid', name: 'Jana' }]);
  store.upsertGroups([
    { jid: FAMILY, name: 'Family', participants: [{ jid: '99@lid', phone: JANA }] },
    { jid: WORK, name: 'Work', participants: [] },
  ]);
  store.upsertMessages([
    { id: 'a1', chat: '99@lid', from: '99@lid', fromMe: false, at: 1000, text: 'hello from lid', type: 'text' },
    { id: 'a2', chat: `${JANA}@s.whatsapp.net`, from: null, fromMe: true, at: 2000, text: 'hello back', type: 'text' },
    { id: 'p1', chat: `${PETR}@s.whatsapp.net`, from: `${PETR}@s.whatsapp.net`, fromMe: false, at: 3000, text: 'hello petr', type: 'text' },
    { id: 'f1', chat: FAMILY, from: '99@lid', fromMe: false, at: 4000, text: 'hello family', type: 'text' },
    { id: 'w1', chat: WORK, from: '99@lid', fromMe: false, at: 5000, text: 'hello work', type: 'text' },
  ]);
}

export function makeService({ send = { enabled: true, perMinute: 5, perHour: 60, minGapSeconds: 0 }, now } = {}) {
  const config = parseConfigFile({
    numbers: { allow: ['+420*'], deny: ['+420666*'] },
    groups: { allow: ['Family', 'Work'] },
    send,
  });
  const store = new Store(':memory:');
  seed(store);
  const client = new FakeClient();
  const limiter = new RateLimiter({ ...config.send, minGapMs: config.send.minGapSeconds * 1000 }, now);
  const service = new WaService({ config, client, store, limiter, renderQr: async (qr) => `data:image/png;base64,${Buffer.from(qr).toString('base64')}` });
  return { service, client, store, config };
}
