/* Faction selection (with full faction details), the solo battle setup screen and army summaries. */
import { el } from "../utilities/dom.js";
import { audio } from "../audio/audio.js";
import { FACTIONS, FACTION_BY_ID, ARMY_BUDGET } from "../data/factions.js";
import { UNIT_BY_ID } from "../data/units.js";
import { MAPS, MAP_BY_ID } from "../data/maps.js";
import { DIFFICULTIES } from "../data/progression.js";
import { validateArmy } from "../rules/army.js";
import { profile } from "../progression/profileStore.js";
import { armies } from "../progression/armies.js";
import { storage } from "../core/storage.js";
import {
  registerScreen, go, goBack, header, toast, FACTION_EMBLEM, factionBanner, unitIconEl, factionColors,
} from "./ui.js";
import { startSolo } from "../combat/launch.js";

export function factionDetail(id) {
  const f = FACTION_BY_ID[id];
  const fl = (profile.view().factions || {})[id];
  return el("div.faction-detail", {},
    el("div.hero", { style: { background: factionBanner(id) } },
      el("div.row", {},
        el("span", { style: { fontSize: "38px" }, text: FACTION_EMBLEM[id] }),
        el("div", {}, el("h3", { text: f.name }), el("div.sub", { text: f.theme })))),
    el("p", { text: f.description }),
    el("div.ability-box", {}, el("div.t", { text: `Faction ability: ${f.ability.name}` }), el("div.sub", { text: f.ability.desc })),
    el("div.kv", {},
      el("b", { text: "Leader" }), el("span", { text: f.leader }),
      el("b", { text: "Identity" }), el("span", { text: f.identity }),
      el("b", { text: "Strengths" }), el("span", { text: f.strengths }),
      el("b", { text: "Weaknesses" }), el("span", { text: f.weaknesses }),
      el("b", { text: "Starter unit" }), el("span", { text: (UNIT_BY_ID[f.starter] || {}).name || "—" }),
      el("b", { text: "Faction level" }), el("span", { text: fl ? `Level ${fl.level} · ${fl.wins} wins in ${fl.matches} battles` : "Level 1 · no battles yet" })),
    el("h4", { style: { marginTop: "10px" }, text: "Signature units" }),
    el("div.row", { style: { marginTop: "6px" } }, ...f.signature.map((u) => el("span.chip", {}, unitIconEl(u, "span"), " ", (UNIT_BY_ID[u] || {}).name || u))));
}

function factionCard(f, selected, onclick) {
  const c = factionColors(f.id);
  return el(`div.card.faction-card${selected ? ".sel" : ""}`, { onclick, role: "button", tabindex: "0" },
    el("div.fbanner", { style: { background: `linear-gradient(135deg, ${c.primary}, ${c.dark})` } },
      el("span.emb", { text: FACTION_EMBLEM[f.id] })),
    el("div.info", {}, el("div.name", { text: f.name }), el("div.theme", { text: f.theme })));
}

/** params: { mode: "armies" | "pick", onPick?(id) } */
registerScreen("factions", ({ mode = "armies", onPick = null, title = "CHOOSE YOUR FACTION" } = {}) => {
  audio.setMood("faction");
  let sel = armies.faction;
  const grid = el("div.grid", { style: { "--min": "150px" } });
  const detail = el("div.panel.scroll", { style: { flex: "1 1 360px", minWidth: "0" } });
  const draw = () => {
    grid.replaceChildren(...FACTIONS.map((f) => factionCard(f, f.id === sel, () => { audio.play("select"); sel = f.id; draw(); })));
    detail.replaceChildren(factionDetail(sel));
  };
  draw();
  const choose = () => {
    audio.play("click");
    armies.setFaction(sel);
    if (onPick) { onPick(sel); return; }
    go("builder", { faction: sel });
  };
  const node = el("div.col", { style: { flex: "1", minHeight: "0" } },
    header(title),
    el("div.scr-body", {},
      el("div.panel.scroll", { style: { flex: "1.4 1 420px", minWidth: "0" } }, grid),
      detail),
    el("footer.scr-foot", {},
      el("button.btn.primary.big", { text: mode === "pick" ? "CHOOSE FACTION" : "BUILD ARMY", onclick: choose })));
  return { node };
});

