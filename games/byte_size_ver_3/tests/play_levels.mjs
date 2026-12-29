/*
 * Plays every level in Node with the game's own physics:
 *   node tests/play_levels.mjs            all levels
 *   node tests/play_levels.mjs 1-2 3-4    some of them
 * A robot goes from platform to platform with random timing until it lands on the next one. It never
 * uses the dash or the hover, so every level can be finished without buying anything. It also checks
 * that everything on a platform can be walked to, that each level has five disks, a goal and
 * checkpoints, and that platforms don't cut into each other.
 */
import { World, clamp } from "../src/game/world.js";
import { Body } from "../src/game/body.js";
import { LEVELS, levelData } from "../src/levels/index.js";
import { random } from "../src/levels/builder.js";
const DT = 1 / 60, want = process.argv.slice(2).filter((a) => !a.startsWith("-")), loud = process.argv.includes("-v");
let bad = 0;

function grid(w, P) { // which spots of a platform can be stood on, 0.4 m apart, in the platform's own axes
  const s = w.solids[P.s], C = 0.4, nu = Math.max(1, Math.floor((P.w - 0.3) / C)), nv = Math.max(1, Math.floor((P.l - 0.3) / C)), c = Math.cos(s.yaw), n = Math.sin(s.yaw), open = new Uint8Array(nu * nv), pos = [];
  const here = w.near(s.x, s.z, Math.max(P.w, P.l)).filter((o) => o !== s && !o.breaks && !o.gate && !(o.m) && !o.spring);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const u = (i - (nu - 1) / 2) * C, v = (j - (nv - 1) / 2) * C, x = s.x - u * c + v * n, z = s.z + u * n + v * c, top = w.topAt(s, x, z, 0);
    pos.push([x, top ?? 0, z]);
    if (top === null) continue;
    let ok = 1; for (const o of here) { const h = w.topAt(o, x, z, 0.4); if (h !== null && h > top + 0.4 && o.y0 < top + 1.2) { ok = 0; break; } }
    open[j * nu + i] = ok;
  }
  return { nu, nv, C, open, pos, s };
}
const local = (g, x, z) => { const s = g.s, dx = x - s.x, dz = z - s.z, u = -(dx * s.c - dz * s.s), v = dx * s.s + dz * s.c; return [clamp(Math.round(u / g.C + (g.nu - 1) / 2), 0, g.nu - 1), clamp(Math.round(v / g.C + (g.nv - 1) / 2), 0, g.nv - 1)]; };
function flood(g, x, z) { // distances from a spot, over open cells
  const dist = new Int32Array(g.nu * g.nv).fill(-1); let [i, j] = local(g, x, z), q = j * g.nu + i;
  if (!g.open[q]) { let best = 1e9; for (let k = 0; k < g.open.length; k++) if (g.open[k]) { const d = (g.pos[k][0] - x) ** 2 + (g.pos[k][2] - z) ** 2; if (d < best) { best = d; q = k; } } }
  const line = [q]; dist[q] = 0;
  for (let h = 0; h < line.length; h++) { const k = line[h], a = k % g.nu, b = (k / g.nu) | 0; for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x2 = a + da, y2 = b + db; if (x2 < 0 || y2 < 0 || x2 >= g.nu || y2 >= g.nv) continue; const m = y2 * g.nu + x2; if (g.open[m] && dist[m] < 0 && (!da || !db || (g.open[b * g.nu + x2] && g.open[y2 * g.nu + a]))) { dist[m] = dist[k] + 1; line.push(m); } } }
  return dist;
}
function route(g, from, to) { const d = flood(g, to[0], to[1]); let [i, j] = local(g, from[0], from[1]), k = j * g.nu + i; if (d[k] < 0) return [to]; const out = []; while (d[k] > 0) { let best = k; const a = k % g.nu, b = (k / g.nu) | 0; for (let q = -1; q <= 1; q++) for (let r = -1; r <= 1; r++) { const x = a + q, y = b + r; if (x < 0 || y < 0 || x >= g.nu || y >= g.nv) continue; const m = y * g.nu + x; if (d[m] >= 0 && d[m] < d[best] && (!q || !r || (g.open[b * g.nu + x] && g.open[y * g.nu + a]))) best = m; } if (best === k) break; k = best; out.push([g.pos[k][0], g.pos[k][2]]); } out.push(to); return out; }

