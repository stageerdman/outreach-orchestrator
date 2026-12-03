// Offline check for outreach-prototype.html.
// Opens the file in headless Chromium with ALL network blocked, clicks through
// the main flows and fails on any console error, page error, blocked request or
// unhandled fake-API route. Screenshots land in shots/ (git-ignored).
// Run: npm run check --prefix marketing/prototype
const path = require('path');
const fs = require('fs');
const pw = require('playwright');

const FILE = path.join(__dirname, 'outreach-prototype.html');
const SHOTS = path.join(__dirname, 'shots');
const URL = 'file://' + FILE;
const ENGINE = process.env.ENGINE || 'chromium'; // ENGINE=webkit for Safari's engine
const only = process.argv[2]; // optional: run one flow by name

const problems = [];
const READY = '#draftbox [data-dedit]';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function shot(page, name) {
  await page.screenshot({ path: path.join(SHOTS, (ENGINE === 'chromium' ? '' : ENGINE + '_') + name + '.png') });
}

const flows = {
  async messages(page) {
    await page.waitForSelector('#clist .crow');
    const n = await page.locator('#clist .crow').count();
    if (n < 4) problems.push('messages: only ' + n + ' conversations');
    await shot(page, '01_messages');
    await page.click('#crow-daniel');
    await page.waitForSelector('#msgs article');
    await wait(400);
    await shot(page, '02_daniel');
  },
  async draft(page) {
    await page.click('#cspark');
    await page.waitForSelector(READY, { timeout: 8000 });
    await wait(300);
    await shot(page, '03_daniel_draft');
  },
  async redo(page) {
    const before = await page.locator('article.msg.draft').innerText();
    await page.fill('#ctext', 'mention the 3-part payment option');
    await page.press('#ctext', 'Enter');
    await wait(200);
    await page.waitForSelector(READY, { timeout: 8000 });
    await wait(300);
    const after = await page.locator('article.msg.draft').innerText();
    if (before === after) problems.push('redo: draft text did not change');
    await shot(page, '04_daniel_redo');
  },
  async copilot(page) {
    await page.fill('#cptext', 'make it shorter');
    await page.click('#cpsend');
    await page.getByText('Done, I wrote a new version').first().waitFor({ timeout: 8000 });
    await wait(700); // the new request shows up on the next list refresh
    await page.waitForSelector(READY, { timeout: 8000 });
    await wait(1200);
    await shot(page, '05_daniel_copilot');
  },
  async edit(page) {
    await page.click('[data-dedit]');
    await wait(300);
    await page.keyboard.press('End');
    await page.keyboard.type(' See you soon!');
    await wait(200);
    await shot(page, '06_daniel_edit');
  },
  async send(page) {
    await page.click('[data-dact=send]');
    await wait(3000);
    if (await page.locator('article.msg.draft').count()) problems.push('send: draft still shown after send');
    await shot(page, '07_daniel_sent');
  },
  async tom(page) {
    await page.click('#crow-tom');
    await page.waitForSelector('article.msg.draft', { timeout: 5000 });
    await wait(300);
    await shot(page, '08_tom_ready_draft');
    await page.click('[data-dact=send]');
    await wait(800);
    if (await page.locator('article.msg.draft').count()) problems.push('tom: draft still shown after send');
    await shot(page, '09_tom_sent');
  },
  async discard(page) {
    await page.click('#crow-chris');
    await page.waitForSelector('#msgs article');
    await page.click('#cspark');
    await page.waitForSelector(READY, { timeout: 8000 });
    await page.click('[data-dact=discard]');
    await wait(500);
    if (await page.locator('article.msg.draft').count()) problems.push('discard: draft still shown');
    await shot(page, '10_chris_discarded');
  },
  async unread(page) {
    await page.click('#crow-adam', { button: 'right' });
    await page.waitForSelector('#cmenu', { state: 'visible', timeout: 3000 });
    await shot(page, '11_context_menu');
    await page.click('#cmark');
    await wait(300);
  },
  async sections(page) {
    const names = ['tasks', 'templates', 'playbooks', 'personal', 'connections', 'settings'];
    let i = 12;
    for (const s of names) {
      const link = page.locator('a[data-section=' + s + ']');
      if (!(await link.count())) { problems.push('sections: no rail link ' + s); continue; }
      await link.first().click();
      await wait(700);
      await shot(page, i++ + '_' + s);
    }
  },
};

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await pw[ENGINE].launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.route('**/*', (route) => {
    const u = route.request().url();
    if (u.startsWith('file://') || u.startsWith('data:') || u.startsWith('blob:')) return route.continue();
    problems.push('network request: ' + u);
    return route.abort();
  });
  page.on('console', (m) => {
    const t = m.text();
    if (m.type() === 'error') problems.push('console error: ' + t);
    if (m.type() === 'warning' && t.includes('[prototype]')) problems.push('console warn: ' + t);
  });
  page.on('pageerror', (e) => problems.push('page error: ' + e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 3).join(' | ').replace(/file:\/\/\S*\//g, '')));

  await page.goto(URL + '#messages');
  for (const [name, fn] of Object.entries(flows)) {
    if (only && name !== only) continue;
    try {
      await fn(page);
      console.log('ok   ' + name);
    } catch (e) {
      problems.push(name + ': ' + e.message.split('\n')[0]);
      console.log('FAIL ' + name);
      await shot(page, 'fail_' + name).catch(() => {});
    }
  }
  await browser.close();
  if (problems.length) {
    console.log('\n' + problems.length + ' problem(s):\n- ' + problems.join('\n- '));
    process.exit(1);
  }
  console.log('\nAll flows clean in ' + ENGINE + ', no network.');
})();
