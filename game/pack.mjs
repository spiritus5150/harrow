// Builds game/dist: the deployable folder with small files packed into two blobs.
import fs from 'node:fs'; import path from 'node:path';
const pub = 'public', out = 'dist';
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const all = walk(pub).map((f) => path.relative(pub, f).split(path.sep).join('/'));
function pack(name, list) {
  const idx = {}; const bufs = []; let o = 0;
  for (const f of list) { const b = fs.readFileSync(path.join(pub, f)); idx[f] = [o, b.length]; bufs.push(b); o += b.length; }
  fs.writeFileSync(path.join(out, name), JSON.stringify({ i: idx, d: Buffer.concat(bufs).toString('base64') })); console.log(name, list.length, 'files', (o / 1048576).toFixed(1), 'MB');
}
const models = all.filter((f) => f.startsWith('models/') && f.endsWith('.glb'));
const sfx = all.filter((f) => f.startsWith('audio/sfx/'));
const env = all.filter((f) => f.endsWith('.hdr'));
pack('models.pack.json', models); pack('sfx.pack.json', sfx); pack('env.pack.json', env);
const skip = new Set([...models, ...sfx, ...env]);
let n = 3; for (const f of all) { if (skip.has(f) || f.endsWith('.map') || f.endsWith('.pack')) continue; fs.mkdirSync(path.dirname(path.join(out, f)), { recursive: true }); fs.copyFileSync(path.join(pub, f), path.join(out, f)); n++; }
// stamp the offline cache with the assets' fingerprint, so an installed app drops stale packs after a deploy
{ const crypto = await import('node:crypto'); const h = crypto.createHash('sha1'); for (const f of walk(out).sort()) { if (/(game\.js|style\.css|index\.html|sw\.js)$/.test(f)) continue; const st = fs.statSync(f); h.update(f + ':' + st.size + ':'); if (st.size < 4e6 || f.endsWith('.pack.json')) h.update(fs.readFileSync(f)); }
  const sw = path.join(out, 'sw.js'), id = h.digest('hex').slice(0, 10); fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace("'harrow-v1'", "'harrow-" + id + "'")); console.log('cache id', id); }
console.log('dist files:', n);