/** A compact summary of an army (for setup screens). */
export function armySummary(factionId, list, onEdit) {
  const v = validateArmy(factionId, list, profile.owned());
  return el("div.col", {},
    el("div.row.between", {},
      el("div", {}, el("b", { text: `${list.length} / ${v.capacity} units` }), el("span.mute", { text: ` · ${v.cost} / ${ARMY_BUDGET} points` })),
      onEdit ? el("button.btn.small", { text: "EDIT ARMY", onclick: onEdit }) : null),
    el("div.row", { style: { gap: "4px" } }, ...list.map((id) => el("span.chip", { title: UNIT_BY_ID[id].name }, unitIconEl(id, "span"), " ", UNIT_BY_ID[id].name))),
    v.ok ? null : el("p", { style: { color: "var(--red)" }, text: v.error }));
}

// ------------------------------------------------------------------ solo setup
registerScreen("solo", () => {
  audio.setMood("faction");
  const saved = storage.get("soloSetup", {});
  const st = {
    difficulty: DIFFICULTIES.some((d) => d.id === saved.difficulty) ? saved.difficulty : "normal",
    map: saved.map && (saved.map === "random" || MAP_BY_ID[saved.map]) ? saved.map : "random",
    opponent: saved.opponent && (saved.opponent === "random" || FACTION_BY_ID[saved.opponent]) ? saved.opponent : "random",
  };
  const save = () => storage.set("soloSetup", st);
  const body = el("div.scr-body");
  const draw = () => {
    const fid = armies.faction;
    const list = armies.get(fid);
    const f = FACTION_BY_ID[fid];
    const diff = el("div.seg", {}, ...DIFFICULTIES.map((d) => el(`button${d.id === st.difficulty ? ".on" : ""}`, {
      text: d.name, onclick: () => { audio.play("select"); st.difficulty = d.id; save(); draw(); },
    })));
    const mapSel = el("select", { "aria-label": "Battlefield", onchange: (e) => { st.map = e.target.value; save(); draw(); } },
      el("option", { value: "random", text: "Random battlefield" }),
      ...MAPS.map((m) => el("option", { value: m.id, text: m.name })));
    mapSel.value = st.map;
    const oppSel = el("select", { "aria-label": "Opponent faction", onchange: (e) => { st.opponent = e.target.value; save(); } },
      el("option", { value: "random", text: "Random faction" }),
      ...FACTIONS.map((x) => el("option", { value: x.id, text: x.name })));
    oppSel.value = st.opponent;
    const d = DIFFICULTIES.find((x) => x.id === st.difficulty);
    const map = MAP_BY_ID[st.map];
    body.replaceChildren(
      el("div.panel.scroll", { style: { flex: "1 1 380px", minWidth: "0" } },
        el("h4", { text: "Your faction" }),
        el("div.row", { style: { margin: "8px 0 12px" } },
          el("div", { style: { width: "54px", height: "54px", borderRadius: "10px", display: "grid", placeItems: "center", fontSize: "28px", background: factionBanner(fid) }, text: FACTION_EMBLEM[fid] }),
          el("div.grow", {}, el("h3", { text: f.name }), el("div.sub.small", { text: `${f.ability.name}: ${f.ability.desc}` })),
          el("button.btn.small", { text: "CHANGE", onclick: () => go("factions", { mode: "pick", onPick: () => goBack() }) })),
        el("h4", { text: "Your army" }),
        el("div", { style: { margin: "8px 0" } }, armySummary(fid, list, () => go("builder", { faction: fid })))),
      el("div.panel.scroll", { style: { flex: "1 1 320px", minWidth: "0" } },
        el("h4", { text: "Difficulty" }),
        el("div", { style: { margin: "8px 0 4px" } }, diff),
        el("p.sub.small", { text: d.desc }),
        el("hr.divider"),
        el("h4", { text: "Opponent" }),
        el("div", { style: { margin: "8px 0" } }, oppSel),
        el("h4", { text: "Battlefield" }),
        el("div", { style: { margin: "8px 0" } }, mapSel),
        el("p.sub.small", { text: map ? map.desc : "A battlefield chosen at random." }),
        el("hr.divider"),
        el("p.mute", { text: profile.signedIn ? "Rewards are paid by the server after it verifies your battle." : "Guest progress is saved on this device only. Sign in to save it online and play other people." })));
  };
  draw();
  const start = async () => {
    const fid = armies.faction;
    const list = armies.get(fid);
    const v = validateArmy(fid, list, profile.owned());
    if (!v.ok) { audio.play("error"); toast(v.error, "err"); return; }
    audio.play("warhorn");
    await startSolo({ faction: fid, army: list, difficulty: st.difficulty, map: st.map, opponent: st.opponent });
  };
  const node = el("div.col", { style: { flex: "1", minHeight: "0" } },
    header("SOLO BATTLE"),
    body,
    el("footer.scr-foot", {}, el("button.btn.primary.big", { text: "TO BATTLE!", onclick: start })));
  return { node, onLeave: () => {} , refresh: draw };
});
