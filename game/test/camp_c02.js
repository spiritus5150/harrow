// c02 THE LIST, played by stepping the sim (probe mode), from its checkpoints:
//   a  a first morning: who walks, the Listener by the shops, the dead machine on the green, Odile and Tomas, the chalk lie,
//      the oil (Wren says hello, checkpoint 1), the valves (the bowling green, checkpoint 2), Dace across the wall, manners
//   b  from the valves: the green, "It just stopped", nine seconds with the recorder (the Listener hears it), THE COUNT,
//      the horn nothing answers, checkpoint 3
//   c  from the recording: the count again, Dace in the alley mouth, and food, the real end; clean dispose
//   d  co-op: the guest has the dead machine and the recorder point; the guest's hold is the recording
// node test/camp_c02.js   (PORT default 8142; OUT: screenshots; SEC=abcd picks sections; SHOTS=0 for no pictures)
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8142, OUT = process.env.OUT || '/tmp', SEC = process.env.SEC || 'abcd'; let fails = 0;
const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra).slice(0, 420) : '')); if (!c) fails++; };
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'];
const TOOLS = () => { const a = window.__app; a.mode = 'probe'; const R = a.raid, H = R.hud, D = R.dir, p = R.player; window.LOG = []; const L = (k, w, t) => window.LOG.push(k + '|' + (w || '') + '|' + t);
  const r0 = H.radio.bind(H); H.radio = (w, t) => { L('radio', w, t); return r0(w, t); }; const t0 = H.toast.bind(H); H.toast = (t) => { L('toast', '', t); return t0(t); };
  // (the morning's own Pyre is on its round: the test keeps the runner whole, it is the script that is being checked)
  window.S = (sec) => { const n = Math.max(1, Math.round(sec * 30)); for (let i = 0; i < n; i++) { if (a.raid.over) break; p.hp = p.maxHp; p.bleed = 0; a.raid.update(1 / 30); } };
  window.until = (f, max) => { let t = 0; while (t < max && !f() && !a.raid.over) { window.S(0.1); t += 0.1; } return !!f(); };
  window.said = (re) => window.LOG.some((l) => re.test(l)); window.idx = (re) => window.LOG.findIndex((l) => re.test(l));
  window.go = (x, z, y) => { p.pos.set(x, y === undefined ? R.world.floorAt(x, z, 0) : y, z); };
  window.takeAll = (id) => { let n = 0; for (const c of R.world.loot) { const i = c.items.findIndex((q) => q.id === id); if (i >= 0) { c.opened = true; R.takeItem(c, i); n++; } } return n; };
  window.prompt2 = () => (R.inter && R.inter.label) || '';
  // (the sun's shadow map is redrawn every other frame: two frames are drawn and both are given, the heavy one first)
  window.draw = () => { a.gfx.shake = 0; const g = a.gfx, I = g.renderer.info, one = () => { I.autoReset = false; I.reset(); g.render(1 / 30, p.pos); const o = { calls: I.render.calls, tris: I.render.triangles }; I.autoReset = true; return o; }; const u = one(), v = one(), hi = u.tris >= v.tris ? u : v, lo = hi === u ? v : u; return { calls: hi.calls, tris: hi.tris, calls2: lo.calls, tris2: lo.tris }; }; };
