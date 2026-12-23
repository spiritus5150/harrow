// The director's second helping: the runner's kit taken away and given back (the Pens, the prologue), an eye put to a
// crack in a wall (world.peep: the level says where the eye goes and what the opening looks like, this file owns the
// camera, the ragged mask and the way out), lamps-out on dark machines told to guests, and a budget check that says
// in the console when a scene asks more of a phone than it has. Each device looks after its own runner; the host is
// told who has an eye to what, so a script can wait on it.
import * as THREE from 'three';
import { WEAPONS, ITEMS } from '../data.js';
import { KNIFE } from '../knife.js';
import { campSet, campGet } from './camp.js';
import { cagePoint } from './actors.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _q = new THREE.Quaternion();
const CSS = `#dc-peep{position:fixed;inset:-8%;z-index:1;pointer-events:none;opacity:0;transition:opacity .28s;background-size:100% 100%;background-repeat:no-repeat;will-change:transform,opacity}
#dc-peep.on{opacity:1}#dc-peephint{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom) + 12px);transform:translateX(-50%);z-index:2;pointer-events:none;font:600 10px/1 sans-serif;letter-spacing:.2em;color:#b9b4a8;text-shadow:0 1px 2px #000;opacity:0;transition:opacity .4s}
#dc-peephint.on{opacity:.8}body.dpeep #hud>*:not(#radio):not(#toast):not(#banner):not(#warn):not(#objective):not(#prog):not(#b-pause):not(#b-interact):not(#detect):not(#dc-count){visibility:hidden!important}body.dpeep:not(.dcine) #objective,body.dpeep:not(.dcine) #radio,body.dpeep:not(.dcine) #detect{visibility:visible!important}body.dcine #dc-peephint{display:none}
@media (prefers-reduced-motion:reduce){#dc-peep{transition:none}}`;
const WORD = { slot: 'THE CRACK', gap: 'THE GAP', slats: 'THE SLATS', window: 'THE WINDOW', arch: 'THE DRAIN MOUTH' };
export const BUDGET = { machines: 2, crowd: 320, lights: 8, props: 14, emitters: 16 }; // what a phone holds at frame rate (CAMPAIGN_API.md section 11); `{ a: 'budget', ... }` moves a limit for one scene
const clamp = THREE.MathUtils.clamp;

export class More {
  constructor(D) { this.D = D; this.raid = D.raid; this.kit = null; this.pp = null; this.off = {}; this.allOff = false; this.gp = new Map(); this.elM = null; this.elH = null; this.maskKey = ''; this.maskUrl = {}; this.dkT = 0; this.dkSig = ''; this.darks = []; this.bT = 3; this.lim = { ...BUDGET }; this.said = {}; this.lod = []; this.cpk = null; }

  // ------------------------------------------------------------ the kit: pack, weapons, knife, armour
  // Taken: held here (this raid's memory) until `kit.restore`, or the raid's end, gives it back. keep: ['knife', 'armor', 'weapons', 'bag', 'quest' (default kept: quest: false takes those too), or item ids]
  strip(p = {}, quiet) {
    const R = this.raid, pl = R.player, keep = Array.isArray(p.keep) ? p.keep.map(String) : typeof p.keep === 'string' ? [p.keep] : [], has = (k) => keep.includes(k); if (!pl) return;
    const K = this.kit || (this.kit = { weapons: [], bag: [], knife: -1, armor: -1, gone: false, keep: [] }); K.gone = !!p.gone; K.keep = keep; K.set = false;
    if (!has('weapons')) { for (const w of pl.weapons) { if (has(w.def.item) || has(w.id)) continue; K.weapons.push(w); } pl.weapons = pl.weapons.filter((w) => !K.weapons.includes(w)); pl.wi = 0; pl.h.setWeapon(pl.weapons[0] ? pl.weapons[0].id : null); pl.reloadT = 0; }
    if (!has('bag')) for (let i = pl.bag.length - 1; i >= 0; i--) { const s = pl.bag[i], it = ITEMS[s.id]; if (has(s.id) || (p.quest !== false && it && it.cat === 'quest')) continue; K.bag.unshift(s); pl.bag.splice(i, 1); }
    if (!has('knife') && pl.knife && K.knife < 0) { K.knife = pl.knife.hp; pl.knife.hp = 0; }
    if (!has('armor') && K.armor < 0) { K.armor = pl.armor || 0; pl.armor = 0; }
    if (pl.cancelAction) pl.cancelAction(); pl.magSeen = null; R.hud.dirty = true; if (!quiet && p.toast) R.hud.toast(String(p.toast));
  }
  // Given back: what was taken joins whatever the runner has picked up since (`drop: true`: what they hold now is thrown away first)
  restore(p = {}, quiet) {
    const R = this.raid, pl = R.player, K = this.kit; if (!K || !pl) return false; this.kit = null; if (K.gone && !p.force) return false;
    if (p.drop) { pl.weapons = []; for (let i = pl.bag.length - 1; i >= 0; i--) { const it = ITEMS[pl.bag[i].id]; if (!(it && it.cat === 'quest')) pl.bag.splice(i, 1); } }
    const found = pl.weapons; pl.weapons = K.weapons.slice(); for (const w of found) { if (pl.weapons.length < 2) pl.weapons.push(w); else this._give(pl, w.def.item, 1); }
    for (const s of K.bag) this._give(pl, s.id, s.n); if (K.knife >= 0 && pl.knife) pl.knife.hp = Math.max(pl.knife.hp, K.knife); if (K.armor >= 0) pl.armor = Math.max(pl.armor || 0, K.armor);
    pl.wi = 0; pl.h.setWeapon(pl.weapons[0] ? pl.weapons[0].id : null); pl.reloadT = 0; pl.magSeen = null; R.hud.dirty = true; if (!quiet) { R.audio.play('item_equip', { vol: 0.8 }); if (p.toast !== false) R.hud.toast(String(p.toast || 'Your kit is back on your shoulders')); } return true;
  }
  _give(pl, id, n) { if (!ITEMS[id] || !(n > 0)) return; const st = ITEMS[id].stack || 1; for (const s of pl.bag) if (s.id === id && s.n < st) { const k = Math.min(n, st - s.n); s.n += k; n -= k; if (!n) return; } while (n > 0) { const k = Math.min(n, st); pl.bag.push({ id, n: k }); n -= k; } } // (what was theirs always comes back, pack full or not)
  // A script's own kit: the runner's real one is put by (once), and this is what they carry until `kit.restore`. { weapons: ['id'], bag: [['id', n]], knife: uses | true, armor: 0..1 | 'itemId', keep }
  set(p = {}) {
    const R = this.raid, pl = R.player; if (!pl) return; const fresh = !this.kit; if (fresh) this.strip({ keep: p.keep, gone: p.gone, quest: p.quest }, true); else { pl.weapons = []; for (let i = pl.bag.length - 1; i >= 0; i--) { const it = ITEMS[pl.bag[i].id]; if (!(it && it.cat === 'quest')) pl.bag.splice(i, 1); } }
    for (const id of Array.isArray(p.weapons) ? p.weapons : []) if (WEAPONS[id] && pl.weapons.length < 2) pl.weapons.push({ id, def: WEAPONS[id], mag: p.empty ? 0 : WEAPONS[id].mag });
    for (const b of Array.isArray(p.bag) ? p.bag : []) { const id = Array.isArray(b) ? b[0] : b && b.id, n = Array.isArray(b) ? b[1] : b && b.n; this._give(pl, id, Math.max(1, Math.min(999, n | 0 || 1))); }
    if (p.knife !== undefined && pl.knife) pl.knife.hp = p.knife === true ? pl.knife.max : clamp(p.knife | 0, 0, KNIFE.uses); if (p.armor !== undefined) pl.armor = typeof p.armor === 'string' ? (ITEMS[p.armor] && ITEMS[p.armor].armor) || 0 : clamp(+p.armor || 0, 0, 0.9);
    pl.wi = 0; pl.h.setWeapon(pl.weapons[0] ? pl.weapons[0].id : null); pl.reloadT = 0; pl.magSeen = null; R.hud.dirty = true; if (fresh) this.kit.set = true; // (a dressed scene is not a stripped checkpoint: the retry replays the script's own kit.set)
  }
  // the raid is over (out by the hatch, or dead): what was taken is the runner's again before anything counts what they carried
  ended() { if (this.kit) this.restore({}, true); if (this.pp) this.exit(true); }
  // a checkpoint is saved: remember whether the runner had been stripped by then, so the next try starts the same way
  checkpoint() { const D = this.D, m = this.raid.mission; if (!D.host || !m || !m.id) return; const K = this.kit; campSet(D.book, 'cpk:' + m.id, K && !K.set ? 'k' + (K.gone ? '!' : '') + ':' + K.keep.join(',').slice(0, 70) : null); }
  begin() { const D = this.D, R = this.raid, m = R.mission; if (D.host && m && m.id && D.flags.cp > 0) { const s = campGet(D.book, 'cpk:' + m.id); if (typeof s === 'string' && s[0] === 'k') { const i = s.indexOf(':'), keep = s.slice(i + 1).split(',').filter(Boolean); this.cpk = { keep, gone: s[1] === '!' }; this.strip(this.cpk, true); } } if (R.world.camp && R.world.camp.props) D.p.adoptAll(); }

