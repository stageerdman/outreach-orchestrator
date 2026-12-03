# Loop video — wiki

## Decisions
- **One message:** "Your follow-ups, already written." Everything else is cut
  (Copilot chat, You tab, Connections, Tasks/Fronta): each is a second story.
- **Simulation, not a screen recording.** The worktree's `.env` points at the
  user's real CRM, mailbox and WhatsApp, so running the app to capture it
  would put private data on screen. The UI was learned from `public/index.html`
  and CLAUDE.md instead. The video rebuilds it with the same CSS tokens and
  fake people (see the storyboard cast).
- **Honest demo** (from Columbo's read of the build notes): drafts are shown
  already waiting, WhatsApp hands off prefilled (the user sends it), learning
  appears after a time cut, the composer only talks to the AI, no
  time-saved numbers.
- **Light mode, 1180 px window** (the Copilot folds to one line under 1200 px),
  rendered at 2× into 1920×1080 at 60 fps; no audio.

## Lessons
- Shot lengths vary (1.6–3.6 s) on purpose: reading shots are long, action
  shots are short, and no two neighbours have the same length.
