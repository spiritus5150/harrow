// c10 — WHAT FOLLOWS YOU (Act III, Day 73). Bible: BIBLE.md lines 1046–1114. Entered straight from c09 (the Magpie drain);
// the shelter afterwards is the Culvert, and the hub scene `the_map` (must: no LATER) plays there and gates c11.
// Level `marlow_burning` (Marlow Heights, every ringed house alight). THE TOWN IS FIXED BUT THE BURROW IS NOT: which corner
// the Marlow steps (and so the east stair, 0–150 m east of them) stand at is dealt by the raid's seed. Nothing here is a
// coordinate: `plan` reads the level's anchors as the raid begins and lays the night out from them (where you come up, the
// two cars, the way up, the drain), as host-side marks that are then sent to every device as `c10_*` marks.
// Who walks: the Lamplighter over the main steps, working (scripted: the Pall poured down `burrow_street`); a Censer on
// the church hill (its canisters are the script's, one every 16 s on the middle of the column once the Burrow is out); the
// Bellman at the bottom of the hill, taking whoever runs out of the fire; 2 Lanterns; 1 Listener.
// The escort: the column follows the host's own trail at the pace the boat list left it (children gone: 70 %; the strong
// gone: 60 %). A canister is heard 3 s before it bursts where the middle of the column WAS: a column that keeps walking
// is out from under it, one that stops, doubles back or is led into a wall of smoke loses its tail. Forty seconds after
// the last alarm the Lamplighter's ray starts on the rear in the same way. Fewer than the minimum alive: the night fails.
// WIRE = whoever was carried out in c09. Start kit: what Dace lends, or (no truce) the knife and one mask.
// Flags read: saved, vargas (+3 on the stair, Pell at the gate), boats (numbers, pace, scatter, minimum), truce.
// Flags set: arrived (who reached the high ground; the board becomes arrived + 2, the shell does that sum), rations (the
// Battery's stores: the bible gives no figure; 8 days, as the stub had it).
// Checkpoints: 1 the chain is off; 2 the alarms are rung (the escort); 3 the high ground.
// Pages: P14b (Ines's note; only if the Vargas were refused), P36 (dropped with the chalk), P38 (the east stair).
import { MISSION_META } from '../hub.js';
import { NUMBERS } from '../lore.js';
import { smoke, smoky, clearWay } from './c10_fx.js';

