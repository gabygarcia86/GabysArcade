/*
 * The battle controller: deployment, input, highlights, the attack preview and the
 * animated playback of rule-engine events (dice, projectiles, damage, effects).
 *
 *   solo    the rules engine runs here; the computer plays side 1. Dice come from a
 *           seeded generator (from the server for signed-in players, so the server can
 *           replay and verify the whole battle before paying a reward).
 *   online  the Edge Function is the referee. This browser only sends requests
 *           ("move a3 to E5", "attack b7") and animates the events the server returns
 *           or broadcasts: it never decides a roll, damage or position itself.
 */
import { el } from "../utilities/dom.js";
import { audio, attackSound, moveSound } from "../audio/audio.js";
import { Settings } from "../core/settings.js";
import { UNIT_BY_ID, DICE } from "../data/units.js";
import { FACTION_BY_ID } from "../data/factions.js";
import { MAP_BY_ID } from "../data/maps.js";
import {
  createMatch, deployRows, inDeployZone, validateDeployment, applyDeployment, startBattle, applyAction,
  legalMoves, attackTargets, attackBlock, abilityInfo, abilityBlock, abilityTargets, abilityArea, armyAlive,
} from "../rules/engine.js";
import { previewTable, expectedHit, unitById, unitAt, targetById, effRange } from "../rules/combat.js";
import { key, pathTo, dist } from "../rules/grid.js";
import { mulberry32 } from "../rules/rng.js";
import { nextAction, chooseDeployment } from "../ai/ai.js";
import { cellToWorld, cellName } from "../board/boardScene.js";
import { projectileFor } from "./effects.js";
import { Hud } from "./hud.js";
import { app } from "../app.js";
import { SERVER, friendlyNetError } from "../multiplayer/net.js";
import { toast, openModal, closeModal, confirmBox, END_REASON, avatarEl, FACTION_EMBLEM, goldBadge } from "../ui/ui.js";
import { settingsPanel } from "../ui/settings.js";
import { profile } from "../progression/profileStore.js";
import { isTouchDevice, sleep, fmt } from "../utilities/dom.js";
import * as THREE from "three";

const AMBIENCE = {
  royal_courtyard: "birds", frozen_fortress: "snow", enchanted_forest: "birds", volcanic_wasteland: "fire",
  desert_kingdom: "wind", haunted_graveyard: "crows", dwarven_stronghold: "forge", celestial_temple: "chimes",
};
const STATUS_TEXT = { burn: "Burning", slow: "Slowed", stun: "Stunned", mark: "Marked", sunder: "Armor broken", aim: "Aiming", regen: "Regenerating", buff: "Inspired" };
const ABILITY_SOUND = { buff: "buff", aim: "buff", heal: "heal", build: "build", summon: "dark", mark: "magic", strike: "sword", blast: "boom", chain: "lightning", line: "fire" };

export class Battle {
  /**
   * opts: { mode, mySide, mapId, players: [{ faction, army, name, avatar, level }],
   *         difficulty, seed, soloCtx, setup (solo), matchId, link, view (online), onExit }
   */
  constructor(opts) {
    this.o = opts;
    this.mode = opts.mode;
    this.mySide = opts.mySide || 0;
    this.board = app.board;
    this.dice = app.dice;
    this.fx = app.effects;
    this.players = opts.players;
    this.mapId = opts.mapId;
    this.phase = "loading";
    this.state = null;
    this.seq = 0;
    this.sel = null;
    this.abilityMode = false;
    this.pending = null;
    this.busy = false;
    this.inbox = [];
    this.awaiting = false;
    this.closed = false;
    this.touch = isTouchDevice();
    this.record = { deployments: [null, null], actions: [] };
    this.startedAt = Date.now();
    this.offset = 0;
    this.hud = new Hud({
      onEndTurn: () => this.endTurn(),
      onAbility: () => this.toggleAbility(),
      onMenu: () => this.openMenu(),
      onResetCamera: () => { audio.play("click"); this.board.resetCamera(); },
      onAttackConfirm: () => { if (this.pending && this.pending.kind === "attack") this.act({ type: "attack", unit: this.sel, target: this.pending.target }); },
    });
    this.keyHandler = (e) => this.onKey(e);
    window.addEventListener("keydown", this.keyHandler);
    this.offs = [];
  }

  // ------------------------------------------------------------------ lifecycle
  async begin() {
    app.battle = this;
    const b = this.board;
    this.hud.setPlayers(this.players, this.players.map((p) => p.armySize || (p.army || []).length), null, this.mySide);
    this.hud.setTurn("Preparing", MAP_BY_ID[this.mapId] ? MAP_BY_ID[this.mapId].name : "");
    this.hud.showBattleControls(false);
    await b.loadMap(this.mapId, [this.players[0].faction, this.players[1].faction]);
    app.renderer.setScene(b.scene, b.camera);
    b.clearPieces();
    b.clearHighlights();
    b.setCursor(null);
    b.showPath(null);
    b.setViewSide(this.mySide);
    b.setActive(true);
    b.setBarsVisible("always");
    this.dice.restAt(6);
    this.dice.setFaction(this.players[this.mySide].faction);
    b.onTap = (cell, pt) => this.onTap(cell, pt);
    b.onHover = (cell) => this.onHover(cell);
    audio.setMood("battle");
    audio.ambience(AMBIENCE[this.mapId] || "wind");
    this.dice.onBounce = () => audio.play("diceLand", { volume: 0.5 });
    if (this.mode === "solo") this.beginSolo();
    else this.beginOnline();
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    window.removeEventListener("keydown", this.keyHandler);
    for (const off of this.offs) off();
    if (this.o.link) this.o.link.close();
    this.hud.destroy();
    this.board.onTap = null;
    this.board.onHover = null;
    this.board.clearHighlights();
    this.board.setCursor(null);
    this.board.showPath(null);
    this.board.clearPieces();
    audio.ambience(null);
    if (app.battle === this) app.battle = null;
    closeModal();
  }

  exit() {
    this.close();
    if (this.o.onExit) this.o.onExit();
  }

  update(dt) {
    if (this.closed) return;
    this.hud.update(dt);
    if (this.mode === "online" && this.phase === "battle" && this.hud.timerEnd && this.hud.timeLeft() < -5000 && !this.timerPoked) {
      this.timerPoked = true; // let the server end the turn
      this.o.link.ping();
      setTimeout(() => { this.timerPoked = false; }, 4000);
    }
  }

  // ------------------------------------------------------------------ solo
  beginSolo() {
    this.diceRng = mulberry32(this.o.seed);
    this.aiRng = mulberry32((this.o.seed ^ 0x5bd1e995) >>> 0);
    this.state = createMatch({
      mapId: this.mapId,
      players: this.players.map((p) => ({ faction: p.faction, army: p.army, name: p.name })),
    });
    this.startDeploy();
  }

  // ------------------------------------------------------------------ online
  beginOnline() {
    const link = this.o.link;
    this.offs.push(link.on("view", (v) => this.onView(v)));
    this.offs.push(link.on("server", (p) => this.onServer(p)));
    this.offs.push(link.on("ping", (r) => this.onPing(r)));
    this.offs.push(link.on("status", (s) => this.onLinkStatus(s)));
    this.offs.push(link.on("error", (e) => toast(friendlyNetError(e), "err")));
    if (this.o.view) this.onView(this.o.view);
    else link.refresh();
  }

