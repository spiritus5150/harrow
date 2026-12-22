import * as THREE from 'three';

const PVS = /* glsl */`
  attribute vec4 col; attribute float size; varying vec4 vCol; varying float vFog; uniform float scale; uniform float fogD;
  void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=min(size*scale/max(0.1,-mv.z), 380.0);
    vCol=col; float d=length(mv.xyz); vFog=1.-exp(-fogD*fogD*d*d); }`;
const PFS = /* glsl */`
  precision mediump float; varying vec4 vCol; varying float vFog; uniform vec3 fogC; uniform float additive;
  void main(){ vec2 p=gl_PointCoord-0.5; float r=length(p); float a=smoothstep(0.5,0.08,r); a*=a;
    vec3 c=vCol.rgb; if(additive<0.5) c=mix(c,fogC,vFog); float al=vCol.a*a*(additive>0.5?1.-vFog:1.); if(al<0.004) discard; gl_FragColor=vec4(c*(additive>0.5?al:1.), additive>0.5?1.:al); }`;

class Particles {
  constructor(scene, max, additive) {
    this.max = max; this.n = 0; this.additive = additive;
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.size = new Float32Array(max);
    this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.maxLife = new Float32Array(max); this.grow = new Float32Array(max); this.grav = new Float32Array(max); this.drag = new Float32Array(max); this.a0 = new Float32Array(max);
    const g = this.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('col', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({ vertexShader: PVS, fragmentShader: PFS, transparent: true, depthWrite: false,
      blending: additive ? THREE.CustomBlending : THREE.NormalBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      uniforms: { scale: { value: 600 }, fogC: { value: new THREE.Color() }, fogD: { value: 0.01 }, additive: { value: additive ? 1 : 0 } } });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = additive ? 6 : 5; scene.add(this.points);
  }
  spawn(x, y, z, vx, vy, vz, size, life, r, g, b, a, grow = 0, grav = 0, drag = 0) {
    let i = this.n; if (i >= this.max) { i = (Math.random() * this.max) | 0; } else this.n++;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.size[i] = size; this.life[i] = life; this.maxLife[i] = life; this.col[i * 4] = r; this.col[i * 4 + 1] = g; this.col[i * 4 + 2] = b; this.col[i * 4 + 3] = a; this.a0[i] = a;
    this.grow[i] = grow; this.grav[i] = grav; this.drag[i] = drag;
  }
  update(dt) {
    const { pos, vel, life, maxLife, col, size } = this;
    for (let i = 0; i < this.n; i++) {
      life[i] -= dt;
      if (life[i] <= 0) { const l = --this.n; if (i !== l) { for (let k = 0; k < 3; k++) { pos[i * 3 + k] = pos[l * 3 + k]; vel[i * 3 + k] = vel[l * 3 + k]; } for (let k = 0; k < 4; k++) col[i * 4 + k] = col[l * 4 + k]; size[i] = size[l]; life[i] = life[l]; maxLife[i] = maxLife[l]; this.grow[i] = this.grow[l]; this.grav[i] = this.grav[l]; this.drag[i] = this.drag[l]; this.a0[i] = this.a0[l]; i--; } continue; }
      const dr = 1 - this.drag[i] * dt; vel[i * 3] *= dr; vel[i * 3 + 2] *= dr; vel[i * 3 + 1] = vel[i * 3 + 1] * dr - this.grav[i] * dt;
      pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      if (pos[i * 3 + 1] < 0.02 && this.grav[i] > 0) { pos[i * 3 + 1] = 0.02; vel[i * 3 + 1] *= -0.3; vel[i * 3] *= 0.5; vel[i * 3 + 2] *= 0.5; }
      size[i] += this.grow[i] * dt; const t = life[i] / maxLife[i]; col[i * 4 + 3] = this.a0[i] * Math.min(1, t * 2.2) * Math.min(1, (1 - t) * 8 + 0.15);
    }
    const g = this.geo; g.setDrawRange(0, this.n); g.attributes.position.needsUpdate = true; g.attributes.col.needsUpdate = true; g.attributes.size.needsUpdate = true;
  }
}

export class FX {
  constructor(gfx) {
    this.gfx = gfx; const scene = this.scene = gfx.scene;
    this.smoke = new Particles(scene, 900, false); this.glow = new Particles(scene, 900, true);
    // --- weather
    const N = 2600; const base = new Float32Array(N * 3), seed = new Float32Array(N);
    for (let i = 0; i < N; i++) { base[i * 3] = Math.random() * 60; base[i * 3 + 1] = Math.random() * 30; base[i * 3 + 2] = Math.random() * 60; seed[i] = Math.random(); }
    const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.BufferAttribute(base, 3)); ag.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    this.ashMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: { value: 0 }, cam: { value: new THREE.Vector3() }, amount: { value: 1 }, col: { value: new THREE.Color(0x9a958c) }, scale: { value: 600 } },
      vertexShader: /* glsl */`attribute float seed; uniform float time, amount, scale; uniform vec3 cam; varying float vA;
        void main(){ vec3 p=position; p.y-=time*(0.35+seed*0.5); p.x+=sin(time*0.5+seed*40.)*0.8+time*0.5; p.z+=cos(time*0.37+seed*31.)*0.8+time*0.2;
          p=mod(p-cam,vec3(60.,30.,60.))-vec3(30.,15.,30.)+cam; vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
          gl_PointSize=(0.035+seed*0.05)*scale/max(0.3,-mv.z); vA=step(seed,amount)*smoothstep(32.,18.,-mv.z)*smoothstep(0.3,1.5,-mv.z); }`,
      fragmentShader: 'precision mediump float; varying float vA; uniform vec3 col; void main(){ float r=length(gl_PointCoord-0.5); float a=smoothstep(0.5,0.2,r)*vA*0.75; if(a<0.01) discard; gl_FragColor=vec4(col,a); }' });
    this.ash = new THREE.Points(ag, this.ashMat); this.ash.frustumCulled = false; this.ash.renderOrder = 7; scene.add(this.ash);
    const RN = 1800; const rp = new Float32Array(RN * 6), rs = new Float32Array(RN * 2), re = new Float32Array(RN * 2);
    for (let i = 0; i < RN; i++) { const x = Math.random() * 40, y = Math.random() * 24, z = Math.random() * 40, s = Math.random(); rp.set([x, y, z, x, y, z], i * 6); rs[i * 2] = s; rs[i * 2 + 1] = s; re[i * 2] = 0; re[i * 2 + 1] = 1; }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rg.setAttribute('seed', new THREE.BufferAttribute(rs, 1)); rg.setAttribute('end', new THREE.BufferAttribute(re, 1));
    this.rainMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: { value: 0 }, cam: { value: new THREE.Vector3() }, amount: { value: 0 } },
      vertexShader: /* glsl */`attribute float seed, end; uniform float time, amount; uniform vec3 cam; varying float vA;
        void main(){ vec3 p=position; float sp=19.+seed*7.; p.y-=time*sp; p.x+=time*2.5; p=mod(p-cam,vec3(40.,24.,40.))-vec3(20.,12.,20.)+cam; p.y+=end*0.75; p.x-=end*0.09;
          vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; vA=step(seed,amount)*(0.1+0.22*end)*smoothstep(22.,10.,-mv.z); }`,
      fragmentShader: 'precision mediump float; varying float vA; void main(){ gl_FragColor=vec4(0.75,0.8,0.86,vA); }' });
    this.rain = new THREE.LineSegments(rg, this.rainMat); this.rain.frustumCulled = false; this.rain.renderOrder = 7; scene.add(this.rain);
    // --- tracers
    this.tracers = []; const tg = new THREE.CylinderGeometry(0.012, 0.012, 1, 4, 1, true); tg.rotateX(Math.PI / 2); tg.translate(0, 0, 0.5);
    this.tracerMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    for (let i = 0; i < 28; i++) { const m = new THREE.Mesh(tg, this.tracerMat.clone()); m.visible = false; m.frustumCulled = false; scene.add(m); this.tracers.push({ m, t: 0 }); }
    // --- light pool
    this.lights = []; for (let i = 0; i < 5; i++) { const l = new THREE.PointLight(0xffa050, 0, 26, 1.8); scene.add(l); this.lights.push({ l, t: 0, dur: 0, base: 0, owner: null }); }
    // --- decals
    this.decals = []; const dg = new THREE.PlaneGeometry(1, 1); dg.rotateX(-Math.PI / 2);
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const gr = x.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,0.92)'); gr.addColorStop(0.5, 'rgba(8,6,5,0.7)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    this.decalTex = new THREE.CanvasTexture(c);
    for (let i = 0; i < 48; i++) { const m = new THREE.Mesh(dg, new THREE.MeshBasicMaterial({ map: this.decalTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 })); m.visible = false; m.renderOrder = 2; scene.add(m); this.decals.push(m); }
    this.decalI = 0; this.fireT = 0; this.embers = [];
    this.muzzle = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this._flashTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    this.muzzle.visible = false; this.muzzle.renderOrder = 8; scene.add(this.muzzle); this.muzzleT = 0;
  }
  _flashTex() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.translate(64, 64); for (let i = 0; i < 7; i++) { x.rotate(Math.PI * 2 / 7 + 0.3); const g = x.createLinearGradient(0, 0, 60, 0); g.addColorStop(0, 'rgba(255,240,200,1)'); g.addColorStop(0.4, 'rgba(255,170,70,0.7)'); g.addColorStop(1, 'rgba(255,90,20,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(0, -7); x.lineTo(38 + (i % 3) * 10, 0); x.lineTo(0, 7); x.fill(); } const g = x.createRadialGradient(0, 0, 0, 0, 0, 26); g.addColorStop(0, 'rgba(255,255,240,1)'); g.addColorStop(1, 'rgba(255,200,120,0)'); x.fillStyle = g; x.fillRect(-64, -64, 128, 128); return new THREE.CanvasTexture(c); }

  setEnv(env) { this.ashMat.uniforms.amount.value = env.ash; this.rainMat.uniforms.amount.value = env.rain; this.ash.visible = env.ash > 0; this.rain.visible = env.rain > 0; this.ashMat.uniforms.col.value.setHex(env.stars ? 0x6f7680 : 0xa9a399); }
  light(pos, color, intensity, dur, dist = 24) {
    let best = this.lights[0]; for (const L of this.lights) { if (L.t <= 0 && !L.owner) { best = L; break; } if (L.t < best.t && !L.owner) best = L; }
    best.l.position.copy(pos); best.l.color.setHex(color); best.l.intensity = intensity; best.l.distance = dist; best.t = dur; best.dur = dur; best.base = intensity; best.owner = null; return best;
  }
  tracer(a, b, color = 0xffd9a0) { const T = this.tracers.find((t) => t.t <= 0) || this.tracers[0]; T.m.position.copy(a); T.m.lookAt(b); T.m.scale.set(1, 1, a.distanceTo(b)); T.m.material.color.setHex(color); T.m.material.opacity = 0.85; T.m.visible = true; T.t = 0.07; }
  muzzleFlash(pos, dir, size = 0.5) { this.muzzle.position.copy(pos).addScaledVector(dir, 0.12); this.muzzle.quaternion.copy(this.gfx.camera.quaternion); this.muzzle.rotateZ(Math.random() * 6); this.muzzle.scale.setScalar(size * (0.8 + Math.random() * 0.5)); this.muzzle.visible = true; this.muzzleT = 0.045; this.light(pos, 0xffb060, 26, 0.06, 18); for (let i = 0; i < 3; i++) this.smoke.spawn(pos.x, pos.y, pos.z, dir.x * 2 + (Math.random() - 0.5), dir.y * 2 + 0.4, dir.z * 2 + (Math.random() - 0.5), 0.25, 0.7, 0.6, 0.6, 0.6, 0.16, 1.2, -0.2, 1.5); }
  impact(p, n, kind = 'concrete') {
    const fc = this.gfx.fog.color;
    if (kind === 'flesh') { for (let i = 0; i < 5; i++) this.smoke.spawn(p.x, p.y, p.z, (Math.random() - 0.5) * 2, Math.random() * 1.5, (Math.random() - 0.5) * 2, 0.16, 0.45, 0.32, 0.03, 0.03, 0.6, 0.5, 5, 1); return; }
    const alien = kind === 'alien';
    for (let i = 0; i < (alien ? 10 : 5); i++) this.glow.spawn(p.x, p.y, p.z, n.x * 3 + (Math.random() - 0.5) * 6, n.y * 3 + Math.random() * 4, n.z * 3 + (Math.random() - 0.5) * 6, 0.07, 0.25 + Math.random() * 0.35, alien ? 0.4 : 1, alien ? 0.9 : 0.7, alien ? 1 : 0.3, 1, 0, 12, 0.5);
    if (!alien) for (let i = 0; i < 4; i++) this.smoke.spawn(p.x, p.y, p.z, n.x * 1.5 + (Math.random() - 0.5), n.y * 1.5 + Math.random(), n.z * 1.5 + (Math.random() - 0.5), 0.25, 0.9, 0.5 + fc.r * 0.3, 0.48 + fc.g * 0.3, 0.45 + fc.b * 0.3, 0.3, 1.4, 0.4, 1.5);
  }
  // armour giving way: a spray of hot sparks that fall and bounce out; `big` (a plate let go) adds a flash and a puff of metal dust
  sparks(p, n = 8, c = [1, 0.72, 0.3], big = false) {
    const s = big ? 13 : 7; for (let i = 0; i < n; i++) this.glow.spawn(p.x, p.y, p.z, (Math.random() - 0.5) * s, (Math.random() - 0.2) * s * 0.8, (Math.random() - 0.5) * s, 0.06 + Math.random() * (big ? 0.14 : 0.07), 0.35 + Math.random() * 0.6, c[0], c[1], c[2], 1, 0, 18, 0.5);
    if (big) { this.light(p, 0xffb060, 90, 0.3, 40); for (let i = 0; i < 6; i++) this.smoke.spawn(p.x, p.y, p.z, (Math.random() - 0.5) * 4, Math.random() * 2, (Math.random() - 0.5) * 4, 0.8, 1.4 + Math.random(), 0.2, 0.2, 0.22, 0.4, 1.8, 1.5, 0.8); }
  }
  dust(p, r, n = 14, dark = 0.5) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = 1 + Math.random() * 3; this.smoke.spawn(p.x + Math.cos(a) * r * 0.3, 0.2 + Math.random() * 0.6, p.z + Math.sin(a) * r * 0.3, Math.cos(a) * s * r * 0.5, 0.6 + Math.random() * 1.6, Math.sin(a) * s * r * 0.5, 1.2 + Math.random() * 1.5, 2.2 + Math.random() * 2, dark, dark * 0.96, dark * 0.9, 0.28, 2.6, -0.05, 0.9); } }
  explosion(p, size = 1, color = [1, 0.6, 0.2]) {
    for (let i = 0; i < 26; i++) { const a = Math.random() * 6.283, e = Math.random() * 1.5, s = (2 + Math.random() * 8) * size; this.glow.spawn(p.x, p.y, p.z, Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s, Math.sin(a) * Math.cos(e) * s, 0.6 * size + Math.random(), 0.35 + Math.random() * 0.4, color[0], color[1], color[2], 0.9, 2, 0, 2); }
    for (let i = 0; i < 20; i++) this.glow.spawn(p.x, p.y, p.z, (Math.random() - 0.5) * 16 * size, Math.random() * 12 * size, (Math.random() - 0.5) * 16 * size, 0.08, 0.6 + Math.random(), color[0], color[1], color[2], 1, 0, 14, 0.3);
    this.dust(p, 3 * size, 18, 0.22); this.light(p, new THREE.Color(color[0], color[1], color[2]).getHex(), 160 * size, 0.5, 60); this.scorch(p, 4 * size);
  }
  scorch(p, size = 2) { const d = this.decals[this.decalI++ % this.decals.length]; d.position.set(p.x, 0.07, p.z); d.scale.set(size, 1, size); d.rotation.y = Math.random() * 6; d.material.opacity = 0.9; d.visible = true; }
  flame(p, s = 1) {
    this.glow.spawn(p.x + (Math.random() - 0.5) * 0.5 * s, p.y, p.z + (Math.random() - 0.5) * 0.5 * s, (Math.random() - 0.5) * 0.3, 1.2 + Math.random() * 1.2, (Math.random() - 0.5) * 0.3, 0.9 * s, 0.5 + Math.random() * 0.4, 1, 0.42 + Math.random() * 0.2, 0.08, 0.5, -0.9, 0, 0.5);
    if (Math.random() < 0.35) this.smoke.spawn(p.x, p.y + 0.8, p.z, 0.3, 1.4, 0.15, 0.8 * s, 3.5, 0.08, 0.08, 0.08, 0.32, 1.1, -0.05, 0.2);
    if (Math.random() < 0.2) this.glow.spawn(p.x, p.y + 0.4, p.z, (Math.random() - 0.5) * 1.2, 2 + Math.random() * 2, (Math.random() - 0.5) * 1.2, 0.06, 1.6, 1, 0.6, 0.2, 1, 0, -0.3, 0.3);
  }

  update(dt, cam, world, focus) {
    const g = this.gfx; const sc = g.renderer.getPixelRatio() * window.innerHeight * 0.5 / Math.tan(g.camera.fov * Math.PI / 360);
    for (const P of [this.smoke, this.glow]) { P.mat.uniforms.scale.value = sc; P.mat.uniforms.fogC.value.copy(g.fog.color); P.mat.uniforms.fogD.value = g.fog.density; P.update(dt); }
    this.ashMat.uniforms.time.value += dt; this.ashMat.uniforms.cam.value.copy(cam.position); this.ashMat.uniforms.scale.value = sc;
    this.rainMat.uniforms.time.value += dt; this.rainMat.uniforms.cam.value.copy(cam.position);
    for (const T of this.tracers) if (T.t > 0) { T.t -= dt; T.m.material.opacity = Math.max(0, T.t / 0.07) * 0.85; if (T.t <= 0) T.m.visible = false; }
    if (this.muzzleT > 0) { this.muzzleT -= dt; if (this.muzzleT <= 0) this.muzzle.visible = false; }
    for (const L of this.lights) { if (L.owner) continue; if (L.t > 0) { L.t -= dt; L.l.intensity = L.base * Math.max(0, L.t / L.dur); } else L.l.intensity = 0; }
    for (const d of this.decals) if (d.visible) { d.material.opacity -= dt * 0.012; if (d.material.opacity <= 0) d.visible = false; }
    // world fires & lamps: particles for near, lights for the nearest two
    if (world && focus) {
      this.fireT -= dt;
      if (this.fireT <= 0) {
        this.fireT = 0.6; const list = [];
        for (const f of world.fires) if (f.on) { const d = (f.x - focus.x) ** 2 + (f.z - focus.z) ** 2; if (d < 80 * 80) list.push({ f, d, fire: true }); }
        for (const f of world.lamps) if (f.on) { const d = (f.x - focus.x) ** 2 + (f.z - focus.z) ** 2; if (d < 70 * 70) list.push({ f, d, fire: false }); }
        list.sort((a, b) => a.d - b.d); this.near = list.slice(0, 14);
        const own = this.lights.slice(0, 2); own.forEach((L, i) => { const e = this.near[i]; if (e) { L.owner = e; L.l.position.set(e.f.x, e.f.y + (e.fire ? 1 : -0.4), e.f.z); L.l.color.setHex(e.fire ? 0xff8a3a : 0xffc890); L.l.distance = e.fire ? 26 : 30; L.base = e.fire ? 30 : 45; } else { L.owner = null; if (L.t <= 0) L.l.intensity = 0; } });
      }
      for (const e of (this.near || [])) if (e.fire && Math.random() < dt * 22) this.flame(e.f, e.f.camp ? 0.7 : 1.3);
      for (const L of this.lights) if (L.owner) L.l.intensity = L.base * (L.owner.fire ? 0.75 + Math.sin(g.time * 13 + L.l.position.x) * 0.12 + Math.random() * 0.15 : 1);
    }
  }
  clear() { this.smoke.n = 0; this.glow.n = 0; for (const d of this.decals) d.visible = false; for (const L of this.lights) { L.owner = null; L.t = 0; L.l.intensity = 0; } this.near = []; }
}