const N = NUMBERS.c10, PACE = 4.6, HOLD = 40, CAN = 16, FLY = 3, _w = { x: 0, z: 0 };
const IDS = ['start', 'cam', 'camb', 'camb2', 'camc', 'well', 'cross', 'bell0', 'can0', 'steps', 'lamp', 'gate', 'in', 'line', 'camg', 'mouth', 'eback', 'out', 'top', 'view', 'view2', 'deep', 'deep2', 'lip', 'back', 'ramp', 'far', 'goal', 'drain', 'censer', 'bell', 'folk', 'car', 'coat', 'coat2', 'p14', 'odile', 'pell'];
const S10 = (D) => D.c10 || (D.c10 = { on: false, phase: '', aT: 0, alarms: 0, hold: 0, len: 170, half: false, arrT: 0, min: 18, fail: false, alive: 0, hT: 0, px: 0, pz: 0, hx: undefined, hz: 0, quiet: 0, deck: false, near: false, held: false, was: null, nag: 0, sT: 0, halfQ: 0, thin: 0 });
const boatsOf = (D) => { const b = D.flag('boats'); return N.stair[b] ? b : 'sick'; };
const hyp = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const put = (D, R, id, x, z, y = 0) => { const H = R.world.half - 9; D.marks['h_' + id] = R.player.pos.clone().set(Math.max(-H, Math.min(H, x)), y, Math.max(-H, Math.min(H, z))); return D.marks['h_' + id]; };
// ---- the night laid out from wherever the level stood the Burrow (host; the `mark` actions after it send the result to guests)
function plan(D, R) {
  const W = R.world, A = (id) => W.anchor(id), gate = A('east_gate'), st = A('east_stair'), steps = A('burrow_steps'), nodes = W.nodes, S = S10(D); if (!gate || !st || !steps) return;
  let ox = st.x - gate.x, oz = st.z - gate.z; const ol = Math.hypot(ox, oz) || 1; ox /= ol; oz /= ol; /* (out of the stairhead: the gate stands between the stair's well and the anchor) */
  put(D, R, 'gate', gate.x, gate.z); put(D, R, 'in', gate.x - ox * 4.2, gate.z - oz * 4.2); put(D, R, 'line', gate.x - ox * 2.3, gate.z - oz * 2.3); put(D, R, 'camg', gate.x + ox * 3.1 + oz * 0.9, gate.z + oz * 3.1 - ox * 0.9, 1.5); put(D, R, 'mouth', steps.x, steps.z + 2.4, -0.4); put(D, R, 'eback', gate.x - ox * 8.2, gate.z - oz * 8.2); const out = put(D, R, 'out', gate.x + ox * 4.5, gate.z + oz * 4.5); put(D, R, 'odile', gate.x - ox * 1.3 + oz * 0.7, gate.z - oz * 1.3 - ox * 0.7); put(D, R, 'pell', gate.x - ox * 1.2 - oz * 0.8, gate.z - oz * 1.2 + ox * 0.8);
  put(D, R, 'steps', steps.x, steps.z, 1); const sn = A('burrow_street') || steps; let lx = sn.x - steps.x, lz = sn.z - steps.z; const ll = Math.hypot(lx, lz) || 1; put(D, R, 'lamp', steps.x + lx / ll * 9, steps.z + lz / ll * 9);
  // the high ground: a crossroads about 170 m from the gate and as far from the steps as the town allows (the car park's roof, if the level ever builds one)
  const cp = A('carpark_roof'); let top = cp, bs = -1e9; if (!top) for (const n of nodes) { const dg = hyp(n, gate), ds = hyp(n, steps), s = -Math.abs(dg - 170) + Math.min(ds, 200) * 0.5 - (Math.abs(n.x) > W.half - 20 || Math.abs(n.z) > W.half - 20 ? 40 : 0); if (s > bs) { bs = s; top = n; } }
  put(D, R, 'top', top.x, top.z, cp ? cp.y || 0 : 0); S.len = hyp(top, gate); let ux = top.x - steps.x, uz = top.z - steps.z; const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul; put(D, R, 'back', top.x + ux * 11 - uz * 2, top.z + uz * 11 + ux * 2, (cp ? cp.y || 0 : 0) + 3.1); /* (the first of the places to see it from: behind the people on the high ground) */
  // the car park: the foot of the way up (where the marker leads first), the foot of the far ramp; the drain is a crossroads about 80 m on from that, the one furthest from the steps
  const rp = (cp && A('carpark_ramp')) || top, fr = (cp && A('carpark_far')) || top; S.deck = !!cp; put(D, R, 'ramp', rp.x, rp.z); put(D, R, 'far', fr.x, fr.z); put(D, R, 'goal', rp.x, rp.z);
  { let b = null, bv = -1e9; for (const n of nodes) { const d = hyp(n, fr); if (d < 50 || d > 110 || n === top) continue; const v = hyp(n, steps) - Math.abs(d - 80) - (Math.abs(n.x) > W.half - 20 || Math.abs(n.z) > W.half - 20 ? 60 : 0) - Math.max(0, 80 - hyp(n, gate)); if (v > bv) { bv = v; b = n; } } if (b) put(D, R, 'drain', b.x + 2.5, b.z + 2.5); else put(D, R, 'drain', fr.x + ux * 80, fr.z + uz * 80); }
  // where you come up: a crossroads about 150 m from the steps, with the stair a good walk beyond
  { let b = nodes[0], s0 = -1e9; for (const n of nodes) { const s = -Math.abs(hyp(n, steps) - 150) - Math.max(0, 150 - hyp(n, gate)) * 0.4 - Math.max(0, 120 - hyp(n, top)) * 0.3; if (s > s0) { s0 = s; b = n; } } const f = W.nearestFree(b.x + 2.5, b.z + 2.5) || [b.x, b.z]; put(D, R, 'start', f[0], f[1]); const lp = D.marks.h_lamp, dx = lp.x - f[0], dz = lp.z - f[1], dl = Math.hypot(dx, dz) || 1, ax = dx / dl, az = dz / dl;
    // the three looks down the hill: along the street at the machine with the steps at its feet; low at the head of the stair; and back by the runner, at the crossroads half way, where the Bellman is
    const sub = (W.sites.subway_entrance || [])[0], sx = (sub ? sub.x : steps.x) - steps.x, sz = (sub ? sub.z : steps.z + 3) - steps.z, sl = Math.hypot(sx, sz) || 1, ex = sx / sl, ez = sz / sl; put(D, R, 'well', steps.x + ex * 7, steps.z + ez * 7); put(D, R, 'can0', lp.x - ax * 4, lp.z - az * 4);
    put(D, R, 'cam', lp.x - ax * 50 - az * 2, lp.z - az * 50 + ax * 2, 9); { const sg = (lp.x - steps.x) * ez - (lp.z - steps.z) * ex > 0 ? -1 : 1; put(D, R, 'camb', steps.x + ex * 8 + ez * 10.5 * sg, steps.z + ez * 8 - ex * 10.5 * sg, 5); put(D, R, 'camb2', steps.x + ex * 5 + ez * 6.6 * sg, steps.z + ez * 5 - ex * 6.6 * sg, 4.1);
      // and from the high ground, the last of home: over the roofs on that same side, down to where the mouth of the stair, the lamp and the river of smoke between them are one picture; then from the foot of the steps, inside, as it comes down them
      put(D, R, 'view', steps.x - ex * 19 + ez * 27 * sg, steps.z - ez * 19 - ex * 27 * sg, 19); put(D, R, 'view2', steps.x + ex * 2.4 + ez * 10.8 * sg, steps.z + ez * 2.4 - ex * 10.8 * sg, 8); put(D, R, 'deep', steps.x + ex * 6.9 + ez * 0.9 * sg, steps.z + ez * 6.9 - ex * 0.9 * sg, -1.2); put(D, R, 'deep2', steps.x + ex * 7.9 + ez * 0.9 * sg, steps.z + ez * 7.9 - ex * 0.9 * sg, -1.75); put(D, R, 'lip', steps.x - ex * 1.6 - ez * 1.1 * sg, steps.z - ez * 1.6 + ex * 1.1 * sg, 3.1); } /* (from over the well, on the far side from the machine: it is seen bowed to the stairhead with the open stair below it; then in, until there is only the stair) */    let xr = nodes[0], xs = 1e9; for (const n of nodes) { const d = Math.hypot(n.x - f[0] - ax * 62, n.z - f[1] - az * 62); if (d < xs) { xs = d; xr = n; } } put(D, R, 'cross', xr.x, xr.z); put(D, R, 'bell0', xr.x + ax * 7, xr.z + az * 7); put(D, R, 'camc', xr.x - ax * 17 - az * 3, xr.z - az * 17 + ax * 3, 1.9); put(D, R, 'folk', xr.x + az * 20, xr.z - ax * 20); put(D, R, 'p14', f[0] + (gate.x - f[0]) * 0.3, f[1] + (gate.z - f[1]) * 0.3); }
  { const s0 = D.marks.h_start; let b = nodes[0], bv = -1; for (const n of nodes) { const v = Math.min(hyp(n, gate), hyp(n, top) * 0.8, hyp(n, s0) * 0.7, hyp(n, steps) * 1.2); if (v > bv) { bv = v; b = n; } } put(D, R, 'bell', b.x + 6, b.z + 6); } /* (the Bellman: the bottom of the hill, well clear of the stair, the way up and the drain mouth) */
  { let ch = null, cd = 1e9; for (const id of ['church', 'church_2', 'church_3']) { const c = A(id); if (c) { const d = Math.abs(hyp(c, gate) - 110); if (d < cd) { cd = d; ch = c; } } } if (ch) put(D, R, 'censer', ch.x, ch.z); else put(D, R, 'censer', gate.x - uz * 100, gate.z + ux * 100); }
  { const c = A('east_corner') || { x: gate.x + oz * 13, z: gate.z - ox * 13 }; put(D, R, 'coat', c.x, c.z); const dx = c.x - gate.x, dz = c.z - gate.z, dl = Math.hypot(dx, dz) || 1; put(D, R, 'coat2', c.x + dx / dl * 70, c.z + dz / dl * 70); }
  // Church Street: the two alarmed cars nearest "60 m and 90 m downhill, away from the stair" (downhill = back towards the steps)
  { const cars = R.x.spots.filter((s) => s.alarm && !s.used).map((s) => ({ s, d: hyp(s, out), v: (s.x - out.x) * ux + (s.z - out.z) * uz })).sort((a, b) => (Math.abs(a.d - 60) + Math.max(0, a.v) * 0.8) - (Math.abs(b.d - 60) + Math.max(0, b.v) * 0.8)); S.cars = []; if (cars[0]) { S.cars.push(cars[0].s); const two = cars.slice(1).filter((c) => hyp(c.s, cars[0].s) > 14).sort((a, b) => (Math.abs(a.d - 90) + Math.max(0, a.v) * 0.8) - (Math.abs(b.d - 90) + Math.max(0, b.v) * 0.8))[0]; if (two) S.cars.push(two.s); }
    S.need = Math.min(2, S.cars.length); const c = S.cars[0] || out; put(D, R, 'car', c.x, c.z); }
  S.min = N.escortMin[boatsOf(D)] || 18; D.setFlag('c10_min', S.min);
}
const marks = IDS.map((id) => ({ a: 'mark', id: 'c10_' + id, at: 'h_' + id }));
// ---- the host's head: which alarms are ringing, how the column is doing, when it has arrived
function tick(D, R, dt) {
  const S = S10(D), p = R.player; if (R.over || p.dead || D.cs) return;
  if ((S.aT -= dt) <= 0) { S.aT = 0.3; let n = 0; for (const s of R.x.spots) if (s.alarm && s.used) { n++; if (!s.c10) { s.c10 = true; S.hold = Math.max(S.hold, R.time + 6 + HOLD); put(D, R, 'noise', s.x, s.z); const nx = (S.cars || []).find((c) => !c.used) || R.x.spots.filter((c) => c.alarm && !c.used).sort((a, b) => hyp(a, p.pos) - hyp(b, p.pos))[0]; if (nx) put(D, R, 'car', nx.x, nx.z); D.emit('event', 'c10_alarm'); } }
    n = Math.min(2, n + (2 - (S.need ?? 2))); if (n > S.alarms) { S.alarms = n; D.setFlag('c10_alarms', n); } }
  const C = D.crowds.burrow, top = D.marks.c10_top; if (S.phase !== 'go' || !C || !top) return;
  const c = C.count(); S.alive = c.alive; if (c.alive < S.min) { S.fail = true; return; }
  // told before it is lost, twice: how many are left, and how few is too few
  { const k = c.alive <= S.min + 2 ? 2 : c.alive <= S.min + 5 ? 1 : 0; if (k > S.thin && c.alive < c.total) { S.thin = k; D.setFlag('c10_left', c.alive); D.emit('event', 'c10_thin'); } }
  // they do not walk into the smoke behind a leader who does: the column stops at the edge of it, says so, and comes on when there is a way round (it used to follow to the last of them, and the night was over in four seconds with nothing said).
  if ((S.sT -= dt) <= 0) { S.sT = 0.2; const q = p.pos, k = q.y < 1 && smoky(R, q.x, q.z, 1.2); if (!S.held) { if (k) { S.held = true; S.nag = R.time + 8; if (k !== S.was) S.quiet = Math.max(S.quiet, R.time + 44); S.was = k; D.emit('event', 'c10_halt'); } } /* (one grace for each cloud: nothing new falls on people who are standing still for as long as it lies there, and it ends when they walk on. With sixteen seconds of it whoever walked straight through and never went back for them lost the night) */
    else { let go = !k; for (let i = 0; i < C.n && go; i++) if (C.alive(i)) { _w.x = C.curX[i]; _w.z = C.curZ[i]; if (!smoky(R, _w.x, _w.z) && !clearWay(R, q, _w)) go = false; } /* (every one of them has a clear walk to the leader: they come in a straight line, not by the leader's road) */ if (go) { S.held = false; S.quiet = Math.max(S.halfQ, Math.min(S.quiet, R.time + 6)); D.emit('event', 'c10_on'); } else if (R.time > S.nag) { S.nag = R.time + 8; D.emit('event', 'c10_halt'); } } }
  const dT = hyp(p.pos, top); if ((S.hT -= dt) <= 0) { S.hT = 0.5; const dx = p.pos.x - S.px, dz = p.pos.z - S.pz, l = Math.hypot(dx, dz); if (l > 0.6) { S.hx = dx / l; S.hz = dz / l; } else if (S.hx === undefined) { S.hx = (top.x - p.pos.x) / (dT || 1); S.hz = (top.z - p.pos.z) / (dT || 1); } S.px = p.pos.x; S.pz = p.pos.z; }
  if (!S.half && dT < S.len * 0.52) { S.half = true; S.halfQ = R.time + 22; S.quiet = Math.max(S.quiet, S.halfQ); const k = 24 / (dT || 1); put(D, R, 'can2', p.pos.x + (top.x - p.pos.x) * k, p.pos.z + (top.z - p.pos.z) * k); D.emit('event', 'c10_half'); }
  if (S.deck && !S.near && (hyp(p.pos, D.marks.h_ramp) < 12 || p.pos.y > 1)) { S.near = true; put(D, R, 'goal', top.x, top.z, top.y); D.emit('event', 'c10_goal'); } /* (the marker: the foot of the ramp, then the roof) */
  if (dT < 12 && (!S.deck || p.pos.y > 2.4)) { S.arrT += dt; const n = C.near(top.x, top.z, 30); if (n >= c.alive || S.arrT > (S.half && R.time < S.quiet + 50 ? 40 : 14)) { /* (the count waits fourteen seconds for the tail, forty if they scattered and are still coming in; who is down the hill after that was left there) */ S.phase = 'top'; for (const k of R.x.clouds) if (k.pall && hyp(k, top) < 50) k.t = Math.min(k.t, 0.9); /* (who reached the top has reached it: no smoke already in the air takes them after the count) */ D.setFlag('arrived', n, true); D.setFlag('c10_souls', n + N.plus); if (n < S.min) S.fail = true; else D.setFlag('c10_up', true); } } else S.arrT = 0;
}
const brain = (D, R) => { const S = S10(D); if (S.on) return; S.on = true; D.bg.push({ age: 0, max: 1e9, done(dt) { tick(D, R, dt); return false; } }); };
// where the next thing lands: on the tail of the column (who falls behind is lost), or twenty metres ahead of whoever leads it (a wall of smoke to be led round)
const aim = (D, R, id, ahead) => { const C = D.crowds.burrow, S = S10(D), p = R.player.pos; if (!C) return; if (ahead) { put(D, R, id, p.x + S.hx * 20, p.z + S.hz * 20); return; } let x = 0, z = 0, n = 0; for (const i of C.rear(4)) { x += C.curX[i]; z += C.curZ[i]; n++; } if (!n) return; x /= n; z /= n; const dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz) || 1, k = id === 'can' ? 2 : 0; put(D, R, id, x + dx / l * k, z + dz / l * k); }; /* (a canister falls at the heels of the last of them: a column that has stopped loses its tail to it, not its whole length) */
// one canister from the Censer: seen in the air for three seconds, then a cloud that takes whoever of the column is in it (none once the leader is up on the deck: that is the point of the roof)
const canOk = (D, R) => going(D) && !(S10(D).deck && R.player.pos.y > 2);
const can = (ahead) => [{ a: 'until', until: (D, R) => R.time > S10(D).quiet || !going(D), max: 60 }, { a: 'if', if: going, then: [{ a: 'if', if: canOk, then: [
  { a: 'call', fn: (D, R) => aim(D, R, 'can', ahead) }, { a: 'mark', id: 'c10_can', at: 'h_can' }, { a: 'warn', text: ahead ? 'CANISTER — AHEAD OF YOU. LEAD THEM ROUND IT' : 'CANISTER — KEEP THEM WALKING', t: 2.6 },
  { a: 'canister', from: 'censer', at: 'c10_can', fly: FLY, r: ahead ? 8 : 7, life: ahead ? 24 : 18, crowd: true }, CAN,
], else: [2] }], else: [{ a: 'stop' }] }];
const note = (at, label) => ({ a: 'call', fn: (D, R) => { const v = D.marks[at]; if (!v) return; const c = R.dropLoot(v.x, v.z, 'body', [{ id: 'note', n: 1 }], label, { mark: true }); if (c) c.markLabel = label; } }); /* DIRREQ: the `loot` action passes its arguments to dropLoot in the wrong order */
const going = (D) => S10(D).phase === 'go' && !S10(D).fail, free = (D) => !S10(D).held;

