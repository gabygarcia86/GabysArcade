/* Shared UI: screen router, toasts, modal dialogs, and small display helpers. */
import { $, el, fmt } from "../utilities/dom.js";
import { audio } from "../audio/audio.js";
import { UNIT_BY_ID, RARITY_INFO } from "../data/units.js";
import { FACTION_BY_ID } from "../data/factions.js";
import { levelProgress } from "../data/progression.js";

// ------------------------------------------------------------------ router
const screens = new Map();
const stack = [];
let current = null;

/** Registers a screen: render(params) returns { node, dim?, onLeave?() } */
export function registerScreen(name, render) {
  screens.set(name, render);
}

export async function go(name, params = {}, { replace = false, back = false } = {}) {
  const render = screens.get(name);
  if (!render) throw new Error("Unknown screen " + name);
  if (current && current.onLeave) {
    try { current.onLeave(); } catch (e) { console.warn(e); }
  }
  if (current && !replace && !back) stack.push({ name: current.name, params: current.params });
  const host = $("#screen");
  host.hidden = false;
  host.replaceChildren();
  const out = await render(params);
  current = { name, params, ...out };
  host.className = out.dim === false ? "" : "dim";
  host.replaceChildren(out.node);
  host.scrollTop = 0;
  return out;
}

export function goBack(fallback = "menu") {
  audio.play("back");
  const prev = stack.pop();
  if (prev) return go(prev.name, prev.params, { back: true });
  return go(fallback, {}, { back: true });
}

export function resetStack() {
  stack.length = 0;
}

export function currentScreen() {
  return current ? current.name : null;
}

export function hideScreens() {
  if (current && current.onLeave) {
    try { current.onLeave(); } catch (e) { console.warn(e); }
  }
  current = null;
  const host = $("#screen");
  host.replaceChildren();
  host.hidden = true;
}

/** Standard screen header with a back button. */
export function header(title, { back = true, onBack = null, extra = [] } = {}) {
  return el("header.scr-head", {},
    back ? el("button.btn.icon", { title: "Back", "aria-label": "Back", text: "◀", onclick: () => (onBack ? onBack() : goBack()) }) : null,
    el("h2", { text: title }),
    ...extra);
}

// ------------------------------------------------------------------ toasts and modal
export function toast(text, kind = "", ms = 2800) {
  const box = $("#toasts");
  const t = el(`div.toast${kind ? "." + kind : ""}`, { text });
  box.append(t);
  while (box.childElementCount > 4) box.firstChild.remove();
  setTimeout(() => {
    t.style.transition = "opacity 0.3s";
    t.style.opacity = "0";
    setTimeout(() => t.remove(), 320);
  }, ms);
}

let modalResolve = null;
let modalOnClose = null;

/** Opens the modal. Resolves with the value passed to closeModal. opts: { cls, dismissable, onClose } */
export function openModal(content, opts = {}) {
  const m = $("#modal");
  const card = $("#modal-card");
  if (modalResolve) closeModal(undefined);
  card.className = "modal-card" + (opts.cls ? " " + opts.cls : "");
  card.replaceChildren(...[].concat(content));
  m.hidden = false;
  m.onclick = (e) => {
    if (e.target === m && opts.dismissable !== false) closeModal(undefined);
  };
  m.dataset.dismissable = opts.dismissable === false ? "0" : "1";
  modalOnClose = opts.onClose || null;
  const first = card.querySelector("input, button.primary");
  if (first && !opts.noFocus) setTimeout(() => first.focus({ preventScroll: true }), 30);
  return new Promise((res) => { modalResolve = res; });
}

export function closeModal(value) {
  const m = $("#modal");
  if (m.hidden && !modalResolve) return;
  m.hidden = true;
  $("#modal-card").replaceChildren();
  const r = modalResolve, c = modalOnClose;
  modalResolve = null;
  modalOnClose = null;
  if (c) c(value);
  if (r) r(value);
}

export function isModalOpen() {
  return !$("#modal").hidden;
}

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && isModalOpen() && $("#modal").dataset.dismissable !== "0") closeModal(undefined);
});

export async function confirmBox(title, body, { yes = "CONFIRM", no = "CANCEL", danger = false } = {}) {
  const v = await openModal([
    el("h2", { text: title }),
    typeof body === "string" ? el("p.sub", { text: body }) : body,
    el("div.acts", {},
      el("button.btn", { text: no, onclick: () => { audio.play("back"); closeModal(false); } }),
      el(`button.btn.${danger ? "danger" : "primary"}`, { text: yes, onclick: () => { audio.play("click"); closeModal(true); } })),
  ]);
  return !!v;
}

export async function alertBox(title, body, ok = "OK") {
  await openModal([
    el("h2", { text: title }),
    typeof body === "string" ? el("p.sub", { text: body }) : body,
    el("div.acts", {}, el("button.btn.primary", { text: ok, onclick: () => closeModal(true) })),
  ]);
}

