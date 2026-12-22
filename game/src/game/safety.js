// Safety nets that soften a loss without removing it: the free scavenger kit, the one self-revive a raid, insurance, and
// handing the Burrow on to the next generation. Plain data and bookkeeping shared by the client, the local stand-in for
// the server (roam.js) and the game server itself (server/worker.js): no rendering imports here.
import { ITEMS } from './data.js';

// ---- the free scavenger kit: always there, deliberately weak. A kit run has no secure pouch, risks none of your own gear,
// and the kit's own things are handed back at the hatch (found loot is yours).
export const SCAV_KIT = { w: ['pistol'], bag: [['a9', 18], ['bandage', 1]], knife: 2 };
export const kitTally = (k = SCAV_KIT) => { const t = {}; for (const [id, n] of k.bag) t[id] = (t[id] || 0) + n; return t; };
// The same kit in a Raid (the old Scavenger run, now this): the server says what is in it, writes down what is owed back,
// takes that out of whatever the run banks, and never insures it. cool: ms between kit runs; day: runs a Pacific day;
// pts: what a kit run's banked points count for where runners can shoot each other; prot: seconds nobody can hurt a kit
// runner fresh off the tunnel (it ends the moment they fire).
export const RAIDKIT = { cool: 10 * 60000, day: 8, pts: 0.5, prot: 12 };
// the kit as the server sent it, checked (weapons this build knows, real items, sane counts), or this build's own if it is not usable
export function raidKit(k, weapons) { if (!k || typeof k !== 'object' || !Array.isArray(k.w) || !Array.isArray(k.bag)) return SCAV_KIT; const w = k.w.filter((x) => typeof x === 'string' && Object.hasOwn(weapons, x)).slice(0, 2), bag = k.bag.filter((x) => Array.isArray(x) && typeof x[0] === 'string' && Object.hasOwn(ITEMS, x[0]) && x[1] > 0 && x[1] <= 99).slice(0, 8).map((x) => [x[0], Math.floor(x[1])]); return w.length ? { w, bag, knife: Math.max(0, Math.min(5, k.knife | 0)) } : SCAV_KIT; }
export const kitOwed = (k = SCAV_KIT, items = ITEMS) => { const t = kitTally(k); for (const id in items) if (items[id].weapon && k.w.includes(items[id].weapon)) t[id] = (t[id] || 0) + 1; return t; };
// what comes home from a kit run: the haul less the kit's own worth of each thing, and less one of each kit weapon
export function stripKit(haul, kit) {
  const owe = { ...(kit.bag || {}) }, bag = []; for (const s of haul.bag) { const k = Math.min(s.n, owe[s.id] || 0); if (k) owe[s.id] -= k; if (s.n - k > 0) bag.push({ id: s.id, n: s.n - k }); }
  const ws = haul.weapons.slice(); for (const w of kit.w || []) { const i = ws.indexOf(w); if (i >= 0) ws.splice(i, 1); }
  return { bag, weapons: ws, value: bag.reduce((a, s) => a + (ITEMS[s.id] ? ITEMS[s.id].v : 0) * s.n, 0) };
}

// ---- self-revive: once a raid, a runner who would die with nobody to pull them up goes down instead
// wait: seconds on the ground before the hold can start; hold: seconds of holding USE; time: seconds until they bleed out;
// buf: damage a downed runner soaks before a second hit is the last one; FINAL: what kills a downed runner outright
export const SELF = { wait: 4, hold: 6, time: 45, hp: 25, bleed: 2, noise: 30, buf: 40 };
export const FINAL = { heat: 1, beam: 1, stomp: 1, crush: 1, blast: 1 };

