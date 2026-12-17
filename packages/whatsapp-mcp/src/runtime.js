// Wires the real pieces together from a config: store, WhatsApp client,
// send limiter, service. The one place that knows how they fit.
import { join } from 'node:path';
import { Store } from './store.js';
import { WhatsAppClient } from './whatsapp/client.js';
import { RateLimiter } from './ratelimit.js';
import { WaService } from './service/service.js';
import { localBackend } from './backend.js';

export function createRuntime(config, { makeSocket } = {}) {
  const store = new Store(join(config.dataDir, 'wa.db'));
  const client = new WhatsAppClient({ dataDir: config.dataDir, store, ...(makeSocket ? { makeSocket } : {}) });
  const { perMinute, perHour, minGapSeconds } = config.send;
  const limiter = new RateLimiter({ perMinute, perHour, minGapMs: minGapSeconds * 1000 });
  const service = new WaService({ config, client, store, limiter });
  return {
    store,
    client,
    service,
    backend: localBackend(service),
    start: () => client.start(),
    stop() {
      client.stop();
      store.close();
    },
  };
}
