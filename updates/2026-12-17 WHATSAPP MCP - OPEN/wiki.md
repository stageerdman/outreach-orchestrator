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
