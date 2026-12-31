// Breakable props and cuttable bamboo. Props wobble when struck, then shatter into pooled debris
// shards with dust or embers, award points, alert nearby enemies and may drop an item.
// Bamboo stalks are instanced; a cut hides the instance and spawns a stump plus a top section
// that topples away from the blade.
import * as THREE from 'three';
import { bambooGeometry, dress, BAMBOO_CUT } from './environments.js';
import { kitParts, mergeParts } from './kit.js';
import { angleDiff, rng } from './utils.js';
import { FX_COLORS } from './particles.js';

const WOOD = [0x8a6440, 0x6a4a2c, 0x9a7650];
const DEFS = {
  crate: {
    hp: 18, points: 15, r: 0.55, h: 1.0, sound: 'woodBreak', drop: 0.35, debris: { n: 10, colors: WOOD, size: [0.55, 0.06, 0.16] },
    parts: [['crate']],
  },
  barrel: {
    hp: 22, points: 20, r: 0.45, h: 1.1, sound: 'woodBreak', drop: 0.35, debris: { n: 10, colors: [0x7a5432, 0x5a3a22], size: [0.14, 0.6, 0.05] },
    parts: [['barrel', { tints: { wood: 0x8a6240 } }]],
  },
  explosive: {
    hp: 8, points: 30, r: 0.45, h: 1.1, sound: 'explosion', drop: 0.1, explode: { radius: 5, dmg: 70 }, debris: { n: 14, colors: [0x8a2a1a, 0x3a2a20], size: [0.14, 0.5, 0.05] },
    parts: [['barrel_powder', { tints: { red: 0x9a2e1c, mark: { color: 0xffc040, glow: 1.6 } } }]],
  },
  pot: {
    hp: 6, points: 10, r: 0.35, h: 0.8, sound: 'potBreak', drop: 0.45, debris: { n: 9, colors: [0xa86a44, 0x8a5434, 0x6a3a22], size: [0.18, 0.04, 0.16] },
    parts: [['pot', { tints: { clay: 0xb07450 } }]],
  },
  lantern: {
    hp: 5, points: 10, r: 0.3, h: 2.6, sound: 'paperBreak', drop: 0.2, embers: true, debris: { n: 6, colors: [0xd8361e, 0x2e1f16], size: [0.2, 0.02, 0.2] },
    parts: [['lantern_stand', { tints: { dark: 0x3a2a1e } }], ['paper_lantern', { tints: { lantern: { color: 0xe0481e, glow: 1.6 }, dark: 0x161210 } }, [0, 2.12, 0.17]]],
  },
  fence: {
    hp: 14, points: 15, box: [1.1, 0.15], h: 1.1, sound: 'woodBreak', drop: 0.15, debris: { n: 8, colors: [0x6a5038, 0x5a4030], size: [0.9, 0.08, 0.06] },
    parts: [['fence_rail', { tints: { wood: 0x7a5e44 } }, [0, 0, 0], [1.1, 1, 1]], ['fence_post', { tints: { wood: 0x5e4834 } }, [-1, 0, 0]], ['fence_post', { tints: { wood: 0x5e4834 } }, [1, 0, 0]]],
  },
  dummy: {
    hp: 26, points: 25, r: 0.4, h: 1.8, sound: 'strawHit', drop: 0.4, debris: { n: 12, colors: [0xc8a860, 0xa88848], size: [0.05, 0.4, 0.05] },
    parts: [['dummy']],
  },
  cart: {
    hp: 40, points: 40, box: [0.8, 1.2], h: 1.2, sound: 'woodBreak', drop: 0.5, debris: { n: 14, colors: WOOD, size: [0.8, 0.08, 0.2] },
    parts: [['cart'], ['wheel', {}, [-0.78, 0.5, 0]], ['wheel', {}, [0.78, 0.5, 0]], ['sacks']],
  },
  chest: {
    hp: 20, points: 50, r: 0.55, h: 0.8, sound: 'chestOpen', drop: 1, treasure: true, debris: { n: 8, colors: [0x5a2a1a, 0xb8913a], size: [0.5, 0.06, 0.14] },
    parts: [['chest', { tints: { lacquer: 0x7a2c1c } }]],
  },
  shack: {
    hp: 60, points: 50, box: [1.4, 1.2], h: 2.6, sound: 'bigBreak', drop: 0.7, debris: { n: 22, colors: WOOD, size: [1.0, 0.08, 0.22] },
    parts: [['shack', { tints: { wood: 0x7c6044, roof: 0x66543e } }]],
  },
  barricade: {
    hp: 55, points: 40, box: [2.2, 0.6], h: 2.0, sound: 'bigBreak', drop: 0.4, debris: { n: 22, colors: WOOD, size: [1.4, 0.12, 0.12] },
    parts: [['barricade', { tints: { wood: 0x7a5e44 } }]],
  },
  rack: {
    hp: 16, points: 20, box: [0.9, 0.3], h: 1.6, sound: 'woodBreak', drop: 0.3, metal: true, debris: { n: 8, colors: [0x5a4030, 0x9aa0a6], size: [0.8, 0.06, 0.06] },
    parts: [['rack']],
  },
};

