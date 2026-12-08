/*
 * Online: sign in / create account, public matchmaking, private rooms (six-character
 * codes) with ready flags, host start and leave, and rejoining an unfinished match.
 * Every step is checked by the server; nothing here can change a match by itself.
 */
import { el } from "../utilities/dom.js";
import { audio } from "../audio/audio.js";
import { MAPS, MAP_BY_ID } from "../data/maps.js";
import { FACTION_BY_ID } from "../data/factions.js";
import { validateArmy } from "../rules/army.js";
import { profile } from "../progression/profileStore.js";
import { armies } from "../progression/armies.js";
import {
  currentUser, signIn, signUp, signInGuest, signOut, sendRecovery, isGuestAccount, getSupabase, NetError,
} from "../supabase/client.js";
import { SERVER, DB, MatchLink, friendlyNetError } from "../multiplayer/net.js";
import { startOnline } from "../combat/launch.js";
import {
  registerScreen, go, goBack, header, toast, busy, confirmBox, avatarEl, levelBadge, FACTION_EMBLEM, factionBanner, openModal, closeModal,
} from "./ui.js";
import { armySummary } from "./factions.js";

// ------------------------------------------------------------------ account panel
function authPanel(onDone) {
  let mode = "signin";
  const box = el("div.col");
  const draw = () => {
    const email = el("input", { type: "email", placeholder: "Email", autocomplete: "email", "aria-label": "Email" });
    const pass = el("input", { type: "password", placeholder: "Password (6+ characters)", autocomplete: mode === "signup" ? "new-password" : "current-password", "aria-label": "Password" });
    const name = el("input", { placeholder: "Username (3-16 letters, numbers, _)", maxlength: "16", "aria-label": "Username" });
    const err = el("p", { style: { color: "var(--red)", minHeight: "1.2em", margin: "0" } });
    const go1 = el("button.btn.primary", { type: "submit", text: mode === "signup" ? "CREATE ACCOUNT" : "SIGN IN" });
    const submit = async (e) => {
      e.preventDefault();
      err.textContent = "";
      await busy(go1, async () => {
        try {
          if (mode === "signup") {
            const n = name.value.trim();
            if (!/^[A-Za-z0-9_]{3,16}$/.test(n)) throw new NetError("auth", "Usernames use 3 to 16 letters, numbers or underscores.");
            const r = await signUp(email.value.trim(), pass.value, n);
            if (r.needsConfirm) {
              toast("Check your email for the confirmation link, then sign in.", "good", 6000);
              mode = "signin";
              draw();
              return;
            }
            await profile.useCloud();
            try { await profile.setName(n); } catch (x) { toast(friendlyNetError(x), "err", 5000); }
          } else {
            await signIn(email.value.trim(), pass.value);
            await profile.useCloud();
          }
          audio.play("fanfare");
          toast(`Welcome, ${profile.view().name}!`, "good");
          onDone();
        } catch (x) {
          err.textContent = friendlyNetError(x);
          throw x;
        }
      });
    };
    box.replaceChildren(
      el("div.seg", {},
        el(`button${mode === "signin" ? ".on" : ""}`, { text: "Sign in", onclick: () => { mode = "signin"; draw(); } }),
        el(`button${mode === "signup" ? ".on" : ""}`, { text: "Create account", onclick: () => { mode = "signup"; draw(); } })),
      el("form.form", { onsubmit: submit }, email, pass, mode === "signup" ? name : null, err, go1),
      mode === "signin" ? el("button.btn.ghost.small", {
        text: "Forgot password?",
        onclick: async () => {
          if (!email.value.trim()) { err.textContent = "Type your email above first."; return; }
          try { await sendRecovery(email.value.trim()); toast("Password reset email sent.", "good", 5000); } catch (x) { err.textContent = friendlyNetError(x); }
        },
      }) : null,
      el("hr.divider"),
      el("p.sub.small", { text: "No email? Play online as a guest: you get a real online account on this device that you can keep playing with." }),
      el("button.btn", {
        text: "PLAY ONLINE AS GUEST",
        onclick: (e) => busy(e.target, async () => {
          await signInGuest();
          await profile.useCloud();
          toast("Signed in as an online guest. Choose a username to play.", "good", 4500);
          onDone();
        }),
      }));
  };
  draw();
  return box;
}

