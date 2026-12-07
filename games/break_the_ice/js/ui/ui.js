/*
 * Everything in the DOM: screens and their back-stack, the HUD, floating popups,
 * banners, speech bubbles, toasts, the menus' contents, results and modal cards.
 * The UI never changes game state itself; buttons are reported to `onAction`.
 */
import { ICE_TYPES, TYPE_ORDER } from "../game/iceTypes.js";
import { SKINS, REGULAR, LEGENDARY, unlockProgress, progressText, nextSkin } from "../game/skins.js";
import { CHALLENGES, objectiveText } from "../game/levels.js";
import { PICKUPS, PICKUP_ORDER } from "../game/pickups.js";
import { HAZARDS, HAZARD_ORDER } from "../game/hazards.js";

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];
const MODALS = new Set(["newice", "tutorial", "gyro-prompt", "confirm"]);

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function esc(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

export class UI {
  constructor({ onAction }) {
    this.onAction = onAction;
    this.current = "loading";
    this.stack = [];
    this.modal = null;
    this.modalQueue = [];
    this.thumbs = { ice: {}, skins: {}, extras: {} };
    this.hud = {
      root: $("#hud"),
      mode: $("#hud-mode"),
      objective: $("#hud-objective"),
      score: $("#hud-score"),
      combo: $("#hud-combo"),
      comboX: $("#hud-combo-x"),
      comboBar: $("#hud-combo-bar"),
      actions: $("#hud-actions"),
      blocks: $("#hud-blocks"),
      time: $("#hud-time"),
      hint: $("#hud-hint"),
      calibrate: $("#hud-calibrate"),
      boost: $("#hud-boost"),
      boostTime: $("#hud-boost-time"),
      boostBar: $("#hud-boost-bar"),
    };
    this.last = {};
    this.hintTimer = 0;
    this.shownScore = 0;
    document.addEventListener("click", (e) => {
      const el = e.target.closest("[data-action]");
      if (!el || el.disabled) return;
      e.preventDefault();
      this.onAction(el.dataset.action, el);
    });
  }

  // ================================================================ screens
  show(id, { push = true } = {}) {
    if (MODALS.has(id)) throw new Error("use openModal for " + id);
    if (push && this.current && this.current !== id && this.current !== "loading") this.stack.push(this.current);
    for (const el of $$(".screen:not(.modal)")) el.classList.toggle("active", el.id === id);
    this.current = id;
    const first = $(`#${id} [data-action]:not([data-action="back"])`);
    if (first && matchMedia("(pointer: fine)").matches) first.focus({ preventScroll: true });
  }

  // Leave every screen (gameplay is showing).
  hideScreens() {
    for (const el of $$(".screen:not(.modal)")) el.classList.remove("active");
    this.current = null;
    this.stack = [];
  }

  back() {
    const prev = this.stack.pop();
    if (prev) this.show(prev, { push: false });
    return prev || null;
  }

  resetStack(base = "menu") {
    this.stack = [];
    this.show(base, { push: false });
  }

  // Modal cards queue up so two never fight over the screen.
  openModal(id, setup, onClose) {
    const entry = { id, setup, onClose };
    if (this.modal) {
      this.modalQueue.push(entry);
      return;
    }
    this.modal = entry;
    setup?.();
    $(`#${id}`).classList.add("active");
  }

  closeModal(result) {
    const m = this.modal;
    if (!m) return;
    $(`#${m.id}`).classList.remove("active");
    this.modal = null;
    m.onClose?.(result);
    const next = this.modalQueue.shift();
    if (next) this.openModal(next.id, next.setup, next.onClose);
  }

  confirm(title, text) {
    return new Promise((resolve) => {
      this.openModal(
        "confirm",
        () => {
          $("#confirm-title").textContent = title;
          $("#confirm-text").textContent = text;
        },
        resolve,
      );
    });
  }

  // ================================================================ loading
  setLoading(fraction, text) {
    $("#load-bar").style.width = `${Math.round(fraction * 100)}%`;
    if (text) $("#load-text").textContent = text;
  }

  showTapToStart(onStart) {
    const btn = $("#tap-start");
    btn.hidden = false;
    $("#load-text").textContent = "Ready!";
    btn.focus({ preventScroll: true });
    btn.addEventListener("click", onStart, { once: true });
  }

  // ================================================================ HUD
  showHud(on) {
    this.hud.root.hidden = !on;
    if (on) {
      this.last = {};
      this.hint(null);
    }
  }

  updateHud(s) {
    if (!s) return;
    const h = this.hud;
    const L = this.last;
    if (L.mode !== s.mode) h.mode.textContent = L.mode = s.mode;
    if (L.score !== s.score) {
      h.score.textContent = s.score.toLocaleString();
      L.score = s.score;
    }
    const comboOn = s.combo >= 2;
    if (L.comboOn !== comboOn) h.combo.hidden = !(L.comboOn = comboOn);
    if (comboOn) {
      if (L.mult !== s.mult) h.comboX.textContent = `COMBO x${(L.mult = s.mult)}`;
      h.comboBar.style.transform = `scaleX(${Math.max(0, Math.min(1, s.comboFrac)).toFixed(3)})`;
    }
    const act = s.actions === Infinity ? "∞" : String(s.actions);
    if (L.actions !== act) {
      h.actions.textContent = L.actions = act;
      h.actions.parentElement.classList.toggle("low", s.actions !== Infinity && s.actions <= 2);
    }
    if (L.blocks !== s.blocks) h.blocks.textContent = L.blocks = s.blocks;
    const t = formatTime(s.countdown ? Math.ceil(s.time) : s.time);
    if (L.time !== t) {
      h.time.textContent = L.time = t;
      h.time.parentElement.classList.toggle("low", s.countdown && s.time <= 10);
    }
    const objText = s.objective ? s.objective.text : "";
    if (L.obj !== objText) {
      L.obj = objText;
      h.objective.hidden = !s.objective;
      h.objective.textContent = objText;
    }
    if (s.objective) h.objective.classList.toggle("met", s.objective.met);
    if (L.cal !== s.showCalibrate) h.calibrate.hidden = !(L.cal = s.showCalibrate);
    const boostOn = s.boost > 0;
    if (L.boostOn !== boostOn) h.boost.hidden = !(L.boostOn = boostOn);
    if (boostOn) {
      const secs = `${Math.ceil(s.boost)}s`;
      if (L.boostSecs !== secs) h.boostTime.textContent = L.boostSecs = secs;
      h.boostBar.style.transform = `scaleX(${Math.max(0, Math.min(1, s.boostFrac)).toFixed(3)})`;
    }
  }

  bumpScore() {
    const el = this.hud.score;
    el.classList.remove("bump");
    void el.offsetWidth;
    el.classList.add("bump");
  }

  flashChip(which) {
    const el = (which === "actions" ? this.hud.actions : this.hud.blocks).parentElement;
    el.classList.remove("shake");
    void el.offsetWidth;
    el.classList.add("shake");
  }

  // A short instruction line near the bottom. `duration` in seconds; null text hides it.
  hint(text, duration = 2.5) {
    const el = this.hud.hint;
    clearTimeout(this.hintTimer);
    if (!text) {
      el.hidden = true;
      return;
    }
    if (el.textContent !== text) el.textContent = text;
    el.hidden = false;
    this.hintTimer = setTimeout(() => (el.hidden = true), duration * 1000);
  }

  // ================================================================ floating text
  banner(title, sub = "", cls = "") {
    const wrap = $("#banner");
    wrap.innerHTML = "";
    const b = document.createElement("div");
    b.className = `b ${cls}`;
    b.textContent = title;
    if (sub) {
      const s = document.createElement("small");
      s.textContent = sub;
      b.appendChild(s);
    }
    wrap.appendChild(b);
    setTimeout(() => b.remove(), 1700);
  }

  popup(text, x, y, cls = "") {
    const el = document.createElement("div");
    el.className = `popup ${cls}`;
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    $("#popups").appendChild(el);
    setTimeout(() => el.remove(), 1200);
  }

  // A speech bubble over Pebble. A duration over 1.4 s (for jokes) keeps it up longer
  // and lets it wrap. `front` lifts it above the menu screens (Pebble's menu antics).
  bubble(text, x, y, dur = 1.4, { front = false } = {}) {
    for (const old of $$(".bubble")) old.remove();
    const el = document.createElement("div");
    el.className = (dur > 1.4 ? "bubble long" : "bubble") + (front ? " front" : "");
    el.textContent = text;
    // keep wide bubbles on screen
    const half = dur > 1.4 ? 120 : 0;
    el.style.left = `${Math.min(window.innerWidth - half - 8, Math.max(half + 8, x))}px`;
    el.style.top = `${Math.max(40, y)}px`;
    if (dur > 1.4) el.style.animationDuration = `${dur}s`;
    (front ? document.body : $("#popups")).appendChild(el);
    setTimeout(() => el.remove(), dur * 1000 + 100);
  }

  toast(text) {
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = text;
    $("#toasts").appendChild(el);
    setTimeout(() => el.remove(), 3500);
  }

  // ================================================================ menus
  setFullscreen(on) {
    for (const b of $$(".fs-btn")) {
      b.classList.toggle("on", on);
      b.setAttribute("aria-label", on ? "Exit full screen" : "Full screen");
    }
  }

  renderModes(save) {
    for (const el of $$("[data-best]")) {
      const v = save.best[el.dataset.best] || 0;
      el.textContent = v ? `Best: ${v.toLocaleString()}` : "";
    }
    const done = CHALLENGES.filter((c) => save.challenges[c.id]?.done).length;
    $("#challenge-progress").textContent = `${done} / ${CHALLENGES.length} complete`;
  }

  // A challenge unlocks when the one before it is done (the first three are always open).
  challengeOpen(index, save) {
    if (index < 3) return true;
    return CHALLENGES.slice(0, index).filter((c) => save.challenges[c.id]?.done).length >= index - 2;
  }

  renderChallenges(save) {
    const list = $("#challenge-list");
    list.innerHTML = "";
    CHALLENGES.forEach((c, i) => {
      const rec = save.challenges[c.id];
      const open = this.challengeOpen(i, save);
      const card = document.createElement("button");
      card.className = `challenge-card${rec?.done ? " done" : ""}${open ? "" : " locked"}`;
      card.dataset.action = open ? "start-challenge" : "locked-challenge";
      card.dataset.index = i;
      const extras = `${c.hazards ? " · ⚠️ Hazards" : ""}${c.pickups ? " · ✨ Power-ups" : ""}`;
      card.innerHTML = `
        <span class="num">#${i + 1}</span>
        <strong>${esc(c.name)}</strong>
        <p>${esc(c.brief)}</p>
        <span class="status">${
          !open ? "🔒 Complete more challenges" : rec?.done ? `✔ Complete · best ${rec.best.toLocaleString()}` : `${esc(objectiveText(c.objective))} · ${c.actions} swings${extras}`
        }</span>`;
      list.appendChild(card);
    });
  }

  renderCollection(save, previewId) {
    const skin = SKINS.find((s) => s.id === previewId) || SKINS[0];
    const tierOf = (s) => (s.tier === "legendary" ? "legendary" : "regular");
    // follow the previewed penguin to its tab, unless the player just picked a tab
    if (!this.skinTab || this._skinTabFor !== previewId) this.skinTab = tierOf(skin);
    this._skinTabFor = previewId;
    const tab = this.skinTab;
    const has = (s) => save.unlocked.includes(s.id);
    const count = (list) => `${list.filter(has).length}/${list.length}`;
    const total = SKINS.filter(has).length;
    $("#skin-count").textContent = `${total} / ${SKINS.length}`;
    $("#skin-count-bar").style.width = `${Math.round((total / SKINS.length) * 100)}%`;
    $("#skin-tab-regular").textContent = count(REGULAR);
    $("#skin-tab-legendary").textContent = count(LEGENDARY);
    for (const b of $$(".skin-tab")) {
      b.classList.toggle("active", b.dataset.tier === tab);
      b.setAttribute("aria-selected", b.dataset.tier === tab);
    }

    const list = $("#skin-list");
    list.innerHTML = "";
    for (const s of tab === "legendary" ? LEGENDARY : REGULAR) {
      const unlocked = has(s);
      const card = document.createElement("button");
      card.className = `skin-card${unlocked ? "" : " locked"}${s.tier === "legendary" ? " legendary" : ""}${s.id === previewId ? " selected" : ""}`;
      card.dataset.action = "preview-skin";
      card.dataset.skin = s.id;
      card.setAttribute("aria-label", s.name + (unlocked ? "" : " (locked)"));
      const thumb = this.thumbs.skins[s.id] ? `<img src="${this.thumbs.skins[s.id]}" alt="">` : "";
      const bar = unlocked ? "" : `<span class="mini"><i style="width:${Math.round(unlockProgress(s, save) * 100)}%"></i></span>`;
      const badge = save.skin === s.id ? '<span class="wearing">✔</span>' : save.newSkins.includes(s.id) ? '<span class="new">NEW</span>' : "";
      const label = unlocked || s.tier !== "legendary" ? s.name.replace(/ Pebble$/, "") : "???";
      card.innerHTML = `${thumb}<span class="nm">${esc(label)}</span>${bar}${badge}`;
      list.appendChild(card);
    }

    const unlocked = has(skin);
    const secret = !unlocked && skin.tier === "legendary";
    $(".skin-info").classList.toggle("legendary", skin.tier === "legendary");
    $("#skin-tier").hidden = skin.tier !== "legendary";
    $("#skin-name").textContent = secret ? "??? Pebble" : skin.name;
    $("#skin-blurb").textContent = secret ? "A legendary penguin. Who could it be?" : skin.blurb;
    $("#skin-lock").hidden = unlocked;
    if (!unlocked) {
      $("#skin-lock-text").textContent = `🔒 ${skin.unlock.text}`;
      $("#skin-lock-bar").style.width = `${Math.round(unlockProgress(skin, save) * 100)}%`;
      $("#skin-lock-num").textContent = progressText(skin, save);
    }
    const btn = $("#skin-select");
    btn.disabled = !unlocked || save.skin === skin.id;
    btn.textContent = save.skin === skin.id ? "Wearing" : unlocked ? "Wear" : "Locked";
    btn.dataset.action = "wear-skin";
    btn.dataset.skin = skin.id;
    if (this._listTab !== tab) {
      list.scrollLeft = 0;
      list.scrollTop = 0;
      this._listTab = tab;
    }
    const sel = list.querySelector(".selected");
    if (sel) {
      // scroll the picker only, never the page
      const lr = list.getBoundingClientRect();
      const cr = sel.getBoundingClientRect();
      if (cr.left < lr.left || cr.right > lr.right) list.scrollLeft += cr.left - lr.left - (lr.width - cr.width) / 2;
      if (cr.top < lr.top || cr.bottom > lr.bottom) list.scrollTop += cr.top - lr.top - (lr.height - cr.height) / 2;
    }
    this.renderNewSkins(save);
  }

  // The NEW badge on the main menu's Penguins button.
  renderNewSkins(save) {
    const dot = $("#new-skins-dot");
    if (dot) dot.hidden = !save.newSkins.length;
  }

  renderScores(save) {
    const done = CHALLENGES.filter((c) => save.challenges[c.id]?.done).length;
    const rows = [
      ["Classic best", (save.best.classic || 0).toLocaleString()],
      ["Time Attack best", (save.best.time_attack || 0).toLocaleString()],
      ["Highest round", save.bestRound || "–"],
      ["Longest survival", formatTime(save.longestSurvival)],
      ["Best combo", save.bestCombo ? `x${save.bestCombo}` : "–"],
      ["Ice broken", save.totalBlocks.toLocaleString()],
      ["Lifetime points", save.totalScore.toLocaleString()],
      ["Power-ups collected", save.totalPickups.toLocaleString()],
      ["Fish dodged", save.totalDodges.toLocaleString()],
      ["Best Time Attack wave", save.bestWave || "–"],
      ["Games played", save.gamesPlayed.toLocaleString()],
      ["Challenges", `${done} / ${CHALLENGES.length}`],
      ["Penguins", `${save.unlocked.length} / ${SKINS.length}`],
    ];
    $("#score-list").innerHTML = rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("");
  }

  renderIceGuide() {
    const card = (thumb, emoji, title, text) => {
      const img = thumb ? `<img src="${thumb}" alt="">` : `<span class="emoji" aria-hidden="true">${emoji || ""}</span>`;
      return `<div class="ice-card">${img}<div><strong>${esc(title)}</strong><span>${esc(text)}</span></div></div>`;
    };
    $("#ice-guide").innerHTML = TYPE_ORDER.map((id) => {
      const t = ICE_TYPES[id];
      return card(this.thumbs.ice[id], "", `${t.name} · ${t.points}`, t.short);
    }).join("");
    $("#powerup-guide").innerHTML = PICKUP_ORDER.map((id) => {
      const p = PICKUPS[id];
      return card(this.thumbs.extras[id], "", p.name, p.text);
    }).join("");
    $("#hazard-guide").innerHTML = HAZARD_ORDER.map((id) => {
      const h = HAZARDS[id];
      const from = h.minLevel > 2 ? ` From round ${h.minLevel}.` : "";
      return card(this.thumbs.extras[`hz_${id}`], h.icon, h.name, h.text + from);
    }).join("");
  }

  // ================================================================ settings
  renderSettings(settings) {
    for (const el of $$("[data-setting]")) {
      const v = settings[el.dataset.setting];
      if (el.type === "checkbox") el.checked = !!v;
      else el.value = v;
    }
    const mt = $('[data-val="maxTilt"]');
    if (mt) mt.textContent = `${settings.maxTilt}°`;
  }

  bindSettings(onChange) {
    for (const el of $$("[data-setting]")) {
      const handler = () => {
        const key = el.dataset.setting;
        let value;
        if (el.type === "checkbox") value = el.checked;
        else if (el.type === "range") value = parseFloat(el.value);
        else value = el.value;
        if (key === "maxTilt") $('[data-val="maxTilt"]').textContent = `${value}°`;
        onChange(key, value);
      };
      el.addEventListener(el.type === "range" ? "input" : "change", handler);
    }
  }

  // The little spirit level in Settings shows the live tilt.
  setLevelBubble(x, y) {
    const el = $("#level-bubble");
    if (el) el.style.transform = `translate(${(x * 20).toFixed(1)}px, ${(-y * 20).toFixed(1)}px)`;
  }

  setGyroStatus(text) {
    $("#gyro-status").textContent = text;
  }

  // ================================================================ leaderboard
  setBoardTab(mode) {
    for (const t of $$("[data-board]")) {
      const on = t.dataset.board === mode;
      t.classList.toggle("active", on);
      t.setAttribute("aria-selected", on);
    }
  }

  renderBoard(state, rows = [], highlight = null) {
    const status = $("#board-status");
    const list = $("#board-list");
    list.innerHTML = "";
    if (state === "loading") {
      status.textContent = "Loading…";
      status.hidden = false;
      return;
    }
    if (state === "error") {
      status.textContent = "Couldn't reach the leaderboard. Check your connection and try again.";
      status.hidden = false;
      return;
    }
    if (!rows.length) {
      status.textContent = "No scores yet. Be the first!";
      status.hidden = false;
      return;
    }
    status.hidden = true;
    let marked = false;
    for (const r of rows) {
      const li = document.createElement("li");
      const me = !marked && highlight && r.name === highlight.name && r.score === highlight.score;
      if (me) {
        li.className = "me";
        marked = true;
      }
      const meta = [r.rounds ? `${r.rounds} round${r.rounds === 1 ? "" : "s"}` : null, r.blocks ? `${r.blocks} blocks` : null, r.combo > 1 ? `x${r.combo} combo` : null]
        .filter(Boolean)
        .join(" · ");
      li.innerHTML = `<span class="name">${esc(r.name)}<span class="meta">${esc(meta)}</span></span><span class="pts">${r.score.toLocaleString()}</span>`;
      list.appendChild(li);
    }
  }

  // ================================================================ results
  showResults(r, { name, canSubmit }) {
    const titles = {
      fall: ["SPLASH!", ["Pebble went for an unplanned swim.", "Brr! That water is cold.", "Pebble is fine. Just very, very wet."]],
      time: ["TIME'S UP!", ["Pebble stayed dry the whole time!"]],
    };
    const [title, subs] = titles[r.reason] || titles.fall;
    $("#results-title").textContent = title;
    $("#results-sub").textContent = subs[Math.floor(Math.random() * subs.length)];
    const best = $("#results-best");
    best.hidden = !r.newBest;
    best.textContent = "New best!";
    const roundsLabel = r.mode === "classic" ? "Rounds cleared" : "Waves cleared";
    const stats = [
      ["Ice broken", r.blocks],
      [roundsLabel, r.rounds],
      ["Best combo", r.bestCombo > 1 ? `x${r.bestCombo}` : "–"],
      ["Time on ice", formatTime(r.survival) + (r.newLongest ? " ★" : "")],
      ["Power-ups", r.pickups ?? 0],
      ["Personal best", (r.best || 0).toLocaleString()],
    ];
    $("#results-stats").innerHTML = stats.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("");
    this.countUp($("#results-score"), r.score);
    const form = $("#submit-form");
    form.hidden = !canSubmit;
    $("#player-name").value = name || "";
    $("#submit-status").textContent = "";
    $("#submit-btn").disabled = false;
    this.show("results", { push: false });
    this.stack = [];
  }

  /*
   * Under the results: a celebration for penguins unlocked this game, otherwise the
   * locked penguin that is closest, with how far there is to go.
   */
  renderUnlockBox(sel, save, fresh = []) {
    const box = $(sel);
    if (!box) return;
    const thumb = (s) => (this.thumbs.skins[s.id] ? `<img src="${this.thumbs.skins[s.id]}" alt="">` : "");
    if (fresh.length) {
      const s = fresh[fresh.length - 1];
      const more = fresh.length > 1 ? `<small>+${fresh.length - 1} more in Penguins</small>` : "";
      const wearing = save.skin === s.id;
      box.className = `results-unlock fresh${s.tier === "legendary" ? " legendary" : ""}`;
      box.innerHTML = `<div class="ru-art">${thumb(s)}</div><div class="ru-text"><em>${
        s.tier === "legendary" ? "✦ Legendary penguin unlocked! ✦" : "New penguin unlocked!"
      }</em><strong>${esc(s.name)}</strong>${more}</div><button class="btn small ${wearing ? "" : "primary"}" data-action="wear-new" data-skin="${s.id}" ${
        wearing ? "disabled" : ""
      }>${wearing ? "Wearing ✔" : "Wear it!"}</button>`;
      box.hidden = false;
      return;
    }
    const next = nextSkin(save);
    if (!next) {
      box.hidden = true;
      return;
    }
    const secret = next.tier === "legendary";
    box.className = `results-unlock next${secret ? " legendary" : ""}`;
    box.innerHTML = `<div class="ru-art locked">${thumb(next)}</div><div class="ru-text"><em>Next penguin</em><strong>${esc(
      secret ? "??? (Legendary)" : next.name,
    )}</strong><span>${esc(next.unlock.text)} · ${esc(progressText(next, save))}</span><span class="mini"><i style="width:${Math.round(
      unlockProgress(next, save) * 100,
    )}%"></i></span></div>`;
    box.hidden = false;
  }

  setSubmitState(state, text) {
    $("#submit-status").textContent = text || "";
    $("#submit-btn").disabled = state === "busy" || state === "done";
    $("#player-name").disabled = state === "busy" || state === "done";
    if (state === "done") $("#submit-btn").textContent = "Sent!";
    else $("#submit-btn").textContent = "Submit";
  }

  get submitForm() {
    return $("#submit-form");
  }

  get playerName() {
    return $("#player-name").value;
  }

  showChallengeResult(r) {
    $("#cr-title").textContent = r.won ? "Challenge Complete!" : "Not this time…";
    $("#cr-sub").textContent = r.won ? `${r.challenge.name}${r.newChallengeBest ? " · new best!" : ""}` : r.failText;
    this.countUp($("#cr-score"), r.score);
    const next = $("#cr-next");
    next.hidden = !(r.won && r.hasNext);
    this.show("challenge-result", { push: false });
    this.stack = [];
  }

  countUp(el, target) {
    const start = performance.now();
    const dur = Math.min(1400, 400 + target / 30);
    cancelAnimationFrame(this._countRaf);
    const step = (now) => {
      const k = Math.min(1, (now - start) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(target * e).toLocaleString();
      if (k < 1) this._countRaf = requestAnimationFrame(step);
    };
    this._countRaf = requestAnimationFrame(step);
  }

  // ================================================================ cards
  showNewIce(type, done) {
    this.openModal(
      "newice",
      () => {
        const img = $("#newice-img");
        img.src = this.thumbs.ice[type.id] || "";
        img.hidden = !this.thumbs.ice[type.id];
        $("#newice-name").textContent = type.name;
        $("#newice-text").textContent = `${type.short} Worth ${type.points} points.`;
      },
      done,
    );
  }

  showTutorial(scheme, done) {
    const tilt = {
      gyro: ["Tilt your phone", "Tip your phone and the floe tips with it. Pebble slides downhill, for real. Press ◎ any time to re-centre."],
      drag: ["Drag to tilt", "Drag anywhere on the screen and the floe tips that way. Let go and it levels out."],
      stick: ["Use the joystick", "Push the joystick in the corner to tip the floe. Pebble slides downhill."],
      keys: ["Tilt the floe", "Use the arrow keys or WASD (or drag with the mouse) to tip the floe. Pebble slides downhill."],
    };
    const desktop = matchMedia("(pointer: fine)").matches && scheme !== "gyro";
    const t = tilt[desktop ? "keys" : scheme] || tilt.drag;
    const pages = [
      { art: '<div class="phone"></div>', title: t[0], text: t[1] },
      { art: '<div class="tap-art"></div>', title: "Tap to smash", text: "Tap a block to swing the mallet. Each round gives you a limited number of swings." },
      { art: "⚖️", title: "Keep Pebble dry", text: "The floe sinks toward Pebble's side, more as it gets smaller. Tilt the other way to keep balance!" },
      { art: "🏆", title: "Use every swing", text: "Spend all your swings and stay on the ice to clear the round. Quick breaks build combos." },
    ];
    let i = 0;
    const render = () => {
      const p = pages[i];
      $("#tut-art").innerHTML = p.art;
      $("#tut-title").textContent = p.title;
      $("#tut-text").textContent = p.text;
      $("#tut-dots").innerHTML = pages.map((_, k) => `<i class="${k === i ? "on" : ""}"></i>`).join("");
      $("#tut-next").textContent = i === pages.length - 1 ? "Let's go!" : "Next";
    };
    this.tutorial = {
      next: () => {
        i += 1;
        if (i >= pages.length) {
          this.tutorial = null;
          this.closeModal();
        } else render();
      },
    };
    this.openModal("tutorial", render, done);
  }
}
