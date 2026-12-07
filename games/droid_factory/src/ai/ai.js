/*
 * AI opponents: who they are (name, personality, build) and how they fight.
 *
 * Personalities change how a droid moves and picks fights; difficulty changes how
 * well it executes (reaction time, aim error, dodging, ability use, upgrades).
 */
import {
  BODIES, DOMES, MOBILITY, ARMOR, ACCESSORIES, ACCESSORY_SLOTS, WEAPONS, PALETTES, FINISHES, PATTERNS, UPGRADES,
} from "../data/catalog.js";
import { mulberry32 } from "../rules/rng.js";
import { hasLineOfSight, segmentBlocked, circleBlocked, angleDiff } from "../rules/geometry.js";
import { weaponDef, forward } from "../rules/sim.js";
import { DROID_RADIUS } from "../data/arenas.js";

export const PERSONALITIES = {
  aggressive: { label: "AGGRESSIVE", desc: "Charges in and never lets up.", range: 0.45, strafe: 0.5, cover: 0.1, retreatAt: 0.1, boost: 0.8 },
  defensive: { label: "DEFENSIVE", desc: "Hugs cover and trades carefully.", range: 0.8, strafe: 0.7, cover: 0.8, retreatAt: 0.45, boost: 0.3 },
  sniper: { label: "SHARPSHOOTER", desc: "Keeps its distance and picks you apart.", range: 0.95, strafe: 0.35, cover: 0.5, retreatAt: 0.35, boost: 0.4 },
  brawler: { label: "BRAWLER", desc: "Wants to be close enough to touch.", range: 0.3, strafe: 0.3, cover: 0.0, retreatAt: 0.0, boost: 1.0 },
  tactician: { label: "TACTICIAN", desc: "Flanks, baits and times its ability.", range: 0.65, strafe: 0.9, cover: 0.5, retreatAt: 0.3, boost: 0.6 },
  erratic: { label: "ERRATIC", desc: "Unpredictable zig-zag fighter.", range: 0.6, strafe: 1.0, cover: 0.2, retreatAt: 0.2, boost: 0.7 },
};

export const AI_SKILL = {
  easy: { react: 0.65, aimErr: 0.16, lead: 0.2, dodge: 0.05, fireDiscipline: 0.45, special: 0.15, upgrade: 0, statMult: 0.92 },
  normal: { react: 0.4, aimErr: 0.085, lead: 0.55, dodge: 0.25, fireDiscipline: 0.7, special: 0.45, upgrade: 1, statMult: 1 },
  hard: { react: 0.24, aimErr: 0.045, lead: 0.8, dodge: 0.5, fireDiscipline: 0.85, special: 0.75, upgrade: 2, statMult: 1.04 },
  expert: { react: 0.12, aimErr: 0.022, lead: 0.95, dodge: 0.75, fireDiscipline: 0.95, special: 0.95, upgrade: 4, statMult: 1.08 },
};

const NAME_A = ["Rivet", "Torque", "Ratchet", "Sprocket", "Vanta", "Cinder", "Gauss", "Ion", "Kestrel", "Halcyon", "Bolt", "Static", "Talon", "Vector", "Nyx", "Quill", "Brask", "Ember", "Tundra", "Onyx", "Piston", "Flux", "Grit", "Lumen", "Shard", "Wrench", "Cobalt", "Zephyr", "Krait", "Moxie"];
const NAME_B = ["", "-9", " MK II", "-7X", " Prime", "-42", " V3", " Zero", "-K", " Echo", "-88", " Nova"];

export function aiName(rng) {
  const a = NAME_A[Math.floor(rng() * NAME_A.length)];
  const b = NAME_B[Math.floor(rng() * NAME_B.length)];
  const prefix = ["KX", "RV", "TD", "QB", "ZR", "HF", "MK", "DF"][Math.floor(rng() * 8)];
  return rng() < 0.4 ? `${prefix}-${10 + Math.floor(rng() * 89)} ${a}` : `${a}${b}`;
}

