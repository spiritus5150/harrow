// ---------------------------------------------------------------------------------------------------------------
// DESIGN NOTE: the world as the invasion left it (the dressing itself lives in bleak.js, the sky in core/gfx.js).
// Sources read for it, and what each gave us. Our own world and wording throughout; nothing is quoted.
//  * Wells, The War of the Worlds (1898). The cylinders come as green falling stars, one a night, and lie in pits
//    they dug in sandy heath, the lid unscrewing from inside        -> green streaks in the night sky; `cyl_pit`.
//    The heat-ray is invisible, silent and exact: pines flash to flame, people are simply gone, a straight scorched
//    line is drawn through whatever stood there                     -> burnt woods, glassed scars, cut walls, the
//                                                                      shapes on walls and roads (never bodies).
//    The black smoke is heavier than air: it pours into valleys and cellars, and leaves a black powder when it is
//    done                                                           -> powder pooled in gutters, prints left in it.
//    The red weed grows wherever there is water, chokes the rivers, climbs, and then dies of our bacteria, bleached
//    and brittle                                                    -> a living system here: grows, hides, drags
//                                                                      at the legs, dies white and loud.
//    The exodus: every road north solid with carts, cabs and people carrying what they could; things dropped as the
//    panic grew; the last steamers                                  -> one jammed street per map, luggage, prams,
//                                                                      the steamer at the quay.
//    The ruined house by the pit, the curate, the artilleryman who means to live in the drains (our Burrow is his
//    dream made to work); bells rung for the wrong reasons; then silence, dogs, crows, and the one long cry over an
//    empty city                                                     -> the bell, strays, flocks, the far call.
//  * Jeff Wayne's version (1978): dread is carried by a motif you learn to hear coming; the weed has its own theme.
//    -> the tells are audible first: birds go up, dogs give tongue, the cry is always further off than the machine.
//  * The 1938 broadcast: the story told by interrupted bulletins   -> long-wave fragments (story.js FRAGMENTS).
//  * Spielberg (2005): empty clothes coming down out of the sky, the burning train that does not stop, the crowd at
//    the ferry, the cellar                                          -> drifting scraps, `clothes_empty`, the
//                                                                      derailed train, the quay.
//  * BBC (2019): the red-brown sky and the dead red earth afterwards -> the `ember` sky; the weed's white end.
//  * How bleak survival games build dread from place: STALKER (the map is the antagonist; anomalies are learnt by
//    their tells), The Long Dark (silence is content; weather is the clock), Tarkov (sound is information, and so
//    is your own noise), The Forever Winter (you are small, the war is elsewhere and enormous: things walk the
//    skyline that are not here for you), Pacific Drive (the zone worsens while you stay; leaving is the game).
//    -> every prop is a trace of a person or a machine; every system has a tell a player can learn; the raid clock
//       is visible in the world itself (weed, fires, smoke on the horizon, the sky going dark for the sweep).
// Rules kept: deterministic from the map seed with its own random stream (street and loot layouts are unchanged);
// props with colliders are placed before the walk grid is built and never on a road node, door, stair, extract or
// compound; everything else has no collider at all.
// ---------------------------------------------------------------------------------------------------------------
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Bleak } from './bleak.js';
import { Assets, Mats, setWetness } from '../core/assets.js';
import { LOOT, LOOT_MODELS, ITEMS } from './data.js';
import { registerProc, registerStoreys, storeyMesh, wholeMesh } from './procmodels.js';
import { buildCamp, variantStart, variantDress, townFlush, stdAnchors, reserveSets } from './camplevels.js'; // the story campaign's own places, and the campaign's variants of the towns

