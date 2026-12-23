// c10 — the black smoke on the stairs, as it is SEEN. The game's own Pall cannot do it: a Tripod's vents burn it off seven times
// faster within ten metres (extras.js `steam`), so the Lamplighter, standing over the Marlow steps, cleared the very smoke it was
// pouring and left bare powder. This is a picture of it and harms nobody (what kills is still the script's canisters and `pall`).
// One draw call each, all of its movement worked out on the card from the raid's clock: nothing is simulated, and none of it is
// taken from the shared particle pool. One action, `c10_smoke`, replicated like any other: every device draws its own.
//   { a: 'c10_smoke', id, kind: 'pour', at: stairhead, from: where the machine stands, down: the bottom of the well, by: 'tripodId', grow: 1..2 }   down the steps like water down a plughole (`grow`: it has been at it for a while)
//   { a: 'c10_smoke', id, kind: 'rise', at: the well, down: the gate, k: 0..1 }                                                          up a stair, at the backs of the people on it
//   { a: 'c10_smoke', id, off: true }
import * as THREE from 'three';
import { LEAF } from '../../director/index.js';

const HEAD = /* glsl */`
  attribute vec4 seed; uniform float time, scale, fogD, amt, grow; uniform vec3 A, B, C, M; uniform float mach; varying float vA, vFog, vS, vL; varying vec2 vR;
  void main(){ float s=seed.x, w=seed.w, t; vL=0.; vec3 p; float size, a=1.; vec3 dn=C-A; vec3 pe=normalize(vec3(-dn.z,0.,dn.x));`;
const TAIL = /* glsl */`
    p.x+=sin(time*0.9+s*50.)*0.16; p.z+=cos(time*0.8+w*50.)*0.16; vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=min(size*scale/max(0.4,-mv.z),460.);
    float d=length(mv.xyz); vFog=1.-exp(-fogD*fogD*d*d); vA=a*smoothstep(0.8,2.6,-mv.z); vS=s*31.; float an=s*6.283+time*(w-0.5)*0.5; vR=vec2(cos(an),sin(an)); }`;
const POUR = HEAD + /* glsl */`
    if(w<0.3){ // the rope: straight down out of the machine to the road
      t=fract(time/1.7+s); float h=t*t*0.45+t*0.55; p=mix(M,vec3(M.x,B.y+0.3,M.z),h); float q=0.35+h*1.1; p.x+=sin(seed.y*6.283)*seed.z*q; p.z+=cos(seed.y*6.283)*seed.z*q; size=(1.5+h*2.2)*grow; a=smoothstep(0.,0.1,t)*smoothstep(1.,0.86,t)*mach;
    } else { vec3 L=A+pe*(fract(s*13.)-0.5)*2.3; L.y+=0.45+fract(s*7.)*0.4;
      if(w<0.7){ // the sheet: knee-deep under the machine and BEHIND it, drawn into a river to the stairhead, quicker as it nears (nothing starts on the stair's own side: it hid the one thing that matters, the mouth it goes into)
        t=fract(time/(3.4+seed.z*1.4)+s); float an=seed.y*6.283, r=2.+sqrt(seed.z)*7.5*(0.6+0.4*grow); vec3 e=normalize(vec3(A.x-B.x,0.,A.z-B.z)), P=vec3(B.x+cos(an)*r,B.y+(0.55+fract(s*7.)*0.55)*(1.+(grow-1.)*2.6*smoothstep(1.,0.2,seed.z)),B.z+sin(an)*r); float q=dot(P-B,e); P-=e*max(q,0.)*0.8;
        float u=t*t*(0.55+0.45*t); p=mix(P,L,u); p-=e*sin(u*3.1416)*0.6; size=mix(4.2*grow,2.1,smoothstep(0.,0.85,u)); a=smoothstep(0.,0.14,t);
      } else { t=fract(time/(2.3+seed.z*0.7)+s); float v=t*(0.55+0.45*t); p=L+dn*v; p.y-=v*2.75+0.1; size=1.7+v*0.9; a=smoothstep(0.,0.08,t)*smoothstep(1.,0.9,t); } // over the lip and down the slope of the steps: low, so the pale walls stand over it and it is seen to GO DOWN
    } vL=smoothstep(6.5,1.,distance(p,A+vec3(0.,2.2,0.)));` + TAIL; // (vL: the machine's own amber lamp hangs over the stairhead)
