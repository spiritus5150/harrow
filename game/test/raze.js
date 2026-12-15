// Buildings a Tripod can bring down: node raze.js (serve game/public on PORT)
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8099; let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra).slice(0, 300) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 852, height: 480 } }); const errs = []; p.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 400)));
  await p.goto(`http://localhost:${PORT}/index.html?p=raze${Date.now() % 100000}`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 });
  await p.evaluate(() => { const a = window.__app; a.save.reset(); const S = a.save.data; S.started = true; S.equip.w1 = 'w_carbine'; a.deploy(window.__dbg.MISSIONS[1]); });
  await p.waitForFunction(() => window.__app.mode === 'raid', null, { timeout: 300000 }); await p.waitForTimeout(800);
  const r = await p.evaluate(() => { const a = window.__app, r = a.raid, pl = r.player, W = r.world; a.mode = 'probe'; const T = r.tripods[0].constructor; for (const t of r.tripods) t.dispose(); r.tripods.length = 0; for (const e of [...r.rivals, ...r.drones]) e.update = () => {};
    const out = { n: W.buildings.length, okN: W.buildings.filter((B) => r.canRaze(B)).length, kept: W.buildings.filter((B) => !r.canRaze(B)).length };
    const free = W.buildings.filter((B) => r.canRaze(B)); let ti = 0;
    const mk = (B, type, dist) => { for (const t of r.tripods) t.dispose(); r.tripods.length = 0; let best = null, bd = 1e9; for (const n of W.nodes) { const d = Math.abs(Math.hypot(n.x - B.x, n.z - B.z) - dist); if (d < bd) { bd = d; best = n; } }
      const t = new T(r, { x: best.x, z: best.z, links: [] }, { id: ti++, type }); r.tripods.push(t); t.setState('hunt'); t.target = pl; t.lastKnown.set(B.x, 0, B.z); t.lostT = 0; t.suspicion = 1; return t; };
    const inside = (B) => { pl.hp = pl.maxHp = 100; pl.bleed = 0; pl.dead = false; pl.pos.set(B.x, 0, B.z); pl.update = () => { pl.indoor = W.isIndoor(pl.pos.x, pl.pos.z); }; };
    const run = (secs, stop) => { let i = 0; for (; i < secs * 30; i++) { r.update(1 / 30); a.input.endFrame(); if (stop && stop()) break; } return Math.round(i / 3) / 10; };
    const topY = (B) => { let m = 0; for (const sg of B.segs) { const A = sg.mesh.geometry.attributes.position.array; for (let i = 0; i < sg.n; i++) m = Math.max(m, A[(sg.vo + i) * 3 + 1] - B.y); } return Math.round(m * 10) / 10; };
    // 1. a Pyre at range burns it down
    { const B = free[0]; inside(B); const t = mk(B, 'pyre', 45); out.in0 = !!W.buildingOf(B.x, B.z); out.h0 = topY(B); out.segs = B.segs.length; out.blocked0 = !W.los(B.x - B.r - 2, 1.2, B.z, B.x + B.r + 2, 1.2, B.z);
      let warned = false, charged = false, fired = false; out.t1 = run(30, () => { if (document.body.textContent.includes('BRINGING THE BUILDING DOWN')) warned = true; if (t.attack === 'charge') charged = true; if (t.attack === 'fire') fired = true; return B.razed; });
      out.p1 = { razed: B.razed, warned, charged, fired, hp: Math.round(pl.hp), d: Math.round(Math.hypot(t.pos.x - B.x, t.pos.z - B.z)) }; run(2.5); out.h1 = topY(B); out.in1 = !!W.isIndoor(B.x, B.z); out.blocked1 = !W.los(B.x - B.r - 2, 1.2, B.z, B.x + B.r + 2, 1.2, B.z); out.dead1 = B.cols.every((c) => c.dead); out.att1 = t.attack; out.nav1 = W.navFree(B.x, B.z); }
    // 2. a Gleaner walks over and treads on it
    { const B = free[1]; inside(B); const t = mk(B, 'gleaner', 30); t._probe = () => {}; t._grabStart = () => {}; let stomp = false; out.t2 = run(60, () => { if (t.rz && t.rz.mode === 'stomp') stomp = true; return B.razed; }); out.p2 = { razed: B.razed, stomp, hp: Math.round(pl.hp), d: Math.round(Math.hypot(t.pos.x - B.x, t.pos.z - B.z)) }; }
    // 2b. a Pyre standing right by the building
    { const B = free[4]; inside(B); const t = mk(B, 'pyre', 12); t._see = () => 0; let stomp = false; out.t2b = run(60, () => { if (t.rz && t.rz.mode === 'stomp') stomp = true; return B.razed; }); out.p2b = { razed: B.razed, stomp, fired: t.attack === 'fire', hp: Math.round(pl.hp) }; }
    // 3. the runner comes out before it fires: the building stands
    { const B = free[2]; inside(B); const t = mk(B, 'pyre', 45); t._see = () => 0; run(30, () => t.rz && t.rz.mode === 'aim'); out.aim3 = !!t.rz && t.rz.mode === 'aim'; pl.pos.set(B.x + B.r + 30, 0, B.z); run(8); out.p3 = { razed: B.razed, mode: (t.rz || {}).mode, att: t.attack, st: t.state, dead: pl.dead, over: r.over, hp: pl.hp }; }
    // 4. a machine that never chased anyone inside leaves them all standing; one near a protected place is never touched
    { const B = free[3]; inside(B); const t = mk(B, 'pyre', 45); t.setState('patrol'); t.target = null; t._see = () => 0; t.hear = () => {}; run(25); out.p4 = B.razed; }
    { const B = W.buildings.find((q) => !q.razed && !r.canRaze(q)); if (B) { inside(B); const t = mk(B, 'pyre', 45); t._see = () => 0; run(25); out.p5 = B.razed; } }
    out.left = W.buildings.filter((q) => q.razed).length; return out; });
  console.log(JSON.stringify(r));
  ok(r.n > 5 && r.okN >= 4 && r.segs > 0, 'the map lists its enterable buildings and their geometry', [r.n, r.okN, r.kept]);
  ok(r.p1.razed && r.p1.warned && r.p1.charged && r.p1.fired && r.t1 > 6 && r.t1 < 16, 'a Pyre that chased the runner indoors waits, warns, charges and burns the building down', [r.t1, r.p1]);
  ok(r.p1.hp <= 70 && r.p1.hp > 20, 'whoever is still inside is hurt, not killed outright', r.p1.hp);
  ok(r.in0 && !r.in1 && r.blocked0 && !r.blocked1 && r.dead1 && r.nav1, 'the ruin is open ground: not indoors, nothing blocks movement or sight', [r.in0, r.in1, r.blocked0, r.blocked1]);
  ok(r.h0 > 3 && r.h1 < 2.5, 'it collapses to low rubble', [r.h0, r.h1]);
  ok(r.att1 === 'idle' || r.att1 === 'charge' || r.att1 === 'fire', 'the Pyre goes back to its own business', r.att1);
  ok(r.p2.razed && r.p2.stomp && r.p2.hp <= 70, 'a Gleaner walks over and treads on it', [r.t2, r.p2]);
  ok(r.p2b.razed && r.p2b.hp > 20, 'a Pyre that starts right beside it backs off and burns it (or treads on it)', [r.t2b, r.p2b]);
  ok(r.aim3 && !r.p3.razed && r.p3.mode === 'idle', 'if the runner gets out in time the building is spared', r.p3);
  ok(r.p4 === false, 'a machine that is not hunting leaves buildings alone');
  ok(r.p5 === undefined || r.p5 === false, 'buildings the mission needs are never destroyed', r.p5);
  ok(r.left === 3, 'only the three that sheltered a hunted runner fell', r.left);
  await p.screenshot({ path: (process.env.SHOT || '/tmp/claude-0/s/394957613011/scratchpad') + '/raze.png' });
  console.log('errors:', errs.length ? errs : 'none'); if (errs.length) fails++; console.log(fails ? fails + ' FAILED' : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
