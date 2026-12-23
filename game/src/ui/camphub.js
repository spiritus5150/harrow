// The campaign shell: the shelter screen (people board, rations, wall of names, tonight's climb), conversations, the
// journal, chapter select, the ending gallery, the after-mission debrief, and the card player every text card uses.
// Everything shown here is data. The story lives in game/story.js; this file only reads it, and reads it tolerantly:
// anything story.js does not export yet falls back to a small built-in set so the shell can be played and tested.
//
// ---- STATE ----------------------------------------------------------------------------------------------------
// Two objects in the save, both made whole on every read:
//   save.data.camp   (game/director/camp.js)  flags, choices, done, roster: what mission scripts set and test
//   save.data.hubc   (this file)              the shelter's own book: day, rations, souls, who is where, what was said
// (hubc is not inside camp because mergeCamp() rebuilds camp from known keys on every load and would drop it.)
//
//   camp(save) -> { day, place, rations, souls, count, people: [{ id, n, role, alive, where, note, epi }], flags, done,
//                   talks: { id: 1 }, choices: { id: { o, t, day } }, pages: [index], endings: { id: 1 } }
//   A normalised snapshot (people is a fresh array; flags and done are the live objects). `where` is one of
//   'burrow' | 'sea' | 'pens' | 'missing' | 'gone' | 'dead'. This is also what every `when: (camp) => bool` receives.
//
// ---- HELPERS FOR MISSION SCRIPTS (all save at once, all tolerate bad arguments) ---------------------------------
//   campLose(save, id, epitaph, opts)   a person is dead: crossed on the wall with the epitaph, one soul off the board.
//                                       `id` is a CAST id, or any name ('Hollis'): an unknown name is added to the wall.
//                                       opts.where 'missing' | 'pens' | 'sea' | 'gone' takes them off the board without a
//                                       death (the wall shows where); opts.count === false leaves the soul count alone.
//   campSave(save, id, note)            a person is brought down or brought back: alive, in the shelter, one soul on the
//                                       board if they were not on it. An unknown name is added to the wall.
//   campSouls(save, delta, reason)      people without names: the fever took five, twenty went on the boat.
//   campRations(save, delta, reason)    days of food in the stores, up or down (halves allowed); never below zero.
//   campDay(save, n)                    set the day on the board (it never runs backwards).
//   campFlag(save, k, v)                a campaign flag, written where the director's conditions read it (camp.flags).
//   campNote(save, id, note)            one line under a person's name on the board ("has not spoken since Tuesday").
//   campCount(save, n)                  THE COUNT on the board (null blanks it: "Wren is working on it").
//   campEnding(save, id)                an ending has been seen (the gallery on the title screen).
//
// The three board numbers are also campaign flags (camp.flags.souls / rations / count), mirrored both ways: a mission
// script that sets one moves the board, and conditions can read them.
//
// ---- WHAT story.js MAY EXPORT (every one optional; the full reference with examples is HUB_API.md) -----------------
//   `when` anywhere below is a condition (see cond()): a function of camp(save), 'flag', '!flag', 'done:c04', 'place:culvert',
//   or { flag, eq | ne | gte | lt } / { done } / { place } / { alive } / { here } / { all } / { any } / { not }. Talks, scenes,
//   ambient lines, cast and places also take `after: 'c04'` and `until: 'c06'` (mission ids).
//   HUB        { day, rations, souls, count, tinsPerDay, roll: [names of the unnamed], ration: [[atOrBelow, text, 'ok'|'amber'|'red']],
//                places: [{ id, n, sub, line, wall, off: ['bench', …], eat, when | after }]  (the shelter moves: the last that holds),
//                lines: [{ label, flag, when }]  (extra rows on the board, read from flags) }
//   HUB_SCENES [{ id, title, sub, when | after, lines, choice, cards }]   scripted scenes between missions: the first unseen one
//              that holds plays when the shelter is entered. Lines may carry a third element, a condition. A choice's options
//              take `when` and `note` (the cost line under it); `choice.after` is said after any reply.
//   HUB_AMBIENT [{ t, when | after | until }]   what you hear walking through: one per visit
//   CAST       [{ id, n, role, c, where, from, until, when, wall, idle }]   id matches SPEAKERS; `from`/`until` are mission ids
//              (present once that mission is done / gone once it is); `when(camp)`; `idle` is said when there is nothing new.
//   HUB_STATES { castId: [{ when: (camp) => bool, t: 'mending the set' }, …] }   first that holds is shown; no `when` always holds
//   HUB_TALKS  [{ id, who, when: (camp) => bool, lines: [[speaker, text], …], once: true,
//                 choice: { id, prompt, options: [{ id, t, set: { flag: value }, reply: [[speaker, text], …], log: 'in-world line for the journal',
//                           rations: ±days, souls: ±n }] } }]
//   HUB_LINES  { haul, empty, lost, saved, fail, taken }   each [speaker, text] or a list of them: the one line on the debrief
//   DECISIONS  { choiceId: { optionId: 'You brought the Vargas down the steps.' } }   for choices made inside missions
//   ENDINGS    [{ id, n, d, cards }]   the gallery; PAGE_GROUPS [{ n, pages: [index] }]   the journal's shelves
//   MISSIONS[i]: day (number), cond or conditions (['Dusk, rain', 'The Bellman walks Tanner Row']), walks ([names]), recap (string
//              or [strings]), debrief ([speaker, text] or { ok, fail }), rations (days added on first completion), needs (a flag a
//              hub conversation must set before DEPART opens), when(camp), ending (id recorded when a finale is completed).
//
// ---- THE DEBRIEF RESULT (main.js endRaid -> menus.campResult -> out.camp) ----------------------------------------
//   { id, name, ok, complete, first, replay, taken,
//     rations: { before, after, parts: [[reason, delta], …] }, food, water, medicine, parts,   (what came down the hatch)
//     souls: { before, after }, lost: [{ n, epi, where }], saved: [{ n }], pages: [index], line: [speaker, text] }
//
// ---- DECISIONS (things the bible does not settle; each is marked here so that an editor can find and change it) -----
//   1. THE BATTERY'S STORES (c10). The bible says RATIONS after c10 are "the Battery's stores" and gives no figure.
//      PLACEHOLDER KEPT: STORES.c10 = 8 days (the figure the stubs used). settle() opens the board at it when c10 ends,
//      unless the mission's script set RATIONS itself that night (`flag.set rations value … save: true`), and the night
//      the stores are opened is not charged its days. Eight, at the Culvert's two days a day, is c11 and c12 with a
//      day to spare and nothing hauled: the squeeze of Act IV is the place, not the starting figure.
//   2. DEATH ON A CAMPAIGN NIGHT. The bible gives the rule ("death: checkpoint at the last step") and no words. main.js
//      says: "You were carried down. You do not remember by whom." where there is a shelter under the night, and "It does
//      not end there. It is walked again." where there is none (c00, c07–c09, c14, c15, c15b). The button reads WAKE IN
//      <the shelter's name> or AGAIN. The old "a runner from the east tunnel" line is kept for the old missions only.
//   3. TAKEN. The production's rule (from the campaign's coordinator, not the bible): a basket that closes before c09 is a lost night, walked again from its last
//      checkpoint with one line ("The lid closes. It does not hurt. That is the worst of it. It does not end there. It is
//      walked again."), and never the Pens: c08 is the first time the story lets you be taken and c09 the first sight of
//      the rows. THIS DEPARTS FROM THE BIBLE'S LETTER (c01, line 473: "if the basket closes, the existing Pen flow
//      applies"; c09, line 1042: "Free-play Pens (taken alive in any other mission) keep working"). From c10 on those lines
//      stand: 'pens' where a shelter follows, unless the night dressed you (`bare`, `kit`). A mission may say otherwise:
//      `takenTo: 'pens' | 'retry' | 'story'` (main.js takenRule). Dying in the free-play Pens during the campaign does not
//      hand your bunk to "the next runner": the story has one runner. You are carried down without your kit (composed).
//   4. RATIONS. The bible's worked example (11 kg = 1.8 days, about fifteen tins a day) cannot be met by one runner and
//      makes the collapse unavoidable; the campaign uses HUB.tinsPerDay = 2.5 (hub.js), and the common stores hold at
//      most STORE_MAX = 14 days of what is hauled: past that, tins stay on your own shelf. Script additions (sacks,
//      cases, the Battery's stores) are not capped. A night that is NOT finished (death, taken, home with the job
//      undone) costs one day at the place's rate, not the mission's days, and gives back whatever its script had added;
//      the mission's days are charged once, by the night that ends it. Nobody leaves over a lost night. Free raids and
//      contracts cost the board nothing and your own shelf is no longer eaten from while a campaign is on.
//      Simulated (scratch agC/rations.mjs; hauls of 1 / 2.5 / 5 / 9 tins a free night): end of Act II = 0 (careless,
//      3 nights at zero), 0 (weak, 1 night at zero), 2.5–4.5 (average), 8.5 (strong; 11 with both garden tiers).
//   5. CO-OP. A guest's own campaign is never written by a night in somebody else's: no mission done, no board, no
//      flags. They keep what they carried down (tins included) and the pages they read.
import * as STORY from '../game/story.js';
import { FRAGMENT_NIGHTS } from '../game/campaign/lore.js';
import * as dcamp from '../game/director/camp.js';
import { ITEMS } from '../game/data.js';
import { rep as magpieRep, perks } from '../game/people.js';
import { itemRow } from './hud.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const obj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const arr = (v) => (Array.isArray(v) ? v : []);
const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
const key = (k) => typeof k === 'string' && k.length > 0 && k.length <= 48 && k !== '__proto__' && k !== 'constructor' && k !== 'prototype';
const str = (v, n = 160) => (typeof v === 'string' ? v.slice(0, n) : '');
const WHERE = { burrow: '', sea: 'at sea', pens: 'taken to the Pens', missing: 'missing', gone: 'gone', dead: '' };
// A condition, wherever the data says `when` (and as the optional third element of a spoken line): a function of camp(save);
// a string: 'told' (flag is truthy), '!told', 'done:c04', '!done:c04', 'place:culvert'; or an object: { flag, eq | ne | gte | lt },
// { done: 'c04' }, { place: 'office' }, { alive: 'tomas' }, { here: 'pell' }, { all: [...] }, { any: [...] }, { not: ... }. Nothing at all holds.
function cond(c, save) {
  try {
    if (c === undefined || c === null) return true; if (typeof c === 'function') return !!c(camp(save)); if (typeof c === 'boolean') return c; if (Array.isArray(c)) return c.every((x) => cond(x, save));
    if (typeof c === 'string') { if (c[0] === '!') return !cond(c.slice(1), save); if (c.startsWith('done:')) return !!(save.data.done || {})[c.slice(5)]; if (c.startsWith('place:')) return placeNow(save).id === c.slice(6); return !!flagsOf(save)[c]; }
    if (!obj(c)) return false; if (c.all) return arr(c.all).every((x) => cond(x, save)); if (c.any) return arr(c.any).some((x) => cond(x, save)); if (c.not !== undefined) return !cond(c.not, save);
    if (c.done !== undefined) return !!(save.data.done || {})[c.done]; if (c.place !== undefined) return placeNow(save).id === c.place;
    if (c.alive !== undefined || c.here !== undefined) { const p = people(save).find((x) => x.id === (c.alive ?? c.here)); return !!p && p.alive && (c.here === undefined || p.where === 'burrow'); }
    if (c.flag !== undefined) { const v = flagsOf(save)[c.flag]; if ('eq' in c) return v === c.eq; if ('ne' in c) return v !== c.ne; if ('gte' in c) return (+v || 0) >= c.gte; if ('lt' in c) return (+v || 0) < c.lt; return !!v; }
    return false;
  } catch (e) { return false; }
}
const still = () => document.body.classList.contains('calm') || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);

// ---------------------------------------------------------------------------------------------- built-in content
// Used only where story.js does not (yet) export its own. Kept in the campaign's voice so the screens read true.
const D_HUB = { place: 'Marlow Line', rations: 9, souls: 62, count: null, tinsPerDay: 3,
  roll: ['Hollis', 'Mrs Pryce', 'Old Benno', 'Sal Whitcombe', 'The Okafor twins', 'Ruth Lindqvist', 'Mr Teague', 'Nan Farrow', 'Davey Farrow', 'Iris Bell', 'Josiah Crane', 'Peg Malloy', 'The Hartley boy', 'Sister Agnes', 'Len Draper', 'Miriam Katz', 'Tobias Wynn', 'Little Ada'],
  ration: [[0, 'The stores are empty. Nobody ate tonight. You climb weaker for it.', 'red'], [3, 'Two meals have become one. The children are fed first; the runners second.', 'red'], [6, 'Odile has cut the evening ladle by half. Nobody has said anything yet.', 'amber'], [1e9, 'Tonight, everybody ate.', 'ok']] };