const RISE = HEAD + /* glsl */`
    t=fract(time/(4.5+seed.z*2.)+s); float b=seed.y*seed.y; p=A+pe*(seed.z-0.5)*2.6+dn*b*1.25; p.y+=-0.4+t*(3.2+w*1.4)*(1.-b*0.25); p+=dn*t*t*0.6*w; size=1.6+t*2.4; a=smoothstep(0.,0.15,t)*smoothstep(1.,0.6,t)*amt;` + TAIL; // (thickest at the bottom of the stair; it climbs over their heads and leans to the open air)
const FRAG = /* glsl */`
  precision mediump float; uniform vec3 fogC; varying float vA, vFog, vS, vL; varying vec2 vR;
  float h2(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
  float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y); }
  void main(){ vec2 q=gl_PointCoord-0.5; float r=length(q)*2.; if(r>1.) discard; vec2 u=vec2(q.x*vR.x-q.y*vR.y,q.x*vR.y+q.y*vR.x); float n=vn(u*4.5+vS)*0.65+vn(u*10.+vS*1.7)*0.35;
    float al=vA*smoothstep(1.,0.42,r+(n-0.5)*1.1); if(al<0.01) discard; // black, and the fires catch the top of each billow: without that it is a hole and not smoke
    vec3 c=mix(vec3(0.012,0.010,0.014),mix(vec3(0.15,0.078,0.045),vec3(0.46,0.27,0.10),vL),smoothstep(0.1,-0.5,q.y)*n*n*1.3); gl_FragColor=vec4(mix(c,fogC,min(vFog,0.4)),al*0.94); }`;

