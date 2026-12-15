// Title music: node music.js (serve game/public on PORT). The theme plays when the title is first seen; where the
// browser refuses sound before a touch, the loading screen waits for one.
const { chromium, devices } = require('playwright');
const PORT = process.env.PORT || 8099; const out = process.env.OUT || '/tmp'; let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra).slice(0, 300) : '')); if (!c) fails++; };
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const st = (p) => p.evaluate(() => { const a = window.__app.audio, b = document.querySelector('#boot'); return { ctx: a.ctx ? a.ctx.state : null, name: a.musicName || null, playing: !!a.music, gate: b.classList.contains('gate'), boot: !b.classList.contains('hidden') && b.style.opacity !== '0', msg: document.querySelector('#bootmsg').textContent }; });
(async () => {
  for (const allowed of [true, false]) {
    const b = await chromium.launch({ args: allowed ? GL.concat('--autoplay-policy=no-user-gesture-required') : GL });
    const ctx = await b.newContext({ viewport: { width: 852, height: 393 }, hasTouch: true, isMobile: true, userAgent: devices['iPhone 15 Pro'].userAgent }); const p = await ctx.newPage();
    // (headless Chromium lets sound start anyway, so stand in for a phone: no sound until the page has been touched)
    if (!allowed) await p.addInitScript(() => { const AC = window.AudioContext; window.AudioContext = class extends AC { constructor(o) { super(o); if (!navigator.userActivation.hasBeenActive) AC.prototype.suspend.call(this); } resume() { return navigator.userActivation.isActive ? super.resume() : new Promise(() => {}); } }; });
    await p.goto(`http://localhost:${PORT}/index.html?p=mus${Date.now() % 100000}`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title' && document.querySelector('.title'), null, { timeout: 120000 }); await p.waitForTimeout(2500);
    let s = await st(p);
    if (allowed) ok(s.ctx === 'running' && s.name === 'theme_main' && s.playing && !s.gate && !s.boot, 'sound allowed: the title opens by itself with the theme playing, nothing touched', s);
    else { ok(s.ctx === 'suspended' && s.gate && s.boot && /touch to begin/i.test(s.msg), 'sound refused: the loading screen waits and asks for a touch', s); await p.screenshot({ path: out + '/music_gate.png' });
      await p.touchscreen.tap(700, 60); await p.waitForTimeout(1800); s = await st(p); ok(s.ctx === 'running' && s.name === 'theme_main' && s.playing && !s.gate && !s.boot, 'one touch anywhere, not on a menu option: the title opens with the theme playing', s);
      ok(await p.evaluate(() => window.__app.mode === 'title' && !!document.querySelector('.title [data-a="set"]')), 'that touch did not press anything on the title'); }
    await b.close(); }
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
