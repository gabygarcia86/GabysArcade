/*
 * Droid Factory: boot, screen routing, top bar and the render loop.
 */
import { Renderer } from "./core/renderer.js";
import { Settings } from "./core/settings.js";
import { bus } from "./core/events.js";
import { enterFullscreen, toggleFullscreen, isFullscreen } from "./core/fullscreen.js";
import { $, $$, el, fmt, isTouchDevice } from "./utilities/dom.js";
import { loadParts, prefetchArena } from "./droids/models.js";
import { FactoryScene } from "./scenes/factoryScene.js";
import { initPreviews } from "./scenes/previews.js";
import { Particles } from "./weapons/particles.js";
import { Profile } from "./economy/profileStore.js";
import { restoreSession, onAuthChange, currentUser } from "./supabase/client.js";
import { computeStats, powerRating } from "./rules/stats.js";
import { levelFor, xpForLevel, ITEMS, SPECIALS } from "./data/catalog.js";
import { audio } from "./audio/audio.js";
import { Battle } from "./combat/battle.js";
import { createWorkshop } from "./ui/workshop.js";
import { createArmory } from "./ui/armory.js";
import { createQuick } from "./ui/play.js";
import { createTournament } from "./ui/tournamentUI.js";
import { createCollection } from "./ui/collection.js";
import { createProfile } from "./ui/profile.js";
import { createSettings } from "./ui/settings.js";
import { createMultiplayer } from "./ui/multiplayerUI.js";
import { toast, setTopCredits, closeModal, isModalOpen } from "./ui/ui.js";

const MOODS = { menu: "menu", workshop: "workshop", armory: "workshop", quick: "menu", tournament: "menu", multiplayer: "menu", collection: "workshop", profile: "menu", settings: "menu" };

const app = {
  screen: "loading",
  battle: null,
  inBattle: false,
  screens: {},
  R: null,
  factory: null,

  go(name, opts = {}) {
    if (this.inBattle) return;
    const prev = this.screens[this.screen];
    if (prev && prev.leave && this.screen !== name) prev.leave();
    this.screen = name;
    $$(".screen").forEach((s) => s.classList.toggle("active", s.id === name));
    $("#topbar").hidden = false;
    $("#btn-back").hidden = name === "menu";
    if (name === "menu") this.factory.setMode("menu");
    const scr = this.screens[name];
    if (scr && scr.enter) scr.enter(opts);
    if (name === "menu") renderMenuCard();
    audio.setMood(MOODS[name] || "menu");
    if (location.hash !== "#" + name && name !== "menu") history.replaceState(null, "", "#" + name);
    if (name === "menu" && location.hash) history.replaceState(null, "", location.pathname + location.search);
  },

  async runBattle(cfg) {
    closeModal(undefined);
    const prev = this.screens[this.screen];
    if (prev && prev.leave && this.screen !== "multiplayer") prev.leave();
    this.inBattle = true;
    this.R.clearViews();
    $$(".screen").forEach((s) => s.classList.remove("active"));
    $("#topbar").hidden = true;
    const loading = $("#loading");
    loading.classList.add("active");
    $("#tap-start").hidden = true;
    $("#load-text").textContent = "Preparing the arena…";
    $("#load-bar").style.width = "60%";
    try {
      const b = new Battle(this.R, cfg);
      await b.load();
      this.battle = b;
      loading.classList.remove("active");
      $("#battle").classList.add("active");
      this.screen = "battle";
      b.start();
    } catch (e) {
      console.error(e);
      loading.classList.remove("active");
      this.inBattle = false;
      toast(`Couldn't start the battle: ${e.message}`, "bad", 4000);
      this.go("menu");
    }
  },

  endBattle() {
    if (this.battle) {
      this.battle.dispose();
      this.battle = null;
    }
    this.inBattle = false;
    $("#battle").classList.remove("active");
    this.R.setScene(this.factory.scene, this.factory.camera); // also restores the factory's exposure
    this.factory.setPlayerBuild(Profile.activeBuild());
  },

  applyQuality() {
    this.R.applyQuality();
    Particles.dpr = this.R.r.getPixelRatio();
    this.factory.applyQuality();
    if (this.battle) this.battle.stage.applyQuality();
  },

  updateTopbar,

  async useLocalProfile() {
    await Profile.useLocal();
    afterProfileSwitch();
  },

  async useCloudProfile(user) {
    try {
      await Profile.useCloud(user);
    } catch (e) {
      toast(`Online profile unavailable: ${e.message} Using this device's guest profile.`, "bad", 6000);
      await Profile.useLocal();
    }
    afterProfileSwitch();
  },
};

