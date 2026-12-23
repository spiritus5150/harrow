// c14's own look, on EVERY device: the handbell in the right hand (a load hangs at the chest, where the runner's own back
// hides it from the game camera), the open hands of whoever kneels to the Bellman, and `dim`: the most its lamp may give
// (0..1), because at ten metres the full beam turns the whole screen white.
// `walk`: c14.js keeps the host in the lane, the file and off the Bellman's feet; a guest's own device has to do it for a guest.
// `belly`, `office`: the two rooms of c14_sets.js. `amb`: how much of the sky's own light falls on things (1 = the environment's).
// One private action, `c14.look { on, hands, dim, walk, hp, belly, office, amb }`: kept, so a late guest gets it too. Each device does it to
// the bodies it draws.
import * as THREE from 'three';
import { LEAF } from '../../director/index.js';
import { setBelly, tickBelly, setOffice, tickOffice } from './c14_sets.js';

const _q = new THREE.Quaternion(), _p = new THREE.Quaternion(), _r = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0); let COAT = null;
// turn a bone so that the next joint along it lies in direction (x, y, z) of the body's own space (x to their left, z ahead), k of the way
function aim(h, bone, next, x, y, z, k) {
  if (!bone || !next) return; bone.getWorldQuaternion(_q); bone.parent.getWorldQuaternion(_p); _a.copy(next.position).normalize().applyQuaternion(_q); _b.set(x, y, z).normalize().applyAxisAngle(UP, h.root.rotation.y);
  _r.setFromUnitVectors(_a, _b); _q.premultiply(_r); _p.invert().multiply(_q); bone.quaternion.slerp(_p, k); bone.updateMatrixWorld(true);
}
function pose(S, h, o, dt) {
  const L = o.load && o.load.kind === 'handbell' && o.load.mesh.parent === h.root ? o.load : null, A = h.armR, B = h.armL; if (!A || !B || h.dead) return; const W = h.c14 || (h.c14 = { bell: 0, open: 0 }), k = Math.min(1, (dt || 0) * 6);
  W.bell += ((L && !S.hands ? 1 : 0) - W.bell) * k; W.open += ((S.hands ? 1 : 0) - W.open) * k;
  if (W.bell > 0.01) { const m = L && L.mesh.children[0], sw = m ? m.rotation.z : 0; aim(h, A.u, A.f, -0.62, -0.66, 0.34, W.bell); aim(h, A.f, A.h, -0.2, 0.06 + Math.abs(sw) * 0.5, 0.95, W.bell); } /* (out from the side, so it is seen past the shoulder; the forearm goes with the stroke) */
  if (W.open > 0.01) { aim(h, A.u, A.f, -0.42, -0.78, 0.42, W.open); aim(h, A.f, A.h, -0.38, 0.3, 0.88, W.open); aim(h, B.u, B.f, 0.42, -0.78, 0.42, W.open); aim(h, B.f, B.h, 0.38, 0.3, 0.88, W.open); }
  if (L) { if (S.hands) { L.mesh.position.set(-0.62, 0.2, 0.5); L.mesh.rotation.set(0, 0, 0); } else { A.h.getWorldPosition(_a); h.root.worldToLocal(_a); L.mesh.position.set(_a.x - 0.02, _a.y - 0.03, _a.z + 0.07); } } /* (kneeling: it stands on the road beside them) */
  const P = h.posed; if (P) for (let i = 0; i < P.length; i++) P[i].o.copy(P[i].b.quaternion); // (character.js tells its own changes from the clip's by these)
}
function dress(S, o) {
  const h = o && o.h; if (!h || !h.model || !h.mixer || h.c14on) return; h.c14on = true;
  // the coat is white (`outfitTint`), but we walk into the light and only ever see its shaded back: lift the cloth on these bodies until it matches the Choir's at the kerbs
  h.model.traverse((q) => { if (q.name !== 'civilian' || !Array.isArray(q.material)) return; if (!COAT) { COAT = q.material[0].clone(); COAT.name = 'c14_white'; COAT.color.setRGB(2.7, 2.65, 2.5); } q.material = [COAT, ...q.material.slice(1)]; }); /* (one, for the life of the page, as civilian.js keeps its own) */
  const upd = h.update; h.update = function (dt) { upd.call(this, dt); if (S.on) pose(S, h, o, dt); };
}
// a guest walks level with the host, never ahead of them: 'A' up the street (and not a step more once it has bowed), 'C' in the file, until only the two of you are left
// 'D' (both players): the belly is a bare slab. Until it opens nobody walks out of it; after that the ramp is the way, not the back edge
function lane(D, S) {
  const R = D.raid, p = R.player.pos; if (S.walk === 'D') { if (D.cs || R.player.cine || R.player.dead || p.y < 4 || p.z < 66) return; p.x = Math.max(-8.4, Math.min(8.4, p.x)); p.z = Math.min(79.2, D.flags.c14_out ? p.z : Math.max(67.2, p.z)); return; }
  if (D.host || D.cs || R.player.cine || R.player.dead || !D.pt('host', _a)) return; const A = S.walk === 'A', w = A ? 3.5 : 1.6;
  if (A && D.flags.c14_bow) { if (S.at) { p.x = S.at[0]; p.z = S.at[1]; } else S.at = [p.x, p.z]; return; }
  p.x = Math.max(-w, Math.min(w, p.x)); if (A || !(D.flags.c14_n <= 2)) p.z = Math.min(p.z, _a.z + (A ? 0.6 : 0.2));
}
// (after the bundle's modules have all run: the director imports the campaign, which imports this)
queueMicrotask(() => {
  LEAF['c14.look'] = { keep: true, host: false, fn(D, p, inst) {
    let S = D.c14look; if (!S) { S = D.c14look = { on: true, hands: false, dim: 1, walk: '', at: null }; D.p.attach('carried', { group: new THREE.Group(), colliders: [], emitters: [], lights: [], update() {}, dispose() { setBelly(D, S, ''); setOffice(D, S, ''); } }); D.bg.push({ age: 0, max: 1e9, done(dt) { if (D.dead) return true; if (S.belly) tickBelly(D, S.belly, dt); if (S.office) tickOffice(D, S.office, dt); if (S.on) { dress(S, D.raid.player); const c = D.raid.coop; if (c) for (const o of c.list) dress(S, o); } if (S.walk) lane(D, S); if (S.dim < 1) { const T = D.tripod('bellman'); if (T) T.dimK = Math.min(T.dimK, S.dim); } return false; } }); }
    if (p.amb > 0 && D.raid.gfx.env) D.raid.gfx.scene.environmentIntensity = D.raid.gfx.env.envI * p.amb; if (p.belly !== undefined) setBelly(D, S, p.belly, inst); if (p.office !== undefined) setOffice(D, S, inst ? '' : p.office); /* (a cutscene already gone by leaves nothing behind) */
    if (p.hp > 0) { const q = D.raid.player; if (!q.dead) q.hp = Math.max(1, Math.round((q.maxHp || 100) * p.hp)); D.raid.hud.dirty = true; } if (p.dim !== undefined) S.dim = +p.dim; if (p.walk !== undefined) { S.walk = p.walk; S.at = null; } if (p.on !== undefined) S.on = !!p.on; if (p.hands !== undefined) S.hands = !!p.hands;
  } };
});
