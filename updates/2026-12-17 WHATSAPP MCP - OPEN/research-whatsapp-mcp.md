# WhatsApp in Outreach today + the stack for a standalone WhatsApp MCP & API

Research for the feature "Standalone WhatsApp MCP & API" (2026-12-17).

## 1. How the app uses WhatsApp today

**Provider:** the third-party `whatsapp-mcp` bridge (lharries/whatsapp-mcp, MIT), a Go
program built on **whatsmeow** (MPL-2.0), the unofficial WhatsApp Web multi-device
protocol library. Cloned into `vendor/whatsapp-mcp` (gitignored) and patched with
`patches/whatsapp-bridge.patch`. The upstream Python MCP server is **not used**.

| # | Capability | Where | How |
|---|---|---|---|
| 1 | Login / session | bridge `main.go`, `macos/main.swift`, README | QR printed in a terminal on first run; session kept in `store/whatsapp.db` (whatsmeow sqlstore). Logged out = quit the app, run the bridge in Terminal, scan again. No QR in the UI. |
| 2 | Process lifecycle | `macos/main.swift` | Outreach.app starts the bridge if `:8080/api/history` doesn't answer, stops it on quit. Bridge only runs while the app is open (issues.txt). |
| 3 | Keeping the client current | patch | whatsmeow bumped to latest: WhatsApp rejects old clients with "Client outdated (405)". Recurring chore. |
| 4 | Reading messages | `lib/whatsapp.js` `whatsappSession` | Reads the bridge's `store/messages.db` **read-only** (`node:sqlite`), one query for all CRM people's chats; normalized to `{channel, id, at, fromMe, text}`; media shown as `[image]` etc. |
| 5 | Find chats by phone number | `whatsappJids`, `jidIndex`, `lidMap` | digits → `<digits>@s.whatsapp.net` **plus** every `<lid>@lid` mapped to that phone in `whatsapp.db` → `whatsmeow_lid_map` (358 of 424 chats were lid-only). A shared number can belong to several people. |
| 6 | "Is this number on WhatsApp?" | `whatsappKnown` | Heuristic: a lid or a chat exists. Wrong for brand-new leads. Real fix = whatsmeow `IsOnWhatsApp` (never built). |
| 7 | Live updates | `whatsappWatch` | Polls `MAX(rowid)` of `messages` every 1 s; on change reads distinct chat_jids → `whatsappOwners` → re-collects those people → SSE. |
| 8 | Older history (backfill) | `whatsappBackfill` + patched `POST /api/history` | Per CRM chat: asks the phone for 50 messages before the oldest stored (`BuildHistorySyncRequest` + `SendPeerMessage`, ON_DEMAND sync, 20 s timeout). ≤5 pages per run; "complete" when a page brings <25; re-asked after 12 h. State in app cache `wa_complete`, `wa_asked`. |
| 9 | Sending | `openWhatsApp` in `lib/whatsapp.js`, used by `lib/assistant.js` | **No API send.** Opens `whatsapp://send?phone=…&text=…`; the user presses send. Counted as sent at open (issues.txt). Decision 2026-11-12: keep it hand-off to lower ban risk; API send only opt-in. |
| 10 | Groups | — | **Not supported.** Only 1:1 chats matched (issues.txt). Bridge stores group messages but the app ignores them. |
| 11 | Follow-ups | `lib/playbooks.js`, `assistant.js`, `scenario.js` | Channel "whatsapp" steps; follow-up position from WhatsApp history; drafts only offered on WhatsApp if #6 says yes. Pure app logic — **not** a WhatsApp capability. |
| 12 | Status / connections | `server.js /api/status`, `lib/connections.js` | `whatsappConfigured()` = messages.db exists; errors surfaced per source; chat count. |
| 13 | Data stored | bridge `store/` | `messages.db` (chats, messages: id, chat_jid, sender, content, timestamp, is_from_me, media_type/filename/url/keys) and `whatsapp.db` (keys, session, contacts, lid map). App never writes to either. Message content never committed. |

**Unused bridge capabilities:** `POST /api/send` (text/file to phone or group JID),
`POST /api/download` (media). Upstream MCP tools (Python) also unused.

**Pain points worth designing away:** terminal-only QR login; client goes stale
(405) unless rebuilt; a vendored repo + patch; consumers coupled to the bridge's
SQLite schema; heuristic "has WhatsApp"; no groups; polling for new messages;
no access control (whoever reaches :8080 or the DB sees every chat).

## 2. Options compared

| | **whatsmeow (Go)** — today | Baileys (Node) | whatsapp-web.js (Puppeteer) | **Official Cloud API** |
|---|---|---|---|---|
| Reads your existing personal chats/history | Yes (history sync + on-demand) | Yes | Yes (what the browser has) | **No** — only messages after onboarding, business number only |
| Login | QR or phone pairing code, linked device; session in SQLite | QR/pairing code; auth state you persist | QR in headless Chrome; heavy | Meta business verification, tokens; no QR |
| Reliability | Highest of the unofficial ones: powers mautrix-whatsapp, frequent updates, single static binary | Popular, but fork churn (original repo pulled), reports of session drops at scale | Breaks on WhatsApp Web UI changes; ~300 MB Chromium | Highest (official, SLA) |
| Groups | Full: list, info, participants, send, history | Full | Full | Groups API: Official Business Accounts only, max 8 participants, join by invite link |
| lid ↔ phone mapping | Built-in (`lid_map`, already relied on) | Yes (newer versions) | Partial | n/a |
| Send rules | Free-form any time | Same | Same | Free-form only within 24 h of the customer's last message; templates (approved, paid) otherwise |
| ToS / ban risk | Unofficial — ban risk, higher when sending in bulk | Same | Same | None |
| Reuse | One binary, any language talks HTTP/MCP | npm package, Node only | Node only, needs Chromium | Any language, HTTP |

