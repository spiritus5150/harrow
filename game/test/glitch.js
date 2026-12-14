// Glitch probe: steps a live raid by hand and reports camera snaps, wall jitter, rival animation flicker and Tripod leg faults.
// Usage: node glitch.js   (serve game/public on PORT, default 8099)
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8099; const MI = +(process.env.MISSION || 1);
let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 852, height: 393 } }); const errs = [];
  p.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 400))); p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text().slice(0, 200)); });
  await p.goto(`http://localhost:${PORT}/index.html?p=glitch`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 });
  await p.evaluate((mi) => { const a = window.__app; a.save.reset(); const S = a.save.data; S.started = true; S.stash = { a556: 300, a9: 100, bandage: 5 }; S.equip.w1 = 'w_carbine'; S.equip.w2 = 'w_pistol'; S.plan = [{ id: 'a556', n: 60 }]; a.gfx.setQuality(0); a.deploy(window.__dbg.MISSIONS[mi]); }, MI);
  await p.waitForFunction(() => window.__app.mode === 'raid', null, { timeout: 300000 });
  await p.evaluate(() => { const a = window.__app, r = a.raid; a.mode = 'probe'; r.player.maxHp = r.player.hp = 1e6; r.timeLeft = 1e6; const I = a.input; I.setEnabled(true); I.touch = true; I.stick = { id: -99, x: 0, y: 0 };
    window.__step = (n, each) => { const pl = r.player, cam = a.gfx.camera; const res = { camSnap: 0, camSnapAt: [], distFlip: 0, visFlip: 0, fovJump: 0, jitter: 0, maxMove: 0, moved: 0, rot: 0 };
      let pc = null, pd = pl.camDist, pdd = 0, pv = pl.h.root.visible, pf = cam.fov, pq = null, ppos = null, pvx = 0, pvz = 0;
      for (let i = 0; i < n; i++) { if (each) each(I, pl, i, r); pl.hp = 1e6; if (window.__home) for (const [e, h] of window.__home) e.pos.set(h.x + 900, h.y, h.z); r.update(1 / 60); I.endFrame();
        const c = cam.position; if (pc) { // camera motion relative to the player's own motion
          const dx = (c.x - pc.x) - (pl.pos.x - ppos.x), dy = c.y - pc.y, dz = (c.z - pc.z) - (pl.pos.z - ppos.z); const d = Math.hypot(dx, dy, dz); if (d > res.camSnap) res.camSnap = d; if (d > 0.35 && res.camSnapAt.length < 6) res.camSnapAt.push([i, +d.toFixed(2), +pl.camDist.toFixed(2)]);
          const dd = pl.camDist - pd; if (dd * pdd < 0 && Math.abs(dd) > 0.03 && Math.abs(pdd) > 0.03) res.distFlip++; pdd = dd; pd = pl.camDist;
          if (pl.h.root.visible !== pv) { res.visFlip++; pv = pl.h.root.visible; } res.fovJump = Math.max(res.fovJump, Math.abs(cam.fov - pf)); pf = cam.fov;
          res.rot = Math.max(res.rot, 2 * Math.acos(Math.min(1, Math.abs(cam.quaternion.dot(pq)))));
          const vx = pl.pos.x - ppos.x, vz = pl.pos.z - ppos.z; const m = Math.hypot(vx, vz); res.maxMove = Math.max(res.maxMove, m); res.moved += m; if (vx * pvx + vz * pvz < -1e-5) res.jitter++; pvx = vx; pvz = vz; }
        pc = (pc || c.clone()).copy(c); pq = (pq || cam.quaternion.clone()).copy(cam.quaternion); ppos = (ppos || pl.pos.clone()).copy(pl.pos); }
      for (const k of ['camSnap', 'fovJump', 'maxMove', 'moved', 'rot']) res[k] = +res[k].toFixed(3); return res; };
    window.__clear = () => { const pl = r.player; I.move.x = I.move.y = 0; I.lookX = I.lookY = 0; I.autoSprint = false; I.toggles.sprint = I.toggles.crouch = I.toggles.aim = false; I.held = {}; I.pressed = {}; pl.stamina = 100; pl.winded = false; };
    // nearest wall: returns a spot 3 m in front of a collider face, and the yaw that faces it
    window.__wall = (k) => { const W = r.world, pl = r.player; const cols = W.cols.filter((c) => c.hx > 2 && c.hz > 2 && c.y1 > 2); const c = cols[k % cols.length]; const cs = c.c === undefined ? 1 : c.c, sn = c.s || 0; const nx = cs, nz = -sn; // local +x axis in world
      return { x: c.x + nx * (c.hx + 3), z: c.z + nz * (c.hx + 3), yaw: Math.atan2(-nx, -nz), n: cols.length, col: [c.x, c.z, c.hx, c.hz] }; };
  });
  const step = (n, src) => p.evaluate(({ n, src }) => { window.__clear(); return window.__step(n, src ? new Function('I', 'pl', 'i', 'r', src) : null); }, { n, src });
  const place = (o) => p.evaluate((o) => { const pl = window.__app.raid.player; pl.pos.set(o.x, 0, o.z); pl.camYaw = o.yaw; pl.camPitch = 0; pl.h.yaw = o.yaw; }, o);

  if (process.env.EVAL) { console.log(JSON.stringify(await p.evaluate(new Function('return (async () => {' + require('fs').readFileSync(process.env.EVAL, 'utf8') + '})()')), null, 1)); await b.close(); return; }
  // ---------- camera + movement in the open and against walls
  const spot = await p.evaluate(() => { const r = window.__app.raid; window.__home = new Map(); for (const e of [...r.rivals, ...r.drones]) { window.__home.set(e, e.pos.clone()); } const s = r.world.randomSpot(Math.random, (q) => q.road); return { x: s.x, z: s.z, yaw: 0 }; });
  await place(spot); await step(60);
  let r = await step(600, 'I.move.y = -1; I.lookX = 0.02;'); ok(r.camSnap < 0.35 && r.jitter < 3, 'open ground: run + turn', r);
  r = await step(600, 'I.move.y = -1; I.lookX = 0.03 * Math.sin(i * 0.05); I.lookY = 0.02 * Math.cos(i * 0.07); I.toggles.aim = (i % 120) > 60;'); ok(r.camSnap < 0.35 && r.fovJump < 3, 'aim in/out while running', r);
  let worst = { camSnap: 0, distFlip: 0, jitter: 0, visFlip: 0 }; const bad = [];
  for (let k = 0; k < 10; k++) { const w = await p.evaluate((k) => window.__wall(k * 7 + 1), k);
    for (const [name, src, yawOff] of [['push straight', 'I.move.y = -1;', 0], ['slide 45', 'I.move.y = -1;', 0.75], ['graze', 'I.move.y = -1;', 1.35], ['back into wall, orbit', 'I.move.y = i < 150 ? -1 : 0; I.lookX = 0.025;', Math.PI], ['strafe along, pan', 'I.move.x = 1; I.move.y = -0.6; I.lookX = 0.02 * Math.sin(i * 0.04);', 0], ['corner hug sprint', 'I.move.y = -1; I.move.x = 0.4 * Math.sin(i * 0.1); I.autoSprint = true;', 0.4]]) {
      await place({ x: w.x, z: w.z, yaw: w.yaw + yawOff }); await step(20); const q = await step(360, src);
      for (const f in worst) worst[f] = Math.max(worst[f], q[f]); if (q.camSnap > 0.85 || q.distFlip > 6 || q.jitter > 6 || q.visFlip > 6) bad.push({ wall: k, name, ...q }); } }
  ok(!bad.length, 'walls: camera and movement stay steady', bad.length ? bad.slice(0, 5) : worst);

  // ---------- rivals
  const rv = await p.evaluate(() => { const a = window.__app, r = a.raid, T = window.__dbg.THREE, pl = r.player; for (const [e, h] of window.__home) { e.pos.copy(h); if (e.path) e.path = null; } const home = window.__home; window.__home = null; const live = r.rivals.filter((v) => !v.dead); if (!live.length) return null;
    const out = { n: live.length, switches: 0, maxSw: 0, pop: 0, yawJump: 0, posJump: 0, seq: [], pops: [], states: {} }; const st = new Map(); const v3 = new T.Vector3();
    const run = (frames, near) => { for (let i = 0; i < frames; i++) { if (near && i % 600 === 0) { const t = live[(i / 600) % live.length | 0]; pl.pos.set(t.pos.x + 14, 0, t.pos.z + 6); r.world.collide(pl.pos, 0.4, 0, 1.7); }
      pl.hp = 1e6; r.update(1 / 60); a.input.endFrame();
      for (const v of live) { if (v.dead) continue; let s = st.get(v); if (!s) st.set(v, s = { a: v.h.anim, sw: 0, yaw: v.h.yaw, p: v.pos.clone(), b: null, seq: [] });
        out.states[v.state] = (out.states[v.state] || 0) + 1;
        if (v.h.anim !== s.a) { s.sw++; s.a = v.h.anim; if (s.seq.length < 30) s.seq.push(i + ':' + v.h.anim + '/' + v.state); }
        let dy = v.h.yaw - s.yaw; dy = Math.abs(Math.atan2(Math.sin(dy), Math.cos(dy))); out.yawJump = Math.max(out.yawJump, dy); s.yaw = v.h.yaw;
        const dp = Math.hypot(v.pos.x - s.p.x, v.pos.z - s.p.z); out.posJump = Math.max(out.posJump, dp); s.p.copy(v.pos);
        if (v.h.root.visible !== false && v.h.bones && v.h.bones.rHand) { v.h.root.updateMatrixWorld(true); v.h.bones.rHand.getWorldPosition(v3); v3.x -= v.pos.x; v3.z -= v.pos.z; const c = Math.cos(-v.h.yaw), sn = Math.sin(-v.h.yaw); const lx = v3.x * c + v3.z * sn, lz = -v3.x * sn + v3.z * c; if (s.b && (!near || i % 600 > 30)) { const pp = Math.hypot(lx - s.b[0], v3.y - s.b[1], lz - s.b[2]); out.pop = Math.max(out.pop, pp); if (pp > 0.2 && out.pops.length < 8) out.pops.push([i, +pp.toFixed(2), v.h.anim, v.state, v.crouch ? 'c' : '', v.h.aiming ? 'a' : '']); } s.b = [lx, v3.y, lz]; } } } };
    run(1200, false); run(3000, true);
    for (const s of st.values()) { out.switches += s.sw; if (s.sw > out.maxSw) { out.maxSw = s.sw; out.seq = s.seq; } } for (const k of ['pop', 'yawJump', 'posJump']) out[k] = +out[k].toFixed(3); for (const v of r.rivals) v.pos.x += 900; return out; });
  if (!rv) console.log('SKIP rivals: none in this mission'); else ok(rv.maxSw < 60 && rv.pop < 0.3 && rv.yawJump < 0.6 && rv.posJump < 0.5, 'rivals: animation, facing and position stay smooth (70 s)', rv);

  // ---------- tripods
  const tp = await p.evaluate(() => { const a = window.__app, r = a.raid, T = window.__dbg.THREE, pl = r.player; const t = r.tripods[0]; if (!t) return null;
    const out = { hull: 0, yaw: 0, foot: 0, gap: 0, stretch: [9, 0], states: {}, footAt: [] }; const a3 = new T.Vector3(), b3 = new T.Vector3(); let ph = null, py = t.yaw; const pf = t.legs.map((L) => L.foot.clone());
    const run = (frames, each) => { for (let i = 0; i < frames; i++) { if (each) each(i); pl.hp = 1e6; r.update(1 / 60); a.input.endFrame(); out.states[t.state] = (out.states[t.state] || 0) + 1;
      if (ph) { out.hull = Math.max(out.hull, ph.distanceTo(t.hull.position)); let dy = t.yaw - py; dy = Math.abs(Math.atan2(Math.sin(dy), Math.cos(dy))); out.yaw = Math.max(out.yaw, dy); } ph = (ph || new T.Vector3()).copy(t.hull.position); py = t.yaw;
      t.legs.forEach((L, k) => { const d = L.foot.distanceTo(pf[k]); if (d > out.foot) { out.foot = d; } if (d > 1.2 && out.footAt.length < 5) out.footAt.push([i, +d.toFixed(2), t.state]); pf[k].copy(L.foot);
        // gap between the end of the lower leg and the ankle it should reach
        L.lo.updateMatrixWorld(true); a3.set(0, t.L / t.k, 0).applyMatrix4(L.lo.matrixWorld); b3.copy(L.foot); b3.y += 0.9 * t.k; if (t.state !== 'dead') out.gap = Math.max(out.gap, a3.distanceTo(b3)); out.stretch[0] = Math.min(out.stretch[0], L.lo.scale.y / t.k); out.stretch[1] = Math.max(out.stretch[1], L.lo.scale.y / t.k); }); } };
    pl.pos.set(t.pos.x + 60, 0, t.pos.z + 40); run(900); // patrol
    run(1500, (i) => { if (i % 200 === 0) { pl.pos.set(t.pos.x + 26, 0, t.pos.z + 12); r.noise(pl.pos, 80, 1, pl); } }); // hunt / attack
    t.stun && t.stun(); run(400); pl.pos.set(t.pos.x + 200, 0, t.pos.z); run(900); const before = { ...out }; t.hp = 0; t.die(); run(500);
    for (const k of ['hull', 'yaw', 'foot', 'gap']) out[k] = +out[k].toFixed(3); out.stretch = out.stretch.map((x) => +x.toFixed(2)); out.k = t.k; out.aliveHull = +before.hull.toFixed(3); return out; });
  if (!tp) console.log('SKIP tripods: none'); else ok(tp.aliveHull < 0.6 && tp.yaw < 0.25 && tp.gap < 0.6 * tp.k && tp.foot < 1.6 * tp.k, 'tripod: hull, legs and feet move without snapping', tp);

  ok(!errs.length, 'no console errors', errs.slice(0, 4));
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); process.exit(fails ? 1 : 0);
})();
