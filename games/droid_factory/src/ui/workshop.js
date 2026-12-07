/*
 * BUILD YOUR DROID: the workshop. The droid on the factory turntable is the live
 * preview; every change shows instantly, with stat changes previewed on hover.
 */
import { $, el, esc, fmt } from "../utilities/dom.js";
import {
  BODIES, DOMES, MOBILITY, WEAPONS, ARMOR, ACCESSORIES, ACCESSORY_SLOTS, FINISHES, PATTERNS, PALETTES,
  COLOR_CHANNELS, ITEMS, lockReason, MAX_SAVED_BUILDS, SPECIALS,
} from "../data/catalog.js";
import { computeStats } from "../rules/stats.js";
import { Profile } from "../economy/profileStore.js";
import { renderStats, specialBox, modsText, priceTag } from "./statsView.js";
import { partPreview, PreviewGroup } from "../scenes/previews.js";
import { toast, confirmBox } from "./ui.js";
import { buyItem } from "./armory.js";
import { audio } from "../audio/audio.js";

const TABS = [
  ["body", "BODY"], ["dome", "DOME"], ["mobility", "MOBILITY"], ["weapon", "WEAPONS"],
  ["armor", "ARMOR"], ["accessory", "ACCESSORIES"], ["paint", "PAINT"],
];
const LISTS = { body: BODIES, dome: DOMES, mobility: MOBILITY, weapon: WEAPONS, armor: ARMOR, accessory: ACCESSORIES };
const QUICK = ["#ffffff", "#c9ced6", "#6b7480", "#2b3440", "#111418", "#e8892b", "#ffb547", "#ffd23f", "#ff4d3d", "#b3123a", "#ff5fae", "#b56bff", "#3a2f9a", "#4aa8ff", "#3ee8ff", "#30d5c8", "#4dff9a", "#2f6f3a", "#c9a46b", "#7c4a24"];

