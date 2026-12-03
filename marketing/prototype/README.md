# Outreach — clickable prototype

`outreach-prototype.html` is the real app UI (`public/index.html`) in one
self-contained file, running on dummy data. Open it with a double-click: no
server, no network, no install. Everything is inlined (CSS, JS, icons).

What a viewer can do: browse conversations across WhatsApp and email, let the
AI draft a reply (✨), redo it with a note, ask the Copilot to change it, edit it
by hand, send it (email shows at once, WhatsApp after a moment), discard it,
see the follow-up ("step 2 of 2 due Mon"), mark a chat read or unread, and open
Tasks, Templates, Playbooks, You, Connections and Settings.

The state lives in memory: reload the page to start over.

## Files
- `data.js` — **all dummy data, in one block** (people, conversations, drafts,
  templates, playbooks, learned changes, questions, connections, settings).
  Change the story here only.
- `fake-api.js` — a tiny in-browser backend: answers the UI's `/api/*` calls
  and fakes the live event stream, with short "thinking" delays.
- `build.js` — inlines `public/index.html` + its modules + `data.js` +
  `fake-api.js` into `outreach-prototype.html`.
- `check.js` — opens the file in a headless browser with all network blocked,
  clicks through every flow and fails on any error or request. Screenshots go
  to `shots/` (not committed).

## Rebuild (after a UI change or new data)
```
npm install --prefix marketing/prototype     # once
npm run build --prefix marketing/prototype   # writes outreach-prototype.html
npm run check --prefix marketing/prototype   # build + click-through in Chromium
ENGINE=webkit node marketing/prototype/check.js   # same in Safari's engine
```
Checked in Chromium and WebKit (Safari's engine) via Playwright, from `file://`.
If the real UI calls a new endpoint, `fake-api.js` logs a `[prototype]` warning
and `check.js` fails: add a route for it there.
