/*
 * Boot and screen flow: the start splash (which turns on sound and fullscreen), the main
 * menu with its live attract-mode background, starting runs, pausing, and the frame loop.
 */
(function (M) {
  "use strict";

  const App = {
    started: false,
    last: 0,

    init() {
      M.Save.load();
      const canvas = document.getElementById("game");
      M.Input.init(canvas);
      M.Game.init(canvas);
      M.UI.init();
      M.TouchLayout.init();
      M.Game.startAttract();
      this.splash();
      document.getElementById("pause-btn").addEventListener("click", (e) => { e.currentTarget.blur(); this.pause(); });
      const fsBtn = document.getElementById("fs-btn");
      // Fullscreen is unavailable on some browsers (iPhone Safari): hide the button there.
      fsBtn.hidden = !(document.fullscreenEnabled || document.webkitFullscreenEnabled);
      fsBtn.addEventListener("click", (e) => { e.currentTarget.blur(); this.toggleFullscreen(); });
      const syncFs = () => {
        fsBtn.classList.toggle("is-fs", !!(document.fullscreenElement || document.webkitFullscreenElement));
        this.measureHudBtns();
      };
      document.addEventListener("fullscreenchange", syncFs);
      document.addEventListener("webkitfullscreenchange", syncFs);
      window.addEventListener("resize", () => this.measureHudBtns());
      document.addEventListener("visibilitychange", () => {
        if (document.hidden && M.Game.state === "play" && M.Game.mode !== "attract") this.pause();
      });
      requestAnimationFrame((t) => this.loop(t));
    },

    // The first click/tap/key unlocks audio and enters fullscreen (browsers require a gesture).
    splash() {
      const el = document.getElementById("splash");
      el.hidden = false;
      const go = (e) => {
        if (this.started) return;
        if (e && e.type === "keydown" && ["F5", "F12"].includes(e.key)) return;
        this.started = true;
        M.Audio.init();
        if (M.Save.settings.autoFullscreen) this.requestFullscreen();
        el.classList.add("out");
        setTimeout(() => (el.hidden = true), 500);
        window.removeEventListener("keydown", go);
        this.toMenu();
      };
      el.addEventListener("click", go);
      el.addEventListener("touchend", (e) => { e.preventDefault(); go(e); }, { passive: false });
      window.addEventListener("keydown", go);
      this.splashGo = go;
    },

    requestFullscreen() {
      const root = document.documentElement;
      if (document.fullscreenElement || document.webkitFullscreenElement) return;
      const req = root.requestFullscreen || root.webkitRequestFullscreen;
      if (!req) return;
      try {
        Promise.resolve(req.call(root, { navigationUI: "hide" }))
          .then(() => {
            if (screen.orientation && screen.orientation.lock && M.Input.state.usingTouch) return screen.orientation.lock("landscape");
          })
          .catch(() => {});
      } catch (e) {
        /* the browser refused; the game still works in a window */
      }
    },
    toggleFullscreen() {
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (exit) Promise.resolve(exit.call(document)).catch(() => {});
      } else this.requestFullscreen();
    },

    setPlaying(on) {
      M.Input.gameActive = on;
      M.Input.showTouch(on);
      if (on && !this.hintTimer) {
        this.hintTimer = setTimeout(() => document.querySelector(".t-hint").classList.add("gone"), 9000);
      }
      document.getElementById("hud-btns").hidden = !on;
      document.body.classList.toggle("playing", on);
      this.measureHudBtns();
    },
    // The pause/fullscreen buttons sit in the top-right corner; the HUD score panel moves left of them.
    measureHudBtns() {
      const el = document.getElementById("hud-btns");
      this.hudBtnsLeft = el.hidden ? null : el.getBoundingClientRect().left;
    },

    toMenu() {
      this.setPlaying(false);
      M.UI.statsOverlay(false);
      M.Game.startAttract();
      M.UI.mainMenu(this);
      M.Audio.playMusic("menu");
    },
    startArcade(opts) {
      if (M.Save.settings.autoFullscreen) this.requestFullscreen();
      M.UI.hide();
      this.setPlaying(true);
      M.Game.startRun("arcade", opts);
    },
    startEndless() {
      if (M.Save.settings.autoFullscreen) this.requestFullscreen();
      M.UI.hide();
      this.setPlaying(true);
      M.Game.startRun("endless", {});
    },
    pause() {
      const G = M.Game;
      if (G.state !== "play" || G.mode === "attract") return;
      G.state = "paused";
      this.setPlaying(false);
      M.Audio.setIntensity(0.2);
      M.UI.pause(this);
    },
    resume() {
      const G = M.Game;
      if (G.state !== "paused") return;
      M.UI.hide();
      G.state = "play";
      M.Input.clearEdges();
      M.Audio.setIntensity(1);
      this.setPlaying(true);
    },
    restartLevel() {
      M.UI.hide();
      M.Audio.setIntensity(1);
      this.setPlaying(true);
      M.Game.restartLevel();
    },
    // Leaves the current run. Arcade progress is already saved at the start of each level.
    quitToMenu(finished) {
      const G = M.Game;
      if (!finished && G.mode === "endless" && G.stats) {
        G.gameOverRecordsOnly = true;
        const e = M.Save.data.endless, s = G.stats;
        e.score = Math.max(e.score, s.score);
        e.level = Math.max(e.level, G.level);
        e.kills = Math.max(e.kills, s.kills);
        e.time = Math.max(e.time, s.time);
        e.bosses = Math.max(e.bosses, s.bosses);
        e.damage = Math.max(e.damage, s.damage);
      }
      if (!finished && G.stats && G.mode !== "attract") M.Save.addTotals(G.stats.kills, G.stats.bosses, G.stats.damage, G.stats.time);
      M.Audio.setIntensity(1);
      this.toMenu();
    },

    loop(t) {
      const dtRaw = Math.min(0.05, (t - (this.last || t)) / 1000);
      this.last = t;
      const G = M.Game;
      let dt = dtRaw;
      if (G.player && G.player.dead && G.player.deathT < 1.2) dt *= 0.45;
      M.Input.update();
      this.globalKeys();
      if (M.UI.screen) M.UI.navigate();
      G.update(dt);
      G.render(dtRaw);
      if (G.mode !== "attract" && (G.state === "play" || G.state === "paused" || G.state === "upgrade") && G.player) {
        M.UI.drawHUD(G.ctx, G);
      }
      M.UI.statsOverlay(M.Input.state.statsHeld && (G.state === "play" || G.state === "upgrade"));
      if (G.state === "play" && G.mode !== "attract") {
        if (M.Input.state.usingTouch && M.Input.touchRoot.hidden) M.Input.showTouch(true);
      }
      requestAnimationFrame((tt) => this.loop(tt));
    },

    globalKeys() {
      const I = M.Input;
      const G = M.Game;
      if (I.pressed("KeyM")) {
        const muted = M.Audio.toggleMute();
        M.UI.toast(muted ? "AUDIO OFF" : "AUDIO ON", "Press M to toggle", "#5ae0ff");
      }
      if (I.pressed("PadBack")) M.UI.statsOverlay(true);
      const pausePressed = I.pressed("Escape") || I.pressed("KeyP") || I.pressed("PadStart");
      if (!pausePressed) return;
      if (G.state === "play" && G.mode !== "attract") this.pause();
      else if (G.state === "paused" && M.UI.screen === "pause") this.resume();
      else if (M.UI.back) { M.Audio.play("uiBack"); M.UI.back(); }
    },
  };

  M.App = App;
  window.addEventListener("DOMContentLoaded", () => {
    try {
      App.init();
    } catch (err) {
      const el = document.getElementById("boot-error");
      el.hidden = false;
      el.textContent = "Man VS Machines couldn't start: " + err.message;
      throw err;
    }
  });
})(window.MVM);
