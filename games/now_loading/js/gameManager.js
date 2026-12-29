/*
 * The game manager: runs the modes, loads and switches mini-games, owns the one
 * requestAnimationFrame loop, the countdown, pause, timers, scoring and clean-up.
 *
 * Modes: single (picked from the grid), random, playall (all 50 in order, 5 lives, resumable),
 * challenge (5 random games, one failure ends it) and endless (random forever, 3 lives,
 * getting harder every 3 wins).
 */
import { GAMES, byId, byNum } from "./registry.js";
import { loadGameClass, loadThree } from "./loadingManager.js";
import { scoreResult, fmt, formatLong } from "./scoreManager.js";
import { hashStr, shuffle } from "./draw.js";
import { gameBoard } from "./leaderboard.js";
import { GAME_OVER_LINES, pickOne } from "./messages.js";
import { AUDIO_CONFIG } from "./audioConfig.js";

const RUN_NAMES = { single: "Mini-Game", random: "Random Game", playall: "Play All", challenge: "Challenge Mode", endless: "Endless Mode" };
const COUNT_STEP = 0.55;

export class GameManager {
  constructor({ ui, audio, input, save, fx, transitions }) {
    Object.assign(this, { ui, audio, input, save, fx, transitions });
    this.settings = save.settings;
    this.canvas = document.getElementById("game");
    this.ctx = this.canvas.getContext("2d");
    this.glCanvas = document.getElementById("gl");
    this.stage = document.getElementById("stage");
    this.playBody = document.getElementById("play-body");
    this.state = "idle"; // idle | intro | countdown | playing | paused | ended
    this.game = null;
    this.meta = null;
    this.run = null;
    this.recent = [];
    this.bag = [];
    this.shakeAmt = 0;
    this.last = 0;
    this.raf = 0;
    this.loop = this.loop.bind(this);
    this.w = 800;
    this.h = 600;
    this.dpr = 1;
    input.attach(this.canvas);
    input.target = (ev) => this.onInput(ev);
    input.onTypeChange(() => this.onDeviceChange());
    new ResizeObserver(() => this.resize()).observe(this.stage);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        if (this.state === "playing" || this.state === "countdown") this.pause();
        else if (this.state !== "paused") this.audio.suspend();
      } else if (this.state !== "paused") this.audio.resume();
    });
    window.addEventListener("keydown", (e) => {
      if (!document.getElementById("confirm").hidden) return; // "Quit this run?" is open over the pause screen
      if (e.code === "Escape" || e.code === "KeyP") {
        if (this.state === "playing" || this.state === "countdown") {
          e.preventDefault();
          this.pause();
        } else if (this.state === "paused") {
          e.preventDefault();
          this.resume();
        }
      }
    });
  }

  // ------------------------------------------------------------ modes
  newRun(mode, extra = {}) {
    return { mode, idx: 0, total: 0, lives: null, maxLives: null, cleared: 0, streak: 0, bestStreak: 0, level: 1, played: 0, seconds: 0, queue: [], from: this.ui.current, ...extra };
  }
  playSingle(meta) {
    this.run = this.newRun("single");
    this.openIntro(meta);
  }
  playRandom() {
    this.run = this.newRun("random");
    this.openIntro(this.randomGame());
  }
  async playAll() {
    this.run = null;
    const saved = this.save.data.playAll;
    if (saved) {
      const cont = await this.ui.confirm(`Continue your Play All run at game ${saved.idx + 1} of 50 (${fmt(saved.total)} points, ${saved.lives} lives)?`, "Continue", "Start over");
      if (cont) this.run = { ...this.newRun("playall"), ...saved, mode: "playall" };
      else this.run = null;
    }
    if (!this.run || this.run.mode !== "playall") {
      this.run = this.newRun("playall", { lives: 5, maxLives: 5 });
      this.savePlayAll();
    }
    this.openIntro(byNum(this.run.idx + 1));
  }
  playChallenge() {
    this.run = this.newRun("challenge", { queue: shuffle(GAMES.slice()).slice(0, 5).map((g) => g.id), level: 1.3 });
    this.openIntro(byId[this.run.queue[0]]);
  }
  playEndless() {
    this.run = this.newRun("endless", { lives: 3, maxLives: 3 });
    this.bag = [];
    this.openIntro(this.endlessGame());
  }
  savePlayAll() {
    const r = this.run;
    this.save.data.playAll = { idx: r.idx, total: r.total, lives: r.lives, maxLives: r.maxLives, cleared: r.cleared, played: r.played, seconds: r.seconds };
    this.save.save();
  }

  randomGame() {
    const avoid = new Set(this.recent.slice(-10));
    if (this.meta) avoid.add(this.meta.id);
    const pool = GAMES.filter((g) => !avoid.has(g.id));
    return pool[Math.floor(Math.random() * pool.length)] || GAMES[0];
  }
  endlessGame() {
    if (!this.bag.length) this.bag = shuffle(GAMES.filter((g) => g.id !== this.meta?.id).map((g) => g.id));
    return byId[this.bag.pop()];
  }
  runLevel() {
    return this.run?.level || 1;
  }
  runLine() {
    const r = this.run;
    if (!r) return "";
    const hearts = r.lives != null ? ` · ${"♥".repeat(Math.max(0, r.lives))}` : "";
    if (r.mode === "playall") return `Play All · Game ${r.idx + 1} of 50${hearts} · ${fmt(r.total)} pts`;
    if (r.mode === "challenge") return `Challenge · Game ${r.idx + 1} of 5 · ${fmt(r.total)} pts`;
    if (r.mode === "endless") return `Endless · Level ${r.level.toFixed(2)}${hearts} · Streak ${r.streak} · ${fmt(r.total)} pts`;
    if (r.mode === "random") return "Random Game";
    return "";
  }

  // ------------------------------------------------------------ intro and start
  async openIntro(meta) {
    this.meta = meta;
    loadGameClass(meta).catch(() => {});
    if (meta.webgl) loadThree().catch(() => {});
    this.state = "intro";
    if (!this.settings.showGuide) {
      await this.transitions.run(meta.trans, () => this.beginGame(true));
      return;
    }
    await this.transitions.run(meta.trans, () => {
      this.ui.renderIntro(meta, this.runLine());
      this.ui.show("intro");
    });
  }
  introBack() {
    if (!this.run || this.run.mode === "single" || this.run.mode === "random") {
      this.state = "idle";
      this.run = null;
      this.ui.back();
      this.menuMusic();
    } else this.quitRun();
  }

  async beginGame(fromTransition = false) {
    if (this.starting) return;
    this.starting = true;
    const meta = this.meta;
    const status = document.getElementById("intro-status");
    status.textContent = "Loading mini-game... (yes, really)";
    let Cls;
    let THREE = null;
    try {
      Cls = await loadGameClass(meta);
      if (meta.webgl) THREE = await loadThree();
    } catch (e) {
      this.starting = false;
      console.error(e);
      const msg = meta.webgl
        ? "This game couldn't download its 3D engine. Check your internet connection and try again."
        : "This game couldn't be loaded. Check your connection and try again.";
      if (fromTransition) {
        this.ui.renderIntro(meta, this.runLine());
        this.ui.show("intro");
      }
      document.getElementById("intro-status").textContent = msg;
      return;
    }
    this.destroyGame();
    this.ui.clearBanner();
    this.ui.hudSetup(meta, this.run && this.run.mode !== "single" ? `${RUN_NAMES[this.run.mode]} · #${String(meta.n).padStart(2, "0")}` : null);
    const hideRestart = this.run && (this.run.mode === "challenge" || this.run.mode === "endless");
    for (const b of document.querySelectorAll('#scr-play [data-action="restart"], #pause [data-action="restart"]')) b.hidden = hideRestart;
    this.buildPad();
    this.ui.show("play");
    this.ui.renderControls(meta);
    if (meta.webgl) {
      // a canvas whose WebGL context was released by an earlier 3D game can't make a new
      // one, so each 3D game gets a fresh canvas
      const fresh = this.glCanvas.cloneNode(false);
      this.glCanvas.replaceWith(fresh);
      this.glCanvas = fresh;
    }
    this.resize(true);
    const env = {
      meta,
      input: this.input,
      audio: this.audio,
      fx: this.fx,
      settings: this.settings,
      level: this.runLevel(),
      dpr: this.dpr,
      THREE,
      glCanvas: meta.webgl ? this.glCanvas : null,
      onEnd: (g) => this.onEnd(g),
      shake: (a) => {
        if (!this.settings.reducedMotion) this.shakeAmt = Math.max(this.shakeAmt, a * this.settings.shake);
      },
      banner: (s, c) => this.ui.banner(s, c),
      vibrate: (p) => this.settings.haptics && navigator.vibrate?.(p),
    };
    this.glCanvas.hidden = !meta.webgl;
    try {
      const g = new Cls(env);
      g.init(this.w, this.h);
      g.start();
      this.game = g;
      this.input.gameKeys = true;
    } catch (e) {
      console.error(e);
      this.starting = false;
      this.ui.toast("That mini-game crashed while loading. Ironic, right?", true);
      this.exitToMenu(true);
      return;
    }
    this.stage.classList.toggle("no-cursor", !!this.game.hideCursor);
    this.playSeconds = 0;
    this.startMusic(meta);
    this.startCountdown();
    this.starting = false;
    if (!this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.loop);
    }
  }

  startCountdown() {
    this.state = "countdown";
    this.countT = COUNT_STEP * 3;
    this.countShown = 0;
    this.input.releaseAll();
  }

  startMusic(meta) {
    if (meta.id === "loading-rhythm") {
      this.audio.stopMusic(0.2); // that game starts its own song in time with the notes
      return;
    }
    const key = this.run?.mode === "endless" ? "endless" : meta.cat === "boss" ? (meta.id === "endless-loading" ? "endless" : "boss") : "gameplay";
    this.audio.playMusic(key, { style: meta.music.style, bpm: meta.music.bpm, seed: hashStr(meta.id), gameId: meta.id, intensity: 0.55 });
    this.audio.setTempo(1);
  }
  menuMusic() {
    this.audio.playMusic("menu", { style: "menu", seed: 77 });
  }

  // ------------------------------------------------------------ loop
  loop(ts) {
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, Math.max(0, (ts - this.last) / 1000));
    this.last = ts;
    const g = this.game;
    if (!g) return;
    if (SplashScreen.turned) this.pause(); // held upright: "Turn your device" covers the game
    if (this.state === "countdown") {
      this.countT -= dt;
      const n = Math.ceil(this.countT / COUNT_STEP);
      if (n !== this.countShown) {
        this.countShown = n;
        if (n > 0) {
          this.ui.countdown(`${n}<small>${["", "Loading...", "Buffering...", "Please wait..."][n] || ""}</small>`);
          this.audio.sfx("countdown");
        }
      }
      if (this.countT <= 0) {
        this.state = "playing";
        this.ui.countdown("GO!");
        this.audio.sfx("go");
        setTimeout(() => {
          if (this.state === "playing" || this.state === "ended") this.ui.countdown("");
        }, 450);
        g.onBegin?.();
      }
    } else if (this.state === "playing") {
      try {
        g.update(dt);
      } catch (e) {
        console.error(e);
        this.crash();
        return;
      }
      this.playSeconds += dt;
      this.fx.update(dt);
    }
    // render
    const ctx = this.ctx;
    this.shakeAmt *= Math.exp(-dt * 9);
    const sx = this.shakeAmt > 0.3 ? (Math.random() - 0.5) * this.shakeAmt : 0;
    const sy = this.shakeAmt > 0.3 ? (Math.random() - 0.5) * this.shakeAmt : 0;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, sx * this.dpr, sy * this.dpr);
    ctx.clearRect(-20, -20, this.w + 40, this.h + 40);
    try {
      g.render(ctx);
    } catch (e) {
      console.error(e);
      this.crash();
      return;
    }
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.fx.render(ctx);
    this.ui.hudUpdate(g);
  }
  stopLoop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }
  crash() {
    this.ui.toast("That mini-game hit an error. Sending you back to the menu.", true);
    this.exitToMenu(true);
  }

  onInput(ev) {
    if (this.state !== "playing" || !this.game) return;
    try {
      this.game.handleInput(ev);
    } catch (e) {
      console.error(e);
    }
  }

  // ------------------------------------------------------------ layout
  resize(force) {
    const r = this.stage.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width));
    const h = Math.max(1, Math.round(r.height));
    const q = this.settings.quality;
    const lowEnd = (navigator.hardwareConcurrency || 4) <= 4;
    const cap = q === "low" ? 1 : q === "high" ? 2.5 : lowEnd ? 1.5 : 2;
    const dpr = Math.min(cap, window.devicePixelRatio || 1);
    if (!force && w === this.w && h === this.h && dpr === this.dpr) return;
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.fx.scale = this.settings.reducedMotion || q === "low" ? 0.4 : lowEnd && q === "auto" ? 0.7 : 1;
    if (this.game) {
      this.game.env.dpr = dpr;
      this.game.resize(w, h);
    }
  }
  wantsPad() {
    const tc = this.settings.touchControls;
    return tc === "always" || (tc === "auto" && this.input.lastType === "touch");
  }
  buildPad() {
    const m = this.meta;
    const show = this.wantsPad() && (m.pad !== "none" || (m.buttons && m.buttons.length));
    if (show) this.input.buildPad(document.getElementById("pad-left"), document.getElementById("pad-right"), m.pad || "none", m.buttons || [], this.settings.haptics);
    else {
      document.getElementById("pad-left").replaceChildren();
      document.getElementById("pad-right").replaceChildren();
    }
    this.playBody.classList.toggle("has-pad", !!show);
    this.padShown = !!show;
  }
  onDeviceChange() {
    if (this.ui.current === "intro" && this.meta) this.ui.renderControls(this.meta);
    if (this.game && (this.state === "playing" || this.state === "countdown" || this.state === "paused")) {
      const want = this.wantsPad() && (this.meta.pad !== "none" || (this.meta.buttons || []).length);
      if (!!want !== this.padShown) {
        this.buildPad();
        requestAnimationFrame(() => this.resize(true));
      }
      this.ui.renderControls(this.meta);
    }
  }

  // ------------------------------------------------------------ pause / restart / exit
  pause() {
    if (!this.game || !(this.state === "playing" || this.state === "countdown")) return;
    this.prevState = this.state;
    this.state = "paused";
    this.game.pause();
    this.input.releaseAll();
    this.audio.suspend();
    this.ui.pauseQuip();
    document.getElementById("pause-ctl").hidden = true;
    document.getElementById("pause").hidden = false;
    document.querySelector('#pause [data-action="resume"]').focus();
  }
  resume() {
    if (this.state !== "paused") return;
    document.getElementById("pause").hidden = true;
    this.audio.resume();
    this.game.resume();
    this.state = this.prevState || "playing";
    this.last = performance.now();
    document.getElementById("game").focus({ preventScroll: true });
  }
  restart() {
    if (!this.game) return;
    if (this.run && (this.run.mode === "challenge" || this.run.mode === "endless")) return;
    document.getElementById("pause").hidden = true;
    this.audio.resume();
    this.ui.clearBanner();
    this.fx.clear();
    this.game.restart();
    this.playSeconds = 0;
    this.startMusic(this.meta);
    this.startCountdown();
  }
  async exitGame() {
    const r = this.run;
    if (r && (r.mode === "challenge" || r.mode === "endless")) {
      const was = this.state;
      if (was !== "paused") this.pause();
      const ok = await this.ui.confirm(`Quit this ${RUN_NAMES[r.mode]} run? It will end here.`, "Quit run");
      if (!ok) return;
      document.getElementById("pause").hidden = true;
      this.audio.resume();
      this.destroyGame();
      this.stopLoop();
      this.endRunScreen(false, "Run abandoned. The loading bar will remember this.");
      return;
    }
    if (r && r.mode === "playall") this.ui.toast(`Run saved at game ${r.idx + 1}. Pick Play All to continue.`);
    this.exitToMenu();
  }
  async quitRun() {
    const r = this.run;
    if (r.mode === "playall") {
      this.ui.toast(`Run saved at game ${r.idx + 1}. Pick Play All to continue.`);
      this.exitToMenu();
      return;
    }
    const ok = await this.ui.confirm(`Quit this ${RUN_NAMES[r.mode]} run?`, "Quit run");
    if (!ok) return;
    this.endRunScreen(false, "Run abandoned.");
  }
  async exitToMenu(instant = false) {
    document.getElementById("pause").hidden = true;
    this.audio.resume();
    const go = () => {
      this.destroyGame();
      this.stopLoop();
      this.state = "idle";
      this.run = null;
      this.ui.countdown("");
      this.ui.show("menu");
      this.menuMusic();
    };
    if (instant) go();
    else await this.transitions.run("fade", go);
  }
  destroyGame() {
    if (this.game) {
      try {
        this.game.destroy();
      } catch (e) {
        console.error(e);
      }
    }
    this.game = null;
    this.fx.clear();
    this.input.releaseAll();
    this.input.gameKeys = false;
    this.glCanvas.hidden = true;
    this.stage.classList.remove("no-cursor");
    this.ui.clearBanner();
  }

  // ------------------------------------------------------------ results
  onEnd(g) {
    if (this.state === "ended" || g !== this.game) return;
    this.state = "ended";
    const meta = this.meta;
    const r = this.run || this.newRun("single");
    const res = scoreResult(g, meta, this.runLevel());
    const seconds = this.playSeconds;
    const wasUnlocked = this.save.secretUnlocked();
    const { newBest } = this.save.recordGame(meta.id, { won: g.won, score: res.total, perfect: res.perfect, seconds });
    if (meta.secret) {
      // Secret game 51: no score, no leaderboard. Just this, then the prize.
      this.ui.syncSettings(); // golden loading bars switch on now
      const thanks = {
        meta,
        won: true,
        plain: true,
        title: "Thanks for playing?",
        kicker: "",
        msg: "",
        total: 0,
        actions: [
          { label: "🎁 Your prize", cls: "glow", fn: () => this.showPrize() },
          { label: "Main menu", cls: "ghost", fn: () => this.exitToMenu() },
        ],
      };
      this.transitions.run("fade", () => {
        this.destroyGame();
        this.stopLoop();
        this.ui.countdown("");
        this.ui.renderResults(thanks);
        this.ui.show("results");
        this.resultsMusic(true);
      });
      return;
    }
    if (!wasUnlocked && this.save.secretUnlocked()) {
      setTimeout(() => this.ui.toast("All 50 loaded. Something new appeared at the end of Mini-Games..."), 1600);
    }
    this.recent.push(meta.id);
    if (this.recent.length > 20) this.recent.shift();
    r.played++;
    r.seconds += seconds;
    r.total += res.total;
    const base = {
      meta,
      won: g.won,
      title: g.won ? pickOne(["LOADED!", "100%!", "COMPLETE!", "INSTALLED!"]) : pickOne(["FAILED", "ERROR!", "TIMED OUT", "CRASHED"]),
      msg: g.endMsg,
      total: res.total,
      lines: res.lines,
      newBest: newBest && res.total > 0,
      kicker: `#${String(meta.n).padStart(2, "0")} ${meta.name}`,
    };
    let actions = [];
    let runOver = false;
    let runWon = false;
    if (r.mode === "single" || r.mode === "random") {
      base.submit = { board: gameBoard(meta.n), score: res.total, games: g.won ? 1 : 0, streak: 0, title: `Submit to the #${meta.n} ${meta.name} top 10` };
      actions = [
        { label: "↻ Replay", cls: "glow", fn: () => this.replay() },
        { label: "Next game ▶", fn: () => (r.mode === "random" ? this.nextRandom() : this.openNext(meta)) },
        { label: "Main menu", cls: "ghost", fn: () => this.exitToMenu() },
      ];
    } else if (r.mode === "playall") {
      if (g.won) {
        r.cleared++;
        r.idx++;
        if (r.cleared % 10 === 0 && r.lives < r.maxLives) {
          r.lives++;
          this.ui.toast("Extra life! +♥ for clearing 10 games.");
        }
      } else r.lives--;
      if (r.idx >= 50) {
        runOver = runWon = true;
      } else if (r.lives <= 0) runOver = true;
      if (!runOver) {
        this.savePlayAll();
        base.run = this.runPanel(r);
        actions = [
          { label: g.won ? "Next game ▶" : "↻ Try again", cls: "glow", fn: () => this.openIntro(byNum(r.idx + 1)) },
          { label: "Save & menu", cls: "ghost", fn: () => this.exitToMenu() },
        ];
      }
    } else if (r.mode === "challenge") {
      if (g.won) r.cleared++;
      r.idx++;
      if (!g.won) runOver = true;
      else if (r.idx >= 5) runOver = runWon = true;
      if (!runOver) {
        base.run = this.runPanel(r);
        actions = [
          { label: "Next challenge ▶", cls: "glow", fn: () => this.openIntro(byId[r.queue[r.idx]]) },
          { label: "Quit run", cls: "ghost", fn: () => this.quitRun() },
        ];
      }
    } else if (r.mode === "endless") {
      if (g.won) {
        r.cleared++;
        r.streak++;
        r.bestStreak = Math.max(r.bestStreak, r.streak);
        r.level = Math.min(3.5, 1 + Math.floor(r.cleared / 3) * 0.25);
      } else {
        r.lives--;
        r.streak = 0;
      }
      if (r.lives <= 0) runOver = true;
      if (!runOver) {
        base.run = this.runPanel(r);
        actions = [
          { label: "Next game ▶", cls: "glow", fn: () => this.openIntro(this.endlessGame()) },
          { label: "Quit run", cls: "ghost", fn: () => this.quitRun() },
        ];
      }
    }
    this.transitions.run("fade", () => {
      this.destroyGame();
      this.stopLoop();
      this.ui.countdown("");
      if (runOver) {
        this.endRunScreen(runWon, null, base, true);
        return;
      }
      base.actions = actions;
      this.ui.renderResults(base);
      this.ui.show("results");
      this.resultsMusic(g.won);
    });
  }

  /** The prize screen after the secret game 51: golden loading bars and the creator's note. */
  showPrize() {
    this.transitions.run("fade", () => {
      this.ui.syncSettings();
      this.ui.renderPrize();
      this.ui.show("prize");
      this.audio.sfx("bigwin");
    });
  }

  runPanel(r) {
    if (r.mode === "playall") {
      return `<div>Play All · <b>${r.idx} / 50</b> loaded · ${"♥".repeat(Math.max(0, r.lives))}${"♡".repeat(Math.max(0, r.maxLives - r.lives))}</div>
        <div class="run-bar"><i style="width:${(r.idx / 50) * 100}%"></i></div><div>Run total: <span class="run-big">${fmt(r.total)}</span></div>`;
    }
    if (r.mode === "challenge") {
      return `<div>Challenge · <b>${r.idx} / 5</b> complete · ${formatLong(r.seconds)}</div>
        <div class="run-bar"><i style="width:${(r.idx / 5) * 100}%"></i></div><div>Challenge total: <span class="run-big">${fmt(r.total)}</span></div>`;
    }
    return `<div>Endless · Level ${r.level.toFixed(2)} · ${"♥".repeat(Math.max(0, r.lives))}${"♡".repeat(Math.max(0, r.maxLives - r.lives))}</div>
      <div>Streak <b>${r.streak}</b> · Best streak <b>${r.bestStreak}</b> · Games won <b>${r.cleared}</b></div>
      <div>Run total: <span class="run-big">${fmt(r.total)}</span></div>`;
  }

  /** The Game Over / run complete screen, with the leaderboard submission. */
  endRunScreen(won, msg, last, already) {
    const r = this.run;
    if (!r) return this.exitToMenu();
    const st = this.save.data.stats;
    let board = "endless";
    let title = "GAME OVER";
    let subTitle = "Submit your run";
    if (r.mode === "playall") {
      board = "play_all";
      st.playAllBest = Math.max(st.playAllBest, r.total);
      if (won) {
        st.playAllFinished++;
        title = "ALL 50 LOADED!";
      }
      this.save.data.playAll = null;
      subTitle = "Submit to the Play All top 10";
    } else if (r.mode === "challenge") {
      board = "challenge";
      st.challengeBest = Math.max(st.challengeBest, r.total);
      if (won) {
        st.challengesWon++;
        if (!st.challengeBestTime || r.seconds < st.challengeBestTime) st.challengeBestTime = Math.round(r.seconds);
        title = "CHALLENGE COMPLETE!";
      } else title = "CHALLENGE FAILED";
      subTitle = "Submit to the Challenge top 10";
    } else if (r.mode === "endless") {
      st.endlessBestStreak = Math.max(st.endlessBestStreak, r.bestStreak);
      st.endlessBestScore = Math.max(st.endlessBestScore, r.total);
      st.endlessBestGames = Math.max(st.endlessBestGames, r.cleared);
      subTitle = "Submit to the Endless top 10";
    } else {
      return this.exitToMenu();
    }
    this.save.save();
    const meta = last?.meta || this.meta || GAMES[0];
    const lines = [
      ["Games played", r.played],
      ["Games won", r.cleared],
    ];
    if (r.mode === "endless") lines.push(["Best streak", r.bestStreak]);
    const d = {
      meta,
      won,
      title,
      kicker: RUN_NAMES[r.mode],
      msg: msg || (won ? "Every last byte. Incredible patience." : pickOne(GAME_OVER_LINES)),
      total: r.total,
      lines: [],
      newBest: false,
      run: `<div>${lines.map(([k, v]) => `${k}: <b>${v}</b>`).join(" · ")}</div><div>Time: <b>${formatLong(r.seconds)}</b></div>`,
      submit: r.total > 0 ? { board, score: r.total, games: r.cleared, streak: r.bestStreak, title: subTitle } : null,
      actions: [
        { label: "↻ Play again", cls: "glow", fn: () => (r.mode === "playall" ? this.playAll() : r.mode === "challenge" ? this.playChallenge() : this.playEndless()) },
        { label: "🏆 Leaderboard", fn: () => this.openLeaderboard(board) },
        { label: "Main menu", cls: "ghost", fn: () => this.exitToMenu() },
      ],
    };
    const show = () => {
      this.ui.renderResults(d);
      this.ui.show("results");
      this.audio.sfx(won ? "bigwin" : "lose");
      this.resultsMusic(won, true);
      this.state = "idle";
    };
    if (already) show();
    else this.transitions.run("glitch", show);
  }

  openLeaderboard(board) {
    this.ui.openBoard(board);
    this.ui.show("board");
  }

  resultsMusic() {
    if (AUDIO_CONFIG.music.results) this.audio.playMusic("results", { style: "lofi", seed: 5 });
    else this.audio.stopMusic(0.6);
  }

  replay() {
    this.state = "intro";
    this.transitions.run("fade", () => this.beginGame(true));
  }
  openNext(meta) {
    this.run = this.newRun("single");
    this.openIntro(byNum((meta.n % 50) + 1));
  }
  nextRandom() {
    this.run = this.newRun("random");
    this.openIntro(this.randomGame());
  }
}
