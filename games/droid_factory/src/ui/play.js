/* Starting single-player matches, paying rewards and showing the results screen. */
import { el, fmt, timeStr } from "../utilities/dom.js";
import { DIFFICULTIES, TOURNAMENT_TIERS, ITEMS, payout } from "../data/catalog.js";
import { ARENAS } from "../data/arenas.js";
import { computeStats, validateBuild } from "../rules/stats.js";
import { aiFighter, AI_SKILL, PERSONALITIES } from "../ai/ai.js";
import { Profile } from "../economy/profileStore.js";
import { recordPlayerResult } from "../tournament/tournament.js";
import { openModal, closeModal, toast } from "./ui.js";
import { audio } from "../audio/audio.js";

const DIFF_TIER = { easy: 1, normal: 2, hard: 3, expert: 4 };

export function randomArena() {
  return ARENAS[Math.floor(Math.random() * ARENAS.length)].id;
}

function scaled(stats, mult) {
  return { ...stats, health: stats.health * mult, damage: stats.damage * mult };
}

/** The player's fielded droid, or null (with a toast) if it isn't battle-ready. */
export function playerFighter() {
  const p = Profile.get();
  const rec = Profile.activeBuild();
  const v = validateBuild(rec, p.owned);
  if (!v.ok) {
    toast(`Your active droid can't fight yet: ${v.errors[0]}.`, "bad", 3500);
    return null;
  }
  return { name: v.build.name, build: v.build, stats: computeStats(v.build, p.upgrades), upgrades: p.upgrades };
}

/**
 * opts: { kind: "quick"|"tournament", difficulty, arenaId, entrant (tournament), title }
 */
export async function startSolo(app, opts) {
  const me = playerFighter();
  if (!me) { app.go("workshop"); return; }
  const kind = opts.kind;
  let difficulty = opts.difficulty || "normal";
  let foe;
  if (kind === "tournament") {
    const t = Profile.get().tournament;
    const tier = TOURNAMENT_TIERS[t.tier - 1];
    difficulty = tier.difficulty;
    const e = opts.entrant;
    foe = { name: e.name, build: e.build, upgrades: e.upgrades, personality: e.personality };
  } else {
    const f = aiFighter(DIFF_TIER[difficulty] || 2, Math.floor(Math.random() * 1e9));
    const lv = AI_SKILL[difficulty].upgrade;
    const up = {};
    for (const k of Object.keys(f.upgrades)) up[k] = Math.min(f.upgrades[k], lv);
    foe = { ...f, upgrades: up };
  }
  const skill = AI_SKILL[difficulty];
  const foeStats = scaled(computeStats(foe.build, foe.upgrades), skill.statMult);
  let ticket;
  try {
    ticket = await Profile.store.startMatch(kind, { difficulty });
  } catch (e) {
    toast(e.message, "bad", 3500);
    audio.play("error");
    return;
  }
  const arenaId = opts.arenaId || randomArena();
  const seed = Math.floor(Math.random() * 1e9);
  await app.runBattle({
    mode: "solo", arenaId, seed, title: opts.title,
    fighters: [
      { name: me.name, build: me.build, stats: me.stats },
      { name: foe.name, build: foe.build, stats: foeStats, ai: { personality: foe.personality, difficulty } },
    ],
    onEnd: async ({ result, summary }) => {
      let reward = null;
      try {
        reward = await Profile.store.finishMatch(ticket.token, result, summary);
      } catch (e) {
        toast(`Reward not recorded: ${e.message}`, "bad", 4000);
      }
      let bracketDone = null;
      if (kind === "tournament") {
        const t = Profile.get().tournament;
        if (t && t.bracket) {
          const br = recordPlayerResult(t.bracket, result === "win");
          await Profile.store.saveTournament(br);
          bracketDone = br.status !== "active" ? br.status : null;
        }
      }
      showResults(app, {
        result, summary, reward, kind, difficulty, bracketDone,
        full: ticket.reward,
        again: kind === "quick" ? () => startSolo(app, { ...opts, arenaId: opts.arenaId }) : null,
        foeName: foe.name, personality: foe.personality,
      });
    },
  });
}

