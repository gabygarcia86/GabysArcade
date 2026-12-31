// Characters, and a small geometry toolkit that the level builders share.
//
// Every character is a GLB made in Blender (blender/pipeline/characters.py) on the shared humanoid rig of
// animations.js. The parts of a model are merged into one skinned mesh that draws with the surface
// library, so a whole suit of armour with its face is a single draw call.
import * as THREE from 'three';
import { BONES, clipLibrary, LOOPING, GAITS, MADE_HERE } from './animations.js';
import { handle, fetchFile, addImage, images } from './assets.js';
import { gltfLoader } from './kit.js';
import { LAYER, TILE, useSurfaces } from './surfaces.js';
import { DEG, rng } from './utils.js';

// ------------------------------------------------------------------ geometry toolkit
function prep(g) {
  if (g.index) g = g.toNonIndexed();
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (g.attributes.uv1) g.deleteAttribute('uv1');
  g.computeVertexNormals();
  return g;
}
const V2 = (p) => new THREE.Vector2(p[0], p[1]);
export const G = {
  box: (w, h, d, sx = 1, sy = 1, sz = 1) => prep(new THREE.BoxGeometry(w, h, d, sx, sy, sz)),
  cyl: (rt, rb, h, seg = 8, hs = 1) => prep(new THREE.CylinderGeometry(rt, rb, h, seg, hs)),
  sph: (r, ws = 8, hs = 6) => prep(new THREE.SphereGeometry(r, ws, hs)),
  ico: (r, d = 0) => prep(new THREE.IcosahedronGeometry(r, d)),
  dodeca: (r) => prep(new THREE.DodecahedronGeometry(r, 0)),
  cone: (r, h, seg = 8) => prep(new THREE.ConeGeometry(r, h, seg)),
  torus: (r, t, rs = 6, ts = 12, arc = Math.PI * 2) => prep(new THREE.TorusGeometry(r, t, rs, ts, arc)),
  lathe: (pts, seg = 10) => prep(new THREE.LatheGeometry(pts.map(V2), seg)),
  extrude(pts, depth, bevel = 0) {
    const shape = new THREE.Shape(pts.map(V2));
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 6 });
    g.translate(0, 0, -depth / 2);
    return prep(g);
  },
};
export function xf(g, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(pos[0], pos[1], pos[2]),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0] * DEG, rot[1] * DEG, rot[2] * DEG, 'YXZ')),
    new THREE.Vector3(...(typeof scl === 'number' ? [scl, scl, scl] : scl)),
  );
  g.applyMatrix4(m);
  return g;
}
// Bend a slab around the Y axis so its +Z face bulges outward (armour plates, wrap-around skirts).
export function bend(g, R) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const a = x / R, r = R + z;
    p.setXYZ(i, Math.sin(a) * r, p.getY(i), Math.cos(a) * r - R);
  }
  g.computeVertexNormals();
  return g;
}
// Scale x/z linearly from the bottom (sb) to the top (st) of the geometry's height.
export function taper(g, sb, st, sxOnly = false) {
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) - min.y) / (max.y - min.y || 1);
    const s = sb + (st - sb) * t;
    p.setX(i, p.getX(i) * s);
    if (!sxOnly) p.setZ(i, p.getZ(i) * s);
  }
  g.computeVertexNormals();
  return g;
}
export function jitter(g, amount, seed = 1) {
  const r = rng(seed);
  const p = g.attributes.position;
  const map = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    let o = map.get(key);
    if (!o) map.set(key, (o = [(r() - 0.5) * amount, (r() - 0.5) * amount, (r() - 0.5) * amount]));
    p.setXYZ(i, p.getX(i) + o[0], p.getY(i) + o[1], p.getZ(i) + o[2]);
  }
  g.computeVertexNormals();
  return g;
}

