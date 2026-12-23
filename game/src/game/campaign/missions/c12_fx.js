// c12 THE HARROW — the city coming down in front of the line, on EVERY device. One kept action, `c12.city`: rooftops north of the
// wall and over the walls either side, a church with a spire, stacks; fire where the rays are, a bank of dust rolling south of
// the machines' feet, a burning sky behind them, embers, and the ground shaking harder as they close. It is a picture: nothing in
// it can be stood on or can hurt anyone (the line's band is the director's, the real houses are the raid's). All of it is worked
// out from one number, how far the front has got (`line` keeps that on host and guest alike), so nothing is sent.
// COST: seven draw calls and about 45k triangles whatever happens; the fire, the dust and the embers move on the card.
// `c12.spire { }`: the church leans, and goes (the script's cue in the cutscene; if nobody gives it, the line does).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LEAF } from '../../director/index.js';
import './c11_fx.js'; // (`c11.look`)

const LINE = 'harrow', N0 = 268, REACH = 38; // the first row beyond the wall; how far in front of the machines the rays touch down
const hash = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const tint = (g, r, gr, b) => { const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[i * 3] = r; c[i * 3 + 1] = gr; c[i * 3 + 2] = b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
const box = (w, h, d, x, y, z, c) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y + h / 2, z); return tint(g, ...c); };
const join = (L) => { const g = mergeGeometries(L); for (const q of L) q.dispose(); return g; };
const BRICK = [0.15, 0.085, 0.065], SLATE = [0.05, 0.052, 0.062], DARK = [0.012, 0.012, 0.016], STONE = [0.125, 0.105, 0.09], SILL = [0.24, 0.2, 0.17], LIT = [1.9, 1, 0.36]; // (dark: they stand between us and a burning sky)
// a gable roof: two slopes and two ends
function gable(w, h, d, y, over) { const a = w / 2 + over, e = d / 2 + over, P = [[-a, y, e], [a, y, e], [a, y + h, 0], [-a, y, e], [a, y + h, 0], [-a, y + h, 0], [a, y, -e], [-a, y, -e], [-a, y + h, 0], [a, y, -e], [-a, y + h, 0], [a, y + h, 0], [a, y, e], [a, y, -e], [a, y + h, 0], [-a, y, -e], [-a, y, e], [-a, y + h, 0]]; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3)); g.computeVertexNormals(); return tint(g, ...SLATE); }
const terrace = () => join([box(8.2, 5.8, 8, 0, 0, 0, BRICK), gable(8.2, 2.9, 8, 5.8, 0.3), box(1.5, 2.4, 0.8, 3.1, 7.4, 0, BRICK), ...[-0.4, 0, 0.4].map((x) => box(0.24, 0.6, 0.24, 3.1 + x, 9.8, 0, SILL)), ...[-4, 4].flatMap((z) => [-2.3, 2.1].flatMap((x) => [0.9, 3.7].flatMap((y) => [box(1.1, 1.5, 0.1, x, y, z, DARK), box(1.4, 0.16, 0.2, x, y - 0.16, z, SILL)]))), box(1.1, 1.5, 0.14, -2.3, 3.7, -4, LIT), box(8.3, 0.2, 8.3, 0, 5.6, 0, SILL), box(2.6, 2.6, 3, -2, 0, 5.2, BRICK)]);
const tenement = () => { const L = [box(12, 12.4, 10, 0, 0, 0, STONE), box(12.6, 0.7, 10.6, 0, 12.4, 0, SLATE), box(2.2, 2.4, 1, -3, 13.1, 1, BRICK), box(2.2, 2.4, 1, 3.4, 13.1, -1, BRICK)]; for (let y = 1; y < 12; y += 2.9) for (let x = -4.2; x < 5; x += 2.8) L.push(box(1.2, 1.7, 0.1, x, y, -5, hash(x * 3 + y * 7) > 0.86 ? LIT : DARK)); return join(L); };
// a works chimney: twenty-six metres of brick with a band round its head
const stack = () => { const a = new THREE.CylinderGeometry(1.1, 1.9, 26, 10, 1); a.translate(0, 13, 0); const b = new THREE.CylinderGeometry(1.45, 1.3, 1.6, 10, 1); b.translate(0, 25.4, 0); return join([tint(a, ...BRICK), tint(b, ...STONE)]); };
// the church: the nave and the tower (which crumble where they stand), and the spire (which leans, and goes over)
const nave = () => join([box(9, 7, 20, 0, 0, 12, STONE), (() => { const g = gable(20, 5.2, 9, 7, 0.4); g.rotateY(Math.PI / 2); g.translate(0, 0, 12); return g; })(), box(6.4, 20, 6.4, 0, 0, 0, STONE), box(7, 0.8, 7, 0, 20, 0, STONE), ...[-2.9, 2.9].flatMap((x) => [-2.9, 2.9].map((z) => box(0.7, 2.6, 0.7, x, 20.8, z, STONE))), box(1.7, 3.6, 0.2, 0, 14.6, -3.2, DARK), box(0.2, 3.6, 1.7, -3.2, 14.6, 0, DARK), box(1.2, 4, 0.2, 0, 7.4, -3.2, DARK)]);
const spire = () => { const a = new THREE.ConeGeometry(3.1, 17, 8, 1); a.translate(0, 8.5, 0); return join([tint(a, ...SLATE), box(0.16, 2.4, 0.16, 0, 16.6, 0, DARK), box(1.1, 0.16, 0.16, 0, 18, 0, DARK)]); };
const CHURCH = [4, 322];

