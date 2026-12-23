// The people of a crowd as they are drawn: one jointed low-poly figure in three levels of detail, posed wholly in the vertex
// shader. crowd.js says where each person is and what they are doing; this file turns that into knees, elbows and hats.
//   * One geometry holds every garment (coat tails, a skirt, long hair or a headscarf, a hat, a bag): what a person does not
//     wear is folded to a point, so the whole crowd is one mesh per level: near (under 15 m, 40 people at most), middle, far.
//   * The body is posed from the hip outwards by a handful of angles, and then set down so that whatever is lowest (a sole, a
//     knee, a chest) touches the ground. That is why feet stay on it in a walk, a kneel and a fall alike.
//   * Which level a person is drawn at is settled as the frame is drawn, with the camera that draws it: a cut to a new
//     camera never shows one frame of the wrong figures.
// Nothing here feeds back into the crowd: it reads places and numbers and never writes them.
import * as THREE from 'three';
import { mulberry32 } from '../world.js';

export const NEAR = 15, NEAR_MAX = 40, FAR = 42; // metres (at a 60 degree lens), people, metres
// chains (which joints move a vertex) and regions (what it is made of)
const BODY = 0, HEAD = 1, ARML = 2, ARMR = 3, LEGL = 4, LEGR = 5, TAIL = 6;
const /* the coat is 0 */ LEG = 1, SKIN = 2, HAIR = 3, SHOE = 4, SHIRT = 5, SKIRT = 6, HAT = 7, LONG = 8, BAG = 9, LINE = 10;