// ------------------------------------------------------------------ the cast
// Where each model is (each has a light version, <file>_low.glb), and where its blade begins and ends:
// the sword trail is drawn between those two points, in metres from the hand.
const CAST = {
  hiroshi: { file: 'player/hiroshi_kage_v2', blade: [0.22, 0.97] },
  samurai: { file: 'enemies/samurai_v2', blade: [0.22, 0.97] },
  ninja: { file: 'enemies/ninja_v2', blade: [0.22, 0.79] },
  heavy: { file: 'enemies/heavy_samurai_v2', blade: [0.3, 1.05] },
  sumo: { file: 'enemies/sumo_warrior_v2', blade: [0, 0.1] },
  elite: { file: 'enemies/elite_samurai_v2', blade: [0.22, 0.97] },
  shadow_assassin: { file: 'bosses/shadow_assassin_v2', blade: [0.22, 0.79] },
  iron_warlord: { file: 'bosses/iron_warlord_v2', blade: [0.4, 1.76] },
  crimson_blade: { file: 'bosses/crimson_blade_v2', blade: [0.22, 0.97] },
  dragon_general: { file: 'bosses/dragon_general_v2', blade: [0.9, 1.82] },
  lord_akuma: { file: 'bosses/lord_akuma_v2', blade: [0.3, 1.44] },
  villager_elder: { file: 'npc/villager_elder_v2', blade: [0, 0.1] },
  villager_woman: { file: 'npc/villager_woman_v2', blade: [0, 0.1] },
};

// Per-type rig tweaks and stats used by the game.
export const CHARACTER_INFO = {
  hiroshi: { scale: 1, radius: 0.42 },
  samurai: { scale: 1, radius: 0.42 },
  ninja: { scale: 0.97, radius: 0.38 },
  heavy: { scale: 1.12, radius: 0.55 },
  sumo: { scale: 1.22, radius: 0.7 },
  elite: { scale: 1.04, radius: 0.45 },
  villager: { scale: 0.96, radius: 0.38 },
  shadow_assassin: { scale: 1.06, radius: 0.45 },
  iron_warlord: { scale: 1.5, radius: 0.85 },
  crimson_blade: { scale: 1.06, radius: 0.46 },
  dragon_general: { scale: 1.28, radius: 0.7 },
  lord_akuma: { scale: 1.34, radius: 0.72 },
};

// ------------------------------------------------------------------ reading the files
const FACE = 255; // stands for the face atlas where other vertices have a surface layer
const SHEER = { cloth: 1, brocade: 0.8, washi: 1, skin: 0.55, thatch: 0.5, rope: 0.4 }; // lets some sunlight through
const BONE_AT = new Map(BONES.map((b, i) => [b[0], i]));
const models = new Map(); // 'samurai' or 'samurai_low' -> { parts, rest }
const merged = new Map(); // the same plus '@' and the wear stage -> BufferGeometry

// A material is called <surface>|<roughness>|<metalness>|<glow>, optionally with |<first>-<last> for the
// stages of battle wear in which the part is still there.
function readPart(mesh) {
  const at = mesh.geometry.attributes, n = at.position.count, [surface, rough = 1, metal = 0, glow = 0, wear] = mesh.material.name.split('|');
  const face = surface.startsWith('face'), tile = face ? 1 : TILE[surface] || 1, order = mesh.skeleton.bones.map((b) => BONE_AT.get(b.name) ?? 0);
  const p = { n, index: mesh.geometry.index.array.slice(), wear: wear ? wear.split('-').map((v) => parseInt(v, 10)) : null, pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), uv: new Float32Array(n * 2), tint: new Uint8Array(n * 4), surf: new Uint8Array(n * 4), bone: new Uint8Array(n * 4), weight: new Uint8Array(n * 4) };
  const u8 = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  const surf = [face ? FACE : LAYER[surface] ?? 0, u8(rough / 2), u8(metal), u8(face ? SHEER.skin : SHEER[surface] || 0)], gl = u8(parseFloat(glow) / 4);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) {
      p.pos[i * 3 + k] = at.position.getComponent(i, k); p.nor[i * 3 + k] = at.normal.getComponent(i, k);
      p.tint[i * 4 + k] = u8(Math.sqrt(at.color ? at.color.getComponent(i, k) : 1));
    }
    p.tint[i * 4 + 3] = gl; p.surf.set(surf, i * 4);
    p.uv[i * 2] = at.uv.getX(i) / tile; p.uv[i * 2 + 1] = (1 - at.uv.getY(i)) / tile;
    let left = 255;
    for (let k = 3; k >= 0; k--) { p.bone[i * 4 + k] = order[at.skinIndex.getComponent(i, k)]; p.weight[i * 4 + k] = k ? u8(at.skinWeight.getComponent(i, k)) : left; left -= p.weight[i * 4 + k]; }
  }
  return p;
}