// What the screens read: story.js (the campaign's text modules), settled for THIS session. Every string that can carry a
// {token} goes through campaign/coop.js before it is shown: hubFor(coop, flags) resolves the hub's own text ({the runner},
// {solo|co-op}, {boarded:w} …) and drops the lines marked 'coop' / '!coop'; pagesFor() does the pages; a mission's fields
// come from missionMeta() and missionFor(). `coop` is "a second player is in this session" (the host's and the guest's
// wording alike). The settled set is kept until the flags or the session change.
let _ovr = null; // dev and tests: hubData({ HUB_TALKS: […], … }) lays these over story.js's exports; hubData(null) takes them off
let _app = null, _memo = null; // (the app: set by CampHub; it is asked whether a partner is here, and for the save)
export function hubData(o) { _ovr = obj(o) ? o : null; _memo = null; }
const coopNow = () => { try { return !!(_app && typeof _app.coopNow === 'function' && _app.coopNow()); } catch (e) { return false; } };
function content() {
  const coop = coopNow(); let flags = {}; try { if (_app && _app.save) flags = dcamp.campOf(_app.save).flags || {}; } catch (e) { flags = {}; }
  let sig = (coop ? '1' : '0') + (_app && _app.save && (_app.save.data.done || {}).c15 ? 'e' : ''); for (const k in flags) { const v = flags[k]; if (typeof v !== 'object') sig += '|' + k + '=' + v; }
  if (_memo && _memo.sig === sig && _memo.ovr === _ovr) return _memo.C;
  let R = {}; try { R = STORY.hubFor(coop, flags); } catch (e) { console.error(e); R = {}; }
  const story = { ...STORY, ...R, ...(_ovr || {}) }, H = obj(story.HUB) ? story.HUB : {};
  let pages = arr(story.PAGES); if (!(_ovr && _ovr.PAGES)) { try { pages = STORY.pagesFor(coop, flags); } catch (e) { /* as written */ } }
  const C = { coop, hub: { ...D_HUB, ...H, roll: arr(H.roll).length ? H.roll : D_HUB.roll, ration: arr(H.ration).length ? H.ration : D_HUB.ration },
    cast: arr(story.CAST).filter((c) => obj(c) && key(c.id)), states: obj(story.HUB_STATES) ? story.HUB_STATES : {},
    talks: arr(story.HUB_TALKS).filter((t) => obj(t) && key(t.id) && key(t.who)), scenes: arr(story.HUB_SCENES).filter((t) => obj(t) && key(t.id)), ambient: arr(story.HUB_AMBIENT).filter(obj), lines: obj(story.HUB_LINES) ? story.HUB_LINES : {},
    missions: arr(story.MISSIONS), chapters: arr(story.CHAPTERS), pages, pageCount: _ovr && _ovr.PAGES ? pages.length : num(story.PAGE_COUNT, pages.length), levels: obj(story.LEVELS) ? story.LEVELS : {}, speakers: obj(story.SPEAKERS) ? story.SPEAKERS : {}, frags: arr(typeof story.fragments === 'function' && _app && _app.save ? story.fragments(_app.save.data.done || {}) : story.FRAGMENTS),
    decisions: obj(story.DECISIONS) ? story.DECISIONS : {}, endings: arr(story.ENDINGS), epitaphs: arr(story.EPITAPHS).filter(obj), changes: obj(story.HUB_CHANGES) ? story.HUB_CHANGES : {}, groups: arr(story.PAGE_GROUPS) };
  _memo = { sig, ovr: _ovr, C }; return C;
}
// a mission's shell fields for this session: the co-op wording of its recap, and the debrief row this save's flags select
function metaOf(m) { if (!obj(m)) return {}; let x = null; try { if (!_ovr && _app && _app.save) x = STORY.missionMeta(m.id, dcamp.campOf(_app.save).flags, coopNow()); } catch (e) { x = null; } return x ? { ...m, ...x } : m; }
// who is speaking: SPEAKERS by id, or by the cast member's `speaker` (Dace speaks as `magpie`), or the cast entry itself
const speaker = (C, w) => { const c = C.cast.find((x) => x.id === w), s = C.speakers[w] || (c && C.speakers[c.speaker]); return { n: (s && s.n) || (c && String(c.n).toUpperCase()) || '', role: (s && s.role) || (c && c.role) || '', c: (s && s.c) || (c && c.c) || '#9aa3ad' }; };
const pageOf = (p) => (Array.isArray(p) ? { t: String(p[0] ?? ''), x: String(p[1] ?? ''), place: p[2] } : obj(p) ? { id: p.id, t: String(p.t ?? p.title ?? ''), x: String(p.x ?? p.text ?? ''), place: p.place, m: p.m } : { t: '', x: String(p ?? '') });
// save.data.pages holds what was found: an index into PAGES, or (pages written as objects) a page's id
const pageIndex = (C, v) => (Number.isInteger(v) ? v : typeof v === 'string' ? C.pages.findIndex((p) => obj(p) && p.id === v) : -1);
const pagesHad = (C, S) => { const s = new Set(); for (const v of arr(S.pages)) { const i = pageIndex(C, v); if (i >= 0 && i < C.pages.length) s.add(i); } return s; };
const linesOf = (l, save) => arr(l).filter((x) => Array.isArray(x) && typeof x[1] === 'string' && (x[2] === undefined || !save || cond(x[2], save)));

// ---------------------------------------------------------------------------------------------- the shelter's book
const HV = 2, MAXW = 200, MAXL = 60;
// DECISIONS 1 and 4 (top of this file): the stores a night opens rather than hauls, by mission; the most days of hauled food the common stores will hold
export const STORES = { c10: 8 }, STORE_MAX = 14;
function hubOf(save) {
  const D = save.data, C = content().hub; let h = D.hubc; if (!obj(h)) h = D.hubc = {};
  if (h.v !== HV) { h.v = HV; h.t0 = Date.now(); }
  h.day = Math.max(0, Math.round(num(h.day, num(C.day, num(D.day, 49))))); h.rations = Math.max(0, Math.min(999, Math.round(num(h.rations, num(C.rations, 9)) * 2) / 2)); h.souls = Math.max(0, Math.min(9999, Math.round(num(h.souls, num(C.souls, 62)))));
  if (h.count !== null && typeof h.count !== 'number') h.count = num(C.count, null);
  for (const k of ['people', 'talks', 'choices', 'endings']) if (!obj(h[k])) h[k] = {};
  for (const k of ['wall', 'log']) if (!Array.isArray(h[k])) h[k] = [];
  h.wall = h.wall.filter((w) => obj(w) && typeof w.n === 'string').slice(-MAXW); h.log = h.log.filter(obj).slice(-MAXL);
  for (const id of Object.keys(h.people)) if (!key(id) || !obj(h.people[id])) delete h.people[id];
  if (typeof h.mark !== 'number') h.mark = 0; if (typeof h.seq !== 'number') h.seq = 0; if (typeof h.pg !== 'number') h.pg = arr(D.pages).length;
  // The three numbers are also campaign flags (souls, rations, count), so a mission script can test them and can set them:
  // a flag a script has changed since it was last mirrored is taken as the new figure (and logged, so the debrief shows it).
  { const f = flagsOf(save), syn = obj(h.syn) ? h.syn : (h.syn = {}); for (const k of ['souls', 'rations', 'count']) { const v = f[k]; if (typeof v === 'number' && isFinite(v) && v !== syn[k] && v !== h[k]) { const b = num(h[k], 0), first = syn[k] === undefined; h[k] = k === 'rations' ? Math.max(0, Math.round(v * 2) / 2) : Math.max(0, Math.round(v)); if (k !== 'count' && !first) note(h, { k: k === 'souls' ? 'souls' : 'rat', d: h[k] - b, why: '' }); }
    if (typeof h[k] === 'number') { f[k] = h[k]; syn[k] = h[k]; } else { delete f[k]; syn[k] = null; } } }
  if (!obj(h.board)) h.board = { souls: h.souls, rations: h.rations, q: h.seq };
  return h;
}
const flagsOf = (save) => { try { if (dcamp.campOf) return dcamp.campOf(save).flags; } catch (e) { /* older director */ } const D = save.data; if (!obj(D.camp)) D.camp = {}; if (!obj(D.camp.flags)) D.camp.flags = {}; return D.camp.flags; };
const rosterOf = (save) => { const c = save.data.camp; return obj(c) && obj(c.roster) ? c.roster : {}; };
function people(save) {
  const h = hubOf(save), C = content(), dr = rosterOf(save), out = [], seen = {};
  for (const c of C.cast) { const p = h.people[c.id] || {}, r = dr[c.id] || dr[c.n] || dr[String(c.n).toLowerCase()]; const alive = typeof p.alive === 'boolean' ? p.alive : r ? r.alive !== false : c.alive !== false;
    out.push({ id: c.id, n: String(c.n || c.id), role: str(c.role, 60), alive, where: alive ? (WHERE[p.where] !== undefined ? p.where : WHERE[c.where] !== undefined ? c.where : 'burrow') : 'dead', note: str(p.note) || (r ? str(r.note) : ''), epi: str(p.epi), day: p.day, cast: c }); seen[String(c.n).toLowerCase()] = 1; }
  for (const w of h.wall) { out.push({ id: w.n, n: w.n, role: '', alive: w.alive !== false, where: w.alive === false ? 'dead' : WHERE[w.where] !== undefined ? w.where : 'burrow', note: '', epi: str(w.epi), day: w.day, extra: true }); seen[w.n.toLowerCase()] = 1; }
  for (const n of C.hub.roll) if (typeof n === 'string' && !seen[n.toLowerCase()]) out.push({ id: n, n, role: '', alive: true, where: 'burrow', note: '', epi: '', roll: true });
  return out;
}
export function camp(save) {
  const h = hubOf(save), D = save.data;
  return { day: h.day, place: placeNow(save).id, rations: h.rations, souls: h.souls, count: h.count, people: people(save).filter((p) => !p.roll).map((p) => ({ id: p.id, n: p.n, role: p.role, alive: p.alive, where: p.where, note: p.note, epi: p.epi })),
    flags: flagsOf(save), done: obj(D.done) ? D.done : {}, talks: h.talks, choices: h.choices, pages: arr(D.pages), endings: h.endings };
}
const holds = (c, save) => cond(c, save);
// a talk, a scene or a cast member with `after: 'c04'` / `until: 'c06'` (mission ids) and `when`
const inSeason = (t, save) => { const D = save.data.done || {}; return (!key(t.after) || !!D[t.after]) && !(key(t.until) && D[t.until]) && cond(t.when, save); };
// where the shelter is tonight: the last of HUB.places whose `when` holds (the first is where it begins)
let _inPlace = false; // (a place's own `when` may not ask where the shelter is: while that is being decided, it is the first place)
function placeNow(save) { const H = content().hub, list = arr(H.places).filter(obj); let cur = list[0] || {}; if (!_inPlace) { _inPlace = true; try { for (let i = 1; i < list.length; i++) if (inSeason(list[i], save)) cur = list[i]; } finally { _inPlace = false; } }
  let line = str(cur.line, 240); if (!_inPlace) { _inPlace = true; try { const l = arr(cur.lines).find((x) => obj(x) && typeof x.t === 'string' && inSeason(x, save)); if (l) line = str(l.t, 240); } finally { _inPlace = false; } } // (a place's line changes as the shelter does: `lines: [{ after, t }]`, the first that holds)
  return { id: str(cur.id, 24) || 'burrow', n: str(cur.n, 40) || 'THE BURROW', sub: str(cur.sub, 60) || str(H.place, 60), line, lost: str(cur.lost, 240), wallLine: str(cur.wallLine, 240), wall: str(cur.wall, 40) || 'THE WALL', off: arr(cur.off).filter((x) => typeof x === 'string'), eat: num(cur.eat, 1) }; }
