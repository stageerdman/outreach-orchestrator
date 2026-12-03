#!/usr/bin/env node
// Checks a rendered video: prints stream info and pulls frames out of the file itself.
//   node probe.js [file.mov] [sec,sec,...]   frames → stills/probe_<sec>.png
const ffmpeg = require('ffmpeg-static');
const { spawnSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const file = path.resolve(__dirname, process.argv[2] || 'outreach-loop.mov');
const times = (process.argv[3] || '0.5,14,27.9').split(',');
const info = spawnSync(ffmpeg, ['-hide_banner', '-i', file], { encoding: 'utf8' });
console.log(info.stderr.split('\n').filter((l) => /Duration|Stream/.test(l)).join('\n'));
fs.mkdirSync(path.join(__dirname, 'stills'), { recursive: true });
for (const t of times) {
  const out = path.join(__dirname, 'stills', `probe_${t}.png`);
  spawnSync(ffmpeg, ['-y', '-loglevel', 'error', '-ss', t, '-i', file, '-frames:v', '1', out]);
  console.log(out);
}
