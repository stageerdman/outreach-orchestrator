# WhatsApp MCP — wiki

Durable facts about `packages/whatsapp-mcp` (npm name `whatsapp-mcp-scoped`,
command `wa-mcp`).

## Why Node + Baileys, not Go + whatsmeow
The research recommended a Go binary on whatsmeow. This studio's shell refuses
the Go toolchain, so we couldn't build or test Go here. We built the package
on Baileys (Node) instead, which has the same features: QR or pairing-code
login, history sync, lid ↔ phone mapping, groups, and sending. Every Baileys
call goes through `src/whatsapp/baileys.js` and `src/whatsapp/client.js`. To
swap the library later, change those two files and nothing else.

## Shape
- `service/service.js` holds every operation and every access check. The MCP
  server (`mcp/server.js`) and the HTTP API (`http/server.js`) only call
  tools through a backend (`backend.js` runs them locally; `remote.js`
  forwards them to a running API).
- Access needs both the config policy (`access/policy.js`, default deny,
  deny wins) and the session scope (`access/scope.js`). A scope that asks for
  more than the policy allows is refused in full.
- Access is checked before existence, so a refused number or group never
  reveals whether it exists.
- Only one process may hold the WhatsApp connection. To run several MCP
  sessions together, run `wa-mcp api` once and set `WA_API_URL` for them.

## Disappearing messages
- `whatsapp/ephemeral.js` (pure) turns WhatsApp data into facts
  `{chat, seconds, by, changedAt, at, source}`. Sources: setting notices
  (`protocolMessage` type 3/4, stub 72), chat metadata (only when it has
  `ephemeralSettingTimestamp`), group metadata (`ephemeralDuration`, fetched
  on connect), and `contextInfo.expiration` on messages.
- The store (`ephemeral` table) keeps one row per chat jid. The newest fact
  (`at`) wins; an older one is ignored. For the same timer, the newest known
  "who/when" is kept. `recordEphemeral` returns the row only when the timer is
  new or changed; the client then emits `ephemeral`, the service sends SSE
  `disappearing` if the chat is in scope.
- A person's phone and lid chats are merged: the newest row across them wins.
- **The gap:** a timer set before linking, in a quiet chat, is `unknown` until
  a notice, metadata or a message with a timer arrives. A message without a
  timer never proves `off` (clients may omit it).
- Sends pass the known timer to Baileys (`ephemeralExpiration`); with
  `unknown` they send a normal message.

## Publishing
`npm run publish-branch` (in the package folder) commits the package folder,
as committed at HEAD, to the root of the `whatsapp-mcp` branch on origin. It
only ever adds commits on top, never force-pushes. Other projects install it
with `npm install github:stageerdman/outreach-orchestrator#whatsapp-mcp`.

## Gotchas
- Never import `baileys` or `qrcode` at module top level in code that tests
  load: they are imported lazily, so tests run without network or native
  dependencies.
- stdout belongs to the MCP protocol. All logs go to stderr.
- Node ≥ 22.13 (for `node:sqlite` without a flag).
