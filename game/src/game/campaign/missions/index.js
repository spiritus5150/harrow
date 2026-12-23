// THE SMALLEST THINGS: the campaign's missions, one file each, in the order they are played. story.js MISSIONS is this
// array. Which of them a save actually plays is decided by each mission's `when` (c14 and c15 unless the long road was
// chosen; c15b if it was: lore.missionOrder(flags) says the same thing as a list of ids).
// How to write one, run one and test one: MISSION_GUIDE.md.
import { coopText } from '../coop.js';
import { wireSpeaker } from '../lore.js';
import c00 from './c00.js';
import c01 from './c01.js';
import c02 from './c02.js';
import c03 from './c03.js';
import c04 from './c04.js';
import c05 from './c05.js';
import c06 from './c06.js';
import c07 from './c07.js';
import c08 from './c08.js';
import c09 from './c09.js';
import c10 from './c10.js';
import c11 from './c11.js';
import c12 from './c12.js';
import c13 from './c13.js';
import c14 from './c14.js';
import c15 from './c15.js';
import c15b from './c15b.js';

export const CAMPAIGN_MISSIONS = [c00, c01, c02, c03, c04, c05, c06, c07, c08, c09, c10, c11, c12, c13, c14, c15, c15b];
export const campaignMission = (id) => CAMPAIGN_MISSIONS.find((m) => m.id === id) || null;
export const isCampaign = (m) => !!m && CAMPAIGN_MISSIONS.some((x) => x.id === m.id);

// A condition on campaign flags, as mission text uses it (the third element of a spoken line): 'flag', '!flag', 'coop',
// '!coop', { flag, eq | ne | gte | lt }, { all }, { any }, { not }. The same grammar as the hub's and the director's.
export function flagTest(c, flags, coop) {
  const f = flags || {}; if (c === undefined || c === null) return true; if (typeof c === 'boolean') return c;
  if (typeof c === 'string') return c[0] === '!' ? !flagTest(c.slice(1), f, coop) : c === 'coop' ? !!coop : !!f[c];
  if (Array.isArray(c)) return c.every((x) => flagTest(x, f, coop)); if (typeof c !== 'object') return false;
  if (c.all) return c.all.every((x) => flagTest(x, f, coop)); if (c.any) return c.any.some((x) => flagTest(x, f, coop)); if (c.not !== undefined) return !flagTest(c.not, f, coop);
  if (c.flag !== undefined) { const v = f[c.flag]; if ('eq' in c) return v === c.eq; if ('ne' in c) return v !== c.ne; if ('gte' in c) return (+v || 0) >= c.gte; if ('lt' in c) return (+v || 0) < c.lt; return !!v; }
  return false;
}
// Spoken lines as the game plays them: [speaker, text] pairs, with the lines whose condition fails dropped, the speaker
// 'wire' turned into whoever was carried out of the Pens, and every {token} resolved for this save and this session.
export function missionLines(lines, flags, coop) {
  const out = []; for (const l of Array.isArray(lines) ? lines : []) { if (!Array.isArray(l) || typeof l[1] !== 'string' || !flagTest(l[2], flags, coop)) continue; out.push([l[0] === 'wire' ? wireSpeaker(flags) : l[0], coopText(l[1], coop, flags)]); }
  return out;
}
// The mission as it is deployed: a shallow copy whose brief, step text and radio lines are settled for this save (the
// file itself is never changed, so a replay under other flags reads differently). The outro is settled when it is played,
// by missionLines(), because the mission sets the flags it reads.
// `flags` may be the flags themselves or a function that returns them NOW (main.js passes one: a guest reads the host's,
// and a script's text is read when it is said). `coopLive`, if given, is likewise "is a second player here, now?".
export function missionFor(m, flags, coop, coopLive) {
  if (!isCampaign(m)) return m; const live = typeof flags === 'function' ? flags : () => flags, f0 = live() || {}, t = (s) => coopText(s, coop, f0), r = m.radio || {};
  const out = { ...m, brief: t(m.brief || ''), steps: (m.steps || []).map((s) => (s && typeof s.text === 'string' ? { ...s, text: t(s.text) } : s)),
    radio: { ...r, start: missionLines(r.start, f0, coop), step: (r.step || []).map((l) => missionLines(l, f0, coop)) } };
  if (Array.isArray(m.script)) out.script = scriptText(m.script, () => live() || {}, typeof coopLive === 'function' ? coopLive : () => coop);
  return out;
}
// THE TEXT INSIDE A SCRIPT. A director action's words are written once, in the mission file, in the same grammar as the
// rest of the campaign's text, and are settled at the moment the action runs:
//   text / prompt / title / sub / label / head   a string with a {token}      -> coopText (solo or co-op wording, {flag} figures)
//   who: 'wire'                                                               -> whoever is on the wire in this campaign
//   lines: [[who, text, cond?], …]  (radio)                                   -> missionLines: conditions, 'wire', tokens
//   list:  ['card', { t, … }, …]    (cards)                                   -> tokens; a card { t, if: cond } is dropped when cond fails
// Nothing else is touched. An action (or a list) with nothing to settle is passed through as the very same object; one
// that has is a copy whose text fields are read live, so `{boarded}` in a line said after the count is the count. The
// copy keeps the script's shape and order exactly, so host and guest still number its actions alike. Scenes named by a
// string (`do: 'scene_id'`, the director's own registry) are not reached from here: write their text plain.
const TEXT_KEYS = ['text', 'prompt', 'title', 'sub', 'label', 'head'];
const plain = (v) => !!v && typeof v === 'object' && (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);
function scriptText(node, flags, coop, seen = new Map()) {
  if (Array.isArray(node)) { if (seen.has(node)) return seen.get(node); let out = null; seen.set(node, node); node.forEach((x, i) => { const y = scriptText(x, flags, coop, seen); if (y !== x) { if (!out) out = node.slice(); out[i] = y; } }); if (out) seen.set(node, out); return out || node; }
  if (!plain(node)) return node; if (seen.has(node)) return seen.get(node); seen.set(node, node);
  let out = null; const copy = () => out || (out = Object.create(Object.getPrototypeOf(node), Object.getOwnPropertyDescriptors(node))), lazy = (k, get) => Object.defineProperty(copy(), k, { get, enumerable: true, configurable: true });
  for (const k of Object.keys(node)) { const v = node[k];
    if (typeof v === 'string') { if (TEXT_KEYS.includes(k) && v.includes('{')) lazy(k, () => coopText(v, coop(), flags())); else if (k === 'who' && v === 'wire') lazy(k, () => wireSpeaker(flags())); }
    else if (k === 'lines' && Array.isArray(v) && v.some((l) => Array.isArray(l) && (l.length > 2 || l[0] === 'wire' || (typeof l[1] === 'string' && l[1].includes('{'))))) lazy(k, () => missionLines(v, flags(), coop()));
    else if (k === 'list' && Array.isArray(v) && v.some((c) => (typeof c === 'string' ? c.includes('{') : plain(c) && (c.if !== undefined || (typeof c.t === 'string' && c.t.includes('{')))))) lazy(k, () => v.filter((c) => !plain(c) || c.if === undefined || flagTest(c.if, flags(), coop())).map((c) => (typeof c === 'string' ? coopText(c, coop(), flags()) : plain(c) && typeof c.t === 'string' ? { ...c, t: coopText(c.t, coop(), flags()) } : c)));
    else if (v && typeof v === 'object') { const y = scriptText(v, flags, coop, seen); if (y !== v) copy()[k] = y; } }
  if (out) seen.set(node, out); return out || node;
}
