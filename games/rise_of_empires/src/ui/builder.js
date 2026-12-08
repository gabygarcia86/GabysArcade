/* Army Builder: spend up to 200 points on up to 12 units (faction rosters, unlocks, copy limits). */
import { el } from "../utilities/dom.js";
import { audio } from "../audio/audio.js";
import { FACTION_BY_ID, ARMY_BUDGET, factionRoster, unitCost, armyCapacity } from "../data/factions.js";
import { UNIT_BY_ID, CATEGORY_ORDER, RARITY_INFO } from "../data/units.js";
import { validateArmy, unitAvailable, sortArmy, unitStats } from "../rules/army.js";
import { profile } from "../progression/profileStore.js";
import { armies } from "../progression/armies.js";
import { registerScreen, go, goBack, header, toast, unitIconEl, rarityChip, confirmBox, openModal, closeModal } from "./ui.js";
import { unitPreview } from "./preview3d.js";
import { STARTER_UNITS } from "../data/units.js";

export function unitStatBlock(id, factionId) {
  const u = UNIT_BY_ID[id];
  const s = unitStats(id, factionId);
  const stat = (v, k) => el("div.stat", {}, el("b", { text: String(v) }), el("span", { text: k }));
  return el("div.stats", {},
    stat(s.hp, "Health"), stat(s.atk, "Attack"), stat(s.def, "Defense"), stat(s.move, "Move"),
    stat(u.minRange > 1 ? `${u.minRange}-${s.range}` : s.range, "Range"), stat(u.speed, "Speed"), stat(unitCost(factionId, id), "Cost"));
}

export function abilityBox(id) {
  const u = UNIT_BY_ID[id];
  const a = u.ability;
  const extra = a.kind === "active" ? ` · Active${a.cooldown ? `, every ${a.cooldown} turns` : ""}${a.range ? `, range ${a.range}` : ""}` : " · Passive";
  return el("div.ability-box", {}, el("div.t", { text: a.name }), el("div.mute", { text: extra.slice(3) }), el("div.sub", { text: a.desc }));
}

/** Detail dialog with a rotatable 3D model. */
export function unitInfoModal(id, factionId, actions = []) {
  const u = UNIT_BY_ID[id];
  openModal([
    el("div.row.between", {}, el("h2", { text: u.name }), rarityChip(u.rarity)),
    el("div.mute", { text: `${u.cls} · ${u.tags.length ? u.tags.join(", ") : "ground"}` }),
    el("div", { style: { margin: "10px 0" } }, unitPreview(id, factionId, { height: 240 })),
    unitStatBlock(id, factionId),
    abilityBox(id),
    el("p.sub", { text: u.description }),
    el("div.acts", {}, ...actions, el("button.btn", { text: "CLOSE", onclick: () => closeModal() })),
  ], { cls: "wide" });
}