  onLinkStatus(s) {
    if (this.phase === "over") return;
    if (s === "offline") this.hud.disconnect("Connection lost. Reconnecting…");
    else if (this.hud.disc.textContent.startsWith("Connection lost")) this.hud.disconnect(null);
  }

  onPing(r) {
    if (this.phase === "over" || this.closed) return;
    if (r.serverNow) this.offset = Date.parse(r.serverNow) - Date.now();
    const gone = r.opponentSeenAgo;
    if (gone == null || gone < 25000) {
      if (this.discShown) { this.discShown = false; this.hud.disconnect(null); toast("Your opponent is back.", "good"); }
      return;
    }
    this.discShown = true;
    const left = Math.max(0, Math.ceil((r.abandonAfter - gone) / 1000));
    if (left > 0) this.hud.disconnect(`Opponent disconnected. They have ${left}s to come back.`);
    else {
      this.hud.disconnect("Opponent has left the battle.", [el("button.btn.primary.small", {
        text: "CLAIM VICTORY",
        onclick: async (e) => {
          e.target.disabled = true;
          try {
            await SERVER.claim(this.o.matchId);
            this.o.link.refresh();
          } catch (err) {
            toast(friendlyNetError(err), "err");
            e.target.disabled = false;
          }
        },
      })]);
    }
  }

  onView(v) {
    if (this.closed) return;
    this.view = v;
    this.mySide = v.side;
    if (v.match.serverNow) this.offset = Date.parse(v.match.serverNow) - Date.now();
    for (const p of v.players) {
      const me = this.players[p.side];
      Object.assign(me, { name: p.name || me.name, avatar: p.avatar, level: p.level, faction: p.faction });
      if (p.army) me.army = p.army;
    }
    const st = v.match.status;
    if (st === "deploy") {
      if (this.phase === "loading" || this.phase === "deploy" || this.phase === "waiting") {
        if (!this.state) this.state = v.state;
        if (v.me.deployReady) {
          if (this.phase !== "waiting") this.enterWaiting();
          this.updateWaiting();
        } else if (this.phase === "loading") {
          this.state = v.state;
          this.startDeploy();
        }
        this.updateDeployTimer();
      }
      return;
    }
    if (st === "battle") {
      if (this.phase === "loading" || this.phase === "deploy" || this.phase === "waiting") {
        this.state = v.state;
        this.seq = v.match.seq;
        this.turnDeadline = v.match.turnDeadline;
        this.reveal([{ t: "start", first: v.state.firstSide }, { t: "turn", side: v.state.active, turn: v.state.turn }]);
        return;
      }
      if (this.phase === "battle") {
        this.turnDeadline = v.match.turnDeadline;
        this.drawOffer = v.match.drawOfferSide;
        if (v.match.seq > this.seq && !this.busy && !this.awaiting && !this.inbox.length) this.resync(v.state, v.match.seq);
        else this.refreshHud();
      }
      return;
    }
    if (st === "completed" || st === "cancelled") {
      if (this.phase === "over") return;
      if (this.busy || this.awaiting) { setTimeout(() => this.o.link.refresh(), 800); return; }
      if (v.state && (this.phase === "battle" || this.phase === "loading")) {
        this.state = v.state;
        if (this.phase !== "battle") this.syncPieces(false);
      }
      const me = v.players.find((p) => p.side === this.mySide) || {};
      const results = {};
      for (const p of v.players) results[p.side] = { result: p.result, gold: p.gold, xp: p.xp, note: p.note };
      this.finish({ winner: v.match.winnerSide, reason: v.match.endReason, results, my: me });
    }
  }

  onServer(p) {
    if (this.closed) return;
    if (p.kind === "events" || p.kind === "start") {
      this.inbox.push(p);
      this.drain();
    } else if (p.kind === "deployed") {
      if (p.side !== this.mySide) toast("Your opponent has deployed their army.");
    } else if (p.kind === "draw_offer") {
      if (p.side !== this.mySide) this.askDraw();
    } else if (p.kind === "draw_declined") {
      if (p.side !== this.mySide) toast("Your draw offer was declined.");
    } else if (p.kind === "over") {
      this.overPayload = p;
      if (!this.busy && !this.awaiting && !this.inbox.length) this.o.link.refresh();
    }
  }

  /** Plays broadcast events in order; resyncs from the server if one was missed. */
  async drain() {
    if (this.draining || this.busy || this.awaiting) return;
    this.draining = true;
    try {
      while (this.inbox.length && !this.closed) {
        this.inbox.sort((a, b) => a.seq - b.seq);
        const p = this.inbox.shift();
        if (p.kind === "start") {
          if (this.phase === "deploy" || this.phase === "waiting" || this.phase === "loading") {
            this.state = p.state;
            this.seq = p.seq;
            this.turnDeadline = p.turnDeadline;
            await this.reveal(p.events);
          }
          continue;
        }
        if (this.phase !== "battle") { this.o.link.refresh(); continue; }
        if (p.seq <= this.seq) continue;
        if (p.seq !== this.seq + 1) { this.inbox = []; this.o.link.refresh(); break; }
        this.busy = true;
        this.clearSelection();
        await this.play(p.events);
        this.state = p.state;
        this.seq = p.seq;
        if (p.turnDeadline) this.turnDeadline = p.turnDeadline;
        this.busy = false;
        this.syncBars();
        this.afterAction();
      }
    } finally {
      this.draining = false;
      this.busy = false;
    }
    if (this.overPayload || (this.state && this.state.phase === "over")) this.o.link.refresh();
  }

  /** Rebuilds the board from a server state (after missing events or reconnecting). */
  async resync(state, seq) {
    this.state = state;
    this.seq = seq;
    await this.syncPieces(false);
    this.afterAction();
  }

  // ------------------------------------------------------------------ deployment
  startDeploy() {
    this.phase = "deploy";
    const side = this.mySide;
    this.army = this.players[side].army.slice();
    this.placed = this.army.map(() => null); // index -> {x,y}
    this.deploySel = 0;
    this.board.clearHighlights();
    this.board.highlight(this.deployCells(side), "deploy");
    this.board.highlight(this.deployCells(1 - side), "deployEnemy");
    this.hud.setTurn("Deployment", this.mode === "online" ? "Hidden from your opponent" : "Place your units");
    this.hud.banner("DEPLOY YOUR ARMY", "Your opponent can't see where you place your units", "small", 2200);
    this.board.resetCamera(false, window.innerHeight < 520 ? 2.6 : 1.4);
    audio.play("warhorn");
    this.drawDeploy();
    this.updateDeployTimer();
  }

  deployCells(side) {
    const out = [];
    for (const y of deployRows(this.state, side)) for (let x = 0; x < this.state.size; x++) out.push([x, y]);
    return out;
  }

  updateDeployTimer() {
    if (this.mode !== "online" || !this.view) return;
    const dl = this.view.match.deployDeadline;
    if (dl) this.hud.setTurn("Deployment", this.phase === "waiting" ? "Waiting" : "Hidden from opponent", dl, this.offset);
  }

  drawDeploy() {
    this.hud.showDeploy({
      army: this.army, placed: this.placed, selected: this.deploySel,
      onPick: (i) => {
        this.deploySel = i;
        this.drawDeploy();
        const p = this.placed[i];
        this.board.setCursor(p ? { x: p.x, y: p.y } : null);
      },
      onAuto: () => this.autoDeploy(),
      onClear: () => { audio.play("deselect"); this.army.forEach((_, i) => this.unplace(i)); this.deploySel = 0; this.drawDeploy(); },
      onConfirm: () => this.confirmDeploy(),
      info: this.mode === "online" ? "" : "",
    });
  }

