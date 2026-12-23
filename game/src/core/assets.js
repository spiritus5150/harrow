import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Pack } from './pack.js';
async function loadGLB(url) { const ab = await Pack.get(url); if (!ab) throw new Error('missing ' + url); return await new Promise((res, rej) => gltfLoader.parse(ab, '', res, rej)); }

const texLoader = new THREE.TextureLoader();
const gltfLoader = new GLTFLoader();
const texCache = {};
let maxAniso = 4;

function tex(file, srgb, rep) {
  const key = file + rep;
  if (texCache[key]) return texCache[key];
  const t = texLoader.load('textures/' + file);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = maxAniso;
  return (texCache[key] = t);
}

const NOISE_GLSL = /* glsl */`
float wh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float wn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(wh(i),wh(i+vec2(1,0)),f.x), mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x), f.y); }
float wfbm(vec2 p){ return wn(p)*0.6+wn(p*2.3+3.1)*0.28+wn(p*5.1+9.7)*0.12; }
`;

// World-space macro variation (breaks texture tiling) + rain puddles.
function injectWorld(mat, wet, macro) {
  mat.userData.wet = { value: wet }; mat.userData.wetBase = wet;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uWet = mat.userData.wet;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        #ifdef USE_INSTANCING
          vWPos=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
        #else
          vWPos=(modelMatrix*vec4(transformed,1.)).xyz;
        #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos; uniform float uWet;\n' + NOISE_GLSL)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float mN=wfbm(vWPos.xz*0.05); diffuseColor.rgb*=mix(${(1 - macro).toFixed(2)},1.1,mN);
        float pud=smoothstep(0.58,0.72,wfbm(vWPos.xz*0.21+11.))*uWet;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,0.2,pud); diffuseColor.rgb*=mix(1.,0.42,pud);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal=normalize(mix(normal,normalize(vNormal),pud));`)
      // a low sun (or a lamp) in wet ground: the sheen stays, but the highlight is held short of a white hole under a sky with no
      // sun in it. A soft knee, so anything dim is left as it was.
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { vec3 ds=reflectedLight.directSpecular; reflectedLight.directSpecular=ds*(0.55/(0.55+max(ds.r,max(ds.g,ds.b)))); }`);
  };
  mat.customProgramCacheKey = () => 'world2' + macro;
}

export const Mats = {};

function tiling(name, base, o = {}) {
  const rep = o.rep ?? 0.5;
  const m = new THREE.MeshStandardMaterial({
    name, map: tex(base + '_c.jpg', true, rep), normalMap: tex(base + '_n.jpg', false, rep),
    roughnessMap: tex(base + '_orm.jpg', false, rep), metalnessMap: tex(base + '_orm.jpg', false, rep),
    roughness: o.rough ?? 1, metalness: o.metal ?? 1, color: o.color ?? 0xffffff, vertexColors: true,
  });
  if (o.ao) { m.aoMap = tex(base + '_orm.jpg', false, rep); m.aoMapIntensity = 0.8; }
  m.normalScale.setScalar(o.ns ?? 1);
  if (o.world) injectWorld(m, o.wet ?? 0, o.macro ?? 0.3);
  if (o.side) m.side = THREE.DoubleSide;
  Mats[name] = m; return m;
}
function solid(name, color, rough, metal, o = {}) {
  const m = new THREE.MeshStandardMaterial({ name, color, roughness: rough, metalness: metal, vertexColors: true, ...o });
  Mats[name] = m; return m;
}

