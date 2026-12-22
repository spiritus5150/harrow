// One compound, built: hqbuild.js says what stands where; this puts it in the scene and in the world's colliders,
// walk grid and walkable floors, and takes it all out again when the base changes. Everything is boxes merged into two
// meshes (lit and glowing) with vertex colours, plus a few painted planes (flags, murals, the sign), the gate leaf and
// the floodlight beams: a handful of draw calls a base.
import * as THREE from 'three';
import { WALK_Y } from './hqbuild.js';
import { makeLightCone } from './fx.js';

let LIT = null, GLOW = null, BEAM = null, CONE = null, GHOST = null, BAD = null; const TEX = new Map(), _c = new THREE.Color();
function mats() { if (!LIT) { LIT = new THREE.MeshLambertMaterial({ vertexColors: true }); GLOW = new THREE.MeshBasicMaterial({ vertexColors: true }); { const c = makeLightCone(30, 7, 0xfff2c8); CONE = c.geometry; BEAM = c.material; BEAM.uniforms.power.value = 1.2; } /* one searchlight cone (fx.js: falls off along its length and toward its edges, fades near the eye) for every floodlight of every base: a flat-coloured cone read as a solid cream polygon */GHOST = new THREE.MeshBasicMaterial({ color: 0x7fe8ff, transparent: true, opacity: 0.45, depthWrite: false }); BAD = new THREE.MeshBasicMaterial({ color: 0xff5a4a, transparent: true, opacity: 0.45, depthWrite: false }); } }
const FN = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], FU = [[0, 0, -1], [0, 0, 1], [1, 0, 0], [1, 0, 0], [1, 0, 0], [-1, 0, 0]], FV = [[0, 1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1], [0, 1, 0], [0, 1, 0]], Q = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
// boxes: [x, y, z, w, h, d, colour, yaw?] -> one geometry
export function boxGeo(boxes) {
  const n = boxes.length, P = new Float32Array(n * 72), N = new Float32Array(n * 72), C = new Float32Array(n * 72), I = n * 24 > 65535 ? new Uint32Array(n * 36) : new Uint16Array(n * 36); let v = 0, ii = 0;
  for (const b of boxes) { const hx = b[3] / 2, hy = b[4] / 2, hz = b[5] / 2, cs = b[7] ? Math.cos(b[7]) : 1, sn = b[7] ? Math.sin(b[7]) : 0; _c.setHex(b[6]);
    for (let f = 0; f < 6; f++) { const nn = FN[f], u = FU[f], w = FV[f], k = f < 2 ? 0.86 : f === 2 ? 1.08 : f === 3 ? 0.6 : 0.95, base = v / 3; // a little shading baked into the faces, so flat colours read as solid
      for (const q of Q) { const lx = (nn[0] + u[0] * q[0] + w[0] * q[1]) * hx, ly = (nn[1] + u[1] * q[0] + w[1] * q[1]) * hy, lz = (nn[2] + u[2] * q[0] + w[2] * q[1]) * hz;
        P[v] = b[0] + lx * cs + lz * sn; P[v + 1] = b[1] + ly; P[v + 2] = b[2] - lx * sn + lz * cs; N[v] = nn[0] * cs + nn[2] * sn; N[v + 1] = nn[1]; N[v + 2] = -nn[0] * sn + nn[2] * cs; C[v] = _c.r * k; C[v + 1] = _c.g * k; C[v + 2] = _c.b * k; v += 3; }
      I[ii++] = base; I[ii++] = base + 1; I[ii++] = base + 2; I[ii++] = base; I[ii++] = base + 2; I[ii++] = base + 3; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}
// ---- painted things. All drawn on a canvas (text included: nothing a player types is ever put in the page as markup).
const css = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0');
function emblem(x, n, col) {
  x.strokeStyle = x.fillStyle = col; x.lineWidth = 9; x.lineCap = 'round'; x.lineJoin = 'round'; const L = (...p) => { x.beginPath(); x.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.stroke(); }, O = (cx, cy, r, fill) => { x.beginPath(); x.arc(cx, cy, r, 0, 6.3); fill ? x.fill() : x.stroke(); };
  if (n === 1) { x.beginPath(); x.ellipse(64, 34, 30, 14, 0, 0, 6.3); x.fill(); L(48, 44, 30, 78, 22, 112); L(64, 48, 64, 70); L(60, 84, 74, 114); L(80, 44, 98, 80, 106, 112); L(20, 20, 108, 108); } // a tripod, struck through
  else if (n === 2) { x.beginPath(); x.roundRect(40, 58, 48, 46, 10); x.fill(); for (let i = 0; i < 4; i++) L(46 + i * 12, 60, 46 + i * 12, 22 + Math.abs(i - 1.5) * 8); L(40, 80, 22, 62); }
  else if (n === 3) { x.beginPath(); x.arc(64, 84, 26, Math.PI, 0); x.fill(); for (let i = 0; i < 7; i++) { const a = Math.PI + (i + 0.5) * Math.PI / 7; L(64 + Math.cos(a) * 36, 84 + Math.sin(a) * 36, 64 + Math.cos(a) * 54, 84 + Math.sin(a) * 54); } L(16, 92, 112, 92); }
  else if (n === 4) { L(64, 112, 64, 30); for (let i = 0; i < 5; i++) { const y = 34 + i * 14; L(64, y + 12, 46, y - 2); L(64, y + 12, 82, y - 2); } }
  else if (n === 5) { x.beginPath(); x.moveTo(20, 42); x.lineTo(108, 42); x.lineTo(92, 62); x.lineTo(78, 62); x.lineTo(78, 82); x.lineTo(98, 100); x.lineTo(30, 100); x.lineTo(50, 82); x.lineTo(50, 62); x.lineTo(36, 62); x.closePath(); x.fill(); }
  else if (n === 6) { x.beginPath(); x.moveTo(12, 64); x.quadraticCurveTo(64, 14, 116, 64); x.quadraticCurveTo(64, 114, 12, 64); x.stroke(); O(64, 64, 17, true); }
  else if (n === 7) { x.beginPath(); x.moveTo(18, 70); x.quadraticCurveTo(50, 30, 84, 44); x.lineTo(112, 36); x.lineTo(92, 56); x.quadraticCurveTo(84, 92, 44, 90); x.lineTo(20, 104); x.lineTo(34, 82); x.closePath(); x.fill(); L(60, 90, 56, 112); L(72, 88, 74, 112); }
  else if (n === 8) { O(64, 16, 8); x.beginPath(); x.roundRect(42, 30, 44, 62, 8); x.stroke(); L(36, 30, 92, 30); L(40, 96, 88, 96); x.beginPath(); x.moveTo(64, 78); x.quadraticCurveTo(50, 62, 64, 44); x.quadraticCurveTo(78, 62, 64, 78); x.fill(); }
  else if (n === 9) { for (const [cx, cy] of [[64, 34], [34, 86], [94, 86]]) { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 9 : 22; x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } x.closePath(); x.fill(); } }
  else if (n === 10) { L(14, 36, 114, 36); for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(20 + i * 22, 40); x.lineTo(32 + i * 22, 40); x.lineTo(26 + i * 22, 104); x.closePath(); x.fill(); } }
}
function texOf(d) {
  const key = d.k === 'sign' ? 's|' + d.text + '|' + d.c + '|' + d.bg : d.k === 'flag' ? 'f|' + d.pat + '|' + d.a + '|' + d.b : 'e|' + d.n + '|' + d.c; let t = TEX.get(key); if (t) return t;
  const cv = document.createElement('canvas'), x = cv.getContext('2d');
  if (d.k === 'sign') { cv.width = 512; cv.height = 64; if (d.bg) { x.fillStyle = css(d.bg); x.fillRect(0, 0, 512, 64); x.strokeStyle = css(d.c); x.lineWidth = 4; x.strokeRect(3, 3, 506, 58); } x.fillStyle = css(d.c); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 40px Georgia, "Times New Roman", serif'; x.fillText(String(d.text).toUpperCase(), 256, 35, 480); }
  else if (d.k === 'flag') { cv.width = 64; cv.height = 128; const a = css(d.a), b = css(d.b); x.fillStyle = a; x.fillRect(0, 0, 64, 128); x.fillStyle = b; const p = d.pat;
    if (p === 1) x.fillRect(0, 64, 64, 64); else if (p === 2) { x.fillRect(26, 0, 12, 128); x.fillRect(0, 40, 64, 12); } else if (p === 3) { x.beginPath(); x.moveTo(0, 20); x.lineTo(32, 56); x.lineTo(64, 20); x.lineTo(64, 44); x.lineTo(32, 80); x.lineTo(0, 44); x.closePath(); x.fill(); } else if (p === 4) { for (let i = 0; i < 3; i++) x.fillRect(0, 18 + i * 36, 64, 14); } else if (p === 5) { x.fillRect(0, 0, 32, 64); x.fillRect(32, 64, 32, 64); }
    x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.moveTo(0, 128); x.lineTo(32, 104); x.lineTo(64, 128); x.closePath(); x.fill(); } // a swallow-tail
  else { cv.width = cv.height = 128; emblem(x, d.n, css(d.c)); x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 70; i++) { x.globalAlpha = 0.5; x.fillRect((i * 53) % 128, (i * 97) % 128, 3 + (i % 4), 2 + (i % 3)); } } // stencil paint, worn
  t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.08, side: THREE.DoubleSide }); /* lit like the walls it hangs on (unlit and untonemapped, paint and cloth glowed at night) */ t.mat = m; TEX.set(key, t); return t;
}
export function disposeHqTex() { for (const t of TEX.values()) { t.mat.dispose(); t.dispose(); } TEX.clear(); }
const PLANE = new THREE.PlaneGeometry(1, 1);