registerScreen("builder", ({ faction } = {}) => {
  const fid = FACTION_BY_ID[faction] ? faction : armies.faction;
  const f = FACTION_BY_ID[fid];
  let list = armies.get(fid);
  let dirty = false;
  const cap = armyCapacity(fid);
  const roster = el("div.scroll", { style: { flex: "1", minHeight: "0" } });
  const army = el("div.army-list");
  const budgetBox = el("div.budget");
  const err = el("p", { style: { color: "var(--red)", minHeight: "1.2em", margin: "6px 0 0" } });
  const owned = profile.owned();

  const add = (id) => {
    const u = UNIT_BY_ID[id];
    if (!unitAvailable(fid, id, owned)) { audio.play("error"); toast(`${u.name} is locked. Unlock it in the Unit Collection.`, "err"); return; }
    const next = [...list, id];
    const v = validateArmy(fid, next, owned);
    if (!v.ok) { audio.play("error"); toast(v.error, "err"); return; }
    audio.play("place");
    list = sortArmy(next);
    dirty = true;
    draw();
  };
  const remove = (i) => {
    audio.play("deselect");
    list = list.filter((_, k) => k !== i);
    dirty = true;
    draw();
  };

  const draw = () => {
    const v = validateArmy(fid, list, owned);
    const cost = list.reduce((s, id) => s + unitCost(fid, id), 0);
    budgetBox.replaceChildren(
      el("b", { text: `${cost} / ${ARMY_BUDGET} pts` }),
      el("div.bar", {}, el(`i${cost > ARMY_BUDGET ? ".over" : ""}`, { style: { width: `${Math.min(100, (cost / ARMY_BUDGET) * 100)}%` } })),
      el("b", { text: `${list.length} / ${cap} units` }));
    const slots = list.map((id, i) => el("div.army-slot", { title: "Remove", onclick: () => remove(i) },
      unitIconEl(id, "span"), el("span", { text: UNIT_BY_ID[id].name }), el("span.x", { text: `${unitCost(fid, id)} ✕` })));
    for (let i = list.length; i < cap; i++) slots.push(el("div.army-slot.empty", { text: "Empty slot" }));
    army.replaceChildren(...slots);
    err.textContent = list.length && !v.ok ? v.error : list.length ? "" : "Add at least one unit.";
    const counts = {};
    for (const id of list) counts[id] = (counts[id] || 0) + 1;
    const units = factionRoster(fid);
    const kids = [];
    for (const [cls, title] of CATEGORY_ORDER) {
      const group = units.filter((u) => u.cls === cls);
      if (!group.length) continue;
      kids.push(el("div.cat-head", { text: title }));
      kids.push(el("div.grid", { style: { "--min": "210px" } }, ...group.map((u) => {
        const avail = unitAvailable(fid, u.id, owned);
        const n = counts[u.id] || 0;
        const c = unitCost(fid, u.id);
        const full = n >= u.max;
        return el(`div.card.unit-card${avail ? "" : ".locked"}`, {
          onclick: () => (avail ? add(u.id) : unitInfoModal(u.id, fid, [el("button.btn.primary", { text: "GO TO COLLECTION", onclick: () => { closeModal(); go("collection", { focus: u.id }); } })])),
          title: avail ? `Add ${u.name}` : "Locked",
        },
          unitIconEl(u.id),
          el("div", { style: { minWidth: "0" } },
            el("div.uname", { text: u.name }),
            el("div.ustat", { text: `HP ${unitStats(u.id, fid).hp} · ATK ${u.atk} · DEF ${unitStats(u.id, fid).def} · MV ${unitStats(u.id, fid).move} · RNG ${u.range}` }),
            el("div.ustat", {}, el(`span.rar-${u.rarity}`, { text: RARITY_INFO[u.rarity].label }), ` · ${n}/${u.max}${full ? " (max)" : ""}`)),
          el("div.cost", {}, avail ? String(c) : "🔒", el("small", { text: avail ? "pts" : "locked" })),
          el("button.btn.icon.small", {
            style: { position: "absolute", right: "6px", bottom: "6px", padding: "0.1em 0.45em" }, text: "ℹ", title: "Details",
            onclick: (e) => { e.stopPropagation(); unitInfoModal(u.id, fid); },
          }));
      })));
    }
    roster.replaceChildren(...kids);
  };
  draw();

  const save = () => {
    const v = validateArmy(fid, list, owned);
    if (!v.ok) { audio.play("error"); toast(v.error, "err"); return false; }
    armies.set(fid, list);
    armies.setFaction(fid);
    dirty = false;
    audio.play("coins");
    toast("Army saved.", "good");
    return true;
  };
  const leave = async () => {
    if (dirty) {
      const v = validateArmy(fid, list, owned);
      if (v.ok) { armies.set(fid, list); armies.setFaction(fid); }
      else if (!(await confirmBox("Discard changes?", `${v.error} Leave without saving?`, { yes: "LEAVE", danger: true }))) return;
    }
    goBack();
  };
  const node = el("div.col", { style: { flex: "1", minHeight: "0" } },
    header(`ARMY · ${f.name.toUpperCase()}`, { onBack: leave }),
    el("div.builder", {},
      el("div.panel.roster", {}, el("h4", { text: "Recruit units (tap to add)" }), el("div.mute", { style: { marginBottom: "6px" }, text: `Everyone owns ${STARTER_UNITS.length} starter units plus each faction's starter. Unlock more with gold in the Unit Collection.` }), roster),
      el("div.panel.army", {},
        el("h4", { text: "Your army (tap to remove)" }),
        budgetBox,
        el("div.scroll", { style: { flex: "1", minHeight: "0" } }, army),
        err)),
    el("footer.scr-foot", {},
      el("button.btn", { text: "CLEAR", onclick: () => { list = []; dirty = true; draw(); } }),
      el("button.btn", { text: "AUTO-BUILD", onclick: () => { audio.play("page"); list = armies.suggest(fid, Math.floor(Math.random() * 1e6)); dirty = true; draw(); } }),
      el("button.btn.primary.big", { text: "SAVE ARMY", onclick: () => { if (save()) goBack(); } })));
  return { node };
});
