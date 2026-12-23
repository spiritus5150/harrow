import { PRESTIGE, localProgress } from '../game/safety.js';
import { freshCamp, mergeCamp } from '../game/director/camp.js';
import { migratePages } from '../game/campaign/pages.js';
let KEY = 'harrow.save.v1';
try { const q = /^(localhost|127\.)/.test(location.hostname) && new URLSearchParams(location.search).get('p'); if (q) KEY += '.' + q.replace(/\W/g, ''); } catch (e) { /* default slot */ }
const fresh = () => ({
  v: 1, started: false, stash: {}, money: 0, day: 49, hungry: false,
  equip: { w1: null, w2: null, armor: null, pack: null }, plan: [],
  upgrades: { workshop: 0, infirmary: 0, garden: 0, radio: 0, lockers: 0 },
  done: {}, pages: [], stats: { raids: 0, extracts: 0, deaths: 0, tripods: 0, kills: 0, taken: 0, escapes: 0 }, ended: false,
  open: { name: '', id: '', key: '' }, roam: null, rescued: 0, rep: { magpie: 0 }, captive: null, daily: { id: '', done: false }, seen: {},
  // prestige: generations handed on (0-5); pxp: HQ Defense XP at the last hand-over; ins: what is insured for the next climb { item: n }; claims: insured kit on its way back [{ it, day }]
  prestige: 0, pxp: 0, ins: {}, claims: [],
  // carry: quest items the story takes from one campaign night into the next { item: n } (a mission's `keep`, main.js endRaid)
  carry: {},
  // camp: what the story campaign remembers between missions (game/director/camp.js): flags a script set, choices made { id: option }, missions done, who is on the roster
  camp: freshCamp(),
  // assist 0-3 (off, low, medium, high); layout holds only the touch buttons the player has moved: { id: { ax, ay, dx, dy, s } }, each a
  // distance from the nearer safe-area edge as a fraction of the screen's short side, so it survives any screen and turning the phone
  settings: { sv: 2, quality: 1, sens: 1, music: 0.7, sfx: 0.9, tv: 0, tvRes: 1, assist: 2, invertY: 0, autoFire: 0, holdCrouch: 0, holdAim: 0, gyro: 0, gyroSens: 1, touchOp: 1, lefty: 0, layout: {}, textSize: 0, cb: 0, calm: 0 },
});
const obj0 = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
// is this parsed thing a save at all? (an object that says it is version 1, or one old enough to say nothing but that has a save's tables)
const isSave = (d) => obj0(d) && (d.v === 1 || (d.v === undefined && (obj0(d.stash) || obj0(d.settings) || obj0(d.done))));
const b64 = (s) => { const u = new TextEncoder().encode(s); let b = ''; for (let i = 0; i < u.length; i += 0x8000) b += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(b); };
const unb64 = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new TextDecoder().decode(u); };
const sum = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16).padStart(8, '0'); }; // (FNV-1a: catches a cut or mistyped text, nothing more)
export class Save {
  constructor() { this.data = fresh(); this.ok = true; this.restored = ''; this.load(); }
  // ---- SAVE SAFETY. Three keys in localStorage: KEY (the save), KEY.tmp (a save being written), KEY.bak (one earlier
  // generation that is known to read: the save as it stood when this session began, moved up at each mission's end by
  // checkpoint()). save() writes the text to .tmp, reads it back, and only then writes KEY and removes .tmp: so a write
  // that is cut short (a full disk, a killed tab) leaves either the old KEY whole or a whole .tmp beside it. load() takes
  // the first of .tmp, KEY, .bak that parses as a save; `restored` is 'bak' when it had to go back a generation and
  // 'lost' when something was stored but none of it reads, and the title screen says so once. Nothing here throws: a browser with no storage plays from a fresh save (ok false).
  load() {
    const read = (k) => { try { const s = localStorage.getItem(k); if (!s) return null; const d = JSON.parse(s); return isSave(d) ? { s, d } : null; } catch (e) { return null; } };
    let had = false; try { had = !!(localStorage.getItem(KEY) || localStorage.getItem(KEY + '.tmp') || localStorage.getItem(KEY + '.bak')); } catch (e) { this.ok = false; }
    // (.tmp first: it is only ever left behind whole, by a write that was verified and then interrupted, so it is the newest)
    const tmp = read(KEY + '.tmp'), main = tmp ? null : read(KEY), bak = tmp || main ? null : read(KEY + '.bak'), got = tmp || main || bak; this.restored = bak ? 'bak' : !got && had ? 'lost' : '';
    if (!got) return; if (!this.adopt(got.d)) { this.ok = false; this.restored = 'lost'; return; }
    try { if (main) localStorage.setItem(KEY + '.bak', got.s); else localStorage.setItem(KEY, got.s); localStorage.removeItem(KEY + '.tmp'); } catch (e) { /* no room for a second copy: the save itself is still whole */ }
  }
  // a parsed save (from storage, or typed in as text) becomes this.data: every table made the shape the game walks
  adopt(d) { try { const f = fresh(); this.data = { ...f, ...d, equip: { ...f.equip, ...d.equip }, upgrades: { ...f.upgrades, ...d.upgrades }, stats: { ...f.stats, ...d.stats }, settings: { ...f.settings, ...d.settings }, rep: { ...f.rep, ...(d.rep || {}) }, daily: { ...f.daily, ...(d.daily || {}) }, seen: { ...(d.seen || {}) }, open: { ...f.open, ...(d.open || {}) }, camp: mergeCamp(d.camp) };
      // a save cut short or edited by hand: what the game indexes into or walks must be the shape it expects
      { const D = this.data, obj = (v) => v && typeof v === 'object' && !Array.isArray(v); for (const k of ['stash', 'done', 'seen', 'ins', 'carry']) if (!obj(D[k])) D[k] = {}; for (const k of ['pages', 'plan', 'claims']) if (!Array.isArray(D[k])) D[k] = []; { const mp = migratePages(D.pages, D.pagesOld); D.pages = mp.pages; if (mp.pagesOld.length) D.pagesOld = mp.pagesOld; } } // (found pages are ids now; an old save's page numbers are set aside in pagesOld, never read as ids)
      this.migrate(obj0(d.settings) ? d.settings : {}); return true; } catch (e) { this.data = fresh(); return false; } }
  // settings saved before aim assist had strengths: ON was what MEDIUM is now
  migrate(old) { const s = this.data.settings; if (old.sv !== 2) { s.sv = 2; if (old.assist === 1) s.assist = 2; } s.assist = Math.max(0, Math.min(3, s.assist | 0)); if (!s.layout || typeof s.layout !== 'object' || Array.isArray(s.layout)) s.layout = {}; }
  save() {
    let s; try { s = JSON.stringify(this.data); } catch (e) { this.ok = false; return false; }
    try { localStorage.setItem(KEY + '.tmp', s); if (localStorage.getItem(KEY + '.tmp') !== s) throw new Error('short write'); }
    catch (e) { // (no room for the copy: drop the older generation and write the save straight, which is what it always did)
      try { localStorage.removeItem(KEY + '.tmp'); localStorage.removeItem(KEY + '.bak'); localStorage.setItem(KEY, s); this.ok = localStorage.getItem(KEY) === s; return this.ok; } catch (x) { this.ok = false; return false; } }
    try { localStorage.setItem(KEY, s); localStorage.removeItem(KEY + '.tmp'); this.ok = true; return true; } catch (e) { this.ok = false; return false; } // (.tmp is left whole for the next load)
  }
  // a point worth going back to (a mission has ended and its result is written): the save as it stands becomes the kept generation
  checkpoint() { if (!this.save()) return false; try { localStorage.setItem(KEY + '.bak', localStorage.getItem(KEY)); return true; } catch (e) { return false; } }
  // ---- the save as text, to carry to another device or keep somewhere safe (Settings). 'HARROW1.' + base64 of the JSON
  // + '.' + a checksum of that base64. importText() refuses anything that is not that, not whole, or not a save; what it
  // accepts goes through adopt(), exactly as a save read from storage does (so an old save's pages and settings migrate),
  // and the save it replaces is kept as the .bak generation. Returns '' on success or the reason it was refused.
  exportText() { try { const b = b64(JSON.stringify(this.data)); return 'HARROW1.' + b + '.' + sum(b); } catch (e) { return ''; } }
  readText(text) {
    const t = String(text ?? '').replace(/\s+/g, ''); if (!t) return { err: 'Nothing to read.' }; if (t.length > 4e6) return { err: 'That is too long to be a save.' };
    const m = /^HARROW1\.([A-Za-z0-9+/=]+)\.([0-9a-f]{8})$/.exec(t); if (!m) return { err: 'That is not a HARROW save. Copy the whole text, from HARROW1 to the last character.' }; if (sum(m[1]) !== m[2]) return { err: 'The text is damaged or incomplete: part of it is missing or changed.' };
    let d; try { d = JSON.parse(unb64(m[1])); } catch (e) { return { err: 'The text is damaged: it does not read as a save.' }; } return isSave(d) ? { d } : { err: 'That text does not hold a save.' };
  }
  checkText(text) { return this.readText(text).err || ''; } // (would importText take it? '' or the reason not: nothing is changed)
  importText(text) {
    const r = this.readText(text); if (r.err) return r.err; const old = JSON.stringify(this.data); if (!this.adopt(r.d)) { try { this.adopt(JSON.parse(old)); } catch (e) { /* fresh */ } return 'That save could not be read.'; }
    try { localStorage.setItem(KEY + '.bak', old); } catch (e) { /* no room: go on */ } this.save(); return '';
  }
  reset() { const s = this.data.settings, o = this.data.open, rm = this.data.roam, g = this.data.prestige, px = this.data.pxp; this.data = fresh(); this.data.settings = s; this.data.open = o; this.data.roam = rm; this.data.prestige = g; this.data.pxp = px; this.save(); } // (the open-world account is not part of the story save)
  // Hand the Burrow on to the next generation (the caller has already checked the threshold and asked twice). Gone: the
  // stash, rations, kit, Burrow upgrades and story progress, and the HQ Defense stash and upgrades. Kept: settings, journal,
  // the people brought down, statistics, rank, feats and bunk. Returns the new generation, or 0 if the word was not given.
  prestige(word) {
    const d = this.data, lp = localProgress(d); if (word !== PRESTIGE.word || !lp.ok) return 0; const f = fresh();
    for (const k of ['stash', 'money', 'day', 'hungry', 'equip', 'plan', 'upgrades', 'done', 'ended', 'captive', 'daily', 'ins', 'claims', 'camp', 'carry']) d[k] = f[k]; delete d.knife;
    if (d.roam) { const r = d.roam; r.stash = {}; r.up = {}; r.banked = 0; r.claimed = {}; r.ins = null; r.out = null; r.claims = []; }
    d.prestige = lp.gen + 1; d.pxp = (d.roam && d.roam.xp) | 0; this.save(); return d.prestige;
  }
}