handle('char', 5, async (name, onShare) => {
  const low = name.endsWith('_low'), blob = await fetchFile(`assets/models/${CAST[low ? name.slice(0, -4) : name].file}${low ? '_low' : ''}.glb`, onShare);
  const gltf = await gltfLoader().parseAsync(await blob.arrayBuffer(), ''), parts = [], rest = BONES.map((b) => new THREE.Vector3(...b[2]));
  gltf.scene.traverse((o) => {
    if (o.isBone && BONE_AT.has(o.name)) rest[BONE_AT.get(o.name)].copy(o.position);
    if (o.isSkinnedMesh) { parts.push(readPart(o)); o.geometry.dispose(); o.material.dispose(); }
  });
  models.set(name, { parts, rest });
});

const sharedClips = new Map();
handle('anim', 4, async (name, onShare) => {
  const blob = await fetchFile('assets/animations/player/samurai_rig_actions.glb', onShare);
  for (const clip of (await gltfLoader().parseAsync(await blob.arrayBuffer(), '')).animations) {
    // Keep rotations plus the hips position, so each rig keeps its own proportions.
    clip.tracks = clip.tracks.filter((t) => t.name.endsWith('.quaternion') || t.name === 'hips.position');
    sharedClips.set(clip.name, clip);
  }
});
addImage('faces', 'assets/textures/characters/faces.webp');

