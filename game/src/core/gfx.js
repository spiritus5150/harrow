import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { Pack } from './pack.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';

// Beyond light and fog, each environment says what stands on its horizon (all of it far out of play: see Skyline below):
//   green  how often a green star falls (0..1; a cylinder coming down, somewhere)      cols  columns of smoke from burning towns
//   walk   machines walking the skyline                                                glow  how red the horizon burns
export const ENVS = {
  dusk: { hdr: 'belfast_sunset_puresky', top: 0x1c2733, hor: 0x8c7a6a, fog: 0x6d665f, dens: 0.0105, sun: [-0.55, 0.26, -0.4], sunCol: 0xffb98a, sunI: 2.6, hemi: 0.55, envI: 0.55, exp: 1.0, cloud: 0.75, stars: 0, tint: [1.04, 0.99, 0.93], sat: 0.86, ash: 1, rain: 0, green: 0.2, cols: 3, walk: 1, glow: 0.2 },
  night: { hdr: 'satara_night_no_lamps', top: 0x05080d, hor: 0x1c2a36, fog: 0x18232d, dens: 0.0125, sun: [0.35, 0.62, 0.3], sunCol: 0x9db8d8, sunI: 2.1, hemi: 0.95, envI: 2.2, exp: 1.5, cloud: 0.55, stars: 1, tint: [0.92, 0.99, 1.08], sat: 0.8, ash: 0.7, rain: 0, green: 1, cols: 2, walk: 1, glow: 0.3 },
  dawn: { hdr: 'kloofendal_overcast_puresky', top: 0x39454d, hor: 0xb7b9b0, fog: 0x9aa09c, dens: 0.0145, sun: [0.6, 0.2, 0.35], sunCol: 0xe8e2d0, sunI: 1.7, hemi: 0.75, envI: 0.5, exp: 0.95, cloud: 0.95, stars: 0, tint: [0.97, 1.02, 1.03], sat: 0.78, ash: 0.5, rain: 0.35, green: 0, cols: 2, walk: 1, glow: 0.05 },
  storm: { hdr: 'overcast_soil_puresky', top: 0x14181c, hor: 0x4f5a57, fog: 0x3b4543, dens: 0.0135, sun: [-0.3, 0.5, 0.5], sunCol: 0xb9d4d0, sunI: 1.3, hemi: 0.6, envI: 0.42, exp: 1.05, cloud: 1, stars: 0, tint: [0.95, 1.03, 1.02], sat: 0.74, ash: 0.8, rain: 1, green: 0.25, cols: 1, walk: 2, glow: 0.15 },
  forest: { hdr: 'kloofendal_overcast_puresky', top: 0x2f3b3a, hor: 0x8f9c8c, fog: 0x74826f, dens: 0.0165, sun: [0.5, 0.42, -0.3], sunCol: 0xdfe6c8, sunI: 1.5, hemi: 0.8, envI: 0.5, exp: 0.98, cloud: 0.9, stars: 0, tint: [0.97, 1.03, 0.96], sat: 0.84, ash: 0.25, rain: 0.2, green: 0, cols: 2, walk: 1, glow: 0.05 },
  alpine: { hdr: 'kloofendal_overcast_puresky', top: 0x5b6873, hor: 0xcdd6dc, fog: 0xb7c2ca, dens: 0.0125, sun: [-0.4, 0.5, 0.45], sunCol: 0xf2f6ff, sunI: 1.9, hemi: 0.95, envI: 0.6, exp: 0.92, cloud: 0.85, stars: 0, tint: [0.95, 1.0, 1.07], sat: 0.7, ash: 1.3, rain: 0, green: 0, cols: 2, walk: 1, glow: 0.05 },
  shelter: { hdr: 'satara_night_no_lamps', top: 0x050505, hor: 0x120d08, fog: 0x0a0806, dens: 0.03, sun: [0.2, 0.9, 0.2], sunCol: 0xffc890, sunI: 0.6, hemi: 0.3, envI: 0.8, exp: 1.1, cloud: 0, stars: 0, tint: [1.06, 1, 0.9], sat: 0.9, ash: 0, rain: 0, green: 0, cols: 0, walk: 0, glow: 0 },
  // the towns are burning: a low red-brown lid of smoke, the sun a coal behind it
  ember: { hdr: 'belfast_sunset_puresky', top: 0x2a1812, hor: 0x8a4c2e, fog: 0x5e3f30, dens: 0.0118, sun: [-0.5, 0.2, -0.45], sunCol: 0xff9a66, sunI: 2.2, hemi: 0.66, envI: 0.5, exp: 1.04, cloud: 1, stars: 0, tint: [1.07, 0.97, 0.9], sat: 0.84, ash: 1.4, rain: 0, green: 0.1, cols: 6, walk: 2, glow: 0.7 },
  // the day after the black smoke: nothing to be seen past the end of the street, and that the wrong colour
  murk: { hdr: 'overcast_soil_puresky', top: 0x24272a, hor: 0x5f6263, fog: 0x4b4e4f, dens: 0.021, sun: [0.3, 0.55, 0.3], sunCol: 0xcfd2cc, sunI: 1.15, hemi: 0.85, envI: 0.5, exp: 1.02, cloud: 1, stars: 0, tint: [0.98, 1, 1], sat: 0.6, ash: 1.5, rain: 0, green: 0, cols: 1, walk: 1, glow: 0.05 },
  // the hour before dawn: no wind, a few stars left, everything waiting
  silent: { hdr: 'satara_night_no_lamps', top: 0x0a111a, hor: 0x3d4b5b, fog: 0x2b3641, dens: 0.0112, sun: [0.7, 0.14, 0.2], sunCol: 0xb4c4dc, sunI: 1.7, hemi: 1.0, envI: 2.0, exp: 1.42, cloud: 0.3, stars: 0.6, tint: [0.94, 1.0, 1.06], sat: 0.72, ash: 0.12, rain: 0, green: 0.7, cols: 2, walk: 1, glow: 0.2 },
  // hard rain and thunder over a grey afternoon
  squall: { hdr: 'overcast_soil_puresky', top: 0x1b2025, hor: 0x5c6567, fog: 0x464f51, dens: 0.0155, sun: [-0.3, 0.45, 0.5], sunCol: 0xc4d2d0, sunI: 1.3, hemi: 0.72, envI: 0.45, exp: 1.06, cloud: 1, stars: 0, tint: [0.95, 1.02, 1.03], sat: 0.7, ash: 0.3, rain: 1, green: 0, cols: 1, walk: 1, glow: 0.05 },
};