function usernamePanel(onDone) {
  const input = el("input", { maxlength: "16", placeholder: "Username", "aria-label": "Username" });
  const err = el("p", { style: { color: "var(--red)", minHeight: "1.2em", margin: "0" } });
  const btn = el("button.btn.primary", { type: "submit", text: "SAVE USERNAME" });
  return el("form.form", {
    onsubmit: async (e) => {
      e.preventDefault();
      err.textContent = "";
      await busy(btn, async () => {
        try {
          await profile.setName(input.value.trim());
          onDone();
        } catch (x) {
          err.textContent = friendlyNetError(x);
          throw x;
        }
      });
    },
  }, el("h3", { text: "Choose your username" }), el("p.sub", { text: "Other players see it in matches and on the leaderboards. It must be unique." }), input, err, btn);
}

function accountBox(redraw) {
  const u = currentUser();
  const v = profile.view();
  return el("div.col", {},
    el("div.row", {}, avatarEl(v.avatar, "sm"), el("b", { text: v.name }), levelBadge(v.level)),
    el("p.sub.small", { text: isGuestAccount() ? "Online guest account (this device)." : `Signed in as ${u.email || "player"}.` }),
    el("button.btn.small", {
      text: "SIGN OUT",
      onclick: async () => {
        if (!(await confirmBox("Sign out?", isGuestAccount() ? "Guest accounts can't be recovered after signing out." : "You can sign back in at any time.", { yes: "SIGN OUT", danger: isGuestAccount() }))) return;
        await signOut();
        profile.useGuest();
        redraw();
      },
    }));
}

