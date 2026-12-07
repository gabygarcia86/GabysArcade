/*
 * Small 3D previews drawn over UI placeholders (shop cards, collection, lobby,
 * tournament opponents). Each preview is its own tiny scene rendered by the
 * Renderer's overlay canvas, clipped to the scrolling list that holds it.
 */
import * as THREE from "three";
import { clonePart, hasPart } from "../droids/models.js";
import { DroidRig } from "../droids/assembler.js";
import { PaintSet } from "../droids/paint.js";
import { DEFAULT_PAINT } from "../data/catalog.js";

let R = null;
const sharedPaint = { set: null };

export function initPreviews(renderer) {
  R = renderer;
}

function baseScene() {
  const scene = new THREE.Scene();
  scene.environment = R.previewEnv();
  scene.environmentIntensity = 0.55;
  const key = new THREE.DirectionalLight(0xfff1dc, 2.4);
  key.position.set(3, 5, 4);
  const rim = new THREE.DirectionalLight(0x5fd8ff, 1.6);
  rim.position.set(-4, 3, -4);
  scene.add(key, rim, new THREE.HemisphereLight(0xbfd6ff, 0x1a1410, 0.7));
  return scene;
}

function frame(camera, obj, { pad = 1.25, yaw = 0.6, pitch = 0.32 } = {}) {
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const radius = Math.max(0.05, size.length() / 2);
  const dist = (radius * pad) / Math.sin((camera.fov * Math.PI) / 360);
  camera.position.set(center.x + Math.sin(yaw) * dist * Math.cos(pitch), center.y + Math.sin(pitch) * dist, center.z + Math.cos(yaw) * dist * Math.cos(pitch));
  camera.lookAt(center);
  camera.near = dist / 50;
  camera.far = dist * 10;
  camera.updateProjectionMatrix();
  return center;
}

/** Preview of one part. category: body/dome/mobility/armor/accessory/weapon */
export function partPreview(el, id, category, opts = {}) {
  if (!R || !hasPart(id)) return () => {};
  if (!sharedPaint.set) sharedPaint.set = new PaintSet(DEFAULT_PAINT);
  const paint = opts.paint ? new PaintSet(opts.paint) : sharedPaint.set;
  const scene = baseScene();
  const pivot = new THREE.Group();
  const part = clonePart(id);
  part.traverse((o) => {
    if (o.isMesh) {
      const m = paint.materialFor(category, o.userData.slot);
      if (m) o.material = m;
      o.castShadow = false;
    }
  });
  pivot.add(part);
  scene.add(pivot);
  // center the part on the pivot
  const box = new THREE.Box3().setFromObject(part);
  const c = box.getCenter(new THREE.Vector3());
  part.position.sub(c);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
  frame(camera, pivot, { pad: opts.pad || 1.15, yaw: category === "weapon" ? 2.2 : 0.55 });
  let t = Math.random() * 6;
  const view = {
    el, scene, camera, clipEl: opts.clipEl,
    update(dt) {
      t += dt;
      pivot.rotation.y = opts.static ? 0.4 : t * 0.6;
      if (paint !== sharedPaint.set) paint.update(dt, t);
    },
  };
  const remove = R.addView(view);
  return () => {
    remove();
    if (paint !== sharedPaint.set) paint.dispose();
  };
}

/** Preview of a complete droid. Returns { dispose, rig, setBuild }. */
export function droidPreview(el, build, opts = {}) {
  if (!R) return { dispose() {}, rig: null, setBuild() {} };
  const scene = baseScene();
  const rig = new DroidRig(build, { shadows: false });
  scene.add(rig.root);
  // floor disc
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(0.9, 48),
    new THREE.MeshStandardMaterial({ color: 0x1a2533, roughness: 0.6, metalness: 0.4, transparent: true, opacity: 0.8 }),
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 0.9, 64), new THREE.MeshBasicMaterial({ color: opts.ring || 0xffb547 }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.002;
  scene.add(ring);
  const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 50);
  const reframe = () => {
    const h = Math.max(1.2, rig.height);
    camera.position.set(1.9 * (h / 1.4), h * 0.85, 3.4 * (h / 1.4));
    camera.lookAt(0, h * 0.45, 0);
  };
  reframe();
  let t = Math.random() * 6;
  const view = {
    el, scene, camera, clipEl: opts.clipEl,
    update(dt) {
      t += dt;
      rig.root.rotation.y = opts.facing !== undefined ? opts.facing : t * 0.45 + (opts.phase || 0);
      rig.update(dt, {});
    },
  };
  const remove = R.addView(view);
  return {
    rig,
    setBuild(b) {
      rig.setBuild(b);
      rig.setPaint(b.paint);
      reframe();
    },
    dispose() {
      remove();
      rig.dispose();
      floor.geometry.dispose();
      floor.material.dispose();
      ring.geometry.dispose();
      ring.material.dispose();
    },
  };
}

/** Tracks every preview inside a container so a screen can drop them all at once. */
export class PreviewGroup {
  constructor() {
    this.items = [];
  }
  add(disposer) {
    this.items.push(typeof disposer === "function" ? disposer : () => disposer.dispose());
    return disposer;
  }
  clear() {
    for (const d of this.items) d();
    this.items = [];
  }
}