  async place(i, x, y) {
    const id = "d" + i;
    this.placed[i] = { x, y };
    const u = { id, type: this.army[i], side: this.mySide, x, y, hp: 1, maxHp: 1, st: {} };
    const old = this.board.piece(id);
    if (old) {
      cellToWorld(x, y, old.root.position);
      this.board.setPieceCell(id, x, y);
    } else {
      const pc = await this.board.addPiece(u, this.players[this.mySide].faction);
      if (this.placed[i] && pc) { cellToWorld(this.placed[i].x, this.placed[i].y, pc.root.position); this.board.setPieceCell(id, this.placed[i].x, this.placed[i].y); }
      this.board.setBarsVisible("none");
    }
  }

  unplace(i) {
    if (!this.placed[i]) return;
    this.placed[i] = null;
    this.board.removePiece("d" + i, false);
  }

  onDeployTap(cell) {
    if (!cell) return;
    const side = this.mySide;
    const at = this.placed.findIndex((p) => p && p.x === cell.x && p.y === cell.y);
    if (at >= 0) {
      // tap a placed unit: select it (tap again to send it back to the tray)
      if (this.deploySel === at) { audio.play("deselect"); this.unplace(at); this.board.setCursor(null); }
      else { audio.play("select"); this.deploySel = at; this.board.setCursor(cell); }
      this.drawDeploy();
      return;
    }
    if (!inDeployZone(this.state, side, cell.x, cell.y)) { audio.play("error"); this.hud.setMessage("Place units on the gold squares of your deployment zone."); setTimeout(() => this.hud.setMessage(""), 1800); return; }
    let i = this.deploySel;
    if (i == null || i < 0 || i >= this.army.length) i = this.placed.findIndex((p) => !p);
    if (i < 0) return;
    audio.play("place");
    this.place(i, cell.x, cell.y);
    // next unplaced unit
    const next = this.placed.findIndex((p) => !p);
    this.deploySel = next >= 0 ? next : null;
    this.board.setCursor(null);
    this.drawDeploy();
  }

  autoDeploy() {
    audio.play("page");
    const rng = mulberry32((Math.random() * 2 ** 31) >>> 0);
    const s = { ...this.state, players: this.state.players.map((p, i) => (i === this.mySide ? { ...p, army: this.army } : p)) };
    const list = chooseDeployment(s, this.mySide, rng);
    const used = new Set();
    list.forEach((pl) => {
      const i = this.army.findIndex((t, k) => t === pl.type && !used.has(k));
      used.add(i);
      this.place(i, pl.x, pl.y);
    });
    this.deploySel = null;
    this.board.setCursor(null);
    this.drawDeploy();
  }

  placements() {
    return this.army.map((type, i) => ({ type, x: this.placed[i].x, y: this.placed[i].y }));
  }

  async confirmDeploy() {
    if (this.placed.some((p) => !p)) return;
    const list = this.placements();
    const err = validateDeployment(this.state, this.mySide, list);
    if (err) { audio.play("error"); toast(err, "err"); return; }
    audio.play("bell");
    this.board.setCursor(null);
    if (this.mode === "solo") {
      applyDeployment(this.state, 0, list);
      const ai = chooseDeployment(this.state, 1, this.aiRng);
      applyDeployment(this.state, 1, ai);
      this.record.deployments = [list, ai];
      const events = startBattle(this.state, this.diceRng);
      await this.reveal(events);
      return;
    }
    this.hud.hideDeploy();
    this.hud.waiting("Sending orders");
    try {
      await SERVER.deploy(this.o.matchId, list);
      this.enterWaiting();
      this.o.link.refresh();
    } catch (e) {
      this.hud.waiting(null);
      toast(friendlyNetError(e), "err");
      this.drawDeploy();
      this.o.link.refresh();
    }
  }

  enterWaiting() {
    this.phase = "waiting";
    this.hud.hideDeploy();
    this.board.clearHighlights("deploy");
    this.updateWaiting();
  }

  updateWaiting() {
    this.hud.waiting("Waiting for your opponent to deploy", "The battle starts as soon as both armies are in place.", [
      el("button.btn.small.danger", { text: "LEAVE", onclick: () => this.resign() }),
    ]);
  }

  // ------------------------------------------------------------------ reveal and start
  async reveal(events) {
    this.phase = "battle";
    this.busy = true;
    this.hud.hideDeploy();
    this.hud.waiting(null);
    this.board.clearHighlights();
    for (let i = 0; i < (this.army || []).length; i++) this.board.removePiece("d" + i, false);
    audio.play("warhorn");
    this.board.resetCamera();
    this.hud.banner("THE BATTLE BEGINS", "Armies revealed", "", 2000);
    await this.syncPieces(true);
    this.board.setBarsVisible("always");
    this.hud.showBattleControls(true);
    await sleep(900);
    const start = events.find((e) => e.t === "start");
    if (start) await this.coinFlip(start.first);
    await this.play(events.filter((e) => e.t !== "start"));
    this.busy = false;
    this.afterAction();
    if (this.mode === "solo") this.maybeAi();
    else this.drain();
  }

  coinFlip(first) {
    const f0 = this.players[0].faction, f1 = this.players[1].faction;
    const winner = this.players[first];
    const turns = 1800 + (first === 0 ? 0 : 180);
    const face = (fid, cls) => el(`div.f${cls}`, { style: { background: `radial-gradient(circle at 35% 30%, ${FACTION_BY_ID[fid].colors.primary}, ${FACTION_BY_ID[fid].colors.dark})` }, text: FACTION_EMBLEM[fid] });
    audio.play("coins");
    const p = openModal([
      el("h2.center", { text: "Who strikes first?" }),
      el("div.coin-flip", {}, el("div.c", { style: { "--turns": `${turns}deg` } }, face(f0, ""), face(f1, ".b"))),
      el("p.center", { style: { fontSize: "1.15em" } }, el("b.gold-text", { text: first === this.mySide ? "You move first!" : `${winner.name} moves first.` })),
    ], { dismissable: false, noFocus: true });
    return Promise.race([p, sleep(2600).then(() => closeModal())]);
  }

  /** Makes the 3D pieces match the state (adds, moves and removes). */
  async syncPieces(appear) {
    const s = this.state;
    const want = new Set(s.units.map((u) => u.id));
    for (const id of [...this.board.pieces.keys()]) if (!want.has(id)) this.board.removePiece(id, false);
    const jobs = [];
    let k = 0;
    for (const u of s.units) {
      const p = this.board.piece(u.id);
      if (p && p.type === u.type) {
        cellToWorld(u.x, u.y, p.root.position);
        this.board.setPieceCell(u.id, u.x, u.y);
        p.restFacing();
        this.board.updateBar(u);
      } else {
        jobs.push(this.board.addPiece(u, s.players[u.side].faction, { appear, delay: appear ? (u.side === this.mySide ? 0 : 0.35) + 0.04 * k++ : 0 }));
      }
    }
    const wantS = new Set(s.structures.map((x) => x.id));
    for (const id of [...this.board.structures.keys()]) if (!wantS.has(id)) this.board.removeStructure(id, false);
    for (const st of s.structures) {
      if (this.board.structures.has(st.id)) this.board.updateStructure(st);
      else jobs.push(this.board.addStructure(st));
    }
    await Promise.all(jobs);
    this.syncBars();
  }

  syncBars() {
    if (!this.state) return;
    for (const u of this.state.units) this.board.updateBar(u, u.id === this.sel);
    for (const s of this.state.structures) this.board.updateStructure(s);
  }

