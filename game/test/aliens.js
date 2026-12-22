// Support machines (src/game/aliens.js): Mender, Censer + black smoke, Vigil, Sower + embankments, Listener.
// Steps the sim by hand for each machine's loop, then two tabs over BroadcastChannel for what a co-op guest sees.
// Usage: PORT=8112 [OUT=dir] node test/aliens.js
const { chromium, devices } = require('playwright');
const PORT = process.env.PORT || 8099; const out = process.env.OUT;
let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); if (!c) fails++; };
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'];
(async () => {
  const b = await chromium.launch({ args: ARGS });
  const p = await b.newPage({ viewport: { width: 852, height: 480 }, deviceScaleFactor: 1 }); const errs = [];
  p.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 500))); p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.goto(`http://localhost:${PORT}/index.html?p=al`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 });
  const deploy = async (pick) => { await p.evaluate((pick) => { const a = window.__app; a.save.reset(); const S = a.save.data; S.started = true; S.equip.w1 = 'w_carbine'; S.stash = { a556: 200, decoy: 2, emp: 2, mask: 2 }; S.plan = [{ id: 'a556', n: 90 }, { id: 'decoy', n: 2 }, { id: 'emp', n: 2 }, { id: 'mask', n: 1 }]; a.gfx.setQuality(0); const M = window.__dbg.MISSIONS; a.deploy(typeof pick === 'string' ? M.find((m) => m.id === pick) : M[pick]); }, pick);
    await p.waitForFunction(() => window.__app.mode === 'raid', null, { timeout: 300000 });
    await p.evaluate(() => { const a = window.__app, r = a.raid; a.mode = 'probe'; a.gfx.autoScale = false; const I = a.input; I.setEnabled(true); I.touch = true; I.stick = { id: -99, x: 0, y: 0 };
      window.__step = (n, each) => { for (let i = 0; i < n; i++) { if (each && each(i) === false) return i; r.update(1 / 60); I.endFrame(); } return n; };
      window.__freeze = () => { for (const t of r.tripods) { t.__u = t.__u || t.update; t.update = () => {}; } for (const d of r.drones) { d.__u = d.__u || d.update; d.update = () => {}; } for (const v of r.rivals) { v.__u = v.__u || v.update; v.update = () => {}; } };
      window.__road = (min = 0) => { const W = r.world; for (let k = 0; k < 600; k++) { const s = W.randomSpot(Math.random, (q) => q.road); if (!W.isIndoor(s.x, s.z) && Math.abs(s.x) < W.half - 50 && Math.abs(s.z) < W.half - 50 && W.onRoad(s.x, s.z) && Math.hypot(s.x - W.playerSpawn.x, s.z - W.playerSpawn.z) > min) return s; } return W.randomSpot(Math.random); };
      window.__wipe = () => { for (const x of r.al.list) if (!x.dead) { x.dead = true; r.gfx.scene.remove(x.group); x.silence(); } r.x.clouds.length = 0; r.al.grip = null; r.player.hidden = null; r.player.hp = r.player.maxHp = 300; r.player.pos.y = 0; }; }); };
  // a picture of one machine: the camera is put where a person would stand
  const shot = async (n, kind, dist, h, night) => { if (!out) return; await p.evaluate(([kind, dist, h, night]) => { const a = window.__app, R = a.raid; const A = R.al.list.find((x) => x.kind === kind && !x.dead); if (!A) return; const cam = a.gfx.camera; if (night !== undefined) { const L = a.gfx; if (L.sun) L.sun.intensity = night ? 0.25 : 2.2; if (L.hemi) L.hemi.intensity = night ? 0.25 : 1.2; }
    const y = A.pos.y + A.cy; cam.position.set(A.pos.x + Math.sin(A.yaw + 0.7) * dist, h, A.pos.z + Math.cos(A.yaw + 0.7) * dist); cam.lookAt(A.pos.x, y, A.pos.z); cam.updateMatrixWorld(); R.world.cull(cam.position, 0); a.gfx.renderer.render(a.gfx.scene, cam); }, [kind, dist, h, night]); await p.screenshot({ path: `${out}/al_${n}.png` }); };

  // ================= a map with none of them: the tutorial street =================
  await deploy(0);
  let r = await p.evaluate(() => { const R = window.__app.raid; window.__step(120); return { n: R.al.list.length, clouds: R.x.clouds.length, berms: R.al.berms.length, rows: R.al.rows().length }; });
  ok(r.n === 0 && r.clouds === 0 && r.berms === 0 && r.rows === 0, 'a level with no table spawns none and runs as before', r);
  await p.goto(`http://localhost:${PORT}/index.html?p=al2`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 });

  // ================= spawn tables =================
  await deploy('m7'); // Saltmarsh: two Listeners, a Mender and a Censer
  r = await p.evaluate(() => { const R = window.__app.raid, c = {}; for (const a of R.al.list) c[a.kind] = (c[a.kind] || 0) + 1; const ps = R.world.playerSpawn; return { c, table: R.def.aliens, near: Math.min(...R.al.list.map((a) => Math.hypot(a.pos.x - ps.x, a.pos.z - ps.z))), open: window.__dbg && 1 }; });
  ok(r.table && Object.keys(r.table).every((k) => r.c[k] === r.table[k]) && r.near > 50, 'the level table puts each kind on the map, away from the spawn', r);

  // ================= Listener =================
  r = await p.evaluate(() => { const R = window.__app.raid, pl = R.player, X = R.x; window.__freeze(); window.__wipe(); X.noiseMul = 1; const s = window.__road(60); pl.pos.set(s.x + 9, 0, s.z); const L = R.al.add('listener', s.x, s.z); window.__L = L; const T = R.tripods[0]; T.setState('patrol'); T.pos.x = s.x + 120; T.pos.z = s.z; const res = {};
    for (let i = 0; i < 8; i++) { R.noise(pl.pos, 3, 0.25, pl); window.__step(30); } res.crouch = +L.sus.toFixed(2); // crouch-walking past
    R.noise(pl.pos, 110, 1, { quiet: true }); R.noise(pl.pos, 10, 0.25, pl); R.noise(pl.pos, 90, 1, pl); res.deaf = +L.sus.toFixed(2); res.deafT = L.deafT > 0; L.deafT = 0;
    let n = 0; while (L.act !== 1 && n < 12) { R.noise(pl.pos, 10, 0.25, pl); window.__step(30); n++; } res.walkTicks = n; res.tolled = L.act === 1; res.state = T.state; res.near = +Math.hypot(T.lastKnown.x - pl.pos.x, T.lastKnown.z - pl.pos.z).toFixed(1); res.attn = X.attention > 0;
    window.__step(420); res.reset = L.act === 0; return res; });
  ok(r.crouch === 0 && r.deaf === 0 && r.deafT && r.tolled && r.walkTicks >= 3 && r.walkTicks <= 6 && r.state === 'investigate' && r.near < 1 && r.reset, 'Listener: deaf to a crouch and to anything while a Rattler rings; walking near fills it; it tolls and a Tripod walks to the sound', r);
  await shot('listener_day', 'listener', 6, 2.2, false); await shot('listener_night', 'listener', 6, 2.2, true);
  r = await p.evaluate(() => { const R = window.__app.raid, pl = R.player, L = window.__L; const n0 = R.world.loot.length; let shots = 0; const dir = new (pl.pos.constructor)(L.pos.x - pl.pos.x, L.pos.y - 1.5, L.pos.z - pl.pos.z).normalize(); const o = pl.pos.clone(); o.y += 1.5; const wd = pl.weapons[0].def; const rnd = Math.random; Math.random = () => 0.1;
    while (!L.dead && shots < 10) { R.fireShot(pl, o, dir, wd, 0.3, null, false); shots++; } Math.random = rnd; return { shots, dead: L.dead, kills: R.kills, loot: R.world.loot.length - n0, label: (R.world.loot[R.world.loot.length - 1] || {}).label, inScene: !!L.group.parent, stake: !!L.stake }; });
  ok(r.dead && r.shots <= 3 && r.kills.listener === 1 && r.kills.drone === 1 && r.kills.machine === 1 && r.loot === 1 && !r.inScene && !r.stake, 'Listener: a short burst kills it; it counts as a Lantern and a machine, and leaves a wreck to search', r);

  // ================= Mender =================
  r = await p.evaluate(() => { const R = window.__app.raid, pl = R.player, W = R.world; window.__wipe(); const res = {};
    // somewhere indoors on a ground floor with open floor around it
    let s = null; for (let k = 0; k < 4000 && !s; k++) { const x = (Math.random() - 0.5) * W.half * 1.6, z = (Math.random() - 0.5) * W.half * 1.6; if (W.isIndoor(x, z) && W.navFree(x, z) && W.navFree(x + 2.5, z) && W.navLine(x, z, x + 2.5, z) && W.los(x, 1, z, x + 2.5, 1, z)) s = { x, z }; } if (!s) return { err: 'no indoor spot' };
    pl.pos.set(s.x, 0, s.z); pl.indoor = W.isIndoor(s.x, s.z); for (const T of R.tripods) { T.pos.x = s.x + 300; T.pos.z = s.z + 300; } const M = R.al.add('mender', s.x + 2.5, s.z); window.__M = M; M.reT = 0;
    pl.pos.y = 3; window.__step(40, () => { pl.pos.y = 3; }); res.upstairs = M.act; pl.pos.y = 0; // an upper floor is out of its reach
    let n = window.__step(400, () => M.act !== 3); res.grabbedIn = n; res.act = M.act; res.grip = R.al.grip === M; res.warn = document.getElementById('warn') ? document.getElementById('warn').textContent : '';
    // the leash: I cannot walk away from it
    pl.pos.x += 4; window.__step(2); res.leash = +Math.hypot(pl.pos.x - M.pos.x, pl.pos.z - M.pos.z).toFixed(2); const d0 = Math.hypot(pl.pos.x - s.x, pl.pos.z - s.z); window.__step(240); res.dragged = +(Math.hypot(pl.pos.x - s.x, pl.pos.z - s.z) - d0).toFixed(1); res.called = R.x.attention > 0;
    // the knife
    const k0 = pl.knife.hp; window.__app.input.pressed.interact = true; window.__step(3); res.cut = R.al.grip === null && M.act !== 3; res.knife = k0 - pl.knife.hp; res.stunned = M.stunT > 0; res.hp = M.hp; return res; });
  ok(!r.err && r.upstairs !== 3 && r.upstairs !== 4 && r.act === 3 && r.grip && /MENDER/.test(r.warn) && r.leash <= 1.9 && r.dragged > 1 && r.called && r.cut && r.knife === 1 && r.stunned, 'Mender: ignores someone upstairs; finds someone on a ground floor, seizes them, drags them on a leash and calls; a knife cuts them loose', r);
  await shot('mender_day', 'mender', 3.6, 1.5, false); await shot('mender_night', 'mender', 3.6, 1.5, true);
  r = await p.evaluate(() => { const R = window.__app.raid, pl = R.player, X = R.x, M = window.__M; const res = {}; M.stunT = 0; M.coolT = 0; M.reT = 0; M.hp = M.maxHp;
    // a hiding place is no use against it
    const sp = X.spots[0]; pl.pos.set(sp.x + 0.5, 0, sp.z); pl.hidden = { spot: sp, spotted: 0 }; pl.indoor = null; M.pos.set(sp.x + 4, 0, sp.z + 3); window.__step(600, () => M.act !== 3); res.foundHidden = M.act === 3 && !pl.hidden && sp.burned === true; res.noSpot = X.nearSpot(sp) !== sp;
    // shooting it makes it let go, then kills it
    M.hit(M.pos.clone(), 35, pl); res.shaken = M.act !== 3; window.__step(2); res.loose = R.al.grip === null; const n0 = R.world.loot.length; const rnd = Math.random; Math.random = () => 0.1; M.hit(M.pos.clone(), 80, pl); Math.random = rnd; res.dead = M.dead; res.kills = R.kills.mender; res.loot = R.world.loot.length - n0;
    // its day job: a stunned Tripod wakes sooner with a Mender at its feet
    const T = R.tripods[0]; const s = window.__road(60); T.pos.x = s.x; T.pos.z = s.z; pl.pos.set(s.x + 200, 0, s.z + 200); T.setState('stunned'); T.t = 10; const M2 = R.al.add('mender', s.x + 5, s.z + 3); M2.reT = 0; window.__step(180); res.job = M2.job && M2.job.k; res.work = M2.act; res.stunLeft = +T.t.toFixed(2); M2.die(); return res; });
  ok(r.foundHidden && r.noSpot && r.shaken && r.loose && r.dead && r.kills === 1 && r.loot === 1 && r.job === 'mend' && r.work === 2 && r.stunLeft < 9.5, 'Mender: tears a hiding place open; lets go when hurt and dies to gunfire; mends a stunned Tripod (the stun runs out faster)', r);

  // ================= Censer and the black smoke =================
  r = await p.evaluate(() => { const R = window.__app.raid, pl = R.player, X = R.x, W = R.world; window.__wipe(); const res = {}; let s = null; for (let k = 0; k < 300 && !s; k++) { const q = window.__road(60); let okk = true; for (let i = 1; i <= 10 && okk; i++) if (!W.onRoad(q.x + i * 3, q.z) || !W.los(q.x, 1.6, q.z, q.x + i * 3, 1, q.z)) okk = false; if (okk) s = q; } if (!s) s = window.__road(60); for (const T of R.tripods) { T.pos.x = s.x + 300; T.pos.z = s.z + 300; T.setState('patrol'); }
    pl.pos.set(s.x + 28, 0, s.z); pl.indoor = null; const C = R.al.add('censer', s.x, s.z); window.__C = C; C.yaw = Math.PI / 2; C.cd = 0; C.reT = 0; let n = window.__step(200, () => C.act !== 1); res.windup = C.act === 1; res.seenIn = n; n = window.__step(200, () => R.al.cans.length === 0); res.fired = R.al.cans.length === 1; res.windFrames = n; n = window.__step(300, () => !X.clouds.some((c) => c.pall)); res.flight = n; const c = X.clouds.find((q) => q.pall); res.pall = !!c; if (!c) return res; res.miss = +Math.hypot(c.x - pl.pos.x, c.z - pl.pos.z).toFixed(1);
    C.update = () => {}; pl.pos.set(c.x + 1, 0, c.z); pl.hp = pl.maxHp = 300; window.__step(60); res.armed = !!X.inPall(pl.pos); res.r = +c.r.toFixed(1);
    // a mask goes on by itself and buys nine seconds
    const m0 = pl.bag.filter((q) => q.id === 'mask').reduce((a, q) => a + q.n, 0); window.__step(120, () => { pl.pos.set(c.x + 1, 0, c.z); }); res.maskUsed = m0 - pl.bag.filter((q) => q.id === 'mask').reduce((a, q) => a + q.n, 0); res.maskT = +X.maskT.toFixed(1); res.hpMasked = pl.hp;
    X.maskT = 0.01; c.t = 30; window.__step(240, () => { pl.pos.set(c.x + 1, 0, c.z); }); res.hpChoked = Math.round(pl.hp); res.air = X.air;
    // upstairs is clean air; so is outside it
    res.upstairs = !X.inPall({ x: c.x + 1, y: 3, z: c.z }) && !!X.inPall({ x: c.x + 1, y: 1.5, z: c.z }); const h1 = pl.hp; window.__step(120, () => { pl.pos.set(c.x + 40, 0, c.z); }); res.outside = Math.round(h1 - pl.hp); res.airBack = X.air > 0.3;
    // sight: the smoke hides whoever is in it from a ground-level eye, not someone above it
    res.blockLow = X.blocks(c.x + 30, 1.6, c.z, c.x, 1, c.z); res.blockHigh = X.blocks(c.x + 30, 6, c.z, c.x, 5, c.z);
    // a Tripod walking through blows it off
    const t0 = c.t; const T = R.tripods[0]; T.pos.x = c.x + 4; T.pos.z = c.z; window.__step(60); res.steam = +(t0 - c.t).toFixed(1); T.pos.x = c.x + 300; return res; });
  ok(r.windup && r.fired && r.windFrames > 80 && r.pall && r.miss < 4 && r.armed && r.maskUsed === 1 && r.hpMasked === 300 && r.maskT > 6 && r.hpChoked < 285 && r.upstairs === true && r.outside === 0 && r.airBack && r.blockLow && !r.blockHigh && r.steam > 6, 'Censer: sees a runner, raises its tube (a second and a half of warning), lobs a canister that bursts into black smoke; a mask holds for a while, then it chokes; upstairs is clean; Tripod steam clears it', r);
  await shot('censer_day', 'censer', 4.5, 1.6, false); await shot('censer_night', 'censer', 4.5, 1.6, true);
  if (out) { await p.evaluate(() => { const a = window.__app, R = a.raid, c = R.x.clouds.find((q) => q.pall); if (!c) return; c.t = 30; window.__step(200); const cam = a.gfx.camera; cam.position.set(c.x + 20, 5, c.z + 12); cam.lookAt(c.x, 1, c.z); cam.updateMatrixWorld(); R.world.cull(cam.position, 0); a.fx.update(0.016, cam, R.world, R.player.pos); a.gfx.renderer.render(a.gfx.scene, cam); }); await p.screenshot({ path: `${out}/al_pall.png` }); }
  r = await p.evaluate(() => { const R = window.__app.raid, pl = R.player, X = R.x, C = window.__C; const res = {}; X.clouds.length = 0; X.pall({ x: pl.pos.x, z: pl.pos.z }); const v = R.rivals.find((q) => !q.dead); if (v) { v.pos.set(pl.pos.x + 2, 0, pl.pos.z); const h0 = v.hp; pl.pos.x += 60; window.__step(150); res.rivalHurt = v.hp < h0; res.rivalFlees = v.state === 'flee' || v.dead; } else res.rivalHurt = res.rivalFlees = true;
    const n = R.al.emp(C.pos, false); res.emp = n; res.stunned = C.stunT > 0; C.hit(C.pos.clone(), 200, pl); res.dead = C.dead; res.kills = R.kills.censer; return res; });
  ok(r.rivalHurt && r.rivalFlees && r.emp >= 1 && r.stunned && r.dead && r.kills === 1, 'black smoke hurts AI crews and they run from it; an EMP stuns a Censer; gunfire kills it', r);

  // ================= Vigil =================
  r = await p.evaluate(() => { const R = window.__app.raid, pl = R.player, X = R.x, W = R.world; window.__wipe(); const res = {}; const s = window.__road(60); pl.pos.set(s.x, 0, s.z); pl.indoor = null; pl.crouch = false; const T = R.tripods[0]; T.setState('patrol'); T.pos.x = s.x + 150; T.pos.z = s.z; T.lastKnown.set(0, 0, 0);
    const V = R.al.add('vigil', s.x + 3, s.z + 2); window.__V = V; let n = window.__step(200, () => V.act !== 1); res.heldIn = n; res.held = V.act === 1; window.__step(70); res.state = T.state; res.near = +Math.hypot(T.lastKnown.x - pl.pos.x, T.lastKnown.z - pl.pos.z).toFixed(1); res.detect = pl.detect; window.__app.hud._wu = 0; window.__app.hud._wl = 0; window.__step(1); res.warn = document.getElementById('warn').textContent;
    // it follows
    pl.pos.x += 20; W.collide(pl.pos, 0.4, 0, 1.7); window.__step(300); res.follows = +Math.hypot(V.pos.x - pl.pos.x, V.pos.z - pl.pos.z).toFixed(1); res.still = V.act === 1;
    // a roof breaks it (indoor is the player's own flag; hold it for the test)
    { const o = { x: pl.pos.x, z: pl.pos.z }; let ins = null; for (let k = 0; k < 6000 && !ins; k++) { const x = o.x + (Math.random() - 0.5) * 120, z = o.z + (Math.random() - 0.5) * 120; if (W.isIndoor(x, z) && W.navFree(x, z)) ins = { x, z }; } res.ins = !!ins; if (ins) pl.pos.set(ins.x, 0, ins.z); n = window.__step(400, () => V.act === 1); res.lostIn = n; res.lost = V.act === 0; pl.pos.set(o.x, 0, o.z); window.__step(2); }
    // smoke breaks it too
    V.pos.x = pl.pos.x; V.pos.z = pl.pos.z; res.lit = V.lit(pl); X.cloud({ x: pl.pos.x, z: pl.pos.z }); window.__step(150); res.smoked = !V.lit(pl); X.clouds.length = 0;
    // EMP: light out, sinks; then gunfire
    R.al.emp(pl.pos, false); res.stunned = V.stunT > 0; window.__step(240); res.sunk = +V.pos.y.toFixed(1); res.cone = V.cone.visible; const o = pl.pos.clone(); o.y += 1.5; const dir = V.pos.clone().sub(o).normalize(); const wd = pl.weapons[0].def; let shots = 0; const n0 = R.world.loot.length; while (!V.dead && shots < 30) { R.fireShot(pl, o, dir, wd, 0.3, null, false); shots++; } res.shots = shots; res.dead = V.dead; res.loot = R.world.loot.length - n0; res.kills = R.kills.vigil; return res; });
  ok(r.held && r.heldIn > 30 && r.state === 'investigate' && r.near < 8 && r.detect === 1 && /VIGIL/.test(r.warn) && r.follows < 6 && r.still && r.lost && r.lostIn > 100 && r.lit && r.smoked && r.stunned && r.sunk < 22 && !r.cone && r.dead && r.shots > 2 && r.loot === 1 && r.kills === 1, 'Vigil: holds a runner in its light and tells the Tripods; follows; a roof or smoke breaks it; an EMP drops it with its light out; sustained fire kills it', r);
  await p.evaluate(() => { const R = window.__app.raid, pl = R.player; const V = R.al.add('vigil', pl.pos.x + 6, pl.pos.z + 4); V.update(0.016); });
  if (out) for (const night of [false, true]) { await p.evaluate((night) => { const a = window.__app, R = a.raid, V = R.al.list.find((x) => x.kind === 'vigil' && !x.dead), cam = a.gfx.camera, L = a.gfx; if (L.sun) L.sun.intensity = night ? 0.25 : 2.2; if (L.hemi) L.hemi.intensity = night ? 0.25 : 1.2; cam.position.set(V.pos.x + 22, 1.7, V.pos.z + 16); cam.lookAt(V.pos.x, V.pos.y - 8, V.pos.z); cam.updateMatrixWorld(); R.world.cull(cam.position, 0); a.gfx.renderer.render(a.gfx.scene, cam); }, night); await p.screenshot({ path: `${out}/al_vigil_${night ? 'night' : 'day'}.png` }); }
  await shot('vigil_close', 'vigil', 9, 30, false);

  // ================= Sower =================
  r = await p.evaluate(() => { const R = window.__app.raid, pl = R.player, W = R.world; window.__wipe(); const res = { seedWeed: typeof W.seedWeed }; let s = null, n = null;
    for (const a of W.nodes) { for (const l of a.links || []) { const b = typeof l === 'number' ? W.nodes[l] : l; if (!b) continue; const d = Math.hypot(b.x - a.x, b.z - a.z); if (d < 40) continue; const mx = a.x + (b.x - a.x) * 0.5, mz = a.z + (b.z - a.z) * 0.5; if (W.onRoad(mx, mz) && R.al.canBerm(mx, mz) && Math.hypot(mx - W.playerSpawn.x, mz - W.playerSpawn.z) > 60) { s = { x: a.x + (b.x - a.x) * 0.35, z: a.z + (b.z - a.z) * 0.35 }; n = b; break; } } if (s) break; } if (!s) return { err: 'no road' };
    pl.pos.set(s.x + 80, 0, s.z + 80); const S = R.al.add('sower', s.x, s.z); window.__S = S; S.yaw = Math.atan2(n.x - s.x, n.z - s.z); S.dest = { x: n.x, z: n.z }; S.sowT = 3; res.hp0 = S.hp; let k = window.__step(900, () => S.act !== 1); res.digIn = k; res.dig = S.act === 1; window.__step(2); res.weak = S.weak === true; S.hit(S.pos.clone(), 10, pl); res.dbl = res.hp0 - S.hp; res.called = R.x.attention > 0;
    k = window.__step(500, () => R.al.berms.length === 0); const B = R.al.berms[0]; res.berm = !!B; if (!B) return res; res.nav = W.navFree(B.x, B.z); res.blocked = W.blocked ? W.blocked(B.x, B.z, 0.4) : null; const q = { x: B.x, y: 0, z: B.z }; W.collide(q, 0.4, 0, 1.7); res.pushed = +Math.hypot(q.x - B.x, q.z - B.z).toFixed(2); window.__step(330); res.risen = +B.m.scale.y.toFixed(2); res.banks = S.banks; res.weeds = R.al.weeds.length;
    res.again = R.al.canBerm(B.x + 3, B.z); return res; });
  ok(!r.err && r.dig && r.weak && r.dbl === 20 && r.called && r.berm && r.nav === false && r.pushed > 0.3 && r.risen > 0.95 && r.banks === 1 && !r.again && (r.seedWeed === 'function' || r.weeds === 1), 'Sower: crawls a road, stops and digs (maw open: double damage, and it calls), raises a bank that blocks walking and path-finding, and seeds weed', r);
  await shot('sower_day', 'sower', 6, 1.7, false); await shot('sower_night', 'sower', 6, 1.7, true);
  if (out) { await p.evaluate(() => { const a = window.__app, R = a.raid, B = R.al.berms[0], cam = a.gfx.camera; if (!B) return; if (a.gfx.sun) a.gfx.sun.intensity = 2.2; if (a.gfx.hemi) a.gfx.hemi.intensity = 1.2; cam.position.set(B.x + Math.sin(B.yaw) * 11 + 3, 2.2, B.z + Math.cos(B.yaw) * 11); cam.lookAt(B.x, 0.8, B.z); cam.updateMatrixWorld(); R.world.cull(cam.position, 0); a.gfx.renderer.render(a.gfx.scene, cam); }); await p.screenshot({ path: `${out}/al_berm.png` }); }
  r = await p.evaluate(() => { const R = window.__app.raid, S = window.__S, pl = R.player; const n0 = R.world.loot.length; S.hit(S.pos.clone(), 500, pl); return { dead: S.dead, kills: R.kills, loot: R.world.loot.length - n0 }; });
  ok(r.dead && r.kills.sower === 1 && r.kills.machine === 6 && r.loot === 1, 'Sower: dies to gunfire and leaves a wreck; every machine counted', r);

  // ================= what a guest is fed (rows) =================
  r = await p.evaluate(() => { const R = window.__app.raid, A = R.al, pl = R.player; window.__wipe(); const s = window.__road(60); const made = ['mender', 'censer', 'vigil', 'sower', 'listener'].map((k, i) => A.add(k, s.x + i * 6, s.z)); window.__step(5); const rows = JSON.parse(JSON.stringify(A.rows().filter((q) => q[5] !== 32))); const res = { rows: rows.length, bytes: JSON.stringify(A.rows()).length };
    for (const m of made) { m.dead = true; R.gfx.scene.remove(m.group); m.silence(); } A.list = A.list.filter((q) => !made.includes(q)); A.net(rows); const pup = A.list.filter((q) => q.puppet); res.puppets = pup.map((q) => q.kind).join(); res.at = pup.every((q, i) => Math.hypot(q.pos.x - rows[i][2], q.pos.z - rows[i][3]) < 1);
    A.net([[rows[0][0], 0, rows[0][2] + 5, rows[0][3], 0, 2, 0, 0], ['x'], [1e9, 0, 0, 0, 0, 0, 0, 0], [rows[1][0], 1, 0, 0, 0, 32, 0, 0]]); window.__step(60); res.moved = +(pup[0].pos.x - rows[0][2]).toFixed(1); res.act = pup[0].act; res.died = pup[1].dead; res.count = A.list.length; pup[2].hit(pup[2].pos.clone(), 999, pl); res.puppetImmune = !pup[2].dead; return res; });
  ok(r.rows === 5 && r.puppets === 'mender,censer,vigil,sower,listener' && r.at && r.moved > 4 && r.act === 2 && r.died && r.puppetImmune && r.bytes < 1200, 'guest path: puppets are built from snapshot rows, follow them, die when told, ignore junk rows and local damage', r);
  ok(errs.length === 0, 'no page errors (solo)', errs.slice(0, 4));
  await p.close();

  // ================= two tabs: a real host and guest =================
  const ctx = await b.newContext({ viewport: { width: 852, height: 480 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, userAgent: devices['iPhone 15 Pro'].userAgent }); const e2 = [];
  const mk = async (n) => { const q = await ctx.newPage(); q.on('console', (m) => { if ((m.type() === 'error' || /net handler/.test(m.text())) && !/404/.test(m.text())) e2.push(n + ': ' + m.text().slice(0, 300)); }); q.on('pageerror', (e) => e2.push(n + ' PAGEERROR ' + (e.stack || e.message).slice(0, 600))); await q.goto(`http://localhost:${PORT}/index.html?p=al${n}`); await q.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 }); await q.evaluate(() => { window.__app.save.reset(); window.__app.gfx.setQuality(0); }); return q; };
  const A = await mk('a'), B = await mk('b'); const Wt = (q, f, a, t = 120000) => q.waitForFunction(f, a, { timeout: t, polling: 100 });
  await A.evaluate(() => { const a = window.__app, S = a.save.data; S.started = true; S.stash = { a556: 200 }; S.equip.w1 = 'w_carbine'; S.plan = [{ id: 'a556', n: 60 }]; a.deploy(window.__dbg.MISSIONS[1]); });
  await Wt(A, () => window.__app.mode === 'raid', null, 300000); await Wt(B, () => document.getElementById('coop').classList.contains('go')); await B.tap('#coop'); await Wt(B, () => window.__app.mode === 'raid', null, 300000);
  await Wt(B, () => window.__app.raid.coop && window.__app.raid.coop.ready && window.__app.raid.coop.partner);
  await A.evaluate(() => { const R = window.__app.raid, pl = R.player, W = R.world; pl.maxHp = pl.hp = 900; for (const T of R.tripods) { T.update = () => {}; T.pos.x = pl.pos.x - 400; } for (const v of R.rivals) v.update = () => {}; for (const x of R.al.list) x.die(); let s = W.randomSpot(Math.random, (q) => q.road && Math.hypot(q.x - pl.pos.x, q.z - pl.pos.z) > 70) || W.randomSpot(Math.random); window.__s = s; ['mender', 'censer', 'vigil', 'sower', 'listener'].forEach((k, i) => { const a = R.al.add(k, s.x + i * 7, s.z + 4); a.think = () => {}; }); });
  await Wt(B, () => window.__app.raid.al.list.filter((a) => a.puppet && !a.dead).length >= 5, null, 60000).catch(() => {});
  r = await B.evaluate(() => { const A = window.__app.raid.al; return { kinds: A.list.filter((a) => !a.dead).map((a) => a.kind).sort().join(), puppets: A.list.every((a) => a.puppet), inScene: A.list.filter((a) => !a.dead).every((a) => !!a.group.parent) }; });
  ok(r.kinds === 'censer,listener,mender,sower,vigil' && r.puppets && r.inScene, 'co-op: the guest sees one puppet for each of the host\'s machines', r);
  // a canister, the smoke, a bank
  await A.evaluate(() => { const R = window.__app.raid, s = window.__s; R.al.lob(s.x, s.z, s.x + 20, s.z + 10); R.al.berm(s.x - 20, s.z - 10, 0.5); });
  await Wt(B, () => window.__app.raid.x.clouds.some((c) => c.pall) && window.__app.raid.al.berms.length === 1, null, 240000).catch(() => {});
  r = await B.evaluate(() => { const R = window.__app.raid; const c = R.x.clouds.find((q) => q.pall), b = R.al.berms[0]; return { pall: c ? [Math.round(c.x), Math.round(c.z)] : null, berm: b ? [Math.round(b.x), Math.round(b.z), R.world.navFree(b.x, b.z)] : null }; }); const hs = await A.evaluate(() => [Math.round(window.__s.x + 20), Math.round(window.__s.z + 10), Math.round(window.__s.x - 20), Math.round(window.__s.z - 10)]);
  ok(r.pall && Math.abs(r.pall[0] - hs[0]) <= 1 && Math.abs(r.pall[1] - hs[1]) <= 1 && r.berm && Math.abs(r.berm[0] - hs[2]) <= 1 && Math.abs(r.berm[1] - hs[3]) <= 1 && r.berm[2] === false, 'co-op: the guest gets the canister\'s black smoke and the bank (solid for it too) where the host put them', { r, hs });
  // the guest shoots the Listener: the host kills it and everyone is told
  await B.evaluate(() => { const R = window.__app.raid, L = R.al.list.filter((a) => a.kind === 'listener').pop(); for (let i = 0; i < 4; i++) R.coop.reportHit('alien', L, 30, L.pos, false, R.player.weapons[0].def); });
  await Wt(B, () => window.__app.raid.al.list.filter((a) => a.kind === 'listener').pop().dead, null, 60000).catch(() => {});
  r = { host: await A.evaluate(() => { const R = window.__app.raid; return { dead: R.al.list.filter((a) => a.kind === 'listener').pop().dead, kills: R.kills.listener }; }), guest: await B.evaluate(() => { const R = window.__app.raid; return { dead: R.al.list.filter((a) => a.kind === 'listener').pop().dead, kills: R.kills.listener }; }) };
  ok(r.host.dead && r.host.kills >= 1 && r.guest.dead, 'co-op: a guest\'s bullets kill a machine on the host, and the guest sees it die', r);
  // a Mender takes the guest: the guest is leashed and warned, cuts loose with the knife, and the host lets go
  await A.evaluate(() => { const R = window.__app.raid, M = R.al.list.find((a) => a.kind === 'mender'), rp = R.coop.list[0]; delete M.think; M.pos.set(rp.pos.x + 1.2, 0, rp.pos.z); M.target = rp; M.act = 3; M.holdT = 25; M.hp0 = 0; M.aux = R.al.pid(rp); M.walkTo = () => false; M.reT = 99; M.dragTo = { x: M.pos.x, z: M.pos.z }; const rel = M.release.bind(M); M.release = (c) => { window.__rel = (window.__rel || []).concat([[c, +M.holdT.toFixed(1), +Math.hypot(rp.pos.x - M.pos.x, rp.pos.z - M.pos.z).toFixed(1), !!rp.dead, !!rp.safe, !!rp.caged, !!rp.grabbed, !!rp.net, M.stunT]]); rel(c); }; });
  await Wt(B, () => !!window.__app.raid.al.grip, null, 30000).catch(() => {});
  r = await B.evaluate(() => { const R = window.__app.raid; return { grip: !!R.al.grip, warn: document.getElementById('warn').textContent, knife: R.player.knife.hp }; }); const k0 = r.knife; ok(r.grip && /MENDER/.test(r.warn), 'co-op: a Mender that seizes the guest leashes and warns the guest', r);
  await B.evaluate(() => { window.__app.input.pressed.interact = true; }); await Wt(A, () => window.__app.raid.al.list.find((a) => a.kind === 'mender').act !== 3, null, 30000).catch(() => {});
  r = { host: await A.evaluate(() => { const M = window.__app.raid.al.list.find((a) => a.kind === 'mender'); return { act: M.act, stun: M.stunT > 0, rel: window.__rel, hp: M.hp }; }), guest: await B.evaluate(() => ({ grip: !!window.__app.raid.al.grip, knife: window.__app.raid.player.knife.hp })) };
  ok(r.host.act !== 3 && r.host.stun && r.guest.knife === k0 - 1, 'co-op: the guest\'s knife cuts it loose on the host', r);
  ok(e2.length === 0, 'no page errors (co-op)', e2.slice(0, 4));
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