/** Items a tier-n AI may use: parts unlocked by level <= 2n and tier < n, price cap rises with tier. */
function allowed(list, tier) {
  const cap = [2600, 6000, 12000, 24000, 1e9][tier - 1] || 1e9;
  return list.filter((it) => {
    if (it.price > cap) return false;
    const u = it.unlock;
    if (!u) return true;
    if (u.level && u.level > tier * 2) return false;
    if (u.tier && u.tier >= tier) return false;
    return true;
  });
}

const PERSONALITY_WEAPON_PREF = {
  aggressive: ["w_rapid", "w_dual", "w_pburst", "w_flame", "w_burst", "w_rocket", "w_swarm"],
  defensive: ["w_laser", "w_grenade", "w_mine", "w_cryo", "w_guided", "w_egrenade"],
  sniper: ["w_rifle", "w_rail", "w_plasma", "w_mortar", "w_laser", "w_guided"],
  brawler: ["w_flame", "w_pburst", "w_shockwave", "w_arc", "w_sonic", "w_rapid"],
  tactician: ["w_burst", "w_emp", "w_shock", "w_cluster", "w_guided", "w_beam"],
  erratic: ["w_rapid", "w_arc", "w_sonic", "w_cluster", "w_rocket", "w_beam"],
};

/** Generates an AI droid for a tier (1..5). Returns { name, personality, build, upgrades }. */
export function aiFighter(tier, seed, opts = {}) {
  const rng = mulberry32(typeof seed === "number" ? seed : Math.floor(Math.random() * 1e9));
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const persKeys = Object.keys(PERSONALITIES);
  const personality = opts.personality || pick(persKeys);
  const t = Math.max(1, Math.min(5, tier));
  const bodies = allowed(BODIES, t);
  const pref = { aggressive: ["body_combat", "body_speed"], defensive: ["body_heavy", "body_reinforced", "body_advanced"], sniper: ["body_light", "body_experimental"], brawler: ["body_heavy", "body_reinforced"], tactician: ["body_experimental", "body_combat"], erratic: ["body_speed", "body_light"] }[personality];
  const bodyPool = bodies.filter((b) => pref.includes(b.id));
  const body = (bodyPool.length && rng() < 0.7 ? pick(bodyPool) : pick(bodies)).id;
  const dome = pick(allowed(DOMES, t)).id;
  const mobility = pick(allowed(MOBILITY, t)).id;
  const armors = allowed(ARMOR, t);
  const armor = t >= 2 && rng() < 0.35 + t * 0.12 ? pick(armors).id : null;
  const accessories = {};
  for (const slot of Object.keys(ACCESSORY_SLOTS)) {
    const opts2 = allowed(ACCESSORIES.filter((a) => a.slot === slot), t);
    if (opts2.length && rng() < 0.25 + t * 0.12) accessories[slot] = pick(opts2).id;
    else accessories[slot] = null;
  }
  const wAllowed = allowed(WEAPONS, t);
  const prefW = wAllowed.filter((w) => PERSONALITY_WEAPON_PREF[personality].includes(w.id));
  const w1 = (prefW.length && rng() < 0.75 ? pick(prefW) : pick(wAllowed)).id;
  let w2 = null;
  if (t >= 2 || rng() < 0.5) {
    const others = wAllowed.filter((w) => w.id !== w1);
    w2 = others.length ? pick(others).id : null;
  }
  const pal = pick(PALETTES).colors;
  const colors = { ...pal };
  // small hue twist so AIs don't all look like presets
  if (rng() < 0.5) colors.panel = pick(PALETTES).colors.panel;
  const finishes = FINISHES.filter((f) => !f.unlock || t >= 3);
  const patterns = PATTERNS.filter((p) => !p.unlock || t >= 2);
  const build = {
    name: opts.name || aiName(rng),
    body, dome, mobility, armor, accessories, weapons: [w1, w2],
    paint: { colors, finish: pick(finishes).id, pattern: rng() < 0.4 + t * 0.08 ? pick(patterns).id : "pattern_none" },
  };
  const upgrades = {};
  const upLevel = Math.max(0, t - 1);
  for (const u of UPGRADES) {
    const lv = Math.min(u.costs.length, Math.max(0, Math.round(upLevel + (rng() - 0.5) * 2)));
    if (lv > 0) upgrades[u.id] = u.id === "up_shield" ? Math.min(lv, Math.max(0, t - 2)) : lv;
  }
  return { name: build.name, personality, build, upgrades };
}

