// Everything that is drawn: the renderer, the light, the world and the effects, in the right order.
// The game thinks in metres of the endless world. The scene's zero point follows the player in steps of 2 km, so
// that the numbers the graphics card works with stay small however far the robot walks.
import * as THREE from 'three';
import { DETAIL, PIXEL_RATIO, PRESET_ORDER, SHADOWS, WORLD } from '../config.js';
import { clamp, damp, isTouchDevice, lerp } from './utils.js';
import { setAnisotropy } from './assets.js';
import { G, makeNoiseMaps } from '../effects/shading.js';
import { setShadows } from '../effects/softshadows.js';
import { PostFX } from '../effects/postfx.js';
import { InteractionField } from '../effects/InteractionField.js';
import { Particles } from '../effects/Particles.js';
import { Airborne } from '../effects/Airborne.js';
import { ChunkManager } from '../world/ChunkManager.js';
import { Terrain } from '../world/Terrain.js';
import { GrassSystem } from '../world/GrassSystem.js';
import { Scatter } from '../world/Scatter.js';
import { Wildlife } from '../world/Wildlife.js';
import { Ufos } from '../world/Ufos.js';
import { Environment } from '../world/Environment.js';
import { CameraRig } from './Camera.js';

const _d = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _f = new THREE.Vector3();

