/* Simple shapes in the format of the shared material (see core/materials.js). */
import * as THREE from "three";
import { SURFACES } from "../core/materials.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const c = new THREE.Color();

/** Give any geometry the attributes the shared material needs. */
export function dressGeometry(g, color, surface = "plastic", power = 1) {
  const n = g.attributes.position.count;
  const s = SURFACES[surface];
  c.set(color);
  const col = new Float32Array(n * 4);
  const surf = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    col.set([c.r * power, c.g * power, c.b * power, 1], i * 4);
    for (let k = 0; k < 4; k++) surf[i * 4 + k] = s[k] * 255;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 4));
  g.setAttribute("aSurf", new THREE.BufferAttribute(surf, 4, true));
  g.setAttribute("aSlot", new THREE.BufferAttribute(new Uint8Array(n), 1, true));
  return g;
}

export function boxGeo(w, h, d, color, surface, power) {
  const g = new THREE.BoxGeometry(w, h, d);
  // texture coordinates in meters, so wood grain keeps its size
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, p.getX(i), p.getZ(i));
    else if (Math.abs(n.getX(i)) > 0.5) uv.setXY(i, p.getZ(i), p.getY(i));
    else uv.setXY(i, p.getX(i), p.getY(i));
  }
  return dressGeometry(g, color, surface, power);
}

export const cylGeo = (r0, r1, h, color, surface, sides = 20, power) => dressGeometry(new THREE.CylinderGeometry(r0, r1, h, sides), color, surface, power);
export const sphereGeo = (r, color, surface, power) => dressGeometry(new THREE.SphereGeometry(r, 20, 14), color, surface, power);
export const at = (g, x, y, z, ry = 0, rx = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, "YXZ")), new THREE.Vector3(1, 1, 1)));

/** Merge shapes, whether indexed or not. */
export const mergeGeo = (list) => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)));
