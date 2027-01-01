// Keeps the chunks around the player ready: asks the worker for the nearest missing ones, writes their ground into
// two maps on the graphics card, and forgets chunks that are far behind. The maps wrap around like the inside of
// a ball: a new chunk takes the place of the one that left on the other side, so memory never grows.
//   near: chunks of 32 m with everything small, 256 m across. far: chunks of 256 m with trees, 2 km across.
import * as THREE from 'three';
import { WORLD } from '../config.js';
import { G } from '../effects/shading.js';
import { makeChunk, WorldGenerator } from './WorldGenerator.js';

const mod = (a, n) => ((a % n) + n) % n;

class Layer {
  constructor(far, span, size, page) {
    Object.assign(this, { far, span, size, page, count: span / page, cells: (size * page) / span });
    this.chunks = new Map(); // "x,z" -> chunk
    this.wanted = new Set(); // on order at the worker
    this.data = new Uint16Array(size * size * 4);
    this.texture = this._texture(size, this.data);
    this.patch = this._texture(this.cells, new Uint16Array(this.cells * this.cells * 4));
    this.version = 0; // changes when chunks come or go
  }
  _texture(size, data) {
    const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.HalfFloatType);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  }
}

export class ChunkManager {
  constructor(renderer) {
    this.renderer = renderer;
    this.near = new Layer(false, WORLD.nearSpan, WORLD.nearSize, WORLD.page);
    this.far = new Layer(true, WORLD.farSpan, WORLD.farSize, WORLD.farPage);
    G.tNear.value = this.near.texture;
    G.tFar.value = this.far.texture;
    this.arrived = [];
    this.made = 0;
    try {
      this.worker = new Worker(new URL('./worldWorker.js', import.meta.url), { type: 'module' });
      this.worker.onmessage = ({ data }) => this.arrived.push(data);
      this.worker.onerror = (e) => { console.warn('The world worker stopped. Chunks are made in the game itself.', e.message || ''); this._noWorker(); };
    } catch (e) { this._noWorker(); }
  }
  _noWorker() {
    this.worker = null;
    this.near.wanted.clear();
    this.far.wanted.clear();
  }
  setSeed(seed) {
    this.seed = seed >>> 0;
    this.world = new WorldGenerator(this.seed);
    this.arrived.length = 0;
    for (const l of [this.near, this.far]) { l.chunks.clear(); l.wanted.clear(); l.version++; }
  }

  // The chunks a layer should have around a place, nearest first
  _missing(l, x, z) {
    const cx = Math.round(x / l.page), cz = Math.round(z / l.page), half = l.count / 2;
    let best = null, near = Infinity;
    for (let pz = cz - half; pz < cz + half; pz++) {
      for (let px = cx - half; px < cx + half; px++) {
        const key = `${px},${pz}`;
        if (l.chunks.has(key) || l.wanted.has(key)) continue;
        const d = (px + 0.5 - x / l.page) ** 2 + (pz + 0.5 - z / l.page) ** 2;
        if (d < near) { near = d; best = { key, px, pz }; }
      }
    }
    return best && { ...best, d: Math.sqrt(near) * l.page, far: l.far, span: l.page, cells: l.cells, seed: this.seed };
  }
  // x, z: where the player is in the world. budget: how many new chunks may be written in this frame
  update(x, z, budget = 2) {
    for (const l of [this.near, this.far]) {
      const cx = Math.round(x / l.page), cz = Math.round(z / l.page), half = l.count / 2;
      if (l.cx !== cx || l.cz !== cz) {
        l.cx = cx;
        l.cz = cz;
        for (const [key, c] of l.chunks) if (c.px < cx - half || c.px >= cx + half || c.pz < cz - half || c.pz >= cz + half) { l.chunks.delete(key); l.version++; }
      }
    }
    while (this.near.wanted.size + this.far.wanted.size < 6) {
      const a = this._missing(this.near, x, z), b = this._missing(this.far, x, z), next = a && (!b || a.d < b.d * 0.6) ? a : b;
      if (!next) break;
      (next.far ? this.far : this.near).wanted.add(next.key);
      if (this.worker) this.worker.postMessage(next);
      else { this.arrived.push(makeChunk(next)); break; }
    }
    while (budget-- > 0 && this.arrived.length) this._store(this.arrived.shift());
  }
  _store(c) {
    if (c.seed !== this.seed) return;
    const l = c.far ? this.far : this.near, half = l.count / 2;
    l.wanted.delete(c.key);
    if (c.px < l.cx - half || c.px >= l.cx + half || c.pz < l.cz - half || c.pz >= l.cz + half) return; // the player has left already
    const u = mod(c.px, l.count) * l.cells, v = mod(c.pz, l.count) * l.cells;
    for (let j = 0; j < l.cells; j++) l.data.set(c.map.subarray(j * l.cells * 4, (j + 1) * l.cells * 4), ((v + j) * l.size + u) * 4);
    l.patch.image.data.set(c.map);
    l.patch.needsUpdate = true;
    this.renderer.initTexture(l.texture);
    this.renderer.copyTextureToTexture(l.patch, l.texture, null, new THREE.Vector2(u, v));
    c.map = null;
    c.x = c.px * l.page;
    c.z = c.pz * l.page;
    l.chunks.set(c.key, c);
    l.version++;
    this.made++;
  }
  // Is everything within so many metres there? Returns the share from 0 to 1.
  ready(x, z, r) {
    let all = 0, have = 0;
    for (const l of [this.near, this.far]) {
      const R = Math.min(r, l.span / 2 - l.page);
      for (let pz = Math.floor((z - R) / l.page); pz <= Math.floor((z + R) / l.page); pz++) for (let px = Math.floor((x - R) / l.page); px <= Math.floor((x + R) / l.page); px++) { all++; if (l.chunks.has(`${px},${pz}`)) have++; }
    }
    return have / all;
  }
  restore() { this.near.texture.needsUpdate = this.far.texture.needsUpdate = true; } // after the graphics card lost everything
}
