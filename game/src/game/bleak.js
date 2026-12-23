// What the invasion left on the map, and what it is still doing to it. Everything here is dressing and pressure, made
// in code from the map seed (so every player in a co-op or Raid match stands in the same wrecked world) and driven by
// the raid clock (so it worsens at the same rate for all of them). See the design note at the top of world.js.
//   scatter()  before the sector meshes are merged: set-pieces placed like any other prop (pits, burnt woods, heat-ray
//              scars, the exodus road, pyres and graves, the ferry), and the lists for everything drawn separately.
//   finish()   after the walk grid exists: flat decals, notices, the stream, red weed, birds, dogs, drifting scraps.
//   update()   each frame: weed growth and die-back, the player in weed and in black powder, birds, dogs, bells, the
//              far-off cries, fires that start late, and the dread that gfx.js turns into sky.
// Cost: 1 draw call each for decals, notices, the stream, birds, footprints and scraps, 1 per dog (at most 3) and 1 per
// weed chunk in view; nothing is allocated per frame.
import * as THREE from 'three';
import { registerBleak } from './procmodels.js';
import { FRAGMENTS, LOADING, fragments, isCampaign } from './story.js';
import { campaignFragment } from './campaign/lore.js';

const rngOf = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const GC = 2; // metres to a cell of the weed and powder grids
const GROW = 0.04, DIE0 = 0.72, DIEK = 0.45, DYING = 0.05; // weed clock: a tuft is `GROW` in coming up; the oldest die first, from DIE0 on
const WEED_R = 8.5, CHUNK = 128, WEED_SEE = 135;
const WEED = { young: [0.1, 0.25], grown: [0.64, 0.06], dying: [0.9, 0.08], dead: [1.4, 0] }; // def.weed -> [the weed's year at the start, how far the raid moves it]: just come up / standing everywhere / the oldest banks gone white / all of it dead
const SMALL = new Set(['p', 'car', 'lamp', 'pole', 'loot', 'bloom', 'rub', 'tl', 'stop', 'barrier', 'apc', 'pit', 'bl']); // claims a ditch runs past rather than under
const CARS = ['car_sedan', 'car_hatch', 'car_suv', 'car_pickup', 'van'], CAR_TINTS = [0x8f1f1a, 0x1c2e4a, 0x9a9c9e, 0x2a2c2e, 0xc8c6c0, 0x35503c, 0x5a4a32, 0x6f7f8c];
// a figure, arm thrown up, as the flash printed it: outline in metres, feet at 0
const FIG = [[-0.28, 0], [-0.1, 0], [-0.03, 0.8], [0.06, 0], [0.26, 0], [0.2, 0.95], [0.24, 1.4], [0.52, 1.1], [0.6, 1.18], [0.3, 1.55], [0.1, 1.6], [-0.1, 1.6], [-0.3, 1.5], [-0.62, 1.86], [-0.7, 1.8], [-0.36, 1.36], [-0.2, 0.95]];
let figTris = null;
function figure() { if (figTris) return figTris; const s = new THREE.Shape(FIG.map((p) => new THREE.Vector2(p[0], p[1]))), g = new THREE.ShapeGeometry(s), h = new THREE.CircleGeometry(0.135, 10); h.translate(0, 1.74, 0); const out = [];
  for (const q of [g, h]) { const n = q.toNonIndexed(), P = n.attributes.position; for (let i = 0; i < P.count; i++) out.push(P.getX(i), P.getY(i)); n.dispose(); q.dispose(); } return (figTris = out); }

export class Bleak {
  constructor(world) {
    this.W = world; this.rng = rngOf((world.def.seed * 53 + 4409) | 0); registerBleak();
    this.dp = []; this.dc = []; this.pp = []; this.pu = []; this.pn = []; // decal and notice vertices, until finish()
    this.pend = []; this.pits = []; this.pyres = []; this.graves = []; this.bells = []; this.late = []; this.streams = []; this.tufts = []; this.pools = []; this.objs = []; this.disp = [];
    this.U = 0; this.u = 0; this.sweepK = 0; this.t = 0; this.tick = 0; this.ci = 0; this.px = 0; this.pz = 0; this.wd = 0; this.ad = 0; this.trail = []; this.fi = 0; this.foot = 0; this.dynN = 0;
    this.bellT = 20 + this.rng() * 20; this.callT = 45; this.fragT = 55; this.fireT = 0; this.trailT = 3; this.hintW = 0; this.hintA = false;
    const H = world.half; this.gn = Math.ceil(world.S / GC) + 2; this.go = H + GC; this.wT = new Float32Array(this.gn * this.gn).fill(9); this.aG = new Uint8Array(this.gn * this.gn);
    this.lite = !!world.def.tutorial; // the first climb is a lesson: the street is only lightly marked
    this.off = !!world.def.bleakOff || world.def.variant === 'first_night' || (typeof location !== 'undefined' && /[?&]nobleak=1/.test(location.search)); // (bleakOff: the world before any of this, the campaign's first night)
    this.vr = world.def.variant || ''; // the campaign's variants of a town turn some of this up or off (camplevels.js) // (test/perf.js measures the world with and without all of this)
    this.line = LOADING[Math.floor(Math.random() * LOADING.length)]; // shown while the street is built (cosmetic: not from the seed)
  }
  gi(x, z) { const i = Math.floor((x + this.go) / GC), j = Math.floor((z + this.go) / GC); return i < 0 || j < 0 || i >= this.gn || j >= this.gn ? -1 : i + j * this.gn; }
  // ---------------------------------------------------------------- queries (world.js hands these out)
  weedAt(x, z) { const k = this.gi(x, z); if (k < 0) return 0; const t = this.wT[k]; return t > 8 ? 0 : clamp01((this.U - t) / GROW); }
  weedDeadAt(x, z) { const k = this.gi(x, z); if (k < 0) return false; const t = this.wT[k]; return t < 8 && this.U > DIE0 + t * DIEK + DYING * 0.5; }
  ashAt(x, z) { const k = this.gi(x, z); return k < 0 ? 0 : this.aG[k] / 255; }

  // ---------------------------------------------------------------- placement helpers
  ok(x, z, r, m = 0.6) {
    const W = this.W, H = W.half, ps = W.playerSpawn; if (Math.abs(x) > H - 5 - r || Math.abs(z) > H - 5 - r || z < W.waterZ + 4 + r) return false;
    if (ps && Math.hypot(x - ps.x, z - ps.z) < r + 9) return false; for (const e of W.extracts) if (Math.hypot(x - e.x, z - e.z) < r + 8) return false;
    return !W.onRoad(x, z, r + 1.8) && !W.hqAt(x, z, r + 4) && W.clearProps(x, z, r, m); // (small dressing in the way is cleared; anything else and the spot is refused)
  }
  inBlock(blk, r) { const g = this.rng; return [blk.x0 + r + g() * Math.max(0, blk.x1 - blk.x0 - 2 * r), blk.z0 + r + g() * Math.max(0, blk.z1 - blk.z0 - 2 * r)]; }
  // a flat stretch of outside wall on a building: f 0 front, 1 back, 2 and 3 the ends; off -1..1 along it. Found by ray, so a window, a doorway or a lean-to is never mistaken for wall.
  wall(s, f, off, y, hw = 0.3, hh = 0.3) {
    const W = this.W, sz = W.sizeOf(s.model), c = Math.cos(s.yaw), sn = Math.sin(s.yaw), sg = f % 2 ? -1 : 1, fr = f < 2, half = (fr ? sz[2] : sz[0]) / 2, span = Math.max(0, (fr ? sz[0] : sz[2]) / 2 - 0.9 - hw);
    const nx = (fr ? sn : c) * sg, nz = (fr ? c : -sn) * sg, tx = fr ? c : sn, tz = fr ? -sn : c, px = s.x + nx * (half + 2.2) + tx * off * span, pz = s.z + nz * (half + 2.2) + tz * off * span, o = this._o || (this._o = {});
    const t = W.raycast(px, y, pz, -nx, 0, -nz, 4.5, o); if (!o.col || o.col.flag !== 1 || o.nx * nx + o.nz * nz < 0.95 || t < 0.4) return null;
    for (const [a, b] of [[-hw, -hh], [hw, -hh], [-hw, hh], [hw, hh]]) { const t2 = W.raycast(px + tx * a, y + b, pz + tz * a, -nx, 0, -nz, 4.5, o); if (!o.col || Math.abs(t2 - t) > 0.05) return null; }
    return { x: px - nx * (t - 0.04), y, z: pz - nz * (t - 0.04), nx, nz, tx, tz };
  }
  // ---- decals: one mesh of soft-edged dark shapes laid on the ground and on walls (rgba per vertex)
  dv(x, y, z, c, a) { this.dp.push(x, y, z); this.dc.push(c[0], c[1], c[2], a); }
  disc(x, z, r, c, a, y = 0.05, seg = 12, ph = 0) { for (let i = 0; i < seg; i++) { const a0 = i / seg * 6.2832, a1 = (i + 1) / seg * 6.2832, r0 = r * (0.78 + 0.22 * Math.sin(a0 * 3 + ph) * Math.cos(a0 * 5 + ph * 2)), r1 = r * (0.78 + 0.22 * Math.sin(a1 * 3 + ph) * Math.cos(a1 * 5 + ph * 2)); this.dv(x, y, z, c, a); this.dv(x + Math.sin(a0) * r0, y, z + Math.cos(a0) * r0, c, 0); this.dv(x + Math.sin(a1) * r1, y, z + Math.cos(a1) * r1, c, 0); } }
  strip(ax, az, bx, bz, w, c, a, y = 0.05, c2 = null) { const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1, ox = -dz / L * w, oz = dx / L * w, e = c2 || c, ea = c2 ? a * 0.5 : 0;
    for (const s of [-1, 1]) { this.dv(ax, y, az, c, a); this.dv(bx, y, bz, c, a); this.dv(bx + ox * s, y, bz + oz * s, e, ea); this.dv(ax, y, az, c, a); this.dv(bx + ox * s, y, bz + oz * s, e, ea); this.dv(ax + ox * s, y, az + oz * s, e, ea); } }
  figGround(x, z, yaw, len = 1.6) { const F = figure(), c = Math.cos(yaw), s = Math.sin(yaw), col = [0.02, 0.02, 0.02]; this.disc(x, z, 2.2, [0.5, 0.48, 0.44], 0.22, 0.045, 10, yaw); for (let i = 0; i < F.length; i += 2) { const lx = F[i], lz = F[i + 1] * len; this.dv(x + lx * c + lz * s, 0.055, z - lx * s + lz * c, col, 0.8); } }
  figWall(w, sc = 1) { const F = figure(), col = [0.03, 0.028, 0.025], hal = [0.62, 0.6, 0.55]; // the wall round the shape is bleached; the shape is what the body shielded
    const q = (lx, ly, cc, al) => this.dv(w.x + w.tx * lx * sc, ly * sc + 0.02, w.z + w.tz * lx * sc, cc, al);
    for (let i = 0; i < 10; i++) { const a0 = i / 10 * 6.2832, a1 = (i + 1) / 10 * 6.2832; q(0, 1.05, hal, 0.3); q(Math.cos(a0) * 1.25, 1.05 + Math.sin(a0) * 1.25, hal, 0); q(Math.cos(a1) * 1.25, 1.05 + Math.sin(a1) * 1.25, hal, 0); }
    for (let i = 0; i < F.length; i += 2) this.dv(w.x + w.nx * 0.012 + w.tx * F[i] * sc, F[i + 1] * sc + 0.02, w.z + w.nz * 0.012 + w.tz * F[i] * sc, col, 0.78); }
  // ---- notices: one mesh of textured quads on walls (cell 0-3 printed paper, 4-7 paint)
  notice(w, cell, ww, hh, tilt = 0) { const u0 = (cell % 4) / 4, v0 = cell < 4 ? 0.5 : 0, c = Math.cos(tilt), s = Math.sin(tilt), P = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
    for (const [a, b] of P) { const lx = (a * c - b * s) * ww / 2, ly = (a * s + b * c) * hh / 2; this.pp.push(w.x + w.tx * lx, w.y + ly, w.z + w.tz * lx); this.pu.push(u0 + (a > 0 ? 0.25 : 0), v0 + (b > 0 ? 0.5 : 0)); this.pn.push(w.nx, 0, w.nz); } }

