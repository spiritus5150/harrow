// c00's own rules, host side: the ray that is drawn round the ring at the pit (nothing to see or hear: it is judged
// by where it IS, as the people go up along it), and the searchlight that walks a room or a road. One ticker a raid, on
// the director's own background list (so it stops with the raid); the script starts and stops things with `call`.
import { LEAF } from '../../director/index.js';
import { tell, TELL } from './tell.js';
const PIT = [14, 34], DEG = Math.PI / 180;
// No. 9's steps are the level's way out: a runner who stood there waiting for the other was offered EXTRACT and could leave before the cellar. Tonight the story is the only way out, on every device.
queueMicrotask(() => { LEAF['c00.shut'] = { keep: true, host: false, fn: (D) => { for (const e of D.raid.world.extracts) e.r = -9; } }; });
export const fx = (D) => { let s = D.c00; if (!s) { s = D.c00 = { pass: null, light: null, plant: null, hit: '', ex: 0, n: 0, warnT: 0, eye: null }; D.bg.push({ age: 0, max: 1e9, done(dt) { tick(D, s, dt); return D.dead; } }); } return s; };
// everyone with a body in this raid: [pos, crouched, speed, cine, who]
function each(D, fn) { const R = D.raid, p = R.player; if (!p.dead) fn(p.pos, !!p.crouch, p.speedNow || 0, !!p.cine, p); const c = D.coop; if (c) for (const o of c.list) if (o.net && !o.dead) fn(o.pos, !!o.crouch, (o.h && o.h.speed) || 0, false, o); }
const bearing = (x, z) => { let a = Math.atan2(x - PIT[0], z - PIT[1]) / DEG; if (a < 0) a += 360; return a; };

