// Smaller copies of posters for TVs: /img/<name>.jpg?w=300 (posters) or 480 (wide pictures). Made once with ffmpeg, then kept beside the originals.
// Anything unexpected falls through to the full-size picture, so a poster is never missing because of this.
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { IMG_DIR } = require('../tmdb');
const DIR = path.join(IMG_DIR, 'small');
const making = new Map(), queue = [];
let running = 0;

function pump() {
  while (running < 3 && queue.length) {
    const { src, dest, w, done } = queue.shift();
    running++;
    const part = `${dest}.${process.pid}.part.jpg`;
    execFile('ffmpeg', ['-v', 'error', '-y', '-i', src, '-vf', `scale='min(${w},iw)':-2:flags=lanczos`, '-frames:v', '1', '-q:v', '3', part], { timeout: 15000 }, err => {
      running--;
      try { if (!err) fs.renameSync(part, dest); else fs.rmSync(part, { force: true }); } catch (e) { err = e; }
      done(!err);
      pump();
    });
  }
}
function make(src, dest, w) {
  if (!making.has(dest)) making.set(dest, new Promise(done => { queue.push({ src, dest, w, done }); pump(); }).finally(() => making.delete(dest)));
  return making.get(dest);
}
module.exports = async (req, res, next) => {
  const w = req.query.w;
  if ((w !== '300' && w !== '480') || !/^[a-f0-9]+\.jpg$/.test(req.params.name)) return next();
  try {
    const src = path.join(IMG_DIR, req.params.name), dest = path.join(DIR, `${w}-${req.params.name}`);
    if (!fs.existsSync(src)) return next();
    if (!fs.existsSync(dest)) { fs.mkdirSync(DIR, { recursive: true }); if (!await make(src, dest, w)) return next(); }
    res.set('Cache-Control', 'private, max-age=2592000, immutable').sendFile(dest);
  } catch { next(); }
};
