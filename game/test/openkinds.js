// Kinds of raid, in the page: a Quick Co-op raid shared by two crews, against the local game server
// (npx wrangler dev --port 8787 --var TEST:1 in game/server; public/ on 8099. PORT and SRV override both:
//  PORT=8101 SRV=http://127.0.0.1:8788 node test/openkinds.js).
// Covers the lobby's two switches and the war-effort meter, the fifteen-minute clock, the cordon round the slice (compounds,
// spawns, hatches, Scavengers, probes, machines and drops all inside it; nobody walks or shoots through), the scaled-down
// plan, and Co-op: no bullets between runners, everyone a friendly marker, anyone can pull anyone up.
const { chromium, devices } = require('playwright');
const PORT = process.env.PORT || 8099; const out = process.env.OUT || '/tmp'; const SRV = process.env.SRV ? '&srv=' + process.env.SRV : '';
let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra).slice(0, 320) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
  const ctx = await b.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, userAgent: devices['iPhone 15 Pro'].userAgent });
  const errs = []; const run = Date.now() % 1000000;
  const mk = async (n) => { const p = await ctx.newPage(); p.on('console', (m) => { if ((m.type() === 'error' || /net handler/.test(m.text())) && !/404|WebSocket/.test(m.text())) errs.push(n + ': ' + m.text().slice(0, 300)); }); p.on('pageerror', (e) => errs.push(n + ' PAGEERROR ' + (e.stack || e.message).slice(0, 700))); await p.goto(`http://localhost:${PORT}/index.html?p=${n}${run}${SRV}`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 }); return p; };
  const W = (p, f, a, t = 180000) => p.waitForFunction(f, a, { timeout: t, polling: 100 });
  const E = (p, f, a) => p.evaluate(f, a);
  const lobby = async (p, name) => { await p.tap('[data-a="open"]'); await W(p, () => document.querySelector('.lobby .lob-maps') && !window.__app.lobby.busy); await p.evaluate((nm) => { const a = window.__app; a.save.data.open.name = nm; return a.api.call('hello', { name: nm }); }, name); };
  const deploy = async (p) => { await p.evaluate(() => { window.__app.deployOpen('reach', false); }); await W(p, () => window.__app.mode === 'raid' || !!window.__app.lobby.msg, null, 400000); return p.evaluate(() => (window.__app.mode === 'raid' ? null : window.__app.lobby.msg)); };
  const kind = (p) => E(p, () => { const S = window.__app.save.data.open; S.pve = true; S.quick = true; });
  // ---- the lobby: two switches and the week's goal
  const A = await mk('a'); await lobby(A, 'Ash'); await E(A, () => window.__app.lobby.render());
  const sw = () => E(A, () => ({ on: [...document.querySelectorAll('.lobby .lob-map.on')].map((x) => x.dataset.k).filter(Boolean).join(), S: [!!window.__app.save.data.open.pve, !!window.__app.save.data.open.quick] }));
  let s = await sw(); ok(s.on === 'pvp,full' && !s.S[0] && !s.S[1], 'the lobby opens on a full PvP raid', s);
  await A.tap('.lobby [data-k="pve"]'); await A.tap('.lobby [data-k="quick"]'); s = await sw(); ok(s.on === 'pve,quick' && s.S[0] && s.S[1], 'two taps choose a Quick Co-op raid, and the choice is kept', s);
  await W(A, () => document.querySelector('.lobby .lob-war')); const war = await E(A, () => ({ text: document.querySelector('.lobby .lob-war').textContent, w: window.__app.api.state.war }));
  ok(/war effort/i.test(war.text) && / of \d+/.test(war.text) && /left/.test(war.text) && war.w.goal > 0, 'the lobby shows the week\'s war effort: progress and time left', war.text.slice(0, 120)); await A.screenshot({ path: out + '/ow_lobby_kinds.png' });
  // ---- into a Quick Co-op raid, two crews
  ok((await deploy(A)) === null, 'first runner loads a Quick Co-op raid');
  const info = (p) => E(p, () => { const r = window.__app.raid, o = r.ow, W2 = r.world, S = o.slice, c = r.coop; const inS = (q, m = 0) => !!S && q.x > S.x0 + m && q.x < S.x1 - m && q.z > S.z0 + m && q.z < S.z1 - m;
    return { match: o.match.id, slot: o.slot, quick: o.quick, pve: o.pve, t: Math.round(r.timeLeft), total: r.timeTotal, S: S && [S.k, Math.round(S.x0), Math.round(S.x1), Math.round(S.z0), Math.round(S.z1)], size: S && [Math.round(S.x1 - S.x0), Math.round(S.z1 - S.z0)], host: c && c.isHost, n: c ? c.list.length : -1,
      hqs: W2.hqs.map((h) => inS(h, h.hs)), hq: [Math.round(o.hq.x), Math.round(o.hq.z)], gate: W2.hqs.map((h) => W2.navFree(h.out.x, h.out.z)), pos: [Math.round(r.player.pos.x), Math.round(r.player.pos.z)], safe: r.player.safe,
      nR: r.rivals.length, rIn: r.rivals.filter((v) => inS(v.pos)).length, nD: r.drones.length, dIn: r.drones.filter((d) => inS(d.pos)).length, ex: W2.extracts.length, exIn: W2.extracts.filter((e) => inS(e)).length, nodes: W2.nodes.length, nIn: W2.nodes.filter((n2) => inS(n2)).length, rim: W2.nodes.filter((n2) => n2.rim).length,
      plan: (o.plan || []).map((x) => [x.boss ? 'boss' : x.type, Math.round(x.at)]), ev: (o.events || []).map((e) => [e.k, Math.round(e.at)]), spots: W2.openSpots.length, camps: Object.keys(W2.camps).length, loot: W2.loot.filter((l) => !l.dropped && inS(l)).length }; });
  const a = await info(A); console.log(JSON.stringify(a));
  ok(a.quick && a.pve && a.total === 900 && a.t <= 900 && a.t > 600, 'it knows what kind it is and runs a fifteen-minute clock', { t: a.t });
  ok(a.S && a.size[0] > 330 && a.size[0] < 440 && a.size[1] > 330 && a.size[1] < 440, 'the raid is fought on one slice of the Reach, about 390 m square', { S: a.S, size: a.size });
  ok(a.hqs.length === 4 && a.hqs.every(Boolean) && a.gate.every(Boolean) && a.safe && Math.hypot(a.pos[0] - a.hq[0], a.pos[1] - a.hq[1]) < 12, 'all four compounds stand inside the slice with their gates open to a road, and you start safe in yours', { hq: a.hq, pos: a.pos });
  ok(a.nR >= 11 && a.nR <= 12 && a.rIn === a.nR && a.nD === 3 && a.dIn === 3 && a.ex >= 1 && a.exIn === a.ex && a.nodes === 25 && a.nIn === 25 && a.rim === 16 && a.loot > 20, 'Scavengers (11 or 12), three probes, the hatches, the roads the machines walk and plenty of loot are all inside', { nR: a.nR, ex: a.ex, loot: a.loot });
  const tri = a.plan.filter((x) => x[0] !== 'boss'), boss = a.plan.filter((x) => x[0] === 'boss');
  ok(tri.length >= 1 && tri.length <= 2 && boss.length === 1 && boss[0][1] > 380 && boss[0][1] < 450 && a.plan.every((x) => x[1] < 500) && a.ev.length === 3 && a.ev.every((e) => e[1] < 620), 'the plan is scaled to fifteen minutes: one or two machines, one boss about half way, three drops', { plan: a.plan, ev: a.ev });
  // a second crew in the same room
  let B = null, g = null; for (let k = 0; k < 6 && !B; k++) { const p = await mk('b' + k); await lobby(p, 'Bo'); await kind(p); const m = await deploy(p); g = m === null ? await info(p) : null; if (g && g.match === a.match) B = p; else await p.close(); }
  ok(!!B && g.slot !== a.slot && JSON.stringify(g.S) === JSON.stringify(a.S) && g.hq.join() !== a.hq.join() && g.nR === a.nR && g.quick && g.pve, 'another crew lands in the same room: same slice, a different compound, the same Scavengers', g && { slot: g.slot, S: g.S, hq: g.hq });
  await W(B, () => window.__app.raid.coop.ready && window.__app.raid.coop.list.length === 1); await W(A, () => window.__app.raid.coop.list.length === 1);
  // ---- the cordon
  const edge = await E(A, () => { const r = window.__app.raid, o = r.ow, S = o.slice, p = r.player, W2 = r.world, hit = {}; const was = [p.pos.x, p.pos.z];
    const t = W2.raycast(S.cx, 1.4, S.cz, 1, 0, 0, 900, hit); const wall = S.cx + t; // a bullet fired east from the middle stops at the line or before it
    const q =W2.nearestFree(S.x0 + 6, S.cz) || [S.x0 + 6, S.cz]; p.pos.set(q[0], 0, q[1]); for (let i = 0; i < 400; i++) { p.pos.x -= 0.2; W2.collide(p.pos, 0.4, 0, 1.7); } const stopped = p.pos.x; // walking west into it
    p.pos.set(S.x0 - 80, 0, S.cz); o.hold(0.016); const pulled = p.pos.x; p.pos.set(was[0], 0, was[1]);
    return { wall: Math.round(wall), x0: S.x0, x1: S.x1, stopped: Math.round(stopped * 10) / 10, pulled: Math.round(pulled * 10) / 10, navOut: W2.navFree(S.x0 - 10, S.cz), navIn: W2.navFree(q[0], q[1]) }; });
  ok(edge.wall <= edge.x1 + 1 && edge.stopped >= edge.x0 && edge.stopped < edge.x0 + 3 && edge.pulled >= edge.x0 && !edge.navOut && edge.navIn, 'the cordon: bullets stop at it, a runner walking into it is stopped, nothing outside is ground to walk on', edge);
  await E(A, () => { const r = window.__app.raid, S = r.ow.slice, p = r.player; r.ow._was = [p.pos.x, p.pos.z]; const n = r.world.nodes.find((x) => x.rim && x.i === S.i0 && x.j === S.j0 + 2); p.pos.set(n.x + 12, 0, n.z + 3); p.camYaw = -Math.PI / 2; r.ow.combatAt = r.time; }); await A.waitForTimeout(1500); await A.screenshot({ path: out + '/ow_cordon.png' });
  // ---- the machines walk in off the slice's own edge, and stay inside
  await E(A, () => { const o = window.__app.raid.ow; for (const pl of o.plan) pl.at = 0; o.events.forEach((e) => { e.at = 0; }); }); await W(A, () => window.__app.raid.tripods.length >= 1 && window.__app.raid.tripods.some((t) => t.variant), null, 60000); await A.waitForTimeout(1500);
  const tr = await E(A, () => { const r = window.__app.raid, o = r.ow; return { n: r.tripods.length, boss: r.tripods.filter((t) => t.variant).length, inS: r.tripods.every((t) => o.inS(t.pos)), drops: r.world.loot.filter((l) => l.mark).map((l) => o.inS(l, 20)), fired: Object.keys(o.fired).length }; });
  ok(tr.boss === 1 && tr.inS && tr.drops.length === 3 && tr.drops.every(Boolean), 'machines, the one boss and the drops all arrive inside the cordon', tr);
  await E(A, () => { const r = window.__app.raid; for (const t of r.tripods) t.update = () => {}; for (const v of r.rivals) v.percT = 1e9; for (const d of r.drones) d.dead = true; const T = r.tripods[0]; T.pos.x = r.ow.slice.x1 + 60; r.ow.hold(0.016); r.ow._tx = T.pos.x; });
  ok(await E(A, () => window.__app.raid.ow._tx <= window.__app.raid.ow.slice.x1), 'a machine cannot cross the line either');
  // ---- Co-op: no runner can hurt another
  const spot = await E(A, () => { const r = window.__app.raid, W2 = r.world; const s2 = W2.randomSpot(Math.random, (q) => W2.hqs.every((h) => Math.hypot(q.x - h.x, q.z - h.z) > 60) && r.rivals.every((v) => Math.hypot(q.x - v.pos.x, q.z - v.pos.z) > 40) && r.ow.inS(q, 20)) || r.ow.mid(); return [s2.x, s2.z]; });
  const put = (p, dx, dz) => E(p, ([x, z]) => { const r = window.__app.raid; const q = r.world.nearestFree(x, z) || [x, z]; r.player.pos.set(q[0], 0, q[1]); r.ow.combatAt = r.time; r.player.maxHp = 100; r.player.hp = 100; for (const t of r.tripods) t.update = () => {}; for (const v of r.rivals) v.percT = 1e9; for (const d of r.drones) d.dead = true; }, [spot[0] + dx, spot[1] + dz]);
  await put(A, 0, 0); await put(B, 3, 0); await W(A, () => { const r = window.__app.raid; return !r.player.safe && r.coop.list.every((x) => x.net && !x.safe && Math.hypot(x.pos.x - r.player.pos.x, x.pos.z - r.player.pos.z) < 8); }); await W(B, () => !window.__app.raid.player.safe);
  const co = await E(A, () => { const r = window.__app.raid, o = r.ow, rp = r.coop.list[0]; const tg = r.questTargets().filter((t) => t.who); return { mate: o.mate(rp), friend: o.friend(rp), foe: o.foe(rp), tags: tg.map((t) => [t.label, t.c]) }; });
  ok(!co.mate && co.friend && !co.foe && co.tags.length === 1 && /Bo/.test(co.tags[0][0]) && co.tags[0][1] === 'ex', 'a runner from another crew is not a squadmate but is a friend, marked like one', co);
  const shoot = (p) => E(p, () => { const r = window.__app.raid, T = window.__dbg.THREE, pl = r.player; const t = r.coop.list[0]; const o = new T.Vector3(pl.pos.x, 1.4, pl.pos.z), d = new T.Vector3(t.pos.x - pl.pos.x, 1.0 - 1.4, t.pos.z - pl.pos.z).normalize(); const wd = { dmg: 40, range: 60, sfx: 'pistol_shot' }; r.fireShot(pl, o, d, wd, 0.5, o.clone(), true); });
  await shoot(A); await shoot(A); await E(A, () => { const r = window.__app.raid; r.ow.net.send('pvp', { d: 80, h: 1, x: 0, z: 0 }, r.coop.list[0].peer); }); await E(B, () => { const r = window.__app.raid; r.ow.onPvp({ d: 80 }, r.coop.list[0].peer); }); await A.waitForTimeout(1500);
  ok(await E(B, () => window.__app.raid.player.hp === 100 && !window.__app.raid.player.downed), 'bullets pass through them, and a forged hit is dropped by the server and by the other device', await E(B, () => window.__app.raid.player.hp));
  // anyone can pull anyone up
  await E(B, () => { const r = window.__app.raid, p = r.player; p.takeDamage(500, { type: 'bullet', from: { pos: p.pos.clone(), isRival: true, name: 'test', F: { n: 'test' } } }); }); await B.waitForTimeout(600);
  const dn = await E(B, () => ({ downed: window.__app.raid.player.downed, dead: window.__app.raid.player.dead }));
  ok(dn.downed && !dn.dead, 'with any runner standing near, you go down instead of dying', dn);
  await W(A, () => window.__app.raid.coop.list.some((x) => x.downed), null, 20000); ok(await E(A, () => window.__app.raid.questTargets().some((t) => /Bo DOWN/.test(t.label))), 'the stranger gets a marker for it');
  await E(A, () => window.__app.raid.coop.revive()); await W(B, () => !window.__app.raid.player.downed && window.__app.raid.player.hp > 0, null, 30000); ok(true, 'and can pull them back up');
  await E(A, () => { window.__app.raid.ow.openBoard(); }); await A.waitForTimeout(300); const board = await E(A, () => [...document.querySelectorAll('.panel .it')].map((x) => x.textContent).join(' | ')); ok(/Quick/.test(board) && /Co-op/.test(board) && /war effort/i.test(board) && !/WANTED/.test(board), 'the radio board names the kind of raid and shows the war effort', board.slice(-260)); await A.screenshot({ path: out + '/ow_board_kinds.png' }); await E(A, () => window.__app.hud.closePanels());
  // ---- banking out still works from inside the slice
  await E(A, () => { const r = window.__app.raid, o = r.ow; r.player.pos.set(o.hq.spawn.x, 0, o.hq.spawn.z); r.player.bag.push({ id: 'jewelry', n: 2 }); o.combatAt = -99; }); await W(A, () => window.__app.raid.player.safe, null, 20000); await E(A, () => window.__app.raid.ow.leave());
  await W(A, () => window.__app.mode === 'result' || window.__app.mode === 'title' || window.__app.mode === 'lobby', null, 60000); await W(A, () => document.querySelector('.result, .panel'), null, 30000); ok(await E(A, () => /BANKED/.test(document.body.textContent)), 'the hatch in your own compound banks the haul');
  ok(errs.length === 0, 'no page errors', errs.slice(0, 4));
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
