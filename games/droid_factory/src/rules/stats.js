/* Droid statistics and build validation. Shared by the browser and the server. */
import {
  BASE_STATS, STAT_KEYS, ITEMS, ACCESSORY_SLOTS, MAX_SAVED_BUILDS, defaultBuild, COLOR_CHANNELS,
} from "../data/catalog.js";

const LIMITS = {
  health: [150, 2000], armor: [0, 150], speed: [2.5, 10], accel: [4, 32], maneuver: [60, 380],
  damage: [50, 220], reload: [40, 260], fireRate: [40, 240], accuracy: [0, 100], energy: [40, 400], special: [40, 300],
};

export const WEIGHT_SPEED = 0.06;
export const WEIGHT_ACCEL = 0.15;
export const ENERGY_REGEN = 12;
export const BOOST_MULT = 1.55;
export const BOOST_DRAIN = 26;

function addMods(s, extra, mods, times = 1) {
  for (const [k, v] of Object.entries(mods || {})) {
    if (k in s) s[k] += v * times;
    else extra[k] = (extra[k] || 0) + v * times;
  }
}

/**
 * Full combat statistics for a build.
 * upgrades: { up_armor: level, ... }
 * Returns the 11 display stats plus combat extras (regen, boost, shield, special id, weight).
 */
export function computeStats(build, upgrades = {}) {
  const s = { ...BASE_STATS };
  const extra = {};
  const parts = [build.body, build.dome, build.mobility, build.armor,
    ...Object.values(build.accessories || {})];
  for (const id of parts) {
    const it = ITEMS[id];
    if (it) addMods(s, extra, it.mods);
  }
  for (const [id, lv] of Object.entries(upgrades || {})) {
    const up = ITEMS[id];
    if (up && up.type === "upgrade" && lv > 0) addMods(s, extra, up.per, Math.min(lv, up.costs.length));
  }
  let weight = 0;
  for (const wid of build.weapons || []) {
    const w = ITEMS[wid];
    if (w && w.type === "weapon") weight += w.weight;
  }
  s.speed -= weight * WEIGHT_SPEED;
  s.accel -= weight * WEIGHT_ACCEL;
  for (const k of STAT_KEYS) s[k] = Math.max(LIMITS[k][0], Math.min(LIMITS[k][1], s[k]));
  const body = ITEMS[build.body];
  return {
    ...s,
    regen: ENERGY_REGEN * (1 + (extra.regen || 0) / 100),
    boost: BOOST_MULT * (1 + (extra.boost || 0) / 100),
    shield: extra.shield || 0,
    lockOn: 1 + ((upgrades && upgrades.up_sensors) || 0) * 0.1,
    specialId: (body && body.special) || "shieldPulse",
    weight,
  };
}

/** A 0-100 "power rating" used for matchmaking previews and AI tiers. */
export function powerRating(stats) {
  const r = stats.health / 14 + stats.armor * 0.5 + stats.speed * 4 + stats.damage * 0.25 +
    stats.fireRate * 0.12 + stats.reload * 0.08 + stats.accuracy * 0.2 + stats.energy * 0.06 + stats.special * 0.05;
  return Math.round(r);
}

const HEX = /^#[0-9a-f]{6}$/i;

/**
 * Checks a build against the catalog and (optionally) what the player owns.
 * Returns { ok, errors, build } with a cleaned copy of the build.
 */
export function validateBuild(input, owned = null) {
  const errors = [];
  const base = defaultBuild();
  const b = {
    name: String((input && input.name) || base.name).replace(/[^\w \-.'!#]/g, "").trim().slice(0, 24) || base.name,
    body: input && input.body, dome: input && input.dome, mobility: input && input.mobility,
    armor: (input && input.armor) || null,
    accessories: { ...base.accessories },
    weapons: [null, null],
    paint: { colors: { ...base.paint.colors }, finish: base.paint.finish, pattern: base.paint.pattern },
  };
  const has = (id) => !owned || owned.has(id);
  const need = (id, type, label) => {
    const it = ITEMS[id];
    if (!it || it.type !== type) errors.push(`${label}: unknown part`);
    else if (!has(id)) errors.push(`${label}: not owned`);
  };
  need(b.body, "body", "Body");
  need(b.dome, "dome", "Dome");
  need(b.mobility, "mobility", "Mobility");
  if (b.armor) need(b.armor, "armor", "Armor");
  const acc = (input && input.accessories) || {};
  for (const slot of Object.keys(ACCESSORY_SLOTS)) {
    const id = acc[slot] || null;
    if (!id) continue;
    const it = ITEMS[id];
    if (!it || it.type !== "accessory" || it.slot !== slot) errors.push(`Accessory ${slot}: wrong part`);
    else if (!has(id)) errors.push(`Accessory ${slot}: not owned`);
    else b.accessories[slot] = id;
  }
  const ws = (input && Array.isArray(input.weapons) ? input.weapons : []).slice(0, 2);
  ws.forEach((id, i) => {
    if (!id) return;
    const it = ITEMS[id];
    if (!it || it.type !== "weapon") errors.push(`Weapon ${i + 1}: unknown`);
    else if (!has(id)) errors.push(`Weapon ${i + 1}: not owned`);
    else b.weapons[i] = id;
  });
  if (!b.weapons[0] && !b.weapons[1]) errors.push("Equip at least one weapon");
  const p = (input && input.paint) || {};
  for (const [ch] of COLOR_CHANNELS) {
    const c = p.colors && p.colors[ch];
    if (c && HEX.test(c)) b.paint.colors[ch] = c.toLowerCase();
  }
  if (p.finish) {
    if (ITEMS[p.finish] && ITEMS[p.finish].type === "finish" && has(p.finish)) b.paint.finish = p.finish;
    else errors.push("Paint finish not owned");
  }
  if (p.pattern) {
    if (ITEMS[p.pattern] && ITEMS[p.pattern].type === "pattern" && has(p.pattern)) b.paint.pattern = p.pattern;
    else errors.push("Paint pattern not owned");
  }
  return { ok: errors.length === 0, errors, build: b };
}

export function canSaveAnotherBuild(count) {
  return count < MAX_SAVED_BUILDS;
}
