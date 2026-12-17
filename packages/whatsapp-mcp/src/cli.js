// Command line: `wa-mcp <command>`. Each command is a thin edge over the
// runtime; all output for people goes to stderr except `status` (stdout JSON)
// and `mcp`, where stdout is the protocol.
import { once } from 'node:events';
import { parseArgs } from 'node:util';
import { loadConfig } from './config.js';
import { createRuntime } from './runtime.js';
import { remoteBackend } from './remote.js';
import { serveMcp } from './mcp/server.js';
import { createHttpApi } from './http/server.js';
import { qrTerminal } from './qr.js';
import { WaError } from './errors.js';
import { logger } from './log.js';

const log = logger('cli');
const CONNECT_WAIT_MS = 20_000;
const LOGIN_WAIT_MS = 3 * 60_000;

const HELP = `wa-mcp - WhatsApp as an MCP server and HTTP API, limited to allowed numbers and groups

Usage:
  wa-mcp login [--code +420777123456]   link WhatsApp (QR in the terminal, or a pairing code)
  wa-mcp status                         print the connection state as JSON
  wa-mcp logout                         unlink this device and delete the session
  wa-mcp mcp --scope "+420...,group:X"  MCP server on stdio for this scope
  wa-mcp api                            HTTP API on WA_HOST:WA_PORT (needs WA_TOKEN)

Settings: wa-mcp.json (or WA_CONFIG) for allow/deny lists and sending;
env WA_DATA_DIR, WA_TOKEN, WA_HOST, WA_PORT, WA_SCOPE, WA_API_URL, WA_LOG_LEVEL.`;

const say = (text) => process.stderr.write(text + '\n');

// Resolves once the client reaches `state`, or rejects after `ms`.
function waitForState(client, state, ms) {
  if (client.state === state) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => done(new WaError('TIMEOUT', 504, `WhatsApp did not reach "${state}" within ${ms / 1000} s (now: ${client.state})`)), ms);
    const onState = (s) => s === state && done();
    const onLoggedOut = () => state !== 'logged_out' && done(new WaError('LOGGED_OUT', 409, 'WhatsApp logged this device out'));
    function done(err) {
      clearTimeout(timer);
      client.off('state', onState);
      client.off('logged_out', onLoggedOut);
      err ? reject(err) : resolve();
    }
    client.on('state', onState);
    client.on('logged_out', onLoggedOut);
  });
}

async function withRuntime(config, fn) {
  const rt = createRuntime(config);
  await rt.start();
  try {
    return await fn(rt);
  } finally {
    rt.stop();
  }
}

const commands = {
  async login(config, { code }) {
    await withRuntime(config, async ({ client }) => {
      const showQr = async (qr) => say(`Scan in WhatsApp > Settings > Linked devices > Link a device:\n${await qrTerminal(qr)}`);
      // Every QR (the first and each refresh) arrives as a 'qr' event.
      if (!code) client.on('qr', (qr) => showQr(qr).catch((err) => log.error('Drawing the QR failed', { err })));
      const result = await client.login(code ? { method: 'code', phone: code } : { method: 'qr' });
      if (result.state === 'open') return say(`Already logged in as +${result.phone}`);
      if (result.code) say(`On the phone: WhatsApp > Linked devices > Link with phone number, enter: ${result.code}`);
      await waitForState(client, 'open', LOGIN_WAIT_MS);
      say(`Logged in as +${client.status().phone}. The session is saved in ${config.dataDir}`);
    });
  },

  async status(config) {
    await withRuntime(config, async ({ client, service }) => {
      if (client.state === 'connecting') await waitForState(client, 'open', CONNECT_WAIT_MS).catch(() => {});
      const { qr, ...status } = service.status(); // the raw QR is noise here
      process.stdout.write(JSON.stringify(status, null, 2) + '\n');
    });
  },

  async logout(config) {
    await withRuntime(config, async ({ client }) => {
      if (client.state === 'connecting') await waitForState(client, 'open', CONNECT_WAIT_MS).catch(() => {});
      await client.logout();
      say('Logged out; the saved session is deleted.');
    });
  },

  async mcp(config, { scope }) {
    const declared = scope ?? config.scope;
    if (config.apiUrl) {
      await serveMcp({ backend: remoteBackend({ apiUrl: config.apiUrl, token: config.token }), scope: declared });
      return;
    }
    await withRuntime(config, ({ backend }) => serveMcp({ backend, scope: declared }));
  },

  async api(config) {
    const rt = createRuntime(config);
    const server = createHttpApi({ backend: rt.backend, service: rt.service, token: config.token });
    await rt.start();
    server.listen(config.port, config.host);
    await once(server, 'listening');
    say(`WhatsApp API on http://${config.host}:${config.port}/v1 (state: ${rt.client.state})`);
    const shutdown = () => {
      server.close();
      server.closeAllConnections();
      rt.stop();
    };
    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
    await once(server, 'close');
  },
};

export async function main(argv = process.argv.slice(2)) {
  const { positionals, values } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: { scope: { type: 'string' }, code: { type: 'string' }, help: { type: 'boolean', short: 'h' } },
  });
  const command = commands[positionals[0]];
  if (!command || values.help) {
    say(HELP);
    return positionals[0] && !values.help ? 2 : 0;
  }
  try {
    await command(loadConfig(), values);
    return 0;
  } catch (err) {
    say(`wa-mcp ${positionals[0]}: ${err.message}`);
    if (!(err instanceof WaError)) log.error('Command failed', { command: positionals[0], err });
    return 1;
  }
}
