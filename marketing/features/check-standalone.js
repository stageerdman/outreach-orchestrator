// Proves features.html works on its own: copies ONLY the .html into a fresh empty folder,
// opens it offline in Chrome (falls back to Playwright Chromium) and WebKit (Safari's engine),
// then checks the hero film plays, all four features + the closing animate in, and nothing
// outside the file is requested. Also runs the same checks on the in-folder copy.
//   node check-standalone.js        screenshots → check/standalone/ (gitignored)
const path = require('path');
const fs = require('fs');
const os = require('os');
const { pathToFileURL } = require('url');
const { chromium, webkit } = require('playwright');

const here = __dirname;
const out = path.join(here, 'check', 'standalone');
fs.mkdirSync(out, { recursive: true });
const lone = fs.mkdtempSync(path.join(os.tmpdir(), 'features-alone-'));
fs.copyFileSync(path.join(here, 'features.html'), path.join(lone, 'features.html'));
const targets = { alone: path.join(lone, 'features.html'), folder: path.join(here, 'features.html') };

async function launch(name) {
  if (name === 'webkit') return webkit.launch();
  try { return await chromium.launch({ channel: 'chrome' }); } catch { return chromium.launch(); }
}

let failed = 0;
const bad = (m) => { failed++; console.log('  FAIL ' + m); };

(async () => {
  for (const engine of ['chrome', 'webkit']) {
    const browser = await launch(engine);
    for (const [where, file] of Object.entries(targets)) {
      const tag = `${engine}/${where}`;
      console.log(tag + (engine === 'chrome' ? ` (${browser.version()})` : ''));
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, offline: true });
      const page = await ctx.newPage();
      page.on('console', (m) => { if (m.type() === 'error') bad(`console error: ${m.text()}`); });
      page.on('pageerror', (e) => bad(`page error: ${e.message}`));
      page.on('requestfailed', (r) => bad(`failed request: ${r.url().slice(0, 120)}`));
      page.on('request', (r) => { const u = r.url(); if (!/^(data|blob):/.test(u) && u !== pathToFileURL(file).href) bad(`outside request: ${u}`); });
      await page.goto(pathToFileURL(file).href);
      await page.waitForTimeout(1500);
      const v = await page.evaluate(() => { const f = document.getElementById('film'); return { src: f.currentSrc.slice(0, 5), w: f.videoWidth, h: f.videoHeight, t: f.currentTime, paused: f.paused, err: f.error && f.error.code, poster: f.poster.slice(0, 15), dur: f.duration }; });
      await page.waitForTimeout(1500);
      const t2 = await page.evaluate(() => document.getElementById('film').currentTime);
      console.log(`  film: ${JSON.stringify(v)} → t=${t2.toFixed(2)}`);
      if (v.poster !== 'data:image/jpeg') bad('poster not inline');
      if (v.src !== 'blob:' || !v.w || v.err || !(t2 > v.t)) bad('film not playing');
      await page.screenshot({ path: path.join(out, `${engine}_${where}_hero.png`) });
      for (const id of ['every-channel', 'your-voice', 'follow-ups', 'it-learns', 'closing']) {
        await page.evaluate((i) => document.getElementById(i).querySelector('.tile').scrollIntoView({ block: 'center' }), id);
        await page.waitForTimeout(3500);
        const ok = await page.evaluate((i) => { const v = document.getElementById(i).querySelector('.viz'); const r = v.getBoundingClientRect(); return v.classList.contains('in') && r.height > 100 && getComputedStyle(v).opacity === '1'; }, id);
        if (!ok) bad(`${id} did not animate in`);
        await page.screenshot({ path: path.join(out, `${engine}_${where}_${id}.png`) });
      }
      console.log('  sections checked');
      await ctx.close();
    }
    await browser.close();
  }
  fs.rmSync(lone, { recursive: true });
  console.log(failed ? `${failed} problem(s)` : 'all good: standalone and in-folder');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
