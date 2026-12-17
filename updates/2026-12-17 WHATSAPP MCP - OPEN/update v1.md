# WHATSAPP MCP — update v1

## Goal
A standalone, reusable WhatsApp package — `packages/whatsapp-mcp` — that any
project installs with one command and uses as an **MCP server (stdio)** for AI
clients and a **small HTTP API** for apps. Scoped access is built in: a config
allowlist/denylist decides what is reachable at all, and every session/call
declares up front the numbers and groups it wants; anything else is refused.

Research: `research-whatsapp-mcp.md` (Elon). Decisions: `wiki.md`.

## Phased roadmap

### Phase 1 — Core (pure, no WhatsApp)  ✅
- phone/JID helpers, config loader (env + JSON, validated), error types, logger
- access policy (allow/deny, numbers + groups, wildcards) and session scope
  (declared ∩ policy, refused up front when it asks for more)
- send rate limiter (per minute / per hour / min gap)
- **Tests:** phone, config, policy, scope, rate limiter

### Phase 2 — Store + WhatsApp adapter  ✅
- `node:sqlite` store: chats, messages, groups, lid ↔ phone map (one data dir)
- Baileys adapter: connect, QR + pairing code, persisted session, status,
  logout, re-login, auto-reconnect with backoff, history sync → store,
  on-demand older history, groups metadata, `onWhatsApp`
- **Tests:** store queries (phone + lid merge, search, cursors), Baileys
  message normalization and event → store wiring with a fake socket

### Phase 3 — Service + faces  ✅
- one service with every operation, scoped and rate-limited
- tool table shared by both faces; MCP stdio server (JSON-RPC, hand-rolled,
  no SDK); HTTP API `/v1` (bearer token, localhost, scope header, SSE events);
  MCP can proxy to a running API so both share one WhatsApp connection
- CLI `wa-mcp` (`mcp`, `api`, `login`, `status`, `logout`)
- **Tests:** service with a fake client, MCP protocol over streams, HTTP API
  (auth, scope header, errors, SSE), MCP → API proxy

### Phase 4 — Docs, install proof, ship  ✅
- README: what it is, install (local path, GitHub branch), Claude Desktop /
  Claude Code config, API examples, allowlist config
- publish script: the package folder as its own branch on origin
  (`whatsapp-mcp`), installable with `npm install github:…#whatsapp-mcp`
- **Test:** fresh empty temp project, install from the README alone, run the
  MCP server, `initialize` + `tools/list` + `whatsapp_status` +
  `whatsapp_login` (a real QR from WhatsApp)

## Status
- 2026-12-17: roadmap written, phase 1 starting.
- 2026-12-17: phases 1–2 done (23 tests): store (`src/store.js`), Baileys
  boundary (`src/whatsapp/baileys.js`, lazy import), normalizer, client with
  QR/code login, backoff reconnect, 401/440/515 handling, history → store.
- 2026-12-17: phase 3 done (50 tests): service, MCP stdio, HTTP API + SSE,
  remote proxy, CLI.
- 2026-12-17: phase 4 done. README + `wa-mcp.example.json`; published to the
  `whatsapp-mcp` branch. Install proof in an empty project:
  `npm install github:stageerdman/outreach-orchestrator#whatsapp-mcp`, then
  `npx wa-mcp --help` and `status` worked. Over stdio MCP: `initialize`,
  `tools/list` (13 tools), a read in scope, a read outside the scope
  (`ACCESS_DENIED`), and a scope wider than the config (refused). Over the
  API: 401 without a token, status, list chats, 403 outside the scope, 403
  `SEND_DISABLED`. `whatsapp_login` got a real QR from WhatsApp (text and
  PNG). Not proven yet: a phone scan with a real account.

## Next (not in v1)
- Outreach moves `lib/whatsapp.js` onto the HTTP API (SSE instead of the 1 s
  DB poll, `request_older_history` instead of the bridge patch), then drops
  `vendor/` + `patches/`.
- send_file / download_media when a consumer needs them.
