/* Stat meters (with change previews) and item descriptions shared by several screens. */
import { el, fmt, esc } from "../utilities/dom.js";
import { STAT_KEYS, STAT_INFO, ITEMS, SPECIALS, ACCESSORY_SLOTS, lockReason } from "../data/catalog.js";
import { powerRating } from "../rules/stats.js";

/** Renders the 11 stat meters. compare: stats after a change (shows green/red deltas). */
export function renderStats(box, stats, compare = null) {
  box.replaceChildren(...STAT_KEYS.map((k) => {
    const info = STAT_INFO[k];
    const v = stats[k];
    const frac = Math.max(0, Math.min(1, v / info.max));
    const meter = el("div.meter", {}, el("i", { style: { width: frac * 100 + "%" } }));
    let delta = null;
    if (compare && Math.abs(compare[k] - v) > 0.001) {
      const f2 = Math.max(0, Math.min(1, compare[k] / info.max));
      const up = compare[k] > v;
      meter.append(el(`em.${up ? "up" : "down"}`, { style: { left: Math.min(frac, f2) * 100 + "%", width: Math.abs(f2 - frac) * 100 + "%" } }));
      const d = compare[k] - v;
      delta = el(`span.delta.${up ? "up" : "down"}`, { text: `${up ? "+" : ""}${k === "speed" || k === "accel" ? d.toFixed(1) : Math.round(d)}` });
    }
    return el("div.stat", {}, el("span.k", { text: info.label }), meter, el("span.v", {}, info.fmt(v), delta));
  }));
}

export function specialBox(box, stats) {
  const sp = SPECIALS[stats.specialId];
  box.replaceChildren(
    el("b", { text: `SPECIAL: ${sp ? sp.name.toUpperCase() : "-"}` }),
    el("div", { text: sp ? `${sp.desc} Costs ${sp.cost} energy, ${sp.cooldown}s recharge.` : "" }),
    el("div", { style: { marginTop: "6px", color: "var(--muted)" } }, `Power rating ${powerRating(stats)} · Weight ${stats.weight.toFixed(1)} · Shield ${Math.round(stats.shield)}`),
  );
}

const PCT = new Set(["damage", "reload", "fireRate", "special"]);
export function modsText(mods) {
  const parts = Object.entries(mods || {}).map(([k, v]) => {
    const info = STAT_INFO[k];
    const label = info ? info.short : k.toUpperCase();
    const num = Math.abs(v) < 2 && v % 1 ? v.toFixed(1) : Math.round(v);
    return `${v > 0 ? "+" : ""}${num}${PCT.has(k) ? "%" : ""} ${label}`;
  });
  return parts.length ? parts.join(" · ") : "Cosmetic";
}

/** Key/value rows describing an item. */
export function itemFacts(it) {
  const rows = [];
  if (it.type === "weapon") {
    const kinds = { bolt: "Projectile", homing: "Guided", lob: "Arcing", beam: "Continuous beam", arc: "Chain lightning", cone: "Close-range spray", wave: "Piercing wave", nova: "Area burst", mine: "Proximity mine", rail: "Instant rail" };
    rows.push(["Class", `${it.category} · ${kinds[it.kind] || it.kind}`]);
    rows.push(["Damage", `${it.damage}${it.pellets > 1 ? ` × ${it.pellets}` : ""}${it.burst > 1 ? ` × ${it.burst} burst` : ""}${it.splashDamage ? ` + ${it.splashDamage} blast` : ""}`]);
    rows.push(["Fire rate", `${it.rate}/s`]);
    rows.push(["Magazine", `${it.mag} · reload ${it.reload}s`]);
    if (it.range) rows.push(["Range", `${it.range} m${it.minRange ? ` (min ${it.minRange} m)` : ""}`]);
    if (it.splash) rows.push(["Blast radius", `${it.splash} m`]);
    if (it.energy) rows.push(["Energy / shot", it.energy]);
    rows.push(["Weight", it.weight]);
    const fx = it.effects || {};
    const fxs = [];
    if (fx.burn) fxs.push("Burn");
    if (fx.slow) fxs.push(`Slow ${Math.round(fx.slow.pct * 100)}%`);
    if (fx.stun) fxs.push("Stun");
    if (fx.emp) fxs.push("EMP");
    if (fx.drain) fxs.push("Energy drain");
    if (fx.knock) fxs.push("Knockback");
    if (fx.pierce) fxs.push("Piercing");
    if (fx.shieldBonus) fxs.push(`×${fx.shieldBonus} vs shields`);
    if (fxs.length) rows.push(["Effects", fxs.join(", ")]);
  } else if (it.type === "upgrade") {
    rows.push(["Per level", modsText(it.per)]);
    rows.push(["Levels", it.costs.length]);
  } else if (it.type === "finish" || it.type === "pattern") {
    rows.push(["Type", it.type === "finish" ? "Paint finish" : "Paint pattern"]);
  } else {
    if (it.type === "accessory") rows.push(["Slot", ACCESSORY_SLOTS[it.slot]]);
    if (it.type === "body") rows.push(["Special", (SPECIALS[it.special] || {}).name || "-"]);
    if (it.type === "mobility") rows.push(["Drive", it.kind]);
    rows.push(["Stats", modsText(it.mods)]);
  }
  return el("div.kv", {}, ...rows.flatMap(([k, v]) => [el("span", { text: k }), el("b", { text: String(v) })]));
}

/** Owned / price / locked tag. */
export function priceTag(it, profile) {
  if (it.type === "upgrade") {
    const lv = profile.upgrades[it.id] || 0;
    return lv >= it.costs.length ? el("span.tag.owned", { text: "MAX" }) : el("span.tag.price", { text: `LV ${lv} · ${fmt(it.costs[lv])}` });
  }
  if (profile.owned.has(it.id)) return el("span.tag.owned", { text: "OWNED" });
  const lock = lockReason(it, profile.level, profile.highestTier);
  if (lock) return el("span.tag.lock", { text: "🔒 " + lock.replace("Reach level", "LV").replace("Win Tournament Tier", "TIER") });
  return el("span.tag.price", { text: it.price ? fmt(it.price) + " CR" : "FREE" });
}

export function itemName(id) {
  return (ITEMS[id] && ITEMS[id].name) || "-";
}

export { esc };
