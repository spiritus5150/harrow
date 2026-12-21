// The knife: silent kills from behind, wear, spares, and the co-op host's check. node stealth.js (serve game/public on PORT)
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8099; let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra).slice(0, 300) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 852, height: 480 } }); const errs = []; p.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 400)));
  await p.goto(`http://localhost:${PORT}/index.html?p=knife${Date.now() % 100000}`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 });
  await p.evaluate(() => { const a = window.__app; a.save.reset(); const S = a.save.data; S.started = true; S.equip.w1 = 'w_pistol'; S.stash.a9 = 30; S.plan = [{ id: 'a9', n: 24 }]; a.deploy(window.__dbg.MISSIONS[1]); });
  await p.waitForFunction(() => window.__app.mode === 'raid', null, { timeout: 300000 }); await p.waitForTimeout(800);
  const r = await p.evaluate(() => {
    const a = window.__app, r = a.raid, pl = r.player, W = r.world, inp = a.input, out = {}; a.mode = 'probe';
    for (const t of r.tripods) t.dispose(); r.tripods.length = 0; for (const d of r.drones) d.update = () => {};
    const Rival = r.rivals[0].constructor; for (const v of r.rivals) { v.update = () => {}; v.pos.set(9000, 0, 9000); }
    // an open stretch of road, well away from walls
    const clear = (n) => { for (let k = 0; k < 8; k++) { const q = k / 8 * 6.283; if (W.raycast(n.x, 1, n.z, Math.sin(q), 0, Math.cos(q), 9) < 9) return false; } return true; };
    const n = W.nodes.find(clear) || W.nodes[Math.floor(W.nodes.length / 2)]; out.open = clear(n);
    let sid = 900; const squad = () => ({ id: sid++, faction: 'magpie', members: [] });
    // someone standing with nothing to do, facing +z
    const mk = (sq, x, z, yaw = 0) => { const v = new Rival(r, 'magpie', x, z, sq, sq.members.length); v.h.yaw = yaw; v.t = 999; v.goal = null; v.judged = true; v.truce = false; sq.members.push(v); r.rivals.push(v); return v; };
    const step = (secs, f) => { for (let i = 0; i < secs * 30; i++) { if (f) f(); r.update(1 / 30); inp.endFrame(); } };
    const place = (x, z, yaw, crouch) => { pl.pos.set(x, 0, z); pl.h.yaw = yaw; pl.camYaw = yaw; inp.toggles.crouch = !!crouch; inp.move.x = inp.move.y = 0; inp.held.interact = false; };
    const prompt = () => (r.inter ? r.inter.label : '');
    const hold = (secs) => { inp.held.interact = true; step(secs); inp.held.interact = false; }; // (the game lets go of USE itself when a hold completes)
    const reset = () => { pl.hp = pl.maxHp; pl.bleed = 0; for (const v of r.rivals) if (!v.dead && v.pos.x < 8000) { v.update = () => {}; v.pos.set(9000, 0, 9000); } };
    out.start = { hp: pl.knife.hp, max: pl.knife.max, hud: document.getElementById('knife').textContent, bag: pl.bag.some((s) => s.id === 'knife') };

    // 1. in front of them: no knife (their eyes are held shut so this is only about the arc)
    let sq = squad(), v = mk(sq, n.x, n.z); v.percT = 999; place(n.x, n.z + 1.2, Math.PI, true); step(0.3); out.front = prompt();
    // 2. to the side: no knife
    place(n.x + 1.2, n.z, -Math.PI / 2, true); step(0.3); out.side = prompt();
    // 3. behind but too far
    place(n.x, n.z - 2.6, 0, true); step(0.3); out.far = prompt();
    // 4. crouched close behind, their senses running: they do not notice, and the prompt is the knife
    v.percT = 0; place(n.x, n.z - 1.2, 0, true); step(2); out.behind = { prompt: prompt(), state: v.state, hostile: v.hostile, enemy: !!v.enemy };
    // 5. let go half way: nothing happens
    hold(0.5); inp.held.interact = false; step(0.3); out.half = { dead: v.dead, hp: pl.knife.hp };
    // 6. hold it: dead, quietly; a friend 30 m off facing away carries on; credit and wear are counted
    const far = mk(sq, n.x + 30, n.z, Math.PI / 2); const loot0 = W.loot.length, k0 = r.kills.magpie || 0;
    hold(1.1); step(1.5);
    out.kill = { dead: v.dead, hp: pl.knife.hp, kills: pl.stats.kills, stealth: pl.stats.stealth, shots: pl.stats.shots, fac: (r.kills.magpie || 0) - k0, body: W.loot.slice(loot0).some((c) => c.kind === 'body' && Math.hypot(c.x - n.x, c.z - n.z) < 3), banner: /SILENT KILL/.test(document.getElementById('banner').textContent), hud: document.getElementById('knife').textContent, farState: far.state, farEnemy: !!far.enemy, farHostile: far.hostile };
    // 7. a friend standing right there knows at once
    reset(); sq = squad(); v = mk(sq, n.x, n.z); const mate = mk(sq, n.x + 2.5, n.z + 0.5, 0); mate.percT = 999; v.percT = 999; place(n.x, n.z - 1.2, 0, true); step(0.2); hold(1.1);
    out.witness = { dead: v.dead, mateEnemy: mate.enemy === pl, mateState: mate.state, mateHostile: mate.hostile };
    // 8. someone who is already fighting you cannot be knifed
    reset(); sq = squad(); v = mk(sq, n.x, n.z); v.percT = 999; v.update = () => {}; v.state = 'combat'; v.enemy = pl; v.hostile = true; place(n.x, n.z - 1.2, 0, true); step(0.3); out.aware = prompt();
    v.enemy = null; v.state = 'wary'; step(0.2); out.wary = prompt(); v.state = 'roam'; step(0.2); out.calm = prompt();
    // 9. walking up to them on your feet: they notice, and the knife is off the table
    reset(); sq = squad(); v = mk(sq, n.x, n.z); place(n.x, n.z - 4.5, 0, false); step(2.5, () => { inp.move.y = pl.pos.z < n.z - 1.2 ? -0.7 : 0; });
    out.upright = { prompt: prompt(), state: v.state, hostile: v.hostile }; inp.move.y = 0;
    // 10. wear: the last use snaps the blade and the spare in the pack takes over; with no spare there is no knife
    reset(); sq = squad(); v = mk(sq, n.x, n.z); v.percT = 999; pl.knife.hp = 1; pl.bag.push({ id: 'knife', n: 1 }); place(n.x, n.z - 1.2, 0, true); step(0.2); hold(1.1);
    out.spare = { dead: v.dead, hp: pl.knife.hp, bag: pl.bag.filter((s) => s.id === 'knife').length };
    reset(); sq = squad(); v = mk(sq, n.x, n.z); v.percT = 999; pl.knife.hp = 1; place(n.x, n.z - 1.2, 0, true); step(0.2); hold(1.1); step(0.2);
    const v2 = mk(sq, n.x, n.z); v2.percT = 999; place(n.x, n.z - 1.2, 0, true); step(0.3);
    out.broke = { dead: v.dead, hp: pl.knife.hp, prompt: prompt(), hud: document.getElementById('knife').textContent };
    // 11. a spare from the pack goes on the belt by hand, but not over a good one
    pl.bag.push({ id: 'knife', n: 1 }); out.use1 = pl.useItem('knife'); out.useHp = pl.knife.hp; pl.bag.push({ id: 'knife', n: 1 }); out.use2 = pl.useItem('knife'); out.useBag = pl.bag.filter((s) => s.id === 'knife').length; for (let i = pl.bag.length - 1; i >= 0; i--) if (pl.bag[i].id === 'knife') pl.bag.splice(i, 1);
    step(0.3); out.again = prompt();
    // 12. co-op host: a guest's claim only stands if the host agrees they were beside someone who had not noticed
    if (r.coop && r.coop.isHost) {
      const who = { isPlayer: true, pos: new window.__dbg.THREE.Vector3(n.x + 12, 0, n.z), dead: false, downed: false, crouch: true, bag: [] }; r.coop.partners.set('ghost', who);
      const claim = () => r.coop._onHit({ k: 'k', id: r.rivals.indexOf(v2), dmg: 0, p: [0, 0, 0] }, 'ghost'); place(n.x + 60, n.z, 0, true);
      claim(); const a1 = v2.dead; who.pos.set(n.x, 0, n.z - 1.2); v2.state = 'combat'; v2.enemy = who; claim(); const a2 = v2.dead; v2.state = 'roam'; v2.enemy = null; r.coop._onHit({ k: 'k', id: -1 }, 'ghost'); r.coop._onHit({ k: 'k', id: r.rivals.indexOf(v2) }, 'nobody'); const a3 = v2.dead; claim();
      out.host = { farClaim: a1, awareClaim: a2, strangers: a3, good: v2.dead, mine: pl.stats.kills }; r.coop.partners.delete('ghost');
    }
    return out; });
  console.log(JSON.stringify(r));
  ok(r.start.hp === 5 && r.start.max === 5 && /KNIFE 5\/5/.test(r.start.hud) && !r.start.bag, 'every runner deploys with a knife on the belt (5 uses), outside the pack, shown on the HUD', r.start);
  ok(!/KNIFE/.test(r.front) && !/KNIFE/.test(r.side) && !/KNIFE/.test(r.far), 'no knife prompt from the front, from the side, or from out of reach', [r.front, r.side, r.far]);
  ok(/^KNIFE /.test(r.behind.prompt) && !r.behind.enemy && r.behind.state !== 'combat', 'crouched close behind someone who has not noticed: the USE prompt is the knife', r.behind);
  ok(!r.half.dead && r.half.hp === 5, 'letting go of USE early does nothing', r.half);
  ok(r.kill.dead && r.kill.hp === 4 && /KNIFE 4\/5/.test(r.kill.hud) && r.kill.banner, 'holding USE kills them and takes one use off the blade', r.kill);
  ok(r.kill.kills === 1 && r.kill.stealth === 1 && r.kill.fac === 1 && r.kill.body && r.kill.shots === 0, 'the kill is credited like any other and the body can be searched', r.kill);
  ok(!r.kill.farEnemy && r.kill.farState !== 'combat', 'it is silent: a crew mate 30 m away carries on', [r.kill.farState, r.kill.farEnemy]);
  ok(r.witness.dead && r.witness.mateEnemy && r.witness.mateState === 'combat', 'a crew mate within arm\'s reach turns on you', r.witness);
  ok(!/KNIFE/.test(r.aware) && !/KNIFE/.test(r.wary) && /^KNIFE /.test(r.calm), 'someone fighting you or watching you cannot be knifed', [r.aware, r.wary, r.calm]);
  ok(!/KNIFE/.test(r.upright.prompt) && (r.upright.hostile || r.upright.state !== 'roam'), 'walking up on your feet gets you noticed', r.upright);
  ok(r.spare.dead && r.spare.hp === 5 && r.spare.bag === 0, 'when the blade snaps a spare from the pack takes over', r.spare);
  ok(r.broke.dead && r.broke.hp === 0 && !/KNIFE/.test(r.broke.prompt) && /NO KNIFE/.test(r.broke.hud), 'with no spare there is no knife and no prompt', r.broke);
  ok(r.use1 === true && r.useHp === 5 && r.use2 === false && r.useBag === 1 && /^KNIFE /.test(r.again), 'a spare can be put on the belt from the pack, but not over a good blade', [r.use1, r.useHp, r.use2, r.useBag, r.again]);
  if (r.host) ok(!r.host.farClaim && !r.host.awareClaim && !r.host.strangers && r.host.good, 'co-op host refuses a knife claim from too far, on someone alert, or from a stranger; accepts a fair one', r.host);
  else console.log('SKIP co-op host check (no co-op session in this run)');
  console.log('errors:', errs.length ? errs : 'none'); if (errs.length) fails++; console.log(fails ? fails + ' FAILED' : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
