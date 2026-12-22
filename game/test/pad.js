// Controller + TV mode test with a simulated standard gamepad. Usage: node pad.js (serve game/public on 8099)
const { chromium, devices } = require('playwright');
const PORT = process.env.PORT || 8099; const out = process.env.OUT || '/tmp';
let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, userAgent: devices['iPhone 15 Pro'].userAgent });
  await ctx.addInitScript(() => { const P = window.__pad = { on: false, axes: [0, 0, 0, 0], b: new Array(17).fill(0), rumbles: 0 }; navigator.getGamepads = () => (P.on ? [{ connected: true, mapping: 'standard', id: 'Test pad', index: 0, axes: P.axes, buttons: P.b.map((v) => ({ pressed: v > 0.5, value: v })), vibrationActuator: { playEffect: () => { P.rumbles++; return Promise.resolve(); } } }] : [null]); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 500))); p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.goto(`http://localhost:${PORT}/index.html?p=padtest`); const E = (f, a) => p.evaluate(f, a); const W = (f, a, t = 120000) => p.waitForFunction(f, a, { timeout: t, polling: 50 });
  await W(() => window.__app && window.__app.mode === 'title'); await E(() => { window.__app.save.reset(); window.__app.save.data.roam = null; window.__app.gfx.setQuality(0); window.__app.menus.title(); });
  const tap = async (i, ms = 90) => { await E((i) => { window.__pad.b[i] = 1; }, i); await p.waitForTimeout(ms); await E((i) => { window.__pad.b[i] = 0; }, i); await p.waitForTimeout(90); };
  const focusText = () => E(() => { const f = document.querySelector('.padfocus'); return f ? f.textContent.trim().slice(0, 40) : null; });
  try {
  ok(await E(() => !document.body.classList.contains('pad') && !document.body.classList.contains('tv')), 'no controller: touch layout, no TV mode');
  await E(() => { window.__pad.on = true; }); await tap(0); await W(() => document.body.classList.contains('pad'));
  ok(await E(() => document.body.classList.contains('tv')), 'first press wakes controller mode and TV mode follows it'); ok(await E(() => window.__app.mode === 'title' && !!document.querySelector('.title')), 'and that first press did not also click something');
  await W(() => document.querySelector('.padfocus')); const f0 = await focusText(); ok(/BEGIN/.test(f0), 'the focus ring starts on the main button', f0);
  await tap(13); const f1 = await focusText(); await tap(13); const f2 = await focusText(); ok(f1 !== f0 && f2 !== f1, 'D-pad moves the ring down the title menu', [f1, f2]);
  // settings by controller
  for (let i = 0; i < 6 && !/SETTINGS/.test(await focusText()); i++) await tap(13); await tap(0); await W(() => /SETTINGS/.test((document.querySelector('.panel h2') || {}).textContent || ''));
  await E(() => { const r = document.querySelector('input[data-k="sens"]'); window.__app.pad.setFocus(r); }); const s0 = await E(() => window.__app.save.data.settings.sens); await tap(15); const s1 = await E(() => window.__app.save.data.settings.sens); ok(s1 > s0, 'left and right adjust a slider', [s0, s1]);
  await E(() => { const bt = [...document.querySelectorAll('.seg[data-k="tv"] button')].find((x) => /NEVER/.test(x.textContent)); window.__app.pad.setFocus(bt); }); await tap(0); await p.waitForTimeout(150);
  ok(await E(() => window.__app.save.data.settings.tv === 2 && !document.body.classList.contains('tv') && document.body.classList.contains('pad')), 'TV mode can be switched off while the controller stays');
  await E(() => { window.__app.save.data.settings.tv = 0; window.__app.pad.applyTv(); }); await p.screenshot({ path: out + '/pad_settings.png' });
  await tap(1); await W(() => document.querySelector('.title')); ok(true, 'B goes back');
  // free-roam screen and deploy by controller
  await p.waitForTimeout(200); await E(() => window.__app.pad.setFocus(document.querySelector('[data-a="ow"]')));
  await tap(0); await W(() => document.querySelector('.lobby [data-a="go"]')); await p.waitForTimeout(200); await p.screenshot({ path: out + '/pad_roam.png' });
  const names = []; for (let i = 0; i < 10; i++) { names.push(await focusText()); await tap(13); } ok(new Set(names).size >= 4, 'every control on the free-roam screen can be reached', [...new Set(names)]);
  await E(() => window.__app.pad.setFocus(document.querySelector('.lobby [data-a="go"]'))); await tap(0); await W(() => window.__app.mode === 'raid', null, 300000); await p.waitForTimeout(600);
  ok(await E(() => getComputedStyle(document.getElementById('b-fire')).display === 'none' && getComputedStyle(document.getElementById('objective')).fontSize === '15px'), 'in play the touch buttons are gone and the HUD is larger');
  // movement and look
  await E(() => { const r = window.__app.raid; r.player.safe = false; r.ow.hq = null; for (const v of r.rivals) { v.puppet = true; v.pos.set(900, 0, 900); } r.player.pos.set(0, 0, 0); const f = r.world.nearestFree(0, 0); if (f) r.player.pos.set(f[0], 0, f[1]); });
  const p0 = await E(() => { const q = window.__app.raid.player; return [q.pos.x, q.pos.z, q.camYaw]; }); await E(() => { window.__pad.axes[1] = -1; }); await p.waitForTimeout(1500); await E(() => { window.__pad.axes[1] = 0; }); await p.waitForTimeout(200);
  const p1 = await E(() => { const q = window.__app.raid.player; return [q.pos.x, q.pos.z, q.camYaw]; }); ok(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) > 1.5, 'left stick walks', Math.hypot(p1[0] - p0[0], p1[1] - p0[1]).toFixed(1));
  await p.waitForTimeout(400); const p2 = await E(() => { const q = window.__app.raid.player; return [q.pos.x, q.pos.z]; }); ok(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) < 0.4, 'and stops when released');
  await E(() => { window.__pad.axes[2] = 1; }); await p.waitForTimeout(700); await E(() => { window.__pad.axes[2] = 0; }); const y1 = await E(() => window.__app.raid.player.camYaw); ok(y1 < p1[2] - 0.5, 'right stick turns right', (p1[2] - y1).toFixed(2));
  // buttons
  await E(() => { window.__pad.b[6] = 1; }); await p.waitForTimeout(150); ok(await E(() => window.__app.input.aim), 'LT aims while held'); await E(() => { window.__pad.b[6] = 0; }); await p.waitForTimeout(120); ok(await E(() => !window.__app.input.aim), 'and stops on release');
  const mag = await E(() => window.__app.raid.player.weapon.mag); await tap(7, 200); await p.waitForTimeout(200); ok(await E(() => window.__app.raid.player.weapon.mag) < mag, 'RT fires'); ok(await E(() => window.__pad.rumbles) > 0, 'the controller rumbles');
  await tap(1); ok(await E(() => window.__app.input.crouch), 'B crouches'); await tap(1);
  await tap(15); await W(() => !!window.__app.hud.panel); ok(true, 'D-pad right opens the pack'); await p.waitForTimeout(200); await p.screenshot({ path: out + '/pad_pack.png' }); await tap(1); await W(() => !window.__app.hud.panel); ok(true, 'B closes it');
  // stash by controller
  await E(() => { const r = window.__app.raid; r.player.bag.push({ id: 'scrap', n: 9 }); r.ow.openStash(); }); await W(() => document.querySelector('#dep')); await p.waitForTimeout(200); await tap(3); await W(() => (window.__app.save.data.roam.stash.scrap || 0) === 9, null, 10000); ok(true, 'Y stores everything in the stash'); await tap(1); await W(() => !window.__app.hud.panel);
  // aim assist: a Scavenger a little right of the crosshair
  const setup = () => E(() => { const r = window.__app.raid, q = r.player, T = window.__dbg.THREE, cam = r.gfx.camera; const v = r.rivals[0]; v.puppet = true; v.dead = false; const d = new T.Vector3(); cam.getWorldDirection(d); d.y = 0; d.normalize(); const right = new T.Vector3(-d.z, 0, d.x); v.pos.set(cam.position.x + d.x * 20 + right.x * 1.6, 0, cam.position.z + d.z * 20 + right.z * 1.6); });
  const err = () => E(() => { const t = window.__app.pad.target(); return t ? t.ax : null; });
  await E(() => { const r = window.__app.raid; r.player.pos.set(r.player.pos.x, 0, r.player.pos.z); }); await setup(); await p.waitForTimeout(150); const a0 = await err(); ok(a0 !== null && a0 > 0.03, 'aim assist sees a Scavenger near the crosshair', a0); const yawA = await E(() => window.__app.raid.player.camYaw);
  await E(() => { window.__pad.b[6] = 1; window.__pad.axes[3] = 0.0; window.__pad.axes[2] = 0.16; }); await p.waitForTimeout(700); await E(() => { window.__pad.b[6] = 0; window.__pad.axes[2] = 0; }); const yawB = await E(() => window.__app.raid.player.camYaw);
  await E(() => { window.__app.save.data.settings.assist = 0; window.__app.raid.player.camYaw = 0; }); await p.waitForTimeout(100); const yawC = await E(() => window.__app.raid.player.camYaw); await E(() => { window.__pad.b[6] = 1; window.__pad.axes[2] = 0.16; }); await p.waitForTimeout(700); await E(() => { window.__pad.b[6] = 0; window.__pad.axes[2] = 0; }); const yawD = await E(() => window.__app.raid.player.camYaw);
  ok(a0 > 0 && (yawA - yawB) > (yawC - yawD) + 0.01, 'while aiming it leans the view toward them (more turn than the stick alone)', { withAssist: +(yawA - yawB).toFixed(3), without: +(yawC - yawD).toFixed(3) });
  // the strength steps: HIGH leans harder than LOW over the same held aim
  const lean = async (lv) => { await E(({ lv, y }) => { window.__app.save.data.settings.assist = lv; window.__app.raid.player.camYaw = y; }, { lv, y: yawA }); await p.waitForTimeout(200); await setup(); await p.waitForTimeout(150); const y0 = await E(() => window.__app.raid.player.camYaw); await E(() => { window.__pad.b[6] = 1; window.__pad.axes[2] = 0.16; }); await p.waitForTimeout(700); await E(() => { window.__pad.b[6] = 0; window.__pad.axes[2] = 0; }); return y0 - await E(() => window.__app.raid.player.camYaw); };
  const lo = await lean(1), hi = await lean(3); ok(lo > 0.01 && hi > lo + 0.008, 'aim assist LOW leans a little, HIGH leans more', { low: +lo.toFixed(3), high: +hi.toFixed(3) });
  ok(await E(() => { const r = window.__app.raid, v = r.rivals[0], keep = v.pos.x; const fake = { pos: v.pos.clone(), dead: false, safe: false, net: true }; v.pos.x += 500; const c0 = r.coop; r.coop = { list: [fake] }; const t = window.__app.pad.target(); r.coop = c0; v.pos.x = keep; return !t; }), 'and it never picks another player');
  await E(() => { window.__app.save.data.settings.assist = 2; window.__app.raid.rivals[0].pos.set(900, 0, 900); });
  // pause and resume
  await tap(9); await W(() => window.__app.mode === 'paused'); ok(/RESUME/.test(await focusText() || ''), 'Start pauses with the ring on RESUME'); await tap(9); await W(() => window.__app.mode === 'raid'); ok(true, 'Start resumes');
  // touching the glass hands control back
  await p.touchscreen.tap(600, 200); await p.waitForTimeout(300); ok(await E(() => !document.body.classList.contains('pad') && getComputedStyle(document.getElementById('b-fire')).display !== 'none'), 'touching the screen brings the touch buttons back');
  await tap(0); await W(() => document.body.classList.contains('pad')); ok(true, 'and a button press takes it again');
  await E(() => { window.__pad.on = false; }); await W(() => window.__app.mode === 'paused', null, 10000); ok(await E(() => !document.body.classList.contains('pad')), 'losing the controller pauses the game');
  } catch (e) { console.log('TEST CRASH', e.stack || e); fails++; }
  console.log('errors:', errs.length ? errs : 'none'); if (errs.length) fails++;
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})();
