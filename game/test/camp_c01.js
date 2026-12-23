// c01 TINS, played by stepping the sim (probe mode), from its checkpoints:
//   a  a first night: the caption, the tins, the crate stencilled MARLOW LINE · 14 (taken: tookStencil), Tomas, the handset, checkpoint 1
//   b  the crate opened and left alone: no "…Or take a tin", no flag, he comes down all the same
//   c  from the standpipe: the bell, upstairs, THE BELLMAN AT THE WINDOW held out (below the sill, breath held), the eye
//      over the sill, the third man lifted and PUT BACK, the three blasts, checkpoint 2; draw calls in the heaviest frame
//   d  what gets you found: standing in its light; breathing with the stalk at the door (one line each, and it has you)
//   e  from the back door: the cut, the bandage, Tomas's pack, the Lamplighter, the steps, the hatch; the real end; clean dispose
//   f  co-op: the guest has Tomas and the Bellman, and the guest standing up is what gets the room found
//   g  co-op (run alone, SEC=g): both held out; both LOOK THROUGH THE WINDOW; the guest sees the third man in the claw
// node test/camp_c01.js   (PORT default 8142; OUT: screenshots; SEC=abcdef picks sections; SHOTS=0 for no pictures)
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8142, OUT = process.env.OUT || '/tmp', SEC = process.env.SEC || 'abcdef'; let fails = 0;
const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra).slice(0, 420) : '')); if (!c) fails++; };
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'];
// what every page gets once a raid is up: a log of what was said, and hands
const TOOLS = () => { const a = window.__app; a.mode = 'probe'; const R = a.raid, H = R.hud, D = R.dir, p = R.player; window.LOG = []; const L = (k, w, t) => window.LOG.push(k + '|' + (w || '') + '|' + t);
  const r0 = H.radio.bind(H); H.radio = (w, t) => { L('radio', w, t); return r0(w, t); }; const t0 = H.toast.bind(H); H.toast = (t) => { L('toast', '', t); return t0(t); }; const w0 = H.warn.bind(H); H.warn = (t, ...x) => { L('warn', '', t); return w0(t, ...x); }; const b0 = H.banner.bind(H); H.banner = (t, ...x) => { L('banner', '', t); return b0(t, ...x); };
  const C = D.cine, c0 = C.setCap.bind(C); C.setCap = (t, w, ...x) => { if (t) L('cap', w, t); return c0(t, w, ...x); };
  window.GOD = false; window.S = (sec) => { const n = Math.max(1, Math.round(sec * 30)); for (let i = 0; i < n; i++) { if (a.raid.over) break; if (window.GOD) { p.hp = p.maxHp; } a.raid.update(1 / 30); } };
  window.until = (f, max) => { let t = 0; while (t < max && !f() && !a.raid.over) { window.S(0.1); t += 0.1; } return !!f(); };
  window.said = (re) => window.LOG.some((l) => re.test(l)); window.idx = (re) => window.LOG.findIndex((l) => re.test(l));
  window.go = (x, z, y) => { p.pos.set(x, y === undefined ? R.world.floorAt(x, z, 0) : y, z); };
  window.box = (label, id) => R.world.loot.find((q) => q.dropped && q.label === label && (id ? q.items.some((i) => i.id === id) : true)) || R.world.loot.find((q) => q.dropped && q.label === label);
  window.open = (label, id) => { const c = window.box(label, id); if (!c) return null; window.go(c.x + 0.45, c.z + 0.35, c.y); p.camYaw = p.h.yaw = Math.atan2(-0.45, -0.35); a.input.held.interact = true; for (let i = 0; i < 90 && !c.opened; i++) R.update(1 / 30); a.input.held.interact = false; R.hud.closePanels(); R.uiOpen = false; return c; };
  window.take = (label, id) => { const c = window.open(label, id); if (!c) return false; const i = c.items.findIndex((q) => q.id === id); if (i >= 0) R.takeItem(c, i); R.hud.closePanels(); R.uiOpen = false; return i >= 0; };
  window.prompt2 = () => (R.inter && R.inter.label) || '';
  window.tins = () => p.bag.filter((s) => s.id === 'food').reduce((n, s) => n + s.n, 0);
  // (the sun's shadow map is redrawn every other frame: two frames are drawn and both are given, the heavy one first)
  window.draw = () => { a.gfx.shake = 0; /* (it only dies away in drawn frames, and the steps above draw none) */ const g = a.gfx, I = g.renderer.info, one = () => { I.autoReset = false; I.reset(); g.render(1 / 30, p.pos); const o = { calls: I.render.calls, tris: I.render.triangles }; I.autoReset = true; return o; }; const u = one(), v = one(), hi = u.tris >= v.tris ? u : v, lo = hi === u ? v : u; return { calls: hi.calls, tris: hi.tris, calls2: lo.calls, tris2: lo.tris }; }; };
