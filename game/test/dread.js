// Tripod presence ("dread") test: every frightening thing a machine does is driven by real sim state. Steps a raid by hand.
// node test/dread.js   (serve the bundle on PORT; OUT=dir for screenshots)
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8099; const out = process.env.OUT;
let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra).slice(0, 420) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 852, height: 480 } }); const errs = [];
  p.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 500)));
  await p.goto(`http://localhost:${PORT}/index.html?p=dread${Date.now() % 100000}`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 });
  await p.evaluate(() => { const a = window.__app; a.save.reset(); const S = a.save.data; S.started = true; S.equip.w1 = 'w_carbine'; a.gfx.setQuality(0); a.deploy(window.__dbg.MISSIONS[1]); });
  await p.waitForFunction(() => window.__app.mode === 'raid', null, { timeout: 300000 }); await p.waitForTimeout(800);
  const shot = async (n, cam) => { if (!out) return; await p.evaluate((cam) => { const a = window.__app, c = a.gfx.camera; document.querySelector('#hud').style.opacity = 0; if (cam) { c.fov = cam[6] || 60; c.updateProjectionMatrix(); c.position.set(cam[0], cam[1], cam[2]); c.lookAt(cam[3], cam[4], cam[5]); a.gfx.shake = 0; a.gfx.composer.render(1 / 60); a.gfx.renderer.shadowMap.needsUpdate = true; a.gfx.composer.render(1 / 60); } else { a.gfx.render(1 / 60, a.raid.player.pos); a.gfx.render(1 / 60, a.raid.player.pos); } }, cam || null); await p.screenshot({ path: `${out}/dread_${n}.png` }); };
  await p.evaluate(() => {
    const a = window.__app, r = a.raid, W = r.world, pl = r.player; a.mode = 'probe'; a.gfx.autoScale = false; const TC = r.tripods[0].constructor; window.__TC = TC;
    for (const t of r.tripods) t.dispose(); r.tripods.length = 0; for (const e of [...r.rivals, ...r.drones]) e.update = () => {}; r.tut = null;
    window.__step = (secs, each) => { const n = Math.round(secs * 30); for (let i = 0; i < n; i++) { pl.hp = Math.max(pl.hp, 1); if (each && each(i / 30) === false) return i / 30; r.update(1 / 30); a.input.endFrame(); } return secs; };
    window.__open = (clear = 60) => { for (let k = 0; k < 600; k++) { const s = W.randomSpot(Math.random, (q) => q.road); if (W.isIndoor(s.x, s.z) || Math.abs(s.x) > W.half - 90 || Math.abs(s.z) > W.half - 90) continue; if (W.indoor.every((e) => Math.hypot(e.x - s.x, e.z - s.z) > clear * 0.4)) return s; } return W.randomSpot(Math.random); };
    window.__mk = (x, z, o = {}) => { const t = new TC(r, { x, z, links: [] }, { id: r.tripods.length, type: 'pyre', ...o }); t.yaw = 0; t.hold = { x, z, r: 3 }; t.hymnT = 1e9; r.tripods.push(t); return t; };
    window.__clear = () => { for (const t of r.tripods) t.dispose(); r.tripods.length = 0; pl.hp = pl.maxHp = 1e6; pl.dead = false; pl.crouch = false; r.over = false; };
    window.__calls = []; const A = r.audio; A.call = (pos, kind) => window.__calls.push(kind); window.__rattle = []; A.rattle = (pos, amt) => window.__rattle.push(amt); window.__hiss = 0; A.hiss = () => window.__hiss++; window.__scrape = 0; A.scrape = () => window.__scrape++;
    pl.hp = pl.maxHp = 1e6;
  });

  // ---- A: the eye snaps to and holds on someone it half-suspects; the head tilts; a beat before it commits; break the line and it lets go
  let r = await p.evaluate(() => { const R = window.__app.raid, pl = R.player, s = window.__open(), t = window.__mk(s.x, s.z); pl.pos.set(s.x + 6, 0, s.z + 34); let see = 0.8; t._see = (tg) => (tg === pl ? see : 0);
    t.setState('investigate'); t.t = 30; t.listenT = 0; t.suspicion = 0.5; t.lastKnown.set(s.x - 20, 0, s.z + 20); window.__step(0.2); const o = { fix0: t.fix === pl };
    let tf = 0, th = -1; o.tilt = 0; o.dilMin = 9; o.spd = 9; window.__step(8, (T) => { if (t.fix) { tf = tf || T; o.tilt = Math.max(o.tilt, t.tiltK); o.dilMin = Math.min(o.dilMin, t.dil); if (T > 1) o.spd = Math.min(o.spd, t.speed); o.look = +Math.hypot(t.lookPt.x - pl.pos.x, t.lookPt.z - pl.pos.z).toFixed(1); } if (t.state === 'hunt') { th = T; return false; } });
    o.beat = +(th - 0).toFixed(2); o.hunt = t.state === 'hunt'; window.__step(1.2); o.dilHunt = +t.dil.toFixed(2); o.tiltAfter = +t.tiltK.toFixed(2); o.tilt = +o.tilt.toFixed(2); o.dilMin = +o.dilMin.toFixed(2); o.spd = +o.spd.toFixed(2);
    // again, but this time the line is broken half-way through the beat
    t.setState('investigate'); t.t = 30; t.listenT = 0; t.suspicion = 0.5; t.target = null; see = 0.8; window.__step(0.9); o.fixed2 = t.fix === pl; const at = pl.pos.clone(); see = 0; pl.pos.x += 60; window.__step(1.0); o.holds = !!t.fix && Math.hypot(t.lookPt.x - at.x, t.lookPt.z - at.z) < 3; window.__step(1.2); o.letGo = !t.fix && t.state !== 'hunt'; o.sus = +t.suspicion.toFixed(2); return o; });
  ok(r.fix0 && r.tilt > 0.7 && r.dilMin < 0.4 && r.look < 2.5 && r.spd < 0.4, 'half-suspected: the eye snaps to the player and holds, the slit narrows, the head tips over, and it stops walking', r);
  ok(r.hunt && r.beat > 1.2 && r.dilHunt > 0.9 && r.tiltAfter < 0.2, 'it considers for a beat (over 1.2 s for someone walking in plain view; it was about 0.7 s of steady sight before) before it commits; then the eye opens wide', r);
  ok(r.fixed2 && r.holds && r.letGo && r.sus < 1, 'break the line during the beat: it stares at the spot a second longer, then lets go without hunting', r);

  // ---- B: listening: every light on the hull goes dark and one red eye is left
  r = await p.evaluate(() => { window.__clear(); const R = window.__app.raid, s = window.__open(), t = window.__mk(s.x, s.z); t._see = () => 0; window.__step(1); const base = { emit: t.emit.emissiveIntensity, cone: t.cone.material.uniforms.power.value };
    t.hear({ x: s.x + 30, y: 0, z: s.z + 5 }, 1); const o = { state: t.state, listen: t.listenT > 1 }; window.__step(0.8); const e = t.eyeMat.emissive; o.emit = +(t.emit.emissiveIntensity / base.emit).toFixed(3); o.cone = +t.cone.material.uniforms.power.value.toFixed(2); o.eyeI = +t.eyeMat.emissiveIntensity.toFixed(1); o.eye = [e.r, e.g, e.b].map((v) => +v.toFixed(2)); o.dil = +t.dil.toFixed(2); o.speed = +t.speed.toFixed(2); window.__T = t; return o; });
  ok(r.state === 'investigate' && r.listen && r.emit < 0.12 && r.cone < 0.3 && r.eyeI >= 5 && r.eye[0] > 0.8 && r.eye[1] < 0.35 && r.dil < 0.35 && r.speed < 0.2, 'a noise: it stops dead, the hull lights and searchlight go dark, and one red eye stays lit, narrowed', r);
  await shot('listen_red_eye', await p.evaluate(() => { const t = window.__T; return [t.pos.x + 5, 1.7, t.pos.z + 26, t.pos.x, 15, t.pos.z, 55]; }));

  // ---- C: stalking: with nothing heard for three seconds it freezes mid-walk to listen, then comes on; noise keeps it coming
  r = await p.evaluate(() => { window.__clear(); const s = window.__open(), t = window.__mk(s.x, s.z); t._see = () => 0; t.setState('search'); t.t = 90; t.listenT = 0; t.lastKnown.set(s.x + 150, 0, s.z); const o = { froze: 0, moved: 0, resumed: 0, minSpd: 9, dim: 9 };
    window.__step(16, () => { if (t.listenT > 0 && o.moved) { o.froze++; if (t.listenT < 0.5) { o.minSpd = Math.min(o.minSpd, t.speed); o.dim = Math.min(o.dim, t.dimK); } } else if (t.speed > 1.5) { if (o.froze) o.resumed++; else o.moved++; } });
    let noisy = 0; window.__step(8, (T) => { if (Math.round(T * 30) % 30 === 0) t.hear({ x: s.x + 150, y: 0, z: s.z }, 0.3); if (t.listenT > 0) noisy++; }); o.noisy = noisy; o.minSpd = +o.minSpd.toFixed(2); o.dim = +o.dim.toFixed(2); return o; });
  ok(r.moved > 30 && r.froze > 20 && r.resumed > 10 && r.minSpd < 1 && r.dim < 0.3 && r.noisy === 0, 'stalking a silent place: it walks, stops dead with its lights out to listen, walks on; while it can hear you it does not stop', r);

  // ---- D: it closes on a building someone went into, stands a leg beside it, and brings the hull down to put its eye to a window. No radiation reaches inside.
  r = await p.evaluate(() => { window.__clear(); const R = window.__app.raid, W = R.world, pl = R.player; const ind = W.indoor.filter((e) => e.b && Math.max(e.hx, e.hz) < 9 && Math.abs(e.x) < W.half - 80 && Math.abs(e.z) < W.half - 80)[0]; if (!ind) return null; window.__ind = ind;
    const t = window.__mk(ind.x + 44, ind.z + 6); t._see = () => 0; pl.pos.set(ind.x, 0, ind.z); t.setState('search'); t.t = 200; t.listenT = 0; t.quiet = -1e9; t.lastKnown.set(ind.x, 0, ind.z);
    const o = { sink: 0, peer: 0, eyeY: 99, rad: 0, inside: 0, falls: 0, low: 0 }; const ff = t._footfall.bind(t); t._footfall = (q, roof) => { o.falls++; if (W.isIndoor(q.x, q.z)) o.inside++; return ff(q, roof); }; let best = null;
    window.__step(40, () => { o.rad = Math.max(o.rad, R.rad || 0); if (t.low) o.low++; if (t.sink > o.sink) { o.sink = t.sink; best = [t.eyeWorld.x, t.eyeWorld.y, t.eyeWorld.z, t.gaze.x, t.gaze.y, t.gaze.z]; } o.peer = Math.max(o.peer, t.peer); o.eyeY = Math.min(o.eyeY, t.eyeWorld.y); if (o.sink > 7.6 && t.sink > 7.6 && !o.shot) { o.shot = 1; return false; } });
    o.dist = +Math.hypot(t.pos.x - ind.x, t.pos.z - ind.z).toFixed(1); o.sink = +o.sink.toFixed(1); o.peer = +o.peer.toFixed(2); o.eyeY = +o.eyeY.toFixed(1); o.feet = t.legs.map((L) => +Math.hypot(L.foot.x - ind.x, L.foot.z - ind.z).toFixed(1)); o.best = best; o.h = ind.b.h; window.__T = t; return o; });
  if (!r) ok(false, 'no small enterable building on this map'); else {
    ok(r.dist > 11.5 && r.dist < 17.5 && r.rad === 0, 'it looms: hull within 15 m or so of the house, yet whoever is inside takes no radiation', { dist: r.dist, rad: r.rad, feet: r.feet });
    ok(r.sink > 7 && r.peer > 0.7 && r.eyeY < 9.5 && r.low > 10, 'with its light on a door or window it comes right down (over 7 m) and bows: the eye drops to upper-storey height', { sink: r.sink, peer: r.peer, eyeY: r.eyeY, low: r.low });
    ok(r.falls > 3 && r.inside === 0, 'every foot comes down outside the walls: it steps over and stands beside the house, never through the roof', { falls: r.falls, inside: r.inside });
    await shot('peer_outside', await p.evaluate(() => { const t = window.__T, i = window.__ind; return [i.x + (i.x - t.pos.x) * 0.9 + 6, 2, i.z + (i.z - t.pos.z) * 0.9 + 16, t.pos.x, 8, t.pos.z, 70]; }));
    await shot('peer_from_room', await p.evaluate(() => { const t = window.__T, i = window.__ind; const e = t.eyeWorld, g = t.gaze, dx = g.x - e.x, dy = g.y - e.y, dz = g.z - e.z, d = Math.hypot(dx, dy, dz) || 1, m = Math.min(1.8, (g.y - 0.35) / Math.max(0.05, -dy / d)); return [g.x + dx / d * m, g.y + dy / d * m, g.z + dz / d * m, e.x, e.y, e.z, 80]; })); // on the floor just inside, on the line from the eye through the opening
  }

  // ---- E: the feint: lights killed, it walks off and waits in the dark, then comes back to the same place with its lights on
  r = await p.evaluate(() => { window.__clear(); const s = window.__open(), t = window.__mk(s.x, s.z); t.hold = null; t.node = t.nextNode = { x: s.x + 80, z: s.z, links: [] }; t.node.links.push(t.node); t.pause = 0; t._see = () => 0; window.__step(0.5);
    t.mem.set(s.x - 28, 0, s.z); t.hasMem = true; t.backT = 14; const o = {}; window.__step(3); o.feint = t.feint; o.dim = +t.dimK.toFixed(2); o.eyeI = +t.eyeMat.emissiveIntensity.toFixed(2); o.cone = +t.cone.material.uniforms.power.value.toFixed(2); o.walked = +Math.hypot(t.pos.x - s.x, t.pos.z - s.z).toFixed(1);
    window.__step(9); o.waitSpd = +t.speed.toFixed(2); o.far = +Math.hypot(t.pos.x - (s.x - 28), t.pos.z - s.z).toFixed(1); window.__step(2.5); o.state = t.state; o.back = Math.hypot(t.lastKnown.x - (s.x - 28), t.lastKnown.z - s.z) < 1; window.__step(2.5); o.dimBack = +t.dimK.toFixed(2); o.feint2 = t.feint; return o; });
  ok(r.feint && r.dim < 0.25 && r.eyeI < 1 && r.cone < 0.25 && r.walked > 2 && r.far > 39 && r.far < 47 && r.waitSpd < 0.6 && r.state === 'search' && r.back && r.dimBack > 0.7 && !r.feint2, 'the feint: it kills every light (eye too), walks off to forty metres and stands waiting in the dark, and after a few seconds is back searching the same spot with its lights on', r);

  // ---- F: horn phrases with meanings, and other machines turn to them
  r = await p.evaluate(() => { window.__clear(); window.__calls.length = 0; const R = window.__app.raid, pl = R.player, s = window.__open(), A = window.__mk(s.x, s.z), B = window.__mk(s.x + 90, s.z + 30); A.id = 0; B.id = 1; B.hold = null; B.node = B.nextNode = { x: B.pos.x, z: B.pos.z, links: [] }; B.node.links.push(B.node); for (const t of [A, B]) t._see = () => 0; pl.pos.set(s.x + 20, 0, s.z + 300); window.__step(1);
    const ang = (t, to) => { let d = Math.atan2(to.pos.x - t.pos.x, to.pos.z - t.pos.z) - Math.atan2(t.eyeDir.x, t.eyeDir.z); return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); }; const o = { a0: +ang(B, A).toFixed(2) }; B.yaw = Math.atan2(A.pos.x - B.pos.x, A.pos.z - B.pos.z) + 2.4; B.lookPt.set(B.pos.x + Math.sin(B.yaw) * 30, 0, B.pos.z + Math.cos(B.yaw) * 30); window.__step(0.3); o.a0 = +ang(B, A).toFixed(2);
    A.target = pl; A.lastKnown.copy(pl.pos); A.attackT = 99; A.setState('hunt'); o.found = window.__calls.slice(); o.heed = !!B.heed; window.__step(2.2); o.a1 = +ang(B, A).toFixed(2); o.bState = B.state; window.__step(1.5); o.heedOver = !B.heed;
    window.__calls.length = 0; A.lastKnown.set(s.x + 20, 0, s.z + 40); A.target = null; A.setState('search'); A.t = 30; o.lost = window.__calls.slice(); window.__calls.length = 0; R._callT = 0; const y0 = B.yaw; B.yaw += 2.2; A._call(); o.calling = window.__calls.slice(); o.ans = !!B.ans && !!B.heed; o.flags = [A.netFx() & 16, B.netFx() & 8];
    window.__step(3); let dy = Math.atan2(A.pos.x - B.pos.x, A.pos.z - B.pos.z) - B.yaw; o.turned = +Math.abs(Math.atan2(Math.sin(dy), Math.cos(dy))).toFixed(2); o.a2 = +ang(B, A).toFixed(2); window.__step(4.5); o.bComes = B.state; return o; });
  ok(r.found.includes('found') && r.heed && r.a0 > 1.5 && r.a1 < 0.6 && r.bState === 'patrol' && r.heedOver, 'FOUND (two rising notes): a machine on its round stops and turns its eye to the one that called, and is not pulled off its round', r);
  ok(r.lost.includes('lost') && r.calling.includes('calling') && r.calling.includes('answer') && r.ans && r.flags[0] === 16 && r.flags[1] === 8 && r.a2 < 0.6 && r.bComes === 'search', 'LOST (one falling note), then CALLING (three blasts): the other machine turns, ANSWERS, and comes to search', r);

  // ---- G: shot in the eye while it is shut, it covers the eye with an arm; the arm comes down when the ray charges
  r = await p.evaluate(() => { window.__clear(); const R = window.__app.raid, pl = R.player, s = window.__open(), t = window.__mk(s.x, s.z); t._see = () => 0; pl.pos.set(s.x + 10, 0, s.z + 50); t.hp = t.maxHp = 1e7; t.target = pl; t.lastKnown.copy(pl.pos); t.setState('hunt'); t.attack = 'idle'; t.attackT = 99; t.lostT = 0; window.__step(1); const W = { tripodMul: 1 };
    const o = { d1: t.hit(t.eyeWorld.clone(), 100, W, pl), guard: t.guardT > 2 }; t.lostT = 0; window.__step(0.8); o.armAt = +t.guardArm.tip.distanceTo(t.eyeWorld).toFixed(1); o.bit = t.netFx() & 2; o.d2 = t.hit(t.eyeWorld.clone(), 100, W, pl); t.attack = 'charge'; t.attackT = 1.5; t.chargeT = 1.5; window.__step(0.1); o.down = !t.guardArm; o.d3 = t.hit(t.eyeWorld.clone(), 100, W, pl); t.attack = 'idle'; t.attackT = 99; window.__step(3); o.cd = t.guardCd > 0; o.d4 = t.hit(t.eyeWorld.clone(), 100, W, pl); o.noGuard = t.guardT <= 0; return o; });
  ok(r.d1 === 100 && r.guard && r.armAt < 3.4 && r.bit === 2 && r.d2 === 50 && r.down && r.d3 === 150 && r.cd && r.d4 === 100 && r.noGuard, 'an arm comes up over the shut eye (hits on it halved), drops the moment the ray charges (open eye takes full), and is not raised again for nine seconds', r);
  await shot('eye_guard', await p.evaluate(() => { const t = window.__app.raid.tripods[0]; t.guardT = 2.6; t.guardCd = 0; window.__step(0.9); return [t.eyeWorld.x + 4, 6, t.eyeWorld.z + 17, t.eyeWorld.x, t.eyeWorld.y, t.eyeWorld.z, 45]; }));

  // ---- H: badly hurt, it limps, slows and vents
  r = await p.evaluate(() => { window.__clear(); window.__hiss = 0; const R = window.__app.raid, pl = R.player, s = window.__open(), t = window.__mk(s.x, s.z); t._see = () => 0; pl.pos.set(s.x + 40, 0, s.z + 40); const walk = () => { t.setState('search'); t.t = 90; t.listenT = 0; t.quiet = -1e9; t.lastKnown.set(t.pos.x + 400, 0, t.pos.z); };
    const o = {}; walk(); window.__step(6); const x0 = t.pos.x; window.__step(6); o.fit = +((t.pos.x - x0) / 6).toFixed(2); o.limp0 = +t.limp.toFixed(2);
    t.hp = t.maxHp * 0.3; let smoke = 0; const sp = R.fx.smoke.spawn.bind(R.fx.smoke); R.fx.smoke.spawn = (x, y, ...a) => { if (y > 12) smoke++; return sp(x, y, ...a); }; walk(); pl.pos.set(t.pos.x + 40, 0, t.pos.z + 40); window.__step(4); const x1 = t.pos.x; const durs = [[], [], []]; let sag = 0;
    window.__step(8, () => { pl.pos.set(t.pos.x + 40, 0, t.pos.z + 40); t.legs.forEach((L, i) => { if (L.stepT >= 0 && L.stepT < 0.2) durs[i].push(L.dur); }); sag = Math.max(sag, t.lameK); }); R.fx.smoke.spawn = sp;
    o.hurt = +((t.pos.x - x1) / 8).toFixed(2); o.limp = +t.limp.toFixed(2); o.smoke = smoke; o.hiss = window.__hiss; const av = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0), lame = t.id % 3; o.lameDur = +av(durs[lame]).toFixed(2); o.otherDur = +av(durs[(lame + 1) % 3].concat(durs[(lame + 2) % 3])).toFixed(2); o.sag = +sag.toFixed(2); return o; });
  ok(r.limp0 < 0.05 && r.limp > 0.9 && r.hurt < r.fit * 0.9 && r.lameDur > r.otherDur * 1.4 && r.sag > 0.5 && r.smoke > 20 && r.hiss >= 1, 'under 35% health: one leg is slow and dragged, the hull sags onto it, it walks slower, and it vents from its stacks with a hiss', r);

  // ---- I: the dying fall crushes what is under it
  r = await p.evaluate(() => { window.__clear(); const R = window.__app.raid, W = R.world, pl = R.player, s = window.__open(), t = window.__mk(s.x, s.z); t._see = () => 0; window.__step(0.5); const fx = Math.sin(t.yaw + 0.6), fz = Math.cos(t.yaw + 0.6); pl.hp = pl.maxHp = 1000; pl.pos.set(t.pos.x + fx * 7.2, 0, t.pos.z + fz * 7.2); window.__step(0.1);
    t.die(); const o = { warn: /COMING DOWN/.test(document.querySelector('#hud').textContent) }; window.__step(4.2); o.lost = Math.round(1000 - pl.hp); o.landed = !!t.landed;
    // and a house: stand one so that it comes down on a building nobody needs
    const B = W.buildings.find((q) => !q.razed && R.canRaze(q) && Math.abs(q.x) < W.half - 60 && Math.abs(q.z) < W.half - 60); if (B) { pl.hp = pl.maxHp = 1e6; pl.pos.set(B.x + 80, 0, B.z + 80); const t2 = window.__mk(B.x - fx * 7.2, B.z - fz * 7.2); t2._see = () => 0; t2.yaw = 0; window.__step(0.2); t2.pos.x = B.x - Math.sin(t2.yaw + 0.6) * 7.2; t2.pos.z = B.z - Math.cos(t2.yaw + 0.6) * 7.2; t2.die(); o.marked = t2.crushB === B; window.__step(4.2); o.razed = B.razed; } return o; });
  ok(r.warn && r.landed && r.lost >= 45 && r.lost <= 90, 'a dying machine warns whoever stands where it will land, and crushes them if they stay (45 to 90 health)', r);
  ok(r.marked && r.razed, 'a house it falls on comes down with it', r);

  // ---- J: an arm trailing over a roof is dragged along it, not through it
  r = await p.evaluate(() => { window.__clear(); window.__scrape = 0; const R = window.__app.raid, W = R.world, pl = R.player; const B = W.buildings.filter((q) => !q.razed && q.h >= 6.4 && q.h < 9 && Math.abs(q.x) < W.half - 80 && Math.abs(q.z) < W.half - 80)[0]; if (!B) return null;
    const t = window.__mk(B.x - 30, B.z + 2); t._see = () => 0; pl.pos.set(B.x, 0, B.z + 30); t.setState('search'); t.t = 90; t.listenT = 0; t.quiet = -1e9; t.lastKnown.set(B.x + 80, 0, B.z + 2); const o = { drag: 0, through: 0, over: 0, h: B.h };
    window.__step(22, () => { for (const f of t.feel) { if (W.buildingOf(f.tip.x, f.tip.z) === B && W.buildingOf(f.rootW.x, f.rootW.z) === B) { o.over++; if (f.tip.y < B.h - 0.5) o.through++; } } if (t.dragging) o.drag++; }); o.scrape = window.__scrape; return o; });
  if (!r) ok(false, 'no house of the right height on this map'); else ok(r.over > 20 && r.drag > 10 && r.through < r.over * 0.25 && r.scrape >= 1, 'walking over a house its feelers ride up onto the roof and are dragged along it (scraping), not passed through it', r);

  // ---- K: the collector's arm feels round the door or window before the eye-stalk goes in
  r = await p.evaluate(() => { window.__clear(); const R = window.__app.raid, W = R.world, pl = R.player, ind = window.__ind || W.indoor.find((e) => e.b); const G = window.__mk(ind.x + 20, ind.z + 8, { type: 'gleaner' }); G._see = () => 0; pl.pos.set(ind.x + 200, 0, ind.z + 200); G.probe.t = 999; window.__step(1.5); G._probeStart(ind);
    const o = { felt: false, feltAtPh: -1, near: 99, ph: 0, waited: 0 }; window.__step(26, () => { const P = G.probe; if (P.mode === 'deploy' && P.op) { if (P.feeler) o.near = Math.min(o.near, Math.hypot(P.feeler.tip.x - P.op.x, P.feeler.tip.y - P.op.y, P.feeler.tip.z - P.op.z)); if (P.felt && !o.felt) { o.felt = true; o.feltAtPh = P.ph; } if (P.ph === 0 && P.feelT > 0) o.waited++; o.ph = Math.max(o.ph, P.ph); } if (P.mode === 'sweep') { o.sweep = P.out ? 'outside' : 'inside'; return false; } }); o.near = +o.near.toFixed(1); o.idle = G.tents.every((q) => !q.goal || G.grab.mode !== 'idle'); return o; });
  ok(r.sweep === 'outside' || (r.felt && r.feltAtPh === 0 && r.near < 2.2 && r.waited > 20 && r.idle), 'before the probe goes in, an arm comes down and feels round the opening (the stalk waits above it for a second or more)', r);

  // ---- L: footfalls: shake and rattle scale with distance; a foot outside the wall does not hurt who is inside
  r = await p.evaluate(() => { window.__clear(); const R = window.__app.raid, W = R.world, pl = R.player, T3 = window.__dbg.THREE, s = window.__open(), t = window.__mk(s.x, s.z); t._see = () => 0; t.update = () => {}; const o = {}; let sh = 0; const as = R.gfx.addShake.bind(R.gfx); R.gfx.addShake = (v) => { sh += v; };
    const fall = (d) => { sh = 0; window.__rattle.length = 0; pl.pos.set(s.x + 30, 0, s.z); pl.indoor = null; t._footfall(new T3.Vector3(s.x + 30 + d, 0, s.z), false); return [+sh.toFixed(2), +(window.__rattle[0] || 0).toFixed(2)]; }; o.at6 = fall(6); o.at18 = fall(18); o.at60 = fall(60); R.gfx.addShake = as;
    pl.hp = pl.maxHp = 1000; pl.pos.set(s.x + 30, 0, s.z); pl.indoor = null; t._footfall(new T3.Vector3(s.x + 31.5, 0, s.z), false); o.open = Math.round(1000 - pl.hp); pl.hp = 1000; pl.indoor = { fake: 1 }; t._footfall(new T3.Vector3(s.x + 31.5, 0, s.z), false); o.behindWall = Math.round(1000 - pl.hp); pl.indoor = null; return o; });
  ok(r.at6[0] > r.at18[0] && r.at18[0] > r.at60[0] && r.at6[1] > r.at18[1] && r.at18[1] > 0 && r.at60[1] === 0 && r.open >= 60 && r.behindWall === 0, 'a footfall shakes the camera and rattles loose things more the closer it lands; trodden on in the open it hurts, behind a wall it does not', r);

  // ---- M: a guest's copy acts it out from one extra number on the snapshot row
  r = await p.evaluate(() => { window.__clear(); const s = window.__open(), t = window.__mk(s.x, s.z); t.puppet = true; const row = (f) => [t.id, s.x, s.z, 0, 1, 0, 2000, s.x, s.z + 30, 0, 0, 0.6, 0, 0, 0, f]; const o = {};
    t.netS = row(1 | 4 | 64); window.__step(1.5); o.fix = !!t.fix; o.tilt = +t.tiltK.toFixed(2); o.feint = t.feint; o.dim = +t.dimK.toFixed(2); o.low = t.low; t.netS = row(2 | 32); window.__step(0.6); o.guard = !!t.guardArm; o.listen = t.listenT > 0; o.fixOff = !t.fix; t.netS = row(0); window.__step(0.8); o.clear = !t.guardArm && t.listenT <= 0 && !t.feint; return o; });
  ok(r.fix && r.tilt > 0.7 && r.feint && r.dim < 0.3 && r.low && r.guard && r.listen && r.fixOff && r.clear, 'co-op: the guest\'s puppet holds, tilts, goes dark, bows, guards and listens from the flag field, and stops when it clears', r);

  // ---- N: the Matriarch drops one Lantern from her brood the first time she hunts
  r = await p.evaluate(() => { window.__clear(); const R = window.__app.raid, pl = R.player, s = window.__open(), t = window.__mk(s.x, s.z, { boss: true }); t._see = () => 0; pl.pos.set(s.x + 20, 0, s.z + 60); const n0 = R.drones.length; t.target = pl; t.attackT = 99; t.setState('hunt'); const n1 = R.drones.length; t.setState('search'); t.setState('hunt'); return { pods: t.model.pods.length, born: n1 - n0, again: R.drones.length - n1 }; });
  ok(r.pods >= 5 && r.born === 1 && r.again === 0, 'the Matriarch carries a brood of pods; one wakes as a Lantern the first time she hunts, once', r);

  ok(!errs.length, 'no page errors', errs.slice(0, 3));
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
