// Models made in code rather than loaded: living conifers, boulders, rock spires and log piles for the forest and
// mountain maps. They register with the asset cache and manifest exactly like a loaded prop, so placement, collision
// and sector batching treat them the same. One vertex-coloured material for all of them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Assets, Mats } from '../core/assets.js';

let done = false;
const rnd = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
function paint(g, fn) { g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals(); const P = g.attributes.position, N = g.attributes.normal, c = new Float32Array(P.count * 3), col = new THREE.Color(); for (let i = 0; i < P.count; i++) { fn(col, P.getX(i), P.getY(i), P.getZ(i), N.getY(i), i); c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }
function jitter(g, r, amt) { const P = g.attributes.position, seen = new Map(); for (let i = 0; i < P.count; i++) { const k = Math.round(P.getX(i) * 50) + '_' + Math.round(P.getY(i) * 50) + '_' + Math.round(P.getZ(i) * 50); let d = seen.get(k); if (!d) { d = [(r() - 0.5) * amt, (r() - 0.5) * amt * 0.5, (r() - 0.5) * amt]; seen.set(k, d); } P.setXYZ(i, P.getX(i) + d[0], P.getY(i) + d[1], P.getZ(i) + d[2]); } return g; }
// extra: further parts in other materials, as { proc_glaze: [geometries], proc_glow: [...] } (fused glass, embers)
function reg(name, geos, colliders, cover = 'none', extra = null) {
  const g = mergeGeometries(geos.map((x) => (x.index ? x.toNonIndexed() : x))); g.computeBoundingBox(); const bb = g.boundingBox.clone(), s = bb.getSize(new THREE.Vector3());
  const parts = [{ geometry: g, material: Mats.proc, matName: 'proc' }]; let tris = g.attributes.position.count / 3;
  for (const k in extra || {}) { if (!extra[k].length) continue; const e = mergeGeometries(extra[k].map((x) => (x.index ? x.toNonIndexed() : x))); parts.push({ geometry: e, material: Mats[k], matName: k }); tris += e.attributes.position.count / 3; }
  Assets.models['env/' + name] = { name, parts, bbox: bb, placeholder: false };
  Assets.manifest.env[name] = { tris, size: [s.x, s.y, s.z], colliders, cover, markers: [], proc: true };
}
function conifer(name, seed, h, rad, snow) {
  const r = rnd(seed), parts = [], th = h * 0.28; const bark = new THREE.Color(0x3b2e24), leaf = new THREE.Color(snow ? 0x2f4238 : 0x2c4a2e), white = new THREE.Color(0xdfe6ea);
  const tr = new THREE.CylinderGeometry(rad * 0.07, rad * 0.11, th + h * 0.25, 7, 1); tr.translate(0, (th + h * 0.25) / 2, 0); parts.push(paint(tr, (c) => c.copy(bark).multiplyScalar(0.8 + r() * 0.4)));
  const tiers = 5; for (let i = 0; i < tiers; i++) { const t = i / (tiers - 1), y0 = th * 0.75 + t * (h - th) * 0.78, rr = rad * (1 - t * 0.72), ch = (h - th) * 0.42; const cg = jitter(new THREE.ConeGeometry(rr, ch, 9, 1, true).toNonIndexed(), r, rr * 0.22); cg.rotateY(r() * 6.28); cg.translate(0, y0 + ch / 2, 0);
    const shade = 0.7 + t * 0.45; parts.push(paint(cg, (c, x, y, z, ny) => { c.copy(leaf).multiplyScalar(shade * (0.82 + r() * 0.36)); if (snow && ny > 0.28 && r() < 0.8) c.lerp(white, 0.75); })); }
  reg(name, parts, [{ c: [0, 1.4, 0], h: [rad * 0.1, 1.4, rad * 0.1], yaw: 0 }]);
}
function rock(name, seed, sx, sy, sz, snow, tall) {
  const r = rnd(seed); const g = jitter(new THREE.IcosahedronGeometry(1, 1), r, 0.42); g.scale(sx, sy, sz); g.translate(0, sy * (tall ? 0.86 : 0.55), 0); const base = new THREE.Color(0x77736c), dark = new THREE.Color(0x4d4a46), white = new THREE.Color(0xe2e8ec), moss = new THREE.Color(0x4f5a3c);
  const pg = paint(g, (c, x, y, z, ny) => { c.copy(base).lerp(dark, r() * 0.7); if (snow && ny > 0.35) c.lerp(white, 0.85); else if (!snow && ny > 0.5 && r() < 0.5) c.lerp(moss, 0.6); });
  reg(name, [pg], [{ c: [0, sy * 0.6, 0], h: [sx * 0.72, sy * (tall ? 0.9 : 0.6), sz * 0.72], yaw: 0 }], tall || sy > 1.2 ? 'full' : 'half');
}
function procMats() {
  if (!Mats.proc) Mats.proc = new THREE.MeshStandardMaterial({ name: 'proc', color: 0xffffff, roughness: 0.94, metalness: 0, vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  if (!Mats.proc_glaze) Mats.proc_glaze = new THREE.MeshStandardMaterial({ name: 'proc_glaze', color: 0xffffff, roughness: 0.12, metalness: 0.55, vertexColors: true, flatShading: true, side: THREE.DoubleSide }); // sand and brick the heat-ray ran to glass
  if (!Mats.proc_glow) Mats.proc_glow = new THREE.MeshBasicMaterial({ name: 'proc_glow', color: 0xffffff, vertexColors: true, side: THREE.DoubleSide }); // embers, and the light inside an open cylinder
}
// ---- fire and smoke that stand still in the world and move in the shader. A flame is a card that turns to the eye about the vertical (its vertices all lie on
// its axis; uv holds how far, in metres, each goes sideways and up), with the tongues cut out of drifting noise: a white-yellow root, orange, deep red, and then
// nothing. No edge, no strobe: the noise climbs slowly and the whole never blinks. One draw a sector, no particles, nothing on the CPU but a clock.
// colour attribute = what the card is: r = kind and seed (0 flame, 1 glow, 2 spark, 3 a window with the room alight behind it; the rest is the seed), g = half width / 16, b = height / 80
export const FIRE_T = { value: 0 };
const FIRE_NOISE = 'float fh(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}\nfloat fn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(fh(i),fh(i+vec2(1.,0.)),f.x),mix(fh(i+vec2(0.,1.)),fh(i+vec2(1.,1.)),f.x),f.y);}\n';
function airMats() {
  if (Mats.proc_fire) return; const hook = (m, vert, frag, fogK) => { m.onBeforeCompile = (sh) => { sh.uniforms.uT = FIRE_T;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT; varying vec2 vF; varying vec4 vK;').replace('#include <begin_vertex>', 'vec3 transformed=position; vec2 fuv=uv; vec3 rt=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])+vec3(1e-5,0.,0.));\n' + vert);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT; varying vec2 vF; varying vec4 vK;\n' + FIRE_NOISE).replace('#include <color_fragment>', frag).replace('#include <fog_fragment>', '#ifdef USE_FOG\n float ff=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth*' + fogK + '); gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,ff);\n#endif'); }; m.customProgramCacheKey = () => m.name; return m; };
  const base = { vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide };
  Mats.proc_fire = hook(new THREE.MeshBasicMaterial({ name: 'proc_fire', ...base }), `float kd=floor(color.r*3.999), sd=fract(fract(color.r*3.999)+position.x*.137+position.z*.071), hw=color.g*16., hh=color.b*80.; vF=fuv; /* (two houses alight do not burn in step) */ vK=vec4(kd,sd,hw,hh);
    if(kd<2.5){ if(kd>1.5){ float lf=fract(sd*7.31+uT*(.05+.05*sd)); transformed.y+=lf*(7.+9.*sd)*(.6+hh); transformed.xz+=vec2(sin(lf*5.+sd*40.),cos(lf*4.+sd*23.))*(.5+lf*2.2)+vec2(lf*lf*5.,lf); vK.w=lf; } transformed+=rt*fuv.x; transformed.y+=fuv.y; }`,
  `float kd=vK.x+.01, sd=vK.y; vec3 fc=vec3(0.); float fa=0.;
    if(kd<1.){ float x=vF.x/max(vK.z,.01), y=clamp(vF.y/max(vK.w,.01),0.,1.), o=sd*61.; float sway=(fn(vec2(vF.y*.22-uT*.42,o))-.5)*1.1*y; x+=sway;
      float n=fn(vec2(vF.x*.95+o,vF.y*.42-uT*1.05))*.62+fn(vec2(vF.x*2.3-o,vF.y*.95-uT*1.75))*.38; float d=(1.-x*x*1.15)*(1.18-y*.35)+(n-.5)*1.75*(.35+y)-y*1.02;
      fa=smoothstep(.06,.62,d)*smoothstep(1.,.72,y)*smoothstep(-.01,.15,y)*smoothstep(1.,.75,abs(vF.x)/max(vK.z,.01)); float h=clamp(d*.95+(.42-y)*.75,0.,1.);
      fc=mix(vec3(.3,.028,.006),vec3(1.05,.24,.03),smoothstep(.05,.42,h)); fc=mix(fc,vec3(1.35,.66,.2),smoothstep(.4,.72,h)); fc=mix(fc,vec3(1.75,1.3,.72),smoothstep(.74,1.05,h)); fa*=mix(.55,.96,smoothstep(.1,.5,h)); }
    else if(kd<2.){ float d=length(vec2(vF.x,vF.y-vK.w)/max(vK.z,.01)); fa=pow(max(0.,1.-d),2.)*(.34+.05*sin(uT*.7+sd*40.)); fc=vec3(1.1,.27,.05); }
    else if(kd<3.){ float d=length(vF)/max(vK.z,.01); fa=smoothstep(1.,.2,d)*smoothstep(0.,.08,vK.w)*(1.-vK.w); fc=vec3(1.9,.8,.22); }
    else { float n=fn(vec2(vF.x*2.6+sd*50.,vF.y*1.7-uT*.9))*.6+fn(vec2(vF.x*5.5,vF.y*3.4-uT*1.5))*.4, y=vF.y/1.3+.5, h=clamp(1.05-y*.75+(n-.5)*1.1,0.,1.); fc=mix(vec3(.16,.02,.006),vec3(1.,.27,.04),smoothstep(.1,.5,h)); fc=mix(fc,vec3(1.6,.98,.42),smoothstep(.55,1.,h)); fa=1.; }
    if(fa<.004) discard; diffuseColor=vec4(fc,fa);`, '.35');
  // smoke: soft puffs that climb a leaning path, swelling and thinning, one behind another, so a column has no edge anywhere. r = where on the path it starts, g = how big it gets / 16, b = how high it goes / 80 (under 20 m: a kettle's worth, pale)
  Mats.proc_smoke = hook(new THREE.MeshBasicMaterial({ name: 'proc_smoke', ...base }), `float hw=color.g*16., hh=color.b*80., big=step(20.,hh), lf=fract(color.r+uT*mix(.045,.014,big)), sz=hw*(.24+.76*lf); vF=fuv; vK=vec4(lf,color.r,big,0.);
    transformed.y+=lf*hh; transformed.x+=lf*lf*hh*.34+sin(lf*9.+color.r*3.)*hw*.1; transformed.z+=lf*hh*.08+cos(lf*7.+color.r*5.)*hw*.08; vec3 upv=normalize(vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])); transformed+=(rt*fuv.x+upv*fuv.y*1.12)*sz;`,
  `float lf=vK.x, big=vK.z, o=vK.y*37.; vec2 q=vF; float d=length(q), n=fn(q*1.5+vec2(o,-uT*.07+lf*3.))*.6+fn(q*3.3+vec2(-o,uT*.05+lf*5.))*.4; float fa=smoothstep(1.,.12,d+(n-.5)*.75)*smoothstep(0.,.07,lf)*smoothstep(1.,.45,lf)*mix(.4,.7,big); if(fa<.004) discard;
    vec3 dk=mix(vec3(.022,.019,.019),vec3(.05,.045,.045),lf+(n-.5)*.4); vec3 fc=mix(vec3(.34,.35,.36)*(.8+.4*n),mix(vec3(.2,.06,.025),dk,smoothstep(0.,.16,lf+(q.y*.08))),big); diffuseColor=vec4(fc,fa);`, '.5');
}
// cards for reg(..., { proc_fire: [...] }): flame(x, y, z, half width, height), spark, glow; and the frame a merged batch is culled by, so a card never blinks out at the edge of the screen while its axis is off it
const airCard = (x, y, z, u0, u1, v0, v1, kind, seed, a, b) => { const g = new THREE.BufferGeometry(), P = [], U = [], C = [], q = [[u0, v0], [u1, v0], [u1, v1], [u0, v0], [u1, v1], [u0, v1]], c0 = kind < 0 ? seed : (kind + Math.min(0.98, Math.max(0.02, seed))) / 3.999; for (const [u, v] of q) { P.push(x, y, z); U.push(u, v); C.push(c0, a / 16, b / 80); }
  const N = new Float32Array(18); for (let i = 1; i < 18; i += 3) N[i] = 1; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; };
const flame = (x, y, z, w, h, s) => airCard(x, y, z, -w, w, 0, h, 0, s, w, h), glowCard = (x, y, z, R, up, s) => airCard(x, y, z, -R, R, up - R, up + R, 1, s, R, up), spark = (x, y, z, q, s) => airCard(x, y, z, -q, q, -q, q, 2, s, q, 0.5), puff = (s, R, H, x = 0, z = 0) => airCard(x, 0, z, -1, 1, -1, 1, -1, s, R, H);
const windowCard = (q) => { const g = q.index ? q.toNonIndexed() : q, P = g.attributes.position, U = g.attributes.uv, c = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { U.setXY(i, P.getX(i), P.getY(i)); c[i * 3] = 3.5 / 3.999; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }; // (a flat pane, where it is put: it does not turn)
const reachOf = (x0, x1, y0, y1, z0, z1) => { const g = airCard(0, 0, 0, 0, 0, 0, 0, 0, 0.5, 0, 0), P = g.attributes.position; [[x0, y0, z0], [x0, y0, z0], [x0, y0, z0], [x1, y1, z1], [x1, y1, z1], [x1, y1, z1]].forEach((p, i) => P.setXYZ(i, ...p)); return g; };
export function registerProc() {
  if (done) return; done = true;
  procMats();
  conifer('pine_a', 11, 11, 2.5, false); conifer('pine_b', 23, 15.5, 2.9, false); conifer('pine_c', 37, 8, 2.1, false);
  conifer('pine_snow_a', 51, 10, 2.4, true); conifer('pine_snow_b', 67, 13.5, 2.6, true);
  rock('boulder_a', 5, 1.3, 1.0, 1.1, false); rock('boulder_b', 9, 2.4, 1.7, 2.0, false); rock('boulder_c', 15, 1.8, 2.4, 1.6, false);
  rock('boulder_snow_a', 5, 1.3, 1.0, 1.1, true); rock('boulder_snow_b', 9, 2.4, 1.7, 2.0, true); rock('boulder_snow_c', 15, 1.8, 2.4, 1.6, true);
  rock('rock_spire', 31, 2.6, 6.5, 2.3, false, true); rock('rock_spire_snow', 31, 2.6, 6.5, 2.3, true, true); rock('crag', 43, 7, 11, 6, true, true);
  { const r = rnd(77), parts = [], wood = new THREE.Color(0x5a4636), end = new THREE.Color(0xb39a72); const rows = [[-0.9, 0.32], [-0.3, 0.32], [0.3, 0.32], [0.9, 0.32], [-0.6, 0.86], [0, 0.86], [0.6, 0.86], [-0.3, 1.4], [0.3, 1.4]];
    for (const [z, y] of rows) { const g = new THREE.CylinderGeometry(0.29, 0.31, 4.2 + r() * 0.5, 8, 1); g.rotateZ(Math.PI / 2); g.translate((r() - 0.5) * 0.3, y, z); parts.push(paint(g, (c, x) => { if (Math.abs(x) > 2.05) c.copy(end); else c.copy(wood).multiplyScalar(0.75 + r() * 0.5); })); }
    reg('log_pile', parts, [{ c: [0, 0.85, 0], h: [2.2, 0.85, 1.25], yaw: 0 }], 'half'); }
  { const r = rnd(91), wood = new THREE.Color(0x4a3a2c), moss = new THREE.Color(0x46572f); const g = new THREE.CylinderGeometry(0.34, 0.42, 6, 8, 3); g.rotateZ(Math.PI / 2); g.translate(0, 0.36, 0); reg('fallen_log', [paint(jitter(g.toNonIndexed(), r, 0.08), (c, x, y, z, ny) => { c.copy(wood).multiplyScalar(0.8 + r() * 0.4); if (ny > 0.4 && r() < 0.6) c.lerp(moss, 0.7); })], [{ c: [0, 0.36, 0], h: [3, 0.36, 0.4], yaw: 0 }], 'low'); }
  { const r = rnd(101), parts = [], leaf = new THREE.Color(0x3a5a30); for (let i = 0; i < 4; i++) { const g = jitter(new THREE.IcosahedronGeometry(0.55 + r() * 0.3, 0), r, 0.3); g.scale(1, 0.6, 1); g.translate((r() - 0.5) * 1.3, 0.35, (r() - 0.5) * 1.3); parts.push(paint(g, (c) => c.copy(leaf).multiplyScalar(0.7 + r() * 0.6))); } reg('shrub', parts, []); }
}

// ------------------------------------------------------------------ what the invasion left behind
// Set-piece props for every map (placed by bleak.js): the fallen cylinder in its pit, charred pines, a wall the heat-ray
// went through, the things people dropped on the road out, pyres and graves, a ferry that never sailed. Same rules as
// above: one flat-shaded vertex-coloured material, registered like a loaded prop. No random numbers but the seeded ones.
let bleakDone = false;
const C = (h) => new THREE.Color(h);
function bxg(w, h, d, x, y, z, col, r, v = 0.25, ry = 0, rz = 0) { const g = new THREE.BoxGeometry(w, h, d); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); g.translate(x, y, z); const c0 = C(col); return paint(g, (c) => c.copy(c0).multiplyScalar(1 - v / 2 + r() * v)); }
function cyg(r0, r1, h, seg, x, y, z, col, r, v = 0.25, rot = null) { const g = new THREE.CylinderGeometry(r0, r1, h, seg, 1); if (rot) { if (rot[0]) g.rotateX(rot[0]); if (rot[2]) g.rotateZ(rot[2]); if (rot[1]) g.rotateY(rot[1]); } g.translate(x, y, z); const c0 = C(col); return paint(g, (c) => c.copy(c0).multiplyScalar(1 - v / 2 + r() * v)); }
function blob(rad, sx, sy, sz, x, y, z, col, r, v = 0.3, amt = 0.3) { const g = jitter(new THREE.IcosahedronGeometry(rad, 1), r, rad * amt); g.scale(sx, sy, sz); g.translate(x, y, z); const c0 = C(col); return paint(g, (c) => c.copy(c0).multiplyScalar(1 - v / 2 + r() * v)); }
export function registerBleak() {
  if (bleakDone) return; bleakDone = true; procMats();
  { // the cylinder: thirty yards of it would not fit a back garden, so ours is the nose of one, canted in the pit it dug, the lid screwed out and lying where it fell
    const r = rnd(301), P = [], G = [], L = [], tilt = 0.42, hull = 0x4b4640, crust = 0x2a2623;
    const body = new THREE.CylinderGeometry(2.5, 2.5, 13, 18, 4, true); body.rotateZ(Math.PI / 2 - tilt); body.translate(-1.2, 1.1, 0);
    P.push(paint(jitter(body.toNonIndexed(), r, 0.1), (c, x, y) => { c.set(hull).lerp(C(crust), Math.min(1, 0.25 + r() * 0.5 + (y < 1.2 ? 0.4 : 0))); if (r() < 0.08) c.lerp(C(0x7a6a55), 0.6); }));
    const ax = Math.cos(tilt), ay = Math.sin(tilt), mx = -1.2 + ax * 6.5, my = 1.1 + ay * 6.5; // the open end
    for (let k = 0; k < 4; k++) { const t = new THREE.TorusGeometry(2.5 - k * 0.14, 0.09, 5, 20); t.rotateY(Math.PI / 2); t.rotateZ(tilt); t.translate(mx - ax * k * 0.35, my - ay * k * 0.35, 0); P.push(paint(t, (c) => c.set(0x8d8474).multiplyScalar(0.7 + r() * 0.4))); } // the thread the lid turned on
    const mouth = new THREE.CircleGeometry(2.3, 16); mouth.rotateY(Math.PI / 2); mouth.rotateZ(tilt); mouth.translate(mx - ax * 1.6, my - ay * 1.6, 0); P.push(paint(mouth, (c) => c.set(0x050505)));
    const glow = new THREE.RingGeometry(0.5, 1.5, 12); glow.rotateY(Math.PI / 2); glow.rotateZ(tilt); glow.translate(mx - ax * 1.5, my - ay * 1.5, 0); L.push(paint(glow, (c, x, y, z) => c.set(0x1d6b3a).multiplyScalar(0.25 + r() * 0.35)));
    const lid = new THREE.CylinderGeometry(2.45, 2.45, 0.5, 18, 1); lid.rotateZ(0.16); lid.rotateY(0.6); lid.translate(7.8, 0.42, 3.4); P.push(paint(lid, (c, x, y, z, ny) => c.set(ny > 0.5 ? 0x6b6459 : hull).multiplyScalar(0.75 + r() * 0.4)));
    for (let k = 0; k < 13; k++) { const a = k / 13 * 6.283 + r() * 0.3, R = 9.2 + r() * 1.6; if (Math.abs(Math.sin(a)) < 0.3 && Math.cos(a) > 0) continue; P.push(blob(1.5 + r() * 0.9, 1.4, 0.55 + r() * 0.3, 1.1, Math.cos(a) * R, 0.2, Math.sin(a) * R, 0x4a3f33, r, 0.4)); } // the thrown-up rim, open on the side it ploughed in from
    for (let k = 0; k < 7; k++) { const a = r() * 6.283, R = 3.5 + r() * 4.5; G.push(blob(0.9 + r() * 0.8, 1.3, 0.12, 1, Math.cos(a) * R, 0.06, Math.sin(a) * R, 0x1c2420, r, 0.5, 0.2)); } // sand run to green glass
    reg('cyl_pit', P, [{ c: [-0.6, 1.6, 0], h: [5.2, 1.9, 2.3], yaw: 0 }, { c: [7.8, 0.45, 3.4], h: [1.8, 0.45, 1.8], yaw: 0 }], 'full', { proc_glaze: G, proc_glow: L });
  }
  for (const [name, seed, h] of [['char_tree_a', 311, 8.5], ['char_tree_b', 317, 6], ['char_tree_c', 331, 3.2]]) { // what a pine is after the ray: a black spar
    const r = rnd(seed), P = [], blk = 0x15130f; const tr = new THREE.CylinderGeometry(0.06, 0.26, h, 6, 4); tr.translate(0, h / 2, 0); P.push(paint(jitter(tr.toNonIndexed(), r, 0.1), (c, x, y) => { c.set(blk).multiplyScalar(0.7 + r() * 0.9); if (y < 0.9 && r() < 0.5) c.lerp(C(0x6e675c), 0.5); }));
    for (let k = 0, n = 3 + Math.floor(r() * 4); k < n; k++) { const y = h * (0.3 + r() * 0.6), len = 0.6 + r() * 1.6, a = r() * 6.283; P.push(cyg(0.02, 0.07, len, 4, Math.cos(a) * len * 0.42, y + len * 0.2, Math.sin(a) * len * 0.42, blk, r, 0.8, [0, -a, -1.05])); }
    reg(name, P, [{ c: [0, 1.4, 0], h: [0.24, 1.4, 0.24], yaw: 0 }]);
  }
  { // a garden wall the beam drew across: sheared on the slant, the cut edge run to glass
    const r = rnd(347), P = [], G = [], brick = 0x6a4a3c; const s = new THREE.Shape(); s.moveTo(-2.6, 0); s.lineTo(2.6, 0); s.lineTo(2.6, 0.55); s.lineTo(-2.6, 2.9); s.closePath();
    const w = new THREE.ExtrudeGeometry(s, { depth: 0.34, bevelEnabled: false, steps: 1 }); w.translate(0, 0, -0.17); P.push(paint(w, (c, x, y) => { const cut = 2.9 - (x + 2.6) * (2.35 / 5.2) - y; c.set(brick).multiplyScalar(0.7 + r() * 0.5).lerp(C(0x0d0c0b), Math.max(0, 1 - cut * 1.1)); }));
    const e = new THREE.BoxGeometry(5.72, 0.07, 0.4); e.rotateZ(-Math.atan2(2.35, 5.2)); e.translate(0, 1.76, 0); G.push(paint(e, (c) => c.set(0x24302a).multiplyScalar(0.6 + r() * 0.9)));
    for (let k = 0; k < 5; k++) G.push(blob(0.22 + r() * 0.2, 1.4, 0.25, 1, -2.2 + r() * 4.6, 0.05, 0.35 + r() * 0.5, 0x1b2420, r, 0.6, 0.2)); // drips
    reg('ray_wall', P, [{ c: [-0.6, 0.9, 0], h: [2, 0.9, 0.2], yaw: 0 }], 'half', { proc_glaze: G });
  }
  { // a costermonger's barrow, loaded for the road north and left in it
    const r = rnd(359), P = [], wood = 0x54432f;
    P.push(bxg(1.9, 0.08, 1.0, 0, 0.72, 0, wood, r), bxg(1.9, 0.3, 0.05, 0, 0.9, 0.5, wood, r), bxg(1.9, 0.3, 0.05, 0, 0.9, -0.5, wood, r), bxg(0.05, 0.3, 1.0, -0.95, 0.9, 0, wood, r));
    for (const z of [-0.62, 0.62]) { P.push(cyg(0.48, 0.48, 0.07, 12, 0.1, 0.48, z, 0x2b2622, r, 0.3, [Math.PI / 2, 0, 0])); P.push(cyg(0.03, 0.03, 1.5, 4, 1.6, 0.6, z * 0.8, wood, r, 0.2, [0, 0, 1.38])); }
    P.push(bxg(0.06, 0.5, 0.06, 1.5, 0.25, 0, wood, r), bxg(0.7, 0.4, 0.5, -0.5, 1.0, 0.1, 0x5d5346, r, 0.2, 0.2), bxg(0.5, 0.3, 0.4, 0.3, 0.95, -0.15, 0x3c3a48, r, 0.2, -0.3), blob(0.3, 1.2, 0.8, 1, 0.5, 1.0, 0.25, 0x7a6f5c, r), bxg(0.45, 0.5, 0.3, -0.15, 1.33, 0.0, 0x4a3324, r, 0.2, 0.5));
    reg('handcart', P, [{ c: [0, 0.6, 0], h: [1.0, 0.6, 0.6], yaw: 0 }], 'low');
  }
  { // a perambulator on its side
    const r = rnd(367), P = [], bl = 0x1d1f26; const tub = new THREE.CylinderGeometry(0.34, 0.3, 0.9, 8, 1, false, 0, Math.PI); tub.rotateZ(Math.PI / 2); tub.rotateX(Math.PI); tub.translate(0, 0.62, 0); P.push(paint(tub, (c) => c.set(bl).multiplyScalar(0.7 + r() * 0.7)));
    const hood = new THREE.SphereGeometry(0.36, 7, 5, 0, Math.PI, 0, Math.PI / 2); hood.rotateY(Math.PI / 2); hood.translate(-0.25, 0.64, 0); P.push(paint(hood, (c) => c.set(0x2a2d38).multiplyScalar(0.7 + r() * 0.6)));
    for (const [x, z] of [[-0.3, 0.3], [0.3, 0.3], [-0.3, -0.3], [0.3, -0.3]]) P.push(cyg(0.17, 0.17, 0.03, 8, x, 0.17, z, 0x8a8a86, r, 0.3, [Math.PI / 2, 0, 0]));
    P.push(cyg(0.015, 0.015, 0.7, 4, 0.62, 0.8, 0, 0x8a8a86, r, 0.2, [0, 0, -0.7]), blob(0.16, 1.5, 0.5, 1, 0.9, 0.06, 0.35, 0xb9ad98, r, 0.3)); // and the blanket out of it
    const g = mergeGeometries(P); g.rotateX(1.35); g.translate(0, 0.28, 0); reg('pram', [g], []);
  }
  for (const [name, seed] of [['luggage_a', 373], ['luggage_b', 379]]) { // what was carried, as far as here
    const r = rnd(seed), P = [], cols = [0x4a3324, 0x5d5346, 0x30343c, 0x6b5a3d, 0x3a2a22];
    for (let k = 0, n = 4 + Math.floor(r() * 3); k < n; k++) { const x = (r() - 0.5) * 2.2, z = (r() - 0.5) * 1.6, w = 0.45 + r() * 0.4, h = 0.16 + r() * 0.3, d = 0.3 + r() * 0.2; P.push(bxg(w, h, d, x, h / 2, z, cols[Math.floor(r() * cols.length)], r, 0.25, r() * 3)); if (r() < 0.5) P.push(bxg(w * 0.3, 0.03, 0.04, x, h + 0.02, z, 0x1a1715, r, 0.2, r() * 3)); }
    for (let k = 0; k < 3; k++) P.push(blob(0.22 + r() * 0.16, 1.5, 0.3, 1.1, (r() - 0.5) * 2.4, 0.05, (r() - 0.5) * 2, [0x7b7466, 0x5a2f2b, 0x39455a, 0xa59c88][Math.floor(r() * 4)], r, 0.3)); // coats, a shawl
    P.push(cyg(0.1, 0.1, 0.02, 8, (r() - 0.5) * 2, 0.02, (r() - 0.5) * 2, 0x8d8d86, r, 0.2), bxg(0.11, 0.05, 0.26, (r() - 0.5) * 2, 0.03, (r() - 0.5) * 2, 0x241a14, r, 0.2, r() * 3)); // a plate, one shoe
    reg(name, P, []);
  }
  { // empty clothes, laid out where somebody stood
    const r = rnd(383), P = []; for (const [col, z0] of [[0x6d6a62, 0], [0x3d4658, 1.3], [0x5b3a34, -1.2]]) { const yaw = r() * 6.283, x0 = (r() - 0.5) * 1.5, cs = Math.cos(yaw), sn = Math.sin(yaw); const put = (w, d, lx, lz, c2, ry = 0) => P.push(bxg(w, 0.035, d, x0 + lx * cs + lz * sn, 0.03 + r() * 0.02, z0 - lx * sn + lz * cs, c2, r, 0.3, yaw + ry));
      put(0.5, 0.62, 0, 0.3, col); put(0.16, 0.55, -0.34, 0.42, col, 0.5); put(0.16, 0.55, 0.34, 0.42, col, -0.5); put(0.2, 0.7, -0.13, -0.4, 0x23232a, 0.08); put(0.2, 0.7, 0.13, -0.4, 0x23232a, -0.08); put(0.11, 0.24, -0.16, -0.9, 0x16120f); put(0.11, 0.24, 0.3, -1.0, 0x16120f, 0.9); }
    reg('clothes_empty', P, []);
  }
  { // a pyre that was never finished burning
    const r = rnd(389), P = [], L = []; P.push(blob(1.7, 1.25, 0.42, 1.1, 0, 0.1, 0, 0x1b1815, r, 0.6, 0.25));
    for (let k = 0; k < 11; k++) { const a = r() * 6.283, len = 1.6 + r() * 1.6; P.push(cyg(0.07, 0.11, len, 5, Math.cos(a) * 0.5, 0.55 + r() * 0.5, Math.sin(a) * 0.5, 0x141210, r, 0.9, [0, a, 1.1 + r() * 0.5])); }
    for (let k = 0; k < 6; k++) P.push(blob(0.2 + r() * 0.12, 2.4, 0.7, 0.8, (r() - 0.5) * 2.2, 0.5 + r() * 0.35, (r() - 0.5) * 1.8, 0x24201c, r, 0.5, 0.2)); // what was laid on it: shapes, no more
    for (let k = 0; k < 9; k++) L.push(blob(0.07 + r() * 0.06, 1, 0.6, 1, (r() - 0.5) * 2.4, 0.3 + r() * 0.4, (r() - 0.5) * 2.2, 0xd2551a, r, 0.7, 0.2));
    reg('pyre', P, [{ c: [0, 0.5, 0], h: [1.5, 0.5, 1.4], yaw: 0 }], 'low', { proc_glow: L });
  }
  { // a row of graves dug in a hurry, marked with whatever was to hand
    const r = rnd(397), P = []; for (let k = 0; k < 5; k++) { const x = (k - 2) * 1.5 + (r() - 0.5) * 0.2; P.push(blob(0.55, 0.85, 0.36, 1.9, x, 0.04, 0, 0x4f4234, r, 0.35, 0.22));
      if (k === 3) { P.push(bxg(0.3, 0.42, 0.03, x, 0.5, -1.25, 0x6e675c, r, 0.2)); continue; } P.push(bxg(0.06, 0.95, 0.05, x, 0.48, -1.25, 0x5d4a35, r, 0.3, 0, (r() - 0.5) * 0.25)); if (k !== 1) P.push(bxg(0.5, 0.06, 0.04, x, 0.72, -1.25, 0x5d4a35, r, 0.3, 0, (r() - 0.5) * 0.2)); }
    P.push(bxg(0.05, 1.2, 0.05, 4.2, 0.55, 0.5, 0x5d4a35, r, 0.2, 0, 0.35), bxg(0.24, 0.3, 0.03, 4.02, 0.12, 0.5, 0x6f7276, r, 0.2, 0, 0.35), blob(0.6, 1.4, 0.5, 1.1, 4.4, 0.1, -0.9, 0x4f4234, r, 0.35)); // the spade, and the earth left over for the next
    reg('grave_row', P, []);
  }
  { // the excursion steamer: boarded past her marks, never cast off, down by the stern against the quay
    const r = rnd(401), P = [], hullC = 0x23262b, rust = 0x5a3524; const s = new THREE.Shape(); s.moveTo(-19, -4); s.lineTo(13, -4); s.quadraticCurveTo(20, -3, 23, 0); s.quadraticCurveTo(20, 3, 13, 4); s.lineTo(-19, 4); s.quadraticCurveTo(-21, 0, -19, -4);
    const h = new THREE.ExtrudeGeometry(s, { depth: 6.5, bevelEnabled: false, steps: 2, curveSegments: 5 }); h.rotateX(-Math.PI / 2); h.translate(0, -2.2, 0); P.push(paint(h, (c, x, y) => { c.set(hullC).multiplyScalar(0.7 + r() * 0.5); if (y < 0.6 || r() < 0.12) c.lerp(C(rust), 0.35 + r() * 0.5); if (y > 3.6) c.lerp(C(0x8d8a80), 0.5); }));
    P.push(bxg(20, 2.5, 5.6, -3, 5.6, 0, 0x9a968a, r, 0.3), bxg(8, 2.2, 4.4, -1, 7.9, 0, 0x8a867a, r, 0.3), bxg(3, 1.2, 3.4, 5, 7.5, 0, 0x70695c, r, 0.3));
    for (const x of [-4.5, 0.5]) { P.push(cyg(0.85, 0.95, 5, 10, x, 11.4, 0, 0x3a2a22, r, 0.3)); P.push(cyg(0.9, 0.9, 0.8, 10, x, 13.4, 0, 0x0f0f10, r, 0.3)); }
    for (let x = -17; x < 12; x += 2.4) P.push(bxg(0.07, 1.0, 0.07, x, 4.8, 3.85, 0x777469, r, 0.2), bxg(0.07, 1.0, 0.07, x, 4.8, -3.85, 0x777469, r, 0.2));
    P.push(bxg(30, 0.06, 0.06, -3, 5.3, 3.85, 0x777469, r, 0.2), bxg(30, 0.06, 0.06, -3, 5.3, -3.85, 0x777469, r, 0.2), cyg(0.09, 0.13, 9, 5, 14, 8.8, 0, 0x4a3f33, r, 0.3), cyg(0.09, 0.13, 8, 5, -15, 8.2, 0, 0x4a3f33, r, 0.3));
    const g = mergeGeometries(P); g.rotateZ(-0.07); g.rotateX(0.2); g.translate(0, -0.9, 0); reg('ferry_wreck', [g], []);
  }
}

// ------------------------------------------------------------------ upper storeys
// house_a is modelled with a whole second storey (floor, walls, windows, a doorway in the partition), but its staircase
// ran into an unbroken ceiling and its manifest sealed everything above 3 m as one solid block. What follows gives it
// the storey for real: a stairwell cut through the slab, the flight shortened so it ends on a landing at floor level,
// a banister and a guard rail, and colliders for the upper walls with their window openings. No random numbers.
const bx = (x0, x1, y0, y1, z0, z1, o) => ({ c: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], h: [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2], yaw: 0, ...o });
const HA = { x0: -0.05, x1: 1, z0: -2.85, z1: 0.6, zs: -0.3, top: 3.2, bot: 0.05 }; // the flight: bottom tread edge at z1, landing from z0 back to the wall
const haY = (z) => HA.bot + (HA.top - HA.bot) * (HA.z1 - z) / (HA.z1 - HA.z0);
const STOREYS = {
  house_a: {
    drop: (b) => (b.c[1] === 4.5 && b.h[0] === 5 && b.h[2] === 4) || (b.c[0] === 0.435 && b.h[0] === 0.485), // the solid upper block and the three solid stair blocks
    // walkable surfaces above the ground, in model space: a slab (with holes) or a ramp running along z from ya (at z0) to yb (at z1)
    floors: [{ y: HA.top, r: [-4.75, 4.75, -3.75, 3.75], holes: [[HA.x0, HA.x1, HA.z0, HA.zs]] }, { r: [HA.x0, HA.x1, HA.z0, HA.z1], ya: HA.top, yb: HA.bot }],
    well: [HA.x0, HA.x1, HA.z0, HA.zs], slab: [2.95, 3.25],
    // how people on foot (rivals.js) get between the storeys, in model space. The walk grid is flat, so the flight is an
    // explicit link: a ground point in front of the first tread (the first of `foot` that is free), the bottom of the
    // ramp, and a chain of upstairs points: landing, beside the landing, round the guard rail, the partition doorway,
    // the far room. `walls` are the upstairs obstacles grown by a body's radius; `area` is where a body can stand.
    nav: {
      top: HA.top, foot: [[0.5, 1.3], [0.5, 1.6], [0.3, 1.5], [0.7, 1.5], [0.5, 2.1], [0, 1.7]], base: [0.5, 0.7],
      ramp: [HA.x0 - 0.05, HA.x1 + 0.05, HA.z0 - 0.05, HA.z1 + 0.04], well: HA.zs,
      chain: [[0.5, -3.3], [-1.1, -3.3], [-0.7, 0.5], [0.3, 1.5], [1.9, 1.5]],
      walls: [[HA.x0 - 0.4, HA.x1 + 0.4, HA.z0, HA.zs + 0.46], [0.6, 1.52, -3.75, 1.35], [0.6, 1.52, 1.65, 3.75]],
      area: [-4.2, 4.2, -3.2, 3.2], rooms: [[-3, -2.2], [-3.2, 1.2], [-2.2, 2.7], [3, -2.2], [3.2, 1.4], [2.6, 2.7]],
    },
    // the flight as built: 16 treads from z 0.6 back to -3.72, topping out under the ceiling at 3.0. Pulled in and stretched so the last riser meets the landing.
    stair: { mats: ['plaster', 'wood_planks'], box: [-0.06, 0.93, 0.04, 3.01, -3.73, 0.88], map: (v) => { if (v[2] < 0.6) v[2] = 0.6 + (v[2] - 0.6) * (0.6 - HA.z0) / 4.32; v[1] = HA.bot + (v[1] - HA.bot) * (HA.top - HA.bot) / 2.95; } },
    cols: [
      // the flight for whoever cannot climb it (rivals, the walk grid): same footprint as before, stepped. Climbers pass through these and stand on the ramp instead.
      bx(-0.05, 0.92, 0, 0.55, 0.2, 0.87, { pass: 1 }), bx(-0.05, 0.92, 0, 0.8, -0.6, 0.2, { pass: 1 }), bx(-0.05, 0.92, 0, 1.5, -1.4, -0.6, { pass: 1 }), bx(-0.05, 0.92, 0, 2.2, -2.1, -1.4, { pass: 1 }), bx(-0.05, 0.92, 0, 2.9, -2.85, -2.1, { pass: 1 }),
      bx(-0.05, 0.92, 0, 3, -3.75, -2.85), // the closed cupboard under the landing
      // banister down the open side of the flight (kept out of the walk grid: it stands inside the footprint above)
      bx(-0.05, 0.01, 0, 1.75, -0.25, 0.6, { f: 2 }), bx(-0.05, 0.01, 0, 2.55, -1.1, -0.25, { f: 2 }), bx(-0.05, 0.01, 0, 3.35, -1.95, -1.1, { f: 2 }), bx(-0.05, 0.01, 0, 4.2, -2.85, -1.95, { f: 2 }),
      // guard rail round the stairwell upstairs
      bx(-0.05, 0.01, 3.2, 4.2, -2.85, HA.zs), bx(-0.05, 1, 3.2, 4.2, HA.zs, HA.zs + 0.06),
      // the upper floor itself, round the stairwell, and a lid under the rafters
      bx(-5, -0.05, 3, 3.2, -4, 4, { pass: 1 }), bx(1, 5, 3, 3.2, -4, 4, { pass: 1 }), bx(-0.05, 1, 3, 3.2, -4, -2.85, { pass: 1 }), bx(-0.05, 1, 3, 3.2, HA.zs, 4, { pass: 1 }), bx(-5, 5, 6, 6.15, -4, 4, { pass: 1 }),
      // upper walls: sill band, lintel band and the piers between the windows
      bx(-5, 5, 3.2, 4.1, 3.75, 4), bx(-5, 5, 5.4, 6, 3.75, 4), bx(-5, -3.65, 4.1, 5.4, 3.75, 4), bx(-2.35, -0.65, 4.1, 5.4, 3.75, 4), bx(0.65, 2.35, 4.1, 5.4, 3.75, 4), bx(3.65, 5, 4.1, 5.4, 3.75, 4),
      bx(-5, 5, 3.2, 4.1, -4, -3.75), bx(-5, 5, 5.4, 6, -4, -3.75), bx(-5, -3.65, 4.1, 5.4, -4, -3.75), bx(-2.35, 1.85, 4.1, 5.4, -4, -3.75), bx(3.15, 5, 4.1, 5.4, -4, -3.75),
      bx(-5, -4.75, 3.2, 4.1, -3.75, 3.75), bx(-5, -4.75, 5.4, 6, -3.75, 3.75), bx(-5, -4.75, 4.1, 5.4, -3.75, -2.9), bx(-5, -4.75, 4.1, 5.4, -1.7, 1.7), bx(-5, -4.75, 4.1, 5.4, 2.9, 3.75),
      bx(4.75, 5, 3.2, 4.1, -3.75, 3.75), bx(4.75, 5, 5.4, 6, -3.75, 3.75), bx(4.75, 5, 4.1, 5.4, -3.75, -2.4), bx(4.75, 5, 4.1, 5.4, -1.2, 1), bx(4.75, 5, 4.1, 5.4, 2.2, 3.75),
      // upper partition with its doorway (z 1..2)
      bx(1, 1.12, 3.2, 5.9, -3.75, 1), bx(1, 1.12, 3.2, 5.9, 2, 3.75), bx(1, 1.12, 5.3, 5.9, 1, 2),
    ],
    // extra geometry, by material: [x0, x1, y0, y1, z0, z1] boxes, and rails as [ax, ay, az, bx, by, bz, thickness]
    add: {
      plaster: { boxes: [[-0.05, -0.01, 0.05, 3, -3.75, -2.85]] },
      wood_dark: {
        boxes: [[-0.08, -0.04, 2.98, 3.22, -2.85, HA.zs], [-0.08, 1, 2.98, 3.22, HA.zs, HA.zs + 0.04], // trim round the cut slab
          ...[0.55, -0.3, -1.15].map((z) => [-0.05, 0.01, haY(z), haY(z) + 0.92, z - 0.03, z + 0.03]), [-0.05, 0.01, haY(-2), 4.12, -2.03, -1.97], [-0.05, 0.01, 3, 4.12, -2.85, -2.79], // banister posts
          [-0.05, 0.01, 3, 4.12, -1.18, -1.12], [-0.05, 0.01, 3, 4.12, HA.zs, HA.zs + 0.06], [0.94, 1, 3, 4.12, HA.zs, HA.zs + 0.06]], // guard posts
        rails: [[-0.02, haY(0.6) + 0.9, 0.6, -0.02, haY(-2.85) + 0.9, -2.85, 0.07], [-0.02, 4.1, -2.85, -0.02, 4.1, HA.zs + 0.03, 0.07], [-0.02, 4.1, HA.zs + 0.03, 1, 4.1, HA.zs + 0.03, 0.07], [-0.02, 3.65, HA.zs + 0.03, 1, 3.65, HA.zs + 0.03, 0.05], [-0.02, 3.65, -1.15, -0.02, 3.65, HA.zs + 0.03, 0.05]],
      },
    },
  },
};
// Colliders and walkable surfaces: patched into the manifest once, before anything is placed.
export function registerStoreys() {
  for (const k in STOREYS) { const m = Assets.manifest.env[k], S = STOREYS[k]; if (!m || m.floors || !m.colliders) continue; m.colliders = m.colliders.filter((b) => !S.drop(b)).concat(S.cols); m.floors = S.floors; m.stair = S.nav; }
}
// Geometry: patched once per loaded model. A vertex here is [x, y, z, nx, ny, nz, u, v, r, g, b].
const cut = (P, ax, lim, less) => { const out = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], ia = less ? a[ax] <= lim : a[ax] >= lim, ib = less ? b[ax] <= lim : b[ax] >= lim; if (ia) out.push(a); if (ia !== ib) { const t = (lim - a[ax]) / (b[ax] - a[ax]); out.push(a.map((v, j) => v + (b[j] - v) * t)); } } return out; };
function pushGeo(out, g, shade) { const s = g.index ? g.toNonIndexed() : g, P = s.attributes.position, N = s.attributes.normal, U = s.attributes.uv, c = Array.isArray(shade) ? shade : [shade, shade, shade]; for (let i = 0; i < P.count; i++) out.push([P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i), U.getX(i), U.getY(i), c[0], c[1], c[2]]); g.dispose(); if (s !== g) s.dispose(); }
export function storeyMesh(model) {
  const S = model && STOREYS[model.name]; if (!S || model.storeyed || model.placeholder) return; model.storeyed = true;
  const [wx0, wx1, wz0, wz1] = S.well, B = S.stair.box;
  for (const part of model.parts) {
    const g0 = part.geometry, src = g0.index ? g0.toNonIndexed() : g0, A = src.attributes, n = A.position.count, out = [], st = S.stair.mats.includes(part.matName);
    const get = (i) => [A.position.getX(i), A.position.getY(i), A.position.getZ(i), A.normal ? A.normal.getX(i) : 0, A.normal ? A.normal.getY(i) : 1, A.normal ? A.normal.getZ(i) : 0, A.uv ? A.uv.getX(i) : 0, A.uv ? A.uv.getY(i) : 0, A.color ? A.color.getX(i) : 1, A.color ? A.color.getY(i) : 1, A.color ? A.color.getZ(i) : 1];
    for (let t = 0; t + 2 < n; t += 3) {
      const tri = [get(t), get(t + 1), get(t + 2)];
      if (st && tri.every((v) => v[0] > B[0] && v[0] < B[1] && v[1] > B[2] && v[1] < B[3] && v[2] > B[4] && v[2] < B[5])) { for (const v of tri) S.stair.map(v); out.push(...tri); continue; }
      const flat = tri.every((v) => v[1] > S.slab[0] && v[1] < S.slab[1]) && Math.abs(tri[0][1] - tri[1][1]) < 0.01 && Math.abs(tri[0][1] - tri[2][1]) < 0.01;
      if (!flat || Math.max(tri[0][0], tri[1][0], tri[2][0]) <= wx0 || Math.min(tri[0][0], tri[1][0], tri[2][0]) >= wx1 || Math.max(tri[0][2], tri[1][2], tri[2][2]) <= wz0 || Math.min(tri[0][2], tri[1][2], tri[2][2]) >= wz1) { out.push(...tri); continue; }
      // a piece of floor or ceiling over the stairwell: keep what lies outside the opening
      let rest = tri; const keep = [];
      keep.push(cut(rest, 0, wx0, true)); rest = cut(rest, 0, wx0, false); keep.push(cut(rest, 0, wx1, false)); rest = cut(rest, 0, wx1, true);
      keep.push(cut(rest, 2, wz0, true)); rest = cut(rest, 2, wz0, false); keep.push(cut(rest, 2, wz1, false));
      for (const P of keep) for (let i = 1; i + 1 < P.length; i++) { const a = P[0], b = P[i], c = P[i + 1]; if (Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])) > 1e-6) out.push(a, b, c); }
    }
    const add = S.add[part.matName];
    if (add) {
      for (const b of add.boxes || []) { const g = new THREE.BoxGeometry(b[1] - b[0], b[3] - b[2], b[5] - b[4]); g.translate((b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[4] + b[5]) / 2); pushGeo(out, g, 0.85); }
      for (const r of add.rails || []) { const dx = r[3] - r[0], dy = r[4] - r[1], dz = r[5] - r[2], L = Math.hypot(dx, dy, dz), g = new THREE.BoxGeometry(r[6], r[6], L); g.lookAt(new THREE.Vector3(dx, dy, dz)); g.translate((r[0] + r[3]) / 2, (r[1] + r[4]) / 2, (r[2] + r[5]) / 2); pushGeo(out, g, 0.85); }
    }
    const m = out.length, pos = new Float32Array(m * 3), nor = new Float32Array(m * 3), uv = new Float32Array(m * 2), col = new Float32Array(m * 3);
    for (let i = 0; i < m; i++) { const v = out[i]; pos[i * 3] = v[0]; pos[i * 3 + 1] = v[1]; pos[i * 3 + 2] = v[2]; nor[i * 3] = v[3]; nor[i * 3 + 1] = v[4]; nor[i * 3 + 2] = v[5]; uv[i * 2] = v[6]; uv[i * 2 + 1] = v[7]; col[i * 3] = v[8]; col[i * 3 + 1] = v[9]; col[i * 3 + 2] = v[10]; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeBoundingBox(); part.geometry = g; if (src !== g0) src.dispose(); g0.dispose();
  }
}