// ------------------------------------------------------------------ main online screen
registerScreen("online", ({ accountOnly = false } = {}) => {
  const body = el("div.scr-body");
  let rejoin = null;
  const draw = async () => {
    const user = currentUser();
    if (!user) {
      body.replaceChildren(
        el("div.panel.scroll", { style: { flex: "1 1 340px", maxWidth: "520px", margin: "0 auto" } },
          el("h3", { text: "Sign in to play online" }),
          el("p.sub", { text: "Online battles, unlocks saved to your account, match history and leaderboards need an account. Single player works without one." }),
          el("hr.divider"),
          authPanel(() => (accountOnly ? goBack() : draw()))));
      return;
    }
    if (profile.mode !== "cloud") {
      body.replaceChildren(el("p.empty-note.dot-anim", { text: "Loading your profile" }));
      try { await profile.useCloud(); } catch (e) { body.replaceChildren(el("p.empty-note", { text: friendlyNetError(e) })); return; }
    }
    const v = profile.view();
    if (!v.username) {
      body.replaceChildren(el("div.panel", { style: { maxWidth: "520px", margin: "0 auto", flex: "1" } }, usernamePanel(draw)));
      return;
    }
    if (accountOnly) {
      body.replaceChildren(el("div.panel", { style: { maxWidth: "520px", margin: "0 auto", flex: "1" } }, el("h3", { text: "Account" }), accountBox(draw),
        el("hr.divider"), el("button.btn.primary", { text: "PLAY ONLINE", onclick: () => go("online", {}, { replace: true }) })));
      return;
    }
    const fid = armies.faction;
    const list = armies.get(fid);
    const valid = validateArmy(fid, list, profile.owned()).ok;
    const code = el("input", { maxlength: "6", placeholder: "ROOM CODE", "aria-label": "Room code", style: { textTransform: "uppercase", letterSpacing: "0.2em", width: "9em" } });
    const rejoinBox = el("div");
    body.replaceChildren(
      el("div.panel.scroll", { style: { flex: "1 1 340px", minWidth: "0" } },
        rejoinBox,
        el("h4", { text: "Your army" }),
        el("div.row", { style: { margin: "8px 0" } },
          el("div", { style: { width: "46px", height: "46px", borderRadius: "10px", display: "grid", placeItems: "center", fontSize: "24px", background: factionBanner(fid) }, text: FACTION_EMBLEM[fid] }),
          el("div.grow", {}, el("b", { text: FACTION_BY_ID[fid].name })),
          el("button.btn.small", { text: "CHANGE", onclick: () => go("factions", { mode: "pick", onPick: () => goBack() }) })),
        armySummary(fid, list, () => go("builder", { faction: fid })),
        el("hr.divider"),
        el("h4", { text: "Account" }),
        accountBox(draw)),
      el("div.panel.scroll", { style: { flex: "1 1 340px", minWidth: "0" } },
        el("h3", { text: "Quick match" }),
        el("p.sub", { text: "Battle another player of any level on a random battlefield. Win: 100 gold. Loss: 50 gold." }),
        el("button.btn.primary.big", { text: "FIND OPPONENT", disabled: !valid || undefined, onclick: () => go("queue") }),
        el("hr.divider"),
        el("h3", { text: "Private room" }),
        el("p.sub", { text: "Create a room and share its code with a friend, or join theirs." }),
        el("div.row", {},
          el("button.btn", {
            text: "CREATE ROOM",
            onclick: (e) => busy(e.target, async () => {
              const r = await SERVER.privateCreate();
              go("lobby", { matchId: r.match_id });
            }),
          })),
        el("form.row", {
          style: { marginTop: "10px" },
          onsubmit: (e) => {
            e.preventDefault();
            const b = e.target.querySelector("button");
            busy(b, async () => {
              const r = await SERVER.privateJoin(code.value.trim().toUpperCase());
              go("lobby", { matchId: r.match_id });
            });
          },
        }, code, el("button.btn", { type: "submit", text: "JOIN" })),
        el("p.mute", { style: { marginTop: "12px" }, text: "Online battles are refereed by the server: it validates every move and rolls the dice. Rewards are fictional gold for unlocking units." })));
    // an unfinished match from before a reload or disconnect
    try {
      rejoin = await DB.activeMatch();
    } catch (e) {
      rejoin = null;
    }
    if (rejoin) {
      rejoinBox.replaceChildren(el("div.ability-box", {},
        el("div.t", { text: rejoin.status === "lobby" ? "You're in a private room" : "You have a battle in progress" }),
        el("div.row", { style: { marginTop: "6px" } },
          el("button.btn.primary.small", { text: rejoin.status === "lobby" ? "RETURN TO ROOM" : "REJOIN BATTLE", onclick: () => (rejoin.status === "lobby" ? go("lobby", { matchId: rejoin.id }) : startOnline(rejoin.id)) }),
          el("button.btn.small.danger", {
            text: rejoin.status === "lobby" ? "LEAVE ROOM" : "RESIGN",
            onclick: async (e) => {
              if (rejoin.status !== "lobby" && !(await confirmBox("Resign that battle?", "Your opponent wins it.", { yes: "RESIGN", danger: true }))) return;
              await busy(e.target, () => SERVER.lobbyLeave(rejoin.id));
              draw();
            },
          }))), el("hr.divider"));
    }
  };
  draw();
  const node = el("div.col", { style: { flex: "1", minHeight: "0" } }, header(accountOnly ? "ACCOUNT" : "PLAY ONLINE"), body);
  return { node };
});

