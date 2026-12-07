/*
 * Droid Factory combat simulation, shared by the browser and the multiplayer server.
 *
 * The whole match lives in one JSON-friendly state object, so the server can save it
 * between requests. Time is match milliseconds. The simulation steps at a fixed 30 Hz,
 * so it gives the same result whatever the frame rate.
 *
 * Who drives it:
 *   single player   the browser calls trigger()/special()/reload() and advance() every
 *                   frame, with poses from its own movement code (it is the authority).
 *   multiplayer     the Edge Function is the authority. It feeds validated movement
 *                   samples (poseAt) and the shots players report, and the browsers only
 *                   show the results it sends back.
 *
 * Ground plane: x, z in metres. yaw 0 faces +z; forward = (sin yaw, cos yaw).
 * Weapon slot 0 is mounted on the droid's right (-x local), slot 1 on its left.
 */
import { ITEMS, SPECIALS } from "../data/catalog.js";
import { ARENA_BY_ID, DROID_RADIUS } from "../data/arenas.js";
import { segmentBlocked, segmentCircle, hasLineOfSight, angleDiff } from "./geometry.js";
import { rand01 } from "./rng.js";
import { BOOST_DRAIN } from "./stats.js";

export const STEP_MS = 1000 / 30;
export const MATCH_MS = 180000;
export const MUZZLE_SIDE = 0.62;
export const MUZZLE_FWD = 0.45;
const BURST_GAP = 75;
const MAX_PROJECTILES = 160;
const MINE_LIFE = 25000;

export function weaponDef(id) {
  const w = ITEMS[id];
  return w && w.type === "weapon" ? w : null;
}

/** Effective numbers for a weapon on a droid at time t. */
export function weaponRuntime(def, st, f = null, t = 0) {
  const over = f && f.over > t;
  const rate = def.rate * (st.fireRate / 100) * (over ? 1.3 : 1);
  const dmgMult = (st.damage / 100) * (over ? 1.4 : 1);
  return {
    interval: 1000 / rate,
    reloadMs: (def.reload * 1000 * 100) / st.reload,
    spread: ((def.spread * Math.PI) / 180) * Math.max(0.45, Math.min(1.6, 1.6 - st.accuracy / 100)),
    dmg: def.damage * dmgMult,
    splashDmg: def.splashDamage * dmgMult,
    radius: def.kind === "wave" ? 1.0 : def.splash > 0 ? 0.22 : 0.12,
  };
}

export function forward(yaw) {
  return [Math.sin(yaw), Math.cos(yaw)];
}

/** Muzzle position on the ground plane for a pose and weapon slot. */
export function muzzleOrigin(x, z, yaw, slot) {
  const [fx, fz] = forward(yaw);
  const rx = -Math.cos(yaw), rz = Math.sin(yaw); // droid's right
  const side = slot === 0 ? MUZZLE_SIDE : -MUZZLE_SIDE;
  return [x + fx * MUZZLE_FWD + rx * side, z + fz * MUZZLE_FWD + rz * side];
}

function newFighter(spec, spawn) {
  const st = spec.stats;
  return {
    id: spec.id,
    name: spec.name || "Droid",
    st,
    w: (spec.weapons || [null, null]).map((id) => {
      const d = weaponDef(id);
      return d ? { id, ammo: d.mag, reloadAt: 0, next: 0 } : null;
    }),
    hp: st.health, mhp: st.health,
    sh: st.shield || 0, msh: st.shield || 0, shT: 0,
    en: st.energy, men: st.energy,
    x: spawn[0], z: spawn[1], yaw: spawn[2],
    boost: false,
    burn: { until: 0, dps: 0 }, slow: { until: 0, pct: 0 }, stun: 0, emp: 0, regenBlock: 0,
    pulse: { until: 0, hp: 0 }, bulwark: 0, over: 0, after: 0, invuln: 0, repair: { until: 0, rate: 0 }, fort: 0,
    spReady: 0, alive: true,
    dmgDealt: 0, hits: 0, shots: 0,
  };
}

