import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { Pack } from './pack.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';

export const ENVS = {
  dusk: { hdr: 'belfast_sunset_puresky', top: 0x1c2733, hor: 0x8c7a6a, fog: 0x6d665f, dens: 0.0105, sun: [-0.55, 0.26, -0.4], sunCol: 0xffb98a, sunI: 2.6, hemi: 0.55, envI: 0.55, exp: 1.0, cloud: 0.75, stars: 0, tint: [1.04, 0.99, 0.93], sat: 0.86, ash: 1, rain: 0 },
  night: { hdr: 'satara_night_no_lamps', top: 0x05080d, hor: 0x1c2a36, fog: 0x18232d, dens: 0.0125, sun: [0.35, 0.62, 0.3], sunCol: 0x9db8d8, sunI: 2.1, hemi: 0.95, envI: 2.2, exp: 1.5, cloud: 0.55, stars: 1, tint: [0.92, 0.99, 1.08], sat: 0.8, ash: 0.7, rain: 0 },
  dawn: { hdr: 'kloofendal_overcast_puresky', top: 0x39454d, hor: 0xb7b9b0, fog: 0x9aa09c, dens: 0.0145, sun: [0.6, 0.2, 0.35], sunCol: 0xe8e2d0, sunI: 1.7, hemi: 0.75, envI: 0.5, exp: 0.95, cloud: 0.95, stars: 0, tint: [0.97, 1.02, 1.03], sat: 0.78, ash: 0.5, rain: 0.35 },
  storm: { hdr: 'overcast_soil_puresky', top: 0x14181c, hor: 0x4f5a57, fog: 0x3b4543, dens: 0.0135, sun: [-0.3, 0.5, 0.5], sunCol: 0xb9d4d0, sunI: 1.3, hemi: 0.6, envI: 0.42, exp: 1.05, cloud: 1, stars: 0, tint: [0.95, 1.03, 1.02], sat: 0.74, ash: 0.8, rain: 1 },
  forest: { hdr: 'kloofendal_overcast_puresky', top: 0x2f3b3a, hor: 0x8f9c8c, fog: 0x74826f, dens: 0.0165, sun: [0.5, 0.42, -0.3], sunCol: 0xdfe6c8, sunI: 1.5, hemi: 0.8, envI: 0.5, exp: 0.98, cloud: 0.9, stars: 0, tint: [0.97, 1.03, 0.96], sat: 0.84, ash: 0.25, rain: 0.2 },
  alpine: { hdr: 'kloofendal_overcast_puresky', top: 0x5b6873, hor: 0xcdd6dc, fog: 0xb7c2ca, dens: 0.0125, sun: [-0.4, 0.5, 0.45], sunCol: 0xf2f6ff, sunI: 1.9, hemi: 0.95, envI: 0.6, exp: 0.92, cloud: 0.85, stars: 0, tint: [0.95, 1.0, 1.07], sat: 0.7, ash: 1.3, rain: 0 },
  shelter: { hdr: 'satara_night_no_lamps', top: 0x050505, hor: 0x120d08, fog: 0x0a0806, dens: 0.03, sun: [0.2, 0.9, 0.2], sunCol: 0xffc890, sunI: 0.6, hemi: 0.3, envI: 0.8, exp: 1.1, cloud: 0, stars: 0, tint: [1.06, 1, 0.9], sat: 0.9, ash: 0, rain: 0 },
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
      col+=vec3(-0.012,0.0,0.018)*(1.-l)+vec3(0.014,0.006,-0.01)*l;
      col=pow(col,vec3(1./2.2));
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
    time: { value: 0 }, cloud: { value: 0.7 }, stars: { value: 0 }, flash: { value: 0 }, glow: { value: new THREE.Color(0, 0, 0) },
  },
  vertexShader: 'varying vec3 vDir; void main(){ vDir=position; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=(projectionMatrix*p).xyww; }',
  fragmentShader: /* glsl */`
    precision highp float;
    uniform vec3 top, hor, sunDir, sunCol, glow; uniform float time, cloud, stars, flash; varying vec3 vDir;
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
      }
      col=mix(col, hor, smoothstep(0.12,-0.02,d.y));
      col+=glow*smoothstep(0.35,-0.05,d.y)*0.5;
      gl_FragColor=vec4(col,1.);
    }`,
};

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
    u.top.value.setHex(e.top); u.hor.value.setHex(e.fog).lerp(new THREE.Color(e.hor), 0.55); u.cloud.value = e.cloud; u.stars.value = e.stars;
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

  render(dt, focus) {
    if (this.rsz) { this.rsz = false; this._resize(); }
    this.time += dt; if (this.mood) this._mood(dt);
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
