# Features page

The branded features page for Outreach, plus a standalone image of each feature's visual for reuse on the website. All copy comes word for word from `copy.md`.

## What's here

| File | What it shows |
|---|---|
| `features.html` | The page. Double-click it to open. It works offline, with no external requests, using inline CSS and the system font. |
| `features_hero_poster.jpg` | The hero frame: the app on Daniel's thread with a draft ready. It's the poster for the hero video and its fallback. |
| `features_01_one-conversation_2x.png` | *One person. One conversation.* Daniel's email and WhatsApp messages land in one thread, in order. |
| `features_02_sounds-like-you_2x.png` | *Sounds like you. On a good day.* Daniel asks about paying in parts. The draft reply below offers a free calendar slot (Thu 10:00). |
| `features_03_nobody-goes-cold_2x.png` | *Nobody goes cold.* Tom's follow-up timeline: plan sent, a check-in due today with its draft, then a last nudge. |
| `features_04_it-remembers_2x.png` | *Say it once. It remembers.* The note "shorter, warmer", the rewritten draft and the "What I learned" card. |
| `features_05_all-caught-up_2x.png` | The closing card: *All caught up.* |
| `copy.md` | The page copy and visual briefs (Steve). |
| `export.js` | Re-exports every image from `features.html`. |

The PNGs are 1120×880, which is 560×440 at 2×. Each visual is rebuilt in HTML/CSS from the app's own styles and the prototype's dummy data, so it stays sharp at any size.

## Hero video

The hero plays `../loop-video/outreach-loop.mov`, the product loop. Keep `marketing/loop-video/` next to this folder. If a browser can't play the file, it shows the poster image instead.

## Re-export the images

```
cd marketing/features
npm install
node export.js            # writes the 5 PNGs and the poster
node export.js --check    # also writes check/ full-page shots at 1440, 1024, 390 and motion frames,
                          # and logs any console errors or external requests
```

`check/` is gitignored.

## Motion

Each visual animates once when it scrolls into view. When reduced motion is on, or JavaScript is off, every visual shows its end state.
