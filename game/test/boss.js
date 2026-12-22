// Raid bosses, alien tech and the one great map: node boss.js (serve game/public on PORT)
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8099; let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra).slice(0, 400) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 852, height: 480 } }); const errs = []; p.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 400)));
  await p.goto(`http://localhost:${PORT}/index.html?p=boss${Date.now() % 100000}`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 });
  const title = await p.evaluate(() => document.body.textContent); ok(/HQ DEFENSE/.test(title) && !/FREE ROAM|OPEN WORLD/.test(title), 'the title offers HQ DEFENSE (and RAID when the server is up), not the old names', /RAID/.test(title));
  await p.evaluate(() => { const a = window.__app; a.save.reset(); a.save.data.roam = { xp: 99999, stash: { lens: 3, coil: 3, heart: 3, elec: 40, cloth: 40, scrap: 60, shard: 20 } }; a.deployRoam({}); });
  await p.waitForFunction(() => window.__app.mode === 'raid', null, { timeout: 300000 }); await p.waitForTimeout(800);
  const r = await p.evaluate(async () => { const a = window.__app, r = a.raid, pl = r.player, W = r.world, o = r.ow; a.mode = 'probe'; for (const e of [...r.rivals, ...r.drones]) e.update = () => {};
    const out = { map: r.def.name, size: W.S, regs: Object.keys(W.regs || {}), plan: o.plan.map((q) => q.boss || q.type), slots0: pl.slots };
    const cnt = {}; for (const B of W.buildings) { const k = W.biomeAt(B.x, B.z); cnt[k] = (cnt[k] || 0) + 1; } out.cnt = cnt;
    const mats = {}; for (const c of W.loot) for (const it of c.items) if (['rebar', 'timber', 'alloy'].includes(it.id)) mats[W.biomeAt(c.x, c.z) + ':' + it.id] = 1; out.mats = Object.keys(mats).sort();
    const T = (await new Promise((res) => { const iv = setInterval(() => { if (r.tripods[0]) { clearInterval(iv); res(r.tripods[0].constructor); } else { r.timeLeft -= 30; r.update(1 / 30); a.input.endFrame(); } }, 1); }));
    for (const t of r.tripods) t.dispose(); r.tripods.length = 0; o.plan.length = 0;
    const n = W.nodes[Math.floor(W.nodes.length / 2)]; const mk = (boss, id) => { const t = new T(r, { x: n.x, z: n.z, links: [] }, { id, boss }); t._see = () => 0; t.update = () => {}; r.tripods.push(t); return t; };
    const base = mk(undefined, 1), col = mk('colossus', 2), rea = mk('reaper', 3), sto = mk('stormwalker', 4);
    out.v = [base, col, rea, sto].map((t) => ({ k: t.k, hp: t.maxHp, type: t.type, name: t.bossName, radK: t.radK, tinted: (t.tintMats || []).length }));
    // radiation: 22 m from a Stormwalker burns, 22 m from an ordinary machine does not
    const rad = (t, d) => { for (const q of r.tripods) q.pos.x = 9999; t.pos.x = n.x; pl.hp = pl.maxHp = 100; pl.dead = false; pl.pos.set(n.x + d, 0, n.z); pl.update = () => {}; const h = pl.hp; for (let i = 0; i < 60; i++) { r.update(1 / 30); a.input.endFrame(); } return Math.round((h - pl.hp) * 10) / 10; };
    out.rad = { base: rad(base, 22), storm: rad(sto, 22) };
    // kill each boss: the wreck holds its alien tech
    out.drops = []; const xp0 = o.prog.d.xp; for (const [t, id] of [[col, 'lens'], [rea, 'coil'], [sto, 'heart']]) { const n0 = W.loot.length; for (const q of r.tripods) q.pos.x = 9999; t.pos.x = n.x; pl.pos.set(n.x + 60, 0, n.z); delete t.update; t.die(); for (let i = 0; i < 300 && W.loot.length === n0; i++) { r.update(1 / 30); a.input.endFrame(); } const c = W.loot.slice(n0).find((q) => q.items.some((it) => it.id === id)); out.drops.push({ id, state: t.state, got: !!c, items: c ? c.items.map((it) => it.id + 'x' + it.n).join(',') : '', mark: c ? c.markLabel : '' }); }
    out.xp = o.prog.d.xp - xp0; out.bossStat = o.prog.d.stats.boss; out.banner = document.body.textContent.match(/THE [A-Z]+ FALLS/) ? 1 : 0;
    // alien tech at the HQ
    const up = async (k) => { const z = await o.api.call('up', { k }); if (z.squad) o.setSquad(z.squad); return z.err || o.up(k); };
    out.up = { lance: await up('lance'), shroud: await up('shroud'), harness: await up('harness'), lance2: await up('lance') }; out.tech = { mach: pl.machMul, rad: pl.radMul, slots: pl.slots }; out.stash = { lens: o.squad.stash.lens || 0, coil: o.squad.stash.coil || 0, heart: o.squad.stash.heart || 0 };
    const hp0 = base.hp; base.pos.x = n.x; pl.pos.set(n.x + 40, 0, n.z); out.shroudRad = rad(mk('stormwalker', 9), 22); return out; });
  console.log(JSON.stringify(r));
  ok(r.map === 'The Harrow Reach' && r.size >= 800 && r.regs.join() === 'suburb,forest,mountain', 'one map, three districts, ' + r.size + ' m across', r.cnt);
  ok(r.cnt.suburb > 60 && r.cnt.forest > 60 && r.cnt.mountain > 60, 'each district has its own buildings to go through', r.cnt);
  ok(r.mats.join() === 'forest:timber,mountain:alloy,suburb:rebar', 'each district is the only place to find its defence material', r.mats);
  ok(r.plan.filter((q) => ['colossus', 'reaper', 'stormwalker'].includes(q)).length >= 2, 'raid bosses are on the schedule', r.plan);
  ok(r.v[1].k > 1.4 && r.v[1].hp > 3 * r.v[0].hp && r.v[1].type === 'pyre' && r.v[2].type === 'gleaner' && r.v[2].hp > 2 * r.v[0].hp && r.v[3].radK > 2 && r.v.slice(1).every((v) => v.name && v.tinted > 0), 'three variants: bigger, tougher, named, in their own colours', r.v);
  ok(r.rad.base === 0 && r.rad.storm > 3, 'the Stormwalker poisons the ground far further out than an ordinary machine', r.rad);
  ok(r.drops.every((d) => d.state === 'dead' && d.got && /corex1/.test(d.items)) && r.banner, 'each boss leaves its own alien tech (and a core) in a marked wreck', r.drops);
  ok(r.xp >= 1800 && r.bossStat === 3, 'boss kills pay XP and count towards feats', [r.xp, r.bossStat]);
  ok(r.up.lance === 1 && r.up.shroud === 1 && r.up.harness === 1 && r.up.lance2 === 2 && r.stash.lens === 0 && r.stash.coil === 2 && r.stash.heart === 2, 'the HQ builds alien tech out of boss drops', [r.up, r.stash]);
  ok(Math.abs(r.tech.mach - 1.4) < 0.01 && Math.abs(r.tech.rad - 0.65) < 0.01 && r.tech.slots === r.slots0 + 3, 'Heat Lance, Lattice Shroud and Grav Harness take effect at once', r.tech);
  ok(r.shroudRad > 0 && r.shroudRad < r.rad.storm * 0.75, 'the Shroud cuts radiation', [r.rad.storm, r.shroudRad]);
  // ---- staged boss fights: leg armour, the core window, regrowth and temper, what guests are sent, and ordinary machines left alone
  const s = await p.evaluate(() => { const a = window.__app, r = a.raid, pl = r.player, W = r.world, A = a.audio; const T = r.tripods[0].constructor; for (const t of r.tripods) t.dispose(); r.tripods.length = 0;
    const n = W.nodes[Math.floor(W.nodes.length / 2)], V = pl.pos.constructor, AMR = { tripodMul: 1 }, CARB = { tripodMul: 0.06 }, out = {}; let horns = 0, thuds = 0, clangs = 0; const h0 = A.horn.bind(A), t0 = A.thud.bind(A), c0 = A.clang.bind(A); A.horn = (...x) => { horns++; return h0(...x); }; A.thud = (...x) => { thuds++; return t0(...x); }; A.clang = (...x) => { clangs++; return c0(...x); };
    const mk = (boss, id, dx) => { const t = new T(r, { x: n.x + dx, z: n.z, links: [] }, { id, boss }); t._see = () => 0; r.tripods.push(t); return t; }, step = (k) => { for (let i = 0; i < k; i++) { r.update(1 / 30); a.input.endFrame(); } };
    pl.hp = pl.maxHp = 100; pl.dead = false; pl.indoor = null; pl.pos.set(n.x + 70, 0, n.z); const base = mk(undefined, 31, 400), col = mk('colossus', 32, 0); step(30);
    const leg = (t, i) => t.legs[i].ch.pts[8].clone(), ray = (t, i) => { const q = leg(t, i), dx = q.x - t.pos.x, dz = q.z - t.pos.z, dl = Math.hypot(dx, dz) || 1, o = new V(q.x - dz / dl * 30, q.y, q.z + dx / dl * 30); return /* across the knee, side-on, so the shot cannot go on into the hull behind it */ t.rayHit(o, q.clone().sub(o).normalize(), 200); };
    // an ordinary machine: no armour, no stages, the same damage as ever, and bullets still pass between its legs
    out.base = { arm: base.arm === undefined && base.armour === undefined && base.phase === undefined, hull: base.hit(base.pos.clone(), 260, AMR), hp: base.maxHp - base.hp, legRay: ray(base, 0), rage: base.rage, bar: !document.getElementById('bossbar') || document.getElementById('bossbar').textContent.includes('COLOSSUS') };
    out.arrive = { horns, bar: (document.getElementById('bossbar') || {}).textContent || '' };
    // sealed: the hull takes a tenth; a leg hit chips armour and costs it no health
    out.sealed = { armMax: col.armMax, hull: col.hit(col.pos.clone(), 260, AMR), legRay: ray(col, 0) > 0, bands0: col.armour.shown.slice() }; const hp1 = col.hp; out.sealed.chip = col.hit(leg(col, 0), 30, CARB); out.sealed.arm = col.armMax - col.arm[0]; out.sealed.hpSame = col.hp === hp1; out.sealed.clangs = clangs;
    col.hit(leg(col, 0), 130, AMR); step(2); out.sealed.bandsMid = col.armour.shown.slice(); col.hit(leg(col, 0), 260, AMR); step(2); out.strip1 = { arm: col.arm.slice(), bands: col.armour.shown.slice(), state: col.state, core: col.core };
    // the second leg: it kneels and the core opens
    const cycle = () => { const o = { ph0: col.phase }; for (let i = 0; i < 3 && col.core <= 0; i++) { if (col.arm[i] <= 0) continue; for (let j = 0; j < 4 && col.arm[i] > 0; j++) col.hit(leg(col, i), 260, AMR); } step(20); o.state = col.state; o.win = Math.round(col.core * 10) / 10; o.coreVis = col.coreM.visible; o.bar = document.getElementById('bossbar').textContent;
      const cp = () => new V(col.pos.x, col.pos.y - 3 * col.k, col.pos.z), hp = col.hp; o.hits = []; for (let i = 0; i < 4 && col.state !== 'dead'; i++) o.hits.push(col.hit(cp(), 260, AMR)); o.took = hp - col.hp; o.snap = col.netBoss ? col.netBoss() : null;
      if (col.state === 'dead') return o; pl.hp = 100; pl.pos.set(col.pos.x + 8, 0, col.pos.z); pl.indoor = null; const d0 = r.drones.length; for (let i = 0; i < 200 && col.core > 0; i++) step(1); o.slam = 100 - pl.hp; pl.hp = 100; pl.pos.set(col.pos.x + 70, 0, col.pos.z); step(2); o.ph1 = col.phase; o.rage = col.rage; o.arm = col.arm.slice(); o.state1 = col.state; o.drones = r.drones.length - d0; return o; };
    out.c1 = cycle();
    // what a guest is sent: five numbers on the end of the row, enough to rebuild armour, stage and the open core on its own copy
    { for (let i = 0; i < 3; i++) for (let j = 0; j < 4 && col.arm[i] > 0 && col.core <= 0; j++) col.hit(leg(col, i), 260, AMR); step(5); const pp = mk('colossus', 77, 200); pp.puppet = true; const row = [77, pp.pos.x, pp.pos.z, 0, 4, 0, Math.round(col.hp), 0, 0, 0, 0, 0, 0, 0, 0, ...col.netBoss()]; pp.netS = row; step(3);
      out.guest = { rowLen: row.length, arm: pp.arm.slice(), hostArm: col.arm.map(Math.round), phase: pp.phase, core: pp.core > 0, coreVis: pp.coreM.visible, state: pp.state, hit: pp.hit(leg(pp, 0), 260, AMR), coreRay: pp.rayHit(new V(pp.pos.x, 0, pp.pos.z + 1), new V(0, 1, 0), 200) > 0 };
      T.felled(r, { k: 'bossdown', id: 77, n: 'Wren<b>' }); out.guest.felled = pp.felledBy; const rea = mk('reaper', 78, 300), rp = mk('reaper', 79, 320); rp.puppet = true; rea.arm[1] = 0; rea.phase = 2; const rr = [79, rp.pos.x, rp.pos.z, 0, 0, 0, rea.hp, 0, 0, 0, 0, 0, 0, 0, 0, ...rea.netExtra(() => 0), ...rea.netBoss()]; rp.netS = rr; step(3); out.guest.reaper = { rowLen: rr.length, arm: rp.arm.slice(), phase: rp.phase, bands: rp.armour.shown.slice() };
      for (const t of [pp, rea, rp]) { t.dispose(); r.tripods.splice(r.tripods.indexOf(t), 1); } }
    out.c2 = cycle(); out.c3 = cycle(); step(5); out.end = { state: col.state, hp: Math.round(col.hp), felled: col.felledBy, banner: (document.body.textContent.match(/Felled by [^.]+/) || [''])[0], horns, thuds };
    const th = thuds; col._footfall(new V(col.pos.x + 9, 0, col.pos.z)); out.step = { boss: thuds - th }; const th2 = thuds; base._footfall(new V(base.pos.x + 9, 0, base.pos.z)); out.step.base = thuds - th2; A.horn = h0; A.thud = t0; A.clang = c0; return out; });
  console.log(JSON.stringify(s));
  ok(s.base.arm && s.base.hull === 130 && s.base.hp === 130 && s.base.legRay === -1 && s.base.rage === 0, 'an ordinary Tripod is unchanged: no armour, no stages, full hull damage, legs a bullet passes', s.base);
  ok(s.arrive.horns >= 1 && s.arrive.bar === 'THE COLOSSUS · ISEALED · STRIP 2 LEGS', 'a boss sounds its horn on arrival and shows a boss bar: name, stage, sealed', s.arrive);
  ok(s.sealed.armMax === 280 && Math.abs(s.sealed.hull - 13) < 0.01 && s.sealed.legRay && s.sealed.hpSame && Math.abs(s.sealed.arm - 10.26) < 0.01 && s.sealed.clangs >= 1, 'sealed: the hull takes a tenth, a leg hit chips armour (with its own sound) and costs no health', s.sealed);
  ok(s.sealed.bands0.join() === '6,6,6' && s.sealed.bandsMid[0] < 6 && s.sealed.bandsMid[0] > 0 && s.strip1.bands[0] === 0 && s.strip1.arm[0] === 0 && s.strip1.state !== 'stunned' && !s.strip1.core, 'armour bands are shed as a leg is shot; one bare leg does not bring it down', [s.sealed.bandsMid, s.strip1]);
  ok(s.c1.state === 'stunned' && s.c1.win > 12 && s.c1.coreVis && /CORE OPEN/.test(s.c1.bar), 'two legs stripped: it kneels and the core opens for about twelve seconds', s.c1);
  ok(s.c1.hits[0] === 1040 && s.c1.hits[3] === 0 && s.c1.took === 3120 && s.c1.took < 7000 * 0.5, 'the core takes full damage, and shuts once a kneeling has cost it its cap', s.c1.hits);
  ok(s.c1.ph1 === 2 && s.c1.rage === 1 && s.c1.arm.filter((v) => v === 168).length === 2 && s.c1.state1 !== 'stunned' && s.c1.slam > 5 && s.c1.drones === 1, 'it rises with a slam, regrows 60% plating on the stripped legs, a stage angrier, and drops a Lantern', s.c1);
  ok(s.guest.rowLen === 20 && s.guest.arm.join() === s.guest.hostArm.join() && s.guest.phase === 2 && s.guest.core && s.guest.coreVis && s.guest.state === 'stunned' && s.guest.hit === 0 && s.guest.coreRay && s.guest.felled === 'Wrenb', 'a guest rebuilds armour, stage and the open core from the snapshot row; its hits go to the host', s.guest);
  ok(s.guest.reaper.rowLen === 34 && s.guest.reaper.arm[1] === 0 && s.guest.reaper.phase === 2 && s.guest.reaper.bands[1] === 0, 'a collector boss carries the same fields after its own', s.guest.reaper);
  ok(s.c2.ph0 === 2 && s.c2.ph1 === 3 && s.c2.win < s.c1.win && s.c3.ph0 === 3 && s.end.state === 'dead' && /Felled by /.test(s.end.banner) && s.end.felled, 'three kneelings bring it down, and the raid is told who felled it', [s.c2, s.c3, s.end]);
  ok(s.step.boss === 1 && s.step.base === 0 && s.end.horns >= 6, 'a boss has its own heavy footfall and horn; an ordinary machine does not', [s.step, s.end.horns]);
  // ---- over the wire: two tabs in one raid (BroadcastChannel). The guest strips the legs and hits the core on its own copy; the host's boss answers
  await b.close(); const b2 = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
  { const ctx = await b2.newContext({ viewport: { width: 852, height: 393 } }); const mk = async (nm) => { const q = await ctx.newPage(); q.on('pageerror', (e) => errs.push(nm + ' ' + (e.stack || e.message).slice(0, 400))); await q.goto(`http://localhost:${PORT}/index.html?p=${nm}${Date.now() % 100000}`); await q.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 }); await q.evaluate(() => { window.__app.save.reset(); window.__app.gfx.setQuality(0); }); return q; };
    const H = await mk('bh'), G = await mk('bg'), Wt = (q, f, a2, t = 60000) => q.waitForFunction(f, a2, { timeout: t, polling: 100 });
    await H.evaluate(() => { const a = window.__app; a.save.data.started = true; a.deploy(window.__dbg.MISSIONS[1]); }); await Wt(H, () => window.__app.mode === 'raid', null, 300000);
    await Wt(G, () => document.getElementById('coop').classList.contains('go')); await G.click('#coop'); await Wt(G, () => window.__app.mode === 'raid' && window.__app.raid.coop && window.__app.raid.coop.ready, null, 300000); await Wt(H, () => window.__app.raid.coop.list.length === 1);
    await H.evaluate(() => { const r = window.__app.raid, T = r.tripods[0].constructor, pl = r.player; for (const t of r.tripods) t._see = () => 0; pl.maxHp = pl.hp = 900; const t = new T(r, { x: pl.pos.x + 90, z: pl.pos.z + 40, links: [] }, { id: 60, boss: 'colossus' }); t._see = () => 0; r.tripods.push(t); r.coop.sendLate(t, 't'); window.__b = t; });
    await Wt(G, () => { const t = window.__app.raid.tripods.find((q) => q.id === 60); if (t && t.netS) { window.__b = t; window.__app.raid.player.maxHp = window.__app.raid.player.hp = 900; } return !!window.__b; });
    const g0 = await G.evaluate(() => { const t = window.__b; return { puppet: t.puppet, variant: t.variant, arm: t.arm.slice(), row: t.netS.length }; });
    const shoot = (i, k) => G.evaluate(([i, k]) => { const r = window.__app.raid, t = window.__b, q = i < 0 ? { x: t.pos.x, y: t.pos.y - 3 * t.k, z: t.pos.z } : t.legs[i].ch.pts[8]; for (let j = 0; j < k; j++) r.coop.send('hit', { k: 't', id: 60, dmg: 260, p: [q.x, q.y, q.z], h: 0, w: 'amr' }, r.coop.hostPeer); }, [i, k]);
    const legAt = (q) => q.evaluate(() => window.__b.legs.map((L) => { const v = L.ch.pts[8]; return [v.x, v.y, v.z]; })); let off = 99; for (let i = 0; i < 40 && off > 4; i++) { await H.waitForTimeout(500); const lh = await legAt(H), lg = await legAt(G); off = Math.max(...lh.map((v, j) => Math.hypot(v[0] - lg[j][0], v[1] - lg[j][1], v[2] - lg[j][2]))); }
    ok(off <= 4, 'co-op: the guest\'s copy stands as the host\'s does (legs within 4 m), so a leg shot there is the same leg here', Math.round(off * 10) / 10);
    await shoot(0, 2); await Wt(H, () => window.__b.arm[0] === 0); await Wt(G, () => window.__b.arm[0] === 0 && window.__b.armour.shown[0] === 0);
    const g1 = await G.evaluate(() => ({ arm: window.__b.arm.slice(), state: window.__b.state, core: window.__b.core })); await shoot(1, 2); await Wt(H, () => window.__b.core > 0 && window.__b.state === 'stunned'); await Wt(G, () => window.__b.core > 0 && window.__b.state === 'stunned' && window.__b.coreM.visible);
    const hp0 = await H.evaluate(() => window.__b.hp); await shoot(-1, 1); await Wt(H, (h) => window.__b.hp < h, hp0); const h1 = await H.evaluate(() => ({ lost: Math.round(window.__b.maxHp - window.__b.hp), by: !!(window.__b.lastHit && window.__b.lastHit.remote), phase: window.__b.phase }));
    await H.evaluate(() => { const t = window.__b; t.coreHit = t.coreCap; }); await Wt(H, () => window.__b.core <= 0 && window.__b.phase === 2, null, 30000); await Wt(G, () => window.__b.core <= 0 && window.__b.phase === 2 && window.__b.arm[0] === 168, null, 30000);
    const g2 = await G.evaluate(() => ({ arm: window.__b.arm.slice(), phase: window.__b.phase, state: window.__b.state, bands: window.__b.armour.shown.slice() })); await H.evaluate(() => window.__b.die()); await Wt(G, () => window.__b.state === 'dead');
    console.log(JSON.stringify({ g0, g1, h1, g2 }));
    ok(g0.puppet && g0.variant === 'colossus' && g0.arm.join() === '280,280,280' && g0.row === 21, 'co-op: the guest gets the boss as a puppet with its armour (and after it the one presence-flag field) on the end of the snapshot row', g0);
    ok(g1.arm.join() === '0,280,280' && g1.state !== 'stunned' && h1.lost >= 1040 && h1.by, 'co-op: the guest\'s reported hits strip a leg and wound the open core on the host, credited to the guest', [g1, h1]);
    ok(g2.phase === 2 && g2.arm.join() === '168,168,280' && g2.bands[0] > 0 && g2.bands[0] < 6 && g2.state !== 'stunned', 'co-op: the guest sees it rise, regrow and go up a stage', g2); }
  await b2.close();
  console.log('errors:', errs.length ? errs : 'none'); if (errs.length) fails++; console.log(fails ? fails + ' FAILED' : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