// ---------------------------------------------------------------- geometry
class Build {
  constructor() { this.p = []; this.n = []; this.b = []; this.ix = []; }
  // a tube through rings, each { y, x, z, rx, rz, w (second joint), w3 (third), r (region), s (shade 0..1), t (tilt: the front this much higher), f (front vertex region), fs, es (shade at the eyes) }
  loft(ch, seg, rings, o = {}) {
    const base = this.p.length / 3, P = this.p, B = this.b, nr = rings.length, g0 = this.ix.length;
    for (const R of rings) for (let j = 0; j < seg; j++) {
      const a = Math.PI / 2 + 6.28318 * (j + (o.off || 0)) / seg, c = Math.cos(a), s = Math.sin(a); P.push((R.x || 0) + c * R.rx, R.y + (R.t || 0) * s, (R.z || 0) + s * R.rz * (s < 0 && R.bk ? R.bk : 1));
      const front = j === 0 && !o.off, eye = seg >= 8 && (j === 1 || j === seg - 1); B.push(ch, R.w || 0, R.w3 || 0, (front && R.f !== undefined ? R.f : R.r || 0) + 0.95 * Math.min(1, front && R.fs !== undefined ? R.fs : eye && R.es !== undefined ? R.es : R.s === undefined ? 1 : R.s));
    }
    for (let i = 0; i < nr - 1; i++) for (let j = 0; j < seg; j++) { const a = base + i * seg + j, b = base + i * seg + (j + 1) % seg, c = a + seg, d = b + seg; if (rings[0].y < rings[nr - 1].y) this.ix.push(a, c, b, b, c, d); else this.ix.push(a, b, c, b, d, c); }
    const cap = (k, up) => { for (let j = 1; j < seg - 1; j++) { const a = base + k * seg; if (up) this.ix.push(a, a + j + 1, a + j); else this.ix.push(a, a + j, a + j + 1); } };
    const rise = rings[0].y < rings[nr - 1].y; if (o.c0) cap(0, !rise); if (o.c1) cap(nr - 1, rise); this._norm(base, g0); return this;
  }
  // a box with hard edges, narrowed at the far end by `tp`: c centre, h half sizes
  box(ch, c, h, o = {}) {
    const g0 = this.ix.length, base = this.p.length / 3, F = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]];
    for (const [ax, sg] of F) { if (o.skip && o.skip.includes(ax * 2 + (sg > 0 ? 0 : 1))) continue; const u = (ax + 1) % 3, v = (ax + 2) % 3, b = this.p.length / 3;
      for (const [du, dv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = [0, 0, 0]; q[ax] = sg; q[u] = du; q[v] = dv; const k = q[2] > 0 && o.tp ? o.tp : [1, 1]; this.p.push(c[0] + q[0] * h[0] * k[0], c[1] + (q[1] > 0 ? q[1] * h[1] * (2 * k[1] - 1) : -h[1]), c[2] + q[2] * h[2]); this.b.push(ch, o.w || 0, o.w3 || 0, (o.r || 0) + 0.95 * (o.s === undefined ? 1 : o.s)); }
      if (sg > 0) this.ix.push(b, b + 1, b + 2, b, b + 2, b + 3); else this.ix.push(b, b + 2, b + 1, b, b + 3, b + 2); }
    this._norm(base, g0); return this;
  }
  tri(ch, r, s, w, a, b, c) { const g0 = this.ix.length, base = this.p.length / 3; this.p.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) this.b.push(ch, w, 0, r + 0.95 * s); this.ix.push(base, base + 1, base + 2); this._norm(base, g0); return this; }
  patch(ch, r, s, x, y, z, hx, hy, dz = 0) { const a = [x - hx, y - hy, z - Math.abs(x - hx) * dz], b = [x + hx, y - hy, z - Math.abs(x + hx) * dz], c = [x + hx, y + hy, b[2]], d = [x - hx, y + hy, a[2]]; return this.tri(ch, r, s, 0, a, b, c).tri(ch, r, s, 0, a, c, d); } // a little flat piece facing forward: an eye, a mouth (dz: how fast the face falls away to the side)
  _norm(base, g0) { const n = this.p.length / 3, P = this.p, N = this.n, I = this.ix; for (let i = N.length; i < n * 3; i++) N.push(0);
    for (let i = g0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const k of [a, b, c]) { N[k] += x; N[k + 1] += y; N[k + 2] += z; } }
    for (let i = base * 3; i < n * 3; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } }
  done() { return { p: new Float32Array(this.p), n: new Float32Array(this.n), b: new Float32Array(this.b), ix: new Uint16Array(this.ix), tris: this.ix.length / 3 }; }
}
// rest pose: standing square, arms at the sides, 1.74 m to the crown; hip 0.92, knee 0.50, ankle 0.09, shoulder 1.41, elbow 1.13
function build(l) {
  const B = new Build(), pick = (rs) => rs.filter((r) => (r.l === undefined ? 2 : r.l) >= l);
  if (l === 2) { // forty triangles: legs, a coat, tails, a head
    B.loft(BODY, 4, [{ y: 0.84, rx: 0.2, rz: 0.15, s: 0.7 }, { y: 1.47, rx: 0.27, rz: 0.15, w: 1 }], { c1: 1, off: 0.5 });
    B.loft(TAIL, 4, [{ y: 0.98, rx: 0.21, rz: 0.17, r: SKIRT, s: 0.85 }, { y: 0.42, rx: 0.3, rz: 0.25, r: SKIRT, s: 0.6 }], { off: 0.5 });
    for (const s of [1, -1]) B.loft(s > 0 ? LEGL : LEGR, 3, [{ y: 0.9, x: 0.09 * s, rx: 0.1, rz: 0.1, r: LEG, s: 0.8 }, { y: 0.0, x: 0.09 * s, z: 0.03, rx: 0.07, rz: 0.09, r: LEG, s: 0.45, w: 1 }]);
    B.loft(HEAD, 4, [{ y: 1.46, rx: 0.062, rz: 0.07, r: SKIN, s: 0.7 }, { y: 1.735, rx: 0.098, rz: 0.115, r: HAIR, w: 1 }], { c1: 1, off: 0.5 }); return B.done();
  }
  const n = l === 0, T = n ? 10 : 6, S = n ? 6 : 4, H = n ? 8 : 5;
  // the trunk: a coat or a jersey, open at the neck
  B.loft(BODY, T, pick([{ y: 0.83, rx: 0.12, rz: 0.1, s: 0.45, l: 0 }, { y: 0.92, rx: 0.165, rz: 0.12, s: 0.75 }, { y: 1.09, rx: 0.147, rz: 0.108, w: 0.35, s: 0.8, f: LINE, fs: 0.7 }, { y: 1.26, rx: 0.176, rz: 0.13, z: 0.008, w: 0.8, f: LINE, fs: 0.8, l: 0 }, { y: 1.37, rx: 0.192, rz: 0.122, w: 1 }, { y: 1.437, rx: 0.17, rz: 0.088, z: -0.008, w: 1, l: 0 }, { y: 1.487, rx: 0.07, rz: 0.066, z: -0.012, w: 1, s: 0.72 }]));
  B.tri(BODY, SHIRT, 0.9, 1, [-0.048, 1.478, 0.06], [0, 1.3, 0.134], [0.048, 1.478, 0.06]); // the V of a shirt, a blouse or a muffler where the coat is open
  if (n) B.loft(BODY, 8, [{ y: 1.435, rx: 0.1, rz: 0.084, z: -0.014, w: 1, s: 0.65, r: LINE, t: -0.02 }, { y: 1.49, rx: 0.068, rz: 0.072, z: -0.014, w: 1, r: LINE, s: 1, t: -0.03 }]); // the collar, standing a little off the neck
  // coat tails or a skirt (its length is the person's own): it goes with the thighs
  B.loft(TAIL, n ? 10 : 6, pick([{ y: 1.05, rx: 0.15, rz: 0.114, r: SKIRT, s: 0.85 }, { y: 0.88, rx: 0.185, rz: 0.145, r: SKIRT, s: 0.95, f: SKIRT, fs: 0.6, l: 0 }, { y: 0.64, rx: 0.212, rz: 0.178, r: SKIRT, s: 0.85, f: SKIRT, fs: 0.55, l: 0 }, { y: 0.42, rx: 0.235, rz: 0.205, r: SKIRT, s: 0.7, f: SKIRT, fs: 0.45 }]));
  for (const s of [1, -1]) {
    const x = 0.2 * s, h = 0.092 * s, A = s > 0 ? ARML : ARMR, L = s > 0 ? LEGL : LEGR;
    if (n) B.loft(A, S, [{ y: 1.45, x: x * 0.72, rx: 0.03, rz: 0.045 }, { y: 1.405, x: x * 0.95, rx: 0.053, rz: 0.06, s: 0.95 }, { y: 1.27, x, rx: 0.049, rz: 0.056, s: 0.9 }, { y: 1.13, x: x * 1.02, rx: 0.044, rz: 0.05, w: 0.5, s: 0.85 }, { y: 0.885, x: x * 1.02, rx: 0.038, rz: 0.043, w: 1, s: 0.7 }], { c1: 1 });
    else B.loft(A, 3, [{ y: 1.45, x: x * 0.85, rx: 0.045, rz: 0.055 }, { y: 1.13, x: x * 1.02, rx: 0.056, rz: 0.06, w: 0.5, s: 0.85 }, { y: 0.885, x: x * 1.02, rx: 0.046, rz: 0.05, w: 1, s: 0.75 }, { y: 0.875, x: x * 1.02, rx: 0.03, rz: 0.042, w: 1, r: SKIN, s: 0.9 }, { y: 0.755, x, z: 0.01, rx: 0.02, rz: 0.035, w: 1, r: SKIN, s: 0.9 }]);
    // the hand: a mitten with a thumb
    if (n) { B.loft(A, 5, [{ y: 0.9, x: x * 1.02, rx: 0.024, rz: 0.028, w: 1, r: SKIN, s: 0.7 }, { y: 0.83, x: x * 1.02, z: 0.006, rx: 0.019, rz: 0.04, w: 1, r: SKIN }, { y: 0.745, x: x * 0.99, z: 0.012, rx: 0.014, rz: 0.028, w: 1, r: SKIN, s: 0.85 }], { c1: 1 }); B.tri(A, SKIN, 0.9, 1, [x * 1.02, 0.87, 0.03], [x, 0.795, 0.072], [x, 0.82, 0.03]); B.tri(A, SKIN, 0.8, 1, [x * 1.02, 0.87, 0.03], [x, 0.82, 0.03], [x, 0.795, 0.072]); }
    B.loft(L, S, pick([{ y: 0.93, x: h, rx: 0.078, rz: 0.098, r: LEG, s: 0.6 }, { y: 0.74, x: h, rx: 0.077, rz: 0.086, r: LEG, s: 0.85, l: 0 }, { y: 0.5, x: h, z: 0.005, rx: 0.058, rz: 0.065, w: 0.5, r: LEG, s: 0.9 }, { y: 0.085, x: h, z: -0.004, rx: 0.049, rz: 0.058, w: 1, r: LEG, s: 0.7 }]));
    B.box(L, [h * 1.05, 0.047, 0.045], [0.044, 0.047, 0.125], { w: 1, w3: 1, r: SHOE, tp: [0.86, 0.55], skip: n ? [3] : [2, 3, 5] });
  }
  // neck, face, hair
  B.loft(HEAD, H, n ? [{ y: 1.44, z: -0.012, rx: 0.054, rz: 0.054, r: SKIN, s: 0.55 }, { y: 1.532, z: 0.018, rx: 0.044, rz: 0.062, r: SKIN, s: 0.75 }, { y: 1.572, z: 0.014, rx: 0.064, rz: 0.078, r: SKIN, s: 0.95 }, { y: 1.63, z: 0.006, rx: 0.072, rz: 0.087, r: SKIN, s: 1, es: 0.62 }, { y: 1.675, z: 0.004, rx: 0.074, rz: 0.091, r: SKIN, s: 1 }] : [{ y: 1.44, z: -0.012, rx: 0.056, rz: 0.056, r: SKIN, s: 0.6 }, { y: 1.56, z: 0.014, rx: 0.062, rz: 0.076, r: SKIN, s: 0.9 }, { y: 1.68, z: 0.004, rx: 0.078, rz: 0.094, r: SKIN, s: 1 }]);
  if (n) { B.tri(HEAD, SKIN, 1, 0, [-0.013, 1.59, 0.09], [0, 1.592, 0.114], [0, 1.642, 0.093]); B.tri(HEAD, SKIN, 0.9, 0, [0, 1.592, 0.114], [0.013, 1.59, 0.09], [0, 1.642, 0.093]); B.tri(HEAD, SKIN, 0.5, 0, [0.013, 1.59, 0.09], [0, 1.592, 0.114], [-0.013, 1.59, 0.09]); B.patch(HEAD, SKIN, 0.3, 0, 1.566, 0.0945, 0.02, 0.0045, 0.35);
    for (const s of [1, -1]) { B.box(HEAD, [0.074 * s, 1.615, 0], [0.008, 0.026, 0.015], { r: SKIN, s: 0.8, skip: s > 0 ? [1, 4] : [0, 4] }); B.patch(HEAD, SHOE, 0.9, 0.029 * s, 1.627, 0.1, 0.0095, 0.0055, 0.42); B.patch(HEAD, SKIN, 0.22, 0.03 * s, 1.65, 0.1015, 0.016, 0.0028, 0.42); } } // nose, mouth, ears, eyes, brows
  B.loft(HEAD, H, pick([{ y: 1.612, t: 0.072, z: -0.006, rx: 0.08, rz: 0.099, r: HAIR, s: 0.75 }, { y: 1.7, t: 0.012, z: -0.006, rx: 0.081, rz: 0.1, r: HAIR, l: 0 }, { y: 1.742, z: -0.008, rx: 0.052, rz: 0.066, r: HAIR }]), { c1: 1 });
  // long hair, or a headscarf tied under the chin: the same shell in another colour
  B.loft(HEAD, H, pick([{ y: 1.495, t: 0.02, z: -0.022, rx: 0.068, rz: 0.078, r: LONG, s: 0.65 }, { y: 1.585, t: 0.075, z: -0.012, rx: 0.088, rz: 0.1, r: LONG, s: 0.85, l: 0 }, { y: 1.68, t: 0.03, z: -0.008, rx: 0.089, rz: 0.108, r: LONG, s: 0.95 }, { y: 1.752, z: -0.012, rx: 0.052, rz: 0.068, r: LONG }]), { c1: 1 });
  // a hat: brim and crown (made a cap, a trilby or a bowler by its proportions in the shader)
  B.loft(HEAD, H, pick([{ y: 1.688, z: 0.004, rx: 0.076, rz: 0.094, r: HAT, s: 0.4, l: 0 }, { y: 1.69, z: 0.006, rx: 0.128, rz: 0.15, r: HAT, s: 0.8, w: 1 }, { y: 1.702, z: 0.002, rx: 0.09, rz: 0.108, r: HAT, s: 0.5 }, { y: 1.79, z: -0.004, rx: 0.076, rz: 0.096, r: HAT, w3: 1 }]), { c1: 1 });
  // what they carry, hanging from the left hand
  B.box(ARML, [0.215, 0.6, 0.01], [0.06, 0.15, 0.2], { w: 1, r: BAG, s: 0.9, skip: n ? null : [3] }); if (n) B.box(ARML, [0.212, 0.775, 0.01], [0.01, 0.028, 0.05], { w: 1, r: BAG, s: 0.6 });
  return B.done();
}
let SRC = null; const src = () => SRC || (SRC = [build(0), build(1), build(2)]); // (plain arrays, kept: a crowd makes its buffers from them and frees those when it goes)
export const figureTris = () => src().map((s) => s.tris);