// The stair is really built, ten steps down to three metres under the street, and the town's flat ground lies over it like a lid:
// from above it is a walled patch of dirt. The lid is cut here (clip planes on this level's own ground and road, put back after).
const box = new THREE.Box3(), ray = new THREE.Raycaster();
function unlid(R, a, dn, len) {
  const W = R.world, g = W.group; if (!g) return null; const e = dn.clone().setY(0).normalize(), p = new THREE.Vector3(-e.z, 0, e.x), pl = (n, x, z) => new THREE.Plane(n.clone(), -(n.x * x + n.z * z)), w = 1.68, was = [];
  const planes = [pl(p, a.x + p.x * w, a.z + p.z * w), pl(p.clone().negate(), a.x - p.x * w, a.z - p.z * w), pl(e, a.x + e.x * len, a.z + e.z * len), pl(e.clone().negate(), a.x, a.z)]; // each faces out of the well: with clipIntersection only what is behind all four goes
  g.updateMatrixWorld(true); const flat = []; g.traverse((m) => { if (!m.isMesh || m.isInstancedMesh || m.isSkinnedMesh || !m.geometry || Array.isArray(m.material)) return; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); box.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld); if (box.min.x < a.x && box.max.x > a.x && box.min.z < a.z + e.z * 4 + 0.5 && box.max.z > a.z + e.z * 4 - 0.5) flat.push(m); });
  for (const m of flat) { let hit = false; for (const k of [4.2, 5.6, 7]) for (const s of [-1.1, 0, 1.1]) { if (hit) break; ray.set(new THREE.Vector3(a.x + e.x * k + p.x * s, a.y + 0.6, a.z + e.z * k + p.z * s), new THREE.Vector3(0, -1, 0)); ray.near = 0; ray.far = 1; const o = []; m.raycast(ray, o); hit = o.length > 0; } if (!hit) continue; // (the steps themselves are deeper than this ray goes by here)
    const c = m.material.clone(); c.onBeforeCompile = m.material.onBeforeCompile; c.customProgramCacheKey = m.material.customProgramCacheKey; c.userData = m.material.userData; c.clippingPlanes = planes; c.clipIntersection = true; was.push([m, m.material, c]); m.material = c; }
  if (was.length) R.gfx.renderer.localClippingEnabled = true; return () => { for (const [m, o, c] of was) { if (m.material === c) m.material = o; c.dispose(); } };
}
let seq = 0;
LEAF.c10_smoke = { keep: true, host: false, fn(D, p) {
  const R = D.raid, L = D.c10smoke || (D.c10smoke = {}), was = L[p.id]; if (was) { R.gfx.scene.remove(was); const i = R.dynamic.indexOf(was); if (i >= 0) R.dynamic.splice(i, 1); delete L[p.id]; } if (p.off) return;
  const V = () => new THREE.Vector3(), a = V(), b = V(), c = V(); if (!D.pt(p.at, a) || !D.pt(p.down, c)) return; if (!D.pt(p.from !== undefined ? p.from : p.at, b)) b.copy(a); for (const v of [a, b, c]) v.y = R.world.gY ? R.world.gY(v.x, v.z) : 0; /* (a mark stands a metre up) */
  const pour = p.kind !== 'rise', lid = pour ? unlid(R, a, c.clone().sub(a), 8.5) : null, n = Math.round((pour ? 620 : 210) * (R.gfx.quality === 0 ? 0.55 : 1)), sd = new Float32Array(n * 4); let h = 7 + seq++; for (let i = 0; i < n * 4; i++) { h = (h * 16807) % 2147483647; sd[i] = h / 2147483647; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('seed', new THREE.BufferAttribute(sd, 4));
  const f = R.fx.smoke.mat.uniforms, m = new THREE.ShaderMaterial({ vertexShader: pour ? POUR : RISE, fragmentShader: FRAG, transparent: true, depthWrite: false, uniforms: { time: { value: 0 }, scale: f.scale, fogC: f.fogC, fogD: f.fogD, amt: { value: p.k === undefined ? 0.7 : p.k }, grow: { value: p.grow || 1 }, A: { value: a }, B: { value: b }, C: { value: c }, M: { value: b.clone() }, mach: { value: 0 } } });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 5; o.name = 'c10-smoke'; const u = m.uniforms;
  o.onBeforeRender = () => { u.time.value = R.time; const T = p.by && D.tripod(p.by); if (!T || !T.pos) { u.mach.value = 0; return; } let x = a.x - b.x, z = a.z - b.z; const l = Math.hypot(x, z) || 1; x /= l; z /= l; u.M.value.set(T.pos.x + x * 1.6, T.pos.y - 0.5, T.pos.z + z * 1.6); u.mach.value = T.pos.y > 4 && Math.hypot(T.pos.x - b.x, T.pos.z - b.z) < 6 ? 1 : 0; }; // (it stops pouring when it walks off to a noise; what has been poured goes on running down)
  o.addEventListener('removed', () => { g.dispose(); m.dispose(); if (lid) lid(); }); R.gfx.scene.add(o); R.dynamic.push(o); L[p.id] = o; // (raid.dynamic: taken away with the raid)
} };
export const smoke = (id, o) => ({ a: 'c10_smoke', id, ...o });
// The smoke that takes people: is this place in it (`m`: metres more), and is the straight way between two places clear of it?
export const smoky = (R, x, z, m = 0) => { for (const c of R.x.clouds) if (c.pall && (!c.up || c.crowd) && c.t > 1 && Math.hypot(c.x - x, c.z - z) < (c.up ? c.r : Math.max(c.r, 9.5)) + m) return c; return null; }; /* (the full Pall is still opening out: the size it will be) */
export const clearWay = (R, a, b) => { for (const c of R.x.clouds) { if (!c.pall || (c.up && !c.crowd) || c.t < 1) continue; const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.z - a.z) * dz) / l2)); if (Math.hypot(a.x + dx * u - c.x, a.z + dz * u - c.z) < c.r + 1.5) return false; } return true; };
// { a: 'c10_skirt', id }: the column walks where its leader walked, and the leader has just been in the smoke and out again. That
// piece of the trail is moved to the edge of the cloud, on every device: they come round what the runner blundered into.
LEAF.c10_skirt = { host: false, fn(D, p, inst) { const C = D.crowds[p.id], R = D.raid; if (!C || inst) return; const T = C.trail; for (let i = 0; i < C.tn; i++) { const c = smoky(R, T[i * 2], T[i * 2 + 1], 1.4); if (!c) continue; const dx = T[i * 2] - c.x, dz = T[i * 2 + 1] - c.z, l = Math.hypot(dx, dz) || 1, r = (c.up ? c.r : Math.max(c.r, 10.5)) + 1.2; T[i * 2] = c.x + dx / l * r; T[i * 2 + 1] = c.z + dz / l * r; } } };