// ------------------------------------------------------------------ matchmaking
registerScreen("queue", () => {
  const fid = armies.faction;
  const list = armies.get(fid);
  const t0 = Date.now();
  const clock = el("span", { text: "0:00" });
  const status = el("p.sub.dot-anim", { text: "Searching for an opponent" });
  let timer = null, poll = null, done = false;
  const stop = () => {
    done = true;
    clearInterval(timer);
    clearInterval(poll);
  };
  const found = async (matchId) => {
    if (done) return;
    stop();
    audio.play("fanfare");
    status.textContent = "Opponent found! Preparing the battlefield";
    await startOnline(matchId);
  };
  const cancel = async () => {
    stop();
    try { await SERVER.queueCancel(); } catch (e) { /* leaving anyway */ }
    goBack();
  };
  (async () => {
    try {
      const r = await SERVER.queueJoin(fid, list);
      if (r && r.match_id) { found(r.match_id); return; }
      poll = setInterval(async () => {
        try {
          const q = await SERVER.queueStatus();
          if (q && q.match_id) found(q.match_id);
          else if (q && !q.queued && !done) { status.textContent = "Searching again"; await SERVER.queueJoin(fid, list); }
        } catch (e) {
          status.textContent = friendlyNetError(e);
        }
      }, 2500);
    } catch (e) {
      stop();
      audio.play("error");
      toast(friendlyNetError(e), "err", 5000);
      goBack();
    }
  })();
  timer = setInterval(() => {
    const s = Math.floor((Date.now() - t0) / 1000);
    clock.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }, 500);
  const node = el("div.col", { style: { flex: "1", minHeight: "0", justifyContent: "center", alignItems: "center" } },
    el("div.panel.searching", { style: { maxWidth: "460px", width: "100%" } },
      el("div.swords", { text: "⚔️" }),
      el("h2", { text: "FINDING AN OPPONENT" }),
      status,
      el("p", {}, "Time searching: ", clock),
      el("p.mute", { text: `${FACTION_BY_ID[fid].name} · ${list.length} units` }),
      el("button.btn.danger", { text: "CANCEL", onclick: cancel })));
  return { node, onLeave: () => { if (!done) { stop(); SERVER.queueCancel().catch(() => {}); } } };
});