// put the walk grid right again over a compound after its colliders changed (keep: cells that must stay shut, e.g. beyond a Quick Raid's cordon)
export function navStamp(W, h, keep) {
  if (!W.nav) return; const N = W.N, off = W.navOff, m = h.hs + 2.5, R = 0.38;
  for (let i = Math.floor(h.x - m + off); i <= Math.floor(h.x + m + off); i++) for (let j = Math.floor(h.z - m + off); j <= Math.floor(h.z + m + off); j++) { if (i < 0 || j < 0 || i >= N || j >= N) continue; const x = i + 0.5 - off, z = j + 0.5 - off; W.nav[i + j * N] = Math.abs(x) > W.half || Math.abs(z) > W.half || (keep && !keep(x, z)) ? 1 : 0; }
  for (const c of W.cols) { if (c.dead || c.y1 < 0.5 || c.y0 > 1.5 || c.flag === 2) continue; const ex = Math.abs(c.hx * c.c) + Math.abs(c.hz * c.s) + R, ez = Math.abs(c.hx * c.s) + Math.abs(c.hz * c.c) + R; if (Math.abs(c.x - h.x) > m + ex || Math.abs(c.z - h.z) > m + ez) continue;
    for (let i = Math.max(Math.floor(c.x - ex + off), Math.floor(h.x - m + off)); i <= Math.min(Math.floor(c.x + ex + off), Math.floor(h.x + m + off)); i++) for (let j = Math.max(Math.floor(c.z - ez + off), Math.floor(h.z - m + off)); j <= Math.min(Math.floor(c.z + ez + off), Math.floor(h.z + m + off)); j++) { if (i < 0 || j < 0 || i >= N || j >= N) continue; const px = i + 0.5 - off - c.x, pz = j + 0.5 - off - c.z, lx = px * c.c - pz * c.s, lz = px * c.s + pz * c.c; if (Math.abs(lx) < c.hx + R && Math.abs(lz) < c.hz + R) W.nav[i + j * N] = 1; } }
}

