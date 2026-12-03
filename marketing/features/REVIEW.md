# Features page review: Jony

I checked `features.html` at 1440, 1024 and 390 widths against the six points in the brief. `node export.js --check` shows no console errors and no requests to outside sites. Re-running the export gives exactly the same files.

## What I changed and why

1. **Removed the nav link list in the header.** It repeated the section eyebrows ("Every channel", "Your voice", …) word for word. The page is short and reads top to bottom, so the header is now just the Outreach mark.
2. **Removed "No replies waiting." from the closing card.** It isn't in `copy.md`, and "All caught up." already says it. The card now holds one tick and one line.
3. **Centred visuals 2, 3 and 5 in their tiles.** The message, draft and steps sat too high in the 560×440 tile, which left a heavy empty band at the bottom. I moved `.v2` down (message top 74, draft top 166), `.v3` down (head 88, steps 132) and `.caught` to top 177. Each one now sits in the optical centre, like 1 and 4.
4. **Re-ran `export.js`**, so the `features_0X_*_2x.png` files match the page.

## Checked and fine

- **Layout and type:** one primary line per section, plenty of room, the same order at every width (eyebrow, headline, visual, body, small line). On phone the visual comes before the body text.
- **Motion:** each visual animates once when it scrolls into view. With reduced motion on, it shows its finished state, and the hero keeps the poster with no playback.
- **Brand:** the same colours, system font, draft styling (dashed blue edge), stage dots and calm tone as the signed-off prototype.
- **Copy:** matches `copy.md` word for word. Nothing to flag.

## What I kept, and why

- **The hero poster shows the full app window (S4 of the loop video).** The brief asks for "a focused part, not a full screenshot". But the poster is the video's still frame, and the video shows the full window. A tight crop would make the frame jump when playback starts, and the loop video isn't my asset to re-frame. The eye still lands on Daniel's draft first: it's the only dashed, shaded block. If the video is ever re-cut to a closer frame, re-render the poster to match.
- **The loop video loops.** `copy.md` calls it a looping product film. It plays only when motion is welcome.
- **The video's own caption ("In your voice. At the right step.") and window chrome** belong to the loop-video asset, so I left them as they are.
- **The phone visuals scale to about 0.625, so the text inside them is small.** Each one makes a single point at a glance, the copy beside it carries the meaning, and the alt text covers screen readers.
- **The `.mov` file is served with `type="video/mp4"`.** It plays in Chromium and Safari, and offline with a double-click.
- **The emoji in visual 4 ("Hey Tom 😊 still keen?")** matches the tone in the prototype.

## Eraser sign-off

**Verdict: RETURNED to Jony.** Three things are left to remove (listed below). Everything else is lean.

**The reader's goal:** in one scroll, understand that "every reply, every follow-up" is already written for them, and why they can trust it.

I checked full-page screenshots at 1440, 1024 and 390 with reduced motion on, and read the motion code. There were no console errors and no outside requests. I didn't run `export.js`, so the PNGs are untouched.

### Jony's four changes: all confirmed

1. Nav link list removed. The header holds only the Outreach mark. ✓
2. "No replies waiting." removed. The closing card is one tick and one line. ✓
3. Visuals 2, 3 and 5 are optically centred in their tiles at all three widths. ✓
4. The PNGs were re-exported in `a791945`, and `features_02/03/05` match the page. ✓

### What the reader has to take in (my step count)

| Block | Things to read | Mark |
|---|---|---|
| Header | 1 (mark) | Keep |
| Hero | headline, subline, **film caption**, **full app window (rail with 6 items, 3 filters, search, 6 list rows, 5 messages, provenance line, draft, cursor)** | Cut the caption; Merge the window down to its point |
| Features 1–4 | eyebrow, one-liner, visual, description, detail line (5 each) | Keep. Each line does a different job |
| Visual 3 header | name, **stage**, **playbook** | Cut one |
| Visual 4 | note, draft, learned card, **hairline draw** | Cut the hairline |
| Closing | tick + line, headline, wordmark | Keep |

The hero is about 25 things to scan before the first feature. The target is 3: headline, subline, and one focused moment of the product.

### Left to remove, and why

1. **The hero film adds a third headline and a whole app.** "In your voice. At the right step." sits right under the H1 and subline, so the first screen has three headlines competing. Under it, the full window (rail, filters, search, six rows, a provenance line, a cursor) shows the same draft that visual 2 shows later, with about 20 things around it. The brief asked for "a focused part, not a full screenshot". Jony's reason for keeping it (the frame would jump when playback starts) doesn't hold, because CSS can crop the `<video>` and its poster the same way (`object-fit: cover` plus `object-position`, or a shorter aspect ratio). Then the frame stays still and the caption band is gone. If no crop works for every shot in the loop, the fix is a caption-free, closer cut of the loop video, so ask whoever owns that asset. "It isn't my asset" is a reason about who does the work, not one that protects the reader. **Target: the hero has no headline inside the film, and the eye lands on Daniel's message and the draft with nothing else to scan.**
2. **Visual 3 says "no reply" twice.** "Tom Becker · Not answered · No reply playbook": "Not answered" and "No reply" carry the same meaning. Use "Tom Becker · No reply playbook". This line comes from `copy.md`, so tell Steve when you change it.
3. **Visual 4's hairline is decoration.** The blue line under "What I learned" makes no point the card doesn't already make. It's also the fourth beat in a visual whose own system rule is "at most one gentle move per visual" (type, crossfade, rise, draw). Drop `.drawline`. The video echo isn't worth a fourth move.

### Kept on purpose (not clutter)

- The calendar chip in visual 2 repeats "Thursday at 10" on purpose. It's the proof that the draft knows your week.
- The detail line under each description adds a new fact (channels, control, playbooks, undo). It doesn't repeat the description.
- The wordmark appears in both the header and the footer. `copy.md` asks for the closing wordmark, and the header is the only brand mark at the top.

### Watch later

- The sticky header now holds only the mark. If nothing is ever added to it, consider letting it scroll away on phone, where 52 px is a lot of screen to give up.
- Every phone visual is scaled to about 0.625. If you add anything to a visual, it becomes unreadable on phone first.

Once items 1–3 are done, send the page back to me. I'll check it and sign.

## Integration (Columbo)

- **Item 2 done:** visual 3's header now reads "Tom Becker · No reply playbook". I updated `copy.md` to match (Steve: please note).
- **Item 3 done:** I removed `.drawline` from visual 4: the markup, the style and both motion rules. I updated the motion line in `copy.md`.
- I re-ran `node export.js --check`, which re-exported `features_03` and `features_04`. There were no console errors and no outside requests at 1440, 1024 or 390.
- **Item 1 is open and back with Jony.** The loop video has the caption, notification cards and an end card in almost every shot, so one fixed CSS crop can't fit the whole loop.

