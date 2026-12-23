// Tripod levels of detail (tripodmodel.js Detail): node test/tripodlod.js   OUT=dir for the screenshots (serve the bundle on PORT)
// Prints draw calls / triangles per caste and variant at each level against the figures from before the levels existed, and checks: the near model is
// untouched (triangles within 2%, never more draw calls), the far levels are inside their budgets, a machine out of view costs nothing, six machines
// from 60 to 250 m stay inside the scene budget, switching has hysteresis and never happens twice in a second, every level is laid from the same pose
// (silhouette overlap with the near model at the distance it takes over), a kneeling boss and a forced level behave, and dispose leaves nothing behind.
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8099, out = process.env.OUT || '/tmp';
// measured on the build before this work (same scene, same counting): [draw calls, triangles] with three captives in a collector's baskets
const BEFORE = { pyre: [14, 30308], gleaner: [28, 45510], matriarch: [14, 32376], colossus: [15, 34832], stormwalker: [15, 35008], reaper: [29, 49538] };
const KINDS = [['pyre', { type: 'pyre' }], ['gleaner', { type: 'gleaner' }], ['matriarch', { boss: true }], ['colossus', { boss: 'colossus' }], ['stormwalker', { boss: 'stormwalker' }], ['reaper', { boss: 'reaper' }]];
let fails = 0; const ok = (c, msg, x) => { console.log((c ? 'ok   ' : 'FAIL ') + msg + (x !== undefined ? '  ' + JSON.stringify(x) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 852, height: 480 } }); p.on('pageerror', (e) => { console.log('ERR', (e.stack || e.message).slice(0, 600)); fails++; }); p.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 300)); });
  await p.goto(`http://localhost:${PORT}/index.html?p=tlod`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 });
  await p.evaluate(() => { const a = window.__app; a.save.reset(); const S = a.save.data; S.started = true; S.equip.w1 = 'w_carbine'; a.gfx.setQuality(1); a.deploy(window.__dbg.MISSIONS[1]); });
  await p.waitForFunction(() => window.__app.mode === 'raid', null, { timeout: 300000 }); await p.waitForTimeout(1000);
  await p.evaluate(() => { const a = window.__app, r = a.raid, G = a.gfx; a.mode = 'probe'; G.autoScale = false; document.querySelector('#hud').style.opacity = 0; r.player.maxHp = r.player.hp = 1e6;
    const T = r.tripods[0].constructor; for (const t of r.tripods) t.dispose(); r.tripods.length = 0; for (const e of [...r.rivals, ...r.drones]) e.update = () => {};
    const n = r.world.nodes[Math.floor(r.world.nodes.length / 2)], info = G.renderer.info; info.autoReset = false; r.player.pos.set(n.x, 0, n.z + 30);
    const L = window.L = { n, T, step: (k = 30) => { for (let i = 0; i < k; i++) { r.update(1 / 60); a.input.endFrame(); } },
      mk: (dx, dz, o, id = 1) => { const t = new T(r, { x: n.x + dx, z: n.z + dz, links: [] }, { id, ...o }); t.yaw = 0; t.hold = { x: t.pos.x, z: t.pos.z, r: 4 }; t._see = () => 0; t.hear = () => {}; r.tripods.push(t); if (t.tents) { t.caught = 3; t.probe.t = 1e9; } return t; },
      clear: () => { for (const t of r.tripods) t.dispose(); r.tripods.length = 0; },
      cam: (x, y, z, tx, ty, tz, fov = 62) => { const c = G.camera; c.fov = fov; c.updateProjectionMatrix(); c.position.set(n.x + x, y, n.z + z); c.lookAt(n.x + tx, ty, n.z + tz); c.updateMatrixWorld(true); G.shake = 0; },
      // one frame through the real composer; returns [draw calls, triangles] of everything drawn (shadow: with the sun's shadow pass)
      frame: (shadow) => { info.reset(); G.renderer.shadowMap.autoUpdate = false; G.renderer.shadowMap.needsUpdate = !!shadow; G.composer.render(1 / 60); return [info.render.calls, info.render.triangles]; },
      // what the machines add to a frame: the frame with them, less the frame without
      cost: (shadow, sunAway) => { const ts = r.tripods, fx = [], sx = G.sun.position.x; if (sunAway) { G.sun.position.x += 500; G.sun.target.position.x += 500; G.sun.target.updateMatrixWorld(); G.sun.updateMatrixWorld(); } /* (sunAway: the sun's shadow box, 55 m either way, moved off the machine as if the player were elsewhere) */ for (const t of ts) for (const m of [t.cone, t.beam]) { fx.push([m, m.visible]); m.visible = false; } const w = L.frame(shadow); for (const t of ts) t.group.visible = false; const o = L.frame(shadow); if (sunAway) { G.sun.position.x = sx; G.sun.target.position.x -= 500; G.sun.target.updateMatrixWorld(); G.sun.updateMatrixWorld(); } for (const t of ts) t.group.visible = true; for (const [m, v] of fx) m.visible = v; return [w[0] - o[0], w[1] - o[1]]; },
      // the same by walking the scene graph (what tripodview.js counts), split by what it is
      count: (t) => { const cat = {}; let calls = 0, tris = 0, sh = 0; t.group.traverse((o) => { if (!o.isMesh || !o.geometry || o === t.cone || o === t.beam || (o.isInstancedMesh && !o.count)) return; for (let q = o; q; q = q.parent) if (!q.visible) return; const g = o.geometry, tri = Math.round((g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1));
        let k = 'hull'; for (let q = o; q; q = q.parent) { if (q === t.eye) k = 'eye'; if (q === t.emitter) k = 'raybox'; if (q === t.coreM) k = 'core'; if (t.probeT && q === t.probeT.head) k = 'probe head'; } const R = t.rig, D = t.detail; if (o === t.model.capM) k = 'captives'; else if (t.armour && o === t.armour.mesh) k = 'armour'; else if ([R.seg, R.knee, R.ram, R.feet].includes(o) || (D.l1 && o === D.l1.seg)) k = 'legs'; else if (o === t.ropes) k = 'arms'; else if (D.claws && D.claws.includes(o)) k = 'claws'; else if ((D.l1 && o === D.l1.soft.mesh) || (D.l2 && o === D.l2.soft.mesh)) k = 'cpu mesh';
        const e = cat[k] || (cat[k] = [0, 0]); e[0]++; e[1] += tri; calls++; tris += tri; if (o.castShadow) sh++; }); return { calls, tris, sh, cat }; },
      force: (t, l) => { t.forceLod = l; t.detail.frame(0); },
      // the picture as numbers: the WebGL canvas copied out straight after a frame
      grab: () => { G.composer.render(1 / 60); const cv = L.cv || (L.cv = document.createElement('canvas')), src = G.renderer.domElement; cv.width = src.width; cv.height = src.height; const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0); return x.getImageData(0, 0, cv.width, cv.height).data; },
      // how alike two levels look from one camera: the machine's silhouette at each (pixels that differ from the picture without it), their overlap, and the mean colour difference inside
      alike: (t, la, lb) => { const fx = [t.cone, t.beam], si = t.spot.intensity, fd = G.fog.density; for (const m of fx) m.visible = false; t.spot.intensity = 0; G.fog.density = 0; /* (searchlight off and no fog: fog only makes the levels more alike, and the silhouette harder to cut out) */ t.group.visible = false; const bg = L.grab(); t.group.visible = true; L.force(t, la); const A = L.grab(); L.force(t, lb); const B = L.grab(); let ia = 0, ib = 0, both = 0, either = 0, dc = 0;
        for (let i = 0; i < bg.length; i += 4) { const da = Math.abs(A[i] - bg[i]) + Math.abs(A[i + 1] - bg[i + 1]) + Math.abs(A[i + 2] - bg[i + 2]) > 24, db = Math.abs(B[i] - bg[i]) + Math.abs(B[i + 1] - bg[i + 1]) + Math.abs(B[i + 2] - bg[i + 2]) > 24; if (da) ia++; if (db) ib++; if (da && db) both++; if (da || db) { either++; dc += Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]); } }
        t.cone.visible = true; t.spot.intensity = si; G.fog.density = fd; return { pxA: ia, pxB: ib, iou: Math.round(both / Math.max(1, either) * 1000) / 1000, area: Math.round(ib / Math.max(1, ia) * 1000) / 1000, dcol: Math.round(dc / Math.max(1, either) / 3 * 10) / 10 }; } }; });

  if (process.env.DBG) { await require(process.env.DBG)(p, out); await b.close(); return; } // (look-dev: DBG=/abs/script.js exporting async (page, outDir) => {}, run with the helpers in window.L)

  // ---------------------------------------------------------------- 1. cost of each kind at each level
  const table = await p.evaluate((KINDS) => { const L = window.L, out = {}; for (const [name, o] of KINDS) { const t = L.mk(0, 0, o); L.step(30); const row = out[name] = []; L.cam(0, 6, 46, 0, 12, 0, 50);
    for (let l = 0; l < 3; l++) { L.force(t, l); L.step(4); L.cam(0, 6, 46, 0, 12, 0, 50); const c = L.count(t), info = L.cost(false); L.cam(0, 6, 46, 0, 12, 200, 50); const off = L.cost(false), offS = L.cost(true, true); L.cam(0, 6, 46, 0, 12, 0, 50); row.push({ ...c, info, off, offS, lod: t.lod }); }
    L.clear(); } return out; }, KINDS);
  console.log('\n            BEFORE            LOD0                LOD1               LOD2          (draw calls / triangles)');
  for (const [name] of KINDS) { const r = table[name], B = BEFORE[name], f = (x) => (x.calls + ' / ' + x.tris).padEnd(19); console.log(name.padEnd(12) + (B[0] + ' / ' + B[1]).padEnd(18) + f(r[0]) + f(r[1]) + f(r[2])); }
  console.log('\nwhere it goes ([calls, triangles]):'); for (const [name] of KINDS) for (let l = 0; l < 3; l++) console.log('  ' + (name + ' L' + l).padEnd(16) + JSON.stringify(table[name][l].cat) + '  shadow casters ' + table[name][l].sh);
  for (const [name] of KINDS) { const r = table[name], B = BEFORE[name];
    ok(r.every((x, l) => x.lod === l), name + ': a forced level is the level drawn', r.map((x) => x.lod));
    ok(Math.abs(r[0].tris - B[1]) <= B[1] * 0.02 && r[0].calls <= B[0], name + ' LOD0: triangles unchanged (2%), draw calls not more', [r[0].calls, r[0].tris, 'was', B]);
    ok(r.every((x) => x.info[0] === x.calls && Math.abs(x.info[1] - x.tris) <= 2), name + ': renderer.info agrees with the count at every level', r.map((x) => x.info));
    ok(r[1].calls <= 6 && r[1].tris <= 12000, name + ' LOD1: at most 6 draw calls and 12k triangles', [r[1].calls, r[1].tris]);
    ok(r[2].calls <= 3 && r[2].tris <= 4000, name + ' LOD2: at most 3 draw calls and 4k triangles', [r[2].calls, r[2].tris]);
    ok(r.every((x) => x.off[0] === 0 && x.offS[0] === 0), name + ': behind the camera and out of the sun\'s shadow box it draws nothing (was ' + (name === 'pyre' ? '6 calls, 12 with shadows' : 'more') + ')', r.map((x) => [x.off, x.offS])); }

  // ---------------------------------------------------------------- 2. six machines from 60 to 250 m
  const six = await p.evaluate(() => { const L = window.L, G = window.__app.gfx, D = [60, 98, 136, 174, 212, 250], K = [{ type: 'pyre' }, { type: 'gleaner' }, { type: 'pyre' }, { type: 'gleaner' }, { type: 'pyre' }, { type: 'pyre' }];
    const n = L.n, ts = D.map((d, i) => L.mk((i % 2 ? 12 : -12) - n.x, 140 - d - n.z, K[i], i + 1)); L.step(30); L.cam(-n.x, 17.5, 140 - n.z, -n.x, 17.5, -100 - n.z); /* (down the length of the map, the camera at hull height so the distances are the plain ones) */ for (let k = 0; k < 4; k++) for (const t of ts) t.detail.frame(1.2); // (the camera is the game's own while the raid steps: placed by hand, then each machine given time to settle on its level)
    const lods = ts.map((t) => t.lod), sum = ts.reduce((s, t) => { const c = L.count(t); return [s[0] + c.calls, s[1] + c.tris]; }, [0, 0]), info = L.cost(false), infoS = L.cost(true), low = (G.quality = 0, ts.map((t) => { t.detail.frame(1.2); t.detail.frame(1.2); return t.lod; })); G.quality = 1; L.clear(); return { lods, sum, info, infoS, low, dist: ts.map((t) => Math.round(G.camera.position.distanceTo(t.pos))) }; });
  ok(six.sum[0] <= 45 && six.sum[1] <= 120000, 'six machines at 60-250 m: at most 45 draw calls and 120k triangles (before: 112 / 212k)', six);
  ok(six.lods.join() === '0,1,1,1,2,2' && six.low.join() === '1,1,2,2,2,2', 'levels follow distance (70 m, 180 m), and on the low graphics tier the distances are 0.6 as long', [six.lods, six.low]);

  // ---------------------------------------------------------------- 3. hysteresis
  const hy = await p.evaluate(() => { const L = window.L, t = L.mk(0, 0, { type: 'pyre' }); L.step(10); const D = t.detail, G = window.__app.gfx, c = G.camera, at = (d) => { c.fov = 62; c.position.set(t.pos.x, t.pos.y, t.pos.z + d); }; let last = t.lod, n = 0, tm = 0, lastT = -9, minGap = 9; const sw = [];
    const run = (d, dt) => { at(d); D.frame(dt); tm += dt; if (t.lod !== last) { n++; minGap = Math.min(minGap, tm - lastT); lastT = tm; sw.push([Math.round(d), last, t.lod]); last = t.lod; } }; at(40); t.forceLod = null; D.frame(2); D.frame(2); last = t.lod; const o = { start: t.lod };
    // walk out to 260 m and back at 12 m/s
    for (let d = 40; d <= 260; d += 0.4) run(d, 1 / 30); for (let d = 260; d >= 40; d -= 0.4) run(d, 1 / 30); o.walk = { n, sw: sw.slice() };
    // stand on each threshold and jitter 4 m either side for 20 s; then inside the band, in and out
    o.jitter = 0; for (const th of [70, 180]) { at(th); for (let i = 0; i < 4; i++) D.frame(2); last = t.lod; n = 0; for (let i = 0; i < 600; i++) run(th + Math.sin(i * 1.7) * 4, 1 / 30); o.jitter += n; }
    // a lens change (aiming) at 100 m: the level follows size on screen
    at(100); for (let i = 0; i < 90; i++) D.frame(1 / 30); o.at100 = t.lod; c.fov = 20; for (let i = 0; i < 90; i++) D.frame(1 / 30); o.at100zoom = t.lod; c.fov = 62; for (let i = 0; i < 90; i++) D.frame(1 / 30); o.back = t.lod; o.minGap = Math.round(minGap * 100) / 100;
    // flapping across a threshold every frame can never switch twice in a second
    n = 0; lastT = -9; minGap = 9; last = t.lod; for (let i = 0; i < 300; i++) run(i % 2 ? 40 : 120, 1 / 30); o.flap = { n, minGap: Math.round(minGap * 100) / 100 };
    // forced: at once, whatever the camera does; and handed back
    at(40); t.forceLod = 2; D.frame(1 / 60); o.forced = t.lod; at(300); t.forceLod = 0; D.frame(1 / 60); o.forced0 = t.lod; t.forceLod = null; for (let i = 0; i < 90; i++) D.frame(1 / 30); o.released = t.lod; L.clear(); return o; });
  ok(hy.start === 0 && hy.walk.n === 4 && hy.walk.sw.map((s) => s[1] + '>' + s[2]).join() === '0>1,1>2,2>1,1>0', 'walking out to 260 m and back: four switches, in order', hy.walk);
  ok(hy.walk.sw[0][0] > 70 && hy.walk.sw[3][0] < 70 && hy.walk.sw[1][0] > 180 && hy.walk.sw[2][0] < 180, 'it steps down beyond a threshold and back up inside it (hysteresis)', hy.walk.sw.map((s) => s[0]));
  ok(hy.jitter === 0, 'jittering 4 m either side of a threshold for 20 s: no switch', hy.jitter);
  ok(hy.at100 === 1 && hy.at100zoom === 0 && hy.back === 1, 'through a long lens a far machine gets the near model (size on screen, not distance)', [hy.at100, hy.at100zoom, hy.back]);
  ok(hy.minGap >= 1 && hy.flap.minGap >= 1 && hy.flap.n <= 10, 'never two switches within a second, even with the camera flapping across a threshold every frame', [hy.minGap, hy.flap]);
  ok(hy.forced === 2 && hy.forced0 === 0 && hy.released === 2, 'forceLod holds a level at once whatever the camera does; null hands it back', [hy.forced, hy.forced0, hy.released]);

  // ---------------------------------------------------------------- 4. the far levels are the same machine: silhouettes at the distance each takes over
  const sil = await p.evaluate((KINDS) => { const L = window.L, out = {}; for (const [name, o] of KINDS) { const t = L.mk(0, 0, o), k = t.k, row = out[name] = {}, V = [['L1@75', 75, 0, 1], ['L2@195', 195, 0, 2], ['L2vL1@195', 195, 1, 2]]; for (const [key] of V) row[key] = [];
    for (const yaw of [0, 1.15]) { t.forceLod = 0; t.yaw = yaw; L.step(90); for (const [key, d, la, lb] of V) { L.cam(0, 1.7, d * k, 0, 13 * k, 0); row[key].push(L.alike(t, la, lb)); } } L.clear(); } return out; }, KINDS); // (seen from the front, and turned three-quarters away)
  for (const [name] of KINDS) { const r = sil[name]; console.log('  ' + name.padEnd(12) + Object.keys(r).map((k) => k + ' ' + r[k].map((x) => 'iou ' + x.iou + ' area ' + x.area + ' dcol ' + x.dcol + ' (' + x.pxA + 'px)').join(' | ')).join('   '));
    ok(r['L1@75'].every((x) => x.iou >= 0.75 && Math.abs(x.area - 1) < 0.12), name + ': at 75 m the middle level covers the same pixels as the near model', r['L1@75'].map((x) => [x.iou, x.area]));
    ok(r['L2@195'].every((x) => x.iou >= 0.6 && Math.abs(x.area - 1) < 0.22), name + ': at 195 m the far level covers the same pixels as the near model', r['L2@195'].map((x) => [x.iou, x.area])); }

  // ---------------------------------------------------------------- 5. a boss on its knees, damage, baskets, dispose
  const misc = await p.evaluate(() => { const L = window.L, r = window.__app.raid, G = window.__app.gfx, o = {}, V = window.__dbg.THREE.Vector3;
    // warm every cache (all kinds, all levels), then the baseline
    const all = [{ type: 'pyre' }, { type: 'gleaner' }, { boss: true }, { boss: 'colossus' }, { boss: 'stormwalker' }, { boss: 'reaper' }], cycle = () => { const ts = all.map((k, i) => L.mk((i - 2.5) * 40, 0, k, i + 1)); L.step(4); for (let l = 0; l < 3; l++) { for (const t of ts) L.force(t, l); L.step(2); L.cam(0, 6, 140, 0, 12, 0); L.frame(true); } return ts; };
    cycle(); L.clear(); L.frame(false); const g0 = G.renderer.info.memory.geometries; const ts = cycle(); o.geoLive = G.renderer.info.memory.geometries - g0; L.clear(); L.frame(false); o.geoLeft = G.renderer.info.memory.geometries - g0;
    // a raid boss far off: plated at every level; brought to its knees it is drawn in full, core out; risen and left alone it goes back
    const c = L.mk(0, 0, { boss: 'colossus' }); L.step(10); L.cam(0, 6, 400, 0, 12, 0); c.forceLod = null; c.detail.frame(2); c.detail.frame(2); o.bossFar = c.lod; o.bands1 = (L.force(c, 1), L.count(c).cat['cpu mesh']); o.bands2 = (L.force(c, 2), L.count(c).calls); c.forceLod = null; c.detail.frame(2); c.detail.frame(2);
    const leg = (i) => c.legs[i].ch.pts[9].clone(), AMR = { tripodMul: 1 }; for (let i = 0; i < 2; i++) for (let j = 0; j < 6 && c.arm[i] > 0; j++) c.hit(leg(i), 260, AMR); L.step(20); L.cam(0, 6, 400, 0, 12, 0); c.detail.frame(1 / 60); o.kneel = { state: c.state, core: c.core > 0, coreVis: c.coreM.visible, lod: c.lod, bands: c.armour.shown.slice() }; L.clear();
    // limp and vapour are from state, not from the model: a hurt machine at the far level still limps
    const h = L.mk(0, 0, { type: 'pyre' }); L.force(h, 2); h.hp = h.maxHp * 0.2; L.step(200); o.hurt = { limp: Math.round(h.limp * 100) / 100, lod: h.lod }; h.forceLod = 1; h.die(); L.step(200); h.forceLod = 2; L.step(200); o.dead = { state: h.state, landed: !!h.landed, lod: h.lod }; L.clear();
    // baskets: figures shown follow `caught` at the near and middle levels as one draw call; opening the baskets works at the far level
    const g = L.mk(0, 0, { type: 'gleaner' }); g.caught = 5; L.step(4); o.cap0 = [g.model.capM.count, L.count(g).cat.captives]; L.force(g, 1); g.caught = 2; L.step(4); o.cap1 = [g.model.capM.count, L.count(g).cat.captives, L.count(g).calls]; L.force(g, 2); g.caught = 4; L.step(4); o.cap2 = [g.model.capM.visible, L.count(g).calls];
    const freed = []; const was = r.onCagesOpen; r.onCagesOpen = (T, n) => { freed.push(n); }; g.openCages(); r.onCagesOpen = was; o.freed = freed; L.force(g, 0); L.step(2); o.capBack = g.model.capM.count;
    // the cage is where it always was, and a bullet still finds the eye, at every level
    const hits = []; for (let l = 0; l < 3; l++) { L.force(g, l); L.step(2); hits.push(g.rayHit(new V(g.eyeWorld.x, g.eyeWorld.y, g.eyeWorld.z + 30), new V(0, 0, -1), 100) > 0); } o.hits = hits; L.clear(); return o; });
  ok(misc.geoLeft === 0 && misc.geoLive > 0, 'dispose leaves the geometry count where it was (six machines through every level)', [misc.geoLive, misc.geoLeft]);
  ok(misc.bossFar === 2 && misc.bands1[1] > 0 && misc.bands2 <= 3, 'a raid boss far off is drawn at the far level, its plating part of the one mesh', [misc.bossFar, misc.bands1, misc.bands2]);
  ok(misc.kneel.state === 'stunned' && misc.kneel.core && misc.kneel.coreVis && misc.kneel.lod === 0, 'brought to its knees from 400 m it is drawn in full at once, core out', misc.kneel);
  ok(misc.hurt.limp > 0.9 && misc.hurt.lod === 2 && misc.dead.state === 'dead' && misc.dead.landed, 'a hurt machine limps and a dying one falls at the far levels', [misc.hurt, misc.dead]);
  ok(misc.cap0[0] === 5 && misc.cap0[1][0] === 1 && misc.cap1[0] === 2 && misc.cap1[1][0] === 1 && misc.cap1[2] <= 6 && misc.cap2[0] === false && misc.cap2[1] <= 3 && misc.freed[0] === 4 && misc.capBack === 0, 'baskets: the figures shown follow `caught` as one draw call near and middle; opened at the far level, they empty', misc);
  ok(misc.hits.every((x) => x), 'a bullet finds the eye at every level', misc.hits);

  // ---------------------------------------------------------------- 6. pictures: the three levels side by side, each kind, at 75 m and 195 m, dusk and night (and close, to see what each level is)
  const shoot = async (tag) => { for (const [name, o] of KINDS) { const k = await p.evaluate(([o]) => { const L = window.L; L.clear(); const ts = [0, 1, 2].map((l) => L.mk((l - 1) * 34, 0, o, l + 1)); L.step(40); ts.forEach((t, l) => { t.forceLod = l; }); L.step(3); return ts[0].k; }, [o]);
    for (const [key, d, fov] of [['75m', 75, 62], ['195m', 195, 62], ['close', 62, 50], ['195m_x4', 195, 16]]) { if (tag === 'night' && key === 'close') continue; await p.evaluate(([d, k, fov]) => { const L = window.L, G = window.__app.gfx; L.step(1); L.cam(0, 1.7, d * k, 0, (d > 100 ? 14 : 12) * k, 0, fov); G.renderer.shadowMap.needsUpdate = true; G.composer.render(1 / 60); G.composer.render(1 / 60); }, [d, k, fov]); await p.screenshot({ path: `${out}/lod_${tag}_${name}_${key}.png` }); } } };
  await shoot('dusk');
  // the line: six abreast on the skyline, forced to the far level, as a mass shot stages them
  const line = await p.evaluate(() => { const L = window.L; L.clear(); const n = L.n, ts = [0, 1, 2, 3, 4, 5].map((i) => L.mk((i - 2.5) * 30 - n.x, -120 + (i % 2) * 14 - n.z, { type: i % 3 === 1 ? 'gleaner' : 'pyre', lod: 2 }, i + 1)); L.step(60); L.cam(-n.x, 1.7, 125 - n.z, -n.x, 16, -120 - n.z, 40); const c = ts.reduce((s, t) => { const x = L.count(t); return [s[0] + x.calls, s[1] + x.tris]; }, [0, 0]), G = window.__app.gfx; G.composer.render(1 / 60); return { c, lods: ts.map((t) => t.lod) }; });
  await p.screenshot({ path: `${out}/lod_dusk_line_of_six.png` }); ok(line.c[0] <= 18 && line.c[1] <= 24000 && line.lods.every((l) => l === 2), 'a line of six spawned at the far level ({ lod: 2 }): 18 draw calls', line);
  await p.evaluate(() => window.__app.gfx.setEnv('night')); await p.waitForTimeout(1500); await shoot('night');
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})();
