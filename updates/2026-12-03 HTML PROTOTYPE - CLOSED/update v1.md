# HTML prototype — update v1 (CLOSED)

## Goal
ONE self-contained file, `marketing/prototype/outreach-prototype.html`, that
opens with a double-click (file://, no server, no network) and lets a viewer
try the app on dummy data: browse conversations across WhatsApp and email, see
the AI draft a reply, redo it with a note, send it, and see follow-ups.

## Approach (decided)
- **The real UI, not a copy.** A build script (`marketing/prototype/build.js`)
  reads `public/index.html`, inlines `public/resolve.js` and `public/sent.js`
  into its module script (imports removed, `export` dropped), and injects one
  `<script>` *before* it: a fake in-page backend. It replaces `fetch('/api/…')`,
  `EventSource('/api/events')` and `navigator.sendBeacon` with handlers over
  dummy data. The design is identical by construction, and a rebuild picks up
  every UI change.
- **Dummy data in one block** (`marketing/prototype/data.js`, inlined): the
  loop video's cast (Daniel Hart, Tom Becker, Lukas Weber, Adam Novak, Chris
  Moll, Petr Sova, …), with times relative to "now" so the list always looks
  fresh. Fake people only; no real names, numbers or messages.
- **Fake AI**: a draft takes ~1.5 s ("generating" → "pending", via SSE
  `requests`), then a canned text per person; a note ("shorter", "warmer",
  "mention the payment plan"…) picks a matching rewrite. Send = the message
  joins the history (email right away; WhatsApp shows "opened in WhatsApp").
  The Copilot answers with a canned reply and a new draft version.
- No fonts or images to fetch: the app uses the system font stack and inline SVG.

## Phases
### 1. Map the UI's API use — Shutter
- Every `api()` call and SSE event `public/index.html` needs, with the shapes
  from `server.js` and `lib/` (chats, people, history + scenario, requests,
  copilot, templates, playbooks, personal, connections, settings, status).
- Done when the list is in `wiki.md`.

### 2. Fake backend + dummy data — Shutter
- `data.js` (one clear block) and `fake-api.js` (routes → handlers, an
  in-memory event bus for SSE), `build.js` → the single file.
- Done when Messages, a chat, the scenario line and a draft render with no
  console errors.

### 3. Flows — Shutter
- Draft (✨ / scenario line), redo with a note (× with note / composer note),
  edit in place, send (email + WhatsApp), discard, follow-ups (Tasks view,
  scenario "step n of N", due dates), mark unread, the Copilot, and the other
  sections (Templates, Playbooks, You, Connections, Settings) showing tidy data.
- Done when every main flow clicks through in Chrome and Safari from file://.

### 4. Check and ship — Shutter
- Playwright script opens the file offline (network blocked), clicks each flow,
  fails on any console error or request; screenshots checked by eye.
- Commit, note the absolute path, README on how to rebuild.

## Status
- 2026-12-03: roadmap written (Shutter). Next: phase 1.
- 2026-12-03: phases 1–4 done (Shutter). API map in `wiki.md`; `data.js`,
  `fake-api.js`, `build.js` produce `marketing/prototype/outreach-prototype.html`
  (≈262 KB, one file). `check.js` clicks every flow offline (network blocked)
  in Chromium and WebKit with no errors; every screenshot checked by eye. Fixes on
  the way: learned playbook changes needed before/after (filled from the
  playbooks), older messages now keep fixed clock times. How to rebuild:
  `marketing/prototype/README.md`.
