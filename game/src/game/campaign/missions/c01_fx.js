// c01 / c02 — the host-side pieces the director has no action for (each is called from a `call`, a function trigger
// or a function `until`: host only, no randomness, nothing here blocks). What a guest must see travels in the raid's own
// paths: dropped loot (lootnew), container contents (sendLoot). The Bellman's stalk, its bow, the man it lifts and puts
// back, Tomas upstairs and the eye over the sill are director actions and a level peep now (c01.js).
import { bagAdd, bagCount } from '../../inv.js';
import { LEAF } from '../../director/index.js';
import { tell, TELL } from './tell.js';

const hum = (R) => (R.coop ? [R.player, ...R.coop.list] : [R.player]);
const flat = (a, x, z) => Math.hypot(a.pos.x - x, a.pos.z - z);

// ---- loot the script owns
export function drop(R, x, z, kind, items, label, y) { const c = R.dropLoot(x, z, kind, items.map((i) => ({ ...i })), label, { y: y || 0 }); if (c && R.coop && R.coop.sendLootNew && c.nid === undefined) R.coop.sendLootNew(c); return c; }
// Marlow has been picked over: no tin is left in any cupboard but the ones the night puts there (so the objective
// markers, which point at the two nearest containers holding a tin, walk the runner down Glebe Road to the garage).
export function stripFood(R) { for (const c of R.world.loot) { if (c.dropped || !c.items.some((i) => i.id === 'food')) continue; c.items = c.items.filter((i) => i.id !== 'food'); c.quest = null; if (R.coop) R.coop.sendLoot(c); } }
export const giveTins = (R, n) => { const p = R.player, k = n - bagCount(p.bag, 'food'); if (k > 0) bagAdd(p.bag, 'food', k, 99); R.hud.dirty = true; R._checkSteps(); };
export const hasFood = (c) => !!c && c.items.some((i) => i.id === 'food');

// ---- people and machines by name
export const tri = (D, id) => D.tripod(id);
export const npcOf = (D, id) => (D.actors[id] && D.actors[id].npc) || null;
export const upstairs = (R, bi, y = 2.4) => hum(R).some((h) => !h.dead && h.pos.y > y && h.indoor && h.indoor.b && h.indoor.b.i === bi);
export const allUp = (R, bi, y = 2.4) => hum(R).every((h) => h.dead || (h.pos.y > y && h.indoor && h.indoor.b && h.indoor.b.i === bi));
export const droneNear = (R, r) => R.drones.some((d) => !d.dead && hum(R).some((h) => flat(h, d.pos.x, d.pos.z) < r));