export function createWorkshop(app) {
  const W = {
    working: null, saved: null, editId: null, tab: "body", slot: 0, channel: "body", hover: null,
    previews: new PreviewGroup(),
  };
  const list = $("#ws-list");
  const tabs = $("#ws-tabs");
  const nameIn = $("#ws-name");

  const dirty = () => JSON.stringify(W.working) !== JSON.stringify(W.saved);
  const upgrades = () => Profile.get().upgrades;

  function refreshStats() {
    const base = computeStats(W.working, upgrades());
    const cmp = W.hover ? computeStats(W.hover, upgrades()) : null;
    renderStats($("#ws-stats"), base, cmp);
    specialBox($("#ws-special"), cmp || base);
    app.factory.playerStats = base;
    $("#ws-dirty").hidden = !dirty();
  }

  function applyToRig(paintOnly = false) {
    if (paintOnly && app.factory.playerRig) app.factory.playerRig.setPaint(W.working.paint);
    else app.factory.setPlayerBuild(W.working);
    refreshStats();
  }

  function withItem(build, cat, id) {
    const b = JSON.parse(JSON.stringify(build));
    if (cat === "weapon") b.weapons[W.slot] = id;
    else if (cat === "accessory") b.accessories[ITEMS[id] ? ITEMS[id].slot : W.accSlot] = id && ITEMS[id] ? id : null;
    else if (cat === "armor") b.armor = id;
    else b[cat] = id;
    return b;
  }

  function equipped(cat, id) {
    const b = W.working;
    if (cat === "weapon") return b.weapons[W.slot] === id;
    if (cat === "accessory") return Object.values(b.accessories).includes(id);
    if (cat === "armor") return b.armor === id;
    return b[cat] === id;
  }

  async function choose(cat, id, slotForNone) {
    const p = Profile.get();
    if (id && !p.owned.has(id)) {
      const bought = await buyItem(app, id);
      if (!bought) return;
    }
    if (cat === "weapon" && !id) {
      const other = W.working.weapons[W.slot === 0 ? 1 : 0];
      if (!other) { toast("A droid needs at least one weapon.", "bad"); audio.play("error"); return; }
    }
    if (cat === "accessory" && !id) W.working.accessories[slotForNone] = null;
    else W.working = withItem(W.working, cat, id);
    W.hover = null;
    audio.play("equip");
    applyToRig(false);
    if (app.factory.playerRig) app.factory.playerRig.highlight(cat === "accessory" ? "accessory" : cat);
    render();
  }

  function itemRow(cat, it, opts = {}) {
    const p = Profile.get();
    const lock = lockReason(it, p.level, p.highestTier);
    const on = it.id ? equipped(cat, it.id) : opts.on;
    const thumb = el("div.thumb");
    const row = el(`button.item${on ? ".on" : ""}${lock && !p.owned.has(it.id) ? ".locked" : ""}`, {
      onclick: () => (lock && !p.owned.has(it.id) ? (toast(`Locked: ${lock}.`, "bad"), audio.play("error")) : choose(cat, it.id, opts.slot)),
      onmouseenter: () => { if (it.id) { W.hover = withItem(W.working, cat, it.id); refreshStats(); } },
      onmouseleave: () => { W.hover = null; refreshStats(); },
    },
    thumb,
    el("div", {}, el("div.ti", { text: it.name }), el("div.ds", { text: it.id ? (cat === "weapon" ? `${it.category} · ${it.damage} dmg · ${it.rate}/s · ${it.range || it.splash} m` : modsText(it.mods)) : it.desc || "" })),
    it.id ? priceTag(it, p) : el("span"));
    if (it.id) W.previews.add(partPreview(thumb, it.id, cat, { clipEl: list, pad: 1.05 }));
    return row;
  }

  function renderPaint() {
    const p = Profile.get();
    const paint = W.working.paint;
    const parts = [];
    parts.push(el("div.ws-sub", { text: "COLOR CHANNELS" }));
    const grid = el("div.paint-grid");
    for (const [ch, label] of COLOR_CHANNELS) {
      grid.append(el(`button.swatch-row${W.channel === ch ? ".on" : ""}`, { onclick: () => { W.channel = ch; render(); } },
        el("i.swatch", { style: { background: paint.colors[ch] } }), el("span", { text: label })));
    }
    parts.push(grid);
    const cur = paint.colors[W.channel];
    const color = el("input", { type: "color", value: cur, "aria-label": "Pick a color" });
    const hex = el("input.hex", { value: cur.toUpperCase(), maxlength: "7", spellcheck: "false", "aria-label": "HEX color" });
    const setColor = (c, rerender = false) => {
      if (!/^#[0-9a-f]{6}$/i.test(c)) return;
      W.working.paint.colors[W.channel] = c.toLowerCase();
      color.value = c.toLowerCase();
      hex.value = c.toUpperCase();
      const sw = list.querySelector(".swatch-row.on .swatch");
      if (sw) sw.style.background = c;
      applyToRig(true);
      if (rerender) render();
    };
    color.addEventListener("input", () => setColor(color.value));
    hex.addEventListener("input", () => { let v = hex.value.trim(); if (!v.startsWith("#")) v = "#" + v; if (v.length === 7) setColor(v); });
    const bright = el("input", { type: "range", min: "-60", max: "60", value: "0" });
    let baseCol = cur;
    bright.addEventListener("pointerdown", () => { baseCol = W.working.paint.colors[W.channel]; });
    bright.addEventListener("input", () => setColor(shade(baseCol, Number(bright.value) / 100)));
    bright.addEventListener("change", () => { bright.value = "0"; });
    parts.push(el("div.picker", {},
      el("div.row", {}, color, hex, el("span", { style: { color: "var(--muted)", fontSize: "11px" }, text: COLOR_CHANNELS.find((c) => c[0] === W.channel)[1] })),
      el("label", {}, "Shade", bright),
      el("div.quick-colors", { style: { marginTop: "8px" } }, ...QUICK.map((q) => el("button", { style: { background: q }, title: q, onclick: () => setColor(q) })))));
    parts.push(el("div.ws-sub", { text: "PALETTES" }));
    parts.push(el("div.palette-row", {}, ...PALETTES.map((pal) => el("button.palette", {
      title: pal.name,
      onclick: () => { W.working.paint.colors = { ...pal.colors }; audio.play("click"); applyToRig(true); render(); },
    }, ...["body", "secondary", "panel", "accent", "light"].map((k) => el("i", { style: { background: pal.colors[k] } }))))));
    parts.push(el("div.ws-sub", { text: "FINISH" }));
    for (const f of FINISHES) parts.push(paintItem("finish", f, p));
    parts.push(el("div.ws-sub", { text: "PATTERN" }));
    for (const pt of PATTERNS) parts.push(paintItem("pattern", pt, p));
    return parts;
  }

  function paintItem(kind, it, p) {
    const on = W.working.paint[kind] === it.id;
    const lock = lockReason(it, p.level, p.highestTier);
    return el(`button.item${on ? ".on" : ""}${lock && !p.owned.has(it.id) ? ".locked" : ""}`, {
      style: { gridTemplateColumns: "1fr auto" },
      onclick: async () => {
        if (!p.owned.has(it.id)) {
          if (lock) { toast(`Locked: ${lock}.`, "bad"); audio.play("error"); return; }
          if (!(await buyItem(app, it.id))) return;
        }
        W.working.paint[kind] = it.id;
        audio.play("equip");
        applyToRig(true);
        render();
      },
      onmouseenter: () => { if (app.factory.playerRig) app.factory.playerRig.setPaint({ ...W.working.paint, [kind]: it.id }); },
      onmouseleave: () => { if (app.factory.playerRig) app.factory.playerRig.setPaint(W.working.paint); },
    }, el("div", {}, el("div.ti", { text: it.name })), priceTag(it, p));
  }

  function render() {
    W.previews.clear();
    tabs.replaceChildren(...TABS.map(([id, label]) => el(`button${W.tab === id ? ".on" : ""}`, {
      role: "tab", text: label, onclick: () => { W.tab = id; audio.play("click"); render(); list.scrollTop = 0; },
    })));
    const kids = [];
    if (W.tab === "paint") kids.push(...renderPaint());
    else if (W.tab === "weapon") {
      kids.push(el("div.choice-row", { style: { marginBottom: "4px" } }, ...[0, 1].map((s) => el(`button.choice${W.slot === s ? ".on" : ""}`, {
        onclick: () => { W.slot = s; render(); },
      }, el("b", { text: s === 0 ? "RIGHT MOUNT" : "LEFT MOUNT" }), el("small", { text: ITEMS[W.working.weapons[s]] ? ITEMS[W.working.weapons[s]].name : "Empty" })))));
      kids.push(itemRow("weapon", { id: null, name: "Leave this mount empty", desc: "Lighter droid, one weapon." }, { on: !W.working.weapons[W.slot] }));
      for (const cat of ["Energy", "Explosive", "Special"]) {
        kids.push(el("div.ws-sub", { text: cat.toUpperCase() }));
        for (const w of WEAPONS.filter((x) => x.category === cat)) kids.push(itemRow("weapon", w));
      }
    } else if (W.tab === "accessory") {
      for (const [slot, label] of Object.entries(ACCESSORY_SLOTS)) {
        kids.push(el("div.ws-sub", { text: label.toUpperCase() }));
        kids.push(itemRow("accessory", { id: null, name: "Nothing", desc: "" }, { on: !W.working.accessories[slot], slot }));
        for (const a of ACCESSORIES.filter((x) => x.slot === slot)) kids.push(itemRow("accessory", a));
      }
    } else if (W.tab === "armor") {
      kids.push(itemRow("armor", { id: null, name: "No extra armor", desc: "Lighter and faster." }, { on: !W.working.armor }));
      for (const a of ARMOR) kids.push(itemRow("armor", a));
    } else {
      for (const it of LISTS[W.tab]) kids.push(itemRow(W.tab, it));
    }
    list.replaceChildren(...kids);
    nameIn.value = W.working.name;
    refreshStats();
  }

  // ---- inspect a part by tapping it on the turntable
  function inspect(hit) {
    const it = ITEMS[hit.id];
    if (!it) return;
    const box = $("#ws-inspect");
    box.replaceChildren(el("b", { text: it.name.toUpperCase() }), el("div", { text: it.desc || "" }), el("div", { style: { marginTop: "4px", color: "var(--muted)" }, text: it.type === "weapon" ? `${it.damage} dmg · ${it.rate}/s · ${it.range || it.splash} m · mag ${it.mag}` : modsText(it.mods) }));
    if (app.factory.playerRig) app.factory.playerRig.highlight(hit.category);
    const tabFor = { body: "body", dome: "dome", mobility: "mobility", weapon: "weapon", armor: "armor", accessory: "accessory" }[hit.category];
    if (tabFor && tabFor !== W.tab) {
      W.tab = tabFor;
      if (tabFor === "weapon") W.slot = W.working.weapons[0] === hit.id ? 0 : 1;
      render();
    }
    audio.play("click");
  }

  // ---- orbit / zoom / tap on the 3D view
  const canvas = app.R.canvas;
  const ptrs = new Map();
  let downAt = null, pinch0 = 0;
  canvas.addEventListener("pointerdown", (e) => {
    if (app.screen !== "workshop") return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    downAt = { x: e.clientX, y: e.clientY, t: performance.now() };
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); }
  });
  window.addEventListener("pointermove", (e) => {
    if (app.screen !== "workshop" || !ptrs.has(e.pointerId)) return;
    const prev = ptrs.get(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1) app.factory.orbitBy(e.clientX - prev.x, e.clientY - prev.y);
    else if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch0 > 0) app.factory.zoomBy(pinch0 / d);
      pinch0 = d;
    }
  });
  const up = (e) => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.delete(e.pointerId);
    if (app.screen === "workshop" && downAt && ptrs.size === 0 && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 6 && performance.now() - downAt.t < 400) {
      const hit = app.factory.pick(e.clientX, e.clientY);
      if (hit) inspect(hit);
    }
    if (ptrs.size < 2) pinch0 = 0;
  };
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
  canvas.addEventListener("wheel", (e) => {
    if (app.screen !== "workshop") return;
    e.preventDefault();
    app.factory.zoomBy(e.deltaY > 0 ? 1.1 : 0.9);
  }, { passive: false });

  nameIn.addEventListener("input", () => {
    W.working.name = nameIn.value.replace(/[^\w \-.'!#]/g, "").slice(0, 24);
    refreshStats();
  });

  async function save(asNew) {
    const p = Profile.get();
    if (!W.working.name.trim()) W.working.name = "Unnamed Droid";
    if ((asNew || !W.editId) && p.builds.length >= MAX_SAVED_BUILDS) {
      toast(`Your collection is full (${MAX_SAVED_BUILDS} droids). Delete one in MY DROID COLLECTION first.`, "bad", 3500);
      audio.play("error");
      return;
    }
    try {
      const id = await Profile.store.saveBuild(W.working, asNew ? null : W.editId);
      await Profile.store.setActive(id);
      W.editId = id;
      W.saved = JSON.parse(JSON.stringify(W.working));
      audio.play("purchase");
      toast(asNew ? `Saved "${W.working.name}" as a new droid.` : `"${W.working.name}" saved and set as your active droid.`, "good");
      refreshStats();
    } catch (e) {
      toast(e.message, "bad");
      audio.play("error");
    }
  }
  $("#ws-save").addEventListener("click", () => save(false));
  $("#ws-saveas").addEventListener("click", () => save(true));
  $("#ws-reset").addEventListener("click", async () => {
    if (!dirty()) return;
    if (!(await confirmBox("Revert changes?", "Go back to the last saved version of this droid."))) return;
    W.working = JSON.parse(JSON.stringify(W.saved));
    applyToRig(false);
    render();
  });

  return {
    enter(opts = {}) {
      const p = Profile.get();
      const rec = (opts.buildId && p.builds.find((b) => b.id === opts.buildId)) || Profile.activeBuild();
      if (!W.working || opts.buildId || !W.editId || W.editId !== rec.id || !dirty()) {
        const { id, updated, ...build } = rec;
        W.working = JSON.parse(JSON.stringify(build));
        W.working.accessories = { dome_top: null, dome_side: null, body_front: null, body_back: null, ...(W.working.accessories || {}) };
        W.saved = JSON.parse(JSON.stringify(W.working));
        W.editId = rec.id;
      }
      $("#ws-inspect").replaceChildren();
      app.factory.setMode("workshop", $(".ws-center"));
      applyToRig(false);
      render();
    },
    leave() {
      W.previews.clear();
      W.hover = null;
      // the turntable shows the active (saved) droid outside the workshop
      app.factory.setPlayerBuild(Profile.activeBuild());
    },
    refresh() { if (app.screen === "workshop") render(); },
    isDirty: dirty,
  };
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = (c) => Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt));
  r = f(r); g = f(g); b = f(b);
  return "#" + [r, g, b].map((c) => Math.max(0, Math.min(255, c)).toString(16).padStart(2, "0")).join("");
}
