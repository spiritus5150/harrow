// c08's own things, on EVERY device (private actions, as c14_fx.js does it; kept, so a late guest has them too). Until these a
// guest played the nine days without the light in the house, the pupil, the thirst, Wren's place in it or what was in the Orphan.
//   c08.day { n, exp, in, water, hunger, sack }  the day: the light at the crack, the green of the first night, what the body has left
//   c08.eye { exp, in, t }     the light outside, and how far the eye opens indoors (each device's own eye closes again at its own crack)
//   c08.body { water, hunger, add, t }  thirst; hunger 0..1: the edges of the picture close in, the view drifts, a belly, a grey minute now and then
//   c08.sack { to: 'up' | 'torn' | 'off', t }   the sacking hung over the hole in the east wall
//   c08.wren { at, sit }       her place, exactly; sitting where she is until she is walked again
//   c08.slats { on }           Day 5, down in the coal: held at the chute, all but one of two (the trap)
//   c08.spuds {}               a sack of the seed potatoes is opened
//   c08.rider {}               what is in them (c08_rider.js)
//   c08.bell { id }            the Bellman's bell on the Day 9 machine
//   c08.arm { id, who }        a claw that holds somebody the script lifts (tripod.lift moves the arm on the host only)
//   c08.take { id, dur, hold, h }  this device's own runner, straight up in one arm, in the open; a struggle for `hold` s that is weaker every time
//   c08.taken { id }           the end of it, for each runner
import * as THREE from 'three';
import { LEAF } from '../../director/index.js';
import { Mats } from '../../../core/assets.js';
import { bellmanBell } from '../../setprops.js';
import { bagCount, bagRemove } from '../../inv.js';
import { dressRider } from './c08_rider.js';

const clamp = THREE.MathUtils.clamp, sm = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, _v = new THREE.Vector3(), _w = new THREE.Vector3();
// what comes in at the crack: one of the pooled lights, let to it for the day (cold, low, close: it rakes the brick and stops at the dresser). Nothing is added to the scene; an explosion may borrow it.
const DAYLIGHT = { 1: [0x7fe0a0, 5], 2: [0xdfe6e2, 11], 4: [0xffd0a0, 10], 5: [0xc4ccd0, 7], 6: [0xf4f2e6, 14], 8: [0xb4c8e0, 7], 9: [0xfff4dc, 16] }, VIG = 0.42, FAR = { x: 9999, y: 0, z: 9999 };

// ---- the sacking: a coal sack slit down its seams and hung from the lintel; torn, it holds by one nail
function sacking() {
  const g = new THREE.PlaneGeometry(2.75, 2.2, 22, 12), p = g.attributes.position, n = p.count, up = new Float32Array(n * 3), dn = new Float32Array(n * 3), col = new Float32Array(n * 3), C = new THREE.Color();
  for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i) - 1.1, u = x / 2.75 + 0.5, v = -y / 2.2, f = Math.sin(x * 9) * 0.05 * (0.3 + v) + Math.sin(x * 3.7 + 2) * 0.07 * v, sag = 0.09 * Math.sin(u * Math.PI * 3) ** 2 * (1 - v), hem = v > 0.99 ? Math.sin(x * 17) * 0.05 : 0;
    up.set([x, y - sag + hem, f], i * 3); const d = Math.pow(u, 0.7) * 1.75; dn.set([x * (1 - 0.35 * u) - 0.25 * u, Math.max(-2.13, y * (1 - 0.25 * u) - d - sag), f * 2.4 + 0.25 * u * v], i * 3);
    const seam = Math.abs(((u * 3) % 1) - 0.5) > 0.47 ? 0.55 : 1, blot = 0.82 + 0.18 * Math.sin(x * 5.1 + y * 3.3) * Math.sin(y * 7.7 - x); C.setHex(u > 0.36 && u < 0.66 ? 0x6e5b3d : 0x5b4a33).multiplyScalar(seam * blot * (1 - 0.35 * v)); col.set([C.r, C.g, C.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide })); m.name = 'dir-c08sack'; m.castShadow = m.receiveShadow = true; m.position.set(1.27, 2.2, 0); m.rotation.y = -Math.PI / 2; m.visible = false;
  const lay = (k) => { for (let i = 0; i < n * 3; i++) p.array[i] = up[i] + (dn[i] - up[i]) * k; p.needsUpdate = true; g.computeVertexNormals(); }; lay(0); return { m, g, lay };
}

