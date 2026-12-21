// Looting with hands, not through walls; TAKE ALL returns you to the world: node loot.js (serve game/public on PORT)
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8099; let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra).slice(0, 400) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 852, height: 480 } });
  await ctx.addInitScript(() => { const P = window.__pad = { on: false, axes: [0, 0, 0, 0], b: new Array(17).fill(0) }; navigator.getGamepads = () => (P.on ? [{ connected: true, mapping: 'standard', id: 'Test pad', index: 0, axes: P.axes, buttons: P.b.map((v) => ({ pressed: v > 0.5, value: v })) }] : [null]); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 400)));
  await p.goto(`http://localhost:${PORT}/index.html?p=loot${Date.now() % 100000}`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 });
  await p.evaluate(() => { const a = window.__app; a.save.reset(); const S = a.save.data; S.started = true; S.equip.w1 = 'w_carbine'; a.deploy(window.__dbg.MISSIONS[1]); });
  await p.waitForFunction(() => window.__app.mode === 'raid', null, { timeout: 300000 }); await p.waitForTimeout(800);
  // helpers that live in the page: stand somewhere, look somewhere, run the game logic for a few frames
  await p.evaluate(() => { const a = window.__app, r = a.raid, pl = r.player, W = r.world; a.mode = 'probe'; for (const t of r.tripods) t.dispose(); r.tripods.length = 0; for (const e of [...r.rivals, ...r.drones]) e.update = () => {}; pl.maxHp = pl.hp = 1e6;
    const L = window.__L = {};
    L.face = (x, z) => { const y = Math.atan2(x - pl.pos.x, z - pl.pos.z); pl.camYaw = y; pl.h.yaw = y; return y; };
    L.step = (n, yaw) => { for (let i = 0; i < n; i++) { if (yaw !== undefined) { pl.camYaw = yaw; pl.h.yaw = yaw; } r.update(1 / 30); a.input.endFrame(); } };
    L.at = (x, z, tx, tz, away) => { pl.pos.set(x, 0, z); pl.vel && pl.vel.set && pl.vel.set(0, 0, 0); const y = L.face(tx, tz) + (away ? Math.PI : 0); L.step(3, y); return r.inter; };
    // a wall between two points, measured without the ray the game uses: walk the line with the movement collision test
    L.walled = (x0, z0, x1, z1) => { const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 0.06), ins = (c, x, z, m) => { const dx = x - c.x, dz = z - c.z; return Math.abs(dx * c.c - dz * c.s) < c.hx + m && Math.abs(dx * c.s + dz * c.c) < c.hz + m; };
      for (let i = 1; i < n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; for (const c of W._cands(x, z, 0.05)) { if (c.dead || !c.flag || c.y0 > 1.6 || c.y1 < 0.35 || ins(c, x1, z1, 0.02)) continue; const wallish = Math.min(c.hx, c.hz) <= 0.23 || (c.y0 <= 1 && c.y1 >= 1.5); if (wallish && ins(c, x, z, 0)) return true; } } return false; };
    L.ring = (c, radii) => { const out = []; for (const R of radii) for (let k = 0; k < 12; k++) { const an = k / 12 * Math.PI * 2, x = c.x + Math.sin(an) * R, z = c.z + Math.cos(an) * R; if (!W.blocked(x, z, 0.4)) out.push({ x, z, R }); } return out; };
  });
  // 1. every placed container: reachable from where a person can stand in front of it, never through a full-height wall
  const sv = await p.evaluate(() => { const a = window.__app, r = a.raid, pl = r.player, W = r.world, L = window.__L; const out = { n: 0, inside: 0, noSpot: 0, unreach: [], wallSpots: 0, wallOpen: 0, clearSpots: 0, clearOk: 0, back: 0, backOpen: 0, upstairs: 0, few: 0, minOk: 99 };
    for (const c of W.loot) { out.n++; if (c.inside) out.inside++; const spots = L.ring(c, [0.9, 1.3, 1.8, 2.3]); if (!spots.length) { out.noSpot++; continue; } let any = false, nOk = 0;
      for (const s of spots) { pl.pos.set(s.x, 0, s.z); const d = Math.hypot(c.x - s.x, c.z - s.z); L.face(c.x, c.z); const can = r._reach(c.x, c.y || 0, c.z, d, false); const wall = L.walled(s.x, s.z, c.x, c.z);
        if (wall) { out.wallSpots++; if (can) out.wallOpen++; } else { out.clearSpots++; if (can) { out.clearOk++; any = true; nOk++; } }
        pl.camYaw += Math.PI; pl.h.yaw += Math.PI; out.back++; if (r._reach(c.x, c.y || 0, c.z, d, false)) out.backOpen++; }
      out.minOk = Math.min(out.minOk, nOk); if (nOk < 6) out.few++; if (!any) out.unreach.push([c.kind, c.model, +c.x.toFixed(1), +c.z.toFixed(1), c.y || 0, spots.length]);
      const s = spots[0]; pl.pos.set(s.x, 0, s.z); L.face(c.x, c.z); if (r._reach(c.x, (c.y || 0) + 3.2, c.z, Math.hypot(c.x - s.x, c.z - s.z), false)) out.upstairs++; }
    return out; });
  console.log('  survey', JSON.stringify(sv));
  ok(sv.n > 20 && sv.inside > 5, 'the map has containers indoors and out', [sv.n, sv.inside]);
  ok(sv.wallSpots > 10 && sv.wallOpen === 0, 'no container can be reached with a wall, a sill or a window pier in the way', [sv.wallOpen, sv.wallSpots]);
  ok(sv.unreach.length === 0, 'every container can be reached from somewhere a person can stand facing it', sv.unreach.slice(0, 6));
  ok(sv.clearOk / sv.clearSpots > 0.9, 'standing spots with no wall in the way almost always work (not fiddly)', [sv.clearOk, sv.clearSpots]);
  ok(sv.minOk >= 4 && sv.few < sv.n * 0.05, 'the tightest container still has several standing spots that work', [sv.minOk, sv.few]);
  ok(sv.back > 50 && sv.backOpen === 0, 'never with your back (and the camera\'s) to it', [sv.backOpen, sv.back]);
  ok(sv.upstairs === 0, 'never something a storey above', sv.upstairs);
  // 2. the real prompt, on a cabinet inside a house: outside the wall, inside facing it, inside facing away
  const pr = await p.evaluate(() => { const a = window.__app, r = a.raid, pl = r.player, W = r.world, L = window.__L; const prompt = () => { const e = document.getElementById('prompt'); return e && !e.classList.contains('hidden') ? e.textContent : ''; };
    for (const c of W.loot) { if (!c.inside || c.items.length < 2 || c.items.some((i) => i.id === 'note')) continue; const B = W.isIndoor(c.x, c.z); if (!B) continue; const spots = L.ring(c, [1.1, 1.5, 1.9, 2.3]);
      const out = spots.find((s) => !W.isIndoor(s.x, s.z) && L.walled(s.x, s.z, c.x, c.z)), inn = spots.find((s) => W.isIndoor(s.x, s.z) === B && !L.walled(s.x, s.z, c.x, c.z) && (pl.pos.set(s.x, 0, s.z), L.face(c.x, c.z), r._reach(c.x, c.y || 0, c.z, Math.hypot(c.x - s.x, c.z - s.z)))); if (!out || !inn) continue;
      const res = { kind: c.kind, dOut: +Math.hypot(out.x - c.x, out.z - c.z).toFixed(2) }; let i = L.at(out.x, out.z, c.x, c.z); res.outside = !!(i && i.c === c); res.outPrompt = prompt();
      i = L.at(inn.x, inn.z, c.x, c.z, true); res.away = !!(i && i.c === c); i = L.at(inn.x, inn.z, c.x, c.z); res.front = !!(i && i.c === c); res.frontPrompt = prompt();
      // body turned away but the camera on it (third person): still fine
      const y = Math.atan2(c.x - pl.pos.x, c.z - pl.pos.z); for (let k = 0; k < 3; k++) { pl.camYaw = y; pl.h.yaw = y + Math.PI; r.update(1 / 30); a.input.endFrame(); pl.camYaw = y; } res.camOnly = !!(r.inter && r.inter.c === c);
      window.__c = c; window.__inn = inn; return res; }
    return null; });
  ok(pr, 'found a house cabinet with a spot outside its wall and a spot in front of it', pr);
  if (pr) { ok(!pr.outside && !/SEARCH|OPEN/.test(pr.outPrompt), 'outside the wall, ' + pr.dOut + ' m from it: no prompt', pr.outPrompt); ok(pr.front && /SEARCH/.test(pr.frontPrompt), 'inside, facing it: SEARCH prompt', pr.frontPrompt); ok(!pr.away, 'inside, back turned: no prompt'); ok(pr.camOnly, 'body turned away but camera on it: prompt stays'); }
  // 3. hold USE, TAKE ALL with room in the pack: the panel goes away by itself and the controls come back
  const t1 = await p.evaluate(() => { const a = window.__app, r = a.raid, pl = r.player, L = window.__L, c = window.__c, s = window.__inn; pl.bag.length = 0; L.at(s.x, s.z, c.x, c.z); const y = pl.camYaw; a.input.held.interact = true; for (let i = 0; i < 90 && !a.hud.panel; i++) L.step(1, y); a.input.held.interact = false;
    const res = { opened: !!a.hud.panel && a.hud.panel.kind === 'loot', n: c.items.length, ui: r.uiOpen }; const all = document.querySelector('#all'); res.btn = !!all; if (all) all.click();
    res.left = c.items.length; res.panel = !!a.hud.panel; res.dom = !!document.querySelector('.panel'); res.uiAfter = r.uiOpen; res.enabled = a.input.enabled; res.bag = pl.bag.reduce((n, q) => n + q.n, 0) + pl.weapons.length; L.step(3, y); res.prompt = r.inter && r.inter.c === c ? r.inter.label : ''; return res; });
  ok(t1.opened && t1.ui && t1.btn && t1.n > 0, 'holding USE in front of it opens the container', t1);
  ok(t1.left === 0 && !t1.panel && !t1.dom && !t1.uiAfter && t1.enabled !== false && t1.bag > 0, 'TAKE ALL empties it, closes the panel and gives the controls back', t1);
  // 4. TAKE ALL with a full pack: stays open and says so; CLOSE still works
  const t2 = await p.evaluate(() => { const a = window.__app, r = a.raid, pl = r.player, c = r.world.loot.find((q) => q !== window.__c && q.items.length > 1 && !q.items.some((i) => i.id === 'note')); pl.bag.length = 0; const nw = pl.weapons.length;
    // fill every slot with stacks nothing can merge into
    for (let i = 0; pl.bag.length < pl.slots && i < 400; i++) pl.bag.push({ id: 'scrap', n: 9999 });
    while (pl.weapons.length < 2) pl.weapons.push(pl.weapons[0]);
    a.hud.openLoot(c); const n0 = c.items.length; document.querySelector('#all').click(); const info = document.querySelector('.panel .foot .info');
    const res = { n0, left: c.items.length, panel: !!a.hud.panel, info: info ? info.textContent : '', btn: !!document.querySelector('#all') }; document.querySelector('#cl').click(); res.closed = !a.hud.panel && !r.uiOpen; pl.bag.length = 0; pl.weapons.length = nw; return res; });
  ok(t2.panel && t2.left > 0 && /PACK FULL/.test(t2.info) && t2.btn && t2.closed, 'TAKE ALL with a full pack keeps the panel open and says PACK FULL', t2);
  // 5. controller: A on TAKE ALL closes the panel and the focus ring does not stay on a button that is gone
  const t3 = await p.evaluate(() => { const a = window.__app, r = a.raid, pl = r.player, P = window.__pad, c = r.world.loot.find((q) => q !== window.__c && q.items.length > 0 && !q.items.some((i) => i.id === 'note')); pl.bag.length = 0; a.hud.openLoot(c);
    a.mode = 'raid'; P.on = true; const poll = (n) => { for (let i = 0; i < n; i++) a.pad.poll(1 / 30); }; P.b[12] = 1; poll(2); P.b[12] = 0; poll(2); const all = document.querySelector('#all'); a.pad.setFocus(all); const res = { focus: a.pad.focus === all };
    P.b[0] = 1; poll(1); res.panel = !!a.hud.panel; res.left = c.items.length; poll(2); P.b[0] = 0; poll(2); res.focusAfter = a.pad.focus ? a.pad.focus.isConnected : null; res.ring = document.querySelectorAll('.padfocus').length; res.reopened = !!a.hud.panel; res.use = !!a.input.held.interact; P.on = false; poll(2); a.mode = 'probe'; return res; });
  ok(t3.focus && !t3.panel && t3.left === 0, 'controller A on TAKE ALL takes everything and closes the panel', t3);
  ok(t3.focusAfter !== true && t3.ring === 0 && !t3.reopened && !t3.use, 'no focus ring left behind, and the same press does not start another USE', t3);
  console.log('errors:', errs.length ? errs : 'none'); if (errs.length) fails++; console.log(fails ? fails + ' FAILED' : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
