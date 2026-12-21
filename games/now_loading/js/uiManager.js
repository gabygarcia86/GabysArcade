/*
 * Everything in the DOM: screens, the game grid with search/filter/sort, settings, statistics,
 * the leaderboard, the intro card with its device-specific control guide, the HUD and results.
 */
import { GAMES, CATEGORIES, SECRET_GAME, byId, catOf } from "./registry.js";
import { iconURL } from "./icons.js";
import { fmt, formatLong } from "./scoreManager.js";
import { QUIPS, PAUSE_QUIPS, CREATOR_NOTE, pickOne } from "./messages.js";
import * as LB from "./leaderboard.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export class UIManager {
  constructor({ save, input, audio }) {
    this.save = save;
    this.input = input;
    this.audio = audio;
    this.current = "boot";
    this.history = [];
    this.hudCache = {};
    this.bannerTimer = 0;
    this.boardTab = "endless";
    this.boardGame = 1;
  }

  // ------------------------------------------------------------ screens
  show(id, { remember = true } = {}) {
    if (remember && this.current && this.current !== id && !["boot", "play", "results", "intro"].includes(this.current)) this.history.push(this.current);
    if (this.history.length > 8) this.history.shift();
    for (const s of document.querySelectorAll(".screen")) s.classList.toggle("active", s.id === `scr-${id}`);
    this.current = id;
    if (id === "menu") {
      this.history.length = 0;
      this.refreshMenu();
    }
    // move keyboard focus into the new screen
    requestAnimationFrame(() => {
      if (id === "play") {
        document.activeElement?.blur?.();
        $("game").focus({ preventScroll: true });
        return;
      }
      const el = $(`scr-${id}`)?.querySelector("[data-autofocus], .btn.glow, .menu-btn, .card, .btn");
      el?.focus({ preventScroll: true });
    });
  }
  back() {
    const prev = this.history.pop();
    this.show(prev || "menu", { remember: false });
  }

  toast(msg, warn = false) {
    const t = document.createElement("div");
    t.className = `toast${warn ? " warn" : ""}`;
    t.textContent = msg;
    $("toasts").appendChild(t);
    setTimeout(() => t.remove(), 3200);
  }

  confirm(textStr, yes = "Yes", no = "Cancel") {
    return new Promise((resolve) => {
      $("confirm-text").textContent = textStr;
      $("confirm-yes").textContent = yes;
      $("confirm-no").textContent = no;
      $("confirm").hidden = false;
      $("confirm-no").focus();
      const done = (v) => {
        $("confirm").hidden = true;
        $("confirm-yes").onclick = $("confirm-no").onclick = null;
        resolve(v);
      };
      $("confirm-yes").onclick = () => done(true);
      $("confirm-no").onclick = () => done(false);
    });
  }

  banner(str, color) {
    const b = $("game-banner");
    b.textContent = str;
    b.style.borderColor = color || "";
    b.style.color = color || "";
    b.classList.add("show");
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => b.classList.remove("show"), 1800);
  }
  clearBanner() {
    clearTimeout(this.bannerTimer);
    $("game-banner").classList.remove("show");
  }
  countdown(html) {
    $("countdown").innerHTML = html ? `<span>${html}</span>` : "";
  }

  // ------------------------------------------------------------ main menu
  refreshMenu() {
    const done = this.save.completedCount();
    $("select-sub").textContent = `${done} / 50 completed`;
    const pa = this.save.data.playAll;
    $("play-all-sub").textContent = pa ? `Continue: game ${pa.idx + 1} of 50 · ${fmt(pa.total)} pts · ${"♥".repeat(pa.lives)}` : "All 50 games in order";
    const st = this.save.data.stats;
    $("endless-sub").textContent = st.endlessBestStreak ? `Best streak: ${st.endlessBestStreak}` : "How long can you load?";
    $("menu-quip").textContent = pickOne(QUIPS);
  }
  setMuteLabel(muted) {
    for (const el of document.querySelectorAll(".mute-label")) el.textContent = muted ? "🔇 Sound off" : "🔊 Sound on";
  }

  // ------------------------------------------------------------ game grid
  initGrid(onPick) {
    this.onPick = onPick;
    const cat = $("f-cat");
    for (const [id, c] of Object.entries(CATEGORIES)) {
      const o = document.createElement("option");
      o.value = id;
      o.textContent = c.name;
      cat.appendChild(o);
    }
    for (const id of ["f-search", "f-cat", "f-status", "f-sort"]) $(id).addEventListener("input", () => this.renderGrid());
    $("game-grid").addEventListener("click", (e) => {
      const card = e.target.closest(".card");
      if (card) this.onPick(byId[card.dataset.id]);
    });
    arrowNav($("game-grid"), ".card");
    arrowNav(document.querySelector(".menu-grid"), ".menu-btn");
  }

  renderGrid() {
    const q = $("f-search").value.trim().toLowerCase();
    const cat = $("f-cat").value;
    const status = $("f-status").value;
    const sort = $("f-sort").value;
    let list = GAMES.filter((g) => {
      if (cat && g.cat !== cat) return false;
      if (q && !(`${g.name} ${g.desc} ${CATEGORIES[g.cat].name}`.toLowerCase().includes(q) || String(g.n) === q)) return false;
      const rec = this.save.game(g.id);
      if (status === "done" && !rec.wins) return false;
      if (status === "todo" && rec.wins) return false;
      return true;
    });
    const best = (g) => this.save.game(g.id).best;
    if (sort === "az") list.sort((a, b) => a.name.localeCompare(b.name));
    else if (sort === "diff") list.sort((a, b) => a.diff - b.diff || a.n - b.n);
    else if (sort === "diff-desc") list.sort((a, b) => b.diff - a.diff || a.n - b.n);
    else if (sort === "best") list.sort((a, b) => best(b) - best(a) || a.n - b.n);
    else list.sort((a, b) => a.n - b.n);
    // the secret game 51 appears last, once all 50 are done (hidden when a category is picked)
    if (this.save.secretUnlocked() && !cat) {
      const s = SECRET_GAME;
      const rec = this.save.game(s.id);
      const match = !q || `${s.name} ${s.desc} secret`.toLowerCase().includes(q) || String(s.n) === q;
      if (match && !(status === "done" && !rec.wins) && !(status === "todo" && rec.wins)) list.push(s);
    }
    const grid = $("game-grid");
    grid.innerHTML = list.map((g) => this.cardHTML(g)).join("");
    $("grid-empty").hidden = list.length > 0;
    $("select-count").textContent = `${this.save.completedCount()} / 50 completed`;
  }

  cardHTML(g) {
    const rec = this.save.game(g.id);
    const c = catOf(g);
    const diff = "●".repeat(g.diff) + `<span>${"●".repeat(5 - g.diff)}</span>`;
    const done = rec.wins ? `<span class="c-done${rec.perfect ? " perfect" : ""}">${rec.perfect ? "★ PERFECT" : "✓ DONE"}</span>` : "";
    return `<button class="card" role="listitem" type="button" data-id="${g.id}" style="--cat:${c.color}" aria-label="${esc(`${g.n}. ${g.name}. ${c.name}. Difficulty ${g.diff} of 5. ${rec.wins ? "Completed." : "Not completed."} Best ${rec.best}`)}">
      <img src="${iconURL(g)}" alt="" width="64" height="64" loading="lazy">
      <span class="c-num">#${String(g.n).padStart(2, "0")} · ${esc(c.short)}</span>
      <span class="c-name">${esc(g.name)}</span>
      <p class="c-desc">${esc(g.desc)}</p>
      <span class="c-foot"><span class="diff" title="Difficulty">${diff}</span><span class="c-best">Best <b>${fmt(rec.best)}</b></span></span>
      ${done}
    </button>`;
  }

  // ------------------------------------------------------------ settings
  bindSettings(onChange) {
    const s = this.save.settings;
    for (const el of document.querySelectorAll("[data-set]")) {
      const key = el.dataset.set;
      el.addEventListener("input", () => {
        if (el.type === "checkbox") s[key] = el.checked;
        else if (el.type === "range") s[key] = Number(el.value) / 100;
        else s[key] = el.value;
        this.syncSettings();
        onChange(key);
      });
    }
    this.syncSettings();
  }
  syncSettings() {
    const s = this.save.settings;
    for (const el of document.querySelectorAll("[data-set]")) {
      const v = s[el.dataset.set];
      if (el.type === "checkbox") el.checked = !!v;
      else if (el.type === "range") el.value = Math.round(v * 100);
      else el.value = v;
    }
    document.documentElement.classList.toggle("reduce-motion", !!s.reducedMotion);
    // the prize for the secret game 51
    const prize = this.save.prizeUnlocked();
    $("gold-row").hidden = !prize;
    document.documentElement.classList.toggle("gold-bars", prize && s.goldBars !== false);
    this.setMuteLabel(s.muted);
  }

  // ------------------------------------------------------------ prize (secret game 51)
  noteHTML() {
    const n = CREATOR_NOTE;
    return `<h3>${esc(n.title)}</h3>${n.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("")}<p class="sig">${esc(n.signature)}</p>`;
  }
  renderPrize() {
    $("prize-note").innerHTML = this.noteHTML();
  }
  renderCreditsNote() {
    const box = $("credits-note");
    box.hidden = !this.save.prizeUnlocked();
    box.innerHTML = box.hidden ? "" : this.noteHTML();
  }

  // ------------------------------------------------------------ statistics
  renderStats() {
    const st = this.save.data.stats;
    const done = this.save.completedCount();
    const games = Object.entries(this.save.data.games);
    const fav = games.sort((a, b) => b[1].plays - a[1].plays)[0];
    const perfectGames = this.save.perfectCount();
    const cells = [
      [`Completion`, `${done} / 50`, true, done / 50],
      ["Games played", fmt(st.played)],
      ["Games completed", fmt(st.completed)],
      ["Perfect runs", fmt(st.perfect)],
      ["Games with a perfect", `${perfectGames} / 50`],
      ["Longest win streak", fmt(st.longestStreak)],
      ["Current streak", fmt(st.streak)],
      ["Total playtime", formatLong(st.playtime)],
      ["Lifetime points", fmt(st.totalScore)],
      ["Endless best streak", fmt(st.endlessBestStreak)],
      ["Endless best score", fmt(st.endlessBestScore)],
      ["Challenges won", fmt(st.challengesWon)],
      ["Challenge best", fmt(st.challengeBest)],
      ["Challenge best time", st.challengeBestTime ? formatLong(st.challengeBestTime) : "—"],
      ["Play All best", fmt(st.playAllBest)],
      ["Play All finished", fmt(st.playAllFinished)],
      ["Most played", fav ? `${byId[fav[0]]?.name || "?"}` : "—"],
    ];
    $("stats-body").innerHTML = cells
      .map(([k, v, wide, bar]) => `<div class="stat${wide ? " wide" : ""}"><small>${esc(k)}</small><b>${esc(v)}</b>${bar !== undefined ? `<div class="bar"><i style="width:${Math.round(bar * 100)}%"></i></div>` : ""}</div>`)
      .join("");
  }

  // ------------------------------------------------------------ leaderboard
  initBoard() {
    const tabs = $("board-tabs");
    const all = [...LB.RUN_BOARDS, { id: "games", label: "Mini-Games" }];
    tabs.innerHTML = all.map((b) => `<button class="btn tab" role="tab" type="button" data-tab="${b.id}" aria-selected="false">${b.label}</button>`).join("");
    tabs.addEventListener("click", (e) => {
      const b = e.target.closest("[data-tab]");
      if (!b) return;
      this.audio.sfx("click");
      this.boardTab = b.dataset.tab;
      this.loadBoard();
    });
    const sel = $("board-game");
    sel.innerHTML = GAMES.map((g) => `<option value="${g.n}">#${g.n} ${esc(g.name)}</option>`).join("");
    sel.addEventListener("input", () => {
      this.boardGame = Number(sel.value);
      this.loadBoard();
    });
  }
  openBoard(tab, gameNum) {
    if (tab) this.boardTab = tab;
    if (gameNum) this.boardGame = gameNum;
    this.loadBoard();
  }
  async loadBoard() {
    for (const b of document.querySelectorAll("#board-tabs [data-tab]")) b.setAttribute("aria-selected", String(b.dataset.tab === this.boardTab));
    const isGames = this.boardTab === "games";
    $("board-game").hidden = !isGames;
    $("board-game").value = String(this.boardGame);
    const board = isGames ? LB.gameBoard(this.boardGame) : this.boardTab;
    const list = $("board-list");
    const token = (this.boardToken = Symbol());
    list.innerHTML = `<p class="board-msg">Loading the leaderboard... (of course)</p>`;
    try {
      const rows = await LB.topScores(board);
      if (token !== this.boardToken) return;
      list.innerHTML = boardRows(rows, null, board);
    } catch (e) {
      if (token !== this.boardToken) return;
      list.innerHTML = `<p class="board-msg">Couldn't reach the leaderboard. Connection lost... how fitting. Try again later.</p>`;
    }
  }

  // ------------------------------------------------------------ intro + control guide
  renderIntro(meta, runLine) {
    this.introMeta = meta;
    const c = catOf(meta);
    $("intro-icon").src = iconURL(meta);
    $("intro-meta").textContent = `#${String(meta.n).padStart(2, "0")} · ${c.name} · ${"●".repeat(meta.diff)}${"○".repeat(5 - meta.diff)}`;
    $("intro-meta").style.color = c.color;
    $("intro-name").textContent = meta.name;
    $("intro-run").textContent = runLine || "";
    $("intro-run").hidden = !runLine;
    $("intro-text").textContent = `“${meta.intro}”`;
    $("intro-goal").textContent = meta.goal;
    $("intro-status").textContent = "";
    this.renderControls(meta);
    const portraitPhone = this.input.lastType === "touch" && window.innerHeight > window.innerWidth && Math.min(innerWidth, innerHeight) < 600;
    $("intro-rotate").hidden = !(meta.land && portraitPhone);
  }
  controlLines(meta) {
    const t = this.input.lastType;
    if (t === "touch") return [["👆", meta.ctl.touch]];
    const lines = [];
    if (t === "keyboard") {
      lines.push(["⌨", meta.ctl.keys], ["🖱", meta.ctl.mouse]);
    } else lines.push(["🖱", meta.ctl.mouse], ["⌨", meta.ctl.keys]);
    lines.push(["⏸", "P or ESC pauses."]);
    return lines;
  }
  renderControls(meta) {
    const lines = this.controlLines(meta);
    const t = this.input.lastType;
    $("intro-ctl-title").textContent = t === "touch" ? "Touch controls" : t === "keyboard" ? "Keyboard controls" : "Mouse & keyboard controls";
    const html = lines.map(([d, s]) => `<li data-dev="${d}">${esc(s)}</li>`).join("");
    $("intro-ctl").innerHTML = html;
    $("pause-ctl").innerHTML = html;
  }

  // ------------------------------------------------------------ HUD
  hudSetup(meta, sub) {
    $("hud-num").textContent = sub || `#${String(meta.n).padStart(2, "0")}`;
    $("hud-name").textContent = meta.name;
    this.hudCache = {};
  }
  hudUpdate(g) {
    const c = this.hudCache;
    const score = fmt(g.score);
    if (c.score !== score) {
      $("hud-score").textContent = score;
      c.score = score;
    }
    const tl = g.timeLeft;
    const tstr = tl == null ? "" : tl < 10 ? tl.toFixed(1) : String(Math.ceil(tl));
    if (c.t !== tstr) {
      const el = $("hud-timer");
      el.hidden = tl == null;
      el.textContent = `⏱ ${tstr}`;
      el.classList.toggle("low", tl != null && tl < 5);
      c.t = tstr;
    }
    const p = g.progress == null ? null : Math.round(Math.max(0, Math.min(1, g.progress)) * 100);
    if (c.p !== p) {
      $("hud-progress-wrap").hidden = p == null;
      if (p != null) {
        $("hud-progress").style.width = `${p}%`;
        $("hud-progress-txt").textContent = `${p}%`;
      }
      c.p = p;
    }
    const lives = g.lives == null ? null : Math.max(0, g.lives);
    const lkey = lives == null ? null : `${lives}/${g.maxLives || lives}`;
    if (c.l !== lkey) {
      $("hud-lives").hidden = lives == null;
      if (lives != null) {
        const max = Math.max(lives, g.maxLives || lives);
        $("hud-lives").textContent = "♥".repeat(lives) + "♡".repeat(Math.max(0, max - lives));
        $("hud-lives").setAttribute("aria-label", `${lives} lives`);
      }
      c.l = lkey;
    }
    if (c.s !== g.status) {
      $("hud-status").hidden = !g.status;
      $("hud-status").textContent = g.status || "";
      c.s = g.status;
    }
  }

  pauseQuip() {
    $("pause-quip").textContent = pickOne(PAUSE_QUIPS);
  }

  // ------------------------------------------------------------ results
  /**
   * d: { meta, won, title, kicker, msg, total, lines, newBest, run (html), submit: { board, score, games, streak, title } | null, actions: [{ label, cls, fn }] }
   */
  renderResults(d) {
    const card = $("results-card");
    card.classList.toggle("win", !!d.won);
    card.classList.toggle("lose", !d.won);
    card.classList.toggle("plain", !!d.plain); // just the title and buttons (secret game 51)
    $("res-kicker").textContent = d.kicker || "";
    $("res-title").textContent = d.title;
    $("res-msg").textContent = d.msg || "";
    $("res-icon").src = iconURL(d.meta);
    $("res-total").textContent = fmt(d.total);
    $("res-best").hidden = !d.newBest;
    $("res-lines").innerHTML = (d.lines || []).map(([k, v], i) => `<li style="animation-delay:${i * 0.07}s"><span>${esc(k)}</span><b>+${fmt(v)}</b></li>`).join("");
    $("res-run").hidden = !d.run;
    $("res-run").innerHTML = d.run || "";
    this.setupSubmit(d.submit);
    const acts = $("res-actions");
    acts.replaceChildren();
    d.actions.forEach((a, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `btn ${a.cls || ""}`;
      b.textContent = a.label;
      if (i === 0) b.dataset.autofocus = "";
      b.addEventListener("click", () => {
        this.audio.sfx("click");
        a.fn();
      });
      acts.appendChild(b);
    });
    arrowNav(acts, ".btn");
  }

  setupSubmit(sub) {
    const box = $("res-submit");
    box.hidden = !sub || !(sub.score > 0);
    if (box.hidden) return;
    this.submitInfo = sub;
    this.submitted = false;
    $("res-submit-title").textContent = sub.title || "Submit your score";
    $("submit-name").value = LB.loadName();
    $("submit-btn").disabled = false;
    $("submit-name").disabled = false;
    $("submit-status").textContent = "";
    $("res-board").innerHTML = "";
    $("res-view-board").hidden = false;
    if (!this.submitBound) {
      this.submitBound = true;
      $("submit-form").addEventListener("submit", (e) => {
        e.preventDefault();
        this.doSubmit();
      });
      $("res-view-board").addEventListener("click", () => this.showMiniBoard(null));
    }
  }
  async doSubmit() {
    if (this.submitted) return;
    const info = this.submitInfo;
    const name = LB.cleanName($("submit-name").value);
    if (!name) {
      $("submit-status").textContent = "Type a name first (up to 16 characters).";
      $("submit-name").focus();
      return;
    }
    LB.saveName(name);
    $("submit-name").blur(); // closes the phone keyboard
    $("submit-btn").disabled = true;
    $("submit-status").textContent = "Uploading score... please wait (we know, we know).";
    try {
      await LB.submitScore({ name, board: info.board, score: info.score, games: info.games, streak: info.streak });
      this.submitted = true;
      $("submit-name").disabled = true;
      $("submit-status").textContent = "Score submitted! 100% uploaded.";
      this.audio.sfx("coin");
      this.showMiniBoard({ name, score: Math.round(info.score) });
    } catch (e) {
      $("submit-btn").disabled = false;
      $("submit-status").textContent = "Upload failed: the leaderboard couldn't be reached. Check your connection and try again.";
    }
  }
  async showMiniBoard(me) {
    const el = $("res-board");
    $("res-view-board").hidden = true;
    el.innerHTML = `<p class="board-msg">Loading top 10...</p>`;
    try {
      const rows = await LB.topScores(this.submitInfo.board);
      el.innerHTML = boardRows(rows, me, this.submitInfo.board);
    } catch (e) {
      el.innerHTML = `<p class="board-msg">Couldn't load the leaderboard right now.</p>`;
      $("res-view-board").hidden = false;
    }
  }
}