// ---- "you are furniture". The rule of the bedroom, read four times a second while the Bellman is at the house.
// ph 1: the big eye is in the window. ph 2: the stalk is in the house. Standing or moving in either light is seen;
// with the stalk's head inside three metres, so is breathing (hold FIRE). Returns true when it has somebody.
const SEE = { 1: 1 / 1.5, 2: 1 / 1.3 }, BREATH = 1 / 2.6, NEAR = 3.1;
export function hideTick(D, R, bi) {
  const ph = +D.flag('c01_ph') || 0, F = D.flags, T = tri(D, 'bellman'); if (!T || !(ph === 1 || ph === 2) || D.flag('c01_caught')) { if (F.c01_bar) { F.c01_bar = 0; R.hud.progress(null); } return false; }
  const dt = 0.25, tip = T.probeT.tip, me = R.player; let worst = 0, why = '';
  for (const h of hum(R)) { if (h.dead || h.downed) continue; const k = h === me ? 'c01_sus' : 'c01_sus2', inB = h.indoor && h.indoor.b && h.indoor.b.i === bi; let add = 0, w = '';
    const moving = (h.speedNow || 0) > 0.35, up = !h.crouch, d = ph === 2 ? Math.hypot(h.pos.x - tip.x, h.pos.y + 0.6 - tip.y, h.pos.z - tip.z) : 99;
    if (!inB) { add = SEE[1] * 1.4; w = 'It saw you in the open.'; } // (out of doors with the Bellman in the lane: there is nowhere it is not looking)
    else if (ph === 1 && h.pos.y > 2.4 && (moving || up)) { add = SEE[1] * (moving && up ? 1.5 : 1); w = moving ? 'You moved in its light.' : 'You stood up in its light.'; }
    else if (ph === 2 && d < 7.5 && (moving || up)) { add = SEE[2] * (d < 4 ? 1.4 : 0.8); w = moving ? 'You moved in its light.' : 'You stood up in its light.'; }
    else if (ph === 2 && d < NEAR && !(h === me ? R.input.held.fire : h.fireHeld)) { /* (a guest's finger on FIRE comes with where they stand, coop.js) */ add = BREATH; w = 'It heard you breathe.'; }
    const s = F[k] = Math.max(0, Math.min(1, (+F[k] || 0) + (add > 0 ? add * dt : -0.3 * dt))); h.detect = Math.max(h.detect || 0, s); if (s > worst) { worst = s; why = w; }
    if (h === me) { const near = ph === 2 && d < NEAR + 1.6; if (near) { const hb = !!R.input.held.fire; F.c01_bar = 1; F.c01_ht = hb ? (F.c01_ht || 0) + dt : 0; R.hud.progress(hb ? 1 : Math.max(0.04, 1 - s), hb ? (F.c01_ht < 2.2 ? 'HOLDING YOUR BREATH' : '') : 'HOLD FIRE — HOLD YOUR BREATH'); /* (the words go once they are understood: Tomas's boot is right behind them) */ } else if (F.c01_bar) { F.c01_bar = 0; R.hud.progress(null); } }
    if (s >= 1) { F.c01_who = h === me ? 0 : 1; F.c01_why = w; } }
  if (worst >= 1) { if (F.c01_bar) { F.c01_bar = 0; R.hud.progress(null); } const l = R.coop && R.coop.list[0]; tell(D, (F.c01_who && l) || me, TELL[F.c01_why || why] ?? 4); return true; } // (told to the one it saw)
  return false;
}
// A guest's own bar, on the guest's device (`c01.breath`): the same words at the same distance. The host judges; this shows it.
function breathBar(D) {
  const R = D.raid; let on = false, s = 0, ht = 0; const off = () => { if (on) { on = false; R.hud.progress(null); } };
  D.bg.push({ age: 0, max: 1e9, done(dt) { if (D.dead || D.host) { off(); return true; } const T = D.flags.c01_ph === 2 && !D.flags.c01_caught ? tri(D, 'bellman') : null, p = R.player; if (!T || !T.probeT || p.dead || p.downed) { off(); s = 0; return false; }
    const t = T.probeT.tip, d = Math.hypot(p.pos.x - t.x, p.pos.y + 0.6 - t.y, p.pos.z - t.z), hb = !!R.input.held.fire; s = Math.max(0, Math.min(1, s + (d < NEAR && !hb ? BREATH : -0.3) * dt)); if (d > NEAR + 1.6) { off(); return false; }
    on = true; ht = hb ? ht + dt : 0; R.hud.progress(hb ? 1 : Math.max(0.04, 1 - s), hb ? (ht < 2.2 ? 'HOLDING YOUR BREATH' : '') : 'HOLD FIRE — HOLD YOUR BREATH'); return false; } });
}
queueMicrotask(() => { LEAF['c01.breath'] = { keep: true, host: false, fn(D) { if (!D.host) breathBar(D); } }; });
// it has somebody: the script lets go of the machine and its own mind takes the stalk that is already in the room
export function seize(D, R) {
  const A = D.actors.bellman, T = tri(D, 'bellman'); if (!T) return; const h = (D.flags.c01_who && R.coop && R.coop.list[0]) || R.player, C = A && A.ctl;
  const stalk = T.probe.mode !== 'idle' && h.indoor; if (C) { C.low = false; C.release(true); A.ctl = null; A.taken = true; }
  const P = T.probe; P.t = 0; P.cd = 0; P.blind = 0; T.grab.cd = 0; T.hymnT = 40; T.target = h; T.lastKnown.copy(h.pos); T.suspicion = 1; T.lostT = 0; if (T.state !== 'hunt') T.setState('hunt');
  if (stalk) { P.mode = 'sweep'; P.ind = h.indoor; P.out = false; P.t = 14; P.wpT = 0; P.sus = 1; P.look = h; T.probeT.solid = true; } else { P.mode = 'idle'; T.probeT.setGoal(null); }
}

// ---- the cut: glass on the way out of the kitchen window (a light bleed on one arm; the wound figure shows amber)
export function cut(R) { const p = R.player; if (p.dead || p.downed) return; p.wd.hit.arm = Math.min(100, p.wd.hit.arm + 11); p.wd.last = 'arm'; p.wd.pain = Math.min(100, p.wd.pain + 8); p.hp = Math.max(12, p.hp - 9); p.bleed = Math.max(p.bleed, 1); p.hurtT = 1; R.audio.play('glass_break', { pos: p.pos, max: 40, vol: 0.5 }); R.audio.play('hurt_thud', { vol: 0.8 }); if (p.h.flinch) p.h.flinch(); R.gfx.addShake(0.3); R.hud.dirty = true; }
