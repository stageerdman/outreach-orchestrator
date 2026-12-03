# Core features page — update v1 (OPEN)

## Goal
One Apple-style, branded `.html` page that presents the 3–5 features that
matter most. Each gets a wow one-liner, a short description of what it does
for the user, and a focused visual that stands for it (never a full-app
screenshot). It sits under the main-page promise and next to the loop video:
same story, same words, same look.

## Constraints
- **One story:** *Every reply, every follow-up. Already written.* Each
  feature is one reason that promise is true. Anything that tells a second
  story is cut.
- **True to the product.** The AI drafts; the user sends (email from the
  app, WhatsApp opens prefilled). No "auto-reply", "answered", "autopilot",
  no time-saved numbers (nothing is measured yet).
- **Consistent with the loop video** (`updates/2026-12-03 LOOP VIDEO -
  OPEN/storyboard.md`): same cast (Daniel Hart, Tom Becker), same messages,
  same captions where they fit, same visual system (the real UI's CSS
  variables, light mode, SF Pro, calm motion).
- **Fake data only.** No real names, numbers or message text.
- Plain words a solo coach or salesperson uses. No SaaS jargon.

## Phases

### 1. Pick the features, write the copy and the visual briefs — Steve
- [x] Re-read the storyboard, the one-liner pick and CLAUDE.md.
- [x] Pick 3–5 features (or angles of one) that matter and impress most;
      write down what was cut and why.
- [x] Per feature: one-liner, short description, one detail line, a visual
      brief (one focused picture, its exact content, size, motion).
- [x] Page frame: hero, order, closing surprise, shared visual system.
- Done when `marketing/features/copy.md` is committed.

### 2. Build the visuals — designer
- [x] One visual per feature, rebuilt in HTML/CSS from `public/index.html`'s
      variables (crisp at 2×, no raster screenshots), exactly per the briefs.
- [ ] Each read at a glance with no caption: test it on someone who hasn't
      seen the app.
- Done when every visual renders on its own and matches its brief.

### 3. Build the page — designer / front end
- [x] One self-contained `.html` in `marketing/features/` (inline CSS, system
      font, no external requests), alternating text and visual, the hero on
      top and the closing card at the end.
- [x] Responsive: 1440 desktop, 1024 laptop, 390 phone (stacks: text, then
      visual). Reduced motion respected. Contrast ≥ 4.5:1.
- Done when it opens from disk with no console errors at all three widths.

### 4. Review and ship — Steve
- [ ] Open it on all three widths; every word matches `copy.md`, no typos,
      no real data, every visual sharp.
- [ ] Send back anything that isn't great, with specific notes.
- Done when Steve signs it off and the feature moves to Shipped.

## Status
- 2026-12-03: roadmap written (Steve).
- 2026-12-03: phase 1 done. Four angles of the one promise: *One person.
  One conversation.* · *Sounds like you. On a good day.* · *Nobody goes
  cold.* · *Say it once. It remembers.* Closing card: *All caught up.* See
  `marketing/features/copy.md`.
- 2026-12-03: phases 2 and 3 built (Shutter). Four feature visuals and the
  closing card, rebuilt in HTML/CSS from the app's styles with the
  prototype's dummy data, exported at 2× as `features_0[1-5]_*_2x.png`, plus
  the hero poster. `features.html` is self-contained: it opens from disk with
  no console errors and no external requests at 1440, 1024 and 390, respects
  reduced motion, and its muted and accent text both reach about 5:1
  contrast. Re-export with `node export.js [--check]`; see
  `marketing/features/README.md`. The "test on someone who hasn't seen the
  app" check in phase 2 is left for Steve's review.