export function play(L, { verbose } = {}) {
  const problems = [], w = new World(L); if (L.hub) { for (let i = 1; i <= 5; i++) { w.press(`w${i}`); w.press(`done${i}`); } w.step(0); } const rnd = random(`${L.id}bot`), byN = new Map(L.plats.map((P) => [P.n, P])), after = new Map(), grids = new Map();
  const G = (P) => { let g = grids.get(P.n); if (!g || w.solids[P.s].m) { g = grid(w, P); grids.set(P.n, g); } return g; };
  const same = (s, t) => s === t || (s?.m?.k === "orbit" && t.m?.k === "orbit" && s.m.cx === t.m.cx && s.m.cz === t.m.cz) || (s?.prop === undefined && false);
  let secs = 0, main = 0;
  for (const P of L.plats) {
    if (P.prev < 0 || P.skip) continue;
    const A = byN.get(P.prev), to = w.solids[P.s], from = w.solids[A.s], st0 = after.get(A.n);
    // Where the robot stands on A: where it landed, or the middle for the first one
    let snap, body0;
    if (st0) { snap = st0.snap; body0 = st0.b; } else { snap = w.save(); const b = new Body(L.spawn.x, L.spawn.y, L.spawn.z); body0 = { ...b }; if (A.n !== 0 || P.prev !== 0) { const s = from; Object.assign(body0, { x: s.x, y: s.y1, z: s.z }); } }
    if (to.sw || from.sw) { w.load(snap); if (to.sw && !w.switches[to.sw]?.on) { const sw = L.objs.find((o) => o.k === "switch" && o.id === to.sw); if (!sw) { problems.push(`no switch ${to.sw}`); continue; } if (!from.sw) { w.press(to.sw, sw.timer); w.step(0); snap = w.save(); body0 = { ...body0, x: sw.x, y: sw.y, z: sw.z }; } } }
    // Paint buttons: the one just before a set platform decides which half of the world is there
    if (to.m?.k === "set" && from.m?.k !== "set") { let q = A, found = false; for (let i = 0; i < 2 && q; i++) { if (L.objs.some((o) => o.k === "flipper" && Math.hypot(o.x - q.x, o.z - q.z) < Math.max(q.w, q.l) / 2 && Math.abs(o.y - q.y) < 1)) found = true; q = byN.get(q.prev); } if (!found && !L.autoToggle) problems.push(`no paint button before platform ${P.n}`); w.load(snap); w.toggle = to.m.set; w.step(0); snap = w.save(); }
    for (const o of L.objs) if (o.k === "switch" && !o.timer) { w.load(snap); w.press(o.id); snap = w.save(); }
    const springs = L.objs.filter((o) => (o.k === "spring" || o.k === "fan") && Math.hypot(o.x - from.x0, o.z - from.z0) < Math.max(A.w, A.l) / 2 + 0.1 && Math.abs(o.y - from.b0 - (from.y1 - from.y0)) < 1.2);
    let done = null, tries = 0; const max = to.sw && from.sw ? 1500 : 900;
    for (; tries < max && !done; tries++) {
      w.load(snap); const b = new Body(0, 0, 0); Object.assign(b, body0, { ground: from.m && !after.has(A.n) ? null : w.solids[body0.g ?? A.s], ev: [] }); let t = 0;
      const moving = !!from.m, g = G(A), lift = springs.length && rnd() < 0.7 ? springs[(rnd() * springs.length) | 0] : null, wait = rnd() < 0.35 ? 0 : rnd() * (to.m || moving ? (to.m?.period || from.m?.period || (to.m?.on ? to.m.on + to.m.off : 0) || 6) : 0.2);
      const aim = [(rnd() - 0.5) * 0.7 * P.w, (rnd() - 0.5) * 0.7 * P.l], goal = () => { const s = to.on || !to.m ? to : to; return [s.x - aim[0] * s.c + aim[1] * s.s, s.z + aim[0] * s.s + aim[1] * s.c]; };
      let path = [], leg = 0, phase = wait > 0 ? 0 : 1, t2 = rnd() < 0.25 ? 99 : 0.12 + rnd() * 0.75, ta = 0, jumped = false, hold = rnd() < 0.9, stuck = 0;
      const limit = A.w * A.l > 900 ? 60 : 14; const plan = () => { if (lift) return route(g, [b.x, b.z], [lift.x, lift.z]); const [gx, gz] = goal(); const c = []; for (let k = 0; k < g.pos.length; k++) if (g.open[k]) c.push([Math.hypot(g.pos[k][0] - gx, g.pos[k][2] - gz) + rnd() * 1.6, k]); if (!c.length) return []; c.sort((a, z) => a[0] - z[0]); const k = c[Math.floor(rnd() ** 2 * Math.min(12, c.length))][1]; return moving ? [[g.pos[k][0], g.pos[k][2]]] : route(g, [b.x, b.z], [g.pos[k][0], g.pos[k][2]]); };
      while (t < limit) {
        t += DT; const inp = { mx: 0, mz: 0, jump: false, hold };
        if (phase === 0) { if (t > wait) { phase = 1; } }
        if (phase === 1 && !path.length) { path = plan(); leg = 0; }
        if (phase === 1) { const far = (n) => Math.hypot(path[n][0] - b.x, path[n][1] - b.z); while (leg < path.length - 1 && far(leg + 1) <= far(leg)) leg++; const q = path[Math.min(leg, path.length - 1)] || goal(), dx = q[0] - b.x, dz = q[1] - b.z, d = Math.hypot(dx, dz); if (d < 0.35 && leg < path.length - 1) leg++; inp.mx = dx / (d || 1); inp.mz = dz / (d || 1); if (d < 0.35 && leg >= path.length - 1 && lift?.k !== "fan") { if (!lift) { inp.jump = true; phase = 2; ta = 0; } } if (b.ground === null && b.air > 0.05 && !lift) { phase = 2; ta = 0; inp.jump = b.air < 0.1; } if (lift && b.vy > 5) { phase = 3; ta = 0; } if (moving && !b.ground && b.air > 0.2) break; if ((stuck += DT) > limit - 4) break; }
        else if (phase >= 2) { ta += DT; const [gx, gz] = goal(), dx = gx - b.x, dz = gz - b.z, d = Math.hypot(dx, dz), hmm = phase === 3 && b.y < P.y - 0.6 && b.vy > 0 && Math.hypot(gx - to.x, gz - to.z) < 50 ? 0.35 : 1; if (d > 0.25) { inp.mx = (dx / d) * hmm; inp.mz = (dz / d) * hmm; } if (!jumped && ta > t2) { inp.jump = true; jumped = true; } }
        w.step(DT); b.step(w, inp, DT);
        if (phase >= 2 && b.ground && ta > 0.05) { if (same(b.ground, to)) { done = b; break; } if (b.ground !== from && !(b.ground.prop && 0)) { const p2 = b.ground; if (p2.y1 >= P.y + 0.3 && p2.y1 < P.y + 3.4) { /* on something that stands on the target */ if (ta > 4) break; continue; } break; } if (ta > 0.4 && !lift) break; }
        if (b.y < Math.min(A.y, P.y) - 9 || (b.y < Math.min(A.y, P.y) - 4 && b.vy < -12)) break;
      }
      if (done) { secs = Math.max(secs, 0) + t; }
    }
    if (!done) { problems.push(`platform ${P.n} (${P.x.toFixed(0)}, ${P.y.toFixed(1)}, ${P.z.toFixed(0)}) can't be reached from ${A.n}: gap ${(Math.hypot(P.x - A.x, P.z - A.z) - A.l / 2 - P.l / 2).toFixed(1)}, up ${(P.y - A.y).toFixed(1)}${to.m ? " " + to.m.k : ""}`); after.set(P.n, null); }
    else { const b = done; after.set(P.n, { snap: w.save(), b: { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: 0, vz: b.vz, yaw: b.yaw, g: b.ground.id } }); if (!P.side) main++; if (verbose && tries > 60) console.log(`   hard: ${A.n} -> ${P.n} took ${tries} tries`); }
  }
  // Everything on a platform can be walked to
  { const n = new World(L); if (L.hub) for (let i = 1; i <= 5; i++) n.press(`w${i}`); w.load(n.save()); }
  const first = new Map(); for (const P of L.plats) if (!w.solids[P.s].m) { const g = grid(w, P), s = after.get(P.n)?.b || { x: P.n ? P.x : L.spawn.x, z: P.n ? P.z : L.spawn.z }; first.set(P.n, { g, d: flood(g, s.x, s.z) }); }
  for (const o of L.objs) {
    if (o.k === "byte" || o.on !== undefined) continue;
    let best = null; for (const P of L.plats) { const f = first.get(P.n); if (!f) continue; const h = w.topAt(w.solids[P.s], o.x, o.z, 0.2); if (h !== null && h <= o.y + 0.1 && h > o.y - 3.6 && (!best || h > best.h)) best = { P, f, h }; }
    if (!best) { problems.push(`${o.k} at ${o.x.toFixed(0)}, ${o.y.toFixed(0)}, ${o.z.toFixed(0)} isn't above a platform`); continue; }
    let ok = false; const { g, d } = best.f; for (let k = 0; k < d.length; k++) if (d[k] >= 0 && Math.hypot(g.pos[k][0] - o.x, g.pos[k][2] - o.z) < (["disk", "heart", "shield", "energy", "heartMax"].includes(o.k) ? (o.y - best.h > 1.9 ? 3.4 : 0.8) : o.k === "station" ? 2.4 : 1.35)) { ok = true; break; }
    if (!ok) problems.push(`${o.k} on platform ${best.P.n} can't be walked to`);
  }
  // Platforms that cut into each other, or leave too little headroom
  const S = L.plats.filter((P) => !L.solids[P.s].m).map((P) => ({ P, s: L.solids[P.s] }));
  for (let i = 0; i < S.length; i++) for (let k = i + 1; k < S.length; k++) {
    const a = S[i], c = S[k], lo = a.s.y1 < c.s.y1 ? a : c, hi = lo === a ? c : a;
    if (hi.s.y0 >= lo.P.y + 2 || (L.hub && hi.P.w === 3)) continue; // the steps around the tower may hang low
    const pts = []; for (let u = -1; u <= 1; u += 0.25) for (let v = -1; v <= 1; v += 0.25) { const q = hi.P, cs = Math.cos(q.yaw), sn = Math.sin(q.yaw), U = u * (q.w / 2 - 0.15), V = v * (q.l / 2 - 0.15); if (q.round && u * u + v * v > 1) continue; pts.push([q.x - U * cs + V * sn, q.z + U * sn + V * cs]); }
    const l = w.solids[lo.P.s]; if (pts.some(([x, z]) => w.topAt(l, x, z, 0) !== null)) problems.push(`platforms ${a.P.n} and ${c.P.n} overlap (${lo.P.y.toFixed(1)} and ${hi.P.y.toFixed(1)} high)`);
  }
  if (!L.boss && !L.hub && !L.bonus) { if (L.disks !== 5) problems.push(`${L.disks} disks instead of 5`); if (!L.secrets.length) problems.push("no secret"); if (L.checks < 2) problems.push("too few checkpoints"); }
  if (L.goal < 0 && !L.boss && !L.hub && !L.bonus) problems.push("no goal");
  // The cable arches: walking into a leg stops, walking along them climbs over the top
  for (const p of L.props.filter((q) => q.k === "cable_bundle")) for (const [u, v, mu, mv, over] of [[-1.6, 3, 0, -1, 0], [1.4, -3, 0, 1, 0], [-4.4, 0, 1, 0, 1]]) {
    const c = Math.cos(p.yaw), n = Math.sin(p.yaw), b = new Body(p.x + c * u + n * v, p.y + 0.05, p.z - n * u + c * v); let hi = 0;
    for (let t = 0; t < 1; t += DT) { w.step(DT); b.step(w, { mx: c * mu + n * mv, mz: -n * mu + c * mv, jump: false, hold: false }, DT); hi = Math.max(hi, b.y - p.y); }
    const across = (b.x - p.x) * n + (b.z - p.z) * c; if (over ? hi < 1.9 : Math.abs(across) < 1.2 || across * v < 0) problems.push(`Byte walks through the cables at (${p.x.toFixed(0)}, ${p.z.toFixed(0)})`);
  }
  // The other solid scenery: nobody walks through it, and nothing to collect is stuck inside it. An arch stays open in the middle
  const SOLID = { hologram: [0, 0.9], easel: [0, 0.4], socket: [0, 3], glitch_shard: [0.1, 0.5], broken_window: [0, 0.4], memory_arch: [2, 0.5] };
  for (const p of L.props) for (const side of SOLID[p.k] ? [1, -1] : []) {
    const [u, keep] = SOLID[p.k], c = Math.cos(p.yaw), n = Math.sin(p.yaw), walk = (a) => { const v = side * (keep * p.s + 1.2), b = new Body(p.x + c * a * p.s + n * v, p.y + 0.05, p.z - n * a * p.s + c * v); if (!w.floorBelow(b.x, b.y, b.z)) return null; for (let t = 0; t < 0.8; t += DT) { w.step(DT); b.step(w, { mx: -n * side, mz: -c * side, jump: false, hold: false }, DT); } return ((b.x - p.x) * n + (b.z - p.z) * c) * side; };
    const at = walk(u); if (at !== null && at < keep * p.s) problems.push(`Byte walks into the ${p.k} at (${p.x.toFixed(0)}, ${p.z.toFixed(0)})`);
    if (p.k === "memory_arch" && walk(0) > 0) problems.push(`the arch at (${p.x.toFixed(0)}, ${p.z.toFixed(0)}) is blocked`);
  }
  for (const o of L.objs) if (["byte", "big", "disk", "heart", "heartMax", "shield", "energy"].includes(o.k)) for (const s of w.solids) if (!s.m && o.y + 0.2 > s.y0 && o.y - 0.2 < s.y1 && w.topAt(s, o.x, o.z, 0.25) !== null) problems.push(`${o.k} at (${o.x.toFixed(0)}, ${o.z.toFixed(0)}) is stuck inside ${s.prop || (s.breaks ? "a crate" : "a wall")}`);
  for (const h of L.hazards.filter((q) => q.k === "laser")) if (L.solids.filter((s) => s.prop === "laser_post" && (Math.hypot(s.x - h.x, s.z - h.z) < 0.01 || Math.hypot(s.x - h.x - h.bx, s.z - h.z - h.bz) < 0.01)).length < 2) problems.push("a laser post isn't solid");
  // The big gears are solid too, and still let a rider go all the way around
  for (const p of L.props.filter((q) => q.k === "gear")) {
    const W = new World(L), s = W.solids[L.solids.find((q) => q.m?.k === "orbit" && q.m.cx === p.x && q.m.cz === p.z).n], b = new Body(s.x, s.y1 + 0.02, s.z), still = { mx: 0, mz: 0, jump: false, hold: false }; for (let t = 0; t < 6.4 / Math.abs(s.m.speed); t += DT) { W.step(DT); b.step(W, still, DT); }
    if (Math.hypot(b.x - s.x, b.z - s.z) > 0.6 || Math.abs(b.y - s.y1) > 0.3) problems.push("a wheel's gear knocks its riders off");
    if (!W.near(p.x, p.z, 0.1).some((q) => q.prop === "gear" && q.y0 < p.y && q.y1 >= p.y)) problems.push("a wheel's gear isn't solid");
  }
  return { problems, main, secs };
}
const t0 = Date.now();
for (const id of Object.keys(LEVELS)) {
  if (want.length && !want.includes(id)) continue;
  const L = levelData(id), r = play(L, { verbose: loud });
  console.log(`${r.problems.length ? "FAIL" : "ok  "} ${id.padEnd(4)} ${L.name.padEnd(24)} ${String(L.plats.length).padStart(3)} platforms, ${String(L.foes.length).padStart(2)} enemies, ${String(L.objs.filter((o) => o.k === "byte").length).padStart(3)} bytes`);
  for (const p of r.problems) console.log(`       ${p}`); bad += r.problems.length;
}
console.log(bad ? `${bad} problems` : `Every level can be finished. (${((Date.now() - t0) / 1000).toFixed(0)} s)`); process.exit(bad ? 1 : 0);
