/* Profile (name, avatar, level, statistics), match history and leaderboards. */
import { el, fmt } from "../utilities/dom.js";
import { audio } from "../audio/audio.js";
import { bus } from "../core/events.js";
import { AVATARS, levelProgress } from "../data/progression.js";
import { FACTION_BY_ID, FACTIONS } from "../data/factions.js";
import { UNIT_BY_ID } from "../data/units.js";
import { MAP_BY_ID } from "../data/maps.js";
import { profile } from "../progression/profileStore.js";
import { currentUser } from "../supabase/client.js";
import { DB, friendlyNetError } from "../multiplayer/net.js";
import {
  registerScreen, go, header, toast, avatarEl, goldBadge, levelBadge, xpBar, openModal, closeModal, busy,
  resultClass, resultText, timeAgo, END_REASON, FACTION_EMBLEM, unitIconEl, AVATAR_ICON,
} from "./ui.js";

function stat(v, k) {
  return el("div.stat", {}, el("b", { text: String(v) }), el("span", { text: k }));
}

function editName() {
  const v = profile.view();
  const input = el("input", { value: v.username || (v.mode === "guest" ? profile.local.name : "") || "", maxlength: "16", spellcheck: "false", placeholder: "3-16 letters, numbers, _" });
  const err = el("p", { style: { color: "var(--red)", minHeight: "1.2em" } });
  const ok = el("button.btn.primary", { text: "SAVE" });
  const submit = async () => {
    err.textContent = "";
    ok.disabled = true;
    try {
      await profile.setName(input.value);
      audio.play("coins");
      toast("Name saved.", "good");
      closeModal(true);
    } catch (e) {
      audio.play("error");
      err.textContent = friendlyNetError(e);
    } finally {
      ok.disabled = false;
    }
  };
  ok.onclick = submit;
  openModal([
    el("h2", { text: v.mode === "cloud" ? "Choose your username" : "Choose your name" }),
    el("p.sub", { text: v.mode === "cloud" ? "Your username is unique and shown to other players and on the leaderboards." : "Guest names are only shown on this device." }),
    el("form.form", { onsubmit: (e) => { e.preventDefault(); submit(); } }, input),
    err,
    el("div.acts", {}, el("button.btn", { text: "CANCEL", onclick: () => closeModal() }), ok),
  ]);
}

function pickAvatar() {
  const v = profile.view();
  openModal([
    el("h2", { text: "Choose your avatar" }),
    el("div.avatar-pick", {}, ...AVATARS.map((a) => el(`button${a === v.avatar ? ".on" : ""}`, {
      title: a, "aria-label": a,
      onclick: async () => {
        try {
          await profile.setAvatar(a);
          audio.play("select");
          closeModal(true);
        } catch (e) {
          toast(friendlyNetError(e), "err");
        }
      },
    }, avatarEl(a)))),
    el("div.acts", {}, el("button.btn", { text: "CLOSE", onclick: () => closeModal() })),
  ]);
}

