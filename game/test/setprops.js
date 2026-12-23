// Set-prop look-dev and budgets: PORT=8132 OUT=dir node test/setprops.js   (ONLY=ironclad,cylinder to do a few; ENVS=dusk for one light; SHOTS=0 for the checks alone)
// The props are not wired into the game yet, so this wants a bundle that puts the module on window.__sp:
//   echo "import './src/main.js'; import * as SP from './src/game/setprops.js'; import * as ST from './src/core/stings.js'; window.__sp = SP; window.__st = ST;" > /tmp/sp_entry.js
//   npx esbuild /tmp/sp_entry.js --bundle --format=iife --target=safari16 --outfile=<scratch>/public/game.js     (paths made absolute)
// Each prop is built alone on bare ground (the mission's own world is hidden; its sky, sun, fog and post stay), counted, put through
// its states, photographed from eye height and from 300 m in day, dusk and night, and disposed; a second pass proves nothing leaks.
const { chromium } = require('playwright'); const fs = require('fs');
const PORT = process.env.PORT || 8132, OUT = process.env.OUT || '/tmp/claude-0/s/394957613011/scratchpad/agP/shots', ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null, ENVS = (process.env.ENVS || 'forest,dusk,night').split(','), SHOTS = process.env.SHOTS !== '0';
const NAMES = ['Ada Marsh', 'Tomas Reyes', 'Wren', 'Odile Brandt', 'Mr Okonjo', 'Mrs Adeyemi', 'Aubrey Finch', 'Halloran', 'Doreen Pike', 'Mrs Lascelles', 'Garrick', 'Alma (2)', 'Arthur Bell', 'Nessa Cole', 'Ivo Stern', 'June Hart', 'P. Whitlow', 'Sam Okafor', 'Lena Voss', 'Old Bram', 'Kit', 'Maud Ellery', 'Tobias Reed', 'Hester Lowe'];
// n name, make: expression over S (module), opt: calls/tris budget, water, r: framing radius override, states: [label, code over (o, V, step)], check: code returning '' or what is wrong
const SPECS = [
  { n: 'ironclad', make: 'S.ironclad()', calls: 10, tris: 40000, water: 1, side: 1, box: 'o.hull', far300: 1, states: [
    ['fire', 'o.aim(V(-260, 12, 300)); step(o, 8); const s = o.fire(); o.update(0.08, 9); if (!(s.pos.length() > 1) || Math.abs(s.dir.length() - 1) > 1e-3) throw new Error("fire() gave no muzzle"); if (Math.abs(o.gun.yaw) < 0.3) throw new Error("gun did not train")'],
    ['burning', 'o.setDamage(0.45); step(o, 2)'], ['rammed', 'o.ram(); o.setDamage(0.62); step(o, 1.2); if (!o.rammed) throw new Error("ram")'], ['sinking', 'o.setDamage(0.86); step(o, 2)'], ['sunk', 'o.setDamage(1); step(o, 2); if (o.hull.position.y > -6) throw new Error("did not settle")']] },
  { n: 'battery', make: 'S.battery(4)', states: [['firing', 'const tp = o.group.localToWorld(V(0, 0, 0).set(40, 30, 200)); o.aim(tp); step(o, 4); for (let i = 0; i < 4; i++) { const s = o.fire(i); if (!s || !(tp.clone().sub(s.pos).normalize().dot(s.dir) > 0.9)) throw new Error("gun " + i + " does not shoot where it was aimed"); } o.update(0.1, 5)'], ['wrecked', 'o.setWrecked(1); o.setWrecked(2); step(o, 1); if (o.fire(1) !== null) throw new Error("a wreck fired")']], check: 'o.crewSlots.length === 16 ? "" : "crew slots " + o.crewSlots.length' },
  { n: 'fieldGun', make: 'S.fieldGun()', states: [['wrecked', 'o.setWrecked(); step(o, 1)']] },
  { n: 'cylinder', make: 'S.cylinder({ heat: 1, pipe: true })', calls: 9, far300: 1, R: 24, cy: 5, az: 0.12, states: [['open35', 'o.setOpen(0.35); step(o, 1); if (!(o.lid.position.y > 0.8)) throw new Error("lid did not rise")'], ['open72', 'o.setOpen(0.72); o.pipe.setFill(0.6); step(o, 1)'], ['open100', 'o.setOpen(1); o.setHeat(0.2); o.pipe.setFill(1); step(o, 1); if (!(o.lights[0].level > 0.9)) throw new Error("no light from inside")']], check: '(o.setOpen(0), o.lid.position.y === 0 && o.lights[0].level === 0) ? "" : "shut state wrong"' },
  { n: 'barricade_carts', make: 'S.barricade("carts")' }, { n: 'barricade_bags', make: 'S.barricade("sandbags")' }, { n: 'barricade_bus', make: 'S.barricade("bus")' },
  { n: 'checkpoint', make: 'S.checkpoint()', states: [['open', 'o.setOpen(1); step(o, 3); if (!(o.bar.rotation.z > 1)) throw new Error("bar did not lift")']] },
  { n: 'signalTower', make: 'S.signalTower()', states: [['flare', 'const f = o.launch("red"); step(o, 5); if (!(f.level > 0.5 && f.pos.y > 60)) throw new Error("flare " + f.level + " " + f.pos.y); o.launch("green"); step(o, 3)']] },
  { n: 'refugeeCamp', make: 'S.refugeeCamp(10, { seed: 3 })', states: [['abandoned', 'o.setAbandoned(); step(o, 1)'], ['burnt', 'o.setBurnt(); step(o, 1); if (o.state !== 2) throw new Error("state")']], check: 'JSON.stringify(S.refugeeCamp(10, { seed: 3 }).colliders) === JSON.stringify(o.colliders) ? "" : "not deterministic"' },
  { n: 'lighthouse', make: 'S.lighthouse()', far300: 1, R: 15, cy: 12, states: [['lit', 'o.setLit(true); step(o, 4); if (!(o.level > 0.99)) throw new Error("lamp " + o.level)']] },
  { n: 'churchBell', make: 'S.churchBell()', states: [['toll', 'let n = 0; o.onStrike = (p, l) => { if (isFinite(p.x) && l > 0) n++; }; o.toll(); step(o, 6); if (!n) throw new Error("no strike"); o.toll(); step(o, 0.45)']] },
  { n: 'bellmanBell', make: 'S.bellmanBell()', r: 'small', states: [['kick', 'let n = 0; o.onStrike = () => n++; for (let k = 0; k < 6; k++) { o.kick(1, 0.6); step(o, 1.1); } if (!n) throw new Error("no strike"); o.toll(); step(o, 0.3)']] },
  { n: 'lifeboats', make: 'S.lifeboats(3)', water: 1, states: [['rowing', 'o.setRowing(-1, 0.5); o.setBoat(1, 0, 6, 0.3); step(o, 2.3); const v = V(0, 0, 0); o.slotWorld(o.crewSlots[0], v); if (!isFinite(v.x)) throw new Error("slot")']], check: 'o.crewSlots.length === 27 ? "" : "slots " + o.crewSlots.length' },
  { n: 'pier', make: 'S.pier(48)', water: 1, side: 1, check: 'o.gaps.length > 3 && o.len === 48 ? "" : "gaps"' },
  { n: 'cellarSet', make: 'S.cellarSet()', calls: 9, r: 'small', states: [['used', 'let q = 0; o.onSqueal = () => q++; o.pumpStroke(); o.setHatch(1); o.rustle(); step(o, 0.5); if (!q) throw new Error("no squeal"); step(o, 1.5); if (!(o.hatch > 0.99)) throw new Error("hatch")']], check: 'o.peep && o.pieces.peepWall && o.colliders.length >= 5 ? "" : "pieces"' },
  { n: 'harvestFrame', make: 'S.harvestFrame()', states: [['running', 'o.setRunning(true); step(o, 5); if (!(o.lights[2].level > 0.3)) throw new Error("not running")'], ['red', 'o.setColor(0xff5040); step(o, 1.3)']] },
  { n: 'banner', make: 'S.banner("NO ONE COUGHS IN THE PENS", "cloth")', states: [['black', 'o.setText("THE COUNT IS KEPT <b>")']] },
  { n: 'banner_military', make: 'S.banner("HALT", "military")', r: 'small' },
  { n: 'noticeBoard', make: 'S.noticeBoard(["Linnet - 40", "Mary Ellen - 12", "Curlew - 9", "Dab - 6", "Petrel - 14", "Hope - 8"], { title: "Boats", struck: [1] })', r: 'small', states: [['struck', 'o.strike(3); o.setLines(["a\u0007b<script>", "x".repeat(500)], "T".repeat(400))']] },
  { n: 'blackboard', make: 'S.blackboard(["47 in the cellar", "9 coughing", "water: 2 days"], { kind: "easel" })', r: 'small', states: [['tally', 'o.setTally({ souls: 47, rations: 112, count: 9 })']] },
  { n: 'blackboard_hand', make: 'S.blackboard(["FOLLOW THE RINGS"])', r: 'small' },
  { n: 'wallOfNames', make: 'S.wallOfNames(Array.from({ length: 34 }, (_, i) => ["Odile Marsh", "Tomas Reed", "Ines Okafor", "Wren Hallam", "Bram Coyle", "Ada Finch"][i % 6] + " " + i), [2, 5, 11], { title: "WHO WE ARE" })', r: 'small', states: [['crossed', 'o.setCrossed(0); const i = o.addName("x".repeat(300)); if (o.names[i].length > 22) throw new Error("cap"); o.setNames(Array.from({ length: 200 }, (_, k) => "N" + k)); if (o.names.length !== 80) throw new Error("cap80")']] },
  { n: 'graveRow', make: 'S.graveRow(8, { names: ["A. Marsh", "T. Reed", "unknown", "a child"], open: true })', r: 'small' },
  { n: 'chalkRings', make: 'S.chalkRings([{ x: -1, y: 1.5, z: 0, yaw: 0, kind: "ring" }, { x: 0, y: 1.5, z: 0, yaw: 0, kind: "struck" }, { x: 1, y: 1.5, z: 0, yaw: 0, kind: "double" }])', r: 'small', states: [['re', 'o.setKind(0, "double"); o.setKind(2, "none")']] },
  { n: 'ashRing', make: 'S.ashRing(3)', r: 'small' },
  { n: 'stillRamp', make: 'S.stillRamp()', check: 'Math.abs(o.walk.yAt(14) - 3.2) < 0.01 ? "" : "yAt"' },
  { n: 'glassTrough', make: 'S.glassTrough(8)', r: 'small', states: [['red', 'o.setFill(0.7, 0xb02018); step(o, 1)'], ['amber', 'o.setFill(1, 0xe8c070); step(o, 1)']] },
  { n: 'standpipe', make: 'S.standpipe({ queue: 40 })', check: 'o.queueSlots.length === 40 ? "" : "queue"' },
  { n: 'chainedGate', make: 'S.chainedGate()', r: 'small', states: [['open', 'o.shake(); step(o, 0.2); o.setOpen(1); step(o, 2); if (o.open > 0) throw new Error("opened while chained"); o.setChained(false); o.setOpen(1); step(o, 2); if (!(o.open > 0.99)) throw new Error("not open")']] },
  { n: 'shellCrates', make: 'S.shellCrates()', r: 'small', states: [['two', 'o.setCount(2)']] },
  { n: 'latchWheel', make: 'S.latchWheel()', r: 'small', states: [['turned', 'o.turn(1); step(o, 3)']] },
  { n: 'stripHeap', make: 'S.stripHeap()', r: 'small' },
  ...['handbell', 'loudhailer', 'shell', 'boathook', 'sack', 'bale', 'pack', 'stretcher', 'grate', 'bollard', 'lantern', 'stick'].map((k) => ({ n: 'carried_' + k, make: `S.carried("${k}")`, r: 'small', noshot: k !== 'handbell' && k !== 'stretcher' && k !== 'bollard', states: k === 'handbell' ? [['ring', 'let n = 0; o.onStrike = () => n++; o.ring(); step(o, 0.6); if (!n) throw new Error("no ring")']] : undefined })),
  { n: 'pitWorks', make: 'S.pitWorks()', R: 16, cy: 3.5, az: 0.2, states: [['stage1', 'o.setStage(1); step(o, 3)'], ['stage2', 'o.setStage(2); step(o, 3)'], ['stage3', 'o.setStage(3); step(o, 3); if (o.stage !== 3) throw new Error("stage")']] },
];
(async () => {
  fs.mkdirSync(OUT, { recursive: true }); let fails = 0; const bad = (m) => { fails++; console.log('FAIL', m); };
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 852, height: 480 } }); p.on('pageerror', (e) => bad('pageerror ' + (e.stack || e.message).slice(0, 600))); p.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 300)); });
  await p.goto(`http://localhost:${PORT}/index.html?p=setprops`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 });
  if (!(await p.evaluate(() => !!window.__sp))) { console.log('FAIL this bundle has no window.__sp (see the note at the top of the file)'); await b.close(); process.exit(1); }
  await p.evaluate(() => { const a = window.__app; a.save.reset(); a.save.data.started = true; a.gfx.setQuality(1); a.deploy(window.__dbg.MISSIONS[1]); });
  await p.waitForFunction(() => window.__app.mode === 'raid', null, { timeout: 300000 }); await p.waitForTimeout(800);
  await p.evaluate((NAMES) => { const a = window.__app, r = a.raid, T = window.__dbg.THREE, S = window.__sp, sc = a.gfx.scene; a.mode = 'probe'; a.gfx.autoScale = false; document.querySelector('#hud').style.opacity = 0; a.audio.vol.master = 0; a.audio.applyVol && a.audio.applyVol();
    let seen = false; for (const c of sc.children) { if (c === r.world.group) seen = true; if (seen && !c.isLight) c.visible = false; } // the level and everything the raid put in it; sky, sun, weather and the fx pools stay
    const ground = new T.Mesh(new T.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0x4d493f, roughness: 1 })); ground.receiveShadow = true; sc.add(ground);
    const water = new T.Mesh(new T.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0x1b2a30, roughness: 0.25, metalness: 0.6 })); water.position.y = 0.06; sc.add(water);
    const X = 0, Z = 600, t = { o: null, time: 0, S, NAMES }; window.__t = t; // out past the map edge, where there is nothing but our ground
    const V = (x, y, z) => new T.Vector3(X + x, y, Z + z), step = (o, s) => { for (let k = 0; k < s * 20; k++) { t.time += 0.05; o.update(0.05, t.time); } };
    const tmp = new T.Vector3(), box = new T.Box3();
    t.count = () => { let calls = 0, tris = 0; t.o.group.traverse((m) => { if (!(m.isMesh || m.isSprite || m.isPoints) || !m.geometry) return; for (let q = m; q; q = q.parent) if (!q.visible) return; calls++; const g = m.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : 1); }); return [calls, Math.round(tris)]; };
    t.build = (sp) => { ground.visible = !sp.water; water.visible = !!sp.water; a.fx.clear(); const o = t.o = new Function('S', 'N', 'return ' + sp.make)(S, NAMES); const e = a.gfx.env.sun; o.group.position.set(X, 0, Z); o.group.rotation.y = t.yaw = Math.atan2(e[0], e[2]) + 0.9; sc.add(o.group); o.group.updateMatrixWorld(true); step(o, 0.5); o.group.updateMatrixWorld(true);
      box.setFromObject(sp.box ? new Function('o', 'return ' + sp.box)(o) : o.group); const s = box.getSize(new T.Vector3()), c = box.getCenter(new T.Vector3()); t.c = c; t.s = s; t.R = sp.R || 0; t.az = sp.az; if (sp.R) { c.set(X, sp.cy || 2, Z); } const nan = [s.x, s.y, s.z, c.x, c.y, c.z].some((v) => !isFinite(v)) || s.length() < 0.05;
      let cols = 0, colBad = 0; for (const k of o.colliders || []) { cols++; if (!k.c || !k.h || k.c.concat(k.h).some((v) => !isFinite(v)) || !isFinite(k.yaw)) colBad++; }
      let err = ''; if (sp.check) { try { err = new Function('o', 'S', 'V', 'step', 'return ' + sp.check)(o, S, V, step) || ''; } catch (e) { err = String(e.message); } }
      for (const k of ['group', 'update', 'dispose', 'colliders']) if (!(k in o)) err += ' no ' + k; return { cnt: t.count(), size: [s.x, s.y, s.z].map((v) => +v.toFixed(1)), nan, cols, colBad, err }; };
    t.state = (code) => { try { new Function('o', 'S', 'V', 'step', 'N', code)(t.o, S, V, step, NAMES); t.o.group.updateMatrixWorld(true); return { cnt: t.count() }; } catch (e) { return { err: String(e.message) }; } };
    // smoke and flame from the emitter hooks, the way the director would spend them, pre-rolled so a still shows it
    t.puff = () => { const o = t.o, fx = a.fx; if (!o.emitters || !o.emitters.length) return; fx.clear(); for (let k = 0; k < 90; k++) { for (const e of o.emitters) { if (!e.on) continue; o.worldOf(e, tmp); const z = e.size || 1;
      if (e.kind === 'funnel' || e.kind === 'smoke' || e.kind === 'steam') { const g = e.kind === 'steam' ? 0.3 : e.tint === 'green' ? 0.16 : 0.07; fx.smoke.spawn(tmp.x, tmp.y, tmp.z, 1.6 + Math.sin(k) * 0.3, 2.2 * Math.sqrt(z), -2.5, z * 1.2, 6, e.tint === 'green' ? g * 0.6 : g, g, e.tint === 'green' ? g * 0.7 : g, 0.5, z * 0.9, -0.05, 0.15); }
      else if (e.kind === 'fire') { fx.flame(tmp, z); fx.flame(tmp, z * 0.7); fx.smoke.spawn(tmp.x, tmp.y + 1, tmp.z, 1.2, 3, -1.5, z * 1.4, 7, 0.05, 0.05, 0.05, 0.55, z, -0.05, 0.12); } } fx.smoke.update(0.07); fx.glow.update(0.07); } };
    t.cam = (view, env, side) => { const c = a.gfx.camera, R = t.R || Math.max(t.s.x, t.s.z, t.s.y * 1.3) / 2, cx = t.c.x, cz = t.c.z; r.player.pos.set(cx, 0, cz + 20); const az = t.yaw + (t.az !== undefined ? t.az : side ? 1.2 : 0.5);
      if (view === 'near') { const d = R * 1.5 + 4; c.fov = 58; c.position.set(cx + Math.sin(az) * d, 1.7, cz + Math.cos(az) * d); c.lookAt(cx, Math.max(1.2, t.c.y * 0.9), cz); }
      else if (view === 'far' || view === 'far300') { const D = view === 'far' ? 130 : 300; c.fov = Math.min(30, Math.max(5, Math.atan(R * 1.5 / D) * 115)); c.position.set(cx + Math.sin(az + 0.4) * D, 3, cz + Math.cos(az + 0.4) * D); c.lookAt(cx, t.c.y, cz); }
      else { const d = R * 1.25 + 3; c.fov = 55; c.position.set(cx - Math.sin(az) * d * 0.9, Math.max(3, t.s.y * 0.9 + R * 0.45), cz + Math.cos(az) * d); c.lookAt(cx, t.c.y * 0.7, cz); } // 'high': three-quarter from above, the other side
      c.updateProjectionMatrix(); c.updateMatrixWorld(true); a.gfx.shake = 0; const s = a.gfx.sun; if (s && s.target) { /* gfx moves the shadow box itself in render() */ }
      for (let k = 0; k < 2; k++) { a.gfx.renderer.shadowMap.needsUpdate = true; a.gfx.render ? a.gfx.render(1 / 60, r.player.pos) : a.gfx.composer.render(1 / 60); } };
    t.kill = () => { t.o.dispose(); if (t.o.group.parent) throw new Error('dispose left the group in the scene'); t.o = null; a.fx.clear(); };
    t.mem = () => { const m = a.gfx.renderer.info.memory; return [m.geometries, m.textures]; };
    t.all = (specs) => { for (const sp of specs) { t.build(sp); for (const st of sp.states || []) t.state(st[1]); a.gfx.composer.render(1 / 60); t.kill(); } a.gfx.composer.render(1 / 60); return t.mem(); };
  }, NAMES);
  const specs = SPECS.filter((s) => !ONLY || ONLY.includes(s.n)); const sheet = {};
  for (const env of SHOTS ? ENVS : ENVS.slice(0, 1)) {
    await p.evaluate((e) => window.__app.gfx.setEnv(e), env); await p.waitForTimeout(1200);
    for (const sp of specs) {
      const first = env === ENVS[0], res = await p.evaluate((sp) => window.__t.build(sp), sp), lim = [sp.calls || 6, sp.tris || 25000];
      if (first) { console.log(sp.n.padEnd(16), 'calls', String(res.cnt[0]).padStart(2), '/', lim[0], ' tris', String(res.cnt[1]).padStart(6), '/', lim[1], ' size', res.size.join(' x '), ' colliders', res.cols);
        if (res.cnt[0] > lim[0] || res.cnt[1] > lim[1]) bad(`${sp.n} over budget ${res.cnt}`); if (res.nan) bad(`${sp.n} has no finite bounding box`); if (res.colBad) bad(`${sp.n} bad colliders`); if (res.err) bad(`${sp.n}: ${res.err}`); }
      const snap = async (label, views) => { if (!SHOTS) return; await p.evaluate(() => window.__t.puff()); for (const v of views) { await p.evaluate(([v, env, side]) => window.__t.cam(v, env, side), [v, env, sp.side]); const f = `${OUT}/sp_${sp.n}_${label}_${env}_${v}.png`; await p.screenshot({ path: f }); (sheet[sp.n] = sheet[sp.n] || []).push(f); } };
      await snap('base', sp.r === 'small' ? ['near', 'high'] : sp.far300 ? ['near', 'far', 'far300', 'high'] : ['near', 'far', 'high']);
      for (const [label, code] of sp.states || []) { const s = await p.evaluate((c) => window.__t.state(c), code); if (first) { if (s.err) bad(`${sp.n} state ${label}: ${s.err}`); else if (s.cnt[0] > lim[0] || s.cnt[1] > lim[1]) bad(`${sp.n} state ${label} over budget ${s.cnt}`); } if (env === 'dusk' || ENVS.length === 1) await snap(label, ['near', 'high']); else if (env === 'night' && SHOTS) await snap(label, ['near']); }
      await p.evaluate(() => window.__t.kill());
    }
  }
  // leaks: after one full pass the kept geometry caches are warm; a second pass must end exactly where the first did
  const m1 = await p.evaluate((s) => window.__t.all(s), specs), m2 = await p.evaluate((s) => window.__t.all(s), specs); console.log('renderer memory [geometries, textures] after pass 1', m1, 'after pass 2', m2); if (m1[0] !== m2[0] || m1[1] !== m2[1]) bad('dispose() leaks: ' + m1 + ' -> ' + m2);
  const m0 = await p.evaluate(() => { const a = window.__app; const before = window.__t.mem(); window.__sp.disposeSetprops(); a.gfx.composer.render(1 / 60); return [before, window.__t.mem()]; }); console.log('disposeSetprops():', m0[0], '->', m0[1]); if (m0[1][0] >= m0[0][0] && specs.length) bad('disposeSetprops() freed nothing');
  // contact sheets: every picture of one prop on one page, for looking at
  if (SHOTS) for (const n in sheet) { const pg = await b.newPage({ viewport: { width: 1280, height: 720 } }); const fsz = sheet[n], cols = fsz.length > 12 ? 5 : 4, w = Math.floor(1280 / cols), h = Math.round(w * 480 / 852); await pg.setViewportSize({ width: 1280, height: Math.ceil(fsz.length / cols) * (h + 14) });
    await pg.setContent(`<body style="margin:0;background:#111;font:10px monospace;color:#ccc;display:flex;flex-wrap:wrap">${fsz.map((f) => `<div style="width:${w}px"><img src="data:image/png;base64,${fs.readFileSync(f).toString('base64')}" style="width:${w}px;height:${h}px;display:block"><div style="height:14px;overflow:hidden">${f.split('/').pop().replace('sp_' + n + '_', '').replace('.png', '')}</div></div>`).join('')}</body>`); await pg.screenshot({ path: `${OUT}/sheet_${n}.png` }); await pg.close(); }
  // ---- the stings: each one rendered alone through a stand-in engine on an OfflineAudioContext (peak before the game's own compressor must stay under 1),
  // then all of them live on the real engine: nothing throws, loops are listed, stopAll() leaves nothing running
  if (!ONLY || ONLY.includes('stings')) {
    if (!(await p.evaluate(() => !!window.__st))) bad('this bundle has no window.__st'); else {
      const res = await p.evaluate(async () => { const ST = window.__st, real = window.__app.audio, out = [], near = { x: 6, y: 1, z: 4 };
        const fake = (secs) => { const c = new OfflineAudioContext(2, 44100 * secs, 44100), f = Object.create(real); f.ctx = c; f.master = c.createGain(); f.master.connect(c.destination); f.sfxBus = c.createGain(); f.musicBus = c.createGain(); f.sfxBus.connect(f.master); f.musicBus.connect(f.master); f.vol = { master: 1, music: 1, sfx: 1 }; f._nz = null; f.listener = { x: 0, y: 0, z: 0, yaw: 0 }; return f; };
        const one = async (name, secs, fn, wait = 60) => { try { const f = fake(secs); fn(f); await new Promise((r) => setTimeout(r, wait)); const buf = await f.ctx.startRendering(); let pk = 0, sum = 0; for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (!(v <= pk)) pk = v; sum += v * v; } } ST.stopAll(f, 0.01); out.push([name, +pk.toFixed(3), +Math.sqrt(sum / (buf.length * 2)).toFixed(4)]); } catch (e) { out.push([name, -1, String(e.message).slice(0, 200)]); } };
        for (const k of ST.STINGS) await one('sting ' + k, 6, (f) => ST.sting(f, k));
        await one('drone 1', 6, (f) => ST.drone(f, 1)); await one('heartbeat 120', 4, (f) => ST.heartbeat(f, 120), 500); await one('ticking', 3, (f) => ST.ticking(f, 2, 1), 400);
        await one('artillery near', 5, (f) => ST.artillery(f, near)); await one('fourInch near', 5, (f) => ST.fourInch(f, near)); await one('artillery 800 m', 7, (f) => ST.artillery(f, { x: 800, y: 0, z: 0 }));
        await one('shipSiren', 4, (f) => ST.shipSiren(f, near)); await one('shipBell', 4, (f) => ST.shipBell(f, near, 4)); await one('handbell', 3, (f) => ST.handbell(f, null, 4));
        await one('bellToll', 7, (f) => ST.bellToll(f, near)); await one('bellToll cracked', 4, (f) => ST.bellToll(f, near, { cracked: true }));
        for (const k of ST.COUGHS) await one('cough ' + k, 2, (f) => ST.cough(f, k));
        await one('crowd both 1', 5, (f) => { ST.crowdMurmur(f, 1); ST.crowdPanic(f, 1); }); await one('windRise', 8, (f) => ST.windRise(f, 3, { level: 1 })); await one('pumpSqueal', 3, (f) => ST.pumpSqueal(f, near));
        await one('hammering', 9, (f) => ST.hammering(f, near), 120); await one('unansweredCall', 12, (f) => ST.unansweredCall(f, near));
        await one('hornChorus 6', 9, (f) => ST.hornChorus(f, 6, 0, { radius: 200 }), 150); await one('hornChorus cut', 14, (f) => ST.hornChorus(f, 5, 6, { cut: true, radius: 200 }), 1500);
        await one('everything at once', 8, (f) => { for (const k of ST.STINGS) ST.sting(f, k); ST.drone(f, 1); ST.heartbeat(f, 150); ST.fourInch(f, near); ST.artillery(f, near); ST.shipSiren(f, near); ST.bellToll(f, near); ST.bellToll(f, near, { cracked: true }); ST.handbell(f, null, 6); ST.crowdMurmur(f, 1); ST.crowdPanic(f, 1); ST.cough(f, 'chesty'); ST.hornChorus(f, 8, 0, { radius: 100 }); ST.hammering(f, near); ST.pumpSqueal(f, near); }, 200);
        // live
        let live = ''; try { real.unlock(); real.vol.master = 0; real.applyVol(); if (!real.ctx) live = 'no audio context'; else { const s = ST.stings(real); s.drone(0.6); s.heartbeat(90); s.ticking(2); s.crowdMurmur(0.5); s.crowdPanic(0.4, near); s.bellman(() => near); s.hammering(near); s.hornChorus(4, 3); s.hornChorus(4, 4, { cut: true }); s.duck(1.5); for (const k of ST.STINGS) s.sting(k); for (const k of ST.COUGHS) s.cough(k, near); s.artillery(near); s.fourInch(near); s.shipSiren(near); s.shipBell(near); s.handbell(near); s.bellToll(near); s.windRise(2); s.pumpSqueal(near); s.unansweredCall(near);
          await new Promise((r) => setTimeout(r, 900)); const st1 = s.status(); for (const k of ['drone', 'heart', 'tick', 'murmur', 'panic', 'bellman', 'hammer']) if (!st1.loops.includes(k)) live += ' missing loop ' + k; if (!st1.ducked) live += ' not ducked'; s.drone(0); s.heartbeat(0); s.crowdMurmur(0); if (s.status().loops.includes('drone')) live += ' drone did not stop';
          s.stopAll(); const st2 = s.status(); if (st2.loops.length || st2.timers) live += ' stopAll left ' + JSON.stringify(st2); await new Promise((r) => setTimeout(r, 900)); const g = real.sfxBus.gain.value; if (Math.abs(g - real.vol.sfx) > 0.05) live += ' duck not restored: sfx bus ' + g.toFixed(2); s.sting('hope'); s.stopAll(); } } catch (e) { live = 'threw ' + (e.stack || e.message).slice(0, 300); }
        return { out, live }; });
      let worst = 0; for (const [n, pk, rms] of res.out) { console.log(`sting ${n.padEnd(22)} peak ${String(pk).padEnd(6)} rms ${rms}`); if (pk < 0) bad(`stings ${n}: ${rms}`); else if (!(pk > 0.003)) bad(`stings ${n} is silent`); else if (pk >= 1 && n !== 'everything at once') bad(`stings ${n} peaks at ${pk}`); worst = Math.max(worst, pk); }
      if (res.live) bad('stings live: ' + res.live); else console.log('stings live on the real engine: all calls ran, loops listed, stopAll() left nothing, duck restored');
    }
  }
  await b.close(); console.log(fails ? `FAILED (${fails})` : 'OK setprops'); process.exit(fails ? 1 : 0);
})();
