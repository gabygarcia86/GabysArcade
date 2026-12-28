/*
 * The match screen: renders a view from the rules engine and turns taps and drags
 * into actions. It never changes game state itself; every move goes through the
 * controller (LocalMatch or RemoteMatch), which validates it with the rules engine.
 *
 * Rendering is "render then decorate": the whole board is rebuilt from the latest
 * view, then cards that moved are animated from their old positions (FLIP), newly
 * revealed cards flip, and removed cards burst. New log events add sounds, comic
 * words, particles and banners.
 */
import { powerLabel, isPowerUpDef, isNegativeDef, isProtectedDef, isWeaponDef, isCoinDef } from "./cardManager.js";
import { Settings } from "./settings.js";
import { banner, popWord, flash, shakeScreen, ghostBurst, flipFrom, scaled, wait } from "./animationManager.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const clone = (o) => JSON.parse(JSON.stringify(o));
const svgUse = (id) => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;

export class BoardUI {
  constructor({ root, rules, audio, fx, ui }) {
    this.root = root;
    this.rules = rules;
    this.db = rules.db;
    this.audio = audio;
    this.fx = fx;
    this.ui = ui;
    this.ctrl = null;
    this.view = null;
    this.draft = [];
    this.selected = null;
    this.lastSeq = 0;
    this.modal = null;
    this.modalKind = null;
    this.drag = null;
    this.resultsShown = false;
    this.oppOfflineSince = null;
    this.onResize = () => this.layout();
  }

  // ================================================================== lifecycle
  mount(ctrl) {
    this.unmount();
    this.ctrl = ctrl;
    this.draft = [];
    this.selected = null;
    this.resultsShown = false;
    this.lastSeq = 0;
    this.lastRoundBanner = 0;
    this.buildSkeleton();
    this.offUpdate = ctrl.onUpdate((view, room) => this.update(view, room));
    if (ctrl.kind === "online") {
      this.offPresence = ctrl.conn.on("presence", (online) => this.onPresence(online));
      this.offStatus = ctrl.conn.on("status", () => this.renderTop());
    }
    window.addEventListener("resize", this.onResize);
    const v = ctrl.view;
    if (v) {
      // Animate the opening: everything already in the log up to now plays once.
      this.update(v, ctrl.room || null, true);
    }
  }

  unmount() {
    this.cancelLongPress();
    if (this.offUpdate) this.offUpdate();
    if (this.offPresence) this.offPresence();
    if (this.offStatus) this.offStatus();
    this.offUpdate = this.offPresence = this.offStatus = null;
    window.removeEventListener("resize", this.onResize);
    this.closeModal();
    if (this.logDrawer) this.logDrawer.remove();
    this.logDrawer = null;
    this.root.innerHTML = "";
    this.ctrl = null;
  }

  buildSkeleton() {
    const r = this.root;
    r.innerHTML = `
      <div class="game-top">
        <button class="icon-btn" data-act="pause" type="button" aria-label="Menu">${svgUse("i-menu")}</button>
        <div class="opp-info">
          <div class="avatar opp" data-el="opp-avatar">?</div>
          <div class="opp-meta"><div class="opp-name" data-el="opp-name"></div><div class="opp-sub"><span class="conn-dot" data-el="conn"></span><span data-el="opp-status"></span></div></div>
          <div class="opp-hand" data-el="opp-hand" aria-label="Opponent's hand"></div>
        </div>
        <div class="round-pill" data-el="round"><span class="lbl">ROUND</span><span class="num">1/6</span></div>
        <div class="top-actions">
          <button class="icon-btn" data-act="log" type="button" aria-label="Match log">${svgUse("i-log")}</button>
          <button class="icon-btn" data-act="mute" type="button" aria-label="Mute">${svgUse(Settings.get().muted ? "i-mute" : "i-sound")}</button>
          <button class="icon-btn" data-act="fullscreen" type="button" aria-label="Full screen">${svgUse("i-full")}</button>
        </div>
      </div>
      <div class="status-bar" data-el="status" aria-live="polite"></div>
      <div class="board-wrap" data-el="board-wrap"><div class="board" data-el="board"></div></div>
      <div class="game-bottom">
        <div class="prompt-bar" data-el="prompt"></div>
        <div class="deck-pile" data-el="deck"><span class="count"></span></div>
        <div class="hand-zone"><div class="sel-strip" data-el="sel"></div><div class="hand" data-el="hand"></div></div>
        <div class="action-zone" data-el="actions"></div>
      </div>`;
    this.$ = {};
    for (const el of r.querySelectorAll("[data-el]")) this.$[el.dataset.el] = el;
    this.$.deck.style.backgroundImage = `url("${encodeURI(this.db.backs.character)}")`;
    r.onclick = (e) => this.onClick(e);
    r.onpointerdown = (e) => this.onPointerDown(e);
    r.oncontextmenu = (e) => this.onContextMenu(e);
    document.body.classList.toggle("no-badges", !Settings.get().showBadges);

    this.logDrawer = document.createElement("aside");
    this.logDrawer.className = "log-drawer";
    this.logDrawer.setAttribute("aria-label", "Match log");
    this.logDrawer.innerHTML = `<h2>MATCH LOG <button class="icon-btn" type="button" aria-label="Close log">✕</button></h2><div class="log-list"></div>`;
    this.logDrawer.querySelector("button").onclick = () => this.logDrawer.classList.remove("open");
    document.getElementById("overlay-root").appendChild(this.logDrawer);
  }

