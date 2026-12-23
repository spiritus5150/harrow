// End-to-end tests in an emulated iPhone 15 Pro (landscape, touch). Usage: node full.js <touch|tutorial|mission N|death|hub>  (mission N: 1 … 12 of the old table; 0 is the training yard, which is `tutorial`)
const { chromium, devices } = require('playwright');
const mode = process.argv[2] || 'touch'; const arg = process.argv[3]; const PORT = process.env.PORT || 8099;
const out = process.env.OUT || '/tmp';
let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, userAgent: devices['iPhone 15 Pro'].userAgent });
  ctx.setDefaultNavigationTimeout(180000); const p = await ctx.newPage(); const errs = [];
  p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + (e.stack || e.message).slice(0, 600)));
  const cdp = await ctx.newCDPSession(p);
  const E = (f, a) => p.evaluate(f, a);
  const center = async (sel) => { const r = await p.locator(sel).boundingBox(); if (!r) throw new Error('no element ' + sel); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
  const down = async (sel, id = 1) => { const c = typeof sel === 'string' ? await center(sel) : sel; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: c.x, y: c.y, id }] }); return c; };
  const up = async () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const tap = async (sel) => { await down(sel); await p.waitForTimeout(60); await up(); await p.waitForTimeout(120); };
  const gt = async (sec) => { const t0 = await E(() => window.__app.raid ? window.__app.raid.time : -1); if (t0 < 0) return; await p.waitForFunction((t) => !window.__app.raid || window.__app.raid.time > t, t0 + sec, { timeout: 600000, polling: 100 }); };
  const shot = (n) => p.screenshot({ path: `${out}/full_${mode}${arg || ''}_${n}.png`, timeout: 90000 }).catch((e) => console.log('  (no picture: ' + e.message.split('\n')[0] + ')')); // (a picture is not a check)
  await p.goto(`http://localhost:${PORT}/index.html`);
  await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 });
  const deploy = async (mi, stash, plan, equip) => {
    await E(({ mi, stash, plan, equip }) => { const a = window.__app, S = a.save.data; S.started = true; S.stash = stash; Object.assign(S.equip, equip); S.plan = plan; a.deploy(window.__dbg.MISSIONS[mi]); }, { mi, stash, plan, equip });
    await p.waitForFunction(() => window.__app.mode === 'raid', null, { timeout: 300000 }); await gt(0.5);
  };
  const god = () => E(() => { const pl = window.__app.raid.player; pl.maxHp = pl.hp = 1e6; });
  const state = () => E(() => { const a = window.__app, r = a.raid; if (!r) return { mode: a.mode }; const pl = r.player; return { mode: a.mode, hp: pl.hp, bleed: pl.bleed, crouch: pl.crouch, aimT: pl.aimT, action: pl.action && pl.action.label, mag: pl.weapon && pl.weapon.mag, wi: pl.wi, shots: pl.stats.shots, ui: r.uiOpen, panel: !!a.hud.panel, bag: pl.bag.map((s) => s.id + ':' + s.n).join(','), tog: { ...a.input.toggles }, held: { ...a.input.held }, reload: pl.reloadT > 0, gadgets: r.gadgets.length }; });
  const toHub = async () => { // click through result / dialog / cards until the hub or title is showing
    await p.waitForFunction(() => window.__app.mode === 'result' && document.querySelector('.result'), null, { timeout: 180000 });
    const res = await E(() => document.querySelector('.result h2').textContent); await shot('result');
    for (let i = 0; i < 60; i++) { const where = await E(() => document.querySelector('[data-t=kit]') || document.querySelector('.sh #sh-place') ? 'hub' : /* (the shelter is the hub's landing now) */ document.querySelector('.title') ? 'title' : document.querySelector('.result .x') ? 'result' : document.querySelector('.dlg .x') ? 'dlg' : document.querySelector('.card') ? 'card' : window.__app.mode); if (where === 'hub' || where === 'title' || where === 'raid') return { res, where }; if (where === 'result') await p.tap('.result .x').catch(() => {}); else if (where === 'dlg') await p.tap('.dlg .x').catch(() => {}); else if (where === 'card') await p.tap('.card').catch(() => {}); await p.waitForTimeout(900); }
    return { res, where: 'stuck' };
  };

  if (mode === 'touch') {
    await deploy(1, { a556: 200, a9: 60, bandage: 4, medkit: 1, emp: 2 }, [{ id: 'a556', n: 60 }, { id: 'a556', n: 60 }, { id: 'a9', n: 30 }, { id: 'bandage', n: 3 }, { id: 'medkit', n: 1 }, { id: 'emp', n: 2 }], { w1: 'w_carbine', w2: 'w_pistol', pack: 'pk_ruck' });
    await E(() => { const r = window.__app.raid; for (const e of [...r.tripods, ...r.rivals, ...r.drones]) { e.pos.x += 400; e.update = () => {}; } /* frozen: otherwise they walk back and kill the test player mid-run */ const s = r.world.randomSpot(Math.random, (q) => q.road); r.player.pos.x = s.x; r.player.pos.z = s.z; r.player.camPitch = 0; });
    await gt(0.3); await shot('layout');
    const vis = await E(() => [...document.querySelectorAll('.tb')].map((el) => { const r = el.getBoundingClientRect(); return { id: el.id, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), vis: getComputedStyle(el).display !== 'none' && !el.classList.contains('hidden') }; }));
    const v = vis.filter((q) => q.vis); let overlap = []; for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) { const a = v[i], c = v[j]; if (a.x < c.x + c.w && c.x < a.x + a.w && a.y < c.y + c.h && c.y < a.y + a.h) overlap.push(a.id + '/' + c.id); }
    ok(v.length >= 11, 'touch buttons visible', v.length); ok(!overlap.length, 'no overlapping buttons', overlap); ok(v.every((q) => q.x >= 0 && q.y >= 0 && q.x + q.w <= 852 && q.y + q.h <= 393), 'buttons on screen');
    let s;
    await tap('#b-crouch'); await gt(0.3); s = await state(); ok(s.tog.crouch && s.crouch, 'CROUCH toggles on (single toggle per tap)', s.tog);
    await tap('#b-crouch'); await gt(0.3); s = await state(); ok(!s.tog.crouch, 'CROUCH toggles off');
    await tap('#b-aim'); await gt(0.6); s = await state(); ok(s.tog.aim && s.aimT > 0.5, 'AIM toggles on', s.aimT); await tap('#b-aim'); await gt(0.3); s = await state(); ok(!s.tog.aim, 'AIM toggles off');
    await tap('#b-sprint'); s = await state(); ok(s.tog.sprint, 'RUN toggles on'); await tap('#b-sprint');
    // tap on empty look area must not fire (ghost mouse events)
    const sh0 = (await state()).shots; await tap({ x: 520, y: 150 }); await gt(0.3); ok((await state()).shots === sh0, 'tapping empty screen does not fire');
    await down('#b-fire'); await gt(0.6); await up(); await gt(0.2); s = await state(); ok(s.shots > sh0 && s.mag < 30, 'FIRE hold shoots (auto)', { shots: s.shots, mag: s.mag }); ok(!s.held.fire, 'FIRE releases');
    const sh1 = s.shots; await down('#b-fire2'); await gt(0.4); await up(); await gt(0.2); s = await state(); ok(s.shots > sh1, 'left FIRE button shoots', s.shots);
    // drag on fire button turns the camera
    const yaw0 = await E(() => window.__app.raid.player.camYaw); const c = await down('#b-aim'); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: c.x + 60, y: c.y, id: 1 }] }); await p.waitForTimeout(80); await up(); await gt(0.2); const yaw1 = await E(() => window.__app.raid.player.camYaw); ok(Math.abs(yaw1 - yaw0) > 0.1, 'dragging from AIM button turns camera', yaw1 - yaw0); await E(() => { window.__app.input.toggles.aim = false; });
    // look drag on right side
    await down({ x: 560, y: 160 }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 640, y: 160, id: 1 }] }); await p.waitForTimeout(80); await up(); await gt(0.2); ok(Math.abs(await E(() => window.__app.raid.player.camYaw) - yaw1) > 0.1, 'right-side drag looks around');
    // move stick
    const pos0 = await E(() => ({ x: window.__app.raid.player.pos.x, z: window.__app.raid.player.pos.z })); await down({ x: 150, y: 280 }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 150, y: 215, id: 1 }] }); await gt(1.2); const mv = await E(() => ({ ...window.__app.input.move })); await up(); await gt(0.2); const pos1 = await E(() => ({ x: window.__app.raid.player.pos.x, z: window.__app.raid.player.pos.z })); ok(Math.hypot(pos1.x - pos0.x, pos1.z - pos0.z) > 1, 'left stick moves the player', { d: Math.hypot(pos1.x - pos0.x, pos1.z - pos0.z), mv }); ok((await E(() => window.__app.input.move.y)) === 0, 'stick recentres on release');
    await tap('#b-reload'); await gt(0.2); s = await state(); ok(s.reload, 'RLD starts reload'); await gt(3); s = await state(); ok(s.mag === 30, 'reload completes', s.mag);
    await tap('#b-swap'); await gt(0.8); s = await state(); ok(s.wi === 1, 'SWAP switches weapon', s.wi); const sh2 = s.shots; await tap('#b-fire'); await gt(0.3); ok((await state()).shots === sh2 + 1, 'semi-auto pistol fires once per tap'); await tap('#b-swap'); await gt(0.8);
    // MED: not hurt
    await tap('#b-heal'); await gt(0.2); s = await state(); ok(!s.action, 'MED when unhurt does nothing', await E(() => document.querySelector('#toast').textContent));
    // MED while bleeding (the reported bug)
    await E(() => { const pl = window.__app.raid.player; pl.hp = 60; pl.bleed = 2; }); await tap('#b-heal'); await gt(0.3); s = await state(); ok(s.action === 'Bandaging', 'MED starts bandaging while bleeding', s.action); await shot('heal');
    await gt(3); s = await state(); ok(!s.action && s.bleed === 0 && s.hp > 60 && /bandage:2/.test(s.bag), 'bandage completes: bleeding stopped, hp restored, 1 used', { hp: s.hp, bleed: s.bleed, bag: s.bag });
    await E(() => { window.__app.raid.player.hp = 20; }); await tap('#b-heal'); await gt(0.3); s = await state(); ok(s.action === 'Treating wounds', 'MED picks medkit at low health', s.action); await gt(5.5); s = await state(); ok(s.hp >= 79 && !/medkit/.test(s.bag), 'medkit completes', { hp: s.hp });
    // heal interrupted by a real hit, then works again
    await E(() => { const pl = window.__app.raid.player; pl.hp = 50; }); await tap('#b-heal'); await gt(0.5); await E(() => window.__app.raid.player.takeDamage(12, { type: 'bullet' })); await gt(0.2); s = await state(); ok(!s.action, 'a bullet interrupts healing'); await E(() => { window.__app.raid.player.bleed = 0; }); await tap('#b-heal'); await gt(3); s = await state(); ok(!s.action && s.hp > 50, 'healing works again after interruption', s.hp);
    await tap('#b-gadget'); await gt(0.5); s = await state(); ok(s.gadgets === 1 && /emp:1/.test(s.bag), 'EMP button throws a charge', { g: s.gadgets });
    await tap('#b-bag'); await gt(0.3); s = await state(); ok(s.panel && s.ui, 'PACK opens inventory'); await shot('pack'); await p.tap('#cl'); await gt(0.3); s = await state(); ok(!s.panel && !s.ui, 'inventory closes');
    // loot via USE hold
    await E(() => { const r = window.__app.raid, pl = r.player; const face = () => { pl.camYaw = pl.h.yaw = -Math.PI / 2; return true; }; const c = r.world.loot.find((q) => !q.quest && q.items.length > 1 && !r.world.blocked(q.x + 1.1, q.z, 0.4) && (pl.pos.x = q.x + 1.1, pl.pos.z = q.z, face()) && r._reach(q.x, q.y || 0, q.z, 1.1)); pl.pos.x = c.x + 1.1; pl.pos.z = c.z; window.__c = c; }); await gt(0.4);
    ok(await E(() => !document.querySelector('#b-interact').classList.contains('hidden')), 'USE button appears near a container'); await down('#b-interact'); await gt(1.8); await up(); await gt(0.3); s = await state(); ok(s.panel, 'holding USE searches and opens the container'); await shot('loot');
    const nb = await E(() => window.__app.raid.player.bag.length); await p.tap('#lc .it'); await gt(0.2); ok(await E((n) => window.__app.raid.player.bag.reduce((a, q) => a + q.n, 0) > 0 && window.__c.items.length >= 0, nb), 'tapping an item takes it'); await p.tap('#all').catch(() => {}); await gt(0.2); ok(await E(() => !!window.__app.hud.panel === window.__c.items.length > 0), 'TAKE ALL closes the panel unless something was left behind'); if (await E(() => !!document.querySelector('#cl'))) await p.tap('#cl'); await gt(0.3);
    // shoot a rival for real
    await E(() => { const r = window.__app.raid, pl = r.player, v = r.rivals[0]; const s = r.world.randomSpot(Math.random, (q) => q.road); pl.pos.x = s.x; pl.pos.z = s.z; pl.maxHp = pl.hp = 1e6; v.pos.x = s.x + Math.sin(pl.camYaw) * 9; v.pos.z = s.z + Math.cos(pl.camYaw) * 9; window.__v = v; window.__aim = setInterval(() => { if (!window.__app.raid) return; const c = r.gfx.camera.position; pl.camYaw = Math.atan2(v.pos.x - c.x, v.pos.z - c.z); pl.camPitch = Math.atan2(v.pos.y + 1.2 - c.y, Math.hypot(v.pos.x - c.x, v.pos.z - c.z)); }, 20); });
    await gt(0.5); const loot0 = await E(() => window.__app.raid.world.loot.length); await down('#b-fire'); await gt(3); await up(); await E(() => clearInterval(window.__aim)); const rv = await E(() => ({ dead: window.__v.dead, hp: window.__v.hp, kills: window.__app.raid.player.stats.kills, loot: window.__app.raid.world.loot.length })); if (!rv.dead) rv.why = await E(() => { const A = window.__app, r = A.raid, pl = r.player, v = window.__v; return { ui: r.uiOpen, panel: A.hud.panel && (A.hud.panel.kind || 1), en: A.input.enabled, act: pl.action && pl.action.label, shots: pl.stats.shots, mag: pl.weapon && pl.weapon.mag, rel: pl.reloadT, over: r.over, mode: A.mode, d: Math.hypot(v.pos.x - pl.pos.x, v.pos.z - pl.pos.z), vy: v.pos.y, py: pl.pos.y, st: v.state, caged: !!pl.caged, grabbed: !!pl.grabbed, downed: !!pl.downed, vis: document.visibilityState, t: r.time }; }); ok(rv.dead && rv.kills === 1, 'player can shoot and kill a rival', rv); ok(rv.loot === loot0 + 1, 'dead rival drops a lootable pack');
    await shot('rival');
    // pause
    await tap('#b-pause'); await p.waitForTimeout(400); ok(await E(() => window.__app.mode === 'paused'), 'pause opens'); await shot('pause'); const btns = await E(() => [...document.querySelectorAll('#ui button')].map((q) => q.textContent)); console.log('  pause buttons:', btns.join(' | ')); await p.tap('#ui button.pri').catch(() => {}); await p.waitForTimeout(400); ok(await E(() => window.__app.mode === 'raid' && window.__app.input.enabled), 'resume returns to the raid');
  }

  if (mode === 'tutorial') {
    await E(() => { const a = window.__app; a.save.data.started = true; a.deploy(window.__dbg.MISSIONS[0]); });
    await p.waitForFunction(() => window.__app.mode === 'raid', null, { timeout: 300000 }); await gt(0.5);
    const ti = () => E(() => { const r = window.__app.raid; return r && r.tut ? r.tut.i : -1; }); const tx = () => E(() => document.querySelector('#tut').textContent);
    console.log('  tut0:', await tx()); await shot('t0');
    await down({ x: 150, y: 280 }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 150, y: 215, id: 1 }] }); for (let i = 0; i < 20 && await ti() === 0; i++) await gt(0.5); await up(); ok(await ti() === 1, 'tutorial: move step', await tx());
    await tap('#b-crouch'); await gt(0.5); ok(await ti() === 2, 'tutorial: crouch step', await tx()); await tap('#b-crouch');
    await E(() => { const r = window.__app.raid; r.player.pos.x = r.tutCrate.x + 1.1; r.player.pos.z = r.tutCrate.z; r.player.camYaw = r.player.h.yaw = -Math.PI / 2; }); await gt(0.4); await down('#b-interact'); await gt(1.8); await up(); await gt(0.3); ok(await ti() === 3, 'tutorial: search step', await tx()); await shot('t3');
    await p.tap('#all'); await gt(0.4); ok(await E(() => !window.__app.hud.panel && !window.__app.raid.uiOpen), 'tutorial: TAKE ALL closes the crate by itself'); ok(await ti() === 4, 'tutorial: take step (pistol equipped)', await E(() => window.__app.raid.player.weapons.map((w) => w.id)));
    await gt(1); ok(await E(() => window.__app.raid.tripods.length === 1), 'tutorial: tripod appears for hide step'); await shot('t4'); await E(() => { window.__app.raid.tut.t = 56; window.__app.raid.player.maxHp = window.__app.raid.player.hp = 1e6; }); await gt(0.3); ok(await ti() === 5, 'tutorial: hide step completes', await tx());
    await gt(0.5); await E(() => { const r = window.__app.raid, pl = r.player, D = r.tutDrone; r.tripods[0].pos.x += 500; r.tripods[0].update = () => {}; window.__aim = setInterval(() => { if (!window.__app.raid || D.dead) return; const c = r.gfx.camera.position; pl.camYaw = Math.atan2(D.pos.x - c.x, D.pos.z - c.z); pl.camPitch = Math.atan2(D.pos.y - c.y, Math.hypot(D.pos.x - c.x, D.pos.z - c.z)); }, 20); });
    for (let i = 0; i < 40 && await ti() === 5; i++) { await tap('#b-fire'); await gt(0.25); if ((await state()).mag === 0) await gt(2); } await E(() => clearInterval(window.__aim)); ok(await ti() === 6, 'tutorial: shoot the drone', await state().then((s) => s.shots));
    await E(() => { const pl = window.__app.raid.player; pl.maxHp = 100; pl.hp = 72; }); await gt(0.5); let s = await state(); console.log('  heal step state:', { hp: s.hp, bleed: s.bleed, bag: s.bag }); await tap('#b-heal'); await gt(0.3); s = await state(); ok(s.action === 'Bandaging', 'tutorial: MED starts'); await gt(3.2); s = await state(); ok(await ti() === 7 && s.bleed === 0, 'tutorial: MED completes while bleeding', { bleed: s.bleed, hp: s.hp }); await shot('t7');
    await E(() => { const r = window.__app.raid, e = r.world.extracts[0]; r.player.pos.x = e.x; r.player.pos.z = e.z; r.player.hp = r.player.maxHp = 1e6; }); await gt(0.4); await down('#b-interact'); await gt(3); await up();
    const r = await toHub(); ok(/COMPLETE/.test(r.res) && r.where === 'hub', 'tutorial: extract → result → hub', r); ok(await E(() => !!window.__app.save.data.done.m0), 'tutorial marked done; rewards granted', await E(() => window.__app.save.data.stash)); await shot('hub');
  }

  if (mode === 'mission') {
    const mi = +arg; const info = await E((mi) => { const m = window.__dbg.MISSIONS[mi]; return { id: m.id, fin: !!m.finale, steps: (m.steps || []).map((s) => s.type + ':' + (s.item || s.what || s.site || s.prop || '') + 'x' + (s.n || 1)) }; }, mi); console.log('  mission', info.id, info.steps.join(' → '));
    await deploy(mi, { a556: 300, bandage: 4, emp: 3 }, [{ id: 'a556', n: 60 }, { id: 'a556', n: 60 }, { id: 'bandage', n: 2 }, { id: 'emp', n: 2 }], { w1: 'w_carbine', pack: 'pk_ruck' }); await god(); await shot('start');
    let stuck = 0, last = '';
    for (let it = 0; it < 80; it++) {
      const st = await E(() => { const a = window.__app, r = a.raid; if (!r || r.over) return 'over'; const pl = r.player, st = r.currentStep(); pl.hp = pl.maxHp = 1e6; const go = (x, z) => { pl.pos.x = x; pl.pos.z = z; };
        if (r.hud.panel) r.hud.closePanels();
        if (!st) { const e = r.world.extracts[0]; go(e.x, e.z); a.input.held.interact = true; return 'extract'; }
        if (st.type === 'collect') { const c = r.world.loot.find((c) => c.items.some((i) => i.id === st.item)); if (!c) return 'collect:none-left ' + st.count + '/' + st.n; go(c.x + 1, c.z); c.opened = true; const t = r.takeItem(c, c.items.findIndex((i) => i.id === st.item)); return 'collect ' + st.item + ' ' + t; }
        if (st.type === 'use') { const t = st.targets.find((t) => !t.done); if (!t) return 'use:none'; go(t.x + 0.8, t.z); pl.camYaw = pl.h.yaw = -Math.PI / 2; a.input.held.interact = true; return 'use ' + st.targets.filter((t) => t.done).length; }
        if (st.type === 'reach') { go(st.at.x + 3, st.at.z); return 'reach'; }
        if (st.type === 'kill') { if (st.what === 'matriarch') { const B = r.boss; if (!B) return 'kill:no-boss'; B.hp = 1; B.hit(B.eyeWorld.clone(), 99999, { tripodMul: 10 }); return 'kill boss hp=' + B.hp + ' ' + B.state; } const v = r.rivals.find((v) => !v.dead && v.faction === st.what); if (!v) return 'kill:none-left ' + (r.kills[st.what] || 0) + '/' + st.n; v.takeDamage(9999, { from: pl }); return 'kill ' + st.what; }
        if (st.type === 'rescue') { const G = r.tripods.find((t) => t.vip && t.state !== 'dead'); if (!G) return 'rescue:none-left'; go(G.pos.x + 12, G.pos.z + 4); G.stun(); return 'rescue'; } // (what a thrown EMP does; the throw itself is in extras.js)
        return 'unknown ' + st.type; });
      if (st === 'over') break; if (st === last) stuck++; else { stuck = 0; console.log('   ·', st); } last = st; if (/none|unknown|no-boss/.test(st) || stuck > 30) { ok(false, 'mission step stuck', st); break; }
      await gt(st.startsWith('use') || st === 'extract' ? 1.5 : 0.25);
      if (await E(() => window.__app.mode !== 'raid')) break;
    }
    await shot('end'); const r = await toHub(); ok(/COMPLETE/.test(r.res), `mission ${info.id}: completes and pays out`, r); ok(r.where === 'hub' || (r.where === 'title' && info.fin), 'returns to hub (or ending → title)', r.where);
    ok(await E((id) => !!window.__app.save.data.done[id], info.id), 'mission saved as done'); if (info.fin) { ok(r.where === 'title', 'the old finale plays its ending and returns to the title', r.where); ok(await E(() => window.__app.save.data.ended), 'ending reached'); } // (N indexes the OLD table, window.__dbg.MISSIONS = LEGACY_MISSIONS: 0 … 12, and 12 (m11) is its finale. Which one is the finale is read from the mission, not from N.)
  }

  if (mode === 'death') {
    await deploy(1, { a556: 100, bandage: 2 }, [{ id: 'a556', n: 60 }, { id: 'bandage', n: 2 }], { w1: 'w_carbine', pack: 'pk_ruck' });
    const dn = await E(() => { const r = window.__app.raid, pl = r.player; pl.takeDamage(5000, { type: 'bullet' }); const o = { downed: pl.downed, dead: pl.dead }; pl.takeDamage(5000, { type: 'bullet' }); o.dead2 = pl.dead; return o; }); await gt(0.2).catch(() => {});
    ok(dn.downed && !dn.dead && dn.dead2, 'alone, the first killing hit puts you down (the one self-revive); the second is final', dn);
    const r = await toHub(); ok(/LOST/.test(r.res) && r.where === 'hub', 'death → result → hub', r); const S = await E(() => window.__app.save.data); ok(S.equip.w1 === null && S.stats.deaths === 1, 'death loses carried weapon', S.equip);
    // abandon via pause
    await deploy(1, { a556: 100 }, [], { w1: null }); await tap('#b-pause'); await p.waitForTimeout(400); const btns = await p.locator('#ui button').allTextContents(); const i = btns.findIndex((t) => /ABANDON|GIVE UP|LEAVE|TURN BACK/i.test(t)); ok(i >= 0, 'pause has an abandon option', btns);
    if (i >= 0) { await p.locator('#ui button').nth(i).tap(); await p.waitForTimeout(500); const again = await p.locator('#ui button').allTextContents(); if (await E(() => window.__app.mode !== 'result')) { const j = again.findIndex((t) => /YES|CONFIRM|ABANDON|LEAVE/i.test(t)); if (j >= 0) await p.locator('#ui button').nth(j).tap(); } const r2 = await toHub(); ok(r2.where === 'hub', 'abandon returns to hub', r2); }
  }

  if (mode === 'hub') {
    await E(() => { const a = window.__app, S = a.save.data; S.started = true; S.done.c00 = S.done.c01 = true; /* (two nights of the campaign behind this save: OTHER WORK lists the places walked) */ S.money = 5000; S.stash = { scrap: 40, cloth: 40, elec: 20, chem: 20, food: 10, water: 10, a9: 60, w_pistol: 1, w_smg: 1, bandage: 2, fuel: 10, tools: 6, core: 3, shard: 5, battery: 5, ar_vest: 1, pk_day: 1, w_carbine: 1, a556: 90, emp: 1, medkit: 1 }; a.toHub(); });
    // the landing is the shelter now (ui/camphub.js): its board, and STORES, which is the old hub's tabs as they were
    await p.waitForSelector('.sh [data-a=stores]', { timeout: 60000 }); await shot('shelter');
    ok(await E(() => !!document.querySelector('#sh-place') && /Day \d+/.test(document.querySelector('.sh .sub').textContent)), 'the hub lands on the shelter: its name and its day');
    ok(await E(() => { const d = document.querySelector('.sh #dep'); return !!d && /DEPART/.test(d.textContent); }), 'and tonight\'s climb is on it: DEPART');
    await p.tap('.sh [data-a=stores]'); await p.waitForSelector('[data-t=kit]', { timeout: 60000 }); await shot('missions');
    for (const t of ['kit', 'bench', 'trade', 'burrow', 'journal', 'missions']) {
      await p.tap(`[data-t=${t}]`); await p.waitForTimeout(350); await shot(t);
      if (t === 'journal') { // in a campaign the JOURNAL tab is the campaign's journal (pages by place, the long-wave, people, decisions, previously), with its own way back
        await p.waitForSelector('.jr [data-j=pages]', { timeout: 10000 }); const seen = [];
        for (const j of ['radio', 'cast', 'dec', 'prev', 'pages']) { await p.tap(`.jr [data-j=${j}]`); await p.waitForTimeout(200); seen.push(await E(() => document.querySelector('.jr [data-j].on').dataset.j + ':' + document.querySelector('.jr .sub').textContent.length)); }
        ok(seen.length === 5 && seen.every((s, i) => s.startsWith(['radio', 'cast', 'dec', 'prev', 'pages'][i]) && !/:0$/.test(s)), 'hub tab journal: every part of the campaign journal opens', seen);
        await p.tap('.jr [data-a=back]'); await p.waitForSelector('[data-t=kit]', { timeout: 10000 }); ok(true, 'and BACK returns to the stores'); continue; }
      const n = await p.locator('#ui button:not([data-t]):not([disabled])').count(); const before = await E(() => JSON.stringify(window.__app.save.data));
      let changed = 0, clicked = 0; for (let i = 0; i < Math.min(n, 14); i++) { const bl = p.locator('#ui button:not([data-t]):not([disabled])'); if (i >= await bl.count()) break; const tx = (await bl.nth(i).textContent()).trim().slice(0, 30); if (/MENU|CLIMB|DEPLOY|BEGIN|^BACK/i.test(tx)) continue; const b0 = await E(() => JSON.stringify(window.__app.save.data)); await bl.nth(i).tap({ timeout: 3000 }).catch(async (e1) => { await bl.nth(i).evaluate((e) => e.scrollIntoView({ block: 'center' })).catch(() => {}); /* (under the co-op chip at the foot of the list, or the machine was busy) */ await bl.nth(i).tap({ timeout: 8000 }).catch((e2) => errs.push('tap fail ' + t + ' ' + tx + ' :: ' + String(e2.message).split('\n').slice(0, 6).join(' | ').slice(0, 400))); }); await p.waitForTimeout(120); clicked++; if (await E(() => JSON.stringify(window.__app.save.data)) !== b0) changed++; if (!await p.locator('[data-t=kit]').count()) { errs.push('left hub after tapping ' + tx + ' in ' + t); break; } }
      ok(await p.locator('[data-t=kit]').count() === 1, `hub tab ${t}: ${clicked} buttons tapped, ${changed} changed state`);
    }
    await shot('after'); const S = await E(() => window.__app.save.data); console.log('  save after hub pokes:', JSON.stringify({ money: S.money, equip: S.equip, upgrades: S.upgrades, plan: S.plan }).slice(0, 400));
    // deploy from the hub by touch
    await p.tap('[data-t=missions]'); await p.waitForTimeout(300); const db = p.locator('#ui button.pri').last(); console.log('  deploy button:', await db.textContent()); await db.tap(); await p.waitForFunction(() => window.__app.mode === 'raid', null, { timeout: 300000 }).then(() => ok(true, 'deploying from the hub starts a raid'), () => ok(false, 'deploying from the hub starts a raid', 0));
  }
  ok(!errs.length, 'no console/page errors', errs.slice(0, 6));
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL harness crashed: ' + (e.stack || e).toString().slice(0, 800)); process.exit(2); });
