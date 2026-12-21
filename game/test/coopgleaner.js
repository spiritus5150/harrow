// Two-player collector test (grab, struggle, capture sync): two tabs in one browser context talk over the localhost BroadcastChannel transport.
// Usage: node coopgleaner.js   (serve game/public on PORT, default 8099)
const { chromium, devices } = require('playwright');
const PORT = process.env.PORT || 8099; const out = process.env.OUT || '/tmp';
let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
  const ctx = await b.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, userAgent: devices['iPhone 15 Pro'].userAgent });
  const errs = []; const mk = async (n) => { const p = await ctx.newPage(); p.on('console', (m) => { if ((m.type() === 'error' || /net handler/.test(m.text())) && !/404/.test(m.text())) errs.push(n + ': ' + m.text().slice(0, 300)); }); p.on('pageerror', (e) => errs.push(n + ' PAGEERROR ' + (e.stack || e.message).slice(0, 600))); await p.goto(`http://localhost:${PORT}/index.html?p=${n}`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 }); await p.evaluate(() => { window.__app.save.reset(); window.__app.gfx.setQuality(0); }); return p; };
  const A = await mk('a'), B = await mk('b');
  const W = (p, f, a, t = 120000) => p.waitForFunction(f, a, { timeout: t, polling: 100 });
  const wait = (ms) => A.waitForTimeout(ms);
  await W(A, () => /1 other survivor/.test((document.getElementById('coop') || {}).textContent || ''));
  await A.evaluate(() => { const a = window.__app, S = a.save.data; S.started = true; S.stash = { a556: 200 }; S.equip.w1 = 'w_carbine'; S.plan = [{ id: 'a556', n: 60 }]; a.gfx.setQuality(0); a.deploy(window.__dbg.MISSIONS[2]); });
  await W(A, () => window.__app.mode === 'raid', null, 300000);
  await W(B, () => document.getElementById('coop').classList.contains('go')); await B.evaluate(() => window.__app.gfx.setQuality(0)); await B.tap('#coop');
  await W(B, () => window.__app.mode === 'raid', null, 300000);
  await W(B, () => { const c = window.__app.raid.coop; return c && c.ready && c.partner; }); await W(A, () => !!window.__app.raid.coop.partner);
  // software GL renders two tabs far below real time: step the simulation on a timer so the timings mean something
  for (const p of [A, B]) await p.evaluate(() => { const a = window.__app; window.__pump = setInterval(() => { const r = a.raid; if (!r || r.disposed || a.mode !== 'raid') return; r.update(1 / 60); a.input.endFrame(); }, 16); });
  { const tl = (p) => p.evaluate(() => window.__app.raid.timeLeft); const a0 = await tl(A), b0 = await tl(B); await wait(4000); console.log('sim rate host/guest', ((a0 - await tl(A)) / 4).toFixed(2), ((b0 - await tl(B)) / 4).toFixed(2)); }
  const types = (p) => p.evaluate(() => window.__app.raid.tripods.map((t) => t.type + (t.tents ? ':' + t.tents.length : '')).join(','));
  const ta = await types(A), tb = await types(B); ok(ta === tb && /gleaner:/.test(tb) && /pyre/.test(tb), 'guest builds the same castes as the host', [ta, tb]);
  // host: freeze everything but the collector, park both players in the open, collector beside the guest
  const spot = await A.evaluate(() => { const r = window.__app.raid, W = r.world; const G = r.tripods.find((t) => t.type === 'gleaner'); window.__G = G; for (const t of r.tripods) if (t !== G) t.update = () => {}; for (const d of r.drones) d.update = () => {}; for (const v of r.rivals) v.update = () => {};
    let s = null; for (let k = 0; k < 400 && !s; k++) { const q = W.randomSpot(Math.random, (c) => c.road); if (!W.isIndoor(q.x, q.z) && Math.abs(q.x) < W.half - 70 && Math.abs(q.z) < W.half - 70) s = q; }
    const pl = r.player; pl.maxHp = pl.hp = 500; pl.pos.set(s.x - 60, 0, s.z - 40); W.collide(pl.pos, 0.4, 0, 1.7); return { x: s.x, z: s.z, id: G.id, caught: G.caught }; });
  await B.evaluate((s) => { const r = window.__app.raid, pl = r.player; pl.maxHp = pl.hp = 300; pl.pos.set(s.x + 14, 0, s.z + 6); window.__G = r.tripods.find((t) => t.id === s.id); }, spot);
  await W(A, (s) => { const pt = window.__app.raid.coop.partner; return Math.hypot(pt.pos.x - s.x - 14, pt.pos.z - s.z - 6) < 1.5; }, spot, 20000);
  const strike = () => A.evaluate((s) => { const r = window.__app.raid, G = window.__G, pt = r.coop.partner; G.pos.x = s.x; G.pos.z = s.z; for (let i = 0; i < 3; i++) { const L = G.legs[i]; G._ideal(i, L.foot); L.stepT = -1; } for (const t of [...G.tents, G.probeT]) t.init = false; G._release(false); G._probeEnd(0); G.grab.cd = 0; G.target = pt; G.lastKnown.copy(pt.pos); G.suspicion = 1; G.setState('hunt'); G._grabStart(pt); return G.grab.mode; }, spot);
  ok(await strike() === 'windup', 'host collector winds up on the guest');
  await W(B, () => window.__G.grab.mode === 'windup' || window.__G.grab.mode === 'reach', null, 8000).then(() => ok(true, 'guest sees the wind-up'), () => ok(false, 'guest sees the wind-up'));
  if (process.env.DBG) for (let i = 0; i < 16; i++) { await wait(500); console.log(JSON.stringify(await A.evaluate(() => { const G = window.__G, g = G.grab, pt = window.__app.raid.coop.partner; return [g.mode, +g.t.toFixed(1), +g.block.toFixed(2), G.state, !!pt.indoor, !!pt.grabbed, +g.tent.tip.distanceTo(pt.pos).toFixed(1), pt.downed, pt.dead]; })), JSON.stringify(await B.evaluate(() => { const G = window.__G, pl = window.__app.raid.player; return [G.grab.mode, !!pl.grabbed, G.grab.who === pl, G.grab.who && G.grab.who.name]; }))); }
  await W(B, () => window.__app.raid.player.grabbed === window.__G, null, 120000).then(() => ok(true, 'guest is seized on its own machine'), () => ok(false, 'guest is seized on its own machine'));
  await W(B, () => window.__app.raid.player.pos.y > 1.5, null, 30000).catch(() => {}); const up = await B.evaluate(() => { const pl = window.__app.raid.player, G = window.__G; return { y: +pl.pos.y.toFixed(1), tipD: +Math.hypot(G.grab.tent.tip.x - pl.pos.x, G.grab.tent.tip.z - pl.pos.z).toFixed(1), grip: G.grab.grip }; });
  ok(up.y > 1.5 && up.tipD < 2.5, 'guest is carried up on the claw', up); await B.screenshot({ path: `${out}/coopg_seized.png` });
  ok(await A.evaluate(() => { const r = window.__app.raid; return window.__G.grab.who === r.coop.partner && r.coop.partner.grabbed === window.__G; }), 'host holds the guest avatar');
  // guest struggles: taps go to the host as 'esc'
  await B.evaluate(() => { const a = window.__app; window.__tap = setInterval(() => { a.input.pressed.fire = true; }, 90); window.__tap2 = setInterval(() => { const r = a.raid, pl = r.player; if (pl.grabbed && r.coop) r.coop.send('esc', { id: pl.grabbed.id, a: 9 }, r.coop.hostPeer); }, 250); });
  await W(B, () => !window.__app.raid.player.grabbed && window.__app.raid.player.pos.y <= 0.01, null, 60000).then(() => ok(true, 'guest taps tear it loose and it lands'), async () => ok(false, 'guest taps tear it loose and it lands', [await A.evaluate(() => { const G = window.__G, g = G.grab, pt = window.__app.raid.coop.partner; return [g.mode, Math.round(g.grip), G.state, !!pt.grabbed, +pt.pos.y.toFixed(2)]; }), await B.evaluate(() => { const pl = window.__app.raid.player, W = window.__app.raid.world; return [!!pl.grabbed, !!pl.caged, +pl.pos.y.toFixed(2), +(pl.vy || 0).toFixed(1), W.floorAt(pl.pos.x, pl.pos.z, pl.pos.y), pl.gripSeen, pl.dead, pl.downed, window.__app.mode]; })]));
  const st = await B.evaluate(() => { clearInterval(window.__tap); clearInterval(window.__tap2); const pl = window.__app.raid.player; return { hp: Math.round(pl.hp), dead: pl.dead }; }); ok(!st.dead && st.hp > 200, 'guest survives the drop', st);
  ok(await A.evaluate(() => window.__G.grab.mode === 'idle' && !window.__app.raid.coop.partner.grabbed), 'host grip is released');
  // second strike, no struggle: caged
  await B.evaluate((s) => { const pl = window.__app.raid.player; pl.pos.set(s.x + 14, 0, s.z + 6); }, spot); await wait(600);
  await strike(); await W(B, () => !!window.__app.raid.player.caged, null, 90000).then(() => ok(true, 'guest that does not struggle is shut in the basket, alive'), () => ok(false, 'guest that does not struggle is shut in the basket, alive'));
  const c2 = await A.evaluate(() => ({ c: window.__G.caught, held: window.__G.inCage.length, caged: !!window.__app.raid.coop.partner.caged, sees: window.__G._see(window.__app.raid.coop.partner, 0.1) })); ok(c2.c === spot.caught + 1 && c2.held === 1 && c2.caged && c2.sees === 0, 'host holds the guest in the cage and stops hunting it', [spot.caught, c2]);
  await wait(800); const cg = await B.evaluate(() => { const pl = window.__app.raid.player; return { y: +pl.pos.y.toFixed(1), dead: pl.dead, t: Math.round(pl.cageT), label: document.querySelector('#prog span').textContent }; }); ok(cg.y > 8 && !cg.dead && cg.t > 30 && /CAGED/.test(cg.label), 'guest rides in the basket with a countdown', cg); await B.screenshot({ path: `${out}/coopg_caged.png` });
  // attention is shared
  await A.evaluate(() => { window.__app.raid.x.attention = 40; window.__app.raid.x.quietT = 60; }); await W(B, () => window.__app.raid.x.attention >= 38 && window.__app.raid.x.tier === 1, null, 8000).then(() => ok(true, 'guest sees the host\'s attention level'), () => ok(false, 'guest sees the host\'s attention level'));
  // the host cuts them out with a stun
  await A.evaluate(() => { window.__r0 = window.__app.raid.rescued; window.__G.stun(); });
  await W(B, () => { const pl = window.__app.raid.player; return !pl.caged && pl.pos.y <= 0.01; }, null, 20000).then(() => ok(true, 'host stuns the collector: the guest drops out of the basket'), () => ok(false, 'host stuns the collector: the guest drops out of the basket'));
  const fr = await B.evaluate(() => { const r = window.__app.raid, pl = r.player; return { dead: pl.dead, hp: Math.round(pl.hp), rescued: r.rescued, civs: r.x.civs.length, over: r.over }; }); const hr = await A.evaluate(() => ({ caught: window.__G.caught, rescued: window.__app.raid.rescued - window.__r0, caged: !!window.__app.raid.coop.partner.caged }));
  ok(!fr.dead && !fr.over && fr.hp > 100 && hr.caught === 0 && !hr.caged && hr.rescued === spot.caught && fr.rescued === spot.caught, 'guest survives; the other captives are counted as rescued on both machines', [fr, hr]);
  // caged again and nobody comes: the lid closes
  await A.evaluate(() => { const G = window.__G; G.setState('patrol'); G.t = 0; }); await B.evaluate((s) => { const pl = window.__app.raid.player; pl.hp = pl.maxHp; pl.pos.set(s.x + 14, 0, s.z + 6); }, spot); await wait(800);
  await strike(); await W(B, () => !!window.__app.raid.player.caged, null, 90000).catch(() => {}); await B.evaluate(() => { window.__app.raid.player.cageT = 0.5; });
  await W(B, () => { const r = window.__app.raid; return !r || r.over; }, null, 15000).then(() => ok(true, 'nobody opens the basket in time: the guest is taken'), () => ok(false, 'nobody opens the basket in time: the guest is taken'));
  await W(B, () => /TAKEN/.test(document.body.innerText), null, 20000).then(() => ok(true, 'the guest wakes to the TAKEN screen (captivity follows)'), () => ok(false, 'the guest wakes to the TAKEN screen (captivity follows)'));
  await B.screenshot({ path: `${out}/coopg_taken.png` });
  ok(errs.length === 0, 'no console errors', errs.slice(0, 4));
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})();
