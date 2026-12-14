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
  await W(A, () => /1 connected/.test(document.querySelector('.room-st').textContent)).then(() => ok(true, 'host sees the connection'), () => ok(false, 'host sees the connection'));
  // more players: C and D join the same code, a fifth is turned away
  const join = async (p) => { await p.tap('#coop'); await p.fill('.room-in', code); await p.tap('#room button:text-is("JOIN")'); };
  const C = await mk('c'), D = await mk('d'), E = await mk('e'); await join(C); await W(C, () => /Connected/.test(document.querySelector('.room-st').textContent)); await join(D); await W(D, () => /Connected/.test(document.querySelector('.room-st').textContent));
  await W(A, () => /3 connected/.test(document.querySelector('.room-st').textContent)).then(() => ok(true, 'four players in the room'), () => ok(false, 'four players in the room'));
  await W(C, () => window.__app.net.peers().length === 3, null, 20000).then(async () => ok(true, 'a guest sees all three others through the room host', await chip(C)), () => ok(false, 'a guest sees all three others'));
  await join(E); await W(E, () => /full/.test(document.querySelector('.room-st').textContent), null, 30000).then(async () => ok(true, 'a fifth player is told the room is full', await E.evaluate(() => document.querySelector('.room-st').textContent)), async () => ok(false, 'fifth player refused', await E.evaluate(() => document.querySelector('.room-st').textContent)));
  await E.close(); await D.close(); await W(A, () => /2 connected/.test(document.querySelector('.room-st').textContent), null, 30000).then(() => ok(true, 'a player leaving frees a place'), () => ok(false, 'a player leaving frees a place'));
  await W(C, () => window.__app.net.peers().length === 2, null, 20000).then(() => ok(true, 'the others are told'), () => ok(false, 'the others are told'));
  for (const p of [A, B, C]) await p.tap('#room button:text-is("BACK")');
  // B (not the room host) starts the raid; A and C join it, so guest-to-guest traffic passes through A
  await B.evaluate(() => { const a = window.__app, S = a.save.data; S.started = true; a.deploy(window.__dbg.MISSIONS[2]); }); await W(B, () => window.__app.mode === 'raid', null, 300000);
  for (const p of [A, C]) { await W(p, () => document.getElementById('coop').classList.contains('go')); if (p === A) ok(true, 'JOIN button appears', await chip(A)); await p.tap('#coop'); await W(p, () => window.__app.mode === 'raid', null, 300000); }
  const info = (p) => p.evaluate(() => { const r = window.__app.raid, c = r.coop; return { me: window.__app.net.me, seed: r.seed, host: c.isHost, hostPeer: c.hostPeer, ready: c.ready, n: c.list.length, live: c.list.filter((x) => x.net).length, failed: !!r.joinFailed, ents: [r.tripods.length, r.rivals.length, r.drones.length] }; });
  await A.waitForTimeout(4000); const I = await Promise.all([A, B, C].map(info));
  ok(I[1].host && !I[0].host && !I[2].host && I.every((x) => x.ready && !x.failed && x.n === 2 && x.live === 2 && x.seed === I[1].seed && String(x.ents) === String(I[1].ents)), 'three players in one raid over data channels', I.map((x) => [x.host, x.ready, x.n, x.live]));
  // the last joiner is still compiling shaders for its first frames, so give its puppets a moment to catch up, then require them to stay close
  const gap = async () => { const T = await Promise.all([A, B, C].map((p) => p.evaluate(() => window.__app.raid.tripods.map((t) => [t.pos.x, t.pos.z])))); return [0, 2].map((k) => Math.max(...T[k].map((t, i) => Math.hypot(t[0] - T[1][i][0], t[1] - T[1][i][1])))); };
  let gp = await gap(), tries = 0; while (Math.max(...gp) > 4 && tries++ < 10) { await A.waitForTimeout(2000); gp = await gap(); } const g2 = []; for (let k = 0; k < 4; k++) { await A.waitForTimeout(2000); g2.push(Math.max(...await gap())); }
  ok(Math.max(...gp) <= 4 && Math.max(...g2) < 6, 'tripods in step for both guests, and they stay in step', { settleTries: tries, after: gp.map((x) => +x.toFixed(1)), next8s: g2.map((x) => +x.toFixed(1)) });
  const i = await C.evaluate(() => { const r = window.__app.raid; const v = r.rivals.find((x) => !x.dead); const i = r.rivals.indexOf(v); r.coop.reportHit('human', v, 900, v.pos, true, r.player.weapon.def); return i; });
  await W(B, (i) => window.__app.raid.rivals[i].dead, i, 20000).then(() => ok(true, 'a relayed guest hit lands on the raid host'), () => ok(false, 'a relayed guest hit lands on the raid host'));
  await W(A, (i) => window.__app.raid.rivals[i].dead, i, 20000).then(() => ok(true, 'and shows for the third player'), () => ok(false, 'and shows for the third player'));
  // the raid host closes the tab: one of the other two takes over
  await B.close(); await W(A, () => window.__app.raid.coop.list.length === 1, null, 60000); await W(C, () => window.__app.raid.coop.list.length === 1, null, 60000); await A.waitForTimeout(4000);
  const J = await Promise.all([A, C].map(info)); const want = [J[0].me, J[1].me].sort()[0]; ok(J.filter((x) => x.host).length === 1 && J.find((x) => x.host).me === want && J.find((x) => !x.host).hostPeer === want, 'raid host disconnect: one of the others takes over, the third follows', J.map((x) => [x.host, x.n]));
  ok(!errs.filter((e) => !/^[bde]:/.test(e)).length, 'no console errors', errs.slice(0, 8));
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('TEST CRASH', e); process.exit(2); });
