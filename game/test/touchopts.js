// Touch and accessibility options in an emulated iPhone 15 Pro: settings persist, aim-assist steps, auto-fire, the layout
// editor, gyro, hold-vs-toggle, large text, colour-blind palette, reduced shake. Usage: PORT=8103 node touchopts.js
const { chromium, devices } = require('playwright');
const PORT = process.env.PORT || 8099; const out = process.env.OUT || '/tmp';
let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 852, height: 480 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, userAgent: devices['iPhone 15 Pro'].userAgent, permissions: ['accelerometer', 'gyroscope'] }); // (this Chromium asks for motion the way iOS does)
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 500))); p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  const cdp = await ctx.newCDPSession(p); const E = (f, a) => p.evaluate(f, a); const W = (f, a, t = 120000) => p.waitForFunction(f, a, { timeout: t, polling: 50 });
  const URL = `http://localhost:${PORT}/index.html?p=touchopts`;
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, i) => ({ x: q.x, y: q.y, id: i + 1 })) });
  const rect = (sel) => E((sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; }, sel);
  const gt = async (sec) => { const t0 = await E(() => window.__app.raid.time); await W((t) => window.__app.raid.time > t, t0 + sec, 600000); };
  const S = () => E(() => JSON.parse(JSON.stringify(window.__app.save.data.settings)));
  const seg = async (k, v) => { await p.tap(`.seg[data-k="${k}"] button[data-v="${v}"]`); await p.waitForTimeout(120); };
  try {
  await p.goto(URL); await W(() => window.__app && window.__app.mode === 'title');
  // a save from before the assist steps: ON becomes MEDIUM
  await E(() => { const k = Object.keys(localStorage).find((q) => /harrow\.save/.test(q)) || 'harrow.save.v1.touchopts'; localStorage.setItem(k, JSON.stringify({ v: 1, settings: { quality: 0, sens: 1, music: 0, sfx: 0, tv: 0, tvRes: 1, assist: 1, invertY: 0 } })); });
  await p.reload(); await W(() => window.__app && window.__app.mode === 'title'); let s = await S();
  ok(s.assist === 2 && s.sv === 2 && s.autoFire === 0 && s.gyro === 0 && s.textSize === 0 && s.cb === 0 && s.calm === 0 && s.holdAim === 0 && s.holdCrouch === 0 && s.lefty === 0 && s.touchOp === 1 && JSON.stringify(s.layout) === '{}', 'old save: assist ON migrates to MEDIUM, every new option starts off', s);
  // ---- the settings screen
  await E(() => { window.__app.gfx.setQuality(0); window.__app.menus.settings(() => window.__app.menus.title()); }); await p.waitForTimeout(200);
  ok(await E(() => [...document.querySelectorAll('.seg[data-k="assist"] button')].map((x) => x.textContent).join(',') === 'OFF,LOW,MEDIUM,HIGH' && document.querySelector('.seg[data-k="assist"] .on').textContent === 'MEDIUM'), 'aim assist is four steps and shows MEDIUM');
  await p.screenshot({ path: out + '/opts_settings1.png' });
  await seg('assist', 3); await seg('autoFire', 1); await seg('holdCrouch', 1); await seg('textSize', 1); await seg('cb', 1); await seg('calm', 1);
  await E(() => { const r = document.querySelector('input[data-k="gyroSens"]'); r.value = 1.5; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.screenshot({ path: out + '/opts_settings2.png' }); s = await S();
  ok(s.assist === 3 && s.autoFire === 1 && s.holdCrouch === 1 && s.textSize === 1 && s.cb === 1 && s.calm === 1 && s.gyroSens === 1.5, 'tapping the settings changes them', s);
  const cls = () => E(() => { const c = document.body.classList, cs = getComputedStyle(document.body); return { big: c.contains('big'), cb: c.contains('cb'), calm: c.contains('calm'), red: cs.getPropertyValue('--red').trim(), green: cs.getPropertyValue('--green').trim(), pal: window.__app.pal && window.__app.pal.bad, gcalm: !!window.__app.gfx.calm }; });
  let c = await cls(); ok(c.big && c.cb && c.calm && c.red === '#ff6ec7' && c.green === '#56b4e9' && c.pal === '#ff6ec7' && c.gcalm, 'large text, colour-blind palette and calm classes are applied at once', c);
  ok(await E(() => document.querySelector('.set-list').scrollTop > 0), 'the settings list keeps its scroll place when a tap redraws it');
  // ---- edit controls
  const def = await E(() => { const D = window.__app.opts.measure(); window.__app.opts.sig = ''; window.__app.opts.layout(); return D; });
  await p.tap('[data-a="edit"]'); await W(() => document.querySelector('.panel.edit .ed-b')); await p.waitForTimeout(150);
  const n = await E(() => document.querySelectorAll('.ed-b').length); ok(n === 17, 'the editor shows every button and the stick', n);
  let g = await rect('.ed-b[data-id="b-fire"]'); ok(Math.abs(g.x - def['b-fire'].cx) < 1 && Math.abs(g.y - def['b-fire'].cy) < 1 && Math.abs(g.w - 86) < 1, 'stand-ins start where the stylesheet puts the buttons', g);
  await p.screenshot({ path: out + '/opts_edit1.png' });
  await touch('touchStart', [g]); for (let i = 1; i <= 6; i++) { await touch('touchMove', [{ x: g.x - 20 * i, y: g.y - 12 * i }]); await p.waitForTimeout(20); } await touch('touchEnd', []); await p.waitForTimeout(120);
  let g2 = await rect('.ed-b[data-id="b-fire"]'); s = await S(); ok(Math.abs(g2.x - (g.x - 120)) < 2 && Math.abs(g2.y - (g.y - 72)) < 2 && !!s.layout['b-fire'], 'dragging moves a button and saves it', { g2, saved: s.layout['b-fire'] });
  ok(s.layout['b-fire'].ax === 1 && s.layout['b-fire'].ay === 1 && s.layout['b-fire'].dx < 1.5 && Object.keys(s.layout).length === 1, 'saved as a distance from the nearer safe edge in short-sides; untouched buttons are not saved', s.layout);
  await p.tap('[data-a="plus"]'); await p.tap('[data-a="plus"]'); await p.waitForTimeout(100); let g3 = await rect('.ed-b[data-id="b-fire"]'); s = await S(); ok(Math.abs(g3.w - 86 * 1.2) < 1 && Math.abs(s.layout['b-fire'].s - 1.2) < 0.01, '+ makes it bigger', g3.w);
  // pinch on the selected button
  await touch('touchStart', [{ x: g3.x - 15, y: g3.y }]); await touch('touchStart', [{ x: g3.x - 15, y: g3.y }, { x: g3.x + 15, y: g3.y }]); for (let i = 1; i <= 5; i++) { await touch('touchMove', [{ x: g3.x - 15, y: g3.y }, { x: g3.x + 15 + 3 * i, y: g3.y }]); await p.waitForTimeout(20); } await touch('touchEnd', []); await p.waitForTimeout(120);
  let g4 = await rect('.ed-b[data-id="b-fire"]'); ok(g4.w > g3.w + 20, 'pinching resizes it', [g3.w, g4.w]);
  await p.tap('[data-a="minus"]'); await p.waitForTimeout(80); const g5 = await rect('.ed-b[data-id="b-fire"]'); ok(g5.w < g4.w - 5, '- makes it smaller', g5.w);
  // the stick: placed, it stops floating
  const st = await rect('.ed-b[data-id="stick"]'); await touch('touchStart', [st]); await touch('touchMove', [{ x: st.x + 30, y: st.y - 20 }]); await touch('touchEnd', []); await p.waitForTimeout(100); s = await S(); ok(!!s.layout.stick, 'the stick can be placed', s.layout.stick);
  await E(() => { const r = document.querySelector('.ed-bar input[type=range]'); r.value = 0.5; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); }); s = await S();
  ok(s.touchOp === 0.5 && await E(() => document.body.classList.contains('tbo') && getComputedStyle(document.body).getPropertyValue('--tbo').trim() === '0.5'), 'the opacity slider fades all buttons');
  await p.tap('[data-a="mirror"]'); await p.waitForTimeout(150); const gm = await rect('.ed-b[data-id="b-fire"]'), cm = await rect('.ed-b[data-id="b-crouch"]'); s = await S();
  ok(s.lefty === 1 && Math.abs(gm.x - (852 - g5.x)) < 2 && Math.abs(cm.x - (852 - def['b-crouch'].cx)) < 2, 'left-handed mirrors moved and untouched buttons alike', { fire: gm.x, crouch: cm.x });
  await p.screenshot({ path: out + '/opts_edit2.png' });
  await p.tap('[data-a="mirror"]'); await p.waitForTimeout(150); const gb = await rect('.ed-b[data-id="b-fire"]'); ok(Math.abs(gb.x - g5.x) < 2 && Math.abs(gb.y - g5.y) < 2, 'and back again without drift', gb);
  await p.tap('.ed-bar [data-a="b"]'); await W(() => /SETTINGS/.test((document.querySelector('.panel h2') || {}).textContent || '')); ok(await E(() => !document.body.classList.contains('editing') && !document.querySelector('.panel.edit')), 'DONE returns to settings');
  // ---- everything survives a reload
  const before = await S(); await p.reload(); await W(() => window.__app && window.__app.mode === 'title'); const after = await S(); c = await cls();
  ok(JSON.stringify(before) === JSON.stringify(after), 'settings persist across a reload', after); ok(c.big && c.cb && c.calm && c.gcalm && c.pal === '#ff6ec7', 'and are applied on boot', c);
  // ---- in a raid
  await E(() => { const a = window.__app, D = a.save.data; a.gfx.setQuality(0); D.started = true; D.stash = { a556: 200, bandage: 4 }; Object.assign(D.equip, { w1: 'w_carbine', w2: 'w_pistol', pack: 'pk_ruck' }); D.plan = [{ id: 'a556', n: 60 }, { id: 'a556', n: 60 }, { id: 'a9', n: 30 }]; a.deploy(window.__dbg.MISSIONS[1]); });
  await W(() => window.__app.mode === 'raid', null, 300000); await gt(0.4);
  await E(() => { const r = window.__app.raid; r.player.maxHp = r.player.hp = 1e6; for (const e of [...r.tripods, ...r.rivals, ...r.drones]) { e.pos.x += 600; e.update = () => {}; } const sp = r.world.randomSpot(Math.random, (q) => q.road); r.player.pos.x = sp.x; r.player.pos.z = sp.z; r.player.camPitch = 0; });
  await gt(0.3); await p.screenshot({ path: out + '/opts_raid_custom.png' });
  const fr = await rect('#b-fire'); ok(Math.abs(fr.x - g5.x) < 2 && Math.abs(fr.y - g5.y) < 2 && Math.abs(fr.w - g5.w) < 2, 'in play the FIRE button is where and as big as it was left', fr);
  ok(await E(() => getComputedStyle(document.getElementById('objective')).fontSize === '15px' && getComputedStyle(document.querySelector('.mk')).fontSize === '12.5px'), 'large HUD text in play');
  ok(await E(() => { const I = window.__app.input, f = I.stickFix, r = document.getElementById('stick').getBoundingClientRect(); return !!f && Math.abs(r.left + r.width / 2 - f.x) < 1 && +document.getElementById('stick').style.opacity > 0; }), 'the placed stick waits where it was put');
  const sf = await E(() => window.__app.input.stickFix); await touch('touchStart', [{ x: sf.x + 10, y: sf.y - 45 }]); await p.waitForTimeout(250); const mv = await E(() => ({ ...window.__app.input.move })); await touch('touchEnd', []); await p.waitForTimeout(80);
  ok(mv.y < -0.5 && Math.abs(mv.x) < 0.4, 'a thumb landing above its centre already pushes forward', mv);
  // the moved button still works
  const sh0 = await E(() => window.__app.raid.player.stats.shots); await touch('touchStart', [fr]); await p.waitForTimeout(300); await touch('touchEnd', []); await p.waitForTimeout(100); ok(await E(() => window.__app.raid.player.stats.shots) > sh0, 'the moved FIRE button fires');
  // turning the phone: the layout still fits
  const onScreen = () => E(() => { const R = window.__app.opts.safe(); return [...document.querySelectorAll('#hud .tb')].filter((el) => getComputedStyle(el).display !== 'none').map((el) => { const r = el.getBoundingClientRect(); return { id: el.id, ok: r.left >= R.l - 1 && r.top >= R.t - 1 && r.right <= R.r + 1 && r.bottom <= R.b + 1 }; }).filter((q) => !q.ok).map((q) => q.id); });
  const turned = (w, h) => W((k) => window.__app.opts.sig.includes(k) && window.innerWidth + 'x' + window.innerHeight === k, w + 'x' + h, 20000); // (the layout follows a resize after a short wait)
  await p.setViewportSize({ width: 393, height: 852 }); await turned(393, 852); let off = await onScreen(); const fp = await rect('#b-fire'); ok(!off.length && fp.x > 196 && fp.y > 426, 'portrait: every button on screen, FIRE still by the right thumb', { off, fp });
  await p.setViewportSize({ width: 852, height: 480 }); await turned(852, 480); const fl = await rect('#b-fire'); off = await onScreen(); ok(!off.length && Math.abs(fl.x - fr.x) < 2 && Math.abs(fl.y - fr.y) < 2, 'and back in landscape it is where it was', fl);
  // hold-to-crouch
  const cr = await rect('#b-crouch'); await touch('touchStart', [cr]); await p.waitForTimeout(200); const h1 = await E(() => window.__app.input.crouch); await touch('touchEnd', []); await p.waitForTimeout(150); const h2 = await E(() => window.__app.input.crouch);
  ok(h1 && !h2, 'crouch set to HOLD lasts only while the button is down', [h1, h2]);
  const am = await rect('#b-aim'); await touch('touchStart', [am]); await p.waitForTimeout(80); await touch('touchEnd', []); await p.waitForTimeout(120); ok(await E(() => window.__app.input.toggles.aim), 'aim left on TOGGLE still toggles'); await touch('touchStart', [am]); await p.waitForTimeout(80); await touch('touchEnd', []); await p.waitForTimeout(120);
  // ---- aim assist strength: a neutral stranger a little right of the crosshair, the thumb dragging the view
  const face = () => E(() => { const r = window.__app.raid, q = r.player, W = r.world; let best = 0, by = 0; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, t = W.raycast(q.pos.x, 1.5, q.pos.z, Math.sin(a), 0, Math.cos(a), 40, {}); if (t > best) { best = t; by = a; } } q.camYaw = by; q.camPitch = 0; return best; });
  const clear = await face(); await gt(0.3);
  const put = (side, dist) => E(({ side, dist }) => { const r = window.__app.raid, T = window.__dbg.THREE, cam = r.gfx.camera, v = r.rivals[0]; v.puppet = true; v.dead = false; v.caged = null; const d = new T.Vector3(); cam.getWorldDirection(d); d.y = 0; d.normalize(); v.pos.set(cam.position.x + d.x * dist - d.z * side, 0, cam.position.z + d.z * dist + d.x * side); cam.updateMatrixWorld(); }, { side, dist });
  const dist = Math.min(18, clear - 4); await put(1.2, dist);
  const drag = (lv, extra) => E(({ lv, extra }) => { const a = window.__app, I = a.input, v = a.raid.rivals[0]; a.save.data.settings.assist = lv; Object.assign(v, { hostile: false, truce: false, ally: false }, extra || {}); const x0 = I.lookX, t0 = I.lookTouch; I.lookX = 0.02; I.lookY = 0; I.lookTouch = true; a.opts.tick(0.016); const got = I.lookX; I.lookX = x0; I.lookTouch = t0; return +got.toFixed(5); }, { lv, extra });
  const k = [await drag(0), await drag(1), await drag(2), await drag(3)]; ok(clear > 10 && k[0] === 0.02 && k[1] < k[0] && k[2] < k[1] && k[3] < k[2], 'aim assist: OFF leaves the thumb alone, LOW, MEDIUM and HIGH each slow it more over a target', { clear: +clear.toFixed(1), k });
  const kt = await drag(3, { truce: true }); ok(kt === 0.02, 'no assist toward someone at truce', kt);
  const pull = await E(() => { const a = window.__app, I = a.input, v = a.raid.rivals[0]; Object.assign(v, { hostile: true, truce: false }); a.save.data.settings.assist = 3; const af = a.save.data.settings.autoFire; a.save.data.settings.autoFire = 0; I.toggles.aim = true; I.lookX = 0.0001; I.lookY = 0; I.lookTouch = true; a.opts.tick(0.016); const got = I.lookX; I.lookX = 0; I.lookTouch = false; I.toggles.aim = false; a.save.data.settings.autoFire = af; return got; });
  ok(pull > 0.002, 'while aiming it leans the view toward a hostile', pull);
  const noPvp = await E(() => { const a = window.__app, r = a.raid, v = r.rivals[0], keep = [r.ow, r.coop, v.pos.x]; const fake = { pos: v.pos.clone(), dead: false, safe: false, net: true, remote: true }; v.pos.x += 500; r.ow = { mate: () => false }; r.coop = { list: [fake] }; const t = a.pad.target(), w = a.opts.aimed(); r.ow = keep[0]; r.coop = keep[1]; v.pos.x = keep[2]; return !t && !w; });
  ok(noPvp, 'another player by the crosshair is never an assist or auto-fire target');
  // ---- auto-fire
  // (the view is tipped a little down so the crosshair sits on the chest; recoil walks it up and off again, so it is re-levelled before each look)
  const level = () => E(() => { const q = window.__app.raid.player; q.camPitch = -0.05; q.weapon.mag = 30; q.reloadT = 0; }); const shots = () => E(() => window.__app.raid.player.stats.shots);
  const onBody = () => E(() => { const a = window.__app, v = a.raid.rivals[0], k = [v.hostile, v.truce, a.raid.uiOpen]; v.hostile = true; a.raid.uiOpen = false; const w = a.opts.aimed(); v.hostile = k[0]; v.truce = k[1]; a.raid.uiOpen = k[2]; return w === v; });
  await level(); await gt(0.3); await put(0, dist); await E(() => { const a = window.__app; Object.assign(a.raid.rivals[0], { hostile: true, truce: false, ally: false }); a.save.data.settings.assist = 0; });
  let a0 = await shots(); await gt(0.8); let a1 = await shots(); ok(a1 > a0 + 1, 'auto-fire: the crosshair resting on a hostile AI fires by itself', a1 - a0); await p.screenshot({ path: out + '/opts_autofire.png' });
  await E(() => Object.assign(window.__app.raid.rivals[0], { hostile: false, truce: true })); await level(); await gt(0.3); a0 = await shots(); await gt(0.8); a1 = await shots(); ok(a1 === a0 && await onBody(), 'never at someone at truce', a1 - a0);
  await E(() => Object.assign(window.__app.raid.rivals[0], { hostile: false, truce: false })); await gt(0.2); a0 = await shots(); await gt(0.6); a1 = await shots(); ok(a1 === a0 && await onBody(), 'nor at a stranger who has not turned hostile', a1 - a0);
  await E(() => { Object.assign(window.__app.raid.rivals[0], { hostile: true }); window.__app.hud.openLoot(null); }); await gt(0.2); a0 = await shots(); await gt(0.6); a1 = await shots(); ok(a1 === a0 && await onBody() && await E(() => !window.__app.input.held.fire), 'nor while a panel is open', a1 - a0); await E(() => window.__app.hud.closePanels());
  await gt(0.5); const a2 = await shots(); ok(a2 > a1, 'and it picks up again when the panel closes', a2 - a1);
  await E(() => { const v = window.__app.raid.rivals[0]; v.pos.x += 500; }); await level(); await gt(0.3); a0 = await shots(); await gt(0.5); a1 = await shots(); ok(a1 === a0 && await E(() => !window.__app.input.held.fire), 'it lets go of the trigger when the target is gone', a1 - a0);
  await E(() => { window.__app.save.data.settings.autoFire = 0; }); await put(0, dist); await gt(0.2); a0 = await shots(); await gt(0.6); a1 = await shots(); ok(a1 === a0 && await onBody(), 'switched off, nothing fires by itself', a1 - a0);
  await E(() => { window.__app.raid.rivals[0].pos.x += 500; });
  // ---- gyro
  const yaw = () => E(() => window.__app.raid.player.camYaw); const spin = async (ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { await E(() => window.dispatchEvent(new DeviceMotionEvent('devicemotion', { rotationRate: { alpha: 90, beta: 90, gamma: 0 }, interval: 16 }))); await p.waitForTimeout(16); } };
  let y0 = await yaw(); await spin(300); let y1 = await yaw(); ok(Math.abs(y1 - y0) < 1e-4, 'gyro off: turning the phone does nothing', y1 - y0);
  await E(() => { const a = window.__app; a.save.data.settings.gyro = 1; a.opts.gyroAsk(); a.applySettings(); }); y0 = await yaw(); await spin(300); y1 = await yaw(); ok(Math.abs(y1 - y0) < 1e-4, 'gyro WHILE AIMING: nothing until aiming', y1 - y0);
  await E(() => { window.__app.input.toggles.aim = true; }); await p.waitForTimeout(100); y0 = await yaw(); await spin(400); y1 = await yaw(); await E(() => { window.__app.input.toggles.aim = false; }); ok(Math.abs(y1 - y0) > 0.05, 'aiming, the phone turns the view', +(y1 - y0).toFixed(3));
  await E(() => { const a = window.__app; a.save.data.settings.gyro = 2; a.applySettings(); }); await p.waitForTimeout(300); y0 = await yaw(); await spin(400); y1 = await yaw(); const dA = Math.abs(y1 - y0); ok(dA > 0.1, 'gyro ALWAYS: it turns the view without aiming', +dA.toFixed(3));
  await E(() => { const a = window.__app; a.save.data.settings.gyro = 0; a.applySettings(); }); y0 = await yaw(); await spin(200); y1 = await yaw(); ok(Math.abs(y1 - y0) < 1e-4 && await E(() => !window.__app.opts.gOn), 'and off again stops listening');
  // ---- reduced shake
  const shake = (calm) => E((calm) => { const g = window.__app.gfx; g.calm = calm; const s0 = g.shake; g.shake = 0; g.addShake(1); const v = g.shake; g.shake = s0; g.calm = !!window.__app.save.data.settings.calm; return v; }, calm);
  const sk = [await shake(false), await shake(true)]; ok(sk[0] === 1 && sk[1] > 0 && sk[1] <= 0.25, 'reduce shake: a jolt moves the camera a fifth as much', sk);
  // ---- reset to default, from the pause menu
  await E(() => window.__app.pause()); await W(() => window.__app.mode === 'paused'); await p.tap('[data-a="s"]'); await W(() => document.querySelector('[data-a="edit"]')); await p.tap('[data-a="edit"]'); await W(() => document.querySelector('.panel.edit .ed-b')); await p.waitForTimeout(150); await p.screenshot({ path: out + '/opts_edit_paused.png' });
  await p.tap('[data-a="reset"]'); await p.waitForTimeout(150); s = await S(); const gr = await rect('.ed-b[data-id="b-fire"]'); ok(JSON.stringify(s.layout) === '{}' && s.lefty === 0 && s.touchOp === 1 && Math.abs(gr.x - def['b-fire'].cx) < 1 && Math.abs(gr.y - def['b-fire'].cy) < 1 && Math.abs(gr.w - 86) < 1, 'RESET TO DEFAULT puts everything back', gr);
  await p.tap('.ed-bar [data-a="b"]'); await p.waitForTimeout(150); await p.tap('[data-a="b"]'); await p.waitForTimeout(150); await p.tap('[data-a="r"]'); await W(() => window.__app.mode === 'raid'); await gt(0.2);
  const fz = await rect('#b-fire'); ok(Math.abs(fz.x - def['b-fire'].cx) < 1 && Math.abs(fz.y - def['b-fire'].cy) < 1 && Math.abs(fz.w - 86) < 1 && await E(() => !window.__app.input.stickFix && !document.getElementById('b-fire').style.left && !document.body.classList.contains('tbo')), 'and in play the buttons are the stylesheet\'s again, the stick floats', fz);
  await p.screenshot({ path: out + '/opts_raid_default.png' });
  } catch (e) { console.log('TEST CRASH', e.stack || e); fails++; await p.screenshot({ path: out + '/opts_crash.png' }).catch(() => {}); }
  console.log('errors:', errs.length ? errs : 'none'); if (errs.length) fails++;
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})();
