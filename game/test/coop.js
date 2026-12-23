// Two-player co-op test: two tabs in one browser context talk over the localhost BroadcastChannel transport.
// Usage: node coop.js   (serve game/public on PORT, default 8099)
const { chromium, devices } = require('playwright');
const PORT = process.env.PORT || 8099; const out = process.env.OUT || '/tmp';
let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
  const ctx = await b.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, userAgent: devices['iPhone 15 Pro'].userAgent });
  const errs = []; const mk = async (n) => { const p = await ctx.newPage(); p.on('console', (m) => { if ((m.type() === 'error' || /net handler/.test(m.text())) && !/404/.test(m.text())) errs.push(n + ': ' + m.text().slice(0, 300)); }); p.on('pageerror', (e) => errs.push(n + ' PAGEERROR ' + (e.stack || e.message).slice(0, 600))); await p.goto(`http://localhost:${PORT}/index.html?p=${n}`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 }); await p.evaluate(() => { window.__app.save.reset(); window.__app.gfx.setQuality(0); }); return p; };
  const A = await mk('a'), B = await mk('b');
  const W = (p, f, a, t = 120000) => p.waitForFunction(f, a, { timeout: t, polling: 100 });
  const wait = (ms) => A.waitForTimeout(ms);
  // both idle: chip shows the other survivor
  await W(A, () => /1 other survivor/.test((document.getElementById('coop') || {}).textContent || ''));
  ok(true, 'title chip shows the other survivor', await A.evaluate(() => document.getElementById('coop').textContent));
  // host deploys
  await A.evaluate(() => { const a = window.__app, S = a.save.data; S.started = true; S.stash = { a556: 200, bandage: 4, emp: 2 }; S.equip.w1 = 'w_carbine'; S.plan = [{ id: 'a556', n: 60 }, { id: 'emp', n: 2 }]; a.deploy(window.__dbg.MISSIONS[1]); });
  await W(A, () => window.__app.mode === 'raid', null, 300000);
  await A.evaluate(() => { const pl = window.__app.raid.player; pl.maxHp = pl.hp = 300; });
  ok(await A.evaluate(() => !!window.__app.raid.coop && window.__app.raid.coop.isHost), 'host raid opens a co-op session');
  await W(B, () => document.getElementById('coop').classList.contains('go'));
  ok(true, 'guest sees JOIN chip', await B.evaluate(() => document.getElementById('coop').textContent));
  await B.screenshot({ path: `${out}/coop_join_chip.png` });
  await B.tap('#coop');
  await W(B, () => window.__app.mode === 'raid', null, 300000);
  const info = (p) => p.evaluate(() => { const r = window.__app.raid, c = r.coop; return { seed: r.seed, host: c && c.isHost, ready: c && c.ready, partner: !!(c && c.partner), failed: !!r.joinFailed, nT: r.tripods.length, nR: r.rivals.length, nD: r.drones.length, loot: JSON.stringify(r.world.loot.filter((l) => !l.dropped).map((l) => [l.kind, Math.round(l.x * 10), Math.round(l.z * 10), l.items.map((i) => i.id + i.n).join()])), use: JSON.stringify(r.useSites.map((u) => [Math.round(u.x), Math.round(u.z)])), ex: JSON.stringify(r.world.extracts.map((e) => [Math.round(e.x), Math.round(e.z)])), step: r.stepI, pos: [r.player.pos.x, r.player.pos.z] }; });
  let a = await info(A), g = await info(B);
  ok(g.ready && !g.host && !g.failed && g.partner, 'guest joined as guest', { ready: g.ready, host: g.host, failed: g.failed });
  ok(a.partner && a.host, 'host has a partner');
  ok(a.seed === g.seed, 'same world seed', [a.seed, g.seed]); ok(a.loot === g.loot && a.loot.length > 50, 'identical loot containers and contents', a.loot.length); ok(a.use === g.use && a.ex === g.ex, 'identical objective sites and extracts');
  ok(a.nT === g.nT && a.nR === g.nR && a.nD === g.nD && a.nT > 0, 'same enemies on both sides', [g.nT, g.nR, g.nD]);
  ok(Math.hypot(a.pos[0] - g.pos[0], a.pos[1] - g.pos[1]) < 6, 'guest spawns beside the host', Math.hypot(a.pos[0] - g.pos[0], a.pos[1] - g.pos[1]));
  // avatars follow
  await B.evaluate(() => { const pl = window.__app.raid.player; pl.maxHp = pl.hp = 300; });
  await wait(1500);
  const far = async (p, q) => { const me = await q.evaluate(() => { const pl = window.__app.raid.player; return [pl.pos.x, pl.pos.z]; }); const seen = await p.evaluate(() => { const pt = window.__app.raid.coop.partner; return pt && pt.net ? [pt.pos.x, pt.pos.z, pt.weaponId, pt.hp] : null; }); return seen ? { d: Math.hypot(me[0] - seen[0], me[1] - seen[1]), w: seen[2], hp: seen[3] } : null; };
  let f1 = await far(A, B), f2 = await far(B, A); ok(f1 && f1.d < 1, 'host sees the guest where the guest is', f1); ok(f2 && f2.d < 1 && f2.w === 'carbine', 'guest sees the host, with weapon', f2);
  // puppets track the host simulation
  await wait(2500);
  const ents = (p) => p.evaluate(() => { const r = window.__app.raid; return { T: r.tripods.map((t) => [t.pos.x, t.pos.z, t.state, t.puppet ? 1 : 0]), R: r.rivals.map((v) => [v.pos.x, v.pos.z, v.dead ? 1 : 0]), time: r.timeLeft }; });
  let ea = await ents(A), eb = await ents(B); const maxd = (x, y) => Math.max(...x.map((t, i) => Math.hypot(t[0] - y[i][0], t[1] - y[i][1])));
  ok(maxd(ea.T, eb.T) < 6, 'guest tripods track host tripods', maxd(ea.T, eb.T)); ok(eb.T.every((t) => t[3]), 'guest tripods are puppets'); ok(maxd(ea.R.filter((r) => !r[2]), eb.R.filter((r) => !r[2])) < 8, 'guest rivals track host rivals', maxd(ea.R, eb.R)); ok(Math.abs(ea.time - eb.time) < 3, 'shared raid clock', [ea.time, eb.time]);
  await B.screenshot({ path: `${out}/coop_guest_view.png` });
  // a rival on the upper floor of a house on the host stands on that floor for the guest too
  const upR = await A.evaluate(() => { const r = window.__app.raid, W = r.world, B = (W.storeys || []).find((q) => q.nav && !q.razed); if (!B) return null; const i = r.rivals.findIndex((x) => !x.dead), v = r.rivals[i], S = W.stairsOf(B), q = S.rooms[0]; window.__up = { v, u: v.update, x: v.pos.x, z: v.pos.z }; v.update = () => {}; v.sB = B; v.goal = null; v.pos.set(q[0], S.y, q[1]); return { i, x: q[0], y: S.y, z: q[1] }; });
  if (!upR) ok(true, 'no house with an upper floor on this map: upstairs check skipped');
  else { await W(B, (u) => { const v = window.__app.raid.rivals[u.i]; return Math.abs(v.pos.y - u.y) < 0.15 && Math.hypot(v.pos.x - u.x, v.pos.z - u.z) < 0.6; }, upR, 15000).then(() => ok(true, 'a rival upstairs on the host stands on the upper floor for the guest'), async () => ok(false, 'a rival upstairs on the host stands on the upper floor for the guest', [upR, await B.evaluate((u) => window.__app.raid.rivals[u.i].pos.toArray(), upR)]));
    await A.evaluate(() => { const u = window.__up; u.v.sB = null; u.v.pos.set(u.x, 0, u.z); u.v.update = u.u; });
    await W(B, (u) => window.__app.raid.rivals[u.i].pos.y < 0.15, upR, 15000).then(() => ok(true, 'and is back on the ground for the guest when it comes down'), () => ok(false, 'and is back on the ground for the guest when it comes down')); }
  // guest shoots a rival: real fireShot path, the host decides the kill
  const shotRes = await B.evaluate(() => { const r = window.__app.raid, T = window.__dbg.THREE; const v = r.rivals.find((x) => !x.dead); const i = r.rivals.indexOf(v); const pl = r.player; let hits = 0; const orig = r.coop.reportHit.bind(r.coop); r.coop.reportHit = (...a) => { hits++; return orig(...a); }; const wd = { ...pl.weapon.def, dmg: 400 };
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const h of [0.9, 0.6, 1.2]) { if (hits >= 2) break; pl.pos.set(v.pos.x + dx * 1.6, v.pos.y, v.pos.z + dz * 1.6); const o = new T.Vector3(pl.pos.x, v.pos.y + h, pl.pos.z), d = new T.Vector3(-dx, 0, -dz); r.fireShot(pl, o, d, wd, 0, o, true); }
    r.coop.reportHit = orig; return { i, hits, hpLocal: v.hp }; });
  await W(A, (i) => window.__app.raid.rivals[i].dead, shotRes.i, 20000).then(() => ok(true, 'guest bullet kills a rival on the host'), () => ok(false, 'guest bullet kills a rival on the host', shotRes));
  await W(B, (i) => window.__app.raid.rivals[i].dead, shotRes.i, 20000).then(() => ok(true, 'the kill comes back to the guest'), () => ok(false, 'the kill comes back to the guest'));
  await W(B, () => window.__app.raid.world.loot.some((l) => l.dropped), null, 20000).then(() => ok(true, 'rival loot drop appears for the guest'), () => ok(false, 'rival loot drop appears for the guest'));
  ok(await A.evaluate(() => window.__app.raid.player.stats.kills === 0), 'host is not credited with the guest kill');
  // shared loot: guest takes from the dropped body, host sees it gone
  const took = await B.evaluate(() => { const r = window.__app.raid; const c = r.world.loot.find((l) => l.dropped && l.items.length); if (!c) return null; const n = c.items.length; c.opened = true; r.takeItem(c, 0); return { nid: c.nid, n, after: c.items.length, bag: r.player.bag.length }; });
  ok(took && took.after === took.n - 1, 'guest takes an item', took);
  if (took) await W(A, (t) => { const c = window.__app.raid.world.loot.find((l) => l.nid === t.nid); return c && c.items.length === t.after; }, took, 20000).then(() => ok(true, 'host container updates'), () => ok(false, 'host container updates'));
  // host takes from a world container, guest sees it
  const took2 = await A.evaluate(() => { const r = window.__app.raid; const i = r.world.loot.findIndex((l) => !l.dropped && l.items.length > 1 && l.kind !== 'weapon'); const c = r.world.loot[i]; const n = c.items.length; c.opened = true; r.takeItem(c, 0); return { i, after: c.items.length, n }; });
  await W(B, (t) => window.__app.raid.world.loot[t.i].items.length === t.after, took2, 20000).then(() => ok(true, 'world container syncs host → guest'), () => ok(false, 'world container syncs host → guest', took2));
  // rival bullets on the guest are applied on the guest's machine
  const hp0 = await B.evaluate(() => window.__app.raid.player.hp);
  await A.evaluate(() => { const r = window.__app.raid; r.coop.partner.takeDamage(25, { type: 'bullet', from: r.rivals.find((v) => !v.dead) }); });
  await W(B, (h) => window.__app.raid.player.hp < h, hp0, 20000).then(async () => ok(true, 'host-side damage reaches the guest', [hp0, await B.evaluate(() => window.__app.raid.player.hp)]), () => ok(false, 'host-side damage reaches the guest'));
  // guest EMP stuns a host tripod
  const tid = await B.evaluate(() => { const r = window.__app.raid, T = window.__dbg.THREE; const t = r.tripods.find((x) => x.state !== 'dead'); const o = new T.Vector3(t.pos.x + 2, 1, t.pos.z), v = new T.Vector3(0, 1, 0); r.spawnGadget('emp', o, v, true); r.coop.sendGadget('emp', o, v); return t.id; });
  await W(A, (id) => window.__app.raid.tripods.find((t) => t.id === id).state === 'stunned', tid, 120000).then(() => ok(true, 'guest EMP stuns the tripod on the host'), () => ok(false, 'guest EMP stuns the tripod on the host'));
  await W(B, (id) => window.__app.raid.tripods.find((t) => t.id === id).state === 'stunned', tid, 20000).then(() => ok(true, 'stun shows on the guest'), () => ok(false, 'stun shows on the guest'));
  // objectives
  const st0 = a.step; await A.evaluate(() => { const r = window.__app.raid; r.steps[r.stepI].done = true; r.stepI++; r.coop.sendStep(); });
  await W(B, (s) => window.__app.raid.stepI === s + 1, st0, 20000).then(() => ok(true, 'objective step syncs host → guest'), () => ok(false, 'objective step syncs host → guest'));
  await B.evaluate(() => { const r = window.__app.raid; if (r.stepI < r.steps.length) { r.steps[r.stepI].done = true; r.stepI++; r.coop.sendStep(); } });
  await W(A, (s) => window.__app.raid.stepI >= Math.min(s + 2, window.__app.raid.steps.length), st0, 20000).then(() => ok(true, 'objective step syncs guest → host'), () => ok(false, 'objective step syncs guest → host'));
  // downed and revive
  await A.evaluate(() => { const r = window.__app.raid; for (const T of r.tripods) T.pos.x += 500; for (const v of r.rivals) v.pos.x += 500; for (const d of r.drones) d.pos.x += 500; r.player.takeDamage(5000, { type: 'bullet' }); });
  let d = await A.evaluate(() => { const pl = window.__app.raid.player; return { downed: pl.downed, dead: pl.dead, mode: window.__app.mode }; }); ok(d.downed && !d.dead && d.mode === 'raid', 'host goes down instead of dying while the partner is up', d);
  await W(B, () => window.__app.raid.coop.partner.downed, null, 20000).then(() => ok(true, 'guest sees the host down'), () => ok(false, 'guest sees the host down'));
  await B.evaluate(() => { const r = window.__app.raid, pt = r.coop.partner; r.player.pos.set(pt.pos.x + 1, pt.pos.y, pt.pos.z); });
  await W(B, () => /REVIVE/.test(document.querySelector('#prompt') ? document.querySelector('#prompt').textContent : ''), null, 20000).then(() => ok(true, 'REVIVE prompt appears next to the downed partner'), async () => ok(false, 'REVIVE prompt appears', await B.evaluate(() => document.querySelector('#hud').innerText.slice(0, 200))));
  await A.screenshot({ path: `${out}/coop_downed.png` }); await B.screenshot({ path: `${out}/coop_revive_prompt.png` });
  const rt0 = await B.evaluate(() => { window.__app.input.held.interact = true; return window.__app.raid.time; });
  // the hold is 4 s of the guest's game time; on a slow box that is minutes, so the limit is 10 s of game time and not of the clock
  await W(B, (t) => { const r = window.__app.raid; return !r || !r.coop.partner || !r.coop.partner.downed || r.time > t + 10; }, rt0, 400000).catch(() => {});
  await W(A, () => !window.__app.raid.player.downed && !window.__app.raid.player.dead, null, 20000).then(async () => ok(true, 'holding USE revives the partner', await A.evaluate(() => window.__app.raid.player.hp)), async () => ok(false, 'holding USE revives the partner', { held: await B.evaluate((t) => +(window.__app.raid.time - t).toFixed(1), rt0), prompt: await B.evaluate(() => document.querySelector('#prompt').textContent), host: await A.evaluate(() => { const pl = window.__app.raid && window.__app.raid.player; return pl && { downed: pl.downed, dead: pl.dead, bleed: pl.bleed }; }) }));
  await B.evaluate(() => { window.__app.input.held.interact = false; });
  // guest downed, bleeds out when nobody comes
  await B.evaluate(() => { const r = window.__app.raid; r.player.pos.x += 30; r.player.takeDamage(5000, { type: 'bullet' }); });
  ok(await B.evaluate(() => window.__app.raid.player.downed), 'guest goes down');
  await W(A, () => window.__app.raid.coop.partner.downed, null, 20000);
  await A.evaluate(() => window.__app.raid.coop.revive()); await W(B, () => !window.__app.raid.player.downed && window.__app.raid.player.hp > 0, null, 20000).then(() => ok(true, 'guest revived'), () => ok(false, 'guest revived'));
  // host extracts: guest takes over the simulation
  await A.evaluate(() => { const r = window.__app.raid; for (const T of r.tripods) T.pos.x -= 500; for (const v of r.rivals) v.pos.x -= 500; }); await wait(6000);
  await B.evaluate(() => { const pl = window.__app.raid.player; pl.maxHp = pl.hp = 1e6; }); // the enemies are back: keep the guest alive for the hand-over checks
  await A.evaluate(() => window.__app.raid.extract());
  await W(B, () => window.__app.raid.coop.isHost && !window.__app.raid.coop.partner, null, 30000).then(() => ok(true, 'guest takes over when the host extracts'), () => ok(false, 'guest takes over when the host extracts'));
  await B.evaluate(() => { const r = window.__app.raid; for (const T of r.tripods) T.pos.x -= 0; });
  const t0 = await ents(B); await wait(12000); const t1 = await ents(B);
  ok(t1.T.every((t) => !t[3]), 'tripods are live again on the guest'); ok(t1.T.some((t, i) => t[2] !== 'dead' && Math.hypot(t[0] - t0.T[i][0], t[1] - t0.T[i][1]) > 0.3), 'tripods keep walking under the new host', t1.T.map((t, i) => +Math.hypot(t[0] - t0.T[i][0], t[1] - t0.T[i][1]).toFixed(1))); ok(t1.time < t0.time, 'clock keeps running', [t0.time, t1.time]);
  await W(A, () => window.__app.mode === 'result', null, 60000).then(() => ok(true, 'host reaches the result screen'), () => ok(false, 'host reaches the result screen'));
  await B.evaluate(() => window.__app.raid.extract());
  await W(B, () => window.__app.mode === 'result', null, 60000).then(() => ok(true, 'guest extracts and reaches the result screen'), () => ok(false, 'guest result'));
  await W(B, () => !!document.querySelector('.result'), null, 60000);
  ok(await B.evaluate(() => Object.keys(window.__app.save.data.stash).length > 0), 'guest keeps what they carried out', await B.evaluate(() => window.__app.save.data.stash));
  ok(!errs.length, 'no console errors', errs.slice(0, 8));
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('TEST CRASH', e); process.exit(2); });
