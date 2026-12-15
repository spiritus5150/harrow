// Smoke test + screenshots of a free-roam map. Usage: MAP=forest node roammap.js
const { chromium, devices } = require('playwright');
const PORT = process.env.PORT || 8099, out = process.env.OUT || '/tmp', MAP = process.env.MAP || 'reach';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, userAgent: devices['iPhone 15 Pro'].userAgent });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 500))); p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.goto(`http://localhost:${PORT}/index.html?p=map${MAP}`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 });
  const t0 = Date.now(); await p.evaluate((m) => { window.__app.gfx.setQuality(1); window.__app.save.data.roam = { xp: 99999 }; window.__app.deployRoam({ map: m }); }, MAP); await p.waitForFunction(() => window.__app.mode === 'raid', null, { timeout: 300000 });
  const info = await p.evaluate(() => { const r = window.__app.raid, W = r.world, g = r.gfx.renderer.info; const stuck = r.rivals.filter((v) => !W.nearestFree || false).length; return { map: r.def.name, load: 0, rivals: r.rivals.length, squads: r.squads.length, plan: r.ow.plan.length, drones: r.drones.length, loot: W.loot.length, hqs: W.hqs.length, extracts: W.extracts.length, camps: Object.keys(W.camps).length, places: W.places.length, sectors: W.sectorMeshes.length, safe: r.player.safe }; });
  info.load = Date.now() - t0; console.log(JSON.stringify(info));
  await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/map_${MAP}_hq.png` });
  const shots = [[0, 0, 0.6], [120, -60, 2.2], [-300, 100, 4], [-200, -250, 1], [300, 60, 3.6], [330, 300, 5.2], [10, 300, 0]];
  for (let i = 0; i < shots.length; i++) { const [x, z, yaw] = shots[i]; await p.evaluate(([x, z, yaw]) => { const r = window.__app.raid, W = r.world; const f = W.nearestFree(x, z) || [x, z]; r.player.pos.set(f[0], 0, f[1]); r.player.camYaw = yaw; r.player.safe = true; r.player.hp = 100; for (const v of r.rivals) v.puppet = true; }, [x, z, yaw]); await p.waitForTimeout(1800); await p.screenshot({ path: `${out}/map_${MAP}_${i}.png` }); }
  const perf = await p.evaluate(() => { const r = window.__app.raid, i = r.gfx.renderer.info; return { calls: i.render.calls, tris: i.render.triangles }; }); console.log(JSON.stringify(perf));
  // AI walks: let it run and count Scavengers that moved
  const a = await p.evaluate(() => { const r = window.__app.raid; for (const v of r.rivals) v.puppet = false; return r.rivals.map((v) => [v.pos.x, v.pos.z]); }); await p.waitForTimeout(25000);
  const moved = await p.evaluate((a) => window.__app.raid.rivals.filter((v, i) => Math.hypot(v.pos.x - a[i][0], v.pos.z - a[i][1]) > 3).length, a); console.log('scavengers that moved more than 3 m in 25 s:', moved, 'of', a.length);
  console.log('errors:', errs.length ? errs : 'none'); await b.close(); process.exit(errs.length ? 1 : 0);
})();