registerScreen("profile", () => {
  const body = el("div.scr-body");
  const draw = (v = profile.view()) => {
    const p = levelProgress(v.xp);
    const s = v.stats;
    const rate = s.matches ? Math.round((100 * s.wins) / s.matches) : 0;
    const factions = Object.entries(v.factions || {}).sort((a, b) => b[1].xp - a[1].xp);
    body.replaceChildren(
      el("div.panel.scroll", { style: { flex: "1 1 340px", minWidth: "0" } },
        el("div.row", {},
          el("button", { style: { background: "none", border: "0", padding: "0", cursor: "pointer" }, title: "Change avatar", onclick: pickAvatar }, avatarEl(v.avatar, "lg")),
          el("div.grow", {},
            el("h2", { text: v.name }),
            el("div.row", { style: { marginTop: "4px" } }, levelBadge(v.level), goldBadge(v.gold)),
            el("div.mute", { text: `${p.into} / ${p.need} XP to level ${p.level + 1}` }),
            xpBar(v.xp))),
        el("div.row", { style: { marginTop: "12px" } },
          el("button.btn.small", { text: "CHANGE NAME", onclick: editName }),
          el("button.btn.small", { text: "CHANGE AVATAR", onclick: pickAvatar })),
        el("hr.divider"),
        el("h4", { text: "Account" }),
        v.mode === "cloud"
          ? el("p.sub", { text: v.anonymous ? "Online guest account: your progress is saved online on this device. Add an email in the Online screen to keep it for good." : `Signed in as ${(currentUser() && currentUser().email) || "player"}. Your progress is saved online.` })
          : el("p.sub", { text: "Guest: progress is saved in this browser only, and only single-player battles are available. Sign in to play online and appear on the leaderboards." }),
        el("button.btn", { text: v.mode === "cloud" ? "MANAGE ACCOUNT" : "SIGN IN / CREATE ACCOUNT", onclick: () => go("online", { accountOnly: true }) }),
        el("p.mute", { style: { marginTop: "10px" }, text: "Gold is fictional in-game currency for unlocking units. It has no real-world value and can't be bought, withdrawn or exchanged." })),
      el("div.panel.scroll", { style: { flex: "1.2 1 380px", minWidth: "0" } },
        el("h4", { text: "Online battles" }),
        el("div.stats", { style: { margin: "8px 0 12px" } },
          stat(s.matches, "Matches"), stat(s.wins, "Wins"), stat(s.losses, "Losses"), stat(s.draws, "Draws"), stat(`${rate}%`, "Win rate")),
        el("h4", { text: "Single player" }),
        el("div.stats", { style: { margin: "8px 0 12px" } },
          stat(s.soloMatches, "Battles"), stat(s.soloWins, "Wins"), stat(s.soloLosses, "Losses"), stat(fmt(s.kills), "Units defeated"), stat(fmt(s.goldEarned), "Gold earned")),
        el("h4", { text: "Faction levels" }),
        factions.length
          ? el("table.tbl", {}, el("tr", {}, el("th", { text: "Faction" }), el("th", { text: "Level" }), el("th", { text: "W / L / D" }), el("th", { text: "XP" })),
            ...factions.map(([id, fl]) => el("tr", {},
              el("td", { text: `${FACTION_EMBLEM[id] || ""} ${(FACTION_BY_ID[id] || {}).name || id}` }),
              el("td", { text: String(fl.level) }), el("td", { text: `${fl.wins} / ${fl.losses} / ${fl.draws}` }), el("td", { text: fmt(fl.xp) }))))
          : el("p.mute", { text: "Play a battle to start levelling a faction." }),
        el("h4", { style: { marginTop: "12px" }, text: "Most used units" }),
        v.topUnits && v.topUnits.length
          ? el("div.row", { style: { marginTop: "6px" } }, ...v.topUnits.map((t) => el("span.chip", {}, unitIconEl(t.unit, "span"), ` ${(UNIT_BY_ID[t.unit] || {}).name || t.unit} ×${t.uses}`)))
          : el("p.mute", { text: "No battles yet." })));
  };
  draw();
  const off = bus.on("profile", draw);
  if (profile.signedIn) profile.refresh().catch(() => {});
  const node = el("div.col", { style: { flex: "1", minHeight: "0" } }, header("PROFILE"), body);
  return { node, onLeave: off };
});

// ------------------------------------------------------------------ history
registerScreen("history", () => {
  const box = el("div.panel.scroll", { style: { flex: "1", minHeight: "0" } }, el("p.empty-note.dot-anim", { text: "Loading" }));
  profile.history().then((rows) => {
    if (!rows || !rows.length) {
      box.replaceChildren(el("p.empty-note", { text: "No battles yet. Your finished battles will appear here." }));
      return;
    }
    box.replaceChildren(el("table.tbl", {},
      el("tr", {}, el("th", { text: "When" }), el("th", { text: "Battle" }), el("th", { text: "Result" }), el("th", { text: "Factions" }), el("th", { text: "Map" }), el("th", { text: "Turns" }), el("th", { text: "Reward" })),
      ...rows.map((h) => el("tr", {},
        el("td.mute", { text: timeAgo(h.at) }),
        el("td", { text: h.kind === "online" ? `Online${h.opponent ? " vs " + h.opponent : ""}${h.type === "private" ? " (private)" : ""}` : `Solo · ${h.difficulty || ""}` }),
        el("td", {}, el(`span.${resultClass(h.result)}`, { text: resultText(h.result) }), h.reason ? el("div.mute.small", { text: END_REASON[h.reason] || h.reason }) : null),
        el("td", { text: `${FACTION_EMBLEM[h.faction] || ""} vs ${FACTION_EMBLEM[h.opponent_faction] || "?"}` }),
        el("td.mute", { text: (MAP_BY_ID[h.map] || {}).short || "" }),
        el("td", { text: String(h.turns ?? "") }),
        el("td", {}, el("span.gold-text", { text: `+${h.gold || 0} gold` }), el("div.mute.small", { text: `+${h.xp || 0} XP${h.note ? " · " + h.note : ""}` }))))));
  }).catch((e) => {
    box.replaceChildren(el("p.empty-note", { text: friendlyNetError(e) }));
  });
  const node = el("div.col", { style: { flex: "1", minHeight: "0" } },
    header("MATCH HISTORY", { extra: [el("span.chip", { text: profile.signedIn ? "Online account" : "This device" })] }), box);
  return { node };
});

