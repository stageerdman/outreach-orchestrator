# whatsapp-mcp-scoped

Your personal WhatsApp account as an **MCP server** (for Claude and other AI
tools) and a small **HTTP API** (for your apps), with access limited to the
numbers and groups you allow.

- **Log in** with a QR code or a pairing code. The session is saved, reconnects
  on its own, and can be checked (`status`) or removed (`logout`).
- **Read** chats and messages by phone number, search them, list and read
  groups, ask the phone for older history, and check which numbers have WhatsApp.
- **Send** text messages, if you turn sending on. Sending is rate-limited.
  `whatsapp_compose_link` builds a `wa.me` link a person can review and send
  themselves, and it works with sending off.
- **Two access checks.** Your config file decides which numbers and groups can
  be reached at all (everything else is denied by default). On top of that, every
  session **declares up front** which numbers and groups it needs. Anything
  outside both is refused.

Built on [Baileys](https://github.com/WhiskeySockets/Baileys) (WhatsApp Web
protocol), with SQLite (`node:sqlite`) for storage. Needs **Node 22.13 or newer**.

> WhatsApp does not officially allow unofficial clients. Linking an account
> this way carries a small risk of being banned, and the risk is higher when
> sending. Leave sending off unless you need it, and keep the rate limits low.

## Install

**From GitHub** (into any Node project):

```sh
npm install github:stageerdman/outreach-orchestrator#whatsapp-mcp
```

The repository is private, so your git needs access to it (a logged-in `gh`,
or an SSH key).

**From a local copy** (copy the `packages/whatsapp-mcp` folder anywhere):

```sh
npm install /path/to/whatsapp-mcp
```

Either way you get the `wa-mcp` command (`npx wa-mcp --help`).

## Set up in 3 steps

**1. Say what may be reached.** Create `wa-mcp.json` in your project folder (or
point `WA_CONFIG` to it). Copy `wa-mcp.example.json` to start:

```json
{
  "numbers": { "allow": ["+420*"], "deny": ["+420777000000"] },
  "groups":  { "allow": ["Family", "120363012345678901@g.us"], "deny": [] },
  "send":    { "enabled": false, "perMinute": 5, "perHour": 60, "minGapSeconds": 10 }
}
```

**2. Keep the session out of git.** The login is saved in `WA_DATA_DIR`
(default `./.wa-data`). Anyone with that folder can use your WhatsApp. Add it
to `.gitignore`:

```sh
echo ".wa-data/" >> .gitignore
```

**3. Link WhatsApp** (once):

```sh
npx wa-mcp login                      # shows a QR: WhatsApp > Settings > Linked devices > Link a device
npx wa-mcp login --code +420777123456 # or: prints a code to enter under "Link with phone number"
npx wa-mcp status                     # {"state": "open", "phone": "420777123456", ...}
npx wa-mcp logout                     # unlink and delete the saved session
```

If WhatsApp unlinks the device later, `status` shows `logged_out`. Run
`login` again to link it.

## Allowed numbers and groups

| Field | Patterns | Examples |
|---|---|---|
| `numbers.allow` / `numbers.deny` | everyone, a country or prefix, one number | `"*"`, `"+420*"`, `"+420777123456"` |
| `groups.allow` / `groups.deny` | every group, a group name (any case), a group id | `"*"`, `"Family"`, `"120363012345678901@g.us"` |
| `send` | sending on or off, and the limits | `enabled` (default `false`), `perMinute` (5), `perHour` (60), `minGapSeconds` (10) |

Rules:
- **Nothing is allowed by default.** With no config file, no number or group can be reached.
- **Deny wins** over allow.
- A session's **scope** is a comma list of numbers and groups, written as
  `"+420777123456,+420608*,group:Family"`. It must fit inside the config. If
  any part asks for more, the whole scope is refused, and the error lists every
  refused part.
- A session with no scope can only use `whatsapp_status`, `whatsapp_login`,
  `whatsapp_logout` and `whatsapp_scope`.

## Use it from Claude (MCP)

The MCP server speaks stdio. Pass the scope with `--scope` (or set `WA_SCOPE`).
Use absolute paths, because AI clients start the server from their own folder.

**Claude Code:**

```sh
claude mcp add whatsapp \
  -e WA_CONFIG=/abs/path/wa-mcp.json -e WA_DATA_DIR=/abs/path/.wa-data \
  -- npx wa-mcp mcp --scope "+420777123456,group:Family"
```

**Claude Desktop** (`claude_desktop_config.json`), or a project `.mcp.json`:

```json
{
  "mcpServers": {
    "whatsapp": {
      "command": "npx",
      "args": ["wa-mcp", "mcp", "--scope", "+420777123456,group:Family"],
      "env": {
        "WA_CONFIG": "/abs/path/wa-mcp.json",
        "WA_DATA_DIR": "/abs/path/.wa-data"
      }
    }
  }
}
```

If `npx` can't find `wa-mcp` from the client's folder, set `"command"` to
`"node"` and `"args"` to
`["/abs/path/node_modules/whatsapp-mcp-scoped/bin/wa-mcp.js", "mcp", "--scope", "..."]`.

**Only one process may hold the WhatsApp connection at a time.** To run several
MCP sessions together (each with its own scope), start the HTTP API once and
point the MCP servers at it with `WA_API_URL` and `WA_TOKEN`. Each MCP server
then forwards its calls to the API and keeps its own scope.

### Tools

