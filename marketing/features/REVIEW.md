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

