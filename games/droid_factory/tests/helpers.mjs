/* Headless AI-vs-AI battle runner shared by the tests (no browser, no three.js). */
import { MatchSim } from "../src/rules/sim.js";
import { computeStats } from "../src/rules/stats.js";
import { resolveCircle } from "../src/rules/geometry.js";
import { ARENA_BY_ID, DROID_RADIUS } from "../src/data/arenas.js";
import { AIBrain, aiFighter } from "../src/ai/ai.js";

export function runAiMatch({ arenaId = "factory", tierA = 2, tierB = 2, skillA = "normal", skillB = "normal", seed = 1, maxMs = 180000 } = {}) {
  const A = aiFighter(tierA, seed * 3 + 1), B = aiFighter(tierB, seed * 7 + 2);
  const fighters = [A, B].map((f) => ({ name: f.name, stats: computeStats(f.build, f.upgrades), weapons: f.build.weapons, personality: f.personality }));
  const sim = MatchSim.create({ seed, arenaId, fighters: fighters.map((f, i) => ({ id: i, ...f })) });
  const arena = ARENA_BY_ID[arenaId];
  const mv = arena.spawns.slice(0, 2).map((s) => ({ x: s[0], z: s[1], yaw: s[2], vx: 0, vz: 0, kx: 0, kz: 0 }));
  const brains = [new AIBrain(0, A.personality, skillA, arena, seed + 11), new AIBrain(1, B.personality, skillB, arena, seed + 13)];
  const dt = 1 / 30;
  let t = 0, key = 0;
  const pose = (i) => ({ x: mv[i].x, z: mv[i].z, yaw: mv[i].yaw });
  while (!sim.s.over && t < maxMs) {
    t += dt * 1000;
    for (let i = 0; i < 2; i++) {
      const me = mv[i], foe = mv[1 - i];
      const out = brains[i].update(dt, me, foe, sim, t);
      const st = fighters[i].stats;
      const sm = sim.speedMult(i, t);
      sim.setBoost(i, out.boost);
      const max = st.speed * sm * (sim.s.f[i].boost ? st.boost : 1);
      const acc = st.accel * dt;
      let dvx = out.move[0] * max - me.vx, dvz = out.move[1] * max - me.vz;
      const L = Math.hypot(dvx, dvz);
      if (L > acc) { dvx *= acc / L; dvz *= acc / L; }
      me.vx += dvx; me.vz += dvz;
      me.kx *= Math.exp(-5 * dt); me.kz *= Math.exp(-5 * dt);
      [me.x, me.z] = resolveCircle(arena, me.x + (me.vx + me.kx) * dt, me.z + (me.vz + me.kz) * dt, DROID_RADIUS);
      me.yaw = out.aimYaw;
      out.fire.forEach((f, slot) => {
        if (f && (sim.weaponStatus(i, slot, t) || {}).ready) sim.trigger(i, slot, t, pose(i), { yaw: out.aimYaw, dist: out.aimDist }, `k${++key}`);
      });
      out.reload.forEach((r, slot) => r && sim.reload(i, slot, t));
      if (out.special) sim.special(i, t);
    }
    sim.advance(t, pose);
    for (const e of sim.drain()) if (e.type === "knock") { mv[e.i].kx += e.vx; mv[e.i].kz += e.vz; }
  }
  return { sim, fighters, t };
}
