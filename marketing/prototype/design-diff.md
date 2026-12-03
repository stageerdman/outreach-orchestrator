# Design diff: prototype vs real app

`compare.js` opens the real app and `outreach-prototype.html` side by side at 1440×900, in light and dark mode, and captures all 7 screens (Messages, Tasks, Templates, Playbooks, You, Connections, Settings). It also compares the data each screen receives and the computed styles of key elements.

**Look and behaviour are identical by construction.** `build.js` inlines the real `public/index.html`, `resolve.js` and `sent.js` at build time, so CSS, markup, fonts, colours, spacing, icons, motion, hover and focus states are the app's own code, not copies. The model list and default prompts are now read from `lib/settings.js` at build time too, so they can't drift either.

So every difference found was **data**: the dummy data or fake API returned something shaped or worded differently from what the real server sends. All are fixed in `data.js` / `fake-api.js` / `build.js`.

| # | Screen | Element | Real app | Prototype (before) | Fix | Status |
|---|---|---|---|---|---|---|
| 1 | Tasks | Group headers | Sentence case ("To be booked") | ALL CAPS group names | Group names in sentence case, as the server sends them | Fixed |
| 2 | Messages | Meeting-offer draft | "Offer a meeting:" draft with "Written freely" reasoning; two tinted draft rows | No meeting-offer draft | Added the meeting-offer draft for Lukas with the same reasoning shape | Fixed |
| 3 | You | Header stats | "190 moments and 55 draft corrections" (from `basis.used`) | "0 draft corrections" | Fake API returns `basis {used: n}` like the server | Fixed |
| 4 | You | "Does it help?" block | Shown (blind test, unedited rate) | Missing | Added validation / scores data | Fixed |
| 5 | You | Question "Example" | Narrative sentence | Only a name | Example is a full sentence | Fixed |
| 6 | Connections / You | Per-channel people counts | Object per channel | Different shape | Same shape as the server | Fixed |
| 7 | Tasks | "To be booked" dot | Purple | Green | Group colour matches the app | Fixed |
| 8 | Templates | Template body | `<div>` lines like the app's editor; WhatsApp templates show the name only; `createdAt` set | `<p>` blocks with gaps | Body stored as `<div>` lines; WhatsApp templates name only; `createdAt` added | Fixed |
| 9 | Playbooks | "Any stage" group | Present with "No reply (universal)" | Missing | Added the universal playbook | Fixed |
| 10 | You | Identity text | First person, 3 lines | Third person, 1 line | Rewritten in first person, 3 lines | Fixed |
| 11 | You | Open questions | 3 questions, 4 options each incl. "No fixed rule, I go by feel"; badge 3 | 1 question, 3 options; badge 1 | 3 questions with 4 options; badge 3 | Fixed |
| 12 | Connections | Names and descriptions | "ResultsON", "Google Calendar", descriptions from `lib/connections.js` | "CRM", "Calendar", own text | Same names and descriptions | Fixed |
| 13 | Connections | Status line | "6 contacts", "6 chats", "3 threads", "8 events this week" | "Synced 2 min ago" etc. | Status lines use the app's count format | Fixed |
| 14 | Settings | Models, prompts, style guide | Sonnet / Opus / Fable / Haiku; full default prompts; full learned style guide (Summary, Numbers, Addressing, Openings, Never) | "Claude-opus-5-5" ×3; one-line prompts; one-line style guide | Models and default prompts read from `lib/settings.js` at build; full learned guide in data | Fixed |

**Open rows: 0.**

## Intentional differences (not design)

These come from the real user's own state or content, not from the prototype's code:

- "WhatsApp off" line and "opened in WhatsApp" labels in the real app: the user has WhatsApp sending turned off. Same code renders both states.
- The real app has more people and longer threads; the prototype has a smaller dummy set.
- Real messages are in Czech; dummy data is in English.
- Relative dates ("2 days ago") differ only because the dates differ; same code.
- "3 of 4 live" (real) vs "All 4 live" (prototype): user's connection state.
- API fields the UI never renders are left out of the dummy data.

## Screenshots

Before: `design-diff/before/<light|dark>_<screen>_<real|proto>.png`
After: `design-diff/after/<light|dark>_<screen>_<real|proto>.png`

Screens: `messages`, `tasks`, `templates`, `playbooks`, `personal` (You), `connections`, `settings`.

Re-run with `node compare.js` (real app running) to refresh them.