export class MatchSim {
  /** opts: { seed, arenaId, fighters: [{ id, name, stats, weapons }, ...] } */
  static create(opts) {
    const arena = ARENA_BY_ID[opts.arenaId];
    const state = {
      v: 1, seed: String(opts.seed), arenaId: opts.arenaId, t: 0, over: false, winner: null, reason: "",
      nextId: 1, evSeq: 0,
      f: opts.fighters.map((spec, i) => newFighter(spec, arena.spawns[i % arena.spawns.length])),
      p: [], m: [], ev: [],
      duration: opts.duration || MATCH_MS,
    };
    return new MatchSim(state);
  }

  constructor(state) {
    this.s = state;
    this.arena = ARENA_BY_ID[state.arenaId];
  }

  // ------------------------------------------------------------------ events
  emit(e) {
    e.seq = ++this.s.evSeq;
    if (e.t === undefined) e.t = this.s.t;
    this.s.ev.push(e);
    if (this.s.ev.length > 400) this.s.ev.splice(0, this.s.ev.length - 400);
  }

  /** Removes and returns all pending events (single player). */
  drain() {
    const out = this.s.ev;
    this.s.ev = [];
    return out;
  }

  eventsAfter(seq) {
    return this.s.ev.filter((e) => e.seq > seq);
  }

  // ------------------------------------------------------------------ queries
  enemyOf(i) {
    return i === 0 ? 1 : 0;
  }

  speedMult(i, t = this.s.t) {
    const f = this.s.f[i];
    if (!f.alive || f.stun > t) return 0;
    let m = 1;
    if (f.slow.until > t) m *= 1 - f.slow.pct;
    if (f.after > t) m *= 2;
    return m;
  }

  canBoost(i) {
    return this.s.f[i].en > 2;
  }

  setBoost(i, on) {
    this.s.f[i].boost = !!on && this.s.f[i].en > 2;
  }

  /** UI info for a weapon slot. */
  weaponStatus(i, slot, t = this.s.t) {
    const f = this.s.f[i];
    const ws = f.w[slot];
    if (!ws) return null;
    const def = weaponDef(ws.id);
    const rt = weaponRuntime(def, f.st, f, t);
    const reloading = ws.reloadAt > t;
    return {
      id: ws.id, name: def.name, mag: def.mag,
      ammo: ws.reloadAt && t >= ws.reloadAt ? def.mag : ws.ammo,
      reloading, reloadFrac: reloading ? 1 - (ws.reloadAt - t) / rt.reloadMs : 1,
      ready: !reloading && t >= ws.next && f.en >= def.energy && f.emp <= t,
      cooldownFrac: Math.max(0, Math.min(1, 1 - (ws.next - t) / rt.interval)),
    };
  }