// Each type is one merged geometry, in full and light detail.
const cacheGeo = new Map();
function geometryFor(type, full) {
  const key = `${type}|${full}`;
  if (!cacheGeo.has(key)) {
    cacheGeo.set(key, mergeParts(DEFS[type].parts.flatMap(([piece, o = {}, at = [0, 0, 0], scl = [1, 1, 1]]) =>
      kitParts(piece, full, (p) => dress(p, o), new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion(), new THREE.Vector3(...scl))))));
  }
  return cacheGeo.get(key);
}

const _v = new THREE.Vector3();
const _c = new THREE.Color();

export class Destructibles {
  constructor(game) {
    this.game = game;
    this.items = [];
    this.bamboo = [];
    this.falling = [];
    this.r = rng(321);
  }

  // The level's own materials, so breakables get its rain, snow and light.
  setMaterials(mats, full) { this.mats = mats; this.full = full; this.foliageMat = mats.foliage; }

  add(type, x, z, opts = {}) {
    const def = DEFS[type];
    if (!def) return null;
    const geo = geometryFor(type, this.full);
    const group = new THREE.Group();
    const y = this.game.world.height(x, z);
    group.position.set(x, y, z);
    group.rotation.y = opts.rot || 0;
    const body = new THREE.Mesh(geo, this.mats.solid);
    body.castShadow = body.receiveShadow = true;
    group.add(body);
    this.game.levelGroup.add(group);
    const col = def.box ? this.game.world.addBox(x, z, def.box[0], def.box[1], opts.rot || 0, 'prop', def.h) : this.game.world.addCircle(x, z, def.r, 'prop', def.h);
    const item = { type, def, group, x, z, y, hp: def.hp * (opts.hpMult || 1), alive: true, col, wobble: 0, reach: def.box ? Math.max(def.box[0], def.box[1]) : def.r, drop: opts.drop, id: opts.id, onBreak: opts.onBreak };
    this.items.push(item);
    return item;
  }

  // Puts every prop on the finished ground (levels.js, after a level is laid out).
  settle() {
    for (const it of this.items) it.group.position.y = it.y = this.game.world.height(it.x, it.z);
  }

  // ---------------------------------------------------------------- bamboo
  addBamboo(stalks) {
    // stalks: [{x, z, h}]
    if (!stalks.length) return;
    const heights = [7, 8.5, 10];
    this.bambooGeos = heights.map((h, i) => bambooGeometry(h, i + 3, { full: this.full }));
    this.bambooTops = heights.map((h, i) => bambooGeometry(h, i + 3, { full: this.full, part: 'top' }));
    this.stumpGeo = bambooGeometry(8, 3, { part: 'stump' });
    const groups = heights.map(() => []);
    stalks.forEach((s) => { const v = s.v ?? Math.floor(this.r() * 3); groups[v].push({ ...s, v }); });
    groups.forEach((list, v) => {
      if (!list.length) return;
      const mesh = new THREE.InstancedMesh(this.bambooGeos[v], this.foliageMat, list.length);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.customDepthMaterial = this.foliageMat.userData.depth;
      const m = new THREE.Matrix4();
      list.forEach((s, i) => {
        s.y = this.game.world.height(s.x, s.z) - 0.1;
        s.rot = this.r() * Math.PI * 2;
        m.compose(new THREE.Vector3(s.x, s.y, s.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.rot), new THREE.Vector3(1, 1, 1));
        mesh.setMatrixAt(i, m);
        s.mesh = mesh; s.index = i; s.alive = true;
        s.col = this.game.world.addCircle(s.x, s.z, 0.12, 'bamboo', 6);
        this.bamboo.push(s);
      });
      mesh.computeBoundingSphere();
      this.game.levelGroup.add(mesh);
    });
  }

