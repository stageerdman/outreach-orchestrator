// Design comparison: the real app (a running server) next to outreach-prototype.html.
// 1. Data shapes: every GET the UI makes, real vs fake — a field the fake API leaves out
//    is a piece of UI the prototype silently doesn't draw.
// 2. Computed styles of the main elements (fonts, sizes, colours, spacing) in light and dark.
// 3. Screenshots of every section in both, light and dark, same 1440×900 window.
// Read-only on the real app: it only opens screens, never drafts, sends or saves.
// Run: REAL=http://localhost:3527 node marketing/prototype/compare.js [outDir]
const path = require('path');
const fs = require('fs');
const pw = require('playwright');

const REAL = process.env.REAL || 'http://localhost:3527';
const PROTO = 'file://' + path.join(__dirname, 'outreach-prototype.html');
const OUT = path.resolve(process.argv[2] || path.join(__dirname, 'shots', 'compare'));
const SECTIONS = ['messages', 'tasks', 'templates', 'playbooks', 'personal', 'connections', 'settings'];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- shapes
function shape(x) {
  if (Array.isArray(x)) {
    const merged = {};
    for (const el of x) merge(merged, shape(el));
    return { '[]': merged.__t ? merged : merged };
  }
  if (x && typeof x === 'object') {
    const o = {};
    for (const [k, v] of Object.entries(x)) o[k] = shape(v);
    return o;
  }
  return { __t: x === null ? 'null' : typeof x };
}
function merge(into, s) {
  for (const [k, v] of Object.entries(s)) {
    if (k === '__t') into.__t = into.__t && into.__t !== v ? into.__t + '|' + v : v;
    else merge((into[k] ||= {}), v);
  }
}
function diffShape(real, fake, at, out) {
  for (const k of Object.keys(real)) {
    if (k === '__t') continue;
    const p = at + (k === '[]' ? '[]' : '.' + k);
    if (!(k in fake)) out.push('missing in prototype: ' + p);
    else diffShape(real[k], fake[k], p, out);
  }
  for (const k of Object.keys(fake)) if (k !== '__t' && !(k in real)) out.push('only in prototype: ' + at + (k === '[]' ? '[]' : '.' + k));
}

const GETS = ['/api/status', '/api/refresh', '/api/people', '/api/chats', '/api/requests', '/api/settings',
  '/api/settings/learn', '/api/personal', '/api/templates', '/api/playbooks', '/api/connections', '/api/connect'];

// ---- styles
const STYLE_PROPS = ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'color', 'backgroundColor',
  'paddingTop', 'paddingLeft', 'marginTop', 'borderRadius', 'borderTopColor', 'width', 'height', 'gap',
  'transitionDuration', 'transitionTimingFunction'];
const STYLE_SELECTORS = ['body', 'nav a', 'nav a.on', '#clist', '#clist .crow', '#clist .crow .name', 'h1', 'h2', 'button',
  'input', 'textarea', '#msgs article', 'article.msg', '#ctext', '#cspark', '#cptext', '.pill', '.muted'];

async function styles(page) {
  return page.evaluate(({ sels, props }) => {
    const out = {};
    for (const s of sels) {
      const el = document.querySelector(s);
      if (!el) continue;
      const cs = getComputedStyle(el);
      out[s] = Object.fromEntries(props.map((p) => [p, cs[p]]));
    }
    return out;
  }, { sels: STYLE_SELECTORS, props: STYLE_PROPS });
}

async function open(browser, url, scheme) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: scheme });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  // Never change the real app's data: every write (mark read, save…) is answered here.
  if (url.startsWith('http')) await page.route('**/api/**', (route) => (route.request().method() === 'GET'
    ? route.continue() : route.fulfill({ status: 200, contentType: 'application/json', body: '{}' })));
  await page.goto(url + '#messages');
  await page.waitForSelector('#clist .crow', { timeout: 20000 }).catch(() => {});
  await wait(800);
  return { ctx, page, errors };
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await pw.chromium.launch();
  const report = { shapes: {}, styles: {}, errors: {} };

  // 1. shapes
  const real = await open(browser, REAL + '/', 'light');
  const proto = await open(browser, PROTO, 'light');
  const getAll = (page, base) => page.evaluate(async ({ gets, base }) => {
    const o = {};
    for (const g of gets) { try { o[g] = await (await fetch(base + g)).json(); } catch (e) { o[g] = { __error: String(e) }; } }
    return o;
  }, { gets: GETS, base });
  const rj = await getAll(real.page, REAL);
  const pj = await getAll(proto.page, '');
  // history of the first chat on each side
  const firstId = async (page) => page.evaluate(() => document.querySelector('#clist .crow')?.id.replace(/^crow-/, ''));
  const rid = await firstId(real.page), pid = await firstId(proto.page);
  if (rid) rj['/api/people/:id/history'] = await real.page.evaluate(async (u) => (await fetch(u)).json(), REAL + '/api/people/' + encodeURIComponent(rid) + '/history');
  if (pid) pj['/api/people/:id/history'] = await proto.page.evaluate(async (u) => (await fetch(u)).json(), '/api/people/' + encodeURIComponent(pid) + '/history');
  for (const k of Object.keys(rj)) {
    const out = [];
    diffShape(shape(rj[k]), shape(pj[k]), '', out);
    report.shapes[k] = out;
  }

  // 2 + 3. styles and screenshots, per scheme and section
  for (const scheme of ['light', 'dark']) {
    const r = scheme === 'light' ? real : await open(browser, REAL + '/', scheme);
    const p = scheme === 'light' ? proto : await open(browser, PROTO, scheme);
    for (const s of SECTIONS) {
      for (const [name, side] of [['real', r], ['proto', p]]) {
        const link = side.page.locator('a[data-section=' + s + ']').first();
        if (await link.count()) await link.click();
        if (s === 'messages') await side.page.locator('#clist .crow').first().click().catch(() => {});
        await wait(1200);
        await side.page.screenshot({ path: path.join(OUT, `${scheme}_${s}_${name}.png`) });
        report.styles[`${scheme}/${s}/${name}`] = await styles(side.page);
      }
      const a = report.styles[`${scheme}/${s}/real`], b = report.styles[`${scheme}/${s}/proto`];
      const d = [];
      for (const sel of new Set([...Object.keys(a), ...Object.keys(b)])) {
        if (!a[sel] || !b[sel]) { d.push(`${sel}: ${a[sel] ? 'only real' : 'only prototype'}`); continue; }
        for (const prop of STYLE_PROPS) if (a[sel][prop] !== b[sel][prop] && !['width', 'height'].includes(prop)) d.push(`${sel} ${prop}: real ${a[sel][prop]} / proto ${b[sel][prop]}`);
      }
      report.styles[`${scheme}/${s}/diff`] = d;
      delete report.styles[`${scheme}/${s}/real`];
      delete report.styles[`${scheme}/${s}/proto`];
    }
  }
  report.errors = { real: real.errors, proto: proto.errors };
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
  for (const [k, v] of Object.entries(report.shapes)) if (v.length) console.log('\n## shape ' + k + '\n- ' + v.join('\n- '));
  for (const [k, v] of Object.entries(report.styles)) if (v.length) console.log('\n## style ' + k + '\n- ' + v.join('\n- '));
  console.log('\nerrors', JSON.stringify(report.errors));
  await browser.close();
})();
