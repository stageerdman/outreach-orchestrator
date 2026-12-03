// Builds the single-file prototype: the real public/index.html, with resolve.js and
// sent.js inlined into its module, and the dummy data + fake backend injected before it.
// Run: node marketing/prototype/build.js  →  marketing/prototype/outreach-prototype.html
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const here = (p) => fs.readFileSync(path.join(__dirname, p), 'utf8');

// An ES module file → an IIFE that returns its exports.
function inline(file, names) {
  const src = read(file).replace(/^export (const|function) /gm, '$1 ');
  return `const { ${names.join(', ')} } = (() => {\n${src}\nreturn { ${names.join(', ')} };\n})();`;
}

let html = read('public/index.html');
const IMPORTS = [
  ["import { placeholders, hasGender, resolve, htmlToText } from '/resolve.js';", inline('public/resolve.js', ['placeholders', 'hasGender', 'resolve', 'htmlToText'])],
  ["import { inHistory } from '/sent.js';", inline('public/sent.js', ['inHistory'])],
];
for (const [line, code] of IMPORTS) {
  if (!html.includes(line)) throw new Error(`index.html changed: import not found: ${line}`);
  html = html.replace(line, () => code);
}
if (/^\s*import /m.test(html)) throw new Error('index.html has an import the build does not inline');

const MODULE = '<script type="module">';
if (html.split(MODULE).length !== 2) throw new Error('expected exactly one module script in index.html');
// The app's model list and default prompts, read from lib/settings.js so Settings shows
// exactly what the app shows (data.js reads them as APP_SETTINGS).
const settingsSrc = read('lib/settings.js');
const APP_SETTINGS = {};
for (const name of ['MODELS', 'DRAFT_PROMPT', 'STYLE_PROMPT', 'COACH_PROMPT', 'BUILD_PROMPT']) {
  const m = settingsSrc.match(new RegExp(`^export const ${name} = (\`(?:\\\\[\\s\\S]|[^\`\\\\])*\`|\\[[^\\]]*\\]);`, 'm'));
  if (!m) throw new Error(`lib/settings.js changed: ${name} not found`);
  APP_SETTINGS[name] = new Function(`return ${m[1]};`)();
}
const backend = `<script>\nconst APP_SETTINGS = ${JSON.stringify(APP_SETTINGS).replace(/</g, '\\u003c')};\n${here('data.js')}\n${here('fake-api.js')}\n</script>\n`;
html = html.replace(MODULE, () => backend + MODULE);
html = html.replace('<title>Outreach</title>', '<title>Outreach — prototype</title>');

const parts = html.split(/<script[^>]*>/).slice(1).map((s) => s.split('</script>')[0]);
if (parts.some((s) => /<\/script/i.test(s))) throw new Error('inlined code contains </script>');

const out = path.join(__dirname, 'outreach-prototype.html');
fs.writeFileSync(out, html);
console.log(`Wrote ${out} (${Math.round(html.length / 1024)} KB)`);
