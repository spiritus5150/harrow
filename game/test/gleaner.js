// Collector Tripod test: steps a raid by hand through probe search, tentacle grab, struggle, caging. OUT=dir for screenshots.
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8099; const out = process.env.OUT;
let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 852, height: 393 } }); const errs = [];
  p.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 500))); p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text().slice(0, 200)); });
  await p.goto(`http://localhost:${PORT}/index.html?p=gleaner`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 });
  await p.evaluate(() => { const a = window.__app; a.save.reset(); const S = a.save.data; S.started = true; S.equip.w1 = 'w_carbine'; S.stash = { a556: 200 }; S.plan = [{ id: 'a556', n: 90 }]; a.gfx.setQuality(0); a.deploy(window.__dbg.MISSIONS[2]); });
  await p.waitForFunction(() => window.__app.mode === 'raid', null, { timeout: 300000 });
  const shot = async (n) => { if (out) { await p.evaluate(() => { const a = window.__app; a.gfx.render(1 / 60, a.raid.player.pos); a.gfx.render(1 / 60, a.raid.player.pos); }); await p.screenshot({ path: `${out}/gl_${n}.png` }); } };
  const info = await p.evaluate(() => { const a = window.__app, r = a.raid; a.mode = 'probe'; a.gfx.autoScale = false; const I = a.input; I.setEnabled(true); I.touch = true; I.stick = { id: -99, x: 0, y: 0 };
    const G = r.tripods.find((t) => t.type === 'gleaner'); window.__G = G; for (const t of r.tripods) if (t !== G) t.update = () => {}; for (const d of r.drones) d.update = () => {}; window.__rv = r.rivals.slice(); for (const v of r.rivals) { v.__u = v.update; v.update = () => {}; }
    window.__step = (n, each) => { for (let i = 0; i < n; i++) { if (each && each(i) === false) return i; r.update(1 / 60); I.endFrame(); } return n; };
    window.__open = () => { const W = r.world; for (let k = 0; k < 400; k++) { const s = W.randomSpot(Math.random, (q) => q.road); if (!W.isIndoor(s.x, s.z) && Math.abs(s.x) < W.half - 60 && Math.abs(s.z) < W.half - 60) return s; } return W.randomSpot(Math.random); };
    window.__put = (x, z) => { G.pos.x = x; G.pos.z = z; for (let i = 0; i < 3; i++) { const L = G.legs[i]; G._ideal(i, L.foot); L.stepT = -1; } for (const t of [...G.tents, G.probeT]) t.init = false; G.setState('patrol'); G.suspicion = 0; G.target = null; G._release(false); G.grab.cd = 0; G._probeEnd(0); G.probe.blind = 0; G.probe.t = 999; G.hold = { x, z, r: 3 }; for (let i = 0; i < 3; i++) { r.update(1 / 60); I.endFrame(); } };
    return { types: r.tripods.map((t) => t.type), caught: G && G.caught, rivals: r.rivals.length, buildings: r.world.indoor.length }; });
  ok(info.types.includes('gleaner') && info.types.includes('pyre'), 'mission fields both castes', info);
  // ---- A: seized in the open, tears loose by struggling
  let r = await p.evaluate(() => { const a = window.__app, R = a.raid, pl = R.player, G = window.__G, I = a.input; const s = window.__open(); window.__put(s.x, s.z); pl.pos.set(s.x + 16, 0, s.z + 8); pl.hp = pl.maxHp; pl.crouch = false;
    const res = { warn: false }; const hp0 = pl.hp; G.target = pl; G.lastKnown.copy(pl.pos); G.suspicion = 1; G.setState('hunt');
    res.toGrab = window.__step(900, () => { if (G.grab.mode === 'windup') res.warn = true; if (pl.grabbed) return false; }); res.grabbed = !!pl.grabbed; res.mode = G.grab.mode; res.state = G.state; window.__res = res; return res; });
  ok(r.grabbed && r.warn, 'open ground: it winds up, strikes and seizes the player', r); await p.evaluate(() => window.__step(70)); await shot('seized');
  r = await p.evaluate(() => { const a = window.__app, R = a.raid, pl = R.player, G = window.__G, I = a.input; const hp0 = pl.hp; let maxY = 0;
    const n = window.__step(600, (i) => { maxY = Math.max(maxY, pl.pos.y); if (i % 6 === 0) I.pressed.fire = true; if (!pl.grabbed && pl.pos.y <= 0.01 && i > 5) return false; });
    return { frames: n, free: !pl.grabbed, y: pl.pos.y, maxY: +maxY.toFixed(1), hpLost: +(hp0 - pl.hp).toFixed(1), dead: pl.dead, cd: +G.grab.cd.toFixed(1), over: R.over }; });
  ok(r.free && !r.dead && r.maxY > 2 && r.y === 0 && r.hpLost >= 0 && r.hpLost < 60, 'struggling breaks the grip; the fall hurts but does not kill', r);
  // ---- B: cover breaks the strike
  r = await p.evaluate(() => { const a = window.__app, R = a.raid, pl = R.player, G = window.__G, W = R.world; const ind = W.indoor.slice().sort((x, y) => Math.hypot(x.x, x.z) - Math.hypot(y.x, y.z))[0]; window.__ind = ind;
    // stand right behind the building, the machine on the far side
    const ang = 0.3; window.__put(ind.x + Math.sin(ang) * 30, ind.z + Math.cos(ang) * 30); const bx = ind.x - Math.sin(ang) * (Math.max(ind.hx, ind.hz) + 2.5), bz = ind.z - Math.cos(ang) * (Math.max(ind.hx, ind.hz) + 2.5); pl.pos.set(bx, 0, bz); W.collide(pl.pos, 0.4, 0, 1.7); pl.hp = pl.maxHp;
    G.target = pl; G.lastKnown.copy(pl.pos); G.suspicion = 1; G.setState('hunt'); G._grabStart(pl); let seized = false; window.__step(420, () => { if (pl.grabbed) { seized = true; return false; } if (G.grab.mode === 'idle') return false; }); return { seized, mode: G.grab.mode, indoor: !!pl.indoor }; });
  ok(!r.seized, 'a building between you and the arm makes it miss', r);
  // ---- C: probe searches a building
  r = await p.evaluate(() => { const a = window.__app, R = a.raid, pl = R.player, G = window.__G, W = R.world, ind = window.__ind; window.__put(ind.x + 24, ind.z + 10); pl.grabbed = null; pl.pos.set(ind.x, 0, ind.z); W.collide(pl.pos, 0.4, 0, 1.7); pl.hp = pl.maxHp; window.__step(3); const res = { indoor: pl.indoor === ind };
    G._probeStart(ind); res.started = G.probe.mode; res.deploy = window.__step(600, () => G.probe.mode !== 'sweep' ? undefined : false); res.mode = G.probe.mode; res.tipIn = !!W.isIndoor(G.probeT.tip.x, G.probeT.tip.z); res.tipY = +G.probeT.tip.y.toFixed(1); return res; });
  ok(r.indoor && r.mode === 'sweep' && r.tipIn && r.tipY < 3 && r.deploy > 30, 'probe camera digs into the building and starts sweeping', r); await shot('probe_inside');
  r = await p.evaluate(() => { const a = window.__app, R = a.raid, pl = R.player, G = window.__G, I = a.input; const res = {}; let maxDet = 0; res.frames = window.__step(900, (i) => { I.move.x = Math.sin(i * 0.05); I.move.y = Math.cos(i * 0.05); maxDet = Math.max(maxDet, G.probe.sus); if (pl.grabbed) return false; }); res.sus = +maxDet.toFixed(2); res.grabbed = !!pl.grabbed; res.state = G.state; res.probe = G.probe.mode; return res; });
  ok(r.grabbed, 'moving about inside gets you found and seized through the building', r); await p.evaluate(() => window.__step(50)); await shot('seized_indoors');
  r = await p.evaluate(() => { const a = window.__app, R = a.raid, pl = R.player, G = window.__G; // a partner's gunfire loosens it: hit the hull
    let n = 0; while (pl.grabbed && n < 40) { G.hit(G.pos.clone(), 30, { tripodMul: 0.05 }, pl); n++; window.__step(2); } window.__step(240, () => (pl.pos.y > 0.01 ? undefined : false)); return { shots: n, free: !pl.grabbed, dead: pl.dead, y: pl.pos.y }; });
  ok(r.free && !r.dead && r.shots <= 8, 'gunfire on the machine breaks its grip', r);
  // ---- D: hiding from the probe, then blinding it
  r = await p.evaluate(() => { const a = window.__app, R = a.raid, pl = R.player, G = window.__G, W = R.world, ind = window.__ind, I = a.input; window.__put(ind.x + 24, ind.z + 10); const lx = ind.hx - 0.9, lz = ind.hz - 0.9; pl.pos.set(ind.x + lx * ind.c + lz * ind.s, 0, ind.z - lx * ind.s + lz * ind.c); W.collide(pl.pos, 0.4, 0, 1.7); pl.hp = pl.maxHp; I.move.x = I.move.y = 0; I.toggles.crouch = true; window.__step(30);
    G._probeStart(ind); let maxS = 0; window.__step(1100, () => { maxS = Math.max(maxS, G.probe.sus); if (pl.grabbed) return false; }); const res = { indoor: pl.indoor === ind, crouch: pl.crouch, maxSus: +maxS.toFixed(2), grabbed: !!pl.grabbed, probe: G.probe.mode };
    I.toggles.crouch = false; return res; });
  ok(r.indoor && r.crouch && !r.grabbed && r.maxSus < 1, 'crouched and still in a corner, the probe passes you by', r);
  r = await p.evaluate(() => { const G = window.__G, ind = window.__ind, pl = window.__app.raid.player; G._probeEnd(0); G.probe.blind = 0; G._probeStart(ind); window.__step(500, () => G.probe.mode !== 'sweep' ? undefined : false); const t = window.__app.raid.fireTest; let n = 0; while (G.probe.mode !== 'idle' && n < 10) { G.hit(G.probeT.tip.clone(), 28, { tripodMul: 0.05 }, pl); n++; } return { shots: n, mode: G.probe.mode, blind: +G.probe.blind.toFixed(0) }; });
  ok(r.mode === 'idle' && r.blind > 10 && r.shots <= 4, 'shooting the probe head blinds it', r);
  // ---- E: it takes rivals
  r = await p.evaluate(() => { const a = window.__app, R = a.raid, pl = R.player, G = window.__G; const v = window.__rv.find((x) => !x.dead); if (!v) return null; const s = window.__open(); window.__put(s.x, s.z); G.probe.blind = 99; pl.pos.set(s.x - 120, 0, s.z); v.pos.set(s.x + 14, 0, s.z + 9); const c0 = G.caught; G.target = v; G.lastKnown.copy(v.pos); G.suspicion = 1; G.setState('hunt'); G._see = (t) => (t === v ? 1 : 0);
    let lifted = 0; const n = window.__step(1500, () => { if (v.grabbed) lifted = Math.max(lifted, v.pos.y); if (v.dead || v.caged) return false; }); return { frames: n, gone: !!v.caged && G.inCage.includes(v), dead: v.dead, lifted: +lifted.toFixed(1), caught: [c0, G.caught], vis: v.h.root.visible }; });
  if (r) ok(r.gone && r.lifted > 8 && r.caught[1] === Math.min(6, r.caught[0] + 1) && !r.vis, 'a rival is seized, lifted and caged', r); await shot('caged');
  // ---- F: no struggle -> taken
  r = await p.evaluate(() => { const a = window.__app, R = a.raid, pl = R.player, G = window.__G; delete G._see; const s = window.__open(); window.__put(s.x, s.z); G.probe.blind = 99; pl.pos.set(s.x + 15, 0, s.z + 8); pl.hp = pl.maxHp; G.target = pl; G.lastKnown.copy(pl.pos); G.suspicion = 1; G.setState('hunt');
    const n = window.__step(1800, () => (R.over ? false : undefined)); return { frames: n, over: R.over, dead: pl.dead, taken: !!pl.takenBy }; });
  ok(r.over && r.dead && r.taken, 'not fighting back: carried to the basket, raid lost', r);
  await p.waitForTimeout(4500); const cause = await p.evaluate(() => document.body.innerText.match(/Taken alive[^\n]*/)); ok(!!cause, 'death screen names the cause', cause && cause[0]);
  ok(!errs.length, 'no console errors', errs.slice(0, 4));
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); process.exit(fails ? 1 : 0);
})();
