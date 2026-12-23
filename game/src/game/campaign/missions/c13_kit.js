// Small host-side helpers shared by c13, c15 and c15b. Each is one `call` (host only; a co-op guest sees the result).
// Nothing here is built at runtime: every action a mission takes from this file is made once, at module load.
//   cache(id, o)       a container put down by the script, kept by id so that what has been lifted out of it can be
//                      counted: o: { at: ref, kind, items, label, mark }. taken(D, prefix, item) counts it (by anyone:
//                      it reads the container, which co-op keeps in step).
//   sat(v)             the grade's saturation (gfx puts the environment's own back when the next place loads). DIRREQ: `env` has no `sat`
//   wall(x, z, hx, hz) an unseen collider (a doorway that is shut in the fiction and open in the model).
//   pageId(k)          a page pinned to a thing: THAT page, shown as taking a Found Page shows it (the director's `page` gives
//                      the mission's next unfound one, whichever it is). DIRREQ: `page` has no `id`
//   give(item, n) / cached(item) the runner who worked the point is handed a thing / puts every one of a thing down (their own
//                      pack, on their own device: two private actions, c13.give and c13.leave).
//   duo(f, solo, coop) one line, two wordings (script text is not token-resolved): the action twice, each with its condition.
import * as THREE from 'three';
import { LEAF } from '../../director/index.js';
import { pageShow } from '../../story.js';
import { bagAdd, bagRemove, bagCount } from '../../inv.js';

const _v = new THREE.Vector3();
export function keeper(D) { return D.c13k || (D.c13k = { cache: {} }); }
export const cache = (id, o) => ({ a: 'call', fn: (D, R) => { if (!D.host) return; /* (a guest is sent the container by the host: a `call` runs on every device) */ const K = keeper(D); if (K.cache[id] || !D.pt(o.at, _v)) return; const items = o.items.map((i) => ({ ...i })); K.cache[id] = { c: R.dropLoot(_v.x, _v.z, o.kind || 'backpack', items, o.label, { mark: !!o.mark, markLabel: o.markLabel, y: o.y !== undefined ? o.y : Math.abs(_v.y) > 0.5 ? _v.y : 0, yaw: o.yaw }), items: o.items }; } });
export function taken(D, pre, item) { const K = D.c13k; if (!K) return 0; let n = 0; for (const id of Object.keys(K.cache)) { if (!id.startsWith(pre)) continue; const e = K.cache[id], had = e.items.reduce((a, i) => a + (i.id === item ? i.n : 0), 0), has = e.c && e.c.items ? e.c.items.reduce((a, i) => a + (i.id === item ? i.n : 0), 0) : had; n += Math.max(0, had - has); } return n; }
export const left = (D, id, item) => { const K = D.c13k, e = K && K.cache[id]; return !!(e && e.c && e.c.items && e.c.items.some((i) => i.id === item)); };
export const sat = (v) => ({ a: 'call', fn: (D, R) => { const u = R.gfx.fu; if (u && u.sat) u.sat.value = v; } });
export const wall = (x, z, hx, hz, h = 3) => ({ a: 'call', fn: (D, R) => { R.world.addCol(x, z, hx, hz, 0, 0, h, 0); } });
export const duo = (f, solo, coop) => [{ ...f(solo), if: { not: { coop: true } } }, { ...f(coop), if: { coop: true } }];
export const pageId = (k) => ({ a: 'call', fn: (D, R, skip) => { const S = R.app.save.data, fl = (S.camp && S.camp.flags) || {}; if ((S.pages || []).includes(k) || R.notes.includes(k)) { if (!skip) R.toast('You have read it'); return; } R.notes.push(k); if (R.coop) R.coop.send('page', { k }); if (!skip) { R.hud.showPage(pageShow(k, !!R.coop, fl)); R.audio.sting('sting_discover', 0.7); } } });
export const give = (item, n = 1) => ({ a: 'c13.give', item, n });
export const cached = (item, flag) => ({ a: 'c13.leave', item, flag });
// is it this device's runner whose hands were at the point? The host says who (D.hands, director/use.js); a guest reads it off the wire
const mine = (D, auth) => { if (!auth) { const c = D.raid.coop; return !!c && !!D.in && D.in === c.net.me; } const w = D.raid.coop && D.hands && D.rt - D.handsT < 1.5 ? D.hands : ''; D.out = w; return !w; };
// (after the bundle's modules have all run: the director imports the campaign, which imports this)
queueMicrotask(() => {
  LEAF['c13.give'] = { keep: false, host: false, fn(D, p, inst, age, auth) { if (!mine(D, auth)) return; const q = D.raid.player; if (bagCount(q.bag, p.item) >= p.n) return; if (bagAdd(q.bag, p.item, p.n, q.slots + 4) === 0 && q.recalc) q.recalc(); } };
  LEAF['c13.leave'] = { keep: false, host: false, fn(D, p, inst, age, auth) { if (!mine(D, auth)) return; const R = D.raid, q = R.player, n = bagCount(q.bag, p.item); if (!n) { R.toast('Nothing to leave'); return; } bagRemove(q.bag, p.item, n); if (q.recalc) q.recalc(); if (auth) D.setFlag(p.flag, (+D.flag(p.flag) || 0) + n, false); R.toast(n + (n === 1 ? ' CASE' : ' CASES') + ' LEFT BY THE HATCH'); } }; // (it was always the host's pack that was emptied, whoever stood at the hatch)
});
