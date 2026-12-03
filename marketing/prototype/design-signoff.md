# Design sign-off: prototype vs real app

**Verdict: SIGNED OFF. The design is identical.**

All 14 rows in `design-diff.md` are fixed, and the two items found at sign-off (A and B below) were fixed during integration and re-checked:
- **A fixed:** every portrait row in `data.js` now has `evidence` quotes taken from Anna's own sent messages in the dummy threads. Checked in Chromium: all 9 rows on the You screen open to quotes, and none open empty.
- **B fixed:** the title rename is gone from `build.js`. The tab now reads "Outreach", the same as the app.
- `npm run check --prefix marketing/prototype` passes after rebuilding: every flow is clean, with no network.

## Items found at sign-off (now fixed)

### A. You: opening a portrait row shows an empty panel
- **Real app:** every portrait row (models, heuristics, values, never, tensions, conversation) has `evidence` quotes. Opening a row shows them (`public/index.html`, `item()` renders `quotes(x.evidence)` inside the opened `<details>`).
- **Prototype:** only `models[0]` has `evidence` (`marketing/prototype/data.js` line 173). The "What I stand for" values rows have nothing else to show, so opening one shows **an empty panel**. That click leads nowhere. The other rows open with no quotes, which the app never does. `compare.js` shape diff confirms it: the real data has `.values[].evidence`, `.heuristics[].evidence` and so on.
- **Fix:** add 1–2 `evidence: [{ quote, label }]` entries to every item in `heuristics`, `values`, `never`, `tensions` and `conversation` in `data.js`, the same shape as `models[0]`. Use quotes from the dummy threads (e.g. "to Tom Becker").

### B. The browser tab is labelled "Outreach — prototype"
- **Real app:** `<title>Outreach</title>`.
- **Prototype:** `build.js` line 41 renames it to "Outreach — prototype". That's a leftover demo label, and it's the only place the look differs from the app.
- **Fix:** delete line 41 in `build.js` and rebuild. (If the file needs to say it's a prototype, the file name already does.)

## What I checked

| Check | Result |
|---|---|
| `npm run check --prefix marketing/prototype` (Chromium) | Passes |
| `ENGINE=webkit node marketing/prototype/check.js` (Safari engine) | Passes |
| Opens offline (`file://`, no network requests) | Yes |
| Committed `outreach-prototype.html` = fresh `node build.js` output | Byte-identical |
| `node compare.js`: computed styles, 7 screens, light + dark | No differences |
| Real app (local, port 3527) and prototype screenshots side by side, all 7 screens | Same layout, components and controls |

Row by row (screenshots in `shots/compare/`, refreshed today):

| # | Screen | Element | Matches? |
|---|---|---|---|
| 1 | Tasks | Sentence-case group headers ("Follow-ups", "To be booked") | Yes |
| 2 | Messages | Meeting-offer draft for Lukas with "Written freely" reasoning | Yes |
| 3 | You | "… moments and … draft corrections" from `basis.used` | Yes |
| 4 | You | "Does it help?" block (blind test, unedited rate) | Yes |
| 5 | You | Question "Example" is a full sentence | Yes |
| 6 | Connections / You | Per-channel people counts shape | Yes |
| 7 | Tasks | "To be booked" dot is purple | Yes |
| 8 | Templates | `<div>` line body, no paragraph gaps; WhatsApp templates name only | Yes |
| 9 | Playbooks | "Any stage" group with "No reply (universal)" | Yes |
| 10 | You | First-person identity, 3 lines | Yes |
| 11 | You | 3 open questions, 4 options each, badge 3 | Yes |
| 12 | Connections | "ResultsON", "Google Calendar", app descriptions | Yes |
| 13 | Connections | "6 contacts", "6 chats", "3 threads", "8 events this week" | Yes |
| 14 | Settings | Sonnet / Opus / Fable / Haiku; full default prompts; full style guide | Yes |

Extras / second ways / motion: none found. Markup, CSS, icons and motion are the app's own `public/index.html`, inlined at build time, so the prototype has no extra buttons, banners or animations. The Tasks status line ("People: sample data · Email off · WhatsApp off") shows in the local real app only because that app isn't connected. It's the same code, and it hides when everything is live, as it does in the prototype.

## Accepted (watch items, not open)
- `data.js` `connectReply` ("In this prototype the connections are simulated…") only shows if a viewer tries to connect a source. It's honest and stops people expecting a real login. Keep it to that one spot.
- `stepsBefore` exists only in the prototype data. `fake-api.js` expands it into the server's before/after shape, so nothing different reaches the UI.
- Other shape differences are fields the UI never renders, or error states.
- Content differences (English dummy people vs real Czech data, counts, relative dates, "All 4 live") come from state, not design.

## To sign off
Fix A and B, rebuild, run `npm run check --prefix marketing/prototype`, and send it back. I'll check that the values rows open to quotes, that every portrait row shows evidence, and that the tab says "Outreach". Then I sign.