  // ---------------------------------------------------------------- set-pieces (before the sector meshes are built)
  // the rail yard asks where the train came off: a stretch of one lane where the wagons stand jack-knifed and burning
  derail(H) { const g = this.rng, x0 = -H * 0.45 + g() * H * 0.9; return (this.der = { lane: Math.floor(g() * 3) - 1, x0, x1: x0 + 50, rng: g }); }
  derailed(x, z) { this.W.fires.push({ x, y: 2.2, z, on: true }); this.disc(x, z, 9, [0.02, 0.02, 0.02], 0.7, 0.05, 12, x); this.late.push({ x: x + 5, y: 1, z: z + 2, at: 0.3 + this.rng() * 0.4 }); }
  scatter() {
    if (this.off || this.W.def.camp) return; /* (a story level places its own traces through the helpers here: camplevels.js) */ const W = this.W, g = this.rng, def = W.def, k = (W.S / 300) ** 2, lite = this.lite, blocks = W.blocks.filter((b) => !W.hqAt((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, 8)), inner = blocks.filter((b) => !b.edge), pool = inner.length ? inner : blocks;
    const pickB = (pred) => { const a = pred ? pool.filter(pred) : pool, b = a.length ? a : pool; return b[Math.floor(g() * b.length)]; };
    const sites = []; for (const m in W.sites) if (m !== 'subway_entrance' && m !== 'tripod_wreck' && m !== 'crane' && m !== 'pier') for (const s of W.sites[m]) if (s.yaw !== undefined) sites.push(s);
    // --- the pit: where a cylinder came down, the lid off it, sand run to glass and the heath burnt black round it
    // (full size where there is open ground for it; in a built-up district a smaller one, come down between the houses)
    const allB = blocks.length ? blocks : pool;
    for (let n = lite ? 0 : Math.min(4, Math.max(1, Math.round(0.6 * k))), t = 0; n > 0 && t < 240; t++) { const sc = t < 60 ? 1 : 0.62, R = 11 * sc, [x, z] = this.inBlock(t < 60 ? pickB() : allB[Math.floor(g() * allB.length)], R + 1); if (!this.ok(x, z, R, sc < 1 ? 0.4 : 1)) continue; const yaw = g() * 6.283;
      W.place('cyl_pit', x, z, yaw, { scale: sc }); W.claim(x, z, R, R, 'pit'); this.pits.push({ x, z, sc }); this.disc(x, z, 15 * sc, [0.03, 0.028, 0.025], 0.82, 0.05, 16, yaw); this.disc(x, z, 6 * sc, [0.0, 0.0, 0.0], 0.6, 0.055, 10, yaw + 1);
      const fx = Math.cos(yaw), fz = -Math.sin(yaw); this.strip(x + fx * 8 * sc, z + fz * 8 * sc, x + fx * 30 * sc, z + fz * 30 * sc, 3.2 * sc, [0.04, 0.035, 0.03], 0.7); this.late.push({ x: x + fx * 13 * sc, y: 0.4, z: z + fz * 13 * sc, at: 0.2 + g() * 0.5 }); n--; }
    // --- burnt woods: pines the ray swept, black spars in their own ash
    for (let n = lite ? 0 : Math.round(1.3 * k) + (def.biome === 'forest' ? 2 : 0), t = 0; n > 0 && t < 40; t++) { const blk = pickB(W.regs && n % 2 ? (b) => b.b === 'forest' : null), [cx, cz] = this.inBlock(blk, 8); if (!this.ok(cx, cz, 1.2)) continue; let put = 0;
      for (let q = 0, m = 9 + Math.floor(g() * 8); q < m; q++) { const a = g() * 6.283, r = 1 + g() * 10, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (!this.ok(x, z, 0.6, 0.3)) continue; W.place(['char_tree_a', 'char_tree_a', 'char_tree_b', 'char_tree_c'][Math.floor(g() * 4)], x, z, g() * 6.283, { scale: 0.8 + g() * 0.6 }); W.claim(x, z, 0.5, 0.5, 'p'); put++; }
      if (put) { this.disc(cx, cz, 13, [0.035, 0.032, 0.03], 0.8, 0.05, 14, cx); this.late.push({ x: cx + 2, y: 0.4, z: cz - 1, at: 0.1 + g() * 0.8 }); n--; } }
    // --- heat-ray scars: one straight line drawn across a block, glassed along its middle, whatever stood in it cut on the slant
    for (let n = lite ? 0 : Math.min(5, Math.max(1, Math.round(k))), t = 0; n > 0 && t < 30; t++) { const blk = pickB(), [x0, z0] = this.inBlock(blk, 6), a = g() * 3.1416, L = 38 + g() * 30, dx = Math.cos(a), dz = Math.sin(a), H = W.half - 8; let run = null, any = 0;
      for (let d = -L / 2; d <= L / 2; d += 2) { const x = x0 + dx * d, z = z0 + dz * d, bad = Math.abs(x) > H || Math.abs(z) > H || z < W.waterZ + 3 || W.isIndoor(x, z) || W.hqAt(x, z, 3); if (bad || d + 2 > L / 2) { if (run) { this.strip(run[0], run[1], x - dx * 2, z - dz * 2, 1.5, [0.02, 0.02, 0.02], 0.85); this.strip(run[0], run[1], x - dx * 2, z - dz * 2, 0.3, [0.1, 0.16, 0.13], 0.9, 0.056); } run = null; } else { if (!run) run = [x, z]; any++; } }
      if (any < 6) continue; n--;
      for (let d = -L / 2 + 4; d < L / 2; d += 7 + g() * 6) { const x = x0 + dx * d, z = z0 + dz * d; if (this.ok(x, z, 2.9, 0.4)) { W.place('ray_wall', x, z, -a + Math.PI / 2 + (g() - 0.5) * 0.5); W.claim(x, z, 2.8, 2.8, 'p'); } else { const sx = x + (g() - 0.5) * 5, sz = z + (g() - 0.5) * 5; if (this.ok(sx, sz, 0.6, 0.3)) { W.place('char_tree_c', sx, sz, g() * 6.283); W.claim(sx, sz, 0.5, 0.5, 'p'); } } if (W.onRoad(x, z, 0) && g() < 0.6) this.figGround(x + (g() - 0.5) * 3, z + (g() - 0.5) * 3, g() * 6.283, 1.5 + g() * 0.8); }
      this.late.push({ x: x0 + dx * 4, y: 0.4, z: z0 + dz * 4, at: g() * 0.9 }); }
    // --- the road out: one stretch of street jammed nose to tail, all facing the same way, and what was carried, dropped
    for (let n = lite ? 0 : W.S > 600 ? 3 : 1, t = 0; n > 0 && t < 20; t++) { const roads = W.roadRects, road = roads[Math.floor(g() * roads.length)], len = road.v ? road.hz * 2 : road.hx * 2, L = Math.min(len - 30, 60 + g() * 40), s0 = (road.v ? road.z - road.hz : road.x - road.hx) + 14 + g() * Math.max(1, len - L - 28), dir = g() < 0.5 ? 1 : -1, Wd = W.roadW, ya = (road.v ? 0 : Math.PI / 2) + (dir > 0 ? 0 : Math.PI);
      const P = (d, off) => (road.v ? [road.x + off, s0 + d] : [s0 + d, road.z + off]); const mid = P(L / 2, 0); if (W.wildAt(mid[0], mid[1]) || W.hqAt(mid[0], mid[1], 30) || L < 30) continue; n--;
      const clr = (x, z, r) => !W.nearNode(x, z, Wd * 0.75) && W.rectFree(x, z, road.v ? r * 0.5 : r, road.v ? r : r * 0.5, 0.3) && Math.hypot(x - W.playerSpawn.x, z - W.playerSpawn.z) > 9 && !W.extracts.some((e) => Math.hypot(x - e.x, z - e.z) < 7);
      for (let d = 0; d < L; d += 5.6 + g() * 1.5) for (const sd of [-1, 1]) { const r = g(), [x, z] = P(d + (sd > 0 ? 2.6 : 0), sd * (Wd / 2 - 2.1) + (g() - 0.5) * 0.5); if (r < 0.76) { if (clr(x, z, 2.5)) { W.place(CARS[Math.floor(g() * CARS.length)], x, z, ya + (g() - 0.5) * 0.3, { tint: CAR_TINTS[Math.floor(g() * CAR_TINTS.length)] }); W.claim(x, z, road.v ? 1.2 : 2.4, road.v ? 2.4 : 1.2, 'car'); } } else if (r < 0.9) { if (clr(x, z, 1.3)) { W.place('handcart', x, z, ya + Math.PI / 2 + (g() - 0.5) * 0.8); W.claim(x, z, 1.2, 1.2, 'car'); } } }
      for (let d = 2; d < L; d += 1.5 + g() * 2) { const [x, z] = P(d, (g() - 0.5) * (Wd - 1.5)); if (!W.rectFree(x, z, 0.5, 0.5, 0) || Math.hypot(x - W.playerSpawn.x, z - W.playerSpawn.z) < 5) continue; const r = g(); W.place(r < 0.4 ? 'luggage_a' : r < 0.7 ? 'luggage_b' : r < 0.86 ? 'clothes_empty' : 'pram', x, z, g() * 6.283, { noCol: true }); }
      // the head of the column is where the ray found it
      const hd = dir > 0 ? L : 0, [hx, hz] = P(hd, 0); this.disc(hx, hz, 11, [0.02, 0.02, 0.02], 0.8, 0.05, 14, hx); for (let q = 0; q < 5; q++) { const [x, z] = P(hd - dir * (2 + g() * 14), (g() - 0.5) * (Wd - 2)); this.figGround(x, z, (road.v ? 0 : Math.PI / 2) + (g() - 0.5) * 1.2 + (dir > 0 ? Math.PI : 0), 1.5 + g()); }
      for (let q = 0; q < 2; q++) { const [x, z] = P(hd + dir * (1 + q * 5), (q ? 1 : -1) * (Wd / 2 - 2.4)); if (clr(x, z, 2.5)) { W.place('car_wreck', x, z, ya + (g() - 0.5) * 1.4); W.claim(x, z, 2.5, 2.5, 'car'); this.late.push({ x, y: 0.8, z, at: g() * 0.6 }); } }
    }
    // --- the steamer at the quay, and the crowd's things along it
    if (def.water) { const x = (W.xs[0] + W.xs[W.xs.length - 1]) / 2 + (g() - 0.5) * 60, z = W.waterZ - 26.5; W.place('ferry_wreck', x, z, 0, { noCol: true }); this.ferry = { x, z };
      for (let q = 0; q < 16; q++) { const lx = x + (g() - 0.5) * 60, lz = W.waterZ - 17.5 + g() * 9; if (!W.rectFree(lx, lz, 0.9, 0.9, 0)) continue; const r = g(); W.place(r < 0.4 ? 'luggage_a' : r < 0.75 ? 'luggage_b' : r < 0.9 ? 'clothes_empty' : 'pram', lx, lz, g() * 6.283, { noCol: true }); } }
    // --- pyres and graves; a church gets its dead beside it and its bell
    for (const s of W.sites.church || []) { this.bells.push({ x: s.x, y: 12, z: s.z, t: 0 }); for (let t = 0; t < 14; t++) { const a = g() * 6.283, x = s.x + Math.cos(a) * (12 + g() * 8), z = s.z + Math.sin(a) * (12 + g() * 8); if (!this.ok(x, z, 4.6)) continue; W.place('grave_row', x, z, Math.floor(g() * 4) * Math.PI / 2, { noCol: true }); W.claim(x, z, 4.4, 2.2, 'p'); this.graves.push({ x, z }); break; } }
    for (let n = lite ? 0 : Math.max(1, Math.round(0.8 * k)), t = 0; n > 0 && t < 120; t++) { const [x, z] = this.inBlock(t < 40 ? pickB() : allB[Math.floor(g() * allB.length)], 5); if (!this.ok(x, z, 4.6)) continue; W.place('grave_row', x, z, g() * 6.283, { noCol: true }); W.claim(x, z, 4.4, 4.4, 'p'); this.graves.push({ x, z }); n--; }
    for (let n = lite ? 0 : Math.max(1, Math.round(0.7 * k)), t = 0; n > 0 && t < 120; t++) { const [x, z] = this.inBlock(t < 40 ? pickB() : allB[Math.floor(g() * allB.length)], 4); if (!this.ok(x, z, 2.6)) continue; W.place('pyre', x, z, g() * 6.283); W.claim(x, z, 2.4, 2.4, 'p'); this.pyres.push({ x, z }); this.disc(x, z, 4.5, [0.02, 0.02, 0.02], 0.8, 0.05, 10, x); if (g() < 0.6) W.fires.push({ x, y: 0.5, z, on: true, camp: true }); else this.late.push({ x, y: 0.5, z, at: g() * 0.7 }); n--; }
    // --- on the walls: the missing, the orders nobody stayed to obey, what the last people painted, and the shapes the flash left
    for (const s of sites) { const big = s.model === 'church' || s.model === 'shop_row' || s.model === 'gas_station', r = g();
      if (r < (big ? 0.95 : lite ? 0.25 : 0.4)) { const f = g() < 0.75 ? 0 : 2 + Math.floor(g() * 2), o0 = (g() - 0.5) * 1.4; for (let q = 0, n = big ? 5 + Math.floor(g() * 4) : 1 + Math.floor(g() * 3); q < n; q++) { const w = this.wall(s, f, o0 + (g() - 0.5) * (big ? 0.5 : 0.3), 1.15 + g() * 0.75, 0.24, 0.3); if (w) this.notice(w, Math.floor(g() * 4), 0.44, 0.58, (g() - 0.5) * 0.24); } }
      if (g() < (lite ? 0.08 : 0.16)) { const w = this.wall(s, g() < 0.6 ? 0 : 1 + Math.floor(g() * 3), (g() - 0.5) * 1.6, 1.55, 1.15, 0.75); if (w) this.notice(w, 4 + Math.floor(g() * 4), 2.5, 1.7, (g() - 0.5) * 0.08); }
      if (!lite && g() < 0.1) { const w = this.wall(s, Math.floor(g() * 4), (g() - 0.5) * 1.6, 1.0, 0.7, 0.8); if (w) { this.figWall(w, 0.92 + g() * 0.12); if (g() < 0.4) this.figWall({ ...w, x: w.x + w.tx * 0.75, z: w.z + w.tz * 0.75 }, 0.6); } } }
    // --- water the weed comes up out of: a ditch through the backs of the blocks (culverted under the streets), the tideline, and wherever Bloom already stands
    if (!lite && !def.pens) { const H = W.half, n = W.S > 600 ? 2 : 1, used = new Set();
      for (let q = 0; q < n && W.xs.length > 1; q++) { let i = 0; for (let t = 0; t < 8; t++) { i = Math.floor(g() * (W.xs.length - 1)); if (!used.has(i)) break; } used.add(i); const gap = W.xs[i + 1] - W.xs[i], xm = (W.xs[i] + W.xs[i + 1]) / 2, amp = Math.max(0, Math.min(9, gap / 2 - W.roadW / 2 - 11)), ph = g() * 6, ph2 = g() * 6, pts = [];
        for (let z = (def.water ? W.waterZ - 19 : -H + 3); z <= H - 3; z += 2) { const x = xm + amp * Math.sin(z * 0.035 + ph) + amp * 0.4 * Math.sin(z * 0.09 + ph2); let cut = W.onRoad(x, z, 3.2) || !!W.hqAt(x, z, 6); if (!cut) for (const r of W.rects) { if (SMALL.has(r.tag)) continue; if (Math.abs(x - r.x) < r.hx + 1.4 && Math.abs(z - r.z) < r.hz + 1.4) { cut = true; break; } } pts.push([x, z, cut]); }
        this.streams.push(pts); }
      if (def.water) { const pts = []; for (let x = -H + 4; x < H - 4; x += 2) pts.push([x, W.waterZ - 19.2, true, 1]); this.streams.push(pts); }
      const cap = Math.min(3000, Math.round(900 + 1300 * Math.sqrt(k))) * (def.weedMul || 1), tot = this.streams.reduce((a, s) => a + s.length, 0), per = Math.max(1, Math.min(9, Math.round(cap / Math.max(1, tot))));
      for (const pts of this.streams) { const ph = g() * 9; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[Math.min(pts.length - 1, i + 1)], dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L, slow = 0.14 + 0.14 * Math.sin(i * 0.07 + ph);
        for (let j = 0; j < per; j++) { const d = 0.7 + g() ** 1.4 * WEED_R, sd = p[3] ? -1 : g() < 0.5 ? 1 : -1, al = g() * 2; this.tuft(p[0] + nx * d * sd + dx / L * al, p[1] + nz * d * sd + dz / L * al, 0.02 + 0.52 * d / WEED_R + slow + g() * 0.05); } } }
      const bl = W.blooms.slice().sort((a, b) => (a.x * 13 + a.z * 7) % 17 - (b.x * 13 + b.z * 7) % 17).slice(0, 10); for (const b of bl) for (let j = 0; j < 16; j++) { const a = g() * 6.283, d = 0.8 + g() * 5; this.tuft(b.x + Math.cos(a) * d, b.z + Math.sin(a) * d, 0.04 + 0.5 * d / 5.8 + g() * 0.08); }
      // it climbs: walls within reach of the water get it up to the eaves
      for (const s of sites) { let near = false; for (const pts of this.streams) { for (let i = 0; i < pts.length; i += 4) if (Math.abs(pts[i][0] - s.x) < 17 && Math.abs(pts[i][1] - s.z) < 17) { near = true; break; } if (near) break; } if (!near) continue;
        for (let q = 0; q < 7; q++) { const w = this.wall(s, Math.floor(g() * 4), (g() - 0.5) * 2, 0.9, 0.5, 0.5); if (w) this.tuft(w.x, w.z, 0.28 + g() * 0.45, { yaw: Math.atan2(w.nx, w.nz), sx: 1.6 + g() * 0.9, sy: 1.7 + g() * 1.9, sz: 0.25, wall: 1 }); } }
    }
    // --- black powder: what the smoke left when it settled, in the gutters and the low ends of streets
    for (let n = lite ? 2 : Math.round(5 * k * (def.env === 'murk' || def.weather === 'fog' ? 1.8 : 1) * (def.ashMul || 1)), t = 0; n > 0 && t < 200; t++) { const road = W.roadRects[Math.floor(g() * W.roadRects.length)], al = (g() - 0.5) * 2 * ((road.v ? road.hz : road.hx) - 12), off = (g() < 0.7 ? (g() < 0.5 ? 1 : -1) * (W.roadW / 2 - 1) : (g() - 0.5) * W.roadW), x = road.v ? road.x + off : road.x + al, z = road.v ? road.z + al : road.z + off;
      if (Math.abs(x) > W.half - 8 || Math.abs(z) > W.half - 8 || z < W.waterZ + 2 || W.wildAt(x, z) || W.hqAt(x, z, 10)) continue; this.pool(x, z, 2.6 + g() * 3.4); n--; }
    // --- weed a level or a mission lays down ALREADY DEAD (def.deadWeed: [[x, z, r] | ['anchor id', r], ...]): white stalks from the first second, whatever the
    // weed's year: loud underfoot, hiding nobody (weedAt 1, weedDeadAt true). Its own random stream, so the rest of the town falls exactly as it does without it.
    if (def.deadWeed) { const keepR = this.rng, h = this.rng = rngOf((def.seed * 71 + 977) | 0);
      for (const e of def.deadWeed) { const A = typeof e[0] === 'string' ? W.anchors && W.anchors[e[0]] : null, x = A ? A.x : +e[0], z = A ? A.z : +e[1], r = (A || typeof e[0] === 'string' ? +e[1] : +e[2]) || 4; if (!(x === x && z === z)) continue;
        for (let q = 0, n = Math.min(260, Math.round(r * r * 1.3)); q < n; q++) { const a = h() * 6.283, d = Math.sqrt(h()) * r; this.tuft(x + Math.cos(a) * d, z + Math.sin(a) * d, -2 - h() * 0.2); } }
      this.rng = keepR; }
  }
  tuft(x, z, t0, o = null) {
    const W = this.W, g = this.rng, H = W.half; if (Math.abs(x) > H - 2 || Math.abs(z) > H - 2 || z < W.waterZ - 19.5) return;
    if (!o) { if (W.blocked(x, z, 0.5) || W.isIndoor(x, z) || W.hqAt(x, z, 3)) return; const ps = W.playerSpawn; if (ps && Math.hypot(x - ps.x, z - ps.z) < 7) return; for (const e of W.extracts) if (Math.hypot(x - e.x, z - e.z) < 5) return; }
    const s = 0.6 + g() * 0.5; this.tufts.push(o ? { x, z, t0, ...o, sh: g() } : { x, z, t0, y: W.camp && W.camp.tuftY ? W.camp.tuftY(x, z) : 0, yaw: g() * 6.283, sx: s, sy: Math.min(1.04, s * (0.8 + g() * 0.6)), sz: s, sh: g() }); // (a tuft on open ground tops out near 1.4 m: taller, it read as paper shards, not weed)
    if (!o) { const k = this.gi(x, z); if (k >= 0) { const T = this.wT; if (t0 < T[k]) T[k] = t0; for (const d of [1, -1, this.gn, -this.gn]) { const j = k + d; if (j >= 0 && j < T.length && t0 + 0.03 < T[j]) T[j] = t0 + 0.03; } } }
  }
  pool(x, z, r, dyn) { const G = this.aG; for (let i = Math.floor((x - r + this.go) / GC); i <= Math.floor((x + r + this.go) / GC); i++) for (let j = Math.floor((z - r + this.go) / GC); j <= Math.floor((z + r + this.go) / GC); j++) { if (i < 0 || j < 0 || i >= this.gn || j >= this.gn) continue; const d = Math.hypot((i + 0.5) * GC - this.go - x, (j + 0.5) * GC - this.go - z); if (d < r) G[i + j * this.gn] = Math.max(G[i + j * this.gn], Math.round(255 * Math.min(1, 1.5 * (1 - d / r)))); }
    if (!dyn) { this.disc(x, z, r * 1.15, [0.012, 0.012, 0.016], 0.93, 0.052, 12, x + z); this.pools.push({ x, z, r }); } }