// what she sits on: a potato box on its end (the sitting figure sits at a chair's height, wherever it is put)
function seat() { const m = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.38), new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 1 })); m.name = 'dir-c08seat'; m.castShadow = m.receiveShadow = true; m.visible = false; return m; }

// the floors of the kitchen, the pantry and under the stairs, a finger's breadth over the ground (the level's own lie exactly in it, and the garden's grass came up through the kitchen tiles in moving patches)
function floors() {
  const P = [], N = [], U = [], C = []; for (const [x0, x1, z0, z1, c] of [[-4.3, 1.3, 0.15, 4.8, 0.3], [-4.7, -4.3, 1.1, 2.6, 0.28], [-6.6, -4.7, 1, 3.6, 0.28], [-6.6, -4.3, -4.5, -2.2, 0.2]]) for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]]) { P.push(x, 0.013, z); N.push(0, 1, 0); U.push(x, z); C.push(c, c * 0.93, c * 0.82); }
  const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); const mt = Mats.tiles_floor.clone(); mt.envMapIntensity = 0.3; const m = new THREE.Mesh(g, mt); m.name = 'dir-c08floor'; m.receiveShadow = true; return m;
}

// ---- one state for the raid, one tick a frame
function state(D) {
  if (D.c08s) return D.c08s; for (const l of D.raid.world.lamps) l.on = false; /* (nobody has had a light on in the Row for weeks, and the two of you would not dare) */ const R = D.raid, K = sacking(), G = new THREE.Group(), B = seat(), Fl = floors(); G.name = 'dir-c08'; G.add(K.m, B, Fl); R.gfx.scene.add(G);
  const S = D.c08s = { n: 0, x: 1, xa: 1, xb: 1, xt: 0, xd: 0, in: 1, eye: 0, h: 0, hT: 0, hk: 0.5, slats: false, L: null, G: null, sack: 'off', sk: 0, sT: 0, sD: 1, K, B, yaw: 0, pit: 0, belly: 9, faint: 14, ft: -1, sit: false, arm: null, take: null };
  D.p.attach('carried', { group: G, colliders: [], emitters: [], lights: [], update() {}, dispose() { R.gfx.fu.vig.value = VIG; if (G.parent) G.parent.remove(G); K.g.dispose(); K.m.material.dispose(); for (const o of [B, Fl]) { o.geometry.dispose(); o.material.dispose(); } const e = R.hud && R.hud.$ && R.hud.$.prog; if (e) e.style.top = ''; } });
  D.bg.push({ age: 0, max: 1e9, done(dt) { if (D.dead) return true; tick(D, S, dt); return false; } }); return S;
}
function tick(D, S, dt) {
  const R = D.raid, g = R.gfx, p = R.player, P = D.m.pp, calm = g.calm ? 0.3 : 1;
  // the eye: open to the dark of the house, closed down again at a hole in its wall (not at the slats: that is dark too)
  S.xt += dt; const u = S.xd > 0 ? sm(S.xt / S.xd) : 1; S.x = S.xa + (S.xb - S.xa) * u; const at = P && P.id !== 'chute' ? 1 : 0; S.eye += clamp(at - S.eye, -dt * 2, dt * 2);
  if (S.n) { const e = S.x * (S.in + (1 - S.in) * sm(S.eye)), E = D.ev.env; g.dirExp = e; if (E) E.a[0] = E.b[0] = e; }
  // the pit's own light on the first night: into the room through the hole until something is hung over it (never less of it for an eye outside)
  if (S.L) { S.L.t = 1e5; } if (S.G) { S.G.t = 1e5; S.G.l.intensity = 800 * (1 - 0.8 * (S.sack === 'off' ? 0 : S.sack === 'up' ? sm(S.sT / S.sD) : 0.3) * (1 - S.eye)); }
  if (S.sack !== 'off' && S.sT < S.sD) { S.sT += dt; const k = sm(S.sT / S.sD); if (S.sack === 'torn') S.K.lay(S.sk + (1 - S.sk) * k); else { S.K.lay(0); S.K.m.scale.y = 0.15 + 0.85 * k; } }
  // hunger, in the picture: the edges first, then a slow drift of the view, then a grey minute that comes and goes (three seconds of it, nothing quick)
  S.h += clamp(S.hT - S.h, -dt * S.hk, dt * S.hk); const h = S.h; let f = 0;
  if (h > 0.45 && !P && !D.cs && !p.dead && !R.over && !S.take && S.ft < 0 && (S.faint -= dt) <= 0) { S.ft = 0; S.faint = 26 - 14 * h; R.audio.thud(_v.set(p.pos.x, p.pos.y + 1, p.pos.z), { max: 12, vol: 0.4, rate: 0.55, floor: 0.1 }); }
  if (S.ft >= 0) { S.ft += dt; f = Math.sin(clamp(S.ft / 3.6, 0, 1) * Math.PI) ** 2; if (S.ft >= 3.6) S.ft = -1; }
  g.fu.vig.value = VIG + (P || D.cs ? 0.14 : 0.27) * h + 0.55 * f * h;
  { const t = R.time, a = R.uiOpen || D.cs ? 0 : (h > 0.12 ? h : 0) * 0.021 * calm, y = a * (Math.sin(t * 0.83) + 0.5 * Math.sin(t * 1.9 + 1)), q = a * 0.7 * Math.sin(t * 0.61 + 2) - 0.07 * f * h * calm, dy = y - S.yaw, dq = q - S.pit; S.yaw = y; S.pit = q; if (P) { P.yaw = clamp(P.yaw + dy * 0.4, -P.pan, P.pan); P.pit = clamp(P.pit + dq * 0.4, -P.tilt, P.tilt); } else if (!p.dead && !p.cine) { p.camYaw += dy; p.camPitch += dq; } }
  if (h > 0.2 && !D.cs && !p.dead && (S.belly -= dt) <= 0) { S.belly = 34 - 18 * h + (R.time % 7); R.audio.whine(_v.set(p.pos.x, p.pos.y + 0.9, p.pos.z), { f0: 104, f1: 58, dur: 1.1, vol: 0.3 + 0.25 * h, max: 14, type: 'triangle', trem: 8 }); }
  // she sits, until she is walked somewhere
  if (S.sit) { const A = D.actors.wren, n = A && A.npc; if (!n || n.dead || n.path || n.follow) { S.sit = false; if (n) n.h.downed = false; } else { n.h.downed = true; S.B.visible = true; { const y = n.h.yaw; S.B.position.set(n.pos.x - Math.sin(y) * 0.1, n.pos.y + 0.2, n.pos.z - Math.cos(y) * 0.1); S.B.rotation.y = y; } } }
  // the slats (Day 5): each runner in the coal is held at them; of two, the one nearer the steps is left to the trap until it has been held its time.
  // Whoever has both hands on the trap is not asked to cover her as well: a point with no place outranks all others and would take the trap out of their hands (a point far off is offered to nobody; the host still counts the other's)
  // (Asked again every frame, not once: the last one down is the farther off for a moment, was held for good, and then the friend walked on and was held too: two at the slats, nobody at the trap, and a night lost by no fault.)
  const tr = D.u.pts.trap, co = D.coop; if (S.slats && !D.cs && !p.dead && p.pos.y < -1.3 && (!P || (P.id === 'chute' && co))) { let free = false; if (co && !(tr && tr.done)) { const d = Math.hypot(p.pos.x + 2.2, p.pos.z + 4); free = true; if (D.u.cur !== tr || !tr) for (const q of co.list) if (!q.dead && q.pos.y < -1.3) { const e = Math.hypot(q.pos.x + 2.2, q.pos.z + 4); if (e < d - 0.15 || (Math.abs(e - d) <= 0.15 && !D.host)) free = false; } } if (!free && !P) D.m.enter('chute', { hold: true, place: false }); else if (free && P) D.m.exit(); }
  if (tr && co) { const busy = D.u.cur === tr; for (const c of D.u.list) if (/^cov/.test(c.id)) c.at = busy ? FAR : null; }
  // an arm round whoever is lifted
  const Q = S.arm; if (Q) { const T = D.tripod(Q.id), A = D.actors[Q.who], n = A && A.npc; if (!T || !T.tents || !n || T.state === 'dead') { if (T && T.tents) { const t = T.tents[0]; t.setGoal(null); t.look = null; } S.arm = null; } else grip(T, T.tents[0], n.pos, 26); }
  if (S.take) take(D, S.take, dt);
}
// a claw that has hold of somebody by the back of the collar: from above, half shut, so that what is seen is a person hanging in it and not a claw (its own size swallows one whole)
function grip(T, t, p, speed) { const dx = T.pos.x - p.x, dz = T.pos.z - p.z, d = Math.hypot(dx, dz) || 1, S = 1.25 * (T.k || 1); t.speed = speed; _w.set(p.x + dx / d * 0.3, p.y + 1.95, p.z + dz / d * 0.3); t.setGoal(_w); (t.look || (t.look = new THREE.Vector3())).set(p.x, p.y - 0.2, p.z); const far = Math.hypot(t.tip.x - _w.x, t.tip.y - _w.y, t.tip.z - _w.z); t.head.scale.setScalar(S * (0.46 + 0.54 * sm((far - 0.6) / 5))); }