  // ------------------------------------------------------------------ input
  myTurn() {
    return this.phase === "battle" && this.state && this.state.phase === "battle" && this.state.active === this.mySide && !this.busy && !this.awaiting;
  }

  onKey(e) {
    if (this.closed || e.target.tagName === "INPUT") return;
    if (document.getElementById("modal").hidden === false) return;
    const k = e.key.toLowerCase();
    if (k === "escape") { if (this.sel || this.abilityMode) this.clearSelection(); else this.openMenu(); }
    else if (k === "e" || k === "enter") { if (this.myTurn()) this.endTurn(); }
    else if (k === "q" || k === "a") { if (this.myTurn() && this.sel) this.toggleAbility(); }
    else if (k === "r") this.board.resetCamera();
    else if (k === "tab") { e.preventDefault(); this.cycleUnit(); }
  }

  cycleUnit() {
    if (!this.myTurn()) return;
    const mine = this.state.units.filter((u) => u.side === this.mySide);
    if (!mine.length) return;
    const i = mine.findIndex((u) => u.id === this.sel);
    const u = mine[(i + 1) % mine.length];
    this.select(u.id);
    this.board.focusCell(u.x, u.y);
  }

  onTap(cell, pointerType) {
    if (this.closed) return;
    const touch = pointerType === "touch" || pointerType === "pen";
    if (this.phase === "deploy") { this.onDeployTap(cell); return; }
    if (this.phase !== "battle" || !this.state || this.busy) return;
    if (!cell) { this.clearSelection(); return; }
    const s = this.state;
    const u = unitAt(s, cell.x, cell.y);
    const confirmNeeded = touch || Settings.get().confirmMoves;
    if (!this.myTurn()) {
      // inspect any unit while waiting
      if (u) this.select(u.id); else this.clearSelection();
      return;
    }
    const sel = this.sel ? unitById(s, this.sel) : null;
    if (sel && sel.side === this.mySide && this.abilityMode) {
      const tg = abilityTargets(s, sel).find((t) => t.x === cell.x && t.y === cell.y);
      if (tg) {
        if (confirmNeeded && !(this.pending && this.pending.kind === "ability" && this.pending.x === cell.x && this.pending.y === cell.y)) {
          this.pending = { kind: "ability", x: cell.x, y: cell.y };
          this.showAbilityArea(sel, cell);
          this.hud.setMessage(`Tap again to use ${abilityInfo(sel).name}`);
          audio.play("hover");
          return;
        }
        this.act({ type: "ability", unit: sel.id, x: cell.x, y: cell.y });
        return;
      }
      if (this.pending && this.pending.kind === "ability-self") {
        // tapping anywhere else cancels a self ability (its button reads USE, not CANCEL)
        this.abilityMode = false; this.pending = null; this.hud.setMessage("");
        this.refreshHighlights(); this.refreshHud();
        return;
      }
      audio.play("error");
      this.hud.setMessage("Choose a highlighted square for the ability, or press CANCEL.");
      return;
    }
    if (sel && sel.side === this.mySide) {
      // attack?
      const tgt = this.targetAt(cell);
      if (tgt && attackTargets(s, sel).some((t) => t.id === tgt.id)) {
        if (confirmNeeded && !(this.pending && this.pending.kind === "attack" && this.pending.target === tgt.id)) {
          this.pending = { kind: "attack", target: tgt.id };
          this.showAttackPreview(sel, tgt, true);
          this.board.setCursor(cell, "#ff5a4a");
          audio.play("hover");
          return;
        }
        this.act({ type: "attack", unit: sel.id, target: tgt.id });
        return;
      }
      // move?
      const moves = legalMoves(s, sel);
      if (moves.has(key(cell.x, cell.y))) {
        if (confirmNeeded && !(this.pending && this.pending.kind === "move" && this.pending.x === cell.x && this.pending.y === cell.y)) {
          this.pending = { kind: "move", x: cell.x, y: cell.y };
          this.board.showPath([[sel.x, sel.y], ...pathTo(moves, cell.x, cell.y)]);
          this.board.setCursor(cell, "#4ab3ff");
          this.hud.setMessage(`Tap ${cellName(cell.x, cell.y)} again to move`);
          audio.play("hover");
          return;
        }
        this.act({ type: "move", unit: sel.id, x: cell.x, y: cell.y });
        return;
      }
    }
    if (u) { audio.play("select"); this.select(u.id); return; }
    this.clearSelection();
  }

  onHover(cell) {
    if (this.closed || this.phase !== "battle" || !this.state || this.busy) return;
    if (!this.myTurn() || !this.sel || this.touch) return;
    const s = this.state;
    const sel = unitById(s, this.sel);
    if (!sel || sel.side !== this.mySide) return;
    if (this.abilityMode) {
      const tg = cell && abilityTargets(s, sel).find((t) => t.x === cell.x && t.y === cell.y);
      this.showAbilityArea(sel, tg ? cell : null);
      return;
    }
    const tgt = cell && this.targetAt(cell);
    if (tgt && attackTargets(s, sel).some((t) => t.id === tgt.id)) {
      this.showAttackPreview(sel, tgt, false);
      this.board.showPath(null);
      this.board.setCursor(cell, "#ff5a4a");
      return;
    }
    this.hud.hidePreview();
    const moves = legalMoves(s, sel);
    if (cell && moves.has(key(cell.x, cell.y))) {
      this.board.showPath([[sel.x, sel.y], ...pathTo(moves, cell.x, cell.y)]);
      this.board.setCursor(cell, "#4ab3ff");
    } else {
      this.board.showPath(null);
      this.board.setCursor(cell && unitAt(s, cell.x, cell.y) ? cell : null);
    }
  }

  targetAt(cell) {
    const s = this.state;
    return unitAt(s, cell.x, cell.y) || s.structures.find((x) => x.x === cell.x && x.y === cell.y) || null;
  }

  select(id) {
    this.sel = id;
    this.abilityMode = false;
    this.pending = null;
    this.hud.setMessage("");
    this.refreshHighlights();
    this.refreshHud();
    this.syncBars();
  }

  clearSelection() {
    this.sel = null;
    this.abilityMode = false;
    this.pending = null;
    this.board.showPath(null);
    this.board.setCursor(null);
    this.hud.hidePreview();
    this.hud.setMessage("");
    this.refreshHighlights();
    this.refreshHud();
    this.syncBars();
  }

  toggleAbility() {
    if (!this.myTurn() || !this.sel) return;
    const u = unitById(this.state, this.sel);
    if (!u || u.side !== this.mySide) return;
    // second press of a self ability (Shield Wall, Rally, …) uses it
    if (this.abilityMode && this.pending && this.pending.kind === "ability-self") { this.act({ type: "ability", unit: u.id, x: u.x, y: u.y }); return; }
    if (this.abilityMode) { this.abilityMode = false; this.pending = null; this.hud.setMessage(""); this.refreshHighlights(); this.refreshHud(); return; }
    const why = abilityBlock(this.state, u);
    if (why) { audio.play("error"); toast(why, "err"); return; }
    const a = abilityInfo(u);
    const targets = abilityTargets(this.state, u);
    if (!targets.length) { audio.play("error"); toast("No valid targets for this ability.", "err"); return; }
    if (a.target === "self") {
      if (this.pending && this.pending.kind === "ability-self") { this.act({ type: "ability", unit: u.id, x: u.x, y: u.y }); return; }
      this.pending = { kind: "ability-self" };
      this.abilityMode = true;
      this.showAbilityArea(u, { x: u.x, y: u.y });
      this.hud.setMessage(`Press USE again to activate ${a.name}, or tap anywhere else to cancel`);
      this.refreshHud();
      return;
    }
    audio.play("magic", { volume: 0.4 });
    this.abilityMode = true;
    this.pending = null;
    this.hud.setMessage(`${a.name}: choose a target`);
    this.refreshHighlights();
    this.refreshHud();
  }