export function showResults(app, r) {
  const won = r.result === "win";
  audio.setMood("victory");
  audio.play(won ? "victory" : r.result === "draw" ? "countdown" : "defeat");
  const s = r.summary;
  const acc = s.shots ? Math.round((Math.min(s.hits, s.shots) / s.shots) * 100) : 0;
  const amount = r.reward ? r.reward.reward : r.full ? payout(r.full, r.result) : 0;
  const kids = [
    el(`div.result-title.${won ? "win" : r.result === "draw" ? "draw" : "lose"}`, { text: won ? "VICTORY" : r.result === "draw" ? "DRAW" : "DEFEAT" }),
    el("p.sub", { text: won ? `${r.foeName} has been scrapped.` : r.result === "draw" ? "Neither droid gave ground." : `${r.foeName} won this one.${r.personality && PERSONALITIES[r.personality] ? ` (${PERSONALITIES[r.personality].label.toLowerCase()} fighter)` : ""}` }),
    el("div.reward-big", {}, el("i.cr-icon"), `+${fmt(amount)}`),
    el("p.note", { text: won ? "Full reward for the win." : "Losers still earn half the reward. Upgrade and try again!" }),
  ];
  if (r.reward && r.reward.bonus) kids.push(el("div.reward-big", { style: { fontSize: "22px" } }, el("i.cr-icon"), `+${fmt(r.reward.bonus)} CHAMPION BONUS`));
  if (r.reward && r.reward.levelUp) {
    kids.push(el("p", { style: { color: "var(--cyan)", fontFamily: "var(--head)", letterSpacing: "0.1em" }, text: `LEVEL UP! YOU ARE NOW LEVEL ${r.reward.level}` }));
    setTimeout(() => audio.play("levelup"), 900);
  }
  if (r.bracketDone === "won") kids.push(el("p", { style: { color: "var(--amber)", fontFamily: "var(--head)", fontSize: "18px" }, text: "TOURNAMENT CHAMPION!" }));
  if (r.bracketDone === "eliminated") kids.push(el("p.note.warn", { text: "Eliminated from the tournament." }));
  kids.push(el("div.result-stats", {},
    tile("DAMAGE DEALT", fmt(s.damageDealt)), tile("ACCURACY", acc + "%"), tile("MATCH TIME", timeStr(s.durationMs))));
  const acts = el("div.acts", { style: { justifyContent: "center" } });
  if (r.kind === "quick" && r.again) acts.append(el("button.btn", { text: "FIGHT AGAIN", onclick: () => { closeModal("again"); } }));
  if (r.kind === "tournament") acts.append(el("button.btn.primary", { text: "CONTINUE", onclick: () => closeModal("tournament") }));
  else if (r.kind === "mp") acts.append(el("button.btn.primary", { text: "MULTIPLAYER", onclick: () => closeModal("multiplayer") }));
  acts.append(el(`button.btn${r.kind === "quick" ? ".primary" : ""}`, { text: "MAIN MENU", onclick: () => closeModal("menu") }));
  if (amount > 0) setTimeout(() => audio.play("coins"), 400);
  kids.push(acts);
  openModal(kids, { cls: "result", dismissable: false }).then((v) => {
    app.endBattle();
    if (v === "again" && r.again) r.again();
    else if (v === "tournament") app.go("tournament");
    else if (v === "multiplayer") app.go("multiplayer");
    else app.go("menu");
  });
}

function tile(k, v) {
  return el("div.tile", {}, el("span", { text: k }), el("b", { text: v }));
}

/* ---------------------------------------------------------------- quick match screen */
export function createQuick(app) {
  const S = { diff: "normal", arena: "random" };
  const $d = document.getElementById("qm-diff");
  const $a = document.getElementById("qm-arena");
  const $r = document.getElementById("qm-reward");
  const notes = { easy: "Slow to react, misses a lot.", normal: "A fair fight for a new droid.", hard: "Leads its shots and dodges.", expert: "Ruthless, upgraded and precise." };
  function render() {
    $d.replaceChildren(...Object.entries(DIFFICULTIES).map(([k, d]) => el(`button.choice${S.diff === k ? ".on" : ""}`, {
      onclick: () => { S.diff = k; audio.play("click"); render(); },
    }, el("b", { text: d.label }), el("small", { text: `${fmt(d.reward)} CR · ${notes[k]}` }))));
    $a.replaceChildren(
      el(`button.choice${S.arena === "random" ? ".on" : ""}`, { onclick: () => { S.arena = "random"; render(); } }, el("b", { text: "RANDOM" }), el("small", { text: "Surprise me" })),
      ...ARENAS.map((a) => el(`button.choice${S.arena === a.id ? ".on" : ""}`, { onclick: () => { S.arena = a.id; audio.play("click"); render(); } }, el("b", { text: a.name.toUpperCase() }), el("small", { text: a.desc }))));
    const full = DIFFICULTIES[S.diff].reward;
    $r.replaceChildren("Win ", el("b", { text: fmt(full) }), ` CR · lose ${fmt(Math.floor(full / 2))} CR`);
  }
  document.getElementById("qm-start").addEventListener("click", () => {
    audio.play("click");
    startSolo(app, { kind: "quick", difficulty: S.diff, arenaId: S.arena === "random" ? null : S.arena, title: `QUICK MATCH · ${DIFFICULTIES[S.diff].label}` });
  });
  return {
    enter() { app.factory.setMode("wide"); render(); },
    leave() {},
  };
}

export { ITEMS };
