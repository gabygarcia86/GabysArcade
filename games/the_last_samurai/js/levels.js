// Level loading and unloading, plus the builder API ("L") that each level file uses to lay out
// its paths, props, enemies, collectibles, puzzles and exits. Static props are batched into a
// few merged meshes per area; repeated vegetation is instanced; everything is disposed on unload.
import * as THREE from 'three';
import { Batch, Prefab, Props, Fade, makeEnvMaterials, terrainMaterial, buildTerrain, bambooGeometry, instancedChunks, grassGeometry, partGeometry, TUFT, dress, groundNormal, partOf, beamBox, Shared, col } from './environments.js';
import { buildSky, buildMountains, lightShafts, setFog } from './atmosphere.js';
import { FireField, SmokeField } from './fire.js';
import { FxUniforms, readyFx, exitGate } from './fx.js';
import { haloTexture } from './powerups.js';
import { makeWaterMaterial, waterSurface, waterfallMesh } from './water.js';
import { kitGeometry, kitPiece } from './kit.js';
import { need, useSurfaceSize } from './assets.js';
import { menuNeeds, levelNeeds } from './needs.js';
import { detail } from './config.js';
import { Boss, bossInfo } from './bosses.js';
import { setCharacterLook } from './models.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, clamp, lerp, smoothstep } from './utils.js';
import { LEVELS } from './levels/index.js';
import { SCROLLS } from './story.js';

const _v = new THREE.Vector3();

// Buildings stand on level ground: half width, half depth and how far the ground takes to rejoin the hill.
const LEVEL_GROUND = {
  house: (o) => [(o.w || 6) / 2 + 0.6, (o.d || 5) / 2 + 0.6],
  temple: (o) => [(o.w || 14) / 2 + 1.6, (o.d || 10) / 2 + 1.6],
  pagoda: (o) => [(o.base || 7) / 2 + 1, (o.base || 7) / 2 + 1],
  bellTower: () => [2.2, 2.2],
  shrine: () => [0.8, 0.8, 2],
  castleKeep: (o) => [12 * (o.size || 1), 10 * (o.size || 1), 8],
};
// Walls and cliffs start at the lowest ground along their length, so that no end hangs in the air.
const LOWEST_GROUND = {
  castleWall: (o) => [(o.len || 12) / 2, 1.5],
  cliff: (o) => [(o.length || 12) / 2, 1.6],
};

export class LevelManager {
  constructor(game) {
    this.game = game;
    this.def = null;
    this.interactables = [];
    this.lightSpots = [];
    this.fireSpots = [];
    this.waterSpots = [];
    this.traps = [];
    this.gates = [];
    this.bells = [];
    this.lockMeshes = new Map();
    this.waters = [];
    this.koiFish = [];
    this.exit = null;
  }

  get count() { return LEVELS.length; }
  getDef(i) { return LEVELS[i - 1]; }

  // ---------------------------------------------------------------- load
  // Resolves when everything that the scene is made of is here. onProgress(0..1).
  async fetch(index, opts = {}, onProgress = null) {
    const s = this.game.save.settings, D = detail(s);
    useSurfaceSize(D.texture, D.anisotropy);
    await need(opts.menu ? menuNeeds(index) : levelNeeds(index, s), onProgress);
  }