// ------------------------------------------------------------------ leaderboards
const BOARDS = [
  ["level", "Highest level", "XP"], ["wins", "Most wins", "Wins"], ["win_rate", "Best win rate", "Win %"],
  ["matches", "Most matches", "Matches"], ["faction", "Factions", "Win %"],
];
const PERIODS = [["all", "All time"], ["month", "Monthly"], ["week", "Weekly"]];

registerScreen("leaderboards", () => {
  const st = { board: "level", period: "all" };
  const box = el("div.panel.scroll", { style: { flex: "1", minHeight: "0" } });
  const tabs = el("div.filters");
  const me = profile.view().username;
  const load = async () => {
    tabs.replaceChildren(
      el("div.seg", {}, ...BOARDS.map(([id, t]) => el(`button${st.board === id ? ".on" : ""}`, { text: t, onclick: () => { audio.play("page"); st.board = id; load(); } }))),
      el("div.seg", {}, ...PERIODS.map(([id, t]) => el(`button${st.period === id ? ".on" : ""}`, { text: t, onclick: () => { audio.play("page"); st.period = id; load(); } }))));
    if (!currentUser()) {
      box.replaceChildren(el("div.empty-note", {},
        el("p", { text: "Leaderboards list online players, so they need an account." }),
        el("button.btn.primary", { text: "SIGN IN", onclick: () => go("online", { accountOnly: true }) })));
      return;
    }
    box.replaceChildren(el("p.empty-note.dot-anim", { text: "Loading" }));
    try {
      const rows = (await DB.leaderboard(st.board, st.period)) || [];
      const unit = BOARDS.find((b) => b[0] === st.board)[2];
      if (!rows.length) {
        box.replaceChildren(el("p.empty-note", { text: st.board === "win_rate" ? "Nobody has 5 or more online matches in this period yet." : "No online battles in this period yet. Be the first!" }));
        return;
      }
      if (st.board === "faction") {
        box.replaceChildren(el("table.tbl", {},
          el("tr", {}, el("th", { text: "#" }), el("th", { text: "Faction" }), el("th", { text: "Win %" }), el("th", { text: "Wins" }), el("th", { text: "Matches" }), el("th", { text: "Top commander" })),
          ...rows.map((r, i) => el("tr", {},
            el("td.rank", { text: String(i + 1) }),
            el("td", { text: `${FACTION_EMBLEM[r.faction] || ""} ${(FACTION_BY_ID[r.faction] || {}).name || r.faction}` }),
            el("td", { text: `${r.value}%` }), el("td", { text: String(r.wins) }), el("td", { text: String(r.matches) }),
            el("td.mute", { text: r.name || "—" })))));
        return;
      }
      box.replaceChildren(el("table.tbl", {},
        el("tr", {}, el("th", { text: "#" }), el("th", { text: "Commander" }), el("th", { text: "Level" }), el("th", { text: unit }), el("th", { text: "Wins" }), el("th", { text: "Matches" })),
        ...rows.map((r, i) => el(`tr${me && r.name === me ? ".me" : ""}`, {},
          el("td.rank", { text: i < 3 ? ["🥇", "🥈", "🥉"][i] : String(i + 1) }),
          el("td", {}, el("span", { text: `${AVATAR_ICON[r.avatar] || "👑"} ` }), r.name || "Commander"),
          el("td", { text: String(r.level ?? "") }),
          el("td", { text: st.board === "win_rate" ? `${r.value}%` : fmt(r.value) }),
          el("td", { text: String(r.wins) }), el("td", { text: String(r.matches) })))));
    } catch (e) {
      box.replaceChildren(el("p.empty-note", { text: friendlyNetError(e) }));
    }
  };
  load();
  const node = el("div.col", { style: { flex: "1", minHeight: "0" } }, header("LEADERBOARDS"), tabs, box,
    el("p.mute.center", { style: { marginTop: "8px" }, text: "Rankings come only from server-verified online battles." }));
  return { node };
});
