// Edge-of-map screenshots: node edges.js <mission index...>   OUT=dir
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8099; const out = process.env.OUT || '/tmp'; const list = process.argv.slice(2).map(Number);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  for (const mi of list) { const p = await b.newPage({ viewport: { width: 852, height: 393 } }); p.on('pageerror', (e) => console.log('ERR', e.message));
    await p.goto(`http://localhost:${PORT}/index.html?p=edges`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 });
    await p.evaluate((mi) => { const a = window.__app; a.save.reset(); const S = a.save.data; S.started = true; S.equip.w1 = 'w_carbine'; a.gfx.setQuality(1); a.deploy(window.__dbg.MISSIONS[mi]); }, mi);
    await p.waitForFunction(() => window.__app.mode === 'raid', null, { timeout: 300000 }); await p.waitForTimeout(1200);
    const info = await p.evaluate(() => { const a = window.__app, r = a.raid, W = r.world; a.mode = 'probe'; r.player.maxHp = r.player.hp = 1e6; a.gfx.autoScale = false; for (const e of [...r.tripods, ...r.rivals, ...r.drones]) e.update = () => {}; document.querySelector('#hud') && (document.querySelector('#hud').style.opacity = 0.0);
      const H = W.half, xs = W.xs, zs = W.zs; window.__view = (x, z, yaw, pitch) => { const pl = r.player; pl.pos.set(x, 0, z); W.collide(pl.pos, 0.4, 0, 1.7); pl.camYaw = yaw; pl.h.yaw = yaw; pl.camPitch = pitch || 0; for (let i = 0; i < 30; i++) { r.update(1 / 60); a.input.endFrame(); } a.gfx.render(1 / 60, pl.pos); a.gfx.render(1 / 60, pl.pos); };
      return { H, xs, zs, biome: W.def.biome, water: !!W.def.water, places: W.places.length, cols: W.cols.length, calls: 0 }; });
    console.log(JSON.stringify(info)); const { H, xs, zs } = info; const mid = (a) => a[Math.floor(a.length / 2)];
    // camera yaw: forward = (sin yaw, cos yaw)
    const views = [['north_road', mid(xs), H - 16, 0], ['north_fence', mid(xs) + 30, H - 14, 0.5], ['east_road', H - 16, mid(zs), Math.PI / 2], ['west_fence', -H + 13, mid(zs) + 28, -Math.PI / 2 + 0.6], ['corner', H - 22, H - 22, Math.PI / 4], ['inland', 0, 0, 0.3]];
    for (const [name, x, z, yaw] of views) { await p.evaluate(([x, z, yaw]) => window.__view(x, z, yaw), [x, z, yaw]); await p.screenshot({ path: `${out}/edge_m${mi}_${name}.png` }); }
    await p.close(); }
  await b.close();
})();