Sources: Meta Groups API docs (developers.facebook.com/documentation/business-messaging/whatsapp/groups/),
library roundups 2026 (whatsapp.checkleaked.cc, whatsmeow-node comparison — vendor material, read with care),
our own notes in `updates/2026-11-11 PROTOTYPE - CLOSED/wiki.md` and `updates/2026-11-12 PRODUCT - OPEN/wiki.md`.

## 3. First principles

The job: *a program (an AI or an app) asks "what did this number / group say?" and
"send this to that number / group", and only sees what it's allowed to see.*
The only path that reads a **personal** account's real chats and groups is a linked
device (WhatsApp Web protocol). The Cloud API can't do the core job (no history,
no personal number, 8-person groups, 24 h rule), so it is not the base — at most a
later second backend behind the same tool names.

Delete: the Python MCP layer, the vendored repo + patch, consumers reading SQLite
directly, terminal QR, polling, and the 1 s DB watcher. Keep: whatsmeow, SQLite store,
on-demand history, lid mapping.

## 4. Recommended stack

**One Go binary, `wa` (our own small codebase, not a fork of whatsapp-mcp), on whatsmeow.**

- **whatsmeow** pinned to latest, updated by a monthly CI/dependabot rebuild (the 405 lesson).
- **Store:** SQLite (whatsmeow's session store + our own messages/chats/lid tables, WAL mode). One data dir, set by `WA_DATA_DIR`.
- **Two faces, same core:**
  - **MCP** over stdio (for Claude Code/Desktop: `"command": "wa", "args": ["mcp"]`) and streamable HTTP.
  - **REST + SSE** on `WA_PORT` (`/v1/...`, `GET /v1/events` for new messages) for apps like Outreach. Token auth (`WA_TOKEN`), localhost bind by default.
- **Login management:** `wa login` shows the QR in the terminal; the API serves it too (`GET /v1/login/qr` as PNG/text, or a phone-number pairing code), plus `status`, `logout`. Auto-reconnect with backoff; `logged_out` event when WhatsApp unlinks the device.
- **Access control first (allowlists):** a config file (`wa.yaml`) with `read:` and `send:` lists of phone numbers (E.164) and group JIDs / names. Deny by default; every tool filters by it; phone allowlist matches both `@s.whatsapp.net` and mapped `@lid` chats. Sending off by default (`send: []`), plus a rate limit — this keeps the ban risk where Outreach chose to keep it.
- **Handoff send kept** as a tool (`whatsapp://` link) for apps that want the human to press send.
- **Distribution:** GitHub releases (macOS arm64/x64, Linux, Windows) + `go install`; README with a 3-line Claude MCP config. Its own repo, so any project reuses it unchanged.
- **Outreach migration (later item):** swap `lib/whatsapp.js` from SQLite reads to the REST API (history by phone, SSE instead of polling, `/v1/history/request` instead of the patch); drop `vendor/` + `patches/`.

## 5. Tools the MCP should expose

Every tool respects the allowlist; `to` / `chat` accept a phone number (any format,
country code required), a group JID, or an allowlisted group name.

| Tool | Does | Replaces today |
|---|---|---|
| `whatsapp_status` | logged in?, connected?, own number, last message time, history sync progress | `whatsappConfigured` |
| `whatsapp_login` | starts pairing; returns QR (image + text) or a pairing code for a phone number | terminal QR |
| `whatsapp_logout` | unlinks the device | — |
| `check_numbers` | numbers → on WhatsApp? + their JIDs (phone + lid), via `IsOnWhatsApp` | `whatsappKnown` heuristic |
| `list_chats` | allowlisted chats, newest first: name, jid, phone, is_group, last message, unread | — |
| `get_messages` | messages of one number or group: `since`, `before`, `limit`; merges phone + lid chats | `whatsappSession` |
| `search_messages` | text search across allowlisted chats (optionally one chat, date range) | — |
| `get_new_messages` | everything after a cursor (for agents without SSE) | `whatsappWatch` |
| `request_older_history` | asks the phone for up to 50 older messages of a chat; reports received / complete / timeout | patched `/api/history` + backfill |
| `list_groups` | allowlisted groups: name, jid, participant count | — (groups unsupported) |
| `get_group` | group info + participants (phones where known) | — |
| `send_message` | text to a number or group (needs `send` allowlist), optional reply-to | `openWhatsApp` (hand-off) |
| `send_file` | image/document/audio with caption | — |
| `download_media` | a message's media to a file, returns the path | bridge `/api/download` |
| `compose_link` | `whatsapp://send?phone&text` / `https://wa.me/...` hand-off link, no account action | `whatsappLink` |

REST mirrors these 1:1 under `/v1/` plus `GET /v1/events` (SSE: `message`, `receipt`,
`connected`, `logged_out`, `history_sync`).

Out of scope for v1 (add when someone needs them): reactions, edits/deletes, read
receipts as tool, creating groups, status/stories, calls, Cloud API backend.

## 6. Risks

- Unofficial protocol: account ban risk, highest with bulk or cold sends. Mitigations: send allowlist off by default, rate limit, human hand-off link.
- WhatsApp protocol changes: whatsmeow usually fixes within days; we must rebuild and release quickly (CI).
- Private data: the data dir holds every message; never in git, token on the API, localhost by default.
