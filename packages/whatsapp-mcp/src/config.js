// Settings come from environment variables plus one JSON file (the access
// lists and send limits). Secrets (the API token) only ever come from env.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { badInput } from './errors.js';
import { Policy } from './access/policy.js';

export const DEFAULT_SEND = { enabled: false, perMinute: 5, perHour: 60, minGapSeconds: 10 };
const DEFAULT_PORT = 3570;

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (err) {
    throw badInput(`Cannot read config file ${path}: ${err.message}`);
  }
}

function checkList(value, where) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.some((v) => typeof v !== 'string')) {
    throw badInput(`Config ${where} must be a list of strings`);
  }
  return value;
}

function checkSend(send = {}) {
  const merged = { ...DEFAULT_SEND, ...send };
  for (const key of ['perMinute', 'perHour', 'minGapSeconds']) {
    if (!Number.isFinite(merged[key]) || merged[key] < 0) throw badInput(`Config send.${key} must be a number >= 0`);
  }
  if (typeof merged.enabled !== 'boolean') throw badInput('Config send.enabled must be true or false');
  return merged;
}

export function parseConfigFile(json) {
  const lists = (key) => ({
    allow: checkList(json?.[key]?.allow, `${key}.allow`),
    deny: checkList(json?.[key]?.deny, `${key}.deny`),
  });
  const access = { numbers: lists('numbers'), groups: lists('groups') };
  return { access, policy: new Policy(access), send: checkSend(json?.send) };
}

export function loadConfig(env = process.env, cwd = process.cwd()) {
  const explicit = env.WA_CONFIG && resolve(cwd, env.WA_CONFIG);
  if (explicit && !existsSync(explicit)) throw badInput(`WA_CONFIG points to a missing file: ${explicit}`);
  const configPath = explicit || resolve(cwd, 'wa-mcp.json');
  const file = existsSync(configPath) ? readJson(configPath) : {};
  const port = Number(env.WA_PORT || DEFAULT_PORT);
  if (!Number.isInteger(port) || port <= 0) throw badInput(`WA_PORT is not a port: ${env.WA_PORT}`);
  return {
    ...parseConfigFile(file),
    configPath: existsSync(configPath) ? configPath : null,
    dataDir: resolve(cwd, env.WA_DATA_DIR || '.wa-data'),
    token: env.WA_TOKEN || null,
    host: env.WA_HOST || '127.0.0.1',
    port,
    apiUrl: env.WA_API_URL || null,
    scope: env.WA_SCOPE || '',
  };
}