  showAbilityArea(u, cell) {
    this.refreshHighlights();
    if (cell) this.board.highlight(abilityArea(this.state, u, cell.x, cell.y), "area");
  }

  showAttackPreview(att, tgt, confirm) {
    const rows = previewTable(this.state, att, tgt);
    const ex = expectedHit(this.state, att, tgt);
    this.hud.showPreview({ attacker: att, target: tgt, rows, expected: ex.ev, killChance: ex.killP, confirm });
  }

  refreshHighlights() {
    const b = this.board;
    b.clearHighlights();
    if (!this.state || this.phase !== "battle") return;
    const s = this.state;
    const last = this.lastMove;
    if (last) b.highlight([[last.x, last.y]], "last");
    const u = this.sel ? unitById(s, this.sel) : null;
    if (!u) return;
    if (u.side === this.mySide && this.myTurn()) {
      if (this.abilityMode) {
        const a = abilityInfo(u);
        b.highlight(abilityTargets(s, u).map((t) => [t.x, t.y]), a && (a.effect.type === "heal" || a.target === "ally") ? "heal" : "ability");
      } else {
        const moves = legalMoves(s, u);
        b.highlight([...moves.values()].map((m) => [m.x, m.y]), "move");
        if (!attackBlock(s, u)) {
          const r = effRange(s, u), ring = [];
          for (let x = 0; x < s.size; x++) for (let y = 0; y < s.size; y++) {
            const d = dist(u.x, u.y, x, y);
            if (d >= (u.minRange || 1) && d <= r && !moves.has(key(x, y))) ring.push([x, y]);
          }
          b.highlight(ring, "attackRange");
          b.highlight(attackTargets(s, u).map((t) => [t.x, t.y]), "attack");
        }
      }
    } else {
      // inspecting: show its threat range
      const r = effRange(s, u), ring = [];
      for (let x = 0; x < s.size; x++) for (let y = 0; y < s.size; y++) {
        const d = dist(u.x, u.y, x, y);
        if (d >= (u.minRange || 1) && d <= r) ring.push([x, y]);
      }
      b.highlight(ring, "attackRange");
    }
    b.highlight([[u.x, u.y]], "selected");
  }

  refreshHud() {
    if (!this.state || this.closed) return;
    const s = this.state;
    const counts = [armyAlive(s, 0), armyAlive(s, 1)];
    const active = s.phase === "battle" ? s.active : null;
    this.hud.setPlayers(this.players, counts, active, this.mySide);
    if (s.phase === "battle") {
      const mine = s.active === this.mySide;
      const who = mine ? "Your turn" : this.mode === "solo" ? "Enemy turn" : `${this.players[s.active].name}'s turn`;
      const deadline = this.mode === "online" ? this.turnDeadline : null;
      const key2 = `${who}|${s.turn}|${deadline}`;
      if (key2 !== this.turnKey) {
        this.turnKey = key2;
        this.hud.setTurn(who, `Turn ${Math.ceil(s.turn / 2)}`, deadline, this.offset);
      }
    }
    const myTurn = this.myTurn();
    const acts = s.acts || {};
    const u = this.sel ? unitById(s, this.sel) : null;
    let abilityLabel = null;
    if (u && u.side === this.mySide && myTurn) {
      const a = abilityInfo(u);
      if (a) {
        const why = abilityBlock(s, u);
        const use = !!(this.pending && this.pending.kind === "ability-self");
        abilityLabel = { text: use ? `USE ${a.name.toUpperCase()}` : a.name.toUpperCase(), use, disabled: !!why, title: why || a.desc };
      }
    }
    const anyLeft = myTurn && s.units.some((x) => x.side === this.mySide && (legalMoves(s, x).size > 0 || attackTargets(s, x).length > 0));
    this.hud.setActions({
      moved: !!acts.moved, attacked: !!acts.attacked, ability: !!acts.ability, myTurn,
      abilityLabel, abilityOn: this.abilityMode, pulse: myTurn && !anyLeft,
    });
    if (u) this.hud.showUnit(u, { enemy: u.side !== this.mySide, state: s, extra: u.id === acts.moved ? "Moved this turn" : "" });
    else if (myTurn) this.hud.showUnit(null);
    else this.hud.showUnit(null);
    if (!u) this.hud.hidePreview();
  }

  // ------------------------------------------------------------------ actions
  async act(action) {
    if (!this.myTurn()) return;
    this.pending = null;
    this.hud.hidePreview();
    this.hud.setMessage("");
    this.board.showPath(null);
    this.board.setCursor(null);
    this.board.clearHighlights();
    if (this.mode === "solo") {
      const res = applyAction(this.state, action, this.diceRng);
      if (!res.ok) { audio.play("error"); toast(res.error, "err"); this.refreshHighlights(); return; }
      this.record.actions.push(action);
      this.busy = true;
      try {
        await this.play(res.events);
      } finally {
        this.busy = false;
      }
      this.afterAction();
      this.maybeAi();
      return;
    }
    this.awaiting = true;
    this.refreshHud();
    try {
      const r = await SERVER.action(this.o.matchId, action);
      this.awaiting = false;
      if (r.seq > this.seq) {
        this.busy = true;
        try {
          await this.play(r.events);
        } finally {
          this.busy = false;
        }
        this.state = r.state;
        this.seq = r.seq;
        this.syncBars();
      }
      if (r.results) this.overPayload = { results: r.results };
    } catch (e) {
      this.awaiting = false;
      audio.play("error");
      toast(friendlyNetError(e), "err");
      this.o.link.refresh();
    }
    this.afterAction();
    this.drain();
  }

  endTurn() {
    if (!this.myTurn()) return;
    audio.play("click");
    this.clearSelection();
    this.act({ type: "end" });
  }

  afterAction() {
    if (this.closed) return;
    const s = this.state;
    if (s && s.phase === "over") {
      if (this.mode === "solo") this.finishSolo();
      else this.o.link.refresh();
      return;
    }
    // keep the selection if the unit can still act
    if (this.sel && !unitById(s, this.sel)) this.sel = null;
    if (this.sel) {
      const u = unitById(s, this.sel);
      if (u.side === this.mySide && s.active !== this.mySide) this.sel = null;
    }
    this.abilityMode = false;
    this.refreshHighlights();
    this.refreshHud();
    this.syncBars();
  }

  // ------------------------------------------------------------------ computer turns (solo)
  async maybeAi() {
    if (this.mode !== "solo" || this.aiRunning || this.closed) return;
    const s = this.state;
    if (!s || s.phase !== "battle" || s.active !== 1) return;
    this.aiRunning = true;
    this.busy = true;
    this.refreshHud();
    const fast = Settings.get().fastAi;
    try {
      await sleep(fast ? 250 : 700);
      for (let step = 0; step < 10 && !this.closed && s.phase === "battle" && s.active === 1; step++) {
        let a = nextAction(s, 1, this.o.difficulty, this.aiRng) || { type: "end" };
        let res = applyAction(s, a, this.diceRng);
        if (!res.ok) { a = { type: "end" }; res = applyAction(s, a, this.diceRng); }
        this.record.actions.push(a);
        await this.play(res.events);
        this.syncBars();
        this.refreshHud();
        if (a.type === "end") break;
        await sleep(fast ? 120 : 420);
      }
      if (!this.closed && s.phase === "battle" && s.active === 1) {
        const res = applyAction(s, { type: "end" }, this.diceRng);
        this.record.actions.push({ type: "end" });
        await this.play(res.events);
      }
    } finally {
      this.aiRunning = false;
      this.busy = false;
    }
    this.afterAction();
  }

