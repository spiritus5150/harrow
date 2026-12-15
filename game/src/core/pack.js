// Asset packs: many small files concatenated into one download. Falls back to plain fetch when no pack exists.
const files = new Map();
export const Pack = {
  async load(url, onProgress, again) {
    try {
      const r = await fetch(url); if (!r.ok) return false;
      const j = await r.json(); const bin = atob(j.d); j.d = null; const n = bin.length; const u8 = new Uint8Array(n);
      for (let i = 0; i < n; i++) u8[i] = bin.charCodeAt(i);
      const buf = u8.buffer;
      for (const k in j.i) files.set(k, { buf, o: j.i[k][0], n: j.i[k][1] });
      if (onProgress) onProgress();
      return true;
    } catch (e) { return again ? false : (await new Promise((r) => setTimeout(r, 800)), this.load(url, onProgress, true)); } // one retry: a dropped download should not cost the whole session
  },
  has(path) { return files.has(path); },
  // returns a fresh ArrayBuffer copy (decodeAudioData detaches its input)
  async get(path) {
    const f = files.get(path);
    if (f) return f.buf.slice(f.o, f.o + f.n);
    try { const r = await fetch(path); if (!r.ok) return null; return await r.arrayBuffer(); } catch (e) { return null; }
  },
};