// ---- insurance: a fifth of an item's worth, paid before the climb; if you die, what you still carried comes back later
export const INS = { rate: 0.2, keep: 8 };
export const premium = (id, n = 1) => (ITEMS[id] && ITEMS[id].v > 0 ? Math.max(1, Math.ceil(ITEMS[id].v * n * INS.rate)) : 0);
const tidy = (o) => { for (const k in o) if (!(o[k] > 0)) delete o[k]; return o; };
export const tally = (list) => { const t = {}; if (Array.isArray(list)) for (const x of list) { const id = Array.isArray(x) ? x[0] : x && x.id, n = Array.isArray(x) ? x[1] : x && x.n; if (typeof id === 'string' && Object.hasOwn(ITEMS, id) && n > 0) t[id] = (t[id] || 0) + Math.floor(n); } return t; };
// Raid and HQ Defense: kit is drawn from the stash inside the walls, so the account keeps a ledger of what it drew this
// raid (A.out), and only that can be insured: the free kit never can. A is the account record, s whatever holds `banked`.
export function outNote(A, m, got, kept) {
  if (!A.out || A.out.m !== m) A.out = { m, it: {} }; const o = A.out.it; for (const [id, n] of got || []) o[id] = (o[id] || 0) + n; for (const [id, n] of kept || []) if (o[id]) o[id] = Math.max(0, o[id] - n); tidy(o);
  if (A.ins && A.ins.m === m) { for (const id in A.ins.it) A.ins.it[id] = Math.min(A.ins.it[id], o[id] || 0); tidy(A.ins.it); } // put back on the shelf: no longer at risk, no longer covered
}
export function insure(A, s, m, items) {
  if (!m || !A.out || A.out.m !== m) return { err: 'Only what you drew from the stash this raid can be insured.' }; if (!A.ins || A.ins.m !== m) A.ins = { m, it: {} };
  let cost = 0; const add = []; for (const [id, n] of items) { const k = Math.min(n, (A.out.it[id] || 0) - (A.ins.it[id] || 0)); if (k > 0 && premium(id, k)) { cost += premium(id, k); add.push([id, k]); } }
  if (!add.length) return { err: 'Only what you drew from the stash this raid can be insured.' }; if ((s.banked || 0) < cost) return { err: 'The premium is ' + cost + ' rations, and there is not that much banked.' };
  s.banked -= cost; for (const [id, k] of add) A.ins.it[id] = (A.ins.it[id] || 0) + k; return { cost, add };
}
// the insured runner died: the policy becomes a claim, held until `due` (the server: when that raid's clock runs out)
export function insDied(A, m, due) { A.out = A.out && A.out.m === m ? null : A.out; if (!A.ins || A.ins.m !== m) return false; const it = tidy(A.ins.it); A.ins = null; if (!Object.keys(it).length) return false; A.claims = (A.claims || []).concat([{ m, it, due }]).slice(-INS.keep); return true; }
// some of it was not lost after all (kept in the pouch, picked back up, or taken off the body by somebody else): not returned
export function insVoid(A, m, items) { let hit = false; for (const [id, n] of items) { let k = n; for (const it of [A.ins && A.ins.m === m ? A.ins.it : null].concat((A.claims || []).filter((c) => c.m === m).map((c) => c.it))) { if (!it || !it[id] || k <= 0) continue; const d = Math.min(k, it[id]); it[id] -= d; k -= d; hit = true; tidy(it); } } if (A.claims) A.claims = A.claims.filter((c) => Object.keys(c.it).length); return hit; }
// pay every claim that is due into a stash (a shelf must be free for a new kind of thing); returns what was paid, or null
export function insPay(A, stash, cap, ready) {
  const paid = {}; let any = false; for (const c of A.claims || []) { if (!ready(c)) continue; for (const id in c.it) { if (!ITEMS[id] || (!Object.hasOwn(stash, id) && Object.keys(stash).length >= cap)) continue; stash[id] = Math.min(9999, (stash[id] || 0) + c.it[id]); paid[id] = (paid[id] || 0) + c.it[id]; delete c.it[id]; any = true; } }
  if (any) A.claims = A.claims.filter((c) => Object.keys(c.it).length); return any ? paid : null;
}
export const listText = (it) => Object.keys(it || {}).filter((k) => it[k] > 0).map((k) => (it[k] > 1 ? it[k] + ' ' : '') + (ITEMS[k] ? ITEMS[k].n : k)).join(', ');

// ---- prestige: no forced wipe. A runner who has got far enough may hand everything on; each generation (five at most)
// keeps a small permanent edge and a numeral by their name.
export const PRESTIGE = { max: 5, xp: 9900, pts: 2000, word: 'LEAVE' }; // xp: HQ Defense XP earned since the last hand-over (rank 10's worth); pts: Raid points earned for a squad since the last one
export const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];
export const genOf = (g) => Math.max(0, Math.min(PRESTIGE.max, g | 0));
export const roman = (g) => ROMAN[genOf(g)];
export const genBonus = (g) => { g = genOf(g); return { slots: g, secure: Math.ceil(g / 2), vault: 2 * g }; }; // +1 pack slot and +2 vault shelves a generation; +1 secure-pouch stack at I, III and V
export const genLine = (g) => { const b = genBonus(g); return '+' + b.slots + ' pack slot' + (b.slots === 1 ? '' : 's') + ' · +' + b.secure + ' secure-pouch stack' + (b.secure === 1 ? '' : 's') + ' · +' + b.vault + ' vault shelves'; };
// the local save (Story and HQ Defense share one Burrow): the story finished, or a rank 10's worth of HQ Defense XP since last time
export function localProgress(S) { const xp = Math.max(0, ((S.roam && S.roam.xp) | 0) - (S.pxp | 0)); return { gen: genOf(S.prestige), ended: !!S.ended, xp, need: PRESTIGE.xp, ok: genOf(S.prestige) < PRESTIGE.max && (!!S.ended || xp >= PRESTIGE.xp) }; }