  // ------------------------------------------------------------------ actions
  /**
   * Fire a weapon. pose: { x, z } of the shooter at time t (validated by the caller).
   * aim: { yaw, dist }. key: a unique shot id (deterministic spread).
   * Returns { ok, reason }.
   */
  trigger(i, slot, t, pose, aim, key) {
    const s = this.s;
    const f = s.f[i];
    if (s.over || !f.alive) return { ok: false, reason: "over" };
    const ws = f.w[slot];
    if (!ws) return { ok: false, reason: "empty" };
    const def = weaponDef(ws.id);
    const rt = weaponRuntime(def, f.st, f, t);
    if (f.emp > t) return { ok: false, reason: "jammed" };
    if (ws.reloadAt) {
      if (t < ws.reloadAt) return { ok: false, reason: "reloading" };
      ws.ammo = def.mag;
      ws.reloadAt = 0;
    }
    if (ws.ammo <= 0) {
      this.reload(i, slot, t);
      return { ok: false, reason: "reloading" };
    }
    if (t < ws.next - 10) return { ok: false, reason: "cooldown" };
    if (f.en < def.energy) return { ok: false, reason: "energy" };
    ws.ammo -= 1;
    ws.next = Math.max(t, ws.next) + rt.interval;
    f.en -= def.energy;
    f.shots += 1;
    if (ws.ammo <= 0) {
      ws.reloadAt = t + rt.reloadMs;
      this.emit({ t, type: "reload", i, slot, until: ws.reloadAt });
    }
    const yaw = Number(aim.yaw) || 0;
    const range = def.range || 0;
    const aimDist = Math.max(3, Math.min(range > 3 ? range : 40, Number(aim.dist) || 20));
    const [ox, oz] = muzzleOrigin(pose.x, pose.z, yaw, slot);
    const [fx, fz] = forward(yaw);
    const ax = pose.x + fx * aimDist, az = pose.z + fz * aimDist;
    const baseH = Math.atan2(ax - ox, az - oz);
    const k = String(key);

    if (def.kind === "mine") {
      const [bx, bz] = forward(yaw + Math.PI);
      const mine = { id: s.nextId++, o: i, w: ws.id, x: pose.x + bx * 0.9, z: pose.z + bz * 0.9, arm: t + 900, exp: t + MINE_LIFE };
      const mine3 = s.m.filter((m) => m.o === i);
      if (mine3.length >= 3) s.m.splice(s.m.indexOf(mine3[0]), 1);
      s.m.push(mine);
      this.emit({ t, type: "mine", i, slot, id: mine.id, x: mine.x, z: mine.z, w: ws.id });
      return { ok: true };
    }

    const bursts = def.burst || 1;
    const pellets = def.pellets || 1;
    for (let b = 0; b < bursts; b++) {
      for (let p = 0; p < pellets; p++) {
        const r = rand01(s.seed, i, k, b, p) - 0.5;
        const spread = def.kind === "arc" || def.kind === "cone" ? 0 : r * 2 * rt.spread;
        const h = baseH + spread;
        const proj = {
          id: s.nextId++, o: i, slot, w: ws.id, k: def.kind, x: ox, z: oz, h, sp: def.speed, d: 0,
          rg: range, s: t + b * BURST_GAP, dmg: rt.dmg, sd: rt.splashDmg, sr: def.splash || 0, r: rt.radius,
          hits: [], turn: def.turn || 0,
        };
        if (def.kind === "lob") {
          const r2 = rand01(s.seed, i, k, b, p, "d") - 0.5;
          const dist = Math.max(def.minRange || 3, Math.min(range, Math.hypot(ax - ox, az - oz) * (1 + r2 * 0.08)));
          proj.lx = ox + Math.sin(h) * dist;
          proj.lz = oz + Math.cos(h) * dist;
          proj.lt = proj.s + (dist / def.speed) * 1000;
        }
        s.p.push(proj);
        if (s.p.length > MAX_PROJECTILES) s.p.shift();
        this.emit({
          t: proj.s, type: "shot", i, slot, id: proj.id, w: ws.id, k: def.kind, x: ox, z: oz, h,
          sp: def.speed, rg: range, lx: proj.lx, lz: proj.lz, lt: proj.lt, b,
        });
      }
    }
    return { ok: true };
  }

  reload(i, slot, t) {
    const f = this.s.f[i];
    const ws = f.w[slot];
    if (!ws || !f.alive) return false;
    const def = weaponDef(ws.id);
    if (ws.reloadAt && t < ws.reloadAt) return false;
    if (ws.reloadAt && t >= ws.reloadAt) { ws.ammo = def.mag; ws.reloadAt = 0; }
    if (ws.ammo >= def.mag) return false;
    ws.reloadAt = t + weaponRuntime(def, f.st, f, t).reloadMs;
    this.emit({ t, type: "reload", i, slot, until: ws.reloadAt });
    return true;
  }

