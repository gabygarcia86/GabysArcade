/* ARMORY: browse and buy parts, weapons, paint and factory upgrades. */
import { $, el, fmt } from "../utilities/dom.js";
import { CATEGORIES, ITEMS, lockReason } from "../data/catalog.js";
import { computeStats } from "../rules/stats.js";
import { Profile } from "../economy/profileStore.js";
import { itemFacts, priceTag, renderStats } from "./statsView.js";
import { partPreview, droidPreview, PreviewGroup } from "../scenes/previews.js";
import { toast, confirmBox, creditsBadge } from "./ui.js";
import { audio } from "../audio/audio.js";

const SHOP_TABS = [
  ["weapon", "WEAPONS"], ["body", "BODIES"], ["dome", "DOMES"], ["mobility", "LEGS & MOBILITY"],
  ["armor", "ARMOR"], ["accessory", "ACCESSORIES"], ["finish", "PAINT FINISHES"], ["pattern", "PAINT PATTERNS"], ["upgrade", "UPGRADES"],
];
const UPGRADE_ICON = { up_armor: "⬢", up_core: "⚡", up_targeting: "⌖", up_cooling: "❄", up_reload: "↻", up_servos: "⚙", up_capacity: "▮", up_accuracy: "◎", up_sensors: "◉", up_propulsion: "➤", up_shield: "⛨" };

/** Purchase flow with confirmation for expensive items. Returns true if bought. */
export async function buyItem(app, id) {
  const it = ITEMS[id];
  const p = Profile.get();
  if (!it) return false;
  const lock = lockReason(it, p.level, p.highestTier);
  if (lock) { toast(`Locked: ${lock}.`, "bad"); audio.play("error"); return false; }
  if (p.credits < it.price) { toast(`You need ${fmt(it.price - p.credits)} more credits.`, "bad"); audio.play("error"); return false; }
  const expensive = it.price >= 3000 || it.price > p.credits * 0.4;
  const ok = await confirmBox(expensive ? "Confirm purchase" : "Buy this item?",
    el("div", {}, el("p.sub", { text: `${it.name} for ${fmt(it.price)} credits.` }), el("p.note", { text: `You'll have ${fmt(p.credits - it.price)} credits left.` })),
    { yes: `BUY · ${fmt(it.price)}` });
  if (!ok) return false;
  try {
    await Profile.store.purchase(id);
    audio.play("purchase");
    toast(`${it.name} added to your inventory.`, "gold");
    return true;
  } catch (e) {
    toast(e.message, "bad");
    audio.play("error");
    return false;
  }
}

export async function buyUpgrade(id) {
  const up = ITEMS[id];
  const p = Profile.get();
  const lv = p.upgrades[id] || 0;
  if (lv >= up.costs.length) return false;
  const cost = up.costs[lv];
  if (p.credits < cost) { toast(`You need ${fmt(cost - p.credits)} more credits.`, "bad"); audio.play("error"); return false; }
  if (cost >= 3000 && !(await confirmBox("Confirm upgrade", `${up.name} level ${lv + 1} for ${fmt(cost)} credits.`, { yes: `UPGRADE · ${fmt(cost)}` }))) return false;
  try {
    await Profile.store.upgrade(id);
    audio.play("levelup");
    toast(`${up.name} upgraded to level ${lv + 1}.`, "gold");
    return true;
  } catch (e) {
    toast(e.message, "bad");
    audio.play("error");
    return false;
  }
}

