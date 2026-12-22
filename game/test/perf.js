// Performance probe: per mission, counts what the renderer has to draw and times the simulation step.
// Usage: node perf.js [mission indexes...]   (serve game/public on PORT, default 8099)
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8099; const list = process.argv.slice(2).map(Number); if (!list.length) list.push(0, 1, 2, 3);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  for (const mi of list) { const p = await b.newPage({ viewport: { width: 852, height: 393 } }); p.on('pageerror', (e) => console.log('ERR', e.message));
    await p.goto(`http://localhost:${PORT}/index.html?p=perf${process.env.NOBLEAK ? '&nobleak=1' : ''}`); /* NOBLEAK=1: without bleak.js's dressing, for a before/after on the same SEED */ await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 });
    await p.evaluate((mi) => { const a = window.__app; a.save.reset(); const S = a.save.data; S.started = true; S.equip.w1 = 'w_carbine'; a.gfx.setQuality(+(new URLSearchParams(location.search).get('q') || 1)); a.deploy(window.__dbg.MISSIONS[mi[0]], mi[1] ? { seed: mi[1] } : {}); }, [mi, +(process.env.SEED || 0)]);
    await p.waitForFunction(() => window.__app.mode === 'raid', null, { timeout: 300000 }); await p.waitForTimeout(1500);
    const r = await p.evaluate(() => { const a = window.__app, r = a.raid, g = a.gfx, R = g.renderer; a.mode = 'probe'; r.player.maxHp = r.player.hp = 1e6; g.autoScale = false;
      const out = { mission: r.mission.id, env: g.envName, tripods: r.tripods.length, rivals: r.rivals.length, drones: r.drones.length };
      const lights = {}; let meshes = 0, skinned = 0, casters = 0; g.scene.traverse((o) => { if (o.isLight) { const k = o.type + (o.castShadow ? '+shadow' : ''); lights[k] = (lights[k] || 0) + 1; } if (o.isMesh) { meshes++; if (o.isSkinnedMesh) skinned++; if (o.castShadow) casters++; } }); Object.assign(out, { lights, meshes, skinned, casters });
      R.info.autoReset = false; const views = [];
      for (let k = 0; k < 4; k++) { r.player.camYaw = k * Math.PI / 2; let sim = 0, ren = 0; const N = 40; R.info.reset();
        for (let i = 0; i < N; i++) { let t = performance.now(); r.update(1 / 60); a.input.endFrame(); sim += performance.now() - t; t = performance.now(); if (i === N - 8) R.info.reset(); if (i >= N - 8) { g.render(1 / 60, r.player.pos); R.getContext().finish(); ren += performance.now() - t; } }
        views.push({ calls: Math.round(R.info.render.calls / 8), tris: Math.round(R.info.render.triangles / 8), simMs: +(sim / N).toFixed(2), renMs: +(ren / 8).toFixed(1) }); }
      out.views = views; if (window.__shotAt !== false) { r.player.camYaw = 1; r.update(1 / 60); g.render(1 / 60, r.player.pos); g.render(1 / 60, r.player.pos); } out.programs = R.info.programs.length; out.geoms = R.info.memory.geometries; out.tex = R.info.memory.textures; return out; });
    console.log(JSON.stringify(r)); if (process.env.OUT) await p.screenshot({ path: `${process.env.OUT}/perf_m${mi}.png` }); await p.close(); }
  await b.close();
})();