  special(i, t) {
    const s = this.s;
    const f = s.f[i];
    if (s.over || !f.alive) return { ok: false, reason: "over" };
    const id = f.st.specialId;
    const sp = SPECIALS[id];
    if (!sp) return { ok: false, reason: "none" };
    if (t < f.spReady) return { ok: false, reason: "cooldown" };
    if (f.en < sp.cost) return { ok: false, reason: "energy" };
    f.en -= sp.cost;
    f.spReady = t + sp.cooldown * 1000;
    const power = f.st.special / 100;
    switch (id) {
      case "shieldPulse": f.pulse = { until: t + 3000, hp: 130 * power }; break;
      case "phaseDash": f.invuln = t + 450; break;
      case "bulwark": f.bulwark = t + 3000; break;
      case "groundSlam": this.explode(f.x, f.z, 5.5, 70 * power, i, { knock: 12 }, t, "slam"); break;
      case "overcharge": f.over = t + 5000; break;
      case "afterburner": f.after = t + 4000; break;
      case "repairNanites": f.repair = { until: t + 4000, rate: (f.mhp * 0.25 * power) / 4 }; break;
      case "fortress": f.pulse = { until: t + 4000, hp: 100 * power }; f.fort = t + 4000; break;
      default: break;
    }
    this.emit({ t, type: "special", i, id, until: t + (id === "overcharge" ? 5000 : id === "afterburner" || id === "fortress" || id === "repairNanites" ? 4000 : 3000) });
    return { ok: true };
  }

  // ------------------------------------------------------------------ damage
  damage(j, raw, type, att, t, shieldBonus = 1) {
    const f = this.s.f[j];
    if (!f.alive || f.invuln > t || raw <= 0) return 0;
    let d = raw * (100 / (100 + f.st.armor * (type === "electric" ? 0.6 : 1)));
    if (f.bulwark > t) d *= 0.3;
    if (f.fort > t) d *= 0.65;
    const total = d;
    if (f.pulse.until > t && f.pulse.hp > 0) {
      const take = Math.min(f.pulse.hp, d * shieldBonus);
      f.pulse.hp -= take;
      d -= take / shieldBonus;
    }
    if (d > 0 && f.sh > 0) {
      const take = Math.min(f.sh, d * shieldBonus);
      f.sh -= take;
      d -= take / shieldBonus;
    }
    f.hp -= d;
    f.shT = t;
    if (att !== null && att !== undefined && att !== j) {
      this.s.f[att].dmgDealt += total;
      this.s.f[att].hits += 1;
    }
    if (f.hp <= 0) {
      f.hp = 0;
      f.alive = false;
      this.emit({ t, type: "ko", i: j, by: att });
    }
    return total;
  }

  applyEffects(j, eff, t, fromX, fromZ, att) {
    const f = this.s.f[j];
    if (!eff || !f.alive) return;
    if (eff.burn) f.burn = { until: t + eff.burn.dur * 1000, dps: eff.burn.dps };
    if (eff.slow) f.slow = { until: t + eff.slow.dur * 1000, pct: Math.max(f.slow.until > t ? f.slow.pct : 0, eff.slow.pct) };
    if (eff.stun) f.stun = Math.max(f.stun, t + eff.stun.dur * 1000);
    if (eff.emp) { f.emp = Math.max(f.emp, t + eff.emp.dur * 1000); f.regenBlock = Math.max(f.regenBlock, t + eff.emp.dur * 2000); }
    if (eff.drain) f.en = Math.max(0, f.en - eff.drain.energy);
    if (eff.knock) {
      let dx = f.x - fromX, dz = f.z - fromZ;
      const L = Math.hypot(dx, dz) || 1;
      this.emit({ t, type: "knock", i: j, vx: (dx / L) * eff.knock, vz: (dz / L) * eff.knock });
    }
    if (eff.burn || eff.slow || eff.stun || eff.emp) this.emit({ t, type: "status", i: j, by: att, burn: !!eff.burn, slow: !!eff.slow, stun: !!eff.stun, emp: !!eff.emp });
  }

