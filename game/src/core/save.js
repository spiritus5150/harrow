import { PRESTIGE, localProgress } from '../game/safety.js';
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
  // assist 0-3 (off, low, medium, high); layout holds only the touch buttons the player has moved: { id: { ax, ay, dx, dy, s } }, each a
  // distance from the nearer safe-area edge as a fraction of the screen's short side, so it survives any screen and turning the phone
  settings: { sv: 2, quality: 1, sens: 1, music: 0.7, sfx: 0.9, tv: 0, tvRes: 1, assist: 2, invertY: 0, autoFire: 0, holdCrouch: 0, holdAim: 0, gyro: 0, gyroSens: 1, touchOp: 1, lefty: 0, layout: {}, textSize: 0, cb: 0, calm: 0 },
});
export class Save {
  constructor() { this.data = fresh(); this.ok = true; this.load(); }
  load() { try { const s = localStorage.getItem(KEY); if (s) { const d = JSON.parse(s); const f = fresh(); this.data = { ...f, ...d, equip: { ...f.equip, ...d.equip }, upgrades: { ...f.upgrades, ...d.upgrades }, stats: { ...f.stats, ...d.stats }, settings: { ...f.settings, ...d.settings }, rep: { ...f.rep, ...(d.rep || {}) }, daily: { ...f.daily, ...(d.daily || {}) }, seen: { ...(d.seen || {}) }, open: { ...f.open, ...(d.open || {}) } };
      // a save cut short or edited by hand: what the game indexes into or walks must be the shape it expects
      { const D = this.data, obj = (v) => v && typeof v === 'object' && !Array.isArray(v); for (const k of ['stash', 'done', 'seen', 'ins']) if (!obj(D[k])) D[k] = {}; for (const k of ['pages', 'plan', 'claims']) if (!Array.isArray(D[k])) D[k] = []; }
      this.migrate(d.settings || {}); } } catch (e) { this.ok = false; } }
  // settings saved before aim assist had strengths: ON was what MEDIUM is now
  migrate(old) { const s = this.data.settings; if (old.sv !== 2) { s.sv = 2; if (old.assist === 1) s.assist = 2; } s.assist = Math.max(0, Math.min(3, s.assist | 0)); if (!s.layout || typeof s.layout !== 'object' || Array.isArray(s.layout)) s.layout = {}; }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { this.ok = false; } }
  reset() { const s = this.data.settings, o = this.data.open, rm = this.data.roam, g = this.data.prestige, px = this.data.pxp; this.data = fresh(); this.data.settings = s; this.data.open = o; this.data.roam = rm; this.data.prestige = g; this.data.pxp = px; this.save(); } // (the open-world account is not part of the story save)
  // Hand the Burrow on to the next generation (the caller has already checked the threshold and asked twice). Gone: the
  // stash, rations, kit, Burrow upgrades and story progress, and the HQ Defense stash and upgrades. Kept: settings, journal,
  // the people brought down, statistics, rank, feats and bunk. Returns the new generation, or 0 if the word was not given.
  prestige(word) {
    const d = this.data, lp = localProgress(d); if (word !== PRESTIGE.word || !lp.ok) return 0; const f = fresh();
    for (const k of ['stash', 'money', 'day', 'hungry', 'equip', 'plan', 'upgrades', 'done', 'ended', 'captive', 'daily', 'ins', 'claims']) d[k] = f[k]; delete d.knife;
    if (d.roam) { const r = d.roam; r.stash = {}; r.up = {}; r.banked = 0; r.claimed = {}; r.ins = null; r.out = null; r.claims = []; }
    d.prestige = lp.gen + 1; d.pxp = (d.roam && d.roam.xp) | 0; this.save(); return d.prestige;
  }
}