  async load(index, opts = {}) {
    const g = this.game;
    await this.fetch(index, opts);
    this.unload();
    const def = LEVELS[index - 1];
    this.def = def;
    this.index = index;
    g.levelIndex = index;
    g.levelDef = def;
    const group = new THREE.Group();
    group.name = `level-${index}`;
    g.levelGroup = group;
    g.scene.add(group);
    const world = g.world;
    world.surfaceDefault = def.surface || 'dirt';
    const A = def.atmosphere;
    const settings = g.save.settings;
    const D = detail(settings);
    this.detail = D;
    const mats = makeEnvMaterials({ wet: A.wet ? (A.wet === true ? 1 : A.wet) : 0, glowBoost: A.glowBoost, cover: def.cover, detail: D });
    this.mats = mats;
    g.destructibles.setMaterials(mats, D.models === 'high');
    const batch = new Batch(mats, 40, index * 13);
    batch.full = D.models === 'high';
    this.batch = batch;
    this.fires = [];
    this.smokes = [];
    this.instanced = [];
    this.interactables = [];
    this.lightSpots = [];
    this.waterSpots = [];
    this.traps = [];
    this.gates = [];
    this.bells = [];
    this.waters = [];
    this.encounterDefs = [];
    this.koiFish = [];
    this.bossCfg = null;
    this.exit = null;
    this.start = { x: 0, z: 0, yaw: 0 };
    this.collectTotal = 0;
    this.enemyTotal = 0;
    this.footprints = null;
    this.flags = {};
    const r = rng(index * 101);
    const L = this._builder(r, batch, mats, opts);
    def.build(L);
    // Later paths and clearings can change the ground under something placed earlier. A chest once
    // ended up buried that way, so everything is put on the finished ground here.
    g.destructibles.settle();
    g.powerups.settle();

    // Terrain, with damp banks along the water.
    const b = this._bounds(70);
    const terrain = buildTerrain(world, b, {
      res: D.terrain, layers: def.groundColor, material: terrainMaterial(def.ground, D, { wet: !!A.wet, cover: def.cover }),
      waters: this.waters.filter((w) => w.userData.box).map((w) => w.userData.box),
    });
    group.add(terrain);
    this.terrain = terrain;

    // Static batch.
    group.add(batch.build(settings.shadows !== 'off'));

    // Instanced vegetation.
    this._groundCover(def, D, settings);
    for (const m of this.instanced) group.add(m);

    // Fire and smoke fields.
    if (this.fires.length) { const f = new FireField(this.fires); group.add(f.mesh); this.fireField = f; }
    if (this.smokes.length) { const s = new SmokeField(this.smokes, A.smokeColor || 0x2a2624); group.add(s.mesh); }

    // Sky, mountains and image-based lighting.
    const sky = buildSky(A.sky, D.sky);
    this.sky = sky;
    group.add(sky);
    const center = new THREE.Vector3((b.minX + b.maxX) / 2, 0, (b.minZ + b.maxZ) / 2);
    if (A.mountains !== false) group.add(buildMountains(center, A.mountains || {}, A.sky, A.fog.color, D.models === 'high' ? 1 : 0.6));
    this._applyAtmosphere(A);

    // Snow footprints.
    if (def.surface === 'snow') {
      const fg = new THREE.PlaneGeometry(0.18, 0.32);
      fg.rotateX(-Math.PI / 2);
      this.footprints = new THREE.InstancedMesh(fg, new THREE.MeshStandardMaterial({ color: 0xb8c4d4, roughness: 1, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 240);
      this.footprints.count = 0;
      this.footprints.frustumCulled = false;
      this.fpIndex = 0;
      group.add(this.footprints);
    }

    // Exit beacon.
    if (this.exit) this._buildExit();

    // Player.
    setCharacterLook({ normals: D.normals, wet: !!A.wet, rim: A.rim ?? 1 });
    if (!opts.menu) {
      g.createPlayer(index);
      g.player.place(this.start.x, this.start.z, this.start.yaw);
      g.cam.snapBehind(this.start.yaw);
    }

    // Enemies and encounters.
    g.enemies.maxTokens = def.maxAttackers || (index <= 2 ? 2 : index <= 6 ? 3 : 4);
    if (!opts.menu) {
      for (const cfg of this.encounterDefs) {
        const enc = g.enemies.addEncounter(cfg);
        enc.prepare();
        for (const w of cfg.waves) this.enemyTotal += w.length;
      }
      if (this.bossCfg) this.enemyTotal += 1;
      for (const v of this.villagers || []) {
        const e = g.enemies.create('villager', { seed: v.seed });
        e.spawn(v.x, v.z, v.yaw || 0, 'placed');
        e.fleeTo = v.to;
        e.def = { ...e.def };
      }
    }

    // Weather, audio.
    g.weather.setup(A.weather || {}, settings.particles);
    if (!opts.menu) {
      g.audio.setAmbience(def.ambience || []);
      g.audio.setMusic(def.music || `level${index}`);
    }
    g.particles.setHeightFn((x, z) => world.height(x, z));
    if (opts.menu) this.menuFocus = def.menuFocus ? new THREE.Vector3(...def.menuFocus) : new THREE.Vector3(this.start.x, world.height(this.start.x, this.start.z), this.start.z);
    // Compile shaders up front so the first fight doesn't hitch.
    try { g.renderer.compile(g.scene, g.camera); } catch (e) { /* not fatal */ }
  }

  _bounds(margin) {
    const w = this.game.world;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const s of w.segments) {
      minX = Math.min(minX, s.ax, s.bx); maxX = Math.max(maxX, s.ax, s.bx);
      minZ = Math.min(minZ, s.az, s.bz); maxZ = Math.max(maxZ, s.az, s.bz);
    }
    for (const a of w.areas) {
      minX = Math.min(minX, a.x - a.r); maxX = Math.max(maxX, a.x + a.r);
      minZ = Math.min(minZ, a.z - a.r); maxZ = Math.max(maxZ, a.z + a.r);
    }
    return { minX: minX - margin, maxX: maxX + margin, minZ: minZ - margin, maxZ: maxZ + margin };
  }

  applyDrawDistance() {
    const g = this.game, k = g.save.settings.drawDistance ?? 1;
    g.scene.fog.density = g.baseFogDensity = this.def.atmosphere.fog.density * (1.15 - 0.15 * k);
    const reach = 34 + 30 * k;
    Fade.value.set(reach * 0.7, reach);
  }

  _applyAtmosphere(A) {
    const g = this.game;
    const settings = g.save.settings;
    g.scene.fog = new THREE.FogExp2(A.fog.color, A.fog.density);
    setFog(A, this.start.y ?? 0);
    this.applyDrawDistance();
    g.camera.far = 1000;
    g.camera.updateProjectionMatrix();
    g.lights.hemi.color.set(A.hemi.sky);
    g.lights.hemi.groundColor.set(A.hemi.ground);
    g.lights.hemi.intensity = A.hemi.intensity;
    g.lights.sun.color.set(A.sun.color);
    g.lights.sun.intensity = A.sun.intensity;
    g.lights.sunDir.set(...A.sky.sunDir).normalize();
    g.lights.ambient.intensity = A.ambient ?? 0.15;
    g.renderer.toneMappingExposure = A.exposure ?? 1;
    // Smoke, dust and leaves don't glow: they take the light of the scene.
    readyFx();
    FxUniforms.uLight.value.copy(g.lights.hemi.color).multiplyScalar(A.hemi.intensity * 0.35).add(g.lights.sun.color.clone().multiplyScalar(A.sun.intensity * 0.14));
    this.baseHemi = A.hemi.intensity;
    this.baseSun = A.sun.intensity;
    g.post.setGrade(A.grade || {});
    g.post.setBloom(A.bloom || {});
    g.post.raysK = A.rays ?? 0.5;
    // Environment map from the sky for reflections on armour, blades and water.
    const envScene = new THREE.Scene();
    envScene.add(buildSky({ ...A.sky, clouds: A.sky.clouds, stars: 0, sunSize: 0 }, 3));
    const pmrem = new THREE.PMREMGenerator(g.renderer);
    const rt = pmrem.fromScene(envScene, 0.04);
    if (this.envRT) this.envRT.dispose();
    this.envRT = rt;
    g.scene.environment = rt.texture;
    g.scene.environmentIntensity = A.envIntensity ?? 0.6;
    pmrem.dispose();
    envScene.children[0].geometry.dispose();
    envScene.children[0].material.dispose();
  }

  // ---------------------------------------------------------------- builder API
  _builder(r, batch, mats, opts) {
    const self = this;
    const g = this.game;
    const world = g.world, settings = g.save.settings, D = this.detail;
    const register = (res, x, z, rot, scale, tag) => {
      if (!res) return res;
      const s = scale || 1;
      const c = Math.cos(rot), sn = Math.sin(rot);
      const wp = (lx, lz) => [x + lx * c + lz * sn, z - lx * sn + lz * c];
      const h = (res.height || 3) * s;
      if (res.circle) world.addCircle(x, z, res.circle * s, tag, res.low ? 0.8 : h);
      if (res.box) world.addBox(x, z, res.box[0] * s, res.box[1] * s, rot, tag, res.low ? 0.8 : h);
      for (const ci of res.circles || []) { const [wx, wz] = wp(ci[0] * s, ci[1] * s); world.addCircle(wx, wz, ci[2] * s, tag, h); }
      for (const bx of res.boxes || []) { const [wx, wz] = wp(bx[0] * s, bx[1] * s); world.addBox(wx, wz, bx[2] * s, bx[3] * s, rot, tag, h); }
      const y0 = world.height(x, z);
      for (const f of res.fires || []) { const [wx, wz] = wp(f[0] * s, f[2] * s); self.fires.push([wx, y0 + f[1] * s, wz, f[3] * s]); self.lightSpots.push({ x: wx, y: y0 + f[1] * s, z: wz, color: 0xff7a2a, power: 2.2 * f[3], fire: true }); }
      if (res.light) { const [wx, wz] = wp(res.light[0] * s, res.light[2] * s); self.lightSpots.push({ x: wx, y: y0 + res.light[1] * s, z: wz, color: res.lightColor || 0xffa050, power: 1.2 }); }
      for (const l of res.lights || []) { const [wx, wz] = wp(l[0] * s, l[2] * s); self.lightSpots.push({ x: wx, y: y0 + l[1] * s, z: wz, color: 0xff6a20, power: 2.5, fire: true }); }
      return res;
    };
    const def = this.def;
    const L = {
      game: g, world, r, batch, mats, def: this.def,
      terrain(fn) { world.terrain = fn; },
      path(points, width = 6, o = {}) { world.addPath(points, width, o); if (o.surface) {} },
      area(x, z, radius, y = null, o = {}) { return world.addArea(x, z, radius, y ?? world.terrain(x, z), o); },
      surfaceZone(x, z, radius, surface) { world.surfaceZones.push({ x, z, r: radius, surface }); },
      start(x, z, yaw = 0) { self.start = { x, z, yaw }; },
      // Place a prop from the library. y follows the ground unless given.
      prop(name, x, z, o = {}) {
        const rot = o.rot ?? 0, scale = o.scale ?? 1;
        let base = o.y ?? world.height(x, z);
        if (LEVEL_GROUND[name]) {
          const [hw, hd, blend] = LEVEL_GROUND[name](o), g0 = world.groundRange(x, z, hw * scale, hd * scale, rot);
          if (Math.max(g0.max - base, base - g0.min) > 0.12) world.addPad(x, z, hw * scale, hd * scale, rot, base, blend);
        } else if (LOWEST_GROUND[name] && o.y == null) {
          const [hw, hd] = LOWEST_GROUND[name](o);
          base = world.groundRange(x, z, hw * scale, hd * scale, rot).min;
        }
        const y = base + (o.dy || 0);
        const P = new Prefab(batch, x, y, z, rot, scale, world.feature(x, z, self._pf || (self._pf = {})).e > (o.size > 1.5 ? 30 : 15));
        const res = Props[name](P, o);
        if (o.noCollide) return res;
        register(res, x, z, rot, scale, o.tag || 'static');
        return res;
      },
      // Scatter props in a rectangle, skipping walkable ground.
      scatter(name, region, count, o = {}) {
        let placed = 0, tries = 0;
        while (placed < count && tries < count * 12) {
          tries++;
          const x = r.range(region[0], region[1]), z = r.range(region[2], region[3]);
          if (!o.onPath && world.isWalkable(x, z, -(o.clear ?? 1.5))) continue;
          if (o.onPath && !world.isWalkable(x, z, 1)) continue;
          L.prop(name, x, z, { ...o, rot: r.range(0, Math.PI * 2), seed: r.int(1, 9999), size: (o.size || 1) * r.range(o.minScale || 0.8, o.maxScale || 1.25), noCollide: o.noCollide });
          placed++;
        }
      },
      // Line both sides of every walkable segment with props, offset beyond the edge.
      edges(name, o = {}) {
        const spacing = o.spacing || 5;
        for (const s of world.segments) {
          if (o.only && !o.only(s)) continue;
          const len = Math.hypot(s.bx - s.ax, s.bz - s.az);
          const n = Math.max(1, Math.floor(len / spacing));
          const dx = (s.bx - s.ax) / len, dz = (s.bz - s.az) / len;
          for (let i = 0; i < n; i++) {
            const t = (i + r.range(0.1, 0.9)) / n;
            for (const side of o.side ? [o.side] : [-1, 1]) {
              if (r() > (o.chance ?? 1)) continue;
              const off = lerp(s.wa, s.wb, t) + r.range(o.offset?.[0] ?? 2, o.offset?.[1] ?? 6);
              const x = s.ax + (s.bx - s.ax) * t - dz * off * side;
              const z = s.az + (s.bz - s.az) * t + dx * off * side;
              if (world.isWalkable(x, z, -(o.clear ?? 1.2))) continue;
              const facing = Math.atan2(dz * side, -dx * side);
              L.prop(name, x, z, { ...(o.opts || {}), rot: o.face ? facing + Math.PI : r.range(0, Math.PI * 2), seed: r.int(1, 99999), size: (o.opts?.size || 1) * r.range(o.minScale || 0.85, o.maxScale || 1.2), noCollide: o.noCollide });
            }
          }
        }
      },
      destructible(type, x, z, o = {}) { return g.destructibles.add(type, x, z, o); },
      breakables(list) { for (const [type, x, z, rot] of list) g.destructibles.add(type, x, z, { rot: rot || 0 }); },
      // Cuttable bamboo stalks.
      bamboo(list) { g.destructibles.addBamboo(list.map(([x, z]) => ({ x, z }))); },
      // Dense, non-interactive bamboo backdrop (instanced). It has its own random sequence, so that the
      // amount of foliage in the settings never moves anything else.
      bambooGrove(region, count, o = {}) {
        const q = rng(self.index * 577 + 5), n = Math.round(count * clamp(settings.foliage ?? 1, 0.4, 1.3));
        const kinds = [[8, 1, true], [10, 2, true], [8.5, 3, false], [10.5, 4, false]], lists = kinds.map(() => []);
        let tries = 0, placed = 0;
        while (placed < n && tries < n * 10) {
          tries++;
          const x = q.range(region[0], region[1]), z = q.range(region[2], region[3]);
          const e = world.feature(x, z, self._pf || (self._pf = {})).e;
          if (e < (o.clear ?? 1.0)) continue;
          lists[(e < 9 ? 0 : 2) + (q() < 0.5 ? 0 : 1)].push({ x, y: world.height(x, z) - 0.1, z, ry: q.range(0, 6.28), rx: q.range(-0.07, 0.07), rz: q.range(-0.07, 0.07), s: q.range(0.85, 1.25), f: q.range(0.7, 1.15) });
          placed++;
        }
        lists.forEach((list, i) => { if (list.length) self.instanced.push(instancedChunks(bambooGeometry(kinds[i][0], kinds[i][1], { full: batch.full, near: kinds[i][2] }), mats.foliage, list, 40, { color: true, shadow: kinds[i][2] })); });
      },
      grass(regions, count, o = {}) {
        const h = o.height || 0.8, geo = grassGeometry(h > 0.7 ? 'grass' : 'tuft', o.base || 0x4a6a2a, o.tip || 0x9ab04a, h * 1.25, 1.35);
        const q = rng(self.index * 911 + self.instanced.length), list = [], n = Math.round(count * 0.42 * clamp(settings.foliage ?? 1, 0.3, 1.5));
        let tries = 0;
        while (list.length < n && tries < n * 6) {
          tries++;
          const reg = regions[Math.floor(q() * regions.length)];
          const x = q.range(reg[0], reg[1]), z = q.range(reg[2], reg[3]);
          const e = world.feature(x, z, self._pf || (self._pf = {})).e;
          if (o.onPath ? e < -1.2 && q() < 0.6 : e < (o.clear ?? 0.3)) continue;
          if (e > 26 && q() < 0.7) continue;
          list.push({ x, y: world.height(x, z) - 0.03, z, n: groundNormal(world, x, z), ry: q.range(0, 6.28), s: q.range(0.75, 1.3), f: q.range(0.75, 1.15) });
        }
        self.instanced.push(instancedChunks(geo, mats.foliage, list, 24, { color: true, reach: 1 }));
      },
      water(x, z, w, d, y, color = 0x2a5a6a, o = {}) {
        const fl = o.flow || [0.01, 0.006], k = Math.hypot(...fl) > 0.02 ? 22 : 14;
        const m = waterSurface(x, z, w, d, o.rot || 0, y, makeWaterMaterial(color, { ...o, speed: Math.hypot(...fl) > 0.02 ? 1.3 : 0.6 }), (a, c) => world.height(a, c), [-fl[0] * k, fl[1] * k], D.models === 'high' ? 0.7 : 1.4);
        m.userData.box = { x, z, hw: w / 2, hd: d / 2, c: Math.cos(o.rot || 0), s: Math.sin(o.rot || 0), y };
        g.levelGroup.add(m);
        self.waters.push(m);
        self.waterSpots.push({ x, z, r: Math.max(w, d) / 2 });
        return m;
      },
      waterfall(x, y, z, w, h, rot = 0) {
        const m = waterfallMesh(w, h);
        m.position.set(x, y + h / 2, z);
        m.rotation.y = rot;
        g.levelGroup.add(m);
        self.waterSpots.push({ x, z, r: 8, fall: true, y });
        self.mist = self.mist || [];
        self.mist.push({ x, y, z, w });
        return m;
      },
      fire(x, y, z, size = 1) { self.fires.push([x, y, z, size]); self.lightSpots.push({ x, y: y + 0.5, z, color: 0xff7a2a, power: 2.2 * size, fire: true }); },
      smoke(x, z, o = {}) { self.smokes.push({ x, y: o.y ?? world.height(x, z), z, height: o.height || 16, size: o.size || 3, count: o.count || 10, alpha: o.alpha ?? 0.5, speed: o.speed }); },
      light(x, y, z, color = 0xffa050, power = 1.2) { self.lightSpots.push({ x, y, z, color, power }); },
      shafts(list, color) { const m = lightShafts(list, color); m.visible = settings.volumetric !== 'off'; g.levelGroup.add(m); self.shafts = m; },
      encounter(cfg) { self.encounterDefs.push(cfg); return cfg; },
      boss(type, cfg) { self.bossCfg = { type, ...cfg }; world.areas.find((a) => a.x === cfg.x && a.z === cfg.z) || world.addArea(cfg.x, cfg.z, cfg.r, cfg.y ?? world.terrain(cfg.x, cfg.z)); },
      collectible(type, x, z, id, o = {}) { self.collectTotal++; return g.powerups.place(type, x, z, `${type}-${id}`, o.y ?? null); },
      chest(x, z, o = {}) {
        if (o.treasureId) self.collectTotal++;
        const found = o.treasureId && g.save.isFound(g.levelIndex, `treasure-${o.treasureId}`);
        const item = g.destructibles.add('chest', x, z, { rot: o.rot || 0, drop: o.treasureId && !found ? { type: 'treasure', id: `treasure-${o.treasureId}` } : null });
        // A faint gold glow, so a chest is never lost in the dark of the night levels.
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: 0xffc46a, opacity: 0.45, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
        glow.position.y = 0.75;
        glow.scale.setScalar(2.6);
        item.group.add(glow);
        self.interactables.push({ x, z, r: 2, label: 'Open chest', item, use: () => { if (item.alive) g.destructibles.destroy(item, g.player.pos); }, enabled: () => item.alive });
        return item;
      },
      interact(cfg) { self.interactables.push(cfg); return cfg; },
      item(type, x, z) { return g.powerups._make(type, new THREE.Vector3(x, world.height(x, z), z), {}); },
      exit(x, z, radius = 4, o = {}) { self.exit = { x, z, r: radius, label: o.label || 'Continue', requireBoss: o.requireBoss, cinematic: o.cinematic }; },
      villagers(list) { self.villagers = list; },
      // Rising spike trap. phase offsets let rows fire in sequence.
      spikeTrap(x, z, o = {}) {
        const grp = new THREE.Group();
        const y = world.height(x, z);
        grp.position.set(x, y, z);
        const plate = new THREE.Mesh(self._geo('spike_plate'), mats.solid);
        plate.receiveShadow = true;
        const spikes = new THREE.Mesh(self._geo('spikes', { tints: { steel: { color: 0x9aa0a6, rough: 1.2 } } }), mats.solid);
        spikes.castShadow = true;
        // A dull red glow warns before the spikes rise.
        const warn = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3a18, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
        warn.position.y = 0.12;
        grp.add(warn);
        spikes.position.y = -0.75;
        grp.add(plate, spikes);
        g.levelGroup.add(grp);
        self.traps.push({ x, z, y, grp, spikes, warn, period: o.period || 3.2, phase: o.phase || 0, t: o.phase || 0, hit: new Set() });
      },
      // A bronze bell hanging in a bell tower. ringBell() makes it swing.
      bell(x, z, rot = 0) {
        const grp = new THREE.Group(), m = new THREE.Mesh(self._geo('temple_bell', { tints: { bronze: { color: 0x7d7a4c, rough: 1.1 } } }), mats.solid);
        grp.position.set(x, world.height(x, z) + 3.6, z);
        grp.rotation.y = rot;
        m.scale.setScalar(1.42);
        m.castShadow = m.receiveShadow = true;
        grp.add(m);
        g.levelGroup.add(grp);
        const bell = { x, z, y: grp.position.y - 1.2, m, swing: 0, t: 0, rung: false };
        self.bells.push(bell);
        return bell;
      },
      // A gate that blocks the path until opened (puzzles, stages).
      gate(id, x, z, w, rot = 0, o = {}) {
        const grp = new THREE.Group();
        const y = world.height(x, z);
        grp.position.set(x, y, z);
        grp.rotation.y = rot;
        const h = o.h || 4, geo = self._geo('gate_door', { tints: { wood: o.color || 0x4a3220 } });
        const doors = [];
        for (const s of [-1, 1]) {
          const door = new THREE.Mesh(geo, mats.solid);
          door.position.x = s * w / 2;
          door.scale.set(-s * (w / 2) / 3.9, h / 5.4, 1);
          door.castShadow = door.receiveShadow = true;
          grp.add(door);
          doors.push({ door, s });
        }
        // Posts and a lintel, so that the gate stands on its own.
        const frame = new Prefab(batch, x, y, z, rot);
        for (const s of [-1, 1]) frame.beam(0.42, h + 0.7, 0.42, 'beam', 0x34251b, [s * (w / 2 + 0.2), (h + 0.7) / 2, 0]);
        frame.beam(w + 1.8, 0.42, 0.5, 'beam', 0x34251b, [0, h + 0.35, 0]);
        frame.beam(w + 1.2, 0.2, 0.36, 'beam', 0x3a2a1e, [0, h + 0.75, 0]);
        if (o.glow) {
          const seal = new THREE.Mesh(new THREE.CircleGeometry(0.6, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(o.glow).multiplyScalar(2), toneMapped: false, transparent: true, opacity: 0.85 }));
          seal.position.set(0, 2.2, 0.2);
          grp.add(seal);
          grp.userData.seal = seal;
        }
        g.levelGroup.add(grp);
        const col = world.addBox(x, z, w / 2, 0.4, rot, 'gate', o.h || 4);
        const gate = { id, grp, doors, col, open: false, t: 0 };
        self.gates.push(gate);
        return gate;
      },
      openGate(id) { self.openGate(id); },
      flag(name, v) { self.flags[name] = v; },
      // Koi swimming lazy loops in a pond.
      koi(ponds) {
        const colors = [0xff7a2a, 0xf4f0e8, 0xe8502a, 0xffb040];
        for (const p of ponds) for (let i = 0; i < p.n; i++) {
          const m = new THREE.Mesh(self._geo('koi', { tints: { fish: { color: colors[i % 4], rough: 0.8 }, fin: colors[i % 4] } }), mats.cloth);
          g.levelGroup.add(m);
          self.koiFish.push({ m, cx: p.x, cz: p.z, r: p.r * r.range(0.4, 1), y: p.y, a: r.range(0, 6.28), s: r.range(0.25, 0.5) * (r() < 0.5 ? 1 : -1) });
        }
      },
      // Reflective rain puddles: one merged mesh, deepest in the middle.
      puddles(list) {
        const geos = list.map(([x, z, rad]) => {
          const geo = new THREE.RingGeometry(0.001, rad, 22, 3);
          geo.rotateX(-Math.PI / 2);
          const pos = geo.attributes.position, n = pos.count, dep = new Float32Array(n);
          for (let i = 0; i < n; i++) {
            const a = Math.atan2(pos.getZ(i), pos.getX(i)), k = 0.8 + 0.2 * Math.sin(a * 3 + x) + 0.08 * Math.sin(a * 7 + z), t = Math.hypot(pos.getX(i), pos.getZ(i)) / rad;
            const px = x + pos.getX(i) * k, pz = z + pos.getZ(i) * (1.5 - k * 0.6);
            pos.setXYZ(i, px, world.height(px, pz) + 0.022, pz);
            dep[i] = 0.14 * (1 - t * t);
          }
          geo.setAttribute('aDepth', new THREE.BufferAttribute(dep, 1));
          geo.setAttribute('aFlow', new THREE.BufferAttribute(new Float32Array(n * 2).fill(0.06), 2));
          return geo;
        });
        const m = new THREE.Mesh(mergeGeometries(geos), makeWaterMaterial(0x10141c, { rough: 0.05, opacity: 0.94, repeat: 0.5, bump: 0.12, rain: 1, foam: 0 }));
        m.receiveShadow = true;
        m.renderOrder = 1;
        m.name = 'water';
        m.userData.waterY = world.height(list[0][0], list[0][1]) + 0.022;
        g.levelGroup.add(m);
        self.waters.push(m);
      },
      // Stone steps along +Z from (x, z0, y0) to (x, z1, y1), with low side walls.
      stairs(x, z0, z1, y0, y1, w, o = {}) {
        const n = Math.max(2, Math.round((z1 - z0) / 0.7));
        const d = (z1 - z0) / n;
        const c = o.color || 0x8f897c, q = rng(Math.round(z0) + 3);
        for (let i = 0; i < n; i++) {
          const z = z0 + (i + 0.5) * d, y = y0 + (i + 0.5) * (y1 - y0) / n;
          const P = new Prefab(batch, x, y, z, 0, 1);
          // Each step is laid from a few worn slabs.
          const parts = 3 + (i % 2);
          for (let k = 0; k < parts; k++) P.beam(w / parts - 0.02, 0.5, d + 0.08, 'granite', col(c, q.range(0.84, 1.1)), [-w / 2 + (k + 0.5) * (w / parts), -0.18 + q.range(-0.012, 0.012), 0], [0, q.range(-0.4, 0.4), 0], { bevel: 0.035, cap: def.cover ? null : { color: 0x5a6a3a, from: 1.05 } });
          for (const s of [-1, 1]) P.beam(0.5, 0.95, d + 0.03, 'granite', col(c, q.range(0.72, 0.88)), [s * (w / 2 + 0.25), 0.1, 0], [0, 0, 0], { bevel: 0.03 });
        }
      },
    };
    return L;
  }