export class Renderer {
  constructor(host) {
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', alpha: false }));
    r.debug.checkShaderErrors = /[?&]debug\b/.test(location.search); // asking the graphics card for errors makes it wait. index.html?debug shows them
    host.appendChild(r.domElement);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.BasicShadowMap; // plain depth: softened in effects/softshadows.js, and also read by the grass
    r.info.autoReset = false;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, 1, 0.1, 6000);
    this.rig = new CameraRig(this.camera);
    this.origin = { x: 0, z: 0 };
    this.time = 0;
    this.scale = 1; // lowered step by step when frames are slow
    this.off = { x: 0, y: 0, tx: 0, ty: 0 };
    this.chunks = new ChunkManager(r);
    this.lost = false;
    r.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    r.domElement.addEventListener('webglcontextrestored', () => { this.lost = false; makeNoiseMaps(r); this.chunks.restore(); this.env.restore(); this.field.size = 0; this.field.configure(this.fieldSize); });
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250));
  }
  // The parts of the scene are made at the first configure(), because their shaders depend on the kind of shadows
  _make() {
    const s = this.scene, r = this.renderer;
    makeNoiseMaps(r);
    this.env = new Environment(s, r);
    this.terrain = new Terrain(s);
    this.grass = new GrassSystem(s);
    this.scatter = new Scatter(s);
    this.wildlife = new Wildlife(s);
    this.ufos = new Ufos(s);
    this.particles = new Particles(s);
    this.airborne = new Airborne(s);
    this.field = new InteractionField(r);
    this.post = new PostFX(r, s, this.camera);
    this.post.sunDir = G.uSunDir.value;
    this.post.setBloom({ strength: 0.5, threshold: 1.2 });
    this.fill = new THREE.DirectionalLight(0xe8f1ff, 0); // a soft light on the robot in the workshop
    s.add(this.fill, this.fill.target);
  }
  configure(gfx, preset) {
    const r = this.renderer, was = this.gfx, sh = SHADOWS[gfx.shadows], on = sh.size > 0, detail = DETAIL[gfx.detail], changed = !was || was.shadows !== gfx.shadows;
    this.gfx = { ...gfx };
    this.preset = preset;
    if (changed) setShadows(!!sh.soft, sh.half || 20);
    if (!this.env) this._make();
    setAnisotropy(Math.min({ low: 2, medium: 4, high: 8 }[gfx.textures], r.capabilities.getMaxAnisotropy()));
    const sun = this.env.sun;
    sun.castShadow = on;
    if (on) {
      this.half = sh.half;
      Object.assign(sun.shadow.camera, { left: -sh.half, right: sh.half, top: sh.half, bottom: -sh.half, near: 1, far: 150 });
      sun.shadow.camera.updateProjectionMatrix();
      if (sun.shadow.mapSize.x !== sh.size) { sun.shadow.mapSize.set(sh.size, sh.size); this._dropShadow(); }
    } else this._dropShadow();
    G.uShadowOn.value = 0;
    this.env.configure(gfx);
    this.env.clouds.redraw();
    this.terrain.configure(detail.ground, gfx.textures);
    this.grass.configure(gfx);
    this.scatter.configure(detail, gfx.textures);
    this.particles.configure(gfx.particles);
    this.fieldSize = gfx.anim === 'full' ? 512 : 256;
    this.field.configure(this.fieldSize);
    this.life = detail.life;
    this.wildlife.configure(detail.life, detail.scatter);
    this.ufos.configure(gfx);
    this.post.configure({ ...gfx, samples: gfx.aa === 'msaa' ? 4 : 0, fxaa: gfx.aa === 'fxaa' });
    this.post.sun = on && sh.soft ? sun : null;
    if (changed && was) this.scene.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; });
    this.resize();
  }
  _dropShadow() { const s = this.env.sun.shadow; s.map?.dispose(); s.map = null; }
  resize() {
    if (!this.gfx) return;
    const w = window.innerWidth, h = window.innerHeight, dpr = Math.min(window.devicePixelRatio || 1, PIXEL_RATIO[this.preset] || 1.5, isTouchDevice() ? 1.6 : 2);
    this.renderer.setPixelRatio(dpr * this.scale * this.gfx.scale);
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.post.setSize();
    if (this.off.menu) this.offsetMenu();
    this._offset();
  }
  // Moves the picture sideways or up, so that menus leave room for the robot. In shares of the screen.
  offset(x, y = 0) { this.off.tx = x; this.off.ty = y; this.off.menu = false; }
  // Beside the main menu and the splash. On a phone the menu covers more of the screen, so the robot stands farther right.
  // wide: a gag that needs more room on the right.
  offsetMenu(wide = false) {
    const w = window.innerWidth, h = window.innerHeight;
    this.offset(w <= h ? 0 : h <= 480 && !wide ? 0.25 : 0.17);
    this.off.menu = true; // worked out again when the screen turns
  }
  _offset() {
    const w = window.innerWidth, h = window.innerHeight, o = this.off;
    if (Math.abs(o.x) + Math.abs(o.y) < 0.002) { if (this.camera.view) this.camera.clearViewOffset(); } else this.camera.setViewOffset(w, h, -o.x * w, -o.y * h, w, h);
  }

  // ---------------------------------------------------------------- Places
  setSeed(seed) { this.chunks.setSeed(seed); this.scatter.key = ''; this.particles.clear(); this.field.clear(); this.wildlife?.reset(); this.rig.fresh = true; this.post.cut = true; }
  // Moves the zero point when the player is far from it. Returns how much everything in the scene moves, or null.
  rebase(x, z, force = false) {
    const S = WORLD.rebase, o = this.origin;
    if (!force && Math.abs(x - o.x) < S * 0.6 && Math.abs(z - o.z) < S * 0.6) return null;
    const nx = Math.round(x / S) * S, nz = Math.round(z / S) * S, dx = o.x - nx, dz = o.z - nz;
    if (!dx && !dz) return null;
    this.origin = { x: nx, z: nz };
    this.scatter.setOrigin(this.origin);
    this.particles.shift(dx, dz);
    this.field.shift(dx, dz);
    this.rig.shift(dx, dz);
    this.post.shift(dx, dz);
    return { dx, dz };
  }

  // ---------------------------------------------------------------- One picture
  // o: { focus (Vector3: the robot in the scene), x, z (the robot in the world), weather, wind, ground(x, z), speed, dof, shop, ufos (from UfoVisit, in Zen Mode) }
  draw(dt, o) {
    if (this.lost) return;
    const r = this.renderer, cam = this.camera, w = o.weather, L = this.env.sun, off = this.off;
    this.time += dt;
    G.uTime.value = this.time % 3600;
    if (Math.abs(off.x - off.tx) + Math.abs(off.y - off.ty) > 0.001) { off.x = damp(off.x, off.tx, 4, dt); off.y = damp(off.y, off.ty, 4, dt); this._offset(); }
    G.uEye.value.set(o.focus.x, o.focus.z);
    G.uSee.value.set(o.focus.x, o.focus.y + 0.62, o.focus.z, damp(G.uSee.value.w, o.shop || o.keepClear ? 1 : 0, 5, dt));

    // light and sky
    const m = w.mood(), env = this.env;
    env.bolt = w.flash;
    if (w.flash > 0.01) env.u.uBoltDir.value.set(Math.sin(w.boltAngle), 0.14, Math.cos(w.boltAngle)).normalize();
    env.set(m.a, m.b, m.t, w.now);
    env.bake(`${m.a}${Math.round(m.t * 10)}|${Math.round(w.now.gloom * 5)}|${Math.round(w.snow * 3)}`);
    r.toneMappingExposure = env.now.exp;
    this.post.setGrade(env.now.grade);
    this.post.raysK = 0.4 * (1 - w.now.gloom * 0.8) * env.now.rays;
    env.follow(cam);
    this._shadow(L, o.focus);

    // how much blur: only speed, and never while something in the foreground is in focus
    this.post.speed = clamp((o.speed || 0) / 9, 0, 0.8);
    this.post.focus = this.gfx.dof && this.gfx.post && o.dof ? cam.position.distanceTo(_f.copy(o.focus).setY(o.focus.y + 0.9)) : 0;
    this.post.aperture = o.dof || 0;
    this.fill.intensity = damp(this.fill.intensity, o.shop ? 1.1 : 0, 5, dt);
    if (this.fill.intensity > 0.01) { this.fill.position.copy(cam.position).add(_d.set(0, 1.6, 0)); this.fill.target.position.copy(o.focus).setY(o.focus.y + 0.9); this.fill.target.updateMatrixWorld(); }

    this.terrain.update(cam.position, this.gfx.distance);
    this.grass.update(cam, this.chunks, this.origin);
    this.scatter.update(cam, this.chunks, o.focus);
    if (o.robot) this.wildlife.update(dt, { robot: o.robot, origin: this.origin, chunks: this.chunks, stones: this.scatter.stones, camera: cam, weather: w.now, night: w.night, hide: o.shop });
    if (o.ufos) this.ufos.update(o.ufos, { origin: this.origin, camera: cam, night: env.now.night, gloom: w.now.gloom });
    this.particles.update(dt, o.ground);
    this.airborne.update(dt, this.gfx.weather, this.life, w.now, env.now.night, this.rig.vel, o.focus);
    r.info.reset();
    env.render(dt, { x: o.wind.x * o.wind.strength, z: o.wind.z * o.wind.strength });
    this.post.sunCol.setFromColor(G.uSunCol.value);
    this.post.render(dt);
    this.calls = r.info.render.calls;
    this.triangles = r.info.render.triangles;
  }
  // The shadows cover a square around the robot, a little ahead of the camera. It moves in whole pixels of the map.
  _shadow(L, focus) {
    const d = G.uSunDir.value;
    if (!L.castShadow) { L.target.position.copy(focus); L.position.copy(focus).addScaledVector(d, 75); L.target.updateMatrixWorld(); return; }
    this.camera.getWorldDirection(_d);
    _f.copy(focus);
    _f.x += _d.x * this.half * 0.45;
    _f.z += _d.z * this.half * 0.45;
    const t = (this.half * 2) / L.shadow.mapSize.x;
    _r.crossVectors(_up, d).normalize();
    _u.crossVectors(d, _r);
    const a = Math.round(_f.dot(_r) / t) * t, b = Math.round(_f.dot(_u) / t) * t, c = _f.dot(d);
    L.target.position.set(0, 0, 0).addScaledVector(_r, a).addScaledVector(_u, b).addScaledVector(d, c);
    L.position.copy(L.target.position).addScaledVector(d, 75);
    L.target.updateMatrixWorld();
    const map = L.shadow.map?.depthTexture;
    if (map) { G.tShadow.value = map; G.uShadowM.value = L.shadow.matrix; G.uShadowOn.value = 1; }
  }

  // ---------------------------------------------------------------- Keeping up
  // Called with the real time of every frame while a game runs. Lowers the resolution in steps when frames stay
  // slow, and gives it back when there is room. Returns 'lower' when even the lowest step isn't enough.
  measure(ms, limit) {
    if (!(ms > 0) || ms > 400) return null;
    this.avg = damp(this.avg ?? ms, ms, 1.2, ms / 1000);
    this.sinceStep = (this.sinceStep || 0) + ms / 1000;
    const slow = limit ? Math.max(1000 / limit + 5, 24) : isTouchDevice() ? 30 : 23, fast = limit ? 1000 / limit + 1.5 : 15;
    if (this.sinceStep < 3.5) return null;
    if (this.avg > slow) {
      this.sinceStep = 0;
      if (this.scale > 0.61) { this.scale = Math.max(0.6, this.scale - 0.13); this.resize(); return 'step'; }
      return 'lower';
    }
    if (this.avg < fast && this.scale < 1 && this.sinceStep > 20) { this.sinceStep = 0; this.scale = Math.min(1, this.scale + 0.1); this.resize(); }
    return null;
  }
  // The next preset down, or null
  static below(preset) { const i = PRESET_ORDER.indexOf(preset); return i > 0 ? PRESET_ORDER[i - 1] : null; }
}
