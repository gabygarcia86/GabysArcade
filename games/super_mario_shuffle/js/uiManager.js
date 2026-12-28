/*
 * Screens and menus: splash, main menu, difficulty, multiplayer host/join/lobby,
 * how to play, card collection, settings, card details, toasts and full screen.
 * The match itself is drawn by boardUI.js.
 */
import { Settings } from "./settings.js";
import { renderHowTo } from "./howToPlay.js";
import { LocalMatch } from "./game.js";
import { Lobby, RoomConnection, RemoteMatch, saveSession, loadSession, clearSession } from "./multiplayer.js";
import { countdown, banner } from "./animationManager.js";
import { powerLabel } from "./cardManager.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const $ = (sel, root = document) => root.querySelector(sel);
const LOGO_COLORS = ["#e52521", "#fbd000", "#43b047", "#049cd8"];

export class UIManager {
  constructor({ rules, audio, fx, bg, board }) {
    this.rules = rules;
    this.db = rules.db;
    this.audio = audio;
    this.fx = fx;
    this.bg = bg;
    this.board = board;
    this.current = "splash";
    this.returnTo = "menu";
    this.difficulty = Settings.get().aiDifficulty;
    this.lobbyConn = null;
    this.match = null;
  }

  init() {
    for (const el of document.querySelectorAll("[data-logo]")) this.buildLogo(el);
    document.addEventListener("click", (e) => {
      const nav = e.target.closest("[data-nav]");
      if (!nav) return;
      this.audio.sfx("button");
      const to = nav.dataset.nav;
      if (to === "back") this.goBack();
      else this.show(to);
    });
    for (const b of document.querySelectorAll(".btn, .icon-btn, .diff-card, .tab")) b.addEventListener("pointerdown", () => this.audio.unlock(), { passive: true });

    $("#btn-mute").onclick = () => this.updateMuteIcon(this.audio.toggleMute());
    $("#btn-fullscreen").onclick = () => this.toggleFullscreen();
    document.addEventListener("fullscreenchange", () => this.updateFullscreenIcon());
    document.addEventListener("webkitfullscreenchange", () => this.updateFullscreenIcon());
    this.updateMuteIcon(Settings.get().muted);
    Settings.subscribe((s) => {
      this.updateMuteIcon(s.muted);
      document.documentElement.style.setProperty("--anim", Settings.animFactor());
      document.body.classList.toggle("no-badges", !s.showBadges);
    });
    document.documentElement.style.setProperty("--anim", Settings.animFactor());

    this.initDifficulty();
    this.initMultiplayer();
    $("#howto").addEventListener("howto-done", () => this.goBack());
    this.initCollection();
    this.renderSettings();
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        const m = document.querySelector("#overlay-root .modal-backdrop[data-ui]");
        if (m) m.remove();
      }
    });
  }

  /** Fills in everything that shows card artwork. Runs once the artwork has loaded. */
  drawCardArt() {
    this.initSplashCards();
    this.initMenuCards();
    renderHowTo($("#howto"), this.db, { audio: this.audio });
    this.renderCollection("all");
  }

  buildLogo(el) {
    const rows = el.dataset.logo.split("|");
    let k = 0;
    el.innerHTML = rows
      .map((row) => {
        const letters = [...row].map((ch) => {
          if (ch === " ") return `<span class="ltr space"> </span>`;
          const c = LOGO_COLORS[k % LOGO_COLORS.length];
          const rot = ((k * 37) % 9) - 4;
          const delay = (k * 0.08).toFixed(2);
          k++;
          return `<span class="ltr" style="--c:${c};--rot:${rot}deg;--delay:${delay}s">${esc(ch)}</span>`;
        });
        return `<span class="row">${letters.join("")}</span>`;
      })
      .join("");
    el.setAttribute("aria-label", rows.join(" "));
  }

  // ================================================================== navigation
  show(name) {
    const target = document.getElementById("screen-" + name);
    if (!target) return;
    if (this.current === "lobby" && name !== "lobby" && name !== "game") this.leaveLobby();
    if (name !== "public") this.stopPublicList();
    for (const s of document.querySelectorAll(".screen.active")) s.classList.remove("active");
    target.classList.add("active");
    this.current = name;
    document.body.classList.toggle("in-game", name === "game");
    this.bg.setMode(name === "game" ? "game" : "menu");
    if (name === "menu") {
      this.returnTo = "menu";
      this.renderResumeBanner();
      this.audio.playMusic("menu");
    }
    if (name === "settings") this.renderSettings();
    if (name === "multiplayer") this.enterMultiplayer();
    if (name === "host-type") {
      $("#host-error").textContent = "";
      $("#host-status").textContent = "";
    }
    if (name === "join") {
      this.clearCode();
      $("#join-error").textContent = "";
      setTimeout(() => $("#code-inputs input").focus(), 60);
    }
    if (name === "public") this.startPublicList();
    if (name === "difficulty") this.selectDifficulty(this.difficulty);
  }

  /** Leaves How to Play / Settings. Opened from the pause menu, they lead back to it, still paused. */
  goBack() {
    const from = this.current;
    this.show(this.returnTo || "menu");
    if (this.current === "game" && this.match && this.match.kind === "local" && !this.board.modal) this.board.openPause(from);
  }

  /** How to Play / Settings opened from the pause menu return to the match. */
  showOverlayScreen(name) {
    this.returnTo = "game";
    this.show(name);
  }

  // ================================================================== full screen
  isFullscreen() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  }
  requestFullscreen() {
    const root = document.documentElement;
    if (this.isFullscreen()) return;
    const req = root.requestFullscreen || root.webkitRequestFullscreen;
    if (!req) return;
    try {
      Promise.resolve(req.call(root, { navigationUI: "hide" })).catch(() => {});
    } catch (e) {
      /* the browser said no; the game still works in a window */
    }
  }
  toggleFullscreen() {
    if (this.isFullscreen()) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) Promise.resolve(exit.call(document)).catch(() => {});
    } else this.requestFullscreen();
  }
  updateFullscreenIcon() {
    const use = $("#btn-fullscreen use");
    if (use) use.setAttribute("href", this.isFullscreen() ? "#i-unfull" : "#i-full");
  }
  updateMuteIcon(muted) {
    const use = $("#btn-mute use");
    if (use) use.setAttribute("href", muted ? "#i-mute" : "#i-sound");
  }

  // ================================================================== toasts and modals
  toast(msg, kind = "") {
    const box = $("#toasts");
    const t = document.createElement("div");
    t.className = "toast " + kind;
    t.textContent = msg;
    box.appendChild(t);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => {
      t.classList.add("out");
      setTimeout(() => t.remove(), 320);
    }, 2800);
  }

  modal(html, { width } = {}) {
    const wrap = document.createElement("div");
    wrap.className = "modal-backdrop";
    wrap.dataset.ui = "1";
    wrap.innerHTML = `<div class="modal panel dotted" role="dialog" aria-modal="true" ${width ? `style="width:${width}"` : ""}>${html}</div>`;
    wrap.addEventListener("click", (e) => {
      if (e.target === wrap || e.target.closest("[data-close]")) wrap.remove();
    });
    document.getElementById("overlay-root").appendChild(wrap);
    const btn = wrap.querySelector("button");
    if (btn) btn.focus({ preventScroll: true });
    return wrap;
  }

  /** Plain-language explanation of how a card's abilities work in this game. */
  explain(def) {
    const out = [];
    for (const s of def.onReveal || []) {
      if (s.kind === "powerUpDrawPlay") out.push("When revealed, draw 1 Power-Up card into your hand, then you may play a Power-Up from your hand onto any of your characters. It's revealed at once.");
      if (s.kind === "drawCoin") out.push("When revealed, the top Coin card is stacked on this character. At Star Road you get 2.");
      if (s.kind === "drawPowerUp") out.push("When revealed, draw 1 Power-Up card into your hand.");
      if (s.kind === "steal") out.push(`When revealed, take 1 ${s.types.includes("coin") ? "Power-Up or Coin" : "Power-Up"} card from an enemy character ${s.scope === "here" ? "at this location" : "at any location"} and stack it on this card.`);
      if (s.kind === "discard") out.push(`When revealed, discard 1 ${s.types.includes("coin") ? "Power-Up or Coin" : "Power-Up"} card from an enemy character at this location.`);
      if (s.kind === "explode") out.push("When revealed, discard 1 face-up card from your opponent's side here AND 1 from your own side here (it can be King Bomb-omb himself). Discarding a character discards everything stacked on it.");
      if (s.kind === "attack") out.push(def.type === "Character" ? "Played face down in one of your slots. When revealed, it jumps onto an enemy character at this location and lowers its Coin Power. With no enemy there, it misses and is discarded." : "Played face down on one of your characters. When revealed, it jumps onto an enemy character at the same location. With no enemy there, it's discarded.");
      if (s.kind === "playFromHand") {
        const what = s.filter === "shell" ? "a Shell card (Green, Dry Bones, Spikey or Blue Shell)" : s.filter === "hammer" ? "a Hammer card" : "any card";
        out.push(`When revealed, ${s.optional ? "you may play" : "you must play (if you can)"} ${what} from your hand at any location. It's revealed immediately and its own ability happens too. It doesn't count toward your 2 cards.`);
      }
    }
    for (const o of def.ongoing || []) {
      if (o.kind === "protected") out.push("Enemy cards can't lower its Coin Power: negative cards on it count as 0, and its stacked cards can't be stolen or discarded.");
      if (o.kind === "goombaStack") out.push("Can be played on top of another of your Goombas (Goomba, Goomba Stack or ParaGoomba) without using a slot.");
      if (o.kind === "movable") out.push("From round 2, at the start of each round you may move it to another of your characters.");
      if (o.kind === "doubleNamed") out.push(`While face up on your side, your ${o.target === "mario" ? "Mario" : "Luigi"} has x2 Coin Power.`);
      if (o.kind === "doubleTag") out.push("While face up on your side, your Goombas have x2 Coin Power.");
    }
    if (def.multiplier) out.push("Doubles the Coin Power of the character it's stacked on.");
    if (def.type === "Power Ups" && !out.length) out.push("Play it on one of your characters to add its Coin Power.");
    if (def.type === "Coins") out.push("Coin cards are never in your hand. Abilities draw them from the Coin deck and stack them straight onto a character.");
    if (def.type === "Location") {
      const e = def.effect;
      if (e.kind === "mover") out.push("From round 2, at the start of each round, each player may move characters into or out of this location (one move per character).");
      if (e.kind === "coinDraw") out.push("Coin draws by characters here give 2 coins instead of 1.");
      if (e.kind === "bonus") out.push(`Matching characters here get +${e.amount} Coin Power (added after multipliers).`);
    }
    return out;
  }

  openCardModal(def, { unit, stack, faceDown, where } = {}) {
    const pills = [];
    const sub = (def.subcategory || "").toLowerCase();
    pills.push(`<span class="pill">${esc(def.type === "Power Ups" ? "Power-Up" : def.type)}</span>`);
    if (def.subcategory && def.subcategory !== "-") pills.push(`<span class="pill ${sub}">${esc(def.subcategory)}</span>`);
    if (def.type !== "Location") pills.push(`<span class="pill coin">${def.multiplier ? "x" + def.multiplier : "Coin Power " + def.coinPower}</span>`);
    pills.push(`<span class="pill">Qty ${def.quantity}</span>`);
    let breakdown = "";
    if (unit) {
      breakdown = `<div class="breakdown"><div><span>Base + stacked cards</span><b>${unit.sum}</b></div>
        ${unit.mult !== 1 ? `<div><span>Multiplier</span><b>x${unit.mult}${unit.sum <= 0 ? " (not applied below 1)" : ""}</b></div>` : ""}
        ${unit.bonus ? `<div><span>Location bonus</span><b>+${unit.bonus}</b></div>` : ""}
        ${unit.ignored ? `<div><span>Blocked reductions</span><b>${unit.ignored} ignored</b></div>` : ""}
        <div class="tot"><span>Coin Power now</span><b>${unit.total}</b></div></div>`;
    }
    let stackHtml = "";
    if (stack && stack.length) {
      stackHtml = `<div style="font-weight:900;margin-top:10px">Stacked on this card</div><div class="stack-list">${stack
        .map((it) =>
          it.hidden ? `<figure><img src="${encodeURI(this.db.backs[it.back] || this.db.backs.powerup)}" alt=""><figcaption>Face down</figcaption></figure>` : `<figure><img src="${encodeURI(this.db.cards[it.id].art)}" alt=""><figcaption>${esc(this.db.cards[it.id].name)} ${esc(powerLabel(this.db.cards[it.id]))}${it.faceDown ? " (face down)" : ""}</figcaption></figure>`,
        )
        .join("")}</div>`;
    }
    const notes = this.explain(def)
      .map((t) => `<li>${esc(t)}</li>`)
      .join("");
    const html = `<div class="card-detail"><img class="art" src="${encodeURI(def.art)}" alt="${esc(def.name)}">
      <div><h3>${esc(def.name)}</h3><div class="chips-row">${pills.join("")}</div>
      ${where ? `<div class="muted" style="font-weight:800">${esc(where)}${faceDown ? " · face down (only you can see it)" : ""}</div>` : ""}
      <div class="ability-box">${esc(def.description)}</div>
      ${notes ? `<ul style="margin:6px 0 0;padding-left:1.2em;font-weight:700;line-height:1.4">${notes}</ul>` : ""}
      ${breakdown}${stackHtml}</div></div>
      <div class="actions"><button class="btn small" type="button" data-close>CLOSE</button></div>`;
    this.modal(html, { width: "min(640px, 100%)" });
  }

  // ================================================================== splash + menu decoration
  initSplashCards() {
    const ids = ["luigi", "star_power", "mario", "coin_x5", "bowser"];
    const box = $("#splash-cards");
    box.innerHTML = ids.map((id, i) => `<img src="${encodeURI(this.db.cards[id].art)}" alt="" style="--r:${(i - 2) * 14}deg;--y:${Math.abs(i - 2) * 10}px;--d:${0.15 + i * 0.08}s">`).join("");
  }

  initMenuCards() {
    const picks = ["mario", "luigi", "princess_peach", "bowser", "yoshi", "star_power", "coin_x3", "double_cherry"];
    const spots = [
      [4, 12, -10],
      [3, 58, 8],
      [14, 34, -4],
      [84, 10, 10],
      [86, 56, -8],
      [76, 32, 5],
      [10, 78, 12],
      [80, 80, -12],
    ];
    $("#menu-cards").innerHTML = picks
      .map((id, i) => {
        const [x, y, r] = spots[i];
        return `<img src="${encodeURI(this.db.cards[id].art)}" alt="" style="left:${x}%;top:${y}%;--r:${r}deg;--d:${(i * 0.7).toFixed(1)}s">`;
      })
      .join("");
  }

  renderResumeBanner() {
    const box = $("#resume-banner");
    const s = loadSession();
    if (!s) {
      box.classList.remove("show");
      box.innerHTML = "";
      return;
    }
    box.classList.add("show");
    box.innerHTML = `<button class="btn orange wide" type="button">REJOIN ONLINE MATCH</button>`;
    box.querySelector("button").onclick = () => this.rejoin(s);
  }

  // ================================================================== vs computer
  initDifficulty() {
    for (const c of document.querySelectorAll(".diff-card")) c.onclick = () => (this.audio.sfx("button"), this.selectDifficulty(c.dataset.diff));
    $("#btn-start-cpu").onclick = () => {
      this.audio.sfx("button");
      Settings.set({ aiDifficulty: this.difficulty });
      this.startLocal(this.difficulty);
    };
  }
  selectDifficulty(d) {
    this.difficulty = d;
    for (const c of document.querySelectorAll(".diff-card")) {
      const on = c.dataset.diff === d;
      c.classList.toggle("selected", on);
      c.setAttribute("aria-checked", on ? "true" : "false");
    }
  }

  startLocal(difficulty) {
    this.disposeMatch();
    const name = Settings.get().playerName || "You";
    this.show("game");
    this.audio.playMusic("game");
    this.match = new LocalMatch(this.rules, { difficulty, playerName: name });
    this.board.mount(this.match);
  }

  exitMatch() {
    this.board.unmount();
    this.match = null;
    this.show("menu");
  }

  disposeMatch() {
    if (this.match) {
      this.board.unmount();
      if (this.match.kind === "local") this.match.dispose();
      this.match = null;
    }
  }

  // ================================================================== multiplayer
  initMultiplayer() {
    const nameInput = $("#mp-name");
    nameInput.value = Settings.get().playerName || "";
    nameInput.addEventListener("change", () => Settings.set({ playerName: nameInput.value.trim().slice(0, 16) }));
    const saveName = () => Settings.set({ playerName: nameInput.value.trim().slice(0, 16) });
    $("#btn-host").onclick = () => {
      saveName();
      this.show("host-type");
    };
    $("#btn-join").onclick = () => {
      saveName();
      this.show("join-type");
    };
    $("#btn-host-public").onclick = () => this.host("public");
    $("#btn-host-private").onclick = () => this.host("private");
    $("#btn-public-refresh").onclick = () => this.refreshPublicList(true);
    const inputs = [...document.querySelectorAll("#code-inputs input")];
    inputs.forEach((inp, i) => {
      inp.addEventListener("input", () => {
        inp.value = inp.value.replace(/\D/g, "").slice(-1);
        if (inp.value && i < 3) inputs[i + 1].focus();
        if (inputs.every((x) => x.value)) this.joinWithCode();
      });
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Backspace" && !inp.value && i > 0) inputs[i - 1].focus();
        if (e.key === "Enter") this.joinWithCode();
      });
      inp.addEventListener("paste", (e) => {
        const text = (e.clipboardData.getData("text") || "").replace(/\D/g, "").slice(0, 4);
        if (text.length) {
          e.preventDefault();
          [...text].forEach((ch, k) => (inputs[k].value = ch));
          if (text.length === 4) this.joinWithCode();
          else inputs[text.length].focus();
        }
      });
    });
    $("#btn-join-go").onclick = () => this.joinWithCode();
  }

  clearCode() {
    for (const i of document.querySelectorAll("#code-inputs input")) i.value = "";
  }

  setMpStatus(text) {
    $("#mp-status").textContent = text || "";
  }
  setMpError(text) {
    $("#mp-error").textContent = text || "";
  }

  enterMultiplayer() {
    this.setMpError("");
    this.setMpStatus("");
    $("#mp-name").value = Settings.get().playerName || "";
    const box = $("#mp-rejoin");
    const s = loadSession();
    box.innerHTML = s ? `<button class="btn orange" type="button">REJOIN YOUR LAST MATCH</button>` : "";
    if (s) box.querySelector("button").onclick = () => this.rejoin(s);
  }

  playerName(fallback) {
    const n = ($("#mp-name").value || Settings.get().playerName || "").trim().slice(0, 16);
    if (n) Settings.set({ playerName: n });
    return n || fallback;
  }

  /** visibility: "public" (listed by name for anyone to join) or "private" (code only). */
  async host(visibility) {
    if (this.busy) return;
    this.busy = true;
    const errorBox = $("#host-error");
    const status = $("#host-status");
    errorBox.textContent = "";
    status.textContent = visibility === "public" ? "Creating a public game…" : "Creating a room…";
    try {
      const res = await Lobby.create(this.playerName("Player 1"), visibility);
      saveSession({ roomId: res.roomId, code: res.code, you: 0 });
      this.lobbyCode = res.code;
      await this.openLobby(res.roomId, res);
    } catch (err) {
      errorBox.textContent = err.message || "Couldn't create a room.";
      this.audio.sfx("error");
    } finally {
      this.busy = false;
      status.textContent = "";
    }
  }

  // ---------------------------------------------------------------- public games list
  startPublicList() {
    this.stopPublicList();
    $("#public-error").textContent = "";
    $("#public-list").innerHTML = `<div class="public-empty"><span class="waiting-dots">Looking for games</span></div>`;
    this.refreshPublicList();
    // Refresh while the list is on screen so new games appear and taken ones vanish.
    this.publicTimer = setInterval(() => {
      if (!document.hidden) this.refreshPublicList();
    }, 4000);
  }

  stopPublicList() {
    if (this.publicTimer) clearInterval(this.publicTimer);
    this.publicTimer = null;
  }

  async refreshPublicList(manual = false) {
    if (this.publicLoading || this.busy) return;
    this.publicLoading = true;
    if (manual) this.audio.sfx("button");
    try {
      const res = await Lobby.listPublic();
      if (this.current !== "public") return;
      $("#public-error").textContent = "";
      this.renderPublicList(res.rooms || []);
    } catch (err) {
      if (this.current !== "public") return;
      $("#public-error").textContent = err.message || "Couldn't load public games.";
      if (manual) this.audio.sfx("error");
    } finally {
      this.publicLoading = false;
    }
  }

  renderPublicList(rooms) {
    const list = $("#public-list");
    if (!rooms.length) {
      list.innerHTML = `<div class="public-empty">No public games right now.<br>Host one and wait for someone to join!</div>`;
      return;
    }
    list.innerHTML = rooms
      .map(
        (r) => `<div class="public-row">
          <span class="avatar">${esc((r.hostName || "?").charAt(0).toUpperCase())}</span>
          <span class="public-name">${esc(r.hostName)}</span>
          <button class="btn small green" type="button" data-room="${esc(r.roomId)}">JOIN</button>
        </div>`,
      )
      .join("");
    for (const b of list.querySelectorAll("[data-room]")) b.onclick = () => this.joinPublic(b.dataset.room, b);
  }

  async joinPublic(roomId, button) {
    if (this.busy) return;
    this.busy = true;
    this.audio.sfx("button");
    $("#public-error").textContent = "";
    for (const b of document.querySelectorAll("#public-list [data-room]")) b.disabled = true;
    if (button) button.textContent = "JOINING…";
    try {
      const res = await Lobby.joinPublic(roomId, this.playerName("Player 2"));
      saveSession({ roomId: res.roomId, code: null, you: res.view.you });
      this.lobbyCode = null;
      this.stopPublicList();
      await this.openLobby(res.roomId, res);
    } catch (err) {
      $("#public-error").textContent = err.message || "Couldn't join that game.";
      this.audio.sfx("error");
      this.busy = false;
      this.refreshPublicList();
      return;
    }
    this.busy = false;
  }

  async joinWithCode() {
    if (this.busy) return;
    const code = [...document.querySelectorAll("#code-inputs input")].map((i) => i.value).join("");
    const err = $("#join-error");
    if (!/^\d{4}$/.test(code)) {
      err.textContent = "Enter all 4 digits of the room code.";
      $("#code-inputs").classList.add("shake");
      setTimeout(() => $("#code-inputs").classList.remove("shake"), 500);
      return;
    }
    this.busy = true;
    err.textContent = "";
    $("#btn-join-go").disabled = true;
    $("#btn-join-go").textContent = "JOINING…";
    try {
      const res = await Lobby.join(code, this.playerName("Player 2"));
      saveSession({ roomId: res.roomId, code, you: res.view.you });
      this.lobbyCode = code;
      await this.openLobby(res.roomId, res);
    } catch (e) {
      err.textContent = e.message || "Couldn't join that room.";
      this.audio.sfx("error");
      $("#code-inputs").classList.add("shake");
      setTimeout(() => $("#code-inputs").classList.remove("shake"), 500);
      this.clearCode();
      document.querySelector("#code-inputs input").focus();
    } finally {
      this.busy = false;
      $("#btn-join-go").disabled = false;
      $("#btn-join-go").textContent = "JOIN GAME";
    }
  }

  async rejoin(session) {
    if (this.busy) return;
    this.busy = true;
    this.show("multiplayer");
    this.setMpStatus("Reconnecting…");
    try {
      const res = await Lobby.sync(session.roomId);
      const st = res.view.status;
      if (st === "cancelled" || (st === "completed" && res.view.endedBy)) {
        clearSession();
        this.setMpError(st === "cancelled" ? "That room has closed." : "That match has finished.");
        this.enterMultiplayer();
        return;
      }
      this.lobbyCode = session.code;
      await this.openLobby(session.roomId, res);
    } catch (err) {
      if (["not_in_room", "room_not_found"].includes(err.code)) clearSession();
      this.setMpError(err.code === "not_in_room" || err.code === "room_not_found" ? "Reconnection failed: that match is no longer available." : err.message);
      this.enterMultiplayer();
    } finally {
      this.busy = false;
      this.setMpStatus("");
    }
  }

  async openLobby(roomId, initial) {
    this.leaveLobby();
    const conn = new RoomConnection(roomId, initial);
    this.lobbyConn = conn;
    conn.on("view", (v) => this.onRoomView(v));
    conn.on("status", (s) => {
      if (this.current === "lobby") this.renderLobby(conn.view);
      if (s === "offline") this.toast("Connection lost. Reconnecting…", "error");
    });
    this.onRoomView(conn.view);
    try {
      await conn.connect();
    } catch (err) {
      this.toast(err.message || "Live updates unavailable; using slower updates.", "error");
    }
  }

  onRoomView(v) {
    if (!v || !this.lobbyConn) return;
    if (v.status === "cancelled") {
      clearSession();
      const conn = this.lobbyConn;
      this.lobbyConn = null;
      conn.close();
      if (this.match) this.exitMatch();
      this.show("multiplayer");
      this.setMpError(v.isHost ? "The room was closed." : "The host closed the room.");
      return;
    }
    if (v.game && (v.status === "active" || v.status === "completed")) {
      if (!this.match) this.enterOnlineMatch(v);
      return;
    }
    if (this.current !== "lobby") this.show("lobby");
    this.renderLobby(v);
  }

  renderLobby(v) {
    if (!v) return;
    const panel = $("#lobby-panel");
    const p2 = v.players[1];
    const host = v.isHost;
    const code = this.lobbyCode || "";
    const offline = this.lobbyConn && this.lobbyConn.status === "offline";
    const codeBlock = `<div class="room-code" aria-label="Room code ${esc(code.split("").join(" "))}">${[...code].map((d) => `<span>${esc(d)}</span>`).join("")}</div>
        <button class="btn small yellow" type="button" data-copy><svg class="ico"><use href="#i-copy"/></svg>COPY CODE</button>`;
    let head;
    if (host && v.isPublic)
      head = `<div class="lobby-tag public"><svg class="ico"><use href="#i-globe"/></svg>PUBLIC GAME</div>
        <div style="font-weight:900">Players can see your name in <b>Join Game → Public Game</b> and join you.</div>
        ${code ? `<div class="muted" style="font-weight:800">Or share this code with a friend:</div>${codeBlock}` : ""}`;
    else if (host)
      head = `<div class="lobby-tag private"><svg class="ico"><use href="#i-lock"/></svg>PRIVATE GAME</div>
        <div style="font-weight:900">Share this room code with your friend</div>${codeBlock}`;
    else head = `<div style="font-weight:900">${v.isPublic ? `${esc(v.players[0].name || "Player 1")}'s public game` : `Room ${esc(code)}`}</div>`;
    panel.innerHTML = `
      ${head}
      <div class="lobby-players">
        <div class="player-slot on"><span class="avatar">${esc((v.players[0].name || "1").charAt(0).toUpperCase())}</span><span>${esc(v.players[0].name || "Player 1")}</span><span><span class="dot" style="display:inline-block;vertical-align:middle"></span> PLAYER 1 CONNECTED</span></div>
        <div class="player-slot ${p2.joined ? "on" : ""}"><span class="avatar opp">${esc(p2.joined ? (p2.name || "2").charAt(0).toUpperCase() : "?")}</span><span>${esc(p2.joined ? p2.name || "Player 2" : "Empty seat")}</span><span><span class="dot" style="display:inline-block;vertical-align:middle"></span> ${p2.joined ? "PLAYER 2 CONNECTED" : "WAITING"}</span></div>
      </div>
      <div class="lobby-status">${host ? (p2.joined ? "PLAYER 2 CONNECTED!" : `<span class="waiting-dots">WAITING FOR PLAYER 2</span>`) : `<span class="waiting-dots">WAITING FOR THE HOST TO START</span>`}</div>
      ${offline ? `<div class="error-text">Connection lost. Reconnecting…</div>` : ""}
      <div class="actions" style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center">
        <button class="btn gray" type="button" data-leave>LEAVE</button>
        ${host ? `<button class="btn green" type="button" data-start ${v.canStart ? "" : "disabled"}>START GAME</button>` : ""}
      </div>`;
    const copy = panel.querySelector("[data-copy]");
    if (copy)
      copy.onclick = async () => {
        try {
          await navigator.clipboard.writeText(code);
          this.toast("Room code copied!", "good");
        } catch (e) {
          this.toast("Couldn't copy. The code is " + code);
        }
      };
    panel.querySelector("[data-leave]").onclick = async () => {
      this.audio.sfx("button");
      const conn = this.lobbyConn;
      this.leaveLobby();
      clearSession();
      this.show("multiplayer");
      if (conn) Lobby.leave(conn.roomId).catch(() => {});
    };
    const start = panel.querySelector("[data-start]");
    if (start)
      start.onclick = async () => {
        start.disabled = true;
        this.audio.sfx("button");
        try {
          const res = await Lobby.start(this.lobbyConn.roomId);
          this.lobbyConn.apply(res.version, res.view);
        } catch (err) {
          this.toast(err.message, "error");
          start.disabled = false;
        }
      };
    if (this.lastP2 === false && p2.joined && host) {
      this.audio.sfx("coin");
      banner("PLAYER 2 CONNECTED!", "", "round", 900);
    }
    if (this.lastP2 === true && !p2.joined && host) this.toast("Player 2 left the room.");
    this.lastP2 = p2.joined;
  }

  leaveLobby() {
    if (this.lobbyConn && !this.match) {
      this.lobbyConn.close();
      this.lobbyConn = null;
    }
    this.lastP2 = undefined;
  }

  async enterOnlineMatch(v) {
    const conn = this.lobbyConn;
    const fresh = v.game && v.game.round === 1 && v.game.phase === "CARD_SELECTION" && !v.game.players[v.you].submitted;
    this.match = new RemoteMatch(conn);
    if (fresh) {
      this.audio.sfx("turn");
      await countdown((n) => this.audio.sfx(n === "GO!" ? "combo" : "button"));
    }
    if (!this.match || this.match.conn !== conn) return;
    this.show("game");
    this.audio.playMusic("game");
    this.board.mount(this.match);
    // The board owns the connection from here; the lobby must not close it.
    this.lobbyConn = null;
    const offEnd = conn.on("view", (nv) => {
      if (nv.status === "cancelled") {
        offEnd();
        this.toast("The room was closed.", "error");
      }
    });
  }

  // ================================================================== collection
  initCollection() {
    const tabs = [
      ["all", "All"],
      ["good", "Good"],
      ["bad", "Bad"],
      ["neutral", "Neutral"],
      ["weapon", "Weapons"],
      ["powerup", "Power-Ups"],
      ["coin", "Coins"],
      ["location", "Locations"],
      ["backs", "Card Backs"],
    ];
    const box = $("#coll-tabs");
    box.innerHTML = tabs.map(([k, l]) => `<button class="tab" type="button" data-tab="${k}">${l}</button>`).join("");
    box.onclick = (e) => {
      const b = e.target.closest("[data-tab]");
      if (b) {
        this.audio.sfx("button");
        this.renderCollection(b.dataset.tab);
      }
    };
    const counts = { character: 0, powerup: 0, coin: 0 };
    for (const c of this.db.cardList) counts[c.deck] += c.quantity;
    $("#coll-summary").textContent = `${counts.character} Character cards · ${counts.powerup} Power-Up cards · ${counts.coin} Coin cards · ${this.db.locationList.length} Locations`;
    $("#coll-grid").onclick = (e) => {
      const b = e.target.closest("[data-card]");
      if (!b) return;
      const def = this.db.cards[b.dataset.card] || this.db.locations[b.dataset.card];
      if (def) this.openCardModal(def);
    };
  }

  renderCollection(tab) {
    for (const b of document.querySelectorAll("#coll-tabs .tab")) b.classList.toggle("on", b.dataset.tab === tab);
    const grid = $("#coll-grid");
    let items = [];
    if (tab === "backs") {
      grid.innerHTML = [
        ["Character card back", this.db.backs.character],
        ["Power-Up card back", this.db.backs.powerup],
        ["Coin card back", this.db.backs.coin],
        ["Location card back", this.db.locationBack],
      ]
        .map(([label, src]) => `<div class="coll-card" title="${esc(label)}"><img src="${encodeURI(src)}" alt="${esc(label)}" loading="lazy"></div>`)
        .join("");
      return;
    }
    if (tab === "location") items = this.db.locationList;
    else if (tab === "all") items = [...this.db.cardList, ...this.db.locationList];
    else if (tab === "powerup") items = this.db.cardList.filter((c) => c.deck === "powerup");
    else if (tab === "coin") items = this.db.cardList.filter((c) => c.deck === "coin");
    else items = this.db.cardList.filter((c) => (c.subcategory || "").toLowerCase() === tab && c.deck === "character");
    grid.innerHTML = items
      .map((c) => `<button class="coll-card" type="button" data-card="${c.id}" aria-label="${esc(c.name)}"><img src="${encodeURI(c.art)}" alt="" loading="lazy">${c.quantity > 1 ? `<span class="qty">x${c.quantity}</span>` : ""}</button>`)
      .join("");
  }

  // ================================================================== settings
  renderSettings() {
    const s = Settings.get();
    const panel = $("#settings-panel");
    const seg = (key, opts) => `<div class="seg" data-seg="${key}">${opts.map(([v, l]) => `<button type="button" data-v="${v}" class="${s[key] === v ? "on" : ""}">${l}</button>`).join("")}</div>`;
    const sw = (key) => `<button class="switch" type="button" role="switch" data-sw="${key}" aria-checked="${s[key] ? "true" : "false"}"></button>`;
    panel.innerHTML = `
      <div class="setting"><span>Music volume</span><input type="range" min="0" max="1" step="0.05" value="${s.musicVolume}" data-range="musicVolume" aria-label="Music volume"></div>
      <div class="setting"><span>Sound effects volume</span><input type="range" min="0" max="1" step="0.05" value="${s.sfxVolume}" data-range="sfxVolume" aria-label="Sound effects volume"></div>
      <div class="setting"><span>Mute all sound</span>${sw("muted")}</div>
      <div class="setting"><span>Built-in sound effects</span>${sw("synthSfx")}<small>Plays simple beeps for any sound without a file in the audio folder.</small></div>
      <div class="setting"><span>Animation speed</span>${seg("animSpeed", [["slow", "Slow"], ["normal", "Normal"], ["fast", "Fast"]])}</div>
      <div class="setting"><span>Computer difficulty</span>${seg("aiDifficulty", [["easy", "Easy"], ["medium", "Medium"], ["hard", "Hard"]])}</div>
      <div class="setting"><span>Computer speed</span>${seg("aiDelay", [["fast", "Fast"], ["normal", "Normal"], ["slow", "Slow"]])}<small>How long the computer pauses before each reveal and choice.</small></div>
      <div class="setting"><span>Show Coin Power badges</span>${sw("showBadges")}<small>The gold number on each card shows its current Coin Power.</small></div>
      <div class="setting"><span>Animated background</span>${sw("backgroundMotion")}</div>
      <div class="setting"><span>Particle effects</span>${sw("particles")}</div>
      <div class="setting"><span>Full screen when the game starts</span>${sw("autoFullscreen")}</div>
      <div class="setting"><span>Your name</span><input type="text" maxlength="16" value="${esc(s.playerName)}" data-text="playerName" style="border:3px solid var(--ink);border-radius:10px;padding:6px 10px;font-weight:800;width:min(200px,40vw);user-select:text" aria-label="Your name"></div>
      <div class="actions" style="display:flex;justify-content:center"><button class="btn small gray" type="button" data-reset>RESET TO DEFAULTS</button></div>`;
    panel.querySelectorAll("[data-range]").forEach((r) => (r.oninput = () => Settings.set({ [r.dataset.range]: Number(r.value) })));
    panel.querySelectorAll("[data-range]").forEach((r) => (r.onchange = () => this.audio.sfx("coin")));
    panel.querySelectorAll("[data-sw]").forEach(
      (b) =>
        (b.onclick = () => {
          const k = b.dataset.sw;
          Settings.set({ [k]: !Settings.get()[k] });
          b.setAttribute("aria-checked", Settings.get()[k] ? "true" : "false");
          this.audio.sfx("button");
        }),
    );
    panel.querySelectorAll("[data-seg]").forEach(
      (g) =>
        (g.onclick = (e) => {
          const b = e.target.closest("button");
          if (!b) return;
          Settings.set({ [g.dataset.seg]: b.dataset.v });
          g.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
          if (g.dataset.seg === "aiDifficulty") this.difficulty = b.dataset.v;
          this.audio.sfx("button");
        }),
    );
    panel.querySelector("[data-text]").onchange = (e) => Settings.set({ playerName: e.target.value.trim().slice(0, 16) });
    panel.querySelector("[data-reset]").onclick = () => {
      Settings.reset();
      this.difficulty = Settings.get().aiDifficulty;
      this.renderSettings();
      this.toast("Settings reset", "good");
    };
  }
}
