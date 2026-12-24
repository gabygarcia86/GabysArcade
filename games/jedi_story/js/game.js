/*
 * GameEngine owns the loop, the canvas and everything shared. GameStateManager
 * switches between the menu, cinematics and play. Campaign flow and the events
 * that levels and combat report back (kills, pickups, triggers) are handled here.
 */
(function (J) {
  const { clamp, rand, pick } = J.U;
  const W = J.VIEW_W;
  const H = J.VIEW_H;
  // How far past each boss arena wall the camera may look on touch screens, in game pixels.
  const BOSS_CAMERA_MARGIN = 260;

  const DIFFICULTY = {
    padawan: { damage: 0.6, enemyHp: 0.85, bossHp: 0.8 },
    knight: { damage: 1, enemyHp: 1, bossHp: 1 },
    master: { damage: 1.4, enemyHp: 1.2, bossHp: 1.25 },
  };

  class GameStateManager {
    constructor(game) {
      this.game = game;
      this.name = null;
      this.cinematic = null;
    }

    menu() {
      this.name = "menu";
      this.cinematic = null;
    }

    play() {
      this.name = "play";
      this.cinematic = null;
    }

    cinema(cinematic) {
      this.name = "cinematic";
      this.cinematic = cinematic;
    }

    gameOver() { this.name = "over"; }
  }

  class GameEngine {
    constructor() {
      this.canvas = document.getElementById("game");
      this.ctx = this.canvas.getContext("2d", { alpha: false });
      this.stage = document.getElementById("stage");
      this.touchRoot = document.getElementById("touch");
      this.save = new J.SaveManager();
      this.audio = new J.AudioManager(this.save.options);
      this.input = new J.Input();
      this.camera = new J.Camera();
      this.camera.shakeEnabled = this.save.options.shake;
      this.particles = new J.ParticleSystem();
      this.projectiles = new J.ProjectilePool(this);
      this.hud = new J.HUD(this);
      this.ui = new J.UI(this);
      this.states = new GameStateManager(this);
      this.levels = new J.LevelManager(this);
      this.menuStars = new J.Starfield();
      this.jedi = J.JediCustomization.normalize(this.save.data.jedi);

      this.level = null;
      this.player = null;
      this.enemies = [];
      this.boss = null;
      this.bg = null;
      this.scene = null;
      this.paused = false;
      this.stats = this.freshStats();
      this.storyMode = false;
      this.runBase = 0; // Story Mode: the playthrough score from every other level.
      this.levelIndex = 0;
      this.t = 0;
      this.lastTime = 0;
      this.stopT = 0;
      this.timeScale = 1;
      this.slowT = 0;
      this.flashT = 0;
      this.flashLength = 1;
      this.flashColor = "#fff";
      this.letterbox = 0;
      this.letterboxTarget = 0;
      this.bossCard = null;
      this.waves = null;
      this.tapped = false;
      this.scale = 1;
      this.scoreRight = W - 66;
      this.restoreFullscreen = false; // Put full screen back on the next tap (see visibilitychange).
      this.fullscreenLostAt = -Infinity;

      this.input.bindTouch(() => this.pause());
      this.touchLayout = new J.TouchLayout(this.save);
      document.getElementById("touch-fullscreen").addEventListener("click", () => this.toggleFullscreen());
      const onFullscreenChange = () => {
        // Note when full screen ends without the player asking, as phones do when they switch
        // apps or sleep (sometimes just before the page is hidden).
        if (!this.isFullscreen && !this.fullscreenOptOut) this.fullscreenLostAt = performance.now();
        if (this.isFullscreen) this.restoreFullscreen = false;
        this.updateFullscreenButton();
        this.resize();
      };
      document.addEventListener("fullscreenchange", onFullscreenChange);
      document.addEventListener("webkitfullscreenchange", onFullscreenChange);
      this.updateFullscreenButton();
      // Turning a phone upright mid-level pauses the game behind the rotate prompt.
      const portrait = window.matchMedia("(orientation: portrait) and (pointer: coarse)");
      const onOrientation = () => {
        if (portrait.matches) this.pause();
      };
      if (portrait.addEventListener) portrait.addEventListener("change", onOrientation);
      else if (portrait.addListener) portrait.addListener(onOrientation);
      this.canvas.addEventListener("pointerdown", () => { this.tapped = true; });
      window.addEventListener("resize", () => this.resize());
      window.addEventListener("orientationchange", () => this.resize());
      // Notch insets can change without a resize event, as when going full screen. #safe-corner
      // catches a half turn, which moves the notch but leaves #app the same size.
      const safeArea = new ResizeObserver(() => this.resize());
      safeArea.observe(document.getElementById("app"));
      safeArea.observe(document.getElementById("safe-corner"));
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          // Phones drop full screen when the player switches apps or the screen sleeps. If the
          // game was in full screen, the first tap back puts it there again.
          const justLost = performance.now() - this.fullscreenLostAt < 1500;
          if ((this.isFullscreen || justLost) && !this.fullscreenOptOut) this.restoreFullscreen = true;
          this.pause();
          this.audio.suspend();
        } else {
          this.audio.resume();
        }
      });
      // Browsers only allow full screen on a tap or key press, so the restore waits for one.
      // touchend and pointerup count as one once the finger lifts; click and keydown cover the rest.
      // The flag clears once full screen is back, so a refused try leaves the next event to retry.
      const restore = () => {
        if (!this.restoreFullscreen || document.hidden || this.fullscreenOptOut) return;
        if (this.isFullscreen) this.restoreFullscreen = false;
        else this.enterFullscreen(true);
      };
      for (const type of ["touchend", "pointerup", "click", "keydown"]) window.addEventListener(type, restore, true);
      // Browsers hold audio back until the first press or tap.
      const unlock = () => this.audio.unlock();
      // iPhones and iPads only count the end of a touch or a click, not pointerdown. These stay
      // on for good, because Safari can stop the sound again at any time.
      for (const type of ["pointerdown", "touchend", "click", "keydown"]) {
        window.addEventListener(type, unlock, { capture: true, passive: true });
      }
      this.touchQuery = window.matchMedia("(pointer: coarse)");
    }

    get difficulty() { return DIFFICULTY[this.save.options.difficulty] || DIFFICULTY.knight; }
    get damageScale() { return this.difficulty.damage; }

    get touchActive() {
      const { touch } = this.save.options;
      if (touch === "on") return true;
      if (touch === "off") return false;
      return this.touchQuery.matches;
    }

    freshStats() {
      return { score: 0, enemies: 0, crystals: 0, holocrons: 0, time: 0, deaths: 0, damageTaken: 0, perfects: 0, totalCrystals: 0, totalHolocrons: 0 };
    }

    start() {
      this.applyQuality();
      this.resize();
      this.states.menu();
      this.ui.showSplash();
      this.audio.playMusic("menu");
      requestAnimationFrame((time) => this.loop(time));
    }

    // ---------- Screen ----------

    resize() {
      const app = document.getElementById("app");
      // The padding keeps the game clear of notches, so it isn't space the game can use.
      const pad = getComputedStyle(app);
      const availW = app.clientWidth - parseFloat(pad.paddingLeft) - parseFloat(pad.paddingRight);
      const availH = app.clientHeight - parseFloat(pad.paddingTop) - parseFloat(pad.paddingBottom);
      const scale = Math.min(availW / W, availH / H);
      const cssW = Math.floor(W * scale);
      const cssH = Math.floor(H * scale);
      this.stage.style.width = `${cssW}px`;
      this.stage.style.height = `${cssH}px`;
      const quality = this.save.options.quality;
      const dpr = quality === "low" ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(cssW * dpr);
      this.canvas.height = Math.round(cssH * dpr);
      this.scale = this.canvas.width / W;
      document.getElementById("ui").style.setProperty("--u", `${cssW / W}px`);
      this.placeScore();
    }

    // The pause button is a fixed size, so on small screens it reaches further into the game.
    // While it's hidden the score stays where it was.
    placeScore() {
      if (this.touchRoot.hidden) return;
      const button = document.getElementById("touch-top").getBoundingClientRect();
      const stage = this.stage.getBoundingClientRect();
      const unit = stage.width / W;
      const overHud = button.top < stage.top + 60 * unit && button.bottom > stage.top; // The HUD's top 60 units.
      this.scoreRight = overHud ? Math.min(W - 66, (button.left - stage.left) / unit - 10) : W - 66;
    }

    get isFullscreen() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }

    get canFullscreen() {
      const root = document.documentElement;
      return !!(root.requestFullscreen || root.webkitRequestFullscreen); // iPhones only allow fullscreen video.
    }

    // Browsers only allow this just after a tap, click or key press, so call it as soon as one lands.
    // Once the player leaves full screen with the in-game button, only `force` brings it back.
    enterFullscreen(force = false) {
      // Starting a level only does this on phones and tablets. The start screen and the
      // in-game button pass `force` and work everywhere.
      if (!this.touchQuery.matches && !force) return;
      if (this.fullscreenOptOut && !force) return;
      if (this.isFullscreen || !this.canFullscreen) return;
      this.fullscreenOptOut = false;
      // The whole page, because the touch controls sit outside the stage.
      const root = document.documentElement;
      const request = root.requestFullscreen || root.webkitRequestFullscreen;
      // The prefixed version returns no promise. If refused, the game runs in the normal window.
      try {
        Promise.resolve(request.call(root, { navigationUI: "hide" }))
          .then(() => {
            if (screen.orientation && screen.orientation.lock) return screen.orientation.lock("landscape");
          })
          .catch(() => {});
      } catch (error) {
        /* refused */
      }
    }

    toggleFullscreen() {
      if (this.isFullscreen) {
        this.fullscreenOptOut = true;
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (exit) Promise.resolve(exit.call(document)).catch(() => {});
      } else {
        this.enterFullscreen(true);
      }
    }

    // The in-game button shows "expand" in a window and "shrink" in full screen.
    updateFullscreenButton() {
      const button = document.getElementById("touch-fullscreen");
      button.hidden = !this.canFullscreen;
      const on = this.isFullscreen;
      button.classList.toggle("on", on);
      button.setAttribute("aria-label", on ? "Exit full screen" : "Full screen");
    }

    applyQuality() {
      this.particles.limit = this.save.options.quality === "low" ? 320 : 900;
      this.resize();
    }

    updateTouch() {
      const editing = this.touchLayout && this.touchLayout.editing;
      this.touchRoot.hidden = !(editing || (this.touchActive && this.states.name === "play" && !this.paused));
      this.placeScore();
      // Touch controls switched on or off in the middle of a boss fight.
      if (this.boss && this.bossTrigger) this.aimBossCamera();
    }

    // ---------- Jedi ----------

    setJedi(jedi) {
      this.jedi = J.JediCustomization.normalize(jedi);
      this.save.setJedi(this.jedi);
    }

    resetJedi() { this.jedi = J.JediCustomization.normalize(null); }

    // The first time through, players build their Jedi before anything else.
    requireJedi(then) {
      if (this.save.data.jedi) then();
      else this.ui.showCustomize(() => (this.save.data.jedi ? then() : this.ui.showMain()));
    }

    // ---------- Campaign flow ----------

    beginCampaign() {
      this.enterFullscreen();
      this.ui.close();
      this.storyMode = true;
      this.save.data.seenOpening = true;
      this.save.save();
      this.states.cinema(new J.Cinematics.Crawl(this, () => this.playLevel(0, true)));
    }

    grantAbilities(index) {
      let card = null;
      J.ABILITY_UNLOCKS.forEach((entry, i) => {
        if (i > index) return;
        const isNew = entry.ids.some((id) => !this.save.hasAbility(id));
        if (this.save.unlockAbilities(entry.ids) && isNew && i === index && i > 0) card = entry;
      });
      return card;
    }

    playLevel(index, story) {
      this.enterFullscreen();
      this.ui.close();
      this.storyMode = story;
      this.levelIndex = index;
      this.clearWorld();
      this.touchRoot.hidden = true;
      const card = this.grantAbilities(index);
      this.states.cinema(new J.Cinematics.LevelIntro(this, index, () => this.loadLevel(index, card)));
    }

    clearWorld() {
      this.audio.stopAllLoops();
      this.audio.stopHum();
      this.audio.stopAmbient();
      this.scene = null;
      this.paused = false;
      this.waves = null;
      this.vision = null;
      this.boss = null;
      this.bossCard = null;
      this.letterboxTarget = 0;
      this.letterbox = 0;
      this.timeScale = 1;
      this.slowT = 0;
      this.flashT = 0;
      this.finishing = false;
      this.exitT = 0;
      this.bossEnd = null;
    }

    // `ability` is the unlock this level brings, shown once the level is on screen.
    loadLevel(index, ability = null) {
      this.clearWorld();
      this.level = this.levels.build(index);
      const { level } = this;
      this.player = new J.Player(this, this.jedi);
      this.player.placeAt(level.spawn.x, level.spawn.y);
      this.enemies = level.spawns.map((s) => new J.Enemy(this, s.type, s.x, s.y, s.opts));
      this.projectiles.clear();
      this.particles.clear();
      this.bg = new J.Background(level.def.theme);
      this.stats = this.freshStats();
      this.runBase = this.storyMode ? this.save.runTotal(index) : 0;
      this.stats.totalCrystals = level.totalCrystals;
      this.stats.totalHolocrons = level.totalHolocrons;
      const { camera } = this;
      camera.lock = null;
      camera.bounds = { left: 0, right: level.width, top: level.top, bottom: level.bottom };
      camera.floorAt = (x) => level.floorAt(x);
      camera.snap(this.player);
      this.hud.reset();
      this.hud.shownHp = this.player.hp;
      this.audio.playMusic(level.def.music);
      this.audio.playAmbient(level.def.theme);
      this.audio.play("saberOn");
      this.audio.startHum();
      this.player.saber.power = 0;
      this.states.play();
      if (ability) {
        // Play waits behind the popup. The level's name card starts once it closes.
        this.scene = new J.Cinematics.AbilityPopup(this, ability, () => { this.hud.nameT = 4; });
      }
      this.updateTouch();
    }

    restartLevel() {
      this.enterFullscreen();
      this.ui.close();
      this.loadLevel(this.levelIndex);
    }

    toMenu() {
      this.clearWorld();
      this.level = null;
      this.player = null;
      this.enemies = [];
      this.projectiles.clear();
      this.states.menu();
      this.updateTouch();
      this.audio.playMusic("menu");
      this.ui.showMain();
    }

    pause() {
      if (this.states.name !== "play" || this.paused) return;
      this.paused = true;
      this.input.releaseAll();
      this.updateTouch();
      this.ui.showPause();
    }

    resume() {
      this.ui.close();
      this.paused = false;
      // The Esc press that closed the menu must not reopen it on the next frame.
      this.input.endFrame();
      this.updateTouch();
    }

    // ---------- Events from the world ----------

    hitStop(seconds) { this.stopT = Math.max(this.stopT, seconds); }

    slowMo(scale, seconds) {
      this.timeScale = scale;
      this.slowT = seconds;
    }

    flash(color, seconds) {
      this.flashColor = color;
      this.flashT = seconds;
      this.flashLength = seconds;
    }

    addScore(points) { this.stats.score += points; }

    // The score shown in game: in Story Mode it keeps adding up from level to level.
    get totalScore() { return this.runBase + this.stats.score; }

    // The leaderboard's campaign score: the playthrough total. `current` is the level being
    // played when the last life is lost, whose score counts in place of any earlier one.
    leaderboardRun(current = null) {
      const { save } = this;
      const levels = save.runLevels;
      const score = current && this.storyMode ? save.runTotal(this.levelIndex) + current.score : save.runTotal();
      return { score, levels, finished: levels === J.LEVELS.length, submitted: false };
    }

    collect(p) {
      switch (p.kind) {
        case "crystal":
          this.stats.crystals++;
          this.addScore(25);
          this.audio.play("crystal");
          this.particles.sparks(p.x, p.y, "#a6e6ff", 5, 110);
          break;
        case "holocron":
          this.stats.holocrons++;
          this.addScore(500);
          this.audio.play("holocron");
          this.hud.toast(`HOLOCRON FOUND ${this.stats.holocrons}/${this.level.totalHolocrons}`);
          this.particles.forceRing(p.x, p.y, "#ffd76a", 50);
          break;
        case "bacta":
          this.player.heal(35);
          this.audio.play("heal");
          this.particles.text(p.x, p.y - 8, "+HEALTH", "#6ef2a4", 13);
          break;
        default:
          this.player.energy = Math.min(this.player.maxEnergy, this.player.energy + 45);
          this.audio.play("heal");
          this.particles.text(p.x, p.y - 8, "+FORCE", "#c79aff", 13);
      }
    }

    spawnPickup(kind, x, y) {
      const size = 18;
      const floor = this.level.groundBelow(x, y + 30);
      const py = floor ? floor.y - 30 : y;
      this.level.pickups.push({ kind, x: x - size / 2, y: py, w: size, h: size, taken: false });
    }

    spawnEnemy(type, x, y, opts = {}) {
      const enemy = new J.Enemy(this, type, x, y, { left: x - 140, right: x + 140, ...opts });
      enemy.dormant = false;
      enemy.state = "engage";
      this.enemies.push(enemy);
      return enemy;
    }

    onEnemyKilled(enemy, fell) {
      this.stats.enemies++;
      const bonus = fell ? 1.5 : 1;
      const points = Math.round(enemy.config.score * bonus);
      this.addScore(points);
      this.particles.text(enemy.x, enemy.y - enemy.h - 6, fell ? `KNOCKED OUT +${points}` : `+${points}`, fell ? "#ffe680" : "#fff", 13);
      if (!enemy.noDrop && !fell) {
        const roll = Math.random();
        if (roll < 0.14) this.spawnPickup("bacta", enemy.x, enemy.y - 20);
        else if (roll < 0.3) this.spawnPickup("force", enemy.x, enemy.y - 20);
      }
    }

    onCheckpoint() {
      this.audio.play("checkpoint");
      this.hud.toast("CHECKPOINT");
      this.player.heal(30);
      this.addScore(100);
    }

    tipText(tip) {
      if (!this.touchActive) return tip.text;
      return tip.text
        .replace("Move with A / D or the Arrow keys.", "Move with the arrow buttons.")
        .replace("Press Space", "Tap JUMP")
        .replace("Press J", "Tap SABER")
        .replace("with K", "with PUSH")
        .replace("Hold L", "Hold DEFLECT");
    }

    fireTrigger(trigger) {
      if (trigger.type === "arena") this.startWaves(trigger);
      else if (trigger.type === "boss") this.startBoss(trigger);
      else if (trigger.type === "vision") this.startVision(trigger);
    }

    startWaves(trigger) {
      trigger.walls.forEach((wall) => { wall.active = true; });
      this.waves = { trigger, index: 0, delay: 0.3 };
      this.audio.play("door");
      this.hud.toast("ENEMIES INCOMING");
    }

    updateWaves(dt) {
      const w = this.waves;
      if (!w) return;
      if (this.enemies.some((e) => e.wave === w.trigger && !e.dead)) return;
      w.delay -= dt;
      if (w.delay > 0) return;
      const list = w.trigger.waves[w.index];
      if (!list) {
        w.trigger.walls.forEach((wall) => { wall.active = false; });
        this.waves = null;
        this.audio.play("door");
        this.hud.toast("AREA CLEAR");
        this.addScore(300);
        return;
      }
      list.forEach((type, i) => {
        const fromLeft = i % 2 === 1;
        const x = (fromLeft ? w.trigger.spawnLeft : w.trigger.spawnRight) + (fromLeft ? 1 : -1) * (i * 34);
        this.spawnEnemy(type, x, w.trigger.y, { wave: w.trigger, alwaysActive: true });
        this.particles.forceRing(x, w.trigger.y - 34, this.level.theme.accent, 40);
      });
      this.audio.play("switch");
      w.index++;
      w.delay = 1;
    }

    startVision(trigger) {
      const { player } = this;
      trigger.walls.forEach((wall) => { wall.active = true; });
      player.frozen = true;
      this.letterboxTarget = 1;
      this.flash("#000000", 0.8);
      this.audio.play("bossIntro");
      this.scene = new J.Cinematics.DialogueScene(this, J.VISION_LINES, () => {
        player.frozen = false;
        this.letterboxTarget = 0;
        const shadowJedi = { ...this.jedi, palette: 2, outfit: 4 };
        const enemy = this.spawnEnemy("shadow", trigger.x0, trigger.y, { jedi: shadowJedi, alwaysActive: true, noDrop: true });
        this.particles.forceRing(enemy.x, enemy.y - 34, "#ff3a4a", 80);
        this.audio.play("saberOn");
        this.vision = { trigger, enemy };
      });
    }

    updateVision() {
      const v = this.vision;
      if (!v || !v.enemy.dead) return;
      this.vision = null;
      v.trigger.walls.forEach((wall) => { wall.active = false; });
      this.player.heal(40);
      this.player.frozen = true;
      // Every holocron so far: all of them in earlier levels, and each one before the vision here.
      const foundHere = this.level.pickups.every((p) => p.kind !== "holocron" || p.taken || p.x > v.trigger.x);
      const lines = foundHere && this.holocronsFoundBefore(this.levelIndex)
        ? [...J.VISION_END, ...J.VISION_END_HOLOCRONS] : J.VISION_END;
      this.scene = new J.Cinematics.DialogueScene(this, lines, () => { this.player.frozen = false; });
    }

    // True when every level before `index` has been cleared with all its holocrons
    // (across any of its runs, since the save keeps the most found).
    holocronsFoundBefore(index) {
      const { completed } = this.save.data;
      for (let i = 0; i < index; i++) {
        const level = completed[i];
        if (!level || level.holocrons < level.totalHolocrons) return false;
      }
      return true;
    }

    startBoss(trigger) {
      const { arena } = trigger;
      const def = J.BOSS_DEFS[trigger.boss];
      const { player, camera } = this;
      trigger.wall.active = true;
      this.bossTrigger = trigger;
      this.aimBossCamera();
      this.boss = J.createBoss(this, trigger.boss, arena.right - 200, arena.floor, arena);
      this.boss.y = this.boss.def.id === "palpatine" ? this.boss.y : arena.floor;
      player.frozen = true;
      player.facing = 1;
      this.letterboxTarget = 1;
      // The boss theme starts with the dialogue and runs until the level complete screen.
      this.audio.playMusic(def.music);
      this.audio.play("bossIntro");
      this.audio.play(def.sting);
      this.bossCard = { name: def.name, title: def.title, t: 0 };

      const begin = () => {
        player.frozen = false;
        this.letterboxTarget = 0;
        this.bossCard = null;
        this.boss.begin();
        this.audio.play("saberOn");
      };
      // A retry goes straight back into the fight.
      const lines = trigger.seen ? [def.intro[def.intro.length - 1]] : def.intro;
      trigger.seen = true;
      this.scene = new J.Cinematics.DialogueScene(this, lines, begin, { top: true });
    }

    // With a keyboard the camera locks onto the arena, which is one screen wide. On touch screens
    // the buttons cover the bottom corners, so a Jedi near a wall would end up behind them.
    // There the camera follows the Jedi as in the rest of the level, and may look a little past
    // each wall to keep the Jedi clear of the buttons.
    aimBossCamera() {
      const { camera, level } = this;
      const { arena } = this.bossTrigger;
      if (this.touchActive) {
        camera.lock = null;
        camera.bounds.left = Math.max(0, arena.left - BOSS_CAMERA_MARGIN);
        camera.bounds.right = Math.min(level.width, arena.right + BOSS_CAMERA_MARGIN);
      } else {
        camera.lock = { x: arena.left, y: arena.floor + 176 - H };
        camera.bounds.left = arena.left;
        camera.bounds.right = arena.right;
      }
    }

    onBossDefeated(boss) {
      const { player } = this;
      this.projectiles.clearHostile();
      this.enemies.forEach((enemy) => {
        if (enemy.wave === "emperor" && !enemy.dead) enemy.kill(0);
      });
      this.addScore(5000);
      this.audio.play("bossDown");
      this.camera.shake(12, 0.8);
      this.slowMo(0.3, 1.1);
      this.flash("#ffffff", 0.5);
      this.particles.explosion(boss.x, boss.y - 40, 1.4);
      boss.downT = 0;
      player.frozen = true;
      player.choke = null;
      player.invuln = 99;
      this.bossEnd = { boss, t: 0, phase: 0 };
      this.letterboxTarget = 1;
    }

    updateBossEnd(dt) {
      const end = this.bossEnd;
      if (!end) return;
      const { boss } = end;
      const { player } = this;
      end.t += dt;
      boss.downT += dt;
      if (boss.id === "palpatine") {
        // The reflected storm burns him away.
        if (Math.random() < 0.7) this.particles.spawn(boss.x + rand(-18, 18), boss.y - rand(0, 70), rand(-50, 50), rand(-160, -40), 0.8, rand(2, 4), pick(["#9fd8ff", "#ffffff", "#c8a0ff"]), { glow: true });
        this.camera.shake(5, 0.1);
      }
      if (end.phase === 0 && end.t > 1.6) {
        end.phase = 1;
        player.scriptPose = "victory";
        player.scriptT = 0;
        player.facing = Math.sign(boss.x - player.x) || 1;
        this.audio.play("victory");
        this.scene = new J.Cinematics.DialogueScene(this, boss.def.outro, () => { end.phase = 2; end.t = 0; }, { top: true });
      }
      if (end.phase >= 1) player.scriptT = clamp((player.scriptT || 0) + dt, 0, 1);
      if (end.phase === 2) {
        if (boss.id === "palpatine" && !end.burned) {
          end.burned = true;
          this.flash("#ffffff", 1.6);
          this.audio.play("explosion");
          this.particles.explosion(boss.x, boss.y - 40, 2.4);
          boss.hiddenForever = true;
          boss.hidden = true;
        }
        if (end.t > (boss.id === "palpatine" ? 1.8 : 0.6)) {
          this.bossEnd = null;
          this.completeLevel();
        }
      }
    }

    onExitReached() {
      if (this.finishing) return;
      this.finishing = true;
      const { player } = this;
      player.frozen = true;
      this.audio.play("victory");
      this.addScore(300);
      this.exitT = 0.9;
    }

    completeLevel() {
      if (this.states.name !== "play") return;
      const { stats } = this;
      const index = this.levelIndex;
      stats.score += Math.max(0, 3000 - Math.floor(stats.time) * 8);
      stats.score += stats.holocrons * 500;
      if (stats.deaths === 0) stats.score += 1500;
      this.save.completeLevel(index, { ...stats }, J.LEVELS.length);
      // Story Mode adds every level to the playthrough. A level first cleared from Level Select
      // counts too, so a playthrough that switches between the two has no gaps.
      if (this.storyMode || !this.save.hasRun(index)) this.save.recordRun(index, stats.score);
      const total = this.storyMode ? this.save.runTotal() : null;
      this.audio.stopHum();
      this.audio.stopAmbient();
      this.audio.stopAllLoops();
      this.input.releaseAll();
      this.touchRoot.hidden = true;
      if (index === J.LEVELS.length - 1) {
        this.states.cinema(new J.Cinematics.Ending(this, () => {
          this.states.menu();
          this.level = null;
          this.player = null;
          this.ui.showComplete(stats, index, this.leaderboardRun(), total);
        }));
        return;
      }
      this.audio.playMusic("menu");
      this.states.gameOver();
      this.ui.showComplete(stats, index, null, total);
    }

    // Lost a life: back to the checkpoint, or to the corner of a boss arena.
    onPlayerDeathFinished() {
      const { player } = this;
      if (player.lives <= 1) {
        player.lives = 0;
        this.audio.stopHum();
        this.audio.stopAllLoops();
        this.audio.stopMusic();
        this.audio.play("defeat");
        this.input.releaseAll();
        this.touchRoot.hidden = true;
        this.states.gameOver();
        this.ui.showGameOver(this.leaderboardRun(this.stats));
        return;
      }
      player.lives--;
      this.projectiles.clearHostile();
      this.audio.stopLoop("bossBeam");
      if (this.boss) {
        const { arena } = this.boss;
        this.boss.regroup();
        player.respawn({ x: arena.left + 110, y: arena.floor });
        return;
      }
      this.returnToCheckpoint();
    }

    returnToCheckpoint() {
      const { player } = this;
      if (this.boss) this.resetBossFight();
      if (this.waves) this.resetWaves();
      if (this.vision) this.resetVision();
      player.respawn(this.level.checkpoint);
      this.camera.snap(player);
    }

    // Game Over's gentler choice: three fresh lives at the last checkpoint.
    continueFromCheckpoint() {
      const { player } = this;
      this.enterFullscreen();
      this.ui.close();
      this.states.play();
      player.lives = 3;
      this.stats.score = Math.floor(this.stats.score / 2);
      this.projectiles.clearHostile();
      this.returnToCheckpoint();
      this.audio.playMusic(this.level.def.music);
      this.audio.startHum();
      this.updateTouch();
    }

    resetBossFight() {
      const trigger = this.bossTrigger;
      trigger.wall.active = false;
      trigger.fired = false;
      this.enemies = this.enemies.filter((e) => e.wave !== "emperor");
      this.boss = null;
      this.camera.lock = null;
      this.camera.bounds.left = 0;
      this.camera.bounds.right = this.level.width;
      this.level.alarm = 0;
      this.audio.playMusic(this.level.def.music);
    }

    resetWaves() {
      const { trigger } = this.waves;
      trigger.walls.forEach((wall) => { wall.active = false; });
      trigger.fired = false;
      this.enemies = this.enemies.filter((e) => e.wave !== trigger);
      this.waves = null;
    }

    resetVision() {
      const { trigger, enemy } = this.vision;
      trigger.walls.forEach((wall) => { wall.active = false; });
      trigger.fired = false;
      this.enemies = this.enemies.filter((e) => e !== enemy);
      this.vision = null;
    }

    // ---------- Loop ----------

    loop(time) {
      requestAnimationFrame((next) => this.loop(next));
      let dt = (time - this.lastTime) / 1000;
      this.lastTime = time;
      if (!(dt > 0)) return;
      dt = Math.min(dt, 1 / 20);
      this.frame(dt);
    }

    frame(dt) {
      // Split long frames so a slow device still moves in small steps.
      const steps = Math.ceil(dt / (1 / 60) - 0.01);
      const step = dt / steps;
      for (let i = 0; i < steps; i++) {
        this.update(step);
        // A press or tap counts once, not once per step, or one tap could skip two screens.
        if (i === 0) {
          this.input.endFrame();
          this.tapped = false;
        }
      }
      this.render();
    }

    update(dt) {
      this.t += dt;
      const { name, cinematic } = this.states;
      if (name === "cinematic") {
        cinematic.update(dt);
        return;
      }
      if (name !== "play" || this.paused) return;
      if (this.input.pressed("pause") && !this.scene) {
        this.pause();
        return;
      }
      this.updatePlay(dt);
    }

    updatePlay(dt) {
      const { player, level, camera } = this;
      this.letterbox += (this.letterboxTarget - this.letterbox) * Math.min(1, dt * 6);
      this.flashT = Math.max(0, this.flashT - dt);
      this.hud.update(dt);
      this.bg.update(dt);
      if (this.exitT > 0) {
        this.exitT -= dt;
        if (this.exitT <= 0) {
          this.completeLevel();
          return;
        }
      }
      this.bg.alarm = level.alarm;
      if (player.saber.power < 1) player.saber.power = Math.min(1, player.saber.power + dt * 3.4);
      if (this.bossCard) this.bossCard.t += dt;

      if (this.scene) {
        this.scene.update(dt);
        this.particles.update(dt);
        camera.follow(player, dt);
        if (this.boss) this.boss.animT += dt;
        this.updateBossEnd(dt);
        return;
      }

      if (this.stopT > 0) {
        this.stopT -= dt;
        camera.follow(player, dt);
        return;
      }

      let sim = dt;
      if (this.slowT > 0) {
        this.slowT -= dt;
        sim = dt * this.timeScale;
      }

      this.stats.time += sim;
      level.update(sim, this);
      player.update(sim, this.input);
      for (const enemy of this.enemies) enemy.update(sim);
      if (this.enemies.length > 60) this.enemies = this.enemies.filter((e) => !e.gone);
      if (this.boss) this.boss.update(sim);
      this.projectiles.update(sim);
      this.particles.update(sim);
      this.updateWaves(sim);
      this.updateVision();
      this.updateBossEnd(sim);
      camera.follow(player, dt);
    }

    render() {
      const { ctx } = this;
      ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
      const { name, cinematic } = this.states;
      if (name === "cinematic") {
        cinematic.draw(ctx);
      } else if ((name === "play" || name === "over") && this.level) {
        this.renderWorld(ctx);
      } else {
        this.renderMenu(ctx);
      }
    }

    renderWorld(ctx) {
      const { camera, level, player, boss } = this;
      const { t } = this;
      const cx = camera.viewX;
      const cy = camera.viewY;
      this.bg.drawLayers(ctx, cx, cy, level.baseY - H * 0.68, t);

      ctx.save();
      ctx.translate(-cx, -cy);
      const view = { x: cx, y: cy };
      level.drawBack(ctx, view, t);
      for (const enemy of this.enemies) enemy.draw(ctx, t);
      if (boss && !boss.hiddenForever) boss.draw(ctx, t);
      player.draw(ctx, t);
      this.projectiles.draw(ctx, t);
      this.particles.draw(ctx);
      level.drawFront(ctx, view);
      ctx.restore();

      this.bg.drawWeather(ctx, t, this.save.options.quality);

      if (this.letterbox > 0.01) {
        const bar = this.letterbox * 58;
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, W, bar);
        ctx.fillRect(0, H - bar, W, bar);
      }
      if (this.bossCard) J.Cinematics.drawBossCard(ctx, this.bossCard.name, this.bossCard.title, this.bossCard.t);
      if (this.flashT > 0) {
        ctx.globalAlpha = clamp(this.flashT / this.flashLength, 0, 1);
        ctx.fillStyle = this.flashColor;
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;
      }
      if (this.scene) this.scene.draw(ctx);
      else this.hud.draw(ctx, t);
    }

    renderMenu(ctx) {
      const { t } = this;
      this.menuStars.draw(ctx, t);
      J.drawPlanet(ctx, 790, 430, 230, J.Cinematics.PLANETS.tatooine, t);
      this.drawLogo(ctx, t);
    }

    drawLogo(ctx, t) {
      if (this.ui.screen && !this.ui.screen.querySelector(".logo-spacer")) return;
      ctx.textAlign = "center";
      ctx.font = `800 84px ${J.FONT}`;
      ctx.lineJoin = "round";
      ctx.lineWidth = 7;
      ctx.strokeStyle = "#ffd76a";
      ctx.strokeText("JEDI STORY", W / 2, 116);
      ctx.fillStyle = "#05060f";
      ctx.fillText("JEDI STORY", W / 2, 116);
      if (!this.logoSaber) this.logoSaber = new J.Lightsaber("blue", "single");
      const s = this.logoSaber;
      s.length = 440;
      s.draw(ctx, 250, 142, Math.PI / 2, t);
    }
  }

  J.GameEngine = GameEngine;
  J.GameStateManager = GameStateManager;
})(window.JEDI);