function note(h, e) { e.q = ++h.seq; h.log.push(e); if (h.log.length > MAXL) h.log.shift(); }
function person(save, id) { const C = content(), k = String(id ?? '').trim().slice(0, 48); if (!k) return null; const c = C.cast.find((x) => x.id === k || String(x.n).toLowerCase() === k.toLowerCase()); if (c) return { cast: c }; const h = hubOf(save); let w = h.wall.find((x) => x.n.toLowerCase() === k.toLowerCase()); const isNew = !w; if (!w) { w = { n: k, alive: true }; if (h.wall.length < MAXW) h.wall.push(w); } return { wall: w, isNew, roll: C.hub.roll.some((n) => String(n).toLowerCase() === k.toLowerCase()) }; }
export function campLose(save, id, epitaph, opts = {}) {
  const P = person(save, id); if (!P) return false; const h = hubOf(save), where = WHERE[opts.where] !== undefined && opts.where !== 'burrow' && opts.where !== 'dead' ? opts.where : null, epi = str(epitaph);
  let was, n; if (P.cast) { const p = h.people[P.cast.id] || (h.people[P.cast.id] = {}), cur = people(save).find((x) => x.id === P.cast.id); was = cur.alive && cur.where === 'burrow'; if (!cur.alive) return false; n = String(P.cast.n); if (where) p.where = where; else p.alive = false; p.epi = epi; p.day = h.day; }
  else { const w = P.wall; was = P.isNew ? opts.count !== false : w.alive !== false && !w.where; if (w.alive === false) return false; n = w.n; if (where) w.where = where; else w.alive = false; w.epi = epi; w.day = h.day; }
  const c = was && opts.count !== false && h.souls > 0 ? 1 : 0; h.souls -= c; note(h, { k: 'lose', n, epi, where: where || 'dead', c }); mirror(save, h); save.save(); return true;
}
export function campSave(save, id, text) {
  const P = person(save, id); if (!P) return false; const h = hubOf(save); let was, n;
  if (P.cast) { const p = h.people[P.cast.id] || (h.people[P.cast.id] = {}), cur = people(save).find((x) => x.id === P.cast.id); was = cur.alive && cur.where === 'burrow'; n = String(P.cast.n); p.alive = true; p.where = 'burrow'; p.epi = ''; if (text !== undefined) p.note = str(text); }
  else { const w = P.wall; was = !P.isNew && w.alive !== false && !w.where; if (P.isNew && P.roll) was = true; n = w.n; w.alive = true; delete w.where; w.epi = str(text); }
  if (!was) h.souls++; note(h, { k: 'save', n, c: was ? 0 : 1 }); mirror(save, h); save.save(); return true;
}
// keep the flags a script reads (souls, rations, count) in step with the board after one of these helpers has moved it
function mirror(save, h) { const f = flagsOf(save), syn = obj(h.syn) ? h.syn : (h.syn = {}); for (const k of ['souls', 'rations', 'count']) { if (typeof h[k] === 'number') { f[k] = h[k]; syn[k] = h[k]; } else { delete f[k]; syn[k] = null; } } }
export function campSouls(save, delta, reason) { const h = hubOf(save), d = Math.round(num(delta, 0)); if (!d) return h.souls; const b = h.souls; h.souls = Math.max(0, h.souls + d); note(h, { k: 'souls', d: h.souls - b, why: str(reason) }); mirror(save, h); save.save(); return h.souls; }
export function campRations(save, delta, reason) { const h = hubOf(save), d = Math.round(num(delta, 0) * 2) / 2; if (!d) return h.rations; const b = h.rations; h.rations = Math.max(0, Math.min(999, h.rations + d)); note(h, { k: 'rat', d: h.rations - b, why: str(reason) }); mirror(save, h); save.save(); return h.rations; }
export function campDay(save, n) { const h = hubOf(save); h.day = Math.max(h.day, Math.round(num(n, h.day))); save.save(); return h.day; }
export function campFlag(save, k, v) { if (!key(k)) return false; try { if (dcamp.campSet) return dcamp.campSet(save, k, v); } catch (e) { /* fall through */ } const f = flagsOf(save); if (v === null || v === undefined) delete f[k]; else f[k] = typeof v === 'string' ? v.slice(0, 80) : typeof v === 'number' || typeof v === 'boolean' ? v : 1; save.save(); return true; }
export function campNote(save, id, text) { const P = person(save, id); if (!P || !P.cast) return false; const h = hubOf(save); (h.people[P.cast.id] || (h.people[P.cast.id] = {})).note = str(text); save.save(); return true; }
export function campCount(save, n) { const h = hubOf(save); h.count = typeof n === 'number' && isFinite(n) ? Math.max(0, Math.round(n)) : null; mirror(save, h); save.save(); return h.count; }
export function campEnding(save, id) { if (!key(id)) return false; hubOf(save).endings[id] = 1; save.save(); return true; }
// what a save from before the rewrite keeps, and what it loses: called once, from the title screen
export function isOldSave(save) { const D = save.data; return !!D.started && !obj(D.hubc) && (Object.keys(D.done || {}).length > 0 || (D.stats && D.stats.raids > 0) || !!D.ended); }
export function migrateOld(save) { const D = save.data; D.done = {}; D.ended = false; D.captive = null; D.started = false; D.frag = 0; D.daily = { id: '', done: false }; if (dcamp.freshCamp) D.camp = dcamp.freshCamp(); delete D.hubc; const h = hubOf(save); h.notice = 1; h.pg = h.jseen = arr(D.pages).length; save.save(); } // (the pages found in the old story are kept: save.js has already turned their numbers into this story's page ids, campaign/pages.js migratePages)
// a new campaign: the caller has already wiped (or not wiped) the rest of the save; which endings were seen outlives it
export function campBegin(save, keepEndings) { const D = save.data; delete D.hubc; delete D.fragC; /* (a new campaign hears the long-wave from its first line, whatever this save heard on somebody else's nights) */ const h = hubOf(save); if (obj(keepEndings)) for (const k of Object.keys(keepEndings)) if (key(k)) h.endings[k] = 1; h.visit = Date.now(); save.save(); return h; }
const ratLine = (C, days) => { const rows = C.hub.ration.filter((r) => Array.isArray(r) && typeof r[0] === 'number').slice().sort((a, b) => a[0] - b[0]); for (const r of rows) if (days <= r[0]) return { t: String(r[1] || ''), k: r[2] || 'ok' }; return { t: '', k: 'ok' }; };
export const rationState = (save) => { const h = hubOf(save); return { days: h.rations, ...ratLine(content(), h.rations) }; };
// ---- what a finished mission does to the board: story.js HUB_CHANGES[id], settled ONCE, as the mission ends (missionEnd).
// A mission script only sets the campaign flags it earned (boarded, arrived, crypt, battery, saved, vargas …); the names,
// the count and the sums are done here, from those flags, so every mission moves the board the same way and a stub moves
// it exactly as the finished mission will. Rows this cannot read as a rule (prose figures, notes) are left alone.
function settle(save, id) {
  const C = content(), f = flagsOf(save), rows = arr(C.changes[id]), b = Math.max(0, Math.min(20, Math.round(num(f.boarded, 14))));
  let opened = false; const val = (n) => (typeof n === 'number' ? n : n === '-boarded' ? -b : n === '-(20 - boarded)' ? -(20 - b) : n === 'crypt' ? Math.max(0, Math.min(9, Math.round(num(f.crypt, 0)))) : 0);
  for (const r of rows) { if (!obj(r) || !cond(r.when, save)) continue; const h = hubOf(save);
    if (r.do === 'day' && typeof r.n === 'number') campDay(save, r.n);
    else if (r.do === 'count' && typeof r.n === 'number') campCount(save, r.n);
    else if (r.do === 'save' && r.who) { const was = h.souls; campSave(save, r.who); const n = hubOf(save); n.souls = was + (r.count === false ? 0 : 1); mirror(save, n); } // (somebody new on the board is one more soul, whoever they are)
    else if (r.do === 'lose' && r.who) campLose(save, r.who, r.epi, { where: r.where, count: r.count });
    else if (r.do === 'souls') { const v = val(r.n); if (v) campSouls(save, v, r.why); }
    else if (r.do === 'board') { if (typeof r.souls === 'number') h.souls = r.souls; else if (r.souls === 'c10Souls(arrived)' && typeof STORY.c10Souls === 'function') { mirror(save, h); const to = STORY.c10Souls(num(f.arrived, STORY.c10Stair(f))); if (to !== h.souls) campSouls(save, to - h.souls, to < h.souls ? 'the smoke' : ''); }
      if (typeof r.rations === 'number') { h.rations = r.rations; opened = true; } else if (typeof r.rations === 'string' && typeof STORES[id] === 'number') { if (!h.log.some((e) => e.k === 'rat' && e.q > h.mark)) h.rations = STORES[id]; opened = true; } /* (stores found, not hauled: DECISIONS 1) */ if (r.count === null) h.count = null; else if (typeof r.count === 'number') h.count = r.count; mirror(save, hubOf(save)); } }
  save.save(); return opened; // (true: the board was written fresh tonight, so tonight's eating is already in its figure)
}
// how many tins make one day of RATIONS: HUB.tinsPerDay (3), less half a tin for each tier of the mushroom beds and each
// resident who makes food go further, never under one and a half. (What the Garden and Mrs Adeyemi are for, now.)
export const tinsPerDay = (S) => { let less = 0; try { less = ((S.upgrades && S.upgrades.garden) | 0) + (perks(S).foodLess | 0); } catch (e) { less = 0; } return Math.max(1.5, num(content().hub.tinsPerDay, 3) - 0.5 * less); };
// flags the text reads that no mission sets: `truce` is the standing with the Magpies (not hostile), kept in step here
function syncFlags(save) { try { const f = flagsOf(save), t = magpieRep(save.data) >= 0; if (f.truce !== t) campFlag(save, 'truce', t); } catch (e) { /* no standing yet */ } }
const daysTxt = (d) => { const w = Math.floor(d), half = d - w >= 0.5; return (w || !half ? w : '') + (half ? '½' : ''); };
const signed = (d) => (d > 0 ? '+' : '−') + daysTxt(Math.abs(d));

// ---------------------------------------------------------------------------------------------- the card player
// One component for every full-screen text card: the intro, the endings, "previously", and (for the director) title
// cards inside a mission.   playCards(cards, opts) -> Promise<{ skipped }>
//   cards: [ 'text' | { t, head, sub, who, type, auto, cls } ]   head: small caps above; sub: small line below; who: a SPEAKERS
//          id (the line takes its colour and name); type: typewriter for this card; auto: ms, advance by itself.
//   opts:  parent (element, default #ui) | mount(el) + unmount(el) (the caller owns where it lives: Menus does, so the pad sees it)
//          audio (app.audio: a tick as cards turn) · type (typewriter for all) · cps (38) · skip (true: hold 0.9 s to skip all)
//          overlay (true: no black behind, nothing is blocked; pair with auto) · hint ('TAP TO CONTINUE') · onCard(i)
// Tap, click, Enter, Space or A: finish the line that is appearing, then go on. Hold any of them: skip the lot.
// With "Reduce shake and flash" on, or the system's reduced-motion setting, nothing fades and nothing types.
export function playCards(cards, opts = {}) {
  const list = arr(cards).map((c) => (typeof c === 'string' ? { t: c } : obj(c) ? c : null)).filter((c) => c && typeof c.t === 'string');
  return new Promise((resolve) => {
    if (!list.length) return resolve({ skipped: false });
    const calm = still(), el = document.createElement('div'), C = content(); el.className = 'card cp' + (opts.overlay ? ' cp-over' : '') + (calm ? ' cp-still' : '') + (opts.cls ? ' ' + opts.cls : '');
    el.innerHTML = `<div class="cp-in"><div class="cp-head"></div><p></p><div class="cp-sub"></div></div><div class="skip">${esc(opts.hint || 'TAP TO CONTINUE')}${opts.skip === false ? '' : ' · HOLD TO SKIP'}</div><div class="cp-hold"><i></i></div><div class="cp-n"></div>`;
    const p = el.querySelector('p'), head = el.querySelector('.cp-head'), sub = el.querySelector('.cp-sub'), ring = el.querySelector('.cp-hold'), bar = ring.firstChild, nEl = el.querySelector('.cp-n');
    let i = -1, typing = 0, full = '', shown = 0, lock = 0, done = false, raf = 0, autoT = 0, swapT = 0, holdAt = 0, held = false, clicks = 0, padDown = false, padClicks = 0, last = performance.now();
    const fin = (skipped) => { if (done) return; done = true; cancelAnimationFrame(raf); clearTimeout(autoT); clearTimeout(swapT); window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true); el.onclick = el.onpointerdown = el.onpointerup = el.onpointercancel = el.onpointerleave = null;
      const out = () => { if (opts.unmount) opts.unmount(el); else el.remove(); resolve({ skipped: !!skipped }); }; if (calm || opts.instantOut) out(); else { el.classList.add('cp-out'); setTimeout(out, 450); } };
    const put = () => { const c = list[i], sp = c.who ? speaker(C, c.who) : null; full = c.t; head.textContent = c.head || (sp ? sp.n + (sp.role ? ' · ' + sp.role : '') : ''); head.style.color = sp ? sp.c : ''; sub.textContent = c.sub || ''; nEl.textContent = list.length > 1 ? (i + 1) + ' / ' + list.length : ''; el.dataset.i = i;
      const type = !calm && (c.type ?? opts.type); if (type) { typing = 1; shown = 0; p.textContent = ''; } else { typing = 0; p.textContent = full; } p.classList.add('on'); head.classList.add('on'); sub.classList.add('on'); if (opts.onCard) { try { opts.onCard(i); } catch (e) { /* the caller's */ } }
      clearTimeout(autoT); if (c.auto > 0) autoT = setTimeout(() => next(true), c.auto + (type ? full.length * 1000 / (opts.cps || 38) : 0)); };
    const next = (force) => { if (done) return; const now = performance.now(); if (!force && now - lock < 260) return; lock = now;
      if (typing && !force) { typing = 0; p.textContent = full; return; } // a tap while the line is still arriving shows the rest of it
      if (opts.audio && i >= 0) { try { opts.audio.unlock(); opts.audio.play('ui_type', { vol: 0.5 }); } catch (e) { /* no sound */ } }
      if (++i >= list.length) return fin(false); clearTimeout(swapT); if (calm || i === 0) put(); else { p.classList.remove('on'); head.classList.remove('on'); sub.classList.remove('on'); swapT = setTimeout(put, 420); } };
    const holdOn = () => { if (opts.skip === false || holdAt) return; holdAt = performance.now(); held = false; }, holdOff = () => { holdAt = 0; ring.classList.remove('on'); bar.style.width = '0'; };
    const tick = (t) => { if (done) return; raf = requestAnimationFrame(tick); const dt = Math.max(0, Math.min(0.1, (t - last) / 1000)); last = t; /* (a frame's stamp can be older than the card: below nought, slice(0, −1) flashed the whole line but one letter) */
      if (typing) { shown += dt * (opts.cps || 38); const n = Math.min(full.length, Math.floor(shown)); if (p.textContent.length !== n) p.textContent = full.slice(0, n); if (n >= full.length) typing = 0; }
      if (holdAt) { const k = (performance.now() - holdAt) / 900; if (k > 0.22) { ring.classList.add('on'); bar.style.width = Math.min(100, k * 100) + '%'; } if (k >= 1) { held = true; holdAt = 0; fin(true); } }
      // a controller: hold A to skip; and where no menu is passing A on as a click (inside a mission), A also turns the card
      let g = null; try { for (const x of navigator.getGamepads ? navigator.getGamepads() : []) if (x && x.buttons && x.buttons.length > 1) { g = x; break; } } catch (e) { g = null; }
      const a = !!(g && g.buttons[0] && (g.buttons[0].pressed || g.buttons[0].value > 0.5)); if (a && !padDown) { padDown = true; padClicks = clicks; holdOn(); } else if (!a && padDown) { padDown = false; const was = held; holdOff(); if (!was && clicks === padClicks) next(); } };
    const isKey = (e) => e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter';
    const kd = (e) => { if (!isKey(e) && e.code !== 'Escape') return; if (!opts.overlay) { e.preventDefault(); e.stopPropagation(); } if (!e.repeat) holdOn(); };
    const ku = (e) => { if (!isKey(e) && e.code !== 'Escape') return; if (!opts.overlay) { e.preventDefault(); e.stopPropagation(); } const was = held, on = !!holdAt; holdOff(); if (on && !was && isKey(e)) next(); };
    if (!opts.overlay) { el.onpointerdown = () => holdOn(); el.onpointerup = el.onpointercancel = el.onpointerleave = () => holdOff(); el.onclick = () => { clicks++; if (held) { held = false; return; } next(); }; }
    window.addEventListener('keydown', kd, true); window.addEventListener('keyup', ku, true);
    if (opts.mount) opts.mount(el); else (opts.parent || document.getElementById('ui') || document.body).appendChild(el);
    raf = requestAnimationFrame(tick); next(true);
  });
}

