// Everything that is drawn: renderer, light, snow, forest, sky, weather and effects. The game tells it
// where things are in the course's own metres; the view keeps the numbers small for the graphics card
// by moving its zero point down the mountain every kilometre.
import * as THREE from 'three';
import { SHADOW_BOX } from '../effects/softshadows.js';
import { SHADOWS, TEXTURES, EFFECTS, PIXEL_RATIO } from './config.js';
import { clamp, damp, lerp, isTouchDevice } from './utils.js';
import { setAnisotropy } from './assets.js';
import { G, dropMaterials } from '../effects/shading.js';
import { PostFX } from '../effects/postfx.js';
import { Mirror } from '../effects/mirror.js';
import { Terrain } from '../generation/terrain.js';
import { Scatter } from '../generation/scatter.js';
import { Sky, MOODS } from '../weather/sky.js';
import { Powder, Snowfall } from '../effects/powder.js';
import { Trail } from '../effects/trail.js';
import { Cameras } from './camera.js';

const REBASE = 1024, FOG_FADE = 0.0006;

export class View {
  constructor(host) {
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', alpha: false })); host.appendChild(r.domElement); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.info.autoReset = false; r.setClearColor(0x9fb8d4);
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(58, 1, 0.25, 3600); this.cams = new Cameras(this.camera); this.sky = new Sky(this.scene, r); this.terrain = new Terrain(this.scene); this.scatter = new Scatter(this.scene); this.powder = new Powder(this.scene); this.snow = new Snowfall(this.scene); this.trail = new Trail(this.scene); this.post = new PostFX(r, this.scene, this.camera); this.post.sunDir = G.uSunDir.value; this.mirror = new Mirror(r, this.scene);
    this.fill = new THREE.DirectionalLight(0xdfeaff, 0); this.scene.add(this.fill, this.fill.target); // a soft light on the rider's face in the menus
    this.origin = { y: 0, s: 0 }; this.time = 0; this.resolution = 1; this.off = { x: 0, y: 0, tx: 0, ty: 0 }; this.mood = { a: 'morning', b: 'morning', t: 0 }; this.dir = new THREE.Vector3(); this.wind = new THREE.Vector3(); this.lost = false; this.hemi = this.sky.hemi;
    r.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; }); r.domElement.addEventListener('webglcontextrestored', () => { this.lost = false; this.baked = null; this.sky.restore(); }); window.addEventListener('resize', () => this.resize()); window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250));
  }
  configure(gfx, preset) {
    const r = this.renderer, was = this.gfx; this.gfx = { ...gfx }; this.preset = preset; const sh = SHADOWS[gfx.shadows], tx = TEXTURES[gfx.textures], fx = (this.fx = EFFECTS[gfx.effects]); if (was && was.textures !== gfx.textures) { dropMaterials(); this.scatter.key = null; }
    setAnisotropy(Math.min(tx.anisotropy, r.capabilities.getMaxAnisotropy())); G.uGlint.value = fx.glints ? 1 : 0; G.uPlain.value = gfx.post ? 0 : 1; const light = this.sky.sun, on = sh.size > 0; light.castShadow = on; const type = sh.soft ? THREE.BasicShadowMap : THREE.PCFShadowMap;
    if (on) { const half = sh.soft ? SHADOW_BOX.half : sh.half, c = light.shadow.camera; Object.assign(c, { left: -half, right: half, top: half, bottom: -half, near: SHADOW_BOX.near, far: SHADOW_BOX.far }); c.updateProjectionMatrix(); this.half = half; light.shadow.radius = 2.4; if (light.shadow.mapSize.x !== sh.size) { light.shadow.mapSize.set(sh.size, sh.size); light.shadow.map?.dispose(); light.shadow.map = null; } }
    if (r.shadowMap.type !== type || (was && (was.shadows === 'off') !== !on)) { r.shadowMap.type = type; light.shadow.map?.dispose(); light.shadow.map = null; this.scene.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; }); }
    G.uShadeFar.value.set(on ? this.half * 0.95 : -2, on ? this.half * 1.35 : -1); this.terrain.configure(gfx); this.terrain.budget = gfx.terrain < 0.7 ? 1.5 : 2.2; this.scatter.configure(gfx); this.sky.configure(gfx); this.powder.configure(gfx); this.snow.configure(gfx);
    this.post.configure({ post: gfx.post, bloom: gfx.bloom, ao: gfx.ao, rays: gfx.rays, blur: gfx.blur, samples: gfx.aa === 'msaa' ? 4 : 0 }); this.post.setBloom({ strength: 0.62, threshold: 1.25 }); this.post.sun = on && sh.soft ? light : null; this.mirror.configure(gfx.mirror); this.resize();
  }
  resize() {
    if (!this.gfx) return; const w = window.innerWidth, h = window.innerHeight, dpr = Math.min(window.devicePixelRatio || 1, PIXEL_RATIO[this.preset] || 1.5, isTouchDevice() ? 1.6 : 2); this.renderer.setPixelRatio(dpr * this.resolution * (this.userScale || 1)); this.renderer.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.post.setSize(); this._offset();
  }
  // Moves the picture sideways or up, so that the menus leave room for what they show.
  offset(x, y) { this.off.tx = x; this.off.ty = y; }
  _offset() { const w = window.innerWidth, h = window.innerHeight, o = this.off; if (Math.abs(o.x) + Math.abs(o.y) < 0.002) { if (this.camera.view) this.camera.clearViewOffset(); } else this.camera.setViewOffset(w, h, -o.x * w, -o.y * h, w, h); }

  // ---------------------------------------------------------------- Places
  toScene(out, x, y, s) { return out.set(x, y - this.origin.y, -(s - this.origin.s)); }
  setCourse(course, s = 0) { this.course = course; this.origin.s = Math.floor(s / REBASE) * REBASE; this.origin.y = course.base(this.origin.s); this.terrain.origin = this.origin; this.scatter.origin = this.origin; this.terrain.setCourse(course, G.uSunDir.value); this.scatter.reset(); this.powder.clear(); this.trail.clear(); this.post.cut = true; }
  rebase(s) { const next = Math.floor(s / REBASE) * REBASE; if (next === this.origin.s || s - next < 40) return; const y = this.course.base(next), dy = this.origin.y - y, dz = next - this.origin.s; this.origin.s = next; this.origin.y = y; this.terrain.setOrigin(this.origin); this.scatter.tick = 0; this.powder.shift(dy, dz); this.snow.shift(dy, dz); this.trail.shift(dy, dz); this.cams.shift(dy, dz); this.post.shift(dy, dz); this.jumped = true; }

  // ---------------------------------------------------------------- Light and weather
  setMood(a, b = a, t = 0) { if (a !== this.mood.a && a !== this.mood.b) this.sky.clouds.redraw(); this.mood = { a, b, t }; }
  light(weather, dt = 0) {
    const m = this.mood, w = weather.now; this.sky.set(m.a, m.b, m.t, w.storm, w.fog); const key = `${m.t > 0.5 ? m.b : m.a}|${w.storm > 0.6 ? 2 : w.storm > 0.2 ? 1 : 0}`; if (this.baked !== key) { this.baked = key; this.sky.bake(); } this.renderer.toneMappingExposure = this.sky.now.exp; this.post.setGrade(this.sky.now.grade); this.post.raysK = 0.42 * (1 - w.storm * 0.85) * (this.sky.now.night ? 0.6 : 1); G.uWind.value.set(weather.x, 0, weather.z); this.wind.copy(G.uWind.value);
  }

  // focus: the place the shadows are sharp around. ms: time for building snow
  draw(dt, course, focus, focusS, weather, ms) {
    if (this.lost) return; this.time += dt; G.uTime.value = this.time; G.uBase.value = -(this.origin.s % 8192); const cam = this.camera, o = this.off; if (Math.abs(o.x - o.tx) + Math.abs(o.y - o.ty) > 0.001) { o.x = damp(o.x, o.tx, 4, dt); o.y = damp(o.y, o.ty, 4, dt); this._offset(); }
    this.terrain.update(focusS, ms); G.uFog.value.y = focus.y - 118 - (1 - weather.now.storm) * 34; G.uFog.value.z = 0.012; this.sky.follow(cam, G.uFog.value.y + 6);
    const L = this.sky.sun, d = G.uSunDir.value; if (L.castShadow) { const tx = (this.half * 2) / L.shadow.mapSize.x, f = this.dir; f.copy(focus); cam.getWorldDirection(_d); f.x += _d.x * this.half * 0.55; f.z += _d.z * this.half * 0.55; f.y += _d.y * this.half * 0.4; _r.crossVectors(_up, d).normalize(); _u.crossVectors(d, _r); const a = Math.round(f.dot(_r) / tx) * tx, b = Math.round(f.dot(_u) / tx) * tx, c = f.dot(d); L.target.position.set(0, 0, 0).addScaledVector(_r, a).addScaledVector(_u, b).addScaledVector(d, c); L.position.copy(L.target.position).addScaledVector(d, 110); } else { L.target.position.copy(focus); L.position.copy(focus).addScaledVector(d, 100); } L.target.updateMatrixWorld();
    cam.getWorldDirection(_d); const len = Math.hypot(_d.x, _d.z) || 1; _d.x /= len; _d.z /= len; this.scatter.riderS = focusS; const half = Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect) + Math.abs(o.x) * 0.8; this.scatter.update(course, cam.position, _d, half, this.time, this.jumped); this.jumped = false;
    this.snow.update(dt, this.wind, weather.now.fall, this.cams.vel, weather.now.flakes, this.hemi); this.powder.grade = (course.base(focusS) - course.base(focusS + 10)) / 10; this.powder.flush(this.hemi); this.trail.flush(); this.renderer.info.reset(); this.sky.render(dt, this.wind); this.mirror.render(dt, cam, course, focusS, this.origin, this.sky.sun, [this.powder.mesh, this.powder.clouds?.mesh, this.snow.mesh, this.trail.mesh]); this.post.sunCol.setFromColor(G.uSunCol.value); this.post.render(dt); this.calls = this.renderer.info.render.calls; this.triangles = this.renderer.info.render.triangles;
  }
}
const _d = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
export { MOODS };