  hit(j, dmg, def, att, t, fromX, fromZ, x, z) {
    const eff = def.effects || {};
    const done = this.damage(j, dmg, def.type, att, t, eff.shieldBonus || 1);
    if (done > 0 || this.s.f[j].invuln <= t) {
      this.applyEffects(j, eff, t, fromX, fromZ, att);
      this.emit({ t, type: "hit", i: j, by: att, dmg: Math.round(done), x, z, w: def.id });
    }
  }

  explode(x, z, radius, dmg, att, eff, t, w) {
    const def = weaponDef(w);
    this.emit({ t, type: "explode", x, z, r: radius, w, by: att });
    this.s.f.forEach((f, j) => {
      if (j === att || !f.alive) return;
      const d = Math.max(0, Math.hypot(f.x - x, f.z - z) - DROID_RADIUS * 0.5);
      if (d > radius) return;
      const fall = 1 - 0.6 * (d / radius);
      const e = def ? def.effects : eff;
      const done = this.damage(j, dmg * fall, def ? def.type : "explosive", att, t, (e && e.shieldBonus) || 1);
      this.applyEffects(j, e, t, x, z, att);
      this.emit({ t, type: "hit", i: j, by: att, dmg: Math.round(done), x: f.x, z: f.z, w: w || "slam", splash: true });
    });
  }

  // ------------------------------------------------------------------ stepping
  /** Steps the simulation up to time toT. poseAt(i, t) -> { x, z, yaw }. */
  advance(toT, poseAt) {
    let n = 0;
    while (!this.s.over && this.s.t + STEP_MS <= toT + 0.001 && n < 600) {
      this.step(poseAt);
      n++;
    }
  }

  step(poseAt) {
    const s = this.s;
    const t0 = s.t, t1 = t0 + STEP_MS, dt = STEP_MS / 1000;
    s.f.forEach((f, i) => {
      if (!f.alive) return;
      const p = poseAt(i, t1);
      if (p) { f.x = p.x; f.z = p.z; f.yaw = p.yaw; }
    });
    s.f.forEach((f, i) => {
      if (!f.alive) return;
      // energy
      if (f.boost && f.en > 0) {
        f.en = Math.max(0, f.en - BOOST_DRAIN * dt);
        if (f.en <= 0) f.boost = false;
      } else if (t1 >= f.regenBlock) {
        f.en = Math.min(f.men, f.en + f.st.regen * dt);
      }
      // reloads
      f.w.forEach((ws, slot) => {
        if (ws && ws.reloadAt && t1 >= ws.reloadAt) {
          ws.ammo = weaponDef(ws.id).mag;
          ws.reloadAt = 0;
          this.emit({ t: t1, type: "reloaded", i, slot });
        }
      });
      if (f.burn.until > t0) this.damage(i, f.burn.dps * dt * 1.6, "fire", null, t1);
      if (f.repair.until > t0) f.hp = Math.min(f.mhp, f.hp + f.repair.rate * dt);
      if (f.msh > 0 && t1 - f.shT > 3000) f.sh = Math.min(f.msh, f.sh + 12 * dt);
      if (f.pulse.until <= t1) f.pulse.hp = 0;
    });

    const keep = [];
    for (const p of s.p) {
      if (p.s > t1) { keep.push(p); continue; }
      if (s.over) break;
      const def = weaponDef(p.w);
      const alive = this.resolveProjectile(p, def, t0, t1, poseAt);
      if (alive) keep.push(p);
    }
    s.p = keep;

    // mines
    s.m = s.m.filter((m) => {
      if (t1 > m.exp) return false;
      if (t1 < m.arm) return true;
      const def = weaponDef(m.w);
      const j = this.enemyOf(m.o);
      const e = s.f[j];
      if (e && e.alive && Math.hypot(e.x - m.x, e.z - m.z) <= def.range + DROID_RADIUS) {
        const rt = weaponRuntime(def, s.f[m.o].st, s.f[m.o], t1);
        this.hit(j, rt.dmg, def, m.o, t1, m.x, m.z, e.x, e.z);
        this.explode(m.x, m.z, def.splash, rt.splashDmg, m.o, def.effects, t1, m.w);
        this.emit({ t: t1, type: "mineGone", id: m.id });
        return false;
      }
      return true;
    });

    s.t = t1;
    this.checkEnd();
  }

