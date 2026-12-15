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
    const A = new T(r, { x: n.x - 14, z: n.z, links: [] }, { id: 0, type: 'pyre' }), B = new T(r, { x: n.x + 14, z: n.z, links: [] }, { id: 1, type: 'gleaner' }); for (const t of [A, B]) { t.yaw = 0; t.hold = { x: t.pos.x, z: t.pos.z, r: 4 }; t._see = () => 0; r.tripods.push(t); } if (B.model.captives) B.model.captives.forEach((m, i) => (m.visible = i % 2 === 0));
    r.player.pos.set(n.x, 0, n.z + 30);
    window.__cam = (x, y, z, tx, ty, tz, fov) => { for (let i = 0; i < 20; i++) { r.update(1 / 60); a.input.endFrame(); } const c = a.gfx.camera; c.fov = fov || 50; c.updateProjectionMatrix(); const R = a.gfx.render.bind(a.gfx); c.position.set(n.x + x, y, n.z + z); c.lookAt(n.x + tx, ty, n.z + tz); a.gfx.shake = 0; a.gfx.composer.render(1 / 60); a.gfx.renderer.shadowMap.needsUpdate = true; a.gfx.composer.render(1 / 60); }; });
  const shots = [['both_front', 0, 6, 46, 0, 12, 0, 55], ['both_side', 52, 10, 4, 0, 11, 0, 55], ['pyre_close', -14 + 9, 19, 15, -14, 17, 0, 50], ['pyre_rear', -14 - 10, 22, -16, -14, 17, 0, 50], ['pyre_ground', -14 + 4, 1.7, 22, -14, 14, 0, 60], ['gleaner_close', 14 - 10, 19, 16, 14, 16.5, 0, 50], ['gleaner_rear', 14 + 9, 20, -17, 14, 15.5, -3, 50], ['gleaner_ground', 14 - 5, 1.7, 22, 14, 14, 0, 60]];
  for (const [name, ...v] of shots) { await p.evaluate((v) => window.__cam(...v), v); await p.screenshot({ path: `${out}/tv_${name}.png` }); }
  await b.close();
})();
