// Power-ups, currency and collectibles. Each pickup is a small glowing 3D object with a halo and,
// for rare ones, a light beam. Drops come from enemies and props through a weighted table.
import * as THREE from 'three';
import { G, xf } from './models.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, clamp } from './utils.js';
import { POINTS } from './scoring.js';

export const ITEMS = {
  health: { name: 'Health Orb', color: 0x5aff7a, kind: 'orb', magnet: true },
  ki: { name: 'Ki Orb', color: 0x5ad8ff, kind: 'orb', magnet: true },
  damage: { name: 'Damage Boost', color: 0xff4a3a, kind: 'orb', magnet: true, beam: true, time: 15 },
  speed: { name: 'Speed Boost', color: 0xffe04a, kind: 'orb', magnet: true, beam: true, time: 12 },
  defense: { name: 'Defense Boost', color: 0x4a7aff, kind: 'orb', magnet: true, beam: true, time: 15 },
  double: { name: 'Double Score', color: 0xd86aff, kind: 'orb', magnet: true, beam: true, time: 20 },
  special: { name: 'Spirit Orb', color: 0xe8fbff, kind: 'orb', magnet: true, beam: true },
  coin: { name: 'Ancient Coin', color: 0xffcc4a, kind: 'coin', magnet: true },
  steel: { name: 'Tamahagane Steel', color: 0xc8d8f0, kind: 'steel', magnet: true, beam: true },
  scroll: { name: 'Hidden Scroll', color: 0xffe0a0, kind: 'scroll', beam: true, collectible: true },
  emblem: { name: 'Samurai Emblem', color: 0xffd040, kind: 'emblem', beam: true, collectible: true },
  treasure: { name: 'Secret Treasure', color: 0xffb030, kind: 'treasure', beam: true, collectible: true },
};

const DROP_TABLE = [['health', 28], ['coin', 34], ['ki', 18], ['damage', 5], ['speed', 5], ['defense', 5], ['double', 4], ['special', 2], ['steel', 4]];

let _haloTex = null;
export function haloTexture() {
  if (_haloTex) return _haloTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  // Fades out softly, so that no edge shows in the dark levels.
  for (const [at, a] of [[0, 1], [0.15, 0.68], [0.3, 0.34], [0.45, 0.14], [0.6, 0.05], [0.8, 0.01], [1, 0]]) grd.addColorStop(at, `rgba(255,255,255,${a})`);
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  _haloTex = new THREE.CanvasTexture(c);
  return _haloTex;
}

const geoCache = {};
function shapeFor(kind) {
  if (geoCache[kind]) return geoCache[kind];
  let g;
  if (kind === 'orb') g = new THREE.IcosahedronGeometry(0.22, 1);
  else if (kind === 'coin') { g = new THREE.CylinderGeometry(0.2, 0.2, 0.04, 14); g.rotateX(Math.PI / 2); }
  else if (kind === 'steel') g = mergeGeometries([G.box(0.4, 0.12, 0.18), xf(G.box(0.32, 0.08, 0.14), [0, 0.1, 0])]);
  else if (kind === 'scroll') g = mergeGeometries([xf(G.cyl(0.07, 0.07, 0.5, 8), [0, 0, 0], [0, 0, 90]), xf(G.cyl(0.09, 0.09, 0.06, 8), [0.27, 0, 0], [0, 0, 90]), xf(G.cyl(0.09, 0.09, 0.06, 8), [-0.27, 0, 0], [0, 0, 90])]);
  else if (kind === 'emblem') { g = mergeGeometries([xf(G.cyl(0.26, 0.26, 0.05, 12), [0, 0, 0], [90, 0, 0]), xf(G.torus(0.2, 0.03, 4, 16), [0, 0, 0.03])]); }
  else g = mergeGeometries([G.box(0.5, 0.3, 0.35), xf(G.box(0.52, 0.12, 0.37), [0, 0.2, 0])]);
  geoCache[kind] = g;
  return g;
}

export class Powerups {
  constructor(game) {
    this.game = game;
    this.items = [];
    this.r = rng(555);
    this._v = new THREE.Vector3();
  }