export function buildMaterials(renderer) {
  maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  tiling('concrete', 'concrete', { rep: 0.4, color: 0x9a9892, world: true, macro: 0.3 });
  tiling('concrete_dirty', 'concrete_dirty', { rep: 0.35, color: 0xb8b2a8, world: true, macro: 0.3 });
  tiling('asphalt', 'asphalt', { rep: 0.3, color: 0x8a8a8a, world: true, wet: 0.6, macro: 0.3 });
  tiling('brick', 'brick', { rep: 0.45, color: 0xc9b3a4, ao: false });
  tiling('plaster', 'plaster', { rep: 0.35, color: 0xb9b3a6, world: true, macro: 0.3 });
  tiling('roof_shingle', 'roof_shingle', { rep: 0.4, color: 0x8b8580 });
  tiling('corrugated', 'corrugated', { rep: 0.5, color: 0x9aa0a0, side: true });
  tiling('wood_planks', 'wood_planks', { rep: 0.5, color: 0x9a8a78, metal: 0 });
  tiling('metal_rust', 'metal_rust', { rep: 0.5, color: 0xa89a8e, side: true });
  tiling('metal_plate', 'metal_plate', { rep: 0.5, color: 0x9a9c9e });
  tiling('tiles_floor', 'tiles_floor', { rep: 0.5, color: 0x9c9890, rough: 1 });
  tiling('dirt', 'dirt', { rep: 0.25, color: 0x8f8778, world: true, wet: 0.35, macro: 0.4 });
  tiling('rubble', 'rubble', { rep: 0.4, color: 0x9a948c });
  tiling('alien_hull', 'alien_hull', { rep: 0.22, color: 0x2b3138, rough: 0.62, ns: 0.6 });
  tiling('ground_road', 'road', { rep: 0.125, color: 0x8c8c8c, world: true, wet: 0.7, macro: 0.25 });
  tiling('ground_wet', 'ground_wet', { rep: 0.2, color: 0x7d7d7d, world: true, wet: 0.9, macro: 0.3 });
  tiling('fabric', 'fabric', { rep: 2, color: 0xffffff, metal: 0, side: true });
  tiling('char_cloth_a', 'fabric', { rep: 3, color: 0x4a4a3c, metal: 0 });
  tiling('char_cloth_b', 'fabric', { rep: 3, color: 0x2e3238, metal: 0 });
  tiling('paint_base', 'paint', { rep: 0.5 });

  solid('car_paint', 0xffffff, 0.42, 0.55);
  solid('metal_dark', 0x23262a, 0.55, 0.85);
  solid('metal_bare', 0x8d9094, 0.42, 0.9, { side: THREE.DoubleSide });
  solid('chrome', 0xd0d4d8, 0.14, 1);
  solid('rubber', 0x121212, 0.9, 0);
  solid('plastic_dark', 0x1b1c1e, 0.6, 0.05);
  solid('glass', 0x0b1114, 0.06, 0.95, { side: THREE.DoubleSide });
  solid('paint_yellow', 0xb08a1c, 0.6, 0.2);
  solid('paint_red', 0x8a1f1a, 0.55, 0.2);
  solid('paint_white', 0xc9c7c0, 0.6, 0.1);
  solid('paint_green_mil', 0x3a4230, 0.72, 0.15);
  solid('wood_dark', 0x2a221b, 0.9, 0);
  solid('cardboard', 0x8c7350, 0.92, 0);
  solid('alien_joint', 0x14171b, 0.38, 0.9);
  solid('bloom_crystal', 0x1f7f86, 0.12, 0.3, { emissive: 0x0b4f58, emissiveIntensity: 1.2 });
  solid('emit_warm', 0x2a1a08, 0.5, 0, { emissive: 0xffa24a, emissiveIntensity: 3.5 });
  solid('emit_red', 0x2a0505, 0.5, 0, { emissive: 0xff2010, emissiveIntensity: 3 });
  solid('emit_cyan', 0x04181c, 0.3, 0, { emissive: 0x58e6ff, emissiveIntensity: 4 });
  solid('emit_white', 0x202020, 0.4, 0, { emissive: 0xf2f6ff, emissiveIntensity: 2.5 });
  solid('char_gear', 0x2b2a24, 0.82, 0.05);
  solid('char_skin', 0x9c7a64, 0.7, 0);
  solid('char_mask_glass', 0x080c0e, 0.08, 0.9);
  solid('char_rubber', 0x151515, 0.75, 0);
  solid('gun_metal', 0x1a1c1f, 0.42, 0.9);
  solid('gun_polymer', 0x18191a, 0.68, 0.05);
  solid('gun_wood', 0x4a2f1c, 0.6, 0);
  solid('fallback', 0x7a7a7a, 0.8, 0.1);
  return Mats;
}