// ---- taken. The director's own lift draws the runner in among the arms under the hull; this one holds them out from it, in one arm,
// where a lens can find them (its `lf` is given a hull that is only a point, so the hands, the falling and the ending are all as they were).
function take(D, F, dt) {
  const R = D.raid, p = R.player, T = D.tripod(F.id), I = R.input; if (p.dead || R.over || !T) return; F.t += dt;
  // straight up from where they stood: a hand's breadth while they fight it, then away
  const u = clamp((F.t - F.hold) / Math.max(1, F.dur - F.hold), 0, 1), lift = 1.5 * sm(F.t / F.hold) + (F.h - 1.5) * u * u * (1.6 - 0.6 * u), sw = Math.min(1, F.t / 3) * (0.22 + 0.2 * u);
  const ap = F.ap * sm(F.t / F.hold); F.P.pos.set(F.x + ap + Math.sin(F.t * 1.15) * sw, F.y + lift + 3.2 - F.kick * 0.22, F.z + Math.abs(ap) * (F.guest ? -0.5 : 0) + Math.sin(F.t * 0.87 + 1) * sw); F.kick = Math.max(0, F.kick - dt * 3.5);
  D.m.lf = F.lf; F.lf.t = 1; p.h.root.rotation.z = Math.sin(F.t * 1.15) * 0.1; p.h.yaw += dt * 0.12;
  if (T.tents) { const mine = F.guest ? T.tents[1] : T.tents[0], other = F.guest ? T.tents[0] : T.tents[1]; grip(T, mine, p.pos, 34); const c = R.coop, o = c && c.list && c.list.find((q) => !q.dead); if (o) grip(T, other, o.pos, 34); if (!T.puppet && T.grab) T.grab.tent = T.tents[3]; /* (a guest's copy lets go of whichever arm this names, every frame: name one that holds nobody) */ }
  // nine days without food: each pull is worth less than the last, and it runs out of them before the arm does. Then the hands stop.
  if (F.t < F.hold && !D.cs) { if (I.pressed.fire) { F.n++; F.v = Math.min(0.62, F.v + 0.21 * Math.pow(0.78, F.n - 1)); F.kick = Math.pow(0.86, F.n - 1); p.h.flinch(); R.gfx.addShake(0.16 * F.kick); R.audio.play('hurt_thud', { vol: 0.5 * F.kick + 0.1, rate: 0.8 }); } F.v = Math.max(0, F.v - dt * (0.05 + 0.03 * F.n)); const e = R.hud.$.prog; e.style.top = '80%'; R.hud.progress(F.v, 'TAP FIRE — TEAR LOOSE'); }
  else if (!F.quiet) { F.quiet = true; R.hud.progress(null); R.hud.$.prog.style.top = ''; }
  I.pressed.fire = false; I.held.fire = false; // (the gun is not what this is about)
}

