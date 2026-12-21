// People on the stairs: rivals climb to the upper floor of a house after someone they saw or heard there, come back
// down, cannot see or shoot through the floor, do not all pile onto one flight, and guests see them at the right height.
// node stairs.js (serve game/public on PORT)
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8099; let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra).slice(0, 420) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 852, height: 480 } }); const errs = []; p.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 400)));
  await p.goto(`http://localhost:${PORT}/index.html?p=stairs${Date.now() % 100000}`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 });
  await p.evaluate(() => { const a = window.__app; a.save.reset(); const S = a.save.data; S.started = true; S.equip.w1 = 'w_pistol'; S.stash.a9 = 30; S.plan = [{ id: 'a9', n: 24 }]; a.deploy(window.__dbg.MISSIONS[1]); });
  await p.waitForFunction(() => window.__app.mode === 'raid', null, { timeout: 300000 }); await p.waitForTimeout(800);
  // ---- helpers, kept on window so each scenario is its own evaluate
  const n = await p.evaluate(() => {
    const a = window.__app, r = a.raid, pl = r.player, W = r.world, inp = a.input; a.mode = 'probe';
    for (const t of r.tripods) t.dispose(); r.tripods.length = 0; for (const d of r.drones) d.update = () => {};
    const Rival = r.rivals[0].constructor; for (const v of r.rivals) { v.update = () => {}; v.pos.set(9000, 0, 9000); }
    let sid = 900; const T = window.T = { made: [] }, tl0 = r.timeLeft;
    T.squad = () => ({ id: sid++, faction: 'magpie', members: [] });
    T.mk = (sq, x, z, yaw = 0) => { const v = new Rival(r, 'magpie', x, z, sq, sq.members.length, 'pistol'); v.h.yaw = yaw; v.t = 999; v.goal = null; v.judged = true; v.truce = false; sq.members.push(v); r.rivals.push(v); T.made.push(v); return v; };
    T.reset = () => { for (const v of T.made) { v.update = () => {}; v.dead = true; v.sB = null; v.goal = null; v.pos.set(9000, 0, 9000); } T.made.length = 0; pl.hp = pl.maxHp; pl.bleed = 0; inp.toggles.crouch = false; inp.held.interact = false; };
    T.step = (secs, f) => { for (let i = 0; i < secs * 30; i++) { pl.hp = pl.maxHp; pl.bleed = 0; r.timeLeft = tl0; if (r.tripods.length) { for (const t of r.tripods) t.dispose(); r.tripods.length = 0; } /* a long test: hold the clock, and no machine may walk in on it */ r.update(1 / 30); inp.endFrame(); if (f && f(i / 30) === true) return i / 30; } return -1; };
    T.toW = (B, lx, lz) => [B.x + (lx * B.c + lz * B.s) * B.sc, B.z + (-lx * B.s + lz * B.c) * B.sc];
    T.toL = (B, x, z) => { const dx = x - B.x, dz = z - B.z; return [(dx * B.c - dz * B.s) / B.sc, (dx * B.s + dz * B.c) / B.sc]; };
    T.place = (B, lx, lz, y, yaw = 0) => { const q = T.toW(B, lx, lz); pl.pos.set(q[0], y, q[1]); pl.h.yaw = yaw; pl.camYaw = yaw; inp.move.x = inp.move.y = 0; };
    T.hunt = (v) => { v.hostile = true; v.enemy = pl; v.state = 'combat'; v.lastSeen.copy(pl.pos); v.seenT = 0; v.react = 0; v.percT = 0; };
    // a watcher for one rival: everything that must never happen while it is about a storey building
    T.watch = (v, B) => { const S = W.stairsOf(B), R = B.nav.ramp, w = { v, bad: [], last: v.pos.clone(), maxY: 0, top: false, mid: 0 }; const q = { x: 0, y: 0, z: 0 };
      w.tick = () => { const y = v.pos.y, l = T.toL(B, v.pos.x, v.pos.z), inRamp = l[0] > R[0] - 0.1 && l[0] < R[1] + 0.1 && l[1] > R[2] - 0.1 && l[1] < R[3] + 0.1; w.maxY = Math.max(w.maxY, y);
        if (y > 0.07 && y < S.y - 0.02) { w.mid++; if (!inRamp && w.bad.length < 6) w.bad.push(['between floors off the ramp', +y.toFixed(2), l.map((k) => +k.toFixed(2))]); }
        if (y > S.y + 0.02 && w.bad.length < 6) w.bad.push(['above the floor', +y.toFixed(2)]);
        if (y >= S.y - 0.02 && Math.abs(W.floorAt(v.pos.x, v.pos.z, y) - y) > 0.03 && w.bad.length < 6) w.bad.push(['nothing under its feet', +y.toFixed(2), l.map((k) => +k.toFixed(2))]);
        q.x = v.pos.x; q.y = y; q.z = v.pos.z; if (W.collide(q, 0.2, y, 1.7, true) && w.bad.length < 6) w.bad.push(['inside a collider', +y.toFixed(2), l.map((k) => +k.toFixed(2))]);
        const dd = Math.hypot(v.pos.x - w.last.x, v.pos.z - w.last.z); if (dd > 0.45 && w.bad.length < 6) w.bad.push(['jumped', +dd.toFixed(2), v.state, +y.toFixed(2), l.map((k) => +k.toFixed(2)), T.toL(B, w.last.x, w.last.z).map((k) => +k.toFixed(2)), !!v.sB]); if (Math.abs(y - w.last.y) > 0.45 && w.bad.length < 6) w.bad.push(['dropped', +y.toFixed(2), +w.last.y.toFixed(2)]); w.last.copy(v.pos);
        if (y > S.y - 0.02) w.top = true; };
      return w; };
    // houses with an upper floor whose front approach is open ground
    T.Bs = W.storeys.filter((B) => !B.razed && B.nav).map((B) => ({ B, out: W.nearestFree(...T.toW(B, 0, 9)) })).filter((o) => o.out && Math.hypot(o.out[0] - T.toW(o.B, 0, 9)[0], o.out[1] - T.toW(o.B, 0, 9)[1]) < 2.5 && W.findPath(o.out[0], o.out[1], ...W.stairsOf(o.B).foot));
    const yaws = {}; T.pick = []; for (const o of T.Bs) { const k = o.B.p.yaw.toFixed(2); if (!yaws[k]) { yaws[k] = 1; T.pick.push(o); } }
    return { storeys: W.storeys.length, usable: T.Bs.length, yaws: Object.keys(yaws), top: T.Bs.length ? W.stairsOf(T.Bs[0].B).y : 0 };
  });
  ok(n.storeys > 0 && n.usable > 0, 'the level has houses with an upper floor', n);
  if (!n.usable) { console.log('FAILED'); await b.close(); process.exit(1); }

  // (a) + (b): up after an enemy they know is upstairs, and down again when they are back outside. Every such house on the map (all four orientations).
  for (let k = 0; k < n.usable; k++) {
    const r = await p.evaluate((k) => {
      const a = window.__app, R = a.raid, pl = R.player, W = R.world, T = window.T, { B, out } = T.Bs[k], S = W.stairsOf(B), o = { yaw: '#' + B.i + ' ' + B.p.yaw.toFixed(2) }; T.reset();
      T.place(B, -3, 1.2, S.y); T.step(0.3); o.playerY = +pl.pos.y.toFixed(2);
      const v = T.mk(T.squad(), out[0], out[1]); T.hunt(v); const w = T.watch(v, B); let seen = false, shotUp = 0; const fire = v._shoot.bind(v); v._shoot = (e, d) => { if (v.pos.y > S.y - 0.3) shotUp++; fire(e, d); };
      o.upT = T.step(60, () => { w.tick(); if (v.vis && v.pos.y > S.y - 0.05) seen = true; return v.pos.y > S.y - 0.02 && Math.hypot(v.pos.x - pl.pos.x, v.pos.z - pl.pos.z) < 7; });
      T.step(4, () => { w.tick(); if (v.vis && v.pos.y > S.y - 0.05) seen = true; });
      o.up = { y: +v.pos.y.toFixed(2), d: +Math.hypot(v.pos.x - pl.pos.x, v.pos.z - pl.pos.z).toFixed(1), sB: v.sB === B, state: v.state, seen, shotUp, mid: w.mid, bad: w.bad };
      // the enemy is now out in the street and out of sight: after them, by the stairs
      pl.pos.set(out[0], 0, out[1]); v.canSee = () => false; v.vis = false; v.lastSeen.copy(pl.pos); v.seenT = 2; v.strafeT = 0; v.goal = null; const w2 = T.watch(v, B); w2.last.copy(v.pos);
      o.downT = T.step(45, () => { w2.tick(); return v.pos.y === 0 && !v.sB && Math.hypot(v.pos.x - out[0], v.pos.z - out[1]) < 6; });
      o.down = { y: +v.pos.y.toFixed(2), sB: !!v.sB, d: +Math.hypot(v.pos.x - out[0], v.pos.z - out[1]).toFixed(1), state: v.state, mid: w2.mid, bad: w2.bad }; return o;
    }, k);
    ok(Math.abs(r.playerY - n.top) < 0.05, `yaw ${r.yaw}: the player stands on the upper floor`, r.playerY);
    ok(r.upT >= 0 && r.upT < 60 && r.up.d < 8 && Math.abs(r.up.y - n.top) < 0.05 && r.up.sB, `yaw ${r.yaw}: a rival outside goes up the stairs after an enemy upstairs (${r.upT.toFixed(1)} s)`, r.up);
    ok(r.up.mid > 10 && !r.up.bad.length, `yaw ${r.yaw}: on the way up it is only between floors on the ramp, never in a wall, never teleports`, r.up.bad);
    ok(r.up.seen && r.up.shotUp > 0, `yaw ${r.yaw}: on the same floor it sees the enemy and opens fire`, { seen: r.up.seen, shots: r.up.shotUp });
    ok(r.downT >= 0 && r.down.y === 0 && !r.down.sB, `yaw ${r.yaw}: with the enemy back outside it comes down the stairs and out (${r.downT.toFixed(1)} s)`, r.down);
    ok(r.down.mid > 10 && !r.down.bad.length, `yaw ${r.yaw}: on the way down it walks the ramp (no drop through the floor)`, r.down.bad);
  }

  // (b2) plain goals: upstairs with somewhere to be on the ground; and fleeing
  const g = await p.evaluate(() => {
    const a = window.__app, R = a.raid, pl = R.player, W = R.world, T = window.T, { B, out } = T.pick[0], S = W.stairsOf(B), o = {}; T.reset(); pl.pos.set(out[0] + 300, 0, out[1]);
    const v = T.mk(T.squad(), S.rooms[3][0], S.rooms[3][1]); v.pos.y = S.y; v.sB = B; v.canSee = () => false; v.state = 'roam'; v.t = 999; v.setGoal(out[0], out[1], false); const w = T.watch(v, B);
    o.t = T.step(50, () => { w.tick(); return v.pos.y === 0 && !v.sB && !v.goal; }); o.roam = { y: v.pos.y, d: +Math.hypot(v.pos.x - out[0], v.pos.z - out[1]).toFixed(1), bad: w.bad, mid: w.mid };
    const u = T.mk(T.squad(), S.rooms[0][0], S.rooms[0][1]); u.pos.y = S.y; u.sB = B; u.canSee = () => false; u.flee({ x: B.x, z: B.z }); const w2 = T.watch(u, B);
    o.ft = T.step(30, () => { w2.tick(); return u.pos.y === 0 && !u.sB; }); o.flee = { y: u.pos.y, bad: w2.bad, mid: w2.mid, state: u.state };
    // standing upstairs with nothing to do: stays put, does not fall
    const s = T.mk(T.squad(), S.rooms[4][0], S.rooms[4][1]); s.pos.y = S.y; s.sB = B; s.canSee = () => false; T.step(3); o.idle = { y: +s.pos.y.toFixed(2), state: s.state, sB: s.sB === B }; return o;
  });
  ok(g.t >= 0 && g.roam.y === 0 && g.roam.d < 3 && !g.roam.bad.length && g.roam.mid > 10, `a rival in the far room upstairs with a goal outside walks down and out to it (${g.t.toFixed(1)} s)`, g.roam);
  ok(g.ft >= 0 && g.flee.y === 0 && !g.flee.bad.length && g.flee.mid > 5, `a rival upstairs that runs away uses the stairs (${g.ft.toFixed(1)} s)`, g.flee);
  ok(Math.abs(g.idle.y - n.top) < 0.02 && g.idle.sB, 'a rival with nothing to do upstairs stays on the floor', g.idle);

  // (b3) seen at an upstairs window from the street: one goes in after them, the other keeps the window busy and waits; if the climber dies the other takes the stairs
  const wn = await p.evaluate(() => {
    const a = window.__app, R = a.raid, pl = R.player, W = R.world, T = window.T, { B, out } = T.pick[0], S = W.stairsOf(B), o = {}; T.reset();
    T.place(B, -3, 1.2, S.y); T.step(0.3); const sq = T.squad(), v = T.mk(sq, out[0], out[1]), u = T.mk(sq, out[0] + 1.5, out[1] + 1.5); for (const m of [v, u]) { T.hunt(m); m.canSee = () => true; } const w = T.watch(v, B), w2 = T.watch(u, B);
    const upOf = (m) => m.pos.y > S.y - 0.05; o.t = T.step(60, () => { w.tick(); w2.tick(); return upOf(v) || upOf(u); }); const c = upOf(v) ? v : u, h = c === v ? u : v;
    o.push = { up: upOf(c), holderY: +h.pos.y.toFixed(2), holderState: h.state, bad: w.bad.concat(w2.bad) };
    // the one below loses sight of them altogether: stays in the fight while the other is up there
    h.canSee = () => false; h.vis = false; h.lastSeen.copy(pl.pos); T.step(26, () => { h.lastSeen.y = pl.pos.y; }); o.hold = { state: h.state, y: +h.pos.y.toFixed(2), seenT: +h.seenT.toFixed(0), enemy: h.enemy === pl };
    // the climber is killed: the stairs are free, and the other goes up
    c.dead = true; c.update = () => {}; const w3 = T.watch(h, B); o.t2 = T.step(60, () => { w3.tick(); return upOf(h); }); o.over = { up: upOf(h), state: h.state, bad: w3.bad }; return o; });
  ok(wn.t >= 0 && wn.push.up && wn.push.holderY === 0 && !wn.push.bad.length, `seen at an upstairs window from the street, one of two goes in and up after them and the other stays below (${wn.t.toFixed(1)} s)`, wn.push);
  ok(wn.hold.state === 'combat' && wn.hold.enemy && wn.hold.y === 0, 'the one holding the ground floor does not give up while its mate is upstairs', wn.hold);
  ok(wn.t2 >= 0 && wn.over.up && !wn.over.bad.length, `when the climber is killed the other takes the stairs (${wn.t2.toFixed(1)} s)`, wn.over);
  // (b4) a noisemaker going off upstairs is looked for upstairs
  const lu = await p.evaluate(() => {
    const a = window.__app, R = a.raid, pl = R.player, W = R.world, T = window.T, { B, out } = T.pick[0], S = W.stairsOf(B), o = {}; T.reset(); pl.pos.set(out[0] + 300, 0, out[1]);
    const v = T.mk(T.squad(), out[0], out[1]); v.state = 'roam'; v.t = 999; v.canSee = () => false; const q = S.rooms[3], w = T.watch(v, B);
    v._hear('lure', q[0], q[1], Math.hypot(q[0] - v.pos.x, q[1] - v.pos.z), 400, false, null, { B, y: S.y, ind: true });
    o.t = T.step(70, () => { w.tick(); return v.pos.y > S.y - 0.05 && Math.hypot(v.pos.x - q[0], v.pos.z - q[1]) < 3; }); o.r = { y: +v.pos.y.toFixed(2), d: +Math.hypot(v.pos.x - q[0], v.pos.z - q[1]).toFixed(1), state: v.state, bad: w.bad }; return o; });
  ok(lu.t >= 0 && lu.r.d < 3 && !lu.r.bad.length, `a noisemaker upstairs draws a rival up the stairs to it (${lu.t.toFixed(1)} s)`, lu.r);

  // (c) eyes and bullets do not go through the floor; they do go up the stairwell and through the windows
  const c = await p.evaluate(() => {
    const a = window.__app, R = a.raid, pl = R.player, W = R.world, T = window.T, { B } = T.pick[0], S = W.stairsOf(B), o = {}; T.reset();
    const at = (v, lx, lz, y, face) => { const q = T.toW(B, lx, lz); v.pos.set(q[0], y, q[1]); v.sB = y > 0.01 ? B : null; v.h.yaw = Math.atan2(face.x - q[0], face.z - q[1]); v.h.crouch = false; v.crouch = false; };
    const shots = (v, nShots) => { let hits = 0; const td = pl.takeDamage; pl.takeDamage = function (d, info) { if (info && info.from === v) hits++; }; for (let i = 0; i < nShots; i++) { v.mag = 9; v._shoot(pl, Math.hypot(pl.pos.x - v.pos.x, pl.pos.z - v.pos.z)); } pl.takeDamage = td; return hits; };
    const v = T.mk(T.squad(), 0, 0); v.update = () => {}; v.skill = 1; v.hostile = true; v.enemy = pl;
    // player upstairs in the middle of the west room; rival on the ground floor right under, and under the other room
    T.place(B, -2.5, 0.5, S.y); T.step(0.2); o.py = +pl.pos.y.toFixed(2);
    at(v, -2.5, 2.2, 0, pl.pos); o.under = { see: v.canSee(pl, 46), hits: shots(v, 20) };
    at(v, 2.8, 0.5, 0, pl.pos); o.under2 = { see: v.canSee(pl, 46), hits: shots(v, 20) };
    // same floor, same room
    at(v, -2.5, -2.6, S.y, pl.pos); o.same = { see: v.canSee(pl, 46), hits: shots(v, 20) };
    // other room upstairs, through the partition: no; through its doorway: yes
    at(v, 3, -2, S.y, pl.pos); o.wall = { see: v.canSee(pl, 46), hits: shots(v, 20) };
    T.place(B, -1.5, 1.5, S.y); T.step(0.2); at(v, 3.4, 1.5, S.y, pl.pos); o.door = { see: v.canSee(pl, 46), hits: shots(v, 20) };
    // up the stairwell: from the flight to someone on the landing
    T.place(B, 0.5, -3.3, S.y); T.step(0.2); const q = T.toW(B, 0.5, -0.4); at(v, 0.5, -0.4, W.floorAt(q[0], q[1], 1), pl.pos); o.well = { y: +v.pos.y.toFixed(2), see: v.canSee(pl, 46), hits: shots(v, 20) };
    // a window: someone standing at the west window upstairs, a rival out in the open below. Take a house where the ground outside is clear.
    o.win = null;
    for (const { B: B2 } of T.Bs) { const S2 = W.stairsOf(B2), g0 = T.toW(B2, -14, -2.3), g1 = T.toW(B2, -5.4, -2.3); if (!W.navFree(g0[0], g0[1]) || !W.los(g0[0], 1.6, g0[1], g1[0], 4.25, g1[1])) continue;
      const pp = T.toW(B2, -4.2, -2.3); pl.pos.set(pp[0], S2.y, pp[1]); T.step(0.2); v.pos.set(g0[0], 0, g0[1]); v.sB = null; v.h.yaw = Math.atan2(pp[0] - g0[0], pp[1] - g0[1]);
      const see = v.canSee(pl, 46), hits = shots(v, 30);
      // and the other way: the player's line to the rival's chest, and a shot along it
      const TH = window.__dbg.THREE, org = new TH.Vector3(pl.pos.x, pl.pos.y + 1.5, pl.pos.z), dir = new TH.Vector3(v.pos.x - org.x, 1.1 - org.y, v.pos.z - org.z).normalize(), hp0 = v.hp;
      R.fireShot(pl, org, dir, v.wdef, 0.3, null, false); o.win = { see, hits, back: W.los(org.x, org.y, org.z, v.pos.x, 1.1, v.pos.z), hurt: v.hp < hp0 || v.dead };
      // and not through the wall beside the window
      const pw = T.toW(B2, -4.2, 0); pl.pos.set(pw[0], S2.y, pw[1]); T.step(0.2); const g2 = T.toW(B2, -14, 0); v.dead = false; v.pos.set(g2[0], 0, g2[1]); v.h.yaw = Math.atan2(pw[0] - g2[0], pw[1] - g2[1]); o.pier = { see: v.canSee(pl, 46), hits: shots(v, 20) }; break; }
    return o;
  });
  ok(Math.abs(c.py - n.top) < 0.05 && !c.under.see && c.under.hits === 0 && !c.under2.see && c.under2.hits === 0, 'a rival on the ground floor cannot see or hit someone standing upstairs', { under: c.under, under2: c.under2 });
  ok(c.same.see && c.same.hits > 5, 'on the same floor, in the same room, it sees them and its shots land', c.same);
  ok(!c.wall.see && c.wall.hits === 0 && c.door.see && c.door.hits > 3, 'upstairs: not through the partition, but through its doorway', { wall: c.wall, door: c.door });
  ok(c.well.y > 0.5 && c.well.y < 1.6 && c.well.see && c.well.hits > 3, 'from the flight of stairs it sees and hits someone on the landing', c.well);
  ok(c.win && c.win.see && c.win.hits > 0 && c.win.back && c.win.hurt, 'through an upstairs window: the rival in the street sees and hits the player, and the player hits back', c.win);
  ok(c.pier && !c.pier.see && c.pier.hits === 0, 'but not through the wall between the windows', c.pier);

  // (d) a crew does not all pile onto the stairs
  const d = await p.evaluate(() => {
    const a = window.__app, R = a.raid, W = R.world, T = window.T, { B, out } = T.pick[0], S = W.stairsOf(B), o = {}; T.reset(); T.place(B, 3, -2, S.y); T.step(0.2);
    const run = (nMen) => { const sq = T.squad(), vs = []; for (let i = 0; i < nMen; i++) { const f = W.nearestFree(out[0] + (i - 1) * 1.5, out[1] + (i % 2)) || out; const v = T.mk(sq, f[0], f[1]); T.hunt(v); vs.push(v); } const ws = vs.map((v) => T.watch(v, B));
      let maxUp = 0, maxWant = 0, foundT = -1, held = 0; const who = new Set(); T.step(40, (t) => { let up = 0, want = 0; vs.forEach((v, i) => { ws[i].tick(); if (v.sB === B && v.pos.y > 0.3) { up++; who.add(i); } if (v.sB === B || (v.goal && v.goal.B === B)) want++; }); maxUp = Math.max(maxUp, up); maxWant = Math.max(maxWant, want);
        if (foundT < 0 && vs.some((v) => v.vis && v.pos.y > S.y - 0.05)) { foundT = t; held = vs.filter((v) => v.pos.y === 0 && Math.hypot(v.pos.x - S.foot[0], v.pos.z - S.foot[1]) < 10).length; } });
      const res = { maxUp, maxWant, foundT: +foundT.toFixed(1), held, climbed: who.size, top: ws.filter((w) => w.top).length, bad: ws.flatMap((w) => w.bad).slice(0, 4), ground: vs.filter((v) => v.pos.y === 0).length, nearFoot: vs.filter((v) => v.pos.y === 0 && Math.hypot(v.pos.x - S.foot[0], v.pos.z - S.foot[1]) < 9).length, states: vs.map((v) => v.state) }; T.reset(); return res; };
    o.three = run(3); T.place(B, 3, -2, S.y); T.step(0.2); o.five = run(5); return o;
  });
  ok(d.three.top >= 1 && d.three.maxUp === 1 && d.three.maxWant === 1 && !d.three.bad.length, 'three after one enemy upstairs: one climbs at a time', d.three);
  ok(d.three.foundT >= 0 && d.three.foundT < 20 && d.three.held >= 2, 'the climber finds the enemy in the far room while the other two hold the ground floor by the stairs', d.three);
  ok(d.five.top >= 1 && d.five.maxUp <= 2 && d.five.maxWant <= 2 && d.five.maxUp >= 1 && !d.five.bad.length, 'five: no more than two on the stairs or the upper floor at once', d.five);

  // (f) ears: footsteps overhead send one of them up to look, the caller's friend stays down
  const f = await p.evaluate(() => {
    const a = window.__app, R = a.raid, pl = R.player, W = R.world, T = window.T, { B, out } = T.pick[0], S = W.stairsOf(B), o = {}; T.reset(); T.place(B, -3, 1.2, S.y); T.step(0.2);
    const sq = T.squad(), v = T.mk(sq, out[0], out[1]), m = T.mk(sq, ...(W.nearestFree(out[0] + 2, out[1] + 1) || out)); for (const q of [v, m]) { q.canSee = () => false; q.state = 'roam'; q.t = 999; q.hostile = true; }
    const w = T.watch(v, B), wm = T.watch(m, B); let tag = false, invB = false;
    T.step(6, (t) => { if (t < 4 && Math.round(t * 30) % 12 === 0) R.noise(pl.pos, 26, 0.25, pl); w.tick(); wm.tick(); if (v.lkp && v.lkp.B === B) tag = true; if (v.state === 'investigate' && v.inv && v.inv.B === B) invB = true; });
    o.heard = { tag, invB, state: v.state, goalUp: !!(v.goal && v.goal.B === B) || v.sB === B, mate: m.state };
    let both = 0; o.t = T.step(45, () => { w.tick(); wm.tick(); if (v.pos.y > 0.3 && m.pos.y > 0.3) both++; return w.top || wm.top; }); o.res = { top: w.top || wm.top, both, bad: w.bad.concat(wm.bad), vy: +v.pos.y.toFixed(2), my: +m.pos.y.toFixed(2) };
    // a sound made on the ground carries no such tag
    T.reset(); const u = T.mk(T.squad(), out[0], out[1]); u.canSee = () => false; u.state = 'roam'; u.t = 999; pl.pos.set(out[0] + 5, 0, out[1]); T.step(2, (t) => { if (Math.round(t * 30) % 12 === 0) R.noise(pl.pos, 26, 0.25, pl); });
    o.ground = { state: u.state, B: !!(u.lkp && u.lkp.B), goalB: !!(u.goal && u.goal.B) }; return o;
  });
  ok(f.heard.tag && f.heard.goalUp, 'footsteps upstairs: they know it came from the upper floor and one heads for the stairs', f.heard);
  ok(f.res.top && f.res.both === 0 && !f.res.bad.length, `one of the pair goes up to look (${f.t.toFixed(1)} s), not both`, f.res);
  ok(!f.ground.B && !f.ground.goalB && f.ground.state !== 'roam', 'the same footsteps in the street are looked for in the street', f.ground);

  // (g) searching a house: now and then somebody tries the rooms upstairs, and comes back down when the search is over
  const s = await p.evaluate(() => {
    const a = window.__app, R = a.raid, pl = R.player, W = R.world, T = window.T, { B, out } = T.pick[0], o = {}; T.reset(); pl.pos.set(out[0] + 300, 0, out[1]);
    const v = T.mk(T.squad(), out[0], out[1]); v.canSee = () => false; const c = T.toW(B, -2, 1); v._search(c[0], c[1], 90, 8); const w = T.watch(v, B); let upT = -1;
    T.step(90, (t) => { w.tick(); if (w.top && upT < 0) upT = t; }); o.search = { upT, bad: w.bad, state: v.state };
    o.t = T.step(60, () => { w.tick(); return v.pos.y === 0 && !v.sB; }); o.after = { y: v.pos.y, state: v.state, bad: w.bad }; return o;
  });
  ok(s.search.upT >= 0 && !s.search.bad.length, `searching round a house, a rival tries the upper floor (${s.search.upT.toFixed(1)} s)`, s.search);
  ok(s.t >= 0 && s.after.y === 0 && !s.after.bad.length, 'and comes back down when the search is over', s.after);

  // (e) co-op: the row a host sends carries the height of a rival upstairs, a guest's puppet takes it, the ground row is the short one
  const e = await p.evaluate(() => {
    const a = window.__app, R = a.raid, W = R.world, T = window.T, { B, out } = T.pick[0], S = W.stairsOf(B), o = {}; T.reset();
    const sq = T.squad(), up = T.mk(sq, S.rooms[1][0], S.rooms[1][1]), dn = T.mk(sq, out[0], out[1]); up.pos.y = S.y; up.sB = B; up.update = () => {}; dn.update = () => {};
    o.up = up.netRow(3); o.dn = dn.netRow(4); dn.grabbed = { id: 1 }; dn.pos.y = 9.04; o.held = dn.netRow(4); dn.grabbed = null; dn.pos.y = 0; dn.dead = true; o.dead = dn.netRow(4); dn.dead = false;
    // the guest's side: a puppet fed these rows
    const pu = T.mk(T.squad(), S.rooms[1][0] + 1, S.rooms[1][1]); delete pu.update; pu.puppet = true; pu.netS = o.up; T.step(1.5); o.puY = +pu.pos.y.toFixed(2); o.puX = +Math.hypot(pu.pos.x - up.pos.x, pu.pos.z - up.pos.z).toFixed(2);
    pu.netS = [3, o.up[1], o.up[2], 0, 0, 0]; T.step(1.5); o.puY0 = +pu.pos.y.toFixed(2); pu.netS = [3, o.up[1], o.up[2], 0, 16, 0, 12.5]; T.step(1.5); o.puY2 = +pu.pos.y.toFixed(2);
    // the snapshot itself, when there is a host to ask
    o.snap = R.coop && R.coop.isHost ? 'host' : 'solo'; return o;
  });
  ok(e.up.length === 7 && Math.abs(e.up[6] - n.top) < 0.01 && e.up[0] === 3 && e.dn.length === 6, 'snapshot row: y is appended for a rival upstairs and left off on the ground', { up: e.up, dn: e.dn });
  ok(e.held.length === 7 && e.held[4] === 16 && e.held[6] === 9 && e.dead.length === 6 && e.dead[4] === 4, 'the carried and dead rows are as they were', { held: e.held, dead: e.dead });
  ok(Math.abs(e.puY - n.top) < 0.05 && e.puX < 0.2 && e.puY0 < 0.05 && Math.abs(e.puY2 - 12.5) < 0.1, 'a guest\'s puppet stands at that height, and at 0 for a row without it', { up: e.puY, d: e.puX, ground: e.puY0, held: e.puY2 });

  // (h) the knife works upstairs and not through the floor
  const kf = await p.evaluate(() => {
    const a = window.__app, R = a.raid, pl = R.player, W = R.world, inp = a.input, T = window.T, { B } = T.pick[0], S = W.stairsOf(B), o = {}; T.reset();
    const q = T.toW(B, -2.5, 1.5), yawOf = (x0, z0, x1, z1) => Math.atan2(x1 - x0, z1 - z0), behind = T.toW(B, -2.5, 0.3), yaw = yawOf(behind[0], behind[1], q[0], q[1]);
    const v = T.mk(T.squad(), q[0], q[1], yaw); v.pos.y = S.y; v.sB = B; v.percT = 999; const prompt = () => (R.inter ? R.inter.label : '');
    pl.pos.set(behind[0], S.y, behind[1]); pl.h.yaw = yaw; pl.camYaw = yaw; inp.toggles.crouch = true; T.step(0.4); o.same = prompt();
    pl.pos.set(behind[0], 0, behind[1]); T.step(0.4); o.below = prompt(); o.py = pl.pos.y;
    pl.pos.set(behind[0], S.y, behind[1]); T.step(0.3); inp.held.interact = true; T.step(1.3); inp.held.interact = false; T.step(0.3);
    const body = W.loot.filter((c) => c.kind === 'body' && Math.hypot(c.x - q[0], c.z - q[1]) < 3).pop(); o.kill = { dead: v.dead, bodyY: body ? +body.y.toFixed(2) : null }; inp.toggles.crouch = false; return o;
  });
  ok(/^KNIFE /.test(kf.same) && !/^KNIFE /.test(kf.below), 'the knife is offered behind a rival on the upper floor, and not from the room underneath', kf);
  ok(kf.kill.dead && kf.kill.bodyY !== null && Math.abs(kf.kill.bodyY - n.top) < 0.05, 'killed upstairs, the body and what it carried stay upstairs', kf.kill);

  // (i) nobody else pays for it: a rival with no house in sight never enters the storey code
  const perf = await p.evaluate(() => {
    const a = window.__app, R = a.raid, pl = R.player, W = R.world, T = window.T, o = {}; T.reset(); const nd = W.nodes[Math.floor(W.nodes.length / 2)]; pl.pos.set(nd.x + 200, 0, nd.z);
    const v = T.mk(T.squad(), nd.x, nd.z); let calls = 0; const st = v._stairs.bind(v); v._stairs = (...x) => { calls++; return st(...x); }; const far = W.randomSpot(Math.random, (q) => Math.hypot(q.x - nd.x, q.z - nd.z) > 25); v.state = 'roam'; v.setGoal(far.x, far.z, false);
    let maxY = 0; const d0 = Math.hypot(far.x - nd.x, far.z - nd.z); T.step(20, () => { maxY = Math.max(maxY, v.pos.y); }); o.r = { calls, maxY, moved: +Math.hypot(v.pos.x - nd.x, v.pos.z - nd.z).toFixed(1), d0: +d0.toFixed(1), sB: !!v.sB }; return o;
  });
  ok(perf.r.calls === 0 && perf.r.maxY === 0 && perf.r.moved > 5 && !perf.r.sB, 'a rival going about the street stays on the flat walk grid', perf.r);

  ok(!errs.length, 'no page errors', errs.slice(0, 3));
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})();