  // ---------------------------------------------------------------- everything drawn on its own (after the walk grid exists)
  finish() {
    if (this.off) return; const W = this.W, g = this.rng, sc = W.gfx.scene, add = (o) => { sc.add(o); this.objs.push(o); return o; }, keep = (...a) => { this.disp.push(...a); return a[0]; };
    // the stream bed first (mud either side of the water), so it lies in the decal mesh under everything else
    // (the water: each bend is one shared row of points across the bed, set square to the mean of the two runs that meet there, and it thins to nothing
    // at either bank. Separate square-ended quads a run left a notched, hard-edged ribbon that read as a strip of carpet once the weed had reddened it.)
    const wp = [], wc = [], WX = [-1.3, -0.65, 0.65, 1.3], WA = [0, 1, 1, 0], na = [0, 0], nb = [0, 0]; for (const pts of this.streams) { if (pts[0][3]) continue; const ok = (i) => i >= 0 && i + 1 < pts.length && !pts[i][2] && !pts[i + 1][2];
      const nrm = (i, o) => { let x = 0, z = 0; for (const j of [i - 1, i]) if (ok(j)) { const dx = pts[j + 1][0] - pts[j][0], dz = pts[j + 1][1] - pts[j][1], L = Math.hypot(dx, dz) || 1; x -= dz / L; z += dx / L; } const L = Math.hypot(x, z) || 1; o[0] = x / L; o[1] = z / L; };
      for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1]; if (a[2] || b[2]) continue; this.strip(a[0], a[1], b[0], b[1], 2.6, [0.07, 0.06, 0.05], 0.75, 0.046); nrm(i, na); nrm(i + 1, nb);
        for (let s = 0; s < 3; s++) { const o0 = WX[s], o1 = WX[s + 1], a0 = WA[s], a1 = WA[s + 1]; wp.push(a[0] + na[0] * o0, 0.062, a[1] + na[1] * o0, a[0] + na[0] * o1, 0.062, a[1] + na[1] * o1, b[0] + nb[0] * o1, 0.062, b[1] + nb[1] * o1, a[0] + na[0] * o0, 0.062, a[1] + na[1] * o0, b[0] + nb[0] * o1, 0.062, b[1] + nb[1] * o1, b[0] + nb[0] * o0, 0.062, b[1] + nb[1] * o0); wc.push(1, 1, 1, a0, 1, 1, 1, a1, 1, 1, 1, a1, 1, 1, 1, a0, 1, 1, 1, a1, 1, 1, 1, a0); } } }
    if (wp.length) { const geo = keep(new THREE.BufferGeometry()); geo.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(wc, 4)); geo.computeVertexNormals(); this.waterMat = keep(new THREE.MeshStandardMaterial({ color: 0x0d1719, vertexColors: true, roughness: 0.12, metalness: 0.7, transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7 })); const m = add(new THREE.Mesh(geo, this.waterMat)); m.renderOrder = 2; m.receiveShadow = true; }
    if (this.dp.length) { const geo = keep(new THREE.BufferGeometry()); geo.setAttribute('position', new THREE.Float32BufferAttribute(this.dp, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(this.dc, 4)); const n = new Float32Array(this.dp.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; geo.setAttribute('normal', new THREE.BufferAttribute(n, 3));
      const m = add(new THREE.Mesh(geo, keep(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 1, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 })))); m.renderOrder = 1; m.receiveShadow = true; this.decals = m; }
    if (this.pp.length) { const geo = keep(new THREE.BufferGeometry()); geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pp, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.pu, 2)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.pn, 3));
      const m = add(new THREE.Mesh(geo, keep(new THREE.MeshStandardMaterial({ map: keep(noticeAtlas()), alphaTest: 0.35, roughness: 0.96, metalness: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })))); m.receiveShadow = true; this.notices = m; }
    this.nDecal = this.dp.length / 9; this.nNotice = this.pp.length / 18; this.dp = this.dc = this.pp = this.pu = this.pn = null;
    // --- red weed: instanced tufts in chunks, each chunk sorted by the hour its tufts come up, so growth is a count and die-back a range
    this.weedGeo = keep(tuftGeo()); this.weedMat = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0, flatShading: true, side: THREE.DoubleSide })); this.chunks = [];
    const by = new Map(); for (const t of this.tufts) { const k = Math.floor(t.x / CHUNK) + '_' + Math.floor(t.z / CHUNK); let a = by.get(k); if (!a) by.set(k, a = []); a.push(t); }
    for (const a of by.values()) { a.sort((p, q) => p.t0 - q.t0); const n = a.length, d = new Float32Array(n * 9), im = new THREE.InstancedMesh(this.weedGeo, this.weedMat, n); let cx = 0, cz = 0, r = 0;
      a.forEach((t, i) => { d.set([t.x, t.y || 0, t.z, t.yaw, t.sx, t.sy, t.sz, t.t0, t.sh], i * 9); cx += t.x / n; cz += t.z / n; }); for (const t of a) r = Math.max(r, Math.hypot(t.x - cx, t.z - cz));
      im.count = 0; im.frustumCulled = false; im.receiveShadow = true; im.visible = false; im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); add(im); this.chunks.push({ im, d, n, cx, cz, r: r + 4, U: -9 }); }
    this.nTuft = this.tufts.length; this.tufts = null;
    { const n = 240, im = new THREE.InstancedMesh(this.weedGeo, this.weedMat, n); im.count = 0; im.frustumCulled = false; im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); add(im); this.dyn = { im, d: new Float32Array(n * 9), n: 0, cap: n }; } // what a Sower plants during the raid (seedWeed)
    // --- black powder that settles during the raid, and the prints left in it
    { const dg = keep(new THREE.CircleGeometry(1, 14)); dg.rotateX(-Math.PI / 2); const im = new THREE.InstancedMesh(dg, keep(new THREE.MeshBasicMaterial({ color: 0x040405, transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7 })), 16); im.count = 0; im.frustumCulled = false; im.renderOrder = 2; add(im); this.ashIM = im; this.ashN = 0;
      const fg = keep(new THREE.PlaneGeometry(0.13, 0.3)); fg.rotateX(-Math.PI / 2); const fm = new THREE.InstancedMesh(fg, keep(new THREE.MeshBasicMaterial({ color: 0x4c4a47, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -9 })), 64); fm.count = 0; fm.frustumCulled = false; fm.renderOrder = 3; add(fm); this.footIM = fm; }
    // --- birds: flocks on the ground that go up when a machine is near, and crows turning over the dead
    if (!W.def.pens && !W.def.noBirds) { const homes = [...this.pyres, ...this.graves, ...this.pits].slice(0, 3).map((h) => ({ x: h.x, z: h.z, circ: true })), want = this.lite ? 2 : Math.max(3, Math.min(9, Math.round(W.S / 60)));
      const roadS = W.openSpots.filter((s) => s.road && !W.hqAt(s.x, s.z, 12) && W.navFree(s.x, s.z)); for (let t = 0; t < 60 && homes.length < want + 3 && roadS.length; t++) { const s = roadS[Math.floor(g() * roadS.length)], x = s.x + (g() - 0.5) * 8, z = s.z + (g() - 0.5) * 8; if (homes.every((h) => h.circ || Math.hypot(h.x - x, h.z - z) > 45) && W.navFree(x, z)) homes.push({ x, z }); }
      const PER = 7; this.flocks = homes.map((h, i) => ({ ...h, i0: i * PER, st: h.circ ? 'circ' : 'sit', t: 0, ax: 0, az: 0, ph: g() * 6, b: Array.from({ length: PER }, () => [(g() - 0.5) * 5, (g() - 0.5) * 5, g() * 6.283, 0.8 + g() * 0.5, g()]) }));
      const bg = keep(birdGeo()), im = new THREE.InstancedMesh(bg, keep(new THREE.MeshBasicMaterial({ color: 0x0b0b0c, side: THREE.DoubleSide })), Math.max(1, homes.length * PER)); im.frustumCulled = false; add(im); this.birdIM = im; this.PER = PER; for (const F of this.flocks) this.perch(F); im.instanceMatrix.needsUpdate = true; }
    // --- strays: they hear a machine long before a person does
    this.dogs = []; if (!this.lite && !W.def.pens && !W.def.noDogs) { const dg = keep(dogGeo()), dm = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }));
      for (let n = W.S > 600 ? 3 : W.S > 250 ? 2 : 1, t = 0; n > 0 && t < 40; t++) { const s = W.openSpots[Math.floor(g() * W.openSpots.length)]; if (!s || s.inside || s.crater || !W.navFree(s.x, s.z) || W.hqAt(s.x, s.z, 20) || Math.hypot(s.x - W.playerSpawn.x, s.z - W.playerSpawn.z) < 30 || this.dogs.some((d) => Math.hypot(d.hx - s.x, d.hz - s.z) < 60)) continue;
        const m = add(new THREE.Mesh(dg, dm)); m.castShadow = true; m.position.set(s.x, 0, s.z); m.scale.setScalar(0.85 + g() * 0.3); this.dogs.push({ m, hx: s.x, hz: s.z, gx: s.x, gz: s.z, st: 'idle', t: 2 + g() * 6, bark: 0, yaw: g() * 6, ph: g() * 6, sp: 0 }); n--; } }
    // --- clothes and paper coming down out of the smoke: a handful of slow tumbling scraps round the camera
    { const N = 46, base = new Float32Array(N * 3), seed = new Float32Array(N); for (let i = 0; i < N; i++) { base[i * 3] = g() * 56; base[i * 3 + 1] = g() * 30; base[i * 3 + 2] = g() * 56; seed[i] = g(); } const geo = keep(new THREE.BufferGeometry()); geo.setAttribute('position', new THREE.BufferAttribute(base, 3)); geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
      this.scrapMat = keep(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: { value: 0 }, cam: { value: new THREE.Vector3() }, amount: { value: 0.3 }, scale: { value: 600 }, dim: { value: 1 } },
        vertexShader: /* glsl */`attribute float seed; uniform float time, amount, scale; uniform vec3 cam; varying float vA, vS, vR;
          void main(){ vec3 p=position; p.y-=time*(0.55+seed*0.5); p.x+=sin(time*0.6+seed*40.)*1.6+time*0.7; p.z+=cos(time*0.43+seed*31.)*1.6+time*0.3;
            p=mod(p-cam,vec3(56.,30.,56.))-vec3(28.,13.,28.)+cam; vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; vS=seed; vR=time*(0.7+seed*1.6)+seed*30.;
            gl_PointSize=min((0.26+fract(seed*7.)*0.34)*scale/max(0.6,-mv.z),scale*0.05); vA=step(seed,amount)*smoothstep(30.,20.,-mv.z)*smoothstep(1.2,3.,-mv.z)*step(0.05,p.y); }`,
        fragmentShader: /* glsl */`varying float vA, vS, vR; uniform float dim;
          void main(){ vec2 p=gl_PointCoord-0.5; float c=cos(vR), s=sin(vR); p=vec2(p.x*c-p.y*s, p.x*s+p.y*c); float w=0.34*abs(cos(vR*0.7))+0.06, tn=fract(sin(dot(floor(p*11.),vec2(12.9898,78.233))+vS*57.)*43758.5453); if(abs(p.x)>w-0.07*tn||abs(p.y)>0.3-0.07*tn||vA<0.01) discard;
            vec3 col=vS<0.5?vec3(0.78,0.76,0.7):vS<0.7?vec3(0.36,0.4,0.5):vS<0.85?vec3(0.5,0.26,0.24):vec3(0.5,0.46,0.38); gl_FragColor=vec4(col*dim*(0.75+0.25*c),vA*0.9); }` }));
      const pts = add(new THREE.Points(geo, this.scrapMat)); pts.frustumCulled = false; pts.renderOrder = 7; }
    this.late.sort((a, b) => a.at - b.at); this.late = this.late.slice(0, 18); for (const f of this.late) { f.on = false; W.fires.push(f); }
  }
  perch(F) { const M = this.birdIM.instanceMatrix.array; for (let k = 0; k < this.PER; k++) { const b = F.b[k], o = (F.i0 + k) * 16, c = Math.cos(b[2]), s = Math.sin(b[2]), sz = F.st === 'sit' ? b[3] : 0; M[o] = c * sz * 0.4; M[o + 1] = 0; M[o + 2] = -s * sz * 0.4; M[o + 3] = 0; M[o + 4] = 0; M[o + 5] = sz * 0.5; M[o + 6] = 0; M[o + 7] = 0; M[o + 8] = s * sz; M[o + 9] = 0; M[o + 10] = c * sz; M[o + 11] = 0; M[o + 12] = F.x + b[0]; M[o + 13] = 0.09; M[o + 14] = F.z + b[1]; M[o + 15] = 1; } }

  // ---------------------------------------------------------------- red weed
  // Another unit can plant it (a Sower): tufts come up outward from (x, z) over the next minute or so. Local only: the caller sends its own event to guests.
  seedWeed(x, z, r = 4, age = 0) { const D = this.dyn; /* (age: seconds ago it was really planted, for a guest who joined after) */ if (!D) return; const g = this.rng, n = Math.min(26, Math.round(r * r * 0.6));
    for (let q = 0; q < n; q++) { const a = g() * 6.283, d = Math.sqrt(g()) * r, tx = x + Math.cos(a) * d, tz = z + Math.sin(a) * d, W = this.W; if (W.blocked(tx, tz, 0.5) || W.isIndoor(tx, tz) || W.hqAt(tx, tz, 3) || Math.abs(tx) > W.half - 2 || Math.abs(tz) > W.half - 2) continue;
      const i = D.n % D.cap, s = 0.6 + g() * 0.5, ts = this.t + 2 + 22 * d / r - age; D.d.set([tx, 0, tz, g() * 6.283, s, Math.min(1.04, s * (0.8 + g() * 0.6)), s, ts, g()], i * 9); D.n++; D.im.count = Math.min(D.cap, D.n); // (planted weed runs on real seconds, not the raid's year: up in about half a minute whatever the mode)
      const k = this.gi(tx, tz); if (k >= 0 && this.pend.length < 240) this.pend.push(k, ts + 8); } D.live = this.t + 45; }
  // black smoke has come down here: powder lies after it. Local only, as above.
  addAsh(x, z, r = 5) { if (!this.ashIM) return; this.pool(x, z, r, true); const i = this.ashN++ % 16, m = this._m || (this._m = new THREE.Matrix4()); m.makeScale(r * 1.1, 1, r * 1.1).setPosition(x, 0.058, z); this.ashIM.setMatrixAt(i, m); this.ashIM.count = Math.min(16, this.ashN); this.ashIM.instanceMatrix.needsUpdate = true; }
  refresh(Ck) { const U = this.U, d = Ck.d, im = Ck.im, M = im.instanceMatrix.array, Cl = im.instanceColor.array, n = Math.min(Ck.n, Ck.cap || Ck.n); let cnt = 0;
    for (let i = 0; i < n; i++) { const o = i * 9, pk = Ck.cap ? this.gi(d[o], d[o + 2]) : -1, t0 = Ck.cap ? (pk >= 0 && this.wT[pk] < 8 ? this.wT[pk] : 1) : d[o + 7]; /* (a planted tuft lives and dies by its square's clock, the one weedAt and weedDeadAt answer from: what looks alive hides you, what looks white does not) */ let gr = Ck.cap ? (this.t - d[o + 7]) / 12 : (U - t0) / GROW; if (gr <= 0) { if (Ck.cap) { M[i * 16] = M[i * 16 + 5] = M[i * 16 + 10] = 0; continue; } break; } cnt = i + 1; if (gr > 1) gr = 1; gr = gr * (2 - gr);
      const dead = clamp01((U - DIE0 - t0 * DIEK) / DYING), c = Math.cos(d[o + 3]), s = Math.sin(d[o + 3]), sx = d[o + 4] * gr, sy = d[o + 5] * gr * (1 - 0.3 * dead), sz = d[o + 6] * gr, m = i * 16, sh = 0.7 + 0.5 * d[o + 8];
      M[m] = c * sx; M[m + 1] = 0; M[m + 2] = -s * sx; M[m + 3] = 0; M[m + 4] = 0; M[m + 5] = sy; M[m + 6] = 0; M[m + 7] = 0; M[m + 8] = s * sz; M[m + 9] = 0; M[m + 10] = c * sz; M[m + 11] = 0; M[m + 12] = d[o]; M[m + 13] = d[o + 1]; M[m + 14] = d[o + 2]; M[m + 15] = 1;
      Cl[i * 3] = (0.3 + (0.8 - 0.3) * dead) * sh; Cl[i * 3 + 1] = (0.012 + (0.78 - 0.012) * dead) * sh; Cl[i * 3 + 2] = (0.028 + (0.7 - 0.028) * dead) * sh; }
    if (!Ck.cap) im.count = cnt; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; Ck.U = U; }

  // ---------------------------------------------------------------- frame
  update(dt, raid) {
    if (!raid || !raid.player || !this.chunks) return; const W = this.W, p = raid.player, gfx = W.gfx, cam = gfx.camera.position, A = raid.audio, m = raid.mission || {}; this.t += dt;
    // the clock everything here runs on: u is how much of the raid is gone; U is the weed's own year, which the story also moves along
    const tt = raid.ow && !raid.ow.roam && raid.ow.len ? raid.ow.len : raid.timeTotal; let u = tt ? 1 - raid.timeLeft / tt : Math.min(1, raid.time / 1500); if (!(u >= 0)) u = 0; /* (a clock that is not a number yet must not poison the weed's year) */ u = this.u = clamp01(u); // (timeLeft is what hosts and servers already send every guest)
    const ch = Math.min(4, m.chapter | 0), base = raid.ow ? 0.1 : m.finale ? 0.8 : [0.1, 0.14, 0.26, 0.4, 0.6][ch]; const wd = WEED[W.def.weed]; this.U = this.forceU !== undefined ? this.forceU : wd ? wd[0] + u * wd[1] : base + u * (raid.ow ? 0.9 : 0.5); // (def.weed: the state a story level starts the weed in) // (forceU: tests and screenshots)
    const sw = raid.sweep ? 1 : tt && raid.timeLeft < 180 ? 1 - raid.timeLeft / 180 : 0; this.sweepK += (sw - this.sweepK) * Math.min(1, dt * 0.5); gfx.dreadU = u; gfx.sweepK = this.sweepK;
    this.scrapMat.uniforms.time.value += dt; this.scrapMat.uniforms.cam.value.copy(cam); this.scrapMat.uniforms.amount.value = Math.min(1, 0.22 + 0.3 * u + 0.5 * this.sweepK + (raid.heatNear > 0 ? 0.3 : 0)); this.scrapMat.uniforms.scale.value = gfx.renderer.getPixelRatio() * window.innerHeight * 0.5 / Math.tan(gfx.camera.fov * Math.PI / 360); this.scrapMat.uniforms.dim.value = gfx.env.stars ? 0.45 : 0.9;
    // --- weed: one chunk brought up to date each tick; chunks out in the fog are simply not drawn
    this.tick -= dt; if (this.tick <= 0) { this.tick = 0.25; const C = this.chunks; let best = null;
      for (const c of C) { const vis = Math.hypot(c.cx - cam.x, c.cz - cam.z) - c.r < WEED_SEE; c.im.visible = vis; if (vis && (!best || Math.abs(this.U - c.U) > Math.abs(this.U - best.U))) best = c; }
      if (best && Math.abs(this.U - best.U) > 0.0008) this.refresh(best); if (this.dyn.n && (this.t < this.dyn.live || Math.abs(this.U - (this.dyn.U ?? -9)) > 0.0008)) this.refresh(this.dyn);
      for (let i = this.pend.length - 2; i >= 0; i -= 2) if (this.t >= this.pend[i + 1]) { const k = this.pend[i], v = this.U - GROW; if (v < this.wT[k]) this.wT[k] = v; this.pend.splice(i, 2); } // planted weed, once up, counts like any other
      if (this.waterMat) { const k = clamp01((this.U - 0.12) / 0.5), dd = clamp01((this.U - 0.95) / 0.2); this.waterMat.color.setRGB(0.05 + 0.15 * k - 0.05 * dd, 0.09 - 0.06 * k + 0.1 * dd, 0.1 - 0.06 * k + 0.08 * dd); this.waterMat.roughness = 0.12 + 0.5 * k; }
      // fires that were not burning when you climbed out
      for (const f of this.late) if (!f.lit && u >= f.at) { f.lit = true; f.on = true; } }
    // --- the player in weed and in powder
    const dx = p.pos.x - this.px, dz = p.pos.z - this.pz, mv = Math.hypot(dx, dz), onG = p.pos.y < 0.6 && !p.dead && !p.downed && !p.grabbed && !p.caged && !p.hidden && !p.safe && !p.takenBy;
    const w = onG ? this.weedAt(p.pos.x, p.pos.z) : 0, dead = w > 0 && this.weedDeadAt(p.pos.x, p.pos.z);
    if (w > 0.35 && mv > 1e-4 && mv < 0.6) { const k = dead ? 0.86 : 1 - 0.3 * w; p.pos.x = this.px + dx * k; p.pos.z = this.pz + dz * k; // it drags at the legs
      this.wd += mv; if (this.wd > (dead ? 0.8 : 1.5)) { this.wd = 0; rustle(A, dead); raid.noise(p.pos, dead ? (p.crouch ? 15 : 26) : (p.crouch ? 4 : 9), dead ? 0.55 : 0.2, p); } }
    this.px = p.pos.x; this.pz = p.pos.z;
    if (!p._bleak) { p._bleak = true; const d = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(p), 'concealed'); if (d && d.get) Object.defineProperty(p, 'concealed', { configurable: true, get() { return d.get.call(this) || !!this.inWeed; } }); } // (player.js asks `concealed`; standing weed answers for a crouched runner)
    let hide = w > 0.6 && !dead && p.crouch; if (hide) for (const T of raid.tripods) if (T.state !== 'dead' && Math.hypot(T.pos.x - p.pos.x, T.pos.z - p.pos.z) < 12) { hide = false; break; }
    if (hide && !p.inWeed && this.t > this.hintW) { this.hintW = this.t + 40; raid.toast('The red weed closes over you. Stay low and it hides you.'); } else if (dead && mv > 0.01 && this.t > this.hintW) { this.hintW = this.t + 60; raid.toast('Dead weed: white, brittle, and loud underfoot.'); } p.inWeed = hide;
    if (onG && mv > 1e-4 && mv < 0.6 && this.ashAt(p.pos.x, p.pos.z) > 0.3) { this.ad += mv; if (this.ad > 0.75) { this.ad = 0; this.foot ^= 1; const yaw = Math.atan2(dx, dz), sd = this.foot ? 0.16 : -0.16, fx = p.pos.x + Math.cos(yaw) * sd, fz = p.pos.z - Math.sin(yaw) * sd, i = this.fi++ % 64, M = this.footIM.instanceMatrix.array, o = i * 16, c = Math.cos(yaw), s = Math.sin(yaw);
      M[o] = c; M[o + 1] = 0; M[o + 2] = -s; M[o + 3] = 0; M[o + 4] = 0; M[o + 5] = 1; M[o + 6] = 0; M[o + 7] = 0; M[o + 8] = s; M[o + 9] = 0; M[o + 10] = c; M[o + 11] = 0; M[o + 12] = fx; M[o + 13] = 0.064; M[o + 14] = fz; M[o + 15] = 1; this.footIM.count = Math.min(64, this.fi); this.footIM.instanceMatrix.needsUpdate = true;
      const T = this.trail; if (T.length < 48) T.push({ x: fx, z: fz, t: this.t }); else { const e = T[this.fi % 48]; e.x = fx; e.z = fz; e.t = this.t; } this.lastPrint = this.t; this.printX = fx; this.printZ = fz;
      if (!this.hintA) { this.hintA = true; raid.toast('Black powder. You are leaving tracks in it — crews follow tracks.'); } } }
    // a crew that crosses a fresh line of prints may turn along it (host decides; they walk, they do not run)
    this.trailT -= dt; if (this.trailT <= 0) { this.trailT = 3; if (!raid.isGuest && this.lastPrint && this.t - this.lastPrint < 90) for (const r of raid.rivals) { if (r.dead || r.state !== 'roam' || r.truce || r.ally || r.puppet || (r.trailCd || 0) > this.t || !r.setGoal) continue;
      let hit = false; for (const e of this.trail) if (this.t - e.t < 120 && Math.abs(e.x - r.pos.x) < 14 && Math.abs(e.z - r.pos.z) < 14) { hit = true; break; } if (!hit) continue; r.trailCd = this.t + 30; if (Math.random() < 0.45) { const f = W.nearestFree(this.printX, this.printZ); if (f) { r.setGoal(f[0], f[1], false); r.lootTarget = null; } } } }
    this.birds(dt, raid, A); this.strays(dt, raid, A);
    // --- a church bell with a crack in it, when the wind takes it; and far off, the cry
    this.bellT -= dt; if (this.bellT <= 0) { this.bellT = 26 + Math.random() * 44; let b = null, bd = 330; for (const q of this.bells) { const d = Math.hypot(q.x - p.pos.x, q.z - p.pos.z); if (d < bd) { bd = d; b = q; } } if (b && !W.buildings.some((B) => B.razed && Math.hypot(B.x - b.x, B.z - b.z) < 3)) { const n = 1 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) bell(A, b, i * (1.9 + Math.random() * 0.5)); } }
    this.callT -= dt; if (this.callT <= 0 && !m.pen) { const K = this.sweepK; this.callT = K > 0.05 ? 16 - 9 * K + Math.random() * 6 : 55 + Math.random() * 70; const a = gfx.walkerAz ? gfx.walkerAz(Math.floor(Math.random() * 3)) : Math.random() * 6.283, R = 900 - 520 * K; farCall(A, { x: p.pos.x + Math.sin(a) * R, y: 40, z: p.pos.z + Math.cos(a) * R }, K); }
    // --- the long-wave set: someone, somewhere, still telling it in order
    this.fragT -= dt; if (this.fragT <= 0) { this.fragT = 150 + Math.random() * 110; const S = raid.app && raid.app.save && raid.app.save.data; if (S && !raid.tutorial && !m.pen && !m.silent && !raid.radioQ.length && !raid.over && !raid.tripods.some((T) => T.state === 'hunt') /* (not over a chase: it waits its turn) */ && FRAGMENTS.length) { if (isCampaign(m)) { const t = raid.isGuest || raid.campGuest ? null : campaignFragment(m.id, S.fragC); /* (a guest's own story is somewhere else: their set stays quiet) */ if (t) { S.fragC = (S.fragC | 0) + 1; raid.radio([['band', t]]); } } else { const L = fragments(S.done), i = (S.frag | 0) % L.length; S.frag = i + 1; raid.radio([['band', L[i]]]); } } }
  }
  birds(dt, raid, A) {
    const F = this.flocks; if (!F || !F.length) return; const p = raid.player.pos, M = this.birdIM.instanceMatrix.array, PER = this.PER; let ch = false;
    this.bT = (this.bT || 0) - dt; const scan = this.bT <= 0; if (scan) this.bT = 0.4;
    for (const f of F) { const pd = Math.hypot(f.x - p.x, f.z - p.z); if (pd > 320) continue;
      if (f.st === 'sit' && scan) { let tx = 0, tz = 0, go = false; for (const T of raid.tripods) { if (T.state === 'dead') continue; const d = Math.hypot(T.pos.x - f.x, T.pos.z - f.z); if (d < 95 * (T.k || 1)) { tx = T.pos.x; tz = T.pos.z; go = true; break; } } if (!go && pd < 7 && !raid.player.crouch) { tx = p.x; tz = p.z; go = true; }
        if (go) { const d = Math.hypot(f.x - tx, f.z - tz) || 1; f.ax = (f.x - tx) / d; f.az = (f.z - tz) / d; f.st = 'fly'; f.t = 0; flutter(A, f); } }
      else if (f.st === 'fly') { f.t += dt; ch = true; const t = f.t, fade = t > 9 ? Math.max(0, 1 - (t - 9) / 2) : 1; for (let k = 0; k < PER; k++) { const b = f.b[k], o = (f.i0 + k) * 16, sp = 8 + b[4] * 5, sx = f.ax + Math.sin(b[2]) * 0.45, sz2 = f.az + Math.cos(b[2]) * 0.45, yaw = Math.atan2(sx, sz2) + Math.sin(t * 1.3 + b[2]) * 0.3, c = Math.cos(yaw), s = Math.sin(yaw), size = b[3] * fade, flap = Math.sin(t * (15 + b[4] * 6) + b[2] * 5);
        M[o] = c * size; M[o + 2] = -s * size; M[o + 5] = size * flap; M[o + 8] = s * size; M[o + 10] = c * size; M[o + 12] = f.x + b[0] + sx * sp * t; M[o + 13] = 0.2 + Math.min(34, t * (3.4 + b[4] * 2.2)) + Math.sin(t * 2 + b[2]) * 0.6; M[o + 14] = f.z + b[1] + sz2 * sp * t; }
        if (t > 11) { f.st = 'gone'; f.t = 45 + Math.random() * 40; } }
      else if (f.st === 'gone') { f.t -= dt; if (f.t <= 0 && scan && pd > 30 && !raid.tripods.some((T) => T.state !== 'dead' && Math.hypot(T.pos.x - f.x, T.pos.z - f.z) < 130)) { f.st = 'sit'; this.perch(f); ch = true; } }
      else if (f.st === 'circ' && pd < 260) { ch = true; const n = 4; for (let k = 0; k < PER; k++) { const b = f.b[k], o = (f.i0 + k) * 16; if (k >= n) { M[o] = M[o + 5] = M[o + 10] = 0; continue; } const a = this.t * (0.3 + b[4] * 0.12) + b[2], R = 9 + b[4] * 9, yaw = a + Math.PI / 2, c = Math.cos(yaw), s = Math.sin(yaw), size = 1.2 * b[3], flap = 0.5 + 0.5 * Math.sin(this.t * 3 + b[2] * 4);
        M[o] = c * size; M[o + 1] = 0; M[o + 2] = -s * size; M[o + 4] = 0; M[o + 5] = size * flap; M[o + 6] = 0; M[o + 8] = s * size; M[o + 9] = 0; M[o + 10] = c * size; M[o + 12] = f.x + Math.sin(a) * R; M[o + 13] = 19 + b[4] * 9; M[o + 14] = f.z + Math.cos(a) * R; M[o + 15] = 1; } } }
    if (ch) this.birdIM.instanceMatrix.needsUpdate = true;
  }
  strays(dt, raid, A) {
    const W = this.W, p = raid.player.pos; for (const d of this.dogs) { const m = d.m, pd = Math.hypot(m.position.x - p.x, m.position.z - p.z); if (pd > 170) continue; d.t -= dt; d.scan = (d.scan || 0) - dt;
      if (d.scan <= 0) { d.scan = 0.5; d.T = null; d.td = 125; for (const T of raid.tripods) { if (T.state === 'dead') continue; const q = Math.hypot(T.pos.x - m.position.x, T.pos.z - m.position.z); if (q < d.td) { d.td = q; d.T = T; } } }
      const T = d.T; let run = 0;
      if (T && d.td < 42 && d.st !== 'flee') { d.st = 'flee'; d.t = 7; whine(A, m.position); const q = Math.hypot(m.position.x - T.pos.x, m.position.z - T.pos.z) || 1, f = W.nearestFree(m.position.x + (m.position.x - T.pos.x) / q * 26, m.position.z + (m.position.z - T.pos.z) / q * 26); if (f && W.navLine(m.position.x, m.position.z, f[0], f[1])) { d.gx = f[0]; d.gz = f[1]; } else { d.gx = d.hx; d.gz = d.hz; } }
      else if (T && d.st !== 'flee') { d.st = 'bark'; d.yaw = Math.atan2(T.pos.x - m.position.x, T.pos.z - m.position.z); d.bark -= dt; if (d.bark <= 0) { d.bark = 1.1 + Math.random() * 2.2; bark(A, m.position, 2 + Math.floor(Math.random() * 3)); d.hop = 0.5; } } // it stands and gives tongue at the thing: a bearing, for whoever is listening
      else if (d.st === 'bark') { d.st = 'idle'; d.t = 2; }
      if (d.st === 'flee') { run = 5.6; if (d.t <= 0) { d.st = 'idle'; d.t = 4; } }
      else if (d.st === 'idle') { if (pd < 5.5 && !raid.player.crouch) { d.st = 'walk'; d.t = 4; const q = pd || 1, f = W.nearestFree(m.position.x + (m.position.x - p.x) / q * 9, m.position.z + (m.position.z - p.z) / q * 9); if (f && W.navLine(m.position.x, m.position.z, f[0], f[1])) { d.gx = f[0]; d.gz = f[1]; d.fast = 1; } }
        else if (d.t <= 0) { d.t = 3 + Math.random() * 7; const a = Math.random() * 6.283, r = 3 + Math.random() * 9, x = d.hx + Math.cos(a) * r, z = d.hz + Math.sin(a) * r; if (W.navFree(x, z) && W.navLine(m.position.x, m.position.z, x, z)) { d.gx = x; d.gz = z; d.st = 'walk'; d.fast = 0; d.t = 9; } } }
      if (d.st === 'walk') { run = d.fast ? 4.2 : 1.5; if (d.t <= 0) { d.st = 'idle'; d.t = 2 + Math.random() * 5; } }
      if (run) { const gx = d.gx - m.position.x, gz = d.gz - m.position.z, L = Math.hypot(gx, gz); if (L < 0.3) { if (d.st !== 'flee') { d.st = 'idle'; d.t = 2 + Math.random() * 6; } run = 0; } else { m.position.x += gx / L * run * dt; m.position.z += gz / L * run * dt; d.yaw = Math.atan2(gx, gz); } }
      d.sp += (run - d.sp) * Math.min(1, dt * 6); d.ph += dt * (4 + d.sp * 2.4); d.hop = Math.max(0, (d.hop || 0) - dt * 2.5); let dy = d.yaw - m.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); m.rotation.y += dy * Math.min(1, dt * 8);
      m.position.y = Math.abs(Math.sin(d.ph)) * 0.05 * Math.min(1, d.sp) + Math.sin(d.hop * 6.283) * 0.07 * (d.hop > 0 ? 1 : 0); m.rotation.x = d.st === 'idle' && d.t > 3 ? -0.22 : Math.sin(d.ph) * 0.05 * Math.min(1, d.sp); }
  }
  dispose() { const sc = this.W.gfx.scene, g = this.W.gfx; for (const o of this.objs) { sc.remove(o); if (o.isInstancedMesh) o.dispose(); } for (const d of this.disp) d.dispose && d.dispose(); this.objs = []; this.disp = []; this.chunks = null; g.dreadU = 0; g.sweepK = 0; }
}