  // ------------------------------------------------------------ an eye to the crack
  peepOf(id) { const W = this.raid.world, P = W.peep ? W.peep(id) : null; if (P && Array.isArray(P.pos) && Array.isArray(P.look)) return P; const E = this.D.p.by[id], q = E && E.o.peep; /* (a cellarSet the script stood itself: { eye, dir, slot }) */ if (!q || !q.eye) return null; const g = E.o.group; g.updateWorldMatrix(true, false); const e = _a.set(q.eye.x ?? q.eye[0], q.eye.y ?? q.eye[1], q.eye.z ?? q.eye[2]).applyMatrix4(g.matrixWorld), d = _b.set(q.dir.x ?? q.dir[0], q.dir.y ?? q.dir[1], q.dir.z ?? q.dir[2]).transformDirection(g.matrixWorld);
    return { id, pos: [e.x, e.y, e.z], look: [e.x + d.x * 20, e.y + d.y * 20, e.z + d.z * 20], fov: q.fov || 42, pan: 0.5, tilt: 0.22, crouch: false, mask: { kind: 'slot', w: 0.62, h: 0.2, ragged: 0.5, seed: 3 } }; }
  ids() { const C = this.raid.world.camp; return C && C.peeps ? Object.keys(C.peeps) : []; }
  // the prompt at a gap (raid's interact chain comes through Ext.interact)
  interact(best, p) {
    if (this.allOff || this.pp || p.load || this.D.cs) return best; const W = this.raid.world; let bd = best ? 1.1 : 1.9, hit = null;
    for (const id of this.ids()) { if (this.off[id]) continue; const P = W.peep(id); if (!P || !Array.isArray(P.pos)) continue; const an = P.stand && W.anchor ? W.anchor(P.stand) : null, x = an ? an.x : P.pos[0], z = an ? an.z : P.pos[2], y = an ? an.y || 0 : P.pos[1] - 1.5; const d = Math.hypot(x - p.pos.x, z - p.pos.z); if (d < bd && Math.abs(y - p.pos.y) < 2.2) { bd = d; hit = P; } }
    return hit ? { type: 'dir', key: hit, k: 'peep', P: hit, label: 'LOOK THROUGH ' + (WORD[hit.mask && hit.mask.kind] || 'THE GAP'), time: 0.3 } : best;
  }
  enter(id, o = {}) {
    const R = this.raid, D = this.D, pl = R.player, W = R.world, P = typeof id === 'string' ? this.peepOf(id) : id; if (!P || pl.dead || R.over) return false; if (D.cs) return false; if (this.pp) this.exit(true);
    const an = P.stand && W.anchor ? W.anchor(P.stand) : null; if (an && (o.place !== false)) { pl.pos.set(an.x, W.floorAt(an.x, an.z, an.y || 0), an.z); }
    const dx = P.look[0] - P.pos[0], dy = P.look[1] - P.pos[1], dz = P.look[2] - P.pos[2], dh = Math.hypot(dx, dz) || 1e-3;
    const S = this.pp = { id: String(P.id ?? id), P, yaw0: Math.atan2(dx, dz), pit0: Math.atan2(dy, dh), yaw: 0, pit: 0, t: 0, hold: !!o.hold, max: o.t > 0 ? o.t : 0, camYaw: pl.camYaw, camPitch: pl.camPitch, crouch: pl.crouch, pan: P.pan ?? 0.4, tilt: P.tilt ?? 0.2, fov: P.fov || 45, said: false, free: 0, yb: Math.atan2(dx, dz), pb: Math.atan2(dy, dh) }; if (this.zm) { if (this.zm.off) this.zm = null; else this._zoom(S, 0, true); }
    pl.h.yaw = S.yaw0; pl.crouch = !!P.crouch; if (pl.hidden) R.x.leave(); if (pl.cancelAction) pl.cancelAction(); pl.cine = true; pl.speedNow = 0; pl.aimT = 0; const I = R.input; I.toggles.aim = I.toggles.sprint = false; I.held = {}; I.move.x = I.move.y = 0; D.handT = 0; D.nudge = null;
    R.hud.closePanels(); this.mask(P.mask || {}, true); document.body.classList.add('dpeep'); if (this.elH) { this.elH.textContent = S.hold ? '' : 'MOVE TO STEP BACK'; this.elH.classList.toggle('on', !S.hold); }
    this._tell(S.id, true); return true;
  }
  exit(quiet) {
    const R = this.raid, D = this.D, pl = R.player, S = this.pp, cam = R.gfx.camera; if (!S) return; this.pp = null; this.gz = null; pl.cine = false; pl.camYaw = S.camYaw; pl.camPitch = S.camPitch; pl.crouch = S.crouch || !!S.P.crouch; pl.h.root.visible = true; pl.camF = undefined; pl.camSide = undefined; R.input.pressed = {};
    this.mask(null); document.body.classList.remove('dpeep'); if (this.elH) this.elH.classList.remove('on');
    if (!quiet && !D.cs) { const C = D.cine; C.hbP.copy(cam.position); C.hbQ.copy(cam.quaternion); C.hbDur = 0.35; D.handT = 0.35; } this._tell(S.id, false);
  }
  _tell(id, on) { const D = this.D, R = this.raid; if (D.host) D.emit('event', (on ? 'peep:' : 'unpeep:') + id); else if (R.coop) R.coop.send('dir', { k: 'pp', id, on: on ? 1 : 0 }, R.coop.hostPeer); }
  // peep.look: the eye at the crack is turned gently to what matters, inside the place's own pan and tilt, and stays with it if it moves. Any look of the player's own wins for two seconds. now: a skip, or the moment it was ordered long ago: already there.
  look(p, now) {
    const S = this.pp; if (p.free && S && S.hold) { S.hold = false; S.free = S.t; if (this.elH) { this.elH.textContent = 'MOVE TO STEP BACK'; this.elH.classList.add('on'); } }
    if (p.at === null || p.off) { this.gz = null; return; } if (p.at === undefined && !(p.fov > 0)) return;
    this.gz = { at: p.at, up: +p.up || 0, fov: p.fov > 0 ? clamp(+p.fov, 12, 90) : 0, k: 3 / clamp(+p.t || 3, 0.3, 60), pan: p.pan > 0 ? Math.min(1.5, p.pan) : 0, tilt: p.tilt > 0 ? Math.min(1, p.tilt) : 0, ramp: 0, own: 0, now: !!now }; if (now && S) this._gaze(S, 0, false);
  }
  _gaze(S, dt, own) {
    const G = this.gz, P = S.P.pos; if (G.pan) S.pan = Math.max(S.pan, G.pan); if (G.tilt) S.tilt = Math.max(S.tilt, G.tilt); if (own) { G.own = 2; G.ramp = 0; } else G.own -= dt; if (G.own > 0) return;
    G.ramp = Math.min(1, G.ramp + dt / 1.2); const k = G.now ? 1 : 1 - Math.exp(-dt * G.k * G.ramp); G.now = false; if (G.fov) S.fov += (G.fov - S.fov) * k; if (G.at === undefined || !this.D.pt(G.at, _a)) return;
    const dx = _a.x - P[0], dz = _a.z - P[2]; let dy = Math.atan2(dx, dz) - S.yaw0; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); S.yaw += (clamp(dy, -S.pan, S.pan) - S.yaw) * k; S.pit += (clamp(Math.atan2(_a.y + G.up - P[1], Math.hypot(dx, dz)) - S.pit0, -S.tilt, S.tilt) - S.pit) * k;
  }
  // peep.zoom: the lens at every crack eased to `fov`, and the middle of the allowed look eased round to `at` (no further than the place's own pan and tilt), so the stick still moves about it. It stands until `off`, for whoever comes to the crack later too: they find it done.
  zoom(p, now) { const S = this.pp, k = 3 / clamp(+p.t || 3, 0.3, 60); if (p.off) { if (this.zm && !now && S) { this.zm = { off: true, fov: 0, k, n: 0 }; } else { this.zm = null; if (S && now) { S.fov = S.P.fov || 45; S.yaw0 = S.yb; S.pit0 = S.pb; } } return; } this.zm = { off: false, fov: p.fov > 0 ? clamp(+p.fov, 12, 90) : 0, at: p.at, up: +p.up || 0, k, n: 0 }; if (now && S) this._zoom(S, 0, true); }
  _zoom(S, dt, now) { const Z = this.zm, P = S.P, G = this.gz; Z.n += dt; const k = now ? 1 : (1 - Math.exp(-dt * Z.k)) * Math.min(1, Z.n / 0.8), f = Z.fov || P.fov || 45; if (!(G && G.fov && G.own <= 0)) S.fov += (f - S.fov) * k; let ty = 0, tp = 0;
    if (Z.at !== undefined && this.D.pt(Z.at, _a)) { const dx = _a.x - P.pos[0], dz = _a.z - P.pos[2], dy = Math.atan2(dx, dz) - S.yb; ty = clamp(Math.atan2(Math.sin(dy), Math.cos(dy)), -S.pan, S.pan); tp = clamp(Math.atan2(_a.y + Z.up - P.pos[1], Math.hypot(dx, dz)) - S.pb, -S.tilt, S.tilt); }
    S.yaw0 += (S.yb + ty - S.yaw0) * k; S.pit0 += (S.pb + tp - S.pit0) * k; if (Z.off && Math.abs(S.fov - f) < 0.05 && Math.abs(S.yaw0 - S.yb) < 1e-3) this.zm = null; }
  // nudge fov: the runner's own lens drawn in to a part of itself while they keep still (player.js multiplies its lens by lensK)
  setLens(k, hold) { this.ln = { k: clamp(k, 0.3, 1.3), t: clamp(hold, 0.2, 120), w: this.ln ? this.ln.w : 0 }; }
  _lens(dt) { const Z = this.ln, p = this.raid.player, I = this.raid.input; Z.t -= dt; if (Math.abs(I.lookX) + Math.abs(I.lookY) > 0.002 || (p.speedNow || 0) > 0.6 || p.dead) Z.t = 0; Z.w = p.cine ? 0 : Z.t > 0 ? Math.min(1, Z.w + dt / 1.8) : Z.w - dt / 1.2; if (Z.w <= 0) { this.ln = null; p.lensK = 1; return; } p.lensK = 1 - (1 - Z.k) * Z.w * Z.w * (3 - 2 * Z.w); }
  // the stalk's own light (tripod.probe light: true): the machine's one searchlight, lent. Nothing is added to the scene; tripod.js sets the spot and the cone afresh every frame, so letting go is only not writing them.
  stalkLight(id, o) { const L = this.sl || (this.sl = {}); if (o) L[id] = { look: o.look, col: o.col, T: null, ang: 0, pen: 0 }; else if (L[id]) { this._slBack(L[id]); delete L[id]; } }
  stalkLook(id, v) { if (this.sl && this.sl[id] && v) this.sl[id].look = v; }
  _slBack(q) { if (q.T && q.T.spot) { q.T.spot.angle = q.ang; q.T.spot.penumbra = q.pen; } q.T = null; }
  _stalks() { for (const id of Object.keys(this.sl)) { const q = this.sl[id], T = this.D.tripod(id); if (!T || T.state === 'dead') { if (q.T) { this._slBack(q); delete this.sl[id]; } continue; } if (!T.probeT || !T.spot) continue; if (q.T !== T) { this._slBack(q); q.T = T; q.ang = T.spot.angle; q.pen = T.spot.penumbra; }
    const t = T.probeT, S = T.spot, y = T.group.position.y; if (T.probe.mode === 'idle') { S.angle = q.ang; S.penumbra = q.pen; continue; } if (q.look) _c.copy(q.look); else _c.set(0, 0, 4).applyQuaternion(t.head.getWorldQuaternion(_q)).add(t.tip); if (T.puppet && q.look) { if (!t.look) t.look = { x: 0, y: 0, z: 0 }; t.look.x = q.look.x; t.look.y = q.look.y - 1; t.look.z = q.look.z; } /* (a guest hears where the head is, not where it looks) */
    const d = Math.max(0.6, t.tip.distanceTo(_c)); S.position.copy(t.tip); S.position.y -= y; S.target.position.copy(_c); S.target.position.y -= y; S.target.updateMatrixWorld(); S.angle = 0.42; S.penumbra = 0.7; S.intensity = Math.min(420, 42 * Math.pow(d, 1.6)) * T.dimK; /* (as bright on what it rests on from one metre as from four: a lamp held close, not a searchlight) */ if (q.col) S.color.setRGB(q.col[0], q.col[1], q.col[2]); T.cone.material.uniforms.power.value *= 0.15; if (t.cone) { t.cone.visible = true; if (q.col) t.cone.material.uniforms.col.value.copy(S.color); } } }
  // player.js hands the body over while `cine` is set: this is the peep's turn of it
  locked(pl, dt, input) {
    const R = this.raid, W = R.world, h = pl.h, S = this.pp, P = S.P, cam = R.gfx.camera;
    const mv = Math.hypot(input.move.x, input.move.y), out = (!S.hold && S.t > S.free + 0.45 && (mv > 0.35 || input.pressed.interact || input.pressed.crouch || input.pressed.jump)) || (S.max > 0 && S.t >= S.max);
    S.yaw = clamp(S.yaw - input.lookX * 0.55, -S.pan, S.pan); S.pit = clamp(S.pit - input.lookY * 0.55, -S.tilt, S.tilt); S.t += dt; if (this.zm) this._zoom(S, dt, false); if (this.gz) this._gaze(S, dt, Math.abs(input.lookX) + Math.abs(input.lookY) > 0.002);
    for (const k in input.pressed) if (k !== 'pause') input.pressed[k] = false; input.move.x = input.move.y = 0;
    const fy = W.floorAt(pl.pos.x, pl.pos.z, pl.pos.y); pl.pos.y = pl.pos.y > fy ? Math.max(fy, pl.pos.y - 12 * dt) : fy; pl.speedNow = 0; h.speed = 0; h.sprint = false; h.aiming = false; h.alert = false; h.reloading = false; h.crouch = pl.crouch; h.reverse = false; h.update(dt); pl.indoor = W.isIndoor(pl.pos.x, pl.pos.z); pl.hurtT = Math.max(0, pl.hurtT - dt * 0.9); pl.aimT = 0;
    const yaw = S.yaw0 + S.yaw, pit = S.pit0 + S.pit, cp = Math.cos(pit); if (Math.abs(cam.fov - S.fov) > 0.01) { cam.fov = S.fov; cam.updateProjectionMatrix(); }
    cam.position.set(P.pos[0], P.pos[1], P.pos[2]); cam.up.set(0, 1, 0); cam.rotation.set(0, 0, 0); cam.lookAt(_a.set(P.pos[0] + Math.sin(yaw) * cp, P.pos[1] + Math.sin(pit), P.pos[2] + Math.cos(yaw) * cp)); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    R.audio.setListener(cam.position, yaw + Math.PI); h.root.visible = cam.position.distanceToSquared(_c.set(pl.pos.x, pl.pos.y + 1.2, pl.pos.z)) > 1.4;
    // the opening stays where the wall is: as the eye swings, the hole slides the other way across the view
    if (this.elM) this.elM.style.transform = `translate(${(S.yaw / Math.max(0.05, S.pan) * 3.2).toFixed(2)}%,${(-S.pit / Math.max(0.05, S.tilt) * 2.2).toFixed(2)}%)`;
    if (out) this.exit(false);
  }
  // the mask: everything but the opening is the dark of the wall. Drawn once per shape on a small canvas (soft, ragged edge), stretched over the screen.
  mask(m, on) {
    if (!this.elM) { let st = document.getElementById('dc-css3'); if (!st) { st = document.createElement('style'); st.id = 'dc-css3'; st.textContent = CSS; document.head.appendChild(st); } this.elM = document.createElement('div'); this.elM.id = 'dc-peep'; document.body.appendChild(this.elM); this.elH = document.createElement('div'); this.elH.id = 'dc-peephint'; document.body.appendChild(this.elH); }
    if (!m || on === false) { this.elM.classList.remove('on'); return; }
    const kind = m.kind || 'slot', w = clamp(+m.w || 0.6, 0.08, 0.98), hh = clamp(+m.h || 0.3, 0.06, 0.98), rag = clamp(m.ragged ?? 0.4, 0, 1), seed = (m.seed | 0) || 1, bars = Math.max(0, Math.min(12, m.bars | 0)), tint = typeof m.tint === 'string' && /^#[0-9a-f]{3,8}$/i.test(m.tint) ? m.tint : typeof m.tint === 'number' ? '#' + (m.tint & 0xffffff).toString(16).padStart(6, '0') : '#050403', key = [kind, w, hh, rag, seed, bars, tint].join('|');
    if (key !== this.maskKey) { this.maskKey = key; let url = this.maskUrl[key]; if (!url) {
      const cv = document.createElement('canvas'), CW = cv.width = 384, CH = cv.height = 216, x = cv.getContext('2d'); let s = seed * 9301 + 49297; const rnd = () => ((s = (s * 233280 + 12345) % 2147483647) / 2147483647);
      // the hole, as a ragged outline (the element overhangs the screen by 8 % a side so it can slide: the hole is drawn for the middle 100/116)
      const k = 1 / 1.16, cx = CW / 2, cy = CH / 2, rx = CW * w * k / 2, ry = CH * hh * k / 2, N = 56, pts = [];
      for (let i = 0; i < N; i++) { const a = i / N * 6.2832, ca = Math.cos(a), sa = Math.sin(a); let px, py; if (kind === 'gap') { const r = 1 / Math.pow(Math.pow(Math.abs(ca), 2.4) + Math.pow(Math.abs(sa), 2.4), 1 / 2.4); px = ca * r * rx * (0.8 + 0.3 * Math.sin(a * 2 + seed)); py = sa * r * ry; } else if (kind === 'arch') { const r = sa < 0 ? 1 : 1 / Math.max(Math.abs(ca), Math.abs(sa)); px = ca * r * rx; py = sa * r * ry; } else { const r = 1 / Math.pow(Math.pow(Math.abs(ca), 7) + Math.pow(Math.abs(sa), 7), 1 / 7); px = ca * r * rx; py = sa * r * ry; }
        const j = rag * (kind === 'window' ? 0.25 : 1) * (rnd() - 0.5) * Math.min(rx, ry) * 0.55; pts.push(cx + px + ca * j, cy + py + sa * j); }
      x.fillStyle = tint; x.fillRect(0, 0, CW, CH); x.globalCompositeOperation = 'destination-out'; x.filter = `blur(${(2 + 5 * (1 - rag * 0.5)).toFixed(1)}px)`; x.beginPath(); x.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) x.lineTo(pts[i], pts[i + 1]); x.closePath(); x.fill(); x.filter = 'none';
      x.globalCompositeOperation = 'source-over'; x.fillStyle = tint; if (bars) { if (kind === 'slats') for (let i = 1; i <= bars; i++) { const y = cy - ry + 2 * ry * i / (bars + 1) + (rnd() - 0.5) * 3; x.fillRect(0, y - ry * 0.5 / (bars + 1), CW, ry / (bars + 1) + rnd() * 2); } else for (let i = 1; i <= bars; i++) { const bx = cx - rx + 2 * rx * i / (bars + 1); x.fillRect(bx - 3, 0, 6, CH); } if (kind === 'window' && bars) x.fillRect(0, cy - 3, CW, 6); }
      try { url = this.maskUrl[key] = cv.toDataURL('image/png'); } catch (e) { url = ''; } }
      this.elM.style.backgroundImage = url ? `url(${url})` : 'none'; }
    this.elM.style.transform = 'none'; this.elM.classList.add('on');
  }
  // { peep: 'id' | true, t, at, cone }: someone has had an eye to it for t seconds (the host's own eye must also be turned to `at`)
  test(c, st) {
    const S = this.pp, want = c.peep, t = c.t || 0, D = this.D; let ok = !!S && (want === true || S.id === want) && S.t >= (c.at !== undefined ? 0 : t);
    if (ok && c.at !== undefined) { if (!st || !D.pt(c.at, _a)) return false; const cam = this.raid.gfx.camera; _b.subVectors(_a, cam.position); const d = _b.length() || 1; cam.getWorldDirection(_c); const on = _c.dot(_b) / d > Math.cos((c.cone || 12) * Math.PI / 180); st.lookT = on ? st.lookT + 0.25 : Math.max(0, st.lookT - 0.5); ok = st.lookT >= (t || 1.5); if (ok) st.lookT = 0; }
    if (ok) return true; if (want === false) return !S && !this.gp.size; for (const g of this.gp.values()) if ((want === true || g.id === want) && D.rt - g.t0 >= t) return true; return false;
  }
  fromGuest(d, from) { if (d.k !== 'pp' || typeof d.id !== 'string' || d.id.length > 32) return false; if (d.on) { this.gp.set(from, { id: d.id, t0: this.D.rt }); this.D.emit('event', 'peep:' + d.id); } else if (this.gp.delete(from)) this.D.emit('event', 'unpeep:' + d.id); return true; }

  // ------------------------------------------------------------ per frame
  // ---- a civilian's HUD (hud: 'plain' on the mission, or { a: 'hud', profile: 'plain' }): nothing about weapons until there is one. No crosshair and no weapon box ("Unarmed") while unarmed; no knife line
  // ("NO KNIFE") and no SELF-REVIVE pip until the runner has had a kit (a gun, or a knife that cuts). Objective, captions, health and stamina are untouched. Two body classes; hud.js is not touched.
  setBare(t) { const on = t > 0; this.bare = on ? t : 0; if (on && !document.getElementById('dc-css7')) { const st = document.createElement('style'); st.id = 'dc-css7'; st.textContent = ['.h-vitals', '.h-weapon', '#cross', '#compass', '#guide', '#detect', '#detectlabel', '#attn', '#b-bag', '#b-pause'].map((s) => 'body.dbare ' + s).join() + '{visibility:hidden!important}'; document.head.appendChild(st); } document.body.classList.toggle('dbare', on); }
  // the low sun turned down (world … sun: 0..1): the directional light alone, over `dur`; held against whatever sets the environment again meanwhile
  sunTo(k, dur, age) { const S = this.su, a = S ? S.k : 1; k = clamp(k, 0, 1); if (!S && k === 1) return; this.su = { a, b: k, k: a, t: age, d: dur }; this._sun(0); }
  _sun(dt) { const S = this.su, g = this.raid.gfx; S.t += dt; const u = S.d > 0 ? Math.min(1, S.t / S.d) : 1; S.k = S.a + (S.b - S.a) * u * u * (3 - 2 * u); if (g.env) g.sun.intensity = g.env.sunI * S.k; if (u === 1 && S.b === 1) this.su = null; }
  _plain() { const p = this.raid.player, armed = !!p.weapon; if (armed || (p.knife && p.knife.hp > 0)) this.hadKit = true; const a = !!this.plain && !armed, b = !!this.plain && !this.hadKit; if (a === !!this.plA && b === !!this.plB) return;
    if (!document.getElementById('dc-css4')) { const st = document.createElement('style'); st.id = 'dc-css4'; st.textContent = 'body.dplain #cross,body.dplain #wname,body.dplain #ammo{visibility:hidden!important}body.dplain2 #knife,body.dplain2 #pip{visibility:hidden!important}'; document.head.appendChild(st); }
    this.plA = a; this.plB = b; document.body.classList.toggle('dplain', a); document.body.classList.toggle('dplain2', b); }
  update(dt) {
    const D = this.D, R = this.raid, c = D.coop; this.ldt = dt; if (this.ln) this._lens(dt); if (this.su) this._sun(dt); if (this.bare > 0 && (this.bare -= dt) <= 0) this.setBare(0); if (this.lf) { const I = R.input; I.move.x = I.move.y = 0; I.pressed.jump = false; I.pressed.crouch = false; I.pressed.interact = false; } // (in the claw: nothing the feet can do)
    if (this.plain === undefined) this.plain = !!(R.mission && R.mission.hud === 'plain'); if (this.plain || this.plA || this.plB) this._plain();
    if (this.pp && (R.player.dead || R.over)) this.exit(true);
    if (this.gp.size && c) for (const k of this.gp.keys()) if (!c.partners.has(k)) this.gp.delete(k);
    // dark machines (folded, dead on their feet): the host says which; every device keeps their lamps out, puppets included
    if ((this.dkT -= dt) <= 0) { this.dkT = 0.5; if (D.host) { let sig = ''; for (const T of R.tripods) if (T.dark) sig += T.id + ','; if (sig !== this.dkSig) { this.dkSig = sig; if (c) D._send({ k: 'dk', a: sig ? sig.split(',').filter(Boolean).map(Number) : [] }); } }
      this.darks.length = 0; for (const T of R.tripods) if (T.dark && T.state !== 'dead') this.darks.push(T);
      for (let i = this.lod.length - 1; i >= 0; i--) { const q = this.lod[i], T = D.tripod(q.id); if (T) { setLod(T, q.lod); this.lod.splice(i, 1); } else if (++q.n > 240) this.lod.splice(i, 1); } }
    if ((this.bT -= dt) <= 0) { this.bT = 2; this.budget(true); }
  }
  // ---- a machine that wades: the whole machine (hull, legs, lamps) is drawn so far down, eased; its own idea of where it stands does not change
  setWade(id, depth, t, water) { const W = this.wade || (this.wade = {}), w = W[id] || (W[id] = { d: 0, to: 0, v: 1, water: null, n: 0 }); w.to = Math.max(0, Math.min(12, +depth || 0)); w.v = Math.abs(w.to - w.d) / Math.max(0.05, t ?? 1.5); if (!(t > 0)) w.d = w.to; if (water !== undefined) w.water = typeof water === 'number' ? water : null; }
  _wade(dt) { const D = this.D, R = this.raid, W = this.wade; for (const id of Object.keys(W)) { const w = W[id], T = D.tripod(id); if (!T) { if (++w.n > 3600) delete W[id]; continue; } if (T.state === 'dead') { T.group.position.y = 0; delete W[id]; continue; } w.d += Math.max(-w.v * dt, Math.min(w.v * dt, w.to - w.d)); T.group.position.y = -w.d; if (w.d <= 0 && w.to <= 0) { T.group.position.y = 0; delete W[id]; continue; }
      if (w.water !== null && T.legs && w.d > 0.3 && (w.fT = (w.fT || 0) - dt) <= 0) { w.fT = 0.22; const L = T.legs[(w.k = ((w.k | 0) + 1) % T.legs.length)], f = L && L.foot; if (f) { const a = Math.random() * 6.283, mv = T.speed > 0.3 ? 1.6 : 0.5; R.fx.smoke.spawn(f.x + Math.cos(a) * 0.9, w.water + 0.15, f.z + Math.sin(a) * 0.9, Math.cos(a) * mv, 0.25 + mv * 0.5, Math.sin(a) * mv, 1.5, 1.3 + mv * 0.5, 0.8, 0.84, 0.86, 0.3, 1.8, -0.15, 0.6); } } } } // (foam at the water line, one leg at a time)
  // ---- the runner is lifted by a machine, by the script: carried up to the basket and held there (the camera stays theirs). Each device lifts its own runner.
  liftMe(T, dur, struggle) { const p = this.raid.player; this.lf = T ? { T, t: 0, dur: Math.max(0.5, dur || 6), x: p.pos.x, y: p.pos.y, z: p.pos.z, s: !!struggle } : null; if (!T) { p.vy = 0; p.fallFrom = p.pos.y; this.raid.hud.progress(null); } else this.raid.audio.play('hurt_thud', { vol: 0.7 }); }
  _lift(dt) { const F = this.lf, R = this.raid, p = R.player, T = F.T; if (p.dead || R.over || T.state === 'dead') { this.lf = null; return; } F.t += dt; const u = Math.min(1, F.t / F.dur), e = u * u * (3 - 2 * u); cagePoint(T, _c); _c.y += T.group.position.y;
    p.pos.set(F.x + (_c.x - F.x) * e * e, F.y + (_c.y - 1.2 - F.y) * e, F.z + (_c.z - F.z) * e * e); p.vy = 0; p.fallFrom = p.pos.y; p.h.root.position.copy(p.pos); if (!T.puppet && T.tents && T.tents[0]) { _c.copy(p.pos); _c.y += 1; T.tents[0].setGoal(u < 1 ? _c : null); }
    if (F.s) { R.hud.progress(1, 'TAP FIRE — TEAR LOOSE'); if (R.input.pressed.fire) { p.h.flinch(); R.gfx.addShake(0.12); } } }
  // ---- small sounds of an ordinary evening, synthesised from the game's own voices (no assets). Loops are a schedule of short notes, so "off" cuts them dead.
  snd(kind, on, at, vol) { const S = this.snds || (this.snds = {}); if (!on) { delete S[kind]; return; } S[kind] = { at: at ? { x: at.x, y: at.y, z: at.z } : null, t: 0, n: 0, v: Math.max(0, Math.min(2, vol)) }; }
  _far(at) { const p = this.raid.player.pos; return at || _b.set(p.x + 38, 2, p.z + 26); } // (no place given: somewhere off over the roofs)
  _snds(dt) { const A = this.raid.audio, S = this.snds; for (const k of Object.keys(S)) { const s = S[k]; if ((s.t -= dt) > 0) continue; const at = this._far(s.at);
      if (k === 'dogs') { const n = s.n++ % 4; s.t = n === 3 ? 1.3 + Math.random() * 2.8 : 0.2 + Math.random() * 0.14; if (n < 3) A.whine(at, { f0: 500 + Math.random() * 140, f1: 290, type: 'sawtooth', nz: 0.5, n0: 1500, n1: 700, dur: 0.13, max: 300, vol: 0.55 * s.v }); }
      else { s.t = 0.5; const hi = s.n++ % 2; A.whine(at, { f0: hi ? 1150 : 870, f1: hi ? 1150 : 870, type: 'square', dur: 0.47, max: 240, vol: 0.4 * s.v }); } } }
  shot(kind, at, vol) { const R = this.raid, A = R.audio, pos = this._far(at).clone ? this._far(at).clone() : { ...this._far(at) }, v = Math.max(0, Math.min(2, vol)), later = (ms, f) => setTimeout(() => { if (!R.disposed && !this.D.dead) f(); }, ms);
    if (kind === 'sneeze') { A.whine(pos, { nz: 0.8, n0: 900, n1: 2600, dur: 0.16, max: 50, vol: 0.45 * v }); later(230, () => A.whine(pos, { nz: 1.3, n0: 3400, n1: 1000, q: 0.7, f0: 420, f1: 180, type: 'sawtooth', dur: 0.22, max: 70, vol: 0.95 * v })); }
    else { A.whine(pos, { nz: 0.7, n0: 170, n1: 110, nt: 'lowpass', dur: 0.9, max: 70, vol: 0.5 * v }); for (let i = 0; i < 9; i++) later(i * 75 + Math.random() * 40, () => A.clang(pos, { rate: 2.1 + Math.random() * 1.1, dur: 0.07, max: 45, vol: 0.16 * v })); } }
  // ---- a canister SEEN in the air: a dark shell on an arc with a thin trail, bursting into the smoke where it lands (every device flies its own from the same moment). r / life: a small cloud instead of the full Pall.
  can(from, at, fly, o) { const R = this.raid; if (!this.cg) { this.cg = new THREE.SphereGeometry(0.26, 8, 6); this.cg.scale(1, 1, 1.5); this.cm = new THREE.MeshBasicMaterial({ color: 0x0c0a0a }); } const m = new THREE.Mesh(this.cg, this.cm); m.name = 'dir-can'; m.position.set(from.x, from.y + 2, from.z); R.gfx.scene.add(m); (this.cans || (this.cans = [])).push({ m, ax: from.x, ay: from.y + 2, az: from.z, bx: at.x, by: at.y, bz: at.z, t: 0, fly: Math.max(0.6, fly), o });
    R.audio.thud(_b.set(from.x, from.y + 2, from.z), { max: 260, rate: 1.6, vol: 0.8 }); R.audio.whine(_b.set(at.x, at.y + 3, at.z), { f0: 1900, f1: 520, dur: Math.max(0.6, fly), max: 150, vol: 0.7 }); }
  cloud(at, o) { const R = this.raid; if (o && (o.r || o.life)) R.x.clouds.push({ x: at.x, y: at.y + 1, z: at.z, r: Math.max(1.5, Math.min(12, o.r || 6)), t: Math.max(1, Math.min(60, o.life || 15)), e: 10, pall: true, up: true, fy: at.y, crowd: !!o.crowd }); else R.x.pall({ x: at.x, z: at.z }, 0); }
  _cans(dt) { const R = this.raid, L = this.cans; for (let i = L.length - 1; i >= 0; i--) { const c = L[i]; c.t += dt; const k = Math.min(1, c.t / c.fly); c.m.position.set(c.ax + (c.bx - c.ax) * k, c.ay + (c.by + 0.3 - c.ay) * k + Math.sin(k * Math.PI) * (6 + c.fly * 4.5), c.az + (c.bz - c.az) * k); c.m.rotation.x += dt * 9;
      if (Math.random() < dt * 30) R.fx.smoke.spawn(c.m.position.x, c.m.position.y, c.m.position.z, 0, 0.2, 0, 0.7, 1.4, 0.05, 0.05, 0.05, 0.6, 1.2, 0, 0.4); if (k >= 1) { R.gfx.scene.remove(c.m); L.splice(i, 1); this.cloud({ x: c.bx, y: c.by, z: c.bz }, c.o); } } }
  // ---- birds going up (crows off the green, off a roof): n dark birds lift from the place, turn over it, and come down again (settle) or go off and are gone. One draw call a flock; each device flies its own.
  birds(id, at, n, dur, r, settle) { const R = this.raid, L = this.flk || (this.flk = []); const old = L.findIndex((f) => f.id === id); if (old >= 0) { if (L[old].done || L[old].t > 1) L[old].t = 0, L[old].done = false, L[old].dur = dur; return; } if (L.length >= 6) this._rmFlock(L[0]);
    if (!this.bg) { this.bg = new THREE.BufferGeometry(); this.bg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.16, 0.5, 0.16, -0.06, 0, 0, -0.1, 0, 0, 0.16, 0, 0, -0.1, -0.5, 0.16, -0.06], 3)); this.bm = new THREE.MeshBasicMaterial({ color: 0x0b0b0c, side: THREE.DoubleSide }); }
    const im = new THREE.InstancedMesh(this.bg, this.bm, n); im.frustumCulled = false; im.name = 'dir-birds'; R.gfx.scene.add(im); const b = []; for (let i = 0; i < n; i++) b.push([(Math.random() - 0.5) * r * 0.5, (Math.random() - 0.5) * r * 0.5, Math.random() * 6.283, 0.8 + Math.random() * 0.5, Math.random()]);
    L.push({ id, im, b, x: at.x, y: at.y, z: at.z, t: 0, dur, r, settle, dir: Math.random() * 6.283, done: false }); R.audio.whine(_b.set(at.x, at.y + 2, at.z), { nz: 0.7, n0: 2400, n1: 900, dur: 0.7, max: 90, vol: 0.35 }); }
  _rmFlock(F) { const L = this.flk, i = L.indexOf(F); if (i >= 0) L.splice(i, 1); this.raid.gfx.scene.remove(F.im); F.im.dispose(); }
  _birds(dt) { const sm = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }; for (let q = this.flk.length - 1; q >= 0; q--) { const F = this.flk[q]; if (F.done) continue; F.t += dt; const t = F.t, M = F.im.instanceMatrix.array, end = F.dur, tail = Math.max(0, t - (end - 3));
      for (let i = 0; i < F.b.length; i++) { const b = F.b[i], o = i * 16, k = sm(t / 2.5) * (F.settle ? 1 - sm(tail / 3) : 1), a = b[2] + t * (0.7 + b[4] * 0.5), rad = F.r * (0.35 + b[4] * 0.65) * k, off = F.settle ? 0 : tail * tail * 4, size = b[3] * (F.settle ? 1 : 1 - sm((tail - 1) / 2)), yaw = k > 0.03 ? a + Math.PI / 2 : b[2], c = Math.cos(yaw), s = Math.sin(yaw), flap = k > 0.03 ? Math.sin(t * (13 + b[4] * 5) + b[2] * 5) : 0.5;
        M[o] = c * size; M[o + 1] = 0; M[o + 2] = -s * size; M[o + 3] = 0; M[o + 4] = 0; M[o + 5] = size * flap; M[o + 6] = 0; M[o + 7] = 0; M[o + 8] = s * size; M[o + 9] = 0; M[o + 10] = c * size; M[o + 11] = 0; M[o + 12] = F.x + b[0] + Math.sin(a) * rad + Math.cos(F.dir) * off; M[o + 13] = F.y + 0.12 + (7 + b[4] * 8) * k + Math.sin(t * 2 + b[2]) * 0.5 * k + off * 0.3; M[o + 14] = F.z + b[1] + Math.cos(a) * rad + Math.sin(F.dir) * off; M[o + 15] = 1; }
      F.im.instanceMatrix.needsUpdate = true; if (t >= end) { if (F.settle) F.done = true; /* (sitting where they began: a second `birds` with the same id sends them up again) */ else this._rmFlock(F); } } }
  late() { const dt = this.ldt || 1 / 60; if (this.snds) this._snds(dt); if (this.cans && this.cans.length) this._cans(dt); if (this.flk && this.flk.length) this._birds(dt); if (this.wade) this._wade(dt); if (this.sl) this._stalks(); if (this.lf) this._lift(dt);
    for (const T of this.darks) { if (T.state === 'dead') continue; if (T.emit) T.emit.emissiveIntensity = 0; if (T.eyeMat) T.eyeMat.emissiveIntensity = 0; if (T.spot) T.spot.intensity = 0; if (T.cone) T.cone.material.uniforms.power.value = 0; if (T.probeT && T.probeT.cone) T.probeT.cone.visible = false; /* (the haze goes with the lamp; tripod.js sets all of these afresh every frame, so a lit machine has them back) */ } }
  onNet(d) { if (d.k === 'dk' && Array.isArray(d.a) && d.a.length <= 40) { for (const T of this.raid.tripods) T.dark = d.a.includes(T.id); this.dkT = 0; return true; } if (d.k === 'kt' && !this.kit && Array.isArray(d.keep) && d.keep.length <= 12) { this.strip({ keep: d.keep.filter((s) => typeof s === 'string' && s.length <= 24), gone: !!d.g }, true); return true; } return false; }
  sendInit(to) { const D = this.D; if (this.dkSig) D._send({ k: 'dk', a: this.dkSig.split(',').filter(Boolean).map(Number) }, to); if (this.cpk && this.kit) D._send({ k: 'kt', keep: this.cpk.keep, g: this.cpk.gone ? 1 : 0 }, to); }
  // ------------------------------------------------------------ the budget: what is on screen against what a phone can draw
  budget(say) {
    const D = this.D, R = this.raid, cam = R.gfx.camera.position, L = this.lim, o = { machines: 0, crowd: 0, lights: 0, props: 0, emitters: 0 };
    for (const T of R.tripods) { if (T.state === 'dead' && T.landed) continue; const d = Math.hypot(T.pos.x - cam.x, T.pos.z - cam.z); const lod = typeof T.lod === 'number' ? T.lod : typeof T.lodNow === 'number' ? T.lodNow : d < 170 ? 0 : 1; if (lod === 0 && d < 260 && (!T.group || T.group.visible !== false)) o.machines++; }
    for (const C of D.crowdL) if (!C.far) o.crowd += C.n - C.gone;
    for (const E of D.p.list) { if (E.attached || E.level) continue; /* (the level's own props are the level's budget) */ if ((E.x - cam.x) ** 2 + (E.z - cam.z) ** 2 > 200 * 200) continue; o.props++; for (const l of E.o.lights) if (l.level > 0.03) o.lights++; for (const e of E.o.emitters) if (e.on && e.kind !== 'shimmer' && e.kind !== 'none') o.emitters++; }
    if (say) for (const k of Object.keys(o)) if (o[k] > L[k] && !this.said[k]) { this.said[k] = 1; console.warn(`[director:budget] ${k}: ${o[k]} in view, budget ${L[k]} (${k === 'machines' ? 'Tripods at full detail within 260 m: give the far ones `lod: 2`, or fewer' : k === 'crowd' ? 'crowd figures drawn: despawn or thin a crowd' : k === 'lights' ? 'lit prop lights near the camera: only the nearest two get a real light' : k === 'props' ? 'set props within 200 m' : 'prop emitters running: 14 particles a frame are shared between them'})`); }
    return o;
  }
  dispose() { if (this.bare) this.setBare(0); if (this.su) { const g = this.raid.gfx; if (g.env) g.sun.intensity = g.env.sunI; this.su = null; } this.lf = null; this.sl = null; this.zm = null; this.ln = null; if (this.raid.player) this.raid.player.lensK = 1; this.snds = null; this.plain = false; if (this.plA || this.plB) { this.plA = this.plB = false; document.body.classList.remove('dplain', 'dplain2'); } if (this.flk) { for (const F of this.flk.slice()) this._rmFlock(F); this.flk = null; } if (this.bg) { this.bg.dispose(); this.bm.dispose(); this.bg = null; } if (this.cans) { for (const c of this.cans) this.raid.gfx.scene.remove(c.m); this.cans = null; } if (this.cg) { this.cg.dispose(); this.cm.dispose(); this.cg = null; } if (this.wade) { for (const id of Object.keys(this.wade)) { const T = this.D.tripod(id); if (T && T.group) T.group.position.y = 0; } this.wade = null; } if (this.pp) this.exit(true); if (this.kit) this.restore({}, true); for (const e of [this.elM, this.elH]) if (e) e.remove(); this.elM = this.elH = null; document.body.classList.remove('dpeep'); this.gp.clear(); this.darks.length = 0; this.lod.length = 0; }
}
// a machine's level of detail from a script: 0 full, 1, 2 far; 'auto' (or null) gives it back to distance. (tripod.js may not have forceLod yet: then nothing happens.)
export function setLod(T, lod) { const v = lod === 'auto' || lod === null || lod === undefined ? null : Math.max(0, Math.min(2, lod | 0)); try { if (typeof T.forceLod === 'function') T.forceLod(v); else if ('forceLod' in T) T.forceLod = v; else T.lodWant = v; } catch (e) { /* not there yet */ } }

