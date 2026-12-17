# WHATSAPP MCP — update v2: disappearing messages

## Goal
`packages/whatsapp-mcp` knows, per chat and group, whether disappearing
messages are on: on / off / unknown, the timer (24h, 7d, 90d or another
length), who changed it and when. Callers see it in chat and group info (MCP
tools and the HTTP API), get an SSE event when it changes, and get a clear
flag/warning when they read or send in a chat where messages vanish. All of it
respects the allowlist and session scope.

## Design
- **Sources, strongest first:** (1) the setting-change notice
  (`protocolMessage` type `EPHEMERAL_SETTING`, 1:1 and groups — Baileys turns
  group `ephemeral`/`not_ephemeral` notifications into the same shape; the
  author is the sender); (2) chat metadata (`ephemeralExpiration` +
  `ephemeralSettingTimestamp` from history sync / `chats.update`; group
  metadata `ephemeralDuration`); (3) the expiration carried on a message
  (`contextInfo.expiration`) — proves the timer was on when it was sent.
- **Pure detector** `src/whatsapp/ephemeral.js`: raw message → setting notice
  or observed expiration; seconds → label (`24h` / `7d` / `90d` / `Ns`).
- **Store:** table `ephemeral (chat, seconds, changed_by, changed_at,
  seen_at, source)`; a newer fact replaces an older one, never the reverse.
- **Client:** records every source into the store, emits `ephemeral` when the
  stored state changes.
- **Service:** `disappearing: {state, seconds, timer, changedBy, changedAt,
  source}` on chat/group info, a `disappearing` warning on read and send
  results, SSE `disappearing` filtered by scope.
- **The gap:** a timer set before we connected and never seen again in a
  notice, metadata or a message is `unknown`, never `off`.

## Phased roadmap
### Phase 1 — detection core
- `ephemeral.js` (pure) + store table and queries
- **Tests:** notice parsing (1:1, group, off), expiration on messages and
  wrappers, labels, store keeps the newest fact

### Phase 2 — client wiring
- notices, message expirations, chat and group metadata → store; `ephemeral`
  event on change
- **Tests:** fake socket: notice on → event + stored; metadata; stale facts
  ignored

### Phase 3 — service, tools, API, events
- chat/group info, read/send warnings, SSE `disappearing` in scope only
- **Tests:** service (unknown / on / off, scope filter on the event), HTTP SSE

### Phase 4 — docs + ship
- README section, wiki (sources, the unknown gap), all tests, commit, push

## Status
- 2026-12-17: roadmap written; phase 1 starting.
- 2026-12-17: phases 1–4 done. Detection core, client wiring, service/tools/
  API/SSE, tests (`test/ephemeral.test.js`, client, service, HTTP SSE; 60
  pass), README "Disappearing messages" section and wiki. Pushed.