export function matFor(name) {
  if (Mats[name]) return Mats[name];
  const base = name.replace(/\.\d+$/, '');
  return Mats[base] || Mats.fallback;
}
export function setWetness(w) {
  for (const k in Mats) if (Mats[k].userData.wet) Mats[k].userData.wet.value = Mats[k].userData.wetBase * w;
}

function ensureColor(geo) {
  if (!geo.attributes.color) {
    const n = geo.attributes.position.count; const a = new Float32Array(n * 3).fill(1);
    geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  } else if (geo.attributes.color.itemSize === 4) {
    const src = geo.attributes.color; const n = src.count; const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = src.getX(i); a[i * 3 + 1] = src.getY(i); a[i * 3 + 2] = src.getZ(i); }
    geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  }
  if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
  if (!geo.attributes.normal) geo.computeVertexNormals();
}

export const Assets = {
  models: {}, manifest: { env: {}, actors: {}, audio: { music: {}, sfx: {} } }, pending: {},

  async loadJSON(url) { try { const r = await fetch(url); if (!r.ok) return null; return await r.json(); } catch (e) { return null; } },

  async loadManifests() {
    await Promise.all([Pack.load('models.pack.json'), Pack.load('sfx.pack.json'), Pack.load('env.pack.json')]);
    const [b, p, a, au] = await Promise.all([
      this.loadJSON('models/env/manifest_buildings.json'), this.loadJSON('models/env/manifest_props.json'),
      this.loadJSON('models/actors/manifest.json'), this.loadJSON('audio/manifest.json')]);
    for (const k in (b || {})) { this.manifest.env[k] = b[k]; b[k].building = true; }
    Object.assign(this.manifest.env, p || {});
    this.manifest.actors = a || {};
    for (const k in this.manifest.actors) { const key = k.replace(/\.glb$/, ''); this.manifest.actors[key] = this.manifest.actors[k]; }
    if (au) this.manifest.audio = au;
  },

  // Static model: flattened list of {geometry, material} with node transforms baked in.
  async loadStatic(name, dir = 'env') {
    const key = dir + '/' + name;
    if (this.models[key]) return this.models[key];
    if (this.pending[key]) return this.pending[key];
    return (this.pending[key] = (async () => {
      let parts = [];
      try {
        const g = await loadGLB(`models/${dir}/${name}.glb`);
        g.scene.updateMatrixWorld(true);
        g.scene.traverse((o) => {
          if (!o.isMesh) return;
          const geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld); ensureColor(geo);
          const mn = Array.isArray(o.material) ? o.material[0].name : o.material.name;
          parts.push({ geometry: geo, material: matFor(mn), matName: mn.replace(/\.\d+$/, '') });
        });
      } catch (e) { parts = null; }
      if (!parts || !parts.length) {
        const m = this.manifest[dir === 'env' ? 'env' : 'actors'][name]; const s = (m && m.size) || [1, 1, 1];
        const geo = new THREE.BoxGeometry(s[0], s[1], s[2]); geo.translate(0, s[1] / 2, 0); ensureColor(geo);
        parts = [{ geometry: geo, material: Mats.concrete_dirty, matName: 'fallback', placeholder: true }];
      }
      const bb = new THREE.Box3();
      for (const p of parts) { p.geometry.computeBoundingBox(); bb.union(p.geometry.boundingBox); }
      const model = { name, parts, bbox: bb, placeholder: !!parts[0].placeholder };
      this.models[key] = model; return model;
    })());
  },

  // Hierarchical model (actors): returns the gltf with engine materials applied.
  async loadScene(name, dir = 'actors') {
    const key = 'scene:' + dir + '/' + name;
    if (this.models[key]) return this.models[key];
    if (this.pending[key]) return this.pending[key];
    return (this.pending[key] = (async () => {
      let g = null;
      try {
        g = await loadGLB(`models/${dir}/${name}.glb`);
        g.scene.traverse((o) => {
          if (!o.isMesh) return;
          ensureColor(o.geometry);
          const mn = o.material.name; o.material = matFor(mn); o.userData.matName = mn.replace(/\.\d+$/, '');
          o.castShadow = true; o.receiveShadow = !o.isSkinnedMesh; o.frustumCulled = !o.isSkinnedMesh;
        });
      } catch (e) { g = null; }
      this.models[key] = g; return g;
    })());
  },
};