// Volumetric-looking cone for searchlights.
export function makeLightCone(length, radius, color = 0xbfeaff) {
  const g = new THREE.ConeGeometry(radius, length, 28, 1, true); g.translate(0, -length / 2, 0); g.rotateX(-Math.PI / 2); // apex at origin, opens along +Z
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { col: { value: new THREE.Color(color) }, len: { value: length }, power: { value: 1 } },
    vertexShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vV; varying float vD; void main(){ vP=position; vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.); vV=normalize(-mv.xyz); vD=-mv.z; gl_Position=projectionMatrix*mv; }',
    fragmentShader: /* glsl */`precision mediump float; varying vec3 vP; varying vec3 vN; varying vec3 vV; varying float vD; uniform vec3 col; uniform float len, power;
      void main(){ float t=clamp(vP.z/len,0.,1.); float edge=pow(abs(dot(normalize(vN),vV)),1.6); float a=((1.-t)*(1.-t)*edge*0.2+(1.-t)*0.015)*power*smoothstep(1.5,22.,vD); gl_FragColor=vec4(col*a,1.); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 4; return mesh;
}

export function makeBeam() {
  const g = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true); g.rotateX(Math.PI / 2); g.translate(0, 0, 0.5);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { time: { value: 0 }, power: { value: 1 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vP=position; vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
    fragmentShader: /* glsl */`precision mediump float; varying vec3 vN; varying vec3 vV; varying vec3 vP; uniform float time, power;
      void main(){ float f=pow(abs(dot(normalize(vN),vV)),2.2); float fl=0.8+0.2*sin(vP.z*90.-time*60.)*sin(time*37.); vec3 c=mix(vec3(1.0,0.35,0.08),vec3(1.4,1.3,1.2),f*f); gl_FragColor=vec4(c*f*fl*power*2.4,1.); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.visible = false; return mesh;
}