  cutBamboo(s, fromPos) {
    if (!s.alive) return;
    s.alive = false;
    s.col.active = false;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    s.mesh.setMatrixAt(s.index, zero);
    s.mesh.instanceMatrix.needsUpdate = true;
    const stump = new THREE.Mesh(this.stumpGeo, this.foliageMat);
    stump.position.set(s.x, s.y, s.z);
    stump.rotation.y = s.rot;
    stump.castShadow = true;
    this.game.levelGroup.add(stump);
    // The top topples away from the player.
    const pivot = new THREE.Group();
    pivot.position.set(s.x, s.y + BAMBOO_CUT, s.z);
    const top = new THREE.Mesh(this.bambooTops[s.v], this.foliageMat);
    top.rotation.y = s.rot;
    top.castShadow = true;
    pivot.add(top);
    this.game.levelGroup.add(pivot);
    const away = new THREE.Vector3(s.x - fromPos.x, 0, s.z - fromPos.z).normalize();
    const axis = new THREE.Vector3(away.z, 0, -away.x);
    this.falling.push({ pivot, axis, angle: 0, w: 0.6, life: 9, settled: false, len: [7, 8.5, 10][s.v] - BAMBOO_CUT });
    const cut = _v.set(s.x, s.y + BAMBOO_CUT, s.z);
    this.game.particles.leaves(cut.clone().setY(cut.y + 4), 14);
    this.game.particles.sparks(cut, away, 6, new THREE.Color(0xd8f0a0), 4);
    this.game.audio.sfx('bambooCut');
    const pts = this.game.scoring.add(10);
    this.game.ui.floatText(cut, `+${pts}`, 'points');
    this.game.scoring.destroyed++;
    if (this.r() < 0.08) this.game.powerups.drop(cut.clone().setY(s.y + 0.6));
  }

