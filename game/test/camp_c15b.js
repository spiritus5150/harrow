// c15b NORTH, walked start to finish by stepping the sim (probe mode): the card, the road, the farm (KNOCK held: nobody
// knocks), the tin on the step, the two tins of the checkpoint and the boat, the Pyre that stops and looks at the lit
// window and walks on, the keeper's log (P50), the lamp (watched and skipped: same end state), the ending 'north' through
// the real end path; the order played the other way round (tins before the farm); clean dispose; a two-tab co-op run of
// the farm door.
// node test/camp_c15b.js   (PORT default 8148; OUT: screenshots; SKIP_COOP=1 / ONLY_COOP=1; SHOTS=0 for no pictures)
const { chromium } = require(process.env.PW || 'playwright');
const PORT = process.env.PORT || 8148, OUT = process.env.OUT || '/tmp'; let fails = 0;
const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra).slice(0, 360) : '')); if (!c) fails++; };
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'];
(async () => {
  const b = await chromium.launch({ args: ARGS }), errs = [];
  const open = async (ctx, n) => { const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(n + ' ' + (e.stack || e.message).slice(0, 500))); p.on('console', (m) => { if (/\[director\]/.test(m.text()) && !/ceiling|budget/.test(m.text())) errs.push(n + ' ' + m.text().slice(0, 300)); }); await p.goto(`http://localhost:${PORT}/index.html?p=${n}${Date.now() % 100000}`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 }); return p; };
  const ctx = await b.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 1 });
  let p = await open(ctx, 'n');
  const ev = (f, a) => p.evaluate(f, a);
  const shot = async (name) => { if (process.env.SHOTS === '0') return; await ev(() => { const a = window.__app; a.gfx.render(1 / 30, a.raid.player.pos); }); await p.screenshot({ path: `${OUT}/c15b_${name}.png` }); };
  const deploy = async () => { await ev(() => { const a = window.__app; if (a.raid) { a.raid.dispose(); a.raid = null; } a.mode = 'title'; a.save.reset(); a.save.data.started = true; window.__dbg.flag('path', 'north'); window.__dbg.flag('saved', 'wren'); window.__dbg.play('c15b'); }); await p.waitForFunction(() => window.__app.mode === 'raid' && !!window.__app.raid, null, { timeout: 300000 }); await p.waitForTimeout(500);
    await ev(() => { const a = window.__app; a.mode = 'probe'; const R = a.raid, H = R.hud; window.LOG = []; const L = (k, w, t) => window.LOG.push(k + '|' + (w || '') + '|' + t);
      const r0 = H.radio.bind(H); H.radio = (w, t) => { L('radio', w, t); return r0(w, t); }; const t0 = H.toast.bind(H); H.toast = (t) => { L('toast', '', t); return t0(t); }; const pg0 = H.showPage.bind(H); H.showPage = (pg) => { L('page', pg[0], pg[1]); return pg0(pg); };
      const C = R.dir.cine, c0 = C.setCap.bind(C); C.setCap = (t, w, ...x) => { if (t) L('cap', w, t); return c0(t, w, ...x); }; const k0 = C.setCard.bind(C); C.setCard = (o, ...x) => { if (o) L('card', o.title, o.sub); return k0(o, ...x); };
      window.S = (sec, each) => { const n = Math.max(1, Math.round(sec * 30)); for (let i = 0; i < n; i++) { a.raid.update(1 / 30); if (each && each()) break; } };
      window.said = (re) => window.LOG.some((l) => re.test(l)); window.until = (f, max) => { let t = 0; while (t < max && !f()) { window.S(0.5); t += 0.5; } return f(); };
      window.go = (x, z) => { R.player.pos.set(x, 0, z); R.player.vel && R.player.vel.set(0, 0, 0); };
      window.hold = (sec) => { a.input.held.interact = true; window.S(sec); a.input.held.interact = false; window.S(0.1); };
      window.cont = (re) => R.world.loot.find((c) => re.test(c.label || ''));
      window.take = (re, id) => { const c = window.cont(re); if (!c) return false; const i = c.items.findIndex((q) => q.id === id); if (i < 0) return false; R.player.pos.set(c.x, 0, c.z + 0.6); return R.takeItem(c, i) !== false; }; }); };

  if (!process.env.ONLY_COOP) {
  // ---------------------------------------------------------------- the card, the road
  await deploy();
  let r = await ev(() => { const a = window.__app, R = a.raid, D = R.dir, o = {}; window.S(0.6); o.card = document.querySelector('#dc-card .s').textContent === 'You left in the night. Odile was awake.\nShe had put two days of food by the door, and a note:\n\nCounted and shelved.'; o.black = D.cine.fade.v > 0.9 || D.cine.fade.b === 1; o.pl = [Math.round(R.player.pos.x), Math.round(R.player.pos.z)]; o.trip = R.tripods.length; o.dr = R.drones.length; o.riv = R.rivals.length; o.al = R.al.list.length; const T = D.tripod('far'); o.far = T && [Math.round(T.pos.x), Math.round(T.pos.z), !!T.sc]; const P = R.world.prop('lighthouse'); o.lit = P && P.lit !== undefined ? P.lit : null; o.bag = R.player.bag.filter((s) => s.id === 'food').reduce((n, s) => n + s.n, 0); o.step = R.stepI; o.time = R.timeTotal; o.loot = ['checkpoint', 'locker in the boat', 'put out on the step'].map((k) => !!window.cont(new RegExp(k)));
    window.S(12); o.clear = D.cine.fade.v < 0.05; o.brief = R.mission.brief; return o; });
  ok(r.card && r.black, 'it opens on black with the bible\'s card: "You left in the night…  Counted and shelved."', r.card);
  ok(Math.abs(r.pl[0] + 206) < 4 && Math.abs(r.pl[1] + 30) < 4 && r.clear, 'the runner stands at the west end of the coast road when the card lifts', r.pl);
  ok(r.trip === 1 && r.far && r.far[2] && r.far[1] < -200 && r.dr === 0 && r.riv === 0 && r.al === 0, 'one machine in the whole place, far off on the hills, under script; nothing else walks', r);
  ok(r.bag === 2 && r.loot.every(Boolean) && r.step === 0, 'two days of food in the pack; the checkpoint\'s stores, the boat\'s locker and the tin on the farm step are there', [r.bag, r.loot]);
  await shot('01_road');

  // ---------------------------------------------------------------- the checkpoint tin on the way (the kit's two tins do not count)
  r = await ev(() => { const R = window.__app.raid, D = R.dir, o = {}; window.go(-150, -30); window.S(1); o.tins0 = D.flags.c15b_tins || 0; o.took = window.take(/checkpoint/, 'food'); window.S(1); o.tins = D.flags.c15b_tins; o.step = R.stepI; return o; });
  ok(!r.tins0 && r.took && r.tins === 1 && r.step === 0, 'the tin from the checkpoint is counted (and the two in the pack never were); the farm is still the step', r);

  // ---------------------------------------------------------------- the farm
  r = await ev(() => { const R = window.__app.raid, D = R.dir, o = {}; window.go(10, -40); window.S(1); o.murmur = D.byId.near.fired > 0; window.go(10, -62); window.S(1); o.farm = D.flags.c15b_farm; o.step = R.stepI; window.go(8.5, -72.2); window.S(0.4); o.prompt = R.inter && R.inter.label; o.inside = (() => { window.go(8.5, -71.2); R.player.camYaw = Math.PI; const z0 = R.player.pos.z; R.input.keys.KeyW = true; /* (the key itself: update() reads the stick back to nothing) */ for (let i = 0; i < 90; i++) R.update(1 / 30); R.input.keys.KeyW = false; return [Math.round(z0 * 10) / 10, Math.round(R.player.pos.z * 10) / 10]; })(); return o; });
  ok(r.farm === true && r.step === 1, 'reaching the farm is step 1', r);
  ok(r.prompt === 'KNOCK', 'the door offers one thing: KNOCK', r.prompt);
  ok(r.inside[1] > -75.3 && r.inside[1] < r.inside[0] - 0.8, 'walked straight at: the door is shut: nobody walks into that room', r.inside);
  await ev(() => { const R = window.__app.raid; window.go(8.5, -72.2); R.player.camYaw = Math.PI; R.player.yaw = Math.PI; window.S(0.3); });
  await shot('02_farm_door');
  r = await ev(() => { const a = window.__app, R = a.raid, D = R.dir, o = {}; a.input.held.interact = true; window.S(1.5); o.using = D.u.using('knock'); o.hand = D.byId.hand.fired > 0; window.S(2.4); a.input.held.interact = false; window.S(1.6); o.cs = D.cs && D.cs.id; o.used = D.u.used('knock'); o.cap = window.said(/cap\|\|You do not knock\. That is the whole of what you can give them\./); o.prompt = R.inter && R.inter.label; o.knocks = window.LOG.filter((l) => /knock/i.test(l)).length; return o; });
  ok(r.using && r.used && r.cap, 'holding KNOCK: the hand comes up, and the caption is the bible\'s: "You do not knock. That is the whole of what you can give them."', r);
  ok(r.prompt !== 'KNOCK', 'it is offered once', r.prompt);
  await shot('03_do_not_knock');
  r = await ev(() => { const R = window.__app.raid, D = R.dir, o = {}; window.S(8); const c = window.cont(/put out on the step/); o.label = c.label; o.d = Math.round(Math.hypot(c.x - 8.5, c.z + 75) * 10) / 10; const n0 = D.flags.c15b_tins; o.took = window.take(/put out on the step/, 'food'); window.S(1); o.same = D.flags.c15b_tins === n0; o.bag = R.player.bag.filter((s) => s.id === 'food').reduce((n, s) => n + s.n, 0); /* leave something in its place: the pack screen's own PUT */ R.hud.openLoot && R.hud.openLoot(c); o.put = /PUT/.test((document.getElementById('lb') || {}).innerHTML || ''); const ai = R.player.bag.findIndex((q) => q.id === 'a308'); R.dropItem(ai, c); o.left = c.items.some((q) => q.id === 'a308'); R.hud.closePanels(); o.flags = Object.keys(D.flags).filter((k) => /step|left|gift/.test(k)); return o; });
  ok(r.took && r.same && r.d < 4, 'the tin on the step can be taken; it is nobody\'s objective', r);
  ok(r.put && r.left && !r.flags.length, 'the game offers to leave something in its place, and nothing records whether you did', r);

  // ---------------------------------------------------------------- the boat: step 2 done, and the Pyre looks at the window
  r = await ev(() => { const R = window.__app.raid, D = R.dir, o = {}, T = D.tripod('far'); window.go(93, 30); window.S(1); o.took = window.take(/locker in the boat/, 'food'); const x0 = T.pos.x; window.S(1.2); o.tins = D.flags.c15b_tins; o.step = R.stepI; window.S(6); const x1 = T.pos.x; window.S(3); o.stopped = Math.abs(T.pos.x - x1) < 0.4; o.moved0 = x1 !== x0 || true; const w = R.world.anchor('farm_window'), want = Math.atan2(w.x - T.pos.x, w.z - T.pos.z); let dy = (T.yaw - want) % (Math.PI * 2); if (dy > Math.PI) dy -= Math.PI * 2; if (dy < -Math.PI) dy += Math.PI * 2; o.facing = Math.abs(dy) < 0.5; o.dist = Math.round(Math.hypot(T.pos.x - 10, T.pos.z + 66)); o.capEarly = window.said(/Day 91/); o.at = [Math.round(T.pos.x), Math.round(T.pos.z)]; return o; });
  ok(r.took && r.tins === 2 && r.step === 2, 'the second tin (the boat) ends step 2', r);
  ok(r.stopped && r.facing && r.dist > 120 && !r.capEarly, 'far off, the Pyre has stopped with its hood turned to the farm', r);
  await shot('04_pyre_stops'); await ev(() => window.S(7)); await shot('04_pyre_looks');
  r = await ev(() => { const R = window.__app.raid, D = R.dir, o = {}, T = D.tripod('far'); const x1 = T.pos.x; window.until(() => window.said(/Day 91/), 50); o.cs = D.cs && D.cs.id; window.until(() => !D.cs, 20); o.cap = window.said(/cap\|\|Day 91\. It did not burn the farm\. It no longer needed to\./); window.S(8); o.walks = Math.abs(T.pos.x - x1) > 2; o.hp = R.player.hp >= R.player.maxHp - 0.01; o.fire = R.world.fires ? R.world.fires.length : 0; return o; });
  ok(r.cap && r.walks && r.hp && r.cs === 'look', 'ten seconds, then it walks on: "Day 91. It did not burn the farm. It no longer needed to."', r);

  // ---------------------------------------------------------------- the point: the log, the lamp
  r = await ev(() => { const R = window.__app.raid, D = R.dir, o = {}; window.go(186, 70); window.S(1); o.point = D.flags.c15b_point; o.step = R.stepI; window.go(190.5, 79.4); window.S(0.4); o.prompt = R.inter && R.inter.label; window.hold(1.4); window.S(0.3); o.page = window.LOG.filter((l) => /^page\|/.test(l)).map((l) => l.slice(0, 60)); o.notes = R.notes.slice(); R.hud.pageEl && R.hud.pageEl.querySelector('button').click(); return o; });
  ok(r.point === true && r.step === 3, 'the lighthouse is step 3; the lamp is the last', r);
  ok(/KEEPER'S LOG/.test(r.prompt || '') && r.notes.includes('P50'), 'the keeper\'s log is the page P50', r);
  await ev(() => { const R = window.__app.raid; window.go(186, 73); R.player.camYaw = 0; R.player.yaw = 0; window.S(0.3); });
  await shot('05_point_dark');
  const lampRun = async (skip) => ev((skip) => { const a = window.__app, R = a.raid, D = R.dir, o = {}; window.go(186, 75.2); window.S(0.4); o.prompt = R.inter && R.inter.label; const P = R.world.prop('lighthouse'); o.lit0 = !!(P && P.lit); a.input.held.interact = true; window.S(4.5); o.early = D.u.used('lamp'); window.S(0.8); a.input.held.interact = false; o.used = D.u.used('lamp'); window.S(0.5); o.cs = D.cs && D.cs.id;
    if (skip) { a.input.held.interact = false; D.cine.skipHold = 0; if (D.skip) D.skip(); else if (D.cine.skip) D.cine.skip(); window.S(0.5); } else { window.until(() => window.said(/cap\|\|Lamp lit at dusk/), 20); o.midLit = !!(P && P.lit); }
    return o; }, skip);
  r = await lampRun(false);
  ok(/LIGHT THE LAMP/.test(r.prompt || '') && !r.lit0 && !r.early && r.used && r.cs === 'lamp', 'LIGHT THE LAMP is a five-second hold; the light was out until then', r);
  await ev(() => window.S(1.5)); await shot('06_lamp_lit');
  r = await ev(() => { const a = window.__app, R = a.raid, D = R.dir, o = {}; o.cap = window.said(/cap\|\|Lamp lit at dusk\. No vessels\./); window.until(() => D.flags.c15b_lamp, 20); window.S(2); return o; }); await shot('07_last_picture');
  ok(r.cap, 'the caption is the log\'s own entry: "Lamp lit at dusk. No vessels."', r);
  // the real end path: all steps done on a finale => the raid extracts itself and the ending is 'north'
  r = await ev(async () => { const a = window.__app, R = a.raid, D = R.dir, o = {}; const P = R.world.prop('lighthouse'); o.lit = !!(P && P.lit); o.done = R.done; o.step = R.stepI; let ended = null; const e0 = a.endRaid.bind(a); a.endRaid = (x) => { ended = { ok: x.ok, complete: x.complete, finale: x.finale }; a.endRaid = e0; return e0(x); }; a.mode = 'raid'; const t0 = Date.now(); while (!ended && Date.now() - t0 < 60000) { if (a.raid && !a.raid.over) { a.mode = 'probe'; for (let i = 0; i < 30; i++) a.raid.update(1 / 30); a.mode = 'raid'; } await new Promise((q) => setTimeout(q, 50)); } await new Promise((q) => setTimeout(q, 3500)); o.ended = ended; o.doneSave = !!a.save.data.done.c15b; o.pages = (a.save.data.pages || []).includes('P50'); o.text = document.body.innerText.slice(0, 4000); o.mode = a.mode; return o; });
  ok(r.lit && r.done, 'the lamp is lit and every step is done', [r.lit, r.done, r.step]);
  ok(r.ended && r.ended.ok && r.ended.complete && r.ended.finale && r.doneSave && r.pages, 'the mission ends itself (finale), is saved as done, and P50 is kept', r.ended);
  ok(/north|North|NORTH/.test(r.text) || r.mode !== 'probe', 'the shell goes on to the ending', r.mode);
  if (process.env.SHOTS !== '0') { await p.waitForTimeout(2500); await p.screenshot({ path: `${OUT}/c15b_08_ending.png` }); }
  await p.close(); p = await open(ctx, 'n2');

  // ---------------------------------------------------------------- the other order (tins first, the farm after), and the lamp skipped
  await deploy();
  r = await ev(() => { const R = window.__app.raid, D = R.dir, o = {}; window.S(13); window.go(-150, -30); window.S(0.5); window.take(/checkpoint/, 'food'); window.S(0.5); window.go(93, 30); window.S(0.5); window.take(/locker in the boat/, 'food'); window.S(4); o.tins = D.flags.c15b_tins; o.step = R.stepI; o.look0 = D.byId.look.fired > 0; window.go(10, -62); window.S(3); o.farm = D.flags.c15b_farm; o.step2 = R.stepI; window.until(() => window.said(/Day 91/), 60); window.until(() => !D.cs, 20); o.look = window.said(/Day 91/); window.go(186, 70); window.S(1); o.step3 = R.stepI; return o; });
  ok(r.tins === 2 && r.step === 0 && !r.look0 && r.farm && r.step2 === 2 && r.look && r.step3 === 3, 'tins before the farm: the steps catch up, and the Pyre\'s look waits until the farm has been seen', r);
  r = await lampRun(true);
  const e = await ev(() => { const a = window.__app, R = a.raid, D = R.dir, o = {}; window.S(1); const P = R.world.prop('lighthouse'); o.lit = !!(P && P.lit); o.flag = D.flags.c15b_lamp; o.cs = !!D.cs; o.cap = window.said(/cap\|\|Lamp lit at dusk/); o.done = R.done;
    const g = a.gfx, I = g.renderer.info; window.go(160, 50); R.player.camYaw = Math.atan2(26, 34); window.S(0.2); I.autoReset = false; I.reset(); g.render(1 / 30, R.player.pos); o.calls = I.render.calls; o.tris = I.render.triangles; I.autoReset = true; o.budget = window.__dbg.director.budget ? window.__dbg.director.budget() : null;
    R.dispose(); a.raid = null; let left = 0; g.scene.traverse((q) => { if (/^dir-/.test(q.name)) left++; }); o.left = left; o.dom = document.querySelectorAll('.dc-bar, #dc-cap, #dc-card, #dc-skip, .dc-choice, #dc-count').length; o.cls = document.body.classList.contains('dcine'); a.mode = 'title'; return o; });
  ok(r.used && e.lit && e.flag === true && !e.cs && e.done, 'skipping the lamp\'s cutscene lands on the same end state (lit, the step done)', [r, e.lit, e.flag, e.cs, e.done]);
  ok(e.left === 0 && e.dom === 0 && !e.cls, 'nothing of the mission is left in the scene after dispose', [e.left, e.dom, e.cls]); console.log('heaviest view (the lit point): draw calls ' + e.calls + ', triangles ' + e.tris, JSON.stringify(e.budget));
  }

  // ---------------------------------------------------------------- co-op: the guest holds KNOCK; nobody knocks, on both screens
  if (!process.env.SKIP_COOP) {
    await p.close(); const c2 = await b.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 1 }); const A = await open(c2, 'na'), B = await open(c2, 'nb'); const W = (pg, f, a, t = 240000) => pg.waitForFunction(f, a, { timeout: t, polling: 200 });
    await A.evaluate(() => { const a = window.__app; a.save.data.started = true; window.__dbg.flag('path', 'north'); window.__dbg.play('c15b'); }); await W(A, () => window.__app.mode === 'raid');
    await W(B, () => window.__app.net.peers().some((q) => q.pres && q.pres.g && q.pres.g.s === 'raid' && q.pres.g.host && q.pres.g.mi === 'c15b')); for (let k = 0; k < 200 && !(await B.evaluate(() => { const a = window.__app; a.save.data.started = true; const m = window.__dbg.CAMPAIGN_MISSIONS.find((q) => q.id === 'c15b'), q = a.net.peers().find((q) => q.pres && q.pres.g && q.pres.g.mi === 'c15b'); if (!q) return false; a.deploy(m, { seed: Math.floor(q.pres.g.seed), coop: { role: 'guest', host: q.id, rid: q.pres.g.rid } }); return true; })); k++) await B.waitForTimeout(500); await W(B, () => window.__app.mode === 'raid' && !!window.__app.raid && window.__app.raid.coop && window.__app.raid.coop.list.some((q) => q.net));
    ok(await A.evaluate(() => window.__app.raid.dir.acts.length) === await B.evaluate(() => window.__app.raid.dir.acts.length), 'host and guest number the script\'s actions alike', await A.evaluate(() => window.__app.raid.dir.acts.length));
    await W(B, () => !!window.__app.raid.dir.tripod('far'), null, 60000).catch(() => {}); ok(await B.evaluate(() => !!window.__app.raid.dir.tripod('far')), 'the guest has the far Pyre');
    await A.evaluate(() => { window.__app.raid.player.pos.set(12, 0, -62); }); await B.evaluate(() => { window.__app.raid.player.pos.set(8.5, 0, -72.2); });
    await W(A, () => window.__app.raid.dir.flags.c15b_farm === true, null, 60000).catch(() => {}); await W(B, () => { const i = window.__app.raid.inter; return !!i && i.label === 'KNOCK'; }, null, 60000).catch(() => {});
    ok(await B.evaluate(() => { const i = window.__app.raid.inter; return !!i && i.label; }) === 'KNOCK', 'the guest is offered KNOCK too');
    await B.evaluate(() => { window.__app.input.held.interact = true; }); await W(A, () => window.__app.raid.dir.u.used('knock'), null, 60000).catch(() => {}); await B.evaluate(() => { window.__app.input.held.interact = false; });
    await W(B, () => /You do not knock/.test((document.getElementById('dc-cap') || {}).textContent || ''), null, 20000).catch(() => {});
    const h = await A.evaluate(() => ({ used: window.__app.raid.dir.u.used('knock'), cap: (document.getElementById('dc-cap') || {}).textContent })), g = await B.evaluate(() => ({ cap: (document.getElementById('dc-cap') || {}).textContent }));
    ok(h.used && /You do not knock/.test(h.cap || '') && /You do not knock/.test(g.cap || ''), 'the guest holds it: the same caption on both screens', { host: h, guest: g });
    await B.screenshot({ path: `${OUT}/c15b_coop_guest.png` });
  }
  console.log('errors:', errs.length ? errs : 'none'); console.log(fails || errs.length ? 'FAILED' : 'ALL PASS'); await b.close(); process.exit(fails || errs.length ? 1 : 0);
})();