/* ================================================================== the brain */
export class AIBrain {
  /** i: fighter index the AI controls. skill: AI_SKILL key */
  constructor(i, personality, skill, arena, seed = 1) {
    this.i = i;
    this.p = PERSONALITIES[personality] || PERSONALITIES.tactician;
    this.k = AI_SKILL[skill] || AI_SKILL.normal;
    this.arena = arena;
    this.rng = mulberry32(seed);
    this.think = 0;
    this.strafeDir = this.rng() < 0.5 ? -1 : 1;
    this.strafeT = 1;
    this.goal = null;
    this.aimYaw = 0;
    this.reaction = 0;
    this.seen = false;
    this.lastTargetPos = null;
    this.dodgeT = 0;
    this.dodgeDir = [0, 0];
    this.fireHold = [false, false];
  }

  /**
   * me / foe: { x, z, yaw, vx, vz }  sim: MatchSim (read-only use)
   * Returns { move: [x, z] (unit-ish), boost, aimYaw, aimDist, fire: [bool,bool], special, reload: [bool,bool] }
   */
  update(dt, me, foe, sim, t) {
    const out = { move: [0, 0], boost: false, aimYaw: this.aimYaw, aimDist: 20, fire: [false, false], special: false, reload: [false, false] };
    const f = sim.s.f[this.i];
    const fe = sim.s.f[sim.enemyOf(this.i)];
    if (!f.alive) return out;
    const dx = foe.x - me.x, dz = foe.z - me.z;
    const dist = Math.hypot(dx, dz);
    const los = hasLineOfSight(this.arena, me.x, me.z, foe.x, foe.z);
    // reaction: the AI only "notices" changes after its reaction time
    this.reaction -= dt;
    if (los && !this.seen) { this.reaction = this.k.react; this.seen = true; }
    if (!los) this.seen = false;

    // weapons info
    const ws = f.w.map((w) => (w ? weaponDef(w.id) : null));
    const ranges = ws.filter(Boolean).map((d) => (d.kind === "nova" ? d.splash : d.kind === "mine" ? 6 : d.range));
    const maxRange = Math.max(6, ...ranges);
    const minRange = Math.min(...ws.filter(Boolean).map((d) => d.minRange || 0));
    const hpFrac = f.hp / f.mhp;
    let want = Math.max(minRange + 2, Math.min(maxRange * 0.9, maxRange * this.p.range));
    if (hpFrac < this.p.retreatAt && fe.hp / fe.mhp > hpFrac) want = Math.min(maxRange, want * 1.5 + 4);

    // ---- movement goal (re-planned a few times per second)
    this.think -= dt;
    this.strafeT -= dt;
    if (this.strafeT <= 0) {
      this.strafeDir = this.rng() < 0.6 * this.p.strafe + 0.2 ? -this.strafeDir : this.strafeDir;
      this.strafeT = 0.6 + this.rng() * (this.p === PERSONALITIES.erratic ? 0.7 : 2.2);
    }
    if (this.think <= 0) {
      this.think = 0.25 + this.rng() * 0.2;
      this.goal = this.pickGoal(me, foe, dist, want, los);
    }
    let mx = 0, mz = 0;
    if (this.goal) {
      const gx = this.goal[0] - me.x, gz = this.goal[1] - me.z;
      const gl = Math.hypot(gx, gz);
      if (gl > 0.4) { mx = gx / gl; mz = gz / gl; }
    }
    // strafe around the enemy at range
    if (dist < want * 1.3 && los) {
      const sx = (-dz / (dist || 1)) * this.strafeDir, sz = (dx / (dist || 1)) * this.strafeDir;
      mx = mx * 0.6 + sx * this.p.strafe;
      mz = mz * 0.6 + sz * this.p.strafe;
    }
    // dodge incoming projectiles
    this.dodgeT -= dt;
    if (this.dodgeT <= 0 && this.rng() < this.k.dodge * dt * 8) {
      const threat = sim.s.p.find((p) => p.o !== this.i && p.k !== "lob" && Math.hypot(p.x - me.x, p.z - me.z) < 12);
      if (threat) {
        const s = this.rng() < 0.5 ? 1 : -1;
        this.dodgeDir = [Math.cos(threat.h) * s, -Math.sin(threat.h) * s];
        this.dodgeT = 0.45;
      }
      const lob = sim.s.p.find((p) => p.o !== this.i && p.k === "lob" && Math.hypot(p.lx - me.x, p.lz - me.z) < (weaponDef(p.w).splash || 2) + 1);
      if (lob) {
        const ax = me.x - lob.lx, az = me.z - lob.lz;
        const L = Math.hypot(ax, az) || 1;
        this.dodgeDir = [ax / L, az / L];
        this.dodgeT = 0.6;
      }
    }
    if (this.dodgeT > 0) { mx += this.dodgeDir[0] * 1.5; mz += this.dodgeDir[1] * 1.5; out.boost = this.rng() < this.p.boost; }
    // avoid walking into obstacles: probe ahead and slide
    const L = Math.hypot(mx, mz);
    if (L > 0.01) {
      mx /= L; mz /= L;
      if (circleBlocked(this.arena, me.x + mx * 1.2, me.z + mz * 1.2, DROID_RADIUS, -0.05)) {
        const a = Math.atan2(mx, mz);
        for (const off of [0.6, -0.6, 1.2, -1.2, 1.9, -1.9]) {
          const b = a + off * this.strafeDir;
          if (!circleBlocked(this.arena, me.x + Math.sin(b) * 1.2, me.z + Math.cos(b) * 1.2, DROID_RADIUS, -0.05)) { mx = Math.sin(b); mz = Math.cos(b); break; }
        }
      }
    }
    out.move = [mx, mz];
    if (dist > want * 1.6 && f.en > f.men * 0.5 && this.rng() < this.p.boost * dt * 3) out.boost = true;

    // ---- aim with lead and skill-based error
    let tx = foe.x, tz = foe.z;
    const primary = ws[0] || ws[1];
    if (primary && primary.speed > 0 && primary.kind !== "lob") {
      const tt = dist / primary.speed;
      tx += (foe.vx || 0) * tt * this.k.lead;
      tz += (foe.vz || 0) * tt * this.k.lead;
    } else if (primary && primary.kind === "lob") {
      const tt = dist / primary.speed;
      tx += (foe.vx || 0) * tt * this.k.lead * 0.8;
      tz += (foe.vz || 0) * tt * this.k.lead * 0.8;
    }
    const err = (this.rng() - 0.5) * 2 * this.k.aimErr * (1 + Math.min(1, Math.hypot(foe.vx || 0, foe.vz || 0) / 6));
    const desired = Math.atan2(tx - me.x, tz - me.z) + err;
    const turnRate = ((f.st.maneuver * 1.6) * Math.PI) / 180;
    const dYaw = angleDiff(desired, this.aimYaw);
    this.aimYaw += Math.max(-turnRate * dt, Math.min(turnRate * dt, dYaw));
    out.aimYaw = this.aimYaw;
    out.aimDist = Math.hypot(tx - me.x, tz - me.z);

    // ---- fire decisions
    const aligned = Math.abs(angleDiff(desired, this.aimYaw)) < 0.12 + (1 - this.k.fireDiscipline) * 0.3;
    if (this.reaction <= 0) {
      ws.forEach((d, slot) => {
        if (!d) return;
        const st = sim.weaponStatus(this.i, slot, t);
        if (!st) return;
        if (st.ammo <= 0 || (st.ammo < st.mag * 0.25 && !los && !st.reloading)) { out.reload[slot] = true; return; }
        let ok;
        if (d.kind === "lob") ok = dist <= d.range && dist >= (d.minRange || 0) - 1;
        else if (d.kind === "nova") ok = dist < d.splash * 0.85;
        else if (d.kind === "mine") ok = dist < 5 || (this.rng() < dt * 0.4 && dist < 12);
        else if (d.kind === "homing") ok = dist <= d.range;
        else ok = los && dist <= d.range * (d.kind === "cone" || d.kind === "arc" ? 1 : 1.05);
        if (ok && (aligned || d.kind === "homing" || d.kind === "nova" || d.kind === "mine")) {
          // weaker AIs waste shots, stronger ones conserve energy
          if (f.en >= d.energy + (this.k.fireDiscipline > 0.8 && out.boost ? 10 : 0)) out.fire[slot] = true;
        }
      });
    }
    // ---- special ability
    if (this.rng() < this.k.special * dt * 1.5 && t >= f.spReady && f.en >= 50) {
      const id = f.st.specialId;
      const useNow =
        (id === "groundSlam" && dist < 5) ||
        ((id === "shieldPulse" || id === "bulwark" || id === "fortress") && (hpFrac < 0.75 && los)) ||
        (id === "repairNanites" && hpFrac < 0.55) ||
        (id === "overcharge" && los && dist < maxRange) ||
        (id === "afterburner" && (dist > want * 1.5 || hpFrac < 0.3)) ||
        (id === "phaseDash" && (this.dodgeT > 0 || dist > want * 1.4));
      if (useNow) out.special = true;
    }
    return out;
  }

