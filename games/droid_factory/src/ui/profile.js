/* PLAYER PROFILE: account (sign up / in / out / recovery), name, level and statistics. */
import { $, el, fmt, timeStr } from "../utilities/dom.js";
import { ITEMS, levelFor, xpForLevel } from "../data/catalog.js";
import { ARENA_BY_ID } from "../data/arenas.js";
import { Profile } from "../economy/profileStore.js";
import { signIn, signUp, signOut, sendRecovery, signInGuest, updatePassword, currentUser } from "../supabase/client.js";
import { toast, confirmBox } from "./ui.js";
import { audio } from "../audio/audio.js";

export function createProfile(app) {
  const panel = $("#profile-panel");
  const S = { form: "signin", busy: false, msg: "", msgKind: "" };

  function tile(k, v) {
    return el("div.tile", {}, el("span", { text: k }), el("b", { text: v }));
  }

  function accountBox(p) {
    const kids = [el("h3", { text: "ACCOUNT" })];
    if (p.mode === "cloud") {
      kids.push(el("p.sub", { text: p.guestAccount ? "Signed in as an online guest. Your progress is stored online for this browser." : `Signed in as ${p.email}. Your credits, parts and droids are saved online and follow you to any device.` }));
      if (app.recoveryMode) {
        const pw = el("input", { type: "password", autocomplete: "new-password", minlength: "6" });
        kids.push(el("form.form", { onsubmit: async (e) => {
          e.preventDefault();
          try { await updatePassword(pw.value); app.recoveryMode = false; toast("Password updated.", "good"); render(); } catch (err) { toast(err.message, "bad"); }
        } }, el("label", {}, "New password", pw), el("button.btn.primary", { text: "SET NEW PASSWORD" })));
      }
      kids.push(el("button.btn", { text: "SIGN OUT", onclick: async () => {
        if (!(await confirmBox("Sign out?", "You'll switch back to the guest profile saved on this device."))) return;
        await signOut();
        await app.useLocalProfile();
        render();
      } }));
      return kids;
    }
    kids.push(el("p.sub", { text: "You're playing as a guest: progress is saved on this device only. Create a free account to save online and play multiplayer. (Guest progress and account progress are kept separately.)" }));
    const email = el("input", { type: "email", autocomplete: "email", required: true, placeholder: "you@example.com" });
    const pass = el("input", { type: "password", autocomplete: S.form === "signup" ? "new-password" : "current-password", minlength: "6", required: S.form !== "recover" });
    const name = el("input", { maxlength: "18", placeholder: "Pilot name" });
    const submit = async (e) => {
      e.preventDefault();
      if (S.busy) return;
      S.busy = true;
      S.msg = "";
      try {
        if (S.form === "signin") {
          const s = await signIn(email.value.trim(), pass.value);
          await app.useCloudProfile(s.user);
          toast("Signed in. Welcome back!", "good");
        } else if (S.form === "signup") {
          const r = await signUp(email.value.trim(), pass.value, name.value.trim());
          if (r.needsConfirm) { S.msg = "Check your email and tap the link to confirm your account, then sign in."; S.msgKind = ""; }
          else { await app.useCloudProfile(currentUser()); if (name.value.trim()) await Profile.store.setName(name.value.trim()); toast("Account created!", "good"); }
        } else {
          await sendRecovery(email.value.trim());
          S.msg = "If that email has an account, a password reset link is on its way.";
          S.msgKind = "";
        }
      } catch (err) {
        S.msg = err.message;
        S.msgKind = "err";
        audio.play("error");
      } finally {
        S.busy = false;
        render();
      }
    };
    const fields = [el("label", {}, "Email", email)];
    if (S.form !== "recover") fields.push(el("label", {}, "Password", pass));
    if (S.form === "signup") fields.push(el("label", {}, "Pilot name (optional)", name));
    kids.push(el("div.seg", { style: { marginTop: "8px", width: "max-content" } },
      ...[["signin", "SIGN IN"], ["signup", "CREATE ACCOUNT"], ["recover", "FORGOT PASSWORD"]].map(([k, l]) => el(`button${S.form === k ? ".on" : ""}`, { text: l, onclick: () => { S.form = k; S.msg = ""; render(); } }))));
    kids.push(el("form.form", { onsubmit: submit }, ...fields,
      el("button.btn.primary", { type: "submit", text: S.busy ? "PLEASE WAIT…" : S.form === "signin" ? "SIGN IN" : S.form === "signup" ? "CREATE ACCOUNT" : "SEND RESET LINK", disabled: S.busy })));
    if (S.msg) kids.push(el(`p.note${S.msgKind ? "." + S.msgKind : ""}`, { text: S.msg }));
    kids.push(el("button.btn.small", { style: { marginTop: "10px" }, text: "PLAY ONLINE AS A GUEST", onclick: async () => {
      try { const s = await signInGuest(); await app.useCloudProfile(s.user); toast("Online guest profile ready.", "good"); render(); } catch (err) { S.msg = err.message; S.msgKind = "err"; render(); }
    } }));
    return kids;
  }

  function render() {
    const p = Profile.get();
    const st = p.stats;
    const lvl = levelFor(p.xp);
    const x0 = xpForLevel(lvl), x1 = xpForLevel(lvl + 1);
    const acc = st.shots ? Math.round((Math.min(st.hits, st.shots) / st.shots) * 100) : 0;
    const fav = Object.entries(st.weaponUse || {}).sort((a, b) => b[1] - a[1])[0];
    const nameIn = el("input", { value: p.name || "", maxlength: "18", placeholder: "Pilot name" });
    const left = el("div", {},
      el("h2", { text: "PLAYER PROFILE" }),
      el("div.form", {}, el("label", {}, "Pilot name", el("div.row", {}, nameIn, el("button.btn", { text: "SAVE", onclick: async () => {
        try { await Profile.store.setName(nameIn.value); toast("Name saved.", "good"); app.updateTopbar(); } catch (e) { toast(e.message, "bad"); }
      } })))),
      el("h4", { text: `LEVEL ${lvl}` }),
      el("div.bar", {}, el("i", { style: { width: `${Math.min(100, ((p.xp - x0) / (x1 - x0)) * 100)}%` } })),
      el("p.note", { text: `${fmt(p.xp)} XP · ${fmt(x1 - p.xp)} XP to level ${lvl + 1}. Wins give 120 XP, losses 50, tournament titles 600.` }),
      el("div.stat-tiles", {},
        tile("CREDITS", fmt(p.credits)), tile("MATCHES", fmt(st.matches)), tile("WIN RATE", st.matches ? Math.round((st.wins / st.matches) * 100) + "%" : "-"),
        tile("WINS", fmt(st.wins)), tile("LOSSES", fmt(st.losses)), tile("KNOCKOUTS", fmt(st.kos)),
        tile("DAMAGE DEALT", fmt(st.damageDealt)), tile("ACCURACY", acc + "%"), tile("BEST STREAK", fmt(st.bestStreak || 0)),
        tile("TOURNAMENTS WON", fmt(st.tournamentsWon)), tile("HIGHEST TIER", p.highestTier ? `TIER ${p.highestTier}` : "-"), tile("ONLINE RECORD", `${st.mpWins}-${st.mpLosses}`),
        tile("CREDITS EARNED", fmt(st.creditsEarned)), tile("PLAY TIME", timeStr(st.playMs)), tile("FAVORITE WEAPON", fav && ITEMS[fav[0]] ? ITEMS[fav[0]].name.split(" ").slice(-2).join(" ") : "-")),
    );
    const hist = (p.history || []).slice(0, 8);
    if (hist.length) {
      left.append(el("h4", { text: "RECENT MATCHES" }), el("div.room-list", {}, ...hist.map((h) => el("div.room-row", {},
        el("span", { style: { color: h.result === "win" ? "var(--green)" : h.result === "loss" ? "#ff8a95" : "var(--cyan)", fontFamily: "var(--head)", fontWeight: 700 }, text: h.result.toUpperCase() }),
        el("span", { text: `${h.kind === "mp" ? "Online" : h.kind === "tournament" ? "Tournament" : "Quick"} vs ${h.opp || "?"}` }),
        el("span.note", { text: (ARENA_BY_ID[h.arena] || {}).name || "" }),
        el("b", { style: { color: "var(--amber)" }, text: `+${fmt(h.reward)}` })))));
    }
    const right = el("div", {}, ...accountBox(p));
    if (p.mode === "local") {
      right.append(el("h4", { text: "GUEST DATA" }), el("button.btn.small.danger", { text: "RESET GUEST PROGRESS", onclick: async () => {
        if (!(await confirmBox("Reset everything?", "Credits, parts, droids and statistics on this device go back to the start.", { yes: "RESET", danger: true }))) return;
        await Profile.store.resetAll();
        app.factory.setPlayerBuild(Profile.activeBuild());
        render();
      } }));
    }
    panel.replaceChildren(left, right);
  }

  return {
    enter() { app.factory.setMode("wide"); render(); },
    leave() {},
    refresh() { if (app.screen === "profile") render(); },
  };
}
