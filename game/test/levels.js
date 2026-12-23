// The story campaign's levels (src/game/camplevels.js) and the campaign's variants of the towns. For each one:
//   loads with no console errors; the same seed gives the same layout (loaded twice, hashed);
//   every anchor exists and stands on the walk grid, or says why not (tag water | indoor | off);
//   from the spawn the walk grid reaches every such anchor, every route point and an extract; nothing overlaps the spawn;
//   how much of the open ground is sealed off from the spawn; draw calls and triangles from the spawn and from each shot;
//   2-4 phone-sized screenshots (852x393) into OUT.
// Usage: PORT=8134 OUT=/path/shots node test/levels.js [level ids...]     REF=marlow adds the comparison level (default on)
const { chromium, devices } = require('playwright');
const PORT = process.env.PORT || 8099, OUT = process.env.OUT || '/tmp', ONCE = !!process.env.ONCE;
// shots: [from, to, back?, up?] — from/to are anchor ids or [x, z]; the camera stands at `from` and looks toward `to`
const LV = {
  heath: [['corner', 'pit'], ['rim_s', 'pit'], ['close_end', 'corner'], ['crowd_hollow', 'pit']],
  harbour: [['road_in', 'quay_head'], ['quay_head', 'pier_end'], ['beach_w', 'pier_end'], ['under_pier', 'under_pier_end'], ['quay_gate', 'lighthouse'], ['pier_foot', 'pier_end']],
  weir: [['lane_in', 'mill'], ['mill_row', 'weir'], ['works_roof', 'meadow'], ['weir', 'mill']],
  drowned: [[[0, -99], 'mill_row'], [[60, -99], 'church_tower'], ['ferry', 'mill']],
  ruinhouse: [['lane', 'kitchen'], ['peep_kitchen', 'pit_center'], ['gap', 'pit_center'], ['garden', 'breach']],
  pensworks: [['row_start', 'throne'], ['gallery', 'throne'], ['heap', 'ring_9'], ['gate', 'throne'], ['office_window', 'gate']],
  pens_street: [['street_corner', 'gate'], ['street_cross', 'cross_e'], ['gate_out', 'street_corner'], ['street_mid', 'gate'], ['row_start', 'throne']],
  longacre: [['start', 'bridge'], ['rise', 'start'], ['allotments', 'tunnel'], ['bridge', 'lock']],
  exodus: [['start', 'jam_core'], ['jam_core', 'bridge'], ['station', 'crossing'], ['culvert_3', 'bridge']],
  northcoast: [['start', 'lighthouse'], ['farm', 'jetty'], ['jetty', 'lighthouse']],
  marlow_before: [['spawn', 'centre'], ['centre', 'spawn']], marlow_burning: [['spawn', 'centre'], ['centre', 'spawn']], marlow_occupied: [['spawn', 'centre'], ['centre', 'spawn'], ['north_end', 'centre']], marlow_smoke: [['spawn', 'centre'], ['centre', 'spawn'], ['north_end', 'centre']], marlow_story: [['spawn', 'centre'], ['sill_62', 'crossroads'], ['crossroads', 'sill_62'], ['bowling_green', 'centre']], cradle_after: [['spawn', 'centre'], ['centre', 'spawn']],
};
const REF = { marlow: [['spawn', 'centre'], ['east_stair', 'east_gate']], marlow_story: [['spawn', 'centre'], ['bowling_green', 'centre']], kessler: [['spawn', 'centre'], ['culvert_mouth', 'culvert'], ['culvert_back', 'culvert_mouth']], cradle: [['spawn', 'centre'], ['office_window', 'centre']] };
// what each level must hold besides its anchors on the grid: places to put an eye (world.peep), set props (world.prop), the interiors
const OFFICE = ['office_floor', 'office_window', 'office_desk', 'office_board', 'office_stair'], CULVERT = ['culvert_mouth', 'culvert', 'culvert_tally', 'culvert_beds', 'culvert_back'];
const WANT = {
  heath: { peeps: ['ditch', 'home_window'], props: ['cylinder'], anchors: ['bike', 'home_up_1'] }, harbour: { peeps: ['pier_gap'], props: ['pier', 'lighthouse', 'boats'], anchors: ['pier_stair', 'pier_landing', 'ram_point', 'under_pier'] },
  ruinhouse: { peeps: ['crack', 'gap', 'breach', 'chute'], props: ['pit_works', 'cylinder', 'cellar'] }, pensworks: { peeps: ['office_window'], props: ['frame_w', 'frame_e', 'latch_9'], anchors: OFFICE },
  longacre: { peeps: ['culvert_mouth'], anchors: CULVERT }, kessler: { peeps: ['culvert_mouth'], anchors: CULVERT }, cradle: { peeps: ['office_window'], anchors: OFFICE }, cradle_after: { peeps: ['office_window'], anchors: OFFICE },
  marlow: { props: ['east_gate', 'standpipe'], anchors: ['east_stair', 'east_gate', 'standpipe'] }, marlow_burning: { props: ['east_gate'], anchors: ['east_stair', 'fire_1'] },
};
// ways the walker takes that are not on the 2-D grid: straight legs from anchor to anchor (a stair, a ramp, a deck, a channel)
const NOWALK = !!process.env.NOWALK, VIA = {
  harbour: [['pier_ramp', 'pier_foot', 'pier_neck', 'pier_head', 'pier_end'], ['pier_steps', 'under_pier', 'under_pier_end']], weir: [['weir_s', 'weir', 'weir_n'], ['works_stair', 'works_roof'], ['ferry', 'ford', 'ford_n']],
  ruinhouse: [['scullery', 'cellar_top', 'cellar_foot', 'cellar_floor', 'coal', 'coal_far'], ['kitchen', 'behind_dresser', 'gap', 'scullery', 'back_door', 'trench_out']], pensworks: [['gallery_stair', 'gallery'], ['ramp_foot', 'ramp', 'ramp_top'], ['crawl_in', 'crawl_turn', 'crawl_out']], pens_street: [['street_corner', 'street_cross', 'street_mid', 'gate_out', 'gate'], ['ramp_foot', 'ramp', 'ramp_top']],
  cradle: [['hall_stair', 'hall_top', 'hall_roof', 'hall_drop']], cradle_after: [['hall_stair', 'hall_top', 'hall_roof', 'hall_drop']],
  marlow_burning: [['carpark_ramp', 'carpark_foot', 'carpark_head', 'carpark_deck', 'carpark_roof', 'carpark_far_deck', 'carpark_far_head', 'carpark_far_foot', 'carpark_far']],
  exodus: [['platform_w', 'station']], northcoast: [['jetty', 'jetty_end']], kessler: [['tanner_top', 'tanner_mid', 'tanner_low', 'standpipe', 'tanner_exit'], ['tanner_door_1', 'tanner_land_1', 'tanner_up_1', 'tanner_room_2', 'tanner_room_3', 'tanner_room_4', 'tanner_room_5', 'tanner_room_6', 'tanner_room_7', 'tanner_in_2', 'tanner_window', 'tanner_in_2', 'tanner_land_2', 'tanner_door_2'], ['tanner_door_1', 'tanner_land_1', 'tanner_in_1', 'tanner_room_1', 'tanner_gallery_w'], ['tanner_door_2', 'tanner_land_2', 'tanner_up_2', 'tanner_room_8', 'tanner_room_9', 'tanner_gallery_e']],
};
(async () => {
  let ids = process.argv.slice(2); if (!ids.length) ids = [...Object.keys(REF), ...Object.keys(LV)]; let fail = 0; const table = [];
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  for (const id of ids) {
    const ctx = await b.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, userAgent: devices['iPhone 15 Pro'].userAgent });
    const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 400))); p.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 300)); });
    const load = async () => {
      await p.goto(`http://localhost:${PORT}/index.html?p=lv_${id}`, { timeout: 180000 }); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 });
      await p.evaluate((id) => { const a = window.__app; a.save.reset(); const S = a.save.data; S.started = true; S.equip.w1 = 'w_carbine'; a.gfx.setQuality(1); a.deploy({ id: 'lvtest', chapter: 1, level: id, name: 'Level test', brief: '', time: 900, steps: [{ type: 'extract', text: 'Leave.' }] }, { seed: 0 }); }, id);
      await p.waitForFunction(() => window.__app.mode === 'raid', null, { timeout: 300000 });
      return p.evaluate(() => { const a = window.__app, r = a.raid, W = r.world; a.mode = 'probe'; a.gfx.autoScale = false; r.player.maxHp = r.player.hp = 1e6; r.player.safe = true;
        let h = 2166136261; const mix = (v) => { h ^= v | 0; h = Math.imul(h, 16777619); }, f = (v) => mix(Math.round(v * 100));
        for (const q of W.places) { for (let i = 0; i < q.model.length; i++) mix(q.model.charCodeAt(i)); f(q.x); f(q.z); f(q.yaw); f(q.y); } for (const c of W.cols) { f(c.x); f(c.z); f(c.hx); f(c.hz); f(c.y1); } for (let i = 0; i < W.nav.length; i++) if (W.nav[i]) mix(i);
        for (const k of Object.keys(W.anchors).sort()) { const q = W.anchors[k]; f(q.x); f(q.z); f(q.yaw); } for (const l of W.loot) { f(l.x); f(l.z); } f(W.playerSpawn.x); f(W.playerSpawn.z);
        return (h >>> 0).toString(16); });
    };
    const t0 = Date.now(); let hash; try { hash = await load(); } catch (e) { console.log(`\n== ${id}: DID NOT LOAD: ${String(e.message).slice(0, 200)} ${errs.join(' | ')}`); fail++; await ctx.close(); continue; } const ms = Date.now() - t0;
    const hash2 = ONCE ? hash : await load();
    const rep = await p.evaluate(() => { const r = window.__app.raid, W = r.world, N = W.N, off = W.navOff, sp = W.playerSpawn, seen = new Uint8Array(N * N), q = new Int32Array(N * N); let qh = 0, qt = 0, free = 0, got = 0;
      const cell = (x, z) => Math.floor(x + off) + Math.floor(z + off) * N, s0 = W.nearestFree(sp.x, sp.z); if (s0) { q[qt++] = cell(s0[0], s0[1]); seen[q[0]] = 1; }
      while (qh < qt) { const c = q[qh++], i = c % N, j = (c / N) | 0; got++; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b2 = j + dj; if (a < 0 || b2 < 0 || a >= N || b2 >= N) continue; const k = a + b2 * N; if (seen[k] || W.nav[k]) continue; seen[k] = 1; q[qt++] = k; } }
      for (let i = 0; i < N * N; i++) if (!W.nav[i]) free++;
      const reach = (x, z, rad = 2.5) => { if (W.navFree(x, z) && seen[cell(x, z)]) return 0; for (let d = 1; d <= rad; d += 0.5) for (let a = 0; a < 12; a++) { const px = x + Math.cos(a * 0.5236) * d, pz = z + Math.sin(a * 0.5236) * d; if (W.navFree(px, pz) && seen[cell(px, pz)]) return d; } return -1; };
      const bad = [], off2 = [], A = W.anchors; for (const k in A) { const an = A[k]; if (an.tag) { off2.push(k + ':' + an.tag); continue; } const d = reach(an.x, an.z); if (d < 0) bad.push(k + (W.navFree(an.x, an.z) ? ' (cut off)' : ' (not on the grid)')); }
      const badR = []; for (const k in W.routes) { if (W.routes[k].tag) continue; W.routes[k].forEach((pt, i) => { if (reach(pt.x, pt.z, 3) < 0) badR.push(k + '#' + i); }); }
      const ex = W.extracts.map((e) => reach(e.x, e.z, 3) >= 0), lootCut = W.loot.filter((l) => !(l.y > 1.2) && reach(l.x, l.z, 3) < 0).length;
      return { anchors: Object.keys(A).length, routes: Object.keys(W.routes).length, tagged: off2.length, bad, badR, extracts: ex.length, exReach: ex.filter(Boolean).length, sealedPct: +(100 * (free - got) / Math.max(1, free)).toFixed(1), spawnBlocked: W.blocked(sp.x, sp.z, 0.4) || !W.navFree(sp.x, sp.z), ids: Object.keys(A),
        peeps: Object.values((W.camp && W.camp.peeps) || {}).map((q) => q.id + (q.pos.every(Number.isFinite) && q.look.every(Number.isFinite) && Number.isFinite(q.camYaw + q.pitch) && q.fov > 10 && q.fov < 80 && q.mask && q.mask.w > 0 && (!q.stand || A[q.stand]) && W.peep(q.id) === q ? '' : '!')),
        props: Object.keys((W.camp && W.camp.props) || {}).map((k) => k + (W.prop(k) && W.prop(k).group.parent && typeof W.prop(k).update === 'function' ? '' : '!')),
        indoor: Object.keys(A).filter((k) => A[k].tag === 'indoor' && /^(office|culvert)/.test(k)).filter((k) => Math.abs(W.floorAt(A[k].x, A[k].z, A[k].y + 0.3) - A[k].y) > 0.25), loot: W.loot.length, lootCut, places: W.places.length, cols: W.cols.length, campTris: W.campTris || 0, env: r.gfx.envName }; });
    const look = async (from, to, back = 0, up = 0) => p.evaluate(([from, to, back, up]) => { const a = window.__app, r = a.raid, W = r.world, g = a.gfx, R = g.renderer, P = r.player; const pt = (q) => (Array.isArray(q) ? { x: q[0], z: q[1] } : q === 'spawn' ? W.playerSpawn : q === 'centre' ? { x: 0, z: 0 } : W.anchors[q]); const A = pt(from), B = pt(to); if (!A || !B) return null;
      const fr = A.tag ? [A.x, A.z] : W.nearestFree(A.x, A.z) || [A.x, A.z]; P.pos.set(fr[0], A.y !== undefined ? A.y : W.floorAt(fr[0], fr[1], 0), fr[1]); P.camYaw = Math.atan2(-(B.x - A.x), B.z - A.z); /* (the camera's yaw turns the other way from a prop's) */ if (P.camPitch !== undefined) P.camPitch = up; P.yaw = P.camYaw; if (W.camp) W.camp.first = true;
      R.info.autoReset = false; for (let i = 0; i < 50; i++) { r.update(1 / 60); a.input.endFrame(); if (i === 42) R.info.reset(); if (i >= 42) g.render(1 / 60, P.pos); } const o = { calls: Math.round(R.info.render.calls / 8), tris: Math.round(R.info.render.triangles / 8) }; g.render(1 / 60, P.pos); return o; }, [from, to, back, up]);
    const shots = LV[id] || REF[id] || [['spawn', 'centre']], perf = []; let n = 0;
    for (const s of shots) { const o = await look(...s); if (!o) { console.log(`   (shot ${s[0]} -> ${s[1]}: no such anchor)`); continue; } perf.push(o); const path = `${OUT}/${id}_${++n}_${Array.isArray(s[0]) ? 'pt' : s[0]}.png`; await p.screenshot({ path, timeout: 90000 }).catch(() => p.screenshot({ path, timeout: 180000 })).catch((e) => console.log(`   (shot ${path} not taken: ${String(e.message).split('\n')[0]})`)); } // (a picture that will not come on a loaded machine is a note, not a failed level)
    // THE WALKER: a body with the player's radius and the player's own move (world.walk + the level's edge rule) is walked along the nav path, nearest place
    // first, to every anchor on the grid, every route point and every extract; then along the hand-listed ways (VIA) up onto decks, roofs and into channels.
    // It reports where it stuck (no headway for 3 s), dropped more than a metre, left the map, found no path, or had to pass a gap under 0.9 m.
    const walk = NOWALK ? null : await p.evaluate((via) => { const a = window.__app, r = a.raid, W = r.world, P = r.player, rad = (P.h && P.h.radius) || 0.4, A = W.anchors, sp = W.playerSpawn, pos = P.pos, dt = 1 / 30, SPD = 4.4, out = { n: 0, legs: 0, m: 0, stuck: [], drop: [], left: [], nopath: [], tight: [], via: [] };
      const solid = (x, z, y) => { for (const c of W._cands(x, z, 0.05)) { if (c.dead || c.pass || c.y1 < y + 0.42 || c.y0 > y + 1.75) continue; const dx = x - c.x, dz = z - c.z, lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c; if (Math.abs(lx) < c.hx && Math.abs(lz) < c.hz) return true; } return false; };
      const put = (x, z, y) => { pos.set(x, y === undefined ? W.floorAt(x, z, 0) : y, z); if (W.camp) W.camp.first = true; }, f2 = (v) => Math.round(v * 10) / 10, at = () => `(${f2(pos.x)}, ${f2(pos.z)}, y ${f2(pos.y)})`;
      // one straight leg with the real collide; returns '' or what went wrong
      const leg = (tx, tz, name, tol = 0.4) => { let best = 1e9, since = 0, tightN = 0; for (let i = 0; i < 40000; i++) { const dx = tx - pos.x, dz = tz - pos.z, d = Math.hypot(dx, dz); if (d < tol) return ''; if (d < best - 0.02) { best = d; since = 0; } else if (++since > 90) return 'stuck';
          const st = Math.min(SPD * dt, d), ux = dx / d, uz = dz / d, fy = W.floorAt(pos.x, pos.z, pos.y); pos.x += ux * st; pos.z += uz * st; W.walk(pos, rad, 1.75, dt); if (W.camp && !W.camp.lite) W.camp.update(dt, r); out.m += st;
          if (!Number.isFinite(pos.x + pos.y + pos.z) || Math.abs(pos.x) > W.half + 1 || Math.abs(pos.z) > W.half + 1) return 'left';
          if (fy - W.floorAt(pos.x, pos.z, pos.y) > 1.0) out.drop.push(name + ' ' + at());
          if (solid(pos.x - uz * (rad + 0.05), pos.z + ux * (rad + 0.05), pos.y) && solid(pos.x + uz * (rad + 0.05), pos.z - ux * (rad + 0.05), pos.y)) { if (++tightN === 3) out.tight.push(name + ' ' + at()); } else tightN = 0; }
        return 'stuck'; };
      // where a path starts from when the body stands in a cell the grid calls shut (hard against a fence): the open cell beside it that is on ITS side of the fence
      const from = (k = 0) => { if (!k && W.navFree(pos.x, pos.z)) return [pos.x, pos.z]; const L = []; for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { const x = Math.floor(pos.x) + 0.5 + dx, z = Math.floor(pos.z) + 0.5 + dz, d = Math.hypot(x - pos.x, z - pos.z); if (!W.navFree(x, z)) continue; let cut = false; for (let t = 0.2; t <= 1 && !cut; t += 0.2) cut = solid(pos.x + (x - pos.x) * t, pos.z + (z - pos.z) * t, pos.y); if (!cut) L.push([x, z, d]); } L.sort((p, q) => p[2] - q[2]); return L[Math.max(0, k - 1)] || L[0] || [pos.x, pos.z]; };
      const T = []; for (const k in A) if (!A[k].tag && k !== 'spawn') T.push([k, A[k].x, A[k].z]); W.extracts.forEach((e, i) => T.push(['extract#' + (i + 1), e.x, e.z])); for (const k in W.routes) if (!W.routes[k].tag) W.routes[k].forEach((q, i) => T.push([k + '#' + i, q.x, q.z]));
      out.n = T.length; const s0 = W.nearestFree(sp.x, sp.z) || [sp.x, sp.z]; put(s0[0], s0[1]);
      while (T.length) { let bi = 0, bd = 1e9; T.forEach((t, i) => { const d = Math.hypot(t[1] - pos.x, t[2] - pos.z); if (d < bd) { bd = d; bi = i; } }); const [name, tx, tz] = T.splice(bi, 1)[0], e = W.nearestFree(tx, tz);
        if (!e || Math.hypot(e[0] - tx, e[1] - tz) > 3.2) { out.nopath.push(name + ' (off the grid)'); continue; }
        let res = 'nopath'; for (let tries = 0; tries < 5 && res; tries++) { const s = from(tries); if (tries) leg(s[0], s[1], name, 0.15); /* (off the corner first, into the middle of an open cell beside it: the nearest, then the next) */ const path = W.findPath(s[0], s[1], e[0], e[1], 900000); if (!path) { res = 'nopath'; break; } res = ''; for (const wp of path) { res = leg(wp.x, wp.z, name, 0.45); if (res) break; } if (res === 'left') break; } // (a snag on a corner: path again from where it stands, as a player would steer)
        out.legs++; if (res) { out[res].push(name + ' ' + at()); put(e[0], e[1]); } }
      // the hand-listed ways: straight legs between anchors (deck, roof, indoor, channel), y taken from the first
      for (const chain of via || []) { const q0 = A[chain[0]]; if (!q0) { out.via.push(chain.join('>') + ': no anchor ' + chain[0]); continue; } const s = q0.tag ? [q0.x, q0.z] : W.nearestFree(q0.x, q0.z) || [q0.x, q0.z]; put(s[0], s[1], q0.y !== undefined && q0.tag ? q0.y : undefined); let bad = '';
        for (let i = 1; i < chain.length && !bad; i++) { const q = A[chain[i]]; if (!q) { bad = 'no anchor ' + chain[i]; break; } const res = leg(q.x, q.z, chain[i], 0.6); if (res) bad = res + ' on the way to ' + chain[i] + ' ' + at(); else if (q.y !== undefined && Math.abs(pos.y - q.y) > 0.5 && Math.abs(W.floorAt(q.x, q.z, pos.y + 0.6) - q.y) > 0.5) /* (the floor AT the anchor, where it is on a slope and the body stopped a stride short) */ bad = chain[i] + ' reached at y ' + f2(pos.y) + ', anchor says ' + f2(q.y); }
        if (bad) out.via.push(chain.join('>') + ': ' + bad); out.legs++; }
      put(s0[0], s0[1]); return out; }, VIA[id] || []);
    if (walk) { const bad = walk.stuck.length + walk.left.length + walk.nopath.length + walk.via.length; console.log(`   walker: ${walk.n} places, ${walk.legs} legs, ${Math.round(walk.m)} m walked${bad || walk.drop.length || walk.tight.length ? '' : ': clean'}`);
      for (const k of ['stuck', 'left', 'nopath', 'via', 'drop', 'tight']) if (walk[k].length) console.log(`   WALKER ${k.toUpperCase()} (${walk[k].length}): ` + [...new Set(walk[k])].slice(0, 12).join('; ')); if (bad) errs.push('walker: ' + bad + ' place(s) not walked'); }
    const want = WANT[id] || {}, miss = [...(want.peeps || []).filter((k) => !rep.peeps.includes(k)).map((k) => 'peep ' + k), ...(want.props || []).filter((k) => !rep.props.includes(k)).map((k) => 'prop ' + k), ...(want.anchors || []).filter((k) => !rep.ids.includes(k)).map((k) => 'anchor ' + k), ...rep.peeps.filter((k) => k.endsWith('!')).map((k) => 'bad peep ' + k), ...rep.props.filter((k) => k.endsWith('!')).map((k) => 'bad prop ' + k), ...rep.indoor.map((k) => 'no floor under ' + k)];
    console.log(`   sets: peeps [${rep.peeps.join(' ')}] props [${rep.props.join(' ')}]${miss.length ? '  MISSING/BAD: ' + miss.join(', ') : ''}`);
    const same = hash === hash2, ok = !miss.length && !errs.length && same && !rep.bad.length && !rep.badR.length && rep.exReach > 0 && !rep.spawnBlocked; if (!ok) fail++;
    const mc = Math.max(0, ...perf.map((q) => q.calls)), mt = Math.max(0, ...perf.map((q) => q.tris)); table.push([id, mc, mt]);
    console.log(`\n== ${id} ${ok ? 'OK' : 'FAIL'}  env ${rep.env}  load ${ms} ms  hash ${hash}${same ? ' (same twice)' : ' != ' + hash2}`);
    console.log(`   anchors ${rep.anchors} (${rep.tagged} tagged off-grid), routes ${rep.routes}, extracts ${rep.exReach}/${rep.extracts} reachable, loot ${rep.loot} (${rep.lootCut} cut off), sealed ${rep.sealedPct}% of open cells, spawn blocked: ${rep.spawnBlocked}`);
    console.log(`   props ${rep.places}, colliders ${rep.cols}, level-built tris ${rep.campTris}; views (calls/tris): ${perf.map((q) => q.calls + '/' + q.tris).join('  ')}`);
    if (rep.bad.length) console.log('   ANCHORS NOT REACHED: ' + rep.bad.join(', ')); if (rep.badR.length) console.log('   ROUTE POINTS NOT REACHED: ' + rep.badR.join(', ')); if (errs.length) console.log('   ERRORS: ' + errs.slice(0, 4).join(' | '));
    await ctx.close();
  }
  console.log('\nworst view per level (draw calls / triangles):'); for (const t of table) console.log(`   ${t[0].padEnd(16)} ${String(t[1]).padStart(5)} ${String(t[2]).padStart(9)}`);
  console.log(fail ? `\n${fail} level(s) failed` : '\nall levels passed'); await b.close(); process.exit(fail ? 1 : 0);
})();
