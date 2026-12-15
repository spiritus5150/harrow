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
  console.log('errors:', errs.length ? errs : 'none'); if (errs.length) fails++; console.log(fails ? fails + ' FAILED' : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