export function moreLeaves(def, H) {
  const { num } = H;
  // the kit: each device strips or returns its own runner's (kept for a late joiner, who is stripped on arrival)
  def('kit.strip', (D, p) => { D.m.strip(p, false); if (D.m.kit) D.m.kit.set = false; }, { keep: true });
  def('kit.restore', (D, p, inst) => { D.m.restore(p, !!inst); }, { keep: true });
  def('kit.set', (D, p) => { D.m.set(p); if (D.m.kit) D.m.kit.set = true; }, { keep: true });
  // peeps: `peep` puts every runner's eye to it (hold: true = until `peep.exit`; t: seconds); with wait: true the script waits until they step back
  def('peep', (D, p, inst) => { if (inst) return; const M = D.m; if (!M.enter(String(p.id), { hold: !!p.hold, t: num(p.t, 0), place: p.place })) { H.warn('peep "' + p.id + '": no such peep here (world.peep), or the runner cannot'); return; } const S = M.pp; return { max: num(p.max, p.t > 0 ? p.t + 2 : 600), soft: true, done() { return M.pp !== S; }, ff() { if (M.pp === S) M.exit(true); } }; });
  def('peep.exit', (D) => { D.m.exit(false); });
  // { a: 'peep.look', at: ref, up?: 1, fov?: 50, t: 3, pan?, tilt? } : the eye at the crack eases to it and stays with it (at: null lets go); { free: true }: a held peep may be stepped back from now
  def('peep.look', (D, p, inst) => { D.m.look(p, inst); return inst || p.at === undefined || p.at === null ? undefined : num(p.t, 3); });
  // { a: 'peep.zoom', fov: 26, t: 3, at?: ref, up? } … { a: 'peep.zoom', off: true, t: 2 } : the lens at every crack, and the middle of its look; stands until off, for whoever comes later too
  def('peep.zoom', (D, p, inst) => { D.m.zoom(p, inst); return inst || !D.m.pp ? undefined : num(p.t, 3); }, { keep: true });
  def('peep.enable', (D, p) => { const on = p.on !== false && !p.off; if (p.id === undefined) { D.m.allOff = !on; D.m.off = {}; } else D.m.off[String(p.id)] = !on; }, { keep: true });
  def('peep.mask', (D, p) => { const M = D.m; if (p.off || p.on === false) { M.mask(null); return; } const P = p.id !== undefined ? M.peepOf(String(p.id)) : null; M.mask(P && P.mask ? P.mask : p, true); }, { keep: true });
  // { a: 'tripod.wade', id, depth: 3.2, t: 1.5, water?: -1.3 } : the machine stands that deep (0: back on the ground); water: the y of the surface, for foam at the legs
  def('tripod.wade', (D, p, inst) => { if (typeof p.id !== 'string') return; D.m.setWade(p.id, p.depth, inst ? 0 : num(p.t, 1.5), p.water); return inst ? undefined : num(p.t, 1.5) || undefined; }, { keep: true });
  def('tripod.lod',(D, p) => { const T = D.tripod(p.id); if (T) setLod(T, p.lod); else D.m.lod.push({ id: p.id, lod: p.lod, n: 0 }); }, { keep: true });
  // { a: 'canister', from: ref (a place, or an actor's id), at: ref, fly: 3, r?: 6, life?: 15, crowd?: true, wait? } : the shell is seen on its arc; it bursts into the full Pall, or with r / life into a small cloud (crowd: true lets that take followers)
  def('canister', (D, p, inst, age) => { const a = p.from !== undefined ? H.P3(D, p.from) : null, b = H.P3(D, p.at); if (!b) return; if (D.raid.world.gY && (!Array.isArray(p.at) || p.at.length < 3)) b.y = D.raid.world.gY(b.x, b.z); const fly = Math.max(0.6, num(p.fly, 3)), o = p.r || p.life ? { r: p.r, life: p.life, crowd: p.crowd } : null; if (inst || !a || age >= fly) { if (age < 40) D.m.cloud(b, o); return; } D.m.can(a, b, fly, o); if (age > 0) D.m.cans[D.m.cans.length - 1].t = age; return H.timer(fly - age); });
  // { a: 'birds', at: ref, id?: 'crows', n: 14, t: 10, r: 14, settle: true } : birds lift from the place, turn over it for t seconds and settle again (settle: false: they go off and are gone). The same id again sends a settled flock up again.
  def('birds', (D, p, inst, age) => { const v = H.P3(D, p.at); if (!v) return; if (D.raid.world.gY && (!Array.isArray(p.at) || p.at.length < 3)) v.y = D.raid.world.gY(v.x, v.z); const settle = p.settle !== false, dur = Math.max(4, Math.min(60, num(p.t, 10))); if ((inst || age >= dur) && !settle) return; D.m.birds(String(p.id ?? 'birds'), v, Math.max(1, Math.min(40, p.n | 0 || 14)), dur, Math.max(3, Math.min(60, num(p.r, 14))), settle); const F = D.m.flk.find((f) => f.id === String(p.id ?? 'birds')); if (F && (inst || age > 0)) F.t = inst ? dur : Math.min(dur, age); }, { keep: true });
  // { a: 'dust', at: [x, y, z], r: 2.5, t: 3, n: 40 } : plaster sifting down from a ceiling: pale motes let go from that height inside r over t seconds, drifting down; harmless, silent, every device its own (a skip shows none)
  def('dust', (D, p, inst, age) => { const v = H.P3(D, p.at); if (!v || inst) return; const r = Math.max(0.2, Math.min(12, num(p.r, 2.5))), dur = Math.max(0.2, Math.min(30, num(p.t, 3))), n = Math.max(1, Math.min(200, p.n | 0 || 40)), sm = D.raid.fx.smoke; if (age >= dur) return; let t = age, made = Math.floor(n * age / dur);
    return { max: dur + 1, done(dt) { t += dt; const want = Math.min(n, Math.floor(n * t / dur)), cam = D.raid.gfx.camera.position; for (; made < want; made++) { let x = 0, z = 0, k = 0; do { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * r; x = v.x + Math.cos(a) * d; z = v.z + Math.sin(a) * d; } while (Math.hypot(x - cam.x, z - cam.z) < 1.6 && ++k < 8); if (k >= 8) continue; /* (never down past the lens: a mote at arm's length is a white disc) */ sm.spawn(x, v.y - Math.random() * 0.15, z, (Math.random() - 0.5) * 0.25, -0.15 - Math.random() * 0.3, (Math.random() - 0.5) * 0.25, 0.035 + Math.random() * 0.045, 2.4 + Math.random() * 1.8, 0.62, 0.6, 0.55, 0.55, 0.03, 0.7, 1.1); } return t >= dur; } }; });
  // { a: 'hud', profile: 'plain' | 'full' } : the civilian's HUD from a script (a mission with hud: 'plain' has it from the start)
  // 'bare' is over the top of either and lapses by itself (t, 30 s at first): it hides the pause pill, and a script that breaks off must not leave a touch screen without one.
  def('hud', (D, p, inst, age) => { if (p.profile === 'bare') { D.m.setBare(Math.min(120, +p.t || 30) - (age || 0)); return; } D.m.setBare(0); D.m.plain = p.profile === 'plain'; }, { keep: true });
  def('budget', (D, p) => { for (const k of Object.keys(BUDGET)) if (typeof p[k] === 'number') D.m.lim[k] = p[k]; if (p.reset) D.m.said = {}; });
}
