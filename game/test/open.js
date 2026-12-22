// Open-world test: several tabs against the local game server (npx wrangler dev --port 8787 in game/server; public/ on 8099).
// Covers lobby and squads, one raid shared by two squads, HQ walls, stash, PvP, down/revive/death/respawn, body loot,
// Tripod arrivals, events, contracts, tunnel hatches, host hand-over, banking out, a Scavenger run and the sweep.
const { chromium, devices } = require('playwright');
const PORT = process.env.PORT || 8099; const out = process.env.OUT || '/tmp'; const SRV = process.env.SRV ? '&srv=' + process.env.SRV : ''; // (SRV=http://127.0.0.1:8788 for a game server on another port)
let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra).slice(0, 320) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
  const ctx = await b.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, userAgent: devices['iPhone 15 Pro'].userAgent });
  const errs = []; const run = Date.now() % 1000000;
  const mk = async (n) => { const p = await ctx.newPage(); p.on('console', (m) => { if ((m.type() === 'error' || /net handler/.test(m.text())) && !/404|WebSocket/.test(m.text())) errs.push(n + ': ' + m.text().slice(0, 300)); }); p.on('pageerror', (e) => errs.push(n + ' PAGEERROR ' + (e.stack || e.message).slice(0, 700))); await p.goto(`http://localhost:${PORT}/index.html?p=${n}${run}${SRV}`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 }); return p; };
  const W = (p, f, a, t = 180000) => p.waitForFunction(f, a, { timeout: t, polling: 100 });
  const lobby = async (p, name) => { await p.tap('[data-a="open"]'); await W(p, () => document.querySelector('.lobby .lob-maps') && !window.__app.lobby.busy); await p.evaluate((nm) => { const a = window.__app; a.save.data.open.name = nm; return a.api.call('hello', { name: nm }); }, name); };
  const deploy = async (p, scav) => { await p.evaluate((s) => { window.__app.deployOpen('reach', s); }, !!scav); await W(p, () => window.__app.mode === 'raid' || !!window.__app.lobby.msg, null, 400000); return p.evaluate(() => (window.__app.mode === 'raid' ? null : window.__app.lobby.msg)); };
  const E = (p, f, a) => p.evaluate(f, a);
  const A = await mk('a'), B = await mk('b');
  await lobby(A, 'Ash'); await lobby(B, 'Bo');
  // ---- squad by code, through the page
  await A.evaluate(() => window.__app.lobby.render()); await A.tap('.lobby .x.pri'); await W(A, () => document.querySelector('.lobby .room-code'));
  const code = await A.evaluate(() => document.querySelector('.lobby .room-code').textContent); ok(/^[A-Z]{4}$/.test(code), 'create a squad in the lobby: it shows a four-letter code', code);
  await B.evaluate(() => window.__app.lobby.render()); await B.fill('.lobby input[placeholder="CODE"]', code); await B.evaluate(() => [...document.querySelectorAll('.lobby .x')].find((x) => x.textContent === 'JOIN').click()); await W(B, () => document.querySelectorAll('.lobby .lob-mem span').length === 2);
  ok(true, 'second player joins with the code', await B.evaluate(() => [...document.querySelectorAll('.lobby .lob-mem span')].map((s) => s.textContent)));
  await B.screenshot({ path: out + '/ow_lobby_squad.png' });
  // ---- into a raid
  ok((await deploy(A)) === null, 'first player finds a raid and loads the Reach'); ok((await deploy(B)) === null, 'squadmate loads the same raid');
  const info = (p) => E(p, () => { const r = window.__app.raid, c = r.coop, o = r.ow; return { match: o.match.id, slot: o.slot, seed: r.seed, host: c && c.isHost, ready: c && c.ready, n: c ? c.list.length : -1, mates: c ? c.list.filter((x) => o.mate(x)).length : 0, nR: r.rivals.length, nD: r.drones.length, fac: [...new Set(r.rivals.map((v) => v.faction))].join(), t: Math.round(r.timeLeft), safe: r.player.safe, roster: o.net.roster.length, loot: r.world.loot.filter((l) => !l.dropped).length, hq: [Math.round(o.hq.x), Math.round(o.hq.z)], pos: [Math.round(r.player.pos.x), Math.round(r.player.pos.z)], failed: !!r.joinFailed }; });
  await W(B, () => window.__app.raid.coop && window.__app.raid.coop.list.length === 1); await W(A, () => window.__app.raid.coop.list.length === 1);
  let a = await info(A), g = await info(B);
  ok(a.match === g.match && a.slot === g.slot && a.seed === g.seed && a.hq.join() === g.hq.join(), 'same raid, same HQ, same map', { match: a.match, slot: a.slot });
  ok(a.host && !g.host && g.ready && !g.failed, 'the first one in runs the AI; the second follows it', { a: a.host, g: g.host });
  ok(a.nR >= 27 && a.nR <= 29 && a.fac === 'scav' && g.nR === a.nR && g.nD === a.nD && a.loot === g.loot, '27 to 29 Scavengers in squads, identical on both devices', { nR: a.nR, loot: a.loot });
  ok(a.mates === 1 && g.mates === 1 && Math.abs(a.t - g.t) <= 3 && a.t > 420, 'they see each other as squadmates and share the server\'s clock', [a.t, g.t]);
  ok(a.safe && g.safe && Math.hypot(a.pos[0] - a.hq[0], a.pos[1] - a.hq[1]) < 12, 'both start safe inside their compound');
  // ---- a rival squad
  let C = null, c = null; for (let k = 0; k < 5 && !C; k++) { const p = await mk('c' + k); await lobby(p, 'Cy'); const m = await deploy(p); c = m === null ? await info(p) : null; if (c && c.match === a.match) C = p; else await p.close(); }
  ok(!!C && c.slot !== a.slot, 'another squad lands in the same raid at a different HQ', c && { slot: c.slot, hq: c.hq });
  await W(C, () => window.__app.raid.coop.ready && window.__app.raid.coop.list.length === 2); await W(A, () => window.__app.raid.coop.list.length === 2);
  c = await info(C); ok(c.mates === 0 && c.roster === 3 && c.nR === a.nR, 'the newcomer sees two strangers and the same Scavengers', { roster: c.roster, nR: c.nR });
  // ---- walls
  await E(C, (hq) => { window.__app.raid.player.pos.set(hq[0], 0, hq[1]); }, a.hq); await C.waitForTimeout(600);
  const cp = await E(C, () => { const p = window.__app.raid.player.pos; return [p.x, p.z]; }); ok(Math.max(Math.abs(cp[0] - a.hq[0]), Math.abs(cp[1] - a.hq[1])) > 14.5, 'a stranger cannot stand inside another squad\'s compound', cp.map(Math.round));
  await E(A, () => { const r = window.__app.raid; const v = r.rivals[0]; v.pos.set(r.ow.hq.x + 3, 0, r.ow.hq.z + 3); }); await A.waitForTimeout(600);
  ok(await E(A, () => { const r = window.__app.raid, v = r.rivals[0]; return !r.world.hqAt(v.pos.x, v.pos.z, 1); }), 'neither can a Scavenger');
  // ---- stash and upgrades
  await E(A, () => { const p = window.__app.raid.player; p.bag.push({ id: 'scrap', n: 30 }, { id: 'cloth', n: 12 }, { id: 'jewelry', n: 3 }); const o = window.__app.raid.ow; o.contracts.push({ id: 'haul', n: 99999, have: 0, text: 'test', reward: {}, pts: 0, asked: true }); o.openStash(); });
  await W(A, () => document.querySelector('#dep')); await A.screenshot({ path: out + '/ow_stash.png' }); await A.tap('#dep');
  await W(A, () => window.__app.raid.ow.squad.stash.scrap === 30 && !window.__app.raid.ow.busy); const st = await E(A, () => { const o = window.__app.raid.ow, p = window.__app.raid.player; return { stash: o.squad.stash, bag: p.bag.length, banked: o.banked, haul: o.contracts.find((x) => x.n === 99999).have }; });
  ok(st.stash.cloth === 12 && st.stash.jewelry === 3 && st.bag === 0 && st.banked > 100 && st.haul === st.banked, 'STORE EVERYTHING banks the pack into the squad stash and counts its value', st);
  await E(A, () => window.__app.raid.ow.stowWeapon(0)); await W(A, () => window.__app.raid.ow.squad.stash.w_pistol === 1); ok(await E(A, () => window.__app.raid.player.weapons.length === 0), 'a weapon can be stowed');
  await E(B, () => window.__app.raid.ow.openStash()); await W(B, () => (window.__app.raid.ow.stashC.items || []).some((i) => i.id === 'scrap')); await E(B, () => { const o = window.__app.raid.ow; const i = o.stashC.items.findIndex((x) => x.id === 'jewelry'); window.__app.raid.takeItem(o.stashC, i); });
  await W(B, () => window.__app.raid.player.bag.some((s) => s.id === 'jewelry')); ok(true, 'a squadmate takes from the same stash', await E(B, () => window.__app.raid.ow.squad.stash));
  await E(A, () => { window.__app.hud.closePanels(); window.__app.raid.ow.openBench(); }); await A.waitForTimeout(300); await A.screenshot({ path: out + '/ow_bench.png' });
  await E(A, () => [...document.querySelectorAll('.panel .it')].find((x) => /^Vault/.test(x.textContent) && !x.classList.contains('lock')).click()); await W(A, () => window.__app.raid.ow.up('vault') === 1);
  ok(await E(A, () => window.__app.raid.ow.squad.stash.scrap === 22), 'the workbench builds an upgrade out of the stash', await E(A, () => window.__app.raid.ow.squad.up));
  await E(A, () => { window.__app.raid.ow.openBunk(); }); await A.waitForTimeout(200); await E(A, () => document.querySelectorAll('.panel .room-row')[0].children[3].click()); await W(B, () => window.__app.raid.ow.api.call('state').then((r) => { window.__app.raid.ow.setSquad(r.squad); return Object.values(r.squad.rooms || {}).some((x) => x.banner === 3); }), null, 30000);
  ok(true, 'bunk colours are saved and reach the squad'); await E(A, () => { window.__app.raid.ow.openBoard(); }); await A.waitForTimeout(200); await A.screenshot({ path: out + '/ow_board.png' }); await E(A, () => window.__app.hud.closePanels()); await E(B, () => window.__app.hud.closePanels());
  // ---- player versus player
  const spot = await E(A, () => { const r = window.__app.raid, W2 = r.world; const s = W2.randomSpot(Math.random, (q) => W2.hqs.every((h) => Math.hypot(q.x - h.x, q.z - h.z) > 120) && r.rivals.every((v) => Math.hypot(q.x - v.pos.x, q.z - v.pos.z) > 60)); return [s.x, s.z]; });
  const put = (p, dx, dz) => E(p, ([x, z]) => { const r = window.__app.raid; const q = r.world.nearestFree(x, z) || [x, z]; r.player.pos.set(q[0], 0, q[1]); r.ow.combatAt = r.time; r.player.maxHp = 100; r.player.hp = 100; }, [spot[0] + dx, spot[1] + dz]);
  await put(A, 0, 0); await put(B, 3, 0); await put(C, 0, 9); await E(A, () => { const r = window.__app.raid; for (const v of r.rivals) v.percT = 1e9; for (const d of r.drones) d.dead = true; }); // (keep the AI out of this part)
  await W(C, () => { const r = window.__app.raid; return r.coop.list.every((x) => x.net && !x.safe && Math.hypot(x.pos.x - r.player.pos.x, x.pos.z - r.player.pos.z) < 14); }); await W(A, () => !window.__app.raid.player.safe);
  const shoot = (p, name) => E(p, (nm) => { const r = window.__app.raid, T = window.__dbg.THREE, pl = r.player; const t = r.coop.list.find((x) => x.name === nm); const o = new T.Vector3(pl.pos.x, 1.4, pl.pos.z), d = new T.Vector3(t.pos.x - pl.pos.x, 1.0 - 1.4, t.pos.z - pl.pos.z).normalize(); const wd = { dmg: 40, range: 60, sfx: 'pistol_shot' }; r.fireShot(pl, o, d, wd, 0.5, o.clone(), true); }, name);
  await shoot(A, 'Bo'); await A.waitForTimeout(800); ok(await E(B, () => window.__app.raid.player.hp === 100), 'no friendly fire inside a squad');
  await shoot(C, 'Ash'); await W(A, () => window.__app.raid.player.hp < 100, null, 20000); ok(true, 'a bullet from another squad hurts', await E(A, () => Math.round(window.__app.raid.player.hp)));
  await shoot(C, 'Ash'); await shoot(C, 'Ash'); await W(A, () => window.__app.raid.player.downed, null, 20000); ok(true, 'with a squadmate standing, you go down instead of dying');
  await W(B, () => window.__app.raid.coop.list.some((x) => x.downed)); ok(await E(B, () => window.__app.raid.questTargets().some((t) => /Ash DOWN/.test(t.label))), 'the squadmate gets a marker for it');
  await E(B, () => window.__app.raid.coop.revive()); await W(A, () => !window.__app.raid.player.downed && window.__app.raid.player.hp > 0); ok(true, 'and can pull them back up');
  await E(A, () => { const p = window.__app.raid.player; p.bag.push({ id: 'jewelry', n: 2 }, { id: 'watch', n: 1 }, { id: 'a556', n: 3 }, { id: 'scrap', n: 4 }); p.weapons.push({ id: 'smg', def: null, mag: 5 }); const w = p.weapons[p.weapons.length - 1]; w.def = window.__app.raid.rivals.map((v) => v.wdef).find((d) => d.item === 'w_smg') || window.__app.raid.rivals[0].wdef; });
  await shoot(C, 'Ash'); await W(A, () => window.__app.raid.player.downed, null, 20000); await C.waitForTimeout(300); await shoot(C, 'Ash'); await W(A, () => window.__app.raid.player.dead, null, 20000);
  ok(true, 'shot again while down: dead'); await W(C, () => window.__app.raid.ow.pkills === 1, null, 20000); ok(true, 'the server credits the kill', await E(C, () => window.__app.raid.ow.net.kills));
  const body = (p) => E(p, () => { const c = window.__app.raid.world.loot.find((l) => l.pb && /Ash/.test(l.label)); return c ? { label: c.label, items: c.items.map((i) => i.id).sort().join() } : null; });
  await W(C, () => window.__app.raid.world.loot.some((l) => l.pb && /Ash/.test(l.label))); await W(B, () => window.__app.raid.world.loot.some((l) => l.pb && /Ash/.test(l.label))); const bd = await body(C);
  ok(/Ash/.test(bd.label) && /a556/.test(bd.items) && /scrap/.test(bd.items) && !/jewelry/.test(bd.items) && !/watch/.test(bd.items), 'the pack is on the ground for anyone; the secure pouch kept the two best stacks', bd);
  ok(await E(A, () => { const r = window.__app.raid; let n = 0; for (let i = 0; i < 40; i++) { const c2 = r.pickLootFor({ pos: r.player.pos }); if (c2 && c2.pb) n++; if (c2) c2.claimed = false; } return n > 0; }), 'Scavengers will go for a dead player\'s pack');
  await E(C, () => { const r = window.__app.raid; const c2 = r.world.loot.find((l) => l.pb && /Ash/.test(l.label)); r.hud.openLoot(c2); const i = c2.items.findIndex((x) => x.id === 'a556'); r.takeItem(c2, i); r.hud.closePanels(); }); ok(await E(C, () => window.__app.raid.player.bag.some((s) => s.id === 'a556')), 'the killer loots it');
  await E(A, () => { window.__app.raid.ow.respawnT = Math.min(window.__app.raid.ow.respawnT, 0.6); }); await W(A, () => !window.__app.raid.player.dead && window.__app.raid.player.safe, null, 150000);
  const rs = await E(A, () => { const r = window.__app.raid, p = r.player; return { hp: p.hp, w: p.weapons.map((x) => x.id), bag: p.bag.map((s) => s.id + s.n), d: Math.round(Math.hypot(p.pos.x - r.ow.hq.spawn.x, p.pos.z - r.ow.hq.spawn.z)), over: r.over }; });
  ok(rs.hp === 100 && rs.w.join() === 'pistol' && rs.bag.includes('jewelry2') && rs.bag.includes('watch1') && rs.d < 2 && !rs.over, 'you wake inside your walls with the free kit and your pouch; the raid goes on', rs);
  await W(C, () => window.__app.raid.coop.list.some((x) => x.name === 'Ash' && !x.dead && !x.h.dead)); ok(true, 'others see them standing again');
  await shoot(C, 'Bo'); await C.waitForTimeout(400); await E(B, () => { const r = window.__app.raid; r.player.pos.set(r.ow.hq.spawn.x, 0, r.ow.hq.spawn.z); r.ow.combatAt = -99; }); await W(B, () => window.__app.raid.player.safe); const hpB = await E(B, () => window.__app.raid.player.hp); await E(C, () => { const r = window.__app.raid; const t = r.coop.list.find((x) => x.name === 'Bo'); r.ow.pvpHit(t, 50, false, t.pos); }); await B.waitForTimeout(900);
  ok(await E(B, (h) => window.__app.raid.player.hp >= h, hpB), 'nothing hurts a player who is safe inside their walls');
  // ---- the machines walk in, and the map's events
  const nPlan = await E(A, () => { const o = window.__app.raid.ow; o.plan.forEach((x) => { if (!x.boss) x.at = 0; }); return o.plan.filter((x) => !x.boss).length; }); await W(A, (n) => window.__app.raid.tripods.length === n, nPlan); await W(C, (n) => window.__app.raid.tripods.length === n, nPlan, 30000);
  const tot = await E(A, () => ({ T: window.__app.raid.tripods.length, R: window.__app.raid.rivals.length, types: window.__app.raid.tripods.map((t) => t.type) })); ok(tot.T >= 3 && tot.T <= 5 && tot.T + tot.R === 32, '3 to 5 Tripods arrive during the raid: 32 AI in all', tot);
  await E(A, () => { window.__app.raid.ow.events.forEach((x) => { x.at = 0; }); }); await W(C, () => window.__app.raid.world.loot.filter((l) => l.mark).length === 6, null, 90000);
  ok(await E(C, () => { const L = window.__app.raid.world.loot.filter((l) => l.mark); return L.some((l) => l.items.some((i) => i.id === 'strongbox')) && L.filter((l) => l.markLabel === 'Supply drop').length === 4; }), 'supply drops and the strongboxes appear for every squad');
  await C.screenshot({ path: out + '/ow_event.png' });
  // ---- contracts
  const ck = await E(A, () => { const o = window.__app.raid.ow; const c0 = o.contracts[0]; o.progress(c0.id, c0.n); return c0.id; }); await W(B, (k) => { const c0 = window.__app.raid.ow.contracts.find((x) => x.id === k); return c0 && c0.have >= c0.n; }, ck, 20000);
  await W(A, () => window.__app.raid.ow.contracts[0].paid, null, 30000); ok(await E(C, (k) => window.__app.raid.ow.contracts.every((x) => x.id !== k || x.have === 0), ck), 'contract progress is shared by the squad, paid once into the stash, and not seen by rivals', ck);
  await E(B, () => { const o = window.__app.raid.ow; o.contracts.push({ id: 'scav', n: 99, have: 0, text: 'test', reward: {}, pts: 0, asked: true }); const r = window.__app.raid; const v = r.rivals.find((x) => !x.dead); r.coop.reportHit('human', v, 400, v.pos, true, { }); }); await W(B, () => window.__app.raid.ow.contracts.find((x) => x.id === 'scav' && x.n === 99).have === 1, null, 20000); ok(true, 'a kill by a player who is not running the AI is still credited to them');
  // ---- tunnel hatch
  await E(B, () => { const r = window.__app.raid; const e = r.world.extracts[0]; r.player.pos.set(e.x + 0.5, 0, e.z); }); await B.waitForTimeout(500); const lab = await E(B, () => window.__app.raid.inter && window.__app.raid.inter.label); await E(B, () => window.__app.raid.extract());
  ok(/TUNNEL HOME/.test(lab) && await E(B, () => { const r = window.__app.raid, p = r.player; return !r.over && Math.hypot(p.pos.x - r.ow.hq.spawn.x, p.pos.z - r.ow.hq.spawn.z) < 1; }), 'a neutral hatch is a tunnel back to your own HQ', lab);
  // ---- the device running the AI leaves: someone else picks it up
  await A.close(); await W(B, () => window.__app.raid.coop.list.length === 1, null, 60000); await W(B, () => { const b2 = window.__app.raid.coop.isHost; return b2 || true; });
  await B.waitForTimeout(2500); await W(B, () => { const r = window.__app.raid; return !r.coop.isHost || !!r.ow.plan; }, null, 40000).catch(() => {}); await W(C, () => { const r = window.__app.raid; return !r.coop.isHost || !!r.ow.plan; }, null, 40000).catch(() => {}); const hb = await E(B, () => { const r = window.__app.raid; return { host: r.coop.isHost, pup: r.rivals.filter((v) => v.puppet).length, plan: !!r.ow.plan }; }), hc = await E(C, () => { const r = window.__app.raid; return { host: r.coop.isHost, pup: r.rivals.filter((v) => v.puppet).length, plan: !!r.ow.plan }; });
  ok(hb.host !== hc.host && (hb.host ? hb.pup === 0 && hb.plan : hc.pup === 0 && hc.plan), 'when the device running the AI leaves, exactly one other takes over', { hb, hc });
  // ---- banking out
  await E(B, () => { const p = window.__app.raid.player; p.bag.push({ id: 'elec', n: 5 }); window.__app.raid.ow.leave(); }); await W(B, () => document.querySelector('.result'), null, 60000); await B.waitForTimeout(400); await B.screenshot({ path: out + '/ow_result.png' });
  ok(await E(B, () => /BANKED/.test(document.querySelector('.result h2').textContent) && /Electronics|elec/i.test(document.querySelector('.result').textContent)), 'leaving through your own hatch banks everything you carry');
  await B.tap('.result .x'); await W(B, () => document.querySelector('.lobby .lob-maps') && window.__app.api.state && !window.__app.lobby.busy, null, 60000); await W(B, () => window.__app.api.state.squad.stash.elec >= 5, null, 15000).catch(() => {}); ok(await E(B, () => window.__app.api.state.squad.stash.elec >= 5), 'and it is in the stash back in the lobby', await E(B, () => window.__app.api.state.squad.stash));
  // ---- scavenger run
  ok((await deploy(B, true)) === null, 'a Scavenger run loads'); const sv = await E(B, () => { const r = window.__app.raid, o = r.ow; return { scav: o.scav, c: o.contracts.length, inHq: !!r.world.hqAt(r.player.pos.x, r.player.pos.z, 30), w: r.player.weapons.length, flag: (o.net.roster.find((x) => x.id === o.net.me) || {}).scav, secure: r.loadout.secure }; });
  ok(sv.scav && sv.c === 0 && !sv.inHq && sv.w === 1 && sv.flag === 1 && sv.secure === 0, 'dropped in away from every HQ with one gun, no contracts, no pouch', sv);
  await W(C, () => window.__app.raid.coop.list.some((x) => x.scavRun), null, 60000); ok(true, 'others see a Scavenger-coloured runner');
  await E(B, () => { const r = window.__app.raid; r.player.bag.push({ id: 'chem', n: 3 }); r.extract(); }); await W(B, () => document.querySelector('.result'), null, 60000); ok(await E(B, () => /BANKED/.test(document.querySelector('.result h2').textContent)), 'slipping out through a hatch banks the haul');
  await B.tap('.result .x'); await W(B, () => document.querySelector('.lobby .lob-maps') && !window.__app.lobby.busy, null, 60000); const again = await deploy(B, true); ok(/so soon/.test(again || ''), 'a second Scavenger run has to wait', again);
  // ---- the sweep
  await E(C, () => { const r = window.__app.raid; r.player.pos.set(0, 0, 0); r.ow.endAt = performance.now() + 500; }); await W(C, () => window.__app.raid && window.__app.raid.sweep, null, 30000); await E(C, () => window.__app.raid.ow.matchOver()); await W(C, () => document.querySelector('.result'), null, 60000);
  ok(await E(C, () => /LOST/.test(document.querySelector('.result h2').textContent) && /sweep/.test(document.querySelector('.result').textContent)), 'caught outside the walls when the sweep ends: everything carried is lost');
  console.log('errors:', errs.length ? errs : 'none'); if (errs.length) fails++;
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
