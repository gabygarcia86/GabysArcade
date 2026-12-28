/*
 * Plays every boss with a simple bot, without a browser: node tests/bosses.mjs [05 10 ...]
 * The bot circles, shoots, hops over waves and steps out of marks. It can't lose (its hearts are
 * refilled), but its hits are counted, so changes to a boss show up here as numbers.
 */
import { getLevel } from "../tools/solver.mjs";
import { Stage } from "../js/stage.js";
import { testLoad } from "../js/save.js";
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ["05", "10", "15", "20", "25"], { hypot, atan2, cos, sin, abs } = Math; let bad = 0;
for (const id of ids) {
  const lv = await getLevel(id), form = +id / 5 - 1, load = testLoad(form, { weapons: [0, 1, 2, 3, 4].slice(0, form + 1) }), seen = {}, moves = {}; let hits = 0;
  const s = new Stage(lv, load, (n) => { seen[n] = (seen[n] || 0) + 1; if (n === "hurt" || n === "shield") hits++; }), p = s.p, b0 = s.boss; s.place({ x: b0.x + 0.1, y: b0.y + 6, z: b0.z0 }); p.safe = { x: p.x, y: p.y, z: p.z }; let side = 1, jump = 0, flip = 0, i = 0;
  const T0 = Date.now(); for (; i < 60 * 420 && s.over !== "goal" && Date.now() - T0 < 50000; i++) {
    const b = s.boss; if (b.mode) moves[b.mode] = (moves[b.mode] || 0) + 1 / 60; if (p.hearts < 2) p.hearts = p.maxHearts;
    const c = atan2(b.home.y - p.y, b.home.x - p.x), dB = hypot(b.x - p.x, b.y - p.y), a = atan2(b.y - p.y, b.x - p.x); let wx = 0, wy = 0; const push = (x, y, k) => { wx += x * k; wy += y * k; };
    push(-sin(a) * side, cos(a) * side, 1); push(cos(a), sin(a), dB > 6 ? 1 : dB < 4 ? -1.4 : 0); const far = hypot(p.x - b.home.x, p.y - b.home.y); if (far > 8) push(cos(c), sin(c), (far - 8) * 1.2);
    for (const q of s.shots) if (!q.mine) { const dx = p.x - q.x, dy = p.y - q.y, d = hypot(dx, dy), v = hypot(q.vx, q.vy) || 1, along = (dx * q.vx + dy * q.vy) / v; if (d < 2.8 && along > 0) { const k = Math.sign(dx * -q.vy + dy * q.vx) || 1; push((-q.vy / v) * k, (q.vx / v) * k, 2.2 * (1 - d / 3)); if (d < 0.9 && p.ground) jump = 0.25; } }
    for (const m of s.marks) { const dx = p.x - m.x, dy = p.y - m.y, d = hypot(dx, dy); if (d < m.rx + 0.7) push(dx / (d || 1), dy / (d || 1), 3); } for (const q of b.traps) { const d = hypot(p.x - q.x, p.y - q.y); if (d < 1.6) push((p.x - q.x) / d, (p.y - q.y) / d, 3); }
    for (const r of s.rings) if (abs(hypot(p.x - r.x, p.y - r.y) - r.r - 0.9) < 0.35 && p.ground) jump = 0.3; for (const r of b.rays) { const dx = p.x - b.x, dy = p.y - b.y, off = -sin(r.a) * dx + cos(r.a) * dy, al = cos(r.a) * dx + sin(r.a) * dy; if (al > 0 && abs(off) < 1.1 && p.ground && !r.warm) jump = 0.3; }
    if (s.world.floor(p.x + wx * 0.25, p.y + wy * 0.25, p.z + 0.6, 0.2) < p.z - 1) { side = -side; push(cos(c), sin(c), 4); } if (flip++ > 170) { flip = 0; side = -side; if (p.weapons.length > 1 && s.rand() < 0.5) p.weapon = p.weapons[Math.floor(s.rand() * p.weapons.length)]; }
    const w = hypot(wx, wy) || 1, l = Math.min(1, w); wx = (wx / w) * l; wy = (wy / w) * l; const go = !b.mode.match(/wait|intro/) || b.mode === "wait"; const P = jump === 0.3 || jump === 0.25; if (jump > 0) jump -= 1 / 60; let at = b; if (b.kind === "core" && b.plates.length) at = b.plates.reduce((m, q) => (hypot(q.x - p.x, q.y - p.y) < hypot(m.x - p.x, m.y - p.y) ? q : m)); if (b.towers?.length && b.mode !== "stun" && (i % 900) < 90) at = b.towers.reduce((m, q) => (hypot(q.x - b.x, q.y - b.y) < hypot(m.x - b.x, m.y - b.y) ? q : m));
    s.step({ mx: go ? (wx - wy) * Math.SQRT1_2 : 0, my: go ? (wx + wy) * Math.SQRT1_2 : 0, jump: jump > 0, jumpP: P, fire: true, dashP: false, swap: 0, aim: { x: at.x - p.x, y: at.y - p.y } }, 1 / 60);
    if (![p.x, p.y, p.z, s.boss.x, s.boss.hp].every(Number.isFinite)) { console.log("NOT A NUMBER in", s.boss.mode); break; }
  }
  const ok = s.over === "goal"; if (!ok) bad++; console.log(`${ok ? "ok " : "BAD"} ${id} ${lv.boss.type}: ${(i / 60).toFixed(0)} s, hit ${hits}x, falls ${seen.fall || 0}, dizzy ${seen.bossStun || 0}x, last mode ${s.boss.mode} hp ${s.boss.hp | 0}/${s.boss.max} | ${Object.entries(moves).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(", ")} (${Date.now() - T0} ms)`);
}
process.exit(bad ? 1 : 0);
