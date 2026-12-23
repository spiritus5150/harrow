// c00 PUNCTUAL, played start to finish by stepping the sim (probe mode: nothing waits on the wall clock for game logic).
// Every beat in order, every line, the three cutscenes (lock, release, skip lands on the same state), the soft fails
// (the ray at the ring, the ray on the road, the light in the bedroom, the light in the road), both checkpoints, the
// real end path, a clean scene after, and a short two-tab co-op run of the ring.
// node test/camp_c00.js   (PORT: the bundle's server, default 8141; OUT: screenshots dir (852x393), none if unset; SKIP_COOP=1; ONLY=solo|skip|cp|coop)
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8141, OUT = process.env.OUT || '', ONLY = process.env.ONLY || ''; let fails = 0;
const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra).slice(0, 360) : '')); if (!c) fails++; };
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'];
const errs = [];
// what the page is given: a stepper, a walker, and a log of every word put on the screen
const INJECT = () => {
  const a = window.__app; a.mode = 'probe'; const R = a.raid, D = R.dir, pl = R.player, T = window.T = { said: [], caps: [], cards: [], warns: [], t: 0, sign: 1 };
  const h0 = R.hud.radio.bind(R.hud); R.hud.radio = (w, t) => { T.said.push(String(t)); return h0(w, t); }; const w0 = R.hud.warn.bind(R.hud); R.hud.warn = (t, s) => { T.warns.push(String(t)); return w0(t, s); };
  const c0 = D.cine.setCap.bind(D.cine); D.cine.setCap = (t, ...r) => { if (t) T.caps.push(String(t)); return c0(t, ...r); }; const k0 = D.cine.setCard.bind(D.cine); D.cine.setCard = (o, ...r) => { if (o) T.cards.push(String(o.title || '') + '|' + String(o.sub || '')); return k0(o, ...r); };
  window.S = (sec, each) => { const n = Math.max(1, Math.round(sec * 30)); for (let i = 0; i < n; i++) { if (a.raid !== R) return true; a.raid.update(1 / 30); a.gfx.shake = Math.max(0, a.gfx.shake - 0.06); /* (it wears off as frames are drawn, and none are) */ T.t += 1 / 30; if (each && each()) return true; } return false; };
  window.draw = () => { const g = a.gfx, I = g.renderer.info; I.autoReset = false; I.reset(); g.render(1 / 30, pl.pos); return { calls: I.render.calls, tris: I.render.triangles }; };
  window.crouch = (on) => { a.input.toggles.crouch = !!on; window.S(0.07); return !!pl.crouch; };
  // walk to a point (stick held forward, the camera turned to it); stops within r, or when `until` says, or after max seconds
  window.go = (x, z, o = {}) => { const r = o.r || 1.3; let t = 0; const I = a.input; const hit = window.S(o.max || 60, () => { const dx = x - pl.pos.x, dz = z - pl.pos.z; if (Math.hypot(dx, dz) < r || (o.until && o.until())) return true; pl.camYaw = Math.atan2(dx, dz); I.keys.KeyW = true; t += 1 / 30; return false; }); delete I.keys.KeyW; window.S(0.04); return { hit, t: Math.round(t * 10) / 10, pos: [Math.round(pl.pos.x * 10) / 10, Math.round(pl.pos.z * 10) / 10, Math.round(pl.pos.y * 10) / 10] }; };
  // up your own stair and in behind the bed (foot, bottom step, top, landing: a runner who stops short of the landing slides back down)
  window.upBed = () => { const W = R.world, st = W.stairsOf(W.home.b), h = W.anchor('home_bed'); const o = [window.go(st.foot[0], st.foot[1], { max: 10, r: 0.4 }), window.go(st.base[0], st.base[1], { max: 4, r: 0.4 }), window.go(st.top[0], st.top[1], { max: 14, r: 0.3 }), window.go(-47.8, -92.6, { max: 6, r: 0.5 })]; o.push(window.go(h.x, h.z, { max: 6, r: 0.4 })); return o; };
  // to a place by the game's own path finding (the level moves things: the test follows it), standing still while `still()` says so
  window.way = (to, still, stop) => { const W = R.world, a = W.anchor(to), P = (W.findPath(pl.pos.x, pl.pos.z, a.x, a.z) || []).map((v) => [v.x === undefined ? v[0] : v.x, v.z === undefined ? v[1] : v.z]); P.push([a.x, a.z]); for (const [x, z] of P) { let n = 0; while (Math.hypot(pl.pos.x - x, pl.pos.z - z) > 1 && !stop() && ++n < 12) { window.go(x, z, { max: 8, r: 0.9, until: () => still() || stop() }); if (still()) window.S(9, () => !still() || stop()); } if (stop()) break; } return { hit: stop(), pos: window.st().pos, legs: P.length }; };
  window.lookAt = (x, y, z) => { const c = a.gfx.camera.position, dx = x - pl.pos.x, dz = z - pl.pos.z; pl.camYaw = Math.atan2(dx, dz); pl.camPitch = Math.atan2(y - c.y, Math.hypot(x - c.x, z - c.z)); };
  window.st = () => ({ t: Math.round(T.t * 10) / 10, cs: D.cs ? D.cs.id : '', step: R.stepI, pos: [Math.round(pl.pos.x * 10) / 10, Math.round(pl.pos.z * 10) / 10, Math.round(pl.pos.y * 10) / 10], crouch: !!pl.crouch, cine: !!pl.cine, hit: D.c00 ? D.c00.hit : '', n: D.c00 ? D.c00.n : 0, fl: Object.keys(D.flags).filter((k) => D.flags[k]).join(','), over: R.over });
  window.__D = D; window.__R = R;
  window.__card0 =document.getElementById('dc-card') ? document.getElementById('dc-card').textContent : '';
};
(async () => {
  const b = await chromium.launch({ args: ARGS });
  const open = async (ctx, n, q) => { const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(n + ' ' + (e.stack || e.message).slice(0, 400))); p.on('console', (m) => { const t = m.text(); if ((/\[director\]/.test(t) && !/ceiling/.test(t)) || (m.type() === 'error' && !/Failed to load resource/.test(t))) errs.push(n + ' ' + t.slice(0, 300)); }); await p.goto(`http://localhost:${PORT}/index.html?p=${n}${Date.now()}${q || ''}`, { timeout: 240000 }); await p.waitForFunction(() => window.__app && window.__app.menus, null, { timeout: 120000 }); return p; };
  const deploy = async (p, pre) => { await p.evaluate((pre) => { const a = window.__app; if (a.raid) { a.raid.dispose(); a.raid = null; } if (pre !== 'keep') { a.save.reset(); a.save.data.started = true; } if (typeof pre === 'number') window.__dbg.flag('cp:c00', pre); window.__dbg.play('c00'); }, pre); await p.waitForFunction(() => window.__app.mode === 'raid' && window.__app.raid && window.__app.raid.dir && window.__app.raid.dir.began, null, { timeout: 300000 }); await p.waitForTimeout(300); await p.evaluate(INJECT); };
  const ctx = await b.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 1 });
  const p = await open(ctx, 'c00');
  const ev = (f, a) => p.evaluate(f, a);
  const shot = async (name) => { if (!OUT) return; await ev(() => window.draw()); await p.screenshot({ path: `${OUT}/${name}.png` }); };
  const S = (sec) => ev((s) => { window.S(s); return window.st(); }, sec);
  // step through a cutscene taking a picture at each of the given times (seconds into it); returns when it has ended
  const watch = async (id, times, max) => { let t = 0; for (const [T, name] of times) { await ev((d) => window.S(d, () => !window.D2().cs), Math.max(0.03, T - t)); t = T; await shot(name); } return ev((m) => { let n = 0; while (window.D2().cs && n++ < m * 30) window.S(1 / 30); return window.st(); }, max || 60); };
  const pre = () => ev(() => { window.D2 = () => window.__D; });

  if (!ONLY || ONLY === 'solo') {
  // ================================================================ the whole mission, watched
  await deploy(p); await pre();
  let r = await ev(() => { window.S(0.4); const R = window.__app.raid, W = R.world; return { ...window.st(), steps: R.steps.map((s) => s.type), bare: R.player.weapons.length + R.player.bag.length, loot: W.loot.filter((c) => c.items.length).map((c) => c.items.map((i) => i.id + i.n).join('+')), trip: R.tripods.length, hudHidden: getComputedStyle(document.querySelector('#hud > *:not(#radio)')).visibility }; });
  ok(r.cs === 'tenth' && r.cine && r.hudHidden === 'hidden', 'the mission opens on CUT 1 with the runner locked and the HUD away', r);
  ok(r.steps.join() === 'script,look,script,collect,script,script' && r.bare === 0 && r.trip === 0, 'six steps, empty hands, no machine walks', [r.steps, r.bare, r.trip]);
  ok(r.loot.length === 4 && r.loot.join('|').split('food').length - 1 === 3 && /note1/.test(r.loot.join()) && !/w_|a9|a556/.test(r.loot.join()), 'only your own kitchen holds anything: three tins, water, a knife, a cloth, the meter book', r.loot);
  r = await watch('tenth', [[1.6, 'cut1_1_card'], [7, 'cut1_2_garden'], [12, 'cut1_2b'], [16.5, 'cut1_3_overhead'], [19.5, 'cut1_4_close'], [22.6, 'cut1_4_flash'], [24.5, 'cut1_4_after']], 40);
  let w = await ev(() => ({ caps: window.T.caps.slice(), cards: [window.__card0], lim: !!window.D2().lim && window.D2().lim.slow, npcs: window.D2().npcs.length, crowd: window.D2().crowds.neigh ? window.D2().crowds.neigh.count().alive : 0, hud: getComputedStyle(document.querySelector('#hud > *:not(#radio)')).visibility }));
  ok(!r.cs && !r.cine && r.t > 20 && r.t < 32 && w.hud === 'visible', 'CUT 1 runs about 30 s and hands the runner back at the gate', [r.t, r.pos]);
  ok(/TENTH NIGHT/.test(w.cards[0]) && w.caps.some((c) => /something being lowered/.test(c)) && w.caps.some((c) => /Half a mile\. The common\./.test(c)), 'CUT 1: the card and both captions', [w.cards, w.caps]);
  ok(w.lim && w.npcs === 4 && w.crowd === 16, 'control: a slow walk, twenty neighbours on the close (16 + the four with something to say)', w);
  await S(2); await shot('walk_1_gate');
  // ---- the walk: the Hendersons lead, the child at the corner, the tray by the ring
  r = await ev(() => { const o = {}; window.S(5); o.a = window.go(-30, -66, { max: 60 }); o.sp = Math.round(Math.hypot(-30 + 36, -66 + 95) / o.a.t * 100) / 100; window.S(1.5); return o; }); await shot('walk_2_corner');
  ok(r.a.hit && r.sp > 1.4 && r.sp < 2.1, 'step 1 is a slow walk (about 1.9 m/s)', r);
  r = await ev(() => { const o = {}; o.b = window.go(-29.5, -30, { max: 60 }); window.S(4); return o; }); await shot('walk_3_lane');
  r = await ev(() => { const o = {}; o.c = window.go(-27.5, -16, { max: 60 }); o.d = window.go(-24, -6, { max: 20, r: 1 }); window.S(1); o.st = window.st(); o.said = window.T.said.slice(); o.caps = window.T.caps.slice(-2); return o; }); await shot('walk_4_ring');
  const said = (re) => r.said.findIndex((s) => re.test(s));
  ok(said(/reading the meter/) === 0 && said(/I saw it first/) > 0 && said(/catch your death.*sneezes into her sleeve.*Excuse me/) > said(/I saw it first/) && said(/Ginger beer/) > said(/Excuse me/), 'the four neighbours speak, in the bible\'s order: Tuesday, the star, the sneeze, the ginger beer', r.said);
  ok(r.st.step === 1 && /c00_walk/.test(r.st.fl) && r.caps.some((c) => /Hold your eyes on it/.test(c)), 'at the ring: step 1 done, "Hold your eyes on it."', r.st);
  // ---- step 2: look at the cylinder
  r = await ev(() => { const o = {}; window.lookAt(-40, 2, -40); window.S(3); o.away = window.__app.raid.stepI; let n = 0; while (window.__app.raid.stepI === 1 && n++ < 240) { window.lookAt(14, 5, 34); window.S(1 / 30); } o.t = Math.round(n / 3) / 10; window.S(0.5); o.st = window.st(); return o; });
  ok(r.away === 1 && r.st.step === 2 && r.t > 3 && r.t < 6.5 && r.st.cs === 'manners', 'the look step needs the eye held on it (4 s), and CUT 2 follows', r);
  // ---- CUT 2
  r = await watch('manners', [[3, 'cut2_1_lid'], [6.4, 'cut2_1b'], [8.6, 'cut2_2_drop'], [12, 'cut2_3_wide'], [19, 'cut2_3b'], [21.5, 'cut2_4_pit'], [25.2, 'cut2_4b_lens'], [28.2, 'cut2_5_flash'], [29.6, 'cut2_5b'], [33, 'cut2_6_crowd'], [36.5, 'cut2_6b']], 60);
  w = await ev(() => { const D = window.D2(), P = window.__app.raid.world.prop('cylinder'); return { caps: window.T.caps.slice(), open: P.open, ring: D.crowds.ring ? D.crowds.ring.count() : null, lens: !!D.actors.lens, lim: D.lim, dep: ['dep1', 'dep2', 'dep3'].map((k) => !!D.actors[k]) }; });
  ok(!r.cs && !r.cine && Math.hypot(r.pos[0] + 16.3, r.pos[1] - 11.1) < 2.5, 'CUT 2 ends in control, in the front of the ring, a few steps from the ditch', r.pos);
  ok(['unscrewed. From the inside', 'what manners were', 'It makes no sound'].every((s) => w.caps.some((c) => c.includes(s))), 'CUT 2: three captions', w.caps.slice(-5));
  ok(w.open === 1 && w.lens && w.ring && w.ring.alive === 118 && !(w.lim && w.lim.slow), 'the lid is off, the lens is up, 118 stand in the ring, the slow walk is over', w);
  await shot('ray_0_control');
  // ---- the ray: stand through the first pass (fail, card, back to the first frame), then do it right
  r = await ev(() => { const o = {}; window.S(7.5, () => !!(window.D2().c00 && window.D2().c00.n)); o.n = window.D2().c00.n; o.t = window.st().t; window.S(1.2); o.cards = window.T.cards.slice(-1); const c0 = window.T.caps.length; window.S(9, () => window.T.caps.length > c0); window.S(0.1); o.st = window.st(); o.ring = window.D2().crowds.ring.count().alive; return o; });
  ok(r.n === 1 && /burns what stands/.test(r.cards[0]) && r.ring === 118 && !r.st.crouch && Math.hypot(r.st.pos[0] + 16.3, r.st.pos[1] - 11.1) < 1, 'standing through the first pass: one line of why, and the set piece begins again with the ring whole', r);
  await shot('ray_1_retry');
  r = await ev(() => { const o = {}, D = window.D2(), n0 = D.c00.n; window.S(1.2); window.crouch(true); o.caps = window.T.caps.slice(-1); window.S(3.2); o.mid = D.crowds.ring.count(); return o; }); await shot('ray_2_pass1');
  r.b = await ev(() => { const o = {}, D = window.D2(); window.S(3.4); o.after1 = D.crowds.ring.count(); o.n = D.c00.n; window.lookAt(14, 2, -6); window.S(0.1); o.draw = window.draw(); o.budget = window.__dbg.director.budget ? window.__dbg.director.budget() : null; return o; }); console.log('  heaviest scene (the ring, first pass, looking along it): ' + JSON.stringify(r.b.draw) + ' budget ' + JSON.stringify(r.b.budget).slice(0, 300)); await shot('ray_3_pines');
  ok(/GET DOWN.*crouch.*It burns what stands\./i.test(r.caps[0]) && r.mid.burning + r.mid.burnt > 5 && r.b.after1.burnt + r.b.after1.burning >= 38, 'pass one: the caption, and a band of the ring goes (no bodies)', [r.caps, r.mid, r.b.after1]);
  r = await ev(() => { const o = {}, D = window.D2(), n0 = D.c00.n; window.S(8.5); o.caps = window.T.caps.slice(-1); o.c2 = D.crowds.ring.count(); o.safe = D.c00.n === n0; return o; }); await shot('ray_4_pass2');
  ok(r.safe && /Along the ditch\. Stay down\. Go home\./.test(r.caps[0]) && r.c2.burnt > 44, 'crouched, you live through the second; "Along the ditch. Stay down. Go home."', r);
  // crouch into the ditch and along it; stand up in it once on the way (the long passes take what stands)
  r = await ev(() => { const o = {}, D = window.D2(), n0 = D.c00.n; o.a = window.go(-21.5, 9, { max: 12, r: 0.7 }); o.b = window.go(-21.5, -8, { max: 20, r: 0.8 }); o.safe = D.c00.n === n0; o.y = window.__app.raid.player.pos.y; return o; }); await shot('ditch_1');
  ok(r.safe && r.y < -0.5 && r.b.hit, 'down in the ditch (0.9 m deep) and under the third pass', r);
  r = await ev(() => { const o = {}, D = window.D2(), n0 = D.c00.n; window.crouch(false); window.S(9, () => D.c00.n > n0); o.n = D.c00.n - n0; window.S(1.4); o.card = window.T.cards.slice(-1)[0]; window.S(6, () => !D.cine.fade && !D.byId.c00_roadfail.running); o.st = window.st(); return o; });
  ok(r.n === 1 && /Down in the ditch/.test(r.card) && r.st.crouch && Math.abs(r.st.pos[0] + 21.5) < 1 && r.st.pos[1] > 20, 'standing up in the ditch under a long pass: the line, and back at the head of the ditch, crouched', r);
  r = await ev(() => { const o = {}, D = window.D2(), n0 = D.c00.n; o.a = window.go(-21.5, -52, { max: 80, r: 1 }); o.t = o.a.t; o.safe = D.c00.n === n0; return o; }); await shot('ditch_2_end');
  ok(r.a.hit && r.safe && r.t > 35 && r.t < 60, 'the ditch home: ' + r.t + ' s crouched, never touched', r.a);
  r = await ev(() => { const o = {}, D = window.D2(), n0 = D.c00.n; window.crouch(false); o.a = window.go(-30, -64, { max: 20, r: 1.5 }); o.b = window.go(-36, -94, { max: 30, r: 3 }); o.safe = D.c00.n === n0; window.S(3.2); o.st = window.st(); o.cp = D.flags.cp; return o; });
  ok(r.safe && /c00_home/.test(r.st.fl) && r.st.step === 3, 'out of the ditch at the corner the houses are in its way; your gate ends step 3', r.st);
  // ---- thirty hours later
  r = await ev(() => { const o = {}, D = window.D2(); window.S(4); o.card = window.T.cards.slice(-1)[0]; window.S(14, () => D.byId.c00_day2.doneT >= 0); window.S(0.5); o.st = window.st(); o.cp = D.flags.cp; o.crowds = Object.keys(D.crowds); o.lens = !!D.actors.lens; o.lamps = window.__app.raid.world.lamps.filter((l) => l.on).length; o.caps = window.T.caps.slice(-1); o.indoor = !!window.__app.raid.player.indoor; return o; });
  ok(/Thirty hours later\.\|At twelve minutes past four every clock, engine and light in Marlow stopped together\. You have not gone outside to find out why\.\n\nThe hammering on the common stopped an hour ago\./.test(r.card), 'the card: THIRTY HOURS LATER', r.card);
  ok(r.st.pos[2] > 3 && r.indoor && r.cp === 2 && !r.crowds.length && !r.lens && r.lamps === 0 && /Your kitchen\. Take what you can carry\. You will not be back\./.test(r.caps[0]), 'control in your own bedroom: checkpoint 2, every lamp in Marlow out, the common emptied', r);
  await shot('day2_1_bedroom');
  // ---- the kitchen: three cupboards, the meter book
  r = await ev(() => { const o = {}, a = window.__app, R = a.raid, W = R.world, pl = R.player, st = W.stairsOf(W.home.b); o.down = [window.go(st.top[0], st.top[1], { max: 12, r: 0.5 }), window.go(st.foot[0], st.foot[1], { max: 14, r: 0.6 })]; o.y = pl.pos.y; o.pages0 = (a.save.data.pages || []).length; o.got = [];
    const cs = W.loot.filter((c) => c.items.length).sort((x, y) => (x.c00 ? 1 : 0) - (y.c00 ? 1 : 0)); window.__cs = cs.map((c) => [c.x, c.z]); return o; });
  await shot('day2_2_downstairs');
  r = await ev(() => { const o = { n: [] }, a = window.__app, R = a.raid, pl = R.player, D = window.D2(); const cs = R.world.loot.filter((c) => c.items.length).sort((x, y) => (y.c00 ? 1 : 0) - (x.c00 ? 1 : 0)); let k = 0; // (the table first: the meter book is open when the third tin is taken)
    for (const c of cs) { pl.pos.set(c.x + 0.7, 0, c.z); window.S(0.2); while (c.items.length) { const id = c.items[0].id; R.takeItem(c, 0); if (c.items.length && c.items[0].id === id && ++k > 20) break; } window.S(0.4); o.n.push(R.stepI); }
    o.reading = !!R.hud.pageEl; window.S(4); o.held = R.tripods.length; document.querySelectorAll('.page button').forEach((b) => b.click()); R.hud.closePanels(); window.S(2.2);
    o.bag = pl.bag.map((s) => s.id + s.n).join(','); o.pages = R.notes.slice(); o.st = window.st(); return o; });
  ok(r.st.step === 4 && /food3/.test(r.bag) && r.pages.join() === 'P01', 'three tins from your own cupboards; the meter book (P01) off the table', r);
  ok(r.reading && r.held === 0, 'nothing comes while the meter book is still open in your hands', [r.reading, r.held]);
  await shot('over_0_thud');
  // ---- over the house: stand in the first light (fail), then hide and count the 50 s
  r = await ev(() => { const o = {}, a = window.__app, R = a.raid, W = R.world, pl = R.player, D = window.D2(); window.S(5); o.low = R.tripods.length && R.tripods[0].hull.position.y; window.S(11, () => /Upstairs/.test(window.T.caps[window.T.caps.length - 1])); o.caps = window.T.caps.slice(-1); o.trip = R.tripods.length; o.high = R.tripods[0].hull.position.y; o.up = window.upBed(); o.y = pl.pos.y; return o; });
  ok(/Upstairs\. Away from the windows\..*CROUCH|Upstairs\. Away from the windows\..*crouch and keep still\./.test(r.caps[0]) && r.trip === 1 && r.y > 2.5 && r.high > r.low + 4, 'the third tin: two thuds; one machine goes up between the houses opposite while you are still in the kitchen; "Upstairs. Away from the windows…"', r);
  await S(1.5); await shot('over_1_rise');
  r = await ev(() => { const o = {}, a = window.__app, pl = a.raid.player, D = window.D2(); window.crouch(false); window.S(24, () => { const e = D.c00.eye; if (e && D.c00.light && D.c00.light.mode === 'room' && e.x < -46.5) { pl.pos.x = Math.max(-49, e.x); pl.pos.z = e.z; } /* (only once the light is in the room: dragged after it in the road, you would be out of the house, which is another fail) */ return D.c00.hit === 'room'; }); o.hit = D.c00.hit; o.warn = window.T.warns.slice(-1)[0]; window.S(1.5); o.card = window.T.cards.slice(-1)[0]; window.S(8, () => !D.cine.fade && D.byId.c00_over.running); window.S(0.5); o.st = window.st(); return o; });
  ok(r.hit === 'room' && /THE LIGHT IS ON YOU/.test(r.warn) && /The light found you/.test(r.card) && r.st.crouch && r.st.pos[2] > 3, 'standing in the light for a second and a half: the warning, the line, and the set piece again from the bedroom, crouched', r);
  const over = async (T, name) => { const q = await ev((T) => { const D = window.D2(), t0 = window.__t0 || (window.__t0 = window.T.t); window.S(Math.max(0.03, t0 + T - window.T.t)); const L = window.__app.raid.tripods[0]; return { t: T, tp: L ? [Math.round(L.pos.x), Math.round(L.pos.z)] : null, hit: D.c00.hit, ex: Math.round(D.c00.ex * 100) / 100, lit: !!D.c00.lit }; }, T); await shot(name); return q; };
  const tl = []; for (const [T, n] of [[4, 'over_2_light1'], [8, 'over_3_sweep'], [18, 'over_4_kneels'], [22, 'over_4b_sweep2'], [30.5, 'over_5_stomp'], [34, 'over_6_overhead'], [41, 'over_7_astride'], [50, 'over_8_rear'], [57, 'over_9_horn'], [62, 'over_10_leaves']]) tl.push(await over(T, n));
  r = await ev(() => { const o = {}, D = window.D2(), R = window.__app.raid; window.S(25, () => !!D.flags.c00_hide); o.t = Math.round((window.T.t - window.__t0) * 10) / 10; window.S(1); o.st = window.st(); o.said = window.T.said.slice(-1)[0]; o.caps = window.T.caps.slice(-3); o.trip = R.tripods.map((t) => [Math.round(t.pos.x), Math.round(t.pos.z)]); o.n = D.c00.n; return o; });
  ok(r.st.step === 5 && r.t > 55 && r.t < 80 && r.n === 3, 'crouched and still, the light crosses you twice, comes back by the rear window, and passes: about 75 s (' + r.t + ')', [r.t, tl.map((q) => q.tp).join(' ')]);
  ok(r.caps.some((c) => /Do not look up\./.test(c)) && /Number nine's got a cellar! Bring what you've got! Number nine!/.test(r.said) && r.trip.length === 2, '"Do not look up." on the horn; a second one stands up at the common; Mr Henderson shouts from the street', r);
  await shot('cross_0');
  // ---- the road: run in the light (fail), then cross when it is at the far end
  r = await ev(() => { const o = {}, a = window.__app, R = a.raid, W = R.world, pl = R.player, D = window.D2(), st = W.stairsOf(W.home.b); o.down = [window.go(st.top[0], st.top[1], { max: 12, r: 0.5 }), window.go(st.foot[0], st.foot[1], { max: 14, r: 0.6 }), window.go(-38.6, -95, { max: 12, r: 0.7 })]; window.crouch(false);
    const n0 = D.c00.n; window.S(30, () => { const e = D.c00.eye; if (D.c00.light && Math.abs(e.z + 92) < 6.4) { pl.pos.set(-30, 0, -92); a.input.keys.KeyW = true; pl.camYaw = 0; } return D.c00.n > n0; }); delete a.input.keys.KeyW; o.n = D.c00.n - n0; window.S(1.5); o.card = window.T.cards.slice(-1)[0]; window.S(6, () => !D.cine.fade && !D.byId.c00_streetfail.running); o.st = window.st(); return o; });
  ok(r.n === 1 && /It sees what moves/.test(r.card) && Math.abs(r.st.pos[0] + 40.2) < 1.5, 'moving in the light on the road: the line, and back inside your own door', r);
  r = await ev(() => { const o = {}, a = window.__app, R = a.raid, pl = R.player, D = window.D2(), n0 = D.c00.n; window.S(20, () => D.c00.light && D.c00.eye.z < -108 && D.c00.light.b[2] < -100); o.a = window.go(-33, -95, { max: 8, r: 1 }); return o; }); await shot('cross_1_road');
  r = await ev(() => { const o = {}, a = window.__app, R = a.raid, pl = R.player, D = window.D2(), n0 = D.c00.n, still = () => { const e = D.c00.eye; return !!D.c00.light && Math.hypot(pl.pos.x - e.x, pl.pos.z - e.z) < 8.5; };
    o.a = window.way('cellar_no9', still, () => !!D.cs); o.safe = D.c00.n === n0; window.S(0.6, () => !!D.cs); o.st = window.st(); return o; });
  ok(r.safe && r.st.cs === 'bless' && /c00_in/.test(r.st.fl) && r.st.step === 5, 'across between the sweeps (standing still when the light comes back): the cellar steps start CUT 3', r);
  r = await watch('bless', [[2.4, 'cut3_1_candle'], [6, 'cut3_1b_pan'], [10.4, 'cut3_2_sneeze'], [14.5, 'cut3_2b_bless'], [17.6, 'cut3_3_candle']], 0.001);
  w = await ev(() => { const D = window.D2(), R = window.__R, o = { npcs: D.npcs.length, rest: D.crowds.rest ? D.crowds.rest.count().alive : 0, n: D.c00.n }; window.S(20, () => R.over); return { ...o, caps: window.T.caps.slice(-2), over: R.over, done: R.done, t: Math.round(window.T.t) }; });
  ok(/Eleven of you\. Somebody had brought a kettle\./.test(w.caps[0]) && /Bless you\./.test(w.caps[1]) && w.npcs + w.rest === 11, 'CUT 3: eleven of you; "Bless you."', w);
  ok(w.over && w.done, 'the mission ends itself after CUT 3 (complete)', w);
  console.log('  whole run: ' + w.t + ' s of mission time, ' + w.n + ' deliberate deaths');
  // the real end path: no results screen (missionMeta result: false) -> the rest of the intro (Day 12, 27, 41, the title) -> the second night
  await ev(() => { window.__app.mode = 'raid'; }); await p.waitForFunction(() => window.__app.mode !== 'raid' && !window.__app.raid, null, { timeout: 60000 }).catch(() => {});
  r = await ev(() => { const a = window.__app, S = a.save.data; return { res: !!document.querySelector('.result'), raid: !!a.raid, done: !!S.done.c00, pages: (S.pages || []).filter(Boolean).length, food: S.stash.food || 0, cp: S.camp && S.camp.flags ? S.camp.flags['cp:c00'] : undefined, crowd: a.gfx.scene.getObjectByName('dir-crowd') ? 1 : 0, fxs: a.gfx.scene.getObjectByName('dir-fx') ? 1 : 0, dcine: document.body.classList.contains('dcine') }; });
  ok(r.done && !r.raid && !r.crowd && !r.fxs && !r.dcine && !r.res, 'completed: c00 is done in the save, no results screen, nothing of it is left in the scene', r);
  ok(r.food === 3, 'the three tins are in the stash you begin c01 with', r.food);
  const seen = []; let next = ''; for (let i = 0; i < 240 && !next; i++) { await p.waitForTimeout(500); const q = await ev(() => { const a = window.__app, c = document.querySelector('.card.cp:not(.cp-out)'), m = a.raid && a.raid.mission; if (document.querySelector('.result')) return { t: 'RESULT' }; if (m || !c) return { id: m && m.id, mode: a.mode }; const t = (c.querySelector('p') || {}).textContent; const el = c.querySelector('p'), key = c.className + c.dataset.i; if (!el || !el.classList.contains('on')) return {}; if (window.__read === key + t && window.__turned !== key) { window.__turned = key; c.click(); } window.__read = key + t; return { t }; }); /* (a card is turned once, and only when it has been read: seen twice the same, not on its way out) */ if (q.t && seen[seen.length - 1] !== q.t.split('\n')[0]) seen.push(q.t.split('\n')[0]); if (i === 1 && OUT) await p.screenshot({ path: `${OUT}/end_card.png` }); if (q.id) next = q.id; }
  const all = seen.join(' | '); ok(/Day 12/.test(all) && /Day 27/.test(all) && /Day 41/.test(all) && !/RESULT/.test(all) && next === 'c01', 'CUT 3 -> the Day 12, 27 and 41 cards -> c01, with nothing in between', [all.slice(0, 260), next]);
  }

  if (!ONLY || ONLY === 'skip') {
  // ================================================================ skipping every cutscene lands on the same states
  await deploy(p); await pre();
  let r = await ev(() => { const D = window.D2(), o = {}; window.S(1); D.skip(); window.S(1.5); o.a = window.st(); o.npcs = D.npcs.length; o.crowd = D.crowds.neigh ? D.crowds.neigh.count().alive : 0; o.lim = !!D.lim && D.lim.slow; o.lamps = window.__app.raid.world.lamps.filter((l) => l.on).length > 3; return o; });
  ok(!r.a.cs && !r.a.cine && r.npcs === 4 && r.crowd === 16 && r.lim && r.lamps, 'CUT 1 skipped: the same gate, neighbours, slow walk, lamps back on', r);
  r = await ev(() => { const D = window.D2(), R = window.__app.raid, pl = R.player, o = {}; window.S(6); pl.pos.set(-13.5, 0, 9.5); window.S(1); let n = 0; while (R.stepI === 1 && n++ < 300) { window.lookAt(14, 5, 34); window.S(1 / 30); } window.S(0.6); o.cs = D.cs && D.cs.id; D.skip(); window.S(1.2); o.a = window.st(); o.open = R.world.prop('cylinder').open; o.ring = D.crowds.ring.count().alive; o.lens = !!D.actors.lens; o.lim = D.lim; o.ray = D.byId.c00_ray.running; return o; });
  ok(r.cs === 'manners' && !r.a.cs && r.open === 1 && r.ring === 118 && r.lens && !r.lim && r.ray && Math.hypot(r.a.pos[0] + 16.3, r.a.pos[1] - 11.1) < 2.5, 'CUT 2 skipped: lid off, lens up, the ring whole, you in it, the ray begun', r);
  r = await ev(() => { const D = window.D2(), R = window.__app.raid, pl = R.player, o = {}; window.crouch(true); pl.pos.set(-36, 0, -93); window.S(8, () => D.byId.c00_day2.running); window.S(16, () => D.byId.c00_day2.doneT >= 0); for (const c of R.world.loot) while (c.items.length) { const n = c.items.length; R.takeItem(c, 0); if (c.items.length === n) break; } document.querySelectorAll('.page button').forEach((b) => b.click()); R.hud.closePanels(); window.S(1); o.step = R.stepI; window.S(4); const st = R.world.stairsOf(R.world.home.b); const hb = R.world.anchor('home_bed'); pl.pos.set(hb.x, st.y, hb.z); window.crouch(true); window.S(115, () => !!D.flags.c00_hide); o.hide = !!D.flags.c00_hide; o.n = D.c00.n; const c9 = R.world.anchor('cellar_no9'); pl.pos.set(c9.x, 0, c9.z); window.S(1); o.cs = D.cs && D.cs.id; D.skip(); window.S(1.5); o.over = R.over; o.done = R.done; return o; });
  ok(r.step === 4 && r.hide && r.n === 0 && r.cs === 'bless' && r.over && r.done, 'CUT 3 skipped: the mission still ends complete', r);
  await ev(() => { window.__app.mode = 'raid'; }); await p.waitForFunction(() => window.__app.mode !== 'raid' && !window.__app.raid, null, { timeout: 60000 }).catch(() => {});
  }

  if (!ONLY || ONLY === 'cp') {
  // ================================================================ checkpoints: an abandoned run picks up at the ring, or in the bedroom
  await deploy(p, 1); await pre();
  let r = await ev(() => { const D = window.D2(), R = window.__app.raid, o = {}; window.S(1.4); o.a = window.st(); o.ring =D.crowds.ring ? D.crowds.ring.count().alive : 0; o.lens = !!D.actors.lens; o.open = R.world.prop('cylinder').open; o.ray = D.byId.c00_ray.running; o.cut = D.byId.c00_open.fired; return o; });
  ok(!r.a.cs && r.a.step === 2 && r.ring === 118 && r.lens && r.open === 1 && r.ray && !r.cut && Math.hypot(r.a.pos[0] + 16.3, r.a.pos[1] - 11.1) < 2.5, 'checkpoint 1: straight to the ring, the ray already turning, no cutscene', r);
  await deploy(p, 2); await pre();
  r = await ev(() => { const D = window.D2(), R = window.__app.raid, o = {}; window.S(14, () => D.byId.c00_day2.doneT >= 0); window.S(0.5); o.a = window.st(); o.indoor = !!R.player.indoor; o.lamps = R.world.lamps.filter((l) => l.on).length; o.ray = D.byId.c00_ray.fired; o.loot = R.world.loot.filter((c) => c.items.length).length; return o; });
  ok(r.a.step === 3 && r.indoor && r.a.pos[2] > 3 && r.lamps === 0 && !r.ray && r.loot === 4, 'checkpoint 2: the bedroom, thirty hours later, the kitchen stocked', r);
  }

  if (!process.env.SKIP_COOP && (!ONLY || ONLY === 'coop')) {
  // ================================================================ two tabs: the ring. Both are locked and released together; the guest sees the ring burn
  await p.close(); const c2 = await b.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 1 }); const A = await open(c2, 'c0a'), B = await open(c2, 'c0b'); const W = (pg, f, a, t = 240000) => pg.waitForFunction(f, a, { timeout: t, polling: 200 });
  await A.evaluate(() => { const a = window.__app; a.save.reset(); a.save.data.started = true; window.__dbg.play('c00'); }); await W(A, () => window.__app.mode === 'raid' && window.__app.raid && window.__app.raid.dir && window.__app.raid.dir.began);
  await W(B, () => window.__app.net.peers().some((q) => q.pres && q.pres.g && q.pres.g.s === 'raid' && q.pres.g.host && q.pres.g.mi === 'c00'));
  await B.evaluate(() => { const a = window.__app; a.save.reset(); a.save.data.started = true; const q = a.net.peers().find((q) => q.pres && q.pres.g && q.pres.g.mi === 'c00'); a.deploy(window.__dbg.mission('c00'), { seed: Math.floor(q.pres.g.seed), coop: { role: 'guest', host: q.id, rid: q.pres.g.rid } }); });
  await W(B, () => window.__app.mode === 'raid' && window.__app.raid && window.__app.raid.coop && window.__app.raid.isGuest); await W(A, () => window.__app.raid && window.__app.raid.coop && window.__app.raid.coop.list.length === 1).catch(async (e) => { console.log('  co-op: the host never listed the guest', JSON.stringify([await A.evaluate(() => { const a = window.__app, R = a.raid; return { mode: a.mode, raid: !!R, coop: !!(R && R.coop), list: R && R.coop && R.coop.list.length, t: R && R.time }; }), await B.evaluate(() => { const a = window.__app, R = a.raid; return { mode: a.mode, raid: !!R, ready: R && R.coop && R.coop.ready }; }), errs.slice(0, 3)])); throw e; });
  // CUT 1 is the host's to skip; the walk is not walked here: the host is stood at the ring and holds their eyes on the cylinder
  // (from here both tabs are stepped by hand, six frames each in turn: a tab in the background gets no frames of its own, and the machine's load must not decide the result)
  for (const pg of [A, B]) await pg.evaluate(() => { const a = window.__app; a.mode = 'probe'; window.S6 = () => { if (!a.raid) return; for (let i = 0; i < 6; i++) { if (window.__each) window.__each(); a.raid.update(1 / 30); } }; });
  const WS = async (pg, f, max = 40) => { for (let t = 0; t < max; t += 0.2) { await A.evaluate(() => window.S6()); await B.evaluate(() => window.S6()); if (await pg.evaluate(f)) return true; } throw new Error('co-op: waited ' + max + ' s of mission time for ' + String(f).slice(0, 140)); };
  await WS(A, () => !!window.__app.raid.dir.cs); await A.evaluate(() => window.__app.raid.dir.skip()); await WS(A, () => !window.__app.raid.dir.cs); await WS(B, () => !window.__app.raid.player.cine && Object.keys(window.__app.raid.dir.crowds).includes('neigh'));
  ok(await B.evaluate(() => window.__app.raid.dir.npcs.length === 4 && window.__app.raid.world.loot.filter((c) => c.items.length).length === 4), 'co-op: the guest has the same close (four neighbours with a line, the same four things in the kitchen)');
  await A.evaluate(() => { const R = window.__app.raid, pl = R.player; pl.pos.set(-13.5, 0, 9.5); window.__each = () => { if (!window.__app.raid || window.__app.raid.stepI !== 1) return; const c = window.__app.gfx.camera.position; pl.camYaw = Math.atan2(14 - pl.pos.x, 34 - pl.pos.z); pl.camPitch = Math.atan2(5 - c.y, Math.hypot(14 - c.x, 34 - c.z)); }; });
  await WS(A, () => window.__app.raid.dir.cs && window.__app.raid.dir.cs.id === 'manners'); await WS(B, () => window.__app.raid.player.cine); ok(true, 'co-op: CUT 2 locks the guest as well');
  await A.evaluate(() => { window.__each = null; window.__app.raid.dir.skip(); }); await WS(A, () => !window.__app.raid.dir.cs); await WS(B, () => !window.__app.raid.player.cine && window.__app.raid.dir.crowds.ring && window.__app.raid.dir.crowds.ring.count().alive > 100);
  let g = await B.evaluate(() => { const R = window.__app.raid, D = R.dir, pl = R.player; R.input.toggles.crouch = true; return { ring: D.crowds.ring.count().total, lens: !!D.actors.lens, at: Math.hypot(pl.pos.x + 16.3, pl.pos.z - 11.1), open: R.world.prop('cylinder').open }; });
  ok(g.ring === 118 && g.lens && g.at < 3 && g.open === 1, 'co-op: both are released together into the ring: the guest stands in it too, lid off, lens up', g);
  // the guest gets down, the host does not: the guest sees the ring burn; the host is caught and the set piece starts again for both (DEVIATION: the bible has the one who stood die alone)
  await WS(B, () => { const c = window.__app.raid.dir.crowds.ring.count(); return c.burning + c.burnt > 8; }); if (OUT) { await B.bringToFront(); await B.evaluate(() => window.__app.gfx.render(1 / 30, window.__app.raid.player.pos)); await B.screenshot({ path: `${OUT}/coop_guest_pass1.png` }); }
  await WS(A, () => window.__app.raid.dir.c00 && window.__app.raid.dir.c00.n === 1); await WS(B, () => { const c = window.__app.raid.dir.crowds.ring; return c && c.count().alive === 118 && c.count().burning === 0; });
  g = await B.evaluate(() => { const R = window.__app.raid, pl = R.player; return { at: Math.hypot(pl.pos.x + 16.3, pl.pos.z - 11.1), dead: !!pl.dead, cine: !!pl.cine }; }); const h = await A.evaluate(() => ({ n: window.__app.raid.dir.c00.n, dead: !!window.__app.raid.player.dead }));
  ok(h.n === 1 && !h.dead && !g.dead && g.at < 3, 'co-op: the host stood and was caught; nobody is dead; both are back on the first frame of the ray with the ring whole', [h, g]);
  await A.evaluate(() => { const a = window.__app; if (a.raid) { a.raid.dispose(); a.raid = null; } }); await B.evaluate(() => { const a = window.__app; if (a.raid) { a.raid.dispose(); a.raid = null; } });
  }

  ok(!errs.length, 'no page errors, no director warnings', errs.slice(0, 6));
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})();
