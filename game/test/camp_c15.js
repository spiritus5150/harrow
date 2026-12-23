// c15 DEAD CITY, walked start to finish by stepping the sim (probe mode), on both roads and with both readers:
//   A  path 'alone', saved 'wren': the opening watched; the dead machines; the weed's wave and the colour; the people; the
//      last call (60 m); the handset (120 m); the signpost and P49; back to the gate; the bell (6 s, watched); the last
//      picture; the ending through the real end path.
//   B  path 'column', saved 'halloran': the opening skipped (same state); the Burrow on the kerb and Odile's line; the
//      bell FIRST (cutscene skipped: same state); the handset is Halloran's; the day does not end until the note is read.
// Then budget + draw calls, clean dispose, and a two-tab co-op run (the guest unhooks the bell; the co-op wording).
// node test/camp_c15.js   (PORT default 8148; OUT: screenshots; SKIP_COOP=1 / ONLY_COOP=1; SHOTS=0 for no pictures)
const { chromium } = require(process.env.PW || 'playwright');
const PORT = process.env.PORT || 8148, OUT = process.env.OUT || '/tmp'; let fails = 0;
const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra).slice(0, 380) : '')); if (!c) fails++; };
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'];
const X = -31, Z0 = -102.5, BELL = [-30.4, -119.1], POST = [-22.6, 119.4];
(async () => {
  const b = await chromium.launch({ args: ARGS }), errs = [];
  const open = async (ctx, n) => { const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(n + ' ' + (e.stack || e.message).slice(0, 500))); p.on('console', (m) => { if (/\[director\]/.test(m.text()) && !/ceiling|budget/.test(m.text())) errs.push(n + ' ' + m.text().slice(0, 300)); }); await p.goto(`http://localhost:${PORT}/index.html?p=${n}${Date.now() % 100000}`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 }); return p; };
  const ctx = await b.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 1 });
  let p = await open(ctx, 'd');
  const ev = (f, a) => p.evaluate(f, a);
  const shot = async (name) => { if (process.env.SHOTS === '0') return; await ev(() => { const a = window.__app; a.gfx.render(1 / 30, a.raid.player.pos); }); await p.screenshot({ path: `${OUT}/c15_${name}.png` }); };
  const deploy = async (flags) => { await ev((flags) => { const a = window.__app; if (a.raid) { a.raid.dispose(); a.raid = null; } a.mode = 'title'; a.save.reset(); a.save.data.started = true; for (const k of Object.keys(flags)) window.__dbg.flag(k, flags[k]);
      // the log starts before the raid does: the opening is already running when the page says 'raid'
      window.LOG = []; window.__dbg.play('c15'); }, flags); await p.waitForFunction(() => window.__app.mode === 'raid' && !!window.__app.raid && !!window.__app.raid.dir, null, { timeout: 300000 });
    await ev(() => { const a = window.__app; a.mode = 'probe'; const R = a.raid, H = R.hud; const L = (k, w, t) => window.LOG.push(k + '|' + (w || '') + '|' + t);
      const r0 = H.radio.bind(H); H.radio = (w, t) => { L('radio', w, t); return r0(w, t); }; const pg0 = H.showPage.bind(H); H.showPage = (pg) => { L('page', pg[0], pg[1]); return pg0(pg); };
      const C = R.dir.cine, c0 = C.setCap.bind(C); C.setCap = (t, w, ...x) => { if (t) L('cap', w, t); return c0(t, w, ...x); };
      window.S = (sec, each) => { const n = Math.max(1, Math.round(sec * 30)); for (let i = 0; i < n; i++) { a.raid.update(1 / 30); if (each && each()) break; } };
      window.said = (re) => window.LOG.some((l) => re.test(l)); window.until = (f, max) => { let t = 0; while (t < max && !f()) { window.S(0.5); t += 0.5; } return f(); };
      window.go = (x, z) => { R.player.pos.set(x, 0, z); };
      window.state = () => { const D = R.dir, W = R.world; return { cs: D.cs ? D.cs.id : null, cine: !!R.player.cine, fade: Math.round(D.cine.fade.v * 10) / 10, weed: D.c15city ? Math.round(D.c15city.r) : null, /* (how far from the gate the dead weed has gone white) */ tenor: D.p.by.tenor ? [Math.round(D.p.by.tenor.o.group.position.y * 10) / 10, Math.round(D.p.by.tenor.o.group.position.z * 10) / 10] : null, sat: Math.round(R.gfx.fu.sat.value * 100) / 100, rain: R.fx.rainMat.uniforms.amount.value, step: R.stepI, done: R.done, pl: [Math.round(R.player.pos.x), Math.round(R.player.pos.z)], use: D.u.list.filter((u) => !u.done).map((u) => u.id), props: Object.keys(D.p.by).sort(), crowds: Object.keys(D.crowds).sort(), npcs: D.npcs.map((n) => n.id || n.name), hp: R.player.hp >= R.player.maxHp - 0.01 }; }; }); };

  if (!process.env.ONLY_COOP) {
  // ================================================================ A: alone, Wren
  await deploy({ path: 'alone', saved: 'wren' });
  let r = await ev(() => { const R = window.__app.raid, D = R.dir, o = {}; window.S(0.5); o.s0 = window.state(); o.trip = R.tripods.map((T) => [T.caste || T.kind || '', !!T.dark, T.state, Math.round(T.pos.x), Math.round(T.pos.z)]); o.dr = R.drones.length; o.riv = R.rivals.length; o.al = R.al.list.length; o.lamps = R.world.lamps.filter((l) => l.on && Math.hypot(l.x - 3, l.z - 67) > 4).length; /* (the one lamp at the Office is the level's own: the Burrow's) */ return o; });
  ok(r.s0.cs === 'open', 'it opens on a cutscene at the gate (the bell in the Bellman\'s ribs)', r.s0);
  ok(r.trip.length === 6 && r.trip.every((t) => t[1]) && r.dr === 0 && r.riv === 0 && r.al === 0, 'six machines, every one of them dark and still; nothing else in the city', r.trip);
  ok(r.s0.rain === 0 && r.s0.weed < 45 && r.s0.sat < 0.6 && r.lamps === 0, 'morning, the rain off, the weed still red, the grade still grey; nothing is lit', [r.s0.rain, r.s0.weed, r.s0.sat, r.lamps]);
  await ev(() => window.S(5)); await shot('01_bell_in_the_ribs'); await ev(() => window.S(9)); await shot('02_the_street');
  r = await ev(() => { const o = {}; window.until(() => !window.__app.raid.dir.cs, 30); window.S(4); o.s = window.state(); o.cap = window.said(/cap\|\|You are by yourself\. People pass\. Nobody knows you\./); o.two = window.said(/The two of you/); return o; });
  ok(!r.s.cs && !r.s.cine && r.s.fade === 0 && Math.abs(r.s.pl[0] + 31) < 3 && Math.abs(r.s.pl[1] + 102.5) < 3, 'then the runner has the street, at the gate', r.s);
  ok(r.cap && !r.two && r.s.crowds.includes('pass') && !r.s.crowds.includes('burrow') && !r.s.npcs.length, '(alone) "You are by yourself. People pass. Nobody knows you." — and people do pass', [r.cap, r.s.crowds, r.s.npcs]);
  ok(r.s.props.includes('tenor') && (await ev(() => { const W = window.__app.raid.world; return !!W.prop('pens_gate') && !!W.prop('signpost'); })) && r.s.use.includes('bell'), 'the gate, the signpost, the bell hung in the ribs (and it can be unhooked from the first)', [r.s.props, r.s.use]);
  await shot('03_alone');
  // the walk
  r = await ev(([X, Z0]) => { const R = window.__app.raid, D = R.dir, o = {}, w = []; for (const m of [10, 30, 45, 58]) { window.go(X, Z0 + m); window.S(1.5); w.push([m, Math.round(D.c15city.r), Math.round(R.gfx.fu.sat.value * 100) / 100]); } o.w = w; o.crowds = Object.keys(D.crowds).sort(); window.go(X, Z0 + 61); window.S(1); o.last = D.byId.last.fired; window.until(() => window.said(/the last of them/), 40); o.cap = window.said(/cap\|\|That was the last of them, in this district\. It did not finish\./); o.t = Math.round(D.rt - D.byId.last.firedT); return o; }, [X, Z0]);
  ok(r.w.every((q, i) => i === 0 || (q[1] > r.w[i - 1][1] && q[2] >= r.w[i - 1][2])), 'the weed goes white and the colour comes back a step at a time as you walk', r.w);
  ok(r.crowds.includes('f1') && r.crowds.includes('f2'), 'people are coming out, in ones and twos', r.crowds);
  ok(r.last === 1 && r.cap && r.t >= 15, '60 m: the call, twice, and half a third; "That was the last of them, in this district. It did not finish."', r);
  await shot('04_sixty_metres');
  r = await ev(([X, Z0]) => { const R = window.__app.raid, D = R.dir, o = {}; window.go(X, Z0 + 100); window.S(2); window.go(X, Z0 + 121); window.S(1); window.until(() => window.said(/radio\|wren\|I'm going to read out/), 60); o.w1 = window.said(/radio\|wren\|…to any station\. To any station\. This is Marlow, in the Cradle, on every band I've got\. They're down\. All of them here are down\./); o.w2 = window.said(/radio\|wren\|I'm going to read out how it was done\. It will take a while\. There's a lot of names\. I'm going to start with a man called Tomas\./); o.h = window.said(/radio\|halloran/); o.s = window.state(); return o; }, [X, Z0]);
  ok(r.w1 && r.w2 && !r.h, '120 m: the handset, and it is Wren: "…I\'m going to start with a man called Tomas."', [r.w1, r.w2, r.h]);
  ok(r.s.weed >= 100 && r.s.sat >= 1, 'by the church the weed is white and the colour is back', [r.s.weed, r.s.sat]);
  await ev(([X, Z0]) => { const R = window.__app.raid; window.go(X, Z0 + 128); R.player.camYaw = 0; R.player.yaw = 0; window.S(3); }, [X, Z0]); await shot('05_under_the_dead_machine');
  r = await ev(([POST]) => { const a = window.__app, R = a.raid, D = R.dir, o = {}; window.go(POST[0] - 3, POST[1] - 9); window.S(0.5); o.pre = D.flags.c15_post || false; window.go(POST[0] - 2, POST[1]); window.S(1); o.post = D.flags.c15_post; o.step = R.stepI; o.prompt = R.inter && R.inter.label; const E = R.world.prop('signpost'); o.board = !!E; a.input.held.interact = true; window.S(1.2); a.input.held.interact = false; window.S(0.3); o.page = window.LOG.filter((l) => /^page\|/.test(l)).map((l) => l.slice(0, 70)); o.notes = R.notes.slice(); return o; }, [POST]);
  ok(!r.pre && r.post === true && r.step === 1 && r.board, '200 m: the signpost is step 1', r);
  ok(/NOTE/.test(r.prompt || '') && r.notes.includes('P49'), 'the note under the glass is the page P49', [r.prompt, r.page]);
  await shot('06_signpost_note');
  r = await ev(() => { const R = window.__app.raid, o = {}; R.hud.pageEl && R.hud.pageEl.querySelector('button').click(); window.S(6); o.done = R.done; o.cs = window.state().cs; return o; });
  ok(!r.done && !r.cs, 'the day does not end at the signpost: the bell is still to do', r);
  await ev(([POST]) => { const R = window.__app.raid; window.go(POST[0] - 5, POST[1] - 2); R.player.camYaw = 1.2; R.player.yaw = 1.2; window.S(0.3); }, [POST]); await shot('07_signpost');
  // back at the gate: the bell
  r = await ev(([BELL]) => { const a = window.__app, R = a.raid, D = R.dir, o = {}; window.go(BELL[0] + 1.6, BELL[1] + 1.6); window.S(0.5); o.prompt = R.inter && R.inter.label; a.input.held.interact = true; window.S(5.5); o.early = D.u.used('bell'); window.S(0.8); a.input.held.interact = false; o.used = D.u.used('bell'); window.S(0.4); o.cs = D.cs && D.cs.id; const a0 = window.state().tenor; window.S(6); o.props = Object.keys(D.p.by).sort(); o.tenor = [a0, window.state().tenor]; return o; }, [BELL]);
  ok(r.prompt === 'UNHOOK THE BELL' && !r.early && r.used && r.cs === 'bell', 'UNHOOK THE BELL is a six-second hold', r);
  ok(r.props.includes('tenor') && r.tenor[1][0] < 2.6 && Math.abs(r.tenor[1][1] - BELL[1]) > 1, 'it drops onto the road, goes over and rolls (the same bell, on every screen)', r.tenor);
  await shot('08_the_bell_down');
  r = await ev(() => { const R = window.__app.raid, D = R.dir, o = {}; window.until(() => window.said(/St Brannock/), 20); o.cap = window.said(/cap\|\|It was St Brannock's tenor\. Somebody will want it back\./); window.until(() => D.cs && D.cs.id === 'last', 30); o.last = D.cs && D.cs.id; o.rung = D.flags.c15_rung; o.early = !!D.flags.c15_bell; window.S(9); return o; });
  ok(r.cap && r.rung && r.last === 'last' && !r.early, '"It was St Brannock\'s tenor. Somebody will want it back." — and then the last picture', r);
  await shot('09_last_picture');
  r = await ev(async () => { const a = window.__app, R = a.raid, D = R.dir, o = {}; window.until(() => D.flags.c15_bell === true, 30); window.S(0.5); o.bell = D.flags.c15_bell; o.done = R.done; o.hp = R.player.hp >= R.player.maxHp - 0.01; let ended = null; const e0 = a.endRaid.bind(a); a.endRaid = (x) => { ended = { ok: x.ok, complete: x.complete, finale: x.finale }; a.endRaid = e0; return e0(x); }; const t0 = Date.now(); while (!ended && Date.now() - t0 < 60000) { if (a.raid && !a.raid.over) for (let i = 0; i < 30; i++) a.raid.update(1 / 30); await new Promise((q) => setTimeout(q, 50)); } await new Promise((q) => setTimeout(q, 3500)); o.ended = ended; o.doneSave = !!a.save.data.done.c15; o.pages = (a.save.data.pages || []).includes('P49'); o.over = !!a.save.data.ended; o.mode = a.mode; return o; });
  ok(r.bell === true && r.done && r.hp, 'every step done; nothing in the whole walk hurt the runner', r);
  ok(r.ended && r.ended.ok && r.ended.complete && r.doneSave && r.pages && r.mode === 'result', 'the mission ends itself, is saved, P49 is kept, and the shell goes on to the ending', r);
  if (process.env.SHOTS !== '0') { await p.waitForTimeout(2500); await p.screenshot({ path: `${OUT}/c15_10_ending.png` }); }
  await p.close(); p = await open(ctx, 'd2');

  // ================================================================ B: the column, Halloran; the opening skipped; the bell first
  await deploy({ path: 'column', saved: 'halloran' });
  r = await ev(() => { const R = window.__app.raid, D = R.dir, o = {}; window.S(1); o.cs = D.cs && D.cs.id; D.skip(); window.S(1.5); o.s = window.state(); o.alone = window.said(/by yourself/); o.n = D.crowds.burrow ? D.crowds.burrow.n : 0; o.trip = R.tripods.filter((T) => T.dark).length; return o; });
  ok(r.cs === 'open' && !r.s.cs && !r.s.cine && r.s.fade === 0 && r.s.use.includes('bell') && Math.abs(r.s.pl[1] + 102.5) < 3 && r.trip === 6, 'skipping the opening lands on the same state (the street, the bell to unhook, seven dark machines)', r.s);
  ok(r.s.crowds.includes('burrow') && r.n === 34 && r.s.npcs.length === 2 && !r.alone && !r.s.crowds.includes('pass'), '(column) the Burrow is sitting along the kerb, and Odile and Mrs Adeyemi are with them (the Vargas were not taken in: no Ines, no Pell); nobody says you are by yourself', [r.s.crowds, r.n, r.s.npcs]);
  r = await ev(([Z0]) => { const R = window.__app.raid, o = {}; window.go(-28, Z0 + 10); R.player.camYaw = -1.9; R.player.yaw = -1.9; window.S(1); window.until(() => window.said(/I've a number/), 10); o.say = window.said(/cap\|ODILE\|I've a number\. I'm not going to say it till I've checked it twice\./) || window.said(/\|I've a number\. I'm not going to say it till I've checked it twice\./); return o; }, [Z0]);
  ok(r.say, 'ODILE: "I\'ve a number. I\'m not going to say it till I\'ve checked it twice."');
  await shot('11_the_burrow_on_the_kerb');
  r = await ev(([BELL]) => { const a = window.__app, R = a.raid, D = R.dir, o = {}; window.S(5); window.go(BELL[0] + 1.6, BELL[1] + 1.6); window.S(0.5); a.input.held.interact = true; window.S(6.3); a.input.held.interact = false; window.S(0.4); o.cs = D.cs && D.cs.id; D.skip(); window.S(1.5); o.s = window.state(); o.rung = D.flags.c15_rung; o.bell = !!D.flags.c15_bell; window.S(6); o.last = D.byId.end.fired; return o; }, [BELL]);
  ok(r.cs === 'bell' && !r.s.cs && r.rung === true && r.s.props.includes('tenor') && r.s.tenor[0] < 2.6 && Math.abs(r.s.tenor[1] - BELL[1]) > 1, 'the bell first, its cutscene skipped: same state (rung, the bell on the road)', r);
  ok(!r.bell && !r.s.done && r.s.step === 0 && !r.last, 'and the day goes on: the signpost is still to reach', [r.bell, r.s.done, r.s.step, r.last]);
  r = await ev(([X, Z0, POST]) => { const a = window.__app, R = a.raid, D = R.dir, o = {}; window.go(X, Z0 + 121); window.S(1); window.until(() => window.said(/radio\|halloran\|The girl who built/), 60); o.h1 = window.said(/radio\|halloran\|…is this on\? To any station\. Halloran, a surgeon, at Marlow\. The machines in this district are dead\. I shall describe the method\. Please write it down\./); o.h2 = window.said(/radio\|halloran\|The girl who built this set is sitting beside me\. She should be the one reading\. She is listening instead\. She's very good at it\./); o.w = window.said(/radio\|wren/);
    window.go(POST[0] - 2, POST[1]); window.S(8); o.post = D.flags.c15_post; o.endEarly = D.byId.end.fired; a.input.held.interact = true; window.S(1.2); a.input.held.interact = false; window.S(2); o.page = R.notes.includes('P49'); o.held = D.byId.end.fired; /* (the page is open: the day waits for it) */ R.hud.pageEl && R.hud.pageEl.querySelector('button').click(); window.until(() => D.cs && D.cs.id === 'last', 10); o.cs = D.cs && D.cs.id; D.skip(); window.S(2); o.bell = D.flags.c15_bell; o.done = R.done; return o; }, [X, Z0, POST]);
  ok(r.h1 && r.h2 && !r.w, '(saved = halloran) the handset is Halloran: "…She is listening instead. She\'s very good at it."', [r.h1, r.h2, r.w]);
  ok(r.post === true && !r.endEarly && r.page && !r.held && r.cs === 'last' && r.bell === true && r.done, 'the signpost last: the day waits for the note to be read and put away, then ends', r);
  // budget, the heaviest view, a clean scene
  await deploy({ path: 'column', saved: 'wren', vargas: true });
  r = await ev(([X, Z0]) => { const a = window.__app, R = a.raid, D = R.dir, g = a.gfx, I = g.renderer.info, o = {}; window.S(1); D.skip(); window.S(1); o.npcs = D.npcs.map((n) => n.id || n.name); const view = (x, z, yaw) => { window.go(x, z); R.player.camYaw = yaw; R.player.yaw = yaw; window.S(0.4); I.autoReset = false; I.reset(); g.render(1 / 30, R.player.pos); const q = [I.render.calls, I.render.triangles]; I.autoReset = true; return q; }; o.gate = view(X, Z0 + 6, Math.PI); o.street = view(X, Z0 + 58, 0); o.budget = window.__dbg.director.budget ? window.__dbg.director.budget() : null;
    R.dispose(); a.raid = null; let left = 0; g.scene.traverse((q) => { if (/^dir-/.test(q.name)) left++; }); o.left = left; o.dom = document.querySelectorAll('.dc-bar, #dc-cap, #dc-card, #dc-skip, .dc-choice, #dc-count').length; o.cls = document.body.classList.contains('dcine'); a.mode = 'title'; return o; }, [X, Z0]);
  ok(r.npcs.length === 4 && r.npcs.includes('ines') && r.npcs.includes('pell'), '(vargas taken in) Ines and Pell are on the kerb with the others', r.npcs);
  ok(r.left === 0 && r.dom === 0 && !r.cls, 'nothing of the mission is left in the scene after dispose', [r.left, r.dom, r.cls]); console.log('heaviest views: the gate (Bellman + the Burrow) draw calls ' + r.gate[0] + ', triangles ' + r.gate[1] + '; under the dead machine ' + r.street[0] + ' / ' + r.street[1], JSON.stringify(r.budget));
  }

  // ================================================================ co-op: the wording for two; the guest unhooks the bell
  if (!process.env.SKIP_COOP) {
    await p.close(); const c2 = await b.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 1 }); const A = await open(c2, 'da'), B = await open(c2, 'db'); const W = (pg, f, a, t = 900000) => pg.waitForFunction(f, a, { timeout: t, polling: 200 });
    await A.evaluate(() => { const a = window.__app; a.save.data.started = true; window.__dbg.flag('path', 'alone'); window.__dbg.flag('saved', 'wren'); window.__dbg.play('c15'); }); await W(A, () => window.__app.mode === 'raid');
    await W(B, () => window.__app.net.peers().some((q) => q.pres && q.pres.g && q.pres.g.s === 'raid' && q.pres.g.host && q.pres.g.mi === 'c15')); for (let k = 0; k < 200 && !(await B.evaluate(() => { const a = window.__app; a.save.data.started = true; const m = window.__dbg.CAMPAIGN_MISSIONS.find((q) => q.id === 'c15'), q = a.net.peers().find((q) => q.pres && q.pres.g && q.pres.g.mi === 'c15'); if (!q) return false; a.deploy(m, { seed: Math.floor(q.pres.g.seed), coop: { role: 'guest', host: q.id, rid: q.pres.g.rid } }); return true; })); k++) await B.waitForTimeout(500); await W(B, () => window.__app.mode === 'raid' && !!window.__app.raid && window.__app.raid.coop && window.__app.raid.coop.list.some((q) => q.net));
    ok(await A.evaluate(() => window.__app.raid.dir.acts.length) === await B.evaluate(() => window.__app.raid.dir.acts.length), 'host and guest number the script\'s actions alike', await A.evaluate(() => window.__app.raid.dir.acts.length));
    await W(B, () => window.__app.raid.tripods.length === 6 && !!window.__app.raid.dir.p.by.tenor, null, 60000).catch(() => {}); ok(await B.evaluate(() => window.__app.raid.tripods.length) === 6, 'the guest has the six dead machines and the bell');
    await A.evaluate(() => { const D = window.__app.raid.dir; if (D.cs) D.skip(); }); await W(A, () => !window.__app.raid.dir.cs, null, 30000).catch(() => {});
    await W(B, () => /The two of you are by yourselves\. People pass\. Nobody knows you\./.test((document.getElementById('dc-cap') || {}).textContent || ''), null, 90000).catch(() => {});
    const cap = [await A.evaluate(() => (document.getElementById('dc-cap') || {}).textContent), await B.evaluate(() => (document.getElementById('dc-cap') || {}).textContent)];
    ok(/The two of you are by yourselves/.test(cap[1] || ''), '(alone, two runners) "The two of you are by yourselves."', cap);
    await W(B, () => { const D = window.__app.raid.dir; return !D.cs && D.u.list.some((u) => u.id === 'bell'); }, null, 30000).catch(() => {});
    await B.evaluate(([BELL]) => { window.__app.raid.player.pos.set(BELL[0] + 1.6, 0, BELL[1] + 1.6); }, [BELL]); await W(B, () => { const i = window.__app.raid.inter; return !!i && i.label === 'UNHOOK THE BELL'; }, null, 200000).catch(() => {}); /* (two tabs in real time on a shared box: minutes, not seconds) */
    await B.evaluate(() => { window.__app.input.held.interact = true; }); await W(A, () => window.__app.raid.dir.u.used('bell'), null, 200000).catch(() => {}); await B.evaluate(() => { window.__app.input.held.interact = false; });
    await W(B, () => /St Brannock's tenor/.test((document.getElementById('dc-cap') || {}).textContent || ''), null, 200000).catch(() => {});
    const h = await A.evaluate(() => ({ used: window.__app.raid.dir.u.used('bell'), props: Object.keys(window.__app.raid.dir.p.by).sort() })), g = await B.evaluate(() => ({ cap: (document.getElementById('dc-cap') || {}).textContent, props: Object.keys(window.__app.raid.dir.p.by).sort() }));
    ok(h.used && h.props.includes('tenor') && g.props.includes('tenor') && /St Brannock's tenor/.test(g.cap || ''), 'the guest unhooks the bell: it is down on both screens, with its caption', { host: h, guest: g });
    await B.screenshot({ path: `${OUT}/c15_coop_guest.png` });
  }
  console.log('errors:', errs.length ? errs : 'none'); console.log(fails || errs.length ? 'FAILED' : 'ALL PASS'); await b.close(); process.exit(fails || errs.length ? 1 : 0);
})();
