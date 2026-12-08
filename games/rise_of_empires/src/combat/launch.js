/* Starting and leaving battles (solo and online). */
import { FACTION_IDS, FACTION_BY_ID } from "../data/factions.js";
import { MAP_IDS } from "../data/maps.js";
import { chooseArmy } from "../ai/ai.js";
import { mulberry32, randomSeed } from "../rules/rng.js";
import { profile } from "../progression/profileStore.js";
import { app } from "../app.js";
import { hideScreens, go, resetStack, toast } from "../ui/ui.js";
import { MatchLink, SERVER, friendlyNetError } from "../multiplayer/net.js";
import { Battle } from "./battle.js";
import { audio } from "../audio/audio.js";

const DIFF_NAME = { easy: "Recruit", normal: "Captain", hard: "General", expert: "Warlord" };

function backToMenu() {
  resetStack();
  app.showBackdrop();
  go("menu", {}, { replace: true });
}

/** setup: { faction, army, difficulty, map ("random" or id), opponent ("random" or id) } */
export async function startSolo(setup) {
  const pick = mulberry32(randomSeed());
  const map = setup.map === "random" || !setup.map ? MAP_IDS[Math.floor(pick() * MAP_IDS.length)] : setup.map;
  let opp = setup.opponent;
  if (!opp || opp === "random") {
    const others = FACTION_IDS.filter((f) => f !== setup.faction);
    opp = others[Math.floor(pick() * others.length)];
  }
  const oppArmy = chooseArmy(opp, setup.difficulty, pick, null);
  const v = profile.view();
  const ctx = await profile.soloBegin({
    difficulty: setup.difficulty, map, faction: setup.faction, army: setup.army, opponentFaction: opp, opponentArmy: oppArmy,
  });
  if (ctx.why) toast(`Playing without rewards: ${ctx.why}`, "err", 4500);
  hideScreens();
  const battle = new Battle({
    mode: "solo", mySide: 0, mapId: map, difficulty: setup.difficulty, seed: ctx.seed, soloCtx: ctx,
    players: [
      { faction: setup.faction, army: setup.army.slice(), name: v.name, avatar: v.avatar, level: v.level },
      { faction: opp, army: oppArmy, name: `${DIFF_NAME[setup.difficulty] || "Computer"} of ${FACTION_BY_ID[opp].short}`, avatar: "helm", level: null },
    ],
    onExit: backToMenu,
    again: () => startSolo(setup),
  });
  await battle.begin();
}

/** Joins an online match (from matchmaking, a private lobby or a reconnect). */
export async function startOnline(matchId, link = null) {
  const l = link || new MatchLink(matchId);
  let view = l.lastView;
  try {
    if (!link) await l.open();
    view = l.lastView || (await SERVER.state(matchId));
  } catch (e) {
    toast(friendlyNetError(e), "err");
    l.close();
    return false;
  }
  if (!view) { toast("Couldn't load the match.", "err"); l.close(); return false; }
  hideScreens();
  audio.play("warhorn");
  const players = [0, 1].map((s) => {
    const p = view.players.find((x) => x.side === s) || {};
    return { faction: p.faction || "valor", army: p.army || [], armySize: p.armySize || 0, name: p.name || "Commander", avatar: p.avatar, level: p.level };
  });
  const battle = new Battle({
    mode: "online", mySide: view.side, mapId: view.match.map, matchId, link: l, view, players,
    onExit: () => { profile.refresh().catch(() => {}); backToMenu(); },
  });
  await battle.begin();
  return true;
}
