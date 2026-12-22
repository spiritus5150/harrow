// Frame cost on the Reach (HQ Defense map): draw calls, triangles, render and simulation time at four spots.
// Usage: PORT=8113 node test/perfreach.js
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8099;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 852, height: 480 }, deviceScaleFactor: 1 }); p.on('pageerror', (e) => console.log('PAGEERROR', (e.stack || e.message).slice(0, 300)));
  await p.goto(`http://localhost:${PORT}/index.html?p=pr${Date.now() % 1e5}`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 });
  await p.evaluate(() => { const a = window.__app; a.save.reset(); a.save.data.started = true; a.gfx.setQuality(1); a.deployRoam({ map: 'reach', seed: 424242 }); });
  await p.waitForFunction(() => window.__app.mode === 'raid', null, { timeout: 400000 }); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => { const a = window.__app, r = a.raid, W = r.world, g = a.gfx, pl = r.player; a.mode = 'probe'; g.autoScale = false; pl.maxHp = pl.hp = 1e6; const out = [];
    let bl = 0; const B = W.bleak; if (B) { const u = B.update.bind(B); B.update = (dt, rr) => { const t = performance.now(); u(dt, rr); bl += performance.now() - t; }; }
    const spots = [[pl.pos.x, pl.pos.z], [0, 0], [W.half * 0.5, W.half * 0.4], [-W.half * 0.5, -W.half * 0.3]];
    for (const [x, z] of spots) { const f = W.nearestFree(x, z) || [x, z]; pl.pos.set(f[0], 0, f[1]); for (let i = 0; i < 30; i++) { r.update(1 / 60); a.input.endFrame(); pl.hp = 1e6; g.render(1 / 60, pl.pos); }
      let sim = 0, ren = 0; const N = 20; bl = 0; for (let i = 0; i < N; i++) { let t = performance.now(); r.update(1 / 60); a.input.endFrame(); sim += performance.now() - t; t = performance.now(); g.render(1 / 60, pl.pos); g.renderer.getContext().finish(); ren += performance.now() - t; }
      const info = g.renderer.info; out.push({ calls: info.render.calls, tris: info.render.triangles, simMs: +(sim / N).toFixed(2), bleakMs: +(bl / N).toFixed(3), renMs: +(ren / N).toFixed(1) }); }
    return { out, geoms: g.renderer.info.memory.geometries, tex: g.renderer.info.memory.textures }; });
  console.log(JSON.stringify(r)); await b.close();
})();
