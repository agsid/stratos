// Packs each folder in addons/ into dist/<name>.addon.json (uploaded with the release) and
// writes src/main/addon-hashes.json, so the built app only installs that exact file.
// Run before electron-builder: `node build/pack-addons.js`.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const version = require(path.join(ROOT, 'package.json')).version;
const FILE_RE = /^[a-z0-9_-]+\.(html|js|css|svg)$/;
const hashes = {};
fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
for (const name of fs.readdirSync(path.join(ROOT, 'addons')).sort()) {
  const dir = path.join(ROOT, 'addons', name);
  if (!fs.statSync(dir).isDirectory()) continue;
  const files = {};
  // Same bytes on every OS: Windows checkouts may turn \n into \r\n.
  for (const f of fs.readdirSync(dir).sort()) if (FILE_RE.test(f)) files[f] = fs.readFileSync(path.join(dir, f), 'utf8').replace(/\r\n/g, '\n');
  const buf = Buffer.from(JSON.stringify({ name, version, files }));
  fs.writeFileSync(path.join(ROOT, 'dist', `${name}.addon.json`), buf);
  hashes[name] = crypto.createHash('sha256').update(buf).digest('hex');
  console.log(`${name}.addon.json  ${(buf.length / 1024).toFixed(1)} KB  ${hashes[name]}`);
}
fs.writeFileSync(path.join(ROOT, 'src', 'main', 'addon-hashes.json'), `${JSON.stringify(hashes, null, 1)}\n`);
