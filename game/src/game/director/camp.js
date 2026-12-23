// What the story campaign remembers between missions: one object in the save (save.data.camp). Nothing here imports
// anything, so the save itself can use it. Every reader goes through these helpers; a save from before the campaign
// existed, or one edited by hand, comes out the right shape (mergeCamp) and nothing a script wrote can break a load.
//   flags   { name: number | string | boolean }   set by `flag.set` with save:true, read by conditions ({ flag }) in later missions
//   choices { choiceId: optionId }                what the player picked in a `choice` (also mirrored into flags under the same id)
//   done    { missionId: times }                  campaign missions finished (main.js keeps S.done as before; this is the script's own count)
//   roster  { name: { alive, with, note } }       named people a script has put in or taken out of the story
//   nemesis { name: { hp 0..1, downs, dead } }    the named machines (the Bellman): what was done to them carries from mission to mission
//   seen    { id: 1 }                             beats and cards marked `oncePerSave` that have already played
export const CAMP_V = 1;
const MAXK = 400; // keys per table: a runaway script cannot grow the save without bound
export const freshCamp = () => ({ v: CAMP_V, flags: {}, choices: {}, done: {}, roster: {}, seen: {}, nemesis: {} });
const obj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const key = (k) => typeof k === 'string' && k.length > 0 && k.length <= 48 && k !== '__proto__' && k !== 'constructor' && k !== 'prototype';
const val = (v) => (typeof v === 'number' ? (isFinite(v) ? v : 0) : typeof v === 'boolean' ? v : typeof v === 'string' ? v.slice(0, 80) : null);
function table(src, each) { const out = {}; let n = 0; if (obj(src)) for (const k of Object.keys(src)) { if (!key(k) || n >= MAXK) continue; const v = each(src[k]); if (v !== null && v !== undefined) { out[k] = v; n++; } } return out; }
export function mergeCamp(c) {
  const f = freshCamp(); if (!obj(c)) return f;
  f.flags = table(c.flags, val); f.choices = table(c.choices, (v) => (typeof v === 'string' ? v.slice(0, 48) : typeof v === 'number' && isFinite(v) ? v : null));
  f.done = table(c.done, (v) => (v > 0 ? Math.min(999, v | 0) : null)); f.seen = table(c.seen, (v) => (v ? 1 : null));
  f.roster = table(c.roster, (v) => (obj(v) ? { alive: v.alive !== false, with: !!v.with, note: typeof v.note === 'string' ? v.note.slice(0, 80) : '' } : null));
  f.nemesis = table(c.nemesis, (v) => (obj(v) ? { hp: typeof v.hp === 'number' && isFinite(v.hp) ? Math.max(0, Math.min(1, v.hp)) : 1, downs: Math.max(0, Math.min(999, v.downs | 0)), dead: !!v.dead } : null));
  return f;
}
// the campaign object of a save, made whole if it is missing (an old save loaded by old code and handed to new)
export function campOf(save) { const D = save && save.data; if (!D) return freshCamp(); if (!obj(D.camp) || D.camp.v !== CAMP_V || !obj(D.camp.flags) || !obj(D.camp.choices) || !obj(D.camp.done) || !obj(D.camp.roster) || !obj(D.camp.seen) || !obj(D.camp.nemesis)) D.camp = mergeCamp(D.camp); return D.camp; }
export function campSet(save, name, v) { if (!key(name)) return false; const c = campOf(save), x = val(v); if (x === null) { delete c.flags[name]; } else { if (!(name in c.flags) && Object.keys(c.flags).length >= MAXK) return false; c.flags[name] = x; } save.save(); return true; }
export function campGet(save, name) { const c = campOf(save); return Object.hasOwn(c.flags, name) ? c.flags[name] : undefined; }
export function campChoice(save, id, opt) { if (!key(id)) return; const c = campOf(save); c.choices[id] = typeof opt === 'number' ? opt : String(opt).slice(0, 48); c.flags[id] = c.choices[id]; save.save(); }
export function campRoster(save, name, patch) { if (!key(name)) return; const c = campOf(save), r = c.roster[name] || (c.roster[name] = { alive: true, with: false, note: '' }); if (patch.alive !== undefined) r.alive = !!patch.alive; if (patch.with !== undefined) r.with = !!patch.with; if (typeof patch.note === 'string') r.note = patch.note.slice(0, 80); save.save(); }
export function campDone(save, id) { if (!key(id)) return; const c = campOf(save); c.done[id] = Math.min(999, (c.done[id] | 0) + 1); save.save(); }
