// Peer-to-peer room test: two tabs connect with a room code over WebRTC, then raid together.
// Usage: node p2p.js            (local broker: `npx peerjs --port 9000 --path /`, game/public served on 8099)
//        BROKER=public node p2p.js   (uses the public PeerJS broker the deployed game uses)
const { chromium, devices } = require('playwright');
const PORT = process.env.PORT || 8099; const out = process.env.OUT || '/tmp'; const pub = process.env.BROKER === 'public';
let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
  const ctx = await b.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, userAgent: devices['iPhone 15 Pro'].userAgent });
  const errs = []; const mk = async (n) => { const p = await ctx.newPage(); p.on('console', (m) => { if ((m.type() === 'error' || /net handler/.test(m.text())) && !/404/.test(m.text())) errs.push(n + ': ' + m.text().slice(0, 300)); }); p.on('pageerror', (e) => errs.push(n + ' PAGEERROR ' + (e.stack || e.message).slice(0, 600))); await p.goto(`http://localhost:${PORT}/index.html?p=${n}&p2p=1${pub ? '' : '&sig=127.0.0.1:9000'}`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 }); await p.evaluate(() => { window.__app.save.reset(); window.__app.gfx.setQuality(0); }); return p; };
  const A = await mk('a'), B = await mk('b'); const W = (p, f, a, t = 60000) => p.waitForFunction(f, a, { timeout: t, polling: 100 }); const chip = (p) => p.evaluate(() => document.getElementById('coop').textContent);
  await W(A, () => /host or join/.test((document.getElementById('coop') || {}).textContent || '')); ok(true, 'chip offers a room', await chip(A));
  // wrong code first
  await B.tap('#coop'); await B.fill('.room-in', 'ZZZZ'); await B.tap('#room button:text-is("JOIN")'); await W(B, () => /No room with that code|Could not connect/.test(document.querySelector('.room-st').textContent)).then(async () => ok(true, 'unknown code is refused with a message', await B.evaluate(() => document.querySelector('.room-st').textContent)), () => ok(false, 'unknown code is refused'));
  await A.tap('#coop'); await A.tap('#room button:text-is("HOST A ROOM")'); await W(A, () => !!document.querySelector('.room-code')); const code = await A.evaluate(() => document.querySelector('.room-code').textContent); ok(/^[A-Z]{4}$/.test(code), 'host gets a four-letter code', code); await A.screenshot({ path: `${out}/p2p_code.png` });
  await B.fill('.room-in', code.toLowerCase()); await B.screenshot({ path: `${out}/p2p_join.png` }); await B.tap('#room button:text-is("JOIN")');
  await W(B, () => /Connected/.test(document.querySelector('.room-st').textContent)).then(() => ok(true, 'guest connects with the code (typed in lower case)'), async () => ok(false, 'guest connects', await B.evaluate(() => document.querySelector('.room-st').textContent)));
  await W(A, () => /Connected/.test(document.querySelector('.room-st').textContent)).then(() => ok(true, 'host sees the connection'), () => ok(false, 'host sees the connection'));
  await A.tap('#room button:text-is("BACK")'); await B.tap('#room button:text-is("BACK")'); ok(/1 other survivor/.test(await chip(A)) && /1 other survivor/.test(await chip(B)), 'both chips show the partner', [await chip(A), await chip(B)]);
  // B (the one who joined the room) starts the raid; A joins it
  await B.evaluate(() => { const a = window.__app, S = a.save.data; S.started = true; a.deploy(window.__dbg.MISSIONS[2]); }); await W(B, () => window.__app.mode === 'raid', null, 300000);
  await W(A, () => document.getElementById('coop').classList.contains('go')); ok(true, 'JOIN button appears', await chip(A)); await A.tap('#coop'); await W(A, () => window.__app.mode === 'raid', null, 300000);
  const info = (p) => p.evaluate(() => { const r = window.__app.raid, c = r.coop; return { seed: r.seed, host: c.isHost, ready: c.ready, partner: !!c.partner, failed: !!r.joinFailed, n: [r.tripods.length, r.rivals.length, r.drones.length] }; });
  const a = await info(A), g = await info(B); ok(a.ready && !a.host && !a.failed && g.host && g.partner && a.seed === g.seed && String(a.n) === String(g.n), 'joined the raid over the data channel', { a, g });
  await A.waitForTimeout(2500); const d = await A.evaluate(() => { const r = window.__app.raid; return r.coop.partner.net ? Math.hypot(r.coop.partner.pos.x - r.coop.partner.net[0], r.coop.partner.pos.z - r.coop.partner.net[2]) : -1; }); ok(d >= 0 && d < 1, 'partner avatar is live', d);
  const T = await Promise.all([A, B].map((p) => p.evaluate(() => window.__app.raid.tripods.map((t) => [t.pos.x, t.pos.z])))); ok(T[0].every((t, i) => Math.hypot(t[0] - T[1][i][0], t[1] - T[1][i][1]) < 8), 'tripods in step');
  const i = await A.evaluate(() => { const r = window.__app.raid; const v = r.rivals.find((x) => !x.dead); const i = r.rivals.indexOf(v); r.coop.reportHit('human', v, 900, v.pos, true, r.player.weapon.def); return i; });
  await W(B, (i) => window.__app.raid.rivals[i].dead, i, 20000).then(() => ok(true, 'guest hit lands on the host'), () => ok(false, 'guest hit lands on the host'));
  // the raid host closes the tab: the other player carries on
  await B.close(); await W(A, () => window.__app.raid.coop.isHost && !window.__app.raid.coop.partner, null, 40000).then(() => ok(true, 'partner disconnect is noticed and the raid carries on'), () => ok(false, 'partner disconnect is noticed'));
  ok(!errs.filter((e) => !/^b:/.test(e)).length, 'no console errors', errs.slice(0, 8));
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('TEST CRASH', e); process.exit(2); });