// ---------------------------------------------------------------- the shader
// aB: chain, second joint, third joint, region + shade.  aP: stride phase, speed, kneel, cower.  aQ: fall, lift, seconds burning, seed.
// aL: tail length, hat (0 none 1 cap 2 trilby 3 bowler), long hair 1 / headscarf 2, bag (1 case 2 handbag).  aD: head size, breadth, stoop, woman.  aT: legs, hair, accent, skin.
const POSE = /* glsl */`
attribute vec4 aB, aP, aQ, aL, aD, aT; uniform highp float uT;
vec2 fwd(vec2 v, float a){ float c=cos(a), s=sin(a); return vec2(v.x*c+v.y*s, v.y*c-v.x*s); } // (y, z) swung forward and up about a joint
float hs(float n){ return fract(sin(aQ.w*91.7+n*37.31)*4375.85); }
void figure(inout vec3 p, inout vec3 nn){
  float ph=aP.x, v=aP.y, kn=aP.z, cw=aP.w, fl=aQ.x, lf=aQ.y, bu=aQ.z, sd=aQ.w, ch=aB.x, rg=floor(aB.w), ti=uT*0.5+sd*7.;
  float go=smoothstep(0.08,0.9,v)*(1.-lf), ru=smoothstep(2.3,4.2,v), idle=(1.-go)*(1.-kn)*(1.-cw)*(1.-fl)*(1.-lf), old=aD.z;
  // ---- what is not worn is folded away inside the body
  bool L=ch==2.||ch==4.; float sg=L?1.:-1., y0=p.y;
  if(rg==6.){ if(aL.x<0.05) p=vec3(0.,1.05,0.); else { float r0=0.17+0.11*max(0.,0.9-p.y); p.y=1.05-(1.05-p.y)*aL.x; p.xz*=(0.17+(0.055+0.055*aD.w)*max(0.,0.9-p.y))/r0; } } // (the hem is as wide as its height asks: a jacket hangs straight, a skirt spreads)
  else if(rg==3.&&aL.z>1.5&&aB.y<0.5) p=vec3(0.,1.66,0.);
  else if(rg==8.){ if(aL.z<0.5) p=vec3(0.,1.66,0.); else if(aL.z<1.5){ if(p.y<1.55) p.z-=0.012; } else { p.xz*=1.04; if(p.y<1.53&&p.z>-0.02) p+=vec3(0.,0.022,0.04); } } // (a scarf comes forward and is knotted under the chin)
  else if(rg==7.){ if(aL.y<0.5) p=vec3(0.,1.66,0.); else if(aL.y<1.5){ if(aB.z>0.5){ p.y-=0.03; p.xz*=1.16; p.z+=0.012; } if(aB.y>0.5) p=vec3(p.x*0.68,p.y+(p.z>0.05?-0.012:0.),p.z>0.05?p.z*0.98:p.z*0.7); } else if(aL.y>2.5){ if(aB.y>0.5) p.xz*=0.88; if(aB.z>0.5) p.xz*=0.95; } }
  else if(rg==9.){ if(aL.w<0.5) p=vec3(0.21,0.88,0.); else if(aL.w>1.5) p=vec3(0.215,0.79,0.01)+(p-vec3(0.215,0.79,0.01))*vec3(0.8,0.62,0.56); }
  vec3 held=p; float down=max(max(kn,cw),max(fl,lf));
  if(ch<1.5||ch>5.5) p.xz*=ch==1.?1.:aD.y; else if(ch<3.5) p.x*=mix(1.,aD.y,0.9);
  if(ch==1.) p=vec3(0.,1.5,0.)+(p-vec3(0.,1.5,0.))*aD.x;
  if(aD.w>0.5&&ch==0.) p.x*=p.y>1.2?0.93:(p.y<1.0?1.05:0.93);
  // ---- the legs: a stride, a stand with the weight on one of them, a kneel, a crouch, a heap
  float amp=(0.18+0.15*min(v,5.4))*mix(1.,0.76,ru)*go, st=sin(ti), one=step(0.62,hs(1.))*step(hs(1.),0.78), sit=step(0.4,hs(1.));
  vec2 th, kb; // (left, right): thigh forward, knee bent
  { vec2 q=vec2(ph,ph+3.14159); th=amp*cos(q)+vec2(0.16*ru+0.04*go); kb=vec2(0.1*go+0.26*ru)+go*mix(0.95,1.7,ru)*pow(max(vec2(0.),-sin(q+0.42)),vec2(1.3)); }
  { vec2 rl=max(vec2(0.),vec2(st,-st))*idle; th+=vec2(0.17,0.17)*rl; kb+=vec2(0.32)*rl; } kb+=old*0.32*(1.-kn); th+=old*0.14*(1.-kn);
  { vec2 a=mix(vec2(mix(0.06,0.98,sit)),vec2(1.52,-0.02),one), k=mix(vec2(1.57)+a,vec2(1.5,1.55),one); th=mix(th,a,kn); kb=mix(kb,k,kn); }
  float pr=step(0.45,hs(2.)); { vec2 a=mix(vec2(1.95,1.8),vec2(1.2,1.28),pr), k=mix(vec2(2.4,2.3),vec2(2.74,2.8),pr); th=mix(th,a,cw); kb=mix(kb,k,cw); }
  float bk=hs(3.)<0.36?-1.:1., fs=fl*fl*(3.-2.*fl), buck=sin(3.1416*min(1.,fl*1.08));
  th=mix(th,vec2(0.1+0.5*hs(4.),0.05+0.3*hs(5.)),fs)+0.55*buck; kb=mix(kb,vec2(0.2+0.9*hs(4.),0.15+0.6*hs(5.)),fs)+1.25*buck;
  th=mix(th,vec2(0.3+0.28*sin(ti*3.2),0.02+0.3*sin(ti*2.7+1.)),lf); kb=mix(kb,vec2(0.65+0.35*sin(ti*2.9+2.),0.45+0.35*sin(ti*3.4)),lf);
  // ---- the back, the head, the whole body going over
  float pit=fs*1.5*bk, lean=0.04*go+0.2*ru+old*0.34*(1.-fs)+kn*(0.1+0.18*hs(6.))+cw*mix(0.85,1.12,pr)-0.22*lf*(1.-old)+0.5*buck*(1.-fs), tw=0.13*amp*3.*cos(ph)*(1.-0.4*ru);
  float nod=-0.12*ru-old*0.22+kn*(0.1+0.4*hs(7.))+cw*0.45+idle*(0.05+0.07*sin(ti*0.9+2.)-0.1*hs(8.))+lf*-0.35, turn=(idle+kn*0.4)*0.55*sin(ti*0.37+sd*5.)*smoothstep(0.2,0.7,abs(sin(ti*0.21+sd)));
  // ---- the hips go where the lowest part of them rests on the ground
  float hip; { vec2 g=th-kb; vec2 ky=-0.42*cos(th), kz=0.42*sin(th), ay=ky-0.41*cos(g), az=kz+0.41*sin(g); float cp=cos(pit), sp=sin(pit); vec2 k2=ky*cp-kz*sp-0.055, a2=ay*cp-az*sp-0.09; float up=0.46*cos(lean), uz=0.46*sin(lean), hu=0.72*cos(lean+nod*0.4), hz=0.72*sin(lean+nod*0.4);
    float lo=min(min(min(k2.x,k2.y),min(a2.x,a2.y)),min(-0.12,min(up*cp-uz*sp-0.13,hu*cp-hz*sp-0.1))); hip=mix(-lo,0.92,lf)+ru*0.085*go*pow(abs(cos(ph)),1.5); }
  vec3 q=p-vec3(0.,0.92,0.); vec3 m=nn;
  if(ch>3.5&&ch<5.5){ // a leg: ankle, knee, hip
    float a=L?th.x:th.y, k=L?kb.x:kb.y, g=a-k, flat_=mix(0.35,0.12,ru)*go+0.06*idle+max(kn*(L?1.-one:1.),cw*pr)*0.86+fs*0.75+lf*0.5;
    if(aB.z>0.5){ vec3 r=q-vec3(0.,-0.83,0.); r.yz=fwd(r.yz,-g*(1.-flat_)); m.yz=fwd(m.yz,-g*(1.-flat_)); q=r+vec3(0.,-0.83,0.); }
    vec3 r=q-vec3(0.,-0.42,0.); r.yz=fwd(r.yz,-k*aB.y); m.yz=fwd(m.yz,-k*aB.y); q=r+vec3(0.,-0.42,0.); q.yz=fwd(q.yz,a); m.yz=fwd(m.yz,a);
    float sp=0.05*idle+0.16*fs+0.1*cw+0.04*kn; q.x+=sg*sp*clamp(-q.y,0.,1.); }
  else if(ch==6.){ // tails: the front goes with the leading thigh, the back with the trailing one
    float d=clamp((0.92-p.y)*2.2,0.,1.), f=smoothstep(-0.7,0.7,p.z*7.), a=mix(min(th.x,th.y),max(th.x,th.y),f)*mix(0.7,1.,f)*d; a+=(0.05+0.1*ru)*sin(ph*2.+p.x*9.)*go*d*(1.-f); q.yz=fwd(q.yz,a); m.yz=fwd(m.yz,a); q.xz*=1.+0.2*d*max(kn,cw); q.yz=fwd(q.yz,-lean*0.35*(1.-d)); }
  else {
    if(ch==1.){ vec3 r=q-vec3(0.,0.6,-0.01); float cy=cos(turn), sy=sin(turn); r.xz=vec2(r.x*cy+r.z*sy,r.z*cy-r.x*sy); m.xz=vec2(m.x*cy+m.z*sy,m.z*cy-m.x*sy); r.yz=fwd(r.yz,-nod); m.yz=fwd(m.yz,-nod); r.z+=old*0.05; q=r+vec3(0.,0.6,-0.01); }
    else if(ch>1.5){ // an arm: what it is doing, then elbow, shoulder
      float S=floor(hs(9.)*7.), bag=L?step(0.5,aL.w):0., sh=0.03*sin(ti+sg), el=0.22, ab=0.09, iw=0.1; // hanging
      if(bag<0.5){ if(S==2.){ sh=0.42; el=L?1.72:1.62; iw=1.2; ab=0.1; } else if(S==3.){ sh=L?0.4:0.85; el=L?1.6:2.2; iw=L?1.2:0.55; } else if(S==4.){ sh=-0.12; el=0.55; iw=0.3; ab=0.24; } else if(S==5.){ sh=0.5; el=1.95; iw=0.85; } }
      sh=mix(sh,(-amp*(0.75+0.35*ru)*cos(ph+(L?0.:3.14159))+0.05)*(1.-0.75*bag),go); el=mix(el,mix(0.28,1.55,ru)*(1.-0.7*bag)+0.2*go*sin(ph+(L?3.14159:0.)),go); ab=mix(ab,0.1+0.08*ru,go); iw=mix(iw,0.12+0.3*ru,go);
      sh+=old*0.3*(1.-fs); float cl=step(0.5,hs(10.));
      sh=mix(sh,mix(0.3,0.5,cl),kn); el=mix(el,mix(0.75,1.6,cl),kn); iw=mix(iw,mix(0.15,0.85,cl),kn); ab=mix(ab,0.12,kn);
      sh=mix(sh,1.95,cw); el=mix(el,2.5,cw); iw=mix(iw,0.5,cw); ab=mix(ab,0.12,cw);
      float ov=step(0.55,hs(L?11.:12.)); sh=mix(sh,mix(0.04*bk,2.9,ov),fs); el=mix(el,0.15,fs); ab=mix(ab,mix(0.35,-0.55,ov)+0.4*hs(L?13.:14.),fs); iw=mix(iw,0.5,fs); // (lying: each arm by the side or flung up past the head, flat on the ground either way)
      sh=mix(sh,L?2.55+0.25*sin(ti*3.):1.5+0.5*sin(ti*2.6+1.),lf); el=mix(el,0.4,lf); ab=mix(ab,0.45,lf);
      if(bu>0.){ float b=smoothstep(0.,0.18,bu)*(1.-fs*0.8); sh=mix(sh,2.+0.7*sin(uT*10.+sg*1.4+sd),b); el=mix(el,0.9+0.6*sin(uT*8.+sg+sd),b); ab=mix(ab,0.5,b); }
      vec3 jt=vec3(sg*0.19*aD.y,0.49,0.); vec3 r=q-jt; vec3 e=r-vec3(0.,-0.28,0.); float w=aB.y; e.yz=fwd(e.yz,el*w); m.yz=fwd(m.yz,el*w); float ia=-sg*iw*w, cy=cos(ia), sy=sin(ia); e.xz=vec2(e.x*cy+e.z*sy,e.z*cy-e.x*sy); m.xz=vec2(m.x*cy+m.z*sy,m.z*cy-m.x*sy);
      r=e+vec3(0.,-0.28,0.); r.yz=fwd(r.yz,sh); m.yz=fwd(m.yz,sh); float ca=cos(ab*sg), sa=sin(ab*sg); r.xy=vec2(r.x*ca-r.y*sa,r.x*sa+r.y*ca); m.xy=vec2(m.x*ca-m.y*sa,m.x*sa+m.y*ca); q=r+jt; }
    float w=ch==0.?aB.y:1., tY=tw*w, cy=cos(tY), sy=sin(tY); q.xz=vec2(q.x*cy+q.z*sy,q.z*cy-q.x*sy); m.xz=vec2(m.x*cy+m.z*sy,m.z*cy-m.x*sy); q.yz=fwd(q.yz,-lean*w); m.yz=fwd(m.yz,-lean*w);
    q.y+=0.006*w*sin(uT*1.6+sd*3.)*idle; }
  if(fs>0.){ q.yz=fwd(q.yz,-pit); m.yz=fwd(m.yz,-pit); }
  if(rg==9.&&aL.w>0.5&&down>0.2){ p=lf>0.?vec3(0.,0.9,0.):vec3(held.x+0.2,held.y-(aL.w>1.5?0.58:0.45),held.z+0.05); return; } // (whoever goes down puts the case down beside them)
  p=q+vec3(0.,hip,0.); p.x+=(0.03*st*idle+0.018*sin(ph)*go*(1.-ru))*clamp(p.y,0.,1.); p.z-=0.16*cw*(1.-pr); if(lf<0.01) p.y=max(p.y,0.012+0.02*fract(aB.w)); nn=m;
}
`;
const PAL = /* glsl */`
const vec3 LOWER[8]=vec3[8](vec3(.075,.075,.085),vec3(.11,.095,.08),vec3(.06,.07,.1),vec3(.15,.13,.1),vec3(.1,.11,.1),vec3(.17,.16,.15),vec3(.09,.06,.05),vec3(.2,.17,.12));
const vec3 HAIRS[6]=vec3[6](vec3(.035,.025,.02),vec3(.09,.05,.028),vec3(.17,.1,.05),vec3(.3,.29,.28),vec3(.02,.018,.018),vec3(.26,.12,.05));
const vec3 ACCENT[8]=vec3[8](vec3(.42,.4,.34),vec3(.19,.055,.05),vec3(.09,.13,.2),vec3(.36,.26,.1),vec3(.1,.16,.12),vec3(.34,.22,.2),vec3(.24,.28,.3),vec3(.5,.47,.42));
const vec3 WOOL[12]=vec3[12](vec3(.2,.17,.13),vec3(.09,.095,.11),vec3(.055,.07,.12),vec3(.3,.22,.13),vec3(.08,.11,.08),vec3(.16,.05,.045),vec3(.19,.19,.19),vec3(.13,.09,.065),vec3(.24,.23,.2),vec3(.11,.13,.16),vec3(.07,.065,.065),vec3(.23,.2,.11));
const vec3 SKINS[5]=vec3[5](vec3(.56,.38,.29),vec3(.5,.33,.24),vec3(.62,.44,.35),vec3(.3,.18,.12),vec3(.17,.1,.07));
`;
const TONE = /* glsl */`
{ float r_=floor(aB.w), s_=fract(aB.w)/0.95; vec3 coat=aT.x<0.?instanceColor.rgb*0.42:mix(instanceColor.rgb*0.3,WOOL[int(hs(22.)*11.99)]*(0.55+instanceColor.g*0.9),0.8), c_=coat, low=aT.x<0.?coat*0.62:LOWER[int(aT.x)];
  if(r_==1.) c_=aD.w>0.5&&aT.w<3.5?mix(low,SKINS[int(aT.w)]*0.55,0.55):low; else if(r_==2.) c_=SKINS[int(aT.w)]; else if(r_==3.) c_=HAIRS[int(aT.y)]; else if(r_==4.) c_=vec3(.035,.028,.024);
  if(r_==3.&&aB.y>0.5){ if(aL.z>1.5) r_=8.; else if(aL.y>0.5) r_=7.; } // (the far figure has one top to its head: hair, scarf or hat)
  if(r_==5.) c_=ACCENT[int(aT.z)]; else if(r_==6.) c_=aL.x>0.7&&hs(20.)<0.45?low*1.25:coat*0.95; else if(r_==7.) c_=mix(low,coat,0.35)*0.9+0.012; else if(r_==8.) c_=aL.z>1.5?ACCENT[1+int(mod(aT.z,6.))]*0.8:HAIRS[int(aT.y)]; else if(r_==9.) c_=hs(21.)<0.5?vec3(.14,.07,.035):vec3(.05,.045,.045); else if(r_==10.) c_=coat*0.62;
  float b_=smoothstep(0.05,0.9,aQ.z); vColor.rgb=mix(c_*(0.35+0.65*s_),vec3(.018,.015,.013),b_); vHot=aQ.z>0.?smoothstep(0.,0.15,aQ.z)*(1.-smoothstep(0.6,2.6,aQ.z)):0.; vFg=position*vec3(1.,1.,1.4)+aQ.w; }
`;
const T_ = { value: 0 }; let mat = null, dep = null, users = 0;
function mats() {
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({ roughness: 0.94, metalness: 0 }); mat.name = 'crowd';
    mat.onBeforeCompile = (sh) => { sh.uniforms.uT = T_; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHot; varying vec3 vFg;\n' + POSE + PAL).replace('#include <color_vertex>', '#include <color_vertex>\n' + TONE).replace('#include <beginnormal_vertex>', 'vec3 fgP=position, objectNormal=normal; figure(fgP,objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed=fgP;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHot; varying vec3 vFg;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif(vHot>0.){ float e_=0.5+0.5*sin(vFg.x*9.+1.6*sin(vFg.y*6.)+vFg.z*5.)*sin(vFg.y*7.+1.4*sin(vFg.z*8.)+vFg.x*4.), f_=0.5+0.5*sin(vFg.x*37.+vFg.y*23.)*sin(vFg.y*41.-vFg.z*29.); e_=smoothstep(1.05-vHot*0.62,1.35,e_*0.8+f_*0.3+vHot*0.12); totalEmissiveRadiance+=vec3(1.9,0.44,0.05)*e_+vec3(0.12,0.022,0.002)*vHot; }'); }; // (alight in patches that shrink to embers, not a figure made of light)
    mat.customProgramCacheKey = () => 'crowd-figure';
    dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); dep.onBeforeCompile = (sh) => { sh.uniforms.uT = T_; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + POSE).replace('#include <begin_vertex>', 'vec3 transformed=position, fgN=vec3(0.,1.,0.); figure(transformed,fgN);'); }; dep.customProgramCacheKey = () => 'crowd-figure-depth';
  }
  users++; return mat;
}
function freeMats() { if (--users <= 0) { if (mat) { mat.dispose(); dep.dispose(); } mat = dep = null; users = 0; } }

