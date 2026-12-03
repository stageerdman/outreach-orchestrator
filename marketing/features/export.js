// Exports every [data-export] tile in features.html as a 2x PNG (1120 x 880, transparent
// rounded corners) and renders the hero poster from the loop video's scene at S4.
// `node export.js --check` also saves full-page screenshots to ./check/ (not committed).
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');

const here = __dirname;
const pageUrl = pathToFileURL(path.join(here, 'features.html')).href;
const sceneUrl = pathToFileURL(path.join(here, '..', 'loop-video', 'scene.html')).href;
const check = process.argv.includes('--check');

(async () => {
  const browser = await chromium.launch();

  // 1. Hero poster: S4, the draft under Daniel's message.
  {
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto(sceneUrl);
    await page.evaluate(() => window.sceneReady);
    await page.evaluate(() => window.render(9000));
    await page.waitForTimeout(100);
    await page.screenshot({ path: path.join(here, 'features_hero_poster.jpg'), type: 'jpeg', quality: 88 });
    console.log('features_hero_poster.jpg');
    await ctx.close();
  }

  // 2. Feature visuals, end state (reduced motion), each tile at exactly 560 x 440 css px.
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto(pageUrl);
    await page.addStyleTag({ content: '.tile{width:560px!important;max-width:none!important}' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    const tiles = await page.$$('[data-export]');
    for (const t of tiles) {
      const name = await t.getAttribute('data-export');
      await t.scrollIntoViewIfNeeded();
      await t.screenshot({ path: path.join(here, name), omitBackground: true });
      console.log(name);
    }
    await ctx.close();
  }

  // 3. Optional full-page checks at three widths, end state and with motion.
  if (check) {
    const out = path.join(here, 'check');
    fs.mkdirSync(out, { recursive: true });
    for (const w of [1440, 1024, 390]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
      const page = await ctx.newPage();
      page.on('console', (m) => { if (m.type() === 'error') console.log(`  console error @${w}: ${m.text()}`); });
      page.on('pageerror', (e) => console.log(`  page error @${w}: ${e.message}`));
      page.on('request', (r) => { if (!r.url().startsWith('file:')) console.log(`  external request @${w}: ${r.url()}`); });
      await page.goto(pageUrl);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(out, `page_${w}.png`), fullPage: true });
      console.log(`check/page_${w}.png`);
      await ctx.close();
    }
    // Motion: scroll each visual into view and capture mid and end of its move.
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto(pageUrl);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(out, 'motion_hero.png') });
    const ids = ['every-channel', 'your-voice', 'follow-ups', 'it-learns', 'closing'];
    for (const id of ids) {
      await page.evaluate((i) => document.getElementById(i).querySelector('.tile').scrollIntoView({ block: 'center' }), id);
      await page.waitForTimeout(350);
      await page.screenshot({ path: path.join(out, `motion_${id}_mid.png`) });
      await page.waitForTimeout(3200);
      await page.screenshot({ path: path.join(out, `motion_${id}_end.png`) });
      console.log(`check/motion_${id}`);
    }
    await ctx.close();
  }

  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
