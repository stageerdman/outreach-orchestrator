#!/usr/bin/env node
// Renders scene.html frame by frame into outreach-loop.mov (1920×1080, 60 fps, H.264).
//   node render.js                 full render → outreach-loop.mov
//   node render.js --still 5000,8000   PNG stills at those times (ms) → stills/
//   node render.js --from 10000 --to 13000 --out part.mov   render a slice
//   --ss 2   supersample: draw at 2× and scale down (smoother edges, slower)
const { chromium } = require('playwright');
const ffmpeg = require('ffmpeg-static');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : def; };
const FPS = 60;
const SS = Number(arg('ss', '1'));
const here = __dirname;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: SS });
  await page.goto('file://' + path.join(here, 'scene.html'));
  await page.evaluate(() => window.sceneReady);
  const DURATION = await page.evaluate(() => window.DURATION);

  const stills = arg('still');
  if (stills) {
    fs.mkdirSync(path.join(here, 'stills'), { recursive: true });
    for (const t of stills.split(',').map(Number)) {
      await page.evaluate((t) => window.render(t), t);
      const file = path.join(here, 'stills', `still_${String(t).padStart(5, '0')}.png`);
      await page.screenshot({ path: file });
      console.log(file);
    }
    await browser.close();
    return;
  }

  const from = Number(arg('from', '0')), to = Number(arg('to', String(DURATION)));
  const out = path.resolve(here, arg('out', 'outreach-loop.mov'));
  const first = Math.round(from * FPS / 1000), last = Math.round(to * FPS / 1000); // frames [first, last)
  const vf = SS > 1 ? ['-vf', 'scale=1920:1080:flags=lanczos'] : [];
  const ff = spawn(ffmpeg, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
    ...vf, '-c:v', 'libx264', '-preset', 'slow', '-crf', '12', '-tune', 'animation', '-pix_fmt', 'yuv420p',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-tag:v', 'avc1', '-movflags', '+faststart', '-r', String(FPS), out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((res, rej) => ff.on('close', (c) => (c ? rej(new Error('ffmpeg exit ' + c)) : res())));
  const t0 = Date.now();
  for (let f = first; f < last; f++) {
    const t = f * 1000 / FPS;
    await page.evaluate((t) => window.render(t), t);
    const buf = await page.screenshot({ type: 'png' });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (f % 120 === 0) console.log(`frame ${f}/${last} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  }
  ff.stdin.end();
  await done;
  await browser.close();
  console.log('wrote', out, `${last - first} frames in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
})().catch((e) => { console.error(e); process.exit(1); });
