// Send rate limit: a sliding window per minute and per hour, plus a minimum
// gap between two sends. A slot is taken before the send and kept even if
// the send fails, so retries can't burst past the limit.
import { rateLimited } from './errors.js';

const MINUTE = 60_000;
const HOUR = 3_600_000;

export class RateLimiter {
  constructor({ perMinute, perHour, minGapMs }, now = Date.now) {
    this.limits = { perMinute, perHour, minGapMs };
    this.now = now;
    this.sent = [];
  }

  take() {
    const t = this.now();
    this.sent = this.sent.filter((s) => t - s < HOUR);
    const wait = this.#waitFor(t);
    if (wait) throw rateLimited(wait.ms, wait.reason);
    this.sent.push(t);
  }

  #waitFor(t) {
    const { perMinute, perHour, minGapMs } = this.limits;
    const last = this.sent.at(-1);
    if (last !== undefined && t - last < minGapMs) return { ms: minGapMs - (t - last), reason: 'minimum gap between sends' };
    const lastMinute = this.sent.filter((s) => t - s < MINUTE);
    if (lastMinute.length >= perMinute) return { ms: MINUTE - (t - lastMinute[0]), reason: `${perMinute} per minute` };
    if (this.sent.length >= perHour) return { ms: HOUR - (t - this.sent[0]), reason: `${perHour} per hour` };
    return null;
  }
}