// (after the bundle's modules have all run: the director imports the campaign, which imports this)
const def = (k, fn, keep = true) => { LEAF['c08.' + k] = { keep, host: false, fn }; };
queueMicrotask(() => {
  def('day', (D, p) => { const S = state(D), R = D.raid, n = p.n; S.n = n; if (S.L) S.L.t = 0; if (S.G) S.G.t = 0; S.G = n === 1 ? R.fx.light({ x: 32, y: 8, z: 55 }, 0x4dff8c, 800, 1e5, 70) : null; // (the first night: the pit lit from the cylinder's own mouth)
    S.L = R.fx.light({ x: -1.5, y: 2.1, z: 3.5 }, DAYLIGHT[n][0], DAYLIGHT[n][1], 1e5, 9); S.xa = S.xb = p.exp; S.xd = 0; S.in = p.in; const w = R.player.wd; if (w) w.water = p.water; S.hT = clamp(p.hunger, 0, 1); S.hk = 0.5; S.ft = -1; S.faint = 16; S.belly = 7; S.sit = false; S.B.visible = false; S.arm = null; const Y = D.actors.wren; if (Y && Y.npc) Y.npc.h.downed = false;
    S.sack = p.sack; S.sT = S.sD = 1; S.K.m.visible = p.sack !== 'off'; S.K.m.scale.y = 1; S.K.lay(p.sack === 'torn' ? 1 : 0); S.sk = p.sack === 'torn' ? 1 : 0; });
  def('eye', (D, p, inst, age) => { const S = state(D); S.xa = S.x; S.xb = p.exp; S.xt = inst ? 1e6 : age || 0; S.xd = p.t || 0; if (p.in !== undefined) S.in = p.in; });
  def('body', (D, p) => { const S = state(D), w = D.raid.player.wd; if (p.water !== undefined && w) w.water = p.water; if (p.hunger !== undefined) S.hT = clamp(p.hunger, 0, 1); if (p.add) S.hT = clamp(S.hT + p.add, 0, 1); S.hk = 1 / Math.max(0.5, p.t || 4); });
  def('sack', (D, p, inst) => { const S = state(D); S.sack = p.to; S.K.m.visible = p.to !== 'off'; S.sD = p.t || 0.9; S.sT = inst ? S.sD - 1e-3 : 0; if (!inst && p.to !== 'off') D.raid.audio.whine(_v.set(1.3, 1.5, 0), { nz: 1, n0: p.to === 'up' ? 700 : 1500, n1: 300, dur: p.to === 'up' ? 0.9 : 0.6, vol: 0.5, max: 30 }); });
  def('wren', (D, p) => { const A = D.actors.wren, n = A && A.npc; if (!n) return; if (p.at) { n.path = null; n.follow = null; n.pos.set(p.at[0], p.at[1], p.at[2]); if (n.net) { n.net.x = p.at[0]; n.net.z = p.at[2]; } } const S = state(D); S.sit = !!p.sit; S.B.visible = false; if (!p.sit) n.h.downed = false; });
  def('slats', (D, p) => { state(D).slats = !!p.on; });
  def('spuds', (D) => { const R = D.raid; if (bagCount(R.player.bag, 'q_spuds') > 2) bagRemove(R.player.bag, 'q_spuds', 1); R.hud.dirty = true; }, false);
  def('rider', (D) => dressRider(D));
  def('bell', (D, p) => { const T = D.tripod(p.id); if (!T) { let t = 0; D.bg.push({ age: 0, max: 20, done(dt) { if ((t -= dt) > 0) return false; t = 0.3; if (!D.tripod(p.id)) return false; hang(D, D.tripod(p.id)); return true; } }); return; } hang(D, T); }); // (a guest's copy of the machine comes with the next snapshot)
  def('arm', (D, p, inst) => { if (!inst) state(D).arm = { id: p.id, who: p.who }; }, false);
  def('take', (D, p, inst) => { const S = state(D), q = D.raid.player; if (inst || q.dead) return; S.arm = null; const o = D.coop && D.coop.list.find((k) => !k.dead), ap = o && Math.hypot(o.pos.x - q.pos.x, o.pos.z - q.pos.z) < 1.8 ? (D.host ? 0.8 : -1) : 0, P = { state: '', puppet: true, tents: null, pos: new THREE.Vector3(), group: { position: { y: 0 } } }; S.take = { id: p.id, t: 0, dur: p.dur, hold: p.hold, h: p.h, x: q.pos.x, y: q.pos.y, z: q.pos.z, v: 0, n: 0, kick: 0, quiet: false, guest: !D.host, ap /* (two who stood together are drawn apart: they hung in each other) */, P, lf: { T: P, t: 1, dur: 1, x: 0, y: 0, z: 0, s: false } }; D.raid.audio.play('hurt_thud', { vol: 0.9 }); take(D, S.take, 0); });
  // each runner's own ending. The host's waits a moment: it leaves the room as it goes, and the word has to be out first.
  def('taken', (D, p) => { const end = () => { if (!D.raid.over) D.raid.player.taken(D.tripod(p.id) || null); }; if (!D.host || !D.coop) { end(); return; } let t = 0.7; D.bg.push({ age: 0, max: 5, done(dt) { if ((t -= dt) > 0) return false; end(); return true; } }); }, false);
});
function hang(D, T) { if (T.bell) return; const b = bellmanBell({ scale: 1.5 }); b.group.position.set(0.5, -1.6, 0.4); b.group.name = 'dir-bell'; T.hull.add(b.group); D.p.attach('bellmanBell', b); T.bell = b; T.bellT = 0; } // (it wears the Bellman's bell and none of his noise: he has not rung in eighteen hours)