  // A kit piece as its own geometry, for things that move by themselves.
  _geo(name, o = {}) { return kitGeometry(name, this.batch.full, (p) => dress(p, o)); }

  // Tufts, ferns and pebbles along the path. Only for looks: nothing here is in the way.
  _groundCover(def, D, settings) {
    const world = this.game.world, q = rng(this.index * 313 + 1), amount = clamp(settings.foliage ?? 1, 0.2, 1.5);
    const spots = (n, near, far, power) => {
      const out = [];
      for (let i = 0; i < n * 3 && out.length < n; i++) {
        const s = world.segments[Math.floor(q() * world.segments.length)], t = q(), len = Math.hypot(s.bx - s.ax, s.bz - s.az) || 1;
        if (q() > len / 30) continue;
        const off = lerp(s.wa, s.wb, t) + near + Math.pow(q(), power) * (far - near), side = q() < 0.5 ? 1 : -1;
        const x = s.ax + (s.bx - s.ax) * t - ((s.bz - s.az) / len) * off * side, z = s.az + (s.bz - s.az) * t + ((s.bx - s.ax) / len) * off * side;
        if (world.isWalkable(x, z, -near)) continue;
        const y = world.height(x, z);
        if (this.waters.some((w) => w.userData.box && y < w.userData.box.y + 0.1 && Math.hypot(x - w.userData.box.x, z - w.userData.box.z) < Math.max(w.userData.box.hw, w.userData.box.hd) + 2)) continue;
        out.push({ x, y, z });
      }
      return out;
    };
    for (const c of def.tufts || []) {
      const list = spots(Math.round(c.n * amount), 0.15, 20, 1.7).map((p) => ({ ...p, n: groundNormal(world, p.x, p.z), y: p.y - 0.04, ry: q.range(0, 6.28), s: q.range(0.65, 1.3), f: q.range(0.75, 1.2) }));
      if (list.length) this.instanced.push(instancedChunks(grassGeometry(c.cell, c.color, c.tip, c.h, c.h * 1.5), this.mats.foliage, list, 24, { color: true, reach: 1 }));
    }
    if (def.pebbles && amount > 0.3) {
      // Loose stones, merged into the static batch's material as one mesh per area.
      const batch = new Batch(this.mats, 48, 7);
      batch.full = false;
      for (const p of spots(Math.round(def.pebbles.n * Math.min(1, amount)), -0.7, 6, 1.4)) {
        const P = new Prefab(batch, p.x, p.y, p.z, q.range(0, 6.28), Math.pow(q(), 3) * 0.24 + 0.05, true);
        P.kit(`rock_${q.int(0, 4)}`, { pos: [0, 0.15, 0], scl: [1.2, 0.7, 1], tints: { stone: col(def.pebbles.color, q.range(0.8, 1.2)) } });
      }
      const m = batch.build(false);
      this.instanced.push(m);
    }
  }