/** Runs an async action with a busy button; shows errors as a toast. */
export async function busy(btn, fn) {
  const label = btn ? btn.textContent : "";
  if (btn) { btn.disabled = true; btn.textContent = "…"; }
  try {
    return await fn();
  } catch (e) {
    audio.play("error");
    toast((e && e.message) || "Something went wrong.", "err", 4000);
    return undefined;
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = label; }
  }
}

// ------------------------------------------------------------------ display helpers
export const AVATAR_ICON = {
  crown: "👑", helm: "⛑️", shield: "🛡️", sword: "⚔️", bow: "🏹", dragon: "🐉",
  skull: "💀", tree: "🌳", hammer: "🔨", sun: "☀️", wolf: "🐺", star: "⭐",
};

export function avatarEl(id, size = "") {
  return el(`div.avatar${size ? "." + size : ""}`, { text: AVATAR_ICON[id] || AVATAR_ICON.crown, "aria-hidden": "true" });
}

export const FACTION_EMBLEM = {
  valor: "🦁", shadow: "🗡️", frostborn: "❄️", emerald: "🌿", ironforge: "⚒️",
  sunfire: "☀️", dragoncrest: "🐉", celestial: "✨", savage: "🐗", undying: "💀",
};

export function factionColors(id) {
  const f = FACTION_BY_ID[id];
  return f ? f.colors : { primary: "#555", secondary: "#999", accent: "#777", dark: "#222" };
}

export function factionBanner(id) {
  const c = factionColors(id);
  return `linear-gradient(135deg, ${c.primary}, ${c.dark})`;
}

const CLASS_ICON = { Infantry: "⚔️", Ranged: "🏹", Cavalry: "🐎", Heavy: "🛡️", Support: "✚", Siege: "🏰", Fantasy: "🔮", Unique: "👑" };
const UNIT_ICON = {
  king: "👑", war_elephant: "🐘", dragon_rider: "🐉", griffin_rider: "🦅", phoenix: "🔥", war_bear: "🐻", wolf_rider: "🐺",
  treant: "🌳", stone_golem: "🗿", necromancer: "☠️", spectral_knight: "👻", troll: "👹", ogre: "👹",
  minotaur: "🐂", fire_mage: "🔥", ice_mage: "❄️", storm_mage: "⚡", druid: "🌿", field_medic: "✚", battle_mage: "🔮",
  catapult: "🪨", trebuchet: "🪨", ballista: "🎯", battering_ram: "🐏", war_wagon: "🛞", falconer: "🦅", assassin: "🗡️",
  engineer: "🔧", standard_bearer: "🚩", war_horn: "📯", skeleton_warrior: "💀", boar_rider: "🐗", siege_tower: "🗼",
  archer: "🏹", crossbowman: "🏹", slinger: "🪨", javelin_thrower: "🔱", spearman: "🔱", shield_guard: "🛡️",
  holy_guardian: "😇", black_knight: "♞", knight_cavalry: "♞", royal_cavalier: "♞", light_cavalry: "🐎", heavy_horseman: "🐎",
  charioteer: "🛞", commander: "🎖️", battle_monk: "🥋", champion: "🏆", executioner: "🪓", axeman: "🪓", berserker: "🪓",
  warhammer_brute: "🔨", mace_warrior: "🔨", shadow_ranger: "🏹", mounted_archer: "🏹", fire_archer: "🏹", duelist: "🤺",
};

export function unitIcon(id) {
  const u = UNIT_BY_ID[id];
  return UNIT_ICON[id] || (u ? CLASS_ICON[u.cls] : "⚔️") || "⚔️";
}

export function unitIconEl(id, cls = "uic") {
  const u = UNIT_BY_ID[id];
  return el(`div.${cls}.rar-${u ? u.rarity : "common"}`, { text: unitIcon(id), "aria-hidden": "true" });
}

export function rarityChip(r) {
  return el(`span.chip.rar-${r}`, { text: (RARITY_INFO[r] || {}).label || r });
}

export function goldBadge(n) {
  return el("span.gold-badge", {}, el("i.coin"), fmt(n));
}

export function levelBadge(n) {
  return el("span.lvl", { text: String(n), title: `Level ${n}` });
}

export function xpBar(xp) {
  const p = levelProgress(xp);
  const bar = el("div.xpbar", { title: `${p.into} / ${p.need} XP to level ${p.level + 1}` }, el("i", { style: { width: `${Math.round(p.pct * 100)}%` } }));
  return bar;
}

export function resultClass(r) {
  return r === "win" ? "res-win" : r === "loss" ? "res-loss" : "res-draw";
}

export function resultText(r) {
  return r === "win" ? "Victory" : r === "loss" ? "Defeat" : r === "draw" ? "Draw" : "—";
}

export function timeAgo(iso) {
  const t = Date.parse(iso);
  if (!t) return "";
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

export const END_REASON = {
  eliminated: "Army defeated", resign: "Resigned", draw: "Draw agreed", disconnect: "Opponent left or timed out",
  turn_limit: "Turn limit reached", mutual: "Both armies fell", abandoned: "Opponent left",
};
