// Open-world smoke: one tab against the local game server. node test/open1.js  (needs wrangler dev on 8787 and public/ on 8099)
const { chromium, devices } = require('playwright');
const PORT = process.env.PORT || 8099; const out = process.env.OUT || '/tmp'; const SRV = process.env.SRV ? '&srv=' + process.env.SRV : ''; const KIND = { pve: !!process.env.PVE, quick: !!process.env.QUICK }; // (QUICK=1 PVE=1 for the other kinds of raid)
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, userAgent: devices['iPhone 15 Pro'].userAgent });
  const p = await ctx.newPage(); const errs = []; p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text().slice(0, 400)); }); p.on('pageerror', (e) => errs.push('PAGEERROR ' + (e.stack || e.message).slice(0, 900)));
  await p.goto(`http://localhost:${PORT}/index.html?p=s${Date.now() % 100000}${SRV}`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 });
  await p.tap('[data-a="open"]'); await p.waitForFunction(() => document.querySelector('.lobby .lob-maps') && !window.__app.lobby.busy, null, { timeout: 30000 }); await p.waitForTimeout(1500); await p.screenshot({ path: out + '/ow_lobby.png' });
  const t0 = Date.now(); await p.evaluate((k) => { Object.assign(window.__app.save.data.open, k); window.__app.deployOpen('reach', false); }, KIND);
  await p.waitForFunction(() => window.__app.mode === 'raid' || /went wrong/.test(document.getElementById('bootmsg').textContent), null, { timeout: 400000, polling: 500 });
  console.log('load ms', Date.now() - t0, await p.evaluate(() => document.getElementById('bootmsg').textContent));
  const info = await p.evaluate(() => { const r = window.__app.raid; if (!r) return null; const W = r.world, o = r.ow; return { mode: window.__app.mode, kind: [o.pve ? 'co-op' : 'pvp', o.quick ? 'quick' : 'full'], slice: o.slice, allHq: W.hqs.map((h) => [Math.round(h.x), Math.round(h.z)]), hqs: W.hqs.length, slot: o.slot, pos: [r.player.pos.x, r.player.pos.z], hq: [o.hq.x, o.hq.z], rivals: r.rivals.length, fac: [...new Set(r.rivals.map((v) => v.faction))], squads: r.squads.map((s) => s.members.length), plan: o.plan, drones: r.drones.length, loot: W.loot.length, ex: W.extracts.map((e) => [e.name, Math.round(e.x), Math.round(e.z)]), camps: Object.keys(W.camps), nodes: W.nodes.length, places: W.places.length, cols: W.cols.length, host: r.coop && r.coop.isHost, time: r.timeLeft, safe: r.player.safe, contracts: o.contracts.map((c) => c.text), inHq: r.rivals.filter((v) => W.hqAt(v.pos.x, v.pos.z, 2)).length, mem: window.__app.gfx.renderer.info.memory }; });
  console.log(JSON.stringify(info));
  await p.waitForTimeout(3000); await p.screenshot({ path: out + '/ow_hq1.png' });
  for (const yaw of [1.57, 3.14, 4.71]) { await p.evaluate((y) => { window.__app.raid.player.camYaw = y; }, yaw); await p.waitForTimeout(1200); await p.screenshot({ path: out + '/ow_hq_' + yaw + '.png' }); }
  console.log('render', JSON.stringify(await p.evaluate(() => window.__app.gfx.renderer.info.render)));
  console.log('errors', errs);
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
