// c06's own small picture: Tomas's stick, still falling when he is not there any more. Host side (it is a `call`): a guest sees
// the stick already on the ground, from the prop that follows it. It is on the director's prop list while it falls, so a raid
// that ends in that second takes it away with everything else.
import * as THREE from 'three';
import { carried } from '../../setprops.js';
import { Assets } from '../../../core/assets.js';
import { LEAF } from '../../director/index.js';

// the Linnet's fires, on EVERY device (one private action, `c06.burn`, kept): wherever the script has set her down and however often she
// is made again, the tongues of flame she carries (little cones, right for a ship a harbour away) are put out and the town's own
// moving fire stands on her deck in the same five places, higher the worse she is hurt. It turns to the eye, and it does not blink.
const DECK = [[0, 4.7, 15, 1.7, 0.3], [-0.6, 4.7, 3, 2.1, 0.4], [0.3, 2.6, -26, 2, 0.15], [0.8, 2.8, 20.5, 1.4, 0.5], [0, 4.7, -8, 2.3, 0.45]]; // x, y, z, how big, and how badly she must be hurt for it
function burn(D) { if (D.c06burn) return; D.c06burn = true; let ship = null, fl = [];
  D.bg.push({ age: 0, max: 1e9, done() { if (D.dead) return true; const P = D.p && D.p.by.linnet, o = P && P.o; if (!o || !o.hull) return false;
    if (o !== ship) { ship = o; fl = []; for (const [x, y, z] of DECK) { const M = Assets.models['env/flame_card'], part = M && M.parts.find((q) => q.matName === 'proc_fire'); if (!part) continue; const m = new THREE.Mesh(part.geometry, part.material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = false; m.frustumCulled = false; m.renderOrder = 3; m.visible = false; o.hull.add(m); fl.push(m); } } // (geometry and material are the town's: nothing here to throw away)
    if (fl.length < DECK.length) return false; const cones = o.hull.children[2]; cones.visible = false; const d = o.damage, k = Math.min(1, Math.max(0, (d - 0.12) / 0.4));
    fl.forEach((m, i) => { m.visible = d > DECK[i][4] && d < 0.97; m.scale.setScalar(DECK[i][3] * (0.55 + 0.6 * k)); m.rotation.y = -o.group.rotation.y; /* (the card turns to the eye in the shader, which takes the mesh for unturned) */ }); return false; } }); }
queueMicrotask(() => { LEAF['c06.burn'] = { keep: true, host: false, fn: burn }; }); // (after the bundle's modules have all run: the director imports the campaign, which imports this)

// upright by his hand at `at` ([x, z]); in `t` seconds it has tipped over and lies where the script is about to put it. The mark
// the ray leaves is drawn in meanwhile to the size of one man (the ray's own is five metres across: a street, not a person)
export const stickFall = (at, t = 0.95) => ({ a: 'call', fn: (D, R, skip) => { if (skip || !D.p) return; const o = carried('stick'), g = o.group, y0 = R.world.floorAt(at[0], at[1], 0.5); g.position.set(at[0], y0 + 0.95, at[1]); R.gfx.scene.add(g); D.p.attach('carried', o); let u = 0;
  const mark = () => { for (const d of R.fx.decals || []) if (d.visible && d.scale.x > 1 && Math.hypot(d.position.x - at[0], d.position.z - at[1]) < 1.6) d.scale.set(0.95, 1, 0.95); };
  D.bg.push({ age: 0, max: t + 2, done(dt) { mark(); u = Math.min(1, u + dt / t); const e = u * u; g.rotation.z = -1.52 * e; g.position.y = y0 + 0.95 - 0.9 * e; g.position.x = at[0] + 0.5 * e; if (u < 1) return false; D.p.detach(o); return true; } }); } });
