// Free roam: two tabs on the localhost co-op transport, no server. Usage: node roam.js (serve game/public on 8099)
const { chromium, devices } = require('playwright');
const PORT = process.env.PORT || 8099; const out = process.env.OUT || '/tmp';
let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
  const ctx = await b.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, userAgent: devices['iPhone 15 Pro'].userAgent });
  const errs = []; const mk = async (n) => { const p = await ctx.newPage(); p.on('console', (m) => { if ((m.type() === 'error' || /net handler/.test(m.text())) && !/404|WebSocket/.test(m.text())) errs.push(n + ': ' + m.text().slice(0, 300)); }); p.on('pageerror', (e) => errs.push(n + ' PAGEERROR ' + (e.stack || e.message).slice(0, 600))); await p.goto(`http://localhost:${PORT}/index.html?p=rm${n}`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 }); await p.evaluate(() => { window.__app.save.reset(); window.__app.save.data.roam = null; window.__app.gfx.setQuality(0); }); return p; };
  const A = await mk('a'), B = await mk('b'); const E = (p, f, a) => p.evaluate(f, a);
  const W = (p, f, a, t = 120000) => p.waitForFunction(f, a, { timeout: t, polling: 100 });
  try {
  ok(await E(A, () => /HQ DEFENSE/.test(document.body.textContent) && /RAID/.test(document.body.textContent)), 'the title offers HQ DEFENSE and RAID');
  await A.tap('[data-a="ow"]'); await W(A, () => document.querySelector('.lobby [data-a="go"]')); await A.screenshot({ path: out + '/roam_menu.png' });
  const m0 = await E(A, () => ({ head: document.querySelector('.lobby h4').textContent, locked: [...document.querySelectorAll('.lob-map.lock')].map((b) => b.dataset.map).join(), txt: document.querySelector('.lobby').textContent }));
  ok(/Rank 1 · Stray/.test(m0.head) && m0.locked === '' && /The Harrow Reach/.test(m0.txt) && /0 of 3 districts/.test(m0.txt) && /FEATS/.test(m0.txt), 'the HQ Defense screen shows rank 1, the one map, ranks and feats', m0.head + ' | ' + m0.locked);
  ok(await E(A, () => document.querySelectorAll('.lob-map').length === 1 && document.querySelector('.lob-map.on').dataset.map === 'reach'), 'there is one map to pick');
  await A.tap('.lobby [data-a="go"]'); await W(A, () => window.__app.mode === 'raid', null, 300000);
  const a0 = await E(A, () => { const r = window.__app.raid, o = r.ow; return { roam: o.roam, host: !!r.coop && r.coop.isHost, R: r.rivals.length, plan: o.plan.length, bosses: o.plan.filter((q) => q.boss).length, hqs: r.world.hqs.length, safe: r.player.safe, timer: document.querySelector('#hud').textContent.match(/\d+:\d\d/) ? 1 : 0, w: r.player.weapons.length, ctr: o.contracts.length, pvp: r.coop ? r.coop.max : 0 }; });
  ok(a0.roam && a0.host && a0.R + a0.plan - a0.bosses === 32 && a0.hqs === 4 && a0.safe && a0.w === 1 && a0.ctr === 2, 'it loads with no server: 32 AI planned, safe in the HQ with the free kit and two contracts', a0);
  ok(a0.pvp === 4, 'the crew is capped at four', a0.pvp);
  await W(B, () => document.getElementById('coop').classList.contains('go')); ok(/HQ DEFENSE/.test(await E(B, () => document.getElementById('coop').textContent)), 'a friend in the room gets a JOIN HQ DEFENSE button', await E(B, () => document.getElementById('coop').textContent));
  await B.tap('#coop'); await W(B, () => window.__app.mode === 'raid', null, 300000); await W(B, () => window.__app.raid.coop && window.__app.raid.coop.ready && window.__app.raid.rivals.length > 20, null, 60000);
  const b0 = await E(B, () => { const r = window.__app.raid; return { guest: !r.coop.isHost, R: r.rivals.length, slot: r.ow.slot, seed: r.seed, d: Math.round(Math.hypot(r.player.pos.x - r.ow.hq.spawn.x, r.player.pos.z - r.ow.hq.spawn.z)), mates: r.coop.list.filter((x) => r.ow.mate(x)).length }; });
  const a1 = await E(A, () => { const r = window.__app.raid; return { R: r.rivals.length, slot: r.ow.slot, seed: r.seed }; });
  ok(b0.guest && b0.R === a1.R && b0.slot === a1.slot && b0.seed === a1.seed && b0.d < 12 && b0.mates === 1, 'they join the same world at the same HQ as a crewmate', b0);
  // no friendly fire
  const hp = await E(A, () => window.__app.raid.player.hp);
  await E(B, () => { const r = window.__app.raid, T = window.__dbg.THREE, pl = r.player, t = r.coop.list[0]; pl.pos.set(t.pos.x + 3, 0, t.pos.z); const o = new T.Vector3(pl.pos.x, 1.2, pl.pos.z), d = new T.Vector3(-1, 0, 0); r.fireShot(pl, o, d, { ...pl.weapon.def, dmg: 50 }, 0, o, true); }); await A.waitForTimeout(800);
  ok(await E(A, () => window.__app.raid.player.hp) === hp, 'crewmates cannot shoot each other');
  // personal stash, kept in the save
  await E(A, () => { const p = window.__app.raid.player; p.bag.push({ id: 'scrap', n: 30 }, { id: 'cloth', n: 12 }); window.__app.raid.ow.openStash(); }); await W(A, () => document.querySelector('#dep')); await A.screenshot({ path: out + '/roam_stash.png' }); await A.tap('#dep');
  await W(A, () => window.__app.save.data.roam.stash.scrap === 30);
  const x1 = await E(A, () => { const d = window.__app.save.data.roam; return { xp: d.xp, feat: !!d.feats.bank1, streak: d.streak, map: Object.keys(d.maps).length >= 1, bandage: d.stash.bandage || 0 }; }); ok(x1.xp > 60 && x1.feat && x1.streak === 1 && x1.map && x1.bandage === 2, 'banking found loot pays XP, the first feat and its supplies, and starts the daily streak', x1);
  await E(A, async () => { const o = window.__app.raid.ow; const c = o.stashC; const i = c.items.findIndex((x) => x.id === 'scrap'); await o.stashTake(c, i); await o.storeAll(); }); await A.waitForTimeout(300);
  ok(await E(A, () => window.__app.save.data.roam.xp) === x1.xp, 'taking things out of the stash and putting them back earns nothing');
  await E(A, () => { const r = window.__app.raid; r.ow.credit('scav', r.player); }); ok(await E(A, () => window.__app.save.data.roam.xp) === x1.xp + 15 && await E(A, () => window.__app.save.data.roam.stats.scav) === 1, 'a Scavenger kill pays 15 XP');
  ok(await E(B, () => !window.__app.save.data.roam.stash.scrap), 'STORE EVERYTHING goes into your own stash, not your friend\'s');
  await E(A, () => { window.__app.raid.hud.closePanels(); window.__app.raid.ow.openBench(); }); await W(A, () => document.querySelector('.panel .it:not(.lock)')); await A.tap('.panel .it:not(.lock)'); await W(A, () => Object.keys(window.__app.save.data.roam.up).length === 1); ok(true, 'the workbench builds an upgrade out of it', await E(A, () => window.__app.save.data.roam.up));
  // the compound as a building (hqbuild.js): the host's plan and paint are kept in the save and are what the friend stands in
  await E(A, () => { const o = window.__app.raid.ow, s = window.__app.save.data.roam; s.stash.scrap = (s.stash.scrap || 0) + 8; s.stash.elec = (s.stash.elec || 0) + 4; o.def.baseCall({ a: 'cos', cos: { paint: 3, emblem: 2, sign: 'Roam & Ruin' } }); }); await W(A, () => { const b = window.__app.save.data.roam.base; return b && b.cos.sign === 'Roam & Ruin' && !window.__app.raid.ow.def.busy; }, null, 20000);
  await E(A, () => { const o = window.__app.raid.ow; o.def.baseCall({ a: 'place', m: 'gen', c: 26, r: 1 }); }); await W(A, () => window.__app.save.data.roam.base.plan.some((e) => e.m === 'gen') && !window.__app.raid.ow.def.busy, null, 20000);
  const hb = await E(A, () => { const d = window.__app.raid.ow.def, S = d.me.spec; return { sign: S.decals.some((x) => x.text === 'Roam & Ruin'), gen: !!S.gen, saved: window.__app.save.data.roam.base.cos.paint }; }); ok(hb.sign && hb.gen && hb.saved === 3, 'the compound\'s name, paint and a generator in the yard are built at once and written to the save', hb);
  await W(B, () => { const d = window.__app.raid.ow.def, S = d.me && d.me.spec; return S && S.decals.some((x) => x.text === 'Roam & Ruin') && !!S.gen; }, null, 60000); ok(await E(B, () => !window.__app.save.data.roam.base), 'the friend stands in the host\'s building, and their own save is not touched');
  const gate = await E(A, async () => { const a = window.__app.raid.ow.api, s = window.__app.save.data.roam; s.stash.scrap = 99; s.stash.elec = 99; const k = Object.keys(s.up)[0]; const r = await a.call('up', { k }); return r.err || 'built'; }); ok(/rank 4/.test(gate), 'the second level of an upgrade waits for rank 4', gate);
  await E(A, () => { const r = window.__app.raid; r.ow.credit('tripod', r.player); }); await W(B, () => (window.__app.save.data.roam.stats.tripod || 0) === 1, null, 20000);
  const tx = await E(B, () => { const d = window.__app.save.data.roam; return { xp: d.xp, feat: !!d.feats.tripod1, emp: d.stash.emp || 0 }; }); ok(tx.xp >= 450 && tx.feat && tx.emp === 1, 'a Tripod kill pays the whole crew, with its feat', tx);
  await E(A, () => { const r = window.__app.raid, d = window.__app.save.data.roam; d.xp = 795; r.ow.award('scav', 1); }); await A.waitForTimeout(400);
  ok(await E(A, () => { const o = window.__app.raid.ow; return o.prog.rank === 3 && o.perk.rank === 3; }), 'crossing the line ranks you up mid-outing');
  await E(A, () => window.__app.raid.hud.closePanels());
  // shared contract progress
  await E(A, () => { const o = window.__app.raid.ow; o.progress(o.contracts[0].id, 1); }); await W(B, () => window.__app.raid.ow.contracts[0].have >= 1, null, 20000); ok(true, 'contract progress is shared by the crew');
  // death and respawn
  await E(B, () => { const r = window.__app.raid, p = r.player; p.pos.set(0, 0, 0); p.bag.push({ id: 'jewelry', n: 2 }, { id: 'scrap', n: 4 }); }); await B.waitForTimeout(6500);
  await E(B, () => { const r = window.__app.raid, p = r.player; p.safe = false; p.takeDamage(500, { type: 'bullet', from: r.rivals[0] }); if (p.downed) { p.downed = false; p.h.downed = false; p.hp = 0; p.dead = true; p.h.die(); r.onPlayerDeath({ type: 'bleed' }); } });
  await W(B, () => window.__app.raid.ow.respawnT > 0 || window.__app.raid.player.dead, null, 20000); await W(A, () => window.__app.raid.world.loot.some((l) => l.pb), null, 20000); ok(true, 'a dead runner leaves a pack the crew can see');
  await E(B, () => { window.__app.raid.ow.respawnT = Math.min(window.__app.raid.ow.respawnT, 0.6); }); await W(B, () => !window.__app.raid.player.dead && window.__app.raid.player.safe, null, 40000);
  const rs = await E(B, () => { const r = window.__app.raid, p = r.player; return { hp: p.hp, w: p.weapons.length, bag: p.bag.map((s) => s.id + s.n), over: r.over }; }); ok(rs.hp === 100 && rs.w === 1 && rs.bag.includes('jewelry2') && !rs.over, 'they wake at the HQ with the free kit and the pouch; free roam goes on', rs);
  // events and Tripods (clock pushed forward on the host)
  await E(A, () => { const r = window.__app.raid; r.timeLeft = r.timeTotal - 1300; }); await W(A, () => window.__app.raid.tripods.length >= 2 && window.__app.raid.world.loot.filter((l) => l.mark).length >= 3, null, 60000);
  await W(B, () => window.__app.raid.tripods.length >= 2 && window.__app.raid.world.loot.filter((l) => l.mark).length >= 3, null, 60000); ok(true, 'Tripods walk in and drops land for both', await E(B, () => ({ T: window.__app.raid.tripods.length, sweep: window.__app.raid.sweep })));
  ok(await E(A, () => { const o = window.__app.raid.ow; return o.events.length > 10 && !window.__app.raid.sweep; }), 'drops keep coming and there is no sweep');
  // host leaves through the hatch: banks, friend takes over the AI
  await E(A, () => { const p = window.__app.raid.player; p.bag.push({ id: 'chem', n: 5 }); window.__app.raid.ow.leave(); }); await W(A, () => document.querySelector('.result'), null, 60000); await A.screenshot({ path: out + '/roam_result.png' });
  ok(await E(A, () => /BANKED/.test(document.querySelector('.result h2').textContent) && window.__app.save.data.roam.stash.chem === 5), 'leaving by the hatch banks what you carry');
  await W(B, () => window.__app.raid.coop.isHost && window.__app.raid.rivals.every((v) => !v.puppet), null, 60000); ok(true, 'the friend left behind takes over running the world');
  ok(await E(A, () => /XP this outing\. Rank 3 · Pathfinder \(up from 1\)/.test(document.querySelector('.result').textContent)), 'the result screen reports XP and the new rank');
  await A.tap('.result .x'); await W(A, () => document.querySelector('.lobby [data-a="go"]'), null, 60000); ok(await E(A, () => !!document.querySelector('.lob-map.on')), 'back on the HQ Defense screen');
  await W(A, () => document.getElementById('coop').classList.contains('go'), null, 30000); ok(true, 'from where they can rejoin');
  // a higher-rank host takes a rank-1 friend to a map the friend has not unlocked
  await E(B, () => { window.__app.raid.ow.finish({ ok: false, cause: 'test' }); }); await W(B, () => document.querySelector('.result'), null, 60000); await B.tap('.result .x'); await W(B, () => document.querySelector('.lobby [data-a="go"]'), null, 60000);
  await E(B, () => { const d = window.__app.save.data.roam; d.xp = 0; window.__app.menus.title(); });
  await E(A, () => { window.__app.save.data.roam.xp = 3600; window.__app.menus.roam(); }); await A.screenshot({ path: out + '/roam_menu_r6.png' }); await A.tap('.lobby [data-a="go"]'); await W(A, () => window.__app.mode === 'raid', null, 300000);
  const mt = await E(A, () => { const r = window.__app.raid; return { n: r.def.name, ctr: r.ow.contracts.length, mul: r.ow.mapMul, ai: r.rivals.length + r.ow.plan.filter((q) => !q.boss).length }; }); ok(mt.n === 'The Harrow Reach' && mt.ctr === 3 && mt.mul === 1 && mt.ai === 32, 'a rank-6 runner gets a third contract on the Reach', mt);
  await W(B, () => document.getElementById('coop').classList.contains('go'), null, 30000); await B.tap('#coop'); await W(B, () => window.__app.mode === 'raid', null, 300000); await W(B, () => window.__app.raid.coop && window.__app.raid.coop.ready && window.__app.raid.rivals.length > 20, null, 60000);
  ok(await E(B, () => window.__app.raid.def.name === 'The Harrow Reach' && window.__app.raid.ow.contracts.length === 2), 'a rank-1 friend can join them there (with their own two contracts)');
  } catch (e) { console.log('TEST CRASH', e.stack || e); fails++; }
  console.log('errors:', errs.length ? errs : 'none'); if (errs.length) fails++;
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})();