function afterProfileSwitch() {
  app.factory.setPlayerBuild(Profile.activeBuild());
  updateTopbar();
  const s = app.screens[app.screen];
  if (s && s.refresh) s.refresh();
  if (s && s.enter && ["profile", "multiplayer", "collection", "armory"].includes(app.screen)) s.enter();
}

function updateTopbar() {
  const p = Profile.get();
  if (!p) return;
  const lvl = levelFor(p.xp);
  const x0 = xpForLevel(lvl), x1 = xpForLevel(lvl + 1);
  const name = p.name || (p.mode === "cloud" ? (p.email ? p.email.split("@")[0] : "Online Guest") : "Guest Pilot");
  $("#tb-player").replaceChildren(
    el("span.lvl", { text: `LV ${lvl}` }),
    el("span.nm", { text: name + (p.mode === "cloud" ? " ☁" : "") }),
    el("span.xp", {}, el("i", { style: { width: `${Math.min(100, ((p.xp - x0) / (x1 - x0)) * 100)}%` } })),
  );
  setTopCredits(p.credits);
  $("#btn-mute").textContent = Settings.get().muted ? "🔇" : "🔊";
}

function renderMenuCard() {
  const rec = Profile.activeBuild();
  const p = Profile.get();
  const st = computeStats(rec, p.upgrades);
  app.factory.playerStats = st;
  $("#menu-droid-card").replaceChildren(
    el("h3", { text: "ACTIVE DROID" }),
    el("div.dn", { text: rec.name }),
    el("div.mini-stats", {},
      el("span", {}, "POWER ", el("b", { text: String(powerRating(st)) })),
      el("span", {}, "HEALTH ", el("b", { text: String(Math.round(st.health)) })),
      el("span", {}, "SPEED ", el("b", { text: st.speed.toFixed(1) })),
      el("span", {}, "ARMOR ", el("b", { text: String(Math.round(st.armor)) })),
      el("span", { style: { gridColumn: "1 / -1" } }, "WEAPONS ", el("b", { text: rec.weapons.filter(Boolean).map((w) => ITEMS[w].name).join(" + ") })),
      el("span", { style: { gridColumn: "1 / -1" } }, "SPECIAL ", el("b", { text: (SPECIALS[st.specialId] || {}).name || "-" }))),
  );
}

