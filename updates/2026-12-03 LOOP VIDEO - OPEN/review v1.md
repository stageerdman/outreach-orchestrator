# Loop video — review round 1 (Steve)

File reviewed: `marketing/loop-video/outreach-loop.mov` (commit 19696b9).
Checked: 31 frames pulled from the file itself (0.0 → 28.15 s).

## What already passes
- 28.20 s, 1920×1080, 60 fps, H.264 High, BT.709, `avc1`: within the brief.
- Captions match the storyboard word for word. No typos, no real data.
- Loop seam: the frames at 28.15 s and 0.0 s are the same card, about 1 px apart. No jump.
- S1, S7, S10 and the end card look calm and premium. The type is right.

## Must fix (each one breaks the Apple-grade bar)
1. **Clipped window in S2–S5 and S8 (about 3–12 s and 17–20 s).** When the camera
   pushes in, the window is cut by a hard horizontal line just under the caption
   (y ≈ 155 px). The title bar and traffic lights disappear, the "Tasks" rail icon is
   cut in half, and a white wash fades the top rows, so Daniel's *selected* row looks
   disabled. Then S6, S7 and S9 snap back to the full framed window, so the frame
   jumps between two looks.
   *Great looks like this:* the window's top edge (title bar and traffic lights) is
   always visible below the caption. Push in by moving the window up or down and
   cropping only at the bottom or sides. No top wash. Every shot is one window
   with one frame.
2. **S3 gives away S4.** At 5.0 s Daniel's draft is already open in the thread
   and the pointer sits on his row. S3 should show the *list*: four tinted
   "Draft:" rows and badge 4, with the thread pane empty or calm. The draft card
   should appear at the S4 cut (250 ms fade) while the scenario line brightens, so
   the viewer sees the reveal.
3. **S6 "Sent." is a double exposure.** At 13.5 s the draft and the sent bubble
   overlap, offset from each other, and the text can't be read. *Great looks like
   this:* one card changes in place. The dashed gray turns into the sent tint, the
   text stays exactly where it is, and it settles with a subtle 2–3 px move. There
   is never a second copy.
4. **S9 WhatsApp panel is see-through.** At 21.0 s the Outreach thread shows
   through it ("…to send you the plan", "Followed No reply…"). The panel must be
   fully opaque while it slides. Fade only its shadow. The pointer should then move
   to the WhatsApp send button and tap it.
5. **S8 caret.** After Enter (19.2 s) the caret stays at the end of the
   placeholder ("…· Enter|"). Clear the field and put the caret at the start, or
   blur the field.

## Nice to have
- S4: make the scenario-line highlight visible (for example, a brief accent tint
  that fades back), so "At the right step" points at something on screen.

Keep the timings. The rhythm (1.8 · 2.4 · 2.6 · 3.6 · 2.4 · 1.6 · 2.8 · 3.0 · 2.0 · 3.0 · 3.0) is right.