const FinalShader = {
  uniforms: {
    tDiffuse: { value: null }, time: { value: 0 }, exposure: { value: 1 }, sat: { value: 0.85 },
    tint: { value: new THREE.Vector3(1, 1, 1) }, vig: { value: 0.42 }, grain: { value: 0.055 },
    damage: { value: 0 }, heat: { value: 0 }, low: { value: 0 }, fade: { value: 0 }, scope: { value: 0 }, flash: { value: 0 }, aspect: { value: 1 }, sharp: { value: 0 }, px: { value: new THREE.Vector2(0.001, 0.001) },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: /* glsl */`
    precision highp float;
    uniform sampler2D tDiffuse; uniform float time, exposure, sat, vig, grain, damage, heat, low, fade, scope, flash, aspect;
    uniform vec3 tint; uniform vec2 px; uniform float sharp; varying vec2 vUv;
    float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
    vec3 aces(vec3 x){ const float a=2.51,b=0.03,c=2.43,d=0.59,e=0.14; return clamp((x*(a*x+b))/(x*(c*x+d)+e),0.,1.); }
    void main(){
      vec2 uv=vUv; vec2 c=uv-0.5; float r2=dot(c,c)*2.0;
      float ab=0.0016+0.004*damage+0.003*heat;
      vec3 col; col.r=texture2D(tDiffuse,uv+c*ab).r; col.g=texture2D(tDiffuse,uv).g; col.b=texture2D(tDiffuse,uv-c*ab).b;
      // TV mode: an unsharp mask, so edges hold up when the picture is stretched over a big screen
      if(sharp>0.){ vec3 n=texture2D(tDiffuse,uv+vec2(px.x,0.)).rgb+texture2D(tDiffuse,uv-vec2(px.x,0.)).rgb+texture2D(tDiffuse,uv+vec2(0.,px.y)).rgb+texture2D(tDiffuse,uv-vec2(0.,px.y)).rgb;
        vec3 d=col-n*0.25; col=max(col+clamp(d,-0.25,0.25)*sharp, 0.); }
      col*=exposure;
      col=mix(col, col*vec3(1.5,0.75,0.45), heat*smoothstep(0.02,0.5,r2)*0.8);
      col=aces(col*tint);
      float l=dot(col,vec3(0.299,0.587,0.114));
      col=mix(vec3(l),col,sat*(1.-0.75*low));
      // split tone: cool shadows, warm highlights
      // (near black the red offset used to go below zero, and pow() of a negative is undefined: unlit walls came out purple on
      // some GPUs. The split fades out there, and black settles on a faint cold grey instead.)
      float dk=smoothstep(0.0,0.05,l);
      col+=vec3(-0.012,0.0,0.018)*(1.-l)*dk+vec3(0.0025,0.004,0.0065)*(1.-dk)+vec3(0.014,0.006,-0.01)*l;
      col=pow(max(col,vec3(0.)),vec3(1./2.2));
      float v=1.-smoothstep(0.22,1.05,r2*(1.0+scope*4.0))*(vig*1.5+scope);
      col*=clamp(v,0.,1.);
      col=mix(col, vec3(0.55,0.03,0.02), clamp(damage,0.,1.)*smoothstep(0.08,0.55,r2)*0.85);
      col=mix(col, vec3(0.25,0.0,0.0), low*smoothstep(0.1,0.6,r2)*(0.45+0.2*sin(time*5.)));
      float g=hash(uv*vec2(1387.,911.)+fract(time)*17.)-0.5;
      col+=g*grain*(1.2-l);
      col+=flash;
      col*=1.-fade;
      gl_FragColor=vec4(col,1.);
    }`,
};

const SkyShader = {
  uniforms: {
    top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() },
    time: { value: 0 }, cloud: { value: 0.7 }, stars: { value: 0 }, flash: { value: 0 }, glow: { value: new THREE.Color(0, 0, 0) }, green: { value: 0 },
  },
  vertexShader: 'varying vec3 vDir; void main(){ vDir=position; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=(projectionMatrix*p).xyww; }',
  fragmentShader: /* glsl */`
    precision highp float;
    uniform vec3 top, hor, sunDir, sunCol, glow; uniform float time, cloud, stars, flash, green; varying vec3 vDir;
    float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
    float fbm(vec2 p){ float a=0.5, s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+vec2(17.,9.); a*=0.5; } return s; }
    void main(){
      vec3 d=normalize(vDir); float h=clamp(d.y,-0.2,1.);
      vec3 col=mix(hor, top, pow(smoothstep(-0.02,0.75,h),0.55));
      float sd=max(dot(d,normalize(sunDir)),0.);
      col+=sunCol*(pow(sd,6.)*0.22+pow(sd,60.)*0.5+pow(sd,900.)*3.);
      if(d.y>0.0){
        vec2 uv=d.xz/(d.y+0.12);
        float c=fbm(uv*0.9+vec2(time*0.006,time*0.003));
        float c2=fbm(uv*2.1-vec2(time*0.01,0.));
        float m=smoothstep(1.02-cloud*0.75, 1.15-cloud*0.35, c+c2*0.45);
        vec3 cc=mix(hor*0.75, top*0.6+sunCol*0.25*pow(sd,2.), c2)*(0.7+0.5*c) + flash*vec3(0.8,0.9,1.)*c;
        col=mix(col, cc, m*smoothstep(0.0,0.25,d.y));
        float st=step(0.9985,hash(floor(d.xz/(d.y+0.3)*220.)));
        col+=st*stars*(1.-m)*0.9*smoothstep(0.05,0.4,d.y);
        // a green star falling: a slow bright head and a long tail, coming down somewhere beyond the horizon (a steady streak, never a flash)
        if(green>0.) for(int k=0;k<2;k++){ float fk=float(k), tt=time/mix(60.,17.,green)+fk*0.5+fk*13.37, id=floor(tt), ph=fract(tt);
          if(ph<0.16){ float u=ph/0.16, az=hash(vec2(id,fk+3.))*6.283, el=0.5+0.3*hash(vec2(id,fk+7.));
            vec3 s0=vec3(sin(az)*cos(el),sin(el),cos(az)*cos(el)), vel=normalize(vec3(cos(az+1.1)*0.8,-0.6,-sin(az+1.1)*0.8)), hd=normalize(s0+vel*u*0.55), r=d-hd;
            float al=dot(r,-vel), pp=length(r+vel*al), tail=smoothstep(0.2,0.,al)*step(0.,al);
            col+=vec3(0.3,1.,0.5)*(exp(-pp*pp*60000.)*tail+exp(-dot(r,r)*26000.))*sin(u*3.1416)*(1.-0.5*m)*1.5; } }
      }
      col=mix(col, hor, smoothstep(0.12,-0.02,d.y));
      col+=glow*smoothstep(0.35,-0.05,d.y)*0.5;
      gl_FragColor=vec4(col,1.);
    }`,
};