// ------------------------------------------------------------------ private lobby
registerScreen("lobby", ({ matchId }) => {
  const link = new MatchLink(matchId);
  let started = false, view = null;
  const body = el("div.col", { style: { flex: "1", minHeight: "0" } }, el("p.empty-note.dot-anim", { text: "Opening the room" }));
  const conn = el("span.conn", {}, el("i"), "connecting");
  const syncArmy = async () => {
    const fid = armies.faction;
    await SERVER.lobbySet(matchId, { faction: fid, army: armies.get(fid) });
    link.refresh();
  };
  const leave = async () => {
    started = true;
    try { await SERVER.lobbyLeave(matchId); } catch (e) { /* gone anyway */ }
    link.close();
    goBack();
  };
  const slot = (p, side) => {
    if (!p) return el("div.slot.waiting", {}, el("div.center", {}, el("div.swords", { style: { fontSize: "30px" }, text: "⏳" }), el("p.dot-anim", { text: "Waiting for a challenger" }), el("p.mute.small", { text: "Share the room code" })));
    const f = FACTION_BY_ID[p.faction];
    return el(`div.slot${p.lobbyReady ? ".ready" : ""}`, {},
      el("div.row", {}, avatarEl(p.avatar, "sm"), el("b", { text: p.name }), levelBadge(p.level || 1), el("span.chip", { text: side === 0 ? "HOST" : "GUEST" })),
      el("p", { style: { marginTop: "8px" } }, f ? `${FACTION_EMBLEM[p.faction]} ${f.name}` : "Choosing a faction…"),
      el("p.mute", { text: `${p.armySize || 0} units` }),
      el("p", { style: { color: p.lobbyReady ? "var(--green)" : "var(--ink-mute)", fontWeight: "700" }, text: p.lobbyReady ? "✔ READY" : "Not ready" }));
  };
  const draw = (v) => {
    view = v;
    if (v.match.status === "cancelled") {
      if (!started) { started = true; toast("The room was closed.", "err"); link.close(); goBack(); }
      return;
    }
    if (v.match.status === "deploy" || v.match.status === "battle") {
      if (!started) { started = true; startOnline(matchId, link); }
      return;
    }
    const me = v.players.find((p) => p.side === v.side);
    const opp = v.players.find((p) => p.side !== v.side);
    const host = v.side === 0;
    const all = [v.players.find((p) => p.side === 0), v.players.find((p) => p.side === 1)];
    const mapSel = el("select", { disabled: !host || undefined, "aria-label": "Battlefield", onchange: (e) => SERVER.lobbySet(matchId, { map: e.target.value }).then(() => link.refresh()).catch((x) => toast(friendlyNetError(x), "err")) },
      ...MAPS.map((m) => el("option", { value: m.id, text: m.name })));
    mapSel.value = v.match.map;
    const fid = armies.faction;
    const list = armies.get(fid);
    const mismatch = me && (me.faction !== fid || JSON.stringify(me.army || []) !== JSON.stringify(list));
    const readyBtn = el(`button.btn${me && me.lobbyReady ? "" : ".primary"}.big`, {
      text: me && me.lobbyReady ? "NOT READY" : "READY",
      onclick: (e) => busy(e.target, async () => {
        if (mismatch) await SERVER.lobbySet(matchId, { faction: fid, army: list });
        await SERVER.lobbySet(matchId, { ready: !(me && me.lobbyReady) });
        audio.play(me && me.lobbyReady ? "deselect" : "bell");
        link.refresh();
      }),
    });
    const canStart = host && all[0] && all[1] && all[0].lobbyReady && all[1].lobbyReady;
    const copy = el("button.btn.small", {
      text: "COPY",
      onclick: async () => {
        try { await navigator.clipboard.writeText(v.match.code); toast("Room code copied.", "good"); } catch (e) { toast(`Room code: ${v.match.code}`); }
      },
    });
    body.replaceChildren(
      el("div.panel", {},
        el("div.row.between", {},
          el("div", {}, el("div.mute", { text: "ROOM CODE" }), el("div.row", {}, el("span.code-box", { text: v.match.code || "------" }), copy)),
          el("div.col", { style: { alignItems: "flex-end" } }, el("label.mute.small", { text: "Battlefield" }), mapSel,
            el("p.mute.small", { text: host ? "You're the host: you choose the battlefield and start the battle." : "The host chooses the battlefield." })))),
      el("div.lobby-slots", { style: { marginTop: "12px" } }, slot(all[0], 0), slot(all[1], 1)),
      el("div.panel", { style: { marginTop: "12px" } },
        el("div.row.between", {}, el("h4", { text: "Your army" }),
          el("div.row", {},
            el("button.btn.small", { text: "FACTION", onclick: () => go("factions", { mode: "pick", onPick: () => goBack() }) }),
            el("button.btn.small", { text: "EDIT ARMY", onclick: () => go("builder", { faction: fid }) }))),
        el("div", { style: { marginTop: "6px" } }, armySummary(fid, list, null)),
        mismatch ? el("p.mute.small", { text: "Your saved army differs from the one in this room; it's sent when you press READY." }) : null),
      el("footer.scr-foot", {},
        conn,
        el("button.btn.danger", { text: "LEAVE", onclick: leave }),
        readyBtn,
        host ? el("button.btn.primary.big", {
          text: "START BATTLE", disabled: !canStart || undefined,
          onclick: (e) => busy(e.target, async () => { await SERVER.lobbyStart(matchId); link.refresh(); }),
        }) : el("span.mute", { text: opp && opp.lobbyReady && me && me.lobbyReady ? "Waiting for the host to start" : "" })));
    void MAP_BY_ID;
  };
  link.on("view", draw);
  link.on("status", (s) => { conn.className = `conn ${s}`; conn.lastChild.textContent = s === "live" ? "live" : s === "polling" ? "polling" : "offline"; });
  link.on("error", (e) => {
    if (e && (e.code === "not_in_match" || e.code === "not_found")) {
      if (!started) { started = true; toast(friendlyNetError(e), "err"); link.close(); goBack(); }
    }
  });
  link.open().then(() => {
    // send the current army the first time (factions / builder return here and resend)
    if (view && view.match.status === "lobby") {
      const me = view.players.find((p) => p.side === view.side);
      if (me && !me.lobbyReady && (me.faction !== armies.faction || !me.army || !me.army.length)) syncArmy().catch(() => {});
    }
  }).catch((e) => { toast(friendlyNetError(e), "err"); goBack(); });
  const node = el("div.col", { style: { flex: "1", minHeight: "0" } }, header("PRIVATE ROOM", { onBack: leave }), body);
  return {
    node,
    onLeave: () => { if (!started) link.close(); },
  };
});

export { getSupabase, openModal, closeModal };
