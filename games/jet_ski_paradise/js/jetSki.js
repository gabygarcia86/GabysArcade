// Jet ski models from Blender. Each ski is one painted mesh, a turning handlebar set and a
// windscreen, with a light version for skis far away. Colours, finish, graphics, number and
// decals come from the player's choices.
import * as THREE from 'three';
import { FINISHES, EXHAUSTS, skiById } from './data.js';
import { models } from './assets.js';
import { gfx } from './gfx.js';
import { kitMaterial, mergeParts, LAYER } from './surface.js';
import { skiTexture, SKI_ATLAS as ATLAS } from './prints.js';

const FLAT = [ATLAS.flat[0] / ATLAS.w, ATLAS.flat[1] / ATLAS.h];
const inBox = ([x, y, w, h]) => (u, v, out) => { out[0] = (x + Math.min(0.999, Math.max(0.001, u)) * w) / ATLAS.w; out[1] = (y + Math.min(0.999, Math.max(0.001, v)) * h) / ATLAS.h; };
const UV = { deck: inBox(ATLAS.deck), side: inBox(ATLAS.side), screen: inBox(ATLAS.screen) };

const cache = {};
const sharedMat = (name, make) => cache[name] || (cache[name] = make());

// How every material of the Blender model looks with these choices.
function styles(c) {
  const f = FINISHES.find((x) => x.id === c.finish) || FINISHES[0];
  const ex = EXHAUSTS.find((e) => e.id === c.exhaust) || EXHAUSTS[0];
  const lin = (hex) => new THREE.Color(hex);
  const coat = f.id === 'chrome' ? 0.4 : 1;
  const paint = { rough: f.rough, metal: f.metal, coat, glow: f.emissive || 0 };
  return {
    paint: { ...paint, uv: UV.deck },
    side: { ...paint, uv: UV.side },
    paint2: { ...paint, glow: 0, color: lin(c.secondary) },
    black: { color: [0.022, 0.024, 0.028], rough: 0.62 },
    mat: { color: [0.045, 0.05, 0.058], rough: 0.92, layer: LAYER.deck, det: 1 },
    seat: { color: lin(c.seat).multiplyScalar(1.15), rough: 0.55, layer: LAYER.seat, det: 1 },
    seat2: { color: lin(c.secondary), rough: 0.5, layer: LAYER.seat, det: 1 },
    bar: { color: lin(c.handlebar), rough: 0.3, metal: 0.55, coat: 0.5 },
    grip: { color: [0.016, 0.017, 0.019], rough: 0.85 },
    exhaust: { color: lin(ex.color), rough: ex.rough, metal: ex.metal },
    metal: { color: [0.62, 0.64, 0.67], rough: 0.22, metal: 1 },
    glass: { color: [0.03, 0.06, 0.08], rough: 0.06, metal: 0.3, coat: 1 },
    light: { color: [1, 0.97, 0.88], rough: 0.2, glow: 1.6 },
    screen: { uv: UV.screen, rough: 0.12, glow: 0.9, coat: 1 },
    carbon: { color: [0.03, 0.032, 0.036], rough: 0.36, metal: 0.25, layer: LAYER.carbon, det: 7, coat: 1 },
  };
}

export class JetSkiModel {
  // custom: { main, secondary, seat, handlebar, graphic, decal, exhaust, finish, number }
  // opts.far: 'never' (player), 'always' (light model only) or 'both' (setFar switches).
  constructor(skiId, custom, opts = {}) {
    this.def = skiById(skiId);
    this.custom = { ...this.def.colors, number: 7, ...custom };
    this.far = opts.far || 'never';
    this.group = new THREE.Group(); // positioned by physics
    this.trickPivot = new THREE.Group(); // tricks rotate this
    this.group.add(this.trickPivot);
    this.body = new THREE.Group();
    this.trickPivot.add(this.body);
    this.build();
  }

  build() {
    const { def, custom: c } = this;
    const shape = def.shape;
    const src = models[`ski_${def.id}`].nodes;
    const g = gfx();
    const look = styles(c);
    this.mat = kitMaterial({ map: skiTexture(c, def.name, this.far === 'never' ? g.atlas : g.atlasFar) });
    const glass = sharedMat('glass', () => new THREE.MeshStandardMaterial({ color: 0x2b4654, roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }));

    this.bars = new THREE.Group();
    this.bars.position.set(0, 0.12 + shape.deck * 0.35 + 0.35, 0.32); // the steering axis
    this.body.add(this.bars);
    const mesh = (parent, items, mat, cast = true) => {
      const m = new THREE.Mesh(mergeParts(items, FLAT), mat);
      m.castShadow = cast;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };
    const make = (far) => {
      const tail = far ? '_far' : '';
      const out = [];
      const list = (node, skip) => Object.entries(src[`${def.id}_${node}${tail}`].parts).filter(([m]) => m !== skip).map(([m, p]) => [p, look[m] || look.black]);
      out.push(mesh(this.body, list('body', far ? '' : 'glass'), this.mat));
      const bars = mesh(this.bars, list('bars'), this.mat);
      bars.position.copy(this.bars.position).negate(); // The parts are stored in ski space.
      out.push(bars);
      const pane = !far && src[`${def.id}_body`].parts.glass;
      if (pane) { const m = mesh(this.body, [[pane, {}]], glass, false); m.renderOrder = 2; out.push(m); }
      return out;
    };
    if (this.far !== 'always') this.near = make(false);
    if (this.far !== 'never') { this.distant = make(true); if (this.near) for (const m of this.distant) m.visible = false; }

    // Where the rider sits and holds on (in body space), and where the jet leaves the hull.
    const seatY = 0.12 + shape.deck * 0.35 + 0.25;
    const reach = { race: 0.345, sport: 0.33, touring: 0.325 }[shape.bars];
    this.seatTop = new THREE.Vector3(0, seatY, -0.22);
    this.gripL = new THREE.Vector3(reach, seatY + 0.27, 0.25);
    this.gripR = new THREE.Vector3(-reach, seatY + 0.27, 0.25);
    this.nozzleLocal = new THREE.Vector3(0, -0.28 + 0.14, -shape.len / 2 - 0.25);
  }

  setFar(on) {
    if (!this.near || !this.distant || this.distant[0].visible === on) return;
    for (const m of this.distant) m.visible = on;
    for (const m of this.near) m.visible = !on;
  }

  setSteer(v) {
    this.bars.rotation.y = -v * 0.34;
  }

  // See-through copy for the ghost of a time trial.
  makeGhost(opacity) {
    this.mat.transparent = true;
    this.mat.opacity = opacity;
    this.mat.depthWrite = false;
    this.group.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  }

  dispose() {
    this.group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    this.mat.dispose();
  }
}
