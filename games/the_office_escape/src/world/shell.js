/*
 * Builds a room's floor, walls and ceiling, and bakes their light.
 *
 * The plan is a union of rectangles, so rooms can be L-shaped or have alcoves. Every
 * surface has a lightmap worked out from the room's lamps, its corners and the furniture
 * standing on the floor.
 */
import * as THREE from "three";
import { texture } from "../core/materials.js";
import { boxGeo, at, mergeGeo } from "./geometry.js";

/** Meters covered by one repeat of each texture, and how shiny it is. */
const TEXTURES = {
  carpet: [1.7, 0.96], carpet_grid: [2, 0.96], concrete: [2.2, 0.8], wood: [0.8, 0.5], floorboards: [1.8, 0.45],
  plaster: [2, 0.92], tiles: [1, 0.22], ceiling: [3.6, 0.95], corduroy: [0.4, 0.95],
};
const loaded = {};
function tex(name) {
  return (loaded[name] ||= { map: texture(`${name}_albedo`, true), normalMap: texture(`${name}_normal`) });
}
export function preloadTextures() { Object.keys(TEXTURES).forEach(tex); }

/** The shell gets most of its light from the lightmap, so live lamps count for less. */
export const LIVE_LIGHT = 0.5;

export function shellMaterial({ tex: name, color = "#ffffff", rough, env }, opts) {
  const [, roughness] = TEXTURES[name] || [1, 0.9];
  const mat = new THREE.MeshStandardMaterial({ color, vertexColors: true, roughness: rough ?? roughness, metalness: 0, ...(name ? tex(name) : {}), lightMap: opts.lightMap, envMap: env, envMapIntensity: 0.35 });
  mat.normalScale?.set(0.8, 0.8);
  mat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\nreflectedLight.directDiffuse *= ${LIVE_LIGHT.toFixed(2)};`);
  };
  mat.customProgramCacheKey = () => "office-shell";
  return mat;
}

/** Outline of a union of rectangles: wall segments with the direction that faces inside. */
export function outline(rects) {
  const xs = [...new Set(rects.flatMap((r) => [r[0], r[2]]))].sort((a, b) => a - b);
  const zs = [...new Set(rects.flatMap((r) => [r[1], r[3]]))].sort((a, b) => a - b);
  const inside = (i, j) => {
    if (i < 0 || j < 0 || i >= xs.length - 1 || j >= zs.length - 1) return false;
    const x = (xs[i] + xs[i + 1]) / 2, z = (zs[j] + zs[j + 1]) / 2;
    return rects.some((r) => x > r[0] && x < r[2] && z > r[1] && z < r[3]);
  };
  const cells = [];
  const segs = [];
  const push = (axis, at, a, b, sign) => {
    const prev = segs.find((s) => s.axis === axis && s.at === at && s.sign === sign && s.b === a);
    if (prev) prev.b = b; else segs.push({ axis, at, a, b, sign });
  };
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) if (inside(i, j)) cells.push([xs[i], zs[j], xs[i + 1], zs[j + 1]]);
  // axis "x": the wall runs along x at z = at. sign: which way inside is
  for (let j = 0; j <= zs.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) {
    if (inside(i, j) && !inside(i, j - 1)) push("x", zs[j], xs[i], xs[i + 1], 1);
    if (!inside(i, j) && inside(i, j - 1)) push("x", zs[j], xs[i], xs[i + 1], -1);
  }
  for (let i = 0; i <= xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
    if (inside(i, j) && !inside(i - 1, j)) push("z", xs[i], zs[j], zs[j + 1], 1);
    if (!inside(i, j) && inside(i - 1, j)) push("z", xs[i], zs[j], zs[j + 1], -1);
  }
  return { cells, segs, contains: (x, z, m = 0) => rects.some((r) => x > r[0] + m && x < r[2] - m && z > r[1] + m && z < r[3] - m) };
}

class Quads {
  constructor() { this.p = []; this.n = []; this.uv = []; this.l = []; this.c = []; this.i = []; }
  add(corners, normal, uvs, lms, color) {
    const k = this.p.length / 3;
    for (let q = 0; q < 4; q++) { this.p.push(...corners[q]); this.n.push(...normal); this.uv.push(...uvs[q]); this.l.push(...lms[q]); this.c.push(color.r, color.g, color.b); }
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  build() {
    const g = new THREE.BufferGeometry();
    const set = (name, arr, size) => g.setAttribute(name, new THREE.Float32BufferAttribute(arr, size));
    set("position", this.p, 3); set("normal", this.n, 3); set("uv", this.uv, 2); set("uv1", this.l, 2); set("color", this.c, 3);
    g.setIndex(this.i);
    return g;
  }
}

/** The hole in the wall is this much larger than the door, so its edge hides behind the frame. Level with it, the two flicker. */
const TUCK = 0.03;

/**
 * spec      { plan, h, floor, wall, ceil, skirt }
 * openings  [{ axis, at, u, y, w, h }]
 * env       { lamps, blobs, ambient, texel, envMap }
 */
export function buildShell(spec, openings, env) {
  const { plan, h } = spec;
  const { cells, segs, contains } = outline(plan);
  const x0 = Math.min(...plan.map((r) => r[0])), x1 = Math.max(...plan.map((r) => r[2]));
  const z0 = Math.min(...plan.map((r) => r[1])), z1 = Math.max(...plan.map((r) => r[3]));
  const W = x1 - x0, D = z1 - z0;
  const simple = plan.length === 1;

  // ---- lightmap layout: floor and ceiling side by side, then the walls in rows ----
  const t = env.texel;
  const fw = Math.ceil(W * t) + 2, fd = Math.ceil(D * t) + 2, wh = Math.ceil(h * t) + 2;
  let size = fw * 2, cx = 0, cy = fd, rows = 1;
  const rects = segs.map((s) => {
    const w = Math.ceil((s.b - s.a) * t) + 2;
    size = Math.max(size, w);
    if (cx + w > size) { cx = 0; cy += wh; rows++; }
    const r = { x: cx, y: cy, w, h: wh };
    cx += w;
    return r;
  });
  const TH = fd + rows * wh;
  const data = new Uint8Array(size * TH * 4);
  const lm = (r, u, v) => [(r.x + 1 + u * (r.w - 2)) / size, (r.y + 1 + v * (r.h - 2)) / TH];

  // ---- light at a point ----
  const lamps = env.lamps;
  const amb = new THREE.Color(env.ambient.color).multiplyScalar(env.ambient.power);
  const seen = (ax, az, bx, bz) => {
    if (simple) return 1;
    let hit = 0;
    for (let i = 1; i < 8; i++) if (!contains(ax + ((bx - ax) * i) / 8, az + ((bz - az) * i) / 8, -0.05)) hit++;
    return hit ? 0 : 1;
  };
  const write = (px, py, x, y, z, nx, ny, nz, ao) => {
    const up = ny < 0 ? 2.1 : 1; // ceilings get the light the floor throws back
    let r = amb.r * up, g = amb.g * up, b = amb.b * up;
    for (const L of lamps) {
      const dx = L.x - x, dy = L.y - y, dz = L.z - z;
      const d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2) + 1e-4;
      if (d > L.reach * 1.5) continue;
      const facing = (dx * nx + dy * ny + dz * nz) / d;
      const e = (L.power * Math.max(0, facing * 0.8 + 0.2)) / (1 + d2 * 0.16) * Math.max(0, 1 - d / (L.reach * 1.5)) * seen(x, z, L.x, L.z);
      r += L.r * e; g += L.g * e; b += L.b * e;
    }
    const k = (py * size + px) * 4;
    // stored with sRGB encoding for precision in the dark; 2 is the brightest value
    const enc = (v) => 255 * Math.min(1, Math.pow(Math.min(1, (v * ao) / 2), 1 / 2.2));
    data[k] = enc(r); data[k + 1] = enc(g); data[k + 2] = enc(b); data[k + 3] = 255;
  };
  const edgeDistance = (x, z) => {
    if (simple) return [Math.min(x - x0, x1 - x), Math.min(z - z0, z1 - z)];
    let dx = 9, dz = 9;
    for (const s of segs) {
      const [u, v] = s.axis === "x" ? [x, z] : [z, x];
      if (u < s.a - 0.1 || u > s.b + 0.1) continue;
      const d = Math.abs(v - s.at);
      if (s.axis === "x") dz = Math.min(dz, d); else dx = Math.min(dx, d);
    }
    return [dx, dz];
  };
  const corner = (d) => 1 - 0.42 * Math.exp(-Math.max(0, d) / 0.28);
  for (let j = 0; j < fd; j++) for (let i = 0; i < fw; i++) {
    const x = x0 + (Math.max(0, Math.min(fw - 3, i - 1)) / (fw - 3)) * W, z = z0 + (Math.max(0, Math.min(fd - 3, j - 1)) / (fd - 3)) * D;
    if (!simple && !contains(x, z, -0.3)) continue;
    const [dx, dz] = edgeDistance(x, z);
    const ao = corner(dx) * corner(dz);
    let shade = 1;
    for (const o of env.blobs) {
      const lx = x - o.x, lz = z - o.z;
      let d;
      if (o.r) d = Math.hypot(lx, lz) - o.r;
      else { const a = Math.abs(lx * o.c - lz * o.s) - o.hx, b = Math.abs(lx * o.s + lz * o.c) - o.hz; d = a > 0 && b > 0 ? Math.hypot(a, b) : Math.max(a, b); }
      if (d < 0.9) shade *= 1 - o.k * Math.exp(-Math.max(0, d + 0.06) / 0.2);
    }
    write(i, j, x, 0, z, 0, 1, 0, ao * shade);
    write(i + fw, j, x, h, z, 0, -1, 0, corner(dx) * corner(dz));
  }
  segs.forEach((s, n) => {
    const r = rects[n];
    for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) {
      const u = s.a + (Math.max(0, Math.min(r.w - 3, i - 1)) / (r.w - 3)) * (s.b - s.a), y = (Math.max(0, Math.min(r.h - 3, j - 1)) / (r.h - 3)) * h;
      const ao = corner(y) * corner(h - y) * corner(Math.min(u - s.a, s.b - u));
      if (s.axis === "x") write(r.x + i, r.y + j, u, y, s.at, 0, 0, s.sign, ao);
      else write(r.x + i, r.y + j, s.at, y, u, s.sign, 0, 0, ao);
    }
  });
  const lightMap = new THREE.DataTexture(data, size, TH, THREE.RGBAFormat);
  lightMap.colorSpace = THREE.SRGBColorSpace;
  lightMap.magFilter = lightMap.minFilter = THREE.LinearFilter;
  lightMap.channel = 1;
  lightMap.needsUpdate = true;

  // ---- floor and ceiling ----
  const group = new THREE.Group();
  const white = new THREE.Color(1, 1, 1);
  const floorRect = { x: 0, y: 0, w: fw, h: fd }, ceilRect = { x: fw, y: 0, w: fw, h: fd };
  const mats = [];
  const opts = { lightMap };
  const addMesh = (quads, look, receive = true) => {
    const mesh = new THREE.Mesh(quads.build(), shellMaterial({ ...look, env: env.envMap }, opts));
    mesh.receiveShadow = receive;
    group.add(mesh);
    mats.push(mesh.material);
    return mesh;
  };
  const flat = (y, up, look, rect) => {
    const q = new Quads(), s = TEXTURES[look.tex]?.[0] || 1;
    for (const [a, b, c, d] of cells) {
      if (look.hole && a >= look.hole[0] && c <= look.hole[2] && b >= look.hole[1] && d <= look.hole[3]) continue;
      const pts = up ? [[a, d], [c, d], [c, b], [a, b]] : [[a, b], [c, b], [c, d], [a, d]];
      q.add(pts.map(([x, z]) => [x, y, z]), [0, up ? 1 : -1, 0], pts.map(([x, z]) => [x / s, z / s]), pts.map(([x, z]) => lm(rect, (x - x0) / W, (z - z0) / D)), white);
    }
    return q;
  };
  const out = { group, mats, lightMap, segs, contains, cells };
  if (spec.floor) out.floor = addMesh(flat(0, true, spec.floor, floorRect), spec.floor);
  if (spec.ceil) out.ceil = addMesh(flat(h, false, spec.ceil, ceilRect), spec.ceil, false);

  // ---- walls ----
  const wall = spec.wall;
  const ws = TEXTURES[wall.tex]?.[0] || 1;
  const q = new Quads();
  const trims = [];
  const bands = [{ y0: 0, y1: h, color: new THREE.Color(1, 1, 1) }, ...(wall.bands || []).map((b) => ({ y0: b.y0, y1: b.y1, color: new THREE.Color(b.color) }))];
  segs.forEach((s, n) => {
    const holes = openings.filter((o) => o.axis === s.axis && Math.abs(o.at - s.at) < 0.02 && o.u > s.a && o.u < s.b);
    const us = [...new Set([s.a, s.b, ...holes.flatMap((o) => [o.u - o.w / 2 - TUCK, o.u + o.w / 2 + TUCK])])].sort((a, b) => a - b);
    const ys = [...new Set([0, h, ...holes.flatMap((o) => [o.y, o.y + o.h + TUCK]), ...bands.flatMap((b) => [b.y0, b.y1])])].filter((y) => y >= 0 && y <= h).sort((a, b) => a - b);
    const point = (u, y) => (s.axis === "x" ? [u, y, s.at] : [s.at, y, u]);
    const normal = s.axis === "x" ? [0, 0, s.sign] : [s.sign, 0, 0];
    // counter-clockwise seen from inside
    const flip = s.axis === "x" ? s.sign < 0 : s.sign > 0;
    for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
      const um = (us[i] + us[i + 1]) / 2, ym = (ys[j] + ys[j + 1]) / 2;
      if (holes.some((o) => Math.abs(um - o.u) < o.w / 2 + TUCK && ym > o.y && ym < o.y + o.h + TUCK)) continue;
      const color = bands.filter((b) => ym > b.y0 && ym < b.y1).pop().color;
      const [a, b] = flip ? [us[i + 1], us[i]] : [us[i], us[i + 1]];
      const c = [[a, ys[j]], [b, ys[j]], [b, ys[j + 1]], [a, ys[j + 1]]];
      q.add(c.map(([u, y]) => point(u, y)), normal, c.map(([u, y]) => [u / ws, y / ws]), c.map(([u, y]) => lm(rects[n], (u - s.a) / (s.b - s.a), y / h)), color);
    }
    // skirting boards, rails and cornices
    const strips = [];
    if (spec.skirt) strips.push([0, 0.09, 0.02, spec.skirt]);
    for (const [y, sh, sd, color, surf] of wall.rails || []) strips.push([y, sh, sd, color, surf]);
    for (const [y, sh, sd, color, surf] of strips) {
      let from = s.a;
      const cut = holes.filter((o) => y < o.y + o.h && y + sh > o.y).sort((a, b) => a.u - b.u);
      for (const stop of [...cut.map((o) => [o.u - o.w / 2 - 0.08, o.u + o.w / 2 + 0.08]), [s.b, s.b]]) {
        const len = stop[0] - from;
        if (len > 0.02) {
          const g = boxGeo(len, sh, sd, color, surf || "plastic");
          const m = from + len / 2, off = s.at + (s.sign * sd) / 2;
          trims.push(s.axis === "x" ? at(g, m, y + sh / 2, off) : at(g, off, y + sh / 2, m, Math.PI / 2));
        }
        from = stop[1];
      }
    }
  });
  out.walls = addMesh(q, wall);
  if (trims.length) out.trim = mergeGeo(trims);
  out.setLevel = (level) => { for (const m of mats) { m.lightMapIntensity = 2 * level; m.envMapIntensity = 0.35 * level; } };
  out.setLevel(1);
  out.dispose = () => { group.traverse((o) => o.geometry?.dispose()); mats.forEach((m) => m.dispose()); lightMap.dispose(); };
  return out;
}
