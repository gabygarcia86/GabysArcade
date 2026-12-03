/*
 * App controller: boots the game, owns the loop, and moves between the splash screen,
 * menus, story scenes, gameplay, results, game over and credits. Requests full screen on
 * the first tap or key press, applies settings, and saves after each level.
 */
(function (SW) {
  "use strict";
  const U = SW.U;

  class App {
    constructor() {
      SW.app = this;
      SW.Save.load();
      SW.FX.init();
      SW.Input.init();
      this.canvas = document.getElementById("game");
      this.engine = new SW.Engine(this.canvas, {
        update: (dt) => this.update(dt),
        render: (ctx) => this.render(ctx),
        resize: () => SW.Touch.apply(),
      });
      this.story = new SW.StoryPlayer();
      this.hud = new SW.HUD();
      this.menus = new SW.Menus(this);
      this.world = null;
      this.state = "splash";
      this.t = 0;
      this.storyControls = document.getElementById("story-controls");
      this.menuBg = new SW.LevelArt.Background("manhattan", SW.Save.data.settings.quality);
      this.menuScene = new SW.MenuScene();
      this.applySettings();
      this.bindGlobal();
      this.menus.show("splash", {}, false);
      if (SW.Save.corrupt) SW.toast("Your save data couldn't be read, so a fresh save was started.", "warn", 5000);
      this.engine.start();
    }

    // ---------- settings ----------
    applySettings() {
      const s = SW.Save.data.settings;
      SW.Audio.setVolumes({ master: s.master, music: s.music, sfx: s.sfx });
      this.engine.setQuality(s.quality);
      SW.FX.setQuality(s.quality);
      SW.FX.shakeEnabled = s.shake;
      SW.Touch.apply();
      SW.Touch.refresh();
    }

    setSetting(key, value) {
      const s = SW.Save.data.settings;
      switch (key) {
        case "touchSize":
          s.touch.size = value;
          break;
        case "touchOpacity":
          s.touch.opacity = value;
          break;
        case "touchForce":
          s.touch.forceShow = value;
          break;
        default:
          s[key] = value;
      }
      if (key === "quality") this.menuBg = new SW.LevelArt.Background("manhattan", value);
      this.applySettings();
      SW.Save.write();
    }

    bindGlobal() {
      const startOnce = (e) => {
        if (this.state !== "splash") return;
        if (e.type === "keydown" && ["Tab", "Shift", "Control", "Alt", "Meta"].includes(e.key)) return;
        this.start();
      };
      // Full screen needs a real user gesture: mouse presses count on pointerdown, touches on pointerup.
      window.addEventListener("pointerdown", (e) => {
        if (e.pointerType === "mouse") startOnce(e);
      });
      window.addEventListener("pointerup", (e) => {
        if (e.pointerType !== "mouse") startOnce(e);
      });
      window.addEventListener("keydown", startOnce);
      window.addEventListener("keydown", (e) => {
        if (SW.Input.captureCb) return;
        const tag = e.target && e.target.tagName;
        if (tag === "INPUT") return;
        if (e.code === "Escape") {
          if (this.state === "story") {
            e.preventDefault();
            return this.story.skip();
          }
          if (this.state === "credits") return this.toMenu();
          if (this.menus.visible && !["main", "splash", "results", "gameover", "finalscore", "pause", "touchEdit"].includes(this.menus.current)) {
            e.preventDefault();
            return this.menus.back();
          }
          if (this.state === "paused" && this.menus.current === "pause") {
            e.preventDefault();
            return this.resume();
          }
        }
        if (this.state === "story" && (e.code === "Enter" || e.code === "Space")) {
          e.preventDefault();
          this.story.advance();
        }
      });
      this.canvas.addEventListener("pointerdown", () => {
        if (this.state === "story") this.story.advance();
      });
      // Clicking Spidey or the buddy on the main menu starts an antic.
      const uiRoot = document.getElementById("ui");
      const toLogical = (e) => {
        const r = this.canvas.getBoundingClientRect();
        return { x: ((e.clientX - r.left) / r.width) * SW.VIEW.w, y: ((e.clientY - r.top) / r.height) * SW.VIEW.h };
      };
      const onScene = (e) => this.state === "menu" && this.menus.current === "main" && !e.target.closest("button, a, input, select");
      uiRoot.addEventListener("pointerdown", (e) => {
        if (!onScene(e)) return;
        const p = toLogical(e);
        this.menuScene.click(p.x, p.y);
      });
      uiRoot.addEventListener("pointermove", (e) => {
        if (e.pointerType !== "mouse") return;
        const p = toLogical(e);
        uiRoot.style.cursor = onScene(e) && this.menuScene.hit(p.x, p.y) ? "pointer" : "";
      });
      document.getElementById("story-skip").addEventListener("click", () => this.story.skip());
      document.getElementById("story-next").addEventListener("click", () => this.story.advance());
      document.getElementById("pause-btn").addEventListener("click", () => {
        if (this.state === "play") this.pause();
      });
      const autoPause = () => {
        if (this.state === "play" && SW.Save.data.settings.pauseOnBlur) this.pause();
      };
      window.addEventListener("blur", autoPause);
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) autoPause();
      });
      // Turning a phone upright mid-level pauses the game behind the rotate prompt.
      const portrait = window.matchMedia("(orientation: portrait) and (pointer: coarse)");
      const onOrientation = () => {
        if (portrait.matches && this.state === "play") this.pause();
      };
      if (portrait.addEventListener) portrait.addEventListener("change", onOrientation);
      else if (portrait.addListener) portrait.addListener(onOrientation);
      SW.Input.onPad = () => {
        if (this.state === "splash") this.start();
      };
    }

    start() {
      if (this.state !== "splash") return;
      SW.Audio.init();
      this.requestFullscreen();
      this.toMenu();
    }

    requestFullscreen() {
      const root = document.documentElement;
      if (document.fullscreenElement || document.webkitFullscreenElement) return;
      const req = root.requestFullscreen || root.webkitRequestFullscreen;
      if (!req) return;
      try {
        Promise.resolve(req.call(root, { navigationUI: "hide" }))
          .then(() => {
            if (screen.orientation && screen.orientation.lock) return screen.orientation.lock("landscape");
          })
          .catch(() => {});
      } catch (error) {
        /* refused */
      }
    }

    // On touch devices menu taps re-enter full screen unless the player turned it off.
    ensureFullscreen() {
      if (this.fullscreenOptOut || !SW.Input.usingTouch) return;
      this.requestFullscreen();
    }

    toggleFullscreen() {
      const on = !!(document.fullscreenElement || document.webkitFullscreenElement);
      this.fullscreenOptOut = on;
      if (on) {
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (exit) Promise.resolve(exit.call(document)).catch(() => {});
      } else this.requestFullscreen();
      setTimeout(() => this.menus.current === "options" && this.menus.refresh(), 300);
    }

    // ---------- flow ----------
    setPlaying(on) {
      SW.Input.gameActive = on;
      SW.Touch.show(on);
      document.getElementById("pause-btn").hidden = !on;
    }

    toMenu(screen = "main") {
      if (this.world) this.world.alive = false;
      this.world = null;
      this.state = "menu";
      this.setPlaying(false);
      this.storyControls.hidden = true;
      SW.FX.clear();
      this.menus.resetTo(screen);
      SW.Audio.music("menu");
    }

    newGame() {
      const d = SW.Save.data;
      d.campaign.started = true;
      SW.Save.write();
      this.playOpening(() => {
        this.state = "menu";
        this.menus.resetTo("briefing", { level: 0 });
        SW.Audio.music("menu");
      });
    }

    continueGame() {
      const d = SW.Save.data;
      let i = d.levels.findIndex((l) => !l.cleared);
      if (i === -1) i = 19;
      i = Math.min(i, d.campaign.unlocked - 1);
      this.menus.show("briefing", { level: i });
    }

    nextMission() {
      const r = this.lastResults;
      const i = Math.min(19, (r ? r.levelIndex : 0) + 1);
      this.menus.resetTo("briefing", { level: i });
    }

    playStory(panels, opts) {
      this.state = "story";
      this.setPlaying(false);
      this.menus.hide();
      SW.Audio.music(opts.music || "story");
      const canSkip = this.story.play(panels, Object.assign({}, opts, {
        done: () => {
          this.storyControls.hidden = true;
          opts.done();
        },
      }));
      this.storyControls.hidden = false;
      document.getElementById("story-skip").hidden = !canSkip;
    }

    playOpening(done) {
      SW.Save.data.campaign.introSeen = true;
      SW.Save.write();
      this.playStory(SW.STORY.OPENING, { key: "opening", theme: "manhattan", title: "SPIDEY : WEB WARRIORS", subtitle: "A Friendly Neighborhood Conspiracy", done });
    }

    playFinale(done) {
      this.playStory(SW.STORY.FINALE, { key: "finale", theme: "manhattan", music: "credits", title: "THE FINAL WEB", subtitle: "Epilogue", done });
    }

    launch(levelIndex) {
      const L = SW.LEVELS[levelIndex];
      if (SW.Input.usingTouch) this.requestFullscreen();
      if (this.world) this.world.alive = false;
      this.world = null;
      const st = SW.STORY.LEVELS[levelIndex];
      this.playStory(st.intro, {
        key: "L" + L.number + "i",
        theme: L.theme,
        title: `LEVEL ${L.number}: ${L.name.toUpperCase()}`,
        subtitle: L.location,
        buddy: L.buddy ? SW.BUDDIES[L.buddy].name : null,
        objective: L.objective,
        done: () => this.beginLevel(levelIndex),
      });
    }

    beginLevel(levelIndex) {
      this.menus.hide();
      SW.FX.clear();
      if (this.world) this.world.alive = false;
      this.world = new SW.World(this, levelIndex);
      this.state = "play";
      this.setPlaying(true);
      SW.Audio.music(SW.LEVELS[levelIndex].music);
      SW.Save.data.levels[levelIndex].plays++;
      SW.Save.write();
    }

    restartLevel() {
      const i = this.world ? this.world.levelIndex : 0;
      this.beginLevel(i);
    }

    pause(showInfo) {
      if (this.state !== "play") return;
      this.state = "paused";
      this.setPlaying(false);
      this.menus.resetTo("pause");
      if (showInfo) this.menus.show("info");
    }

    resume() {
      if (!this.world) return this.toMenu();
      this.menus.hide();
      this.state = "play";
      this.setPlaying(true);
      SW.Input.clear();
    }

    levelComplete(world) {
      const results = world.results();
      this.lastResults = results;
      const out = SW.Progression.completeLevel(results);
      const L = SW.LEVELS[results.levelIndex];
      const st = SW.Save.data.stats;
      if (L.buddy && !st.buddyClears.includes(L.buddy)) st.buddyClears.push(L.buddy);
      SW.Save.write();
      SW.Achievements.check();
      if (out.levelsGained) SW.Audio.sfx("levelup");
      world.alive = false;
      this.setPlaying(false);
      const showResults = () => {
        this.world = null;
        this.state = "results";
        SW.Audio.music("menu");
        this.menus.resetTo("results", { results, out, levelIndex: results.levelIndex });
      };
      const story = SW.STORY.LEVELS[results.levelIndex];
      this.playStory(story.outro, {
        key: "L" + L.number + "o",
        theme: L.theme,
        done: () => {
          if (results.levelIndex === 19) {
            this.playFinale(() => {
              SW.Save.data.campaign.endingSeen = true;
              const entry = SW.Leaderboard.campaignEntry(0);
              SW.Save.data.pendingScore = Object.assign({ levelIndex: 19 }, entry);
              SW.Save.write();
              this.world = null;
              this.state = "results";
              SW.Audio.music("credits");
              this.menus.resetTo("finalscore", { entry, levelIndex: 19 });
            });
          } else showResults();
        },
      });
    }

    gameOver(world) {
      const runScore = world.score;
      const entry = SW.Leaderboard.campaignEntry(runScore);
      world.alive = false;
      this.world = world; // keep drawing the frozen level behind the menu
      this.state = "over";
      this.setPlaying(false);
      SW.Audio.music("defeat");
      if (entry.score > 0) {
        SW.Save.data.pendingScore = Object.assign({ levelIndex: world.levelIndex }, entry);
        SW.Save.write();
      }
      this.menus.resetTo("gameover", { levelIndex: world.levelIndex, runScore, entry, pending: true });
    }

    playCredits() {
      if (this.world) this.world.alive = false;
      this.world = null;
      this.state = "credits";
      this.creditsT = 0;
      this.setPlaying(false);
      SW.Audio.music("credits");
      this.menus.resetTo("credits");
    }

    // ---------- loop ----------
    update(dt) {
      this.t += dt;
      SW.Input.poll();
      switch (this.state) {
        case "play": {
          if (SW.Input.pressed("pause")) return this.pause();
          if (SW.Input.pressed("info")) return this.pause(true);
          if (this.world) this.world.update(dt);
          break;
        }
        case "story":
          this.story.update(dt);
          break;
        case "credits":
          this.creditsT += dt;
          if (this.creditsT > 48) this.toMenu();
          break;
        default:
          SW.FX.update(dt);
          if (this.state === "menu" || this.state === "splash") this.menuScene.update(dt);
      }
    }

    render(ctx) {
      const W = SW.VIEW.w;
      const H = SW.VIEW.h;
      if (this.state === "story") {
        this.story.draw(ctx);
      } else if (this.world && (this.state === "play" || this.state === "paused" || this.state === "over")) {
        this.world.draw(ctx);
        if (this.state === "play") this.hud.draw(ctx, this.world);
        if (this.state !== "play") {
          ctx.fillStyle = "rgba(8,4,16,0.45)";
          ctx.fillRect(0, 0, W, H);
        }
      } else {
        this.drawMenuBg(ctx, W, H);
      }
      this.menus.tick(this.t);
    }

    // Animated main-menu art: the skyline at dusk with Spidey swinging through it.
    drawMenuBg(ctx, W, H) {
      const t = this.t;
      this.menuBg.drawSky(ctx, { x: t * 30, y: 40 }, t);
      ctx.fillStyle = "rgba(12,6,30,0.35)";
      ctx.fillRect(0, 0, W, H);
      // corner webs
      SW.Draw.web(ctx, W, 0, 260, "rgba(255,255,255,0.22)", 12, 6, 1.2);
      SW.Draw.web(ctx, 0, H, 200, "rgba(255,255,255,0.14)", 10, 5, 1);
      // the street, Spidey swinging overhead and today's buddy
      this.menuScene.refreshLook();
      this.menuScene.draw(ctx, W, H);
    }
  }

  function boot() {
    try {
      new App();
    } catch (error) {
      console.error(error);
      const el = document.getElementById("boot-error");
      if (el) {
        el.hidden = false;
        el.textContent = "Spidey : Web Warriors couldn't start: " + error.message;
      }
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})(window.SW);