export class HQView {
  constructor(raid, h, keep) { mats(); this.raid = raid; this.h = h; this.keep = keep || null; this.g = null; this.cols = []; this.storeys = []; this.spec = null; this.gate = null; this.gateCol = null; this.open = 0; this.beams = []; this.t = h.i * 1.7; this.ghostM = null; this.caps = null; }
  // the world's own blocks above the slabs come out once; ours go in at the height this wall tier stands to
  _caps() { if (this.caps) return; const W = this.raid.world, h = this.h; this.caps = W.cols.filter((c) => c.flag === 2 && c.y0 === 0 && c.y1 === 7 && Math.abs(c.x - h.x) < h.hs + 2 && Math.abs(c.z - h.z) < h.hs + 2); for (const c of this.caps) c.dead = true; }
  apply(S) {
    const R = this.raid, W = R.world, h = this.h; const pk = JSON.stringify([S.cols, S.floors, S.towers, S.gate ? [S.gate.x, S.gate.z, S.gate.d, S.gate.h] : 0]), same = !!this.g && pk === this.pk; // (paint, a name, a trophy: when nothing a body can touch has changed, only what is seen is rebuilt)
    this.clear(same); this.pk = pk; this._caps(); this.spec = S; const g = this.g = new THREE.Group(); g.position.set(h.x, 0, h.z);
    if (S.boxes.length) { const m = new THREE.Mesh(boxGeo(S.boxes), LIT); m.castShadow = true; m.receiveShadow = true; g.add(m); } if (S.glow.length) g.add(new THREE.Mesh(boxGeo(S.glow), GLOW));
    for (const d of S.decals) { const m = new THREE.Mesh(PLANE, texOf(d).mat); m.position.set(d.x, d.y, d.z); m.scale.set(d.w, d.h, 1); m.rotation.y = d.ry; g.add(m); }
    if (S.gate) { const G = S.gate, m = this.gate = new THREE.Mesh(boxGeo([[0, G.h / 2, 0, G.w, G.h, G.d, G.c], [0, G.h * 0.3, 0, G.w + 0.06, 0.16, G.d + 0.04, G.c2], [0, G.h * 0.75, 0, G.w + 0.06, 0.16, G.d + 0.04, G.c2]]), LIT); m.castShadow = true; m.position.set(G.x, 0, G.z + G.slide * this.open); g.add(m); if (!same) { this.gateCol = W.addCol(h.x + G.x, h.z + G.z, 0.3, G.d / 2, 0, 0, G.h, 2); this.gateCol.dead = this.open > 0.05; this.cols.push(this.gateCol); } }
    this.beams = []; if (S.beams.length) { for (const b of S.beams) { const m = new THREE.Mesh(CONE, BEAM); m.renderOrder = 4; m.position.set(b.x, b.y, b.z); m.rotation.order = 'YXZ'; g.add(m); this.beams.push(m); } }
    R.gfx.scene.add(g); R.dynamic.push(g);
    if (same) return;
    for (const c of S.cols) this.cols.push(W.addCol(h.x + c.x, h.z + c.z, c.hx, c.hz, 0, c.y0, c.y1, c.flag));
    // floors a body can stand on: the fighting step and its stair are one "building", each tower another (world.js floorAt). No
    // B.nav: nobody but the squad gets inside a compound, so no Scavenger ever plans a way up here.
    const add = (B) => { W.storeys.push(B); this.storeys.push(B); };
    if (S.floors.length) add({ x: h.x, z: h.z, y: 0, c: 1, s: 0, sc: 1, hx: h.hs, hz: h.hs, h: WALK_Y, r: h.hs * 1.5, floors: S.floors, nav: null, razed: false, hq: h.i });
    for (const T of S.towers) add({ x: h.x + T.x, z: h.z + T.z, y: 0, c: T.c, s: T.s, sc: 1, hx: 1.8, hz: 1.8, h: T.top, r: 2.7, floors: T.floors, nav: null, razed: false, hq: h.i });
    navStamp(W, h, this.keep);
  }
  clear(keep) { // (keep: the colliders, floors and walk grid stay as they are; only the meshes go)
    const R = this.raid, W = R.world; if (this.g) { R.gfx.scene.remove(this.g); const i = R.dynamic.indexOf(this.g); if (i >= 0) R.dynamic.splice(i, 1); this.g.traverse((o) => { if (o.geometry && o.geometry !== PLANE && o.geometry !== CONE) o.geometry.dispose(); }); this.g = null; }
    if (!keep) { W.removeCols(this.cols); this.cols = []; for (const B of this.storeys) { const i = W.storeys.indexOf(B); if (i >= 0) W.storeys.splice(i, 1); } this.storeys = []; this.gateCol = null; this.pk = ''; } // (really out of the world's list and its hash: a wall that breaks and is shored up all through a siege left every old copy behind)
    this.gate = null; this.beams = []; this.ghost(null);
  }
  // per frame: the gate slides for its own squad, the floodlights sweep (or hold on a machine that is close)
  update(dt, squadNear, aim) {
    const S = this.spec; if (!S || !this.g) return; this.t += dt;
    if (this.gate) { const want = squadNear ? 1 : 0; if (this.open !== want) { this.open = Math.max(0, Math.min(1, this.open + (want ? dt / 0.8 : -dt / 1.4))); this.gate.position.z = S.gate.z + S.gate.slide * this.open; } this.gateCol.dead = this.open > 0.05 || want === 1; } // (it stops nobody of its own squad: the way is clear the moment it starts to move)
    for (let i = 0; i < this.beams.length; i++) { const m = this.beams[i]; let yaw, pit = 0.42; if (aim) { const dx = aim.x - (this.h.x + m.position.x), dz = aim.z - (this.h.z + m.position.z); yaw = Math.atan2(dx, dz); pit = -Math.atan2((aim.y || 14) - m.position.y, Math.hypot(dx, dz)); } else yaw = Math.atan2(m.position.x, m.position.z) + Math.sin(this.t * 0.35 + i * 2.1) * 0.9; m.rotation.y += Math.atan2(Math.sin(yaw - m.rotation.y), Math.cos(yaw - m.rotation.y)) * Math.min(1, dt * 2.5); m.rotation.x += (pit - m.rotation.x) * Math.min(1, dt * 2.5); }
  }
  // build mode: what would stand there, drawn in light (red when it cannot)
  ghost(boxes, ok = true) { if (this.ghostM) { this.raid.gfx.scene.remove(this.ghostM); this.ghostM.geometry.dispose(); this.ghostM = null; } if (!boxes || !boxes.length) return; const m = this.ghostM = new THREE.Mesh(boxGeo(boxes), ok ? GHOST : BAD); m.position.set(this.h.x, 0.02, this.h.z); m.renderOrder = 5; this.raid.gfx.scene.add(m); }
  dispose() { this.clear(); }
}