  // ------------------------------------------------------------------ event playback
  pos(id) {
    return this.board.worldOf(id);
  }

  follow(id) {
    let last = this.pos(id);
    return () => {
      const p = this.pos(id) || last;
      if (!p) return null;
      last = p;
      const v = p.clone();
      const pc = this.board.piece(id);
      v.y += pc ? pc.height + 0.25 : 0.9;
      const s = this.board.toScreen(v);
      return s.behind ? null : s;
    };
  }

  unitName(id) {
    const u = this.state && (unitById(this.state, id) || targetById(this.state, id));
    if (u && u.structure) return u.kind === "thicket" ? "Thicket" : "Barricade";
    if (u) return UNIT_BY_ID[u.type].name;
    const f = this.state && this.state.fallen.find((x) => x.id === id);
    return f ? UNIT_BY_ID[f.type].name : "Unit";
  }

  sideOf(id) {
    return id && id[0] === "a" ? 0 : id && id[0] === "b" ? 1 : null;
  }

  async play(events) {
    let cur = null; // the current attack / ability being shown
    for (const e of events) {
      if (this.closed) return;
      switch (e.t) {
        case "move": {
          const p = this.board.piece(e.unit);
          const d = UNIT_BY_ID[p ? p.type : ""];
          if (p) {
            audio.play(moveSound(d));
            const pts = e.path.map(([x, y]) => cellToWorld(x, y));
            this.board.setPieceCell(e.unit, e.path[e.path.length - 1][0], e.path[e.path.length - 1][1]);
            await p.moveAlong(pts, d && d.tags.includes("mounted") ? 6 : 4.5);
            this.fx.dust(p.root.position);
            p.restFacing();
          }
          const [lx, ly] = e.path[e.path.length - 1];
          this.lastMove = { x: lx, y: ly };
          this.hud.log(`${this.unitName(e.unit)} moved to ${cellName(lx, ly)}`, this.sideOf(e.unit));
          break;
        }
        case "fx":
          if (e.kind === "scythe") { const p = this.pos(e.unit); if (p) this.fx.slash(p, "#ffd27a", 1.4); audio.play("swing"); await sleep(250); }
          break;
        case "attack": {
          cur = { unit: e.unit, target: e.target, ranged: e.ranged, kind: "attack" };
          const ap = this.board.piece(e.unit), tp = this.pos(e.target);
          if (ap && tp) ap.faceToward(tp.x, tp.z);
          break;
        }
        case "ability": {
          cur = { unit: e.unit, ability: e.ability, kind: e.kind, x: e.x, y: e.y };
          const ap = this.board.piece(e.unit);
          const side = this.sideOf(e.unit);
          this.hud.banner(e.ability.toUpperCase(), this.unitName(e.unit), `small${side !== this.mySide ? " enemy" : ""}`, 1300);
          this.hud.log(`${this.unitName(e.unit)} used ${e.ability}`, side);
          audio.play(ABILITY_SOUND[e.kind] || "magic");
          if (ap) {
            const tw = cellToWorld(e.x, e.y);
            if (e.x !== undefined && (tw.x !== ap.root.position.x || tw.z !== ap.root.position.z)) ap.faceToward(tw.x, tw.z);
            const p = ap.root.position;
            this.fx.pillar(p, e.kind === "heal" ? "#6dff8f" : e.kind === "summon" ? "#8fe05a" : "#c77dff", 1.4, 0.8);
            await ap.cast();
          }
          break;
        }
        case "roll": await this.showRoll(e, cur); break;
        case "evade": {
          const p = this.board.piece(e.unit);
          if (p) p.block();
          audio.play("shield");
          this.hud.floater("EVADED", "miss", this.follow(e.unit));
          await sleep(350);
          break;
        }
        case "damage": await this.showDamage(e, cur); break;
        case "heal": {
          const p = this.pos(e.unit);
          if (p) this.fx.heal(p, e.amount);
          audio.play("heal", { volume: 0.7 });
          this.hud.floater(`+${e.amount}`, "heal", this.follow(e.unit));
          this.updateHp(e.unit, e.hp, e.maxHp);
          await sleep(e.kind === "regen" || e.kind === "sanctuary" ? 200 : 420);
          break;
        }
        case "status": {
          const p = this.pos(e.unit);
          if (p) { if (e.status === "buff") this.fx.buff(p); else this.fx.status(p, e.status); }
          if (e.status === "slow" && p) this.fx.frost(p);
          const extra = e.status === "sunder" ? ` -${e.value}` : e.status === "buff" && e.value ? ` +${e.value}` : "";
          this.hud.floater(`${STATUS_TEXT[e.status] || e.status}${extra}`, "info", this.follow(e.unit), 1100);
          if (e.status === "stun") audio.play("blunt", { volume: 0.5 });
          await sleep(e.status === "buff" ? 120 : 260);
          break;
        }
        case "defeat": {
          const p = this.pos(e.unit);
          if (p) this.fx.defeat(p);
          audio.play("defeat");
          const side = e.side;
          this.hud.log(`${UNIT_BY_ID[e.type].name} was defeated!`, 1 - side);
          if (e.type === "king") this.hud.banner("THE KING HAS FALLEN", "", "small enemy", 1600);
          await this.board.removePiece(e.unit, true);
          break;
        }
        case "destroyed": {
          const p = this.pos(e.unit);
          if (p) this.fx.explosion(p, "#c9a27a", 0.6);
          audio.play("crumble");
          this.board.removeStructure(e.unit, true);
          await sleep(300);
          break;
        }
        case "push": {
          const p = this.board.piece(e.unit);
          if (p) {
            this.fx.push(p.root.position);
            const to = cellToWorld(e.to.x, e.to.y);
            const from = p.root.position.clone();
            this.board.setPieceCell(e.unit, e.to.x, e.to.y);
            await p.play(0.28, (k) => p.root.position.lerpVectors(from, to, 1 - Math.pow(1 - k, 3)));
          }
          audio.play("blunt", { volume: 0.6 });
          break;
        }
        case "summon": {
          const at = cellToWorld(e.x, e.y);
          this.fx.summon(at);
          audio.play("dark");
          await this.board.addPiece(e.unitState, this.players[e.side].faction, { appear: true });
          this.hud.log(`${UNIT_BY_ID[e.type].name} was summoned`, e.side);
          await sleep(350);
          break;
        }
        case "build": {
          audio.play("build");
          await this.board.addStructure({ id: e.unit, kind: e.kind, x: e.x, y: e.y, side: e.side, hp: e.hp, maxHp: e.hp });
          this.fx.dust(cellToWorld(e.x, e.y));
          await sleep(200);
          break;
        }
        case "chain": {
          const pts = [];
          const src = this.pos(e.unit);
          if (src) pts.push(src);
          for (const [x, y] of e.points) pts.push(cellToWorld(x, y));
          this.fx.lightning(pts);
          audio.play("lightning");
          this.board.addShake(0.2);
          await sleep(300);
          break;
        }
        case "line": {
          const src = this.board.piece(e.unit);
          if (src) {
            const [dx, dy] = e.dir;
            const sx = src.root.userData.cell.x, sy = src.root.userData.cell.y;
            const end = cellToWorld(sx + dx * e.length, sy + dy * e.length);
            src.faceToward(end.x, end.z);
            this.fx.breath(src.root.position.clone(), end);
            audio.play("fire");
            this.board.addShake(0.15);
          }
          await sleep(450);
          break;
        }
        case "expire": {
          if (e.kind === "summon") {
            const p = this.pos(e.unit);
            if (p) this.fx.summon(p);
            await this.board.removePiece(e.unit, true);
          } else this.board.removeStructure(e.unit, true);
          break;
        }
        case "end":
          break;
        case "turn": {
          const mine = e.side === this.mySide;
          this.lastMove = null;
          this.turnKey = null;
          this.hud.banner(mine ? "YOUR TURN" : this.mode === "solo" ? "ENEMY TURN" : `${this.players[e.side].name.toUpperCase()}'S TURN`, `Turn ${Math.ceil(e.turn / 2)}`, `small${mine ? "" : " enemy"}`, 1200);
          audio.play(mine ? "bell" : "turnEnemy");
          this.dice.setFaction(this.players[e.side].faction);
          if (this.state) {
            // the state object may already be past this event; keep the HUD honest during playback
            this.refreshHud();
          }
          await sleep(500);
          break;
        }
        case "timeout":
          toast(e.side === this.mySide ? "Your turn timed out." : "Your opponent's turn timed out.", e.side === this.mySide ? "err" : "");
          break;
        case "abandoned":
          toast("Your opponent left the battle.");
          break;
        case "over":
          break;
        default:
          break;
      }
    }
  }