  openGate(id) {
    const gate = this.gates.find((x) => x.id === id);
    if (!gate || gate.open) return;
    gate.open = true;
    gate.col.active = false;
    this.game.audio.sfx('bigBreak', { vol: 0.5 });
    this.game.audio.sfx('gong', { vol: 0.6 });
    if (gate.grp.userData.seal) gate.grp.userData.seal.visible = false;
  }

  // Less grass shows at once. More than the chapter was built with needs a new start of it.
  applyFoliage() {
    const now = this.game.save.settings.foliage;
    this.builtFoliage ??= now;
    for (const g of this.instanced || []) for (const m of g.children) if (m.userData.reach) { m.userData.full ??= m.count; m.count = Math.ceil(m.userData.full * Math.min(1, now / this.builtFoliage)); }
  }

  _buildExit() {
    const e = this.exit;
    const y = this.game.world.height(e.x, e.z);
    e.gate = exitGate(e.r);
    e.gate.position.set(e.x, y, e.z);
    this.game.levelGroup.add(e.gate);
    e.gate.visible = false;
  }

  showLock(enc, on) {
    let m = this.lockMeshes.get(enc);
    if (on && !m) {
      const r = enc.lock.r;
      // Wisps of foxfire along the edge, clear only close to the player.
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { uTime: Shared.time, uPlayer: Shared.player, uColor: { value: new THREE.Color(0xff4a1c) }, uR: { value: r } },
        vertexShader: 'varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `uniform float uTime, uR; uniform vec3 uColor, uPlayer; varying vec2 vUv; varying vec3 vP;
          float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
          float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
          void main(){
            float s = vUv.x * uR * 6.283, y = vUv.y;
            float n = n2(vec2(s * 1.3, y * 2.6 - uTime * 1.5)) * 0.6 + n2(vec2(s * 3.4 + 7.0, y * 5.5 - uTime * 2.7)) * 0.4;
            float near = smoothstep(7.0, 1.5, distance(vP.xz, uPlayer.xz));
            float flame = smoothstep(0.30 + y * 0.75, 0.62 + y * 0.75, n);
            float line = smoothstep(0.05, 0.0, y);
            float a = flame * (0.10 + 0.75 * near) + line * (0.25 + 0.5 * near);
            vec3 c = mix(uColor * 0.7, vec3(1.0, 0.72, 0.32), flame * (1.0 - y));
            gl_FragColor = vec4(c * a * 1.3, a); }`,
      });
      m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 2.6, 96, 1, true), mat);
      m.position.set(enc.lock.x, this.game.world.height(enc.lock.x, enc.lock.z) + 1.3, enc.lock.z);
      this.game.levelGroup.add(m);
      this.lockMeshes.set(enc, m);
      this.game.audio.sfx('gong', { vol: 0.5 });
    }
    if (m) {
      m.visible = on;
      if (!on) { m.geometry.dispose(); m.material.dispose(); m.removeFromParent(); this.lockMeshes.delete(enc); }
    }
  }

  onEncounterCleared(enc) {
    if (enc.cfg.opens) this.openGate(enc.cfg.opens);
  }

  reinforce(types, near) {
    const p = this.game.player;
    types.forEach((t, i) => {
      const e = this.game.enemies.create(t, { seed: 900 + i });
      const a = (i / types.length) * Math.PI * 2 + 0.6;
      let x = near.pos.x + Math.sin(a) * 7, z = near.pos.z + Math.cos(a) * 7;
      if (!this.game.world.isWalkable(x, z, 0.5)) { x = near.pos.x; z = near.pos.z; }
      e.spawn(x, z, 0, 'smoke');
      e.alert(false);
    });
  }

  scrollText(id) {
    const list = SCROLLS[this.index] || [];
    const n = parseInt(String(id).split('-').pop(), 10) || 1;
    return list[(n - 1) % Math.max(1, list.length)] || { title: 'A faded scroll', text: 'The ink has run too far to read.' };
  }

  footprint(x, z, yaw) {
    const fp = this.footprints;
    if (!fp) return;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, this.game.world.height(x, z) + 0.03, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(1, 1, 1));
    fp.setMatrixAt(this.fpIndex, m);
    this.fpIndex = (this.fpIndex + 1) % 240;
    fp.count = Math.max(fp.count, this.fpIndex);
    fp.instanceMatrix.needsUpdate = true;
  }

  // Everything required for the exit to open.
  get exitReady() {
    const g = this.game;
    const required = g.enemies.encounters.filter((e) => e.required);
    if (required.some((e) => !e.cleared)) return false;
    if (this.bossCfg && !this.bossDefeated) return false;
    if (this.def.exitFlag && !this.flags[this.def.exitFlag]) return false;
    return true;
  }

  // Where the objective marker points.
  nextObjective() {
    const g = this.game;
    const p = g.player;
    if (!p) return null;
    // Fights behind a puzzle gate don't count until the gate's flag is set.
    const pending = g.enemies.encounters.filter((e) => e.required && !e.cleared && (!e.cfg.afterFlag || this.flags[e.cfg.afterFlag]));
    // A puzzle that the objective text asks for comes first, unless a fight has started.
    const goal = this.def.objectiveTarget && !this.flags[this.def.exitFlag] && !pending.some((e) => e.started) ? this.def.objectiveTarget(this) : null;
    if (goal) return { ...goal, d: Math.hypot(goal.x - p.pos.x, goal.z - p.pos.z) };
    if (pending.length) {
      let best = null, bd = Infinity;
      for (const e of pending) { const d = Math.hypot(e.x - p.pos.x, e.z - p.pos.z); if (d < bd) { bd = d; best = e; } }
      return { x: best.x, z: best.z, d: bd };
    }
    if (this.bossCfg && !this.bossDefeated) return { x: this.bossCfg.x, z: this.bossCfg.z, d: Math.hypot(this.bossCfg.x - p.pos.x, this.bossCfg.z - p.pos.z) };
    if (this.def.objectiveTarget && !this.flags[this.def.exitFlag]) { const t = this.def.objectiveTarget(this); if (t) return { ...t, d: Math.hypot(t.x - p.pos.x, t.z - p.pos.z) }; }
    if (this.exit) return { x: this.exit.x, z: this.exit.z, d: Math.hypot(this.exit.x - p.pos.x, this.exit.z - p.pos.z) };
    return null;
  }

  ringBell(b) {
    b.rung = true;
    b.swing = 0.34;
    b.t = 0;
  }

  // ---------------------------------------------------------------- per frame
  update(dt) {
    const g = this.game;
    const p = g.player;
    // Grass that has shrunk to nothing isn't drawn at all.
    const eye = g.camera.position, reach = Fade.value.y;
    for (const grp of this.instanced) for (const m of grp.children) if (m.userData.reach) { const s = m.boundingSphere; m.visible = Math.hypot(s.center.x - eye.x, s.center.z - eye.z) < reach + s.radius; }
    // Koi.
    for (const k of this.koiFish) {
      k.a += k.s * dt;
      const wob = Math.sin(k.a * 3) * 0.3;
      k.m.position.set(k.cx + Math.cos(k.a) * (k.r + wob), k.y, k.cz + Math.sin(k.a) * (k.r + wob));
      k.m.rotation.y = Math.atan2(-Math.sin(k.a) * k.s, Math.cos(k.a) * k.s) + Math.sin(Shared.time.value * 6 + k.cx) * 0.2;
    }
    // Waterfall mist.
    if (this.mist && Math.random() < dt * 8) for (const m of this.mist) g.particles.soft.spawn(m.x + (Math.random() - 0.5) * m.w, m.y + 0.5, m.z + (Math.random() - 0.5) * 2, (Math.random() - 0.5), 1 + Math.random(), (Math.random() - 0.5), { life: 2, size: 160, endSize: 400, color: new THREE.Color(0xe8f4fa), alpha: 0.18, drag: 1 });
    // Fire embers.
    if (this.fires.length && p && Math.random() < dt * 10) {
      const f = this.fires[Math.floor(Math.random() * this.fires.length)];
      if (Math.hypot(f[0] - p.pos.x, f[2] - p.pos.z) < 40) g.particles.embers(_v.set(f[0], f[1] + f[3], f[2]), 2, f[3]);
    }
    // Rung bells swing out over about ten seconds.
    for (const b of this.bells) {
      if (b.swing < 0.004) continue;
      b.t += dt;
      b.swing *= Math.exp(-dt * 0.42);
      b.m.rotation.x = Math.sin(b.t * 3.1) * b.swing;
    }
    // Gates swing open.
    for (const gate of this.gates) {
      if (!gate.open || gate.t >= 1) continue;
      gate.t = Math.min(1, gate.t + dt * 0.6);
      const k = smoothstep(0, 1, gate.t);
      for (const d of gate.doors) d.door.rotation.y = d.s * k * 1.6;
    }
    // Spike traps.
    for (const tr of this.traps) {
      tr.t += dt;
      const c = tr.t % tr.period;
      const warn = c > tr.period - 1.4 && c < tr.period - 0.8;
      const up = c >= tr.period - 0.8;
      const target = up ? 0 : warn ? -0.55 : -0.75;
      tr.spikes.position.y += (target - tr.spikes.position.y) * Math.min(1, dt * (up ? 30 : 6));
      tr.warn.material.opacity += ((warn ? 0.55 : up ? 0.25 : 0) - tr.warn.material.opacity) * Math.min(1, dt * 12);
      if (warn && !tr.warned) { tr.warned = true; g.audio.sfx('woodHit', { vol: 0.4 }); }
      if (!up) { tr.hit.clear(); if (!warn) tr.warned = false; continue; }
      if (p && p.alive && !tr.hit.has(p) && Math.abs(p.pos.x - tr.x) < 1.1 && Math.abs(p.pos.z - tr.z) < 1.1 && p.pos.y - tr.y < 0.6) {
        tr.hit.add(p);
        p.receiveHit({ dmg: 16, pos: new THREE.Vector3(tr.x, tr.y, tr.z), knock: 4, unblockable: true, id: `trap-${tr.x}-${Math.floor(tr.t / tr.period)}` });
        g.audio.sfx('hitArmor');
      }
      for (const e of g.enemies.list) {
        if (!e.alive || !e.active || tr.hit.has(e)) continue;
        if (Math.abs(e.pos.x - tr.x) < 1.1 && Math.abs(e.pos.z - tr.z) < 1.1) { tr.hit.add(e); e.takeHit({ dmg: 30, dir: new THREE.Vector3(0, 0, 1), knock: 3, stagger: 3, source: { pos: new THREE.Vector3(tr.x, tr.y, tr.z) }, guardBreak: true }); }
      }
    }
    // Exit beacon.
    if (this.exit && this.exit.gate) {
      const ready = this.exitReady;
      this.exit.gate.visible = ready;
      if (ready) {
        if (p && p.alive && g.state === 'playing' && !g.cinematic && Math.hypot(p.pos.x - this.exit.x, p.pos.z - this.exit.z) < this.exit.r) g.reachExit();
      }
    }
    // Boss arena trigger.
    if (this.bossCfg && !this.bossStarted && p && p.alive && g.state === 'playing' && !g.cinematic) {
      const bc = this.bossCfg;
      const pendingBefore = g.enemies.encounters.filter((e) => e.required && !e.cleared && !e.cfg.afterBoss);
      if (!pendingBefore.length && Math.hypot(p.pos.x - bc.x, p.pos.z - bc.z) < bc.trigger) this.startBoss();
    }
    // Positional ambience for fire and water.
    if (p && (this.fireSpotsTimer = (this.fireSpotsTimer || 0) - dt) <= 0) {
      this.fireSpotsTimer = 0.4;
      const near = (list) => list.reduce((m, s) => Math.min(m, Math.hypot(s.x - p.pos.x, s.z - p.pos.z)), Infinity);
      if (this.lightSpots.some((l) => l.fire)) g.audio.setAmbientLevel('fire', clamp(1.2 - near(this.lightSpots.filter((l) => l.fire)) / 25, 0.15, 1));
      if (this.waterSpots.length) g.audio.setAmbientLevel('water', clamp(1.3 - near(this.waterSpots) / 30, 0.05, 1));
      g.assignLights(this.lightSpots);
    }
  }

  // ---------------------------------------------------------------- boss
  startBoss() {
    const g = this.game;
    const bc = this.bossCfg;
    this.bossStarted = true;
    const boss = new Boss(g, bc.type, {});
    g.enemies.add(boss);
    const bx = bc.bossPos ? bc.bossPos[0] : bc.x, bz = bc.bossPos ? bc.bossPos[1] : bc.z + bc.r * 0.4;
    boss.spawn(bx, bz, Math.atan2(g.player.pos.x - bx, g.player.pos.z - bz), 'placed');
    boss.setState('intro');
    boss.play('guard', { fade: 0 });
    this.boss = boss;
    const lock = g.world.addLock(bc.x, bc.z, bc.r);
    lock.active = true;
    this.bossLock = lock;
    this.showLock({ lock }, true);
    g.player.lockTarget = null;
    g.bossIntro(boss, bc);
  }
  onBossDefeated() {
    this.bossDefeated = true;
    if (this.bossLock) {
      this.bossLock.active = false;
      for (const [enc, m] of this.lockMeshes) if (enc.lock === this.bossLock) this.showLock(enc, false);
    }
  }

  unload() {
    const g = this.game;
    g.enemies.clear();
    g.destructibles.clear();
    g.powerups.clear();
    g.particles.clear();
    g.combat.clear();
    g.weather.clear();
    if (g.player) { g.player.dispose(); g.player = null; }
    if (g.levelGroup) {
      g.levelGroup.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
        if (o.geometry) o.geometry.dispose();
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m !== g.destructibles.keep) m.dispose(); });
      });
      g.levelGroup.removeFromParent();
      g.levelGroup = null;
    }
    if (this.mats) for (const m of Object.values(this.mats)) { if (m.userData.depth) m.userData.depth.dispose(); m.dispose(); }
    this.instanced = [];
    this.waters = [];
    this.shafts = null;
    this.lockMeshes.clear();
    g.world.clear();
    this.boss = null;
    this.bossStarted = false;
    this.bossDefeated = false;
    this.bossLock = null;
    this.fireField = null;
    this.mist = null;
    this.villagers = null;
  }
}