// ---- words. WIRE is whoever came out of the Pens: the same line written for each voice (static, and the same on host and guest)
const wire = (text, t) => [{ a: 'say', who: 'halloran', text, t, wait: true, if: { flag: 'saved', eq: 'halloran' } }, { a: 'say', who: 'wren', text, t, wait: true, if: { not: { flag: 'saved', eq: 'halloran' } } }];
const IS = { children: { flag: 'boats', eq: 'children' }, strong: { flag: 'boats', eq: 'strong' }, sick: { not: { any: [{ flag: 'boats', eq: 'children' }, { flag: 'boats', eq: 'strong' }] } } };
const BOATS = ['children', 'sick', 'strong'], VAR = { flag: 'vargas', eq: true };
// who is on the stair: one crowd, six ways of counting it (bible 1097–1102)
const burrow = (at, y = 4) => /* (y 4 with `floor`: each stands on the highest floor under four metres, which is the street, the ramp as they climb it, and the deck) */BOATS.flatMap((b) => [true, false].map((v) => ({ a: 'crowd', id: 'burrow', n: N.stair[b] + (v ? N.vargas : 0), at, y, ...(at === 'c10_line' ? { form: 'rows', cols: 4, gap: 0.76, yaw: 180 } : { r: 2.6 }), /* (four abreast down the whole stair, faces to the bars: the level always stands it with its mouth to −z) */ any: true, seed: 73, avoid: false, push: false, floor: true, if: { all: [IS[b], v ? VAR : { not: VAR }] } })));
const follow = (sel) => BOATS.map((b) => ({ a: 'crowd.follow', id: 'burrow', who: 'host', speed: PACE * N.pace[b], gap: 1.1, ...(sel ? { sel } : {}), if: IS[b] }));
const SCATTER = { any: BOATS.filter((b) => N.scatter[b]).map((b) => IS[b]) };
const AIR = { fog: 0x4a2f24, top: 0x1e110d, hor: 0x74402a, hemi: 0x8a4c2e, dens: 0.6 }; // (the ember sky, a shade darker and thinner: the machine over the steps has to be seen from the drain mouth, 150 m off. All four colours, always: a mood without one turns it white)
// the town as this night needs it, whatever the checkpoint
const scene = [
  { a: 'call', fn: plan }, ...marks, { a: 'call', fn: brain }, { a: 'budget', machines: 3 }, { a: 'flag.set', flag: 'rations', value: 8, save: true },
  { a: 'kit.set', weapons: [], bag: [['mask', 1]], knife: true, if: { not: 'truce' } },
  { a: 'tripod', id: 'lamplighter', nemesis: 'lamplighter', at: 'c10_lamp', yaw: 0 }, { a: 'tripod.face', id: 'lamplighter', at: 'c10_steps' }, { a: 'tripod.pose', id: 'lamplighter', pose: 'hood' }, { a: 'tripod.eye', id: 'lamplighter', at: 'c10_steps' },
  { a: 'tripod', id: 'bellman', nemesis: 'bellman', at: 'c10_bell', yaw: 0, lod: 'auto' },
  { a: 'alien', id: 'censer', kind: 'censer', at: 'c10_censer' },
  smoke('main', { kind: 'pour', at: 'c10_steps', from: 'c10_lamp', down: 'c10_well', by: 'lamplighter' }), { a: 'world', mood: AIR }, { a: 'sound.drone', level: 0.3 },
  { a: 'npc', id: 'n_odile', name: 'ODILE', at: 'c10_odile', tint: [0.66, 0.52, 0.34], carry: 'box' }, { a: 'npc.face', id: 'n_odile', at: 'c10_out', snap: true },
  { a: 'npc', id: 'n_pell', name: 'PELL', at: 'c10_pell', tint: [0.8, 0.7, 0.4], if: VAR }, { a: 'npc.face', id: 'n_pell', at: 'c10_out', snap: true, if: VAR },
];

