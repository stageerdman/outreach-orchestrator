// Makes features.html one self-contained file: the hero poster and a light copy of the
// loop film are built into it, so it plays the same when copied out of this folder.
//   node standalone.js              encode the film, then inline film + poster into features.html
//   node standalone.js --crf 30     pick the film's quality (lower = sharper, bigger; default 28)
// The film is re-encoded from ../loop-video/outreach-loop.mov (H.264, 1920x1080, 30 fps, no audio).
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFileSync } = require('child_process');
const ffmpeg = require('ffmpeg-static');

const here = __dirname;
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const src = path.join(here, '..', 'loop-video', 'outreach-loop.mov');
const html = path.join(here, 'features.html');
const poster = path.join(here, 'features_hero_poster.jpg');
const tmp = path.join(os.tmpdir(), 'features_hero_film.mp4');

execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', src, '-an',
  '-c:v', 'libx264', '-preset', 'veryslow', '-crf', arg('crf', '28'), '-tune', 'animation', '-r', '30',
  '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-level', '4.0',
  '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
  '-tag:v', 'avc1', '-movflags', '+faststart', tmp], { stdio: 'inherit' });
const film = fs.readFileSync(tmp);
const jpg = fs.readFileSync(poster);
console.log(`film ${(film.length / 1e6).toFixed(2)} MB, poster ${(jpg.length / 1e3).toFixed(0)} KB`);

let s = fs.readFileSync(html, 'utf8');
// Poster: a data URI on the <video>, so the hero is never blank (also without JavaScript).
s = s.replace(/poster="[^"]*"/, `poster="data:image/jpeg;base64,${jpg.toString('base64')}"`);
// Film: base64 in an inert block at the end; the page script turns it into a blob: URL
// (Safari won't play a long data: video). Replaced in place on every run.
const block = `<script type="application/octet-stream" id="film-data">${film.toString('base64')}</script>\n`;
const re = /<script type="application\/octet-stream" id="film-data">[^<]*<\/script>\n/;
s = re.test(s) ? s.replace(re, block) : s.replace('</body>', block + '</body>');
fs.writeFileSync(html, s);
fs.unlinkSync(tmp);
console.log(`features.html ${(Buffer.byteLength(s) / 1e6).toFixed(2)} MB`);