export function createArmory(app) {
  const S = { tab: "weapon", sel: null, grid: new PreviewGroup(), detail: new PreviewGroup() };
  const grid = $("#shop-grid");
  const detail = $("#shop-detail");
  const tabs = $("#shop-tabs");

  function previewFor(box, it, clipEl) {
    if (it.type === "upgrade") {
      box.append(el("div", { style: { position: "absolute", inset: 0, display: "grid", placeItems: "center", fontSize: "54px", color: "var(--cyan)", textShadow: "0 0 18px var(--cyan)" }, text: UPGRADE_ICON[it.id] || "⚙" }));
      return () => {};
    }
    if (it.type === "finish" || it.type === "pattern") {
      const b = JSON.parse(JSON.stringify(Profile.activeBuild()));
      b.paint[it.type] = it.id;
      return droidPreview(box, b, { clipEl });
    }
    return partPreview(box, it.id, it.type, { clipEl });
  }

  function renderGrid() {
    S.grid.clear();
    const p = Profile.get();
    tabs.replaceChildren(...SHOP_TABS.map(([id, label]) => el(`button${S.tab === id ? ".on" : ""}`, {
      text: label, onclick: () => { S.tab = id; S.sel = null; audio.play("click"); renderGrid(); grid.scrollTop = 0; },
    })));
    const items = CATEGORIES[S.tab].list.map((x) => ITEMS[x.id]);
    if (!S.sel || ITEMS[S.sel].type !== S.tab) S.sel = items[0].id;
    grid.replaceChildren(...items.map((it) => {
      const lock = lockReason(it, p.level, p.highestTier);
      const pv = el("div.pv");
      const card = el(`button.card${S.sel === it.id ? ".on" : ""}${lock && !p.owned.has(it.id) && it.type !== "upgrade" ? ".locked" : ""}`, {
        onclick: () => { S.sel = it.id; audio.play("click"); grid.querySelectorAll(".card.on").forEach((c) => c.classList.remove("on")); card.classList.add("on"); renderDetail(); },
      }, pv, el("div.ti", { text: it.name }), el("div.ft", {}, el("span", { style: { color: "var(--muted)" }, text: it.category || (it.slot ? it.slot.replace("_", " ").toUpperCase() : "") }), priceTag(it, p)));
      S.grid.add(previewFor(pv, it, grid));
      return card;
    }));
    renderDetail();
  }

  function renderDetail() {
    S.detail.clear();
    const p = Profile.get();
    const it = ITEMS[S.sel];
    const pv = el("div.pv-big");
    const kids = [pv, el("h2", { text: it.name }), el("p.desc", { text: it.desc || "" }), itemFacts(it)];
    const lock = lockReason(it, p.level, p.highestTier);
    if (it.type === "upgrade") {
      const lv = p.upgrades[it.id] || 0;
      kids.push(el("div.up-levels", {}, ...it.costs.map((_, i) => el(`i${i < lv ? ".on" : ""}`))));
      if (it.extraLabel && lv) kids.push(el("p.note", { text: `Now: ${it.extraLabel(lv)}` }));
      if (lv < it.costs.length) {
        kids.push(creditsBadge(it.costs[lv]));
        kids.push(el("button.btn.primary.big", { text: `UPGRADE TO LEVEL ${lv + 1}`, disabled: p.credits < it.costs[lv], onclick: async () => { if (await buyUpgrade(it.id)) renderGrid(); } }));
      } else kids.push(el("p.note", { text: "Fully upgraded." }));
      kids.push(el("p.note", { text: "Upgrades apply to every droid you field." }));
    } else if (p.owned.has(it.id)) {
      kids.push(el("p.note", { style: { color: "var(--green)" }, text: "In your inventory." }));
      if (["body", "dome", "mobility", "weapon", "armor", "accessory", "finish", "pattern"].includes(it.type)) {
        kids.push(el("button.btn", { text: "OPEN IN WORKSHOP", onclick: () => app.go("workshop") }));
      }
    } else {
      kids.push(creditsBadge(it.price));
      if (lock) kids.push(el("div.lock-note", { text: `Locked: ${lock}.` }));
      kids.push(el("button.btn.primary.big", {
        text: lock ? "LOCKED" : p.credits < it.price ? "NOT ENOUGH CREDITS" : "BUY",
        disabled: !!lock || p.credits < it.price,
        onclick: async () => { if (await buyItem(app, it.id)) renderGrid(); },
      }));
    }
    // stat change on the active droid
    if (["body", "dome", "mobility", "armor", "accessory", "weapon"].includes(it.type)) {
      const cur = Profile.activeBuild();
      const b = JSON.parse(JSON.stringify(cur));
      if (it.type === "weapon") b.weapons[b.weapons[1] ? 0 : 1] = it.id;
      else if (it.type === "accessory") b.accessories[it.slot] = it.id;
      else b[it.type] = it.id;
      const box = el("div.stats");
      renderStats(box, computeStats(cur, p.upgrades), computeStats(b, p.upgrades));
      kids.push(el("h4", { text: `ON ${String(cur.name).toUpperCase()}` }), box);
    }
    detail.replaceChildren(...kids);
    S.detail.add(previewFor(pv, it, detail));
  }

  return {
    enter() {
      app.factory.setMode("armory");
      renderGrid();
    },
    leave() {
      S.grid.clear();
      S.detail.clear();
    },
    refresh() { if (app.screen === "armory") renderGrid(); },
  };
}