  resolveProjectile(p, def, t0, t1, poseAt) {
    const s = this.s;
    const j = this.enemyOf(p.o);
    const e = s.f[j];
    const k = p.k;
    // ---- instant kinds resolve at their spawn time
    if (k === "beam" || k === "rail" || k === "arc" || k === "cone" || k === "nova") {
      const tp = Math.max(t0, p.s);
      const ep = e.alive ? (poseAt(j, tp) || e) : null;
      const shooter = s.f[p.o];
      if (k === "nova") {
        this.explode(shooter.x, shooter.z, def.splash, p.sd, p.o, def.effects, tp, p.w);
        return false;
      }
      if (k === "arc" || k === "cone") {
        let hitIt = false;
        let x1 = p.x + Math.sin(p.h) * p.rg, z1 = p.z + Math.cos(p.h) * p.rg;
        if (ep) {
          const dist = Math.hypot(ep.x - p.x, ep.z - p.z);
          const ang = Math.abs(angleDiff(Math.atan2(ep.x - p.x, ep.z - p.z), p.h));
          const cone = ((k === "arc" ? def.spread : def.spread / 2) * Math.PI) / 180;
          if (dist <= p.rg + DROID_RADIUS && ang <= cone && hasLineOfSight(this.arena, p.x, p.z, ep.x, ep.z)) {
            hitIt = true;
            x1 = ep.x; z1 = ep.z;
            this.hit(j, p.dmg, def, p.o, tp, p.x, p.z, ep.x, ep.z);
          }
        }
        if (!hitIt) {
          const tb = segmentBlocked(this.arena, p.x, p.z, x1, z1);
          if (tb !== null) { x1 = p.x + (x1 - p.x) * tb; z1 = p.z + (z1 - p.z) * tb; }
        }
        this.emit({ t: tp, type: k, i: p.o, slot: p.slot, w: p.w, x0: p.x, z0: p.z, x1, z1, hit: hitIt });
        return false;
      }
      // beam / rail: ray
      let x1 = p.x + Math.sin(p.h) * p.rg, z1 = p.z + Math.cos(p.h) * p.rg;
      const tb = segmentBlocked(this.arena, p.x, p.z, x1, z1);
      if (tb !== null) { x1 = p.x + (x1 - p.x) * tb; z1 = p.z + (z1 - p.z) * tb; }
      let hitIt = false;
      if (ep) {
        const th = segmentCircle(p.x, p.z, x1, z1, ep.x, ep.z, DROID_RADIUS + 0.1);
        if (th !== null) {
          hitIt = true;
          if (!def.effects.pierce) { x1 = p.x + (x1 - p.x) * th; z1 = p.z + (z1 - p.z) * th; }
          this.hit(j, p.dmg, def, p.o, tp, p.x, p.z, ep.x, ep.z);
        }
      }
      this.emit({ t: tp, type: k, i: p.o, slot: p.slot, w: p.w, x0: p.x, z0: p.z, x1, z1, hit: hitIt });
      return false;
    }
    // ---- lobbed shells land on their target point
    if (k === "lob") {
      if (t1 < p.lt) return true;
      if (def.cluster) {
        for (let c = 0; c < def.cluster; c++) {
          const a = rand01(s.seed, p.id, "c", c) * Math.PI * 2;
          const r = 0.6 + rand01(s.seed, p.id, "r", c) * 2.2;
          this.explode(p.lx + Math.sin(a) * r, p.lz + Math.cos(a) * r, p.sr, p.sd, p.o, def.effects, p.lt, p.w);
        }
      } else {
        if (e.alive) {
          const ep = poseAt(j, p.lt) || e;
          if (Math.hypot(ep.x - p.lx, ep.z - p.lz) < DROID_RADIUS + 0.35) this.hit(j, p.dmg, def, p.o, p.lt, p.lx, p.lz, ep.x, ep.z);
        }
        this.explode(p.lx, p.lz, p.sr, p.sd, p.o, def.effects, p.lt, p.w);
      }
      this.emit({ t: p.lt, type: "land", id: p.id });
      return false;
    }
    // ---- flying projectiles (bolt / homing / wave)
    const from = Math.max(t0, p.s);
    const sdt = (t1 - from) / 1000;
    if (sdt <= 0) return true;
    if (k === "homing" && e.alive) {
      const want = Math.atan2(e.x - p.x, e.z - p.z);
      const lock = s.f[p.o].st.lockOn || 1;
      const maxTurn = ((p.turn * Math.PI) / 180) * sdt * lock;
      const d = angleDiff(want, p.h);
      p.h += Math.max(-maxTurn, Math.min(maxTurn, d));
    }
    const len = p.sp * sdt;
    const x1 = p.x + Math.sin(p.h) * len, z1 = p.z + Math.cos(p.h) * len;
    const tb = segmentBlocked(this.arena, p.x, p.z, x1, z1);
    let th = null;
    let ep = null;
    if (e.alive && !p.hits.includes(j)) {
      ep = poseAt(j, t1) || e;
      th = segmentCircle(p.x, p.z, x1, z1, ep.x, ep.z, DROID_RADIUS + p.r);
    }
    if (th !== null && (tb === null || th <= tb)) {
      const hx = p.x + (x1 - p.x) * th, hz = p.z + (z1 - p.z) * th;
      this.hit(j, p.dmg, def, p.o, t1, p.x, p.z, ep.x, ep.z);
      if (p.sr > 0) this.explode(hx, hz, p.sr, p.sd, p.o, def.effects, t1, p.w);
      if (def.effects.pierce) {
        p.hits.push(j);
      } else {
        this.emit({ t: t1, type: "impact", id: p.id, x: hx, z: hz, hit: true });
        return false;
      }
    }
    if (tb !== null) {
      const hx = p.x + (x1 - p.x) * tb, hz = p.z + (z1 - p.z) * tb;
      if (p.sr > 0) this.explode(hx, hz, p.sr, p.sd, p.o, def.effects, t1, p.w);
      this.emit({ t: t1, type: "impact", id: p.id, x: hx, z: hz, hit: false });
      return false;
    }
    p.x = x1; p.z = z1; p.d += len;
    if (p.d >= p.rg) {
      if (p.sr > 0) this.explode(p.x, p.z, p.sr, p.sd, p.o, def.effects, t1, p.w);
      this.emit({ t: t1, type: "impact", id: p.id, x: p.x, z: p.z, hit: false, fade: true });
      return false;
    }
    return true;
  }

  checkEnd() {
    const s = this.s;
    if (s.over) return;
    const alive = s.f.map((f) => f.alive);
    if (!alive[0] || !alive[1]) {
      s.over = true;
      s.winner = alive[0] ? 0 : alive[1] ? 1 : -1;
      s.reason = "ko";
    } else if (s.t >= s.duration) {
      s.over = true;
      const a = s.f[0].hp / s.f[0].mhp, b = s.f[1].hp / s.f[1].mhp;
      s.winner = Math.abs(a - b) < 0.005 ? -1 : a > b ? 0 : 1;
      s.reason = "time";
    }
    if (s.over) this.emit({ type: "end", winner: s.winner, reason: s.reason });
  }

  /** Ends the match early (forfeit / disconnect). */
  forfeit(loser, reason = "forfeit") {
    const s = this.s;
    if (s.over) return;
    s.over = true;
    s.winner = loser === 0 ? 1 : 0;
    s.reason = reason;
    this.emit({ type: "end", winner: s.winner, reason });
  }
}
