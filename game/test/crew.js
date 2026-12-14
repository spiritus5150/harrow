// Three-player co-op test: three tabs over the localhost BroadcastChannel transport.
// Usage: node crew.js   (serve game/public on PORT, default 8099)
const { chromium, devices } = require('playwright');
const PORT = process.env.PORT || 8099; const out = process.env.OUT || '/tmp';
let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
  const ctx = await b.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, userAgent: devices['iPhone 15 Pro'].userAgent });
  const errs = []; const mk = async (n) => { const p = await ctx.newPage(); p.on('console', (m) => { if ((m.type() === 'error' || /net handler/.test(m.text())) && !/404/.test(m.text())) errs.push(n + ': ' + m.text().slice(0, 300)); }); p.on('pageerror', (e) => errs.push(n + ' PAGEERROR ' + (e.stack || e.message).slice(0, 600))); await p.goto(`http://localhost:${PORT}/index.html?p=${n}`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 }); await p.evaluate(() => { window.__app.save.reset(); window.__app.gfx.setQuality(0); }); return p; };
  const A = await mk('a'), B = await mk('b'), C = await mk('c'); const all = [A, B, C];
  const W = (p, f, a, t = 120000) => p.waitForFunction(f, a, { timeout: t, polling: 100 }); const wait = (ms) => A.waitForTimeout(ms);
  await W(A, () => /2 other survivors/.test((document.getElementById('coop') || {}).textContent || '')); ok(true, 'chip counts two others', await A.evaluate(() => document.getElementById('coop').textContent));
  await A.evaluate(() => { const a = window.__app, S = a.save.data; S.started = true; S.stash = { a556: 200 }; S.equip.w1 = 'w_carbine'; S.plan = [{ id: 'a556', n: 60 }]; a.deploy(window.__dbg.MISSIONS[1]); }); await W(A, () => window.__app.mode === 'raid', null, 300000);
  const hard = (p) => p.evaluate(() => { const r = window.__app.raid; r.player.maxHp = r.player.hp = 1e6; });
  for (const p of [B, C]) { await W(p, () => document.getElementById('coop').classList.contains('go')); await p.tap('#coop'); await W(p, () => window.__app.mode === 'raid', null, 300000); await hard(p); }
  await hard(A); await A.evaluate(() => { const r = window.__app.raid; for (const T of r.tripods) T.pos.x += 0; });
  const info = (p) => p.evaluate(() => { const r = window.__app.raid, c = r.coop; return { me: window.__app.net.me, host: c.isHost, hostPeer: c.hostPeer, ready: c.ready, n: c.list.length, live: c.list.filter((x) => x.net).length, failed: !!r.joinFailed, ents: [r.tripods.length, r.rivals.length, r.drones.length], pos: [r.player.pos.x, r.player.pos.z] }; });
  await wait(3000); let I = await Promise.all(all.map(info));
  ok(I[0].host && !I[1].host && !I[2].host && I.every((x) => x.ready && !x.failed), 'one host, two guests', I.map((x) => [x.host, x.ready, x.failed]));
  ok(I.every((x) => x.n === 2 && x.live === 2), 'everyone sees two other runners', I.map((x) => [x.n, x.live]));
  ok(String(I[0].ents) === String(I[1].ents) && String(I[0].ents) === String(I[2].ents), 'same enemies for all three', I.map((x) => x.ents));
  ok(Math.hypot(I[1].pos[0] - I[2].pos[0], I[1].pos[1] - I[2].pos[1]) > 0.5, 'guests do not spawn on top of each other');
  const seen = await B.evaluate(() => window.__app.raid.coop.list.map((x) => [x.peer, x.pos.x, x.pos.z])); const where = Object.fromEntries(I.map((x) => [x.me, x.pos])); ok(seen.every((s) => where[s[0]] && Math.hypot(s[1] - where[s[0]][0], s[2] - where[s[0]][1]) < 1.5), 'a guest sees host and the other guest in the right places');
  ok(await A.evaluate(() => window.__app.net.pres.g.full === 0), 'raid is not full at three');
  await B.screenshot({ path: `${out}/crew_view.png` });
  // the second guest's bullet counts on the host and comes back to the first guest
  const i = await C.evaluate(() => { const r = window.__app.raid; const v = r.rivals.find((x) => !x.dead); const i = r.rivals.indexOf(v); r.coop.reportHit('human', v, 900, v.pos, true, r.player.weapon.def); return i; });
  await W(A, (i) => window.__app.raid.rivals[i].dead, i, 20000).then(() => ok(true, 'guest 2 kill lands on the host'), () => ok(false, 'guest 2 kill lands on the host'));
  await W(B, (i) => window.__app.raid.rivals[i].dead, i, 20000).then(() => ok(true, 'guest 1 sees it'), () => ok(false, 'guest 1 sees it'));
  // loot taken by one guest updates the other two
  const t = await B.evaluate(() => { const r = window.__app.raid; const i = r.world.loot.findIndex((l) => !l.dropped && l.items.length > 1 && l.kind !== 'weapon'); const c = r.world.loot[i]; c.opened = true; r.takeItem(c, 0); return { i, n: c.items.length }; });
  for (const [p, n] of [[A, 'host'], [C, 'other guest']]) await W(p, (t) => window.__app.raid.world.loot[t.i].items.length === t.n, t, 20000).then(() => ok(true, 'shared loot reaches the ' + n), () => ok(false, 'shared loot reaches the ' + n));
  // objective step from a guest reaches everyone
  const s0 = await A.evaluate(() => window.__app.raid.stepI); await C.evaluate(() => { const r = window.__app.raid; r.steps[r.stepI].done = true; r.stepI++; r.coop.sendStep(); });
  for (const p of [A, B]) await W(p, (s) => window.__app.raid.stepI === s + 1, s0, 20000).then(() => ok(true, 'step syncs'), () => ok(false, 'step syncs'));
  // one guest down: either of the others can revive; the specific player gets up
  await all[0].evaluate(() => { const r = window.__app.raid; for (const T of r.tripods) T.pos.x += 500; for (const v of r.rivals) v.pos.x += 500; for (const d of r.drones) d.pos.x += 500; });
  await C.evaluate(() => window.__app.raid.player.takeDamage(2e6, { type: 'bullet' })); ok(await C.evaluate(() => window.__app.raid.player.downed), 'guest 2 goes down');
  await W(B, () => window.__app.raid.coop.list.some((x) => x.downed), null, 20000); const cid = I[2].me;
  await B.evaluate((id) => { const c = window.__app.raid.coop; c.revive(c.partners.get(id)); }, cid); await W(C, () => !window.__app.raid.player.downed && !window.__app.raid.player.dead, null, 20000).then(() => ok(true, 'guest 1 revives guest 2'), () => ok(false, 'guest 1 revives guest 2'));
  await hard(C);
  ok(await B.evaluate(() => !window.__app.raid.player.downed) && await A.evaluate(() => !window.__app.raid.player.downed), 'nobody else is affected by the revive');
  // host leaves: exactly one of the two guests takes over, the other follows it
  await A.evaluate(() => { const r = window.__app.raid; for (const T of r.tripods) T.pos.x -= 500; for (const v of r.rivals) v.pos.x -= 500; }); await wait(3000);
  await A.evaluate(() => window.__app.raid.extract());
  await W(B, () => window.__app.raid.coop.list.length === 1, null, 30000); await W(C, () => window.__app.raid.coop.list.length === 1, null, 30000); await wait(4000);
  let J = await Promise.all([B, C].map(info)); const nh = J.filter((x) => x.host); const want = [J[0].me, J[1].me].sort()[0];
  ok(nh.length === 1 && nh[0].me === want, 'exactly one new host (lowest id)', J.map((x) => [x.me, x.host, x.hostPeer])); const g = J.find((x) => !x.host); ok(g && g.hostPeer === want, 'the other guest follows the new host');
  const [H, G] = J[0].host ? [B, C] : [C, B]; const tp = (p) => p.evaluate(() => { const r = window.__app.raid; return { T: r.tripods.map((t) => [t.pos.x, t.pos.z, t.puppet ? 1 : 0]), time: r.timeLeft }; });
  const h0 = await tp(H); await wait(8000); const h1 = await tp(H), g1 = await tp(G);
  ok(h1.T.every((t) => !t[2]) && g1.T.every((t) => t[2]), 'new host simulates, the guest still follows'); ok(h1.time < h0.time && Math.abs(h1.time - g1.time) < 4, 'clock runs and stays shared', [h0.time, h1.time, g1.time]);
  ok(h1.T.every((t, i) => Math.hypot(t[0] - g1.T[i][0], t[1] - g1.T[i][1]) < 8), 'tripods in step under the new host');
  // late joiner after the hand-over: the first host comes back in
  await W(A, () => !!document.querySelector('.result'), null, 60000); await A.evaluate(() => { window.__app.menus.clear(); window.__app.toHub(); });
  await W(A, () => document.getElementById('coop').classList.contains('go'), null, 30000).then(() => ok(true, 'the raid is joinable again under its new host'), () => ok(false, 'the raid is joinable again under its new host'));
  for (const p of [B, C]) await hard(p);
  await A.tap('#coop'); await W(A, () => window.__app.mode === 'raid', null, 300000); await wait(3000); if (await A.evaluate(() => !!window.__app.raid.joinFailed)) console.log('  join failed; host side:', JSON.stringify(await Promise.all([B, C].map((p) => p.evaluate(() => { const a = window.__app; return a.raid ? { mode: a.mode, host: a.raid.coop.isHost, n: a.raid.coop.list.length, over: a.raid.over, g: a.net.pres.g } : { mode: a.mode }; }))))); const K = await Promise.all(all.map(info)); ok(K.every((x) => x.n === 2 && x.ready && !x.failed) && K.filter((x) => x.host).length === 1, 'rejoined: three runners again, one host', K.map((x) => [x.n, x.host, x.failed]));
  for (const p of all) await p.evaluate(() => window.__app.raid.extract()); for (const p of all) await W(p, () => window.__app.mode === 'result', null, 60000); ok(true, 'all three extract');
  ok(!errs.length, 'no console errors', errs.slice(0, 8));
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('TEST CRASH', e); process.exit(2); });
