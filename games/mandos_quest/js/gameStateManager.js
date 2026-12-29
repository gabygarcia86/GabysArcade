/*
 * The game's flow: splash, menu, cinematic, playing, paused and results, and the moves between them.
 * Story Mode runs intro, level, outro, completion, rewards, then the next intro.
 * A level is played by World on the ground, or by SpaceLevelManager in space.
 */
(function (MQ) {
  const D = MQ.DATA;
  const STATE = { SPLASH: "splash", MENU: "menu", CINEMATIC: "cinematic", PLAYING: "playing", PAUSED: "paused", RESULT: "result" };
  const FADE_SPEED = 2.6;

  class GameStateManager {
    constructor({ saveManager, progression, customization, audio, input, uiRoot, rotatePrompt, onChange, onScreen }) {
      this.saveManager = saveManager;
      this.progression = progression;
      this.customization = customization;
      this.audio = audio;
      this.input = input;
      this.onChange = onChange;
      // Another menu page is showing.
      this.onScreen = () => {
        this.menuMusic();
        onScreen();
      };

      this.state = STATE.SPLASH;
      this.world = null;
      this.time = 0;
      this.fade = 1;
      this.screen = new MQ.ScreenMode(rotatePrompt, {
        onChange: () => this.screenChanged(),
        onLeave: () => this.pause(),
        onPrompt: () => this.pause(),
      });

      this.hud = new MQ.Hud(input);
      this.spaceUI = new MQ.SpaceUIManager(this.hud);
      this.stage = new MQ.Stage(() => this.customization.look);
      this.cinematic = new MQ.CinematicPlayer(this.stage, audio, input);
      this.antics = new MQ.MenuAntics(() => this.customization.look, audio, () => this.save.settings);
      this.menuScene = new MQ.MenuScene(this.stage, this.antics);
      this.ui = new MQ.UIManager(uiRoot, this);
      input.onPause = () => this.escape();
    }

    get save() {
      return this.saveManager.data;
    }

    get inLevel() {
      return this.state === STATE.PAUSED;
    }

    // The pause screen itself is showing, with nothing over it. Only then can the game resume.
    get canResume() {
      return this.state === STATE.PAUSED && this.ui.current?.name === "pause" &&
        !this.touchLayout.editing && !this.screen.prompting;
    }

    setState(state) {
      this.state = state;
      this.input.setEnabled(state === STATE.PLAYING);
      this.audio.duck(state === STATE.PAUSED);
      this.onChange();
    }

    disposeWorld() {
      this.world?.dispose();
      this.world = null;
    }

    /* ---------- Moving between states ---------- */

    // The splash was tapped. The music starts in the tap itself, as phones need, and the menu
    // follows once the screen has turned.
    async begin() {
      this.audio.music("menu");
      await this.screen.begin();
      this.showMenu();
    }

    showMenu() {
      this.disposeWorld();
      this.setState(STATE.MENU);
      this.ui.show("main");
      this.fade = 1;
    }

    // The credits have their own song, also when they're opened from the main menu.
    menuMusic() {
      if (this.state !== STATE.MENU || !this.ui?.visible) return;
      this.audio.music(this.ui.current.name === "credits" ? "credits" : "menu");
    }

    playCinematic(shots, done, heading) {
      this.disposeWorld();
      this.ui.hide();
      this.setState(STATE.CINEMATIC);
      this.cinematic.play(shots, done, heading);
      this.audio.music("cinematic");
      this.fade = 1;
    }

    startLevel(id, withIntro = true) {
      if (!this.progression.isUnlocked(id)) return;
      this.screen.forLevel();
      const level = MQ.LEVELS[id - 1];
      if (withIntro) this.playCinematic(level.intro, () => this.beginLevel(level), `Level ${id}: ${level.title}`);
      else this.beginLevel(level);
    }

    beginLevel(level) {
      this.disposeWorld();
      this.ui.hide();
      this.progression.refresh();
      const Mode = level.mode === "space" ? MQ.SpaceLevelManager : MQ.World;
      this.world = new Mode(level, {
        saveManager: this.saveManager,
        progression: this.progression,
        customization: this.customization,
        audio: this.audio,
        hud: this.hud,
        spaceUI: this.spaceUI,
        onFinish: (world) => this.levelFinished(world),
        onGameOver: (world) => this.gameOver(world),
        onWeapon: () => this.saveManager.write(),
      });
      this.setState(STATE.PLAYING);
      this.fade = 1;
      if (this.screen.prompting) this.pause();
    }

    pause() {
      if (this.state !== STATE.PLAYING || !this.world || this.world.state === "over") return;
      this.setState(STATE.PAUSED);
      this.ui.show("pause");
    }

    resume() {
      if (!this.canResume) return;
      this.ui.hide();
      this.setState(STATE.PLAYING);
    }

    levelFinished(world) {
      const result = this.progression.completeLevel(world.def, world.run);
      const screen = world.mode === "space" ? "spaceComplete" : "complete";
      this.playCinematic(
        world.def.outro,
        () => {
          this.setState(STATE.RESULT);
          this.ui.show(screen, { result });
          // After the last level, the song from the ending plays on until the credits.
          if (!result.finale) this.audio.music("menu");
          if (result.rewards.length) this.audio.sfx("unlock");
        },
        "",
      );
    }

    gameOver(world) {
      const runScore = world.scoreSoFar;
      this.setState(STATE.RESULT);
      this.ui.show("gameOver", {
        level: world.def,
        entry: this.progression.leaderboardEntry(world.def.id, runScore, false),
      });
    }

    escape() {
      switch (this.state) {
        case STATE.PLAYING:
          this.pause();
          break;
        case STATE.PAUSED:
          if (!this.ui.back()) this.resume();
          break;
        case STATE.CINEMATIC:
          this.cinematic.skip();
          break;
        default:
          this.ui.escape();
      }
    }

    /* ---------- Menu actions ---------- */

    action(name, id, data) {
      switch (name) {
        case "story":
          if (this.progression.started) this.ui.open("story");
          else this.startLevel(1);
          break;
        case "storyContinue":
          this.startLevel(this.progression.nextLevel());
          break;
        case "storyStart":
          this.startLevel(1);
          break;
        case "play":
          this.startLevel(Number(id));
          break;
        case "resume":
          this.resume();
          break;
        case "restart":
          this.ui.open("confirm", {
            title: this.world.mode === "space" ? "Restart mission?" : "Restart level?",
            message: this.attemptWarning(),
            label: "Restart",
            run: () => {
              this.screen.forLevel();
              this.beginLevel(this.world.def);
            },
          });
          break;
        case "quit":
          this.ui.open("confirm", {
            title: this.world.mode === "space" ? "Leave this mission?" : "Leave this level?",
            message: this.attemptWarning(),
            label: "Main Menu",
            run: () => this.showMenu(),
          });
          break;
        case "retry":
          this.screen.forLevel();
          this.beginLevel(data.level);
          break;
        case "toMenu":
          this.showMenu();
          break;
        case "afterComplete":
          this.ui.show("levelUp", { result: data.result });
          break;
        case "resultCustomize":
          this.ui.open("customize");
          break;
        case "afterRewards":
          if (!data.result.finale) {
            // The next uncleared stage, or the following one on a replay.
            this.startLevel(data.result.first ? this.progression.nextLevel() : data.result.level.id + 1);
          } else {
            this.ui.show("credits", { ending: true });
            this.audio.music("credits");
          }
          break;
        case "afterCredits":
          this.ui.show("finalScore");
          break;
        case "reset":
          this.ui.open("confirm", {
            title: "Reset all progress?",
            message: "Levels, XP, scores, times and pucks go back to 0, and every unlock and custom look is erased from this browser. Your settings are kept. This can't be undone.",
            label: "Erase progress",
            run: () => this.resetProgress(),
          });
          break;
        case "fullscreen":
          this.screen.toggle();
          break;
        case "touchLayout": {
          data.touchRestored = false;
          const kind = this.world?.mode === "space" ? "space" : "ground";
          this.touchLayout.open(kind, () => {
            this.ui.render();
            this.ui.focusOn({ actionUi: "touchLayout" });
          });
          break;
        }
        case "touchDefaults":
          this.touchLayout.restoreDefaults();
          data.touchRestored = true;
          this.ui.render();
          break;
      }
    }

    attemptWarning() {
      const lost = "You'll lose your progress in this attempt.";
      return this.world.mode === "space" ? `${lost} Ship upgrades from capsules are lost too.` : `${lost} Collected Bounty Pucks are kept.`;
    }

    resetProgress() {
      this.saveManager.reset();
      this.progression.refresh();
      this.customization.load();
      this.saveManager.write();
      this.showMenu();
    }

    // Options shows whether the sound is muted and the game is full screen.
    toggleMute() {
      this.changeSetting("muted", !this.save.settings.muted);
      this.refreshOptions();
    }

    screenChanged() {
      this.refreshOptions();
      this.onChange();
    }

    refreshOptions() {
      if (this.ui.current?.name === "options" && !this.touchLayout.editing) this.ui.render();
    }

    equip(id) {
      if (!this.progression.hasWeapon(id)) return;
      if (this.world && this.inLevel && this.world.mode !== "space") this.world.player.weapons.select(id);
      this.save.weapon = id;
      this.saveManager.write();
    }

    setSaberColor(id) {
      if (!this.save.darksaber) return;
      this.save.saberColor = D.saber(id).id;
      this.saveManager.write();
      this.audio.sfx("saberOn");
    }

    changeSetting(key, value) {
      this.save.settings[key] = value;
      this.saveManager.write();
      this.audio.applyVolume();
      if (this.world && key !== "difficulty") {
        this.world.camera.shakeEnabled = this.save.settings.shake;
        this.world.particles.setQuality(this.save.settings.effects);
      }
      this.onChange();
    }

    // A newer finished run may have replaced the score while it was being sent.
    clearPendingScore(sent) {
      if (this.save.pendingScore !== sent) return;
      this.save.pendingScore = null;
      this.saveManager.write();
    }

    /* ---------- Loop ---------- */

    step(dt) {
      if (this.state === STATE.PLAYING) this.world.update(this.input, dt);
    }

    frame(dt) {
      this.time += dt;
      this.fade = Math.max(0, this.fade - dt * FADE_SPEED);
      if (this.state === STATE.CINEMATIC && !this.screen.prompting) this.cinematic.update(dt);
    }

    draw(ctx) {
      if (this.world) {
        this.world.draw(ctx);
        if (this.state === STATE.PLAYING) {
          if (this.world.mode === "space") this.world.drawHud(ctx);
          else this.hud.draw(ctx, this.world);
        } else {
          ctx.fillStyle = "rgba(3,5,12,0.5)";
          ctx.fillRect(0, 0, MQ.VW, MQ.VH);
        }
      } else if (this.state === STATE.CINEMATIC) {
        this.cinematic.draw(ctx);
      } else if (this.state === STATE.SPLASH) {
        this.menuScene.drawSplash(ctx, this.time);
      } else {
        this.menuScene.draw(ctx, this.time, this.ui.current?.name === "main", this.hud.scale);
      }
      if (this.fade > 0) {
        ctx.fillStyle = `rgba(0,0,0,${this.fade})`;
        ctx.fillRect(0, 0, MQ.VW, MQ.VH);
      }
      if (this.ui.visible) this.ui.draw(this.time);
    }
  }

  GameStateManager.STATE = STATE;
  MQ.GameStateManager = GameStateManager;
})(window.MQ);