  async showRoll(e, cur) {
    const side = this.sideOf(e.unit);
    const faction = this.players[side === null ? 0 : side].faction;
    audio.play("diceRoll");
    await this.dice.roll(e.natural, faction, 1.1);
    if (e.reroll) {
      this.hud.floater("Swift: re-roll!", "info", this.follow(e.unit), 900);
      audio.play("diceRoll");
      await this.dice.roll(e.reroll, faction, 0.9);
    }
    const info = DICE[e.roll] || DICE[3];
    const kind = info.kind;
    const mod = e.roll - (e.reroll || e.natural);
    const sub = `Rolled ${e.reroll || e.natural}${mod ? (mod > 0 ? ` +${mod}` : ` ${mod}`) : ""} · ×${info.mult}${e.shielded ? " · shielded" : ""}`;
    this.hud.banner(`${info.label.toUpperCase()}!`, sub, kind, kind === "critical" ? 1500 : 1150);
    audio.play(kind);
    if (cur) cur.rollKind = kind;
    if (kind === "critical") this.board.addShake(0.25);
    const tName = e.target ? this.unitName(e.target) : "";
    this.hud.log(`${this.unitName(e.unit)} rolled ${e.reroll || e.natural}: ${info.label}${tName ? " on " + tName : ""}`, side);
    await sleep(kind === "critical" ? 450 : 250);
    // strike animation (attacks and targeted strikes)
    if (cur && (cur.kind === "attack" || cur.kind === "strike") && e.target) {
      const ap = this.board.piece(e.unit);
      const tp = this.pos(e.target);
      if (ap && tp) {
        const d = UNIT_BY_ID[ap.type];
        const ranged = cur.kind === "attack" ? cur.ranged : dist(ap.root.userData.cell.x, ap.root.userData.cell.y, Math.round(tp.x + 4.5), Math.round(4.5 - tp.z)) > 1;
        audio.play(attackSound(d));
        if (ranged) {
          await ap.attack(tp, true, kind === "critical");
          const from = ap.root.position.clone().setY(ap.height * 0.7);
          const to = tp.clone().setY(0.55);
          await this.fx.projectile(projectileFor(ap.type, d.cls === "Fantasy"), from, to, ap.type);
        } else {
          await ap.attack(tp, false, kind === "critical");
          this.fx.slash(tp.clone().setY(0.6), "#ffffff", kind === "critical" ? 1.6 : 1);
        }
        if (d.cls === "Siege") this.board.addShake(0.18);
      }
    } else if (cur && cur.kind === "blast") {
      const at = cellToWorld(cur.x, cur.y);
      const ap = this.board.piece(e.unit);
      if (ap) {
        const d = UNIT_BY_ID[ap.type];
        await this.fx.projectile(projectileFor(ap.type, true), ap.root.position.clone().setY(ap.height * 0.8), at.clone().setY(0.4), ap.type);
        void d;
      }
      this.fx.explosion(at, "#ff7a1a", 1);
      audio.play("boom");
      this.board.addShake(0.3);
    }
  }

  updateHp(id, hp, maxHp) {
    const u = this.state && (unitById(this.state, id) || targetById(this.state, id));
    const st = u && u.st ? u.st : {};
    if (this.board.bars.has(id)) this.board.updateBar({ id, hp, maxHp, st }, id === this.sel);
    else if (this.board.structures.has(id)) this.board.updateStructure({ id, hp, maxHp });
  }

  async showDamage(e, cur) {
    const p = this.pos(e.unit);
    const kind = e.kind === "burn" ? "hard" : (cur && cur.rollKind) || "medium";
    if (p) {
      if (e.kind === "burn") { this.fx.status(p, "burn"); audio.play("fire", { volume: 0.6 }); }
      else this.fx.impact(p, kind);
    }
    const piece = this.board.piece(e.unit);
    if (piece) piece.hurt(kind === "critical" ? 1.6 : kind === "hard" ? 1.2 : 0.8);
    if (e.kind !== "burn") audio.play(kind === "weak" ? "blunt" : "arrowHit", { volume: 0.6 });
    if (kind === "critical" || kind === "hard") this.board.addShake(kind === "critical" ? 0.3 : 0.12);
    this.hud.floater(`-${e.amount}`, e.kind === "burn" ? "hard" : kind, this.follow(e.unit));
    this.updateHp(e.unit, e.hp, e.maxHp);
    this.board.flashBar(e.unit);
    await sleep(e.kind === "burn" ? 300 : 420);
  }

  // ------------------------------------------------------------------ menu, resign, draw
  openMenu() {
    audio.play("click");
    const online = this.mode === "online";
    const btns = [
      el("button.btn.primary", { text: "RESUME", onclick: () => closeModal() }),
      el("button.btn", { text: "SETTINGS", onclick: () => this.openSettings() }),
      el("button.btn", { text: "HOW TO PLAY", onclick: () => this.howTo() }),
      online && this.phase === "battle" ? el("button.btn", { text: "OFFER DRAW", onclick: () => this.offerDraw() }) : null,
      el("button.btn.danger", { text: this.phase === "over" ? "LEAVE" : online ? "RESIGN" : "SURRENDER", onclick: () => this.resign() }),
    ].filter(Boolean);
    openModal([
      el("h2", { text: "Battle menu" }),
      el("p.sub", { text: `${MAP_BY_ID[this.mapId].name} · ${online ? "Online battle" : `Solo vs computer (${this.o.difficulty})`}` }),
      el("div.col", { style: { marginTop: "12px" } }, ...btns),
    ]);
  }

  openSettings() {
    openModal([el("h2", { text: "Settings" }), settingsPanel({ inBattle: true }), el("div.acts", {}, el("button.btn.primary", { text: "DONE", onclick: () => closeModal() }))], { cls: "wide" });
  }