function tick(D, s, dt) {
  const R = D.raid; if (R.over || D.pauseSim) return;
  // ---- a pass of the ray: the bearing it has reached, seen from the pit. Whoever it crosses is judged there and then.
  const P = s.pass; if (P) { P.t += dt; const u = (P.t - P.delay) / P.dur, at = P.a0 + (P.a1 - P.a0) * Math.max(0, Math.min(1, u)); let k = 0;
    if (u >= 0) each(D, (pos, crouch, sp, cine) => { const i = k++; if (P.seen[i]) return; const b = bearing(pos.x, pos.z); if ((P.a1 > P.a0 ? b > at : b < at) && u < 1) return; P.seen[i] = 1; if (cine || pos.z < -57 || Math.hypot(pos.x - PIT[0], pos.z - PIT[1]) > 175) return; /* (the houses of the close are in its way) */
      const low = pos.y < -0.35; if (P.mode === 'ring' ? !crouch && !low : !(crouch && low)) { s.hit = P.mode; s.n++; } });
    if (u >= 1) s.pass = null; }
  // ---- a planted foot: a machine's gait takes a leg back to its resting place the moment it is down, and a foot set in a garden twelve metres
  // from the hull was gone in half a second. While it is planted, that leg's resting place is wherever the foot stands, so the hull goes over it
  const F = s.plant; if (F) { const T = D.tripod(F.id); F.t -= dt; if (F.leg && (F.t <= 0 || !T || F.T !== T)) { F.leg.rest.copy(F.rest); s.plant = null; } else if (F.t <= 0 || !T) s.plant = null;
    else { if (!F.leg) for (const L of T.legs) { const q = L.stepT >= 0 ? L.to : L.foot; if (Math.hypot(q.x - F.x, q.z - F.z) < 1) { F.leg = L; F.T = T; F.rest = L.rest.clone(); } }
      if (F.leg) { const c = Math.cos(T.yaw), n = Math.sin(T.yaw), dx = F.x - T.pos.x - T.vel.x * 1.1, dz = F.z - T.pos.z - T.vel.z * 1.1; F.leg.rest.set(dx * c - dz * n, F.rest.y, dx * n + dz * c); } } }
  // ---- the searchlight: its eye is a mark the machine looks at; the mark is walked from a to b
  const G = s.light; if (G && s.eye) { G.t += dt; const u = Math.min(1, G.t / G.dur), e = u * u * (3 - 2 * u); s.eye.set(G.a[0] + (G.b[0] - G.a[0]) * e, G.a[1] + (G.b[1] - G.a[1]) * e, G.a[2] + (G.b[2] - G.a[2]) * e); let lit = false, worst = 0, who = null;
    // what is judged is where the light IS: the machine's eye follows the mark half a second behind it (`E`: the point it is really looking at).
    // In a room it is a BEAM as well as a pool: from the lamp, in through the window, to the wall it is crossing. Its last ten metres are
    // judged: a body standing in them is in it; one below the sill is under it. (mode 'look': a light that is only seen)
    const T = G.src ? D.tripod(G.src) : null, E = (T && T.lookPt) || s.eye, L = G.mode === 'room' && T ? T.eyeWorld : null;
    if (G.mode !== 'look') each(D, (pos, crouch, sp, cine, h) => { if (cine) return; let on = Math.hypot(pos.x - E.x, pos.z - E.z) <= G.r && Math.abs(pos.y - E.y) <= 2.4;
      if (!on && L) { const dx = E.x - L.x, dy = E.y - L.y, dz = E.z - L.z, len = Math.hypot(dx, dy, dz) || 1, py = pos.y + (crouch ? 0.55 : 1.25); let q = ((pos.x - L.x) * dx + (py - L.y) * dy + (pos.z - L.z) * dz) / (len * len); q = Math.max(Math.max(0, 1 - 10 / len), Math.min(1, q));
        on = Math.hypot(L.x + dx * q - pos.x, L.y + dy * q - py, L.z + dz * q - pos.z) < (crouch ? 0.75 : 1.15); }
      if (!on) return; lit = true; const k = G.mode === 'room' ? (!crouch ? 1 / 1.5 : sp > 0.35 ? 1 / 3 : 0) : sp > 0.45 ? 1 / 0.9 : 0; if (k > worst) { worst = k; who = h; } });
    s.ex = worst > 0 ? s.ex + worst * dt : Math.max(0, s.ex - dt * (lit ? 0.4 : 1.2)); s.lit = lit;
    if (worst > 0 && (s.warnT -= dt) <= 0) { s.warnT = 1.2; tell(D, who, TELL[G.mode === 'room' ? 'THE LIGHT IS ON YOU. GET DOWN. KEEP STILL.' : 'THE LIGHT IS ON YOU. STAND STILL.']); }
    if (s.ex >= 1) { s.hit = G.mode; s.ex = 0; s.n++; s.light = null; } else if (u >= 1 && !G.hold) s.light = null; }
}
// actions for `call`
export const rayPass = (mode, a0, a1, dur, delay) => ({ a: 'call', fn: (D, R, skip) => { if (!skip) fx(D).pass = { mode, a0, a1, dur, delay: delay || 0, t: 0, seen: [] }; } });
export const rayOff = { a: 'call', fn: (D) => { const s = fx(D); s.pass = null; s.hit = ''; } };
export const light = (mode, a, b, dur, r, hold, src) => ({ a: 'call', fn: (D, R, skip) => { const s = fx(D); s.eye = D.marks.c00_eye || null; if (skip || !s.eye) { if (s.eye) s.eye.set(b[0], b[1], b[2]); s.light = null; return; } s.light = { mode, a, b, dur, r: r || 2.3, hold: !!hold, src: src || 'lamplighter', t: 0 }; } });
// a mark put where the level has a thing tonight (an anchor, plus an offset), so the script follows the level and not a number copied from it
export const markAt = (id, anchor, dx = 0, dz = 0, y) => ({ a: 'call', fn: (D, R) => { const m = D.marks[id], a = R.world.anchor && R.world.anchor(anchor); if (m && a) m.set(a.x + dx, y === undefined ? m.y : y, a.z + dz); } });
export const lightOff = { a: 'call', fn: (D) => { const s = fx(D); s.light = null; s.ex = 0; s.hit = ''; } };
// keep the foot that is about to come down at (x, z) standing there for t seconds (t 0: let it go now)
export const plant = (id, at, t) => ({ a: 'call', fn: (D, R, skip) => { const s = fx(D); if (!t && s.plant) s.plant.t = 0; else if (t && !skip) s.plant = { id, x: at[0], z: at[2], t, leg: null, T: null, rest: null }; } });
// stop a beat's thread where it stands (the set piece is being started again from its top)
export const kill = (...ids) => ({ a: 'call', fn: (D) => { for (const id of ids) { const b = D.byId[id]; if (b && b.th) b.th.kill(); } } });
export const hit = (mode) => (D) => !!D.c00 && D.c00.hit === mode;