// ---------------------------------------------------------------------------------------------- the screens
export class CampHub {
  constructor(menus) {
    this.m = menus; this.app = menus.app; _app = menus.app; _memo = null; this.jtab = 'pages'; this.ctab = 'nights'; this.api = { camp, campLose, campSave, campSouls, campRations, campDay, campFlag, campNote, campCount, campEnding, rationState, hubData, playCards,
      // the constants of THE RATIONS RULE as they stand for this save, for tests that must not hard-code them: tins that make a day, the cap on hauled days, what the board opens at, what a day costs where the shelter is now, the stores a night opens
      rule: () => ({ per: tinsPerDay(this.S), max: STORE_MAX, start: num(content().hub.rations, 0), eat: Math.max(0, num(placeNow(this.save).eat, 1)), stores: { ...STORES } }) }; // (for the console and the tests: __app.menus.hubx.api)
    // arrow keys walk the same focus ring the controller uses; Enter presses, Escape goes back (menus only, never in play)
    window.addEventListener('keydown', (e) => { const app = this.app, pad = app.pad, cur = this.m.cur; if (!pad || !cur || !cur.isConnected || !/^(title|hub|result)$/.test(app.mode) || e.metaKey || e.ctrlKey || e.altKey) return; const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return; if (cur.classList.contains('cp')) return; const room = document.getElementById('room'); if (room && !room.classList.contains('hidden')) return;
      const dir = { ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r' }[e.code], go = e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter', back = e.code === 'Escape' || e.code === 'Backspace'; if (!dir && !go && !back) return; e.preventDefault();
      const list = pad.items(cur); document.body.classList.add('kbd'); if (!pad.focus || !list.includes(pad.focus)) { pad.focus = null; pad.setFocus(list.find((x) => x.classList.contains('pri')) || list[0] || null); if (dir) return; }
      if (dir) pad.step(dir, list, cur); else if (go) { if (e.repeat) return; if (pad.focus) pad.focus.click(); else cur.click(); } else if (!e.repeat) pad.back(cur, list); });
    window.addEventListener('pointerdown', () => { if (document.body.classList.contains('kbd')) { document.body.classList.remove('kbd'); if (this.app.pad && !this.app.pad.active) this.app.pad.setFocus(null); } }, { passive: true, capture: true });
  }
  get save() { return this.app.save; }
  get S() { return this.app.save.data; }
  active() { return !!this.S.started; }
  // has THIS save a campaign of its own under way (or finished)? (`started` alone is not that: joining a partner's night sets it)
  begun() { const S = this.S, h = S.hubc; return !!S.started && obj(h) && (!!h.begun || !!S.ended || content().missions.some((m) => obj(m) && !!(S.done || {})[m.id])); }
  nightStart() { try { const h = hubOf(this.save); syncFlags(this.save); h.dep = h.seq; } catch (e) { /* no book yet */ } } // (main.js deploy, a campaign night of this save's own: what the script adds from here on belongs to the night)
  placeName() { try { return placeNow(this.save).n; } catch (e) { return 'THE BURROW'; } }
  // no shelter to come down to after this night (lore MISSION_ORDER `hub: false`: c00, c07, c08, c09, c14, c15, c15b)
  boardless(m) { try { const o = STORY.MISSION_ORDER.find((x) => x.id === m.id); return !!o && o.hub === false; } catch (e) { return false; } }
  // the small line under CONTINUE on the title: where this save stands
  contNote() { try { const S = this.S; if (!this.begun()) return ''; if (S.captive) return 'The Pens'; if (S.ended) return 'The board is finished'; const nm = this.next(), h = hubOf(this.save); return nm ? 'Day ' + (typeof nm.day === 'number' ? Math.max(nm.day, h.day) : h.day) + ' · ' + String(nm.name || '') : 'Day ' + h.day; } catch (e) { return ''; } }
  // the save on this device would not read (core/save.js load): what was done about it, said once, before the title
  restored(kind, done) { const lost = kind === 'lost', el = this.m.mount('panel glass', `<div class="dlg" id="saverest"><div class="who" style="color:var(--${lost ? 'red' : 'amber'})">${lost ? 'YOUR SAVE COULD NOT BE READ' : 'YOUR SAVE WAS RESTORED FROM A BACKUP'}</div><p class="line">${lost ? 'What was stored on this device is damaged, and so is the backup. A new save has been started.' : 'The save on this device was damaged. The game has gone back to the copy it kept at the end of your last mission.'}</p><p class="line" style="color:var(--dim);font-size:14px">${lost ? 'If you exported a copy of your save, bring it back with IMPORT under SETTINGS.' : 'Anything done since then is lost. SETTINGS has EXPORT: a copy of the save as text, to keep somewhere else.'}</p><div class="foot"><button class="x pri" data-a="ok">CONTINUE</button></div></div>`); this.m.click(el, '[data-a=ok]', done, 'ui_confirm'); }
  imported() { _memo = null; this._recapShown = false; this._later = null; this._sceneAt = undefined; if (this.app.api) this.app.api.store = this.S.open; } // (a different save is in memory now: nothing remembered about the old one's session holds)
  cards(list, opts = {}) { const m = this.m; m.clear(); return playCards(list, { audio: this.app.audio, mount: (el) => { m.ui.appendChild(el); m.cur = el; }, unmount: (el) => { el.remove(); if (m.cur === el) m.cur = null; }, ...opts }); }
  speakerHtml(C, w) { const sp = speaker(C, w); return sp.n ? `<div class="who" style="color:${esc(sp.c)}">${esc(sp.n)}${sp.role ? ' · ' + esc(sp.role) : ''}</div>` : ''; }

  // ---- missions: which is next, and what the card says about it
  doneOf(m) { return !!(this.S.done && this.S.done[m.id]); }
  flags() { return flagsOf(this.save); }
  // a mission's brief as this session reads it ({one back} is two in co-op)
  briefOf(m) { try { return String(STORY.coopText(m.brief || '', coopNow(), flagsOf(this.save))); } catch (e) { return String(m.brief || ''); } }
  // Leave for a mission: the first time a new act begins, its card is shown first (CHAPTERS[m.chapter]; the prologue has
  // the intro cards instead). Everything that starts a campaign night goes through here: DEPART, and main.js when one
  // mission hands straight on to the next.
  depart(m, opts) { const C = content(), h = hubOf(this.save), ch = C.chapters[m.chapter], seen = obj(h.chap) ? h.chap : (h.chap = {}); if (!obj(ch) || !(m.chapter > 0) || seen[m.chapter] || this.doneOf(m)) return this.app.deploy(m, opts);
    seen[m.chapter] = 1; this.save.save(); this.app.audio.sting('sting_chapter', 0.8); return this.cards([{ head: String(ch.n || ''), t: String(ch.t || ''), sub: String(ch.d || '') }], { cls: 'cp-chap' }).then(() => this.app.deploy(m, opts)); }
  // does the campaign go straight on to mission `m` with no shelter in between? (the mission before it, in this save's
  // order, has `hub: false` in lore MISSION_ORDER: c00 -> c01, c07 -> c08 -> c09 -> c10, c14 -> c15). c00 itself is direct.
  direct(m) { try { const o = STORY.missionOrder(flagsOf(this.save)), i = o.indexOf(m.id); if (i < 0) return false; if (i === 0) return true; const p = STORY.MISSION_ORDER.find((x) => x.id === o[i - 1]); return !!p && p.hub === false; } catch (e) { return false; } }
  next() { const C = content(); for (const m of C.missions) if (obj(m) && !this.doneOf(m) && holds(m.when, this.save)) return m; return null; }
  conds(m) { const C = content(), lv = C.levels[m.level] || {}, out = []; const c = m.cond ?? m.conditions; if (Array.isArray(c)) for (const x of c) out.push(String(x)); else if (obj(c)) { if (c.sky) out.push(String(c.sky)); if (c.weather) out.push(String(c.weather)); for (const w of arr(c.walks)) out.push(String(w)); } else if (typeof c === 'string') out.push(c);
    for (const w of arr(m.walks)) out.push(String(w)); if (!out.length) { if (lv.sub) out.push(String(lv.sub)); if (m.time) out.push(Math.round(m.time / 60) + ' minutes before the sweep'); if (m.tutorial) out.push('Empty hands'); } return out.slice(0, 6); }
  place(m) { const lv = content().levels[m.level]; return (lv && lv.name) || ''; }
  // undo a replay that was not a rewrite: the night is played again, the book is not written again
  settleReplay() { const h = hubOf(this.save), r = h.replay; if (!obj(r)) return false; delete h.replay; this.fragBack(r); if (!r.rewrite && typeof r.snap === 'string') { try { const s = JSON.parse(r.snap), D = this.S; if (obj(s.camp)) D.camp = dcamp.mergeCamp ? dcamp.mergeCamp(s.camp) : s.camp; if (obj(s.hub)) { const end = h.endings; D.hubc = s.hub; const n = hubOf(this.save); for (const k in end) n.endings[k] = 1; } } catch (e) { /* a snapshot that will not read changes nothing */ } } this.save.save(); return true; }
  // The long-wave (save fragC: how many of its lines this campaign has heard, lore.js campaignFragment) is wound back to the
  // night being walked again, or a replay would be silent; afterwards the campaign's own place in it is put back, or kept
  // where the replay got further. A line still unheard from an earlier night comes first, as it would have.
  replay(m, rewrite) { this.settleReplay(); const h = hubOf(this.save), snap = JSON.stringify({ camp: this.S.camp, hub: h }), frag = Math.max(0, this.S.fragC | 0), at = FRAGMENT_NIGHTS.findIndex((e) => e[1] >= String(m.id).slice(0, 3)); h.replay = { id: m.id, rewrite: !!rewrite, snap, frag }; this.S.fragC = at < 0 ? frag : Math.min(frag, at); this.save.save(); this.app.deploy(m); }
  fragBack(r) { if (typeof r.frag === 'number') this.S.fragC = Math.max(this.S.fragC | 0, r.frag | 0); }

  // ---- called by main.js as a raid ends (through menus.campResult), before the save is written. Returns the debrief's
  // result object for a campaign night, or null for anything else (free raids, contracts, the Pens, HQ Defense).
  missionEnd(res, out, raid, m, haul) {
    let C = content(), opened = false; const S = this.S; if (!obj(m) || m.free || m.pen || m.daily || m.side || m.open || m.roam || !C.missions.some((x) => x.id === m.id)) return null;
    // somebody else's campaign night (co-op guest): the book is the host's. Nothing of this save's campaign is read or written; the debrief shows what came down and says whose night it was.
    if (res.guest) { const l0 = arr(out.list), n0 = (f) => l0.reduce((t, s) => t + (ITEMS[s.id] && f(ITEMS[s.id], s.id) ? s.n : 0), 0), g = obj(res.guest) ? res.guest : {}, r0 = num(g.rations, 0), s0 = num(g.souls, 0), pl = C.lines, pk = (v) => { const l = Array.isArray(v) && Array.isArray(v[0]) ? v : v ? [v] : []; const k = linesOf(l); return k.length ? k[0] : null; };
      return { id: m.id, name: m.name, ok: !!res.ok, complete: !!out.complete, first: false, replay: false, guest: true, taken: false, rations: { before: r0, after: r0, parts: [] }, food: res.ok ? n0((d, id) => id === 'food') : 0, tins: 0, water: res.ok ? n0((d, id) => id === 'water') : 0, medicine: res.ok ? n0((d) => d.cat === 'med') : 0, parts: res.ok ? n0((d) => d.cat === 'mat') : 0, souls: { before: s0, after: s0, unnamed: [] }, lost: [], saved: [], pages: [], line: res.ok ? null : pk(pl.fail) }; }
    syncFlags(this.save); { const h0 = hubOf(this.save), rp0 = obj(h0.replay) && h0.replay.id === m.id ? h0.replay : null; if (out.complete && (!rp0 || rp0.rewrite) && !(obj(h0.fin) && h0.fin[m.id])) opened = settle(this.save, m.id); } // (first time through: the names, the count and the sums this night owes the board)
    C = content(); m = metaOf(m); // (the flags the mission set decide which debrief line is said)
    const h = hubOf(this.save), rp = obj(h.replay) && h.replay.id === m.id ? h.replay : null, book = !rp || rp.rewrite, first = !!out.complete && !(obj(h.fin) && h.fin[m.id]);
    const list = arr(out.list), cnt = (f) => list.reduce((t, s) => t + (ITEMS[s.id] && f(ITEMS[s.id], s.id) ? s.n : 0), 0), food = res.ok ? cnt((d, id) => id === 'food') : 0, water = res.ok ? cnt((d, id) => id === 'water') : 0;
    let fromScript = 0, soulsD = 0; for (const e of h.log) if (e.q > h.mark) { if (e.k === 'rat') fromScript += e.d; else if (e.k === 'souls') soulsD += e.d; else if (e.k === 'lose') soulsD -= e.c | 0; else if (e.k === 'save') soulsD += e.c | 0; }
    // A night that was not finished gives the stores nothing: what its script added (sacks, cases) since the hatch closed
    // is taken back, so walking it again cannot count them twice. (Mission files need no guard of their own.)
    if (!out.complete && book) { const from = Math.max(h.mark, typeof h.dep === 'number' ? h.dep : h.mark); let back = 0; for (const e of h.log) if (e.k === 'rat' && e.q > from && e.d > 0) { back += e.d; e.d = 0; e.why = 'lost with the night'; } if (back) { h.rations = Math.max(0, h.rations - back); fromScript -= back; mirror(this.save, h); } }
    // THE RATIONS RULE. RATIONS is the shelter's number, in days, and only a night on the surface moves it:
    //   + every Tinned Food carried down the hatch goes to the common stores (it is taken back out of your own stash by
    //     main.js, so a tin is never counted twice): tinsPerDay(S) tins are one day, in halves, rounded down. Tins a
    //     mission's kit lent you are handed back, not counted. A mission's `reward.food` is Odile's share TO you: yours.
    //   + what a mission script adds for things that are not tins (sacks, canteen cases): { a: 'flag.set', flag: 'rations', add }
    //   − the days the night took (mission.days), eaten at the place's rate (HUB_PLACES `eat`: the Culvert feeds two camps).
    // Buying tins from Odile, or holding them in your stash, never moves it. The debrief says all of this in one line.
    const dRaw = Math.max(0, Math.min(60, Math.round(num(m.days, 1)))), days = Math.max(1, dRaw), boardless = !!STORY.MISSION_ORDER && (STORY.MISSION_ORDER.find((x) => x.id === m.id) || {}).hub === false; // (no board to come home to after this one: nobody is counted hungry on it)
    const before = { r: h.rations - fromScript, s: h.souls - soulsD }, parts = [], eatDays = dRaw === 0 || opened ? 0 : (out.complete ? days - 1 : 0) + Math.max(0, placeNow(this.save).eat); let tins = 0; // (a night that was not finished costs one day at the place's rate, not the mission's days: those are charged once, by the night that ends it. DECISIONS 4) // (what the board said when you climbed)
    const pre = m.chapter === 0 && !!STORY.isCampaign && STORY.isCampaign(m); // (the prologue: there is no shelter yet, so no stores to carry to and nobody's days to count)
    if (book && !m.tutorial && !res.taken && !pre) {
      const per = tinsPerDay(S), all = Math.floor(food / per * 2) / 2, room = Math.max(0, Math.floor((STORE_MAX - h.rations) * 2) / 2), up = Math.min(all, room), full = up < all; tins = full ? Math.min(food, Math.ceil(up * per)) : food; // (the stores hold STORE_MAX days of hauled food: past that the tins stay yours)
      if (food > 0) { h.rations += up; let hl = (full ? tins + ' of ' + food : food) + ' tins to the stores' + (full ? ': the shelves are full' : ''); try { if (typeof STORY.haulLine === 'function' && !full) hl = STORY.haulLine(Math.round(food * num((ITEMS.food || {}).w, 0.4) * 10) / 10, up).replace('The Burrow eats', placeNow(this.save).id === 'burrow' ? 'The Burrow eats' : 'We eat'); } catch (e) { /* the plain line */ } parts.push([hl, up]); }
      if (first && typeof m.rations === 'number' && m.rations) { h.rations = Math.max(0, h.rations + m.rations); parts.push(['what the night was for', m.rations]); }
      const eat = Math.min(eatDays, h.rations); h.rations -= eat; if (eatDays > 0) parts.push([(out.complete && days > 1 ? days + ' days\' eating' : 'the day\'s eating') + (eat < eatDays ? ': there was not enough' : ''), -eatDays]);
      h.day = typeof m.day === 'number' ? Math.max(h.day, m.day + dRaw) : h.day + days; S.hungry = h.rations <= 0 && !boardless;
      // at nought, people do not wait to be fed: two leave before the next list is read (lore NUMBERS.rationsZero)
      if (first && eat < eatDays && !boardless && h.souls > 2) { mirror(this.save, h); campSouls(this.save, -2, 'left: the stores were empty'); }
    }
    if (fromScript) parts.unshift(['on the surface', fromScript]);
    if (out.complete) { (obj(h.fin) ? h.fin : (h.fin = {}))[m.id] = 1; if (m.finale) { const f = flagsOf(this.save); h.endings[key(m.ending) ? m.ending : key(f.path) ? f.path : key(f.ending) ? f.ending : 'default'] = 1; } }
    mirror(this.save, h);
    const ev = h.log.filter((e) => e.q > h.mark), lost = ev.filter((e) => e.k === 'lose').map((e) => ({ n: e.n, epi: e.epi, where: e.where })), saved = ev.filter((e) => e.k === 'save').map((e) => ({ n: e.n })), un = ev.filter((e) => e.k === 'souls');
    const pages = arr(S.pages).slice(h.pg); h.pg = arr(S.pages).length; h.mark = h.seq;
    const pick = (v) => { const l = Array.isArray(v) && Array.isArray(v[0]) ? v : v ? [v] : []; const ok = linesOf(l); return ok.length ? ok[(h.day + ok.length) % ok.length] : null; };
    const dl = m.debrief; let line = Array.isArray(dl) ? (res.ok && out.complete ? pick(dl) : null) : obj(dl) ? pick(res.ok && out.complete ? dl.ok : dl.fail) : null;
    if (!line) line = pick(res.taken ? C.lines.taken : !res.ok ? C.lines.fail : lost.length ? C.lines.lost : saved.length ? C.lines.saved : food ? C.lines.haul : C.lines.empty);
    const result = { id: m.id, name: m.name, ok: !!res.ok, complete: !!out.complete, first, replay: !!rp && !rp.rewrite, taken: !!res.taken, rations: { before: before.r, after: h.rations, parts }, food, tins, water, medicine: res.ok ? cnt((d) => d.cat === 'med') : 0, parts: res.ok ? cnt((d) => d.cat === 'mat') : 0,
      souls: { before: before.s, after: h.souls, unnamed: un.map((e) => [e.why, e.d]) }, lost, saved, pages, line };
    if (rp && !rp.rewrite) { this.settleReplay(); const n = hubOf(this.save); n.pg = arr(S.pages).length; result.rations.after = n.rations; result.souls.after = n.souls; } else if (rp) { delete h.replay; this.fragBack(rp); }
    return result;
  }

  // ---------------------------------------------------------------- the shelter
  shelter() {
    const app = this.app, S = this.S, m = this.m; m.inStores = false; this.settleReplay(); syncFlags(this.save); const h = hubOf(this.save), C = content(), nm = this.next();
    if (Date.now() - num(h.visit, Date.now()) > 864e5 && !this._recapShown && this.recapCards().length) { h.visit = Date.now(); this.save.save(); return this.recap(() => m.hub()); } // more than a day away: say where things stood, then show the board
    { const sc = this.pendingScene(); if (sc) return this.scene(sc); } // something has to be said, or decided, before the board
    if (nm && typeof nm.day === 'number' && nm.day > h.day) h.day = Math.round(nm.day);
    if (S.frag > (h.frag | 0)) h.frag = S.frag | 0;
    const pl = placeNow(this.save), amb = C.ambient.filter((a) => typeof a.t === 'string' && inSeason(a, this.save)), ambT = amb.length ? amb[(h.visits | 0) % amb.length].t : '', extra = arr(C.hub.lines).filter((l) => obj(l) && key(l.flag) && inSeason(l, this.save) && flagsOf(this.save)[l.flag] !== undefined);
    // the board: what it said last time you stood here, and what it says now
    const ppl = people(this.save), prev = h.board, drop = Math.max(0, Math.min(60, (prev.souls | 0) - h.souls)), rise = Math.max(0, h.souls - (prev.souls | 0)), newLost = h.log.filter((e) => e.k === 'lose' && e.q > (prev.q | 0));
    const unnamed = h.log.filter((e) => e.k === 'souls' && e.q > (prev.q | 0) && e.d < 0), shownT = Math.min(160, h.souls + drop), tl = []; for (let i = 0; i < shownT; i++) tl.push(`<i class="tl${i >= h.souls ? ' go' : i >= h.souls - rise ? ' new' : ''}"></i>`);
    const lostLines = newLost.map((e) => `<div class="sh-gone">— ${esc(e.n)} ${e.where === 'dead' ? 'did not come back' : esc(e.where === 'gone' ? 'is gone' : e.where === 'missing' ? 'is missing' : e.where === 'sea' ? 'is at sea' : 'was ' + WHERE[e.where])}</div>`).concat(unnamed.map((e) => `<div class="sh-gone">— ${-e.d} more${e.why ? ': ' + esc(e.why) : ''}</div>`)).slice(0, 6).join('');
    const rs = ratLine(C, h.rations), rdelta = h.rations - num(prev.rations, h.rations);
    const wall = ppl.slice().sort((a, b) => (a.alive === b.alive ? 0 : a.alive ? 1 : -1) || (b.day | 0) - (a.day | 0)).map((p) => `<div class="wn${p.alive ? '' : ' x'}${p.alive && p.where !== 'burrow' ? ' away' : ''}"><b>${esc(p.n)}</b>${p.alive && p.where !== 'burrow' ? `<em>${esc(WHERE[p.where])}</em>` : ''}${p.epi ? `<span>${esc(p.epi)}</span>` : ''}</div>`).join('');
    const eq = S.equip || {}, carry = [eq.w1, eq.w2].filter((w) => w && ITEMS[w]).map((w) => ITEMS[w].n).join(', '), need = nm && key(nm.needs) && flagsOf(this.save)[nm.needs] === undefined, held = need && this._later ? C.scenes.find((s) => this._later[s.id] !== undefined && s.gates === nm.id && !h.talks['scene:' + s.id] && inSeason(s, this.save)) : null /* (the decision tonight waits for, put off with LATER: the button leads back to it) */, talks = this.newTalks();
    const conds = nm ? this.conds(nm) : [], ch = nm ? C.chapters[nm.chapter] : null;
    const tonight = nm ? `<div class="brief"><div class="meta">${esc([ch && ch.n, this.place(nm), typeof nm.day === 'number' ? 'Day ' + nm.day : ''].filter(Boolean).join(' · '))}</div><h4>${esc(nm.name)}</h4>${conds.length ? `<div class="sh-conds">${conds.map((c) => `<span>${esc(c)}</span>`).join('')}</div>` : ''}${esc(this.briefOf(nm))}</div>`
      : `<div class="brief"><h4>No list tonight</h4>${S.ended ? 'The board is finished with. The nights you have lived can be walked again from the title screen.' : 'Odile has nothing on the slate. Sleep while you can.'}</div>`;
    const el = m.mount('panel hub sh', `<div class="p-head"><h2 id="sh-place" data-place="${esc(pl.id)}">${esc(pl.n)}</h2><span class="sub">Day ${h.day} · ${esc(pl.sub)}</span>${nm ? `<button class="x pri" data-a="go" id="dep" ${need && !held ? 'disabled' : ''}>${held ? 'HEAR THEM OUT' : 'DEPART'}${held || nm.tutorial || nm.bare || nm.kit ? '' : carry ? '' : ' · SCAVENGER KIT'}</button>` : ''}</div>
      <div class="sh-nav"><button class="x" data-t="kit" data-a="stores">STORES</button><button class="x" data-a="people">PEOPLE${talks ? '<i class="dot"></i>' : ''}</button><button class="x" data-a="journal">JOURNAL${arr(S.pages).length > (h.jseen | 0) ? '<i class="dot"></i>' : ''}</button><button class="x" data-a="map">MAP</button><button class="x" data-a="man">MANUAL</button><button class="x" data-a="set">SETTINGS</button><button class="x" data-a="title">TITLE</button></div>
      <div class="sh-body"><div class="sh-col sh-boardcol">
        <div class="sh-card" id="sh-people"><h3><span>SOULS</span><span>${drop ? '−' + drop + ' since you last stood here' : rise ? '+' + rise : ''}</span></h3><div class="sh-num${drop ? ' fell' : ''}" data-n="${h.souls}">${h.souls}</div><div class="sh-tally" aria-hidden="true">${tl.join('')}</div>${lostLines}</div>
        <div class="sh-card r-${esc(rs.k)}" id="sh-rat"><h3><span>RATIONS</span><span>${rdelta ? signed(rdelta) + ' since last time' : ''}</span></h3><div class="sh-num">${daysTxt(h.rations)}<small> ${h.rations === 1 ? 'day' : 'days'} left</small></div><div class="sh-bar"><i style="width:${Math.round(Math.min(1, h.rations / 14) * 100)}%"></i></div><div class="sh-note">${esc(rs.t)}</div></div>
        <div class="sh-card" id="sh-count"><h3><span>${esc(C.hub.countLabel || 'THE COUNT')}</span><span>${h.count !== null && typeof prev.count === 'number' && prev.count > h.count ? '−' + (prev.count - h.count).toLocaleString('en-GB') : ''}</span></h3><div class="sh-num sm">${h.count !== null ? h.count.toLocaleString('en-GB') : `<small>${esc(C.hub.countBlank || 'Wren is working on it')}</small>`}</div>${extra.map((l) => `<div class="sh-x"><span>${esc(l.label || l.flag)}</span><b>${esc(flagsOf(this.save)[l.flag])}</b></div>`).join('')}</div>
        ${pl.line || ambT || pl.lost ? `<div class="sh-amb" id="sh-amb">${pl.line ? `<p>${esc(pl.line)}</p>` : ''}${pl.lost ? `<p>${esc(pl.lost)}</p>` : ''}${ambT ? `<p>${esc(ambT)}</p>` : ''}</div>` : ''}
      </div><div class="sh-col sh-tonight"><h3><span>TONIGHT</span><span>${need ? 'SOMEONE IS WAITING TO SPEAK TO YOU' : ''}</span></h3><div class="list">${tonight}<div class="sh-carry">${nm ? (nm.tutorial || nm.bare ? 'You go up with empty hands.' : nm.kit ? 'You go up with what tonight gives you. Your own kit stays on the shelf.' : carry ? 'Carrying: ' + esc(carry) + '. Change it in the stores.' : 'Nothing equipped: you go up with the free scavenger kit. Nothing of yours is risked.') + (S.hungry ? ' The Burrow is hungry: −15 max health.' : '') : ''}</div></div>
      </div><div class="sh-col sh-wall"><h3><span>${esc(pl.wall.toUpperCase())}</span><span>${ppl.filter((p) => !p.alive).length ? ppl.filter((p) => !p.alive).length + ' CROSSED' : 'NONE CROSSED'}</span></h3><div class="list" id="sh-names">${pl.wallLine ? `<div class="sh-note">${esc(pl.wallLine)}</div>` : ''}${wall}</div></div></div>`);
    h.board = { souls: h.souls, rations: h.rations, count: h.count, q: h.seq }; h.mark = h.seq; h.pg = arr(S.pages).length; h.visit = Date.now(); h.visits = (h.visits | 0) + 1; this.save.save(); // (mark: what the board has shown is no longer news for the next debrief)
    m.click(el, '[data-a]', (b) => { const a = b.dataset.a;
      if (a === 'go') { if (held) { delete this._later[held.id]; m.hub(); return; } if (need) return; app.goFullscreen(); this.depart(nm); } else if (a === 'stores') { m.inStores = true; m.insView = false; m.hub(m.tab === 'missions' || m.tab === 'journal' ? 'kit' : m.tab); }
      else if (a === 'people') this.people(); else if (a === 'journal') this.journal(() => m.hub()); else if (a === 'map') this.map(); else if (a === 'man') m.manual(() => m.hub()); else if (a === 'set') m.settings(() => m.hub()); else if (a === 'title') app.toTitle(); });
    return el;
  }

  // ---------------------------------------------------------------- people and conversations
  present() { const D = this.S.done || {}; return people(this.save).filter((p) => p.cast && p.cast.hub !== false && (!key(p.cast.from) || D[p.cast.from]) && inSeason(p.cast, this.save)); }
  talksFor(id) { const h = hubOf(this.save); return content().talks.filter((t) => t.who === id && inSeason(t, this.save) && !(t.once !== false && h.talks[t.id])); }
  off() { return placeNow(this.save).off; }
  fresh(t) { return !hubOf(this.save).talks[t.id]; }
  newTalks() { let n = 0; for (const p of this.present()) if (p.alive && p.where === 'burrow' && this.talksFor(p.id).some((t) => this.fresh(t))) n++; return n; }
  stateOf(p) { if (!p.alive) return p.epi || 'crossed on the wall'; if (p.where !== 'burrow') return WHERE[p.where] || 'not here'; if (p.note) return p.note; const rows = arr(content().states[p.id]); for (const r of rows) if (obj(r) && holds(r.when, this.save)) return String(r.t || ''); return ''; }
  people() {
    const m = this.m, C = content(), all = this.present(), here = all.filter((p) => p.alive && p.where === 'burrow'), rest = all.filter((p) => !(p.alive && p.where === 'burrow'));
    const el = m.mount('panel hub pp', `<div class="p-head"><h2>PEOPLE</h2><span class="sub">${here.length} you know by name · ${hubOf(this.save).souls} souls</span><button class="x" data-a="back">BACK</button></div>
      <div class="list pp-list">${here.map((p) => { const sp = speaker(C, p.id), fresh = this.talksFor(p.id).some((t) => this.fresh(t)); return `<button class="pp-card" data-p="${esc(p.id)}"><b style="color:${esc(sp.c)}">${esc(p.n)}</b>${fresh ? '<i class="dot"></i>' : ''}<small>${esc(p.role)}</small><span>${esc(this.stateOf(p))}</span></button>`; }).join('') || '<div class="empty">Nobody you know by name is here.</div>'}
      ${rest.map((p) => `<div class="pp-card off${p.alive ? '' : ' x'}"><b>${esc(p.n)}</b><small>${esc(p.role)}</small><span>${esc(this.stateOf(p))}</span></div>`).join('')}</div>`);
    m.click(el, '[data-a=back]', () => m.hub(), 'ui_back'); m.click(el, '[data-p]', (b) => this.talk(b.dataset.p), 'ui_tab');
  }
  // one conversation: lines arrive one at a time (tap, A or Enter), then perhaps a choice, then what is said to it
  talk(id) {
    const C = content(), p = this.present().find((x) => x.id === id); if (!p) return this.people();
    const list = this.talksFor(id), t = list.find((x) => this.fresh(x)) || list[0] || null, sp = speaker(C, id), st = this.stateOf(p);
    this.converse(t || { lines: [[id, (p.cast && p.cast.idle) || 'They have nothing new for you.']] }, { title: p.n.toUpperCase(), colour: sp.c, sub: p.role + (st ? ' · ' + st : ''), seen: t ? t.id : null, back: 'BACK', done: () => this.people() });
  }
  // A scripted scene between missions (HUB_SCENES): it plays by itself when the shelter is entered, before the board is shown.
  // LATER puts it off until the shelter is next opened (a mission that `needs` its answer will not open until it is given).
  // Scene fields beyond the text: `must` (no LATER: it cannot be put off), `later` (never on the same visit as another
  // scene: it waits for the next time you come down), and what hearing it out does: `wall: [EPITAPHS ids]` are chalked,
  // `fx: { souls | battery: delta, why }` moves the board, `page: 'P37'` goes into the journal. `gates` is for readers.
  pendingScene() { const h = hubOf(this.save), d = this._later || {}, v = this.app.hubVisit | 0; return content().scenes.find((s) => !h.talks['scene:' + s.id] && !(d[s.id] >= v) && inSeason(s, this.save) && !(s.later && this._sceneAt === v)) || null; }
  scene(s) { const pl = placeNow(this.save); this.converse(s, { title: String(s.title || pl.n), sub: String(s.sub || ''), seen: 'scene:' + s.id, back: s.must ? '' : 'LATER', cls: ' tk-scene', onBack: () => { if (s.must) return; (this._later || (this._later = {}))[s.id] = this.app.hubVisit | 0; /* (until the shelter is next opened) */ this.m.hub(); }, onSeen: () => this.sceneDone(s), done: () => { if (Array.isArray(s.cards) && s.cards.length) this.cards(s.cards).then(() => this.m.hub()); else this.m.hub(); } }); }
  sceneDone(s) {
    const C = content(), save = this.save, S = this.S; this._sceneAt = this.app.hubVisit | 0;
    for (const id of arr(s.wall)) { const e = C.epitaphs.find((x) => x.id === id); if (e && cond(e.when, save)) campLose(save, e.cast || e.n, e.epi, { where: e.where, count: e.count }); }
    if (obj(s.fx)) { if (typeof s.fx.souls === 'number') campSouls(save, s.fx.souls, s.fx.why); if (typeof s.fx.rations === 'number') campRations(save, s.fx.rations, s.fx.why); for (const k of Object.keys(s.fx)) if (k !== 'souls' && k !== 'rations' && k !== 'why' && typeof s.fx[k] === 'number') campFlag(save, k, Math.max(0, num(flagsOf(save)[k], 0) + s.fx[k])); }
    if (typeof s.page === 'string' && C.pages.some((p) => obj(p) && p.id === s.page) && !arr(S.pages).includes(s.page)) { if (!Array.isArray(S.pages)) S.pages = []; S.pages.push(s.page); }
    save.save();
  }
  // a choice has just been written: what follows from it at once, before the reply is read
  afterChoice(id) {
    // the last road: how many walk with you is fixed here, from what the Burrow knows and how far it trusts you ({column:w} is in Odile's reply)
    if (id === 'path') { syncFlags(this.save); const f = flagsOf(this.save); let n = 0; try { n = f.path === 'column' ? STORY.columnSize(f) : 0; } catch (e) { n = 0; } campFlag(this.save, 'column', n); }
  }
  // the one text player for talks and scenes. def: { lines, choice }; o: { title, sub, colour, seen (key written when it has been heard out), back, onBack, done }
  converse(def, o) {
    const m = this.m, C = content(), h = hubOf(this.save), lines = linesOf(def.lines, this.save), ch = obj(def.choice) && key(def.choice.id) && arr(def.choice.options).length ? def.choice : null, made = ch ? h.choices[ch.id] : null;
    const el = m.mount('panel hub tk' + (o.cls || ''), `<div class="p-head"><h2${o.colour ? ` style="color:${esc(o.colour)}"` : ''}>${esc(o.title)}</h2><span class="sub">${esc(o.sub || '')}</span>${o.back === '' ? '' : `<button class="x" data-a="back">${esc(o.back || 'BACK')}</button>`}</div><div class="list tk-log" id="tk-log"></div><div class="foot tk-foot" id="tk-foot"></div>`);
    const log = el.querySelector('#tk-log'), foot = el.querySelector('#tk-foot'); let i = 0, q = lines, stage = 'lines';
    const add = (cls, html) => { for (const x of log.querySelectorAll('.tk-line')) x.classList.add('old'); const d = document.createElement('div'); d.className = 'tk-line' + cls; d.innerHTML = html; log.appendChild(d); log.scrollTop = log.scrollHeight; };
    const tok = (x) => { try { return String(STORY.coopText(x, coopNow(), flagsOf(this.save))); } catch (e) { return x; } }; // (a reply may name a figure the choice itself has just fixed)
    const say = ([w, x]) => add(w === 'sys' || !w ? ' tk-sys' : '', this.speakerHtml(C, w) + `<p class="line">${esc(tok(x))}</p>`);
    const finish = () => { if (o.seen) { const was = h.talks[o.seen]; h.talks[o.seen] = 1; this.save.save(); if (!was && o.onSeen) { try { o.onSeen(); } catch (e) { console.error(e); } } } stage = 'done'; foot.innerHTML = '<button class="x pri" data-a="done">DONE</button>'; m.click(foot, '[data-a=done]', () => o.done(), 'ui_back'); };
    const ask = () => { stage = 'choice'; const opts = ch.options.map((x, k) => [x, k]).filter(([x]) => obj(x) && cond(x.when, this.save)).slice(0, 4); if (!opts.length) return finish(); if (ch.prompt) add(' tk-ask', `<p class="line">${esc(ch.prompt)}</p>`);
      foot.innerHTML = opts.map(([x, k]) => `<button class="x tk-opt" data-o="${k}">${esc(x.t)}${x.note ? `<small>${esc(x.note)}</small>` : ''}</button>`).join(''); m.click(foot, '[data-o]', (b) => { const k = +b.dataset.o, op = ch.options[k]; if (!obj(op)) return; const oid = key(op.id) ? op.id : k;
        h.choices[ch.id] = { o: oid, t: str(op.log || ((ch.prompt ? ch.prompt + ' ' : '') + op.t), 240), day: h.day }; try { if (dcamp.campChoice) dcamp.campChoice(this.save, ch.id, oid); else campFlag(this.save, ch.id, oid); } catch (e) { campFlag(this.save, ch.id, oid); }
        if (obj(op.set)) for (const f of Object.keys(op.set)) campFlag(this.save, f, op.set[f]); if (op.rations) campRations(this.save, op.rations, 'your word in the shelter'); if (op.souls) campSouls(this.save, op.souls, 'your word in the shelter'); this.afterChoice(ch.id);
        add(' tk-you', `<p class="line">${esc(op.t)}</p>`); this.save.save(); q = linesOf(op.reply, this.save).concat(linesOf(ch.after, this.save)); i = 0; stage = 'reply'; if (q.length) { cont(); step(); } else finish(); }, 'ui_confirm'); };
    const cont = () => { foot.innerHTML = '<button class="x pri" data-a="next">CONTINUE</button>'; m.click(foot, '[data-a=next]', () => step(), 'ui_type'); };
    const step = () => { if (stage === 'choice' || stage === 'done') return; if (i < q.length) { say(q[i++]); if (i < q.length) return; } if (stage === 'lines' && ch && !made) return ask(); finish(); };
    log.onclick = () => { if (stage === 'lines' || stage === 'reply') { this.app.audio.play('ui_type', { vol: 0.5 }); step(); } };
    m.click(el, '.p-head [data-a=back]', () => (o.onBack || o.done)(), 'ui_back'); cont(); step();
  }

  // ---------------------------------------------------------------- journal
  pageGroups() {
    const C = content(), n = C.pages.length, used = {}, out = [];
    for (const g of C.groups) if (obj(g) && Array.isArray(g.pages)) { const ids = g.pages.map((v) => pageIndex(C, v)).filter((i) => i >= 0 && i < n && !used[i]); for (const i of ids) used[i] = 1; if (ids.length) out.push({ n: String(g.n || ''), ids }); }
    const by = {}, had = pagesHad(C, this.S); C.pages.forEach((p, i) => { if (used[i]) return; if (obj(p) && p.when !== undefined && !had.has(i) && !cond(p.when, this.save)) return; // (the other text of a page this save reads differently is not a gap on the shelf)
      const pg = pageOf(p), d = /^Day (\d+)/.exec(pg.t); const pm = key(pg.m) ? C.missions.find((x) => obj(x) && x.id === pg.m) : null, pc = pm ? C.chapters[pm.chapter] : null; const k = typeof pg.place === 'string' ? pg.place : pc ? [pc.n, pc.t].filter(Boolean).join(' — ') : d ? (+d[1] < 20 ? 'The first weeks' : +d[1] < 40 ? 'The gathering' : 'The Burrow\'s days') : 'Loose pages'; (by[k] || (by[k] = [])).push(i); });
    for (const k of Object.keys(by)) out.push({ n: k, ids: by[k] }); return out;
  }
  recapCards(max = 3) { const C = content(), done = C.missions.filter((m) => obj(m) && this.doneOf(m)).slice(-max).map(metaOf), out = []; for (const m of done) { const r = m.recap; let t = typeof r === 'string' ? r : Array.isArray(r) ? r.filter((x) => typeof x === 'string').join('\n\n') : ''; if (!t) { const o = STORY.missionLines(m.outro, flagsOf(this.save), coopNow()); if (o.length) { const l = o[o.length - 1], sp = speaker(C, l[0]); t = (sp.n ? sp.n + ': ' : '') + '“' + l[1] + '”'; } } if (!t) t = String(m.brief || '').split('\n')[0]; if (t) out.push({ head: 'PREVIOUSLY · ' + String(m.name || '').toUpperCase(), t, sub: typeof m.day === 'number' ? 'Day ' + m.day : '' }); } return out; }
  recap(done) { const c = this.recapCards(), h = hubOf(this.save); this._recapShown = true; if (!c.length) return done(); c.push({ head: 'THE BOARD', t: h.souls + ' souls.\n' + daysTxt(h.rations) + (h.rations === 1 ? ' day' : ' days') + ' of rations.', sub: 'Day ' + h.day + ' · ' + placeNow(this.save).n }); return this.cards(c, { hint: 'TAP TO CONTINUE' }).then(done); }
  journal(back, tab) {
    const m = this.m, C = content(), S = this.S, h = hubOf(this.save); if (tab) this.jtab = tab; if (back) this._jback = back; const bk = this._jback || (() => m.hub()), T = this.jtab; h.jseen = arr(S.pages).length; if (S.frag > (h.frag | 0)) h.frag = S.frag | 0;
    const tabs = [['pages', 'PAGES'], ['radio', 'LONG-WAVE'], ['cast', 'PEOPLE'], ['dec', 'DECISIONS'], ['prev', 'PREVIOUSLY']]; let left = '', right = '<div class="empty">Pages turn up in crates, lockers and dead men\'s packs. Somebody wrote them down so they would not be lost.</div>', sub = '';
    if (T === 'pages') { const have = pagesHad(C, S); sub = (_ovr && _ovr.PAGES ? have.size : STORY.pagesFound(arr(S.pages))) + ' of ' + C.pageCount + ' pages found'; // (PAGE_COUNT: a page with two texts is one page)
      left = this.pageGroups().map((g) => `<div class="chap">${esc(g.n.toUpperCase())}<span>${g.ids.filter((i) => have.has(i)).length} of ${g.ids.length}</span></div>` + g.ids.map((i) => { const p = pageOf(C.pages[i]); return have.has(i) ? `<button class="mission" data-p="${i}"><small>${esc(p.t)}</small><b class="jr-x">${esc(p.x.slice(0, 64))}…</b></button>` : '<div class="mission lock jr-lock"><small>Not yet found</small><b class="jr-x">a page, water-damaged — not yet found</b></div>'; }).join('')).join('') || '<div class="empty">Nobody has written anything down yet.</div>'; }
    else if (T === 'radio') { const n = Math.min(C.frags.length, h.frag | 0); sub = n + ' of ' + C.frags.length + ' fragments heard'; right = '';
      left = C.frags.map((f, i) => (i < n ? `<div class="jr-frag"><small>LONG-WAVE · FRAGMENT ${i + 1}</small><p>${esc(f)}</p></div>` : '<div class="jr-frag lock"><small>STATIC</small><p>…nothing yet on this part of the dial.</p></div>')).join('') || '<div class="empty">The set is quiet.</div>'; }
    else if (T === 'cast') { const all = this.present(); sub = all.filter((p) => p.alive).length + ' living, as far as anyone knows'; right = '';
      left = all.map((p) => { const sp = speaker(C, p.id), st = !p.alive ? 'DEAD' : p.where === 'burrow' ? 'IN THE BURROW' : (WHERE[p.where] || 'AWAY').toUpperCase(); return `<div class="jr-cast${p.alive ? '' : ' x'}"><b style="color:${p.alive ? esc(sp.c) : ''}">${esc(p.n)}</b><em class="s-${p.alive ? (p.where === 'burrow' ? 'in' : 'away') : 'dead'}">${esc(st)}</em><small>${esc(p.role)}</small><span>${esc(p.alive ? this.stateOf(p) : p.epi)}</span></div>`; }).join('') || '<div class="empty">You know nobody here by name yet.</div>'; }
    else if (T === 'dec') { const rows = [], dc = obj(S.camp) && obj(S.camp.choices) ? S.camp.choices : {}; for (const id of Object.keys(h.choices)) { const c = h.choices[id]; if (obj(c)) rows.push([c.day, c.t]); }
      for (const id of Object.keys(dc)) { if (h.choices[id]) continue; const map = C.decisions[id], t = obj(map) && typeof map[dc[id]] === 'string' ? map[dc[id]] : null; if (t) rows.push([null, t]); }
      sub = rows.length + (rows.length === 1 ? ' thing decided' : ' things decided'); right = ''; left = rows.map(([d, t]) => `<div class="jr-dec">${typeof d === 'number' ? `<small>DAY ${d}</small>` : ''}<p>${esc(t)}</p></div>`).join('') || '<div class="empty">Nothing has been asked of you yet that could not be taken back.</div>'; }
    else { const c = this.recapCards(8); sub = c.length + (c.length === 1 ? ' night' : ' nights') + ' behind you'; right = ''; left = c.map((x) => `<div class="jr-dec"><small>${esc(x.head.replace('PREVIOUSLY · ', ''))}${x.sub ? ' · ' + esc(x.sub.toUpperCase()) : ''}</small><p>${esc(x.t)}</p></div>`).join('') || '<div class="empty">Nothing is behind you yet.</div>'; }
    const el = m.mount('panel hub jr', `<div class="p-head"><h2>JOURNAL</h2><span class="sub">${esc(sub)}</span><button class="x" data-a="back">BACK</button></div><div class="man-tabs">${tabs.map(([k, n]) => `<button class="x${k === T ? ' on' : ''}" data-j="${k}">${n}</button>`).join('')}</div>
      <div class="cols"><div class="col"><div class="list" id="jr-l">${left}</div></div>${right ? `<div class="col" id="jr-rc"><div class="list" id="pg">${right}</div></div>` : ''}</div>`);
    this.save.save(); m.click(el, '[data-a=back]', bk, 'ui_back'); m.click(el, '[data-j]', (b) => this.journal(null, b.dataset.j), 'ui_tab');
    m.click(el, '[data-p]', (b) => { const p = pageOf(C.pages[+b.dataset.p]); el.querySelectorAll('[data-p]').forEach((x) => x.classList.toggle('sel', x === b)); const pg = el.querySelector('#pg'); pg.innerHTML = `<div class="page" style="margin:0"><h5>${esc(p.t)}</h5><p>${esc(p.x)}</p></div>`; pg.scrollTop = 0; if (matchMedia('(orientation: portrait)').matches) el.querySelector('#jr-rc').scrollIntoView({ block: 'nearest' }); }, 'ui_tab');
  }

  // ---------------------------------------------------------------- the district, drawn in chalk
  map() {
    const m = this.m, C = content(), nm = this.next(), seen = [], st = {}; for (const x of C.missions) { if (!obj(x) || !x.level) continue; if (!seen.includes(x.level)) seen.push(x.level); const s = st[x.level] || (st[x.level] = { done: 0, n: 0, next: false }); s.n++; if (this.doneOf(x)) s.done++; if (x === nm) s.next = true; }
    const el = m.mount('panel hub mp', `<div class="p-head"><h2>THE DISTRICT</h2><span class="sub">Odile's map, as far as it has been walked</span><button class="x" data-a="back">BACK</button></div><div class="mp-wrap"><canvas id="mp-c"></canvas></div><div class="mp-key"><span><i class="k-done"></i>walked</span><span><i class="k-next"></i>tonight</span><span><i class="k-no"></i>not yet</span></div>`);
    m.click(el, '[data-a=back]', () => m.hub(), 'ui_back');
    const cv = el.querySelector('#mp-c'), wrap = cv.parentElement, draw = () => { if (!cv.isConnected) return; const W = wrap.clientWidth, H = wrap.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1); if (W < 20 || H < 20) return; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; const g = cv.getContext('2d'); g.scale(dpr, dpr); g.clearRect(0, 0, W, H);
      const n = seen.length, port = H > W, pts = seen.map((k, i) => { const t = n > 1 ? i / (n - 1) : 0.5, a = 0.12 + t * 0.76, w = Math.sin(i * 2.1 + 0.6) * 0.24; return port ? [W * (0.5 + w * 1.1), H * a] : [W * a, H * (0.48 + w)]; });
      g.strokeStyle = 'rgba(233,230,223,.07)'; g.lineWidth = 1; for (let x = 0; x < W; x += 46) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 30, H); g.stroke(); } // the paper's creases
      g.setLineDash([5, 6]); g.strokeStyle = 'rgba(233,230,223,.32)'; g.lineWidth = 1.5; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); g.setLineDash([]);
      g.textAlign = 'center'; pts.forEach((p, i) => { const k = seen[i], s = st[k], lv = C.levels[k] || {}, known = s.done > 0 || s.next; g.beginPath(); g.arc(p[0], p[1], s.next ? 9 : 6, 0, 7); if (s.done) { g.fillStyle = s.done >= s.n ? '#9fc08a' : '#d6d2c8'; g.fill(); } g.strokeStyle = s.next ? '#e2b36b' : 'rgba(233,230,223,.5)'; g.lineWidth = s.next ? 2.5 : 1.2; g.stroke(); if (s.next) { g.beginPath(); g.arc(p[0], p[1], 15, 0, 7); g.strokeStyle = 'rgba(226,179,107,.4)'; g.lineWidth = 1; g.stroke(); }
        g.fillStyle = known ? (s.next ? '#e2b36b' : '#d6d2c8') : 'rgba(233,230,223,.35)'; g.font = '13px Georgia, serif'; const up = i % 2 === 0; g.fillText(known ? String(lv.name || k) : '— — —', Math.max(60, Math.min(W - 60, p[0])), p[1] + (up ? -34 : 30)); if (known) { g.font = '11px sans-serif'; g.fillStyle = 'rgba(233,230,223,.5)'; g.fillText(s.done + ' of ' + s.n + (s.n === 1 ? ' night' : ' nights'), Math.max(60, Math.min(W - 60, p[0])), p[1] + (up ? -20 : 44)); } }); };
    draw(); requestAnimationFrame(draw);
  }

  // ---------------------------------------------------------------- title: chapters, endings, the old-save notice
  notice(done) { const el = this.m.mount('panel glass', '<div class="dlg" id="oldsave"><div class="who" style="color:var(--amber)">A WORD BEFORE YOU GO DOWN</div><p class="line">The Burrow\'s story has been rewritten. Your stores and upgrades are kept.</p><p class="line" style="color:var(--dim);font-size:14px">The nights begin again from the first. Everything on your shelves, your rations and what you built is where you left it.</p><div class="foot"><button class="x pri" data-a="ok">CONTINUE</button></div></div>'); this.m.click(el, '[data-a=ok]', () => { migrateOld(this.save); done(); }, 'ui_confirm'); }
  begin() { const keep = obj(this.S.hubc) ? { ...this.S.hubc.endings } : null, had = this.S.started; if (had) this.save.reset(); campBegin(this.save, keep); hubOf(this.save).begun = 1; this.save.save(); this._recapShown = true; this.app.newGame(); }
  cont() { const S0 = this.S; if (!this.begun() && !S0.captive && !Object.keys(S0.done || {}).length) { hubOf(this.save).begun = 1; this.save.save(); this._recapShown = true; return this.app.newGame(); } // (started only by joining a partner's night: this save's own campaign begins at its beginning, and keeps what was carried home)
    const go = () => this.app.toHub(), h = hubOf(this.save); this.settleReplay(); if (!this._recapShown && !this.S.captive && Date.now() - num(h.recapAt, 0) > 6e5 && this.recapCards().length) { h.recapAt = Date.now(); this.save.save(); return this.recap(go); } go(); }
  hasChapters() { return content().missions.some((m) => obj(m) && this.doneOf(m)) || Object.keys(hubOf(this.save).endings).length > 0; }
  chapters(tab, sel) {
    const m = this.m, C = content(), h = hubOf(this.save); if (tab) this.ctab = tab; const T = this.ctab; let left = '', right = '', lastCh = -1; const doneL = C.missions.filter((x) => obj(x) && this.doneOf(x));
    if (T === 'nights') { const cur = doneL.find((x) => x.id === sel) || null;
      for (const x of C.missions) { if (!obj(x)) continue; if (x.chapter !== lastCh) { lastCh = x.chapter; const c = C.chapters[x.chapter]; if (c) left += `<div class="chap">${esc(c.n)} — ${esc(c.t)}<span>${esc(c.d || '')}</span></div>`; } const dn = this.doneOf(x); left += `<button class="mission${dn ? '' : ' lock'}${cur === x ? ' sel' : ''}" ${dn ? `data-m="${esc(x.id)}"` : 'disabled'}><small>${esc(this.place(x))}${typeof x.day === 'number' ? ' · Day ' + x.day : ''}</small><b>${dn ? esc(x.name) : '— — —'}</b></button>`; }
      const cm = cur ? metaOf(cur) : null;
      right = cur ? `<div class="list"><div class="brief"><div class="meta">${esc(this.conds(cur).join(' · '))}</div><h4>${esc(cur.name)}</h4>${esc(typeof cm.recap === 'string' ? cm.recap : Array.isArray(cm.recap) ? cm.recap.join('\n\n') : this.briefOf(cur))}</div><div class="sh-carry">Replaying a night changes nothing that was decided: the board, the wall and your choices stay as they are. What you carry home is still yours.${cur.tutorial ? ' You go up with empty hands, as you did.' : ''}</div></div><div class="foot"><button class="x" data-a="rw">REWRITE THIS NIGHT…</button><button class="x pri" data-a="rp">REPLAY</button></div>`
        : `<div class="list"><div class="empty">${doneL.length ? 'Choose a night you have lived through.' : 'No night is behind you yet.'}</div></div>`; }
    else { const E = C.endings.filter(obj); left = E.map((e) => { const seen = !!h.endings[e.id]; return `<button class="mission${seen ? '' : ' lock'}" ${seen ? `data-e="${esc(e.id)}"` : 'disabled'}><small>${seen ? 'SEEN' : 'NOT YET SEEN'}</small><b>${seen ? esc(e.n || e.id) : '— — —'}</b></button>`; }).join(''); left = `<div class="empty" style="margin:2px 0 10px">${E.filter((e) => h.endings[e.id]).length} of ${E.length} endings seen. Choose one to read it again.</div>` + left; right = ''; } // (one column: on a phone held upright a second, nearly empty one pushed the count to the foot of the screen)
    const el = m.mount('panel glass ch', `<div class="p-head"><h2>CHAPTERS</h2><span class="sub">${doneL.length} of ${C.missions.length} nights</span><button class="x" data-a="back">BACK</button></div><div class="man-tabs"><button class="x${T === 'nights' ? ' on' : ''}" data-c="nights">NIGHTS</button><button class="x${T === 'endings' ? ' on' : ''}" data-c="endings">ENDINGS</button></div><div class="cols"><div class="col"><div class="list">${left}</div></div>${right ? `<div class="col" id="ch-r">${right}</div>` : ''}</div>`);
    m.click(el, '[data-a=back]', () => m.title(), 'ui_back'); m.click(el, '[data-c]', (b) => this.chapters(b.dataset.c), 'ui_tab'); m.click(el, '[data-m]', (b) => { this.chapters(null, b.dataset.m); const r = this.m.cur.querySelector('#ch-r'); if (r && matchMedia('(orientation: portrait)').matches) r.scrollIntoView({ block: 'nearest' }); }, 'ui_tab');
    m.click(el, '[data-e]', (b) => { const e = C.endings.find((x) => obj(x) && x.id === b.dataset.e); let c = e && e.cards; if (typeof c === 'function') { try { syncFlags(this.save); c = c(camp(this.save), coopNow()); } catch (x) { c = []; } } this.cards(arr(c).length ? c : [e.d || e.n || '']).then(() => this.chapters('endings')); }, 'ui_confirm');
    const cur = doneL.find((x) => x.id === sel); if (cur) { m.click(el, '[data-a=rp]', () => { this.S.started = true; this.app.goFullscreen(); this.replay(cur, false); }, 'ui_confirm');
      m.click(el, '[data-a=rw]', () => m.confirm('Rewrite this night? What you decide and who you lose this time will replace what the board says now. The nights after it stay as they were.', () => { this.S.started = true; this.app.goFullscreen(); this.replay(cur, true); }, () => this.chapters(null, cur.id))); }
  }

  // ---------------------------------------------------------------- after a night: what came down the hatch
  debrief(r, done) {
    const m = this.m, C = content(), c = r.camp, good = r.ok, rows = (r.list || []).map((s) => itemRow(s, '')).join(''), R = c.rations, d = R.after - R.before, rs = ratLine(C, R.after);
    const down = []; if (R.parts.length) down.push(`<div class="db-row"><b>RATIONS</b><span>${R.parts.map(([w, x]) => `${esc(w)} <i class="${x < 0 ? 'neg' : 'pos'}">${signed(x)}</i>`).join(' · ')}<br><em class="r-${esc(rs.k)}">${daysTxt(R.after)} ${R.after === 1 ? 'day' : 'days'} left${d ? ' (' + signed(d) + ')' : ''}</em></span></div>`);
    if (good) down.push(`<div class="db-row"><b>MEDICINE</b><span>${c.medicine ? c.medicine + (c.medicine === 1 ? ' thing' : ' things') + ' for the infirmary shelf' : 'none'}</span></div><div class="db-row"><b>PARTS</b><span>${c.parts ? c.parts + ' for the workbench' : 'none'}${c.water ? ' · ' + c.water + ' clean water' : ''}</span></div>`);
    const who = c.lost.map((p) => `<div class="db-row lost"><b>${p.where === 'dead' ? 'LOST' : esc((WHERE[p.where] || 'GONE').toUpperCase())}</b><span>${esc(p.n)}${p.epi ? ' — ' + esc(p.epi) : ''}</span></div>`).concat(c.saved.map((p) => `<div class="db-row saved"><b>BROUGHT DOWN</b><span>${esc(p.n)}</span></div>`), arr(c.souls.unnamed).map(([w, x]) => `<div class="db-row ${x < 0 ? 'lost' : 'saved'}"><b>${x < 0 ? 'LOST' : 'CAME DOWN'}</b><span>${Math.abs(x)}${w ? ' — ' + esc(w) : ''}</span></div>`));
    const pg = c.pages.map((v) => pageOf(C.pages[pageIndex(C, v)])).filter((p) => p.t || p.x).map((p) => `<div class="db-row"><b>PAGE</b><span>${esc(p.t || p.x.slice(0, 60))}</span></div>`), ds = c.souls.after - c.souls.before;
    const el = m.mount('panel hub result db', `<div class="p-head"><h2 class="${good ? 'good' : 'bad'}">${esc(r.head || (good ? (r.complete ? 'MISSION COMPLETE' : 'EXTRACTED') : r.taken ? 'TAKEN' : 'LOST ON THE SURFACE'))}</h2><span class="sub">${esc(c.name || '')}${c.replay ? ' · walked again: the board is unchanged' : c.guest ? ' · your partner\'s night: the book is theirs' : ''}</span><button class="x pri" data-a="go">${esc(r.btn || (good ? 'GO BELOW' : r.taken ? 'OPEN YOUR EYES' : 'WAKE IN THE BURROW'))}</button></div>
      <div class="cols"><div class="col"><h3><span>${esc(r.col || (good ? 'BROUGHT HOME' : r.taken ? 'STILL IN YOUR HANDS' : 'SAVED IN YOUR SECURE POUCH'))}</span><span>${r.value ? r.value + ' R VALUE' : ''}</span></h3><div class="list">${rows || `<div class="empty">${good ? 'You came back with empty hands. But you came back.' : 'Nothing. It all stayed up there.'}</div>`}</div></div>
      <div class="col"><div class="list">${c.line ? `<div class="db-say">${this.speakerHtml(C, c.line[0])}<p class="line">${esc(c.line[1])}</p></div>` : ''}
        ${down.length ? `<div class="sh-card db-card"><h3><span>DOWN THE HATCH</span><span></span></h3>${down.join('')}</div>` : ''}
        ${who.length || ds ? `<div class="sh-card db-card"><h3><span>THE BOARD</span><span>${c.souls.after} SOULS${ds ? ' (' + (ds > 0 ? '+' : '−') + Math.abs(ds) + ')' : ''}</span></h3>${who.join('')}</div>` : ''}
        ${pg.length ? `<div class="sh-card db-card"><h3><span>WRITTEN DOWN</span><span>${pg.length} NEW</span></h3>${pg.join('')}</div>` : ''}
        ${r.rep ? `<div class="drep" id="drep"><h3><span>WHAT HAPPENED</span></h3>${r.rep.slice(1).map((x) => `<div class="dr${x[0] === 'NEXT TIME' ? ' tip' : ''}"><b>${esc(x[0])}</b><span>${esc(x[1])}</span></div>`).join('')}</div>` : ''}<div class="brief">${esc(r.text)}</div></div></div></div>`);
    m.click(el, '.x', done);
  }
}