| Tool | What it does |
|---|---|
| `whatsapp_status` | Connection state (`logged_out`, `waiting_for_qr`, `connecting`, `open`, `closed`), own number, sync progress, send settings |
| `whatsapp_login` | `method: "qr"` returns a QR (also as an image), `method: "code"` + `phone` returns a pairing code |
| `whatsapp_logout` | Unlink and delete the session |
| `whatsapp_scope` | This session's scope, the config lists, send settings |
| `whatsapp_check_numbers` | Which `phones` have WhatsApp |
| `whatsapp_list_chats` | Chats in scope, newest first, each with its `disappearing` setting |
| `whatsapp_get_messages` | Messages of one `chat` (a number like `+420777123456`, or `group:Name`), with `limit`, `before`, `after` |
| `whatsapp_search_messages` | Text search in one chat or in every chat in scope |
| `whatsapp_list_groups` / `whatsapp_get_group` | Groups in scope with their participants |
| `whatsapp_send_message` | Send `text` to `to`, optionally quoting `reply_to` (sending must be on) |
| `whatsapp_request_older_history` | Ask the phone for up to 50 older messages of a chat |
| `whatsapp_compose_link` | A `wa.me` link with the text filled in |

### Disappearing messages

Chats from `whatsapp_list_chats`, `whatsapp_list_groups`, `whatsapp_get_group`
and the `chat` of `whatsapp_get_messages` carry a `disappearing` field:

```json
{ "state": "on", "seconds": 604800, "timer": "7d", "changedBy": "+420777123456",
  "changedAt": "2026-12-17T09:00:00.000Z", "source": "notice" }
```

- `state` is `on`, `off` or `unknown`. `changedBy` is `"me"`, a phone number or
  `null`; `changedAt` may be `null` when WhatsApp did not say.
- In a chat where it is `on`, `whatsapp_get_messages` and
  `whatsapp_send_message` also return a `warning` sentence. A message you send
  there uses the chat's timer, so it vanishes like the rest.
- When the setting changes (or is first seen) in a chat in scope, the SSE
  stream sends `event: disappearing` with the chat and its new setting.
- **`unknown` means not seen yet.** The setting is learned from "turned
  on/off disappearing messages" notices, from chat and group metadata, and from
  the timer carried on messages. A timer set before this device was linked,
  in a quiet chat, stays `unknown` until one of those arrives. It is never
  reported as `off` without proof: a message without a timer does not prove
  the timer is off. Group metadata is fetched on connect, so groups are
  usually known right away.

## Use it from an app (HTTP API)

```sh
WA_TOKEN=change-me npx wa-mcp api     # http://127.0.0.1:3570/v1
```

Every request needs `Authorization: Bearer $WA_TOKEN`. Scoped calls also send
`X-WA-Scope`. The API listens only on this computer unless you change `WA_HOST`.

```sh
H="Authorization: Bearer change-me"
curl -H "$H" http://127.0.0.1:3570/v1/status
curl -H "$H" http://127.0.0.1:3570/v1/tools

curl -H "$H" -H "X-WA-Scope: +420777123456" -H "Content-Type: application/json" \
  -d '{"chat": "+420777123456", "limit": 20}' \
  http://127.0.0.1:3570/v1/tools/whatsapp_get_messages

curl -H "$H" -H "X-WA-Scope: group:Family" -H "Content-Type: application/json" \
  -d '{"to": "group:Family", "text": "Dinner at 7?"}' \
  http://127.0.0.1:3570/v1/tools/whatsapp_send_message

# Live events (Server-Sent Events): state first, then message / disappearing / state / logged_out
curl -N -H "$H" -H "X-WA-Scope: +420777123456,group:Family" http://127.0.0.1:3570/v1/events
```

`POST /v1/tools/<name>` takes the same arguments as the MCP tool of that name.
Errors come back as `{"error": {"code", "message", "details"}}`:

| Code | HTTP | Meaning |
|---|---|---|
| `BAD_INPUT` | 400 | Wrong arguments, or no scope declared |
| `UNAUTHORIZED` | 401 | Missing or wrong token |
| `ACCESS_DENIED` | 403 | Outside the scope or the config |
| `SEND_DISABLED` | 403 | `send.enabled` is false |
| `NOT_FOUND` | 404 | Unknown tool, chat or group |
| `NOT_LOGGED_IN` | 409 | WhatsApp is not connected. Run `wa-mcp login` |
| `RATE_LIMITED` | 429 | Too many sends. `details.retryAfterMs` says when to retry |
| `WHATSAPP_ERROR` | 502 | WhatsApp (or the remote API) failed |
| `INTERNAL` | 500 | A bug. The log line with the same `traceId` has the stack |

## Use it from code

```js
import { loadConfig, createRuntime } from 'whatsapp-mcp-scoped';

const rt = createRuntime(loadConfig());
await rt.start();
const scope = rt.service.scopeFor('+420777123456');
console.log(rt.service.getMessages(scope, { chat: '+420777123456', limit: 10 }));
rt.stop();
```

## Settings

| Env | Default | What |
|---|---|---|
| `WA_CONFIG` | `./wa-mcp.json` | Allow/deny lists and send settings |
| `WA_DATA_DIR` | `./.wa-data` | Saved session and the message store. **Secret: never commit it** |
| `WA_TOKEN` | none | API token, required by `wa-mcp api` and by MCP with `WA_API_URL` |
| `WA_HOST` / `WA_PORT` | `127.0.0.1` / `3570` | Where the API listens |
| `WA_API_URL` | none | Makes `wa-mcp mcp` forward to a running API |
| `WA_SCOPE` | none | Default scope for `wa-mcp mcp` |
| `WA_LOG_LEVEL` | `info` | `debug`, `info`, `warn`, `error`, `silent`. Logs are JSON lines on stderr |

## Develop

```sh
npm install
npm test        # node --test, no WhatsApp needed (fake client and socket)
```