export function mulberry32(a) {
  return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const deadStuff = (name, hex) => new THREE.MeshStandardMaterial({ name, color: hex, roughness: 0.96, metalness: 0, flatShading: true });
const ACTOR_STATIC = new Set(['tripod_wreck', 'harvest_pod', 'bloom_a', 'bloom_b', 'bloom_c']);
const CAR_TINTS = [0x8f1f1a, 0x1c2e4a, 0x9a9c9e, 0x2a2c2e, 0xc8c6c0, 0x35503c, 0x5a4a32, 0x6f7f8c, 0x3a1d1d, 0xb7a15a];
const CONTAINER_TINTS = [0x7a2b22, 0x1f4e6a, 0x2f5a3a, 0x8a6a2a, 0x555b60, 0x8c4a2a];
const DEF_SIZE = { house_a: [10, 7, 8], house_b: [14, 4, 9], house_ruin: [10, 4, 8], shed: [4, 3, 5], church: [12, 14, 22], shop_row: [22, 5, 10], gas_station: [16, 6, 14], apartment_a: [18, 19, 14], apartment_b: [18, 19, 14], office_ruin: [20, 40, 20], parking_deck: [30, 7, 18], subway_entrance: [5, 3, 8], warehouse: [30, 9, 18], factory: [28, 14, 20], silo_tank: [14, 12, 8], crane: [20, 35, 14], water_tower: [6, 18, 6], radio_tower: [8, 60, 8], pier: [6, 2, 20], overpass: [12, 7, 30], tripod_wreck: [18, 6, 22] };
const SECTOR = 64, CELL = 8;
// how far a collider shuts the walk grid beyond its own face: a body's width, 0.38. ACROSS a long thin one (a fence, a rail: under 13 cm half-thick, over 60 long)
// enough that the shut band is wider than a cell, or the fence falls between two rows of cell centres and every path goes through it. Along it (its gates) nothing changes.
// And past its END a little more than a body (0.56): the straight line between two open cells may graze a gatepost by less than a shoulder, and whoever walks it slides along the fence instead of through the gate.
const thinR = (h, other) => (h < 0.13 && other > 0.6 ? 0.52 - h : other < 0.13 && h > 0.6 ? 0.56 : 0.38);

function weighted(rng, table) { let t = 0; for (const k in table) t += table[k]; let r = rng() * t; for (const k in table) { r -= table[k]; if (r <= 0) return k; } return Object.keys(table)[0]; }
export function rollLoot(rng, kind, mul = 1) {
  const tab = LOOT[kind] || LOOT.crate; let total = 0; for (const e of tab) total += e[1];
  const n = kind === 'core' ? 1 : 1 + Math.floor(rng() * 2.4 + mul * 0.9); const out = [];
  for (let i = 0; i < n; i++) {
    let r = rng() * total; for (const e of tab) { r -= e[1]; if (r <= 0) { const c = e[2] + Math.floor(rng() * (e[3] - e[2] + 1)); const ex = out.find((o) => o.id === e[0] && ITEMS[e[0]].stack > 1); if (ex) ex.n = Math.min(ITEMS[e[0]].stack, ex.n + c); else out.push({ id: e[0], n: c }); break; } }
  }
  return out;
}

export class World {
  constructor(gfx, def, seedAdd = 0) {
    this.regs = def.regions || null; // one map, several districts: each has its own buildings, dressing, loot and ground
    this.wild = !this.regs && (def.biome === 'forest' || def.biome === 'mountain'); if (this.wild || this.regs) registerProc(); registerStoreys();
    this.gfx = gfx; this.def = def; this.S = def.size; this.half = def.size / 2;
    this.rng = mulberry32(def.seed); this.rr = mulberry32((def.seed * 7919 + seedAdd * 104729 + 1) | 0);
    this.group = new THREE.Group(); gfx.scene.add(this.group);
    this.cols = []; this.hash = new Map(); this.stamp = 0;
    this.places = []; this.loot = []; this.sites = {}; this.extracts = []; this.fires = []; this.lamps = [];
    this.nodes = []; this.indoor = []; this.buildings = []; this.storeys = []; this.falling = []; this.rects = []; this.camps = {}; this.blooms = []; this.openSpots = [];
    this.disposables = [];
    this.anchors = {}; this.routes = {}; this.camp = null; this.gY = null; this.swap = null; // named places and lines for mission scripts (anchor(), route()); camplevels.js fills them
  }
  // ---- what mission scripts ask a level (camplevels.js; every id is listed in LEVELS_API.md)
  anchor(id) { return this.anchors[id] || null; } // { x, z, yaw, r, y?, tag? }: yaw faces (sin yaw, cos yaw); tag 'water' | 'indoor' | 'off' = not on the walk grid
  route(id) { return this.routes[id] || null; } // [{ x, z }, ...] in order
  peep(id) { return (this.camp && this.camp.peeps[id]) || null; } // a crack, a gap, a window to put an eye to: { pos, look, yaw, camYaw, pitch, fov, pan, tilt, mask: { kind, w, h, ragged, seed, bars }, stand, crouch } (LEVELS_API.md, "Peeping")
  prop(id) { return (this.camp && this.camp.props[id]) || null; } // a set prop the level stood here (setprops.js): the lighthouse, the pier, the cylinder...
  wadeAt(x, z) { return this.camp && this.camp.depth ? this.camp.depth(x, z) : 0; } // metres of water over the ground here (0 = dry)
  setDayPhase(k, tod) { if (this.camp && this.camp.setDayPhase) this.camp.setDayPhase(k, tod); } // days pass (ruinhouse): weed through the breach, the pantry, the light
  setWeed(v) { if (this.bleak) this.bleak.forceU = typeof v === 'number' ? v : { young: 0.12, grown: 0.66, dying: 0.92, dead: 1.4 }[v]; } // where the red weed's year stands, from now on
  setMood(m) { const g = this.gfx; if (!m) { g.mood = null; return; } const c = (h) => new THREE.Color(h); g.mood = { fog: c(m.fog), top: c(m.top ?? m.fog), hor: c(m.hor ?? m.fog), hemi: c(m.hemi ?? m.hor ?? m.fog), dens: m.dens ?? 1, k: m.now ? 1 : 0 }; if (g.moodK === undefined) g.moodK = 1; } // this place's own air: fog/sky/hemisphere colours, dens = fog density relative to the environment's
  // Which district a point is in. On a one-district map that is the map's biome; on the Reach the town is a rough
  // square in the middle, the pines lie west of it and the ridge east.
  biomeAt(x, z) {
    if (!this.regs) return this.def.biome; const H = this.half, cx = Math.max(-H, Math.min(H, x)), cz = Math.max(-H, Math.min(H, z));
    const w = Math.sin(cz * 0.021 + 1.7) * 20 + Math.sin(cx * 0.017 - 0.6) * 12; if (Math.max(Math.abs(cx + w * 0.5), Math.abs(cz - w * 0.6)) < H * 0.42) return 'suburb'; return cx + w < 0 ? 'forest' : 'mountain';
  }
  regAt(x, z) { return this.regs ? this.regs[this.biomeAt(x, z)] : this.def; }
  wildAt(x, z) { return this.regs ? this.biomeAt(x, z) !== 'suburb' : this.wild; }
  man(name) { return Assets.manifest.env[name] || Assets.manifest.actors[name] || null; }
  sizeOf(name) { const m = this.man(name); return (m && m.size) || DEF_SIZE[name] || [2, 2, 2]; }
  foot(name) { const m = this.man(name); if (m && m.footprint) return m.footprint; const s = this.sizeOf(name); return [s[0] / 2 + 0.5, s[2] / 2 + 0.5]; }

  // ------------------------------------------------------------ placement
  place(model, x, z, yaw = 0, o = {}) {
    if (this.swap && model in this.swap) { const s = this.swap[model]; if (!s) return (this.lastPlace = { model, x, z, y: 0, yaw, c0: this.cols.length, c1: this.cols.length, gone: true }); model = s; } // (a variant of a town: the street as it was before, say)
    const p = { model, x, y: o.y || 0, z, yaw, scale: o.scale || 1, tint: o.tint, dir: ACTOR_STATIC.has(model) ? 'actors' : 'env' }; if (o.whole) p.whole = true;
    this.places.push(p); p.c0 = p.c1 = this.cols.length;
    const m = this.man(model); if (m && m.markers && m.markers.length) p.keep = true; this.lastPlace = p;
    if (m && !o.noCol) {
      const c = Math.cos(yaw), s = Math.sin(yaw), sc = p.scale;
      const B = m.building && m.enterable ? { i: this.buildings.length, p, x, z, y: p.y, c, s, hx: m.size[0] / 2, hz: m.size[2] / 2, h: m.size[1], r: Math.hypot(m.size[0], m.size[2]) / 2, model, cols: [], segs: [], razed: false } : null; if (B) { this.buildings.push(B); p.bld = B; }
      for (const b of (m.colliders || [])) {
        const lx = b.c[0] * sc, lz = b.c[2] * sc;
        const col = this.addCol(x + lx * c + lz * s, z - lx * s + lz * c, b.h[0] * sc, b.h[2] * sc, yaw + (b.yaw || 0), p.y + (b.c[1] - b.h[1]) * sc, p.y + (b.c[1] + b.h[1]) * sc, b.f ?? (m.building ? 1 : 0)); if (b.pass) col.pass = 1; if (B) B.cols.push(col);
      }
      if (B && m.floors) { B.floors = m.floors; B.nav = m.stair; B.sc = sc; this.storeys.push(B); } // an upper storey to walk on: see floorAt
      if (m.building && m.enterable) { const sz = m.size; this.indoor.push({ x, z, hx: sz[0] / 2 - 0.3, hz: sz[2] / 2 - 0.3, c, s, model, b: B }); }
      for (const mk of (m.markers || [])) {
        const wx = x + mk.p[0] * c + mk.p[2] * s, wz = z - mk.p[0] * s + mk.p[2] * c;
        if (mk.type === 'loot' && !o.noLoot) this.pendingLoot.push({ kind: mk.kind, x: wx, z: wz, y: mk.p[1] + p.y, yaw: yaw + (mk.yaw || 0), site: model, inside: true });
        else if (mk.type === 'light') (mk.kind === 'fire' ? this.fires : this.lamps).push({ x: wx, y: mk.p[1] + p.y + 0.3, z: wz, on: this.rng() < 0.5 });
        else if (mk.type === 'spawn') this.openSpots.push({ x: wx, z: wz, inside: true });
      }
    } else if (!m && !o.noCol && DEF_SIZE[model]) { const s2 = DEF_SIZE[model]; this.addCol(x, z, s2[0] / 2, s2[2] / 2, yaw, 0, s2[1], 1); }
    return p;
  }
  addCol(x, z, hx, hz, yaw, y0, y1, flag = 0) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const col = { x, z, hx, hz, c, s, y0, y1, flag, i: this.cols.length, st: 0 };
    this.cols.push(col);
    const ex = Math.abs(hx * c) + Math.abs(hz * s), ez = Math.abs(hx * s) + Math.abs(hz * c);
    const x0 = Math.floor((x - ex) / CELL), x1 = Math.floor((x + ex) / CELL), z0 = Math.floor((z - ez) / CELL), z1 = Math.floor((z + ez) / CELL);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const k = i * 4096 + j; let a = this.hash.get(k); if (!a) this.hash.set(k, a = []); a.push(col); }
    return col;
  }
  // Take colliders out again (a compound rebuilt, a wall breached): out of the list and out of every hash cell they were filed
  // under, so a thing that is rebuilt many times leaves nothing behind for every later query to step over. Places remember their
  // colliders as a run of indices (c0..c1): those are moved down with the list.
  removeCols(list) {
    if (!list || !list.length) return; const gone = new Set(list);
    for (const col of gone) { col.dead = true; const ex = Math.abs(col.hx * col.c) + Math.abs(col.hz * col.s), ez = Math.abs(col.hx * col.s) + Math.abs(col.hz * col.c), x0 = Math.floor((col.x - ex) / CELL), x1 = Math.floor((col.x + ex) / CELL), z0 = Math.floor((col.z - ez) / CELL), z1 = Math.floor((col.z + ez) / CELL);
      for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const k = i * 4096 + j, a = this.hash.get(k); if (!a) continue; const q = a.indexOf(col); if (q >= 0) a.splice(q, 1); if (!a.length) this.hash.delete(k); } }
    const C = this.cols, map = new Int32Array(C.length + 1); let n = 0; for (let i = 0; i < C.length; i++) { map[i] = n; const c = C[i]; if (!gone.has(c)) { c.i = n; C[n++] = c; } } map[C.length] = n; C.length = n;
    for (const p of this.places) if (p.c0 !== undefined) { p.c0 = map[p.c0]; p.c1 = map[p.c1]; }
  }
  rectFree(x, z, hx, hz, margin = 1.5) {
    for (const r of this.rects) if (Math.abs(r.x - x) < r.hx + hx + margin && Math.abs(r.z - z) < r.hz + hz + margin) return false;
    return true;
  }
  claim(x, z, hx, hz, tag) { const r = { x, z, hx, hz, tag }; this.rects.push(r); return r; }
  // Make room for a set-piece: true if a square of half-width r at (x, z) holds nothing but small scattered dressing
  // (bushes, saplings, bins), which is then taken away. Only valid before the sector meshes and the walk grid are built.
  clearProps(x, z, r, m = 0.6) {
    const hit = []; for (const q of this.rects) { if (Math.abs(q.x - x) >= q.hx + r + m || Math.abs(q.z - z) >= q.hz + r + m) continue; if (q.tag !== 'p' || q.hx > 2.7 || !q.pl || q.pl.keep) return false; hit.push(q); }
    for (const q of hit) { const p = q.pl; for (let i = p.c0; i < p.c1; i++) this.cols[i].dead = true; p.gone = true; q.tag = 'x'; q.hx = q.hz = 0; }
    if (hit.length) { this.places = this.places.filter((p) => !p.gone); this.rects = this.rects.filter((q) => q.tag !== 'x'); } return true;
  }
  onRoad(x, z, pad = 0) {
    for (const r of this.roadRects) if (Math.abs(x - r.x) < r.hx + pad && Math.abs(z - r.z) < r.hz + pad) return true;
    return false;
  }

  // ------------------------------------------------------------ generation
  async build(mission, onProgress) {
    const def = this.def, rng = this.rng, H = this.half; this.pendingLoot = [];
    const W = def.roads.width; this.waterZ = -H; this.bleak = new Bleak(this); // (what the invasion left: bleak.js)
    if (this.gfx.skyline) this.gfx.skyline.visible = !def.noSkyline; // (def.noSkyline: the world before, or past the Reach: no machine walks the horizon and nothing burns there)
    if (def.camp) { await buildCamp(this, mission, onProgress); this.haze(); setWetness(this.gfx.env.rain > 0 ? 1 : 0.45); onProgress && onProgress(1); return; } // a place built for the story (camplevels.js): its own ground, roads and walk grid
    variantStart(this);
    // --- road grid
    const xs = [], zs = [];
    const waterZ = def.water ? -H + 78 : -H;
    if (def.hqs) { // open world: the grid is laid evenly so each corner keeps a clear block for a squad's compound
      const lay = (out, step) => { const a = -H + 46, b = H - 46, n = Math.max(2, Math.round((b - a) / step)); for (let i = 0; i <= n; i++) out.push(Math.round(a + (b - a) * i / n + (i > 0 && i < n ? (rng() - 0.5) * step * 0.22 : 0))); };
      lay(xs, def.roads.step[0]); lay(zs, def.roads.step[1]);
    } else {
    for (let x = -H + def.roads.step[0] * 0.55; x < H - 25; x += def.roads.step[0] * (0.85 + rng() * 0.3)) xs.push(Math.round(x));
    for (let z = waterZ + (def.water ? 14 : def.roads.step[1] * 0.55); z < H - 25; z += def.roads.step[1] * (0.85 + rng() * 0.3)) zs.push(Math.round(z));
    }
    this.xs = xs; this.zs = zs; this.waterZ = waterZ; this.roadW = W;
    this.roadRects = [];
    for (const x of xs) this.roadRects.push({ x, z: (waterZ + H) / 2, hx: W / 2, hz: (H - waterZ) / 2, v: true });
    for (const z of zs) this.roadRects.push({ x: 0, z, hx: H, hz: W / 2, v: false });
    // nodes
    const nodeAt = {};
    xs.forEach((x, i) => zs.forEach((z, j) => { const n = { x, z, i, j, links: [], id: this.nodes.length }; this.nodes.push(n); nodeAt[i + '_' + j] = n; }));
    for (const n of this.nodes) for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const m = nodeAt[(n.i + di) + '_' + (n.j + dj)]; if (m) n.links.push(m); }
    // --- special zones
    this.crater = null;
    if (def.crater) { const cn = this.nodes.reduce((a, b) => (Math.hypot(a.x, a.z) < Math.hypot(b.x, b.z) ? a : b)); this.crater = { x: cn.x + (xs[1] - xs[0]) / 2 * 0, z: cn.z, r: 46 }; this.claim(this.crater.x, this.crater.z, 58, 58, 'crater'); }
    this.hqs = []; if (def.hqs) this.buildHQs();
    let railZ = null;
    if (def.rail && zs.length > 2) { const j = Math.floor(zs.length / 2); railZ = (zs[j] + zs[j - 1]) / 2; this.railZ = railZ; this.claim(0, railZ, H, 9, 'rail'); }
    // --- blocks
    const bx = [-H + 6, ...xs, H - 6], bz = [waterZ + (def.water ? 4 : 6), ...zs, H - 6];
    const blocks = [];
    for (let i = 0; i < bx.length - 1; i++) for (let j = 0; j < bz.length - 1; j++) {
      const x0 = bx[i] + (i === 0 ? 0 : W / 2 + 3), x1 = bx[i + 1] - (i === bx.length - 2 ? 0 : W / 2 + 3);
      const z0 = bz[j] + (j === 0 ? 0 : W / 2 + 3), z1 = bz[j + 1] - (j === bz.length - 2 ? 0 : W / 2 + 3);
      if (x1 - x0 > 9 && z1 - z0 > 9) blocks.push({ x0, x1, z0, z1, edge: i === 0 || j === 0 || i === bx.length - 2 || j === bz.length - 2, i, j, b: this.biomeAt((x0 + x1) / 2, (z0 + z1) / 2), sides: { W: i > 0, E: i < bx.length - 2, S: j > 0, N: j < bz.length - 2 } });
    }
    this.blocks = blocks; reserveSets(this); // (camplevels: a rail town keeps most of one block clear for Tanner Row, the street that runs downhill)
    const tryBuilding = (blk, model, tries = 14) => {
      const [fx, fz] = this.foot(model);
      for (let t = 0; t < tries; t++) {
        const sides = Object.keys(blk.sides).filter((k) => blk.sides[k]); if (!sides.length) return null;
        const side = sides[Math.floor(rng() * sides.length)];
        let yaw, hx, hz, x, z; const set = 1.5 + rng() * 3.5;
        if (side === 'N' || side === 'S') { hx = fx; hz = fz; if (blk.x1 - blk.x0 < hx * 2 || blk.z1 - blk.z0 < hz * 2) continue;
          x = blk.x0 + hx + rng() * (blk.x1 - blk.x0 - hx * 2); z = side === 'N' ? blk.z1 - hz - set : blk.z0 + hz + set; yaw = side === 'N' ? 0 : Math.PI;
        } else { hx = fz; hz = fx; if (blk.x1 - blk.x0 < hx * 2 || blk.z1 - blk.z0 < hz * 2) continue;
          z = blk.z0 + hz + rng() * (blk.z1 - blk.z0 - hz * 2); x = side === 'E' ? blk.x1 - hx - set : blk.x0 + hx + set; yaw = side === 'E' ? Math.PI / 2 : -Math.PI / 2; }
        if (x - hx < blk.x0 || x + hx > blk.x1 || z - hz < blk.z0 || z + hz > blk.z1) continue;
        if (!this.rectFree(x, z, hx, hz, 2.2)) continue;
        this.claim(x, z, hx, hz, model); this.place(model, x, z, yaw);
        const site = { x, z, yaw, model, hx, hz }; (this.sites[model] = this.sites[model] || []).push(site); return site;
      }
      return null;
    };
    // landmarks first, spread over inner blocks
    const mix = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }; // (a random comparator sorts differently on each browser: this must not)
    const inner = mix(blocks.filter((b) => !b.edge)); const allB = inner.concat(mix(blocks.filter((b) => b.edge)));
    for (const [lms, pool] of (this.regs ? Object.keys(this.regs).map((b) => [this.regs[b].landmarks || [], allB.filter((k) => k.b === b)]) : [[def.landmarks || [], allB]])) {
      let li = 0; if (!pool.length) continue;
      for (const lm of lms) {
        if (lm === 'subway_entrance') continue;
        for (let k = 0; k < pool.length; k++) { const blk = pool[(li + k) % pool.length]; if (tryBuilding(blk, (this.swapB && this.swapB[lm]) || lm, 20)) { li += k + 1; break; } }
      }
    }
    for (const blk of blocks) {
      const RG = this.regs ? this.regs[blk.b] : def;
      const area = (blk.x1 - blk.x0) * (blk.z1 - blk.z0); const target = Math.max(1, Math.round(area / 420 * RG.density));
      for (let n = 0, fails = 0; n < target && fails < 6;) { const bm = weighted(rng, RG.buildings); if (tryBuilding(blk, (this.swapB && this.swapB[bm]) || bm, 8)) n++; else fails++; }
    }
    onProgress && onProgress(0.2, this.bleak.line);
    // --- extraction points
    const ends = [];
    for (const n of this.nodes) { const border = n.i === 0 || n.j === 0 || n.i === xs.length - 1 || n.j === zs.length - 1; if (border) ends.push(n); }
    const spawnNode = ends[Math.floor(this.rr() * ends.length)] || this.nodes[0];
    const sdx = spawnNode.i === 0 ? -1 : spawnNode.i === xs.length - 1 ? 1 : 0; const sdz = sdx ? 0 : (spawnNode.j === 0 ? -1 : 1);
    this.playerSpawn = { x: spawnNode.x + sdx * 20 + (sdx ? 0 : 2.5), z: spawnNode.z + sdz * (def.water && sdz < 0 ? 0 : 20) + (sdz ? 0 : 2.5), yaw: Math.atan2(-sdx, -sdz) };
    if (def.tutorial) this.playerSpawn = { x: xs[0] + 2.5, z: -H + 22, yaw: 0 };
    const far = this.nodes.slice().sort((a, b) => Math.hypot(b.x - this.playerSpawn.x, b.z - this.playerSpawn.z) - Math.hypot(a.x - this.playerSpawn.x, a.z - this.playerSpawn.z));
    let exN = [far[0]]; for (const n of far) { if (exN.length >= def.extracts) break; if (exN.every((e) => Math.hypot(e.x - n.x, e.z - n.z) > this.S * 0.45)) exN.push(n); }
    if (def.tutorial) { exN.length = 0; exN.push({ x: xs[0], z: H - 34 }); }
    if (def.hqs) { const near = (x, z) => this.nodes.reduce((a, b) => (Math.hypot(a.x - x, a.z - z) < Math.hypot(b.x - x, b.z - z) ? a : b)); const q = H * 0.5; exN = [near(0, q), near(q, 0), near(0, -q), near(-q, 0)]; }
    exN.forEach((n, k) => {
      const useSubway = k === 0 && !def.hqs;
      const ox = n.x + this.roadW / 2 + 3.5, oz = n.z + this.roadW / 2 + 5;
      if (useSubway) { this.claim(ox, oz, 4, 6, 'ex'); this.place('subway_entrance', ox, oz, Math.PI, { noLoot: true }); this.extracts.push({ x: ox, z: oz - 3.2, name: 'Marlow Line stairwell', r: 3.2 }); (this.sites.subway_entrance = this.sites.subway_entrance || []).push({ x: ox, z: oz }); }
      else { const hx2 = n.x + 3.2, hz2 = n.z - 3.4; this.place('hatch', hx2, hz2, this.rr() * 6, { noCol: true }); this.extracts.push({ x: hx2, z: hz2, name: def.hqs ? ['North', 'West', 'South', 'East'][k] + ' tunnel hatch' : 'Service hatch', r: 2.6 }); }
    });
    // --- crater set piece
    if (this.crater) {
      const c = this.crater;
      for (let a = 0; a < 6; a++) { const an = a / 6 * Math.PI * 2 + 0.3; this.place('crater_rim', c.x + Math.cos(an) * 30, c.z + Math.sin(an) * 30, an * 2, { scale: 2.2, noCol: true }); }
      for (let a = 0; a < 14; a++) { const an = a / 14 * Math.PI * 2; const r = 20 + (a % 2) * 7; this.place('harvest_pod', c.x + Math.cos(an) * r, c.z + Math.sin(an) * r, -an); }
      for (let a = 0; a < 26; a++) { const an = rng() * 6.283, r = 8 + rng() * 44; this.addBloom(c.x + Math.cos(an) * r, c.z + Math.sin(an) * r, 1 + rng() * 1.6, rng() < 0.3); }
      this.openSpots.push({ x: c.x, z: c.z, crater: true });
    }
    // --- rail yard
    if (railZ !== null) {
      const der = this.bleak.derail(H); // one stretch of one lane is where the train came off: those wagons stand skewed and burning (its own random stream)
      for (let lane = -1; lane <= 1; lane++) {
        let x = -H + 20 + rng() * 30;
        while (x < H - 30) { if (lane === der.lane && x > der.x0 && x < der.x1) { if (rng() < 0.62 && !this.onRoad(x, railZ + lane * 5.2, 8)) { const bx = rng() < 0.65; rng(); if (bx && rng() < 0.5) { rng(); rng(); } } // (the street generator's stream is drawn from exactly as before)
            if (!this.onRoad(x, railZ + lane * 5.2, 8)) { const z = railZ + lane * 5.2 + (der.rng() - 0.5) * 2.6; this.place(der.rng() < 0.6 ? 'train_boxcar' : 'train_tanker', x, z, Math.PI / 2 + (der.rng() < 0.5 ? 1 : -1) * (0.2 + der.rng() * 0.45), { tint: 0x2a2826 }); this.bleak.derailed(x, z); } }
          else if (rng() < 0.62 && !this.onRoad(x, railZ + lane * 5.2, 8)) { const m = rng() < 0.65 ? 'train_boxcar' : 'train_tanker'; this.place(m, x, railZ + lane * 5.2, Math.PI / 2, { tint: CONTAINER_TINTS[Math.floor(rng() * CONTAINER_TINTS.length)] }); if (m === 'train_boxcar' && rng() < 0.5) this.pendingLoot.push({ kind: rng() < 0.5 ? 'crate' : 'tool', x: x + (rng() - 0.5) * 6, z: railZ + lane * 5.2 + 2.6, y: 0, yaw: 0 }); } x += 15.5; }
      }
    }
    // --- harbour
    if (def.water) {
      for (const x of xs) if (rng() < 0.8) this.place('pier', x + 18 + rng() * 20, waterZ - 9, 0, {});
      for (let k = 0; k < 5; k++) this.place('boat', -H + 30 + rng() * (this.S - 60), waterZ + 3 + rng() * 5, rng() * 6.28);
      this.addCol(0, waterZ - 34, H + 50, 14, 0, -5, 6, 2);
    }
    onProgress && onProgress(0.3, this.bleak.line);
    this.dressStreets(); this.dressBlocks(mission);
    onProgress && onProgress(0.4, this.bleak.line);
    this.buildPerimeter();
    // --- boundary
    const B = H + 2; this.addCol(0, B + 2, B + 4, 2, 0, -5, 40, 2); this.addCol(0, -B - 2, B + 4, 2, 0, -5, 40, 2); this.addCol(B + 2, 0, 2, B + 4, 0, -5, 40, 2); this.addCol(-B - 2, 0, 2, B + 4, 0, -5, 40, 2);
    // --- loot
    variantDress(this);
    this.spawnLoot(mission);
    this.bleak.scatter();
    await this.buildMeshes(onProgress);
    this.buildGround(); townFlush(this); this.buildNav(); this.bleak.finish(); stdAnchors(this); this.haze();
    setWetness(this.gfx.env.rain > 0 ? 1 : 0.45);
    onProgress && onProgress(1);
  }

  // def.haze: how thick this place's air is beside its environment's own (0.7 = you see nearly half as far again; 1.4 = close).
  // The colours stay the environment's; a level that brings its whole mood (def.mood) is left alone.
  haze() { const k = this.def.haze, e = this.gfx.env; if (!k || this.def.mood || !e) return; this.setMood({ fog: e.fog, top: e.top, hor: new THREE.Color(e.fog).lerp(new THREE.Color(e.hor), 0.55), hemi: e.hor, dens: k, now: true }); this.ownMood = true; }
  // Four walled compounds, one in each corner. Slot order: NW, NE, SE, SW. Each has one gate, facing along the edge road.
  buildHQs() {
    const H = this.half, d = H - 22, hs = 14; const C = this.def.hqC ? this.def.hqC(this) : [[-d, d], [d, d], [d, -d], [-d, -d]]; // (a Quick Raid moves them to the corners of its slice: opendata.js)
    C.forEach(([x, z, ox = 0, oz = 0], i) => {
      const sx = Math.sign(x - ox), sz = Math.sign(z - oz); this.claim(x, z, hs + 1.5, hs + 1.5, 'hq');
      const L = (lx, lz) => [x - sx * lx, z - sz * lz]; // local axes point at the middle of the map
      // walls: seven slabs a side, the gate is the gap in the middle of the inward x face
      for (let k = -3; k <= 3; k++) { const o = k * 4.1; this.place('concrete_wall', x + o, z + sz * hs, 0); this.place('concrete_wall', x + o, z - sz * hs, 0); this.place('concrete_wall', x + sx * hs, z + o, Math.PI / 2); if (k !== 0) this.place('concrete_wall', x - sx * hs, z + o, Math.PI / 2); }
      for (const [cx, cz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) this.place('hesco', x + cx * (hs - 0.2), z + cz * (hs - 0.2), Math.PI / 4);
      // above the slabs: nobody shoots or climbs over (flag 2 keeps it out of the walk grid; the slabs already block that)
      this.addCol(x, z + sz * hs, hs + 1, 0.5, 0, 0, 7, 2); this.addCol(x, z - sz * hs, hs + 1, 0.5, 0, 0, 7, 2); this.addCol(x + sx * hs, z, 0.5, hs + 1, 0, 0, 7, 2); this.addCol(x - sx * hs, z + 8.6, 0.5, 6.2, 0, 0, 7, 2); this.addCol(x - sx * hs, z - 8.6, 0.5, 6.2, 0, 0, 7, 2);
      const gate = { x: x - sx * hs, z }; const out = { x: x - sx * (hs + 5), z };
      const bunks = []; for (let b = 0; b < 4; b++) { const [bx, bz] = L(-9, -7.5 + b * 5); this.place('tent', bx, bz, sx > 0 ? -Math.PI / 2 : Math.PI / 2); bunks.push({ x: bx - sx * 2.6, z: bz, px: bx, pz: bz }); }
      const [fx, fz] = L(1, 0); this.place('campfire', fx, fz, 0); this.fires.push({ x: fx, y: 0.35, z: fz, on: true, camp: true });
      const [stx, stz] = L(-2, -10.5); this.place('loot_military', stx, stz, 0, { noLoot: true }); this.place('pallet_stack', stx + 2.2, stz, 0); this.place('loot_locker', stx - 1.6, stz - 0.6, 0, { noLoot: true });
      const [wx, wz] = L(-2, 10.5); this.place('generator', wx, wz, 0); this.place('loot_toolbox', wx + 1.8, wz, Math.PI, { noLoot: true }); this.place('cable_spool', wx - 2, wz + 0.4, 0);
      const [hx, hz] = L(8, 9); this.place('hatch', hx, hz, 0, { noCol: true });
      const [rx, rz] = L(8, -9); this.place('radio_set', rx, rz, 0); this.place('sandbag_wall', rx, rz - sz * 1.4, 0);
      this.place('sandbag_wall', gate.x + sx * 2.4, gate.z + 3.4, Math.PI / 2); this.place('sandbag_wall', gate.x + sx * 2.4, gate.z - 3.4, Math.PI / 2);
      const [px, pz] = L(4, 0);
      this.hqs.push({ i, x, z, hs, sx, sz, gate, out, bunks, spawn: { x: px, z: pz, yaw: Math.atan2(-sx, 0) }, stash: { x: stx, z: stz + (stz > z ? -1.2 : 1.2) }, bench: { x: wx, z: wz + (wz > z ? -1.3 : 1.3) }, hatch: { x: hx, z: hz }, board: { x: rx - sx * 1.2, z: rz }, flag: { x: x - sx * (hs - 1.5), z: z + 3.6 } });
    });
  }
  hqAt(x, z, pad = 0) { for (const h of this.hqs || []) if (Math.abs(x - h.x) < h.hs + pad && Math.abs(z - h.z) < h.hs + pad) return h; return null; }
  addBloom(x, z, scale, lootable) {
    const m = ['bloom_a', 'bloom_b', 'bloom_c'][Math.floor(this.rng() * 3)];
    if (lootable) { this.pendingLoot.push({ kind: 'alien', x, z, y: 0, yaw: this.rng() * 6.28, model: 'bloom_b', scale: Math.max(1, scale) }); this.blooms.push({ x, z, s: scale }); return; }
    this.place(m, x, z, this.rng() * 6.28, { scale }); this.blooms.push({ x, z, s: scale });
  }

  dressStreets() {
    const rng = this.rng, def = this.def, W = this.roadW; const sub = def.biome === 'suburb', ind = def.biome === 'industrial' || def.biome === 'harbour';
    const cars = ['car_sedan', 'car_hatch', 'car_suv', 'car_pickup', 'van'];
    const along = (road, fn) => { const len = road.v ? road.hz * 2 : road.hx * 2; const start = road.v ? road.z - road.hz : road.x - road.hx; for (let d = 6; d < len - 6;) { d += fn(start + d, d) || 6; } };
    for (const road of this.roadRects) {
      const P = (t, off) => (road.v ? [road.x + off, t] : [t, road.z + off]);
      const yawAlong = road.v ? 0 : Math.PI / 2;
      const clear = (x, z, r) => !this.nearNode(x, z, W * 0.75) && this.rectFree(x, z, r, r, 0.4) && Math.hypot(x - this.playerSpawn.x, z - this.playerSpawn.z) > 7;
      // lamps + poles
      if (!this.wild) along(road, (t, d) => {
        const side = Math.round(d / 30) % 2 ? 1 : -1; const [x, z] = P(t, side * (W / 2 + 1.1)); if (this.regs && this.wildAt(x, z)) return 30;
        if (!this.nearNode(x, z, W * 0.7) && this.rectFree(x, z, 0.4, 0.4, 0.2)) {
          const bent = rng() < 0.3; this.place(bent ? 'street_lamp_bent' : 'street_lamp', x, z, yawAlong + (side > 0 ? -Math.PI / 2 : Math.PI / 2) + (road.v ? 0 : 0), {});
          this.claim(x, z, 0.4, 0.4, 'lamp');
          if (!bent && rng() < (def.env === 'night' ? 0.22 : 0.1)) this.lamps.push({ x: x - side * 1.6 * (road.v ? 1 : 0), y: 8.4, z: z - side * 1.6 * (road.v ? 0 : 1), on: true, street: true });
        }
        return 26 + rng() * 8;
      });
      if (sub || this.regs || def.biome === 'urban') along(road, (t) => { const [x, z] = P(t, -(W / 2 + 2.3)); if (clear(x, z, 0.5) && !(this.regs && this.wildAt(x, z))) { this.place(rng() < 0.7 ? 'power_pole' : (rng() < 0.5 ? 'hydrant' : 'mailbox'), x, z, yawAlong); this.claim(x, z, 0.5, 0.5, 'pole'); } return 34 + rng() * 22; });
      // vehicles
      along(road, (t) => {
        const r = rng(); const wildHere = this.regs ? this.wildAt(...P(t, 0)) : this.wild;
        if (r < 0.5) { // parked at kerb
          const side = rng() < 0.5 ? 1 : -1; const [x, z] = P(t, side * (W / 2 - 1.5));
          if (clear(x, z, 2.6)) { this.place(cars[Math.floor(rng() * cars.length)], x, z, yawAlong + (side > 0 ? 0 : Math.PI) + (rng() - 0.5) * 0.12, { tint: CAR_TINTS[Math.floor(rng() * CAR_TINTS.length)] }); this.claim(x, z, 2.4, 2.4, 'car');
            if (rng() < 0.16) this.pendingLoot.push({ kind: rng() < 0.6 ? 'crate' : 'body', x: x + (road.v ? side * 1.9 : 0), z: z + (road.v ? 0 : side * 1.9), y: 0, yaw: rng() * 6 }); }
        } else if (r < 0.72) { // abandoned in lane
          const [x, z] = P(t, (rng() - 0.5) * (W - 4));
          if (clear(x, z, 3)) { const wreck = rng() < 0.35; const big = !wreck && rng() < (ind ? 0.4 : 0.14);
            const m = wreck ? 'car_wreck' : big ? (rng() < 0.5 ? 'truck' : (rng() < 0.5 ? 'bus' : 'military_truck')) : cars[Math.floor(rng() * cars.length)];
            this.place(m, x, z, yawAlong + (rng() - 0.5) * 1.6, { tint: CAR_TINTS[Math.floor(rng() * CAR_TINTS.length)] }); this.claim(x, z, big ? 5 : 2.6, big ? 5 : 2.6, 'car');
            if (wreck && rng() < 0.3) this.fires.push({ x, y: 0.8, z, on: true });
            if (m === 'military_truck') this.pendingLoot.push({ kind: 'weapon', x: x + 2.4, z: z + 2.4, y: 0, yaw: rng() * 6 });
          }
        } else if (r < 0.84) { const [x, z] = P(t, (rng() - 0.5) * (W - 2)); if (clear(x, z, 2.5)) { this.place(['rubble_a', 'rubble_b', 'rubble_c', 'rubble_wall'][Math.floor(rng() * 4)], x, z, rng() * 6.28, { scale: 0.8 + rng() * 0.5 }); this.claim(x, z, 2, 2, 'rub'); } }
        else if (r < 0.9) { const [x, z] = P(t, (rng() - 0.5) * (W - 5)); if (clear(x, z, 2)) { this.place('footprint', x, z, yawAlong + (rng() - 0.5), { noCol: true }); const [x2, z2] = P(t + 9, (rng() - 0.5) * (W - 5)); this.place('footprint', x2, z2, yawAlong + (rng() - 0.5), { noCol: true }); } }
        else if (r < 0.95) { const [x, z] = P(t, 0); if (clear(x, z, 3)) { for (let k = -1; k <= 1; k++) { const [bx, bz] = P(t, k * 3.1); this.place(rng() < 0.6 ? 'jersey_barrier' : 'sandbag_wall', bx, bz, yawAlong + Math.PI / 2 + (rng() - 0.5) * 0.2); } this.claim(x, z, 4.5, 4.5, 'barrier'); if (rng() < 0.4) { const [ax, az] = P(t + 6, 1.5); if (clear(ax, az, 4)) { this.place('apc_wreck', ax, az, yawAlong + rng(), {}); this.claim(ax, az, 4, 4, 'apc'); this.pendingLoot.push({ kind: 'weapon', x: ax + 3, z: az + 2.6, y: 0, yaw: rng() * 6 }); } } } }
        return (9 + rng() * 13) * (wildHere ? 3.2 : 1);
      });
    }
    // street furniture near shops / stops
    for (const n of this.nodes) { if (!this.wildAt(n.x, n.z) && rng() < 0.3) { const x = n.x + W / 2 + 2.4, z = n.z - W / 2 - 9; if (this.rectFree(x, z, 1.5, 2.5, 0.3)) { this.place(rng() < 0.5 ? 'bus_stop' : 'phone_booth', x, z, -Math.PI / 2); this.claim(x, z, 1.5, 2.5, 'stop'); } }
      if (rng() < 0.45) { const x = n.x - W / 2 - 1.2, z = n.z + W / 2 + 1.2; if (this.rectFree(x, z, 0.4, 0.4, 0.2)) { this.place('traffic_light', x, z, rng() < 0.5 ? 0 : Math.PI / 2); this.claim(x, z, 0.4, 0.4, 'tl'); } } }
  }
  nearNode(x, z, r) { for (const n of this.nodes) if (Math.abs(n.x - x) < r && Math.abs(n.z - z) < r) return true; return false; }

  dressBlocks(mission) {
    const rng = this.rng, def = this.def; const ind = def.biome === 'industrial', harb = def.biome === 'harbour';
    const scatter = (blk, model, n, r, o = {}) => { for (let k = 0, t = 0; k < n && t < n * 6; t++) { const x = blk.x0 + r + rng() * (blk.x1 - blk.x0 - 2 * r), z = blk.z0 + r + rng() * (blk.z1 - blk.z0 - 2 * r); if (!(x > blk.x0 && z > blk.z0) || !this.rectFree(x, z, r, r, 0.5)) continue; this.place(typeof model === 'function' ? model() : model, x, z, o.yaw !== undefined ? o.yaw : (o.grid ? Math.floor(rng() * 4) * Math.PI / 2 : rng() * 6.28), { scale: o.scale ? o.scale() : 1, tint: o.tint ? o.tint() : undefined }); const lp = this.lastPlace; lp.c1 = this.cols.length; if (lp.bld) lp.keep = true; this.claim(x, z, r, r, 'p').pl = lp; k++; o.after && o.after(x, z); } };
    const pick = (a) => () => a[Math.floor(rng() * a.length)];
    let campDone = {}; const campAt = new Map(); if (this.regs && def.campList) { const inn = this.blocks.filter((b) => !b.edge), n = def.campList.length; for (let q = 0; q < n; q++) campAt.set(inn[Math.floor((q + 0.5) * inn.length / n)], 1); } // on the great map the camps are spread end to end
    const wantCamp = (mission && mission.steps.some((s) => s.camp)) ? mission.steps.find((s) => s.camp).camp : null;
    for (const blk of this.blocks) {
      const area = (blk.x1 - blk.x0) * (blk.z1 - blk.z0); const k = area / 1000; const bio = blk.b || def.biome, sub = bio === 'suburb', wild = bio === 'forest' || bio === 'mountain', bloom = this.regs ? this.regs[bio].bloom : def.bloom;
      // survivor camp
      const campFaction = (def.campList || def.rivals || [])[Object.keys(campDone).length];
      if (!blk.edge && campFaction && !campDone[campFaction] && (campAt.size ? campAt.has(blk) : rng() < 0.5) || (wantCamp && !campDone[wantCamp] && !blk.edge && rng() < 0.6)) {
        const f = wantCamp && !campDone[wantCamp] ? wantCamp : campFaction;
        for (let t = 0; t < 12; t++) { const x = blk.x0 + 7 + rng() * (blk.x1 - blk.x0 - 14), z = blk.z0 + 7 + rng() * (blk.z1 - blk.z0 - 14); if (!this.rectFree(x, z, 6.5, 6.5, 0.5)) continue;
          this.claim(x, z, 6.5, 6.5, 'camp'); this.place('campfire', x, z, 0); this.fires.push({ x, y: 0.35, z, on: true, camp: true });
          this.place('tent', x + 3.6, z + 1.5, -1.2); this.place('tent', x - 3.4, z + 2.4, 1.0); this.place('sleeping_bags', x - 0.6, z - 3.2, 0.3, { noCol: true }); this.place('barricade', x + 0.5, z + 5.6, 0); this.place('sandbag_wall', x - 5.4, z - 1, Math.PI / 2);
          this.camps[f] = { x, z }; campDone[f] = true;
          for (let c = 0; c < 3; c++) this.pendingLoot.push({ kind: 'crate', x: x + 4.4 - c * 1.3, z: z - 3.6, y: 0, yaw: 0, camp: f });
          this.pendingLoot.push({ kind: 'weapon', x: x - 4.2, z: z + 0.2, y: 0, yaw: Math.PI / 2, camp: f });
          break; }
      }
      if (bio === 'forest') {
        scatter(blk, pick(['pine_a', 'pine_a', 'pine_b', 'pine_b', 'pine_c', 'dead_tree_a']), Math.round(k * 8.5), 1.5, { scale: () => 0.8 + rng() * 0.6 });
        scatter(blk, pick(['boulder_a', 'boulder_a', 'boulder_b', 'boulder_c']), Math.round(k * 1.1), 2.2, { scale: () => 0.7 + rng() * 0.7 });
        scatter(blk, pick(['fallen_log', 'tree_stump', 'tree_stump', 'log_pile', 'bush_dead']), Math.round(k * 2.2), 2.4);
        for (let n = Math.round(k * 7), t = 0; t < n; t++) { const x = blk.x0 + rng() * (blk.x1 - blk.x0), z = blk.z0 + rng() * (blk.z1 - blk.z0); if (this.rectFree(x, z, 0.8, 0.8, 0.2)) this.place('shrub', x, z, rng() * 6.28, { scale: 0.7 + rng() * 0.9, noCol: true }); }
        scatter(blk, pick(['pallet_stack', 'oil_drum', 'tire_stack', 'cable_spool']), Math.round(k * 0.35), 1.4);
      } else if (bio === 'mountain') {
        scatter(blk, pick(['boulder_snow_a', 'boulder_snow_b', 'boulder_snow_b', 'boulder_snow_c']), Math.round(k * 3.2), 2.4, { scale: () => 0.7 + rng() * 0.9 });
        scatter(blk, pick(['rock_spire_snow', 'rock_spire_snow', 'rock_spire']), Math.round(k * 0.55), 3.4, { scale: () => 0.8 + rng() * 0.7 });
        scatter(blk, pick(['pine_snow_a', 'pine_snow_b', 'pine_snow_a', 'dead_tree_b']), Math.round(k * 2.6), 1.5, { scale: () => 0.75 + rng() * 0.5 });
        scatter(blk, pick(['oil_drums_group', 'pipe_stack', 'generator', 'pallet_stack', 'hesco', 'tree_stump', 'fallen_log']), Math.round(k * 0.9), 1.8);
      } else if (sub) { scatter(blk, pick(['dead_tree_a', 'dead_tree_b', 'dead_tree_a', 'tree_stump', 'bush_dead', 'bush_dead']), Math.round(k * 5), 1.3, { scale: () => 0.8 + rng() * 0.5 }); scatter(blk, pick(['trash_bins', 'bench', 'shopping_cart', 'tire_stack', 'pallet', 'barricade']), Math.round(k * 1.6), 1.2); scatter(blk, 'fence_wood', Math.round(k * 2.5), 2.1, { grid: true }); }
      else if (ind || harb) {
        if (def.containers || rng() < 0.4) scatter(blk, pick(['shipping_container', 'shipping_container', 'shipping_container_open']), Math.round(k * (def.containers ? 4.5 : 2)), 3.4, { grid: true, tint: () => CONTAINER_TINTS[Math.floor(rng() * CONTAINER_TINTS.length)], after: (x, z) => { if (rng() < 0.35) this.place('shipping_container', x, z, (Math.floor(rng() * 2)) * Math.PI / 2, { y: 2.6, noCol: true, tint: CONTAINER_TINTS[Math.floor(rng() * CONTAINER_TINTS.length)] }); } });
        scatter(blk, pick(['oil_drums_group', 'pallet_stack', 'cable_spool', 'pipe_stack', 'gas_cylinders', 'generator', 'dumpster', 'tire_stack', 'oil_drum', 'scaffold', 'hesco', 'concrete_wall', 'tank_trap']), Math.round(k * 4.5), 1.6, { grid: true });
        scatter(blk, 'fence_chainlink', Math.round(k * 2), 2.1, { grid: true });
        scatter(blk, pick(['truck', 'van', 'car_pickup', 'military_truck']), Math.round(k * 0.5), 4.6, { tint: () => CAR_TINTS[Math.floor(rng() * CAR_TINTS.length)] });
      } else { scatter(blk, pick(['dumpster', 'trash_bins', 'barricade', 'jersey_barrier', 'sandbag_wall', 'sandbag_corner', 'concrete_wall', 'bench', 'billboard', 'scaffold', 'portable_toilet', 'hesco']), Math.round(k * 4), 1.7, { grid: true }); scatter(blk, pick(['car_sedan', 'car_wreck', 'car_suv', 'van']), Math.round(k * 1.2), 2.8, { tint: () => CAR_TINTS[Math.floor(rng() * CAR_TINTS.length)] }); scatter(blk, pick(['dead_tree_a', 'dead_tree_b']), Math.round(k * 0.8), 1.3); }
      if (!wild) scatter(blk, pick(['rubble_a', 'rubble_b', 'rubble_c', 'rubble_wall']), Math.round(k * 2.2), 2.2, { scale: () => 0.7 + rng() * 0.7 });
      if (bloom > 0 && rng() < bloom) { const n = 2 + Math.floor(rng() * 5 * bloom); const cx = blk.x0 + rng() * (blk.x1 - blk.x0), cz = blk.z0 + rng() * (blk.z1 - blk.z0); for (let q = 0; q < n; q++) { const x = cx + (rng() - 0.5) * 14, z = cz + (rng() - 0.5) * 14; if (this.rectFree(x, z, 1, 1, 0.2) && Math.abs(x) < this.half - 4 && Math.abs(z) < this.half - 4 && z > this.waterZ + 3) { this.claim(x, z, 1, 1, 'bloom'); this.addBloom(x, z, 0.8 + rng() * 1.4, q === 0 || rng() < 0.25); } } }
      // open standing spots for AI
      for (let t = 0; t < 3; t++) { const x = blk.x0 + 2 + rng() * (blk.x1 - blk.x0 - 4), z = blk.z0 + 2 + rng() * (blk.z1 - blk.z0 - 4); if (this.rectFree(x, z, 1, 1, 0.6)) this.openSpots.push({ x, z }); }
      if (rng() < 0.3) scatter(blk, 'corpse_bag', 1, 2.2);
    }
    for (const n of this.nodes) this.openSpots.push({ x: n.x + 2, z: n.z - 2, road: true });
  }

  spawnLoot(mission) {
    const rr = this.rr, def = this.def; const list = this.pendingLoot;
    // extra street caches
    const extra = Math.round(10 * def.lootMul * (this.regs ? (this.S / 480) ** 2 : 1));
    for (let k = 0, t = 0; k < extra && t < 300; t++) { const s = this.openSpots[Math.floor(rr() * this.openSpots.length)]; if (!s || s.inside || s.crater) continue; const x = s.x + (rr() - 0.5) * 4, z = s.z + (rr() - 0.5) * 4; if (!this.rectFree(x, z, 0.7, 0.7, 0.2)) continue; this.claim(x, z, 0.7, 0.7, 'loot'); list.push({ kind: ['crate', 'crate', 'body', 'tool', 'weapon', 'locker', 'safe'][Math.floor(rr() * 7)], x, z, y: 0, yaw: rr() * 6.28 }); k++; }
    // wreck core
    for (const w of (this.sites.tripod_wreck || [])) list.push({ kind: 'core', x: w.x + 3.5, z: w.z + 4.5, y: 0, yaw: 0, site: 'tripod_wreck', keep: true });
    let id = 0;
    for (const L of list) {
      if (L.inside && !L.keep && rr() > 0.78) continue; // some spots empty per raid
      if (def.civil && !L.model) { if (!L.inside || L.kind === 'locker' || L.kind === 'safe') continue; if (L.kind === 'weapon' || L.kind === 'medical' || L.kind === 'crate') { L.kind = 'food'; L.model = 'kitchen_cupboard'; } } // (def.civil: a street nobody has fought over yet. No cases in the road, and what is in the houses is cupboards)
      const RG = this.regAt(L.x, L.z); const models = L.model ? [L.model] : (LOOT_MODELS[L.kind] || ['loot_crate']); const model = models[Math.floor(rr() * models.length)];
      const c = { id: id++, kind: L.kind, x: L.x, y: L.y || 0, z: L.z, yaw: L.yaw || 0, model, items: rollLoot(rr, L.kind, RG.lootMul), opened: false, site: L.site, camp: L.camp, inside: !!L.inside };
      if (rr() < 0.07 && L.kind !== 'core' && L.kind !== 'alien') c.items.push({ id: 'note', n: 1 });
      if (RG.siegeMat && (L.kind === 'crate' || L.kind === 'tool' || L.kind === 'locker' || L.kind === 'body') && rr() < 0.32) c.items.push({ id: RG.siegeMat, n: 1 + Math.floor(rr() * 3) }); // what this map's defence is built from
      this.loot.push(c); this.place(model, L.x, L.z, c.yaw, { y: c.y, scale: L.scale || 1, noLoot: true });
    }
    this.injectQuest(mission);
  }
  injectQuest(mission) {
    if (!mission) return; const rr = this.rr;
    for (const st of mission.steps) {
      if (st.type !== 'collect' || st.item === 'core') continue;
      let cands = this.loot.filter((c) => c.kind === st.kind && (!st.camp || c.camp === st.camp) && !c.quest);
      if (st.camp && cands.length < st.n) cands = cands.concat(this.loot.filter((c) => c.camp === st.camp && !cands.includes(c)));
      const ps = this.playerSpawn; cands = cands.filter((c) => Math.hypot(c.x - ps.x, c.z - ps.z) > 45 || st.camp);
      // spread: greedily pick far apart
      const chosen = [];
      for (let i = cands.length - 1; i > 0; i--) { const j = Math.floor(rr() * (i + 1)), t = cands[i]; cands[i] = cands[j]; cands[j] = t; }
      for (const c of cands) { if (chosen.length >= st.n) break; if (st.camp || chosen.every((o) => Math.hypot(o.x - c.x, o.z - c.z) > 35)) chosen.push(c); }
      for (const c of cands) { if (chosen.length >= st.n) break; if (!chosen.includes(c)) chosen.push(c); }
      // not enough containers of that kind: create street ones
      for (let tries = 0; chosen.length < st.n && tries < 4000; tries++) { const s = this.openSpots[Math.floor(rr() * this.openSpots.length)]; if (!s || (Math.hypot(s.x - ps.x, s.z - ps.z) < 50 && tries < 3000)) continue; const models = LOOT_MODELS[st.kind] || ['loot_crate']; const c = { id: this.loot.length, kind: st.kind, x: s.x + 1, y: 0, z: s.z + 1, yaw: rr() * 6, model: models[0], items: rollLoot(rr, st.kind, 1), opened: false }; this.loot.push(c); this.place(c.model, c.x, c.z, c.yaw, { noLoot: true }); chosen.push(c); }
      for (const c of chosen) { c.items.unshift({ id: st.item, n: 1 }); c.quest = st.item; }
    }
  }

  // ------------------------------------------------------------ meshes
  async buildMeshes(onProgress) {
    const names = new Map(); for (const p of this.places) names.set(p.dir + '/' + p.model, p);
    let done = 0; const total = names.size, someWhole = new Set(); for (const p of this.places) if (p.whole) someWhole.add(p.model); // (place(..., { whole: true }): one house that is still lived in, in a place where the rest are not)
    const dead = this.def.variant === 'after' ? { bloom_crystal: deadStuff('bloom_dead', 0xd9d4c6), emit_cyan: deadStuff('bloom_dead_tip', 0xb9b3a4) } : null; if (dead) this.disposables.push(dead.bloom_crystal, dead.emit_cyan); // what grew round the machines died with them: white, dry, and no light in it
    await Promise.all([...names.values()].map((p) => Assets.loadStatic(p.model, p.dir).then((mdl) => { storeyMesh(mdl); if (p.dir === 'env' && (this.def.whole || someWhole.has(p.model))) wholeMesh(mdl); done++; onProgress && onProgress(0.4 + 0.5 * done / total, this.bleak.line); })));
    // Static batching: everything in a sector that shares a material becomes one mesh. Most props stand alone in their
    // sector, so drawing them per model cost thousands of draw calls a frame; this is a few hundred.
    const groups = new Map(), lean = !!this.def.lean, whole = !!this.def.whole; const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), col = new THREE.Color(), v = new THREE.Vector3(), sc = new THREE.Vector3(), m4 = new THREE.Matrix4();
    for (const p of this.places) {
      const model = Assets.models[p.dir + '/' + p.model]; if (!model) continue; const SEC = this.def.sector || SECTOR, sx = Math.floor(p.x / SEC), sz = Math.floor(p.z / SEC); // (def.sector: a level that is one long street batches in bigger squares: fewer draws, coarser cull)
      const mh = model.bbox.max.y - model.bbox.min.y, big = mh > 1.2;
      for (const part of ((whole || p.whole) && model.whole) || model.parts) { // (def.whole, the nights before: a house is drawn glazed and unbroken, procmodels.js wholeMesh)
        const g = part.geometry, vc = g.attributes.position.count, air = part.matName === 'proc_fire' || part.matName === 'proc_smoke' /* (flames and smoke: no shadow, and seen as far as anything is) */, cast = (big || vc > 300) && !air && part.matName !== 'glass_whole' /* (a pane lets the moon and a searchlight in) */, mt = (dead && dead[part.matName]) || part.material, cls = air ? 2 : lean ? (mh > 3.4 && (model.bbox.max.x - model.bbox.min.x) * (model.bbox.max.z - model.bbox.min.z) > 40 ? 2 : big ? 1 : 0) : cast ? 2 : 0; // (lean: only buildings go all the way; trees, poles, cars and fences stop where the fog has four fifths of them) // how far it is drawn (cull): 2 to the fog wall, 1 most of the way, 0 a little over half
        const mk = mt.uuid + '|' + (cast ? 1 : 0) + cls, key = sx + '_' + sz + '|' + mk; let G = groups.get(key); if (!G) groups.set(key, G = { material: mt, cast, cls, mk, sx, sz, items: [], verts: 0, idx: 0 });
        G.items.push({ g, p, tint: part.matName === 'car_paint' || part.matName === 'fabric' ? (p.tint || 0x8a8a8a) : null }); G.verts += vc; G.idx += g.index ? g.index.count : vc;
      }
    }
    // def.lean (the campaign's variants of a town, which add a great deal to it): a material that has only a little in a
    // sector is not worth a draw of its own, so the crumbs of four sectors are drawn as one (and the crumbs of the buildings,
    // which are drawn to the fog wall anyway, as one for the whole town). Nothing is moved or dropped. cull() is tighter too.
    if (lean) for (const [key, G] of [...groups]) { if (G.idx > 3600) continue; const k2 = (G.idx <= 900 && G.cls === 2 ? 'A' : 'S' + Math.floor(G.sx / 2) + '_' + Math.floor(G.sz / 2)) + '|' + G.mk, T = groups.get(k2); groups.delete(key); if (!T) { groups.set(k2, G); continue; } for (const it of G.items) T.items.push(it); T.verts += G.verts; T.idx += G.idx; }
    this.sectorMeshes = []; this.shadowMeshes = [];
    // the sun sees only shapes: on a lean level everything that casts in a square is ONE position-only mesh for the shadow map, whatever it is made of (some three
    // hundred draws a pass become a dozen or two, and a batch that spans the town no longer drags all of itself in).
    const sh = lean ? new Map() : null;
    for (const G of groups.values()) { const own = sh && G.cast && !(G.material.alphaTest > 0) && !Array.isArray(G.material);
      const pos = new Float32Array(G.verts * 3), nor = new Int16Array(G.verts * 3), uv = new Float32Array(G.verts * 2), cl = new Uint16Array(G.verts * 3), idx = G.verts > 65535 ? new Uint32Array(G.idx) : new Uint16Array(G.idx);
      let vo = 0, io = 0;
      for (const it of G.items) {
        const g = it.g, p = it.p, A = g.attributes, n = A.position.count; q.setFromAxisAngle(up, p.yaw); v.set(p.x, p.y, p.z); sc.setScalar(p.scale); m4.compose(v, q, sc); const e = m4.elements, is = 1 / (p.scale || 1);
        let tr = 1, tg = 1, tb = 1; if (it.tint !== null) { col.setHex(it.tint); tr = col.r; tg = col.g; tb = col.b; }
        const P = A.position, N = A.normal, U = A.uv, C = A.color;
        for (let i = 0; i < n; i++) {
          const x = P.getX(i), y = P.getY(i), z = P.getZ(i), o = (vo + i) * 3;
          pos[o] = e[0] * x + e[4] * y + e[8] * z + e[12]; pos[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; pos[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
          if (N) { const nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i); nor[o] = Math.round((e[0] * nx + e[4] * ny + e[8] * nz) * is * 32767); nor[o + 1] = Math.round((e[1] * nx + e[5] * ny + e[9] * nz) * is * 32767); nor[o + 2] = Math.round((e[2] * nx + e[6] * ny + e[10] * nz) * is * 32767); } else nor[o + 1] = 32767;
          if (U) { uv[(vo + i) * 2] = U.getX(i); uv[(vo + i) * 2 + 1] = U.getY(i); }
          const cr = C ? C.getX(i) : 1, cg = C ? C.getY(i) : 1, cb = C ? C.getZ(i) : 1; cl[o] = Math.min(65535, Math.max(0, cr * tr * 65535)); cl[o + 1] = Math.min(65535, Math.max(0, cg * tg * 65535)); cl[o + 2] = Math.min(65535, Math.max(0, cb * tb * 65535));
        }
        const i0 = io; if (g.index) { const I = g.index.array; for (let i = 0; i < I.length; i++) idx[io++] = I[i] + vo; } else for (let i = 0; i < n; i++) idx[io++] = vo + i;
        if (p.bld) (G.segs || (G.segs = [])).push({ b: p.bld, vo, n });
        if (own && G.cls > 0) { /* (what is under knee height throws nothing worth its triangles; squares half the size, so the sun's box takes in less of the town round it) */ const k = Math.floor(p.x / SECTOR * 2) + '_' + Math.floor(p.z / SECTOR * 2) + (G.material.side === THREE.DoubleSide ? 'D' : 'F') + G.cls; let Q = sh.get(k); if (!Q) sh.set(k, Q = { cls: G.cls, side: G.material.side, nv: 0, ni: 0, L: [] }); Q.L.push({ pos, idx, vo, n, i0, i1: io, b: p.bld }); Q.nv += n; Q.ni += io - i0; }
        vo += n;
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.BufferAttribute(cl, 3, true)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
      geo.computeBoundingSphere(); geo.computeBoundingBox();
      const mesh = new THREE.Mesh(geo, G.material); mesh.castShadow = G.cast && !own; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.userData.big = G.cls === 2; mesh.userData.mid = G.cls === 1; mesh.userData.cast = mesh.castShadow; this.group.add(mesh); this.sectorMeshes.push(mesh); for (const sg of G.segs || []) sg.b.segs.push({ mesh, vo: sg.vo, n: sg.n });
    }
    if (sh) { const S = this.gfx.sun.shadow, SG = this.shadowGroup = new THREE.Group(), base = Object.getPrototypeOf(S).updateMatrices; SG.visible = false; this.group.add(SG); // hidden as each picture begins, so the renderer does not list them; shown as the light sets itself up for its map, which is after that: the picture never pays for them
      const scn = this.gfx.scene, show = S.updateMatrices = function (l) { SG.visible = true; base.call(this, l); }, hide = scn.onBeforeRender = () => { SG.visible = false; }; this.disposables.push({ dispose() { if (S.updateMatrices === show) delete S.updateMatrices; if (scn.onBeforeRender === hide) delete scn.onBeforeRender; } }); }
    if (sh) for (const Q of sh.values()) {
      const pos = new Float32Array(Q.nv * 3), idx = Q.nv > 65535 ? new Uint32Array(Q.ni) : new Uint16Array(Q.ni), geo = new THREE.BufferGeometry(); let vo = 0, io = 0;
      let M = this.shadowMat && this.shadowMat[Q.side]; if (!M) { M = (this.shadowMat || (this.shadowMat = {}))[Q.side] = new THREE.MeshBasicMaterial({ name: 'shadow_only', colorWrite: false, depthWrite: false, side: Q.side }); this.disposables.push(M); } const mesh = new THREE.Mesh(geo, M);
      for (const s of Q.L) { pos.set(s.pos.subarray(s.vo * 3, (s.vo + s.n) * 3), vo * 3); for (let i = s.i0; i < s.i1; i++) idx[io++] = s.idx[i] - s.vo + vo; if (s.b) s.b.segs.push({ mesh, vo, n: s.n }); /* (a house brought down takes its shadow with it: raze) */ vo += s.n; }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingSphere(); geo.computeBoundingBox();
      mesh.castShadow = true; mesh.receiveShadow = false; mesh.matrixAutoUpdate = false; mesh.userData.big = Q.cls === 2; this.shadowGroup.add(mesh); this.shadowMeshes.push(mesh); this.disposables.push(geo);
    }
  }

  // hide what the fog already hides: whole sectors past the fog wall, small props well before it
  cull(cam, dens) {
    const far = Math.min(900, 2.1 / Math.max(dens, 0.002)), lean = this.def.lean, near = far * (lean ? 0.42 : 0.55), midK = lean ? 0.6 : 0.8;
    if (lean) { // measured to the sector's box, not its sphere (a sphere round a 64 m square reaches 20 m further than anything in it), and what is out of the sun's shadow box is not offered to it
      const sc = this.gfx.sun && this.gfx.sun.shadow && this.gfx.sun.shadow.camera, sr = sc ? Math.hypot(sc.right, sc.top) + 12 : 90;
      for (const m of this.sectorMeshes || []) { const b = m.geometry.boundingBox, u = m.userData, d = Math.hypot(Math.max(b.min.x - cam.x, 0, cam.x - b.max.x), Math.max(b.min.y - cam.y, 0, cam.y - b.max.y), Math.max(b.min.z - cam.z, 0, cam.z - b.max.z)); m.visible = d < (u.big ? far : u.mid ? far * midK : near); if (u.cast) m.castShadow = d < sr; }
      for (const m of this.shadowMeshes || []) { const b = m.geometry.boundingBox; m.visible = Math.hypot(Math.max(b.min.x - cam.x, 0, cam.x - b.max.x), Math.max(b.min.z - cam.z, 0, cam.z - b.max.z)) < (m.userData.big ? Math.min(sr, far) : 34); /* (a car's or a bench's shadow is a few texels past that) */ } return; }
    for (const m of this.sectorMeshes || []) { const b = m.geometry.boundingSphere; const d = Math.hypot(b.center.x - cam.x, b.center.y - cam.y, b.center.z - cam.z) - b.radius; m.visible = d < (m.userData.big ? far : m.userData.mid ? far * midK : near); }
  }

  // ------------------------------------------------------------ perimeter
  // Height of the embankment that rings the map (0 inside the playable square).
  bermH(x, z) {
    const H = this.half, d = Math.max(Math.abs(x), Math.abs(z)) - H; if (d < 2.6) return 0;
    const n = Math.sin(x * 0.061 + 1.3) * Math.cos(z * 0.047 - 0.7) * 0.5 + Math.sin((x + z) * 0.13) * 0.3 + Math.sin(x * 0.31 - z * 0.27) * 0.2;
    let h; if (this.regs) { // the ridge rises to the east of the Reach, the pine hills to the west, and they run into one another north and south
      const m = THREE.MathUtils.smoothstep(x, -H * 0.5, H * 0.5); h = THREE.MathUtils.smoothstep(d, 2.6, 17) * (5.5 + 9.5 * m + n * (2.6 + 4.4 * m)) + THREE.MathUtils.smoothstep(d, 30, 85) * (11 + (35 + n * 22) * m);
    } else h = THREE.MathUtils.smoothstep(d, 2.6, 17) * ((this.def.biome === 'urban' ? 7.5 : this.def.biome === 'mountain' ? 15 : 5.5) + n * (this.def.biome === 'mountain' ? 7 : 2.6)) + THREE.MathUtils.smoothstep(d, 30, 85) * (this.def.biome === 'mountain' ? 46 + n * 22 : this.def.biome === 'forest' ? 11 : 5);
    if (this.def.water) h *= THREE.MathUtils.smoothstep(z, this.waterZ - 52, this.waterZ - 14); // runs out into the sea as a breakwater
    return Math.max(0, h);
  }
  // What closes the map: a cordon line at the edge of play, roadblocks where streets leave, an embankment behind it
  // and a backdrop that suits the district. Own random stream, so street and loot layouts are unchanged.
  buildPerimeter() {
    const def = this.def, H = this.half, b = def.biome, rng = mulberry32((def.seed * 31 + 977) | 0), W = this.roadW;
    const sub = b === 'suburb' || b === 'forest' || !!this.regs, urban = b === 'urban', harb = b === 'harbour', forest = b === 'forest', mount = b === 'mountain';
    const sides = [{ fx: 0, fz: 1, roads: this.xs }, { fx: 1, fz: 0, roads: this.zs }, { fx: -1, fz: 0, roads: this.zs }]; if (!def.water) sides.push({ fx: 0, fz: -1, roads: this.xs });
    const zMin = def.water ? this.waterZ - 16 : -H; // east and west sides stop at the quay
    for (const S of sides) {
      const ya = S.fz ? 0 : Math.PI / 2; // yaw that lays a model's local x along this side
      const at = (t, d) => (S.fz ? [t, S.fz * (H + d)] : [S.fx * (H + d), t]);
      const lo = S.fz ? -H : zMin, hi = H; const nearRoad = (t, pad) => S.roads.some((r) => Math.abs(r - t) < W / 2 + pad);
      // --- cordon line, right where the playable ground ends
      let run = 0, kind = 'fence_chainlink';
      for (let t = lo + 2; t < hi - 1; ) {
        if (nearRoad(t, 4.5)) { t += 2; run = 0; continue; }
        if (run <= 0) { const r = rng(); run = 4 + Math.floor(rng() * 7); kind = harb ? (r < 0.6 ? 'shipping_container' : r < 0.85 ? 'concrete_wall' : 'fence_chainlink') : urban ? (r < 0.5 ? 'concrete_wall' : r < 0.8 ? 'rubble_wall' : 'barricade') : sub ? (r < 0.6 ? 'fence_chainlink' : r < 0.85 ? 'concrete_wall' : 'hesco') : (r < 0.65 ? 'concrete_wall' : 'fence_chainlink'); }
        run--;
        if (kind === 'shipping_container') { const [x, z] = at(t + 3.05, 1.5); this.place(kind, x, z, ya + Math.PI / 2, {}); if (rng() < 0.55) this.place(rng() < 0.3 ? 'shipping_container_open' : kind, x, z, ya + Math.PI / 2 + (rng() - 0.5) * 0.06, { y: 2.59, noCol: true }); t += 6.2; }
        else if (kind === 'hesco') { const [x, z] = at(t + 1.3, 1.1); this.place(kind, x, z, ya, {}); if (rng() < 0.6) this.place(kind, x, z, ya, { y: 1.2, noCol: true }); t += 2.62; }
        else if (kind === 'rubble_wall' || kind === 'barricade') { const [x, z] = at(t + 2.1, 1.2); this.place(kind, x, z, ya + (rng() < 0.5 ? Math.PI : 0), {}); if (rng() < 0.5) { const [x2, z2] = at(t + 2.1, 3.4); this.place(rng() < 0.5 ? 'rubble_a' : 'rubble_c', x2, z2, rng() * 6.28, { noCol: true, scale: 1.4 }); } t += kind === 'barricade' ? 4.4 : 3.9; }
        else { const [x, z] = at(t + 2, 1.0); this.place(kind, x, z, ya, {}); t += 4; }
      }
      // --- roadblocks: every street that would leave the map is shut
      for (const r of S.roads) {
        if (r < lo + 4) continue; const half = W / 2 + 3.4;
        const ps = this.playerSpawn; const clearOfSpawn = (x, z) => !ps || Math.hypot(x - ps.x, z - ps.z) > 6;
        for (let u = -half + 1.5; u < half; u += 3.05) { const [x, z] = at(r + u, -3.2 + (rng() - 0.5) * 0.3); if (clearOfSpawn(x, z)) this.place('jersey_barrier', x, z, ya + (rng() - 0.5) * 0.12, {}); }
        for (let u = -half + 1; u < half; u += 2.6) if (rng() < 0.75) { const [x, z] = at(r + u, -6.4 - rng() * 1.2); if (clearOfSpawn(x, z) && !urban) this.place('tank_trap', x, z, rng() * 6.28, {}); }
        const block = urban ? (rng() < 0.6 ? 'bus' : 'truck') : sub ? (rng() < 0.5 ? 'military_truck' : 'apc_wreck') : (rng() < 0.6 ? 'shipping_container' : 'truck');
        const len = { bus: 12.3, truck: 8.3, military_truck: 8, apc_wreck: 8, shipping_container: 6.1 }[block]; const n = Math.max(1, Math.ceil((half * 2) / (len + 0.4)));
        for (let k = 0; k < n; k++) { const u = (k - (n - 1) / 2) * (len + 0.3); const [x, z] = at(r + u, 0.6 + (rng() - 0.5) * 0.8); this.place(k && rng() < 0.4 && !urban ? 'shipping_container' : block, x, z, ya + Math.PI / 2 + (rng() - 0.5) * 0.14 + (rng() < 0.5 ? Math.PI : 0), {}); }
        if (urban) for (let k = 0; k < 7; k++) { const [x, z] = at(r + (rng() - 0.5) * half * 2, -1.5 + rng() * 5); this.place(['rubble_a', 'rubble_b', 'rubble_c'][Math.floor(rng() * 3)], x, z, rng() * 6.28, { scale: 1.2 + rng() * 0.9, noCol: true }); }
        else { for (const sd of [-1, 1]) { const [x, z] = at(r + sd * (half + 1.6), -1.4); this.place('hesco', x, z, ya + Math.PI / 2, {}); this.place('hesco', x, z, ya + Math.PI / 2, { y: 1.2, noCol: true }); } const [x, z] = at(r + half - 0.6, -8.5); if (clearOfSpawn(x, z)) this.place('road_sign', x, z, ya + (S.fz > 0 || S.fx > 0 ? Math.PI : 0), {}); }
      }
      // --- backdrop on and behind the embankment (never reachable: no colliders)
      const put = (model, t, d, yaw, o = {}) => { const [x, z] = at(t, d); if (def.water && z < this.waterZ - 20) return; this.place(model, x, z, yaw, { y: Math.max(0, this.bermH(x, z) - (o.sink || 0.25)), noCol: true, scale: o.scale || 1 }); };
      if (this.regs) { // pines behind the west, crags behind the east; whatever the nearest ground is decides
        for (let t = lo - 60; t < hi + 60; t += 2.6 + rng() * 2.8) { const [qx, qz] = at(t, 0); const bb = this.biomeAt(qx, qz) === 'suburb' ? (qx < 0 ? 'forest' : 'mountain') : this.biomeAt(qx, qz);
          if (bb === 'forest') { put(['pine_a', 'pine_b', 'pine_b', 'pine_c'][Math.floor(rng() * 4)], t, 5 + rng() * 80, rng() * 6.28, { scale: 0.9 + rng() * 0.9 }); if (rng() < 0.3) put(rng() < 0.5 ? 'boulder_b' : 'shrub', t + rng() * 3, 4 + rng() * 30, rng() * 6.28, { scale: 1 + rng() }); }
          else { if (rng() < 0.3) put(rng() < 0.4 ? 'crag' : 'rock_spire_snow', t, 8 + rng() * 60, rng() * 6.28, { scale: 1 + rng() * 1.6, sink: 1.5 }); if (rng() < 0.3) put(rng() < 0.5 ? 'pine_snow_a' : 'pine_snow_b', t + rng() * 4, 4 + rng() * 26, rng() * 6.28, { scale: 0.8 + rng() * 0.6 }); if (rng() < 0.35) put('boulder_snow_b', t + rng() * 6, 3 + rng() * 14, rng() * 6.28, { scale: 1 + rng() * 1.4, sink: 0.6 }); } }
      } else if (forest) {
        for (let t = lo - 60; t < hi + 60; t += 2.2 + rng() * 2.4) { const d = 5 + rng() * 80; put(['pine_a', 'pine_b', 'pine_b', 'pine_c'][Math.floor(rng() * 4)], t, d, rng() * 6.28, { scale: 0.9 + rng() * 0.9 }); if (rng() < 0.3) put(rng() < 0.5 ? 'boulder_b' : 'shrub', t + rng() * 3, 4 + rng() * 30, rng() * 6.28, { scale: 1 + rng() }); }
      } else if (mount) {
        for (let t = lo - 60; t < hi + 60; t += 7 + rng() * 9) { put(rng() < 0.4 ? 'crag' : 'rock_spire_snow', t, 8 + rng() * 60, rng() * 6.28, { scale: 1 + rng() * 1.6, sink: 1.5 }); if (rng() < 0.7) put(rng() < 0.5 ? 'pine_snow_a' : 'pine_snow_b', t + 3 + rng() * 4, 4 + rng() * 26, rng() * 6.28, { scale: 0.8 + rng() * 0.6 }); put('boulder_snow_b', t + rng() * 6, 3 + rng() * 14, rng() * 6.28, { scale: 1 + rng() * 1.4, sink: 0.6 }); }
      } else if (sub) {
        for (let t = lo - 40; t < hi + 40; t += 3.4 + rng() * 3.2) { const d = 6 + rng() * rng() * 62; put(rng() < 0.5 ? 'dead_tree_a' : 'dead_tree_b', t, d, rng() * 6.28, { scale: 0.85 + rng() * 0.7 }); if (rng() < 0.45) put(rng() < 0.75 ? 'bush_dead' : 'tree_stump', t + rng() * 3, 4 + rng() * 22, rng() * 6.28, { scale: 1 + rng() * 0.8 }); }
        for (let t = lo + 20; t < hi - 10; t += 34 + rng() * 30) put('power_pole', t, 9, ya);
      } else if (urban) {
        for (let t = lo - 30; t < hi + 30; ) { const m = rng() < 0.4 ? 'office_ruin' : rng() < 0.5 ? 'apartment_a' : 'apartment_b'; put(m, t + 13, 26 + rng() * 9, ya + (S.fz > 0 || S.fx > 0 ? Math.PI : 0) + (rng() - 0.5) * 0.08, { sink: 5 }); t += 27 + rng() * 5; }
        for (let t = lo; t < hi; t += 7 + rng() * 9) put(['rubble_a', 'rubble_b', 'rubble_c', 'rubble_wall'][Math.floor(rng() * 4)], t, 4 + rng() * 12, rng() * 6.28, { scale: 1.5 + rng() * 1.6, sink: 0.5 });
      } else {
        for (let t = lo - 30; t < hi + 30; ) { const r = rng(); const m = r < 0.35 ? 'warehouse' : r < 0.6 ? 'factory' : r < 0.8 ? 'silo_tank' : harb && r < 0.92 ? 'crane' : 'water_tower'; put(m, t + 18, 30 + rng() * 12, ya + (S.fz > 0 || S.fx > 0 ? Math.PI : 0), { sink: 4.5 }); t += 40 + rng() * 22; }
        // a dead freight train stands on the embankment
        if (!harb || S.fz) { let t = lo + rng() * 40; const d = 11; while (t < hi - 16) { if (rng() < 0.82) put(rng() < 0.6 ? 'train_boxcar' : 'train_tanker', t + 7.1, d, ya + Math.PI / 2, { sink: 0.9 }); else t += 20 + rng() * 40; t += 14.6; } }
        for (let t = lo; t < hi; t += 9 + rng() * 14) put(rng() < 0.6 ? 'bush_dead' : 'dead_tree_b', t, 4 + rng() * 5, rng() * 6.28, { scale: 0.8 + rng() * 0.5 });
      }
    }
  }

  buildGround() {
    const H = this.half, def = this.def; const geos = { road: [], walk: [], mark: [] };
    const quad = (x, z, hx, hz, y) => { const g = new THREE.PlaneGeometry(hx * 2, hz * 2, Math.max(1, Math.round(hx / 8)), Math.max(1, Math.round(hz / 8))); g.rotateX(-Math.PI / 2); g.translate(x, y, z); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getZ(i)); return g; };
    const TINT = { suburb: [1, 1, 1], forest: [0.4, 0.46, 0.31], mountain: [1, 1, 1] }, TINTB = { suburb: [1, 1, 1], forest: [0.34, 0.39, 0.27], mountain: [0.83, 0.855, 0.88] }; // district ground, as a tint over the same dirt
    if (this.regs) { geos.roadF = []; geos.roadM = []; // tarmac and pavements in town; the same roads run on as dirt tracks through the pines and over the ridge
      for (const r of this.roadRects) { const a0 = r.v ? r.z - r.hz : r.x - r.hx, a1 = r.v ? r.z + r.hz : r.x + r.hx, n = Math.ceil((a1 - a0) / 24), L = (a1 - a0) / n;
        for (let i = 0; i < n; i++) { const m = a0 + (i + 0.5) * L, x = r.v ? r.x : m, z = r.v ? m : r.z, b = this.biomeAt(x, z), hx = r.v ? r.hx : L / 2, hz = r.v ? L / 2 : r.hz;
          if (b !== 'suburb') { geos[b === 'forest' ? 'roadF' : 'roadM'].push(quad(x, z, hx, hz, 0.026)); continue; }
          geos.road.push(quad(x, z, hx, hz, 0.03));
          if (r.v) { geos.walk.push(quad(x - hx - 1.4, z, 1.4, hz, 0.02), quad(x + hx + 1.4, z, 1.4, hz, 0.02)); for (let q = z - hz + 3; q < z + hz; q += 9) if (!this.nearNode(x, q, this.roadW * 0.8) && this.rng() < 0.8) geos.mark.push(quad(x, q, 0.07, 1.5, 0.045)); }
          else { geos.walk.push(quad(x, z - hz - 1.4, hx, 1.4, 0.02), quad(x, z + hz + 1.4, hx, 1.4, 0.02)); for (let q = x - hx + 3; q < x + hx; q += 9) if (!this.nearNode(q, z, this.roadW * 0.8) && this.rng() < 0.8) geos.mark.push(quad(q, z, 1.5, 0.07, 0.045)); } } }
    } else for (const r of this.roadRects) {
      geos.road.push(quad(r.x, r.z, r.hx, r.hz, 0.03));
      if (r.v) { geos.walk.push(quad(r.x - r.hx - 1.4, r.z, 1.4, r.hz, 0.02), quad(r.x + r.hx + 1.4, r.z, 1.4, r.hz, 0.02)); for (let z = r.z - r.hz + 3; z < r.z + r.hz; z += 9) if (!this.nearNode(r.x, z, this.roadW * 0.8) && this.rng() < 0.8) geos.mark.push(quad(r.x, z, 0.07, 1.5, 0.045)); }
      else { geos.walk.push(quad(r.x, r.z - r.hz - 1.4, r.hx, 1.4, 0.02), quad(r.x, r.z + r.hz + 1.4, r.hx, 1.4, 0.02)); for (let x = r.x - r.hx + 3; x < r.x + r.hx; x += 9) if (!this.nearNode(x, r.z, this.roadW * 0.8) && this.rng() < 0.8) geos.mark.push(quad(x, r.z, 1.5, 0.07, 0.045)); }
    }
    const add = (list, mat, off) => { if (!list.length) return; const g = mergeGeometries(list); const n = g.attributes.position.count; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); const m = mat.clone(); m.onBeforeCompile = mat.onBeforeCompile; m.customProgramCacheKey = mat.customProgramCacheKey; m.userData = mat.userData; m.polygonOffset = true; m.polygonOffsetFactor = off; m.polygonOffsetUnits = off; const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; this.group.add(mesh); this.disposables.push(g, m); list.forEach((x) => x.dispose()); };
    const tinted = (src, hex) => { const m = src.clone(); m.onBeforeCompile = src.onBeforeCompile; m.customProgramCacheKey = src.customProgramCacheKey; m.userData = src.userData; m.color.setHex(hex); this.disposables.push(m); return m; };
    const forest = def.biome === 'forest', mount = def.biome === 'mountain';
    if (this.wild) { add(geos.road, tinted(Mats.dirt, forest ? 0x5e5244 : 0x6f7276), -2); geos.mark.length = 0; } else { add(geos.road, Mats.asphalt, -2); add(geos.walk, Mats.concrete_dirty, -1); if (this.regs) { add(geos.roadF, tinted(Mats.dirt, 0x5e5244), -2); add(geos.roadM, tinted(Mats.dirt, 0x6f7276), -2); } }
    const markMat = new THREE.MeshStandardMaterial({ color: 0x9a988c, roughness: 0.8, vertexColors: true }); add(geos.mark, markMat, -4);
    const base = forest ? tinted(Mats.dirt, 0x5d6b48) : mount ? (() => { const m = tinted(Mats.dirt, 0xdfe5ea); m.map = null; m.roughness = 0.85; return m; })() : Mats[def.biome === 'suburb' ? 'dirt' : 'ground_wet'];
    const GS = this.regs ? Math.ceil((this.S + 560) / 12) : 1, GW = this.regs ? GS * 12 : 1400;
    let gg = new THREE.PlaneGeometry(GW, GW, GS, GS); gg.rotateX(-Math.PI / 2); const p = gg.attributes.position, uv = gg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getZ(i));
    const gc = new Float32Array(p.count * 3).fill(1); if (this.regs) for (let i = 0; i < p.count; i++) { const t = TINT[this.biomeAt(p.getX(i), p.getZ(i))]; gc[i * 3] = t[0]; gc[i * 3 + 1] = t[1]; gc[i * 3 + 2] = t[2]; }
    gg.setAttribute('color', new THREE.BufferAttribute(gc, 3));
    if (this.groundHole && !this.regs) { const q = this.groundHole, R = GW / 2, list = [[-R, R, -R, q.z0], [-R, R, q.z1, R], [-R, q.x0, q.z0, q.z1], [q.x1, R, q.z0, q.z1]].map(([a, b, c, d]) => { const g = new THREE.PlaneGeometry(b - a, d - c); g.rotateX(-Math.PI / 2); g.translate((a + b) / 2, 0, (c + d) / 2); const P = g.attributes.position; for (let i = 0; i < P.count; i++) g.attributes.uv.setXY(i, P.getX(i), P.getZ(i)); return g; }), mg = mergeGeometries(list); list.forEach((x) => x.dispose()); mg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(mg.attributes.position.count * 3).fill(1), 3)); gg.dispose(); gg = mg; } // (a level set cut below the plane: the ground is laid round the hole, and the set brings its own)
    const ground = new THREE.Mesh(gg, base); ground.receiveShadow = true; this.group.add(ground); this.disposables.push(gg);
    if (this.regs) { // snow over the ridge: a sheet laid just above the dirt wherever the ground is the mountain's
      const st = 7, x0 = -H * 0.6, nx = Math.ceil((GW / 2 - x0) / st), nz = Math.ceil(GW / st), sg = new THREE.PlaneGeometry(nx * st, nz * st, nx, nz); sg.rotateX(-Math.PI / 2); sg.translate(x0 + nx * st / 2, 0.012, 0);
      const sp = sg.attributes.position, su = sg.attributes.uv, I = sg.index.array, keep = []; for (let i = 0; i < sp.count; i++) su.setXY(i, sp.getX(i), sp.getZ(i));
      for (let i = 0; i < I.length; i += 3) { const cx = (sp.getX(I[i]) + sp.getX(I[i + 1]) + sp.getX(I[i + 2])) / 3, cz = (sp.getZ(I[i]) + sp.getZ(I[i + 1]) + sp.getZ(I[i + 2])) / 3; if (this.biomeAt(cx, cz) === 'mountain') keep.push(I[i], I[i + 1], I[i + 2]); }
      sg.setIndex(keep); sg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(sp.count * 3).fill(1), 3)); const sm = tinted(Mats.dirt, 0xdfe5ea); sm.map = null; sm.roughness = 0.85; sm.polygonOffset = true; sm.polygonOffsetFactor = -1; sm.polygonOffsetUnits = -1;
      const snow = new THREE.Mesh(sg, sm); snow.receiveShadow = true; this.group.add(snow); this.disposables.push(sg);
    }
    { // embankment ring: a grid frame around the playable square, raised by bermH
      const step = 5, R = H + 90, n = Math.ceil(R * 2 / step), pos = [], uvs = [], cols = [], idx = [], id = new Map();
      const vert = (i, j) => { const k = i * 4096 + j; let v = id.get(k); if (v === undefined) { const x = -R + i * step, z = -R + j * step, h = this.bermH(x, z); v = pos.length / 3; pos.push(x, h, z); uvs.push(x, z); const c = 0.62 + 0.3 * Math.sin(x * 0.4 + z * 0.23) * Math.sin(z * 0.31) + Math.min(0.25, h * 0.02); const tt = this.regs ? TINTB[this.biomeAt(x, z) === 'suburb' ? (x < 0 ? 'forest' : 'mountain') : this.biomeAt(x, z)] : TINT.suburb; cols.push(c * tt[0], c * tt[1], c * tt[2]); id.set(k, v); } return v; };
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = -R + (i + 0.5) * step, z = -R + (j + 0.5) * step; if (Math.max(Math.abs(x), Math.abs(z)) < H - step) continue; if (def.water && z < this.waterZ - 60) continue; const a = vert(i, j), b2 = vert(i + 1, j), c = vert(i + 1, j + 1), d = vert(i, j + 1); idx.push(a, d, b2, b2, d, c); }
      const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); bg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); bg.setIndex(idx); bg.computeVertexNormals();
      const src = Mats[def.biome === 'urban' ? 'concrete_dirty' : 'dirt']; const bm = src.clone(); bm.onBeforeCompile = src.onBeforeCompile; bm.customProgramCacheKey = src.customProgramCacheKey; bm.userData = src.userData; if (forest) bm.color.setHex(0x566344); if (mount || this.regs) { if (mount) bm.color.setHex(0xd3dae0); bm.map = null; } bm.polygonOffset = true; bm.polygonOffsetFactor = -1; bm.polygonOffsetUnits = -1;
      const berm = new THREE.Mesh(bg, bm); berm.receiveShadow = true; berm.castShadow = true; this.group.add(berm); this.disposables.push(bg, bm);
    }
    if (def.water) {
      const wg = new THREE.PlaneGeometry(1400, 500, 1, 1); wg.rotateX(-Math.PI / 2); wg.translate(0, 0.06, this.waterZ - 250 - 20);
      const t = Mats.ground_wet.normalMap.clone(); t.repeat.set(60, 22); t.needsUpdate = true; this.waterTex = t;
      const wm = new THREE.MeshStandardMaterial({ color: 0x0c1518, roughness: 0.08, metalness: 0.85, normalMap: t, normalScale: new THREE.Vector2(0.6, 0.6) });
      const water = new THREE.Mesh(wg, wm); this.group.add(water); this.disposables.push(wg, wm, t);
      const qg = new THREE.BoxGeometry(1400, 1.2, 1.2); qg.translate(0, 0.1, this.waterZ - 20); const quay = new THREE.Mesh(qg, Mats.concrete_dirty); quay.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(qg.attributes.position.count * 3).fill(1), 3)); this.group.add(quay); this.disposables.push(qg);
    }
    if (this.crater) {
      const c = this.crater; const cg = new THREE.CircleGeometry(c.r, 48, 0, Math.PI * 2); cg.rotateX(-Math.PI / 2); cg.translate(c.x, 0.06, c.z);
      const pp = cg.attributes.position, u2 = cg.attributes.uv, colr = new Float32Array(pp.count * 3); for (let i = 0; i < pp.count; i++) { u2.setXY(i, pp.getX(i), pp.getZ(i)); const d = Math.hypot(pp.getX(i) - c.x, pp.getZ(i) - c.z) / c.r; const k = 0.25 + 0.75 * d; colr[i * 3] = colr[i * 3 + 1] = colr[i * 3 + 2] = k; }
      cg.setAttribute('color', new THREE.BufferAttribute(colr, 3)); const m = Mats.dirt.clone(); m.onBeforeCompile = Mats.dirt.onBeforeCompile; m.customProgramCacheKey = Mats.dirt.customProgramCacheKey; m.userData = Mats.dirt.userData; m.color.setHex(0x3a3a3c); m.polygonOffset = true; m.polygonOffsetFactor = -6; m.polygonOffsetUnits = -6;
      const mesh = new THREE.Mesh(cg, m); mesh.receiveShadow = true; this.group.add(mesh); this.disposables.push(cg, m);
    }
  }

  // ------------------------------------------------------------ collision
  _cands(x, z, r) {
    const out = this._tmp || (this._tmp = []); out.length = 0; const st = ++this.stamp;
    const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL), z0 = Math.floor((z - r) / CELL), z1 = Math.floor((z + r) / CELL);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const a = this.hash.get(i * 4096 + j); if (a) for (const c of a) if (c.st !== st) { c.st = st; out.push(c); } }
    return out;
  }
  // push a circle out of colliders; returns true if touched
  collide(pos, r, y0 = 0, h = 1.7, climb = false) {
    let hit = false;
    for (let it = 0; it < 2; it++) {
      const cs = this._cands(pos.x, pos.z, r + 0.1);
      for (const c of cs) {
        if (c.dead || c.y1 < y0 + 0.42 || c.y0 > y0 + h || (climb && c.pass)) continue;
        const dx = pos.x - c.x, dz = pos.z - c.z; const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c;
        const qx = Math.max(-c.hx, Math.min(c.hx, lx)), qz = Math.max(-c.hz, Math.min(c.hz, lz));
        let ex = lx - qx, ez = lz - qz; const d2 = ex * ex + ez * ez;
        if (d2 >= r * r) continue;
        let px, pz;
        if (d2 > 1e-8) { const d = Math.sqrt(d2); const k = (r - d) / d; px = ex * k; pz = ez * k; }
        else { const ox = c.hx - Math.abs(lx), oz = c.hz - Math.abs(lz); if (ox < oz) { px = (lx > 0 ? 1 : -1) * (ox + r); pz = 0; } else { px = 0; pz = (lz > 0 ? 1 : -1) * (oz + r); } }
        pos.x += px * c.c + pz * c.s; pos.z += -px * c.s + pz * c.c; hit = true;
      }
    }
    return hit;
  }
  // Height of the floor under a body standing at height y: the ground, or the highest storey surface it could step up
  // onto. Buildings with an upper storey list their slabs (with stairwell holes) and stair ramps in model space.
  floorAt(x, z, y = 0) {
    let best = this.gY ? this.gY(x, z) : 0; // (a story level may have ground below the plane: a ditch, a tideline, a cellar)
    for (const B of this.storeys) {
      if (B.razed) continue; const dx = x - B.x, dz = z - B.z; if (dx * dx + dz * dz > B.r * B.r) continue; const lx = (dx * B.c - dz * B.s) / B.sc, lz = (dx * B.s + dz * B.c) / B.sc;
      for (const f of B.floors) {
        const q = f.r; if (lx < q[0] || lx > q[1] || lz < q[2] || lz > q[3]) continue; let h = f.y;
        if (f.ya !== undefined) h = f.ya + (f.yb - f.ya) * (lz - q[2]) / (q[3] - q[2]); else if (f.holes && f.holes.some((o) => lx > o[0] && lx < o[1] && lz > o[2] && lz < o[3])) continue;
        h = B.y + h * B.sc; if (h <= y + 0.6 && h > best) best = h;
      }
    }
    return best;
  }
  // The storey building whose upper floor (or the top half of whose stairs) a body at this height is on, else null.
  storeyAt(x, z, y) {
    if (!(y > 1.2) || !this.storeys.length) return null;
    for (const B of this.storeys) {
      if (B.razed || !B.nav) continue; const dx = x - B.x, dz = z - B.z; if (dx * dx + dz * dz > B.r * B.r) continue; const yy = (y - B.y) / B.sc; if (yy < B.nav.top * 0.5 || yy > B.nav.top + 2.6) continue;
      if (Math.abs(dx * B.c - dz * B.s) < B.hx * B.sc && Math.abs(dx * B.s + dz * B.c) < B.hz * B.sc) return B;
    }
    return null;
  }
  // The way between the storeys of such a building, in world space (worked out the first time somebody needs it; no
  // random numbers): foot = a free walk-grid cell in front of the first tread, base = the bottom of the ramp,
  // top = the landing, y = the height of the upper floor, rooms = places to stand upstairs.
  stairsOf(B) {
    if (B.stairs) return B.stairs; const n = B.nav, w = (q) => [B.x + (q[0] * B.c + q[1] * B.s) * B.sc, B.z + (-q[0] * B.s + q[1] * B.c) * B.sc];
    let foot = null; for (const q of n.foot) { const p = w(q); if (this.navFree(p[0], p[1])) { foot = p; break; } } if (!foot) { const p = w(n.foot[0]); foot = this.nearestFree(p[0], p[1]) || p; }
    return (B.stairs = { foot, base: w(n.base), top: w(n.chain[0]), y: B.y + n.top * B.sc, rooms: n.rooms.map(w) });
  }
  // Move a body that can climb stairs: collide at the height it stands at (stairs and floor slabs do not push it), then
  // settle it onto the floor under it. Returns true if it touched something.
  walk(pos, r, h = 1.75, dt = 0.016) {
    if (!this.storeys.length && !this.gY) return this.collide(pos, r, 0, h);
    const hit = this.collide(pos, r, pos.y, h, true), f = this.floorAt(pos.x, pos.z, pos.y);
    if (f > pos.y) pos.y = Math.min(f, pos.y + 9 * dt); else if (f < pos.y) pos.y = Math.max(f, pos.y - 12 * dt);
    return hit;
  }
  blocked(x, z, r = 0.4) { const cs = this._cands(x, z, r); for (const c of cs) { if (c.dead || c.y1 < 0.45 || c.y0 > 1.6) continue; const dx = x - c.x, dz = z - c.z; const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c; if (Math.abs(lx) < c.hx + r && Math.abs(lz) < c.hz + r) return true; } return false; }
  // Ray vs colliders. Returns t (or maxT if clear). out: {nx,ny,nz,col}
  raycast(ox, oy, oz, dx, dy, dz, maxT, out) {
    let best = maxT, bc = null, bn = 0;
    const st = ++this.stamp;
    // grid walk
    let cx = Math.floor(ox / CELL), cz = Math.floor(oz / CELL);
    const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const tdx = dx !== 0 ? Math.abs(CELL / dx) : Infinity, tdz = dz !== 0 ? Math.abs(CELL / dz) : Infinity;
    let tmx = dx !== 0 ? ((dx > 0 ? (cx + 1) * CELL - ox : ox - cx * CELL) / Math.abs(dx)) : Infinity;
    let tmz = dz !== 0 ? ((dz > 0 ? (cz + 1) * CELL - oz : oz - cz * CELL) / Math.abs(dz)) : Infinity;
    let tcur = 0;
    for (let guard = 0; guard < 200; guard++) {
      const a = this.hash.get(cx * 4096 + cz);
      if (a) for (const c of a) {
        if (c.st === st || c.dead) continue; c.st = st;
        const rx = ox - c.x, rz = oz - c.z; const lox = rx * c.c - rz * c.s, loz = rx * c.s + rz * c.c; const ldx = dx * c.c - dz * c.s, ldz = dx * c.s + dz * c.c;
        let t0 = 0, t1 = best, ax = -1;
        // x slab
        if (Math.abs(ldx) < 1e-9) { if (Math.abs(lox) > c.hx) continue; } else { let a0 = (-c.hx - lox) / ldx, a1 = (c.hx - lox) / ldx; if (a0 > a1) { const q = a0; a0 = a1; a1 = q; } if (a0 > t0) { t0 = a0; ax = 0; } if (a1 < t1) t1 = a1; if (t0 > t1) continue; }
        if (Math.abs(ldz) < 1e-9) { if (Math.abs(loz) > c.hz) continue; } else { let a0 = (-c.hz - loz) / ldz, a1 = (c.hz - loz) / ldz; if (a0 > a1) { const q = a0; a0 = a1; a1 = q; } if (a0 > t0) { t0 = a0; ax = 2; } if (a1 < t1) t1 = a1; if (t0 > t1) continue; }
        if (Math.abs(dy) < 1e-9) { if (oy < c.y0 || oy > c.y1) continue; } else { let a0 = (c.y0 - oy) / dy, a1 = (c.y1 - oy) / dy; if (a0 > a1) { const q = a0; a0 = a1; a1 = q; } if (a0 > t0) { t0 = a0; ax = 1; } if (a1 < t1) t1 = a1; if (t0 > t1) continue; }
        if (t0 < best && t0 >= 0) { best = t0; bc = c; bn = ax; }
      }
      if (tmx < tmz) { tcur = tmx; tmx += tdx; cx += sx; } else { tcur = tmz; tmz += tdz; cz += sz; }
      if (tcur > best) break;
    }
    if (out) { out.col = bc; out.nx = 0; out.ny = 0; out.nz = 0;
      if (bc) { if (bn === 1) out.ny = dy > 0 ? -1 : 1; else { const ldx = dx * bc.c - dz * bc.s, ldz = dx * bc.s + dz * bc.c; const lx = bn === 0 ? (ldx > 0 ? -1 : 1) : 0, lz = bn === 2 ? (ldz > 0 ? -1 : 1) : 0; out.nx = lx * bc.c + lz * bc.s; out.nz = -lx * bc.s + lz * bc.c; } } }
    return best;
  }
  los(ax, ay, az, bx, by, bz) { const dx = bx - ax, dy = by - ay, dz = bz - az; const d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d < 0.01) return true; return this.raycast(ax, ay, az, dx / d, dy / d, dz / d, d - 0.05) >= d - 0.06; }
  isIndoor(x, z) { for (const b of this.indoor) { const dx = x - b.x, dz = z - b.z; const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c; if (Math.abs(lx) < b.hx && Math.abs(lz) < b.hz) return b; } return null; }

  // ------------------------------------------------------------ navigation
  buildNav() {
    const N = this.N = Math.ceil(this.S) + 8; const off = this.navOff = N / 2; const g = this.nav = new Uint8Array(N * N);
    for (const c of this.cols) {
      if (c.y1 < 0.5 || c.y0 > 1.5 || c.flag === 2) continue; const rx = thinR(c.hx, c.hz), rz = thinR(c.hz, c.hx);
      const ex = Math.abs(c.hx * c.c) + Math.abs(c.hz * c.s) + 0.56, ez = Math.abs(c.hx * c.s) + Math.abs(c.hz * c.c) + 0.56;
      for (let i = Math.floor(c.x - ex + off); i <= Math.floor(c.x + ex + off); i++) for (let j = Math.floor(c.z - ez + off); j <= Math.floor(c.z + ez + off); j++) {
        if (i < 0 || j < 0 || i >= N || j >= N) continue; const px = i + 0.5 - off - c.x, pz = j + 0.5 - off - c.z; const lx = px * c.c - pz * c.s, lz = px * c.s + pz * c.c; if (Math.abs(lx) < c.hx + rx && Math.abs(lz) < c.hz + rz) g[i + j * N] = 1; }
    }
    for (const r of this.navShut || []) for (let i = Math.floor(r.x0 + off); i <= Math.floor(r.x1 + off); i++) for (let j = Math.floor(r.z0 + off); j <= Math.floor(r.z1 + off); j++) { const x = i + 0.5 - off, z = j + 0.5 - off; if (i >= 0 && j >= 0 && i < N && j < N && x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) g[i + j * N] = 1; } // (navShut: rectangles a level shuts to the walk grid by hand, a hole in a floor)
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = i + 0.5 - off, z = j + 0.5 - off; if (Math.abs(x) > this.half || Math.abs(z) > this.half || z < this.waterZ - 19) g[i + j * N] = 1; }
    this.gScore = new Float32Array(N * N); this.came = new Int32Array(N * N); this.closed = new Uint16Array(N * N); this.navStamp = 0;
  }
  navFree(x, z) { const i = Math.floor(x + this.navOff), j = Math.floor(z + this.navOff); return i >= 0 && j >= 0 && i < this.N && j < this.N && !this.nav[i + j * this.N]; }
  nearestFree(x, z) { if (this.navFree(x, z)) return [x, z]; for (let r = 1; r < 12; r++) for (let a = 0; a < 8 + r * 4; a++) { const an = a / (8 + r * 4) * 6.283; const px = x + Math.cos(an) * r, pz = z + Math.sin(an) * r; if (this.navFree(px, pz)) return [px, pz]; } return null; }
  navLine(ax, az, bx, bz) { const d = Math.hypot(bx - ax, bz - az); const n = Math.ceil(d / 0.45); for (let i = 1; i < n; i++) { const t = i / n; if (!this.navFree(ax + (bx - ax) * t, az + (bz - az) * t)) return false; } return true; }
  findPath(ax, az, bx, bz, maxIter = 9000) {
    const s = this.nearestFree(ax, az), e = this.nearestFree(bx, bz); if (!s || !e) return null;
    if (this.navLine(s[0], s[1], e[0], e[1])) return [{ x: e[0], z: e[1] }];
    const N = this.N, off = this.navOff, g = this.nav; const si = Math.floor(s[0] + off) + Math.floor(s[1] + off) * N, ei = Math.floor(e[0] + off) + Math.floor(e[1] + off) * N;
    if (++this.navStamp > 65000) { this.closed.fill(0); this.navStamp = 1; } const st = this.navStamp; const gS = this.gScore, came = this.came, closed = this.closed;
    const heap = [], hf = []; const ex = ei % N, ez = (ei / N) | 0;
    const push = (i, f) => { let k = heap.length; heap.push(i); hf.push(f); while (k > 0) { const p = (k - 1) >> 1; if (hf[p] <= f) break; heap[k] = heap[p]; hf[k] = hf[p]; k = p; } heap[k] = i; hf[k] = f; };
    const pop = () => { const top = heap[0]; const li = heap.pop(), lf = hf.pop(); const n = heap.length; if (n) { let k = 0; for (;;) { let c = k * 2 + 1; if (c >= n) break; if (c + 1 < n && hf[c + 1] < hf[c]) c++; if (hf[c] >= lf) break; heap[k] = heap[c]; hf[k] = hf[c]; k = c; } heap[k] = li; hf[k] = lf; } return top; };
    gS[si] = 0; came[si] = -1; closed[si] = st; push(si, 0);
    const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1];
    let found = false;
    for (let iter = 0; iter < maxIter && heap.length; iter++) {
      const cur = pop(); if (cur === ei) { found = true; break; }
      const cx = cur % N, cz = (cur / N) | 0, cg = gS[cur];
      for (let d = 0; d < 8; d++) { const nx = cx + DX[d], nz = cz + DZ[d]; if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue; const ni = nx + nz * N; if (g[ni]) continue; if (d > 3 && (g[cx + DX[d] + cz * N] || g[cx + (cz + DZ[d]) * N])) continue;
        const ng = cg + (d > 3 ? 1.414 : 1); if (closed[ni] === st && gS[ni] <= ng + 1e-3) continue; /* (gS is single precision: a sum it had rounded up counted as a better way every time it was met, and a long way round never ended) */ closed[ni] = st; gS[ni] = ng; came[ni] = cur; const hx = Math.abs(nx - ex), hz = Math.abs(nz - ez); push(ni, ng + 1.2 * ((hx + hz) + (1.414 - 2) * Math.min(hx, hz))); }
    }
    if (!found) return null;
    const raw = []; for (let i = ei; i !== -1; i = came[i]) raw.push({ x: (i % N) + 0.5 - off, z: ((i / N) | 0) + 0.5 - off }); raw.reverse();
    // string pulling
    const out = []; let a = 0; while (a < raw.length - 1) { let b = raw.length - 1; while (b > a + 1 && !this.navLine(raw[a].x, raw[a].z, raw[b].x, raw[b].z)) b = a + Math.max(1, ((b - a) / 2) | 0); out.push(raw[b]); a = b; }
    return out;
  }
  randomSpot(rr, pred) { for (let t = 0; t < 60; t++) { const s = this.openSpots[Math.floor(rr() * this.openSpots.length)]; if (s && !s.inside && !s.crater && this.navFree(s.x, s.z) && (!pred || pred(s))) return s; }
    const O = this.openSpots, n = O.length, i0 = Math.floor(rr() * n); let any = null; for (let q = 0; q < n; q++) { const s = O[(i0 + q) % n]; if (!s || s.inside || s.crater || !this.navFree(s.x, s.z)) continue; if (!pred || pred(s)) return s; any = any || s; } return any || O[0]; } // never the same house for everyone
  nearestNode(x, z) { let b = null, bd = 1e9; for (const n of this.nodes) { const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; b = n; } } return b; }

  update(dt, raid) { if (this.camp) this.camp.update(dt, raid); if (this.waterTex) { this.waterTex.offset.x += dt * 0.012; this.waterTex.offset.y += dt * 0.007; } if (this.falling.length) this._fall(dt); if (raid && this.bleak) this.bleak.update(dt, raid); }
  // ---- red weed and black powder, for whoever needs to ask (tripod units, AI, the HUD). All deterministic from the seed and the raid clock.
  weedAt(x, z) { return this.bleak ? this.bleak.weedAt(x, z) : 0; } // 0..1: how far up the weed has come here
  weedDeadAt(x, z) { return !!this.bleak && this.bleak.weedDeadAt(x, z); } // true once it has died back white (it no longer hides anyone, and it is loud)
  seedWeed(x, z, r = 4, age = 0) { if (this.bleak) this.bleak.seedWeed(x, z, r, age); } // plant a patch that comes up over the next minute (local: send your own event to guests)
  ashAt(x, z) { return this.bleak ? this.bleak.ashAt(x, z) : 0; } // 0..1: black powder lying here
  addAsh(x, z, r = 5) { if (this.bleak) this.bleak.addAsh(x, z, r); } // black smoke settled here (local, as above)

  // ------------------------------------------------------------ buildings a machine can bring down
  // (only the enterable ones: `buildings` lists them, each with its colliders and its slices of the merged sector meshes)
  buildingOf(x, z) { const b = this.isIndoor(x, z); return b && b.b && !b.b.razed ? b.b : null; }
  // The building becomes a low field of rubble: nothing of it blocks movement, sight or shots any more, and nobody is indoors there.
  raze(B, instant) {
    if (!B || B.razed) return false; B.razed = true; for (const c of B.cols) c.dead = true; const k = this.indoor.findIndex((e) => e.b === B); if (k >= 0) this.indoor.splice(k, 1);
    if (this.nav) { const off = this.navOff, N = this.N, ex = Math.abs(B.hx * B.c) + Math.abs(B.hz * B.s) + 3.5, ez = Math.abs(B.hx * B.s) + Math.abs(B.hz * B.c) + 3.5; // open the ground again for whoever plans a path
      for (let i = Math.floor(B.x - ex + off); i <= Math.floor(B.x + ex + off); i++) for (let j = Math.floor(B.z - ez + off); j <= Math.floor(B.z + ez + off); j++) { if (i < 0 || j < 0 || i >= N || j >= N) continue; const px = i + 0.5 - off, pz = j + 0.5 - off; if (Math.abs(px) > this.half || Math.abs(pz) > this.half) continue; this.nav[i + j * N] = 0; }
      for (const c of this.cols) { if (c.dead || c.y1 < 0.5 || c.y0 > 1.5 || c.flag === 2 || Math.abs(c.x - B.x) > ex + c.hx + c.hz + 1 || Math.abs(c.z - B.z) > ez + c.hx + c.hz + 1) continue; const rx = thinR(c.hx, c.hz), rz = thinR(c.hz, c.hx), cx = Math.abs(c.hx * c.c) + Math.abs(c.hz * c.s) + 0.56, cz = Math.abs(c.hx * c.s) + Math.abs(c.hz * c.c) + 0.56;
        for (let i = Math.floor(c.x - cx + off); i <= Math.floor(c.x + cx + off); i++) for (let j = Math.floor(c.z - cz + off); j <= Math.floor(c.z + cz + off); j++) { if (i < 0 || j < 0 || i >= N || j >= N) continue; const px = i + 0.5 - off - c.x, pz = j + 0.5 - off - c.z; const lx = px * c.c - pz * c.s, lz = px * c.s + pz * c.c; if (Math.abs(lx) < c.hx + rx && Math.abs(lz) < c.hz + rz) this.nav[i + j * N] = 1; } } }
    for (const f of [...this.fires, ...this.lamps]) { const dx = f.x - B.x, dz = f.z - B.z; if (Math.abs(dx * B.c - dz * B.s) < B.hx && Math.abs(dx * B.s + dz * B.c) < B.hz) f.on = false; }
    // every vertex of it sinks to a few hands above the ground and slumps outward; taller parts spill further
    const rnd = mulberry32(B.i * 7919 + 13); const F = { B, t: 0, dur: instant ? 0 : 1.5, parts: [] };
    for (const sg of B.segs) { const P = sg.mesh.geometry.attributes.position, C = sg.mesh.geometry.attributes.color, a = P.array, o = sg.vo * 3, from = a.slice(o, o + sg.n * 3), to = new Float32Array(sg.n * 3);
      for (let i = 0; i < sg.n; i++) { const x = from[i * 3], y = from[i * 3 + 1], z = from[i * 3 + 2], hgt = Math.max(0, y - B.y), hf = Math.min(1, hgt / Math.max(1, B.h)), sp = 0.1 + hf * 0.28; to[i * 3] = x + (x - B.x) * sp * rnd() + (rnd() - 0.5) * 0.7; to[i * 3 + 1] = B.y + (hgt > 0.15 ? 0.05 + hgt * 0.05 + rnd() * rnd() * 0.75 : hgt); to[i * 3 + 2] = z + (z - B.z) * sp * rnd() + (rnd() - 0.5) * 0.7; }
      if (C) { const ca = C.array, co = sg.vo * 3; for (let i = 0; i < sg.n * 3; i++) ca[co + i] = ca[co + i] * 0.5; C.needsUpdate = true; }
      F.parts.push({ P, o, from, to, n: sg.n * 3, geo: sg.mesh.geometry }); }
    this.falling.push(F); if (instant) this._fall(0); return true;
  }
  _fall(dt) {
    for (let k = this.falling.length - 1; k >= 0; k--) { const F = this.falling[k]; F.t += dt; const u = F.dur > 0 ? Math.min(1, F.t / F.dur) : 1, e = u * u * (2 - u) * (u < 1 ? 1 : 1), w = Math.min(1, e);
      for (const pt of F.parts) { const a = pt.P.array; for (let i = 0; i < pt.n; i++) a[pt.o + i] = pt.from[i] + (pt.to[i] - pt.from[i]) * w; pt.P.needsUpdate = true; }
      if (u >= 1) { for (const pt of F.parts) { pt.from = pt.to = null; pt.geo.computeBoundingSphere(); } this.falling.splice(k, 1); } }
  }
  dispose() {
    this.gfx.scene.remove(this.group); if (this.bleak) this.bleak.dispose(); if (this.camp) this.camp.dispose(); if (this.gfx.mood && this.ownMood) this.gfx.mood = null; if (this.gfx.skyline) this.gfx.skyline.visible = true;
    for (const m of this.sectorMeshes || []) m.geometry.dispose();
    for (const d of this.disposables) d.dispose && d.dispose();
  }
}