// ---------------------------------------------------------------------------- boot
async function boot() {
  const bar = $("#load-bar");
  const text = $("#load-text");
  const setProgress = (k, msg) => {
    bar.style.width = `${Math.round(k * 100)}%`;
    if (msg) text.textContent = msg;
  };
  setProgress(0.04, "Starting the renderer…");
  let R;
  try {
    R = new Renderer($("#scene"));
  } catch (e) {
    window.showBootError("Your browser couldn't start WebGL graphics, which Droid Factory needs. Try another browser or turn on hardware acceleration.");
    return;
  }
  app.R = R;
  Particles.dpr = R.r.getPixelRatio();
  initPreviews(R);
  if (isTouchDevice()) document.body.classList.add("touch-ui");

  setProgress(0.08, "Loading droid parts…");
  const profileReady = (async () => {
    await Profile.useLocal();
    try {
      const s = await restoreSession();
      if (s && s.user) {
        await Profile.useCloud(s.user);
        if (/type=recovery/.test(location.hash)) app.recoveryMode = true;
      }
    } catch (e) {
      /* stay on the guest profile */
    }
  })();
  try {
    await loadParts((k) => setProgress(0.08 + k * 0.6, `Loading droid parts… ${Math.round(k * 100)}%`));
    setProgress(0.7, "Powering up the factory floor…");
    const factory = new FactoryScene(R);
    await factory.load();
    app.factory = factory;
    await profileReady;
    factory.setPlayerBuild(Profile.activeBuild());
    R.setScene(factory.scene, factory.camera);
    factory.setMode("menu");
  } catch (e) {
    console.error(e);
    window.showBootError(`Droid Factory couldn't load its 3D models (${e.message}). Check your connection and reload.`);
    return;
  }
  setProgress(0.95, "Calibrating servos…");

  app.screens = {
    workshop: createWorkshop(app),
    armory: createArmory(app),
    quick: createQuick(app),
    tournament: createTournament(app),
    collection: createCollection(app),
    profile: createProfile(app),
    settings: createSettings(app),
    multiplayer: createMultiplayer(app),
  };
  wireChrome();
  bus.on("profile", () => {
    updateTopbar();
    if (app.screen === "menu") renderMenuCard();
  });
  onAuthChange((event, session) => {
    if (event === "SIGNED_OUT" && Profile.get().mode === "cloud") app.useLocalProfile();
    if (event === "PASSWORD_RECOVERY") { app.recoveryMode = true; if (session) app.useCloudProfile(session.user).then(() => app.go("profile")); }
  });

  // render loop
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    try {
      if (app.battle && app.inBattle) app.battle.update(dt);
      else {
        app.factory.update(dt);
        R.render(dt);
      }
    } catch (e) {
      console.error(e);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  window.__dfBooted = true;
  ["factory", "scrapyard", "desert"].forEach((a, i) => setTimeout(() => prefetchArena(a), 1500 + i * 1200));

  setProgress(1, "Ready.");
  const tap = $("#tap-start");
  tap.hidden = false;
  tap.focus();
  const enter = () => {
    audio.unlock();
    if (Settings.get().autoFullscreen) enterFullscreen();
    audio.play("go");
    $("#loading").classList.remove("active");
    updateTopbar();
    const wanted = location.hash.slice(1);
    app.go(app.screens[wanted] ? wanted : "menu");
    if (app.recoveryMode) app.go("profile");
    window.removeEventListener("keydown", keyEnter);
  };
  const keyEnter = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); enter(); } };
  tap.addEventListener("click", enter, { once: true });
  window.addEventListener("keydown", keyEnter);
}

function wireChrome() {
  $("#menu-list").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-go]");
    if (!b) return;
    audio.play("click");
    app.go(b.dataset.go);
  });
  $("#menu-list").addEventListener("mouseover", (e) => { if (e.target.closest("button")) audio.play("hover", { gap: 0.06 }); });
  $("#btn-back").addEventListener("click", () => { audio.play("back"); app.go("menu"); });
  $("#btn-mute").addEventListener("click", () => {
    audio.unlock();
    Settings.set({ muted: !Settings.get().muted });
    updateTopbar();
  });
  $("#btn-fs").addEventListener("click", () => { toggleFullscreen(); });
  $("#btn-pause").addEventListener("click", () => { if (app.battle) app.battle.openPause(); });
  $("#btn-fs-battle").addEventListener("click", (e) => { e.currentTarget.blur(); toggleFullscreen(); });
  // F toggles full screen during a battle (a key press counts as a user gesture)
  window.addEventListener("keydown", (e) => {
    if (e.code !== "KeyF" || e.repeat || !app.battle || (e.target && /input|textarea/i.test(e.target.tagName))) return;
    toggleFullscreen();
  });
  document.addEventListener("fullscreenchange", () => {
    $("#btn-fs").title = isFullscreen() ? "Exit full screen" : "Full screen";
    $("#btn-fs-battle").title = isFullscreen() ? "Exit full screen (F)" : "Full screen (F)";
  });
  window.addEventListener("keydown", (e) => {
    if (app.inBattle || isModalOpen()) return;
    if (e.key === "Escape" && app.screen !== "menu" && app.screen !== "loading") app.go("menu");
  });
  // the first tap anywhere also unlocks audio (some browsers need it per gesture)
  window.addEventListener("pointerdown", () => audio.unlock(), { once: true });
}

boot().catch((e) => {
  console.error(e);
  window.showBootError(`Droid Factory couldn't start: ${e.message}`);
});
