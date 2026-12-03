# Loop video: "Your follow-ups, already written."

`outreach-loop.mov` is the product demo: 28.2 s, 1920×1080, 60 fps, H.264 (High, BT.709), about 14 MB. It loops without a visible seam because the last frame eases back into the first. The storyboard (11 shots, captions, timings) is in `updates/2026-12-03 LOOP VIDEO - OPEN/storyboard.md`.

## What's in this folder

- `scene.html`: a simulation of the app built with its own design (colors, type, list, thread and draft cards) and sample data only. It contains all 11 shots. `window.render(ms)` draws the exact frame for any moment, so every render comes out the same.
- `render.js`: opens the scene in headless Chromium (Playwright), takes a screenshot of every frame and sends the frames to ffmpeg (ffmpeg-static) to encode the video.
- `probe.js`: checks a rendered file. It prints the duration and stream info and pulls frames out of the video into `stills/`.
- `stills/`: check images. Git ignores this folder.

## How to render

```
cd marketing/loop-video && npm install        # once (Playwright Chromium: npx playwright install chromium)
node marketing/loop-video/render.js           # full render → outreach-loop.mov (~100 s)
node marketing/loop-video/render.js --still 2400,12000,25900    # PNG stills at those ms → stills/
node marketing/loop-video/render.js --from 10000 --to 13000 --out part.mov   # render a slice
node marketing/loop-video/render.js --ss 2    # draw at 2× and scale down (smoother edges, slower)
node marketing/loop-video/probe.js outreach-loop.mov 0.05,12,28.1   # check the result
```

Encoding settings: libx264, preset slow, CRF 12, tune animation, yuv420p, `avc1` tag and faststart, so the file plays in QuickTime, Keynote and browsers.