  // ================================================================== helpers
  get you() {
    return this.view ? this.view.you : 0;
  }
  get opp() {
    return 1 - this.you;
  }
  card(id) {
    return this.db.cards[id];
  }
  art(id) {
    const d = this.card(id);
    return d ? encodeURI(d.art) : "";
  }
  backArt(kind) {
    return encodeURI(this.db.backs[kind] || this.db.backs.character);
  }
  locDef(li) {
    return this.db.locations[this.view.locations[li].id];
  }
  oppName() {
    return this.view ? this.view.players[this.opp].name : "Opponent";
  }
  sfx(name) {
    this.audio.sfx(name);
  }
  hold(ms) {
    if (this.ctrl && this.ctrl.holdFor) this.ctrl.holdFor(scaled(ms));
  }
  el(uid) {
    return this.root.querySelector(`[data-uid="${CSS.escape(uid)}"]`);
  }
  centerOf(el) {
    if (!el) return { x: innerWidth / 2, y: innerHeight / 2 };
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  nameOfUid(uid, fallback = "a card") {
    const f = this.view && this.rules.findOnBoard(this.view, uid);
    if (f && f.card.id) return this.card(f.card.id).name;
    return fallback;
  }
  toast(msg, kind = "") {
    this.ui.toast(msg, kind);
  }

  /** The view plus your planned (or locked) face-down plays, for display and legality. */
  displayView() {
    const v = clone(this.view);
    if (v.phase !== "CARD_SELECTION") return v;
    const me = v.players[this.you];
    const plays = me.submitted ? me.plays || [] : this.draft;
    for (const p of plays) {
      const inst = me.hand.find((c) => c.uid === p.uid);
      if (!inst) continue;
      this.rules.placeCard(v, this.you, inst, p.loc, p.target, true);
      const f = this.rules.findOnBoard(v, p.uid);
      if (f) f.card.draft = me.submitted ? "locked" : "draft";
    }
    return v;
  }

  canEditDraft() {
    const v = this.view;
    return v && v.phase === "CARD_SELECTION" && !v.players[this.you].submitted;
  }

  myPending() {
    const p = this.view && this.view.pending;
    return p && p.player === this.you && p.options ? p : null;
  }

  // ================================================================== updates
  update(view, room, initial = false) {
    if (!view) return;
    const prevRects = initial ? null : this.snapshot();
    const prevView = this.view;
    this.view = view;
    this.room = room || this.room;
    if (prevView && (prevView.round !== view.round || view.phase !== "CARD_SELECTION")) this.draft = [];
    if (this.selected && !this.handHas(this.selected)) this.selected = null;
    this.render(prevRects, prevView);
    const events = view.log.filter((e) => e.seq > this.lastSeq);
    this.lastSeq = view.seq;
    this.playEvents(events, initial);
    if (view.phase === "MATCH_COMPLETE" && !this.resultsShown) {
      this.resultsShown = true;
      setTimeout(() => this.showResults(), scaled(1600));
    }
    if (view.phase !== "MATCH_COMPLETE") this.resultsShown = false;
    this.refreshModal();
  }

  handHas(uid) {
    return this.view.players[this.you].hand.some((c) => c.uid === uid);
  }

  snapshot() {
    const map = new Map();
    for (const el of this.root.querySelectorAll("[data-uid]")) {
      const img = el.querySelector("img.face");
      map.set(el.dataset.uid, { rect: el.getBoundingClientRect(), down: el.classList.contains("face-down") || el.classList.contains("hidden-card") || el.classList.contains("chip-hidden"), src: img ? img.getAttribute("src") : null, chip: el.classList.contains("chip") });
    }
    map.deck = this.$.deck.getBoundingClientRect();
    map.oppHand = this.$["opp-hand"].getBoundingClientRect();
    return map;
  }

  render(prev) {
    this.layout(true);
    this.renderTop();
    this.renderBoard();
    this.renderHand();
    this.renderActions();
    this.layout();
    if (prev) this.animateFrom(prev);
  }

  /** FLIP every card that moved, flip reveals, burst removals, deal new cards. */
  animateFrom(prev) {
    const seen = new Set();
    for (const el of this.root.querySelectorAll("[data-uid]")) {
      const uid = el.dataset.uid;
      seen.add(uid);
      const old = prev.get(uid);
      const nowDown = el.classList.contains("face-down") || el.classList.contains("hidden-card") || el.classList.contains("chip-hidden");
      if (old) {
        flipFrom(el, old.rect, el.classList.contains("chip") ? 380 : 460);
        if (old.down && !nowDown && el.classList.contains("card")) this.flipReveal(el);
      } else if (el.closest(".hand")) {
        flipFrom(el, prev.deck, 520);
        el.classList.add("new-card");
      } else if (el.classList.contains("opp-card")) {
        flipFrom(el, prev.oppHand, 520);
      } else {
        el.animate([{ transform: "scale(0.2)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: scaled(380), easing: "cubic-bezier(0.2,1.5,0.4,1)" });
      }
    }
    for (const [uid, old] of prev) {
      if (!seen.has(uid) && !old.chip) ghostBurst(old.rect, old.src, this.fx);
      else if (!seen.has(uid) && old.chip) this.fx.burst(old.rect.left + old.rect.width / 2, old.rect.top + old.rect.height / 2, "smoke", 6, { speed: 120 });
    }
  }

  flipReveal(el) {
    const back = document.createElement("div");
    back.className = "flip-back";
    const kind = el.dataset.back || "character";
    back.style.backgroundImage = `url("${this.backArt(kind)}")`;
    el.appendChild(back);
    el.classList.add("flip-reveal");
    setTimeout(() => {
      el.classList.remove("flip-reveal");
      back.remove();
    }, scaled(760));
  }

  // ================================================================== layout
  layout(early) {
    const vw = innerWidth;
    const vh = innerHeight;
    // Portrait phones have height to spare, so hand cards can be a little bigger.
    const handW = Math.round(Math.max(48, Math.min(112, vh * 0.135, vw * (vh > vw ? 0.2 : 0.155))));
    this.root.style.setProperty("--hand-w", handW + "px");
    if (early) return;
    this.fanHand(handW);
    const wrap = this.$["board-wrap"];
    if (!wrap) return;
    const W = wrap.clientWidth - 12;
    const H = wrap.clientHeight - 8;
    let laneW = (W - 16) / 3;
    let scroll = false;
    if (laneW < 112) {
      laneW = 112;
      scroll = true;
    }
    this.$.board.style.setProperty("--lane-min", scroll ? laneW + "px" : "0px");
    const narrow = laneW < 230;
    // Short screens (phones in landscape): one-line location strip, totals side by side.
    const short = !narrow && H < 380;
    const locH = Math.round(Math.max(short ? 30 : 38, Math.min(118, H * (narrow ? 0.13 : short ? 0.12 : 0.17))));
    const locBlock = locH + 14;
    const sideH = (H - locBlock - 16) / 2;
    let best = { w: 0, cols: 4 };
    for (const cols of [4, 2]) {
      const rows = 4 / cols;
      const byW = (laneW - 14 - (cols - 1) * 6) / cols;
      const byH = ((sideH - 10 - (rows - 1) * 8) / rows - 6) / 1.5;
      const w = Math.floor(Math.min(byW, byH, 132));
      if (w > best.w) best = { w, cols };
    }
    const r = this.root.style;
    r.setProperty("--card-w", Math.max(30, best.w) + "px");
    r.setProperty("--slot-cols", best.cols);
    r.setProperty("--loc-h", locH + "px");
    for (const lane of this.$.board.children) {
      lane.classList.toggle("narrow", narrow);
      lane.classList.toggle("short", short);
    }
    this.root.classList.toggle("tiny-cards", best.w < 62);
  }

  /** Overlaps hand cards when they don't fit, keeping every card visible and tappable. */
  fanHand(handW) {
    const hand = this.$.hand;
    if (!hand) return;
    const n = hand.querySelectorAll(".card").length;
    const avail = hand.clientWidth - 12;
    const needed = n * handW + (n - 1) * 6;
    if (n > 1 && needed > avail) {
      // At least 38% of each card stays visible; beyond that the hand scrolls.
      const overlap = Math.max(-handW * 0.62, (avail - handW) / (n - 1) - handW);
      hand.classList.add("fanned");
      hand.style.setProperty("--hand-overlap", Math.floor(overlap) + "px");
    } else {
      hand.classList.remove("fanned");
    }
  }

  // ================================================================== top bar
  renderTop() {
    const v = this.view;
    if (!v) return;
    const opp = v.players[this.opp];
    const isCpu = this.ctrl.kind === "local";
    const av = this.$["opp-avatar"];
    av.className = "avatar " + (isCpu ? "cpu" : "opp");
    av.textContent = (opp.name || "?").trim().charAt(0).toUpperCase() || "?";
    this.$["opp-name"].textContent = opp.name || "Opponent";
    let sub = `${opp.handCount} in hand`;
    const conn = this.$.conn;
    conn.hidden = isCpu;
    if (!isCpu) {
      const online = this.ctrl.conn.opponentOnline;
      conn.classList.toggle("off", !online);
      if (!online) sub = "Disconnected";
      if (this.ctrl.conn.status === "offline") sub = "You're offline, reconnecting…";
    }
    this.$["opp-status"].textContent = sub;
    const hand = this.$["opp-hand"];
    const n = Math.min(opp.handCount, 10);
    if (hand.childElementCount !== n) {
      hand.innerHTML = "";
      for (let i = 0; i < n; i++) {
        const b = document.createElement("div");
        b.className = "mini-back";
        b.style.backgroundImage = `url("${this.backArt("character")}")`;
        b.style.setProperty("--r", (i - (n - 1) / 2) * 4 + "deg");
        hand.appendChild(b);
      }
    }
    const pill = this.$.round;
    pill.classList.toggle("sd", v.suddenDeath !== null && v.suddenDeath !== undefined);
    pill.querySelector(".lbl").textContent = v.suddenDeath !== null && v.suddenDeath !== undefined ? "SUDDEN DEATH" : "ROUND";
    pill.querySelector(".num").textContent = `${Math.min(v.round, v.maxRounds)}/${v.maxRounds}`;
    this.$.deck.querySelector(".count").textContent = v.decks.character;
    this.$.status.innerHTML = this.statusHtml();
  }

  statusHtml() {
    const v = this.view;
    const me = v.players[this.you];
    const opp = v.players[this.opp];
    const chip = (mine, text) => `<span class="turn-chip ${mine ? "" : "opp"}">${esc(text)}</span>`;
    switch (v.phase) {
      case "ROUND_START":
        return me.moveDone ? `${esc(opp.name)} is moving cards…` : `${chip(true, "MOVE")} Start of round: you may move cards`;
      case "CARD_SELECTION": {
        if (me.submitted) return opp.submitted ? "Revealing…" : `Locked in! Waiting for ${esc(opp.name)}…`;
        const left = 2 - this.draft.length;
        const ready = opp.submitted ? ` · ${esc(opp.name)} is ready` : "";
        return left > 0 ? `${chip(true, "PLAY")} Play ${left} more card${left > 1 ? "s" : ""} face down${ready}` : `Tap LOCK IN to play your cards${ready}`;
      }
      case "REVEAL_PHASE":
        return v.revealTurn === this.you ? `${chip(true, "YOUR TURN")} Tap a glowing card to reveal it` : `${chip(false, "REVEAL")} ${esc(opp.name)} is revealing…`;
      case "ABILITY_RESOLUTION":
        return v.pending && v.pending.player === this.you ? `${chip(true, "CHOOSE")} ${esc(v.pending.prompt)}` : `${chip(false, "ABILITY")} ${esc(opp.name)} is choosing…`;
      case "MATCH_COMPLETE":
        return "Match over!";
      default:
        return "";
    }
  }

  // ================================================================== board
  renderBoard() {
    const v = this.view;
    const dv = this.displayView();
    this.dv = dv;
    const board = this.$.board;
    const targets = this.currentTargets();
    const reveal = this.revealable();
    const pend = this.myPending();
    const pickUids = pend && pend.mode === "pick" ? new Set(pend.options.map((o) => o.uid)) : null;
    const moveUids = this.movableUids();
    let html = "";
    for (let li = 0; li < dv.locations.length; li++) {
      const L = this.db.locations[dv.locations[li].id];
      const destroyed = dv.locations[li].destroyed;
      const t = v.totals.locs[li];
      const mine = t.power[this.you];
      const theirs = t.power[this.opp];
      const sd = v.suddenDeath === li;
      const pendFocus = v.pending && v.pending.loc === li;
      const combos = (v.combos || []).filter((c) => c.loc === li);
      const dropOk = targets.slots.has(li);
      html += `<div class="lane ${destroyed ? "destroyed" : ""} ${sd ? "showdown" : ""} ${pendFocus ? "pending-focus" : ""}" data-li="${li}" style="--t1:${L.theme[0]};--t2:${L.theme[1]}">`;
      html += `<div class="side opp" data-side="opp" data-li="${li}">${this.sideHtml(dv, li, this.opp, { targets, reveal, pickUids, moveUids })}</div>`;
      html += `<div class="loc" data-loc="${li}" role="button" tabindex="0" aria-label="${esc(L.name)}: ${esc(L.description)}">
          <img class="loc-art" src="${encodeURI(L.art)}" alt="">
          <div class="loc-text"><div class="loc-name">${esc(L.name)}</div><div class="loc-desc">${esc(L.description)}</div></div>
          <div class="totals">
            <div class="total opp ${!destroyed && theirs > mine ? "lead" : ""}" data-total="${li}-opp" title="${esc(this.oppName())}">${destroyed ? "–" : theirs}</div>
            <div class="total ${!destroyed && mine > theirs ? "lead" : ""}" data-total="${li}-me" title="You">${destroyed ? "–" : mine}</div>
          </div>
          ${combos.length ? `<div class="combo-badges">${combos.map((c) => `<span class="combo-badge ${c.key === "bowsersConquest" ? "bowser" : ""} ${c.player === this.opp ? "opp" : ""}">${c.key === "bowsersConquest" ? "BOWSER" : "MARIO BROS"}</span>`).join("")}</div>` : ""}
        </div>`;
      html += `<div class="side me ${dropOk ? "drop-ok" : ""}" data-side="me" data-li="${li}">${this.sideHtml(dv, li, this.you, { targets, reveal, pickUids, moveUids })}</div>`;
      html += `</div>`;
    }
    board.innerHTML = html;
  }

  sideHtml(dv, li, p, ctx) {
    const side = dv.lanes[li][p];
    let out = "";
    for (const h of side) out += this.cardHtml(h, { p, li, ...ctx });
    if (p === this.you) for (let i = side.length; i < 4; i++) out += `<div class="slot-empty"></div>`;
    return out;
  }

  cardHtml(h, { p, li, targets, reveal, pickUids, moveUids }) {
    const mine = p === this.you;
    const hidden = !!h.hidden;
    const def = hidden ? null : this.card(h.id);
    const unit = this.view.totals.units[h.uid];
    const cls = ["card"];
    if (!mine) cls.push("opp-card");
    else cls.push("mine");
    if (hidden) cls.push("hidden-card");
    if (h.faceDown) cls.push("face-down");
    if (mine && h.faceDown && !hidden) cls.push("peek");
    if (h.draft) cls.push("draft");
    if (targets.hosts.has(h.uid)) cls.push("target-ok");
    if (pickUids && pickUids.has(h.uid)) cls.push("target-ok");
    const revealHere = reveal.has(h.uid) || h.stack.some((it) => reveal.has(it.uid));
    if (revealHere) cls.push("can-reveal");
    if (moveUids.has(h.uid) || h.stack.some((it) => moveUids.has(it.uid))) cls.push("can-move");
    if (def && !h.faceDown && isProtectedDef(def)) cls.push("protected");
    const src = hidden ? this.backArt(h.back || "character") : this.art(h.id);
    let badge = "";
    if (unit) {
      const diff = unit.total - (def.coinPower || 0);
      badge = `<div class="power-badge ${diff > 0 ? "up" : diff < 0 ? "down" : ""}">${unit.total}</div>`;
    }
    let tag = "";
    if (h.draft === "draft") tag = `<span class="peek-tag">TAP TO UNDO</span>`;
    else if (h.draft === "locked") tag = `<span class="peek-tag">LOCKED</span>`;
    else if (mine && h.faceDown && !hidden) tag = `<span class="peek-tag">FACE DOWN</span>`;
    const chips = h.stack.map((it) => this.chipHtml(it, { reveal, pickUids, moveUids })).join("");
    const label = hidden ? "Face-down card" : `${def.name}${unit ? `, Coin Power ${unit.total}` : ""}${h.faceDown ? ", face down" : ""}`;
    return `<div class="${cls.join(" ")}" data-uid="${h.uid}" data-li="${li}" data-p="${p}" data-back="character" role="button" tabindex="0" aria-label="${esc(label)}">
      <img class="face" src="${src}" alt="" draggable="false">${badge}${tag}${chips ? `<div class="chips">${chips}</div>` : ""}</div>`;
  }

  chipHtml(it, { reveal, pickUids, moveUids }) {
    const cls = ["chip"];
    let label = "?";
    if (it.hidden || it.faceDown) {
      cls.push("hidden", "chip-hidden");
      if (!it.hidden) label = powerLabel(this.card(it.id));
    } else {
      const d = this.card(it.id);
      label = powerLabel(d);
      if (d.multiplier) cls.push("mult");
      else if (isCoinDef(d)) cls.push("coin");
      else if (isWeaponDef(d)) cls.push("weapon");
      else if (d.type === "Character") cls.push("goomba");
      else if (isNegativeDef(d)) cls.push("negative");
      else cls.push("powerup");
    }
    if (reveal.has(it.uid) || (pickUids && pickUids.has(it.uid)) || moveUids.has(it.uid)) cls.push("target-ok");
    const name = it.hidden ? "Face-down card" : this.card(it.id).name;
    return `<span class="${cls.join(" ")}" data-uid="${it.uid}" data-back="${it.back || (it.id ? this.card(it.id).deck : "powerup")}" title="${esc(name)}">${esc(label)}</span>`;
  }

  /** Where the selected hand card may go: slot drops by location and host targets. */
  currentTargets() {
    const out = { slots: new Set(), hosts: new Set(), list: [] };
    if (!this.selected) return out;
    let placements = [];
    const pend = this.myPending();
    if (pend && pend.mode === "play") {
      const opt = pend.options.find((o) => o.uid === this.selected);
      placements = opt ? opt.placements : [];
    } else if (this.canEditDraft()) {
      const dv = this.dv || this.displayView();
      const inst = dv.players[this.you].hand.find((c) => c.uid === this.selected);
      if (inst && !this.draft.some((d) => d.uid === inst.uid)) placements = this.rules.legalPlacements(dv, this.you, inst);
    }
    for (const pl of placements) {
      if (pl.target) out.hosts.add(pl.target);
      else out.slots.add(pl.loc);
    }
    out.list = placements;
    return out;
  }

  revealable() {
    const v = this.view;
    if (v.phase !== "REVEAL_PHASE" || v.revealTurn !== this.you) return new Set();
    return new Set(v.players[this.you].toReveal);
  }

  movableUids() {
    const v = this.view;
    if (v.phase !== "ROUND_START" || v.players[this.you].moveDone) return new Set();
    const mo = this.rules.moveOptions(v, this.you);
    return new Set([...mo.powerUps.map((o) => o.uid), ...mo.characters.map((o) => o.uid)]);
  }

  // ================================================================== hand
  renderHand() {
    const v = this.view;
    const me = v.players[this.you];
    const hand = this.$.hand;
    const locked = new Set((me.submitted ? me.plays || [] : this.draft).map((p) => p.uid));
    const pend = this.myPending();
    const eligible = pend && pend.mode === "play" ? new Set(pend.options.map((o) => o.uid)) : null;
    const dv = this.dv;
    const cards = me.hand.filter((c) => !locked.has(c.uid) || v.phase !== "CARD_SELECTION");
    if (!cards.length) {
      hand.innerHTML = `<div class="hand-empty">No cards in hand</div>`;
    } else {
      hand.innerHTML = cards
        .map((c) => {
          const d = this.card(c.id);
          const cls = ["card", "mine"];
          if (this.selected === c.uid) cls.push("selected");
          if (eligible) cls.push(eligible.has(c.uid) ? "eligible" : "unplayable");
          else if (this.canEditDraft() && this.draft.length < 2 && !this.rules.legalPlacements(dv, this.you, c).length) cls.push("unplayable");
          // Where the selection strip is hidden (short screens), this is the way to the details.
          const info = this.selected === c.uid ? `<button class="card-info" type="button" data-act="info" data-uid="${c.uid}" aria-label="Details: ${esc(d.name)}">i</button>` : "";
          return `<div class="${cls.join(" ")}" data-uid="${c.uid}" data-hand="1" role="button" tabindex="0" aria-label="${esc(d.name)}: ${esc(d.description)}"><img class="face" src="${this.art(c.id)}" alt="" draggable="false">${info}</div>`;
        })
        .join("");
    }
    const sel = this.$.sel;
    const sc = this.selected && me.hand.find((c) => c.uid === this.selected);
    if (sc) {
      const d = this.card(sc.id);
      sel.innerHTML = `<b>${esc(d.name)}</b> <span>${esc(d.description)}</span> <button class="info-link" type="button" data-act="info" data-id="${d.id}">Details</button>`;
    } else {
      sel.innerHTML = this.canEditDraft() ? "Tap a card, then tap a glowing spot · or drag it there" : "";
    }
  }

  // ================================================================== actions + prompt
  renderActions() {
    const v = this.view;
    const me = v.players[this.you];
    const az = this.$.actions;
    const prompt = this.$.prompt;
    let html = "";
    let ptxt = "";
    if (v.phase === "CARD_SELECTION" && !me.submitted) {
      const dv = this.dv;
      const canMore = this.draft.length < 2 && this.rules.hasAnyLegalPlay(dv, this.you);
      const ready = this.draft.length === 2 || (!canMore && this.draft.length >= 0);
      html += `<div class="plays-meter"><i class="${this.draft.length > 0 ? "on" : ""}"></i><i class="${this.draft.length > 1 ? "on" : ""}"></i></div>`;
      html += `<button class="btn green" data-act="lock" type="button" ${ready ? "" : "disabled"}>LOCK IN</button>`;
      if (this.draft.length) html += `<button class="btn small gray" data-act="undo" type="button">UNDO</button>`;
    } else if (v.phase === "ROUND_START" && !me.moveDone) {
      html += `<button class="btn purple" data-act="moves" type="button">MOVE CARDS</button><button class="btn small green" data-act="endMoves" type="button">DONE</button>`;
    } else if (v.phase === "ABILITY_RESOLUTION" && this.myPending()) {
      const pend = this.myPending();
      ptxt = esc(pend.prompt);
      if (pend.mode === "pick") html += `<button class="btn yellow" data-act="pick" type="button">CHOOSE</button>`;
      if (pend.optional) html += `<button class="btn small gray" data-act="skip" type="button">SKIP</button>`;
    } else if (v.phase === "MATCH_COMPLETE") {
      html += `<button class="btn yellow" data-act="results" type="button">RESULTS</button>`;
    } else if (this.ctrl.kind === "online" && this.oppOfflineSince && Date.now() - this.oppOfflineSince > 75000) {
      html += `<button class="btn red small" data-act="claim" type="button">CLAIM WIN</button>`;
    }
    az.innerHTML = html;
    prompt.innerHTML = ptxt ? `<span>${ptxt}</span>` : "";
  }

  // ================================================================== input
  onClick(e) {
    if (this.dragJustEnded) {
      this.dragJustEnded = false;
      return;
    }
    const act = e.target.closest("[data-act]");
    if (act) return this.onAction(act.dataset.act, act);
    const loc = e.target.closest(".loc");
    if (loc) return this.showLocation(Number(loc.dataset.loc));
    const cardEl = e.target.closest(".card");
    if (cardEl && cardEl.dataset.hand) return this.onHandTap(cardEl.dataset.uid);
    if (cardEl) return this.onBoardTap(cardEl, e.target.closest(".chip"));
    const side = e.target.closest(".side.drop-ok");
    if (side) return this.placeSelected(Number(side.dataset.li), null);
  }

  onHandTap(uid) {
    const pend = this.myPending();
    if (pend && pend.mode === "play") {
      if (!pend.options.some((o) => o.uid === uid)) return this.showCard({ uid });
      this.selected = this.selected === uid ? null : uid;
      this.sfx("button");
      return this.rerender();
    }
    if (this.canEditDraft()) {
      if (this.draft.length >= 2) {
        this.toast("You've planned 2 cards. Tap LOCK IN, or tap a planned card to take it back.");
        return;
      }
      this.selected = this.selected === uid ? null : uid;
      this.sfx("button");
      if (this.selected && !this.currentTargets().list.length) this.toast("That card can't be played right now.", "error");
      return this.rerender();
    }
    this.showCard({ uid });
  }

  onBoardTap(cardEl, chipEl) {
    const uid = cardEl.dataset.uid;
    const pend = this.myPending();
    if (this.selected && cardEl.classList.contains("target-ok")) return this.placeSelected(Number(cardEl.dataset.li), uid);
    if (pend && pend.mode === "pick") {
      const chipUid = chipEl && chipEl.dataset.uid;
      if (chipUid && pend.options.some((o) => o.uid === chipUid)) return this.choose(chipUid);
      if (pend.options.some((o) => o.uid === uid)) {
        const onHost = pend.options.filter((o) => o.uid === uid || o.host === uid);
        if (onHost.length === 1) return this.choose(uid);
      }
      const onThis = pend.options.filter((o) => o.uid === uid || o.host === uid);
      if (onThis.length) return this.openPicker(onThis);
    }
    if (cardEl.classList.contains("draft") && this.canEditDraft()) {
      this.draft = this.draft.filter((d) => d.uid !== uid && d.target !== uid);
      this.selected = null;
      this.sfx("button");
      return this.rerender();
    }
    if (cardEl.classList.contains("can-reveal")) {
      const reveal = this.revealable();
      const f = this.rules.findOnBoard(this.view, uid);
      const options = [];
      if (reveal.has(uid)) options.push(uid);
      if (f && f.kind === "host") for (const it of f.card.stack) if (reveal.has(it.uid)) options.push(it.uid);
      if (chipEl && reveal.has(chipEl.dataset.uid)) return this.reveal(chipEl.dataset.uid);
      if (options.length === 1) return this.reveal(options[0]);
      if (options.length > 1) return this.openRevealPicker(options);
    }
    if (cardEl.classList.contains("can-move")) return this.openMoves(uid);
    this.showCard({ uid, chip: chipEl ? chipEl.dataset.uid : null });
  }

  rerender() {
    const prev = this.snapshot();
    this.render(prev);
  }

  placeSelected(li, target) {
    const uid = this.selected;
    if (!uid) return;
    const placements = this.currentTargets().list;
    if (!placements.some((p) => p.loc === li && (p.target || null) === (target || null))) {
      this.sfx("error");
      return;
    }
    const pend = this.myPending();
    this.selected = null;
    this.sfx("place");
    if (pend && pend.mode === "play") return this.send({ type: "choose", value: { uid, loc: li, target } });
    if (this.canEditDraft()) {
      this.draft.push({ uid, loc: li, target: target || null });
      this.rerender();
    }
  }

  async send(action) {
    if (this.sending) return;
    this.sending = true;
    try {
      const res = await this.ctrl.act(action);
      if (!res.ok) {
        this.sfx("error");
        this.toast(res.error || "That move isn't allowed.", "error");
        this.rerender();
      }
      return res;
    } finally {
      this.sending = false;
    }
  }

  reveal(uid) {
    this.sfx("button");
    this.send({ type: "reveal", uid });
  }
  choose(value) {
    this.closeModal();
    this.send({ type: "choose", value });
  }

  async onAction(act, el) {
    switch (act) {
      case "pause":
        return this.openPause();
      case "log":
        this.renderLog();
        this.logDrawer.classList.add("open");
        return;
      case "mute": {
        const m = this.audio.toggleMute();
        el.innerHTML = svgUse(m ? "i-mute" : "i-sound");
        return;
      }
      case "fullscreen":
        return this.ui.toggleFullscreen();
      case "lock": {
        if (!this.canEditDraft()) return;
        this.sfx("place");
        const plays = this.draft.map((d) => ({ ...d }));
        const res = await this.send({ type: "submit", plays });
        if (res && res.ok) this.draft = [];
        return;
      }
      case "undo":
        this.draft = [];
        this.selected = null;
        this.sfx("button");
        return this.rerender();
      case "moves":
        return this.openMoves();
      case "endMoves":
        this.closeModal();
        return this.send({ type: "endMoves" });
      case "skip":
        this.selected = null;
        return this.choose("skip");
      case "pick": {
        const pend = this.myPending();
        if (pend) this.openPicker(pend.options);
        return;
      }
      case "results":
        return this.showResults();
      case "claim":
        try {
          await this.ctrl.claimWin();
        } catch (err) {
          this.toast(err.message, "error");
        }
        return;
      case "info":
        return this.showCard(el.dataset.uid ? { uid: el.dataset.uid } : { id: el.dataset.id });
      default:
    }
  }

  // ---------------------------------------------------------------- card details by holding
  // Holding any card for a moment (or right-clicking it) opens its details, since a tap on a
  // hand card selects it for play instead.
  cardUnder(target) {
    const cardEl = target.closest(".card");
    if (!cardEl || !cardEl.dataset.uid || target.closest("[data-act]")) return null;
    const chip = target.closest(".chip");
    return { uid: cardEl.dataset.uid, chip: chip ? chip.dataset.uid : null };
  }

  openHeldCard(hit, { held = false } = {}) {
    this.cancelLongPress();
    this.longPressed = true;
    if (held) {
      if (navigator.vibrate) navigator.vibrate(12);
      // Lifting the finger still makes a tap, aimed at whatever is now under it: the details
      // window's backdrop would close it, and a hand card would be selected. Swallow that one tap.
      const swallow = (ev) => {
        ev.stopPropagation();
        ev.preventDefault();
      };
      const lifted = () => {
        window.removeEventListener("pointerup", lifted, true);
        window.removeEventListener("pointercancel", lifted, true);
        setTimeout(() => window.removeEventListener("click", swallow, true), 400);
      };
      window.addEventListener("click", swallow, { capture: true, once: true });
      window.addEventListener("pointerup", lifted, true);
      window.addEventListener("pointercancel", lifted, true);
    }
    this.showCard(hit);
  }

  startLongPress(e) {
    this.cancelLongPress();
    this.longPressed = false;
    const hit = this.cardUnder(e.target);
    if (!hit || e.button > 0) return;
    const start = { x: e.clientX, y: e.clientY };
    const move = (ev) => {
      if (Math.hypot(ev.clientX - start.x, ev.clientY - start.y) > 10) this.cancelLongPress();
    };
    const end = () => this.cancelLongPress();
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    const timer = setTimeout(() => this.openHeldCard(hit, { held: true }), 450);
    this.longPressCancel = () => {
      clearTimeout(timer);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
  }

  cancelLongPress() {
    if (this.longPressCancel) this.longPressCancel();
    this.longPressCancel = null;
  }

  onContextMenu(e) {
    const hit = this.cardUnder(e.target);
    if (!hit) return;
    e.preventDefault();
    // Phones fire this on a long-press too, after the timer may already have opened the card.
    if (!this.longPressed) this.openHeldCard(hit);
  }

  // ---------------------------------------------------------------- drag and drop
  onPointerDown(e) {
    this.startLongPress(e);
    if (e.target.closest("[data-act]")) return;
    const cardEl = e.target.closest(".hand .card");
    if (!cardEl || e.button > 0) return;
    const uid = cardEl.dataset.uid;
    const pend = this.myPending();
    const playing = (pend && pend.mode === "play" && pend.options.some((o) => o.uid === uid)) || (this.canEditDraft() && this.draft.length < 2);
    if (!playing) return;
    const start = { x: e.clientX, y: e.clientY };
    let ghost = null;
    let hover = null;
    const move = (ev) => {
      if (this.longPressed) return cleanup();
      const dx = ev.clientX - start.x;
      const dy = ev.clientY - start.y;
      if (!ghost) {
        if (Math.hypot(dx, dy) < 10) return;
        this.selected = uid;
        this.rerender();
        if (!this.currentTargets().list.length) {
          cleanup();
          return;
        }
        ghost = document.createElement("div");
        ghost.className = "drag-ghost";
        ghost.style.setProperty("--hand-w", getComputedStyle(this.root).getPropertyValue("--hand-w"));
        ghost.innerHTML = `<img src="${cardEl.querySelector("img").getAttribute("src")}" alt="">`;
        document.body.appendChild(ghost);
        const live = this.el(uid);
        if (live) live.style.opacity = "0.35";
      }
      ghost.style.left = ev.clientX + "px";
      ghost.style.top = ev.clientY + "px";
      const under = document.elementFromPoint(ev.clientX, ev.clientY);
      const tgt = under && (under.closest(".card.target-ok:not([data-hand])") || under.closest(".side.drop-ok"));
      if (hover !== tgt) {
        if (hover) hover.classList.remove("target-hover", "drop-hover");
        hover = tgt;
        if (hover) hover.classList.add(hover.classList.contains("card") ? "target-hover" : "drop-hover");
      }
    };
    const up = () => {
      const wasDrag = !!ghost;
      const tgt = hover;
      cleanup();
      if (!wasDrag) return;
      this.dragJustEnded = true;
      setTimeout(() => (this.dragJustEnded = false), 50);
      if (tgt && tgt.classList.contains("card")) this.placeSelected(Number(tgt.dataset.li), tgt.dataset.uid);
      else if (tgt) this.placeSelected(Number(tgt.dataset.li), null);
      else {
        this.selected = null;
        this.rerender();
      }
    };
    const cleanup = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      if (ghost) ghost.remove();
      if (hover) hover.classList.remove("target-hover", "drop-hover");
      const live = this.el(uid);
      if (live) live.style.opacity = "";
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }

  // ================================================================== modals
  openModal(kind, html, { dismissable = true, onClose } = {}) {
    this.closeModal();
    const wrap = document.createElement("div");
    wrap.className = "modal-backdrop";
    wrap.innerHTML = `<div class="modal panel dotted" role="dialog" aria-modal="true">${html}</div>`;
    if (dismissable) wrap.addEventListener("click", (e) => e.target === wrap && this.closeModal());
    document.getElementById("overlay-root").appendChild(wrap);
    this.modal = wrap;
    this.modalKind = kind;
    this.modalOnClose = onClose;
    const first = wrap.querySelector("button");
    if (first) first.focus({ preventScroll: true });
    return wrap;
  }

  closeModal() {
    if (this.modal) this.modal.remove();
    const cb = this.modalOnClose;
    this.modal = null;
    this.modalKind = null;
    this.modalOnClose = null;
    if (cb) cb();
  }

  refreshModal() {
    if (!this.modal) return;
    if (this.modalKind === "moves") {
      if (this.view.phase === "ROUND_START" && !this.view.players[this.you].moveDone) this.openMoves(this.movesFocus);
      else this.closeModal();
    } else if (this.modalKind === "picker" || this.modalKind === "reveal") {
      if (!this.myPending() && this.modalKind === "picker") this.closeModal();
      if (this.modalKind === "reveal" && this.view.phase !== "REVEAL_PHASE") this.closeModal();
    }
  }

  whereText(o) {
    const L = this.locDef(o.loc);
    const host = o.host ? ` on ${o.hostId ? this.card(o.hostId).name : "a card"}` : "";
    const side = o.side === this.you ? "Yours" : this.oppName();
    return `${side}${host} · ${L.name}`;
  }

  openPicker(options) {
    const pend = this.myPending();
    if (!pend) return;
    const html = `<h2>${esc(pend.prompt)}</h2>
      <div class="picker-grid">${options
        .map(
          (o) => `<button class="pick-opt" type="button" data-pick="${o.uid}">
            <img src="${o.cardId ? this.art(o.cardId) : this.backArt("character")}" alt="">
            <span>${esc(o.cardId ? this.card(o.cardId).name : "Face-down card")}</span>
            <span class="where">${esc(this.whereText(o))}</span></button>`,
        )
        .join("")}</div>
      <div class="actions"><button class="btn small gray" type="button" data-close>LOOK AT BOARD</button></div>`;
    const m = this.openModal("picker", html);
    m.querySelectorAll("[data-pick]").forEach((b) => (b.onclick = () => this.choose(b.dataset.pick)));
    m.querySelector("[data-close]").onclick = () => this.closeModal();
  }

  openRevealPicker(uids) {
    const html = `<h2>Which card do you reveal?</h2><div class="picker-grid">${uids
      .map((uid) => {
        const f = this.rules.findOnBoard(this.view, uid);
        return `<button class="pick-opt" type="button" data-r="${uid}"><img src="${this.art(f.card.id)}" alt=""><span>${esc(this.card(f.card.id).name)}</span></button>`;
      })
      .join("")}</div>`;
    const m = this.openModal("reveal", html);
    m.querySelectorAll("[data-r]").forEach((b) => (b.onclick = () => (this.closeModal(), this.reveal(b.dataset.r))));
  }

  openMoves(focusUid) {
    const v = this.view;
    if (v.phase !== "ROUND_START" || v.players[this.you].moveDone) return;
    this.movesFocus = focusUid;
    const mo = this.rules.moveOptions(v, this.you);
    const hostName = (uid) => this.nameOfUid(uid);
    const locName = (li) => this.locDef(li).name;
    let html = `<h2>Start of round: move cards</h2><p class="muted" style="font-weight:800;margin-top:0">Movable power-ups can hop to another of your characters. Cards can move to and from Warp Zone or Rainbow Road. Each card moves once per round.</p>`;
    const rows = [];
    for (const o of mo.powerUps) {
      rows.push(`<div class="panel" style="padding:10px;margin-bottom:10px;${focusUid && o.from !== focusUid && o.uid !== focusUid ? "opacity:.75" : ""}">
        <div style="display:flex;gap:10px;align-items:center"><img src="${this.art(o.cardId)}" alt="" style="width:54px;border-radius:6px;border:2px solid var(--ink)">
        <div><b>${esc(this.card(o.cardId).name)}</b><br><span class="muted">on ${esc(hostName(o.from))} · ${esc(locName(o.loc))}</span></div></div>
        <div class="actions" style="justify-content:flex-start;margin-top:8px">${o.targets.map((t) => `<button class="btn small purple" type="button" data-mpu="${o.uid}" data-to="${t}">→ ${esc(hostName(t))}</button>`).join("")}</div></div>`);
    }
    for (const o of mo.characters) {
      rows.push(`<div class="panel" style="padding:10px;margin-bottom:10px;${focusUid && o.uid !== focusUid ? "opacity:.75" : ""}">
        <div style="display:flex;gap:10px;align-items:center"><img src="${this.art(o.cardId)}" alt="" style="width:54px;border-radius:6px;border:2px solid var(--ink)">
        <div><b>${esc(this.card(o.cardId).name)}</b><br><span class="muted">at ${esc(locName(o.from))}</span></div></div>
        <div class="actions" style="justify-content:flex-start;margin-top:8px">${o.targets.map((t) => `<button class="btn small blue" type="button" data-mch="${o.uid}" data-loc="${t}">→ ${esc(locName(t))}</button>`).join("")}</div></div>`);
    }
    if (!rows.length) rows.push(`<p>Nothing can move right now.</p>`);
    html += rows.join("") + `<div class="actions"><button class="btn green" type="button" data-done>DONE MOVING</button><button class="btn small gray" type="button" data-close>LOOK AT BOARD</button></div>`;
    const m = this.openModal("moves", html);
    m.querySelectorAll("[data-mpu]").forEach((b) => (b.onclick = () => (this.sfx("place"), this.send({ type: "movePowerUp", uid: b.dataset.mpu, to: b.dataset.to }))));
    m.querySelectorAll("[data-mch]").forEach((b) => (b.onclick = () => (this.sfx("place"), this.send({ type: "moveCharacter", uid: b.dataset.mch, loc: Number(b.dataset.loc) }))));
    m.querySelector("[data-done]").onclick = () => (this.closeModal(), this.send({ type: "endMoves" }));
    m.querySelector("[data-close]").onclick = () => this.closeModal();
  }

  showLocation(li) {
    const L = this.locDef(li);
    const t = this.view.totals.locs[li];
    const destroyed = this.view.locations[li].destroyed;
    const html = `<div class="card-detail"><img class="art" src="${encodeURI(L.art)}" alt="${esc(L.name)}">
      <div><h3>${esc(L.name)}</h3><div class="chips-row"><span class="pill">Location</span>${destroyed ? '<span class="pill bad">Destroyed</span>' : ""}${this.view.suddenDeath === li ? '<span class="pill coin">Sudden Death</span>' : ""}</div>
      <div class="ability-box">${esc(L.description)}</div>
      <div class="breakdown"><div><span>You</span><b>${t.power[this.you]}</b></div><div><span>${esc(this.oppName())}</span><b>${t.power[this.opp]}</b></div>
      ${t.comboBonus[this.you] ? `<div><span>Your combo bonus</span><b>+${t.comboBonus[this.you]}</b></div>` : ""}${t.comboBonus[this.opp] ? `<div><span>Their combo bonus</span><b>+${t.comboBonus[this.opp]}</b></div>` : ""}</div></div></div>
      <div class="actions"><button class="btn small" type="button" data-close>CLOSE</button></div>`;
    const m = this.openModal("detail", html);
    m.querySelector("[data-close]").onclick = () => this.closeModal();
  }

  showCard({ uid, id, chip }) {
    let inst = null;
    let f = null;
    if (chip) uid = chip;
    if (uid) {
      f = this.rules.findOnBoard(this.dv || this.view, uid);
      inst = f ? f.card : this.view.players[this.you].hand.find((c) => c.uid === uid);
      if (inst) id = inst.id;
    }
    if (inst && inst.hidden) {
      const html = `<div class="card-detail"><img class="art" src="${this.backArt(inst.back || "character")}" alt="Face-down card"><div><h3>Face-down card</h3><div class="ability-box">${esc(this.oppName())} played this face down. It will be revealed during the reveal phase.</div></div></div><div class="actions"><button class="btn small" type="button" data-close>CLOSE</button></div>`;
      const m = this.openModal("detail", html);
      m.querySelector("[data-close]").onclick = () => this.closeModal();
      return;
    }
    const d = this.card(id);
    if (!d) return;
    this.ui.openCardModal(d, {
      unit: f && f.kind === "host" ? this.view.totals.units[uid] : null,
      stack: f && f.kind === "host" ? f.card.stack : null,
      faceDown: inst && inst.faceDown,
      where: f ? `${f.p === this.you ? "Your side" : this.oppName() + "'s side"} · ${this.locDef(f.li).name}` : null,
      board: this,
    });
  }

  // from: the page the player came back from. Its button is selected, so a second press can't resume.
  openPause(from = "resume") {
    if (this.ctrl.pause) this.ctrl.pause(true);
    const online = this.ctrl.kind === "online";
    const html = `<h2 class="center">PAUSED</h2>
      ${online ? '<p class="center muted" style="font-weight:800;margin-top:0">The match keeps going online while this menu is open.</p>' : ""}
      <div style="display:grid;gap:10px">
        <button class="btn green" type="button" data-p="resume">RESUME</button>
        <button class="btn blue" type="button" data-p="howto">HOW TO PLAY</button>
        <button class="btn purple" type="button" data-p="settings">SETTINGS</button>
        <button class="btn yellow" type="button" data-p="full">FULL SCREEN</button>
        <button class="btn red" type="button" data-p="leave">${online ? "LEAVE MATCH (FORFEIT)" : "QUIT TO MENU"}</button>
      </div>`;
    const m = this.openModal("pause", html, { dismissable: false, onClose: () => this.ctrl && this.ctrl.pause && this.ctrl.pause(false) });
    // The match stays paused while a page or question opened from here is showing.
    const leaveMenu = () => {
      this.modalOnClose = null;
      this.closeModal();
    };
    m.querySelector(`[data-p="${from}"]`).focus({ preventScroll: true });
    m.querySelector('[data-p="resume"]').onclick = () => this.closeModal();
    m.querySelector('[data-p="howto"]').onclick = () => (leaveMenu(), this.ui.showOverlayScreen("howto"));
    m.querySelector('[data-p="settings"]').onclick = () => (leaveMenu(), this.ui.showOverlayScreen("settings"));
    m.querySelector('[data-p="full"]').onclick = () => this.ui.toggleFullscreen();
    m.querySelector('[data-p="leave"]').onclick = () => (leaveMenu(), this.confirmLeave());
  }

  confirmLeave() {
    const online = this.ctrl.kind === "online";
    const live = this.view.phase !== "MATCH_COMPLETE";
    const html = `<h2 class="center">${online && live ? "Leave and forfeit?" : "Quit this match?"}</h2>
      <p class="center" style="font-weight:800">${online && live ? `${esc(this.oppName())} will win the match.` : "Your progress in this match will be lost."}</p>
      <div class="actions"><button class="btn gray" type="button" data-no>STAY</button><button class="btn red" type="button" data-yes>LEAVE</button></div>`;
    const m = this.openModal("confirm", html, { dismissable: false });
    m.querySelector("[data-no]").onclick = () => this.openPause("leave");
    m.querySelector("[data-yes]").onclick = async () => {
      this.modalOnClose = null;
      this.closeModal();
      const ctrl = this.ctrl;
      this.ui.exitMatch();
      await ctrl.leave();
    };
  }

  // ================================================================== results
  showResults() {
    const v = this.view;
    if (!v || !v.result) return;
    const r = v.result;
    const win = r.winner === this.you;
    const draw = r.winner === null;
    const verdict = draw ? "DRAW!" : win ? "VICTORY!" : "DEFEAT";
    const names = [v.players[0].name, v.players[1].name];
    const why = {
      locations: `${esc(draw ? "" : names[r.winner])} won ${Math.max(...r.wins)} of 3 locations`,
      combined: `Locations were split, so total Coin Power decided it`,
      suddenDeath: `Super Star Showdown: the last location decided it`,
      forfeit: `${esc(names[r.forfeitedBy ?? 1 - (r.winner ?? 0)])} left the match`,
      disconnect: `${esc(names[1 - (r.winner ?? 0)])} disconnected`,
      draw: "Same locations won and same total Coin Power",
    }[r.reason];
    const locs = v.locations
      .map((l, li) => {
        const L = this.db.locations[l.id];
        const pl = r.perLoc.find((x) => x.li === li);
        if (!pl) return `<div class="res-loc destroyed" style="animation-delay:${li * 0.12}s"><img src="${encodeURI(L.art)}" alt=""><b>${esc(L.name)}</b><span class="winner-tag tie">Destroyed</span></div>`;
        const w = pl.winner === null ? "tie" : pl.winner === this.you ? "me" : "opp";
        return `<div class="res-loc" style="animation-delay:${li * 0.12}s"><img src="${encodeURI(L.art)}" alt=""><b>${esc(L.name)}</b>
          <div class="score"><span style="color:var(--me)">${pl.power[this.you]}</span><span>–</span><span style="color:var(--opp)">${pl.power[this.opp]}</span></div>
          <span class="winner-tag ${w}">${w === "tie" ? "Tie" : w === "me" ? "You win" : esc(this.oppName()) + " wins"}</span></div>`;
      })
      .join("");
    const room = this.room;
    const online = this.ctrl.kind === "online";
    let rematchNote = "";
    if (online && room) {
      if (room.endedBy) rematchNote = `<p class="muted" style="font-weight:800">${room.endedBy === (this.you === 0 ? "guestLeft" : "hostLeft") ? esc(this.oppName()) + " left the room." : "You left the room."}</p>`;
      else if (room.rematch && room.rematch[this.you]) rematchNote = `<p class="muted" style="font-weight:800">Waiting for ${esc(this.oppName())} to accept the rematch…</p>`;
      else if (room.rematch && room.rematch[this.opp]) rematchNote = `<p style="font-weight:900;color:var(--green-dark)">${esc(this.oppName())} wants a rematch!</p>`;
    }
    const canRematch = !(online && room && room.endedBy);
    const html = `<div class="results">
      <h2 class="verdict ${draw ? "draw" : win ? "" : "lose"}">${verdict}</h2>
      <div style="font-weight:900;font-size:18px">${draw ? "Nobody wins this one" : esc(names[r.winner]) + " wins!"}</div>
      <div class="muted" style="font-weight:800">${why || ""}</div>
      <div class="res-locs">${locs}</div>
      <div class="res-summary"><div class="box">Locations won: You ${r.wins[this.you]} · ${esc(this.oppName())} ${r.wins[this.opp]}</div><div class="box">Combined Coin Power: You ${r.combined[this.you]} · ${esc(this.oppName())} ${r.combined[this.opp]}</div></div>
      ${rematchNote}
      <div class="actions">${canRematch ? `<button class="btn green" type="button" data-rematch>REMATCH</button>` : ""}<button class="btn blue" type="button" data-board>VIEW BOARD</button><button class="btn red" type="button" data-menu>MAIN MENU</button></div></div>`;
    const m = this.openModal("results", html, { dismissable: false });
    m.querySelector(".modal").style.width = "min(820px, 100%)";
    if (m.querySelector("[data-rematch]"))
      m.querySelector("[data-rematch]").onclick = async () => {
        this.sfx("button");
        try {
          await this.ctrl.rematch();
          if (this.ctrl.kind === "local") this.closeModal();
          else this.showResults();
        } catch (err) {
          this.toast(err.message, "error");
        }
      };
    m.querySelector("[data-board]").onclick = () => this.closeModal();
    m.querySelector("[data-menu]").onclick = async () => {
      const ctrl = this.ctrl;
      this.modalOnClose = null;
      this.closeModal();
      this.ui.exitMatch();
      if (ctrl.kind === "online") await ctrl.leave();
      else ctrl.dispose();
    };
    if (!this.celebrated) {
      this.celebrated = true;
      setTimeout(() => (this.celebrated = false), 4000);
      if (win) {
        this.sfx("victory");
        this.fx.rain("confetti", 160);
        this.audio.playMusic("victory");
      } else if (!draw) this.sfx("defeat");
    }
  }

  onPresence(online) {
    if (online) {
      if (this.oppOfflineSince) this.toast(`${this.oppName()} reconnected`, "good");
      this.oppOfflineSince = null;
    } else {
      this.oppOfflineSince = Date.now();
      this.toast(`${this.oppName()} disconnected. Waiting for them to come back…`);
      clearTimeout(this.claimTimer);
      this.claimTimer = setTimeout(() => this.view && this.renderActions(), 76000);
    }
    this.renderTop();
  }

  // ================================================================== events → effects
  describe(ev) {
    const v = this.view;
    const who = (p) => (p === this.you ? "You" : v.players[p].name);
    const nm = (id) => (id ? this.card(id).name : "a card");
    const ln = (li) => (li === null || li === undefined ? "" : this.locDef(li).name);
    const side = ev.player === undefined ? "sys" : ev.player === this.you ? "me" : "opp";
    switch (ev.type) {
      case "matchStart":
        return { side: "sys", text: `Match started at ${ev.locations.map((id) => this.db.locations[id].name).join(", ")}.` };
      case "roundStart":
        return { side: "sys", text: `Round ${ev.round} begins. ${who(ev.firstPlayer)} reveal${ev.firstPlayer === this.you ? "" : "s"} first.` };
      case "draw":
        if (ev.cards) return { side, text: `${who(ev.player)} drew ${ev.cards.map(nm).join(", ") || "nothing"}.` };
        return { side, text: `${who(ev.player)} drew ${ev.count} ${ev.deck === "powerup" ? "Power-Up" : "Character"} card${ev.count === 1 ? "" : "s"}.` };
      case "submitted":
        return { side, text: ev.auto ? `${who(ev.player)} had no card to play.` : `${who(ev.player)} locked in ${ev.count} card${ev.count === 1 ? "" : "s"}.` };
      case "placed":
        return { side, text: `${who(ev.player)} placed ${ev.items.length} card${ev.items.length === 1 ? "" : "s"} face down.` };
      case "reveal":
        return { side, text: `${who(ev.player)} revealed ${nm(ev.cardId)} at ${ln(ev.loc)}.` };
      case "coins":
        return { side, text: `${this.nameOfUid(ev.host)} stacked ${ev.cards.map(nm).join(" + ")}${ev.doubled ? " (Star Road x2)" : ""}.` };
      case "steal":
        return { side, text: `${this.nameOfUid(ev.toHost, "A character")} ${ev.verb === "Pull" ? "pulled" : "stole"} ${nm(ev.cardId)}.` };
      case "discard":
        return { side, text: `${ev.shout ? ev.shout + " " : ""}${nm(ev.cardId)} was discarded.` };
      case "attack":
        return { side, text: `${nm(ev.cardId)} hit ${ev.toHostId ? nm(ev.toHostId) : "a face-down card"} (${powerLabel(this.card(ev.cardId))}).` };
      case "fizzle":
        return { side, text: `${ev.cardId ? nm(ev.cardId) + ": " : ""}${ev.reason}.` };
      case "move":
        return { side, text: ev.toHost ? `${who(ev.player)} moved ${nm(ev.cardId)} to ${this.nameOfUid(ev.toHost)}.` : `${who(ev.player)} moved ${nm(ev.cardId)} to ${ln(ev.toLoc)}.` };
      case "combo":
        return { side, text: `${ev.name}! ${who(ev.player)} get${ev.player === this.you ? "" : "s"} +3 at the other locations.` };
      case "comboEnd":
        return { side, text: `${ev.name} broke up.` };
      case "showdown":
        return { side: "sys", text: `SUPER STAR SHOWDOWN at ${ln(ev.loc)}! The other locations were destroyed.` };
      case "roundEnd":
        return { side: "sys", text: `Round ${ev.round} totals: ${ev.totals.map((t, li) => (t ? `${ln(li)} ${t[this.you]}–${t[this.opp]}` : null)).filter(Boolean).join(" · ")}` };
      case "matchEnd":
        return { side: "sys", text: ev.result.winner === null ? "The match is a draw." : `${who(ev.result.winner)} won the match!` };
      case "reshuffle":
        return { side: "sys", text: `The ${ev.deck} discard pile was shuffled back into its deck.` };
      case "movePhase":
        return { side: "sys", text: "Start of round: cards may move." };
      default:
        return null;
    }
  }

  renderLog() {
    const list = this.logDrawer.querySelector(".log-list");
    const rows = [];
    for (const ev of this.view.log) {
      const d = this.describe(ev);
      if (d) rows.push(`<div class="ev ${d.side}"><div class="rnd">Round ${ev.round || 0}</div>${esc(d.text)}</div>`);
    }
    list.innerHTML = rows.reverse().join("");
  }

  async playEvents(events, initial) {
    if (this.logDrawer && this.logDrawer.classList.contains("open")) this.renderLog();
    if (!events.length) return;
    let delay = 0;
    const step = 180;
    let hold = 0;
    for (const ev of events) {
      const at = delay;
      setTimeout(() => this.effect(ev, initial), scaled(at));
      delay += ["reveal", "coins", "steal", "discard", "attack"].includes(ev.type) ? step : 40;
      if (ev.type === "combo") hold += 1800;
      if (ev.type === "showdown") hold += 3200;
      if (ev.type === "roundStart") hold += 1300;
      if (ev.type === "reveal") hold += 500;
    }
    this.hold(delay + hold);
  }

  effect(ev, initial) {
    const v = this.view;
    if (!v) return;
    const mine = ev.player === this.you;
    switch (ev.type) {
      case "matchStart":
        this.sfx("shuffle");
        banner("SHUFFLE!", "Three locations have been chosen", "round", 1100);
        break;
      case "roundStart":
        if (this.lastRoundBanner === ev.round) break;
        this.lastRoundBanner = ev.round;
        if (ev.round > v.maxRounds) break;
        this.sfx("turn");
        banner(ev.round === v.maxRounds ? "FINAL ROUND" : `ROUND ${ev.round}`, ev.firstPlayer === this.you ? "You reveal first" : `${v.players[ev.firstPlayer].name} reveals first`, ev.suddenDeath !== null && ev.suddenDeath !== undefined ? "sd" : "round", 1100);
        break;
      case "draw":
        if (mine && !initial) this.sfx("draw");
        break;
      case "placed":
        this.sfx("place");
        break;
      case "reveal": {
        this.sfx("reveal");
        const el = this.el(ev.uid);
        const d = this.card(ev.cardId);
        if (el && isPowerUpDef(d) && !isNegativeDef(d)) {
          const c = this.centerOf(el);
          setTimeout(() => {
            this.sfx("powerup");
            this.fx.burst(c.x, c.y, "star", 12, { speed: 260 });
            if (d.multiplier) popWord(c.x, c.y - 20, "x2!", "#ff6fb0");
          }, scaled(300));
        }
        if (el && el.classList.contains("card")) this.fx.burst(this.centerOf(el).x, this.centerOf(el).y, "spark", 10, { speed: 200 });
        if (ev.round === v.round && v.phase === "REVEAL_PHASE" && v.revealTurn === this.you && ev.player !== this.you) setTimeout(() => this.sfx("turn"), scaled(500));
        break;
      }
      case "coins": {
        const el = this.el(ev.host);
        const c = this.centerOf(el);
        const total = ev.cards.reduce((n, id) => n + (this.card(id).coinPower || 0), 0);
        this.sfx("coin");
        this.fx.burst(c.x, c.y, "coin", 10 + total * 2, { speed: 320 });
        popWord(c.x, c.y - 30, `+${total}`, "#ffcc29");
        if (ev.doubled) setTimeout(() => popWord(c.x, c.y - 70, "STAR ROAD x2!", "#9be6ff"), scaled(250));
        if (el) el.classList.add("powered");
        break;
      }
      case "steal": {
        const el = this.el(ev.toHost);
        const c = this.centerOf(el);
        this.sfx("steal");
        popWord(c.x, c.y - 20, ev.verb === "Pull" ? "PULLED!" : "STOLEN!", "#b388ff");
        this.fx.burst(c.x, c.y, "spark", 14, { colors: ["#b388ff", "#fff"] });
        break;
      }
      case "discard": {
        const el = this.el(ev.host) || this.root.querySelector(`.lane[data-li="${ev.loc}"] .loc`);
        const c = this.centerOf(el);
        this.sfx("discard");
        const shout = ev.shout || "DISCARD!";
        popWord(c.x, c.y - 10, shout, shout === "INKED!" ? "#2e2a55" : "#ff4d5e");
        this.fx.burst(c.x, c.y, shout === "INKED!" ? "ink" : "fire", 22, { speed: 300 });
        if (/BOOM|EXPLODE/.test(shout)) shakeScreen();
        break;
      }
      case "attack": {
        const el = this.el(ev.toHost);
        const c = this.centerOf(el);
        this.sfx("attack");
        popWord(c.x, c.y - 10, "HIT!", "#ff8a1f");
        this.fx.burst(c.x, c.y, "smoke", 12, { speed: 220 });
        if (el) {
          el.classList.add("hit");
          setTimeout(() => el && el.classList.remove("hit"), 600);
        }
        break;
      }
      case "fizzle": {
        const el = this.el(ev.source) || (ev.loc !== undefined ? this.root.querySelector(`.lane[data-li="${ev.loc}"] .loc`) : null);
        if (el) {
          const c = this.centerOf(el);
          popWord(c.x, c.y - 20, "MISS!", "#c9ccd9");
        }
        break;
      }
      case "combo": {
        const smb = ev.combo === "superMarioBros";
        this.sfx("combo");
        banner(ev.name + "!", `${ev.player === this.you ? "You get" : v.players[ev.player].name + " gets"} +3 Coin Power at the other locations`, smb ? "combo-smb" : "combo-bowser", 1700);
        const lane = this.root.querySelector(`.lane[data-li="${ev.loc}"]`);
        const c = this.centerOf(lane);
        this.fx.burst(c.x, c.y, smb ? "confetti" : "fire", 50, { speed: 520 });
        break;
      }
      case "comboEnd":
        this.toast(`${ev.name} broke up!`);
        break;
      case "showdown": {
        this.sfx("showdown");
        flash();
        shakeScreen();
        banner("SUPER STAR SHOWDOWN!", "SUDDEN DEATH: only this location counts now", "showdown", 2600);
        const lane = this.root.querySelector(`.lane[data-li="${ev.loc}"]`);
        const c = this.centerOf(lane);
        this.fx.burst(c.x, c.y, "star", 60, { speed: 700 });
        for (const li of ev.destroyed) {
          const l = this.root.querySelector(`.lane[data-li="${li}"]`);
          if (l) {
            l.classList.add("crumble");
            const lc = this.centerOf(l);
            this.fx.burst(lc.x, lc.y, "smoke", 30, { speed: 300 });
          }
        }
        break;
      }
      case "roundEnd":
        for (const el of this.root.querySelectorAll(".total")) {
          el.classList.remove("bump");
          void el.offsetWidth;
          el.classList.add("bump");
        }
        break;
      case "move":
        this.sfx("place");
        break;
      case "reshuffle":
        this.toast("Discards shuffled back into the deck");
        break;
      default:
    }
  }
}

export { wait };
