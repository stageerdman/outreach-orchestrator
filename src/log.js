// One logger for the whole package. Writes JSON lines to stderr only:
// stdout belongs to the MCP protocol and must never carry anything else.
import { randomUUID } from 'node:crypto';

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, silent: 100 };

function threshold() {
  return LEVELS[process.env.WA_LOG_LEVEL] ?? LEVELS.info;
}

function errorFields(err) {
  if (!err) return {};
  return { error: err.message, code: err.code, stack: err.code ? undefined : err.stack };
}

function write(level, module, msg, fields) {
  if (LEVELS[level] < threshold()) return;
  const { err, ...rest } = fields || {};
  const line = { t: new Date().toISOString(), level, module, msg, ...rest, ...errorFields(err) };
  process.stderr.write(JSON.stringify(line) + '\n');
}

export function logger(module) {
  return {
    debug: (msg, fields) => write('debug', module, msg, fields),
    info: (msg, fields) => write('info', module, msg, fields),
    warn: (msg, fields) => write('warn', module, msg, fields),
    error: (msg, fields) => write('error', module, msg, fields),
  };
}

export function newTraceId() {
  return randomUUID().slice(0, 8);
}
