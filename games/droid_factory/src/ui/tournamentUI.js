/* TOURNAMENT: tiers, brackets, the next opponent and the road to champion. */
import { $, el, fmt } from "../utilities/dom.js";
import { TOURNAMENT_TIERS, tournamentRounds, tournamentMatchReward, tournamentChampionBonus, DIFFICULTIES, ITEMS } from "../data/catalog.js";
import { Profile } from "../economy/profileStore.js";
import { createBracket, playerMatch, opponentOf, roundName } from "../tournament/tournament.js";
import { PERSONALITIES } from "../ai/ai.js";
import { droidPreview, PreviewGroup } from "../scenes/previews.js";
import { startSolo, playerFighter } from "./play.js";
import { confirmBox, toast } from "./ui.js";
import { audio } from "../audio/audio.js";

export function createTournament(app) {
  const S = { tier: 1, previews: new PreviewGroup() };
  const left = $("#tour-tiers");
  const main = $("#tour-main");

  function render() {
    S.previews.clear();
    const p = Profile.get();
    const t = p.tournament;
    left.replaceChildren(...TOURNAMENT_TIERS.map((T) => {
      const locked = T.tier > p.highestTier + 1;
      const won = p.highestTier >= T.tier;
      const live = t && t.tier === T.tier && t.status === "active";
      return el(`button.tier${S.tier === T.tier ? ".on" : ""}${locked ? ".locked" : ""}`, {
        onclick: () => { S.tier = T.tier; audio.play("click"); render(); },
      },
      won ? el("span.badge", { text: "WON" }) : live ? el("span.badge", { style: { color: "var(--amber)", background: "rgba(255,181,71,0.15)" }, text: "LIVE" }) : null,
      el("b", { text: `TIER ${T.tier} · ${T.name.toUpperCase()}` }),
      el("small", { text: locked ? `Win Tier ${T.tier - 1} to unlock` : `${T.size} droids · ${fmt(T.reward)} CR per win` }));
    }));
    const T = TOURNAMENT_TIERS[S.tier - 1];
    const kids = [];
    const mine = t && t.tier === S.tier && t.bracket ? t : null;
    if (mine && mine.status === "active") kids.push(...activeView(mine));
    else if (mine) kids.push(...finishedView(mine));
    else kids.push(...infoView(T, p, t));
    main.replaceChildren(...kids);
  }

  function infoView(T, p, t) {
    const locked = T.tier > p.highestTier + 1;
    const rounds = tournamentRounds(T.tier);
    let total = 0;
    for (let r = 0; r < rounds; r++) total += tournamentMatchReward(T.tier, r);
    const out = [
      el("h2", { text: `TIER ${T.tier}: ${T.name.toUpperCase()}` }),
      el("p.sub", { text: `${T.size} competitors, single elimination, ${rounds} rounds. Every win pays more than the last; losing a match pays half and knocks you out.` }),
      el("div.stat-tiles", {},
        tile("FIRST WIN", `${fmt(tournamentMatchReward(T.tier, 0))} CR`),
        tile("FINAL WIN", `${fmt(tournamentMatchReward(T.tier, rounds - 1))} CR`),
        tile("CHAMPION BONUS", `${fmt(tournamentChampionBonus(T.tier))} CR`),
        tile("OPPONENTS", DIFFICULTIES[T.difficulty].label),
        tile("TOTAL IF YOU WIN IT ALL", `${fmt(total + tournamentChampionBonus(T.tier))} CR`),
        tile("UNLOCKS", T.tier < 5 ? `Tier ${T.tier + 1} + new parts` : "Bragging rights")),
    ];
    if (locked) out.push(el("div.lock-note", { text: `Win the Tier ${T.tier - 1} tournament to enter.` }));
    else if (t && t.status === "active") {
      out.push(el("p.note.warn", { text: `You're already in the Tier ${t.tier} tournament. Finish or abandon it first.` }));
      out.push(el("button.btn", { text: `GO TO TIER ${t.tier}`, onclick: () => { S.tier = t.tier; render(); } }));
    } else {
      out.push(el("button.btn.primary.big", { text: "ENTER TOURNAMENT", onclick: () => begin(T.tier) }));
    }
    return out;
  }

  async function begin(tier) {
    const me = playerFighter();
    if (!me) return;
    const br = createBracket(tier, { name: me.name, build: me.build, upgrades: me.upgrades });
    try {
      await Profile.store.startTournament(tier, br);
      audio.play("go");
      render();
    } catch (e) {
      toast(e.message, "bad");
    }
  }

  function bracketView(br) {
    const total = tournamentRounds(br.tier);
    const cols = [];
    for (let r = 0; r < total; r++) {
      const round = br.rounds[r];
      const size = br.entrants.length / Math.pow(2, r + 1);
      const matches = round || Array.from({ length: size }, () => ({ a: null, b: null, winner: null }));
      cols.push(el("div.round", {}, el("h5", { text: roundName(br.tier, r) }), ...matches.map((m) => {
        const row = (id) => {
          if (id === null || id === undefined) return el("div", {}, el("span", { style: { color: "var(--muted)" }, text: "—" }));
          const e = br.entrants[id];
          const cls = m.winner === null ? (e.me ? "me" : "") : m.winner === id ? (e.me ? "me w" : "w") : "l";
          return el("div", {}, el(`span${cls ? "." + cls.split(" ").join(".") : ""}`, { text: e.me ? `★ ${e.name}` : e.name }), el("span", { style: { color: "var(--muted)" }, text: String(e.power) }));
        };
        const next = br.status === "active" && r === br.round && (m.a === 0 || m.b === 0) && m.winner === null;
        return el(`div.match${next ? ".next" : ""}`, {}, row(m.a), row(m.b));
      })));
    }
    return el("div.bracket", {}, ...cols);
  }

  function activeView(t) {
    const br = t.bracket;
    const opp = opponentOf(br);
    const T = TOURNAMENT_TIERS[br.tier - 1];
    const out = [el("h2", { text: `${T.name.toUpperCase()} · ${roundName(br.tier, br.round)}` }), bracketView(br)];
    if (opp) {
      const pv = el("div.pv");
      const pers = PERSONALITIES[opp.personality] || {};
      out.push(el("div.opp-card", {}, pv, el("div", {},
        el("h3", { text: "NEXT OPPONENT" }),
        el("div", { style: { fontFamily: "var(--head)", fontSize: "24px", fontWeight: 800 }, text: opp.name }),
        el("div.pers", { text: `${pers.label || ""} · POWER ${opp.power}` }),
        el("p.sub", { text: pers.desc || "" }),
        el("p.note", { text: `Weapons: ${opp.build.weapons.filter(Boolean).map((w) => ITEMS[w].name).join(" + ")}` }),
        el("p.note", { text: `Win: ${fmt(tournamentMatchReward(br.tier, br.round))} CR · Lose: ${fmt(Math.floor(tournamentMatchReward(br.tier, br.round) / 2))} CR` }),
        el("div.acts", { style: { display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "10px" } },
          el("button.btn.primary.big", { text: "FIGHT", onclick: () => fight(br, opp) }),
          el("button.btn.danger", { text: "ABANDON", onclick: abandon })))));
      S.previews.add(droidPreview(pv, opp.build, { clipEl: main, ring: 0xff4d5e }));
    }
    return out;
  }

  function finishedView(t) {
    const br = t.bracket;
    const champ = br.entrants[br.champion] || br.entrants[0];
    const won = t.status === "won";
    const out = [
      el("h2", { text: won ? "CHAMPION!" : "TOURNAMENT OVER" }),
      el("p.sub", { text: won ? `You won the Tier ${br.tier} ${TOURNAMENT_TIERS[br.tier - 1].name}. ${br.tier < 5 ? `Tier ${br.tier + 1} is now open.` : "You are the galaxy's top droid builder."}` : `${champ.name} took the title. Upgrade your droid and enter again.` }),
    ];
    const pv = el("div.pv", { style: { height: "220px", borderRadius: "10px", background: "radial-gradient(circle at 50% 45%, #3a2e14, #0a0c12 75%)" } });
    out.push(pv);
    S.previews.add(droidPreview(pv, won ? Profile.activeBuild() : champ.build, { clipEl: main, ring: 0xffb547 }));
    out.push(bracketView(br));
    out.push(el("button.btn.primary", { text: "DONE", onclick: async () => { await Profile.store.clearTournament(); render(); } }));
    return out;
  }

  function fight(br, opp) {
    audio.play("click");
    const pm = playerMatch(br);
    if (!pm) return;
    startSolo(app, { kind: "tournament", entrant: opp, title: `TIER ${br.tier} · ${roundName(br.tier, br.round)}` });
  }

  async function abandon() {
    if (!(await confirmBox("Abandon tournament?", "You keep what you've earned so far, but you'll have to start this tier again.", { yes: "ABANDON", danger: true }))) return;
    try {
      await Profile.store.clearTournament();
      render();
    } catch (e) {
      toast(e.message, "bad");
    }
  }

  return {
    enter() {
      const p = Profile.get();
      S.tier = p.tournament ? p.tournament.tier : Math.min(5, p.highestTier + 1);
      app.factory.setMode("wide");
      render();
    },
    leave() { S.previews.clear(); },
    refresh() { if (app.screen === "tournament") render(); },
  };
}

function tile(k, v) {
  return el("div.tile", {}, el("span", { text: k }), el("b", { text: v }));
}
