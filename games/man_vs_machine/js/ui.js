/*
 * Interface: the canvas HUD, and DOM screens for the menus, upgrade cards, pause, stage
 * clear, game over, victory, settings, controls, credits and the online leaderboards.
 * Screens are plain HTML inside #ui; buttons carry data-act names handled in one place.
 * Gamepads and arrow keys move focus between buttons.
 */
(function (M) {
  "use strict";
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = M.esc;
  const TAU = M.TAU;

  const UI = {
    root: null, screen: null, back: null, handlers: {}, lbMode: "arcade",

    init() {
      this.root = $("#ui");
      this.toastsEl = $("#toasts");
      this.bannerEl = $("#banner");
      this.statsEl = $("#statsOverlay");
      this.root.addEventListener("click", (e) => {
        const b = e.target.closest("[data-act]");
        if (!b || b.disabled) return;
        M.Audio.play("uiClick");
        if (b.dataset.act === "lbretry" && this.lastBoard) {
          const { el, mode, highlight } = this.lastBoard;
          el.innerHTML = `<div class="lb-msg">Loading the top 10…</div>`;
          this.fillBoard(el, mode, highlight);
          return;
        }
        const fn = this.handlers[b.dataset.act];
        if (fn) fn(b.dataset.arg, b);
      });
      this.root.addEventListener("mouseover", (e) => {
        const b = e.target.closest("[data-act]");
        if (b && b !== this.hovered) {
          this.hovered = b;
          M.Audio.play("uiHover");
        }
      });
    },

    // Shows a screen. html is the inner markup; acts maps data-act names to handlers.
    show(name, html, acts = {}, back = null) {
      this.screen = name;
      this.handlers = acts;
      this.back = back;
      this.root.innerHTML = html;
      this.root.hidden = false;
      this.root.className = "screen-" + name;
      const first = this.root.querySelector("[data-focus]") || this.root.querySelector("button:not([disabled]), .card");
      if (first && !M.Input.state.usingTouch) first.focus({ preventScroll: true });
    },
    hide() {
      this.screen = null;
      this.root.hidden = true;
      this.root.innerHTML = "";
      this.handlers = {};
      this.back = null;
    },

    // Gamepad / keyboard focus movement for menus.
    navigate() {
      const I = M.Input;
      if (!this.screen) return;
      const items = [...this.root.querySelectorAll("button:not([disabled]), .card, input, select")].filter((el) => el.offsetParent !== null);
      if (!items.length) return;
      let i = items.indexOf(document.activeElement);
      const move = (d) => {
        i = i < 0 ? 0 : (i + d + items.length) % items.length;
        items[i].focus();
        M.Audio.play("uiHover");
      };
      const typing = document.activeElement && document.activeElement.tagName === "INPUT" && document.activeElement.type === "text";
      if (I.pressed("PadDown") || (!typing && I.pressed("ArrowDown"))) move(1);
      if (I.pressed("PadUp") || (!typing && I.pressed("ArrowUp"))) move(-1);
      if (I.pressed("PadRight") || (!typing && I.pressed("ArrowRight"))) {
        const el = document.activeElement;
        if (el && el.type === "range") { el.value = Math.min(+el.max, +el.value + +el.step); el.dispatchEvent(new Event("input", { bubbles: true })); }
        else move(1);
      }
      if (I.pressed("PadLeft") || (!typing && I.pressed("ArrowLeft"))) {
        const el = document.activeElement;
        if (el && el.type === "range") { el.value = Math.max(+el.min, +el.value - +el.step); el.dispatchEvent(new Event("input", { bubbles: true })); }
        else move(-1);
      }
      if (I.pressed("PadA")) {
        const el = document.activeElement;
        if (el && items.includes(el)) el.click();
        else if (items[0]) items[0].focus();
      }
      if (I.pressed("PadB") && this.back) { M.Audio.play("uiBack"); this.back(); }
      // number keys pick upgrade cards
      if (this.screen === "upgrade") {
        for (let k = 1; k <= 3; k++) if (I.pressed("Digit" + k)) { const c = this.root.querySelectorAll(".card")[k - 1]; if (c) c.click(); }
      }
    },

    /* ================================================================
     * TOASTS, BANNERS, BOSS INTRO
     * ============================================================== */
    toast(title, sub, color = "#5ae0ff") {
      const el = document.createElement("div");
      el.className = "toast";
      el.style.setProperty("--c", color);
      el.innerHTML = `<b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ""}`;
      this.toastsEl.appendChild(el);
      while (this.toastsEl.children.length > 4) this.toastsEl.firstChild.remove();
      setTimeout(() => el.classList.add("out"), 2200);
      setTimeout(() => el.remove(), 2700);
    },
    levelBanner(G) {
      const cfg = G.cfg;
      const lv = G.mode === "arcade" ? `LEVEL ${cfg.level} <small>/ 100</small>` : `LEVEL ${cfg.level}`;
      const layout = { open: "Open combat arena", corridors: "Industrial corridors", sections: "Multi-section battlefield", central: "Centralized arena", obstacles: "Obstacle field", yard: "Open yard", cross: "Crossroads", rings: "Ring defenses", boss: "Boss arena" }[cfg.layout];
      const hz = cfg.hazards.map((h) => HAZARD_NAMES[h]).filter(Boolean);
      this.bannerEl.innerHTML = `<div class="banner ${cfg.isBoss ? "boss" : ""}" style="--c:${cfg.stage.pal.accent}">
        <div class="b-stage">STAGE ${cfg.stageIdx + 1} · ${esc(cfg.stage.name.toUpperCase())}${G.mode === "endless" ? " · ENDLESS" : ""}</div>
        <div class="b-level">${cfg.isBoss ? "BOSS LEVEL" : lv}</div>
        <div class="b-sub">${esc(layout)}${hz.length ? " · Hazards: " + esc(hz.join(", ")) : ""}</div>
      </div>`;
      clearTimeout(this.bannerT);
      this.bannerT = setTimeout(() => (this.bannerEl.innerHTML = ""), 2600);
    },
    bossIntro(b) {
      this.bannerEl.innerHTML = `<div class="banner bossintro" style="--c:${b.bdef.color}">
        <div class="b-warn">⚠ WARNING · BOSS APPROACHING ⚠</div>
        <div class="b-level glitch" data-text="${esc(b.name)}">${esc(b.name)}</div>
        <div class="b-sub">${esc(b.bdef.sub)}</div>
      </div>`;
      clearTimeout(this.bannerT);
      this.bannerT = setTimeout(() => (this.bannerEl.innerHTML = ""), 3200);
    },

    /* ================================================================
     * UPGRADE SELECTION
     * ============================================================== */
    showUpgrades(G, choices) {
      const total = G.mode === "arcade" ? " / 100" : "";
      const html = `<div class="panel upg-panel">
        <div class="upg-head">
          <div class="kicker">${G.cfg.isBoss ? "BOSS DEFEATED" : "LEVEL " + G.level + " COMPLETE"} · CHOOSE ONE UPGRADE</div>
          <h2>Upgrade ${G.stats.upgrades + 1}${total}</h2>
        </div>
        <div class="cards">${choices.map((u, i) => this.cardHtml(u, i, G.player.stats)).join("")}</div>
        <div class="hint">${M.Input.state.usingPad ? "D-pad to choose · A to select" : M.Input.state.usingTouch ? "Tap a card to select" : "Click a card or press 1, 2 or 3 · Hold Tab to see your stats"}</div>
      </div>`;
      this.show("upgrade", html, {
        pick: (i) => {
          const u = choices[+i];
          if (this.picking) return;
          this.picking = true;
          const card = this.root.querySelectorAll(".card")[+i];
          card.classList.add("chosen");
          setTimeout(() => {
            this.picking = false;
            this.hide();
            G.chooseUpgrade(u.id);
          }, 380);
        },
      });
      this.root.querySelectorAll(".c-art canvas").forEach((cv) => this.paintCardIcon(cv, M.UPGRADE_BY_ID[cv.dataset.id]));
    },
    cardHtml(u, i, s) {
      const cat = M.UPGRADE_CATEGORIES[u.cat];
      const col = M.RARITY_COLORS[u.rarity];
      const taken = s.picks[u.id] || 0;
      const stack = u.max > 1 ? `<span class="stack">${taken ? `Owned ×${taken} · ` : ""}${u.max === Infinity ? "repeatable" : "max " + u.max}</span>` : taken ? "" : `<span class="stack">${u.cat === "W" ? "New weapon" : u.cat === "V" ? "Weapon evolution" : "Unique"}</span>`;
      return `<button class="card r-${u.rarity}" data-act="pick" data-arg="${i}" style="--rc:${col};--cc:${cat.color}" ${i === 0 ? "data-focus" : ""}>
        <div class="c-top"><span class="rarity">${u.rarity.toUpperCase()}</span><span class="cat"><canvas width="36" height="36" class="caticon" data-cat="${u.cat}"></canvas>${esc(cat.name)}</span></div>
        <div class="c-art"><canvas width="168" height="120" data-id="${u.id}"></canvas></div>
        <div class="c-name">${esc(u.name)}</div>
        <div class="c-desc">${esc(u.desc)}</div>
        <div class="c-foot">${stack}<span class="key">${i + 1}</span></div>
      </button>`;
    },
    paintCardIcon(cv, u) {
      const g = cv.getContext("2d");
      const w = cv.width, h = cv.height;
      const col = M.RARITY_COLORS[u.rarity];
      const cat = M.UPGRADE_CATEGORIES[u.cat];
      const bg = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w * 0.6);
      bg.addColorStop(0, M.rgba(cat.color, 0.35));
      bg.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      // hex grid backdrop
      g.strokeStyle = M.rgba(col, 0.12);
      g.lineWidth = 1;
      for (let y = 0; y < h + 20; y += 16) for (let x = (y / 16) % 2 ? 9 : 0; x < w + 20; x += 18) {
        g.beginPath();
        for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; g.lineTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8); }
        g.closePath();
        g.stroke();
      }
      g.save();
      g.translate(w / 2, h / 2);
      if (u.weapon) {
        g.globalCompositeOperation = "lighter";
        g.drawImage(M.glowSprite(M.WEAPONS[u.weapon].color), -60, -40, 120, 80);
        g.globalCompositeOperation = "source-over";
        M.Art.gunIcon(g, u.weapon, 140);
        if (u.cat === "V") { g.translate(56, -36); M.Art.icon(g, "evo", 14, "#ffea5a"); }
      } else {
        g.globalCompositeOperation = "lighter";
        g.drawImage(M.glowSprite(cat.color), -50, -50, 100, 100);
        g.globalCompositeOperation = "source-over";
        g.shadowColor = cat.color;
        g.shadowBlur = 12;
        M.Art.icon(g, u.icon, 38, "#ffffff");
        g.shadowBlur = 0;
        g.globalAlpha = 0.85;
        M.Art.icon(g, u.icon, 38, M.shade(cat.color, 0.3));
        g.globalAlpha = 1;
      }
      g.restore();
      const ci = cv.closest(".card").querySelector(".caticon");
      if (ci) {
        const cg = ci.getContext("2d");
        cg.translate(18, 18);
        M.Art.icon(cg, cat.icon, 13, cat.color);
      }
    },

    /* ================================================================
     * MAIN MENU AND SUB SCREENS
     * ============================================================== */
    mainMenu(app) {
      const d = M.Save.data;
      const run = d.arcadeRun;
      const html = `<div class="menu-wrap">
        <div class="logo">
          <div class="logo-man">MAN</div><div class="logo-vs">VS</div><div class="logo-mach glitch" data-text="MACHINES">MACHINES</div>
          <div class="tagline">One survivor. One hundred levels. Ten war machines.</div>
        </div>
        <div class="menu-side">
        <nav class="menu">
          <button class="btn big" data-act="arcade" data-focus>▶ Arcade Mode<small>${run ? `Continue: Level ${run.level}` : "100-level campaign"}</small></button>
          <button class="btn big" data-act="endless">∞ Endless Mode<small>${d.endless.level ? `Best: Level ${d.endless.level} · ${M.fmt(d.endless.score)}` : "Survive as long as you can"}</small></button>
          <button class="btn" data-act="leaderboard">🏆 Leaderboard</button>
          <div class="row">
            <button class="btn" data-act="controls">Controls</button>
            <button class="btn" data-act="settings">Settings</button>
            <button class="btn" data-act="credits">Credits</button>
          </div>
          <button class="btn" data-act="exit">← Back to Gaby's Arcade</button>
        </nav>
        <div class="records">
          <span>Stage ${d.progress.highestStage} unlocked</span><span>Robots destroyed: ${M.fmt(d.totals.kills)}</span><span>Bosses defeated: ${M.fmt(d.totals.bosses)}</span>${d.progress.campaignWins ? `<span>Campaign wins: ${d.progress.campaignWins}</span>` : ""}
        </div>
        </div>
      </div>`;
      this.show("main", html, {
        arcade: () => this.arcadeMenu(app),
        endless: () => app.startEndless(),
        leaderboard: () => this.leaderboard(() => this.mainMenu(app)),
        controls: () => this.controls(() => this.mainMenu(app)),
        settings: () => this.settings(app, () => this.mainMenu(app)),
        credits: () => this.credits(() => this.mainMenu(app)),
        exit: () => { window.location.href = "../../index.html"; },
      });
    },

    arcadeMenu(app) {
      const d = M.Save.data;
      const run = d.arcadeRun;
      const stages = M.STAGES.map((st, i) => {
        const open = i + 1 <= d.progress.highestStage;
        return `<button class="stage-btn" data-act="stage" data-arg="${i + 1}" ${open ? "" : "disabled"} style="--c:${st.pal.accent}">
          <b>${i + 1}</b><span>${esc(st.name)}</span><small>${open ? `Levels ${i * 10 + 1}-${i * 10 + 10}` : "Locked"}</small></button>`;
      }).join("");
      const html = `<div class="panel wide">
        <h2>Arcade Mode</h2>
        <p class="muted">Fight through 10 stages of 10 levels. Every 10th level is a boss. Pick one upgrade after every level.</p>
        <div class="menu">
          ${run ? `<button class="btn big" data-act="continue" data-focus>▶ Continue Campaign<small>Level ${run.level} · ${esc(M.STAGES[Math.floor((run.level - 1) / 10)].name)} · Score ${M.fmt(run.score)} · ${run.picks.length} upgrades${run.practice ? " · Practice" : ""}</small></button>` : ""}
          <button class="btn big" data-act="new" ${run ? "" : "data-focus"}>★ New Campaign<small>Start at Level 1${run ? " (replaces your saved campaign)" : ""}</small></button>
        </div>
        <h3>Stage Select <small class="muted">· practice runs start with a random set of upgrades and can't go on the leaderboard</small></h3>
        <div class="stages">${stages}</div>
        <button class="btn" data-act="back">Back</button>
      </div>`;
      const back = () => this.mainMenu(app);
      this.show("arcade", html, {
        continue: () => app.startArcade({ snapshot: run }),
        new: () => {
          if (run && !confirm("Start a new campaign? Your saved campaign will be replaced.")) return;
          app.startArcade({});
        },
        stage: (n) => {
          n = +n;
          if (n === 1) return this.handlers.new();
          if (run && !confirm("Start a practice run? Your saved campaign will be replaced.")) return;
          app.startArcade({ stage: n, practice: true });
        },
        back,
      }, back);
    },

    controls(back) {
      const html = `<div class="panel wide">
        <h2>Controls</h2>
        <div class="ctl-grid">
          <div><h3>Keyboard &amp; Mouse</h3><table>
            <tr><td>Move</td><td><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or arrows</td></tr>
            <tr><td>Aim</td><td>Mouse</td></tr>
            <tr><td>Fire</td><td>Left mouse button</td></tr>
            <tr><td>Medium Pulse</td><td>Right mouse button (or <kbd>F</kbd>)</td></tr>
            <tr><td>Super Nova</td><td><kbd>Space</kbd></td></tr>
            <tr><td>Dodge roll</td><td><kbd>Shift</kbd></td></tr>
            <tr><td>Switch weapon</td><td><kbd>Q</kbd> <kbd>E</kbd>, mouse wheel, <kbd>1</kbd>-<kbd>9</kbd></td></tr>
            <tr><td>Reload</td><td><kbd>R</kbd></td></tr>
            <tr><td>Pause</td><td><kbd>Esc</kbd> or <kbd>P</kbd></td></tr>
            <tr><td>Stats</td><td>Hold <kbd>Tab</kbd></td></tr>
            <tr><td>Audio on/off</td><td><kbd>M</kbd></td></tr>
            <tr><td>Fullscreen</td><td><kbd>F11</kbd> or the button, top right</td></tr>
          </table></div>
          <div><h3>Gamepad</h3><table>
            <tr><td>Move</td><td>Left stick</td></tr>
            <tr><td>Aim</td><td>Right stick</td></tr>
            <tr><td>Fire</td><td>Right trigger</td></tr>
            <tr><td>Medium Pulse</td><td>Left bumper</td></tr>
            <tr><td>Super Nova</td><td>Right bumper</td></tr>
            <tr><td>Dodge roll</td><td>Left trigger or A</td></tr>
            <tr><td>Switch weapon</td><td>X / Y</td></tr>
            <tr><td>Reload</td><td>B</td></tr>
            <tr><td>Pause</td><td>Start</td></tr>
            <tr><td>Stats</td><td>Back / View</td></tr>
          </table></div>
          <div><h3>Touch</h3><table>
            <tr><td>Move</td><td>Left thumb joystick</td></tr>
            <tr><td>Aim &amp; fire</td><td>Right thumb joystick</td></tr>
            <tr><td>Abilities</td><td>PULSE and NOVA buttons</td></tr>
            <tr><td>Dodge / swap</td><td>ROLL and SWAP buttons</td></tr>
            <tr><td>Pause</td><td>Pause button, top right</td></tr>
            <tr><td>Button layout</td><td>Settings: size, or Move &amp; resize</td></tr>
          </table>
          <p class="muted">Pick up <b style="color:#3ab4ff">blue energy</b> to charge the Medium Pulse and <b style="color:#b45aff">purple energy</b> to charge the Super Nova.</p></div>
        </div>
        <button class="btn" data-act="back" data-focus>Back</button>
      </div>`;
      this.show("controls", html, { back }, back);
    },

    settings(app, back) {
      const s = M.Save.settings;
      const fs = !!(document.fullscreenElement || document.webkitFullscreenElement);
      const row = (label, ctl) => `<label class="set-row"><span>${label}</span>${ctl}</label>`;
      const toggle = (key) => `<button class="tog ${s[key] ? "on" : ""}" data-act="toggle" data-arg="${key}">${s[key] ? "ON" : "OFF"}</button>`;
      const range = (key, min, max, step) => `<input type="range" min="${min}" max="${max}" step="${step}" value="${s[key]}" data-set="${key}"><output>${Math.round(s[key] * 100)}%</output>`;
      const html = `<div class="panel wide">
        <h2>Settings</h2>
        <div class="set-grid">
          <div>
            <h3>Graphics</h3>
            ${row("Visual quality", `<span class="seg">${["low", "medium", "high"].map((q) => `<button class="${s.quality === q ? "on" : ""}" data-act="quality" data-arg="${q}">${q}</button>`).join("")}</span>`)}
            ${row("Screen shake", range("shake", 0, 1.5, 0.1))}
            ${row("Damage numbers", toggle("dmgNumbers"))}
            ${row("Fullscreen", `<button class="tog ${fs ? "on" : ""}" data-act="fullscreen">${fs ? "ON" : "OFF"}</button>`)}
            ${row("Go fullscreen on start", toggle("autoFullscreen"))}
            <h3>Audio</h3>
            ${row("Music volume", range("music", 0, 1, 0.05))}
            ${row("Effects volume", range("sfx", 0, 1, 0.05))}
            ${row("Mute everything (M)", toggle("muted"))}
          </div>
          <div>
            <h3>Controls</h3>
            ${row("Aim assist (gamepad &amp; touch)", toggle("aimAssist"))}
            ${row("Touch: fire while aiming", toggle("touchAutoFire"))}
            ${row("Touch: joystick size", range("stickSize", 0.7, 1.5, 0.1))}
            ${row("Touch: swap sticks (left-handed)", toggle("leftHanded"))}
            ${row("Touch: button size", range("touchBtnSize", 0.6, 1.6, 0.05))}
            ${row("Touch: button layout", `<button class="btn small" data-act="touchEdit">Move &amp; resize</button>`)}
            ${row("Gamepad: fire with right stick", toggle("padAutoFire"))}
            ${row("Gamepad: stick dead zone", range("padDeadzone", 0.05, 0.4, 0.01))}
            <h3>Data</h3>
            <button class="btn danger" data-act="reset">Reset all progress</button>
          </div>
        </div>
        <button class="btn" data-act="back" data-focus>Back</button>
      </div>`;
      const refresh = () => this.settings(app, back);
      this.show("settings", html, {
        toggle: (key) => {
          s[key] = !s[key];
          M.Save.write();
          M.Audio.applyVolume();
          refresh();
        },
        quality: (q) => {
          s.quality = q;
          M.Save.write();
          M.Game.setQuality(q);
          refresh();
        },
        fullscreen: () => {
          app.toggleFullscreen();
          setTimeout(() => { if (this.screen === "settings") refresh(); }, 250); // the player may have left by then
        },
        touchEdit: () => this.touchEditor(refresh),
        reset: () => {
          if (!confirm("Erase your campaign, records and settings? This can't be undone.")) return;
          M.Save.resetAll();
          M.Audio.applyVolume();
          M.TouchLayout.apply();
          refresh();
        },
        back,
      }, back);
      this.root.querySelectorAll("input[data-set]").forEach((inp) => {
        inp.addEventListener("input", () => {
          const k = inp.dataset.set;
          s[k] = +inp.value;
          inp.nextElementSibling.textContent = Math.round(s[k] * 100) + "%";
          M.Save.write();
          M.Audio.applyVolume();
          if (k === "touchBtnSize") M.TouchLayout.apply();
        });
      });
    },

    // Layout editor for the touch PULSE / NOVA / ROLL / SWAP buttons. The buttons show over the
    // game; drag one to move it, and the bar resizes whichever button is selected.
    touchEditor(back) {
      const T = M.TouchLayout;
      T.startEdit();
      const done = (save) => {
        T.endEdit(save);
        if (save) this.toast("LAYOUT SAVED", "Your touch buttons are set", "#5ae0ff");
        back();
      };
      const bar = () => {
        const el = $(".touch-bar", this.root);
        if (!el) return;
        el.innerHTML = `<span>Drag a button to move it. Tap one to select it.</span>
          <span class="sel">Selected: <b>${T.NAMES[T.selected] || "—"}</b>
            <button class="btn small" data-act="smaller" aria-label="Smaller">−</button>
            <span class="pct">${Math.round(T.selectedScale() * 100)}%</span>
            <button class="btn small" data-act="bigger" aria-label="Bigger">+</button></span>
          <span><button class="btn small" data-act="defaults">Defaults</button>
            <button class="btn small" data-act="cancel">Cancel</button>
            <button class="btn small" data-act="save" data-focus>Save</button></span>`;
      };
      this.show("touchedit", `<div class="touch-bar"></div>`, {
        smaller: () => { T.nudgeScale(-0.1); bar(); },
        bigger: () => { T.nudgeScale(0.1); bar(); },
        defaults: () => { T.resetDraft(); bar(); },
        cancel: () => done(false),
        save: () => done(true),
      }, () => done(false));
      T.onSelect = bar;
      bar();
    },

    credits(back) {
      const html = `<div class="panel">
        <h2>Credits</h2>
        <p><b>Man VS Machines</b> is part of Gaby's Arcade.</p>
        <p>Game design, code, art and sound are all made in the browser: every robot, explosion and sound effect is generated live with HTML5 Canvas and the Web Audio API. There are no image or sound files.</p>
        <p class="muted">Font: Oxanium (SIL Open Font License).</p>
        <p class="muted">Thanks for playing. Humanity is counting on you.</p>
        <button class="btn" data-act="back" data-focus>Back</button>
      </div>`;
      this.show("credits", html, { back }, back);
    },

    /* ================================================================
     * LEADERBOARD
     * ============================================================== */
    leaderboard(back, mode = this.lbMode, highlight = null) {
      this.lbMode = mode;
      const html = `<div class="panel wide lb-panel">
        <h2>🏆 Leaderboard</h2>
        <div class="tabs">
          <button class="${mode === "arcade" ? "on" : ""}" data-act="tab" data-arg="arcade" ${mode === "arcade" ? "data-focus" : ""}>Arcade</button>
          <button class="${mode === "endless" ? "on" : ""}" data-act="tab" data-arg="endless" ${mode === "endless" ? "data-focus" : ""}>Endless</button>
        </div>
        <div class="lb-body" id="lbBody"><div class="lb-msg">Loading the top 10…</div></div>
        <button class="btn" data-act="back">Back</button>
      </div>`;
      this.show("leaderboard", html, {
        tab: (m) => this.leaderboard(back, m, highlight),
        back,
      }, back);
      this.fillBoard($("#lbBody"), mode, highlight);
    },
    async fillBoard(el, mode, highlight) {
      this.lastBoard = { el, mode, highlight };
      try {
        const rows = await M.Leaderboard.top(mode, 10);
        if (!el.isConnected) return;
        if (!rows.length) {
          el.innerHTML = `<div class="lb-msg">No scores yet. Be the first!</div>`;
          return;
        }
        el.innerHTML = `<table class="lb">
          <thead><tr><th>#</th><th>Name</th><th>Score</th><th>Level</th><th>Kills</th><th>Bosses</th><th>Time</th></tr></thead>
          <tbody>${rows.map((r, i) => `<tr class="${highlight && r.name === highlight.name && r.score === highlight.score ? "me" : ""}">
            <td>${i + 1}</td><td>${esc(r.name)}${r.victory ? ' <span class="crown" title="Beat the campaign">👑</span>' : ""}</td><td>${M.fmt(r.score)}</td>
            <td>${r.level}</td><td>${M.fmt(r.kills)}</td><td>${r.bosses}</td><td>${M.fmtTime(r.time)}</td></tr>`).join("")}</tbody>
        </table>`;
      } catch (err) {
        if (!el.isConnected) return;
        el.innerHTML = `<div class="lb-msg err">${esc(M.Leaderboard.explain(err))}</div><div class="center"><button class="btn small" data-act="lbretry">Try again</button></div>`;
      }
    },
    // Name form + board, used on the game over and victory screens.
    submitBlock(G) {
      if (G.run && G.run.practice) return `<div class="lb-submit"><p class="muted">Practice runs from Stage Select can't be submitted to the leaderboard.</p><button class="btn small" data-act="viewboard">View leaderboard</button></div>`;
      if (G.stats.score <= 0) return `<div class="lb-submit"><button class="btn small" data-act="viewboard">View leaderboard</button></div>`;
      return `<div class="lb-submit" id="lbSubmit">
        <label>Submit to the ${G.mode === "endless" ? "Endless" : "Arcade"} leaderboard</label>
        <div class="lb-form"><input type="text" id="lbName" maxlength="16" placeholder="Your name" value="${esc(M.Leaderboard.loadName())}" autocomplete="nickname" spellcheck="false">
        <button class="btn primary" data-act="submit">Submit</button></div>
        <div class="lb-status" id="lbStatus"></div>
      </div>
      <div class="lb-body small" id="lbBody" hidden></div>`;
    },
    wireSubmit(G) {
      const input = $("#lbName");
      if (input) {
        input.addEventListener("keydown", (e) => {
          e.stopPropagation();
          if (e.key === "Enter") this.handlers.submit();
        });
      }
    },
    async doSubmit(G) {
      const input = $("#lbName"), status = $("#lbStatus");
      const btn = this.root.querySelector('[data-act="submit"]');
      const name = M.Leaderboard.cleanName(input.value);
      if (!name) {
        status.textContent = "Type a name first (up to 16 characters).";
        input.focus();
        return;
      }
      btn.disabled = true;
      input.disabled = true;
      status.textContent = "Submitting…";
      const s = G.stats;
      const entry = { name, mode: G.mode, score: s.score, level: G.level, kills: s.kills, bosses: s.bosses, time: s.time, victory: G.state === "victory" };
      try {
        await M.Leaderboard.submit(entry);
        M.Leaderboard.saveName(name);
        status.textContent = "Score submitted!";
        $("#lbSubmit").classList.add("done");
        const body = $("#lbBody");
        body.hidden = false;
        body.innerHTML = `<div class="lb-msg">Loading the top 10…</div>`;
        this.fillBoard(body, G.mode, { name, score: Math.floor(s.score) });
      } catch (err) {
        status.textContent = M.Leaderboard.explain(err);
        btn.disabled = false;
        input.disabled = false;
      }
    },

    /* ================================================================
     * PAUSE, STAGE CLEAR, GAME OVER, VICTORY
     * ============================================================== */
    // from: the page the player came back from. Its button is selected, so a second press can't resume.
    pause(app, from = "resume") {
      const G = M.Game;
      const html = `<div class="panel pause">
        <h2>Paused</h2>
        <p class="muted">${G.mode === "arcade" ? `Level ${G.level} / 100` : `Endless · Level ${G.level}`} · ${esc(G.stage.name)} · Score ${M.fmt(G.stats.score)}</p>
        <div class="menu">
          <button class="btn big" data-act="resume" data-focus>Resume</button>
          <button class="btn" data-act="restart">${G.mode === "arcade" ? "Restart level" : "Restart run"}</button>
          <button class="btn" data-act="stats">Stats &amp; upgrades</button>
          <div class="row">
            <button class="btn" data-act="settings">Settings</button>
            <button class="btn" data-act="controls">Controls</button>
          </div>
          <button class="btn" data-act="menu">Main menu</button>
        </div>
        ${G.mode === "arcade" ? `<p class="muted small">Your campaign is saved at the start of every level.</p>` : ""}
      </div>`;
      const back = () => app.resume();
      this.show("pause", html, {
        resume: back,
        restart: () => {
          if (G.mode === "endless" && !confirm("Restart your endless run from Level 1?")) return;
          app.restartLevel();
        },
        stats: () => {
          this.show("stats", `<div class="panel wide">${this.statsHtml(G)}<button class="btn" data-act="back" data-focus>Back</button></div>`, { back: () => this.pause(app, "stats") }, () => this.pause(app, "stats"));
        },
        settings: () => this.settings(app, () => this.pause(app, "settings")),
        controls: () => this.controls(() => this.pause(app, "controls")),
        menu: () => {
          if (G.mode === "endless" && !confirm("Quit this endless run? It will end here.")) return;
          app.quitToMenu();
        },
      }, back);
      if (!M.Input.state.usingTouch) this.root.querySelector(`[data-act="${from}"]`).focus({ preventScroll: true });
    },

    showStageClear(G) {
      const stIdx = G.cfg.stageIdx;
      const next = M.STAGES[stIdx + 1];
      const html = `<div class="panel stageclear" style="--c:${G.stage.pal.accent}">
        <div class="kicker">STAGE ${stIdx + 1} COMPLETE</div>
        <h2>${esc(G.stage.name)}</h2>
        <p class="big-line">${esc(M.BOSSES[G.cfg.bossKind].name)} destroyed!</p>
        <div class="statgrid">
          <div><b>${M.fmt(G.stats.score)}</b><span>Score</span></div>
          <div><b>${M.fmt(G.stats.kills)}</b><span>Robots destroyed</span></div>
          <div><b>${G.stats.bosses}</b><span>Bosses</span></div>
          <div><b>${M.fmtTime(G.stats.time)}</b><span>Time</span></div>
        </div>
        ${next ? `<p class="unlock">Stage ${stIdx + 2} unlocked: <b>${esc(next.name)}</b><br><span class="muted">${esc(next.blurb)}</span></p>` : `<p class="unlock">The Architect's core is open. One last choice…</p>`}
        <button class="btn big primary" data-act="go" data-focus>Choose your upgrade ▶</button>
      </div>`;
      M.Save.unlockLevel(G.level + 1);
      this.show("stageclear", html, { go: () => { this.hide(); G.openUpgrades(); } });
    },

    showGameOver(G) {
      const s = G.stats;
      const html = `<div class="panel over">
        <div class="kicker red">SIGNAL LOST</div>
        <h2>Game Over</h2>
        <p class="muted">${G.mode === "arcade" ? `Fell on Level ${G.level} · ${esc(G.stage.name)}` : `Endless · reached Level ${G.level}`}</p>
        ${this.runStats(G)}
        ${this.submitBlock(G)}
        <div class="menu row">
          ${G.mode === "arcade" ? `<button class="btn primary" data-act="retry" data-focus>Retry level ${G.level}</button>` : `<button class="btn primary" data-act="again" data-focus>Play again</button>`}
          ${G.mode === "arcade" ? `<button class="btn" data-act="newrun">New campaign</button>` : ""}
          <button class="btn" data-act="menu">Main menu</button>
        </div>
      </div>`;
      const app = M.App;
      this.show("gameover", html, {
        submit: () => this.doSubmit(G),
        viewboard: () => this.leaderboard(() => this.showGameOverAgain(G), G.mode),
        retry: () => app.restartLevel(),
        again: () => app.startEndless(),
        newrun: () => { M.Save.data.arcadeRun = null; M.Save.write(); app.startArcade({}); },
        menu: () => app.quitToMenu(true),
      });
      this.wireSubmit(G);
    },
    showGameOverAgain(G) {
      this.showGameOver(G);
    },

    showVictory(G) {
      const html = `<div class="panel victory">
        <div class="kicker gold">TRANSMISSION · ALL CHANNELS</div>
        <h2 class="glitch" data-text="HUMANITY SURVIVES">HUMANITY SURVIVES</h2>
        <p class="story">The Architect's core collapses. Across the world, ten thousand machines fall silent at once. Factories go dark, drones drop from the sky, and for the first time in years the cities are quiet.<br><br>One man walked through a hundred battlefields to get here. Tomorrow, humanity starts to rebuild.</p>
        ${this.runStats(G)}
        ${this.submitBlock(G)}
        <div class="menu row">
          <button class="btn primary" data-act="endless" data-focus>Try Endless Mode</button>
          <button class="btn" data-act="menu">Main menu</button>
        </div>
      </div>`;
      const app = M.App;
      this.show("victory", html, {
        submit: () => this.doSubmit(G),
        viewboard: () => this.leaderboard(() => this.showVictory(G), "arcade"),
        endless: () => app.startEndless(),
        menu: () => app.quitToMenu(true),
      });
      this.wireSubmit(G);
    },

    runStats(G) {
      const s = G.stats;
      return `<div class="statgrid">
        <div><b>${M.fmt(s.score)}</b><span>Final score</span></div>
        <div><b>${s.levels}</b><span>Levels completed</span></div>
        <div><b>${M.fmt(s.kills)}</b><span>Robots destroyed</span></div>
        <div><b>${s.bosses}</b><span>Bosses defeated</span></div>
        <div><b>${M.fmt(s.damage)}</b><span>Damage dealt</span></div>
        <div><b>${M.fmtTime(s.time)}</b><span>Time survived</span></div>
        <div><b>${s.upgrades}</b><span>Upgrades collected</span></div>
        <div><b>${G.player.rank + 1}</b><span>Final rank</span></div>
      </div>`;
    },

    /* ================================================================
     * STATS OVERLAY (hold Tab)
     * ============================================================== */
    statsHtml(G) {
      const p = G.player, s = p.stats;
      const ws = p.ws;
      const pct = (v) => Math.round(v * 100) + "%";
      const lines = [
        ["Max health", Math.round(p.maxHp())], ["Armor", Math.round(s.armor) + " / " + s.armorCap], ["Shield", Math.round(s.shieldMax)],
        ["Regeneration", (s.regen * s.regenMult * s.healMult).toFixed(1) + "/s"], ["Damage taken", pct((1 - Math.min(0.6, s.dmgReduce)) * 100 / (100 + s.armor))],
        ["Damage", "×" + p.dmgMult().toFixed(2)], ["Fire rate", "×" + p.fireRateMult().toFixed(2)], ["Crit chance", pct(Math.min(1, s.critChance))],
        ["Crit damage", "×" + s.critMult.toFixed(2)], ["Projectiles", (s.pattern + s.extraProj) + (s.dualWield ? " ×2" : "")], ["Pierce", "+" + s.pierce],
        ["Ricochet", "+" + s.ricochet], ["Move speed", "×" + p.speedMult(false).toFixed(2)], ["Pulse", Math.round(48 * M.powerScale(G.level) * s.pulseDmg) + " dmg · " + s.pulseCost + " energy"],
        ["Nova", Math.round(230 * M.powerScale(G.level) * s.novaDmg) + " dmg · " + s.novaCost + " energy"], ["Drones", p.drones.length], ["Rank", p.rank + 1],
      ];
      const owned = Object.entries(s.picks).map(([id, n]) => ({ u: M.UPGRADE_BY_ID[id], n })).filter((x) => x.u);
      const order = ["legendary", "epic", "rare", "uncommon", "common"];
      owned.sort((a, b) => order.indexOf(a.u.rarity) - order.indexOf(b.u.rarity) || a.u.name.localeCompare(b.u.name));
      return `<h2>Stats</h2>
        <div class="stats-wrap">
          <div class="stat-list">${lines.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join("")}
            <div class="wline"><span>Weapons</span><b>${p.weapons.map((w) => esc(p.wsAll[w].name)).join(", ")}</b></div>
            <div class="wline"><span>Equipped</span><b>${esc(ws.name)} · ${ws.dmg.toFixed(0)} dmg · ${ws.rate.toFixed(1)}/s · mag ${ws.mag}</b></div>
          </div>
          <div class="upg-list"><h3>Upgrades collected (${s.count})</h3>${owned.length ? owned.map(({ u, n }) => `<span class="chip" style="--rc:${M.RARITY_COLORS[u.rarity]}" title="${esc(u.desc)}">${esc(u.name)}${n > 1 ? " ×" + n : ""}</span>`).join("") : '<p class="muted">None yet.</p>'}</div>
        </div>`;
    },
    statsOverlay(show) {
      const G = M.Game;
      if (show && G.player && G.mode !== "attract") {
        if (this.statsEl.hidden || !this.statsT || performance.now() - this.statsT > 500) {
          this.statsEl.innerHTML = `<div class="panel wide">${this.statsHtml(G)}</div>`;
          this.statsT = performance.now();
        }
        this.statsEl.hidden = false;
      } else this.statsEl.hidden = true;
    },

    // Charge rings on the touch PULSE / NOVA buttons, and the ROLL cooldown.
    touchMeters(pulse, nova, dodgeCd) {
      if (!this.tb) this.tb = { pulse: $(".t-btn.pulse"), nova: $(".t-btn.nova"), dodge: $(".t-btn.dodge"), last: "" };
      const key = Math.round(pulse * 50) + "|" + Math.round(nova * 50) + "|" + Math.ceil(dodgeCd * 10);
      if (key === this.tb.last) return;
      this.tb.last = key;
      for (const [el, f] of [[this.tb.pulse, pulse], [this.tb.nova, nova]]) {
        el.style.setProperty("--p", Math.round(Math.min(1, f) * 100) + "%");
        el.classList.toggle("ready", f >= 1);
      }
      this.tb.dodge.textContent = dodgeCd > 0 ? dodgeCd.toFixed(1) : "ROLL";
    },

    /* ================================================================
     * HUD (canvas)
     * ============================================================== */
    drawHUD(g, G) {
      const W = G.W, H = G.H;
      const p = G.player, s = p.stats;
      const k = M.clamp(Math.min(W / 1280, H / 720), 0.62, 1.25);
      const touch = M.Input.state.usingTouch;
      const C1 = "#5ae0ff", DIM = "rgba(90,224,255,0.35)";
      g.save();
      g.textBaseline = "middle";
      g.textAlign = "left";
      const font = (w, sz) => `${w} ${Math.round(sz * k)}px Oxanium, "Trebuchet MS", sans-serif`;
      const panel = (x, y, w, h, cut = 10) => {
        g.beginPath();
        g.moveTo(x + cut * k, y);
        g.lineTo(x + w, y);
        g.lineTo(x + w, y + h - cut * k);
        g.lineTo(x + w - cut * k, y + h);
        g.lineTo(x, y + h);
        g.lineTo(x, y + cut * k);
        g.closePath();
        g.fillStyle = "rgba(6,12,20,0.62)";
        g.fill();
        g.strokeStyle = DIM;
        g.lineWidth = 1;
        g.stroke();
      };
      const bar = (x, y, w, h, frac, c1, c2, segs) => {
        g.fillStyle = "rgba(0,0,0,0.55)";
        g.fillRect(x, y, w, h);
        const gr = g.createLinearGradient(x, 0, x + w, 0);
        gr.addColorStop(0, c1);
        gr.addColorStop(1, c2);
        g.fillStyle = gr;
        g.fillRect(x, y, w * M.clamp(frac, 0, 1), h);
        g.fillStyle = "rgba(255,255,255,0.18)";
        g.fillRect(x, y, w * M.clamp(frac, 0, 1), h * 0.35);
        if (segs) {
          g.fillStyle = "rgba(0,0,0,0.45)";
          for (let i = 1; i < segs; i++) g.fillRect(x + (w * i) / segs, y, 1, h);
        }
        g.strokeStyle = "rgba(255,255,255,0.25)";
        g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      };
      const pad = 14 * k;

      // ---------- health / shield / rank (top left) ----------
      let x = pad, y = pad;
      const pw = 300 * k;
      panel(x, y, pw, 74 * k);
      const mhp = p.maxHp();
      g.font = font(700, 11);
      g.fillStyle = C1;
      g.fillText("SHIELD", x + 10 * k, y + 13 * k);
      bar(x + 62 * k, y + 8 * k, pw - 72 * k, 9 * k, (p.shield + p.overshield) / Math.max(1, s.shieldMax), "#2ab8ff", p.overshield > 0 ? "#ffffff" : "#8af0ff", 0);
      g.fillStyle = "#ff6a7a";
      g.fillText("HEALTH", x + 10 * k, y + 33 * k);
      const hf = Math.max(0, p.hp) / mhp;
      bar(x + 62 * k, y + 25 * k, pw - 72 * k, 16 * k, hf, hf < 0.3 ? "#ff1a2a" : "#d8243a", hf < 0.3 ? "#ff6a3a" : "#ff5a6a", Math.min(20, Math.ceil(mhp / 25)));
      g.font = font(800, 11);
      g.fillStyle = "#fff";
      g.textAlign = "right";
      g.fillText(`${Math.ceil(Math.max(0, p.hp))} / ${Math.round(mhp)}`, x + pw - 14 * k, y + 33.5 * k);
      g.textAlign = "left";
      g.font = font(700, 10);
      g.fillStyle = "#ffd23a";
      g.fillText(`RANK ${p.rank + 1}`, x + 10 * k, y + 56 * k);
      bar(x + 62 * k, y + 53 * k, 90 * k, 5 * k, p.xp / p.xpNeed(), "#c99a1a", "#ffe07a", 0);
      g.fillStyle = "#b8c4d0";
      g.fillText(`ARMOR ${Math.round(s.armor)}`, x + 162 * k, y + 56 * k);
      g.fillText(`UPG ${G.stats.upgrades}`, x + 232 * k, y + 56 * k);
      // buffs
      const buffs = [];
      if (p.buffs.damage > 0) buffs.push(["DMG", p.buffs.damage, "#ff7a2a"]);
      if (p.buffs.rate > 0) buffs.push(["RATE", p.buffs.rate, "#ffd23a"]);
      if (p.buffs.speed > 0) buffs.push(["SPD", p.buffs.speed, "#5aff7a"]);
      if (p.t.overdrive > 0) buffs.push(["OVERDRIVE", p.t.overdrive, "#ffd23a"]);
      if (p.t.unstoppable > 0) buffs.push(["UNSTOPPABLE", p.t.unstoppable, "#ffb03a"]);
      if (p.t.barrier > 0) buffs.push(["BARRIER", p.t.barrier, "#7ad8ff"]);
      if (p.t.bonus > 0 && p.levelBonus) buffs.push([p.levelBonus.toUpperCase(), p.t.bonus, "#ffd23a"]);
      if (p.t.postNova > 0) buffs.push(["NOVA+", p.t.postNova, "#c45cff"]);
      if (p.t.postPulse > 0) buffs.push(["PULSE+", p.t.postPulse, "#4ab8ff"]);
      if (p.stacks.frenzy) buffs.push(["FRENZY ×" + p.stacks.frenzy, p.t.frenzy, "#ff9a3a"]);
      if (p.stacks.streak > 1) buffs.push(["SPREE ×" + p.stacks.streak, p.t.streak, "#ff5a9a"]);
      if (p.t.slow > 0) buffs.push(["SLOWED", p.t.slow, "#7ae8ff"]);
      let bx = x;
      g.font = font(700, 10);
      for (const [name, tt, col] of buffs) {
        const w = g.measureText(name).width + 34 * k;
        g.fillStyle = "rgba(6,12,20,0.7)";
        g.fillRect(bx, y + 80 * k, w, 18 * k);
        g.fillStyle = col;
        g.fillRect(bx, y + 96 * k, w * Math.min(1, tt / 8), 2 * k);
        g.fillText(`${name} ${Math.ceil(tt)}`, bx + 6 * k, y + 89 * k);
        bx += w + 5 * k;
      }

      // ---------- level / stage (top center) ----------
      const cx = W / 2;
      g.textAlign = "center";
      g.font = font(700, 11);
      g.fillStyle = M.rgba(G.stage.pal.accent, 0.95);
      g.fillText(`STAGE ${G.cfg.stageIdx + 1} · ${G.stage.name.toUpperCase()}`, cx, pad + 8 * k);
      g.font = font(800, 20);
      g.fillStyle = "#fff";
      g.fillText(G.mode === "arcade" ? `LEVEL ${G.level} / 100` : `ENDLESS · LEVEL ${G.level}`, cx, pad + 28 * k);
      if (!G.cfg.isBoss) {
        const rem = G.director.remaining();
        const tot = G.cfg.total;
        const bw = 240 * k;
        bar(cx - bw / 2, pad + 42 * k, bw, 6 * k, 1 - rem / Math.max(1, tot), M.shade(G.stage.pal.accent, -0.2), G.stage.pal.accent, 0);
        g.font = font(700, 10);
        g.fillStyle = "#b8c4d0";
        g.fillText(G.phase === "clear" ? "AREA SECURED" : `ROBOTS REMAINING ${rem}`, cx, pad + 58 * k);
      }

      // ---------- boss bar ----------
      const b = G.boss;
      if (b && b.spawning <= 1.4) {
        const bw = Math.min(W - 700 * k, 560 * k), by = H - pad - 40 * k;
        panel(cx - bw / 2 - 8 * k, by - 4 * k, bw + 16 * k, 40 * k, 8);
        g.font = font(800, 13);
        g.fillStyle = b.bdef.color;
        g.fillText(b.name, cx, by + 7 * k);
        b.hpTrail = b.hpTrail === undefined ? 1 : Math.max(b.hp / b.maxHp, b.hpTrail - 0.004);
        const bf = Math.max(0, b.hp / b.maxHp);
        g.fillStyle = "rgba(0,0,0,0.6)";
        g.fillRect(cx - bw / 2, by + 17 * k, bw, 12 * k);
        g.fillStyle = "rgba(255,255,255,0.5)";
        g.fillRect(cx - bw / 2, by + 17 * k, bw * b.hpTrail, 12 * k);
        bar(cx - bw / 2, by + 17 * k, bw, 12 * k, bf, M.shade(b.bdef.color, -0.3), b.bdef.color, 0);
        g.fillStyle = "#fff";
        for (const f of [0.33, 0.66]) g.fillRect(cx - bw / 2 + bw * f - 1, by + 15 * k, 2, 16 * k);
        g.font = font(700, 10);
        g.textAlign = "right";
        g.fillText(`PHASE ${b.phase}`, cx + bw / 2, by + 7 * k);
        g.textAlign = "center";
      }

      // ---------- score (top right) ----------
      g.textAlign = "right";
      const hb = M.App.hudBtnsLeft;
      const rx = hb == null ? W - pad : Math.min(W - pad, hb - 10 * k);
      panel(rx - 210 * k, pad, 210 * k, 74 * k);
      g.font = font(700, 10);
      g.fillStyle = C1;
      g.fillText("SCORE", rx - 12 * k, pad + 12 * k);
      g.font = font(800, 24);
      g.fillStyle = "#fff";
      g.fillText(M.fmt(G.stats.score), rx - 12 * k, pad + 33 * k);
      g.font = font(700, 10);
      g.fillStyle = "#b8c4d0";
      g.fillText(`KILLS ${M.fmt(G.stats.kills)}   TIME ${M.fmtTime(G.stats.time)}`, rx - 12 * k, pad + 58 * k);

      // ---------- weapon (bottom left) ----------
      const ws = p.ws, st = p.wstate[ws.id];
      const wx = pad, wy = H - pad - 92 * k;
      if (!touch || W > 900) {
        panel(wx, wy, 290 * k, 92 * k);
        g.save();
        g.translate(wx + 58 * k, wy + 34 * k);
        M.Art.gunIcon(g, ws.id, 90 * k);
        g.restore();
        g.textAlign = "left";
        g.font = font(800, 13);
        g.fillStyle = ws.evolved ? "#ffea5a" : "#fff";
        g.fillText(ws.name.toUpperCase(), wx + 112 * k, wy + 18 * k);
        g.font = font(700, 10);
        if (st.reloadT > 0) {
          g.fillStyle = "#ffb03a";
          g.fillText("RELOADING", wx + 112 * k, wy + 36 * k);
          bar(wx + 112 * k, wy + 44 * k, 160 * k, 6 * k, 1 - st.reloadT / ws.reload, "#c97a1a", "#ffd07a", 0);
        } else {
          g.fillStyle = st.ammo / ws.mag < 0.25 ? "#ff6a4a" : "#d8e4f0";
          g.font = font(800, 16);
          g.fillText(`${st.ammo}`, wx + 112 * k, wy + 36 * k);
          const aw = g.measureText(`${st.ammo}`).width;
          g.font = font(700, 10);
          g.fillStyle = "#8a9aaa";
          g.fillText(` / ${ws.mag}`, wx + 112 * k + aw, wy + 37 * k);
          bar(wx + 112 * k, wy + 46 * k, 160 * k, 4 * k, st.ammo / ws.mag, "#8a9aaa", "#e8f0f8", 0);
          if (ws.spin) bar(wx + 112 * k, wy + 52 * k, 160 * k, 2 * k, st.spin, "#ff9a2a", "#ffe07a", 0);
        }
        // inventory
        g.font = font(700, 9);
        let ix = wx + 10 * k;
        p.weapons.forEach((id, i) => {
          const cur = i === p.cur;
          const label = `${i + 1}`;
          g.fillStyle = cur ? M.WEAPONS[id].color : "rgba(255,255,255,0.15)";
          g.fillRect(ix, wy + 70 * k, 22 * k, 14 * k);
          g.fillStyle = cur ? "#000" : "#cfd8e0";
          g.textAlign = "center";
          g.fillText(label, ix + 11 * k, wy + 77.5 * k);
          ix += 25 * k;
        });
        g.textAlign = "left";
        if (p.weapons.length > 1) {
          g.fillStyle = "#6a7a8a";
          g.fillText(M.Input.state.usingPad ? "X / Y switch" : "Q / E switch", ix + 4 * k, wy + 77.5 * k);
        }
      } else {
        g.textAlign = "left";
        g.font = font(800, 12);
        g.fillStyle = "#fff";
        g.fillText(`${ws.name.toUpperCase()}  ${st.reloadT > 0 ? "RELOADING" : st.ammo + "/" + ws.mag}`, pad, H * 0.5 - 60 * k);
      }

      // ---------- abilities (bottom right, or top right on touch) ----------
      const ab = (cxx, cyy, r, frac, col, label, key, icon) => {
        const ready = frac >= 1;
        g.fillStyle = "rgba(6,12,20,0.7)";
        g.beginPath();
        g.arc(cxx, cyy, r, 0, TAU);
        g.fill();
        g.strokeStyle = "rgba(255,255,255,0.15)";
        g.lineWidth = 5 * k;
        g.beginPath();
        g.arc(cxx, cyy, r - 4 * k, 0, TAU);
        g.stroke();
        g.strokeStyle = col;
        g.beginPath();
        g.arc(cxx, cyy, r - 4 * k, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, frac));
        g.stroke();
        if (ready) {
          g.globalCompositeOperation = "lighter";
          const pulse = 0.6 + Math.sin(G.time * 6) * 0.3;
          g.globalAlpha = pulse;
          g.drawImage(M.glowSprite(col), cxx - r * 1.8, cyy - r * 1.8, r * 3.6, r * 3.6);
          g.globalAlpha = 1;
          g.globalCompositeOperation = "source-over";
        }
        g.save();
        g.translate(cxx, cyy - 4 * k);
        M.Art.icon(g, icon, r * 0.42, ready ? "#ffffff" : col);
        g.restore();
        g.textAlign = "center";
        g.font = font(800, 9);
        g.fillStyle = ready ? "#fff" : "#9aa8b4";
        g.fillText(ready ? "READY" : label, cxx, cyy + r * 0.55);
        g.font = font(700, 9);
        g.fillStyle = col;
        g.fillText(key, cxx, cyy + r + 10 * k);
      };
      const pad2 = M.Input.state.usingPad;
      const r1 = 32 * k, r2 = 40 * k;
      const ax = W - pad - r2, ay = H - pad - r2 - 12 * k;
      if (touch) {
        // On touch screens the PULSE and NOVA buttons show their own charge.
        this.touchMeters(p.pulse / s.pulseCost, p.nova / s.novaCost, p.dodgeCd);
      } else {
        ab(ax, ay, r2, p.nova / s.novaCost, "#b45aff", `${Math.floor(p.nova)}/${s.novaCost}`, pad2 ? "RB" : "SPACE", "nova");
        ab(ax - r2 - r1 - 18 * k, ay + (r2 - r1), r1, p.pulse / s.pulseCost, "#3ab4ff", `${Math.floor(p.pulse)}/${s.pulseCost}`, pad2 ? "LB" : "RMB", "pulse");
        if (p.dodgeCd > 0) {
          g.textAlign = "center";
          g.font = font(700, 9);
          g.fillStyle = "#8a9aaa";
          g.fillText(`ROLL ${p.dodgeCd.toFixed(1)}`, ax - r2 - r1 - 18 * k, ay - r2 - 4 * k);
        }
      }

      // ---------- offscreen indicators ----------
      const remaining = G.enemies.filter((e) => !e.dead && !(e.spawning > 0));
      if (remaining.length && (remaining.length <= 6 || G.boss)) {
        for (const e of remaining) {
          if (!e.boss && remaining.length > 6) continue;
          const sp = G.worldToScreen(e.x, e.y, 20);
          const m = 30 * k;
          if (sp.x > m && sp.x < W - m && sp.y > m && sp.y < H - m) continue;
          const a = Math.atan2(sp.y - H / 2, sp.x - W / 2);
          const ex = M.clamp(sp.x, m, W - m), ey = M.clamp(sp.y, m + 70 * k, H - m);
          g.save();
          g.translate(ex, ey);
          g.rotate(a);
          g.fillStyle = e.boss ? e.bdef.color : e.elite ? "#ffc23a" : "#ff4a4a";
          g.beginPath();
          g.moveTo(12 * k, 0);
          g.lineTo(-6 * k, -7 * k);
          g.lineTo(-6 * k, 7 * k);
          g.closePath();
          g.fill();
          g.restore();
        }
      }
      // pause hint for pad users
      g.restore();
    },
  };

  const HAZARD_NAMES = {
    fire: "burning wreckage", debris: "falling debris", conveyor: "conveyor belts", vent: "steam vents", quicksand: "quicksand", wind: "sandstorms",
    ice: "black ice", icicle: "falling icicles", toxic: "toxic pools", barrier: "energy barriers", electric: "electrified floors", oil: "oil slicks",
    crusher: "scrap crushers", mines: "minefield", artillery: "artillery strikes", firewall: "firewall sweeps", plasma: "plasma pools", orbital: "orbital strikes",
  };

  M.UI = UI;
})(window.MVM);
