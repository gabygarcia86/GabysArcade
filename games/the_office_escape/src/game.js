/*
 * The game itself: phases (menu, play, pause, modal, won), the run in progress, the clock,
 * hints, saving, and what happens when things are collected, read or used.
 */
import { Gfx } from "./core/gfx.js";
import { loadModels, MENU_PACKS, GAME_PACKS } from "./core/assets.js";
import { initMaterials } from "./core/materials.js";
import { preloadTextures } from "./world/shell.js";
import { Input } from "./core/input.js";
import { Audio } from "./audio/audio.js";
import { Player } from "./player.js";
import { World } from "./world/world.js";
import { generateWorld } from "./world/generator.js";
import { Hud } from "./ui/hud.js";
import { Menus } from "./ui/menus.js";
import { load, store } from "./core/storage.js";
import { newSeed } from "./core/rng.js";
import { $, isTouch, formatTime, pick, rand } from "./core/util.js";
import { enterFullscreen, exitFullscreen, isFullscreen } from "./core/fullscreen.js";
import { HINTS, VERSION } from "./config.js";
import { ANNOUNCEMENTS } from "./data/messages.js";

const SAVE_VERSION = 1;
const LOBBY = "LOBBY"; // the office behind the main menu

export class Game {
  constructor(canvas) {
    this.settings = { master: 0.8, sfx: 0.9, music: 0.6, muted: false, mouse: 1, stick: 1, invert: false, quality: "auto", ...load("settings", {}) };
    this.gfx = new Gfx(canvas, this.settings.quality === "auto" ? this.guessQuality() : this.settings.quality);
    this.audio = new Audio(this.settings);
    this.phase = "boot";
    this.player = new Player(this);
    this.input = new Input(this, canvas);
    this.hud = new Hud(this);
    this.ui = new Menus(this);
    this.buttons();
    this.slow = 0;
    addEventListener("resize", () => this.gfx.resize());
    window.visualViewport?.addEventListener("resize", () => { if (!document.activeElement?.matches?.("input")) this.gfx.resize(); });
    document.addEventListener("visibilitychange", () => { if (document.hidden) { this.save(); if (this.phase === "play" || this.phase === "modal") this.pause(); this.audio.suspend(); } else this.audio.resume(); });
    addEventListener("pagehide", () => this.save());
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.save(); this.phase = "lost"; this.hud.message("The graphics stopped working. Reload the page to continue your escape.", 1e6); document.body.dataset.phase = "modal"; });
    for (const n of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(n, () => { this.gfx.resize(); this.syncButtons(); });
  }
  get particles() { return this.gfx.particles; }
  guessQuality() {
    if (!isTouch()) return (navigator.hardwareConcurrency || 8) < 4 ? "medium" : "high";
    return (navigator.deviceMemory || 4) <= 3 || (navigator.hardwareConcurrency || 4) <= 4 ? "low" : "medium";
  }

  async load(progress) {
    progress(0.04, "Unlocking the building...");
    initMaterials();
    preloadTextures();
    const fonts = ["700 20px Sora", "700 20px Oxanium"].map((f) => document.fonts?.load(f).catch(() => {}));
    await loadModels(MENU_PACKS, (d) => progress(0.05 + d * 0.8, "Delivering furniture..."));
    await Promise.all(fonts);
    progress(0.9, "Switching on the lights...");
    await new Promise((r) => setTimeout(r, 30));
    this.lobby();
    this.gfx.renderer.compile(this.gfx.scene, this.gfx.camera);
    this.last = performance.now();
    const loop = (now) => { requestAnimationFrame(loop); this.frame(now); };
    requestAnimationFrame(loop);
    progress(1);
    loadModels(GAME_PACKS).catch((error) => console.warn("Some models didn't load yet. Starting a game tries again.", error));
  }

  // ---------- phases ----------
  setPhase(p) { this.phase = p; document.body.dataset.phase = p; if (p !== "play") this.input.release(); }
  lobby() {
    this.run = this.emptyRun(LOBBY);
    this.build(generateWorld(LOBBY));
    this.setPhase("menu");
  }
  toMenu() {
    if (this.run?.seed !== LOBBY || !this.world) this.lobby();
    this.setPhase("menu");
    this.hud.clear();
    this.input.unlock();
    this.audio.setMusic("menu"); this.audio.setAmbient(null);
    this.ui.menu();
    $("#fade").classList.remove("on");
  }
  emptyRun(seed) {
    return { seed, runId: crypto.randomUUID?.() || "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (+c / 4)))).toString(16)), elapsed: 0, rooms: {}, visited: new Set(), opened: new Set(), collected: new Set(), keys: new Set(), clues: new Set(), flags: new Set(), met: new Set(), notes: [], started: Date.now() };
  }
  build(data, at) {
    this.world?.dispose();
    this.gfx.pool.reset();
    this.world = new World(this, data);
    this.world.snap = true;
    this.world.begin(at ? at.node : data.start, at?.pos);
    this.hud.refresh();
  }
  /** Fades out, and waits for models that are still downloading. False if the game can't start now. */
  async leaveMenu(retry) {
    if (this.leaving) return false;
    this.leaving = true;
    const wait = $("#delivery"), bar = $("#delivery i");
    bar.style.width = "0";
    try {
      const models = loadModels(GAME_PACKS, (d) => { bar.style.width = `${Math.round(d * 100)}%`; });
      models.catch(() => {}); // handled below, after the fade
      await this.darken();
      wait.hidden = false;
      await models;
      return true;
    } catch (error) {
      console.error(error);
      this.toMenu();
      this.ui.undelivered(retry);
      return false;
    } finally {
      wait.hidden = true;
      this.leaving = false;
    }
  }
  async newRun(seed) {
    if (!(await this.leaveMenu(() => this.newRun(seed)))) return;
    store("run", null);
    this.run = this.emptyRun(seed || newSeed());
    this.build(generateWorld(this.run.seed));
    this.begin();
    if (!load("tutorial", false)) { store("tutorial", true); this.tutorial(); }
    else this.hud.message("Find the arcade.", 4);
  }
  async continueRun() {
    if (!(await this.leaveMenu(() => this.continueRun()))) return;
    const s = load("run", null);
    try {
      this.run = { ...this.emptyRun(s.seed), ...s };
      for (const k of ["visited", "opened", "collected", "keys", "clues", "flags", "met"]) this.run[k] = new Set(s[k]);
      this.build(generateWorld(s.seed), { node: s.node, pos: s.pos });
    } catch (error) {
      console.warn("The saved run could not be restored", error);
      store("run", null);
      return this.newRun();
    }
    this.begin();
    this.hud.message("Back to work.", 3);
  }
  begin() {
    this.ui.clear();
    this.setPhase("play");
    this.audio.setMusic(null);
    this.arrived(this.world.current, true);
    this.lastProgress = this.run.elapsed; this.hintLevel = 0;
    this.nextTalk = this.run.elapsed + rand(70, 120) * 1000;
    this.input.lock();
    this.save();
    $("#fade").classList.remove("on");
  }
  darken() { const f = $("#fade"); f.classList.add("dark", "on"); this.ui.clear(); return new Promise((r) => setTimeout(r, 520)); }
  tutorial() {
    const touch = this.input.touch;
    const steps = touch ? ["Left stick: move. Right stick or a swipe: look around.", "Tap USE when something is in reach. Start with a door."] : ["W A S D to move, mouse to look around.", "E uses what you're looking at. Start with a door."];
    this.hud.message(steps[0], 6);
    this.later = { at: this.run.elapsed + 6200, fn: () => this.hud.message(steps[1], 6) };
  }

  pause() {
    if (this.phase === "modal") this.closeModal();
    if (this.phase !== "play") return;
    this.setPhase("pause");
    this.input.unlock();
    this.audio.sfx && this.audio.sfx.gain.setTargetAtTime(0, this.audio.ctx.currentTime, 0.05);
    this.save();
    this.ui.pause();
  }
  resume() { this.ui.clear(); this.audio.volumes(); this.setPhase("play"); this.input.lock(); }
  quit() { this.save(); this.audio.volumes(); this.toMenu(); }
  escape() {
    if (this.leaving) return;
    if (this.phase === "play") this.pause();
    else if (this.phase === "modal") this.closeModal();
    else if (this.phase === "pause" && this.ui.open === "pause") this.resume();
    else if (this.phase === "pause") this.ui.pause();
    else if (this.phase === "menu" && this.ui.open !== "menu") this.ui.menu();
  }
  /** Dialogs such as the keypad: the world and the clock keep going. */
  modal() { this.setPhase("modal"); this.input.unlock(); if (!this.modalKeys) { this.modalKeys = true; addEventListener("keydown", (e) => { if (this.phase === "modal") this.ui.onKey?.(e); }); } }
  closeModal() { if (this.phase !== "modal") return; this.ui.clear(); this.setPhase("play"); this.input.lock(); }

  // ---------- the clock and the frame ----------
  frame(now) {
    const real = now - this.last;
    this.last = now;
    if (this.phase === "lost" || this.phase === "boot" || SplashScreen.turned) return;
    const dt = Math.min(0.05, real / 1000);
    const live = this.phase === "play" || this.phase === "modal";
    if (live) {
      this.run.elapsed += real; // wall-clock time, so a slow device gets no advantage
      this.input.poll(dt);
      if (this.phase === "modal") { this.input.move.x = this.input.move.y = this.input.look.x = this.input.look.y = 0; }
      this.player.update(dt, this.input);
      this.world.update(dt);
      this.aim();
      this.hud.update(dt, this.run.elapsed);
      this.events();
      this.watchSpeed(real);
    } else if (this.phase === "menu") this.menuView(now / 1000, dt);
    else if (this.phase === "won") this.world.update(dt);
    if (this.phase === "pause") return; // the last frame stays on screen
    for (const r of this.world.rooms.values()) if (r.awake) for (const f of r.renders) f(dt);
    this.particles.update(dt, 0.35 + 0.6 * this.world.current.level);
    const rooms = [this.world.current];
    if (this.world.link) rooms.push(this.world.current === this.world.link.to ? this.world.link.room : this.world.link.to);
    this.gfx.pool.update(dt, rooms, this.player);
    this.gfx.render(this.player.pos);
    const c = this.gfx.camera;
    this.audio.listen({ x: c.position.x, y: c.position.y, z: c.position.z }, this.player.dir);
  }
  menuView(t, dt) {
    const c = this.gfx.camera;
    this.player.pos.set(0, 0, 0); this.player.dir.set(0, 0, -1);
    this.world.update(dt);
    const wide = innerWidth > innerHeight;
    c.position.set((wide ? -3.6 : 0) + Math.sin(t * 0.07) * 1.3, 1.5 + Math.sin(t * 0.11) * 0.12, 6.4 + Math.cos(t * 0.05) * 0.5);
    c.rotation.set(-0.06, (wide ? 0.06 : 0) + Math.sin(t * 0.06) * 0.1, 0, "YXZ");
  }
  /** If frames take too long, draw fewer pixels. */
  watchSpeed(ms) {
    this.slow = this.slow * 0.98 + Math.min(ms, 120) * 0.02;
    this.slowFor = this.slow > 27 ? (this.slowFor || 0) + ms : 0;
    if (this.slowFor > 3500 && this.gfx.dynamic > 0.62) { this.gfx.dynamic *= 0.86; this.gfx.resize(); this.slowFor = 0; this.slow = 20; }
  }

  // ---------- using things ----------
  aim() {
    const r = this.world.current, p = r.p, d = r.lookDir, ey = p.y + this.player.eye;
    let best = null, score = 1e9;
    const look = (x, y, z, size, range, cost, target) => {
      const vx = x - p.x, vy = y - ey, vz = z - p.z, dist = Math.hypot(vx, vy, vz), along = vx * d.x + vy * d.y + vz * d.z;
      if (Math.hypot(vx, vz) - size * 0.6 > range || Math.abs(vy) > 2.6 || along <= 0.05) return;
      const off = Math.sqrt(Math.max(0, dist * dist - along * along));
      if (off > size + 0.1 + dist * 0.1) return;
      const s = off / size + dist * 0.2 + cost;
      if (s < score) { score = s; best = target; }
    };
    for (const u of r.uses) if (!u.when || u.when()) look(u.x, u.y, u.z, u.size, u.range, u.cost ?? (u.item ? -0.7 : u.minor ? 0.35 : 0), u);
    for (const v of r.views) { const label = v.d.edge && v.label; if (label) look(v.d.x, v.d.y + 1.15, v.d.z, 0.75, 2.2, 0, { label, on: () => this.world.use(r, v.d) }); }
    this.target = best;
    const label = best && (typeof best.label === "function" ? best.label() : best.label);
    this.hud.prompt(this.phase === "play" ? label || "" : "");
  }
  interact() {
    if (this.phase !== "play" || !this.target) return;
    const now = performance.now();
    if (now - (this.lastUse || 0) < 180) return;
    this.lastUse = now;
    this.target.on();
  }

  // ---------- progress ----------
  arrived(room, quiet) {
    const run = this.run, id = room.node.id, first = !run.visited.has(id);
    run.visited.add(id);
    const cat = room.tpl.cat;
    const floor = this.world.data.floors[room.node.floor];
    this.hud.setFloor(room.node.tpl === "hidden_floor" ? "FLOOR 13½" : room.node.tpl === "elevator" ? "ELEVATOR" : `FLOOR ${floor.label}`);
    if (this.phase === "play") {
      if (first && !quiet && ["funny", "spooky"].includes(cat)) this.hud.roomName(room.tpl.name);
      if (first && !quiet && ["arcade", "hidden_floor"].includes(room.node.tpl)) this.hud.roomName(room.tpl.name);
      this.audio.setAmbient(room.ambient || (cat === "spooky" ? "spooky" : "office"), room.node.tpl);
      this.audio.setMusic(room.music || null);
      if (first) { if (room.node.floor > (this.topFloor ?? -1)) { this.topFloor = room.node.floor; this.progress(); } this.save(); }
    }
    this.player.grip = room.grip ?? 1;
    this.player.pace = room.pace ?? 1;
  }
  progress() { this.lastProgress = this.run.elapsed; this.hintLevel = 0; }
  collect(it) {
    if (this.run.collected.has(it.id)) return;
    this.run.collected.add(it.id);
    this.audio.play("collect");
    this.hud.collected();
    const same = this.world.data.nodes.flatMap((n) => n.items).filter((i) => i.type === it.type && i.kind === "collectible");
    const name = { badge: "Employee badges", paperclip: "Paper clips", mug: "Coffee cups", document: "Strange documents" }[it.type];
    this.hud.message(`${name}: ${same.filter((i) => this.run.collected.has(i.id)).length} of ${same.length}`, 2.5);
    this.save();
  }
  takeKey(it) {
    this.run.keys.add(it.id);
    this.audio.play("key");
    this.hud.refresh();
    const e = this.world.data.edges.find((x) => x.lock?.needs === it.id);
    this.hud.card(it.label, it.type === "keycard" ? (this.run.met.has(e.id) ? `This opens Door ${e.number}.` : "Some door, somewhere, wants this.") : "Triplicate. Notarized. Slightly damp. A door wants to eat this.", 6);
    this.progress(); this.save();
  }
  readClue(it) {
    const first = !this.run.clues.has(it.id);
    this.run.clues.add(it.id);
    this.audio.play("clue");
    this.hud.card({ sticky: "A note", whiteboard: "The whiteboard", terminal: "Office mail", document: "A document", phone: "Voice message" }[it.medium] || "A clue", it.text);
    if (first) { this.run.notes.unshift(it.text); this.progress(); this.save(); }
  }
  notes() { return this.run.notes; }
  /** The three clues with a digit of the arcade code, first digit first, and where they are. */
  codeClues() {
    const rank = (text) => ["first", "second", "third"].findIndex((w) => text.includes(`the ${w} number`));
    return this.world.data.nodes.flatMap((node) => node.items.filter((i) => i.about === "code").map((item) => ({ node, item }))).sort((a, b) => rank(a.item.text) - rank(b.item.text));
  }
  knownDigits() { return this.codeClues().map(({ item }) => (this.run.clues.has(item.id) ? +item.text.match(/is (\d)\./)[1] : null)); }
  floorsSeen() { return new Set([...this.run.visited].map((id) => this.world.data.nodes[id].floor)).size; }
  statRows() {
    const r = this.run, d = this.world.data;
    const rooms = [...r.visited].length;
    return [["Escape time", formatTime(r.elapsed)], ["Collectibles", `${r.collected.size} / ${d.collectibles}`], ["Rooms visited", String(rooms)], ["Floors explored", `${this.floorsSeen()} / ${d.floors.length}`], ["Clues found", `${r.clues.size} / ${d.clueTotal}`]];
  }

  // ---------- hints ----------
  /** What the player should do next. plain: just the goal. 1: a nudge. 2: the answer. */
  objective(level = 0) {
    const { world: { data }, run } = this;
    if (run.visited.has(data.arcade)) return "You found the arcade. Find the right game to play and you can leave the office.";
    const doorTo = (id) => (data.edges.find((e) => e.b === id) || data.edges.find((e) => e.a === id)).number;
    const homeOf = (test) => data.nodes.find((n) => n.items.some(test));
    const floorOf = (n) => data.floors[n].label;
    const locks = data.edges.filter((e) => ((e.lock && !e.lock.optional && !run.flags.has(e.lock.flag)) || (e.kind === "secret" && data.nodes.some((n) => n.items.some((i) => i.about === "gate" && i.text.includes("bookcase"))) && ["stairs", "elevator"].includes(data.nodes[e.b].tpl) && !run.opened.has(e.id)))).sort((a, b) => data.nodes[a.a].floor - data.nodes[b.a].floor);
    const e = locks[0];
    if (!e) return `Go to Door ${data.edges[data.arcadeEdge].number} on Floor ${floorOf(data.floors.length - 1)}.`;
    const floor = floorOf(data.nodes[e.a].floor), l = e.lock;
    if (!l) return level ? `One of the bookcases behind Door ${doorTo(e.a)} isn't a bookcase.` : `Find the way up from Floor ${floor}. Check the bookcases.`;
    if (l.type === "code") {
      const known = this.knownDigits(), missing = known.indexOf(null);
      if (missing < 0) return `Enter ${known.join("")} at Door ${e.number} on Floor ${floor}.`;
      if (level > 1) return `The ${["first", "second", "third"][missing]} number of the arcade code is in the room behind Door ${doorTo(this.codeClues()[missing].node.id)}.`;
      return `The arcade is behind Door ${e.number} on Floor ${floor}. You know ${known.filter((x) => x !== null).length} of the 3 numbers in its code.`;
    }
    if (l.needs) {
      if (run.keys.has(l.needs)) return `Use what you're carrying on Door ${e.number}, Floor ${floor}.`;
      const what = l.type === "card" ? `the ${l.color} keycard` : "Form 27-B", home = homeOf((i) => i.id === l.needs);
      if (level > 1) return `Look for ${what} in the room behind Door ${doorTo(home.id)}.`;
      return run.met.has(e.id) || level ? `Door ${e.number} needs ${what}. It's somewhere on Floor ${floorOf(home.floor)} or near it.` : `Explore Floor ${floor} and find the way up.`;
    }
    if (level > 1) { const home = homeOf((i) => i.about === "gate" && i.text.includes(`Door ${l.roomDoor}`)); return `The instructions for the machine behind Door ${l.roomDoor} are in the room behind Door ${doorTo(home.id)}.`; }
    return run.met.has(e.id) || level ? `Door ${e.number} is controlled from the room behind Door ${l.roomDoor}.` : `Explore Floor ${floor} and find the way up.`;
  }
  events() {
    const t = this.run.elapsed;
    if (this.later && t > this.later.at) { const f = this.later.fn; this.later = null; f(); }
    const stuck = (t - this.lastProgress) / 1000;
    if (stuck > HINTS.first + HINTS.next * this.hintLevel && this.hintLevel < 3) {
      this.hintLevel++;
      this.announce(this.objective(Math.min(2, this.hintLevel)), "Building");
      this.nextTalk = t + 60000;
    } else if (t > this.nextTalk) { this.nextTalk = t + rand(90, 170) * 1000; if (this.world.current.tpl.cat !== "structure" || this.world.current.tpl.hall) this.announce(pick(ANNOUNCEMENTS), "Building"); }
    if (t - (this.saved || 0) > 10000) { this.saved = t; this.save(); }
  }
  announce(text, name) {
    this.audio.play("ding", { vol: 0.35 });
    this.hud.subtitle(name, text, 6.5);
    setTimeout(() => this.audio.voice(text, { kind: "pa", time: Math.min(5, text.length * 0.06), vol: 0.5 }), 700);
  }

  // ---------- saving ----------
  save() {
    if (!this.run || this.run.seed === LOBBY || !["play", "pause", "modal"].includes(this.phase) || !this.world) return;
    const r = this.run, room = this.world.current, p = room.toLocal(this.player.pos);
    const list = {};
    for (const k of ["visited", "opened", "collected", "keys", "clues", "flags", "met"]) list[k] = [...r[k]];
    store("run", { v: SAVE_VERSION, game: VERSION, seed: r.seed, runId: r.runId, elapsed: r.elapsed, started: r.started, rooms: r.rooms, notes: r.notes, ...list, node: room.node.id, pos: { x: p.x, y: p.y, z: p.z, yaw: this.player.yaw - room.group.rotation.y } });
  }
  savedRun() { const s = load("run", null); return s && s.v === SAVE_VERSION && s.game === VERSION ? s : null; }

  // ---------- winning ----------
  win() {
    if (this.phase !== "play") return;
    this.setPhase("won"); // the clock stops here
    const r = this.run, d = this.world.data;
    const result = {
      runId: r.runId, seed: r.seed, elapsed: r.elapsed, found: r.collected.size, total: d.collectibles, rooms: r.visited.size, floors: this.floorsSeen(), floorTotal: d.floors.length, clues: r.clues.size, clueTotal: d.clueTotal,
      message: r.collected.size === d.collectibles ? "You even took all the office supplies. Accounting will need a moment." : r.elapsed < 600000 ? "That was fast. HR hasn't even noticed you're gone." : "You made it. Your out-of-office reply is now permanent.",
    };
    const best = load("best", null);
    if (!best || result.elapsed < best.elapsed) store("best", { elapsed: result.elapsed, found: result.found, total: result.total, seed: result.seed });
    store("lastRun", result);
    store("run", null);
    this.hud.clear();
    this.input.unlock();
    this.audio.play("victory");
    this.audio.setMusic(null);
    const f = $("#fade");
    f.classList.remove("dark"); f.classList.add("on");
    setTimeout(() => { this.ui.finish(result); this.audio.setMusic("credits"); f.classList.remove("on"); }, 1500);
  }
  submitted() { const l = load("lastRun", null); if (l) store("lastRun", { ...l, sent: true }); }
  /** The last finished run if it isn't on the leaderboard yet, so the player can still add it. */
  unsentRun() { const l = load("lastRun", null); return l?.runId && l.elapsed && !l.sent ? l : null; }
  keepDraft(name) { const l = this.unsentRun(); if (l) store("lastRun", { ...l, draft: name }); }

  // ---------- settings ----------
  applySettings() { store("settings", this.settings); if (this.phase === "pause") { const m = this.settings; this.audio.ctx && this.audio.master.gain.setTargetAtTime(m.muted ? 0 : m.master ** 2, this.audio.ctx.currentTime, 0.03); } else this.audio.volumes(); this.syncButtons(); }
  setQuality(level) {
    if (level === this.gfx.level) return;
    this.settings.quality = level;
    store("settings", this.settings);
    const room = this.world.current, p = room.toLocal(this.player.pos), data = this.world.data, node = room.node.id;
    const pos = { x: p.x, y: p.y, z: p.z, yaw: this.player.yaw - room.group.rotation.y };
    this.world.dispose(); this.world = null;
    this.gfx.dynamic = 1;
    this.gfx.setLevel(level);
    for (const e of data.edges) e.open = e.goal = 0;
    this.build(data, { node, pos });
    this.player.update(0.001, this.input);
    this.gfx.render(this.player.pos);
  }
  async toggleFullscreen(on = !isFullscreen()) { await (on ? enterFullscreen() : exitFullscreen()); this.syncButtons(); }
  buttons() {
    $("#btn-pause").addEventListener("click", () => (this.phase === "modal" ? (this.closeModal(), this.pause()) : this.pause()));
    $("#btn-mute").addEventListener("click", () => { this.settings.muted = !this.settings.muted; this.applySettings(); if (this.phase === "play") this.input.lock(); });
    $("#btn-full").addEventListener("click", () => { this.toggleFullscreen(); if (this.phase === "play") this.input.lock(); });
    this.syncButtons();
  }
  syncButtons() {
    const m = $("#btn-mute"), f = $("#btn-full"), full = isFullscreen();
    m.classList.toggle("on", this.settings.muted); m.setAttribute("aria-label", this.settings.muted ? "Unmute" : "Mute"); m.setAttribute("aria-pressed", String(this.settings.muted));
    f.classList.toggle("on", full); f.setAttribute("aria-label", full ? "Leave full screen" : "Full screen");
  }
}
