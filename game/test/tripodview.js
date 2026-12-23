// Tripod look-dev: node tripodview.js   OUT=dir  (serve game/public on PORT)
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8099; const out = process.env.OUT || '/tmp';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 852, height: 480 } }); p.on('pageerror', (e) => console.log('ERR', (e.stack || e.message).slice(0, 600))); p.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 300)); });
  await p.goto(`http://localhost:${PORT}/index.html?p=tview`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 });
  await p.evaluate((mi) => { const a = window.__app; a.save.reset(); const S = a.save.data; S.started = true; S.equip.w1 = 'w_carbine'; a.gfx.setQuality(1); a.deploy(window.__dbg.MISSIONS[mi]); }, +(process.env.MISSION || 1));
  await p.waitForFunction(() => window.__app.mode === 'raid', null, { timeout: 300000 }); await p.waitForTimeout(1000);
  await p.evaluate(() => { const a = window.__app, r = a.raid; a.mode = 'probe'; a.gfx.autoScale = false; document.querySelector('#hud').style.opacity = 0; r.player.maxHp = r.player.hp = 1e6;
    const T = r.tripods[0].constructor; for (const t of r.tripods) t.dispose(); r.tripods.length = 0; for (const e of [...r.rivals, ...r.drones]) e.update = () => {};
    const n = r.world.nodes[Math.floor(r.world.nodes.length / 2)]; window.__n = n;
    const A = new T(r, { x: n.x - 14, z: n.z, links: [] }, { id: 0, type: 'pyre', lod: 0 }), B = new T(r, { x: n.x + 14, z: n.z, links: [] }, { id: 1, type: 'gleaner', lod: 0 }); /* (lod: 0 — this is the near model's sheet; the far levels are test/tripodlod.js) */ for (const t of [A, B]) { t.yaw = 0; t.hold = { x: t.pos.x, z: t.pos.z, r: 4 }; t._see = () => 0; r.tripods.push(t); } if (B.model.captives) B.model.captives.forEach((m, i) => (m.visible = i % 2 === 0));
    r.player.pos.set(n.x, 0, n.z + 30);
    window.__cam = (x, y, z, tx, ty, tz, fov) => { for (let i = 0; i < 20; i++) { r.update(1 / 60); a.input.endFrame(); } const c = a.gfx.camera; c.fov = fov || 50; c.updateProjectionMatrix(); const R = a.gfx.render.bind(a.gfx); c.position.set(n.x + x, y, n.z + z); c.lookAt(n.x + tx, ty, n.z + tz); a.gfx.shake = 0; a.gfx.composer.render(1 / 60); a.gfx.renderer.shadowMap.needsUpdate = true; a.gfx.composer.render(1 / 60); }; });
  // SET=bosses swaps the pair for the variants (Colossus, Stormwalker, Reaper, Matriarch), ENVN=night relights the scene
  if (process.env.ENVN) { await p.evaluate((e) => window.__app.gfx.setEnv(e), process.env.ENVN); await p.waitForTimeout(1500); }
  const count = () => p.evaluate(() => window.__app.raid.tripods.map((t) => { let calls = 0, tris = 0; t.group.traverse((o) => { if (!o.isMesh || !o.visible || !o.geometry || o === t.cone || o === t.beam) return; let v = true; for (let q = o.parent; q; q = q.parent) if (!q.visible) v = false; if (!v) return; calls++; const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); }); return [t.variant || (t.boss ? 'matriarch' : t.type), calls, Math.round(tris)]; }));
  console.log('draw calls / triangles:', JSON.stringify(await count()));
  if (process.env.SET === 'bosses') {
    await p.evaluate(() => { const r = window.__app.raid, n = window.__n, T = r.tripods[0].constructor; for (const t of r.tripods) t.dispose(); r.tripods.length = 0;
      [['colossus', -45], ['stormwalker', -12], ['reaper', 16], [true, 46]].forEach(([b, x], i) => { const t = new T(r, { x: n.x + x, z: n.z, links: [] }, { id: i, boss: b, lod: 0 }); t.yaw = 0; t.hold = { x: t.pos.x, z: t.pos.z, r: 4 }; t._see = () => 0; r.tripods.push(t); }); r.player.pos.set(n.x, 0, n.z + 60); });
    console.log('draw calls / triangles:', JSON.stringify(await count()));
    for (const [name, ...v] of [['bosses_front', 0, 5, 78, 0, 16, 0, 60], ['colossus_ground', -45 + 6, 1.7, 30, -45, 20, 0, 62], ['stormwalker_ground', -12 + 5, 1.7, 26, -12, 17, 0, 60], ['reaper_ground', 16 - 5, 1.7, 26, 16, 17, 0, 60], ['matriarch_ground', 46 - 5, 1.7, 27, 46, 18, 0, 60], ['matriarch_below', 46 + 1, 1.2, 2.5, 46, 20, 0, 75], ['bosses_300m', 0, 3, 300, 0, 22, 0, 14]]) { await p.evaluate((v) => window.__cam(...v), v); await p.screenshot({ path: `${out}/tv_${name}.png` }); }
    await b.close(); return;
  }
  const shots = [['pyre_below', -14 + 0.6, 0.8, 1.5, -14, 17, 0, 75], ['pyre_inside', -14 - 3, 5, -2, -14 + 1.5, 16, 2.5, 62], ['gleaner_below', 14 + 0.6, 0.8, 1.5, 14, 16, 0, 75], ['gleaner_inside', 14 + 3.5, 5, -3, 14 - 1.5, 15.5, 1, 62], ['pyre_side', -14 - 26, 9, 2, -14, 13, 0, 50], ['both_300m', 0, 3, 300, 0, 14, 0, 12], ['both_front', 0, 6, 46, 0, 12, 0, 55], ['both_side', 52, 10, 4, 0, 11, 0, 55], ['pyre_close', -14 + 9, 19, 15, -14, 17, 0, 50], ['pyre_rear', -14 - 10, 22, -16, -14, 17, 0, 50], ['pyre_ground', -14 + 4, 1.7, 22, -14, 14, 0, 60], ['gleaner_close', 14 - 10, 19, 16, 14, 16.5, 0, 50], ['gleaner_rear', 14 + 9, 20, -17, 14, 15.5, -3, 50], ['gleaner_ground', 14 - 5, 1.7, 22, 14, 14, 0, 60]];
  for (const [name, ...v] of shots) { await p.evaluate((v) => window.__cam(...v), v); await p.screenshot({ path: `${out}/tv_${name}.png` }); }
  await b.close();
})();