function boardRows(rows, me, board) {
  if (!rows.length) return `<p class="board-msg">No scores yet. Be the first to finish loading!</p>`;
  let marked = false;
  return rows
    .map((r, i) => {
      const isMe = !marked && me && r.name === me.name && r.score === me.score;
      if (isMe) marked = true;
      const detail = board === "endless" ? `${r.games} games · best streak ${r.streak}` : board.startsWith("game_") ? new Date(r.at).toLocaleDateString() : `${r.games} games cleared`;
      return `<div class="board-row${isMe ? " me" : ""}"><span class="rk">${i + 1}</span><span class="nm">${esc(r.name)}<small>${esc(detail)}</small></span><span class="sc">${fmt(r.score)}</span></div>`;
    })
    .join("");
}

// Arrow-key navigation between buttons inside a container (menus, the grid, action rows).
function arrowNav(container, selector) {
  if (!container || container.dataset.nav) return;
  container.dataset.nav = "1";
  container.addEventListener("keydown", (e) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    const items = [...container.querySelectorAll(selector)].filter((el) => el.offsetParent);
    const i = items.indexOf(document.activeElement);
    if (i < 0) return;
    let j = i;
    if (e.key === "ArrowLeft") j = i - 1;
    else if (e.key === "ArrowRight") j = i + 1;
    else {
      // nearest item in the row above or below
      const r0 = items[i].getBoundingClientRect();
      const cx = r0.left + r0.width / 2;
      const dir = e.key === "ArrowUp" ? -1 : 1;
      let best = -1;
      let bestScore = Infinity;
      items.forEach((el, k) => {
        const r = el.getBoundingClientRect();
        const dy = (r.top - r0.top) * dir;
        if (dy < 4) return;
        const score = dy * 4 + Math.abs(r.left + r.width / 2 - cx);
        if (score < bestScore) {
          bestScore = score;
          best = k;
        }
      });
      j = best;
    }
    if (j >= 0 && j < items.length) {
      e.preventDefault();
      items[j].focus();
      items[j].scrollIntoView({ block: "nearest" });
    }
  });
}