  _make(type, pos, opts = {}) {
    const info = ITEMS[type];
    const group = new THREE.Group();
    const c = new THREE.Color(info.color);
    const mat = info.kind === 'orb'
      ? new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(1.8), toneMapped: false })
      : new THREE.MeshStandardMaterial({ color: c, metalness: info.kind === 'scroll' ? 0 : 0.85, roughness: 0.3, emissive: c.clone().multiplyScalar(0.35) });
    const body = new THREE.Mesh(shapeFor(info.kind), mat);
    group.add(body);
    if (info.kind === 'orb') {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.015, 4, 24), new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(2), toneMapped: false }));
      group.add(ring);
      group.userData.ring = ring;
    }
    if (info.kind === 'scroll') {
      const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.16), new THREE.MeshStandardMaterial({ color: 0xb3261e }));
      group.add(ribbon);
    }
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: c, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    halo.scale.setScalar(info.collectible ? 1.6 : 1.1);
    group.add(halo);
    if (info.beam) {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.25, 4, 8, 1, true), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      beam.position.y = 1.8;
      group.add(beam);
    }
    group.position.copy(pos);
    this.game.levelGroup.add(group);
    const item = {
      type, info, group, body, pos: group.position, vel: new THREE.Vector3(opts.vx || 0, opts.vy || 0, opts.vz || 0),
      age: 0, life: info.collectible ? Infinity : 30, phase: this.r() * 6, id: opts.id, value: opts.value, settled: !opts.vy,
      baseY: this.game.world.height(pos.x, pos.z) + (info.collectible ? 1.0 : 0.7),
    };
    if (!opts.vy) item.pos.y = item.baseY;
    this.items.push(item);
    return item;
  }

  spawn(type, pos, opts = {}) {
    const a = this.r() * Math.PI * 2;
    return this._make(type, pos.clone(), { vx: Math.cos(a) * 1.5, vy: 4.5, vz: Math.sin(a) * 1.5, ...opts });
  }
  drop(pos) {
    const total = DROP_TABLE.reduce((s, d) => s + d[1], 0);
    let roll = this.r() * total;
    for (const [type, w] of DROP_TABLE) {
      roll -= w;
      if (roll <= 0) {
        if (type === 'coin') { const n = 1 + Math.floor(this.r() * 3); for (let i = 0; i < n; i++) this.spawn('coin', pos, { value: 5 + Math.floor(this.r() * 10) }); }
        else this.spawn(type, pos);
        return;
      }
    }
  }
  dropFromEnemy(enemy) {
    const big = enemy.boss ? 1 : enemy.type === 'heavy' || enemy.type === 'sumo' || enemy.type === 'elite' ? 0.6 : 0.4;
    const pos = enemy.pos.clone().setY(enemy.pos.y + 1);
    for (let i = 0; i < 1 + Math.floor(this.r() * 3); i++) this.spawn('coin', pos, { value: 5 + Math.floor(this.r() * 8) });
    if (this.r() < big) this.drop(pos);
    if (enemy.boss) { for (let i = 0; i < 3; i++) this.spawn('steel', pos); this.spawn('health', pos); }
  }
  treasure(pos, special) {
    for (let i = 0; i < 6; i++) this.spawn('coin', pos, { value: 10 + Math.floor(this.r() * 15) });
    this.spawn('steel', pos);
    if (this.r() < 0.5) this.drop(pos);
    if (special) this.spawn(special.type, pos, { id: special.id });
  }
  // Level-placed collectible (skipped if already found in this save).
  place(type, x, z, id, y = null) {
    if (id && this.game.save.isFound(this.game.levelIndex, id)) return null;
    const pos = new THREE.Vector3(x, (y ?? this.game.world.height(x, z)), z);
    const it = this._make(type, pos, { id });
    if (y != null) { it.baseY = y + 1; it.fixed = true; }
    return it;
  }

  // Puts what the level placed on the finished ground, except where it gave a height.
  settle() {
    for (const it of this.items) if (!it.fixed) it.pos.y = it.baseY = this.game.world.height(it.pos.x, it.pos.z) + (it.info.collectible ? 1.0 : 0.7);
  }

  collect(it) {
    const g = this.game, p = g.player, s = g.scoring;
    const info = it.info;
    g.particles.pickup(it.pos.clone(), new THREE.Color(info.color));
    let label = info.name;
    switch (it.type) {
      case 'health': p.heal(p.maxHp * 0.3); g.audio.sfx('heal'); break;
      case 'ki': p.ki = Math.min(p.maxKi, p.ki + 35); g.audio.sfx('pickup'); break;
      case 'special': p.ki = p.maxKi; g.audio.sfx('powerup'); label = 'Spirit Orb: special ready'; break;
      case 'damage': p.buffs.damage = info.time; g.audio.sfx('powerup'); break;
      case 'speed': p.buffs.speed = info.time; g.audio.sfx('powerup'); break;
      case 'defense': p.buffs.defense = info.time; g.audio.sfx('powerup'); break;
      case 'double': s.doubleT = info.time; g.audio.sfx('powerup'); break;
      case 'coin': s.coins += it.value || 10; g.audio.sfx('coin'); label = null; break;
      case 'steel': s.steel += 1; g.audio.sfx('steel'); break;
      case 'scroll': case 'emblem': case 'treasure': {
        s.collectibles++;
        const pts = s.add(POINTS.collectible, { noCombo: true });
        if (it.id) g.save.markFound(g.levelIndex, it.id);
        if (it.type === 'treasure') { s.steel += 3; s.coins += 150; }
        if (it.type === 'emblem') s.steel += 1;
        g.audio.sfx('collectible');
        g.ui.floatText(it.pos, `+${pts}`, 'points');
        if (it.type === 'scroll') g.ui.showScroll(g.level.scrollText(it.id));
        break;
      }
      default: break;
    }
    if (label) g.ui.toast(label, info.color);
  }

  update(dt) {
    const p = this.game.player;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.age += dt;
      it.life -= dt;
      if (!it.settled) {
        it.vel.y -= 14 * dt;
        it.pos.addScaledVector(it.vel, dt);
        const gy = this.game.world.height(it.pos.x, it.pos.z) + 0.4;
        if (it.pos.y <= gy && it.vel.y < 0) {
          it.pos.y = gy;
          it.vel.multiplyScalar(0.35);
          it.vel.y = Math.abs(it.vel.y) > 1.5 ? -it.vel.y * 0.4 : 0;
          if (it.vel.y === 0) { it.settled = true; it.baseY = gy + 0.3; }
        }
      } else {
        it.pos.y = it.baseY + Math.sin(it.age * 2.4 + it.phase) * 0.12;
      }
      it.body.rotation.y += dt * (it.type === 'coin' ? 4 : 1.5);
      if (it.group.userData.ring) { it.group.userData.ring.rotation.x += dt * 2; it.group.userData.ring.rotation.y += dt * 1.3; }
      // Blink before despawning.
      if (it.life < 5) it.group.visible = Math.sin(it.life * 18) > -0.3;
      if (p && p.alive) {
        const dx = p.pos.x - it.pos.x, dz = p.pos.z - it.pos.z, dy = p.pos.y + 1 - it.pos.y;
        const d = Math.hypot(dx, dz);
        if (it.info.magnet && d < 2.8 && it.age > 0.4) {
          const k = (1 - d / 2.8) * 14 * dt + 0.02;
          it.pos.x += dx * k; it.pos.z += dz * k; it.baseY += dy * k * 0.5;
          it.settled = true;
        }
        if (d < (it.info.collectible ? 1.2 : 0.9) && Math.abs(dy) < 2) {
          this.collect(it);
          this._remove(i);
          continue;
        }
      }
      if (it.life <= 0) this._remove(i);
    }
  }

  _remove(i) {
    const it = this.items[i];
    it.group.removeFromParent();
    it.group.traverse((o) => { if (o.material) o.material.dispose(); });
    this.items.splice(i, 1);
  }
  clear() {
    for (let i = this.items.length - 1; i >= 0; i--) this._remove(i);
  }
}