// The skyline: machines walking the horizon and columns of smoke standing over towns that are burning. Pure backdrop,
// a kilometre and more beyond anything in play: one mesh of camera-following quads, one draw call, placed in the vertex
// shader (no per-frame work but uniforms). Drawn in the fog's own colour so they read as shapes in the haze, and with
// the depth test on, so streets and roofs hide them as they would. Our own silhouette, drawn here into a canvas.
const WALK_SEED = [0.13, 0.52, 0.81];
function walkerTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = 'round'; x.lineJoin = 'round';
  const leg = (x0, kx, ky, fx, w) => { x.lineWidth = w; x.beginPath(); x.moveTo(x0, 74); x.quadraticCurveTo(kx, ky - 30, kx, ky); x.lineTo(fx, 250); x.stroke(); x.lineWidth = w * 0.55; x.beginPath(); x.moveTo(fx - 9, 252); x.lineTo(fx + 9, 252); x.stroke(); x.beginPath(); x.arc(kx, ky, w * 0.9, 0, 6.3); x.fill(); };
  leg(108, 52, 132, 30, 7); leg(148, 204, 126, 226, 7); leg(128, 136, 150, 122, 5.5); // two legs planted wide, the third mid-stride behind
  x.beginPath(); x.ellipse(128, 50, 50, 20, 0, Math.PI, 0); x.fill(); x.beginPath(); x.ellipse(128, 50, 50, 9, 0, 0, Math.PI); x.fill(); // the cowl: a shallow hood over a brim
  x.beginPath(); x.moveTo(104, 56); x.lineTo(152, 56); x.lineTo(144, 80); x.lineTo(112, 80); x.fill(); x.lineWidth = 3; x.beginPath(); x.moveTo(96, 78); x.lineTo(160, 78); x.stroke(); // the body slung under it
  x.lineWidth = 1.6; for (const [a, b, l] of [[100, 0.3, 44], [112, -0.1, 62], [146, 0.15, 54], [158, -0.3, 38]]) { x.beginPath(); x.moveTo(a, 78); x.quadraticCurveTo(a + b * 30, 78 + l * 0.5, a - b * 14, 78 + l); x.stroke(); } // what hangs from it
  x.fillStyle = '#0f0'; x.beginPath(); x.ellipse(128, 52, 9, 3.2, 0, 0, 6.3); x.fill(); // the eye (green channel alone: the shader lights it)
  const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t;
}
function makeSkyline() {
  const N = 9, corner = new Float32Array(N * 8), info = new Float32Array(N * 12), pos = new Float32Array(N * 12), idx = [];
  for (let i = 0; i < N; i++) { const kind = i < 3 ? 0 : 1, k = kind ? i - 3 : i, seed = kind ? (k * 0.6180339 + 0.31) % 1 : WALK_SEED[k]; [[-1, 0], [1, 0], [1, 1], [-1, 1]].forEach(([a, b], j) => { corner.set([a, b], i * 8 + j * 2); info.set([kind, k, seed], i * 12 + j * 3); }); idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('corner', new THREE.BufferAttribute(corner, 2)); g.setAttribute('info', new THREE.BufferAttribute(info, 3)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: true, fog: false, side: THREE.DoubleSide,
    uniforms: { time: { value: 0 }, sweep: { value: 0 }, nWalk: { value: 1 }, nCol: { value: 2 }, fogC: { value: new THREE.Color() }, glowK: { value: 0.2 }, map: { value: walkerTex() }, dark: { value: 0 } },
    vertexShader: /* glsl */`attribute vec2 corner; attribute vec3 info; uniform highp float time; uniform float sweep, nWalk, nCol; varying vec2 vUv; varying float vKind, vA, vSeed;
      void main(){ float kind=info.x, idx=info.y, sd=info.z, az, R, h, w, lean, bob=0.;
        if(kind<0.5){ az=sd*6.283+time*0.0035*(sd>0.5?1.:-1.); R=mix(600.,400.,sweep); h=165.; w=120.; vA=clamp(nWalk-idx,0.,1.); bob=sin(time*0.8+sd*20.)*2.5; lean=sin(time*0.4+sd*20.)*0.02*corner.y; }
        else { az=sd*6.283+idx*0.37; R=640.; h=300.+sd*140.; w=90.+sd*60.; vA=clamp(nCol-idx,0.,1.); lean=(0.08+sd*0.16)*corner.y*corner.y; }
        vec3 right=vec3(cos(az),0.,-sin(az)); vec3 p=vec3(cameraPosition.x+sin(az)*R,0.,cameraPosition.z+cos(az)*R)+right*(corner.x*w*0.5+lean*h)+vec3(0.,corner.y*h+bob-5.,0.);
        vUv=vec2(corner.x*0.5+0.5,corner.y); vKind=kind; vSeed=sd; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: /* glsl */`uniform sampler2D map; uniform vec3 fogC; uniform highp float time; uniform float glowK, dark; varying vec2 vUv; varying float vKind, vA, vSeed;
      float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      void main(){ if(vA<0.01) discard;
        if(vKind<0.5){ vec2 uv=vUv; uv.x+=sin(time*0.8+vSeed*20.)*0.025*(1.-uv.y)*sin(uv.x*9.42); vec4 t=texture2D(map,uv); float eye=max(0.,t.g-t.r);
          vec3 c=fogC*mix(0.34,0.2,uv.y)*(1.-dark*0.3)+vec3(0.35,1.,0.6)*eye*(0.5+0.2*sin(time*1.7+vSeed*9.)); gl_FragColor=vec4(c,t.a*vA*(0.62+0.26*uv.y+eye*0.4)); } // (haze takes the feet; the cowl stands clear)
        else { float v=vUv.y, wv=mix(0.1,0.46,v), n=noise(vec2(vUv.x*5.+vSeed*9.,v*7.-time*0.035))*0.6+noise(vec2(vUv.x*11.,v*15.-time*0.06+vSeed*3.))*0.4;
          float a=smoothstep(wv,wv*0.25,abs(vUv.x-0.5)+(n-0.5)*0.16)*smoothstep(1.,0.55,v)*(0.5+0.5*n);
          vec3 c=fogC*mix(0.22,0.5,v)+vec3(1.,0.36,0.08)*smoothstep(0.16,0.,v)*glowK; gl_FragColor=vec4(c,a*vA*0.8); } }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = -5; return mesh;
}

export class Gfx {
  constructor(canvas) {
    this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, alpha: false });
    r.toneMapping = THREE.NoToneMapping;
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.info.autoReset = true;
    this.mobile = /iPhone|iPad|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && window.innerWidth < 1400);
    this.quality = 1; // 0 low, 1 high, 2 ultra
    this.scale = 1;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.12, 900);
    this.scene.add(this.camera);
    this.fog = new THREE.FogExp2(0x777777, 0.01); this.scene.fog = this.fog;

    this.sun = new THREE.DirectionalLight(0xffffff, 2);
    this.sun.castShadow = true;
    const s = this.sun.shadow; s.mapSize.set(2048, 2048); s.bias = -0.0004; s.normalBias = 0.05;
    const sc = s.camera; sc.left = -55; sc.right = 55; sc.top = 55; sc.bottom = -55; sc.near = 1; sc.far = 260;
    this.scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x222018, 0.5); this.scene.add(this.hemi);

    this.skyMat = new THREE.ShaderMaterial({ ...SkyShader, uniforms: THREE.UniformsUtils.clone(SkyShader.uniforms), side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), this.skyMat);
    this.sky.frustumCulled = false; this.sky.renderOrder = -10; this.sky.scale.setScalar(400);
    this.scene.add(this.sky);
    this.skyline = makeSkyline(); this.scene.add(this.skyline); this.dreadU = 0; this.sweepK = 0; // (bleak.js sets these two from the raid clock: how far gone the raid is, and how near the sweep)

    this.pmrem = new THREE.PMREMGenerator(r);
    this.envCache = {};
    this.hdrLoader = new HDRLoader();

    const size = new THREE.Vector2(2, 2);
    this.rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: this.mobile ? 2 : 4 });
    this.composer = new EffectComposer(r, this.rt);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.38, 0.6, 1.25);
    this.final = new ShaderPass(FinalShader);
    this.composer.addPass(this.renderPass); this.composer.addPass(this.bloom); this.composer.addPass(this.final);
    this.fu = this.final.uniforms;
    this.shake = 0; this.shakeT = 0; this.time = 0; this.flash = 0; this.lightning = 0; this.env = ENVS.dusk;
    this.frameMs = 16; this.adaptT = 0;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250));
  }

  // Changing the canvas size wipes it to black until the next draw, so a resize is only ever done at the top of a frame,
  // straight before that frame is drawn: never after one (which showed as a black flicker whenever the resolution adapted).
  resize() { if (this.frameN) this.rsz = true; else this._resize(); }
  _resize() {
    const w = window.innerWidth, h = window.innerHeight;
    const base = this.mobile ? [1.25, 1.75, 2.2][this.quality] : [1, 1.5, 2][this.quality], tv = this.tvRes | 0; // TV picture: 1 = sharper (more pixels), 2 = the screen's own resolution
    const dpr = Math.min(window.devicePixelRatio || 1, tv === 2 ? 4 : tv === 1 ? base + 0.6 : base) * this.scale;
    this.fu.sharp.value = tv === 2 ? 0.45 : tv === 1 ? 0.7 : 0; this.fu.px.value.set(1 / Math.max(1, w * dpr), 1 / Math.max(1, h * dpr)); this.pxW = Math.round(w * dpr); this.pxH = Math.round(h * dpr);
    this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(dpr); this.composer.setSize(w, h);
    this.bloom.resolution.set(w * dpr * 0.5, h * dpr * 0.5);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.fu.aspect.value = w / h;
    this.portrait = h > w;
  }

  setTv(level) { level = Math.max(0, Math.min(2, level | 0)); if (level === (this.tvRes | 0)) return; this.tvRes = level; this.scale = 1; this.upHold = 0; this.rsz = false; this._resize(); } // (a setting changed in a menu: apply at once)

  setQuality(q) {
    this.quality = q; this.scale = 1;
    this.sun.shadow.mapSize.setScalar(q === 0 ? 1024 : 2048);
    if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } this.shadowDirty = true;
    this.bloom.enabled = true;
    this.resize();
  }

  // A district of a larger map has its own air: fog and sky drift towards that environment's as the player walks in.
  district(name) { const e = ENVS[name]; if (!e || !this.env) return; this.mood = { fog: new THREE.Color(e.fog), top: new THREE.Color(e.top), hor: new THREE.Color(e.fog).lerp(new THREE.Color(e.hor), 0.55), hemi: new THREE.Color(e.hor), dens: e.dens / this.env.dens, k: this.moodK === undefined ? 1 : 0 }; if (this.moodK === undefined) this.moodK = 1; }
  _mood(dt) { const m = this.mood; if (!m) return; const k = m.k ? 1 : Math.min(1, dt * 0.4); m.k = 0; const u = this.skyMat.uniforms; this.fog.color.lerp(m.fog, k); u.top.value.lerp(m.top, k); u.hor.value.lerp(m.hor, k); this.hemi.color.lerp(m.hemi, k); const was = this.moodK; this.moodK += (m.dens - was) * k; this.fog.density *= this.moodK / was; this.baseFog *= this.moodK / was; }
  async setEnv(name) {
    this.mood = null; this.moodK = undefined; const e = this.env = ENVS[name] || ENVS.dusk; this.envName = name; this.shadowDirty = true;
    this.fog.color.setHex(e.fog); this.fog.density = e.dens; this.baseFog = e.dens;
    const u = this.skyMat.uniforms;
    u.top.value.setHex(e.top); u.hor.value.setHex(e.fog).lerp(new THREE.Color(e.hor), 0.55); u.cloud.value = e.cloud; u.stars.value = e.stars; u.green.value = e.green || 0;
    this.sunDir = new THREE.Vector3(...e.sun).normalize(); u.sunDir.value.copy(this.sunDir); u.sunCol.value.setHex(e.sunCol);
    this.sun.color.setHex(e.sunCol); this.sun.intensity = e.sunI;
    this.hemi.color.setHex(e.hor); this.hemi.groundColor.setHex(0x1a1714); this.hemi.intensity = e.hemi;
    this.fu.exposure.value = e.exp; this.fu.tint.value.set(...e.tint); this.fu.sat.value = e.sat;
    this.scene.environmentIntensity = e.envI;
    if (!this.envCache[e.hdr]) {
      try {
        const ab = await Pack.get(`env/${e.hdr}.hdr`); if (!ab) throw new Error('missing hdr'); const hd = this.hdrLoader.parse(ab); const tex = new THREE.DataTexture(hd.data, hd.width, hd.height, THREE.RGBAFormat, hd.type); tex.colorSpace = THREE.LinearSRGBColorSpace; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.flipY = true; tex.needsUpdate = true;
        tex.mapping = THREE.EquirectangularReflectionMapping;
        this.envCache[e.hdr] = this.pmrem.fromEquirectangular(tex).texture; tex.dispose();
      } catch (err) { console.warn('env hdr failed', err); }
    }
    this.scene.environment = this.envCache[e.hdr] || null;
  }

  addShake(a) { this.shake = Math.min(1.6, this.shake + a * (this.calm ? 0.2 : 1)); } // (calm: the "reduce shake and flash" setting)
  // compass bearing (as sin/cos of x/z) of one of the machines on the skyline, so a far-off cry can come from where one is seen
  walkerAz(i) { const sd = WALK_SEED[i % 3]; return sd * 6.283 + this.time * 0.0035 * (sd > 0.5 ? 1 : -1); }
  // The horizon and the light answer the raid clock: more towns burning as it runs down, and for the sweep the whole
  // picture sinks (slowly: about a fifth darker and a shade redder over three minutes; nothing here flashes).
  _dread() {
    const e = this.env, K = this.sweepK || 0, D = Math.min(1.6, (this.dreadU || 0) + (this.dirDread || 0)), u = this.fu, s = this.skyline.material.uniforms, t = e.tint;
    u.exposure.value = e.exp * (1 - 0.2 * K) * (this.dirExp ?? 1); /* (dirExp, dirDread: a mission script easing the light or lighting the horizon, game/director/events.js; both are cleared when the raid ends) */ u.tint.value.set(t[0] * (1 + 0.05 * K), t[1] * (1 - 0.03 * K), t[2] * (1 - 0.08 * K));
    const gl = (e.glow || 0) * (0.45 + 0.55 * D) + 0.55 * K; this.skyMat.uniforms.glow.value.setRGB(0.6 * gl, 0.17 * gl, 0.05 * gl);
    s.time.value = this.time; s.sweep.value = K; s.fogC.value.copy(this.fog.color); s.glowK.value = 0.25 + 0.5 * D + 0.4 * K; s.dark.value = e.stars ? 1 : 0;
    s.nWalk.value = Math.min(3, (e.walk ?? 1) + (e.walk === 0 ? 0 : K * 2)); s.nCol.value = e.cols === 0 ? 0 : Math.min(6, (e.cols ?? 2) + 3 * D + K);
  }

  render(dt, focus) {
    if (this.rsz) { this.rsz = false; this._resize(); }
    this.time += dt; if (this.mood) this._mood(dt); this._dread();
    const u = this.fu; u.time.value = this.time;
    this.skyMat.uniforms.time.value = this.time;
    this.sky.position.copy(this.camera.position);
    // storm lightning
    if (this.env.rain >= 1 && Math.random() < dt * 0.06) { this.lightning = 1; this.onThunder && this.onThunder(); }
    this.lightning = Math.max(0, this.lightning - dt * 2.5);
    const lf = this.calm ? this.lightning * 0.12 : this.lightning * (0.5 + 0.5 * Math.sin(this.time * 60));
    this.skyMat.uniforms.flash.value = lf * 2;
    this.hemi.intensity = this.env.hemi + lf * 2.5;
    this.flash = Math.max(0, this.flash - dt * 3); u.flash.value = this.flash * (this.calm ? 0.12 : 0.6);
    if (focus) {
      const d = 120;
      // only moved on the frames the shadow map is redrawn, so shadows never slide against the ground
      if ((this.frameN || 0) % 2 === 1 || this.shadowDirty) { this.sun.target.position.copy(focus);
      this.sun.position.copy(focus).addScaledVector(this.sunDir, d); }
      // snap shadow to texels to avoid shimmer
      this.sun.target.updateMatrixWorld();
    }
    if (this.shake > 0.001) {
      const s = this.shake * this.shake * 0.35; this.shakeT += dt * 38;
      this.camera.position.x += Math.sin(this.shakeT * 1.3) * s; this.camera.position.y += Math.sin(this.shakeT * 1.7 + 1) * s;
      this.camera.rotation.z += Math.sin(this.shakeT) * s * 0.02;
      this.shake = Math.max(0, this.shake - dt * 1.8);
    }
    // the sun's shadow map is redrawn every other frame: it is the second most expensive thing on screen
    this.frameN = (this.frameN || 0) + 1; const sm = this.renderer.shadowMap; sm.autoUpdate = false; if (this.frameN % 2 === 0 || this.shadowDirty) { sm.needsUpdate = true; this.shadowDirty = false; }
    this.composer.render(dt);
    // adaptive resolution
    this.frameMs = this.frameMs * 0.95 + dt * 1000 * 0.05; this.adaptT += dt;
    if (this.adaptT > 2.5 && this.autoScale !== false) {
      this.adaptT = 0;
      // drop resolution as soon as the frame rate sags below ~50; only creep back up after it has held steady for a while
      this.upHold = (this.upHold || 0) - 2.5;
      if (this.frameMs > 20 && this.scale > 0.6) { this.scale = Math.max(0.6, this.scale - 0.1); this.upHold = 25; this.resize(); }
      else if (this.frameMs < 17.2 && this.scale < 1 && this.upHold <= 0) { this.scale = Math.min(1, this.scale + 0.05); this.upHold = 10; this.resize(); }
    }
  }
}