// ------------------------------------------------------------------ houses as they were (def.whole)
// The street models are the wrecked world's: panes smashed to shards, blackout board behind the rest, a heap of rubble at the corner, a patched wall, a hole
// in the bedroom ceiling, and glass that is a mirror (under a night sky it comes out flat maroon, and nothing shows through it). For the nights BEFORE (heath,
// marlow_before) a model gets a second list of parts, `whole`, which world.js draws instead: every opening glazed with a pane you can see through, glazing
// bars, curtains drawn back inside, the heap and the patches gone, the ceiling shut, the gable brick. Colliders and floors are the model's own: nothing moves.
// win: [wall axis ('x': the pane lies in a wall of constant x), where that wall is, from, to (along it), sill, head]
const WHOLE = {
  house_a: { dirt: true, gable: 5, roof: 4.2, out: [-5.1, 5.1, -4.1, 4.1], ceil: [[-4.75, 4.75, 5.93, 6, -3.75, 3.75], [-4.75, -0.05, 2.9, 2.94, -3.75, 3.75], [1, 4.75, 2.9, 2.94, -3.75, 3.75], [-0.05, 1, 2.9, 2.94, -3.75, -2.85], [-0.05, 1, 2.9, 2.94, -0.3, 3.75]], // (upstairs; downstairs, round the stairwell)
    // the front corner upstairs, blown out in the wrecked model: brick outside, plaster in, round the two windows it had
    patch: [['brick', 1.9, 4.985, 5.36, 5.98, 3.8, 3.985], ['brick', 3.64, 4.985, 3.2, 5.4, 3.8, 3.985], ['brick', 4.8, 4.985, 5.36, 5.98, 0.3, 3.985], ['brick', 4.8, 4.985, 3.2, 5.4, 2.19, 3.985], ['plaster', 1.9, 4.79, 5.36, 5.95, 3.765, 3.8], ['plaster', 3.64, 4.79, 3.05, 5.4, 3.765, 3.8], ['plaster', 4.765, 4.8, 5.36, 5.95, 0.3, 3.8], ['plaster', 4.765, 4.8, 3.05, 5.4, 2.19, 3.8]], tri: [['brick', [4.985, 5.97, 4.0], [4.985, 5.97, 0], [4.985, 8.8, 0]]],
    win: [['z', 3.88, -3.8, -2.2, 1, 2.4], ['z', 3.88, 2.2, 3.8, 1, 2.4], ['z', -3.88, 2.2, 3.8, 1.3, 2.4], ['x', -4.88, -2.95, -1.65, 1, 2.4], ['x', -4.88, 1.65, 2.95, 1, 2.4], ['x', 4.88, 0.9, 2.3, 1, 2.4],
      ['z', 3.88, -3.65, -2.35, 4.1, 5.4], ['z', 3.88, -0.65, 0.65, 4.1, 5.4], ['z', 3.88, 2.35, 3.65, 4.1, 5.4], ['z', -3.88, -3.65, -2.35, 4.1, 5.4], ['z', -3.88, 1.85, 3.15, 4.1, 5.4], ['x', -4.88, -2.9, -1.7, 4.1, 5.4], ['x', -4.88, 1.7, 2.9, 4.1, 5.4], ['x', 4.88, -2.4, -1.2, 4.1, 5.4], ['x', 4.88, 1, 2.2, 4.1, 5.4]] },
  house_b: { out: [-8.1, 8.7, -4.1, 4.1], roof: 3,
    // the wing's back corner, and the roof and gable over it
    patch: [['plaster', 5.4, 8.59, 0, 3.2, -3.19, -2.96], ['plaster', 8.36, 8.59, 0, 3.2, -3.19, -1.5]], tri: [['wood_planks', [6.4, 3.18, -3.19], [6.4, 4.12, -3.19], [8.62, 3.18, -3.19]], ['roof_shingle', [6.45, 4.19, -3.6], [6.45, 4.19, -1.7], [9.05, 3.13, -1.7]], ['roof_shingle', [6.45, 4.19, -3.6], [9.05, 3.13, -1.7], [9.05, 3.13, -3.6]]],
    win: [['z', 3.88, 1.2, 2.6, 1, 2.3], ['z', 3.88, -6.5, -3.9, 0.9, 2.4], ['z', -3.88, 0.65, 2.15, 1.1, 2.3], ['z', -3.88, -1.93, -1.27, 1.57, 2.23], ['x', -7.88, -0.5, 1.1, 1, 2.4], ['x', 8.48, 0.27, 1.33, 1.37, 2.13]] },
};
const CURTAIN = [[0.86, 0.8, 0.66], [0.78, 0.66, 0.5], [0.5, 0.58, 0.7], [0.82, 0.78, 0.74], [0.55, 0.62, 0.5]];
// The night sky's own picture (the HDR every material is lit by) is maroon below the horizon, so ceilings, glass and anything in shade came out plum. The
// materials of an ordinary evening take the same amount of that light in moonlight's colour. One twin per material, made once and kept like the originals.
const EVE = new Map(), LIT = { on: true, m: [] };
function evening(m, tag = '') {
  const key = m.uuid + tag; let e = EVE.get(key); if (e) return e; e = m.clone(); e.name = m.name + '_eve' + tag; const was = m.onBeforeCompile, ck = m.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : () => '';
  if (e.isMeshStandardMaterial) { e.onBeforeCompile = (sh, r) => { was.call(m, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )\n iblIrradiance=vec3(dot(iblIrradiance,vec3(.3,.5,.2)))*vec3(.72,.92,1.22); radiance=vec3(dot(radiance,vec3(.3,.5,.2)))*vec3(.72,.92,1.22);\n#endif'); if (m.name === 'glass_whole') sh.fragmentShader = sh.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.directSpecular*=0.;'); /* (no lamp stars in a pane: the bedroom's own moonlight made one just where the machine comes down) */ }; e.customProgramCacheKey = () => ck() + '|eve' + (m.name === 'glass_whole' ? 'g' : ''); }
  EVE.set(key, e); return e;
}
// Every lamp and lit window of such a night, on the mains or off it: when the power goes the street goes dark with it (camplevels.js watches the street lamps)
export function setEvening(on) { if (LIT.on === !!on) return; LIT.on = !!on; for (const q of LIT.m) q(LIT.on); }
const mains = (m) => { const e = evening(m, '_mains'); if (!e.userData.mains) { e.userData.mains = true; const c = e.color.clone(), k = e.emissiveIntensity, f = e.isMeshBasicMaterial ? (on) => { if (on) e.color.copy(c); else e.color.setRGB(0.035, 0.045, 0.06); } : (on) => { e.emissiveIntensity = on ? k : 0; }; LIT.m.push(f); f(LIT.on); } return e; };
// a curtain drawn back: cloth in folds, seen from both sides. Along the wall from b0 to b1, hung q from the middle of the house
function drape(xw, q, b0, b1, y0, y1) { const n = 8, P = [], N = [], U = []; for (let i = 0; i < n; i++) { const a = b0 + (b1 - b0) * i / n, b = b0 + (b1 - b0) * (i + 1) / n, da = i % 2 ? 0.035 : -0.035, l = Math.hypot(b - a, 2 * da), nx = 2 * da / l, nq = (b - a) / l, V = [[a, da, y0], [b, -da, y0], [b, -da, y1], [a, da, y1]];
    for (const [idx, s] of [[[0, 1, 2, 0, 2, 3], 1], [[0, 2, 1, 0, 3, 2], -1]]) for (const j of idx) { const v = V[j]; P.push(xw ? q + v[1] : v[0], v[2], xw ? v[0] : q + v[1]); N.push(xw ? nq * s : nx * s, 0, xw ? nx * s : nq * s); U.push(v[0], v[2]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g; }
const triVerts = (g0) => { const src = g0.index ? g0.toNonIndexed() : g0, A = src.attributes, n = A.position.count, out = []; for (let i = 0; i < n; i++) out.push([A.position.getX(i), A.position.getY(i), A.position.getZ(i), A.normal ? A.normal.getX(i) : 0, A.normal ? A.normal.getY(i) : 1, A.normal ? A.normal.getZ(i) : 0, A.uv ? A.uv.getX(i) : 0, A.uv ? A.uv.getY(i) : 0, A.color ? A.color.getX(i) : 1, A.color ? A.color.getY(i) : 1, A.color ? A.color.getZ(i) : 1]); if (src !== g0) src.dispose(); return out; };
const vertGeo = (out) => { const m = out.length, pos = new Float32Array(m * 3), nor = new Float32Array(m * 3), uv = new Float32Array(m * 2), col = new Float32Array(m * 3); for (let i = 0; i < m; i++) { const v = out[i]; pos[i * 3] = v[0]; pos[i * 3 + 1] = v[1]; pos[i * 3 + 2] = v[2]; nor[i * 3] = v[3]; nor[i * 3 + 1] = v[4]; nor[i * 3 + 2] = v[5]; uv[i * 2] = v[6]; uv[i * 2 + 1] = v[7]; col[i * 3] = v[8]; col[i * 3 + 1] = v[9]; col[i * 3 + 2] = v[10]; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeBoundingBox(); return g; };
const boxAt = (x0, x1, y0, y1, z0, z1) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); // (uv in metres, face by face: wholeMesh turns them into the material's own scale)
  const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv; for (let i = 0; i < P.count; i++) { const ax = Math.abs(N.getX(i)) > 0.5, ay = Math.abs(N.getY(i)) > 0.5; U.setXY(i, ax ? P.getZ(i) : P.getX(i), ay ? P.getZ(i) : P.getY(i)); } return g; };
export function wholeMesh(model) {
  if (!model || model.whole || model.placeholder) return; const S = WHOLE[model.name], parts = [], add = {}, put = (mat) => add[mat] || (add[mat] = []), uk = {};
  if (!Mats.glass_whole) { Mats.glass_whole = evening(new THREE.MeshStandardMaterial({ name: 'glass_whole', color: 0x26333f, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, vertexColors: true })); // (seen through, both ways)
    Mats.glass_dark = evening(new THREE.MeshStandardMaterial({ name: 'glass_dark', color: 0x141d26, roughness: 0.1, metalness: 0.2, side: THREE.DoubleSide, vertexColors: true })); // (a room with no light on behind it; a car)
    Mats.curtain = evening(new THREE.MeshStandardMaterial({ name: 'curtain', color: 0xd8d4cc, roughness: 0.95, metalness: 0, vertexColors: true })); }
  const mat = (mn, m) => (/^emit_warm|^proc_glow$/.test(mn) && (model.name === 'window_lit' || mn !== 'proc_glow') ? mains(m) : /^(emit_|proc_glow|proc_fire|proc_smoke)/.test(mn) ? m : evening(m));
  const inWin = (t, d, m = 0.12) => !!S && S.win.some((w) => { const ax = w[0] === 'x' ? 0 : 2, al = 2 - ax; return t.every((v) => Math.abs(v[ax] - w[1]) < d && v[al] > w[2] - m && v[al] < w[3] + m && v[1] > w[4] - m && v[1] < w[5] + m); });
  const area = (t) => { const ax = t[1][0] - t[0][0], ay = t[1][1] - t[0][1], az = t[1][2] - t[0][2], bx2 = t[2][0] - t[0][0], by = t[2][1] - t[0][1], bz = t[2][2] - t[0][2]; return 0.5 * Math.hypot(ay * bz - az * by, az * bx2 - ax * bz, ax * by - ay * bx2); };
  for (const part of model.parts) {
    const mn = part.matName; if (mn === 'rubble') continue; if (!S && mn !== 'glass') { parts.push({ geometry: part.geometry, material: mat(mn, part.material), matName: mn }); continue; }
    const T = triVerts(part.geometry), out = [];
    for (let i = 0; i + 2 < T.length; i += 3) { const t = [T[i], T[i + 1], T[i + 2]], y0 = Math.min(t[0][1], t[1][1], t[2][1]), y1 = Math.max(t[0][1], t[1][1], t[2][1]);
      if (mn === 'glass') { if (S || area(t) < 0.25) continue; } // every pane is put back below; in a model nobody has measured the shards go and the big pieces stay
      else if ((mn === 'plastic_dark' && inWin(t, 0.2)) || (mn === 'wood_planks' && inWin(t, 0.2, 0.22))) continue; // the blackout board behind a window, the planks nailed across one
      else if (mn === 'concrete_dirty' && (S.dirt || y1 < 0.9)) continue; // patches on the wall, lumps on the verge
      else if (mn === 'roof_shingle' && y1 < 0.6) continue; // tiles that came down, on the grass and through the ceiling
      else if ((mn === 'brick' || mn === 'plaster' || (mn === 'wood_dark' && y1 < 0.36)) && y1 < 0.6 && area(t) < 0.6 && t.every((v) => v[0] < S.out[0] || v[0] > S.out[1] || v[2] < S.out[2] || v[2] > S.out[3])) continue; // loose bricks, a fallen timber: nothing lies on the grass
      else if (mn === 'wood_planks' && S.gable && y0 > 5.9 && t.every((v) => Math.abs(Math.abs(v[0]) - S.gable) < 0.06)) { for (const v of t) put('brick').push([v[0], v[1], v[2], v[3], v[4], v[5], v[2], v[1], 0.8, 0.8, 0.8]); continue; } // the gable: boards that read maroon by night
      if (!uk[mn]) { const d = Math.hypot(t[1][0] - t[0][0], t[1][1] - t[0][1], t[1][2] - t[0][2]); if (d > 0.8) uk[mn] = Math.hypot(t[1][6] - t[0][6], t[1][7] - t[0][7]) / d; } // (how many turns of its brick or plaster this model lays to a metre, for what is added)
      out.push(...t); }
    // the roof: one slope has a hole through it. A lining of the same tile lies a hand under each main slope, so the hole shows tile and the loft is shut
    if (mn === 'roof_shingle' && S.roof) for (const sg of [-1, 1]) { let best = null, bn = null, bA = 0, z0 = 1e9, z1 = -1e9, x0 = 1e9, x1 = -1e9;
      for (let i = 0; i + 2 < T.length; i += 3) { const t = [T[i], T[i + 1], T[i + 2]]; if (Math.min(t[0][1], t[1][1], t[2][1]) < S.roof) continue; const ax = t[1][0] - t[0][0], ay = t[1][1] - t[0][1], az = t[1][2] - t[0][2], cx = t[2][0] - t[0][0], cy = t[2][1] - t[0][1], cz = t[2][2] - t[0][2]; let n = [ay * cz - az * cy, az * cx - ax * cz, ax * cy - ay * cx]; const l = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map((q) => q / l * Math.sign(n[1] || 1));
        if (n[1] < 0.4 || sg * n[2] < 0.3 || Math.abs(n[0]) > 0.05) continue; if (l > bA) { bA = l; best = t; bn = n; } for (const v of t) { z0 = Math.min(z0, v[2]); z1 = Math.max(z1, v[2]); x0 = Math.min(x0, v[0]); x1 = Math.max(x1, v[0]); } }
      if (best) { const d01 = Math.hypot(best[1][0] - best[0][0], best[1][1] - best[0][1], best[1][2] - best[0][2]) || 1, k = Math.hypot(best[1][6] - best[0][6], best[1][7] - best[0][7]) / d01 || 0.3, Y = (z) => best[0][1] - bn[2] / bn[1] * (z - best[0][2]) - 0.03, V = (x, z) => [x, Y(z), z, bn[0], bn[1], bn[2], x * k, z / bn[1] * k, best[0][8] * 0.66, best[0][9] * 0.66, best[0][10] * 0.66];
        const a = V(x0 + 0.05, z0 + 0.05), b = V(x1 - 0.05, z0 + 0.05), c = V(x1 - 0.05, z1 - 0.05), e = V(x0 + 0.05, z1 - 0.05); out.push(a, c, b, a, e, c, a, b, c, a, c, e); } } // (both windings: whichever way the tile's own faces are wound)
    if (mn === 'glass') { if (!S && out.length) parts.push({ geometry: vertGeo(out), material: Mats.glass_dark, matName: 'glass_dark' }); continue; } parts.push({ geometry: vertGeo(out), material: mat(mn, part.material), matName: mn });
  }
  if (S) {
    S.win.forEach((w, i) => { const x = w[0] === 'x', p = w[1], a0 = w[2], a1 = w[3], y0 = w[4], y1 = w[5], am = (a0 + a1) / 2, ym = (y0 + y1) / 2, q = p - Math.sign(p) * 0.2, cc = CURTAIN[(i * 7 + model.name.length) % CURTAIN.length];
      const pane = new THREE.PlaneGeometry(a1 - a0, y1 - y0); if (x) pane.rotateY(Math.PI / 2); pane.translate(x ? p : am, ym, x ? am : p); pushGeo(put('glass_whole'), pane, 1);
      for (const [b0, b1, c0, c1] of [[am - 0.022, am + 0.022, y0, y1], [a0, a1, ym - 0.022, ym + 0.022]]) pushGeo(put('paint_white'), x ? boxAt(p - 0.03, p + 0.03, c0, c1, b0, b1) : boxAt(b0, b1, c0, c1, p - 0.03, p + 0.03), 0.95); // glazing bars
      for (const [b0, b1] of [[a0 - 0.24, a0 + 0.13], [a1 - 0.13, a1 + 0.24]]) pushGeo(put('curtain'), drape(x, q, b0, b1, y0 - 0.14, y1 + 0.12), cc); // curtains, drawn back clear of the glass
      pushGeo(put('curtain'), x ? boxAt(q - 0.03, q + 0.03, y1 + 0.08, y1 + 0.2, a0 - 0.3, a1 + 0.3) : boxAt(a0 - 0.3, a1 + 0.3, y1 + 0.08, y1 + 0.2, q - 0.03, q + 0.03), cc); }); // and the pelmet they hang from
    for (const b of S.ceil || []) pushGeo(put('plaster'), boxAt(...b), 0.9);
    for (const [m, ...b] of S.patch || []) pushGeo(put(m), boxAt(...b), m === 'brick' ? 0.8 : 0.9);
    for (const [m, a, b, c] of S.tri || []) { const e = b.map((v, i) => v - a[i]), f = c.map((v, i) => v - a[i]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n) || 1, s = (Math.abs(n[0]) / l > 0.9 ? Math.sign(n[0] * a[0]) : n[1] / l > 0.1 || n[2] < -0.1 ? 1 : -1) / l, V = (p) => [p[0], p[1], p[2], n[0] * s, n[1] * s, n[2] * s, Math.abs(n[0]) / l > 0.9 ? p[2] : p[0], m === 'roof_shingle' ? p[2] : p[1], 0.8, 0.8, 0.8]; put(m).push(V(a), V(b), V(c), V(a), V(c), V(b)); } // (both windings)
    for (const k in add) { const A = add[k]; if (!A || !A.length) continue; const P = parts.find((q) => q.matName === k); for (const v of A) { v[6] *= uk[k] || 0.5; v[7] *= uk[k] || 0.5; } if (P) { const T = triVerts(P.geometry); P.geometry.dispose(); P.geometry = vertGeo(T.concat(A)); } else if (Mats[k]) parts.push({ geometry: vertGeo(A), material: /^(glass_|curtain)/.test(k) ? Mats[k] : mat(k, Mats[k]), matName: k }); }
  }
  model.whole = parts;
}

// ------------------------------------------------------------------ the campaign's places (camplevels.js)
// Small props for the story levels: the heath (gorse, banks), gardens as they were before (hedges, leafy trees, washing,
// a lit window), the quay (boats, bollards), the road out (a dray you can crawl under, a culvert you can crouch through),
// the pens (the strip heap). Same rules as everything above: seeded, flat-shaded, one vertex-coloured material.
let campDone = false;
export function registerCamp() {
  if (campDone) return; campDone = true; registerProc(); procMats();
  { const r = rnd(501), P = []; for (let i = 0; i < 5; i++) { const g = jitter(new THREE.IcosahedronGeometry(0.55 + r() * 0.35, 1), r, 0.22); g.scale(1, 0.75, 1); g.translate((r() - 0.5) * 1.5, 0.45 + r() * 0.25, (r() - 0.5) * 1.5); P.push(paint(g, (c, x, y) => { c.set(0x2c3f24).multiplyScalar(0.6 + r() * 0.6); if (y > 0.6 && r() < 0.2) c.set(0xc9a51e).multiplyScalar(0.7 + r() * 0.4); })); } reg('gorse', P, []); } // gorse in flower
  { const r = rnd(503), P = []; for (let i = 0; i < 4; i++) P.push(blob(0.4 + r() * 0.3, 1.3, 0.35, 1.2, (r() - 0.5) * 1.6, 0.1, (r() - 0.5) * 1.6, r() < 0.6 ? 0x5a3c52 : 0x4c4a30, r, 0.5, 0.3)); reg('heather', P, []); }
  { const r = rnd(509), P = [blob(1, 2.5, 0.78, 1.05, 0, 0.42, 0, 0x5b4a38, r, 0.35, 0.22), blob(0.8, 1.6, 0.6, 1.0, 0.9, 0.5, 0.2, 0x66553f, r, 0.35, 0.25), blob(0.4, 1.4, 0.3, 1, -1.2, 1.0, 0, 0x4e5a34, r, 0.4, 0.3)]; reg('earth_bank', P, [{ c: [0, 0.62, 0], h: [2.3, 0.62, 0.75], yaw: 0 }], 'low'); } // thrown-up earth: cover to crouch behind
  { const r = rnd(521), P = []; for (let i = 0; i < 6; i++) P.push(blob(1, 0.75, 0.9 + r() * 0.2, 0.6, -2.5 + i, 0.9, (r() - 0.5) * 0.2, 0x26391f, r, 0.5, 0.2)); P.push(bxg(5.6, 0.9, 0.5, 0, 0.45, 0, 0x2a2a1c, r, 0.4)); reg('hedge', P, [{ c: [0, 0.9, 0], h: [3, 0.9, 0.55], yaw: 0 }], 'high'); }
  { const r = rnd(523), P = [], w = 0x6b5c48; for (const x of [-1.75, 1.75]) P.push(bxg(0.16, 1.4, 0.16, x, 0.7, 0, w, r)); for (let k = 0; k < 5; k++) P.push(bxg(3.4, 0.09, 0.05, 0, 0.3 + k * 0.24, 0, w, r, 0.3)); P.push(bxg(3.7, 0.09, 0.05, 0, 0.75, 0.03, w, r, 0.3, 0, 0.33)); reg('field_gate', P, [{ c: [0, 0.65, 0], h: [1.8, 0.65, 0.12], yaw: 0 }], 'low'); }
  { const r = rnd(527), P = []; for (let k = 0; k < 9; k++) P.push(blob(0.36, 1.2, 0.8, 0.75, -1.8 + k * 0.45, 0.3 + (k % 3) * 0.3, (r() - 0.5) * 0.1, [0x77736c, 0x6a665e, 0x868178][k % 3], r, 0.3, 0.25)); P.push(bxg(4.1, 0.9, 0.42, 0, 0.45, 0, 0x6e6a62, r, 0.3), bxg(4.2, 0.12, 0.55, 0, 1.02, 0, 0x8a857b, r, 0.25)); reg('stone_wall', P, [{ c: [0, 0.55, 0], h: [2.05, 0.55, 0.28], yaw: 0 }], 'low'); }
  for (const [name, seed, h, cr] of [['tree_leaf_a', 541, 7.5, 2.6], ['tree_leaf_b', 547, 9.5, 3.2], ['apple_tree', 557, 4.6, 3.1]]) { const r = rnd(seed), P = [cyg(0.16, 0.28, h * 0.55, 7, 0, h * 0.275, 0, 0x3d3026, r, 0.4)]; for (let k = 0; k < 3; k++) { const a = k * 2.1 + r(); P.push(cyg(0.05, 0.12, cr, 5, Math.cos(a) * cr * 0.3, h * 0.55, Math.sin(a) * cr * 0.3, 0x3d3026, r, 0.4, [0, -a, -0.9])); }
    for (let k = 0; k < 6; k++) { const a = k * 1.05 + r(), d = k ? cr * 0.55 : 0; P.push(blob(cr * (0.5 + r() * 0.22), 1, 0.72, 1, Math.cos(a) * d, h * (0.66 + r() * 0.22), Math.sin(a) * d, name === 'apple_tree' ? 0x3a5226 : 0x2f4a26, r, 0.55, 0.3)); } reg(name, P, [{ c: [0, 1.4, 0], h: [0.25, 1.4, 0.25], yaw: 0 }]); }
  { const r = rnd(563), P = [], w = 0x5d5346; for (const x of [-2.4, 2.4]) P.push(bxg(0.08, 2.1, 0.08, x, 1.05, 0, w, r)); P.push(bxg(4.8, 0.02, 0.02, 0, 1.98, 0, 0xb9b3a6, r)); let x = -2.1; for (const c of [0xd8d4c8, 0x7d2f2a, 0xd8d4c8, 0x3d5876, 0xc9b98a, 0xd8d4c8]) { const w2 = 0.45 + r() * 0.35; P.push(bxg(w2, 0.6 + r() * 0.4, 0.02, x + w2 / 2, 1.55, 0, c, r, 0.2, 0, (r() - 0.5) * 0.06)); x += w2 + 0.12; } reg('washing_line', P, []); } // a line of washing nobody took in
  { const r = rnd(569), L = [], P = []; const q = new THREE.PlaneGeometry(0.92, 1.22); L.push(paint(q, (c, x, y) => c.set(0xffc880).multiplyScalar(0.55 + 0.3 * (y + 0.6) + r() * 0.1))); P.push(bxg(1.04, 0.07, 0.05, 0, 0, 0.01, 0x24201c, r), bxg(0.06, 1.3, 0.05, 0, 0, 0.01, 0x24201c, r), bxg(1.1, 0.08, 0.07, 0, -0.66, 0.01, 0x3a342c, r)); reg('window_lit', P, [], 'none', { proc_glow: L }); } // somebody is still up (placed on a wall, y set by the caller)
  { // a dray loaded for the road: the bed stands high on its wheels, and a body can crawl under it between the axles
    const r = rnd(571), P = [], w = 0x54432f; P.push(bxg(4.3, 0.16, 1.9, 0, 1.42, 0, w, r), bxg(4.3, 0.5, 0.06, 0, 1.75, 0.95, w, r), bxg(4.3, 0.5, 0.06, 0, 1.75, -0.95, w, r), bxg(0.06, 0.5, 1.9, -2.15, 1.75, 0, w, r));
    for (const [x, z] of [[-1.5, 1.05], [1.5, 1.05], [-1.5, -1.05], [1.5, -1.05]]) P.push(cyg(0.72, 0.72, 0.1, 14, x, 0.72, z, 0x2b2622, r, 0.3, [Math.PI / 2, 0, 0]), cyg(0.12, 0.12, 0.16, 6, x, 0.72, z, 0x6b5c48, r, 0.3, [Math.PI / 2, 0, 0]));
    for (const x of [-1.5, 1.5]) P.push(cyg(0.06, 0.06, 2.1, 5, x, 0.72, 0, 0x2b2622, r, 0.3, [Math.PI / 2, 0, 0])); for (const z of [-0.6, 0.6]) P.push(cyg(0.04, 0.04, 2.6, 4, 3.4, 1.0, z, w, r, 0.2, [0, 0, 1.36]));
    P.push(bxg(1.3, 0.7, 1.0, -1.2, 1.85, 0.2, 0x5d5346, r, 0.2, 0.1), bxg(0.9, 0.5, 0.7, 0.2, 1.75, -0.3, 0x3c3a48, r, 0.2, -0.3), blob(0.5, 1.3, 0.8, 1, 1.2, 1.8, 0.2, 0x7a6f5c, r), bxg(0.8, 0.9, 0.5, -0.3, 2.3, 0.3, 0x4a3324, r, 0.2, 0.4), blob(0.4, 1.4, 0.7, 1, -1.3, 2.4, -0.1, 0x8b8474, r));
    const cols = [{ c: [0, 1.95, 0], h: [2.15, 0.62, 0.98], yaw: 0 }]; for (const [x, z] of [[-1.5, 1.05], [1.5, 1.05], [-1.5, -1.05], [1.5, -1.05]]) cols.push({ c: [x, 0.66, z], h: [0.72, 0.66, 0.12], yaw: 0 }); reg('dray', P, cols, 'high');
  }
  { const r = rnd(577), P = [], s = new THREE.Shape(); s.moveTo(-2.1, -0.7); s.lineTo(1.2, -0.75); s.quadraticCurveTo(2.2, -0.4, 2.5, 0); s.quadraticCurveTo(2.2, 0.4, 1.2, 0.75); s.lineTo(-2.1, 0.7); s.closePath(); const h = new THREE.ExtrudeGeometry(s, { depth: 0.55, bevelEnabled: false, curveSegments: 4 }); h.rotateX(-Math.PI / 2); h.rotateY(Math.PI / 2);
    P.push(paint(h, (c, x, y) => { c.set(y > 0.5 ? 0x2a2622 : [0x3d5876, 0x6b5c48][0]).multiplyScalar(0.6 + r() * 0.5); if (y < 0.12) c.set(0x3a2a22); })); for (const z of [-0.9, 0.3, 1.2]) P.push(bxg(1.3, 0.05, 0.22, 0, 0.42, z, 0x7b6a52, r)); P.push(cyg(0.025, 0.03, 2.6, 4, 0.5, 0.5, 0.2, 0x7b6a52, r, 0.2, [1.5, 0, 0.2]));
    reg('rowboat', P, [{ c: [0, 0.3, 0.2], h: [0.75, 0.3, 2.2], yaw: 0 }], 'low'); } // a clinker boat pulled up; bow to +z
  { const r = rnd(587); reg('bollard', [cyg(0.2, 0.3, 0.8, 9, 0, 0.4, 0, 0x1d1f22, r, 0.3), cyg(0.36, 0.22, 0.22, 9, 0, 0.9, 0, 0x26282b, r, 0.3)], [{ c: [0, 0.5, 0], h: [0.3, 0.5, 0.3], yaw: 0 }], 'low'); }
  { // a field drain under a farm crossing: the pipe is big enough to crouch through (along x); standing, you do not fit
    const r = rnd(593), P = [blob(1, 2.7, 1.7, 3.9, 0, 0.05, 0, 0x4f5235, r, 0.35, 0.16)]; const pipe = new THREE.CylinderGeometry(0.86, 0.86, 5.5, 12, 1, true); pipe.rotateZ(Math.PI / 2); pipe.translate(0, 0.72, 0); P.push(paint(pipe, (c) => c.set(0x24231f).multiplyScalar(0.6 + r() * 0.6)));
    for (const x of [-2.72, 2.72]) { const ring = new THREE.RingGeometry(0.84, 1.25, 12); ring.rotateY(Math.PI / 2); ring.translate(x, 0.72, 0); P.push(paint(ring, (c) => c.set(0x8a877d).multiplyScalar(0.7 + r() * 0.4))); P.push(bxg(0.14, 0.5, 2.9, x, 1.75, 0, 0x8a877d, r, 0.3)); }
    reg('culvert', P, [{ c: [0, 0.85, 2.2], h: [2.6, 0.85, 1.4], yaw: 0 }, { c: [0, 0.85, -2.2], h: [2.6, 0.85, 1.4], yaw: 0 }, { c: [0, 1.52, 0], h: [2.6, 0.2, 0.82], yaw: 0 }], 'full'); }
  { // the strip heap: what was taken off the people in the rows. Shoes, mostly.
    const r = rnd(599), P = [blob(1, 3.2, 1.0, 2.6, 0, 0.15, 0, 0x3b3631, r, 0.4, 0.2)], cols = [0x4a3324, 0x5d5346, 0x30343c, 0x6b5a3d, 0x7d2f2a, 0x39455a, 0xa59c88, 0x16120f];
    for (let k = 0; k < 150; k++) { const a = r() * 6.283, d = Math.sqrt(r()), x = Math.cos(a) * d * 3.3, z = Math.sin(a) * d * 2.7, y = 1.15 * (1 - d * d) + 0.06; if (k % 4) P.push(bxg(0.11, 0.07, 0.27, x, y, z, cols[7 - (k % 3)], r, 0.5, r() * 6)); else P.push(bxg(0.3 + r() * 0.4, 0.14 + r() * 0.2, 0.25 + r() * 0.2, x, y + 0.05, z, cols[k % 7], r, 0.3, r() * 6, (r() - 0.5) * 0.6)); }
    for (let k = 0; k < 9; k++) P.push(blob(0.3, 1.5, 0.35, 1.1, (r() - 0.5) * 5, 0.5 + r() * 0.5, (r() - 0.5) * 4, cols[k % 7], r, 0.3)); reg('strip_heap', P, [{ c: [0, 0.5, 0], h: [2.2, 0.5, 1.8], yaw: 0 }], 'low'); }
  { const r = rnd(601), P = [], br = 0x6a4a3c; P.push(bxg(0.25, 0.9, 2.6, -0.85, 0.45, 0, br, r, 0.3), bxg(0.25, 0.9, 2.6, 0.85, 0.45, 0, br, r, 0.3), bxg(1.95, 1.1, 0.25, 0, 0.55, -1.3, br, r, 0.3)); const d = new THREE.PlaneGeometry(1.45, 2.6); d.rotateX(-Math.PI / 2 + 0.34); d.translate(0, 0.5, 0.05); P.push(paint(d, (c) => c.set(0x050505)));
    for (const s of [-1, 1]) P.push(bxg(0.72, 0.06, 2.7, s * 1.25, 0.95, 0, 0x4a4136, r, 0.3, 0, s * -1.1)); reg('cellar_steps', P, [{ c: [-0.85, 0.45, 0], h: [0.14, 0.45, 1.3], yaw: 0 }, { c: [0.85, 0.45, 0], h: [0.14, 0.45, 1.3], yaw: 0 }, { c: [0, 0.55, -1.3], h: [1, 0.55, 0.14], yaw: 0 }], 'low'); } // outside cellar doors, thrown open (mouth to +z)
  { const r = rnd(607), P = [cyg(0.07, 0.09, 1.25, 7, 0, 0.9, 0, 0x26302c, r, 0.3), cyg(0.12, 0.12, 0.3, 7, 0, 1.55, 0, 0x26302c, r, 0.3), cyg(0.035, 0.035, 0.5, 5, 0, 1.35, 0.25, 0x26302c, r, 0.3, [Math.PI / 2, 0, 0]), cyg(0.025, 0.025, 0.9, 5, 0, 1.75, -0.35, 0x1d1f22, r, 0.3, [0.9, 0, 0]), bxg(1.1, 0.42, 0.6, 0, 0.21, 0.55, 0x77736c, r, 0.25)]; reg('hand_pump', P, [{ c: [0, 0.5, 0.3], h: [0.5, 0.5, 0.55], yaw: 0 }], 'low'); }
  // Fire (airMats above): a roof that is alight, seen from the street; and a roof-line that is well alight, nine metres along the ridge, tongues to six or
  // seven, lower and hotter ones in front of and behind them, a glow round the whole of it and sparks going up out of it
  airMats();
  { const r = rnd(613), L = [glowCard(0, 0, 0, 3.4, 1.2, r()), reachOf(-3, 3, 0, 5, -3, 3)]; for (let k = 0; k < 3; k++) L.push(flame(-0.8 + k * 0.8, 0, (r() - 0.5) * 0.6, 1.1 + r() * 0.3, 2.2 + r() * 0.9, r())); L.push(flame(0, -0.05, 0.3, 1.2, 1.2, r())); for (let k = 0; k < 4; k++) L.push(spark((r() - 0.5) * 2, 0.6, (r() - 0.5), 0.035 + r() * 0.03, r()));
    reg('flame_card', [bxg(0.2, 0.1, 0.2, 0, -0.2, 0, 0x100d0b, r)], [], 'none', { proc_fire: L }); }
  { const r = rnd(641), L = [glowCard(0, 0, 0, 9.5, 2.6, r()), reachOf(-8, 9, 0, 16, -6, 6)]; for (let k = 0; k < 6; k++) L.push(flame(-3.9 + k * 1.55 + (r() - 0.5) * 0.6, -0.2, (k % 2 ? 0.8 : -0.8) + (r() - 0.5) * 0.5, 1.7 + r() * 0.8, (k === 2 || k === 3 ? 6.0 : 4.2) + r() * 1.5, r()));
    for (let k = 0; k < 4; k++) L.push(flame(-3.4 + k * 2.3, -0.3, k % 2 ? 1.3 : -1.3, 1.7 + r() * 0.4, 2.0 + r() * 1.0, r())); for (let k = 0; k < 14; k++) L.push(spark((r() - 0.5) * 8, 1 + r() * 2, (r() - 0.5) * 2.4, 0.045 + r() * 0.05, r()));
    reg('fire_roof', [bxg(0.2, 0.1, 0.2, 0, -0.4, 0, 0x0d0a08, r)], [], 'none', { proc_fire: L }); }
  // a window with the room behind it alight (on a wall, y by the caller), and the smoke that stands over a burning house: a leaning column, lit from under
  { const r = rnd(643), q = new THREE.PlaneGeometry(0.98, 1.3, 2, 3); reg('window_fire', [bxg(1.1, 0.08, 0.06, 0, 0.68, 0.01, 0x0d0a08, r), bxg(0.06, 1.34, 0.05, 0, 0, 0.012, 0x0d0a08, r)], [], 'none', { proc_fire: [windowCard(q)] }); }
  { const r = rnd(647), L = [reachOf(-9, 34, 0, 72, -9, 14)]; for (let k = 0; k < 15; k++) L.push(puff((k + 0.5) / 15 + (r() - 0.5) * 0.03, 11 + r() * 3, 60 + r() * 6, (r() - 0.5) * 3, (r() - 0.5) * 3)); reg('smoke_col', [bxg(0.2, 0.2, 0.2, 0, -0.4, 0, 0x0d0a08, r)], [], 'none', { proc_smoke: L }); }
  // what a house had in it while it was still somebody's (the prologue's own): a kitchen unit with a worktop (front to +z; it is a container), a table with two chairs pushed in, a made bed (head to -x), a wardrobe (doors to +z)
  { const r = rnd(821), cr = 0xd6cfbe, P = [bxg(0.9, 0.82, 0.52, 0, 0.47, -0.02, cr, r, 0.06), bxg(0.94, 0.05, 0.6, 0, 0.905, 0, 0x5a4a3a, r, 0.1), bxg(0.9, 0.06, 0.46, 0, 0.03, -0.05, 0x2a2622, r, 0.1)]; for (const x of [-0.225, 0.225]) P.push(bxg(0.42, 0.7, 0.02, x, 0.48, 0.25, 0xc9c1ad, r, 0.05), bxg(0.03, 0.12, 0.03, x - Math.sign(x) * 0.15, 0.62, 0.27, 0x6a6a68, r, 0.1)); reg('kitchen_cupboard', P, [{ c: [0, 0.46, 0], h: [0.47, 0.46, 0.3], yaw: 0 }], 'low'); }
  { const r = rnd(823), w = 0x6a5238, P = [bxg(1.3, 0.05, 0.8, 0, 0.75, 0, w, r, 0.12)]; for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.push(bxg(0.06, 0.73, 0.06, sx * 0.58, 0.365, sz * 0.33, 0x5a452f, r, 0.1)); for (const sz of [-1, 1]) { const z = sz * 0.52; P.push(bxg(0.4, 0.04, 0.4, 0.1 * sz, 0.45, z, w, r, 0.12), bxg(0.4, 0.5, 0.04, 0.1 * sz, 0.72, z + sz * 0.2, w, r, 0.12)); for (const lx of [-0.17, 0.17]) for (const lz of [-0.17, 0.17]) P.push(bxg(0.04, 0.44, 0.04, 0.1 * sz + lx, 0.22, z + lz, 0x5a452f, r, 0.1)); } P.push(bxg(0.5, 0.012, 0.36, -0.2, 0.781, 0.05, 0xb8b2a0, r, 0.05, 0.2), cyg(0.06, 0.05, 0.1, 6, 0.3, 0.83, -0.1, 0x8a8f96, r, 0.1));
    reg('kitchen_table', P, [{ c: [0, 0.4, 0], h: [0.66, 0.4, 0.42], yaw: 0 }], 'low'); }
  { const r = rnd(827), P = [bxg(2.0, 0.26, 1.0, 0, 0.2, 0, 0x4a3a2a, r, 0.1), bxg(1.96, 0.2, 0.96, 0, 0.42, 0, 0xcfc8b8, r, 0.05), bxg(1.4, 0.07, 1.0, 0.3, 0.54, 0, 0x4a5a6e, r, 0.1), bxg(0.34, 0.1, 0.6, -0.76, 0.56, 0, 0xe2ddd0, r, 0.04), bxg(0.06, 0.95, 1.04, -1.0, 0.475, 0, 0x4a3a2a, r, 0.1), bxg(0.05, 0.5, 1.04, 1.0, 0.25, 0, 0x4a3a2a, r, 0.1)]; reg('bed_made', P, [{ c: [0, 0.3, 0], h: [1.02, 0.3, 0.52], yaw: 0 }], 'low'); }
  { const r = rnd(829), w = 0x4f3d2b, P = [bxg(1.1, 1.9, 0.55, 0, 0.95, 0, w, r, 0.08), bxg(1.16, 0.06, 0.6, 0, 1.93, 0, 0x3f3022, r, 0.08)]; for (const x of [-0.27, 0.27]) P.push(bxg(0.5, 1.7, 0.02, x, 1.0, 0.28, 0x5a4632, r, 0.06), bxg(0.025, 0.14, 0.03, x - Math.sign(x) * 0.2, 1.0, 0.3, 0x9a8a5a, r, 0.1)); reg('wardrobe', P, [{ c: [0, 0.95, 0], h: [0.56, 0.95, 0.3], yaw: 0 }], 'full'); }
  // the plot a car park stands on (camplevels builds the decks): a slab with the filling station's footprint exactly, so that swapping one for the other moves nothing else in the town
  { const r = rnd(831); reg('carpark_pad', [bxg(20.6, 0.04, 21.3, 0, 0.02, 0, 0x4c4b48, r, 0.06)], [], 'none'); Assets.manifest.env.carpark_pad.footprint = [10.48, 10.84]; }
  // a thread of smoke from a chimney that somebody is keeping in: nine metres of it, leaning downwind, thinning to nothing (the only smoke in the campaign that means a kettle)
  { const r = rnd(811), L = [reachOf(-1.5, 5, 0, 11, -1.5, 2.5)]; for (let k = 0; k < 11; k++) L.push(puff((k + 0.5) / 11, 1.25 + r() * 0.3, 9.5 + r())); reg('chimney_smoke', [bxg(0.1, 0.1, 0.1, 0, -0.3, 0, 0x0d0a08, r)], [], 'none', { proc_smoke: L }); }
  { const r = rnd(653), P = [], red = 0xb8281e; for (const x of [-0.36, 0.36]) { const t = new THREE.TorusGeometry(0.2, 0.03, 4, 10); t.rotateY(0); t.translate(x, 0.23, 0); P.push(paint(t, (c) => c.set(0x16161a))); } P.push(cyg(0.022, 0.022, 0.62, 5, 0, 0.42, 0, red, r, 0.2, [0, 0, 1.2]), cyg(0.02, 0.02, 0.42, 5, 0.3, 0.44, 0, red, r, 0.2, [0, 0, -0.35]), cyg(0.018, 0.018, 0.36, 5, 0.37, 0.68, 0, 0x9a9c9e, r, 0.2, [Math.PI / 2, 0, 0]), bxg(0.2, 0.05, 0.1, -0.26, 0.6, 0, 0x1c1c1c, r)); for (const g of P) { g.rotateX(1.25); g.translate(0, 0.02, -0.25); } reg('child_bike', P, []); } // a child's bike left on its side on the grass where it was dropped at teatime
  { const r = rnd(617), P = []; for (let k = 0; k < 7; k++) { const x = -1.8 + k * 0.6; P.push(cyg(0.015, 0.015, 2.1, 4, x, 1.0, 0.18, 0x8a7a58, r, 0.2, [-0.17, 0, 0]), cyg(0.015, 0.015, 2.1, 4, x, 1.0, -0.18, 0x8a7a58, r, 0.2, [0.17, 0, 0])); if (k % 2) P.push(blob(0.22, 0.8, 1.6, 0.8, x, 0.6 + r() * 0.5, 0, 0x4a4a2a, r, 0.5, 0.3)); } P.push(cyg(0.015, 0.015, 3.8, 4, 0, 1.95, 0, 0x8a7a58, r, 0.2, [0, 0, Math.PI / 2])); reg('bean_row', P, []); } // nothing on the allotments is taller than this
  { const r = rnd(619), P = [bxg(0.12, 2.6, 0.12, 0, 1.3, 0, 0x2a221b, r), bxg(1.1, 0.07, 0.07, 0.5, 2.5, 0, 0x2a221b, r), bxg(0.9, 0.7, 0.05, 0.62, 2.05, 0, 0x3a4a3c, r, 0.2), bxg(0.5, 0.3, 0.06, 0.62, 2.05, 0.01, 0xb9a36a, r, 0.2)]; reg('inn_sign', P, [{ c: [0, 1.3, 0], h: [0.1, 1.3, 0.1], yaw: 0 }]); }
  { const r = rnd(641), RED = 0xa81a14, P = [cyg(0.3, 0.3, 0.16, 12, 0, 0.08, 0, 0x141416, r, 0.1), cyg(0.26, 0.26, 1.3, 12, 0, 0.81, 0, RED, r, 0.1), cyg(0.31, 0.31, 0.07, 12, 0, 1.49, 0, RED, r, 0.1), cyg(0.1, 0.3, 0.14, 12, 0, 1.59, 0, RED, r, 0.1), bxg(0.26, 0.035, 0.03, 0, 1.24, 0.252, 0x0c0c0d, r, 0.05), bxg(0.2, 0.26, 0.02, 0, 0.92, 0.258, 0xd8d4c8, r, 0.1)]; reg('pillar_box', P, [{ c: [0, 0.8, 0], h: [0.3, 0.8, 0.3], yaw: 0 }]); } // the red pillar box at the kerb (slot and plate to +z)
}