function geometryOf(key, model, wear) {
  const id = `${key}@${wear}`;
  if (merged.has(id)) return merged.get(id);
  const list = model.parts.filter((p) => !p.wear || (wear >= p.wear[0] && wear <= p.wear[1])), g = new THREE.BufferGeometry();
  const n = list.reduce((s, p) => s + p.n, 0), join = (Type, field, size) => { const out = new Type(n * size); let o = 0; for (const p of list) { out.set(p[field], o); o += p[field].length; } return out; };
  g.setAttribute('position', new THREE.BufferAttribute(join(Float32Array, 'pos', 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(join(Float32Array, 'nor', 3), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(join(Float32Array, 'uv', 2), 2));
  g.setAttribute('aTint', new THREE.BufferAttribute(join(Uint8Array, 'tint', 4), 4, true));
  g.setAttribute('aSurf', new THREE.BufferAttribute(join(Uint8Array, 'surf', 4), 4, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(join(Uint8Array, 'bone', 4), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(join(Uint8Array, 'weight', 4), 4, true));
  const index = new Uint32Array(list.reduce((s, p) => s + p.index.length, 0));
  let o = 0, base = 0;
  for (const p of list) { for (let i = 0; i < p.index.length; i++) index[o + i] = p.index[i] + base; o += p.index.length; base += p.n; }
  g.setIndex(new THREE.BufferAttribute(index, 1));
  merged.set(id, g);
  return g;
}

// ------------------------------------------------------------------ material
const faceTex = { value: null };
function faceTexture() {
  if (!faceTex.value && images.faces) {
    const t = faceTex.value = new THREE.Texture(images.faces);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true;
  }
  return faceTex;
}
let look = { normals: true, wet: false };
// Called when a chapter is built: what its preset and its weather ask of the character material.
export function setCharacterLook(o) { look = { ...look, ...o }; }

function makeMaterial(rim) {
  const uniforms = { uFlash: { value: new THREE.Color(0, 0, 0) }, uRim: { value: new THREE.Color(rim ?? 0x334455).multiplyScalar(0.6 * (look.rim ?? 1)) }, uFaces: faceTexture() };
  const mat = useSurfaces(new THREE.MeshStandardMaterial({ envMapIntensity: 1.15 }), {
    name: 'char', normals: look.normals, wet: look.wet, uniforms,
    vertPars: 'varying float vSheer;', vert: 'vSheer = aSurf.w;',
    fragPars: 'uniform vec3 uFlash, uRim; uniform sampler2D uFaces; varying float vSheer;',
    color: `vec3 faceC = texture2D(uFaces, vSuv).rgb;
        if (vSurf.x > 250.0) { diffuseColor.rgb = faceC * vTint.rgb; sfP = vec4(0.5, 0.5, 0.56, 0.5); }`,
    // A thin bright edge lifts everyone off the background. It's strongest from above, like light from the sky.
    emissive: `{
          vec3 toEye = normalize(vViewPosition);
          float facing = dot(normal, toEye);
          // Stretched cloth under a raised arm can point away from the camera. That's no edge, so it doesn't
          // glow, and it's turned back toward the eye so that it's lit like the cloth around it.
          float fres = pow(1.0 - clamp(facing, 0.0, 1.0), 3.0) * smoothstep(-0.35, -0.02, facing);
          if (facing < 0.0) normal = normalize(normal - 2.0 * facing * toEye);
          float upK = 0.45 + 0.55 * clamp(inverseTransformDirection(normal, viewMatrix).y + 0.4, 0.0, 1.0);
          totalEmissiveRadiance += uRim * fres * upK + uFlash * (0.02 + 0.6 * fres); // a hit lights the edges, not the whole body
        }`,
    back: 'vSheer * 0.55',
  });
  return { mat, uniforms };
}

// ------------------------------------------------------------------ a character in the scene
let clips = null;
const _twist = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
export class CharacterModel {
  // opts.full: the detailed model if it's here, opts.wear: 0..3, opts.seed: which villager.
  constructor(type, opts = {}) {
    this.type = type;
    clips = clips || clipLibrary();
    const who = type === 'villager' ? ((opts.seed || 0) % 2 ? 'villager_woman' : 'villager_elder') : type;
    const key = [opts.full === false ? '' : who, `${who}_low`, who].find((k) => models.has(k));
    if (!key) throw new Error(`The model of ${who} isn't loaded`);
    const model = models.get(key);
    this.root = new THREE.Group();
    this.root.name = `char-${type}`;
    const bones = BONES.map(([name], i) => { const b = new THREE.Bone(); b.name = name; b.position.copy(model.rest[i]); return b; });
    BONES.forEach(([, parent], i) => { if (parent) bones[BONE_AT.get(parent)].add(bones[i]); });
    const { mat, uniforms } = makeMaterial(opts.rim);
    if (key.endsWith('_low')) mat.side = THREE.DoubleSide; // the light models' plates are single sheets
    const mesh = new THREE.SkinnedMesh(geometryOf(key, model, opts.wear || 0), mat);
    mesh.add(bones[0]);
    mesh.updateMatrixWorld(true);
    mesh.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.2);
    this.root.add(mesh);
    this.root.scale.setScalar((CHARACTER_INFO[type] || CHARACTER_INFO.samurai).scale);
    this.mesh = this.animRoot = mesh;
    this.materials = [mat];
    this.uniforms = uniforms;
    this.bones = Object.fromEntries(bones.map((b) => [b.name, b]));
    // The sword trail follows these two points.
    const [base, tip] = CAST[who].blade;
    this.weaponBase = new THREE.Object3D(); this.weaponBase.position.z = base;
    this.weaponTip = new THREE.Object3D(); this.weaponTip.position.z = tip;
    this.bones.weapon.add(this.weaponTip, this.weaponBase);
    this.showOffhand(false);

    this.mixer = new THREE.AnimationMixer(this.animRoot);
    this.actions = new Map();
    this.current = null;
    this.currentName = '';
    this.mixer.addEventListener('finished', (e) => { if (this.onFinished) this.onFinished(e.action.getClip().name); });
    // Secondary motion state for capes and scarves.
    this.capeSwing = 0;
    this.capeLift = 0;
    // Strength of every clip that is playing, and the fade in progress.
    this.mix = new Map();
    this.fade = null;
    // Turning the hips toward the movement, see gait().
    this.twist = 0;
    this.backing = false;
    this.rest = { hips: new THREE.Quaternion(), spine: new THREE.Quaternion(), chest: new THREE.Quaternion(), on: false };
  }

  showOffhand(on) { this.bones.offhand.scale.setScalar(on ? 1 : 0.0001); }

  action(name) {
    let a = this.actions.get(name);
    if (a) return a;
    const clip = (!MADE_HERE.has(name) && sharedClips.get(name)) || clips[name];
    if (!clip) return null;
    a = this.mixer.clipAction(clip);
    if (!LOOPING.has(name)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
    this.actions.set(name, a);
    return a;
  }

  // Cross-fade to a clip. Re-playing the current one-shot clip restarts it when restart is set.
  play(name, { fade = 0.15, speed = 1, restart = false } = {}) {
    const next = this.action(name);
    if (!next) return null;
    const prev = this.current;
    if (prev === next && !restart) { next.timeScale = speed; return next; }
    // From walking to running and back: carry on with the same foot.
    const step = GAITS[name] && GAITS[this.currentName] && prev ? prev.time / prev.getClip().duration : 0;
    // Every clip fades from the strength it has right now. (crossFadeTo starts at full strength, so a
    // fade that interrupts another one makes the old pose jump back for a moment.)
    const has = this.mix.get(next) || 0;
    if (!has || restart || !LOOPING.has(name)) { next.reset(); next.time = step * next.getClip().duration; }
    next.enabled = true;
    next.timeScale = speed;
    this.fade = { t: 0, time: prev && prev !== next ? fade : 0, from: new Map(this.mix), next, has };
    this.fade.from.delete(next);
    this.mix.set(next, has);
    next.play();
    this._blend(0);
    this.current = next;
    this.currentName = name;
    return next;
  }

  _blend(dt) {
    const f = this.fade;
    if (!f) return;
    f.t += dt;
    const k = f.time > 0 ? Math.min(1, f.t / f.time) : 1;
    for (const [a, w] of f.from) {
      if (k >= 1) { a.stop(); this.mix.delete(a); } else { a.setEffectiveWeight(w * (1 - k)); this.mix.set(a, w * (1 - k)); }
    }
    const w = f.has + (1 - f.has) * k;
    f.next.setEffectiveWeight(w);
    this.mix.set(f.next, w);
    if (k >= 1) this.fade = null;
  }

  // Normalised progress (0..1) and time of the current clip.
  get time() { return this.current ? this.current.time : 0; }
  get duration() { return this.current ? this.current.getClip().duration : 1; }

  flash(color, amount) {
    this.uniforms.uFlash.value.copy(color).multiplyScalar(amount);
  }
  setRim(hex, strength = 0.6) {
    this.uniforms.uRim.value.set(hex).multiplyScalar(strength * (look.rim ?? 1));
  }

  // Walks and runs keep pace with the ground. When someone moves another way than they face (circling
  // a locked enemy, backing off), the hips turn toward the movement and the legs step backwards if needed.
  // drift: angle between facing and movement; pace: real speed over the speed of a scale-1 character.
  gait(dt, pace, drift) {
    const made = GAITS[this.currentName];
    let aim = 0;
    if (made && pace > 0.3) {
      if (this.backing ? Math.abs(drift) < 1.35 : Math.abs(drift) > 1.8) this.backing = !this.backing;
      if (this.backing) drift -= Math.sign(drift) * Math.PI;
      aim = Math.max(-1.3, Math.min(1.3, drift));
      this.current.timeScale = Math.max(0.5, Math.min(1.7, pace / made)) * (this.backing ? -1 : 1);
    } else this.backing = false;
    this.twist += (aim - this.twist) * Math.min(1, dt * 9);
  }
  // The foot that lands next: 0 left, 1 right; -1 when not walking or running.
  get footfall() { return GAITS[this.currentName] ? Math.floor((this.time / this.duration) * 2) % 2 : -1; }

  _turnHips() {
    const B = this.bones, r = this.rest;
    r.hips.copy(B.hips.quaternion); r.spine.copy(B.spine.quaternion); r.chest.copy(B.chest.quaternion);
    r.on = Math.abs(this.twist) > 0.01;
    if (!r.on) return;
    B.hips.quaternion.premultiply(_twist.setFromAxisAngle(UP, this.twist));
    _twist.setFromAxisAngle(UP, -this.twist * 0.4);
    B.spine.quaternion.premultiply(_twist);
    B.chest.quaternion.premultiply(_twist);
  }

  update(dt, speed = 0, turn = 0) {
    // The mixer only writes what changed, so the turned hips are put back first.
    if (this.rest.on) { const B = this.bones, r = this.rest; B.hips.quaternion.copy(r.hips); B.spine.quaternion.copy(r.spine); B.chest.quaternion.copy(r.chest); }
    this._blend(dt);
    this.mixer.update(dt);
    this._turnHips();
    // Cape follows movement: lifts with speed, sways with turning.
    if (this.bones.cape1) {
      const t = performance.now() * 0.001;
      this.capeLift += ((-Math.min(speed, 9) * 0.09) - this.capeLift) * Math.min(1, dt * 5);
      this.capeSwing += ((-turn * 0.25) - this.capeSwing) * Math.min(1, dt * 4);
      const flutter = Math.sin(t * (6 + speed)) * 0.05 * (0.3 + speed * 0.1);
      this.bones.cape1.rotation.set(-0.12 + this.capeLift, 0, this.capeSwing);
      this.bones.cape2.rotation.set(0.1 + this.capeLift * 0.5 + flutter, 0, this.capeSwing * 0.6);
      this.bones.cape3.rotation.set(0.1 + this.capeLift * 0.3 - flutter, 0, this.capeSwing * 0.4);
    }
  }

  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.animRoot);
    for (const m of this.materials) m.dispose();
    this.mesh.skeleton.dispose(); // its bone matrices are a texture
    this.root.removeFromParent();
  }
}