// ---- fire, dust, embers: worked out on the card from the front and the clock
const FIRE_V = /* glsl */`
  attribute vec4 slot; attribute vec2 uv2d; uniform float front, time; varying vec2 vU; varying float vA, vS;
  void main(){ float d=front-slot.z, own=step(1.,slot.w), k=fract(slot.w); // own: on a house of the real street, which catches from the sparks long before the rays are on it, and goes out with it
    float on=mix(smoothstep(${(REACH + 8).toFixed(1)},${(REACH - 10).toFixed(1)},d)*mix(1.,0.35,smoothstep(-10.,-70.,d))*smoothstep(-190.,-110.,d), smoothstep(122.-34.*k,88.-34.*k,d)*smoothstep(20.,32.,d), own);
    float w=mix(2.6+3.8*k,1.1+1.5*k,own)*step(0.02,on), h=mix(7.+11.*k,3.2+4.*k,own)*on*(0.85+0.15*sin(time*5.+k*40.)); vU=uv2d; vS=k*37.; vec3 c=vec3(slot.x,slot.y,slot.z);
    vec3 e=normalize(vec3(cameraPosition.x-c.x,0.,cameraPosition.z-c.z)); vec3 r=vec3(e.z,0.,-e.x); vec3 p=c+r*(uv2d.x-0.5)*w*2.+vec3(0.,uv2d.y*h-0.3,0.); vec4 mv=viewMatrix*vec4(p,1.); vA=on*smoothstep(3.,9.,-mv.z); gl_Position=projectionMatrix*mv; }`;
const NOISE = /* glsl */`float h2(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); } float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y); }`;
const FIRE_F = /* glsl */`uniform float time; varying vec2 vU; varying float vA, vS; ${NOISE}
  void main(){ vec2 u=vec2((vU.x-0.5)*2.,vU.y); float n=vn(vec2(u.x*2.2+vS,u.y*3.-time*2.3+vS))*0.65+vn(vec2(u.x*5.-vS,u.y*6.-time*4.1))*0.35; float b=(1.-u.y)*1.15-abs(u.x)*(0.75+u.y*0.9)+(n-0.5)*0.95; float a=smoothstep(0.05,0.55,b)*vA; if(a<0.01) discard;
    vec3 c=mix(vec3(1.,0.16,0.02),vec3(1.7,0.85,0.25),smoothstep(0.35,0.95,b)); gl_FragColor=vec4(c*a*1.15,a*0.35); }`;
const DUST_V = /* glsl */`
  attribute vec4 slot; attribute vec2 uv2d; uniform float front, time, fogD, storm; varying vec2 vU; varying float vA, vS, vFog, vH;
  void main(){ float t=fract(time*(0.055+0.03*slot.w)+slot.y), s=4.5+t*10.*(0.6+slot.w*0.7); vec3 c=vec3(slot.x+sin(time*0.2+slot.w*30.)*3., s*0.4+t*2., front-4.-t*${(REACH + 14).toFixed(1)}-slot.z*6.); // each billow is born between their feet and rolls out in front of them
    vU=uv2d; vS=slot.w*31.+t*0.7; vH=t; vec4 mv=viewMatrix*vec4(c,1.); mv.xy+=(uv2d-0.5)*vec2(s*2.5,s*1.5); float d=length(mv.xyz); vFog=1.-exp(-fogD*fogD*d*d); vA=smoothstep(0.,0.18,t)*smoothstep(1.,0.55,t)*smoothstep(4.,16.,-mv.z); gl_Position=projectionMatrix*mv; }`;
