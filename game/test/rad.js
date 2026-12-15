// Radiation under a Tripod: node rad.js (serve game/public on PORT)
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8099; let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra).slice(0, 300) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 852, height: 480 } }); const errs = []; p.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 400)));
  await p.goto(`http://localhost:${PORT}/index.html?p=rad${Date.now() % 100000}`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 });
  await p.evaluate(() => { const a = window.__app; a.save.reset(); const S = a.save.data; S.started = true; S.equip.w1 = 'w_carbine'; a.deploy(window.__dbg.MISSIONS[1]); });
  await p.waitForFunction(() => window.__app.mode === 'raid', null, { timeout: 300000 }); await p.waitForTimeout(800);
  const r = await p.evaluate(() => { const a = window.__app, r = a.raid, pl = r.player; a.mode = 'probe'; const T = r.tripods[0].constructor; for (const t of r.tripods) t.dispose(); r.tripods.length = 0; for (const e of [...r.rivals, ...r.drones]) e.update = () => {};
    const n = r.world.nodes[Math.floor(r.world.nodes.length / 2)]; const t = new T(r, { x: n.x, z: n.z, links: [] }, { id: 0, type: 'pyre' }); t.hold = { x: n.x, z: n.z, r: 4 }; t._see = () => 0; t.update = () => {}; r.tripods.push(t);
    const hips = t.hips.map((h) => [Math.round(h.x * 10) / 10, Math.round(h.z * 10) / 10]);
    const run = (dx, secs) => { pl.hp = pl.maxHp = 100; pl.bleed = 0; pl.dead = false; pl.pos.set(t.pos.x + dx, 0, t.pos.z); const h0 = pl.hp; for (let i = 0; i < secs * 30; i++) { r.update(1 / 30); a.input.endFrame(); } return Math.round((h0 - pl.hp) * 10) / 10; };
    const out = { hips, under: run(0, 2), warn: document.body.textContent.includes('RADIATION'), rad: r.rad, edge: run(9.5, 2), far: run(14, 2) };
    t.state = 'stunned'; out.stunned = run(0, 2); t.state = 'patrol'; pl.safe = true; out.safe = run(0, 2); pl.safe = false;
    pl.hp = pl.maxHp = 100; pl.pos.set(t.pos.x, 0, t.pos.z); let i = 0; for (; i < 30 * 30 && !pl.dead && !r.over; i++) { r.update(1 / 30); a.input.endFrame(); } out.dies = pl.dead || pl.downed || r.over; out.secs = Math.round(i / 30); return out; });
  ok(r.hips.filter((h) => h[1] > 0).length === 2 && r.hips.filter((h) => h[1] < 0).length === 1 && r.hips.some((h) => h[0] > 2 && h[1] > 0) && r.hips.some((h) => h[0] < -2 && h[1] > 0), 'two legs in front (left and right), one behind', r.hips);
  ok(r.under > 18 && r.under < 30 && r.warn, 'standing under a machine burns about 12 health a second and warns RADIATION', r.under);
  ok(r.edge > 4 && r.edge < r.under / 2, 'near the edge it is weaker', r.edge);
  ok(r.far === 0, 'a few metres further out there is none', r.far);
  ok(r.stunned === 0 && r.safe === 0, 'none from a stunned machine, none inside safe walls', [r.stunned, r.safe]);
  ok(r.dies && r.secs >= 6 && r.secs <= 12, 'staying underneath kills in under ten seconds or so', r.secs);
  console.log('errors:', errs.length ? errs : 'none'); if (errs.length) fails++; console.log(fails ? fails + ' FAILED' : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
