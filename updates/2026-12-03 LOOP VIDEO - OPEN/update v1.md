# Loop video — update v1 (OPEN)

## Goal
A looping product demo of Outreach, **30 seconds at most**, saved as a
`.mov`. Apple-grade: calm motion, premium type, lots of space, short
purposeful cuts (≈1.5–4 s each). Every shot shows one thing that matters to
the user and carries a one-line caption. The last frame flows back into the
first, so it loops without a seam.

The one message the audience must remember:
**"Your follow-ups, already written."**

## Constraints
- **No real data, ever.** The app touches real emails and WhatsApp messages.
  The video shows a simulation of the real UI, filled with fake people in the
  style of `data/people.sample.json`. No real names, numbers, CRM rows or
  message text in any frame, file or commit.
- Reuse the real product look (`public/index.html`: its CSS variables, font,
  layout, gray draft bubble, ↑ / × buttons, scenario line, Copilot) so what
  people see is what they get.
- Output: `.mov` (H.264 or ProRes, 1920×1080 at 60 fps, plus a 1080×1350
  social cut only if time allows). Built from code (HTML scenes recorded
  frame by frame), so it can be re-rendered when the UI changes.
- Tools we may use: Node, npx (e.g. Playwright for frame capture), ffmpeg
  via an npm package if no system ffmpeg is allowed.

## Phases

### 1. Learn the app and storyboard — Steve
- [x] Read the code, CLAUDE.md, the updates and the UI.
- [x] Find the astonishing moments (AI drafts across WhatsApp and email,
      follow-ups that keep themselves on time, it learns from your edits).
- [x] `storyboard.md` in this folder: shots, timings, captions, what each
      shot proves, motion and type rules, loop seam.
- Done when the storyboard is committed.

### 2. Scenes as code — Shutter (with Jony on look)
- One HTML page per shot (or one page with a timeline) that recreates the
  UI at 1920×1080 with fake data, driven by a single clock (`t` in ms), so
  every frame is deterministic.
- Shared tokens copied from `public/index.html`; captions in one style.
- Done when each shot can be opened in a browser at any `t` and looks right.

### 3. Render — Shutter
- Capture every frame at 60 fps (Playwright screenshots at fixed `t`),
  encode to `.mov` with ffmpeg; check duration ≤ 30 s and the loop seam
  (last frame → first frame) is invisible.
- Done when `loop-video/outreach-loop.mov` plays in QuickTime, loops clean.

### 4. Review — Steve
- Watch it in QuickTime full screen, looped, ten times. Check: every caption
  readable in its shot's time, no typos, no real data, motion calm, every
  cut lands on a beat. Send back with specific notes until it's great.
- Done when Steve would sign it; path given in the report.

## Status
- 2026-12-03: roadmap written (Steve).
- 2026-12-03: phase 1 done. `storyboard.md` has 11 shots, 28.2 s, with
  captions, timings, proofs, cast, the motion system and the honesty rules.
  Decisions are in `wiki.md`. Next: phase 2, scenes as code (Shutter).
- 2026-12-03: phase 2 done (Shutter). `marketing/loop-video/scene.html`
  holds all 11 shots on one timeline, driven by `render(t)` and built from
  the app's own tokens and sample data. Stills checked at the hard moments
  (S2 morph, Tom's draft card, S11 list clear).
- 2026-12-03: phase 3 done (Shutter). `marketing/loop-video/outreach-loop.mov`:
  28.2 s, 1920×1080, 60 fps, H.264 CRF 12, 13.6 MB. Frames pulled from the
  file checked, and the last frame eases back into the first, so the loop
  seam is clean. How to re-render: `marketing/loop-video/README.md`.
  Next: phase 4, review (Steve).