const perf = (r) => r.calls + ' draw calls / ' + r.tris + ' triangles with the shadow pass, ' + r.calls2 + ' / ' + r.tris2 + ' without (frames alternate)';
(async () => {
  const b = await chromium.launch({ args: ARGS }), errs = [];
  const open = async (ctx, n) => { const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(n + ' ' + (e.stack || e.message).slice(0, 500))); p.on('console', (m) => { if (/\[director\]/.test(m.text()) && !/ceiling|budget/.test(m.text())) errs.push(n + ' ' + m.text().slice(0, 300)); }); await p.goto(`http://localhost:${PORT}/index.html?p=${n}${Date.now() % 100000}`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 }); return p; };
  const ctx = await b.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 1 });
  const p = await open(ctx, 'c01');
  const ev = (f, a) => p.evaluate(f, a);
  const shot = async (name) => { if (process.env.SHOTS === '0') return; await ev(() => { window.draw(); }); await p.screenshot({ path: `${OUT}/c01_${name}.png`, timeout: 240000 }); };
  const settle = () => p.waitForFunction(() => { const a = window.__app; return !a.raid || !a.raid.over || a.mode !== 'probe'; }, null, { timeout: 9000 }).catch(() => {});
  const deploy = async (cp) => { await settle(); await ev(([cp]) => { const a = window.__app; if (a.raid) { a.raid.dispose(); a.raid = null; } a.mode = 'title'; a.save.reset(); a.save.data.started = true; a.save.data.done.c00 = true; if (cp) window.__dbg.flag('cp:c01', cp); window.__dbg.play('c01'); }, [cp]);
    await p.waitForFunction(() => window.__app.mode === 'raid' && !!window.__app.raid && !!window.__app.raid.dir && !window.__app.raid.over, null, { timeout: 300000 }); await p.waitForTimeout(500); await ev(TOOLS); };
  // from checkpoint 1 to the bedroom floor, below the sill, with the Bellman on its way
  const toRoom = () => ev(() => { const a = window.__app, R = a.raid, D = R.dir, p = R.player, o = {}; window.GOD = true; window.S(2); o.step = R.stepI; o.tins = window.tins(); o.tomas = !!D.actors.tomas;
    window.go(42.2, 21.2); p.camYaw = p.h.yaw = Math.atan2(1.8, 1.3); window.S(0.4); o.prompt = window.prompt2(); o.noBell = !D.tripod('bellman'); a.input.held.interact = true; window.S(1.5); o.crows = !!D.m.flk && D.m.flk.some((f) => f.id === 'c01_crows' && !f.settle); o.bell = !!D.tripod('bellman') || window.until(() => !!D.tripod('bellman'), 8); window.until(() => !!D.flags.c01_tap, 12); a.input.held.interact = false; window.S(1); o.tap = !!D.flags.c01_tap; o.stepAfter = R.stepI;
    const n = D.actors.tomas.npc; o.tomUp = n.pos.y > 3 && n.pose === 'crouch'; window.S(9); o.stop = window.said(/radio\|tomas\|Stop the tap\. Hear that\? That's a church bell with no church\. Inside\. Upstairs\. Now\./);
    const T = D.tripod('bellman'); o.waits = Math.hypot(T.pos.x - 99, T.pos.z - 36) < 6 || T.pos.z > 36; o.notYet = !D.byId.c01_window.fired;
    window.go(43.3, 31.2, 3.25); p.crouch = true; a.input.toggles.crouch = true; p.camYaw = Math.PI; p.camPitch = 0.1; window.S(0.5); o.window = !!D.byId.c01_window.fired; window.GOD = false; return o; });

  if (SEC.includes('a')) { // ---------------------------------------------- a first night
    await deploy(0);
    let r = await ev(() => { const a = window.__app, R = a.raid, D = R.dir, p = R.player, o = {}; window.S(9);
      o.cap = window.said(/cap\|\|The rings on the doors are chalk\. You do not know whose\./); o.pos = [Math.round(p.pos.x), Math.round(p.pos.z)]; o.kit = p.bag.map((s) => s.id + s.n).join(' '); o.noW = p.weapons.length === 0; o.tri = R.tripods.length; o.dr = R.drones.length; o.riv = (R.rivals || []).length;
      o.cupboards = R.world.loot.filter((c) => !c.dropped && c.items.some((i) => i.id === 'food')).length; o.marks = R.questTargets().map((t) => t.label).join(','); o.chalk = !!D.p.by.c01_chalk; o.pipe = !!D.p.by.c01_pipe; return o; });
    ok(r.cap, 'the opening caption is the bible\'s', r.cap); ok(r.noW && /cloth2/.test(r.kit) && !/food/.test(r.kit), 'the kit: no gun, cloth, no tin in the pack', r.kit);
    ok(r.tri === 0 && r.dr === 1 && r.riv === 0, 'one Lantern walks; no Tripod, no rivals', r); ok(r.cupboards === 0, 'Marlow is picked clean but for the night\'s own tins', r.cupboards); ok(r.chalk && r.pipe, 'chalk on the doors, a standpipe on the lane');
    await shot('a_start');
    r = await ev(() => { const a = window.__app, R = a.raid, D = R.dir, o = {}; o.t1 = window.take('a larder', 'food'); window.S(1.5); o.pears = window.said(/toast\|\|TIN OF PEARS\. Three more is a week\./); o.t2 = window.take('a dropped pack', 'food'); window.S(1);
      o.silent = !window.said(/radio\|/); const c = window.open('MARLOW LINE · 14'); window.S(3); o.read = window.said(/radio\|stranger\|That one's stencilled\. Read it\. Then put the lid back and I won't have to do anything\./); o.noFlag = !D.flags.tookStencil;
      window.take('MARLOW LINE · 14', 'food'); window.S(8); o.took = D.flags.tookStencil === true; o.saved = a.save.data.camp.flags.tookStencil === true; o.line = window.said(/radio\|stranger\|…Or take a tin\. One\. You look like you need it worse than the stencil does\./); o.tins = window.tins();
      window.S(16); o.coming = window.said(/radio\|stranger\|I'm coming down\. I've a bad knee, so you've a minute to decide if you're robbing me\./); o.tomas = !!D.actors.tomas; o.empty = !!c && c.items.length === 0; return o; });
    ok(r.t1 && r.pears, 'the first tin: TIN OF PEARS', r); ok(r.silent && r.read && r.noFlag, 'nobody on the wire until the crate is opened; then the stranger', r); ok(r.took && r.saved && r.line, 'a tin from the stencilled crate sets tookStencil (saved) and he says so', r); ok(r.coming && r.tomas && r.tins === 3, 'he comes down; three tins', r);
    await shot('a_tomas');
    r = await ev(() => { const a = window.__app, R = a.raid, D = R.dir, o = {}; window.until(() => !!D.flags.c01_met, 40); window.S(16); o.met = !!D.flags.c01_met; o.handset = window.said(/toast\|\|A handset\. MARLOW LINE on a strip of tape\./);
      o.l1 = window.said(/radio\|tomas\|Tomas\. Marlow line\. That handset's worth more than you are, so don't drop it\./); o.l2 = window.said(/radio\|tomas\|You're thin, you're quiet and you're alive on Day 41\. I can use that\. Finish your shopping\./); o.order = window.idx(/A handset/) < window.idx(/Tomas\. Marlow line/);
      o.more = R.questTargets().length; o.t4 = window.take('a dropped pack', 'food'); window.S(1); o.step = R.stepI; window.S(8); o.cp = D.flags.cp; o.pipe = window.said(/radio\|tomas\|Standpipe on Cooper's Lane still runs\. Fill up\. Red water isn't water — look before you drink\./); o.mark = R.questTargets().map((t) => t.label).join(','); o.noBell = !D.tripod('bellman'); return o; });
    ok(r.met && r.handset && r.l1 && r.l2 && r.order, 'the handset, then Tomas\'s two lines', r); ok(r.t4 && r.step === 1 && r.cp === 1 && r.pipe, 'four tins: checkpoint 1 and the standpipe line', r); ok(/Standpipe/.test(r.mark) && r.noBell, 'the marker is the standpipe; no bell yet', r.mark);
  }

  if (SEC.includes('b')) { // ---------------------------------------------- the crate left alone
    await deploy(0);
    const r = await ev(() => { const a = window.__app, R = a.raid, D = R.dir, o = {}; window.S(2); window.take('a larder', 'food'); window.open('MARLOW LINE · 14'); window.S(16); o.read = window.said(/That one's stencilled/); o.noTake = !window.said(/Or take a tin/); o.noFlag = !D.flags.tookStencil && !a.save.data.camp.flags.tookStencil; o.coming = window.said(/I'm coming down/); window.until(() => !!D.flags.c01_met, 60); o.met = !!D.flags.c01_met; window.S(2); o.more = R.world.loot.filter((c) => c.dropped && c.items.some((i) => i.id === 'food')).length; return o; });
    ok(r.read && r.noTake && r.noFlag, 'lid back on: no second line, no flag', r); ok(r.coming && r.met && r.more >= 3, 'he comes down anyway, and there are four tins to be had without the stencil', r);
  }

  if (SEC.includes('c')) { // ---------------------------------------------- the Bellman at the window, held out
    await deploy(1);
    let r = await toRoom();
    ok(r.step === 1 && r.tins === 4 && r.tomas, 'checkpoint 1 gives the four tins, Tomas and the handset back', r); ok(/FILL YOUR BOTTLE/.test(r.prompt) && r.noBell, 'the tap is a hold: FILL YOUR BOTTLE; nothing walks before it', r.prompt);
    ok(r.bell && r.tap && r.stepAfter === 2 && r.crows, 'hands on the tap: the bell, birds up over the church, and the Bellman is in the level', r); ok(r.stop && r.tomUp, 'Stop the tap; Tomas is upstairs below the sill before you', r); ok(r.waits && r.notYet && r.window, 'it waits at the church corner until somebody is in the bedroom', r);
    r = await ev(() => { const a = window.__app, R = a.raid, D = R.dir, p = R.player, o = {}; const T = D.tripod('bellman'); window.until(() => D.flags.c01_ph === 1, 60); o.t1 = Math.round(R.time); o.whisper = window.said(/radio\|tomas\|Below the sill\. Whatever comes through that window, you are furniture\./);
      o.bow = T.low === true || (D.actors.bellman.ctl && D.actors.bellman.ctl.low === true); o.at = [Math.round(T.pos.x), Math.round(T.pos.z)]; o.dark = true; o.noMen = !D.actors.m1 && !D.actors.m3; window.S(1.5); o.cap = window.said(/cap\|\|Hold FIRE to hold your breath\./); o.ri = window.draw(); return o; });
    ok(r.whisper && r.bow && Math.abs(r.at[0] - 43) < 4 && Math.abs(r.at[1] - 19) < 4, 'it stops in the lane and BOWS to the window', r); ok(r.cap, 'the one caption: Hold FIRE to hold your breath.'); console.log('PERF the eye in the window: ' + perf(r.ri));
    ok(r.noMen, 'the three in No. 12 are not stood there until somebody can see them', r);
    await shot('c_window');
    r = await ev(() => { const a = window.__app, R = a.raid, D = R.dir, p = R.player, o = {}; const T = D.tripod('bellman'); window.until(() => D.flags.c01_ph === 2, 30); a.input.held.fire = true; o.sus1 = D.flags.c01_sus || 0;
      window.until(() => T.probeT.tip.y > 3.6 && T.probeT.tip.z > 31 && T.probeT.tip.x < 47, 30); o.tipIn = [T.probeT.tip.x, T.probeT.tip.y, T.probeT.tip.z].map((v) => Math.round(v * 10) / 10); o.mode = T.probe.mode; o.bar = (document.getElementById('progress') || {}).textContent || ''; o.ri = window.draw(); return o; });
    ok(r.sus1 < 0.5 && r.mode !== 'idle' && r.tipIn[1] >= 3.6, 'the stalk comes in by the street door and up the stair', r); console.log('PERF the stalk on the landing: ' + perf(r.ri));
    await shot('c_stalk');
    r = await ev(() => { const a = window.__app, R = a.raid, D = R.dir, p = R.player, o = {}; window.until(() => D.flags.c01_ph === 3, 40); a.input.held.fire = false; o.ph = D.flags.c01_ph; o.alive = !p.dead && !D.flags.c01_caught; o.sus = D.flags.c01_sus || 0;
      window.go(43.3, 31.0, 3.25); p.camYaw = Math.PI; window.S(0.3); o.prompt = window.prompt2(); a.input.held.interact = true; window.S(0.6); a.input.held.interact = false; o.peep = !!D.m.pp; o.pid = D.m.pp && (D.m.pp.id || (D.m.pp.P && D.m.pp.P.id) || D.m.pp.name);
      window.until(() => D.flags.c01_m3t !== undefined, 60); o.two = !D.actors.m1 && !D.actors.m2; o.still = !!D.m.pp; const T = D.tripod('bellman'); o.aside = Math.round(T.pos.x); window.S(8.2); const n = D.actors.m3.npc; o.held = [n.pos.x, n.pos.y, n.pos.z].map((v) => Math.round(v * 10) / 10); o.fov = Math.round(D.m.pp ? D.m.pp.fov : 0); o.stalk = Math.round(T.probeT.tip.distanceTo(n.pos) * 10) / 10; o.ri = window.draw(); return o; });
    ok(r.ph === 3 && r.alive, 'below the sill with the breath held: it moves on', r); ok(/LOOK THROUGH THE WINDOW/.test(r.prompt) && r.peep, 'an eye over the sill once the hood has turned away', r.prompt); ok(r.two && r.aside > 52, 'it goes round to the end of No. 12, out of the window\'s view, and two are carried off', r); ok(r.held[1] > 4.5 && r.held[1] < 7 && Math.abs(r.held[2] - 17) < 1.5 && r.stalk < 4 && r.still && r.fov < 32 && r.pid === 'sill_62', 'the third one is stopped in the air over the lane, the stalk at his face, and the eye at the sill has narrowed on him', r);
    console.log('PERF the third man held (over the sill): ' + perf(r.ri));
    await shot('c_held');
    r = await ev(() => { const a = window.__app, R = a.raid, D = R.dir, p = R.player, o = {}; window.until(() => !!D.flags.c01_m3, 20); const n = D.actors.m3.npc; o.back = [Math.round(n.pos.x * 10) / 10, n.pos.y, Math.round(n.pos.z * 10) / 10]; o.alive = !n.dead; window.draw(); return o; });
    ok(r.alive && r.back[1] === 0 && Math.abs(r.back[0] - 41.6) < 1 && Math.abs(r.back[2] - 8.4) < 1, 'and PUT BACK on the pavement, alive', r.back);
    await shot('c_putback');
    r = await ev(() => { const a = window.__app, R = a.raid, D = R.dir, p = R.player, o = {}; window.until(() => !!D.flags.c01_hide, 30); o.hide = !!D.flags.c01_hide; D.m.exit(true); window.S(22); o.step = R.stepI; o.cp = D.flags.cp;
      o.l1 = window.said(/radio\|tomas\|It put one back\. Six weeks I've watched that thing and I've never seen it put one back\./); o.l2 = window.said(/radio\|tomas\|They call it the Bellman\. And those three blasts mean the other one's coming\. Bell, then fire\. Always\. Move\./);
      const T = D.tripod('bellman'); o.away = T ? Math.round(Math.hypot(T.pos.x - p.pos.x, T.pos.z - p.pos.z)) : 999; o.tom = D.actors.tomas.npc.pos.y < 1;
      o.ban = window.LOG.filter((l) => /^banner\|/.test(l)); o.named = window.LOG.findIndex((l) => /bellman/i.test(l)) === window.idx(/^radio\|tomas\|They call it the Bellman/); o.stray = window.LOG.filter((l) => /^radio\|/.test(l) && !/Standpipe on Cooper|Stop the tap|Below the sill|It put one back|They call it the Bellman/.test(l)); return o; });
    ok(!r.ban.length && r.named && !r.stray.length, 'nothing of the game\'s own talks over the window: no banner, lesson or long-wave line; the first anybody hears of its name is Tomas saying it', { ban: r.ban, stray: r.stray, named: r.named });
    ok(r.hide && r.step === 3 && r.cp === 2, 'the hide is done: checkpoint 2', r); ok(r.l1 && r.l2, 'It put one back / They call it the Bellman', r); ok(r.away > 40 && r.tom, 'it walks on toward the church; Tomas is on his feet downstairs', r);
  }

  if (SEC.includes('d')) { // ---------------------------------------------- what gets you found
    await deploy(1); await toRoom();
    let r = await ev(() => { const a = window.__app, R = a.raid, D = R.dir, p = R.player, o = {}; window.until(() => D.flags.c01_ph === 1, 60); p.crouch = false; a.input.toggles.crouch = false; window.until(() => !!D.flags.c01_caught, 6); o.caught = !!D.flags.c01_caught; o.why = D.flags.c01_why; o.toast = window.said(/toast\|\|You stood up in its light\./);
      const T = D.tripod('bellman'); window.S(0.5); o.free = !D.actors.bellman.ctl; o.hunt = T.state; o.warn = window.said(/warn\|\|IT HAS YOU/); o.dead = !!D.byId.c01_window.th; return o; });
    ok(r.caught && r.toast && r.why === 'You stood up in its light.', 'standing up in the light: one line says why', r); ok(r.free && r.hunt === 'hunt' && !r.dead, 'the script lets go of it: the Bellman is a real Gleaner hunting you', r);
    await shot('d_found');
    await deploy(1); await toRoom();
    r = await ev(() => { const a = window.__app, R = a.raid, D = R.dir, p = R.player, o = {}; window.until(() => D.flags.c01_ph === 2, 80); o.ph = D.flags.c01_ph; window.until(() => !!D.flags.c01_caught, 40); o.caught = !!D.flags.c01_caught; o.toast = window.said(/toast\|\|It heard you breathe\./); o.early = !D.flags.c01_m3t; return o; });
    ok(r.ph === 2 && r.caught && r.toast && r.early, 'still and crouched but breathing, with the stalk at the door: It heard you breathe.', r);
  }

  if (SEC.includes('e')) { // ---------------------------------------------- the back door to the hatch
    await deploy(2);
    let r = await ev(() => { const a = window.__app, R = a.raid, D = R.dir, p = R.player, o = {}; window.GOD = true; window.S(2); o.step = R.stepI; o.tins = window.tins(); o.pos = [Math.round(p.pos.x), Math.round(p.pos.z)]; o.tomas = !!D.actors.tomas; window.S(16);
      o.l2 = window.said(/They call it the Bellman/); window.GOD = false; window.go(49, 42.5); window.S(1.5); o.bleed = p.bleed; o.arm = p.wd.hit.arm; o.warn = window.said(/warn\|\|GLASS/); window.S(9); o.cut = window.said(/radio\|tomas\|You're cut\. Get behind the wall and bind it\. Quietly\. They can hear cloth tear\./); o.noPack = D.x.loadL.length === 0;
      const i = p.bag.findIndex((s) => s.id === 'bandage'); o.hasBandage = i >= 0; p.bleed = 0; window.GOD = true; window.S(5); const n = D.actors.tomas.npc; o.kneel = n.pose; o.pack = D.x.loadL.map((L) => L.label + ' ' + L.w).join(','); window.S(8); o.knee = window.said(/radio\|tomas\|Knee\. Take my pack\. It's fourteen kilos and it's sixty people's Tuesday, so if you run with it I'll shoot you\./); return o; });
    ok(r.step === 3 && r.tins === 4 && r.tomas && r.l2, 'checkpoint 2: the back of the house, four tins, Tomas', r); ok(r.bleed > 0 && r.arm > 0 && r.warn && r.cut, 'out by the back: a cut arm, a light bleed, and Tomas\'s line', r); ok(r.hasBandage && r.kneel === 'kneel' && /Tomas's pack 14/i.test(r.pack) && r.knee, 'bandaged: his knee goes; a 14 kg pack on the ground', r);
    r = await ev(() => { const a = window.__app, R = a.raid, D = R.dir, p = R.player, o = {}; const L = D.x.loadL[0]; window.go(L.mesh.position.x + 0.5, L.mesh.position.z + 0.4); p.camYaw = p.h.yaw = Math.atan2(-0.5, -0.4); window.S(0.3); o.prompt = window.prompt2(); a.input.held.interact = true; window.S(2.5); a.input.held.interact = false; o.load = !!p.load; window.S(1); o.follow = D.actors.tomas.npc.pose; o.mark = R.questTargets().map((t) => t.label).join(','); o.steps = R.questTargets().map((t) => [Math.round(t.x), Math.round(t.z)])[0]; o.noLamp = !D.tripod('lamplighter');
      window.go(99, 40); window.S(3); o.lamp = !!D.tripod('lamplighter'); o.noBell = !D.tripod('bellman'); window.S(14); p.camYaw = Math.atan2(40 - 99, 8 - 40); p.camPitch = -0.12; window.S(4); o.line = window.said(/radio\|tomas\|Don't watch\. …Everyone watches the first time\. That one's the Lamplighter\. You'll see why\./); o.ri = window.draw(); o.machines = R.tripods.length; return o; });
    ok(/LIFT TOMAS'S PACK/.test(r.prompt) && r.load && r.follow === 'stand' && /The steps/.test(r.mark) && r.steps && Math.abs(r.steps[0] - 108) < 3 && Math.abs(r.steps[1] - 98) < 3, 'the pack is lifted; he gets up; the marker is the steps (the anchor burrow_steps, by the hatch)', r); ok(r.noLamp && r.lamp && r.noBell && r.line && r.machines === 1, '62 m from the hatch: the Lamplighter comes into the lane (the Bellman is gone), and Tomas says not to watch', r);
    console.log('PERF the Lamplighter firing the lane: ' + perf(r.ri));
    await shot('e_lamplighter');
    r = await ev(() => { const a = window.__app, R = a.raid, D = R.dir, p = R.player, o = {}; window.S(10); window.go(106, 96); window.S(2.5); o.step = R.stepI; o.home = !!D.flags.c01_home; o.done = R.done; o.fires = R.world.buildings.filter((B) => B.burning || B.razed).length; return o; });
    ok(r.step === 5 && r.home && r.done, 'the pack at the steps, the hatch: every step done', r);
    await ev(() => { const r = window.__app.raid; r.done = true; r.extract(); });
    await p.waitForFunction(() => window.__app.save.data.done.c01, null, { timeout: 30000 }).catch(() => {});
    r = await ev(() => { const a = window.__app, S = a.save.data; return { done: !!S.done.c01, cp: S.camp.flags['cp:c01'], souls: S.camp.flags.souls, mode: a.mode }; });
    ok(r.done && r.mode === 'result' && r.souls === 62, 'the real end: the result screen, c01 done, sixty-two on the board', r);
    await deploy(2);
    r = await ev(() => { const a = window.__app, g = a.gfx, R = a.raid, o = {}; window.S(3); R.dispose(); a.raid = null; let left = 0; g.scene.traverse((q) => { if (/^dir-/.test(q.name)) left++; }); o.left = left; o.dom = document.querySelectorAll('.dc-bar, #dc-card, #dc-skip, .dc-choice, #dc-peep').length; o.cls = document.body.classList.contains('dcine'); a.mode = 'title'; return o; });
    ok(r.left === 0 && !r.cls, 'the scene is clean after dispose', r);
  }

  if (SEC.includes('f') || SEC.includes('g')) { // --------------------- co-op: the guest is in the room too (f: found; g, run alone: held out, and both look through the window)
    await p.close(); const c2 = await b.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 1 }); const A = await open(c2, 'c1a'), B = await open(c2, 'c1b'); const W = (pg, f, a, t = 900000) => pg.waitForFunction(f, a, { timeout: t, polling: 200 });
    await A.evaluate(() => { const a = window.__app; a.save.data.started = true; window.__dbg.flag('cp:c01', 1); window.__dbg.play('c01'); }); await W(A, () => window.__app.mode === 'raid');
    await W(B, () => window.__app.net.peers().some((q) => q.pres && q.pres.g && q.pres.g.s === 'raid' && q.pres.g.host && q.pres.g.mi === 'c01')); await B.evaluate(() => { const a = window.__app; a.save.data.started = true; const m = window.__dbg.CAMPAIGN_MISSIONS.find((q) => q.id === 'c01'), q = a.net.peers().find((q) => q.pres && q.pres.g && q.pres.g.mi === 'c01'); a.deploy(m, { seed: Math.floor(q.pres.g.seed), coop: { role: 'guest', host: q.id, rid: q.pres.g.rid } }); }); await W(B, () => window.__app.mode === 'raid'); await W(B, () => window.__app.raid.coop && window.__app.raid.coop.ready); await W(A, () => window.__app.raid.coop.list.length === 1);
    ok(await A.evaluate(() => window.__app.raid.dir.acts.length) === await B.evaluate(() => window.__app.raid.dir.acts.length), 'host and guest number the script\'s actions alike', await A.evaluate(() => window.__app.raid.dir.acts.length));
    // (two software-rendered tabs run at a twentieth of real time on a busy box: both are put in probe mode and stepped in turn, a quarter second each, with a breath between for the wire)
    await A.evaluate(TOOLS); await B.evaluate(TOOLS);
    const tick = async (sec, until, pre) => { for (let t = 0; t < sec; t += 0.25) { await A.evaluate((pre) => { if (pre) { const a = window.__app, P = a.raid.player; P.hp = P.maxHp; if (!a.raid.dir.flags.c01_caught) { P.pos.set(43.3, 3.25, 31.2); P.crouch = true; a.input.toggles.crouch = true; } } window.S(0.25); }, pre); await A.waitForTimeout(25); await B.evaluate((pre) => { if (pre) { const P = window.__app.raid.player; P.hp = P.maxHp; P.pos.set(42.6, 3.25, 33.6); P.crouch = false; window.__app.input.toggles.crouch = false; } window.S(0.25); }, pre); await B.waitForTimeout(25); if (until && await until()) return true; } return false; };
    let g = await tick(40, () => B.evaluate(() => { const D = window.__app.raid.dir; return !!D.actors.tomas && !!D.p.by.c01_pipe; })); ok(g, 'the guest has Tomas and the standpipe');
    // the host skips the tap (the flag), both are stood in the bedroom: the host below the sill, the guest on its feet
    await A.evaluate(() => { const D = window.__app.raid.dir; D.setFlag('c01_tap', true, false); D.play([{ a: 'tripod', id: 'bellman', nemesis: 'bellman', at: [99, 60], yaw: 180 }, { a: 'tripod.walk', id: 'bellman', path: [[99, 36]], speed: 3.3 }]); });
    g = await tick(30, () => B.evaluate(() => !!window.__app.raid.dir.tripod('bellman')), true); ok(g, 'the guest has the Bellman');
    if (SEC.includes('g')) { // both held out: both have an eye over the sill, and both see the third man in the claw
      const low = async (sec, until) => { for (let t = 0; t < sec; t += 0.25) { for (const [q, x] of [[A, 43.3], [B, 42.6]]) { await q.evaluate((x) => { const a = window.__app, P = a.raid.player, D = a.raid.dir; P.hp = P.maxHp; if (!D.m.pp) P.pos.set(x, 3.25, 31.4); P.crouch = true; a.input.toggles.crouch = true; a.input.held.fire = !D.m.pp; window.S(0.25); }, x); await q.waitForTimeout(25); } if (until && await until()) return true; } return false; };
      let g2 = await low(150, () => A.evaluate(() => window.__app.raid.dir.flags.c01_ph >= 3 || !!window.__app.raid.dir.flags.c01_caught)); const st = await A.evaluate(() => { const D = window.__app.raid.dir; return { ph: D.flags.c01_ph, caught: !!D.flags.c01_caught, why: D.flags.c01_why }; }); ok(g2 && !st.caught, 'two below the sill, still and not breathing: it moves on', st);
      await low(1.5); const look = (q) => q.evaluate(() => { const a = window.__app, P = a.raid.player, D = a.raid.dir; a.input.held.fire = false; P.camYaw = Math.PI; window.S(0.3); const o = { prompt: window.prompt2() }; a.input.held.interact = true; window.S(0.6); a.input.held.interact = false; o.peep = !!D.m.pp; o.id = D.m.pp && D.m.pp.id; return o; });
      const pa = await look(A), pb = await look(B); ok(/LOOK THROUGH THE WINDOW/.test(pa.prompt) && pa.peep, 'the host looks through the window', pa); ok(/LOOK THROUGH THE WINDOW/.test(pb.prompt) && pb.peep && pb.id === 'sill_62', 'and so does the guest', pb);
      g2 = await low(70, () => A.evaluate(() => window.__app.raid.dir.flags.c01_m3t !== undefined)); await low(7);
      const s3 = (q) => q.evaluate(() => { const D = window.__app.raid.dir, n = D.actors.m3 && D.actors.m3.npc; return { m3: n && [n.pos.x, n.pos.y, n.pos.z].map((v) => Math.round(v * 10) / 10), fov: D.m.pp && Math.round(D.m.pp.fov), peep: !!D.m.pp }; });
      const ga = await s3(A), gb = await s3(B); ok(g2 && gb.m3 && gb.m3[1] > 4 && gb.peep && gb.fov < 34, 'the guest sees the third man held in the air, through the narrowed eye', { host: ga, guest: gb }); await B.evaluate(() => { window.draw(); }); await B.screenshot({ path: `${OUT}/c01_coop_guest_window.png` }); await b.close(); console.log('errors:', errs.length ? errs : 'none'); console.log(fails || errs.length ? 'FAILED' : 'ALL PASS'); process.exit(fails || errs.length ? 1 : 0);
    }
    await tick(90, () => A.evaluate(() => window.__app.raid.dir.flags.c01_ph >= 1 || !!window.__app.raid.dir.flags.c01_caught), true);
    const bowed = await B.evaluate(() => { const T = window.__app.raid.dir.tripod('bellman'); return T ? [Math.round(T.pos.x), Math.round(T.pos.z)] : null; }); ok(bowed && Math.abs(bowed[0] - 43) < 6 && Math.abs(bowed[1] - 18) < 6, 'on the guest\'s screen it stands in the lane under the window', bowed);
    await tick(20, () => A.evaluate(() => !!window.__app.raid.dir.flags.c01_caught), true);
    const h = await A.evaluate(() => { const D = window.__app.raid.dir; return { caught: !!D.flags.c01_caught, who: D.flags.c01_who, why: D.flags.c01_why, sus2: D.flags.c01_sus2 }; });
    ok(h.caught && h.who === 1 && /light/.test(h.why || ''), 'the guest on its feet in the light is what gets the room found', h);
    await B.evaluate(() => { window.draw(); }); await B.screenshot({ path: `${OUT}/c01_coop_guest.png` });
  }
  console.log('errors:', errs.length ? errs : 'none'); console.log(fails || errs.length ? 'FAILED' : 'ALL PASS'); await b.close(); process.exit(fails || errs.length ? 1 : 0);
})();