  // ---------------------------------------------------------------- hits
  meleeHit(player, def, hitSet, dmg) {
    const p = player.pos;
    const half = (def.arc * Math.PI) / 360;
    for (const it of this.items) {
      if (!it.alive || hitSet.has(it)) continue;
      const dx = it.x - p.x, dz = it.z - p.z;
      const d = Math.hypot(dx, dz) - it.reach;
      if (d > def.range) continue;
      if (def.arc < 360 && Math.abs(angleDiff(player.yaw, Math.atan2(dx, dz))) > half) continue;
      hitSet.add(it);
      this.damage(it, dmg, p);
    }
    for (const s of this.bamboo) {
      if (!s.alive || hitSet.has(s)) continue;
      const dx = s.x - p.x, dz = s.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d > def.range + 0.3) continue;
      if (def.arc < 360 && Math.abs(angleDiff(player.yaw, Math.atan2(dx, dz))) > half) continue;
      hitSet.add(s);
      this.cutBamboo(s, p);
    }
  }
  areaHit(pos, radius, dmg, source) {
    for (const it of this.items) {
      if (!it.alive) continue;
      if (Math.hypot(it.x - pos.x, it.z - pos.z) - it.reach > radius) continue;
      this.damage(it, dmg, pos);
    }
    if (source === this.game.player) for (const s of this.bamboo) if (s.alive && Math.hypot(s.x - pos.x, s.z - pos.z) < radius) this.cutBamboo(s, pos);
  }

  damage(it, dmg, from) {
    if (!it.alive) return;
    it.hp -= dmg;
    it.wobble = 1;
    it.wobbleDir = Math.atan2(it.x - from.x, it.z - from.z);
    const hp = _v.set(it.x, it.y + it.def.h * 0.5, it.z);
    if (it.hp > 0) {
      this.game.audio.sfx(it.def.metal ? 'hitArmor' : 'woodHit', { vol: 0.7 });
      this.game.particles.dust(hp, 3, FX_COLORS.dust, 0.4, 40);
      return;
    }
    this.destroy(it, from);
  }

  destroy(it, from) {
    it.alive = false;
    it.col.active = false;
    it.group.visible = false;
    const def = it.def;
    const center = new THREE.Vector3(it.x, it.y + def.h * 0.5, it.z);
    const away = new THREE.Vector3(it.x - from.x, 0, it.z - from.z).normalize();
    const d = def.debris;
    for (let i = 0; i < this.game.particles.n(d.n); i++) {
      _c.set(d.colors[i % d.colors.length]);
      const s = new THREE.Vector3(d.size[0] * (0.5 + this.r() * 0.7), d.size[1] * (0.6 + this.r() * 0.6), d.size[2] * (0.6 + this.r() * 0.6));
      const v = new THREE.Vector3((this.r() - 0.5) * 5 + away.x * 3, 2 + this.r() * 5, (this.r() - 0.5) * 5 + away.z * 3);
      const p = center.clone().add(new THREE.Vector3((this.r() - 0.5) * 0.6, (this.r() - 0.5) * def.h * 0.6, (this.r() - 0.5) * 0.6));
      this.game.particles.shard(p, v, s, _c, 4 + this.r() * 2);
    }
    this.game.particles.dust(center, 10, FX_COLORS.dust, 1, 90);
    if (def.embers) this.game.particles.embers(center, 14);
    if (def.explode) this._explode(it, center);
    this.game.audio.sfx(def.sound);
    this.game.scoring.destroyed++;
    const pts = this.game.scoring.add(def.points);
    this.game.ui.floatText(center, `+${pts}`, 'points');
    this.game.enemies.noise(center, 12);
    if (def.treasure) this.game.powerups.treasure(center, it.drop);
    else if (it.drop) this.game.powerups.spawn(it.drop, center);
    else if (this.r() < def.drop) this.game.powerups.drop(center);
    if (it.onBreak) it.onBreak(this.game, it);
  }

  _explode(it, center) {
    const R = it.def.explode.radius;
    this.game.particles.explosion(center);
    this.game.cam.shake(0.6);
    this.game.combat.hitstop(0.05);
    const p = this.game.player;
    if (p.alive && p.pos.distanceTo(center) < R) p.receiveHit({ dmg: 18, pos: center.clone(), knock: 9, knockdown: true, unblockable: true, id: `boom-${it.x}` });
    for (const e of this.game.enemies.list) {
      if (!e.alive || !e.active) continue;
      const d = e.pos.distanceTo(center);
      if (d < R) e.takeHit({ dmg: it.def.explode.dmg * (1 - d / R * 0.5), dir: new THREE.Vector3(e.pos.x - center.x, 0, e.pos.z - center.z).normalize(), knock: 9, stagger: 4, heavy: true, source: { pos: center }, guardBreak: true });
    }
    // Chain reactions.
    for (const o of this.items) if (o !== it && o.alive && Math.hypot(o.x - it.x, o.z - it.z) < R) setTimeout(() => this.damage(o, 80, center), 120 + this.r() * 120);
  }

  // Interact-to-open for chests.
  nearestChest(pos, maxD = 2.2) {
    let best = null, bd = maxD;
    for (const it of this.items) {
      if (!it.alive || !it.def.treasure) continue;
      const d = Math.hypot(it.x - pos.x, it.z - pos.z) - it.reach;
      if (d < bd) { bd = d; best = it; }
    }
    return best;
  }

  update(dt) {
    for (const it of this.items) {
      if (!it.alive || it.wobble <= 0) continue;
      it.wobble = Math.max(0, it.wobble - dt * 4);
      const a = Math.sin(it.wobble * 30) * it.wobble * 0.12;
      it.group.rotation.x = Math.cos(it.wobbleDir) * a;
      it.group.rotation.z = -Math.sin(it.wobbleDir) * a;
    }
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i];
      f.life -= dt;
      if (!f.settled) {
        f.w += (2 + 7 * Math.sin(f.angle)) * dt;
        f.angle += f.w * dt;
        if (f.angle >= 1.48) {
          f.angle = 1.48;
          if (f.w > 1.2) { f.w = -f.w * 0.2; this.game.audio.sfx('bambooFall'); this.game.particles.dust(f.pivot.position.clone().addScaledVector(new THREE.Vector3(f.axis.z, 0, -f.axis.x), -f.len * 0.6), 6); }
          else f.settled = true;
        }
        f.pivot.quaternion.setFromAxisAngle(f.axis, f.angle);
      }
      if (f.life < 1) f.pivot.scale.setScalar(Math.max(0.001, f.life));
      if (f.life <= 0) {
        f.pivot.removeFromParent();
        this.falling.splice(i, 1);
      }
    }
  }

  clear() {
    for (const it of this.items) it.group.removeFromParent();
    for (const f of this.falling) f.pivot.removeFromParent();
    this.items.length = 0;
    this.bamboo.length = 0;
    this.falling.length = 0;
  }

  get total() { return this.items.length + this.bamboo.length; }
}

export const DESTRUCTIBLE_TYPES = Object.keys(DEFS);
