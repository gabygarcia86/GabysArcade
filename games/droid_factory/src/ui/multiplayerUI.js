/* MULTIPLAYER: matchmaking, public and private rooms, the lobby, and launching online battles. */
import { $, el, fmt } from "../utilities/dom.js";
import { ARENAS, ARENA_BY_ID } from "../data/arenas.js";
import { MULTIPLAYER_REWARD, ITEMS } from "../data/catalog.js";
import { computeStats, powerRating } from "../rules/stats.js";
import { Profile } from "../economy/profileStore.js";
import { LOBBY, LobbyWatch, friendlyNetError } from "../multiplayer/net.js";
import { NetDriver } from "../multiplayer/netBattle.js";
import { callServer, currentUser, signInGuest, rpc } from "../supabase/client.js";
import { droidPreview, PreviewGroup } from "../scenes/previews.js";
import { showResults } from "./play.js";
import { toast } from "./ui.js";
import { audio } from "../audio/audio.js";

export function createMultiplayer(app) {
  const panel = $("#mp-panel");
  const S = { view: "home", match: null, watch: null, previews: new PreviewGroup(), timers: [], busy: false, error: "" };

  const clearTimers = () => { S.timers.forEach(clearInterval); S.timers = []; };
  const name = () => (Profile.get().name || Profile.activeBuild().name || "Pilot").slice(0, 18);
  const buildId = () => Profile.get().activeId;

  async function guard(fn) {
    if (S.busy) return;
    S.busy = true;
    S.error = "";
    try {
      await fn();
    } catch (e) {
      S.error = friendlyNetError(e);
      audio.play("error");
      render();
    } finally {
      S.busy = false;
    }
  }

  function header(title, sub) {
    return [el("h2", { text: title }), el("p.sub", { text: sub })];
  }

  function back(to = "home") {
    return el("button.btn", { text: "‹ BACK", onclick: () => { audio.play("back"); leaveAll(); S.view = to; render(); } });
  }

  async function leaveAll() {
    clearTimers();
    if (S.view === "queue") LOBBY.dequeue().catch(() => {});
    if (S.watch) { S.watch.close(); S.watch = null; }
    if (S.match && S.view === "lobby") LOBBY.leave(S.match).catch(() => {});
    S.match = null;
  }

  // ------------------------------------------------------------------ views
  function homeView() {
    const p = Profile.get();
    const out = header("MULTIPLAYER", `Battle real players online. Win ${fmt(MULTIPLAYER_REWARD)} credits, or ${fmt(MULTIPLAYER_REWARD / 2)} for a loss. Rewards are paid by the server.`);
    if (p.mode !== "cloud") {
      out.push(el("p.note.warn", { text: "Online play needs a free account so the server can keep your droids and credits safe." }));
      out.push(el("div.form", {}, el("div.row", {},
        el("button.btn.primary", { text: "SIGN IN / CREATE ACCOUNT", onclick: () => app.go("profile") }),
        el("button.btn", { text: "PLAY AS ONLINE GUEST", onclick: () => guard(async () => { const s = await signInGuest(); await app.useCloudProfile(s.user); render(); }) }))));
      if (S.error) out.push(el("p.note.err", { text: S.error }));
      return out;
    }
    const opt = (title, sub, fn) => el("button.mp-opt", { onclick: () => { audio.play("click"); fn(); } }, el("b", { text: title }), el("small", { text: sub }));
    out.push(el("p.note", { text: `Fielding: ${Profile.activeBuild().name}. Change it in MY DROID COLLECTION.` }));
    out.push(el("div.mp-grid", {},
      opt("PUBLIC MATCH", "Jump into the queue and get matched with the next available player.", () => guard(startQueue)),
      opt("HOST PUBLIC MATCH", "Open a room anyone can join from the public list.", () => guard(() => host(false))),
      opt("FIND PUBLIC MATCH", "Browse open rooms and pick an opponent.", () => { S.view = "find"; render(); }),
      opt("HOST PRIVATE MATCH", "Get a 4-digit code to share with a friend.", () => guard(() => host(true))),
      opt("JOIN PRIVATE MATCH", "Enter a friend's 4-digit room code.", () => { S.view = "join"; render(); })));
    if (S.error) out.push(el("p.note.err", { text: S.error }));
    return out;
  }

  async function startQueue() {
    const r = await LOBBY.enqueue(name(), buildId());
    if (r && r.match_id) return openLobby(r.match_id);
    S.view = "queue";
    S.queueStart = Date.now();
    render();
  }

  async function host(priv) {
    const row = priv ? await LOBBY.createPrivate(name(), buildId(), null) : await LOBBY.createPublic(name(), buildId(), null);
    await openLobby(row.id);
  }

  function queueView() {
    return [...header("PUBLIC MATCH", "Looking for an opponent…"),
      el("div.searching", {}, el("div.spinner"), el("span", { text: "SEARCHING" }), el("span.q-time", { text: "0s" })),
      el("p.note", { text: "Keep this screen open. Matching usually takes under a minute when players are online." }),
      back()];
  }

  function findView() {
    const list = el("div.room-list", {}, el("div.searching", {}, el("div.spinner"), el("span", { text: "LOADING ROOMS" })));
    const load = async () => {
      try {
        const rooms = await LOBBY.listPublic();
        if (!rooms || !rooms.length) { list.replaceChildren(el("p.note", { text: "No open public rooms right now. Host one, or try PUBLIC MATCH to queue." })); return; }
        list.replaceChildren(...rooms.map((r) => el("div.room-row", {},
          el("div", {}, el("b", { text: r.host_name }), el("div.note", { text: `${(ARENA_BY_ID[r.arena_id] || {}).name || "Random arena"} · power ${r.host_build ? powerRating(computeStats(r.host_build, {})) : "?"}` })),
          el("button.btn.primary.small", { text: "JOIN", onclick: () => guard(async () => { await LOBBY.joinPublic(r.id, name(), buildId()); await openLobby(r.id); }) }))));
      } catch (e) {
        list.replaceChildren(el("p.note.err", { text: friendlyNetError(e) }));
      }
    };
    load();
    S.timers.push(setInterval(load, 4000));
    return [...header("FIND PUBLIC MATCH", "Open rooms hosted by other players."), list, el("div.form", {}, el("div.row", {}, back(), el("button.btn", { text: "REFRESH", onclick: load })))];
  }

  function joinView() {
    const inputs = [0, 1, 2, 3].map((i) => el("input", { inputmode: "numeric", maxlength: "1", "aria-label": `Digit ${i + 1}`, pattern: "[0-9]" }));
    inputs.forEach((inp, i) => {
      inp.addEventListener("input", () => {
        inp.value = inp.value.replace(/\D/g, "").slice(0, 1);
        if (inp.value && inputs[i + 1]) inputs[i + 1].focus();
        if (inputs.every((x) => x.value)) go();
      });
      inp.addEventListener("keydown", (e) => { if (e.key === "Backspace" && !inp.value && inputs[i - 1]) inputs[i - 1].focus(); });
      inp.addEventListener("paste", (e) => {
        const d = (e.clipboardData.getData("text") || "").replace(/\D/g, "").slice(0, 4);
        if (d.length === 4) { e.preventDefault(); d.split("").forEach((c, k) => { inputs[k].value = c; }); go(); }
      });
    });
    const go = () => guard(async () => {
      const code = inputs.map((x) => x.value).join("");
      const row = await LOBBY.joinPrivate(code, name(), buildId());
      await openLobby(row.id);
    });
    setTimeout(() => inputs[0].focus(), 50);
    const out = [...header("JOIN PRIVATE MATCH", "Enter the 4-digit code your friend sees in their lobby."), el("div.code-input", {}, ...inputs)];
    if (S.error) out.push(el("p.note.err", { text: S.error }));
    out.push(el("div.form", {}, el("div.row", {}, back(), el("button.btn.primary", { text: "JOIN", onclick: go }))));
    return out;
  }

  async function openLobby(id) {
    clearTimers();
    S.match = id;
    S.view = "lobby";
    S.row = null;
    S.watch = new LobbyWatch(id);
    S.watch.on("update", (row) => { S.row = row; onRow(row); });
    S.watch.on("status", () => render());
    render();
    await S.watch.open();
    audio.play("go");
  }

  function onRow(row) {
    if (S.view !== "lobby") return;
    if (row.status === "cancelled") {
      toast("The host closed the room.", "bad");
      leaveAll();
      S.view = "home";
      render();
      return;
    }
    if (row.status === "active") { launch(row); return; }
    // both ready: ask the server to start (either player may ask; it only starts once)
    if (row.status === "waiting" && row.host_ready && row.guest_ready && row.guest_id && !S.starting) {
      S.starting = true;
      const delay = row.host_id === currentUser().id ? 0 : 1200;
      setTimeout(() => {
        callServer("start", { match: row.id }).then((r) => { if (r && r.status === "active") S.watch.refresh(); }).catch((e) => { toast(friendlyNetError(e), "bad", 4000); }).finally(() => { S.starting = false; });
      }, delay);
    }
    render();
  }

  function side(row, who) {
    const isHost = who === "host";
    const nm = row[`${who}_name`];
    const build = row[`${who}_build`];
    const ready = row[`${who}_ready`];
    const box = el("div.side");
    if (!nm) {
      box.append(el("div.pv", { style: { display: "grid", placeItems: "center" } }, el("div.searching", {}, el("div.spinner"), el("span", { text: "WAITING" }))), el("div.pn", { text: "Open seat" }), el("p.note", { text: row.visibility === "private" ? "Share the code above." : "Waiting for a challenger…" }));
      return box;
    }
    const pv = el("div.pv");
    box.append(pv, el("div.pn", { text: nm }));
    if (build) {
      const st = computeStats(build, {});
      box.append(el("div.mini-stats", {},
        el("span", {}, "BASE POWER ", el("b", { text: String(powerRating(st)) })),
        el("span", {}, "HP ", el("b", { text: String(Math.round(st.health)) })),
        el("span", {}, "SPD ", el("b", { text: st.speed.toFixed(1) })),
        el("span", {}, "ARM ", el("b", { text: String(Math.round(st.armor)) }))),
      el("p.note", { text: `${build.name} · ${build.weapons.filter(Boolean).map((w) => ITEMS[w].name).join(" + ")}` }));
      S.previews.add(droidPreview(pv, build, { clipEl: panel, ring: isHost ? 0x3ee8ff : 0xff4d5e, facing: isHost ? 0.5 : -0.5 }));
    }
    box.append(el(`span.ready.${ready ? "yes" : "no"}`, { text: ready ? "READY" : "NOT READY" }));
    return box;
  }

  function lobbyView() {
    const row = S.row;
    if (!row) return [...header("LOBBY", "Connecting…"), el("div.searching", {}, el("div.spinner"))];
    const me = currentUser().id;
    const amHost = row.host_id === me;
    const myReady = amHost ? row.host_ready : row.guest_ready;
    const out = header(row.visibility === "private" ? "PRIVATE MATCH" : "PUBLIC MATCH", amHost ? "You're hosting. The match starts when both players are ready." : "Get ready! The match starts when both players are ready.");
    if (row.visibility === "private" && row.code) {
      out.push(el("div.room-code", { text: row.code }));
      out.push(el("div.form", {}, el("div.row", { style: { justifyContent: "center" } },
        el("button.btn.small", { text: "COPY CODE", onclick: () => { navigator.clipboard && navigator.clipboard.writeText(row.code).then(() => toast("Code copied.", "good")).catch(() => toast(row.code)); } }),
        navigator.share ? el("button.btn.small", { text: "SHARE", onclick: () => navigator.share({ title: "Droid Factory", text: `Fight my droid in Droid Factory! Room code: ${row.code}`, url: location.href.split("#")[0] }).catch(() => {}) }) : null)));
    }
    S.previews.clear();
    out.push(el("div.lobby", {}, side(row, "host"), el("div.vs", { text: "VS" }), side(row, "guest")));
    out.push(el("h4", { text: "ARENA" }));
    out.push(el("div.choice-row.wrap", {}, ...[{ id: null, name: "Random" }, ...ARENAS].map((a) => el(`button.choice${(row.arena_id || null) === a.id ? ".on" : ""}`, {
      disabled: !amHost || myReady,
      onclick: () => guard(async () => { await LOBBY.setArena(row.id, a.id); S.watch.refresh(); }),
    }, el("b", { text: a.name.toUpperCase() })))));
    if (!amHost) out.push(el("p.note", { text: "The host picks the arena." }));
    out.push(el("p.note", { text: `Connection: ${S.watch ? S.watch.status : "-"}` }));
    if (S.error) out.push(el("p.note.err", { text: S.error }));
    out.push(el("div.qm-foot", {},
      el("button.btn.danger", { text: "LEAVE", onclick: () => { leaveAll(); S.view = "home"; render(); } }),
      el(`button.btn.big${myReady ? "" : ".primary"}`, {
        text: myReady ? "CANCEL READY" : "READY",
        disabled: !row.guest_id && !myReady && amHost,
        onclick: () => guard(async () => { await LOBBY.setReady(row.id, !myReady, buildId()); audio.play(myReady ? "back" : "equip"); S.watch.refresh(); }),
      })));
    return out;
  }

  async function launch(row) {
    if (S.launching) return;
    S.launching = true;
    const me = currentUser().id;
    const meIdx = row.host_id === me ? 0 : 1;
    try {
      const sync = await callServer("sync", { match: row.id });
      if (S.watch) { S.watch.close(); S.watch = null; }
      clearTimers();
      S.previews.clear();
      const driver = new NetDriver(row.id, meIdx, sync);
      const builds = [row.host_build, row.guest_build];
      const names = [row.host_name, row.guest_name];
      const matchId = row.id;
      S.view = "home";
      await app.runBattle({
        mode: "mp", arenaId: sync.arenaId, seed: sync.seed, me: meIdx, driver,
        title: "ONLINE MATCH",
        fighters: [0, 1].map((i) => ({ name: names[i], build: builds[i], stats: sync.fighters[i].st })),
        onEnd: async ({ result, summary }) => {
          let rw = driver.rewards && driver.rewards[me];
          if (!rw) {
            for (let k = 0; k < 4 && !rw; k++) {
              try { rw = await rpc("droid_factory_my_match_result", { p_match: matchId }); } catch (e) { rw = null; }
              if (!rw) await new Promise((r) => setTimeout(r, 900));
            }
          }
          const serverResult = rw && rw.result ? rw.result : result;
          await Profile.store.refresh().catch(() => {});
          showResults(app, {
            result: serverResult, summary, kind: "mp",
            reward: rw ? { reward: rw.reward, level: Profile.get().level } : null,
            full: rw ? null : MULTIPLAYER_REWARD,
            foeName: names[meIdx === 0 ? 1 : 0],
          });
        },
      });
    } catch (e) {
      toast(friendlyNetError(e), "bad", 4000);
      S.view = "lobby";
      render();
    } finally {
      S.launching = false;
    }
  }

  function render() {
    if (app.screen !== "multiplayer") return;
    clearTimers();
    if (S.view !== "lobby") S.previews.clear();
    const views = { home: homeView, queue: queueView, find: findView, join: joinView, lobby: lobbyView };
    if (S.view === "queue") {
      // keep polling while the queue view is up
      startQueuePolling();
    }
    panel.replaceChildren(...(views[S.view] || homeView)());
  }

  function startQueuePolling() {
    S.timers.push(setInterval(async () => {
      try {
        const st = await LOBBY.queueStatus();
        if (st && st.match_id) { clearTimers(); openLobby(st.match_id); }
        else { const t = panel.querySelector(".q-time"); if (t) t.textContent = `${Math.floor((Date.now() - S.queueStart) / 1000)}s`; }
      } catch (e) { /* keep trying */ }
    }, 2000));
  }

  return {
    enter() { app.factory.setMode("wide"); S.error = ""; if (S.view !== "lobby") S.view = "home"; render(); },
    leave() {
      if (app.inBattle) return;
      leaveAll();
      S.view = "home";
      S.previews.clear();
    },
    refresh() { if (app.screen === "multiplayer" && S.view === "home") render(); },
  };
}
