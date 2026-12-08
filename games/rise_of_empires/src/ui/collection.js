/* Unit Collection: browse all 60 units with filters, a rotatable 3D model, and gold unlocks. */
import { el, fmt } from "../utilities/dom.js";
import { audio } from "../audio/audio.js";
import { bus } from "../core/events.js";
import { UNITS, UNIT_BY_ID, CLASSES, RARITIES, RARITY_INFO, STARTER_UNITS, unlockPrice, unlockLevel } from "../data/units.js";
import { FACTIONS, FACTION_BY_ID } from "../data/factions.js";
import { profile } from "../progression/profileStore.js";
import { armies } from "../progression/armies.js";
import { registerScreen, header, toast, unitIconEl, rarityChip, goldBadge, confirmBox, busy } from "./ui.js";
import { unitPreview } from "./preview3d.js";
import { unitStatBlock, abilityBox } from "./builder.js";

registerScreen("collection", ({ focus = null } = {}) => {
  const f = { cls: "all", rarity: "all", faction: "all", own: "all", q: "" };
  let sel = focus && UNIT_BY_ID[focus] ? focus : UNITS[0].id;
  const grid = el("div.grid", { style: { "--min": "200px" } });
  const detail = el("div.panel.scroll", { style: { flex: "1 1 340px", minWidth: "0" } });
  const goldBox = el("span");
  const counter = el("span.chip.gold");

  const previewFaction = (u) => {
    const fac = armies.faction;
    if (u.factions === "all" || u.factions.includes(fac)) return fac;
    return u.factions[0];
  };

  const drawDetail = () => {
    const u = UNIT_BY_ID[sel];
    const fac = previewFaction(u);
    const chk = profile.unlockCheck(u.id);
    const starter = STARTER_UNITS.includes(u.id);
    const starterOf = FACTIONS.filter((x) => x.starter === u.id).map((x) => x.short);
    const unlocked = profile.isUnlocked(u.id);
    let action;
    if (starter) action = el("p.gold-text", { text: "Starter unit: every commander owns it." });
    else if (unlocked) action = el("p.gold-text", { text: "✔ Unlocked" });
    else {
      const btn = el(`button.btn${chk.ok ? ".primary" : ""}.big`, { disabled: !chk.ok || undefined }, "UNLOCK · ", goldBadge(chk.price));
      btn.onclick = async () => {
        if (!(await confirmBox(`Unlock ${u.name}?`, `Spend ${fmt(chk.price)} gold to add ${u.name} to your collection for good.`, { yes: "UNLOCK" }))) return;
        await busy(btn, async () => {
          await profile.unlock(u.id);
          audio.play("unlock");
          toast(`${u.name} unlocked!`, "gold");
        });
        draw();
      };
      action = el("div.col", {}, btn, chk.ok ? null : el("p.mute", { text: chk.reason }),
        starterOf.length ? el("p.mute", { text: `Free for ${starterOf.join(", ")} armies.` }) : null);
    }
    const factions = u.factions === "all" ? "All factions" : u.factions.map((id) => FACTION_BY_ID[id].short).join(", ");
    detail.replaceChildren(
      el("div.row.between", {}, el("h3", { text: u.name }), rarityChip(u.rarity)),
      el("div.mute", { text: `${u.cls}${u.tags.length ? " · " + u.tags.join(", ") : ""} · Unlock at level ${unlockLevel(u)}` }),
      el("div", { style: { margin: "10px 0" } }, unitPreview(u.id, fac, { height: 260 })),
      el("div.mute.small", { style: { marginBottom: "6px" }, text: `Shown in ${FACTION_BY_ID[fac].name} colors. Stats include that faction's bonuses.` }),
      unitStatBlock(u.id, fac),
      abilityBox(u.id),
      el("p.sub", { text: u.description }),
      el("p.mute", { text: `Fights for: ${factions} · At most ${u.max} per army` }),
      el("hr.divider"),
      action);
  };

  const matches = (u) =>
    (f.cls === "all" || u.cls === f.cls) &&
    (f.rarity === "all" || u.rarity === f.rarity) &&
    (f.faction === "all" || u.factions === "all" || u.factions.includes(f.faction)) &&
    (f.own === "all" || (f.own === "owned") === profile.isUnlocked(u.id)) &&
    (!f.q || u.name.toLowerCase().includes(f.q));

  const draw = () => {
    const v = profile.view();
    goldBox.replaceChildren(goldBadge(v.gold));
    counter.textContent = `${UNITS.filter((u) => profile.isUnlocked(u.id)).length} / ${UNITS.length} owned`;
    const list = UNITS.filter(matches);
    grid.replaceChildren(...(list.length ? list.map((u) => {
      const own = profile.isUnlocked(u.id);
      return el(`div.card.unit-card${u.id === sel ? ".sel" : ""}${own ? "" : ".locked"}`, {
        onclick: () => { audio.play("select"); sel = u.id; draw(); },
      },
        unitIconEl(u.id),
        el("div", { style: { minWidth: "0" } },
          el("div.uname", { text: u.name }),
          el("div.ustat", {}, el(`span.rar-${u.rarity}`, { text: RARITY_INFO[u.rarity].label }), ` · ${u.cls}`)),
        el("div.cost", {}, own ? "✔" : "🔒", el("small", { text: own ? "owned" : fmt(unlockPrice(u)) })));
    }) : [el("div.empty-note", { text: "No units match these filters." })]));
    drawDetail();
  };

  const select = (label, key, opts) => {
    const s = el("select", { "aria-label": label, onchange: (e) => { f[key] = e.target.value; draw(); } },
      ...opts.map(([v, t]) => el("option", { value: v, text: t })));
    s.value = f[key];
    return s;
  };
  const filters = el("div.filters", {},
    el("input", { placeholder: "Search…", "aria-label": "Search units", style: { width: "130px" }, oninput: (e) => { f.q = e.target.value.trim().toLowerCase(); draw(); } }),
    select("Category", "cls", [["all", "All categories"], ...CLASSES.map((c) => [c, c])]),
    select("Rarity", "rarity", [["all", "All rarities"], ...RARITIES.map((r) => [r, RARITY_INFO[r].label])]),
    select("Faction", "faction", [["all", "All factions"], ...FACTIONS.map((x) => [x.id, x.name])]),
    select("Owned", "own", [["all", "Owned and locked"], ["owned", "Owned"], ["locked", "Locked"]]));
  draw();
  const off = bus.on("profile", draw);
  const node = el("div.col", { style: { flex: "1", minHeight: "0" } },
    header("UNIT COLLECTION", { extra: [counter, goldBox] }),
    el("div.scr-body", {},
      el("div.panel", { style: { flex: "1.3 1 420px", minWidth: "0", display: "flex", flexDirection: "column", minHeight: "0" } },
        filters, el("div.scroll.preview-clip", { style: { flex: "1", minHeight: "0" } }, grid)),
      detail));
  return { node, onLeave: off };
});