  howTo() {
    openModal([
      el("h2", { text: "How to play" }),
      el("p", { text: "Each turn you may make ONE move, ONE attack and use ONE ability, with any of your units, in any order. Then press END TURN." }),
      el("p", { text: "Tap one of your units to see where it can move (blue) and what it can attack (red). Tap a blue square to move, or a red enemy to attack. On touch screens, tap twice to confirm." }),
      el("p", { text: "Attacks roll a die: 1-2 Weak (×0.5), 3-4 Medium (×1), 5 Hard (×1.5), 6 Critical (×2). Damage = Attack × multiplier − Defense (at least 1). The attack preview shows every outcome before you commit." }),
      el("p", { text: "Defeat every enemy unit to win. Abilities (the button under the unit card) can turn a battle around." }),
      el("p.mute", { text: "Camera: drag to rotate, pinch or scroll to zoom, two fingers or right-drag to pan. Keys: Tab next unit, Q ability, E end turn, R reset camera, Esc menu." }),
      el("div.acts", {}, el("button.btn.primary", { text: "GOT IT", onclick: () => closeModal() })),
    ]);
  }

  async resign() {
    if (this.phase === "over") { closeModal(); this.exit(); return; }
    const online = this.mode === "online";
    const ok = await confirmBox(online ? "Resign the battle?" : "Surrender?", online ? "Your opponent wins and you receive the loss reward." : "The computer wins this battle.", { yes: online ? "RESIGN" : "SURRENDER", danger: true });
    if (!ok) return;
    if (!online) {
      if (this.phase !== "battle" || !this.state || this.state.phase !== "battle") { this.exit(); return; }
      const res = applyAction(this.state, { type: "resign", side: 0 }, this.diceRng);
      this.record.actions.push({ type: "resign", side: 0 });
      await this.play(res.events);
      this.finishSolo();
      return;
    }
    try {
      await SERVER.resign(this.o.matchId);
      this.o.link.refresh();
    } catch (e) {
      toast(friendlyNetError(e), "err");
      if (e && (e.code === "not_found" || e.code === "wrong_phase")) this.exit();
    }
  }

  async offerDraw() {
    closeModal();
    try {
      await SERVER.drawOffer(this.o.matchId);
      toast("Draw offered. Waiting for your opponent's answer.");
    } catch (e) {
      toast(friendlyNetError(e), "err");
    }
  }

  async askDraw() {
    audio.play("bell");
    const yes = await confirmBox("Draw offered", `${this.players[1 - this.mySide].name} offers a draw. Accept?`, { yes: "ACCEPT DRAW", no: "KEEP FIGHTING" });
    try {
      await SERVER.drawAnswer(this.o.matchId, yes);
      if (yes) this.o.link.refresh();
    } catch (e) {
      toast(friendlyNetError(e), "err");
    }
  }

  // ------------------------------------------------------------------ results
  async finishSolo() {
    if (this.phase === "over") return;
    this.phase = "over";
    const s = this.state;
    const result = s.winner === 0 ? "win" : s.winner === 1 ? "loss" : "draw";
    this.hud.disconnect(null);
    await sleep(600);
    let reward = null, err = null;
    try {
      reward = await profile.soloFinish(this.o.soloCtx, {
        difficulty: this.o.difficulty, faction: this.players[0].faction, opponentFaction: this.players[1].faction, map: this.mapId,
        result, turns: s.turn, kills: s.kills[0], durationMs: Date.now() - this.startedAt,
        deployments: this.record.deployments, actions: this.record.actions, army: this.players[0].army,
      });
    } catch (e) {
      err = friendlyNetError(e);
    }
    this.showResults({ result, reason: s.endReason, reward, err, kills: s.kills, turns: s.turn });
  }

  async finish({ winner, reason, results, my }) {
    if (this.phase === "over") return;
    this.phase = "over";
    this.hud.disconnect(null);
    this.hud.waiting(null);
    const r = (results && results[this.mySide]) || my || {};
    const result = r.result || (winner === this.mySide ? "win" : winner === null || winner === undefined ? "draw" : "loss");
    const before = profile.view().level;
    try {
      await profile.refresh();
    } catch (e) { /* the results still show */ }
    const after = profile.view().level;
    await sleep(400);
    const s = this.state || { kills: [0, 0], turn: 0 };
    this.showResults({
      result, reason,
      reward: { gold: r.gold || 0, xp: r.xp || 0, note: r.note || "", level: after, leveledUp: after > before },
      kills: s.kills || [0, 0], turns: s.turn || 0,
    });
  }

  showResults({ result, reason, reward, err, kills, turns }) {
    this.board.clearHighlights();
    this.board.setCursor(null);
    this.hud.hidePreview();
    this.hud.showBattleControls(false);
    audio.setMood(result === "win" ? "victory" : "defeat");
    audio.play(result === "win" ? "victory" : result === "loss" ? "lose" : "bell");
    const mine = this.mySide;
    const title = result === "win" ? "VICTORY" : result === "loss" ? "DEFEAT" : "DRAW";
    const mins = Math.max(1, Math.round((Date.now() - this.startedAt) / 60000));
    const box = [
      el("div.results", {},
        el(`div.big.${result}`, { text: title }),
        el("p.sub", { text: END_REASON[reason] || "" }),
        reward ? el("div.rewards", {},
          el("div.reward", {}, el("b", {}, goldBadge(reward.gold)), el("span", { text: "Gold" })),
          el("div.reward", {}, el("b", { text: `+${fmt(reward.xp)}` }), el("span", { text: "Experience" }))) : null,
        reward && reward.leveledUp ? el("div.levelup", { text: `LEVEL UP! You are now level ${reward.level}` }) : null,
        reward && reward.note ? el("p.mute", { text: reward.note }) : null,
        err ? el("p", { style: { color: "var(--red)" }, text: `Rewards couldn't be saved: ${err}` }) : null,
        el("div.rewards", {},
          el("div.reward", {}, el("b", { text: String(kills[mine] || 0) }), el("span", { text: "Units defeated" })),
          el("div.reward", {}, el("b", { text: String(kills[1 - mine] || 0) }), el("span", { text: "Units lost" })),
          el("div.reward", {}, el("b", { text: String(Math.ceil(turns / 2)) }), el("span", { text: "Turns" })),
          el("div.reward", {}, el("b", { text: `${mins}m` }), el("span", { text: "Time" }))),
        el("div.row", { style: { justifyContent: "center", gap: "8px" } },
          avatarEl(this.players[mine].avatar || "crown", "sm"), el("b", { text: this.players[mine].name }), el("span.mute", { text: "vs" }),
          el("b", { text: this.players[1 - mine].name }), avatarEl(this.players[1 - mine].avatar || "helm", "sm"))),
      el("div.acts", { style: { justifyContent: "center" } },
        el("button.btn", { text: "VIEW BATTLEFIELD", onclick: () => { closeModal(); this.hud.banner(title, "Press ☰ to leave", "small", 1500); this.board.setActive(true); } }),
        this.mode === "solo" ? el("button.btn", { text: "PLAY AGAIN", onclick: () => { closeModal(); const again = this.o.again; this.close(); if (again) again(); } }) : null,
        el("button.btn.primary", { text: "MAIN MENU", onclick: () => { closeModal(); this.exit(); } })),
    ];
    if (reward && reward.gold > 0) setTimeout(() => audio.play("coins"), 900);
    if (reward && reward.leveledUp) setTimeout(() => audio.play("levelup"), 1400);
    openModal(box, { dismissable: false, noFocus: true });
  }
}

export { THREE };
