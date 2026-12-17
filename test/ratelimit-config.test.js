import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RateLimiter } from '../src/ratelimit.js';
import { loadConfig, DEFAULT_SEND } from '../src/config.js';

function clock(start = 0) {
  const c = { t: start, now: () => c.t };
  return c;
}

test('rate limiter enforces the minimum gap', () => {
  const c = clock();
  const rl = new RateLimiter({ perMinute: 10, perHour: 100, minGapMs: 5000 }, c.now);
  rl.take();
  c.t = 1000;
  assert.throws(() => rl.take(), (e) => e.code === 'RATE_LIMITED' && e.details.retryAfterMs === 4000);
  c.t = 5000;
  rl.take();
});

test('rate limiter enforces per minute and per hour windows', () => {
  const c = clock();
  const rl = new RateLimiter({ perMinute: 2, perHour: 3, minGapMs: 0 }, c.now);
  rl.take();
  rl.take();
  assert.throws(() => rl.take(), (e) => e.details.reason === '2 per minute' && e.details.retryAfterMs === 60_000);
  c.t = 60_000;
  rl.take();
  c.t = 120_000;
  assert.throws(() => rl.take(), (e) => e.details.reason === '3 per hour');
  c.t = 3_600_000;
  rl.take();
});

test('config: no file means deny all and sending off', () => {
  const dir = mkdtempSync(join(tmpdir(), 'wa-cfg-'));
  const cfg = loadConfig({}, dir);
  assert.equal(cfg.configPath, null);
  assert.deepEqual(cfg.send, DEFAULT_SEND);
  assert.ok(!cfg.policy.allowsNumber('420777123456'));
  assert.equal(cfg.host, '127.0.0.1');
  assert.equal(cfg.dataDir, join(dir, '.wa-data'));
});

test('config: reads wa-mcp.json and validates it', () => {
  const dir = mkdtempSync(join(tmpdir(), 'wa-cfg-'));
  writeFileSync(join(dir, 'wa-mcp.json'), JSON.stringify({ numbers: { allow: ['+420*'] }, send: { enabled: true } }));
  const cfg = loadConfig({ WA_TOKEN: 't' }, dir);
  assert.ok(cfg.policy.allowsNumber('420777123456'));
  assert.equal(cfg.send.enabled, true);
  assert.equal(cfg.send.perMinute, DEFAULT_SEND.perMinute);
  writeFileSync(join(dir, 'bad.json'), JSON.stringify({ numbers: { allow: '+420*' } }));
  assert.throws(() => loadConfig({ WA_CONFIG: 'bad.json' }, dir), /must be a list of strings/);
  assert.throws(() => loadConfig({ WA_CONFIG: 'missing.json' }, dir), /missing file/);
  writeFileSync(join(dir, 'bad2.json'), JSON.stringify({ send: { perMinute: -1 } }));
  assert.throws(() => loadConfig({ WA_CONFIG: 'bad2.json' }, dir), /send.perMinute/);
});