// ------------------------------------------------------------------ geometry
// one tuft of the red weed: six fleshy fronds standing up from the root, two of them carrying a pod. White here; the instance colour makes it crimson, then chalk.
function tuftGeo() {
  const r = rngOf(733), P = [], Cc = [], N = []; const tri = (a, b, c, sh) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; } for (const q of [a, b, c]) { P.push(q[0], q[1], q[2]); N.push(nx, ny, nz); Cc.push(sh, sh, sh); } };
  for (let f = 0; f < 6; f++) { const a = f / 6 * 6.283 + r() * 0.8, ca = Math.cos(a), sa = Math.sin(a), px = -sa, pz = ca, len = 0.22 + r() * 0.34, h = 0.75 + r() * 0.6, w = 0.05 + r() * 0.035;
    const m = [ca * len * 0.45, h * 0.62, sa * len * 0.45], tip = [ca * len, h, sa * len], l1 = [m[0] + px * w, m[1], m[2] + pz * w], r1 = [m[0] - px * w, m[1], m[2] - pz * w], l0 = [px * w * 0.6, 0, pz * w * 0.6], r0 = [-px * w * 0.6, 0, -pz * w * 0.6];
    // (the frond ends in a blunt 2.5 cm tip, not a point, and a pod is sunk onto that tip: on a needle point the pods read as diamonds floating loose above the plant)
    const tw = 0.0125, tl = [tip[0] + px * tw, tip[1], tip[2] + pz * tw], tr = [tip[0] - px * tw, tip[1], tip[2] - pz * tw]; tri(l0, r0, r1, 0.4); tri(l0, r1, l1, 0.55); tri(l1, r1, tr, 0.8); tri(l1, tr, tl, 0.8);
    if (f % 3 === 0) { const q = 0.05 + r() * 0.03, c = [tip[0], tip[1] - q * 0.35, tip[2]], t = [c[0], c[1] + q * 1.5, c[2]], b = [c[0], c[1] - q, c[2]], e = [[c[0] + q, c[1], c[2]], [c[0], c[1], c[2] + q], [c[0] - q, c[1], c[2]], [c[0], c[1], c[2] - q]]; for (let k = 0; k < 4; k++) { tri(e[k], e[(k + 1) % 4], t, 1.25); tri(e[(k + 1) % 4], e[k], b, 0.9); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); return g;
}
function birdGeo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.16, 0.5, 0.16, -0.06, 0, 0, -0.1, 0, 0, 0.16, 0, 0, -0.1, -0.5, 0.16, -0.06, 0, 0.02, 0.24, 0.05, 0, -0.2, -0.05, 0, -0.2], 3)); return g; }
function dogGeo() {
  const parts = [], coat = new THREE.Color(0x4a4036), dark = new THREE.Color(0x29231e), r = rngOf(911); const bx = (w, h, d, x, y, z, c, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); if (rx) g.rotateX(rx); g.translate(x, y, z); const n = g.attributes.position.count, a = new Float32Array(n * 3), k = 0.85 + r() * 0.3; for (let i = 0; i < n; i++) { a[i * 3] = c.r * k; a[i * 3 + 1] = c.g * k; a[i * 3 + 2] = c.b * k; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); parts.push(g); };
  bx(0.2, 0.2, 0.56, 0, 0.44, 0, coat); bx(0.17, 0.16, 0.2, 0, 0.56, 0.36, coat, -0.3); bx(0.09, 0.08, 0.15, 0, 0.52, 0.5, dark); bx(0.04, 0.09, 0.04, 0.07, 0.68, 0.33, dark); bx(0.04, 0.09, 0.04, -0.07, 0.68, 0.33, dark); bx(0.04, 0.04, 0.24, 0, 0.44, -0.36, dark, 0.7);
  for (const [x, z] of [[0.07, 0.2], [-0.07, 0.2], [0.07, -0.22], [-0.07, -0.22]]) bx(0.055, 0.36, 0.06, x, 0.18, z, x > 0 ? coat : dark);
  let n = 0; for (const g of parts) n += g.attributes.position.count; const P = new Float32Array(n * 3), Nn = new Float32Array(n * 3), Cl = new Float32Array(n * 3); let o = 0; for (const g of parts) { P.set(g.attributes.position.array, o); Nn.set(g.attributes.normal.array, o); Cl.set(g.attributes.color.array, o); o += g.attributes.position.count * 3; g.dispose(); }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); out.setAttribute('color', new THREE.BufferAttribute(Cl, 3)); return out;
}
// Printed notices and painted warnings, drawn once into a canvas: 4 x 2 cells of 256. Our own wording throughout.
function noticeAtlas() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'), r = rngOf(4099); x.clearRect(0, 0, 1024, 512);
  const paper = (i, tone) => { const ox = i * 256; x.fillStyle = tone; x.fillRect(ox + 28, 6, 200, 244); for (let k = 0; k < 260; k++) { x.fillStyle = `rgba(${40 + r() * 60},${30 + r() * 40},${20 + r() * 30},${0.03 + r() * 0.06})`; x.fillRect(ox + 28 + r() * 200, 6 + r() * 244, 2 + r() * 26, 1 + r() * 9); } x.fillStyle = 'rgba(60,40,20,0.25)'; x.fillRect(ox + 28, 200 + r() * 30, 200, 50); return ox + 128; };
  const lines = (cx, y0, n, w) => { x.fillStyle = 'rgba(30,26,22,0.75)'; for (let k = 0; k < n; k++) x.fillRect(cx - w / 2 + r() * 8, y0 + k * 13, w - r() * w * 0.4, 3); };
  const head = (cx, y, t, px, col = '#1c1815') => { x.fillStyle = col; x.font = `bold ${px}px Georgia, "Times New Roman", serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, cx, y, 188); };
  const face = (cx, cy) => { x.fillStyle = '#b9b0a0'; x.fillRect(cx - 44, cy - 50, 88, 100); x.fillStyle = '#6d665c'; x.beginPath(); x.ellipse(cx, cy - 10, 22, 27, 0, 0, 6.3); x.fill(); x.beginPath(); x.ellipse(cx, cy + 50, 40, 26, 0, 3.14, 6.3); x.fill(); x.strokeStyle = '#3a342d'; x.lineWidth = 2; x.strokeRect(cx - 44, cy - 50, 88, 100); };
  let cx = paper(0, '#d8cfb8'); head(cx, 30, 'MISSING', 38, '#7a1d14'); face(cx, 108); head(cx, 176, 'since the night of the green stars', 13); lines(cx, 192, 4, 150);
  cx = paper(1, '#cfc7b2'); head(cx, 26, 'HAVE YOU SEEN', 23); head(cx, 50, 'OUR MOTHER', 23); face(cx, 124); head(cx, 192, 'Leave word at the church door', 13); lines(cx, 208, 3, 150);
  cx = paper(2, '#d3cdbd'); head(cx, 28, 'NOTICE', 36); x.fillStyle = '#1c1815'; x.fillRect(cx - 80, 48, 160, 3); head(cx, 74, 'ALL PERSONS ARE TO', 15); head(cx, 94, 'REMAIN INDOORS', 20); head(cx, 122, 'NO LIGHTS AFTER DARK', 15); head(cx, 146, 'THE WATER IS NOT', 15); head(cx, 164, 'TO BE DRUNK', 15); lines(cx, 186, 4, 160); head(cx, 240, 'BY ORDER', 12);
  cx = paper(3, '#c9c2ae'); head(cx, 34, 'ALL TRAINS', 28); head(cx, 68, 'NORTH', 40, '#7a1d14'); head(cx, 108, 'SUSPENDED', 28); x.fillStyle = '#1c1815'; x.fillRect(cx - 80, 128, 160, 3); head(cx, 150, 'Do not wait on the platforms.', 13); head(cx, 168, 'Do not follow the line.', 13); lines(cx, 188, 4, 150);
  const paint = (i, rows, col) => { const cx2 = i * 256 + 128; x.font = 'bold 50px "Arial Narrow", Impact, "Helvetica Neue", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; rows.forEach((t, k) => { const y = 256 + 128 + (k - (rows.length - 1) / 2) * 62; for (let q = 0; q < 5; q++) { x.fillStyle = col.replace('A', String(0.55 + r() * 0.4)); x.save(); x.translate(cx2 + (r() - 0.5) * 5, y + (r() - 0.5) * 5); x.rotate((r() - 0.5) * 0.06 - 0.03); x.fillText(t, 0, 0, 240); x.restore(); } for (let q = 0; q < 3; q++) { x.fillStyle = col.replace('A', '0.7'); const dx = cx2 + (r() - 0.5) * 200; x.fillRect(dx, y + 14, 3, 14 + r() * 34); } }); };
  paint(4, ["DON'T", 'LOOK UP'], 'rgba(214,208,196,A)'); paint(5, ['RED WATER', "DON'T DRINK"], 'rgba(150,28,22,A)'); paint(6, ['GONE NORTH', '14 SOULS'], 'rgba(214,208,196,A)'); paint(7, ['KEEP OFF', 'THE ROADS'], 'rgba(150,28,22,A)');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// ------------------------------------------------------------------ sound (all synthesised; nothing here replaces a sample)
function tidy(v, s) { setTimeout(() => { try { v.out.disconnect(); } catch (e) { /* gone */ } }, s * 1000); }
// a cracked bell: the partials of a bell, two of them beating against a flat twin, and a buzz where the crack opens
function bell(A, pos, delay = 0) {
  const v = A && A.ctx && A._voice(pos, 340, 0.5, 0); if (!v) return; const c = A.ctx, t = v.t + delay + Math.min(1, v.d / 343), f = 174;
  [[0.5, 0.5, 5], [1, 0.8, 4.2], [1.19, 0.5, 3.4], [1.5, 0.3, 2.6], [2, 0.42, 2.2], [2.52, 0.2, 1.5], [1.03, 0.4, 3.8], [2.07, 0.22, 2]].forEach(([m, a, d], i) => { const o = c.createOscillator(), g = c.createGain(); o.type = i === 6 ? 'triangle' : 'sine'; o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * 0.3, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, t + d * (1 - 0.4 * v.far)); o.connect(g); g.connect(v.out); o.start(t); o.stop(t + d + 0.1); });
  const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f * 3.3; g.gain.setValueAtTime(0.07, t); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.5); o.connect(g); g.connect(v.out); o.start(t); o.stop(t + 0.6); tidy(v, delay + 7);
}
function yelp(A, v, t, f0, f1, dur, vol) { const c = A.ctx, o = c.createOscillator(), bp = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); bp.type = 'bandpass'; bp.frequency.value = 950; bp.Q.value = 1.2; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(bp); bp.connect(g); g.connect(v.out); o.start(t); o.stop(t + dur + 0.02);
  const n = c.createBufferSource(), nf = c.createBiquadFilter(), ng = c.createGain(); n.buffer = A._noiseBuf(); nf.type = 'bandpass'; nf.frequency.value = 1500; ng.gain.setValueAtTime(vol * 0.5, t); ng.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.8); n.connect(nf); nf.connect(ng); ng.connect(v.out); n.start(t, Math.random() * 0.5, dur); }
function bark(A, pos, n) { const v = A && A.ctx && A._voice(pos, 190, 0.5, 0); if (!v) return; for (let i = 0; i < n; i++) yelp(A, v, v.t + i * (0.24 + Math.random() * 0.08), 470 + Math.random() * 60, 250, 0.13, 0.9); tidy(v, 2.5); }
function whine(A, pos) { const v = A && A.ctx && A._voice(pos, 120, 0.3, 0); if (!v) return; yelp(A, v, v.t, 900, 1300, 0.35, 0.5); yelp(A, v, v.t + 0.4, 1250, 700, 0.5, 0.5); tidy(v, 2.5); }
// a flock going up: wings as noise chopped at a wingbeat, and two or three caws over it
function flutter(A, pos) { const v = A && A.ctx && A._voice({ x: pos.x, y: 4, z: pos.z }, 180, 0.5, 0); if (!v) return; const c = A.ctx, t = v.t, n = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
  n.buffer = A._noiseBuf(); n.loop = true; bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 0.7; g.gain.setValueAtTime(0.0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.08); g.gain.exponentialRampToValueAtTime(0.001, t + 2.4); lfo.type = 'square'; lfo.frequency.value = 13; lg.gain.value = 0.4; lfo.connect(lg); lg.connect(g.gain); n.connect(bp); bp.connect(g); g.connect(v.out); n.start(t); n.stop(t + 2.5); lfo.start(t); lfo.stop(t + 2.5);
  for (let i = 0; i < 3; i++) { const t0 = t + 0.15 + i * (0.32 + Math.random() * 0.2), o = c.createOscillator(), og = c.createGain(), tr = c.createOscillator(), tg = c.createGain(), f = 620 + Math.random() * 120; o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t0); o.frequency.linearRampToValueAtTime(f * 0.72, t0 + 0.2); og.gain.setValueAtTime(0, t0); og.gain.linearRampToValueAtTime(0.3, t0 + 0.02); og.gain.exponentialRampToValueAtTime(0.001, t0 + 0.24); tr.type = 'square'; tr.frequency.value = 70; tg.gain.value = 0.25; tr.connect(tg); tg.connect(og.gain); o.connect(og); og.connect(v.out); o.start(t0); o.stop(t0 + 0.26); tr.start(t0); tr.stop(t0 + 0.26); }
  tidy(v, 3.5); }
// the runner's own legs in the weed: a wet drag while it lives, a snap of sticks once it is dead
function rustle(A, dead) { const v = A && A.ctx && A._voice(null, 1, dead ? 0.5 : 0.28, 0); if (!v) return; const c = A.ctx, t = v.t;
  for (let i = 0, k = dead ? 3 : 1; i < k; i++) { const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t0 = t + i * (0.05 + Math.random() * 0.06), d = dead ? 0.05 : 0.26; n.buffer = A._noiseBuf(); f.type = dead ? 'highpass' : 'bandpass'; f.frequency.value = dead ? 3600 : 1100 + Math.random() * 500; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(dead ? 0.9 : 0.5, t0 + (dead ? 0.003 : 0.06)); g.gain.exponentialRampToValueAtTime(0.001, t0 + d); n.connect(f); f.connect(g); g.connect(v.out); n.start(t0, Math.random() * 0.6, d + 0.02); }
  tidy(v, 1.2); }
// The cry from far off: two notes, the second lower, each sliding down, through a great deal of air. Not the horn the
// machines in play sound (audio.horn): thinner, slower, always distant. K (0..1) brings it nearer and harder for the sweep.
function farCall(A, pos, K = 0) {
  const v = A && A.ctx && A._voice(pos, 1500, 0.16 + 0.16 * K, 0.22); if (!v) return; const c = A.ctx, t = v.t, lp = c.createBiquadFilter(), dl = c.createDelay(1), fb = c.createGain(); lp.type = 'lowpass'; lp.frequency.value = 520 + 500 * K; lp.Q.value = 0.8; dl.delayTime.value = 0.47; fb.gain.value = 0.42; lp.connect(v.out); lp.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(v.out);
  [[0, 233, 2.3], [2.7, 175, 3.1]].forEach(([at, f, dur]) => { for (const det of [0, 7, -9]) { const o = c.createOscillator(), g = c.createGain(), t0 = t + at; o.type = 'sawtooth'; o.detune.value = det; o.frequency.setValueAtTime(f * 1.06, t0); o.frequency.linearRampToValueAtTime(f, t0 + 0.5); o.frequency.linearRampToValueAtTime(f * 0.8, t0 + dur); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.3, t0 + 0.6); g.gain.setValueAtTime(0.3, t0 + dur * 0.6); g.gain.linearRampToValueAtTime(0, t0 + dur); o.connect(g); g.connect(lp); o.start(t0); o.stop(t0 + dur + 0.05); } });
  setTimeout(() => { try { fb.gain.value = 0; v.out.disconnect(); dl.disconnect(); } catch (e) { /* gone */ } }, 11000);
}
