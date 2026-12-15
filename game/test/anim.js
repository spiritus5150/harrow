// Animation probe: steps the simulation by hand through movement states and reports animation flicker and limb pops.
// Usage: node anim.js   (serve game/public on PORT, default 8099). OUT=dir saves close-up screenshots.
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8099; const out = process.env.OUT || '/tmp'; const SHOTS = !process.env.NOSHOTS;
let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 852, height: 393 } }); const errs = [];
  p.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 400))); p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text().slice(0, 200)); });
  await p.goto(`http://localhost:${PORT}/index.html?p=anim`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 });
  await p.evaluate(() => { const a = window.__app; a.save.reset(); const S = a.save.data; S.started = true; S.stash = { a556: 300, a9: 100, bandage: 5 }; S.equip.w1 = 'w_carbine'; S.equip.w2 = 'w_pistol'; S.plan = [{ id: 'a556', n: 60 }, { id: 'a9', n: 30 }, { id: 'bandage', n: 3 }]; a.gfx.setQuality(0); a.deploy(window.__dbg.MISSIONS[1]); });
  await p.waitForFunction(() => window.__app.mode === 'raid', null, { timeout: 300000 });
  // take the simulation away from the frame loop: we step it by hand
  await p.evaluate(() => { const a = window.__app, r = a.raid, T = window.__dbg.THREE; a.mode = 'probe'; for (const t of r.tripods) t.pos.x += 900; for (const v of r.rivals) v.pos.x += 900; for (const d of r.drones) d.pos.x += 900;
    const s = r.world.randomSpot(Math.random, (q) => q.road); r.player.pos.set(s.x, 0, s.z); r.player.maxHp = r.player.hp = 1e6; r.timeLeft = 1e6;
    const I = a.input; I.setEnabled(true); I.touch = true; I.stick = { id: -99, x: 0, y: 0 };
    window.__probe = (steps, set, each) => { const pl = r.player, h = pl.h; const B = h.bones; const names = ['hips', 'chest', 'head', 'rHand', 'lHand'].filter((n) => B[n]); const prev = {}; const v = new T.Vector3(); const res = { switches: 0, anims: {}, maxPop: 0, popAt: null, sprintFlips: 0, minY: 9, maxY: -9, weights: [9, -9], seq: [] }; let lastAnim = h.anim, lastSprint = h.sprint;
      for (let i = 0; i < steps; i++) { if (set) set(I, pl, i); if (each) each(I, pl, i); const x0 = pl.pos.x, z0 = pl.pos.z; r.update(1 / 60); I.endFrame(); h.root.updateMatrixWorld(true);
        if (h.anim !== lastAnim) { res.switches++; if (res.seq.length < 40) res.seq.push(i + ':' + h.anim); lastAnim = h.anim; } res.anims[h.anim] = (res.anims[h.anim] || 0) + 1; if (h.sprint !== lastSprint) { res.sprintFlips++; lastSprint = h.sprint; }
        let ws = 0; for (const k in h.actions) { const ac = h.actions[k]; if (ac.isRunning()) ws += ac.getEffectiveWeight(); } res.weights[0] = Math.min(res.weights[0], ws); res.weights[1] = Math.max(res.weights[1], ws);
        for (const n of names) { B[n].getWorldPosition(v); v.x -= pl.pos.x; v.z -= pl.pos.z; const c = Math.cos(-h.yaw), s2 = Math.sin(-h.yaw); const lx = v.x * c + v.z * s2, lz = -v.x * s2 + v.z * c; const q = prev[n]; if (q && i > 2) { const d = Math.hypot(lx - q[0], v.y - q[1], lz - q[2]); if (d > res.maxPop) { res.maxPop = d; res.popAt = n + '@' + i + ' ' + h.anim; } } prev[n] = [lx, v.y, lz]; if (n === 'hips') { res.minY = Math.min(res.minY, v.y); res.maxY = Math.max(res.maxY, v.y); } } }
      res.maxPop = +res.maxPop.toFixed(3); res.minY = +res.minY.toFixed(2); res.maxY = +res.maxY.toFixed(2); res.weights = res.weights.map((x) => +x.toFixed(2)); res.stamina = +pl.stamina.toFixed(1); res.speed = +pl.speedNow.toFixed(2); res.anim = h.anim; return res; };
    window.__reset = () => { const I = a.input, pl = r.player; I.move.x = I.move.y = 0; I.autoSprint = false; I.kbSprint = false; I.toggles.sprint = I.toggles.crouch = I.toggles.aim = false; I.mouseAim = false; I.held = {}; I.pressed = {}; pl.stamina = 100; pl.combatT = 0; pl.action = null; pl.reloadT = 0; pl.camPitch = 0; for (let i = 0; i < 40; i++) { r.update(1 / 60); I.endFrame(); } };
    window.__shot = (side) => { const pl = r.player, cam = a.gfx.camera; const yaw = pl.h.yaw + (side ? Math.PI / 2 : Math.PI * 0.82); cam.position.set(pl.pos.x + Math.sin(yaw) * 4.2, pl.pos.y + 0.9, pl.pos.z + Math.cos(yaw) * 4.2); cam.lookAt(pl.pos.x, pl.pos.y + 0.35, pl.pos.z); cam.fov = 40; cam.updateProjectionMatrix(); a.gfx.render(0.0001, pl.pos); }; });
  const run = async (name, steps, setSrc, lim = {}) => { await p.evaluate(() => window.__reset()); const r = await p.evaluate(({ steps, setSrc }) => window.__probe(steps, new Function('I', 'pl', 'i', setSrc)), { steps, setSrc }); if (SHOTS) { await p.evaluate(() => window.__shot(true)); await p.screenshot({ path: `${out}/anim_${name}.png`, clip: { x: 226, y: 0, width: 400, height: 393 } }); }
    const bad = []; if (r.switches > (lim.switches ?? 3)) bad.push('animation switched ' + r.switches + ' times'); if (r.sprintFlips > (lim.flips ?? 2)) bad.push('sprint flipped ' + r.sprintFlips + ' times'); if (r.maxPop > (lim.pop ?? 0.11)) bad.push('limb pop ' + r.maxPop + ' m in one frame (' + r.popAt + ')'); if (r.weights[0] < 0.97 || r.weights[1] > 1.03) bad.push('blend weights sum ' + r.weights.join('..')); if (r.minY < (lim.minY ?? 0.35)) bad.push('hips sink to ' + r.minY);
    ok(!bad.length, name, bad.length ? { bad, seq: r.seq.slice(0, 14), stamina: r.stamina } : { anim: r.anim, switches: r.switches, pop: r.maxPop, hipsY: [r.minY, r.maxY], speed: r.speed }); return r; };
  const fwd = 'I.move.x = 0; I.move.y = -1;';
  await run('idle_rifle', 240, '');
  await run('walk', 240, 'I.move.x = 0; I.move.y = -0.5;');
  await run('run', 240, fwd);
  await run('sprint_fresh', 300, fwd + 'I.autoSprint = true;');
  await run('sprint_until_exhausted_stick', 1500, fwd + 'I.autoSprint = true;', { switches: 8, flips: 6 });
  await run('sprint_until_exhausted_toggle', 1500, fwd + 'if (i === 0) I.toggles.sprint = true;', { switches: 5, flips: 4 });
  await run('sprint_until_exhausted_keyboard', 1500, fwd + 'I.kbSprint = true;', { switches: 8, flips: 6 });
  await run('stick_wobble_walk_run', 600, 'I.move.x = 0; I.move.y = -(0.55 + 0.12 * Math.sin(i * 0.9));', { switches: 4 });
  await run('stick_circle', 600, 'I.move.x = Math.sin(i * 0.05); I.move.y = -Math.cos(i * 0.05);', { switches: 4 });
  await run('start_stop_fast', 600, 'const on = (i % 24) < 12; I.move.x = 0; I.move.y = on ? -1 : 0;', { switches: 60, pop: 0.09 });
  await run('crouch_idle', 240, 'I.toggles.crouch = true;');
  await run('crouch_walk', 300, fwd + 'I.toggles.crouch = true;');
  await run('crouch_toggle_while_running', 600, fwd + 'I.toggles.crouch = (i % 120) >= 60;', { switches: 16 });
  await run('aim_idle', 240, 'I.toggles.aim = true;');
  await run('aim_walk_forward', 300, fwd + 'I.toggles.aim = true;');
  await run('aim_walk_backward', 300, 'I.move.x = 0; I.move.y = 1; I.toggles.aim = true;');
  await run('aim_strafe', 300, 'I.move.x = 1; I.move.y = 0; I.toggles.aim = true;');
  await run('aim_strafe_diagonal_back', 300, 'I.move.x = 0.75; I.move.y = 0.66; I.toggles.aim = true;', { switches: 4 });
  await run('aim_circle', 600, 'I.move.x = Math.sin(i * 0.05); I.move.y = -Math.cos(i * 0.05); I.toggles.aim = true;', { switches: 8 });
  await run('look_up_down_aiming', 300, 'I.toggles.aim = true; I.lookY = 0.03 * Math.cos(i * 0.06);');
  await run('fire_auto_running', 300, fwd + 'I.held.fire = (i > 60 && i < 200);', { switches: 5 });
  await run('reload_running', 400, fwd + 'if (i === 30) { pl.weapon.mag = 3; I.pressed.reload = true; }');
  await run('swap_to_pistol_idle', 300, 'if (i === 30) I.pressed.swap = true;', { pop: 0.2 });
  await run('pistol_run', 300, fwd);
  await run('pistol_crouch_walk', 300, fwd + 'I.toggles.crouch = true;');
  await run('pistol_aim_backward', 300, 'I.move.x = 0; I.move.y = 1; I.toggles.aim = true;');
  await run('heal_while_walking', 400, fwd + 'if (i === 30) { pl.hp = pl.maxHp - 50; pl.bleed = 1; I.pressed.heal = true; }', { switches: 5 });
  await run('unarmed_swap_back', 200, 'if (i === 10) I.pressed.swap = true;', { pop: 0.2 });
  await run('hit_flinch_running', 300, fwd + 'if (i % 50 === 20) pl.h.flinch();');
  await run('turn_around_fast', 300, 'const s = Math.floor(i / 40) % 4; I.move.x = [0, 1, 0, -1][s]; I.move.y = [-1, 0, 1, 0][s];', { switches: 4 });
  // downed pose (co-op) and death
  await p.evaluate(() => window.__reset()); let r = await p.evaluate(() => window.__probe(200, (I, pl, i) => { if (i === 0) { window.__coop = window.__app.raid.coop; window.__app.raid.coop = null; } if (i === 20) { pl.downed = true; pl.downT = 99; } })); if (SHOTS) { await p.evaluate(() => window.__shot(true)); await p.screenshot({ path: `${out}/anim_downed.png`, clip: { x: 226, y: 0, width: 400, height: 393 } }); }
  ok(r.weights[0] > 0.97 && r.minY > 0.15, 'downed pose', { anim: r.anim, pop: r.maxPop, hipsY: [r.minY, r.maxY], w: r.weights });
  await p.evaluate(() => { const pl = window.__app.raid.player; window.__app.raid.coop = window.__coop; pl.crouch = false; pl.downed = false; pl.h.downed = false; window.__reset(); });
  r = await p.evaluate(() => { const a = window.__app, pl = a.raid.player, h = pl.h; h.die(); const res = []; for (let i = 0; i < 240; i++) { h.update(1 / 60); if (i % 60 === 59) { h.root.updateMatrixWorld(true); const v = new window.__dbg.THREE.Vector3(); h.bones.hips.getWorldPosition(v); res.push(+(v.y - pl.pos.y).toFixed(2)); } } let ws = 0; for (const k in h.actions) if (h.actions[k].isRunning() || h.actions[k].paused) ws += h.actions[k].getEffectiveWeight(); return { hips: res, anim: h.anim, ws: +ws.toFixed(2) }; });
  if (SHOTS) { await p.evaluate(() => window.__shot(true)); await p.screenshot({ path: `${out}/anim_death.png`, clip: { x: 226, y: 0, width: 400, height: 393 } }); }
  ok(r.anim === 'death' && r.hips[3] < 0.6 && Math.abs(r.hips[3] - r.hips[2]) < 0.02, 'death: falls and stays down', r);
  ok(!errs.length, 'no console errors', errs.slice(0, 5));
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('TEST CRASH', e); process.exit(2); });
