// Browsers keep the game's files for ten minutes, so after an update a reload could run the old game. Every file is asked for
// with a mark made from what's in it (net.js?v=1a2b3c4d): a changed file gets a new mark, and no browser can mix it up with the old one.
// node tools/stamp.js writes the marks. node tools/stamp.js check only says whether they're right.
const fs = require('fs'), path = require('path'), site = path.join(__dirname, '../site'), only = process.argv[2] === 'check';
const mark = text => require('crypto').createHash('sha1').update(text).digest('hex').slice(0, 8), fresh = {}; let old = 0;
const LOADS = [['art.js', 'faceparts.png'], ['game.js', 'faces.png'], ['net.js', 'peerjs.min.js'], ['index.html', 'faces.png', ...['map', 'storm', 'sim', 'net', 'weapons', 'art', 'look', 'fx', 'stormview', 'pad', 'game'].map(n => `${n}.js`)]]; // the page last, because its marks depend on the others
for (const [file, ...uses] of LOADS) {
  const full = path.join(site, file), was = fs.readFileSync(full, 'utf8'); let now = was;
  for (const u of uses) {
    let n = 0; now = now.replace(new RegExp(`(["'(])${u.replace(/\./g, '\\.')}(\\?v=\\w+)?(["')])`, 'g'), (_, a, b, c) => { n++; return `${a}${u}?v=${mark(fresh[u] ?? fs.readFileSync(path.join(site, u)))}${c}`; });
    if (!n) { console.log(`${file} no longer loads ${u}: correct LOADS in tools/stamp.js`); process.exit(1); }
  }
  fresh[file] = now; if (now !== was) { old++; if (!only) fs.writeFileSync(full, now); }
}
console.log('file marks:', !old ? 'ok' : only ? 'OLD, run node tools/stamp.js' : 'written'); process.exit(only && old ? 1 : 0);