const perf = (r) => r.calls + ' draw calls / ' + r.tris + ' triangles with the shadow pass, ' + r.calls2 + ' / ' + r.tris2 + ' without (frames alternate)';
(async () => {
  const b = await chromium.launch({ args: ARGS }), errs = [];
  const open = async (ctx, n) => { const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(n + ' ' + (e.stack || e.message).slice(0, 500))); p.on('console', (m) => { if (/\[director\]/.test(m.text()) && !/ceiling|budget/.test(m.text())) errs.push(n + ' ' + m.text().slice(0, 300)); }); await p.goto(`http://localhost:${PORT}/index.html?p=${n}${Date.now() % 100000}`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 }); return p; };
  const ctx = await b.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 1 });
  const p = await open(ctx, 'c02');
  const ev = (f, a) => p.evaluate(f, a);
  const shot = async (name) => { if (process.env.SHOTS === '0') return; await ev(() => { window.draw(); }); await p.screenshot({ path: `${OUT}/c02_${name}.png`, timeout: 240000 }); };
  const settle = () => p.waitForFunction(() => { const a = window.__app; return !a.raid || !a.raid.over || a.mode !== 'probe'; }, null, { timeout: 9000 }).catch(() => {});
  const deploy = async (cp) => { await settle(); await ev(([cp]) => { const a = window.__app; if (a.raid) { a.raid.dispose(); a.raid = null; } a.mode = 'title'; a.save.reset(); a.save.data.started = true; a.save.data.done.c00 = true; a.save.data.done.c01 = true; if (cp) window.__dbg.flag('cp:c02', cp); window.__dbg.play('c02'); }, [cp]);
    await p.waitForFunction(() => window.__app.mode === 'raid' && !!window.__app.raid && !!window.__app.raid.dir && !window.__app.raid.over, null, { timeout: 300000 }); await p.waitForTimeout(500); await ev(TOOLS); };

  if (SEC.includes('a')) { // ---------------------------------------------- a first morning
    await deploy(0);
    let r = await ev(() => { const a = window.__app, R = a.raid, D = R.dir, p = R.player, o = {}; window.S(14); o.pos = [Math.round(p.pos.x), Math.round(p.pos.z)];
      o.odile = window.said(/radio\|odile\|Two oil, three valves, and food\. Don't loot what you can't carry home\./); o.tomas = window.said(/radio\|tomas\|There's a Listener hung up by the shops\. No eye\. It hears\. Walk past it like you're in church\./);
      const L = R.al.list.filter((q) => q.kind === 'listener'); o.listener = L.map((q) => [Math.round(q.pos.x), Math.round(q.pos.z)]); o.mag = R.rivals.filter((v) => v.faction === 'magpie').map((v) => v.name + (v.truce ? '' : '!')).join(','); o.free = R.tripods.filter((t) => t !== D.tripod('c02_dead')).length; o.dr = R.drones.length;
      const T = D.tripod('c02_dead'); o.dead = T && [Math.round(T.pos.x), Math.round(T.pos.z), T.dark === true && T.spot.intensity === 0 && (!T.cone.visible || T.cone.material.uniforms.power.value === 0) && T.emit.emissiveIntensity === 0 && T.state !== 'stunned', Math.round(T.group.position.y * 10) / 10]; const B = R.world.bleak; o.ring = !!B && B.weedAt(-31, -31) > 0 && B.weedDeadAt(-31, -31) && B.weedDeadAt(-28.6, -29.2) && !B.weedDeadAt(-31, -46) && T.legs.every((L) => B.weedDeadAt(L.foot.x, L.foot.z) || B.weedDeadAt(L.foot.x - 1, L.foot.z) || B.weedDeadAt(L.foot.x + 1, L.foot.z)); o.leg = Math.round(Math.min(...T.legs.map((L) => Math.hypot(L.foot.x + 27.4, L.foot.z + 23.2))) * 10) / 10; o.crows = !!D.m.flk && D.m.flk.some((f) => f.id === 'c02_crows' && f.done); o.hatch = R.world.extracts.map((e) => [Math.round(e.x), Math.round(e.z)])[0]; o.chalk = !!D.p.by.c02_chalk; o.notes = R.world.loot.filter((c) => c.dropped && c.items.some((i) => i.id === 'note')).length; o.step = R.questTargets().length; return o; });
    ok(Math.hypot(r.pos[0] - 103, r.pos[1] - 93) < 6 && r.hatch[0] === 108 && r.hatch[1] === 98, 'out of the hatch, and the hatch is where the mission\'s seed puts it (north-east)', [r.pos, r.hatch]); ok(r.odile && r.tomas, 'Odile\'s list, and Tomas on the Listener'); ok(r.listener.length === 1 && Math.hypot(r.listener[0][0] + 40, r.listener[0][1] + 71) < 9, 'one Listener, staked by the shops', r.listener);
    ok(r.free === 1 && r.dr === 1 && r.mag.length > 0 && !/!/.test(r.mag), 'one Pyre on its round, one Lantern, the Magpies under truce', r); ok(r.dead && r.dead[0] === -31 && r.dead[1] === -31 && r.dead[2] && r.ring && r.crows && r.leg < 2, 'on the bowling green a machine stands dark (tripod.pose stand + dark), dead white weed round every foot, crows settled on it, and the recorder\'s point is at one of its feet', [r.dead, r.ring, r.crows, r.leg]); ok(r.chalk && r.notes === 4, 'the chalk is on the doors; four pages lie where the bible puts them', r.notes);
    r = await ev(() => { const a = window.__app, R = a.raid, D = R.dir, o = {}; window.go(47.5, 25); window.S(9); o.lie = window.said(/radio\|tomas\|The chalk\? Magpie marks\. Ring means it's been done\. Stroke through means don't bother\./);
      window.go(103, 93); o.oil = window.takeAll('q_oil'); window.S(1); o.step1 = R.stepI; window.S(20); o.cp1 = D.flags.cp; o.w1 = window.said(/radio\|wren\|Wren, radio room\. Hello\. You're the new one\. I can hear your boots, that's how good this set nearly is\./); o.w2 = window.said(/radio\|wren\|Three valves and I can hear past the river\. Tool chests\. They're the ones shaped like small glass onions\./); o.order = window.idx(/Wren, radio room/) < window.idx(/Three valves and I can hear/);
      o.val = window.takeAll('q_radio'); window.S(1); o.step2 = R.stepI; window.S(22); o.cp2 = D.flags.cp; o.w3 = window.said(/radio\|wren\|That's the set\. Before you come down — there's one of them on the bowling green that hasn't moved in four days\. I want to know what it sounds like\./); o.t3 = window.said(/radio\|tomas\|She wants you to walk up to a Tripod and listen to it\. I've told her no\. Go on, then\./); o.mark = R.questTargets().map((t) => t.label).join(','); return o; });
    ok(r.lie, 'past a ringed door: the chalk lie, said easily'); ok(r.oil >= 2 && r.step1 === 1 && r.cp1 >= 1 && r.w1 && r.w2 && r.order, 'two oil: checkpoint 1 and Wren says hello', r); ok(r.val >= 3 && r.step2 === 2 && r.cp2 === 2 && r.w3 && r.t3 && /bowling green/.test(r.mark), 'three valves: checkpoint 2, and the bowling green is on the list', r);
    r = await ev(() => { const a = window.__app, R = a.raid, D = R.dir, o = {}; const v = R.rivals.find((q) => q.faction === 'magpie' && !q.dead); o.before = !window.said(/Mole\. New mole/); window.go(v.pos.x + 9, v.pos.z + 6); window.S(8); o.dace = window.said(/radio\|magpie\|Mole\. New mole\. We saw this street first, so you take the left side and we don't have a problem\./); o.calm = !v.hostile;
      o.rep0 = R.repChange(); v.hailedBy(R.player); window.S(9); o.hailed = !!v.squad.hailed; o.manners = window.said(/radio\|magpie\|Manners\. Odile's finally hired someone with manners\./); o.rep1 = R.repChange(); window.draw(); return o; });
    ok(r.before && r.dace && r.calm, 'within 20 m of the Magpies: Dace, across the wall; nobody shoots', r); ok(r.hailed && r.manners && r.rep1 === r.rep0 + 1, 'a hail: "Manners." and one better with the Magpies', r);
    await shot('a_dace');
  }

  if (SEC.includes('b')) { // ---------------------------------------------- the bowling green
    await deploy(2);
    let r = await ev(() => { const a = window.__app, R = a.raid, D = R.dir, p = R.player, o = {}; window.S(3); o.step = R.stepI; o.bag = p.bag.map((s) => s.id + s.n).join(' '); o.noHello = !window.said(/Wren, radio room/); o.far = !D.flags.c02_green;
      window.go(-14, -16); p.camYaw = Math.atan2(-17, -15); p.camPitch = 0.55; window.S(3); { const F = D.m.flk && D.m.flk.find((f) => f.id === 'c02_crows'); o.up = !!F && !F.done && F.t > 0.5 && F.t < 4 && F.im.instanceMatrix.array[13] > 24; } o.ri = window.draw(); window.S(5); o.green = !!D.flags.c02_green; o.step3 = R.stepI; o.line = window.said(/radio\|tomas\|No shell holes\. Nothing's hit it\. It just stopped\./); o.mark = R.questTargets().map((t) => t.label).join(','); o.ri = window.draw(); return o; });
    ok(r.step === 2 && /q_oil2/.test(r.bag) && /q_radio3/.test(r.bag) && r.noHello, 'checkpoint 2 gives the oil and the valves back and does not say hello twice', r); ok(r.far && r.green && r.step3 === 3 && r.line && /dead machine/.test(r.mark), 'the green: "It just stopped", and the marker is the dead machine', r);
    console.log('PERF the bowling green: ' + perf(r.ri)); ok(r.up, 'crows lift off the dead machine as the runner comes on it', r.up);
    await shot('b_green');
    r = await ev(() => { const a = window.__app, R = a.raid, D = R.dir, p = R.player, o = {}; window.go(-26, -20.8); p.camYaw = p.h.yaw = Math.atan2(-1.4, -2.4); p.camPitch = -0.1; window.S(0.4); o.prompt = window.prompt2(); const L = R.al.list.find((q) => q.kind === 'listener'); o.sus0 = L.sus;
      a.input.held.interact = true; window.S(4.5); o.half = !D.flags.c02_rec; o.sus1 = L.sus; window.draw(); return o; });
    ok(/HOLD THE RECORDER TO IT/.test(r.prompt) && r.half, 'the recorder is a nine-second hold against its leg', r.prompt); ok(r.sus1 > r.sus0, 'the Listener by the shops fills a little', [r.sus0, r.sus1]);
    await shot('b_recorder');
    r = await ev(() => { const a = window.__app, R = a.raid, D = R.dir, o = {}; window.S(5.5); a.input.held.interact = false; o.rec = !!D.flags.c02_rec; o.cp = D.flags.cp; o.step = R.stepI; window.S(40);
      o.w1 = window.said(/radio\|wren\|Nothing\. Not off like a wireless is off\. Off like — nobody home\./); o.w2 = window.said(/radio\|wren\|The live ones have a count under their Hymn\. I've got it clean now\. Nine thousand four hundred and eight\. It's going down\./); o.t = window.said(/radio\|tomas\|Counting what\?/); o.w3 = window.said(/radio\|wren\|I don't know\. I'll put it on the board\./);
      o.order = window.idx(/nobody home/) < window.idx(/Nine thousand four hundred and eight/) && window.idx(/Nine thousand/) < window.idx(/Counting what/) && window.idx(/Counting what/) < window.idx(/put it on the board/); o.notYet = !window.said(/It's just calling/); const t0 = R.time; window.until(() => !!D.flags.c02_heard, 60); o.wait = Math.round(R.time - t0);
      o.call = window.said(/radio\|wren\|Did you hear — that's 'found'\. But nothing's answering it\. They always answer\. …It's just calling\./); return o; });
    ok(r.rec && r.cp === 3 && r.step === 4, 'recorded: checkpoint 3, and food', r); ok(r.w1 && r.w2 && r.t && r.w3 && r.order, 'THE COUNT: nine thousand four hundred and eight, in the bible\'s order', r); ok(r.notYet && r.call && r.wait > 10, 'twenty seconds on: the horn that nothing answers, and Wren', r);
  }

  if (SEC.includes('c')) { // ---------------------------------------------- home
    await deploy(3);
    let r = await ev(() => { const a = window.__app, R = a.raid, D = R.dir, p = R.player, o = {}; window.S(3); o.step = R.stepI; o.pos = [Math.round(p.pos.x), Math.round(p.pos.z)]; o.noPoint = !/RECORDER/.test(window.prompt2()); window.S(30); o.count = window.said(/Nine thousand four hundred and eight/); o.noDace = !D.actors.dace;
      window.go(100, 88); p.camYaw = Math.atan2(91.5 - 100, 80.5 - 88); window.S(9); const n = D.actors.dace && D.actors.dace.npc; o.dace = n && [Math.round(n.pos.x), Math.round(n.pos.z)]; window.draw(); return o; });
    ok(r.step === 4 && r.noPoint && r.count, 'checkpoint 3: the recording is kept, and the count is said again', r); ok(r.noDace && r.dace && Math.hypot(r.dace[0] - 91.5, r.dace[1] - 80.5) < 3, 'by the hatch Dace steps out of the alley', r.dace);
    await shot('c_dace');
    r = await ev(() => { const a = window.__app, R = a.raid, D = R.dir, o = {}; window.S(26); o.d1 = window.said(/radio\|magpie\|One thing, mole, free\. Those rings on the doors\. Your old man tell you they're ours\?/); o.d2 = window.said(/radio\|magpie\|We don't chalk\. Chalk's a thing people do who think they'll be coming back\. Ask your quartermaster who draws rings\./); o.order = window.idx(/One thing, mole/) < window.idx(/We don't chalk/);
      window.until(() => !D.actors.dace, 40); o.gone = !D.actors.dace;
      for (const c of R.world.loot) { if (R.stepI > 4) break; for (let i = c.items.length - 1; i >= 0; i--) if (c.items[i].id !== 'note') R.takeItem(c, i); } window.S(1); o.step = R.stepI; o.done = R.done; return o; });
    ok(r.d1 && r.d2 && r.order && r.gone, 'her two lines about the chalk; then she is gone', r); ok(r.step === 5 && r.done, 'and food: every step done', r);
    await ev(() => { const r = window.__app.raid; r.done = true; r.extract(); });
    await p.waitForFunction(() => window.__app.save.data.done.c02, null, { timeout: 30000 }).catch(() => {});
    r = await ev(() => { const a = window.__app, S = a.save.data; return { done: !!S.done.c02, cp: S.camp.flags['cp:c02'], mode: a.mode }; });
    ok(r.done && r.mode === 'result', 'the real end: the result screen, c02 done', r);
    await deploy(3);
    r = await ev(() => { const a = window.__app, g = a.gfx, R = a.raid, o = {}; window.S(3); R.dispose(); a.raid = null; let left = 0; g.scene.traverse((q) => { if (/^dir-/.test(q.name)) left++; }); o.left = left; o.cls = document.body.classList.contains('dcine'); a.mode = 'title'; return o; });
    ok(r.left === 0 && !r.cls, 'the scene is clean after dispose', r);
  }

  if (SEC.includes('d')) { // ---------------------------------------------- co-op: the guest holds the recorder
    await p.close(); const c2 = await b.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 1 }); const A = await open(c2, 'c2a'), B = await open(c2, 'c2b'); const W = (pg, f, a, t = 900000) => pg.waitForFunction(f, a, { timeout: t, polling: 200 });
    await A.evaluate(() => { const a = window.__app; a.save.data.started = true; window.__dbg.flag('cp:c02', 2); window.__dbg.play('c02'); }); await W(A, () => window.__app.mode === 'raid');
    await W(B, () => window.__app.net.peers().some((q) => q.pres && q.pres.g && q.pres.g.s === 'raid' && q.pres.g.host && q.pres.g.mi === 'c02')); await B.evaluate(() => { const a = window.__app; a.save.data.started = true; const m = window.__dbg.CAMPAIGN_MISSIONS.find((q) => q.id === 'c02'), q = a.net.peers().find((q) => q.pres && q.pres.g && q.pres.g.mi === 'c02'); a.deploy(m, { seed: Math.floor(q.pres.g.seed), coop: { role: 'guest', host: q.id, rid: q.pres.g.rid } }); }); await W(B, () => window.__app.mode === 'raid'); await W(B, () => window.__app.raid.coop && window.__app.raid.coop.ready); await W(A, () => window.__app.raid.coop.list.length === 1);
    ok(await A.evaluate(() => window.__app.raid.dir.acts.length) === await B.evaluate(() => window.__app.raid.dir.acts.length), 'host and guest number the script\'s actions alike', await A.evaluate(() => window.__app.raid.dir.acts.length));
    // (both tabs in probe mode, stepped in turn: see camp_c01.js)
    await A.evaluate(TOOLS); await B.evaluate(TOOLS);
    // what the wire carries to the guest's director from here on, by kind, and which leaves (for when something does not arrive)
    await B.evaluate(() => { const D = window.__app.raid.dir, f = D.onNet.bind(D); window.NET = {}; window.NETX = []; D.onNet = (d, from) => { if (d && d.k) { window.NET[d.k] = (window.NET[d.k] || 0) + 1; if (d.k === 'x') { const a = D.acts[d.u]; if (a) window.NETX.push(a.a + (a.id ? ':' + a.id : '')); } } return f(d, from); }; });
    const tick = async (sec, until, at, hold) => { for (let t = 0; t < sec; t += 0.25) { await A.evaluate((at) => { window.go(at[0], at[1]); window.S(0.25); }, at.A); await A.waitForTimeout(25); await B.evaluate(([at, hold]) => { const a = window.__app, P = a.raid.player; window.go(at[0], at[1]); P.camYaw = P.h.yaw = Math.atan2(-1, -1); a.input.held.interact = !!hold; window.S(0.25); }, [at.B, hold]); await B.waitForTimeout(25); if (until && await until()) return true; } return false; };
    const FAR = { A: [103, 93], B: [100, 90] }, GREEN = { A: [-22, -22], B: [-26, -20.8] };
    // both by the hatch: nobody is near the green, so nothing there has been triggered by anybody yet
    let g = await tick(40, () => B.evaluate(() => { const D = window.__app.raid.dir, T = D.tripod('c02_dead'); return !!T && T.dark === true && !!D.p.by.c02_chalk; }), FAR); ok(g, 'the guest has the dead machine, and it is dark on the guest\'s screen too');
    let v = await B.evaluate(() => { const R = window.__app.raid, D = R.dir, T = D.tripod('c02_dead'), B = R.world.bleak, L = R.al && R.al.list.find((q) => q.kind === 'listener'), F = D.m.flk && D.m.flk.find((f) => f.id === 'c02_crows'); return { cone: !!(T && T.cone && T.cone.visible && T.cone.material.uniforms.power.value > 0), spot: T && T.spot.intensity, weed: !!B && B.weedDeadAt(-31, -31), crows: !!F, listener: L && [Math.round(L.pos.x), Math.round(L.pos.z)], green: !!D.flags.c02_green, rec: !!D.u.pts.rec, hatch: R.world.extracts.map((e) => [Math.round(e.x), Math.round(e.z)])[0] }; });
    ok(v.weed && v.crows && v.hatch[0] === 108 && v.hatch[1] === 98, 'the guest has the dead white weed, the crows and the same town (the hatch in the north-east)', v); ok(v.listener && Math.hypot(v.listener[0] + 40, v.listener[1] + 71) < 9, 'the Listener is by the shops on the guest\'s screen', v.listener); ok(!v.green && !v.rec, 'nothing on the green has started while both stand at the hatch', v);
    console.log('NOTE guest: searchlight cone of the dark machine ' + (v.cone ? 'IS drawn (the director\'s `dark` leaves it: DIRECTOR_REQUESTS)' : 'is not drawn') + ', spot ' + v.spot);
    // the host walks on to the green; the guest stands at the machine's leg
    g = await tick(40, async () => (await A.evaluate(() => !!window.__app.raid.dir.flags.c02_green)) && (await B.evaluate(() => !!window.__app.raid.dir.u.pts.rec)), GREEN);
    v = await B.evaluate(() => { const D = window.__app.raid.dir, F = D.m.flk && D.m.flk.find((f) => f.id === 'c02_crows'); return { net: window.NET, x: window.NETX.slice(-14), rec: !!D.u.pts.rec, green: !!D.flags.c02_green, up: !!F && !F.done, prompt: window.prompt2(), beats: Object.values(D.byId).filter((b) => b.fired).map((b) => b.beat.id).join(' ') }; });
    ok(g, 'the host reaching the green gives the guest the recorder point', v); ok(v.up, 'and the guest\'s crows lift too', v.up);
    await tick(3, null, GREEN); v = await B.evaluate(() => window.prompt2()); ok(/HOLD THE RECORDER TO IT/.test(v), 'the guest standing at the leg is offered HOLD THE RECORDER TO IT', v);
    await tick(30, () => A.evaluate(() => !!window.__app.raid.dir.flags.c02_rec), GREEN, true); await B.evaluate(() => { window.__app.input.held.interact = false; });
    const h = await A.evaluate(() => { const R = window.__app.raid, D = R.dir; return { rec: !!D.flags.c02_rec, step: R.stepI, cp: D.flags.cp, by: D.flags['use_by:rec'] }; });
    ok(h.rec && h.step === 4 && h.by === 'guest', 'the guest\'s nine seconds are the recording', h);
    await tick(24, () => B.evaluate(() => window.said(/Nine thousand four hundred and eight/)), GREEN); v = await B.evaluate(() => ({ count: window.said(/radio\|wren\|The live ones have a count under their Hymn\. I've got it clean now\. Nine thousand four hundred and eight\. It's going down\./), gone: !window.__app.raid.dir.u.pts.rec, net: window.NET }));
    ok(v.count && v.gone, 'the guest hears THE COUNT, and the recorder point is gone from its screen', v);
    await B.evaluate(() => { window.draw(); });
    await B.screenshot({ path: `${OUT}/c02_coop_guest.png` });
  }
  console.log('errors:', errs.length ? errs : 'none'); console.log(fails || errs.length ? 'FAILED' : 'ALL PASS'); await b.close(); process.exit(fails || errs.length ? 1 : 0);
})();