const DUST_F = /* glsl */`uniform vec3 fogC; uniform float storm, thin; varying vec2 vU; varying float vA, vS, vFog, vH; ${NOISE}
  void main(){ vec2 q=(vU-0.5)*2.; float r=length(q), n=vn(q*2.3+vS)*0.6+vn(q*5.1-vS)*0.4, a=vA*smoothstep(1.,0.35,r+(n-0.5)*0.9); if(a<0.01) discard; // lit from behind: the tops of the billows have the fire in them
    vec3 c=mix(vec3(0.13,0.085,0.065),vec3(0.62,0.27,0.1),smoothstep(-0.5,0.8,q.y+(n-0.5))*(1.-vH*0.6)); c=mix(c,c*vec3(0.62,0.68,0.74),storm*0.5); gl_FragColor=vec4(mix(c,fogC,vFog*0.35),a*0.62*thin); }`;
const GLOW_V = /* glsl */`uniform float front; varying vec2 vU; void main(){ vU=uv; vec3 p=position; p.z+=front; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const GLOW_F = /* glsl */`uniform float time, k; varying vec2 vU; ${NOISE}
  void main(){ float e=smoothstep(0.,0.22,vU.x)*smoothstep(1.,0.78,vU.x), y=1.-vU.y; float n=vn(vec2(vU.x*9.,vU.y*2.-time*0.12)); float a=y*y*y*(0.55+0.6*n)*e*k; gl_FragColor=vec4(vec3(1.,0.34,0.09)*a,0.); }`; // (the whole width of the district burning, behind them: what makes them black)
const GROUND_F = /* glsl */`uniform float time, k; varying vec2 vU; ${NOISE}
  void main(){ float e=smoothstep(0.,0.2,vU.x)*smoothstep(1.,0.8,vU.x)*smoothstep(0.,0.55,vU.y)*smoothstep(1.,0.5,vU.y), n=0.7+0.3*vn(vec2(vU.x*30.,time*2.)); gl_FragColor=vec4(vec3(0.62,0.21,0.05)*e*n*k,0.); }`; // (its light on the ground they are coming over)
const EMB_V =/* glsl */`
  attribute vec4 slot; uniform float time, k, scale; varying float vA; void main(){ vec3 b=vec3(44.,16.,44.), v=vec3(1.4+slot.w*2.,0.5+slot.w,-3.-slot.w*4.); vec3 p=mod(slot.xyz*b+v*time-cameraPosition,b)-b*0.5+cameraPosition; p.y=mod(slot.y*b.y+v.y*time,b.y); p.x+=sin(time*2.+slot.w*40.)*0.4;
    vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; vA=step(slot.w,k)*smoothstep(0.6,2.5,-mv.z)*smoothstep(22.,14.,-mv.z)*(0.6+0.4*sin(time*13.+slot.w*90.)); gl_PointSize=min(9.,(0.05+0.05*slot.x)*scale/max(0.3,-mv.z)); }`;
const EMB_F = /* glsl */`varying float vA; void main(){ float r=length(gl_PointCoord-0.5)*2.; float a=smoothstep(1.,0.2,r)*vA; if(a<0.02) discard; gl_FragColor=vec4(vec3(1.9,0.75,0.2)*a,0.); }`;

const ADD = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
function cards(slots, vs, fs, uniforms, opt, order) { const n = slots.length / 4, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3)); g.setAttribute('uv2d', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('slot', new THREE.InstancedBufferAttribute(new Float32Array(slots), 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms, transparent: true, depthWrite: false, ...opt })); m.frustumCulled = false; m.userData.own = true; m.renderOrder = order; return m; }

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
function build(D) {
  const R = D.raid, S = D.c12city = { t: 0, front: null, H: [], batch: [], u: {}, rumT: 0, boomT: 0, root: new THREE.Group() }; S.root.name = 'dir-fx'; D.ev._add(S.root);
  // ---- who stands where. North of the wall: streets of terraces the whole width, tenements among them; over the side walls: two rows deep, down to the canal
  const T = [], B = [], K = []; let k = 0; const put = (L, x, z, yaw, s) => { k++; L.push({ x: x + (hash(k) - 0.5) * 1.2, z: z + (hash(k + 0.3) - 0.5) * 1.4, yaw: yaw + (hash(k + 0.6) - 0.5) * 0.06, s: s * (0.92 + hash(k + 0.8) * 0.2), h: hash(k + 0.9), at: 14 + hash(k + 0.45) * (REACH - 16), t: -1 }); };
  for (const [z, st] of [[N0 + 20, 1], /* (nothing nearer: from the road the machines have to stand OVER the roofs) */ [N0 + 31, 0], [N0 + 50, 1], [N0 + 61, 0], [N0 + 80, 1], [N0 + 91, 0], [N0 + 110, 1]]) for (let x = -196; x <= 196; x += 8.5) { if (Math.abs(x - 1) < 7 || (Math.abs(x - CHURCH[0]) < 14 && Math.abs(z - CHURCH[1] - 8) < 20)) continue; if (st && hash(x * 0.7 + z) < 0.13) { put(B, x + 2, z, 0, 1); x += 5; } else put(T, x, z, st ? 0 : Math.PI, 1); }
  for (const sd of [-1, 1]) for (let z = 254; z > 58; z -= 9) for (const x of [122, 141, 163]) { if (hash(z + x * sd) < 0.12) continue; if (x === 163 && hash(z * 1.7 + sd) < 0.4) put(B, sd * x, z, sd * Math.PI / 2, 1); else put(T, sd * x, z, sd * Math.PI / 2 + Math.PI, 1); }
  for (const sd of [-1, 1]) for (let z = 250; z > 60; z -= 10.4) { if (hash(z * 0.9 + sd * 5) < 0.14) continue; const b = hash(z * 2.3 + sd) > 0.8; put(b ? B : T, sd * (99 + hash(z + sd * 3) * 7), z, sd * Math.PI / 2 + (b ? 0 : Math.PI), b ? 0.9 : 1); } // the next street over, right behind the side walls: the outer two walk down the middle of it, and it is down before they do (`at`)
  for (const [x, z, s] of [[-58, 300, 1], [66, 342, 1.1], [-110, 336, 1], [118, 292, 0.95], [90, 226, 1], [-91, 178, 1.05], [91, 128, 0.95], [-90, 84, 1], [112, 66, 1]]) put(K, x, z, 0, s);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const add = (geo, L, tall) => { const im = new THREE.InstancedMesh(geo, mat, L.length); im.frustumCulled = false; im.userData.own = true; im.castShadow = false; for (let i = 0; i < L.length; i++) { const h = L[i]; h.im = im; h.i = i; h.tall = tall; pose(h, 0); const v = 0.7 + h.h * 0.5; im.setColorAt(i, _c.setRGB(v, v * (0.94 + 0.1 * hash(i)), v * 0.95)); S.H.push(h); } S.root.add(im); S.batch.push(im); };
  add(terrace(), T, 8); add(tenement(), B, 14); add(stack(), K, 26);
  S.nave = { x: CHURCH[0], z: CHURCH[1], yaw: 0, s: 1, h: 0.5, at: REACH - 4, t: -1, tall: 21, church: true }; add(nave(), [S.nave], 21); add(spire(), [S.sp = { x: CHURCH[0], z: CHURCH[1], y: 20.8, yaw: 0, s: 1, h: 0.5, at: -1e5, t: -1, dur: 5.2, tall: 17, spire: true }], 17);
  S.H.sort((a, b) => b.z - a.z);
  // ---- fire: a slot at the foot of every house, and one every few metres over the ground the line walks (not in the walls of the lane until the rays are there)
  const F = []; for (const h of S.H) { if (h.spire) continue; F.push(h.x + (hash(h.x) - 0.5) * 5, 0.2, h.z - 4.4, hash(h.z + h.x)); if (h.tall > 10) F.push(h.x + 3, 0.2, h.z - 5, hash(h.x * 3)); }
  for (let z = 262; z > -40; z -= z > 34 ? 8 : 6.5) for (let x = -112; x <= 112; x += 9) { const a = hash(x * 1.3 + z * 7.7); if (a < 0.25 || (z < 54 && z > 34) || (z < 0 && Math.abs(x) < 6)) continue; /* (the canal does not burn; and the lane stays clear to the end) */ F.push(x + (a - 0.5) * 7, 0, z + (hash(a * 91) - 0.5) * 6, Math.abs(x) < 5 ? a * 0.35 : a * a); }
  for (const B of R.world.buildings) { if (B.razed || B.z > 262 || B.z < 50 || Math.abs(B.x) > 90) continue; for (let i = 0; i < 6; i++) { const a = hash(B.x * 0.31 + B.z + i * 9.1), b = hash(B.z * 0.7 + i * 3.3), e = i % 3 === 0; F.push(B.x + (e ? (a - 0.5) * 1.6 : (a < 0.5 ? -1 : 1) * (B.hx + 0.25)) * 1, e ? 4.6 : 1.2 + (i % 2) * 2.7, B.z + (b - 0.5) * B.hz * 1.7, 1 + 0.02 + a * 0.95); } } // (out of the windows and through the roof)
  const f = R.fx.smoke.mat.uniforms, u = S.u = { front: { value: 1e4 }, time: { value: 0 }, storm: { value: 0 }, fogC: f.fogC, fogD: f.fogD, scale: f.scale, k: { value: 1 }, thin: { value: 1 } };
  S.root.add(cards(F, FIRE_V, FIRE_F, { front: u.front, time: u.time }, ADD, 4));
  const C = []; const nd = R.gfx.quality === 0 ? 44 : 70; for (let i = 0; i < nd; i++) C.push(-128 + 256 * ((i + hash(i)) / nd), hash(i * 3.1), hash(i * 5.3), hash(i * 7.7)); S.root.add(cards(C, DUST_V, DUST_F, { front: u.front, time: u.time, storm: u.storm, thin: u.thin, fogC: u.fogC, fogD: u.fogD }, {}, 5));
  { const g = new THREE.PlaneGeometry(620, 74); g.translate(0, 35, 46); const m = S.glow = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: GLOW_V, fragmentShader: GLOW_F, uniforms: { front: u.front, time: u.time, k: u.k }, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...ADD })); m.frustumCulled = false; m.userData.own = true; m.renderOrder = -1; S.root.add(m); }
  { const g = new THREE.PlaneGeometry(300, 104, 1, 1); g.rotateX(-Math.PI / 2); g.translate(0, 0.12, 14); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: GLOW_V, fragmentShader: GROUND_F, uniforms: { front: u.front, time: u.time, k: S.gk = { value: 1 } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, ...ADD })); m.frustumCulled = false; m.userData.own = true; m.renderOrder = 1; S.root.add(m); }
  { const n = 150, a = new Float32Array(n * 4), g = new THREE.BufferGeometry(); for (let i = 0; i < n * 4; i++) a[i] = hash(i * 1.37 + 5); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('slot', new THREE.BufferAttribute(a, 4)); S.ek = { value: 0 }; const m = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: EMB_V, fragmentShader: EMB_F, uniforms: { time: u.time, k: S.ek, scale: u.scale }, transparent: true, depthWrite: false, ...ADD })); m.frustumCulled = false; m.userData.own = true; m.renderOrder = 6; S.root.add(m); }
  { const H = R.hud, own = Object.prototype.hasOwnProperty.call(H, 'warn'), w0 = H.warn; H.warn = function (t, ...x) { return w0.call(this, t === 'BLACK SMOKE — GET UP HIGH' ? 'BLACK SMOKE: OUT TO THE EDGE OF IT' : t, ...x); }; S.root.addEventListener('removed', () => { if (own) H.warn = w0; else delete H.warn; }); } // (there is nothing here to climb, and Aubrey has just called it a friend)
  D.bg.push({ age: 0, max: 1e9, done(dt) { if (D.dead) return true; frame(D, S, dt || 0); return false; } }); return S;
}
// u: how far down it is, 0 (whole) … 1 (a heap). A house drops into its own dust; a stack goes over toward the south; the spire leans for a while first
function pose(h, u) {
  let y = h.y || 0, sy = h.s, rx = 0, rz = 0, sx = h.s;
  if (u > 0) { if (h.spire) { const l = Math.min(1, u / 0.55), g = Math.max(0, (u - 0.55) / 0.45); rz = -(0.24 * l * l + g * g * 1.75); y = 20.8 - g * g * 21 - (u > 0.55 ? 0 : 0); _p.set(h.x + 0.6 * l + g * 9, y, h.z - g * 2); }
    else if (h.tall === 26) { rx = -u * u * 1.52; rz = (h.h - 0.5) * 0.5 * u; } else { const q = u * u; sy *= 1 - q * (0.93 - h.h * 0.08); sx *= 1 + 0.16 * q; rx = (h.h - 0.7) * 0.5 * Math.sin(u * Math.PI); rz = (hash(h.h * 57) - 0.5) * 0.5 * Math.sin(u * Math.PI); } }
  if (!(h.spire && u > 0)) _p.set(h.x, y, h.z); _q.setFromEuler(_e.set(rx, h.yaw, rz, 'YXZ')); h.im.setMatrixAt(h.i, _m.compose(_p, _q, _s.set(sx, h.spire && u >= 1 ? 0.001 : sy, sx))); h.im.instanceMatrix.needsUpdate = true;
}
function crash(R, S, h, amp) { const fx = R.fx, n = h.tall > 12 ? 9 : 3; for (let i = 0; i < n; i++) fx.smoke.spawn(h.x + (Math.random() - 0.5) * 9, 1 + Math.random() * h.tall * 0.4, h.z - 2 - Math.random() * 6, (Math.random() - 0.5) * 5, 1 + Math.random() * 3, -2 - Math.random() * 5, 5, 4 + Math.random() * 2, 0.36, 0.24, 0.17, 0.5, 3.4, -0.1, 0.5);
  if (S.boomT > 0 && h.tall < 20) return; S.boomT = 1.1 + Math.random() * 0.9; _p.set(h.x, 2, h.z); R.audio.play(h.tall > 12 ? 'explosion' : 'metal_stress', { pos: _p, max: 520, vol: h.tall > 12 ? 0.9 : 0.6, rate: 0.7 + Math.random() * 0.25, delayByDist: true }); if (amp) R.gfx.addShake(amp); }

const noCast = (o) => { if (o.castShadow) { o.castShadow = false; o.userData.c12sh = true; } }, reCast = (o) => { if (o.userData.c12sh) { o.castShadow = true; o.userData.c12sh = false; } };
function frame(D, S, dt) {
  const R = D.raid, u = S.u, Ln = D.x.lines.find((l) => l.id === LINE); S.t += dt; S.boomT -= dt; u.time.value = S.t % 3600;
  if (Ln && Ln.ts.length) { const z = Ln.az + Ln.uz * Ln.front; if (Math.abs(z) < 2000) S.front = z; } else if (S.front !== null) { const T = D.tripod(LINE + '#2'); if (T && Math.abs(T.pos.x) < 60) S.front = T.pos.z; } // (at the end of its walk there is no line any more, only five machines)
  if (S.front === null) return; const fz = u.front.value = S.front, first = !S.on; S.on = true; // the first frame (a retry, a late guest): what it has passed is already down, without the noise
  for (const h of S.H) { if (h.done) continue; if (h.t < 0) { if (fz - h.z > h.at) { if (fz - h.z > 120) break; continue; } h.t = first ? 99 : 0; if (!first && !h.spire) crash(R, S, h, 0); if (h.church && S.sp.t < 0) S.sp.t = first ? 99 : S.sp.dur * 0.5; }
    const dur = h.dur || (h.dur = h.spire ? 5.2 : h.church ? 2.6 : h.tall === 26 ? 3.4 + h.h : 1.1 + h.h * 0.9); if (h.church && !first && S.sp.t < S.sp.dur * 0.6) continue; /* (the tower stands until the spire is off it) */ h.t += dt; const k = Math.min(1, h.t / dur); pose(h, k);
    if (k >= 1) { h.done = true; if (!first) { h.im.setColorAt(h.i, _c.setRGB(0.3, 0.26, 0.25)); h.im.instanceColor.needsUpdate = true; if (h.tall > 12) crash(R, S, h, 0.12); } else { h.im.setColorAt(h.i, _c.setRGB(0.3, 0.26, 0.25)); h.im.instanceColor.needsUpdate = true; } } }
  // the machines' own shadows: the sun's map ends ninety metres from the camera, and all five were drawn into it from two hundred (75 draws that lay nowhere)
  if ((S.shT = (S.shT || 0) - dt) <= 0) { S.shT = 0.5; const c = R.gfx.camera.position; for (let i = 0; i < 5; i++) { const T = D.tripod(LINE + '#' + i); if (!T || !T.group) continue; const far = Math.hypot(T.pos.x - c.x, T.pos.z - c.z) > 98; if (far || T.c12far) T.group.traverse(far ? noCast : reCast); T.c12far = far; }
    for (let i = 1; i < 7; i++) { const A = D.actors['rv' + i], n = A && A.npc, g = n && n.h && n.h.root; if (!g) continue; const far = Math.hypot(n.pos.x - c.x, n.pos.z - c.z) > 55; if (far !== !!n.c12far) g.traverse(far ? noCast : reCast); n.c12far = far; } } // (and the six at the bridge, thirty draws of it from the far end of the road)
  // the dust thins for the one look at them from close to (a bank of it stood between: `c12_behind`)
  u.thin.value += ((D.cs && D.cs.id === 'c12_behind' ? 0.3 : 1) - u.thin.value) * (D.cs ? 1 : Math.min(1, dt));
  // ---- how near it is to THIS runner: embers in the air, the ground. (The director's "n M BEHIND YOU" would say so every four seconds from eighty metres off: here it speaks inside fifty-eight, eighteen short of the rays)
  if (Ln && fz - R.player.pos.z > 58) Ln.warnT = Math.max(Ln.warnT, 0.3);
  const p = R.player, d = Math.max(0, fz - p.pos.z), near = Math.max(0, Math.min(1, (150 - d) / 105)), out = S.still ? 0 : 1; S.ek.value += ((D.cs ? 0.15 : near * near * 0.95) - S.ek.value) * Math.min(1, dt); u.k.value = 0.75 + 0.35 * near; S.gk.value = 1 - 0.75 * near * near; /* (close to, their own rays light the ground: the two together burnt the picture out) */
  u.storm.value += ((R.gfx.envName === 'storm' ? 1 : 0) - u.storm.value) * Math.min(1, dt * 0.3);
  if (!D.cs && out && !p.dead) { const calm = R.gfx.calm ? 0.2 : 1, floor = (0.02 + 0.13 * near * near) * calm; if (R.gfx.shake < floor) R.gfx.shake = floor; // never still, and never so much that the road cannot be read
    if ((S.rumT -= dt) <= 0) { S.rumT = 1.25; R.gfx.addShake(0.05 + 0.3 * near * near); S.foot = (S.foot | 0) + 1; _p.set(((S.foot * 2) % 5 - 2) * 50, 0, fz); R.audio.thud(_p, { max: 420, vol: 0.5 + 0.9 * near, rate: 0.75 }); } }
}

// (after the bundle's modules have all run: the director imports the campaign, which imports this)
queueMicrotask(() => {
  LEAF['c12.city'] = { keep: true, host: false, fn(D, p) {
    const S = D.c12city || build(D); if (p.still) S.still = true;
    for (let i = 0; i < 5; i++) D.x.quietBoss(LINE + '#' + i, false, i === 2 ? 'The Salter' : i ? 'A Pyre' : 'The Thresher'); // (they are weather, not a fight: no bar)
  } };
  // the Reavers' gate across the gap in the sandbags { open: 0..1 }; and the mask Aubrey says to put on, one to each runner who has none
  LEAF['c12.bar'] = { keep: true, host: false, fn(D, p) { const W = D.raid.world, g = W.prop && W.prop('toll_bar'); if (g) { g.setOpen(p.open ? 1 : 0); if (g.shake && p.open) g.shake(); if (p.open) D.raid.audio.play('metal_stress', { pos: { x: 0, y: 1, z: 53.6 }, max: 90, vol: 0.6, rate: 1.3 }); } } };
  LEAF['c12.mask'] = { keep: false, host: false, fn(D, p, inst) { const R = D.raid, q = R.player; if (inst || q.dead || q.bag.some((s) => s && s.id === 'mask')) return; q.bag.push({ id: 'mask', n: 1 }); R.hud.dirty = true; } };
  LEAF['c12.spire'] = { keep: true, host: false, fn(D, p, inst) { const S = D.c12city; if (S && S.sp.t < 0) { S.sp.dur = 5.2; S.sp.t = inst ? 99 : 0; S.nave.at = -1e5; S.nave.t = 0; } } }; // (the tower goes after it, whatever the line is doing)
});