// ---------------------------------------------------------------- a crowd's meshes
const ALL = new Set(), _o = new THREE.Vector3(), _f = new THREE.Vector3(), BINS = 30, _bin = new Uint16Array(BINS);
const FIX = 12; // floats a person that are settled once (aL, aD, aT); aP and aQ are posed every frame
export class Figures {
  // host: the crowd (its `im` holds every person's matrix and coat colour by number; those are what is drawn from)
  constructor(C, n, p) {
    this.C = C; this.n = n; this.pose = new Float32Array(n * 8); this.look = new Float32Array(n * FIX); this.h = new Float32Array(n).fill(1); this.lod = new Uint8Array(n).fill(3); this.d = new Float32Array(n); this.near = 0; this.shadow = !!p.shadow; this.counts = [0, 0, 0]; this.colV = 0; this.force = -1;
    this._dress(p); const S = src(), m = mats(); this.L = S.map((s, l) => { const cap = l ? n : Math.min(n, NEAR_MAX + 8), g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(s.ix, 1)); g.setAttribute('position', new THREE.BufferAttribute(s.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(s.n, 3)); g.setAttribute('aB', new THREE.BufferAttribute(s.b, 4));
      const mk = (names, own) => { const ib = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * names.length * 4), names.length * 4); if (own) ib.setUsage(THREE.DynamicDrawUsage); names.forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(ib, 4, i * 4))); return ib; };
      const dyn = mk(['aP', 'aQ'], true), fix = mk(['aL', 'aD', 'aT'], false), im = new THREE.InstancedMesh(g, m, cap); im.setColorAt(0, new THREE.Color(1, 1, 1)); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; im.castShadow = this.shadow && l < 2; im.receiveShadow = l < 2; im.customDepthMaterial = dep; im.name = 'dir-crowd-lod' + l; im.count = 0; im.visible = false; im.matrixAutoUpdate = false; C.im.add(im); return { im, dyn, fix, cap, slot: new Int16Array(cap).fill(-1) }; });
    ALL.add(this);
  }
  // who they are: from the crowd's seed alone, so every device dresses the same people the same way (and off its own dice: the crowd's are for where they stand)
  _dress(p) {
    const r = mulberry32((((p.seed | 0) || 1) * 40503 + this.n * 7 + 5) | 0), K = this.look, tint = p.tint !== undefined, kids = p.kids !== false && !(Array.isArray(p.tint)) && !(+p.scale > 1.02);
    for (let i = 0; i < this.n; i++) {
      const o = i * FIX, a = r(), b = r(), c = r(), d = r(), e = r(), f = r(), g = r(), h = r(), kid = kids && a < 0.08, old = !kid && a > 0.89, fem = b < 0.5; let tail, hat = 0, long = 0, bag = 0, wid = 0.96 + c * 0.14, hair = Math.floor(e * 5.99) % 6; if (hair === 3 && !old) hair = 1;
      if (fem) { tail = c < 0.2 ? 0.3 : 0.85 + d * 0.28; long = d < 0.36 ? 2 : d < 0.8 ? 1 : 0; hat = long === 1 && f < 0.14 ? 3 : 0; bag = g < 0.38 ? 2 : g > 0.92 ? 1 : 0; wid *= 0.93; }
      else { tail = c < 0.42 ? 0.3 + d * 0.08 : c < 0.62 ? 0.14 : 0.85 + d * 0.2; hat = f < 0.3 ? 1 : f < 0.52 ? 2 : f < 0.57 ? 3 : 0; bag = g > 0.86 ? 1 : 0; }
      if (old) { hair = 3; if (c < 0.6) wid *= 1.08; } if (kid) { hat = !fem && f < 0.35 ? 1 : 0; if (long === 2) long = 1; bag = 0; wid *= 0.98; tail = fem ? 0.75 : 0.22; }
      if (tint) { bag = 0; }
      K[o] = tail; K[o + 1] = hat; K[o + 2] = long; K[o + 3] = bag; K[o + 4] = kid ? 1.36 : 1.07 + h * 0.06; K[o + 5] = wid; K[o + 6] = old ? 0.6 + d * 0.6 : 0; K[o + 7] = fem && tail > 0.5 ? 1 : 0; K[o + 8] = tint ? -1 : Math.floor(d * 7.99); K[o + 9] = hair; K[o + 10] = Math.floor(f * 97 % 8); K[o + 11] = h < 0.4 ? 0 : h < 0.62 ? 1 : h < 0.8 ? 2 : h < 0.92 ? 3 : 4; this.h[i] = kid ? 0.62 + c * 0.16 : fem ? 0.95 : old ? 0.96 : 1.02; }
  }
  // settle who is drawn, at which level, and copy them into the three meshes. Called as the frame is drawn (crowd.js hangs it on the holder's updateMatrixWorld)
  pack() {
    const C = this.C, R = C.raid, g = R.gfx, cam = g.camera, n = this.n, M = C.im.instanceMatrix.array, Cl = C.im.instanceColor.array, low = g.quality === 0, lens = Math.tan(cam.fov * Math.PI / 360) / 0.577 * (cam.zoom ? 1 / cam.zoom : 1), D = this.d, LD = this.lod; T_.value = R.time % 3600;
    _o.setFromMatrixPosition(cam.matrixWorld); if (!cam.parent) _o.copy(cam.position); _f.set(0, 0, -1).applyQuaternion(cam.quaternion); const tv = Math.tan(cam.fov * Math.PI / 360), half = Math.atan(tv * Math.hypot(1, cam.aspect || 1)) + 0.12, cc = Math.cos(Math.min(3.1, half)), rN = low ? NEAR * 0.7 : NEAR, rF = low ? FAR * 0.75 : FAR; _bin.fill(0);
    for (let i = 0; i < n; i++) { const o = i * 16; if (M[o + 5] === 0) { D[i] = -1; continue; } const x = M[o + 12] - _o.x, y = M[o + 13] + 0.9 - _o.y, z = M[o + 14] - _o.z, d = Math.sqrt(x * x + y * y + z * z); if (d > 3 && !(this.shadow && d < 45) && (x * _f.x + y * _f.y + z * _f.z + 1.6) < cc * d) { D[i] = -1; continue; } // (out of the picture: not drawn at all, unless its shadow may be in it)
      const e = D[i] = d * lens; if (e < rN) _bin[Math.min(BINS - 1, e / rN * BINS | 0)]++; }
    // the forty nearest of everybody in view, whichever crowd they are in: the near circle draws in when it is too full
    let others = 0; for (const F of ALL) if (F !== this) others += F.near; let room = Math.max(6, NEAR_MAX - others), rr = rN; { let s = 0; for (let b = 0; b < BINS; b++) { s += _bin[b]; if (s > room) { rr = rN * b / BINS; break; } } }
    const c = this.counts; c[0] = c[1] = c[2] = 0; const tint = C.im.instanceColor.version !== this.colV; this.colV = C.im.instanceColor.version; const P = this.pose, K = this.look, dirty = [tint, tint, tint];
    for (let i = 0; i < n; i++) { const e = D[i]; if (e < 0) { LD[i] = 3; continue; } const was = LD[i]; let l = e < (was === 0 ? rr * 1.05 : rr * 0.97) ? 0 : e < (was === 2 ? rF * 0.95 : was === 3 ? rF : rF * 1.05) ? 1 : 2; if (this.force >= 0) l = this.force; if (l === 0 && c[0] >= this.L[0].cap) l = 1; LD[i] = l;
      const Q = this.L[l], k = c[l]++, a = i * 16, b = k * 16, T = Q.im.instanceMatrix.array; for (let j = 0; j < 16; j++) T[b + j] = M[a + j]; const Y = Q.dyn.array, u = k * 8, w = i * 8; for (let j = 0; j < 8; j++) Y[u + j] = P[w + j];
      if (Q.slot[k] !== i || tint) { Q.slot[k] = i; dirty[l] = true; const X = Q.fix.array, x = k * FIX, y = i * FIX; for (let j = 0; j < FIX; j++) X[x + j] = K[y + j]; const I = Q.im.instanceColor.array; I[k * 3] = Cl[i * 3]; I[k * 3 + 1] = Cl[i * 3 + 1]; I[k * 3 + 2] = Cl[i * 3 + 2]; } }
    this.near = c[0]; for (let l = 0; l < 3; l++) { const Q = this.L[l], k = c[l]; Q.im.count = k; Q.im.visible = k > 0; if (!k) continue; const up = (at, m) => { at.clearUpdateRanges(); at.addUpdateRange(0, k * m); at.needsUpdate = true; }; up(Q.im.instanceMatrix, 16); up(Q.dyn, 8); if (dirty[l]) { up(Q.fix, FIX); up(Q.im.instanceColor, 3); } }
  }
  dispose() { ALL.delete(this); for (const Q of this.L) { this.C.im.remove(Q.im); Q.im.geometry.dispose(); Q.im.dispose(); } this.L.length = 0; freeMats(); }
}