export default {
  id: 'c10', chapter: 3, name: 'What Follows You', level: 'marlow_burning', seed: 2, time: 0, def: { env: 'ember', tripods: 0, drones: 2 }, gleaners: 0, aliens: { listener: 1 }, ...MISSION_META.c10, // (seed 2 deals the Marlow steps to the north-west: the east stair is 163 m from them and the car park 206 m of road from the stair)
  noTomas: true, quiet: true, noTips: true, // (none of the game's own banners, lessons or long-wave over this night)
  kit: { w: ['pistol'], bag: [['a9', 16], ['mask', 2]], knife: 2 }, // "Rent. I'm writing it down." (without truce the script swaps it for the knife and one mask)
  brief: 'Day 73.\n\nThe drain comes up on the Heights. You can see the Marlow steps from here.\n\nThere is smoke going down them.',
  steps: [
    { type: 'script', flag: 'c10_stair', at: 'c10_out', label: 'The east stair', text: 'Reach the east stair' },
    { type: 'script', flag: 'c10_chain', at: 'c10_gate', label: 'The chain', text: 'Break the chain on the east gate' },
    { type: 'script', flag: 'c10_alarms', n: 2, at: 'c10_car', label: 'Car alarm', text: 'Pull it off them: set off two car alarms, Church Street' },
    { type: 'script', flag: 'c10_up', at: 'c10_goal', label: 'The car park', text: 'GO UP. Take them UP: the car park roof' },
    { type: 'script', flag: 'c10_drain', at: 'c10_drain', label: 'The drain', text: 'Go down the far ramp to the drain, last, with Odile' },
  ],
  radio: {
    start: [], step: [], // (`quiet` keeps the start queue back, and it would talk over the opening: the script says both lines as the camera is handed back)
  },
  reward: { w_rifle: 1, a308: 20, medkit: 2, mask: 4 }, // from the Battery's stores
  outro: [['odile', 'It got bad a week after the boats. Then the white coats found the hatches. All of them. In one night.']],
  script: [
    // ---- from the drain mouth: the Marlow steps, the Lamplighter over them like a man at a drain
    { id: 'open', on: 'start', if: { flag: 'cp', lt: 1 }, retry: false, do: [
      { a: 'fade', to: 'black', t: 0 }, ...scene, ...burrow('c10_line'), { a: 'crowd.stand', id: 'burrow', face: 'c10_out' },
      { a: 'npc', id: 'coat', at: 'c10_coat', tint: 'pale' }, { ...note('h_p14', 'On the staff-room door'), if: { not: VAR } },
      { a: 'tripod.place', id: 'bellman', at: 'c10_bell0' }, { a: 'tripod.face', id: 'bellman', at: 'c10_folk' },
      { a: 'player.place', at: 'c10_start' }, { a: 'player.face', at: 'c10_cross', cam: true },
      { a: 'cutscene', id: 'steps', max: 36, handback: 'blend', do: [
        // (the brief: c09 comes straight here with no shelter between, so nobody has read it; it is said on black, over the sound of the thing working)
        { a: 'card', title: 'Day 73.', sub: 'The drain comes up on the Heights. You can see the Marlow steps from here.', t: 4.6, wait: true }, { a: 'card', title: '', sub: 'There is smoke going down them.', t: 2.6, wait: true },
        // 1: down the street. The machine stands over the steps like a man at a drain
        { a: 'cam.cut', pos: 'c10_cam', look: { of: 'c10_lamp', up: 7 }, fov: 46 }, { a: 'fade', to: 'clear', t: 1.8 }, { a: 'cam.shake', hand: 1 }, { a: 'cam.move', look: { of: 'c10_lamp', up: 5 }, fov: 34, t: 8, ease: 'io' }, 3.4, { a: 'tripod.horn', id: 'lamplighter', phrase: 'long' }, 3.4,
        // 2: the head of the stair. It goes down into the dark, steadily; and another comes over from the church hill
        { a: 'cam.cut', pos: 'c10_camb', look: { of: 'c10_steps', up: 0.8 }, fov: 58 }, { a: 'canister', from: 'censer', at: 'c10_can0', fly: 2.6, r: 6, life: 8 }, 2.6, { a: 'cam.shake', kick: 0.3 }, { a: 'cam.move', pos: 'c10_camb2', look: { of: 'c10_mouth' }, fov: 58, t: 5.5, ease: 'io', wait: true }, 1.6,
        // 3: beside the runner. Whoever runs out of the fire runs to the bell
        { a: 'crowd', id: 'folk', n: 16, at: 'c10_folk', r: 5, seed: 5 }, { a: 'crowd.run', id: 'folk', to: 'c10_cross', w: 7, speed: 4.6, then: 'cower' },
        { a: 'cam.cut', pos: 'c10_camc', look: { of: 'c10_cross', up: 4 }, fov: 62 }, { a: 'cam.move', look: { of: 'c10_cross', up: 8 }, fov: 62, t: 7, ease: 'io' }, 2.6, { a: 'tripod.horn', id: 'bellman', phrase: 'horn' }, { a: 'tripod.lift', id: 'bellman', crowd: 'folk', n: 5, every: 1.1, dur: 2.6 }, 6,
      ] },
      { a: 'fade', to: 'clear', t: 0.5 }, ...wire('They\'re fumigating it. The whole line. There are two ways out of that tunnel and they\'re standing on one.', 7), ...wire('The east stair. Odile kept it chained from inside, in case. Go.', 5),
      { a: 'tripod.lift', id: 'bellman', crowd: 'folk', n: 6, every: 3, dur: 2.6, wait: true }, { a: 'crowd.run', id: 'folk', to: 'c10_folk', w: 7, speed: 4.6, then: 'vanish' }, { a: 'tripod.walk', id: 'bellman', to: 'c10_bell', speed: 3 }, // (then its slow round: the bottom of the hill)
    ] },
    // a retry: the chain is already off (1), the alarms rung (2), the high ground reached (3)
    { id: 'again', on: 'start', if: { flag: 'cp', gte: 1 }, retry: false, do: [
      { a: 'fade', to: 'black', t: 0 }, ...scene, { a: 'flag.set', flag: 'c10_stair' }, { a: 'flag.set', flag: 'c10_chain' }, { a: 'prop.call', id: 'east_gate', method: 'setChained', args: [false] }, { a: 'prop.call', id: 'east_gate', method: 'setOpen', args: [1] },
      { a: 'if', if: { flag: 'cp', gte: 2 }, then: [{ a: 'flag.set', flag: 'c10_alarms', value: 2 }, { a: 'call', fn: (D, R) => { const S = S10(D); S.alarms = 2; S.need = 0; S.hold = R.time + 30; } }] },
      { a: 'if', if: { flag: 'cp', gte: 3 }, then: [
        ...burrow('c10_top', 4), { a: 'crowd.stand', id: 'burrow', face: 'c10_steps' },
        { a: 'call', fn: (D) => { const C = D.crowds.burrow, n = Math.max(0, +D.flag('arrived') || 0), out = []; S10(D).phase = 'top'; D.setFlag('c10_souls', n + N.plus); if (C) { for (let i = n; i < C.n; i++) out.push(i); C.kill(out, 'vanish'); } } }, /* (only who arrived stands here. Host's picture: a guest who rejoins at this checkpoint sees the full stair) */
        { a: 'flag.set', flag: 'c10_up' }, { a: 'npc.place', id: 'n_odile', at: { of: 'c10_far', dx: 1.6 } }, { a: 'tripod.cease', id: 'lamplighter' },
        { a: 'segment', at: 'c10_far', title: 'Day 73.', sub: 'The car park', t: 2.4, cp: 3, wait: true }, { a: 'emit', event: 'c10_last' },
      ], else: [...burrow('c10_line'), smoke('east', { kind: 'rise', at: 'c10_eback', down: 'c10_in', k: 0.9 }), { a: 'crowd.stand', id: 'burrow', face: 'c10_out' }, { a: 'segment', at: 'c10_out', title: 'Day 73.', sub: 'The east stair', t: 2.4, wait: true }, { a: 'emit', event: 'c10_open' }] },
    ] },
    // ---- the east stair: chained from the outside, with a new chain
    { id: 'stair', on: { enter: { at: 'c10_out', r: 11 } }, if: { flag: 'cp', lt: 1 }, retry: false, do: [
      { a: 'flag.set', flag: 'c10_stair' }, { a: 'sound.crowdPanic', level: 0.5, at: 'c10_gate' }, { a: 'prop.call', id: 'east_gate', method: 'shake' }, smoke('east', { kind: 'rise', at: 'c10_eback', down: 'c10_in', k: 0.9 }), /* (it has come all the way through the tunnel: it is at their backs) */
      { a: 'npc.walk', id: 'coat', to: 'c10_coat2', run: true }, note('h_coat', 'Dropped with the chalk'), { a: 'usepoint', id: 'chain', at: 'c10_gate', r: 2.6, label: 'Break the chain', time: 8, noise: 30 },
      // the faces at the bars, and what is coming up the stair behind them
      { a: 'cutscene', id: 'bars', max: 10, do: [{ a: 'cam.cut', pos: 'c10_camg', look: { of: 'c10_gate', up: 1.35 }, fov: 50 }, { a: 'cam.shake', hand: 1 }, { a: 'cam.move', look: { of: 'c10_line', up: 1.6 }, fov: 38, t: 5, ease: 'io' }, { a: 'sound.cough', kind: 'chesty', at: 'c10_in', vol: 0.9 }, 1.2, { a: 'prop.call', id: 'east_gate', method: 'shake' }, 1.2, { a: 'sound.cough', kind: 'child', at: 'c10_in', vol: 0.9 }, 1.4, { a: 'prop.call', id: 'east_gate', method: 'shake' }, 1.2] },
      { a: 'say', who: 'pell', text: 'It\'s the runner! I said! I SAID they\'d come back!', t: 4.5, wait: true, if: VAR }, { a: 'say', who: 'child', text: 'There\'s somebody! There\'s somebody at the gate!', t: 4.5, wait: true, if: { not: VAR } },
      { a: 'say', who: 'odile', text: 'You\'re late. …The chain\'s outside. Somebody who knew the way put it on an hour ago.', t: 7, wait: true }, { a: 'despawn', id: 'coat' },
    ] },
    { id: 'work', on: { event: 'usestart:chain' }, once: false, cooldown: 2, do: [{ a: 'prop.call', id: 'east_gate', method: 'shake' }, { a: 'sound.cough', kind: 'chesty', at: 'c10_in', vol: 0.9 }, 2.5, { a: 'sound.cough', kind: 'child', at: 'c10_in', vol: 0.9 }, 2.5, { a: 'prop.call', id: 'east_gate', method: 'shake' }, { a: 'sound.cough', kind: 'stifled', at: 'c10_in', vol: 1 }] },
    { id: 'chain', on: { event: 'use:chain' }, do: [
      { a: 'prop.call', id: 'east_gate', method: 'setChained', args: [false] }, { a: 'prop.call', id: 'east_gate', method: 'setOpen', args: [1] }, { a: 'flag.set', flag: 'c10_stair' }, { a: 'flag.set', flag: 'c10_chain' }, { a: 'sound.crowdPanic', level: 0.25, at: 'c10_gate' },
      { a: 'checkpoint', n: 1 }, note('h_in', 'A child\'s list'), { a: 'emit', event: 'c10_open' },
    ] },
    // [chain off] at the main steps the amber lamp turns up the hill
    { id: 'turn', on: { event: 'c10_open' }, do: [
      { a: 'tripod.pose', id: 'lamplighter', pose: 'stand' }, { a: 'tripod.face', id: 'lamplighter', at: 'c10_gate' }, { a: 'tripod.eye', id: 'lamplighter', at: 'c10_gate' }, { a: 'tripod.horn', id: 'lamplighter', phrase: 'alert' }, 1.5,
      { a: 'if', if: { flag: 'c10_alarms', lt: 2 }, then: wire('The Lamplighter\'s looking your way. There are cars all down Church Street. Set off the alarms. It will turn to a noise before it turns to people.', 9.5) },
    ] },
    // an alarm: forty seconds of the Lamplighter's attention, each
    { id: 'alarm', on: { event: 'c10_alarm' }, once: false, cooldown: 0.3, do: [{ a: 'mark', id: 'c10_noise', at: 'h_noise' }, { a: 'mark', id: 'c10_car', at: 'h_car' }, 5, { a: 'tripod.eye', id: 'lamplighter', at: 'c10_noise' }, { a: 'tripod.walk', id: 'lamplighter', to: 'c10_noise', speed: 3.4 }, { a: 'tripod.horn', id: 'lamplighter', phrase: 'horn' }] },
    { id: 'rung', on: { flag: 'c10_alarms', gte: 2 }, if: { flag: 'cp', lt: 2 }, retry: false, do: [{ a: 'checkpoint', n: 2 }, { a: 'mark', id: 'c10_car', at: 'c10_out' }] },
    // ---- SET PIECE: up. The Burrow comes out of the stair in a stream and follows whoever stands at the gate
    { id: 'go', on: (D, R) => !!D.flag('c10_chain') && S10(D).phase === '' && ((+D.flag('c10_alarms') || 0) >= 2 || !!D.coop) && !!D.marks.c10_out && D._who('any', (h) => hyp(h.pos, D.marks.c10_out) < 9), do: [
      { a: 'call', fn: (D) => { const S = S10(D); S.phase = 'go'; S.half = false; S.arrT = 0; } }, ...follow(), { a: 'sound.crowdPanic', level: 0 }, { a: 'sound.crowdMurmur', level: 0.4 }, { a: 'emit', event: 'c10_go' },
      { a: 'objective', title: 'GO UP', text: 'Take them UP. Keep them walking: what stops is under the next canister.' }, 6,
      { a: 'npc.walk', id: 'n_odile', to: 'c10_top', speed: 2.7 }, { a: 'npc.walk', id: 'n_pell', to: { of: 'c10_top', dx: -2 }, speed: 3, if: VAR },
      { a: 'say', who: 'odile', text: '…Twenty. Twenty-one. Keep up, Mrs Adeyemi, I\'m not carrying you and the board.', t: 6.5, wait: true }, 1.5,
      { a: 'say', who: 'adeyemi', text: 'I left a tray of mushrooms on the platform. Forty days\' growing. I want that written down.', t: 7, wait: true },
    ] },
    // the Censer: every 16 s, on wherever the crowd is thickest
    { id: 'cans', on: { event: 'c10_go' }, do: [9, { a: 'repeat', n: 14, do: [...can(false), ...can(false), ...can(true)] }] }, /* (two on the tail, then one ahead; `quiet`: none in the seconds after the halfway one, while they are scattered and being gathered) */
    // the Lamplighter, when no alarm holds it: the ray, on the rear of the column
    { id: 'ray', on: { event: 'c10_go' }, do: [{ a: 'repeat', n: 40, do: [{ a: 'if', if: going, then: [
      { a: 'until', until: (D, R) => (R.time > S10(D).hold && R.time > S10(D).quiet) || !going(D), max: 200 }, /* (nor in the seconds they lie scattered: that would be a massacre, not a rule) */
      { a: 'if', if: going, then: [{ a: 'call', fn: (D, R) => aim(D, R, 'rear') }, { a: 'mark', id: 'c10_rear', at: 'h_rear' }, { a: 'tripod.eye', id: 'lamplighter', at: 'c10_rear' }, { a: 'tripod.face', id: 'lamplighter', at: 'c10_rear' }, { a: 'warn', text: 'THE LAMPLIGHTER HAS TURNED TO THE COLUMN', t: 3 },
        { a: 'tripod.fire', id: 'lamplighter', at: 'c10_rear', t: 2.4, charge: 2.6, sweep: 3, lethal: true, wait: true }, 11] },
    ], else: [{ a: 'stop' }] }] }] },
    // [halfway] a canister lands ahead; the crowd stops
    { id: 'half', on: { event: 'c10_half' }, do: [
      { a: 'mark', id: 'c10_can2', at: 'h_can2' }, { a: 'canister', from: 'censer', at: 'c10_can2', fly: 2.2, wait: true }, { a: 'sound.crowdPanic', level: 0.5 }, /* (this one is the whole Pall: forty seconds of it across the road) */
      { a: 'caption', text: 'Not that way. Round the house, and back to the road past the smoke.', t: 6 },
      { a: 'if', if: SCATTER, then: [{ a: 'crowd.flee', id: 'burrow', from: 'c10_can2', dist: 13, spread: 1.5, then: 'cower' }, { a: 'warn', text: 'THEY HAVE SCATTERED — go back among them', t: 5 }, 1.5,
        { a: 'repeat', n: 16, do: [{ a: 'if', if: free, then: follow({ near: 'host', r: 11 }) }, 1] }, { a: 'if', if: free, then: follow() }] }, /* (gathered by going to them: whoever is within eleven metres of the leader gets up and follows; after sixteen seconds the rest come anyway. `quiet` in tick is this long and a little more) */
      { a: 'sound.crowdPanic', level: 0 },
    ] },
    // [the leader is in the smoke] they stop at the edge of it; and when the way to the runner is clear, on again (tick)
    { id: 'halt', on: { event: 'c10_halt' }, once: false, do: [{ a: 'crowd.stand', id: 'burrow' }, { a: 'warn', text: 'NOT INTO THE SMOKE — LEAD THEM ROUND', t: 5 }, { a: 'sound.cough', kind: 'chesty', at: { of: 'burrow' }, vol: 0.8 }] },
    { id: 'on', on: { event: 'c10_on' }, once: false, do: [{ a: 'c10_skirt', id: 'burrow' }, ...follow()] },
    { id: 'thin', on: { event: 'c10_thin' }, once: false, do: [{ a: 'warn', text: '{c10_left} LEFT. FEWER THAN {c10_min} AND IT IS OVER', t: 5 }] },
    // fewer than the minimum on their feet, or at the top
    { id: 'lost', on: (D) => S10(D).fail, do: [{ a: 'sound.sting', kind: 'loss' }, { a: 'fade', to: 'black', t: 2, wait: true }, { a: 'fail', cause: 'The Burrow is lost', text: 'Fewer than {c10_min} came up out of the smoke.' }] },
    // [the high ground] below, the whole of Marlow: lines of fire, the Lamplighter bending to the main steps again, the smoke going down
    { id: 'roof', on: 'c10_up', if: { flag: 'cp', lt: 3 }, retry: false, do: [
      { a: 'checkpoint', n: 3 }, { a: 'sound.crowdMurmur', level: 0.15 }, { a: 'tripod.cease', id: 'lamplighter' },
      { a: 'if', if: (D) => !!S10(D).deck, then: [{ a: 'crowd.walk', id: 'burrow', path: ['carpark_head'], w: 1.6, speed: 2.3 }], else: [{ a: 'crowd.stand', id: 'burrow', face: 'c10_steps' }] }, 1.5, /* (the tail is still on the ramp when the count is taken: up, all of them, and then into rows at the parapet) */
      { a: 'cutscene', id: 'marlow', max: 40, do: [
        { a: 'fade', to: 'black', t: 0.5, wait: true }, { a: 'npc.place', id: 'n_odile', at: { of: 'c10_far', dx: 1.6 } }, { a: 'npc.face', id: 'n_odile', at: 'c10_steps', snap: true }, /* (she is the last down: she waits at the foot of the far ramp) */
        { a: 'tripod.place', id: 'lamplighter', at: 'c10_lamp' }, { a: 'tripod.face', id: 'lamplighter', at: 'c10_steps' }, { a: 'tripod.eye', id: 'lamplighter', at: 'c10_steps' }, { a: 'tripod.pose', id: 'lamplighter', pose: 'hood' },
        smoke('main', { kind: 'pour', at: 'c10_steps', from: 'c10_lamp', down: 'c10_well', by: 'lamplighter', grow: 1.7 }), // (it has been at it the whole night)
        { a: 'cam.cut', pos: 'c10_view', look: { of: 'c10_lamp', up: 3 }, fov: 42 }, { a: 'cam.shake', hand: 1 }, { a: 'fade', to: 'clear', t: 1 }, { a: 'cam.move', pos: 'c10_view2', look: { of: 'c10_steps', dx: -2, up: 0 }, fov: 50, t: 6.6, ease: 'io' }, 1.8, // over the roofs and down to it: the machine, the black river from under it, and the hole in the ground it runs into
        { a: 'caption', who: 'odile', text: 'That\'s our tunnel it\'s pouring that into. Our beds are down there. My ledgers.', t: 7.4 }, 5.2,
        { a: 'cam.cut', pos: 'c10_deep', look: 'c10_lip', fov: 60 }, { a: 'cam.move', pos: 'c10_deep2', look: 'c10_lip', fov: 60, t: 5, ease: 'io' }, 3.6, // (the last sight of home, from inside it: the foot of their own steps, the lamp at the top, and the smoke coming down)
        { a: 'crowd.queue', id: 'burrow', at: { of: 'c10_top', dx: -2.6, dz: 2.6 }, yaw: -45, cols: 9, gap: 1.25, speed: 1.7, if: (D) => !!S10(D).deck }, 1.8, /* (seed 2: the steps are north-west of the roof) */
        { a: 'cam.cut', pos: 'c10_back', look: { of: 'c10_steps', up: 5 }, fov: 44 }, { a: 'cam.move', fov: 36, t: 9, ease: 'io' }, 3, { a: 'caption', who: 'odile', text: '…{c10_souls:W}.', t: 4.5, wait: true }, 1.2,
      ] },
      { a: 'emit', event: 'c10_last' },
    ] },
    { id: 'goal', on: { event: 'c10_goal' }, do: [{ a: 'mark', id: 'c10_goal', at: 'h_goal' }] },
    // the far ramp to the drain, last, with Odile
    { id: 'last', on: { event: 'c10_last' }, do: [
      { a: 'mark', id: 'c10_goal', at: 'c10_far' }, { a: 'npc.follow', id: 'n_odile', who: 'host', dist: 2.6, side: 1 }, { a: 'npc.walk', id: 'n_pell', to: 'c10_drain', speed: 2.2, if: VAR },
      { a: 'fork', do: [{ a: 'if', if: (D) => !!S10(D).deck, then: [{ a: 'crowd.walk', id: 'burrow', path: 'carpark_down', w: 1.2, speed: 1.9 }, 24] }, { a: 'crowd.walk', id: 'burrow', to: 'c10_drain', w: 3, speed: 1.9, then: 'vanish' }] }, /* (off the deck by the far ramp, a straight leg at a time: the deck is not on the walk grid) */
      { a: 'until', until: { enter: { at: 'c10_drain', r: 7 } }, max: 600 }, { a: 'fade', to: 'black', t: 1.6, wait: true }, { a: 'flag.set', flag: 'c10_drain' }, { a: 'mission.end', quiet: true },
    ] },
  ],
};