  /** Chooses where to stand: at the wanted range, preferring cover for defensive types. */
  pickGoal(me, foe, dist, want, los) {
    const arena = this.arena;
    const base = Math.atan2(me.x - foe.x, me.z - foe.z);
    let best = null, bestScore = -1e9;
    const n = 12;
    for (let k = 0; k < n; k++) {
      const a = base + ((k / n) * 2 - 1) * Math.PI * (this.p === PERSONALITIES.tactician ? 0.9 : 0.6);
      const r = want * (0.85 + this.rng() * 0.3);
      const x = foe.x + Math.sin(a) * r, z = foe.z + Math.cos(a) * r;
      if (Math.abs(x) > arena.half - 1.5 || Math.abs(z) > arena.half - 1.5) continue;
      if (circleBlocked(arena, x, z, DROID_RADIUS + 0.2)) continue;
      const travel = Math.hypot(x - me.x, z - me.z);
      const pathBlocked = segmentBlocked(arena, me.x, me.z, x, z) !== null;
      const seesFoe = hasLineOfSight(arena, x, z, foe.x, foe.z);
      let score = -travel * 0.3 - (pathBlocked ? 6 : 0);
      if (seesFoe) score += 4 * (1 - this.p.cover * 0.5);
      else score += 3 * this.p.cover - 2;
      score += this.rng() * 2;
      if (score > bestScore) { bestScore = score; best = [x, z]; }
    }
    if (!best) {
      const [fx, fz] = forward(Math.atan2(foe.x - me.x, foe.z - me.z));
      best = [me.x + fx * (dist - want), me.z + fz * (dist - want)];
    }
    return best;
  }
}
