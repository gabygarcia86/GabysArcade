// Level loading and unloading, plus the builder API ("L") that each level file uses to lay out
// its paths, props, enemies, collectibles, puzzles and exits. Static props are batched into a
// few merged meshes per area; repeated vegetation is instanced; everything is disposed on unload.
import * as THREE from 'three';
import { Batch, Prefab, Props, makeEnvMaterials, buildTerrain, buildSky, buildMountains, FireField, SmokeField,
  makeWaterMaterial, waterPlane, waterfallMesh, bambooGeometry, instancedChunks, grassGeometry, lightShafts, Shared, col } from './environments.js';
import { Boss, bossInfo } from './bosses.js';
import { G, xf, ensureModels } from './models.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, clamp, lerp, segDist2, smoothstep, fbm2 } from './utils.js';
import { LEVELS } from './levels/index.js';
import { SCROLLS } from './story.js';

const _v = new THREE.Vector3();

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
    this.lockMeshes = new Map();
    this.animated = [];
    this.koiFish = [];
    this.exit = null;
  }

  get count() { return LEVELS.length; }
  getDef(i) { return LEVELS[i - 1]; }

  // ---------------------------------------------------------------- load
  async load(index, opts = {}) {
    const g = this.game;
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
    const mats = makeEnvMaterials({ wet: A.wet, glowBoost: A.glowBoost });
    this.mats = mats;
    g.destructibles.setFoliageMaterial(mats.foliage);
    const batch = new Batch(mats, 40, index * 13);
    this.batch = batch;
    this.fires = [];
    this.smokes = [];
    this.instanced = [];
    this.interactables = [];
    this.lightSpots = [];
    this.waterSpots = [];
    this.traps = [];
    this.gates = [];
    this.animated = [];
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

    // Terrain.
    const b = this._bounds(70);
    const terrain = buildTerrain(world, b, { res: settings.quality === 'low' ? 2.6 : 2, color: def.groundColor || ((x, z, y, f) => (f.e < 0 ? 0x7a6a52 : 0x4a5a34)), wet: A.wet });
    group.add(terrain);
    this.terrain = terrain;

    // Static batch.
    group.add(batch.build(settings.shadows !== 'off'));

    // Instanced vegetation.
    for (const m of this.instanced) group.add(m);

    // Fire and smoke fields.
    if (this.fires.length) { const f = new FireField(this.fires); group.add(f.mesh); this.fireField = f; }
    if (this.smokes.length) { const s = new SmokeField(this.smokes, A.smokeColor || 0x2a2624); group.add(s.mesh); }

    // Sky, mountains and image-based lighting.
    const sky = buildSky(A.sky);
    this.sky = sky;
    group.add(sky);
    const center = new THREE.Vector3((b.minX + b.maxX) / 2, 0, (b.minZ + b.maxZ) / 2);
    if (A.mountains !== false) group.add(buildMountains(center, { ...(A.mountains || {}), horizon: A.sky.horizon }));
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

    // Blender models for everyone in this level (downloaded on first use).
    if (!opts.menu) {
      const types = new Set(['hiroshi']);
      for (const cfg of this.encounterDefs) for (const w of cfg.waves) for (const s of w) types.add(s.type);
      if (this.bossCfg) types.add(this.bossCfg.type);
      if (this.bossCfg && this.bossCfg.type === 'dragon_general') types.add('elite');
      await ensureModels([...types]);
    }

    // Player.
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

  _applyAtmosphere(A) {
    const g = this.game;
    const settings = g.save.settings;
    const far = 140 + 160 * (settings.drawDistance ?? 1);
    g.scene.fog = new THREE.FogExp2(A.fog.color, A.fog.density * (1.15 - 0.15 * (settings.drawDistance ?? 1)));
    g.baseFogDensity = g.scene.fog.density;
    g.camera.far = Math.max(far, 1000);
    g.camera.updateProjectionMatrix();
    g.lights.hemi.color.set(A.hemi.sky);
    g.lights.hemi.groundColor.set(A.hemi.ground);
    g.lights.hemi.intensity = A.hemi.intensity;
    g.lights.sun.color.set(A.sun.color);
    g.lights.sun.intensity = A.sun.intensity;
    g.lights.sunDir.set(...A.sky.sunDir).normalize();
    g.lights.ambient.intensity = A.ambient ?? 0.15;
    g.renderer.toneMappingExposure = A.exposure ?? 1;
    this.baseHemi = A.hemi.intensity;
    this.baseSun = A.sun.intensity;
    g.post.setGrade(A.grade || {});
    g.post.setBloom(A.bloom || {});
    // Environment map from the sky for reflections on armour, blades and water.
    const envScene = new THREE.Scene();
    envScene.add(buildSky({ ...A.sky, clouds: 0, stars: 0 }));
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
    const world = g.world;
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
        const y = (o.y ?? world.height(x, z)) + (o.dy || 0);
        const P = new Prefab(batch, x, y, z, rot, scale);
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
      // Dense, non-interactive bamboo backdrop (instanced).
      bambooGrove(region, count, o = {}) {
        const geos = [bambooGeometry(8, 1, 1), bambooGeometry(10, 2, 1)];
        const lists = [[], []];
        let tries = 0;
        while (lists[0].length + lists[1].length < count && tries < count * 10) {
          tries++;
          const x = r.range(region[0], region[1]), z = r.range(region[2], region[3]);
          if (world.isWalkable(x, z, -(o.clear ?? 1.0))) continue;
          lists[r() < 0.5 ? 0 : 1].push({ x, y: world.height(x, z) - 0.1, z, ry: r.range(0, 6.28), rx: r.range(-0.05, 0.05), rz: r.range(-0.05, 0.05), s: r.range(0.85, 1.25) });
        }
        mats.foliage.userData.castShadow = true;
        lists.forEach((list, i) => { if (list.length) self.instanced.push(instancedChunks(geos[i], mats.foliage, list, 40)); });
      },
      grass(regions, count, o = {}) {
        const geo = grassGeometry(o.base || 0x4a6a2a, o.tip || 0x9ab04a, o.height || 0.8);
        const list = [];
        const density = g.save.settings.particles ?? 1;
        const n = Math.round(count * Math.max(0.35, density));
        let tries = 0;
        while (list.length < n && tries < n * 6) {
          tries++;
          const reg = regions[Math.floor(r() * regions.length)];
          const x = r.range(reg[0], reg[1]), z = r.range(reg[2], reg[3]);
          if (!o.onPath && world.isWalkable(x, z, -(o.clear ?? 0.3))) continue;
          list.push({ x, y: world.height(x, z), z, ry: r.range(0, 6.28), s: r.range(0.7, 1.4) });
        }
        const mat = mats.foliage;
        self.instanced.push(instancedChunks(geo, mat, list, 30));
      },
      water(x, z, w, d, y, color = 0x2a5a6a, o = {}) {
        const m = waterPlane(w, d, makeWaterMaterial(color, o), y);
        m.position.x = x; m.position.z = z;
        if (o.rot) m.rotation.y = o.rot;
        g.levelGroup.add(m);
        self.animated.push(m);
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
      shafts(list, color) { g.levelGroup.add(lightShafts(list, color)); },
      encounter(cfg) { self.encounterDefs.push(cfg); return cfg; },
      boss(type, cfg) { self.bossCfg = { type, ...cfg }; world.areas.find((a) => a.x === cfg.x && a.z === cfg.z) || world.addArea(cfg.x, cfg.z, cfg.r, cfg.y ?? world.terrain(cfg.x, cfg.z)); },
      collectible(type, x, z, id, o = {}) { self.collectTotal++; return g.powerups.place(type, x, z, `${type}-${id}`, o.y ?? null); },
      chest(x, z, o = {}) {
        if (o.treasureId) self.collectTotal++;
        const found = o.treasureId && g.save.isFound(g.levelIndex, `treasure-${o.treasureId}`);
        const item = g.destructibles.add('chest', x, z, { rot: o.rot || 0, drop: o.treasureId && !found ? { type: 'treasure', id: `treasure-${o.treasureId}` } : null });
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
        const plate = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 2.2), new THREE.MeshStandardMaterial({ color: 0x4a443c, roughness: 0.8, metalness: 0.3 }));
        plate.position.y = 0.04;
        plate.receiveShadow = true;
        const spikes = new THREE.Group();
        const sg = new THREE.ConeGeometry(0.07, 0.7, 4);
        const sm = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.8, roughness: 0.3 });
        for (let i = 0; i < 5; i++) for (let k = 0; k < 5; k++) { const s = new THREE.Mesh(sg, sm); s.position.set(-0.85 + i * 0.42, 0.35, -0.85 + k * 0.42); spikes.add(s); }
        spikes.position.y = -0.75;
        grp.add(plate, spikes);
        g.levelGroup.add(grp);
        self.traps.push({ x, z, y, grp, spikes, plate, period: o.period || 3.2, phase: o.phase || 0, t: o.phase || 0, hit: new Set() });
      },
      // A gate that blocks the path until opened (puzzles, stages).
      gate(id, x, z, w, rot = 0, o = {}) {
        const grp = new THREE.Group();
        const y = world.height(x, z);
        grp.position.set(x, y, z);
        grp.rotation.y = rot;
        const wood = new THREE.MeshStandardMaterial({ color: o.color || 0x3a2618, roughness: 0.85, flatShading: true });
        const doors = [];
        for (const s of [-1, 1]) {
          const door = new THREE.Group();
          door.position.x = s * w / 2;
          const panel = new THREE.Mesh(new THREE.BoxGeometry(w / 2, o.h || 4, 0.3), wood);
          panel.position.x = -s * w / 4;
          panel.position.y = (o.h || 4) / 2;
          panel.castShadow = true;
          door.add(panel);
          for (let i = 0; i < 3; i++) {
            const band = new THREE.Mesh(new THREE.BoxGeometry(w / 2, 0.15, 0.34), new THREE.MeshStandardMaterial({ color: 0x2a2a2c, metalness: 0.7, roughness: 0.4 }));
            band.position.set(-s * w / 4, 0.8 + i * 1.3, 0);
            door.add(band);
          }
          grp.add(door);
          doors.push({ door, s });
        }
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
        const body = new THREE.SphereGeometry(0.16, 8, 6);
        body.scale(0.55, 0.35, 1.6);
        const tail = new THREE.ConeGeometry(0.12, 0.22, 4);
        tail.rotateX(-Math.PI / 2);
        tail.translate(0, 0, -0.32);
        const fishGeo = mergeGeometries([body.toNonIndexed(), tail.toNonIndexed()].map((x) => { x.deleteAttribute('uv'); return x; }));
        for (const p of ponds) for (let i = 0; i < p.n; i++) {
          const mat = new THREE.MeshStandardMaterial({ color: [0xff7a2a, 0xf4f0e8, 0xe8502a, 0xffb040][i % 4], roughness: 0.4 });
          const m = new THREE.Mesh(fishGeo, mat);
          g.levelGroup.add(m);
          self.koiFish.push({ m, cx: p.x, cz: p.z, r: p.r * r.range(0.4, 1), y: p.y, a: r.range(0, 6.28), s: r.range(0.25, 0.5) * (r() < 0.5 ? 1 : -1) });
        }
      },
      // Reflective rain puddles: one merged mesh with a rippling normal map.
      puddles(list) {
        const geos = list.map(([x, z, rad]) => {
          const geo = new THREE.CircleGeometry(rad, 14);
          geo.rotateX(-Math.PI / 2);
          const pos = geo.attributes.position;
          for (let i = 1; i < pos.count; i++) { const k = 0.75 + 0.25 * Math.sin(i * 2.3 + x); pos.setX(i, pos.getX(i) * k); pos.setZ(i, pos.getZ(i) * (1.6 - k)); }
          geo.translate(x, world.height(x, z) + 0.025, z);
          const uv = geo.attributes.uv;
          for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i), pos.getZ(i));
          return geo;
        });
        const mat = makeWaterMaterial(0x0c1018, { rough: 0.04, opacity: 0.92, repeat: 0.5, flow: [0.04, 0.03] });
        mat.normalScale.set(0.25, 0.25);
        const m = new THREE.Mesh(mergeGeometries(geos), mat);
        m.receiveShadow = true;
        m.renderOrder = 1;
        g.levelGroup.add(m);
        self.animated.push(m);
      },
      // Stone steps along +Z from (x, z0, y0) to (x, z1, y1), with low side walls.
      stairs(x, z0, z1, y0, y1, w, o = {}) {
        const n = Math.max(2, Math.round((z1 - z0) / 0.7));
        const d = (z1 - z0) / n;
        const c = o.color || 0x8f897c;
        for (let i = 0; i < n; i++) {
          const z = z0 + (i + 0.5) * d, y = y0 + (i + 0.5) * (y1 - y0) / n;
          const P = new Prefab(batch, x, y, z, 0, 1);
          P.add(xf(G.box(w, 0.5, d + 0.06), [0, -0.18, 0]), i % 2 ? c : col(c, 0.93));
          for (const s of [-1, 1]) P.add(xf(G.box(0.5, 0.9, d + 0.06), [s * (w / 2 + 0.25), 0.1, 0]), col(c, 0.8));
        }
      },
    };
    return L;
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

  _buildExit() {
    const e = this.exit;
    const y = this.game.world.height(e.x, e.z);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(e.r * 0.5, e.r * 0.8, 30, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd08a, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.set(e.x, y + 15, e.z);
    const ring = new THREE.Mesh(new THREE.RingGeometry(e.r * 0.85, e.r, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd08a).multiplyScalar(2), transparent: true, opacity: 0.6, toneMapped: false, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(e.x, y + 0.08, e.z);
    this.game.levelGroup.add(beam, ring);
    e.beam = beam;
    e.ring = ring;
    beam.visible = ring.visible = false;
  }

  showLock(enc, on) {
    let m = this.lockMeshes.get(enc);
    if (on && !m) {
      const r = enc.lock.r;
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { uTime: Shared.time, uColor: { value: new THREE.Color(0xff3a2a) } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: `uniform float uTime; uniform vec3 uColor; varying vec2 vUv;
          void main(){ float a = (1.0 - vUv.y) * (0.25 + 0.15 * sin(vUv.x * 120.0 + uTime * 3.0)) * smoothstep(0.0, 0.1, vUv.y + 0.05);
          gl_FragColor = vec4(uColor * 1.2, a * 0.3); }`,
      });
      m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 4, 64, 1, true), mat);
      m.position.set(enc.lock.x, this.game.world.height(enc.lock.x, enc.lock.z) + 1.6, enc.lock.z);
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

  // ---------------------------------------------------------------- per frame
  update(dt) {
    const g = this.game;
    const p = g.player;
    // Water normal maps drift.
    for (const m of this.animated) {
      const mat = m.material;
      if (mat.normalMap) { mat.normalMap.offset.x += mat.userData.flow[0] * dt; mat.normalMap.offset.y += mat.userData.flow[1] * dt; }
    }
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
      tr.plate.material.color.setHex(warn || up ? 0x6a3a30 : 0x4a443c);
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
    if (this.exit && this.exit.beam) {
      const ready = this.exitReady;
      this.exit.beam.visible = this.exit.ring.visible = ready;
      if (ready) {
        this.exit.ring.material.opacity = 0.45 + 0.25 * Math.sin(Shared.time.value * 3);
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
        if (o.geometry) o.geometry.dispose();
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m.normalMap) m.normalMap.dispose(); m.dispose(); });
      });
      g.levelGroup.removeFromParent();
      g.levelGroup = null;
    }
    if (this.mats) Object.values(this.mats).forEach((m) => m.dispose());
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
