// Objective guidance: no floating markers for places and things; the compass line names what is ahead and how far.
// node markers.js (serve game/public on PORT)
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8099; let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra).slice(0, 300) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 852, height: 480 } }); const errs = []; p.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 400)));
  await p.goto(`http://localhost:${PORT}/index.html?p=mk${Date.now() % 100000}`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 });
  await p.evaluate(() => { const a = window.__app; a.save.reset(); const S = a.save.data; S.started = true; S.equip.w1 = 'w_carbine'; a.deploy(window.__dbg.MISSIONS[1]); });
  await p.waitForFunction(() => window.__app.mode === 'raid', null, { timeout: 300000 }); await p.waitForTimeout(800);
  const r = await p.evaluate(() => { const a = window.__app, R = a.raid, pl = R.player, H = a.hud; a.mode = 'probe'; for (const e of [...R.tripods, ...R.rivals, ...R.drones]) e.update = () => {};
    const step = (n) => { for (let i = 0; i < n; i++) { R.update(1 / 30); a.input.endFrame(); } }; const vis = () => H.marks.filter((m) => !m.classList.contains('hidden')).map((m) => m.textContent);
    const st = R.currentStep(); const t0 = R.questTargets(); const o = t0.find((t) => t.c === 'obj'); const res = { step: st && st.type, n: t0.length, label: o && o.label };
    const face = (t) => { pl.camYaw = Math.atan2(t.x - pl.pos.x, t.z - pl.pos.z); pl.h.yaw = pl.camYaw; };
    const q0 = R.questTargets; face(o); step(30); res.floatAhead = vis(); res.ahead = H.$.guide.textContent; res.dist = Math.round(Math.hypot(o.x - pl.pos.x, o.z - pl.pos.z));
    R.questTargets = () => [o]; H.tgT = 0; /* (one objective, so the layout cannot put another straight ahead) */ pl.camYaw += 1.2; step(30); res.left = H.$.guide.textContent; pl.camYaw -= 2.4; step(30); res.right = H.$.guide.textContent; pl.camYaw += 1.2 + Math.PI; step(30); res.behind = H.$.guide.textContent; R.questTargets = q0; H.tgT = 0;
    // the collect targets do not hop while the player moves about
    const ids = () => R.questTargets().filter((t) => t.c === 'obj').map((t) => t.x.toFixed(1) + ',' + t.z.toFixed(1)).join('|'); const a0 = ids(); let same = true; const px = pl.pos.x, pz = pl.pos.z;
    for (let k = 0; k < 12; k++) { pl.pos.x = px + Math.cos(k) * 60; pl.pos.z = pz + Math.sin(k) * 60; if (ids() !== a0) same = false; } pl.pos.x = px; pl.pos.z = pz; res.same = same; res.a0 = a0;
    // a person still gets a tag
    const q = R.questTargets; R.questTargets = () => [...Array.from({ length: 14 }, (_, k) => ({ x: pl.pos.x + 40 + k, z: pl.pos.z, y: 1, label: 'Crate', c: 'obj' })), { x: pl.pos.x + Math.sin(pl.camYaw) * 12, z: pl.pos.z + Math.cos(pl.camYaw) * 12, y: 2.1, label: 'Runner', c: 'ex', who: 1 }]; /* fourteen objectives listed before the runner */ H.tgT = 0; step(2); /* no draw at all in probe mode: the tag must not need one */ /* real frames: only a render turns the camera */ res.person = vis(); R.questTargets = q; H.tgT = 0;
    // walking where the guide says gets there
    const t = R.questTargets().find((x) => x.c === 'obj'); pl.pos.set(t.x + 30, 0, t.z + 18); face(t); step(20); const m = /(\d+) m/.exec(H.$.guide.textContent); res.near = m ? +m[1] : -1; res.nearTrue = Math.round(Math.hypot(t.x - pl.pos.x, t.z - pl.pos.z)); res.nearTxt = H.$.guide.textContent;
    return res; });
  ok(r.n > 0 && r.label, 'the mission has an objective to point at', [r.step, r.n, r.label]);
  ok(r.floatAhead.length === 0, 'no floating marker for a place or a thing, even when it is straight ahead', r.floatAhead);
  ok(r.ahead.startsWith('▲') && r.ahead.includes(r.label) && r.ahead.includes(r.dist + ' m'), 'facing it, the compass line names it and gives the distance', [r.ahead, r.dist]);
  ok(r.left.endsWith('▶') && r.right.startsWith('◀') && r.behind.startsWith('▼'), 'turned away, it says which way to turn', [r.left, r.right, r.behind]);
  ok(r.same, 'the objective marks stay on the same containers as the player moves', r.a0);
  ok(r.person.length === 1 && r.person[0].includes('Runner'), 'a crewmate still carries a floating tag', r.person);
  ok(Math.abs(r.near - r.nearTrue) <= 1 && r.nearTxt.startsWith('▲'), 'the distance shown is the true distance to the objective', [r.nearTxt, r.nearTrue]);
  console.log('errors:', errs.length ? errs : 'none'); console.log(fails || errs.length ? 'FAILED' : 'ALL PASS'); await b.close(); process.exit(fails || errs.length ? 1 : 0);
})();
