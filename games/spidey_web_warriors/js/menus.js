/*
 * Menus: every screen outside of gameplay, built as HTML over the animated canvas.
 * Main menu, story hub, level select, mission briefing (with outfit picker), outfits,
 * upgrades, collection, achievements, leaderboard, options (audio, display, controls,
 * touch layout editor, data), credits, pause, character info, results and game over.
 */
(function (SW) {
  "use strict";
  const U = SW.U;
  const esc = U.escape;

  const stars = (n) => "★".repeat(n) + "☆".repeat(3 - n);

  class Menus {
    constructor(app) {
      this.app = app;
      this.root = document.getElementById("ui");
      this.current = null;
      this.data = {};
      this.stack = [];
      this.visible = false;
      this.previews = [];
      this.root.addEventListener("click", (e) => this.onClick(e));
      this.root.addEventListener("input", (e) => this.onInput(e));
      this.root.addEventListener("change", (e) => this.onInput(e));
      this.root.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && e.target.id === "lb-name") {
          e.preventDefault();
          this.submitScore();
        }
      });
    }

    // ---------- navigation ----------
    show(name, data = {}, push = true) {
      if (push && this.current && this.current !== name && !["splash"].includes(this.current)) this.stack.push({ name: this.current, data: this.data });
      this.current = name;
      this.data = data;
      this.visible = true;
      this.root.hidden = false;
      this.render();
    }

    resetTo(name, data = {}) {
      this.stack = [];
      this.current = null;
      this.show(name, data, false);
    }

    back() {
      SW.Audio.sfx("uiBack");
      if (this.current === "touchEdit") {
        SW.Controls.cancelTouchEdit();
      }
      const prev = this.stack.pop();
      if (prev) {
        this.current = prev.name;
        this.data = prev.data;
        this.render();
      } else if (this.app.state === "paused") this.resetTo("pause");
      else this.resetTo("main");
    }

    hide() {
      this.visible = false;
      this.root.hidden = true;
      this.root.innerHTML = "";
      this.current = null;
      this.previews = [];
    }

    refresh() {
      if (this.visible) this.render();
    }

    render() {
      const fn = this["render_" + this.current];
      if (!fn) return;
      const scrollEl = this.root.querySelector(".scroll");
      const keep = scrollEl && this.lastRendered === this.current ? scrollEl.scrollTop : 0;
      this.root.className = "screen-" + this.current;
      this.root.innerHTML = fn.call(this, this.data);
      this.lastRendered = this.current;
      const sc = this.root.querySelector(".scroll");
      if (sc && keep) sc.scrollTop = keep;
      this.previews = Array.from(this.root.querySelectorAll("canvas[data-pv]"));
      const after = this["after_" + this.current];
      if (after) after.call(this, this.data);
      const first = this.root.querySelector("[autofocus]") || this.root.querySelector(".btn.primary");
      if (first && !SW.Input.usingTouch) first.focus({ preventScroll: true });
    }

    // Animated canvas previews (outfits, portraits, gallery).
    tick(t) {
      if (!this.visible) return;
      for (const c of this.previews) {
        if (!c.isConnected) continue;
        const r = c.getBoundingClientRect();
        if (r.bottom < 0 || r.top > window.innerHeight) continue;
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        const w = Math.round(r.width * ratio);
        const h = Math.round(r.height * ratio);
        if (c.width !== w || c.height !== h) {
          c.width = w;
          c.height = h;
        }
        const kind = c.dataset.pv;
        if (kind === "outfit") {
          const o = Number(c.dataset.outfit);
          const locked = c.dataset.locked === "1";
          SW.Outfits.preview(c, o, locked ? -1 : Number(c.dataset.acc || -1), c.dataset.anim || "idle", t + o * 0.37, { locked, victory: Number(c.dataset.victory || 0) });
        } else if (kind === "who") {
          const ctx = c.getContext("2d");
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, w, h);
          const g = ctx.createLinearGradient(0, 0, 0, h);
          g.addColorStop(0, c.dataset.bg || "#3a1f5a");
          g.addColorStop(1, "#120d1c");
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
          if (c.dataset.locked === "1") {
            SW.Draw.text(ctx, "?", w / 2, h * 0.62, { size: h * 0.4, align: "center", color: "#3a3048" });
            continue;
          }
          SW.Draw.halftone(ctx, 0, 0, w, h, "rgba(255,255,255,0.05)", 8 * ratio, 1.4 * ratio);
          const list = c.dataset.who.split(",");
          list.forEach((who, i) => {
            const x = list.length === 1 ? w / 2 : w * (0.3 + 0.4 * i);
            SW.storyPortrait(ctx, who, x, h * 0.98, h * (list.length === 1 ? 0.85 : 0.72), t + i, null);
          });
        } else if (kind === "buddy") {
          const ctx = c.getContext("2d");
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, w, h);
          SW.storyPortrait(ctx, c.dataset.who, w / 2, h * 0.96, h * 0.85, t, null);
        }
      }
    }

    // ---------- events ----------
    onClick(e) {
      const el = e.target.closest("[data-act]");
      if (!el || el.disabled) return;
      const act = el.dataset.act;
      if (act !== "noop") SW.Audio.sfx(act === "back" ? "uiBack" : "ui");
      if (this.app.ensureFullscreen) this.app.ensureFullscreen();
      const app = this.app;
      const d = SW.Save.data;
      const id = el.dataset.id;
      switch (act) {
        case "back":
          return this.back();
        case "newGame":
          if (d.campaign.started) return this.show("confirm", { kind: "newGame" });
          return app.newGame();
        case "confirmYes":
          return this.confirmYes();
        case "continue":
          return app.continueGame();
        case "story":
          return this.show("story");
        case "levels":
          return this.show("levels");
        case "level": {
          const i = Number(id);
          if (i + 1 > d.campaign.unlocked) return SW.Audio.sfx("denied");
          return this.show("briefing", { level: i });
        }
        case "startMission":
          return app.launch(this.data.level);
        case "outfits":
          return this.show("outfits", { tab: "suits" });
        case "upgrades":
          return this.show("upgrades");
        case "collection":
          return this.show("collection");
        case "achievements":
          return this.show("achievements");
        case "leaderboard":
          return this.show("leaderboard", {});
        case "options":
          return this.show("options", { tab: "audio" });
        case "credits":
          return app.playCredits();
        case "setTab":
          this.data.tab = el.dataset.tab;
          return this.render();
        case "pickOutfit":
          if (SW.Outfits.select(Number(id))) {
            SW.Audio.sfx("confirm");
            this.render();
          } else SW.Audio.sfx("denied");
          return;
        case "pickAcc":
          if (SW.Outfits.selectAccessory(Number(id))) {
            SW.Audio.sfx("confirm");
            this.render();
          } else SW.Audio.sfx("denied");
          return;
        case "pickVictory":
          if (SW.Outfits.selectVictory(Number(id))) {
            SW.Audio.sfx("confirm");
            this.render();
          } else SW.Audio.sfx("denied");
          return;
        case "cycleOutfit": {
          const list = d.spidey.outfits;
          const i = list.indexOf(d.spidey.outfit);
          const n = list[(i + Number(el.dataset.dir) + list.length) % list.length];
          SW.Outfits.select(n);
          return this.render();
        }
        case "upgrade":
          if (SW.Progression.upgrade(id)) {
            SW.Audio.sfx("levelup");
            SW.Achievements.check();
          } else SW.Audio.sfx("denied");
          return this.render();
        case "respec":
          return this.show("confirm", { kind: "respec" });
        case "playOpening":
          return app.playOpening(() => app.toMenu("story"));
        case "playFinale":
          return app.playFinale(() => app.toMenu("story"));
        case "fullscreen":
          return app.toggleFullscreen();
        case "rebind":
          return this.rebind(el.dataset.action, Number(el.dataset.slot));
        case "clearKey":
          if (!SW.Controls.clearSlot(el.dataset.action, Number(el.dataset.slot))) SW.toast("That action needs at least one key.", "warn");
          return this.render();
        case "resetKeys":
          SW.Controls.resetKeys();
          SW.toast("Controls restored to defaults.");
          return this.render();
        case "touchEdit":
          SW.Controls.startTouchEdit();
          return this.show("touchEdit", {});
        case "touchSave":
          SW.Controls.saveTouchEdit();
          SW.toast("Touch layout saved.");
          return this.back2();
        case "touchCancel":
          SW.Controls.cancelTouchEdit();
          return this.back2();
        case "touchReset":
          SW.Controls.resetTouch();
          SW.toast("Touch layout restored to defaults.");
          return this.render();
        case "touchBigger":
        case "touchSmaller":
          SW.Touch.setSelectedScale(SW.Touch.selectedScale() + (act === "touchBigger" ? 0.1 : -0.1));
          return this.renderTouchBar();
        case "deleteSave":
          return this.show("confirm", { kind: "delete" });
        case "resume":
          return app.resume();
        case "restart":
          return this.show("confirm", { kind: "restart" });
        case "quit":
          return this.show("confirm", { kind: "quit" });
        case "info":
          return this.show("info");
        case "nextMission":
          return app.nextMission();
        case "replay":
          return app.launch(this.data.levelIndex);
        case "toMenu":
          return app.toMenu();
        case "retry":
          return app.launch(this.data.levelIndex);
        case "submitScore":
          return this.submitScore();
        case "submitPending": {
          const pend = d.pendingScore;
          if (!pend) return;
          return this.show("gameover", { pendingOnly: true, entry: pend, levelIndex: pend.levelIndex || 0, runScore: 0, pending: true });
        }
        case "boardFromOver":
          return this.show("leaderboard", { mine: this.data.submitted });
        case "arcade":
          return;
      }
    }

    back2() {
      this.current = null;
      const prev = this.stack.pop();
      if (prev) {
        this.current = prev.name;
        this.data = prev.data;
        this.render();
      } else this.resetTo(this.app.state === "paused" ? "pause" : "main");
    }

    confirmYes() {
      const kind = this.data.kind;
      const app = this.app;
      if (kind === "newGame") {
        SW.Save.resetProgress();
        SW.Save.data.campaign.started = true;
        SW.Save.write();
        return app.newGame(true);
      }
      if (kind === "delete") {
        SW.Save.resetAll();
        app.applySettings();
        SW.toast("All saved progress deleted.");
        return this.resetTo("main");
      }
      if (kind === "respec") {
        SW.Progression.respec();
        SW.toast("Upgrade points refunded.");
        return this.back2();
      }
      if (kind === "restart") return app.restartLevel();
      if (kind === "quit") return app.toMenu();
    }

    onInput(e) {
      const el = e.target;
      const key = el.dataset && el.dataset.setting;
      if (!key) return;
      let v = el.type === "checkbox" ? el.checked : el.type === "range" ? Number(el.value) : el.value;
      this.app.setSetting(key, v);
      const label = el.parentElement.querySelector("b");
      if (label && el.type === "range") label.textContent = key === "camera" ? `${Math.round(v * 100)}%` : key.startsWith("touch") ? `${Math.round(v * 100)}%` : `${Math.round(v * 100)}%`;
    }

    rebind(action, slot) {
      const btn = this.root.querySelector(`[data-act="rebind"][data-action="${action}"][data-slot="${slot}"]`);
      if (btn) {
        btn.classList.add("listening");
        btn.textContent = "Press a key…";
      }
      SW.Controls.rebind(action, slot, (changed, msg) => {
        if (msg) SW.toast(msg, "warn");
        this.render();
      });
    }

    async submitScore() {
      const input = this.root.querySelector("#lb-name");
      const status = this.root.querySelector("#lb-status");
      const btn = this.root.querySelector('[data-act="submitScore"]');
      const name = SW.Leaderboard.cleanName(input ? input.value : "");
      if (!name) {
        status.textContent = "Type a name first.";
        return;
      }
      btn.disabled = true;
      status.textContent = "Sending…";
      try {
        const entry = this.data.entry;
        await SW.Leaderboard.submit(Object.assign({ name }, entry));
        SW.Leaderboard.saveName(name);
        this.data.submitted = { name, score: entry.score };
        SW.Save.data.pendingScore = null;
        SW.Save.write();
        SW.Audio.sfx("confirm");
        this.show("leaderboard", { mine: this.data.submitted });
      } catch (error) {
        btn.disabled = false;
        status.textContent = SW.Leaderboard.explain(error);
        SW.Audio.sfx("denied");
      }
    }

    // Scales the main menu down so it always fits without scrolling.
    after_main() {
      this.fitMain();
      if (!this.fitBound) {
        this.fitBound = true;
        const refit = () => this.current === "main" && this.fitMain();
        window.addEventListener("resize", refit);
        window.addEventListener("orientationchange", () => setTimeout(refit, 250));
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(refit);
      }
    }

    fitMain() {
      const el = this.root.querySelector(".main-menu");
      if (!el) return;
      el.style.transform = "";
      const cs = getComputedStyle(this.root);
      const availH = this.root.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      const availW = this.root.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const scale = Math.min(1, availH / el.offsetHeight, availW / el.offsetWidth);
      if (scale < 1) el.style.transform = `scale(${scale})`;
      // tell the street scene where the menu ends so Spidey stays clear of it
      const r = el.getBoundingClientRect();
      const c = this.app.canvas.getBoundingClientRect();
      if (this.app.menuScene && c.width) this.app.menuScene.menuRight = ((r.right - c.left) / c.width) * SW.VIEW.w;
    }

    after_leaderboard(data) {
      const box = this.root.querySelector("#lb-table");
      if (!box) return;
      SW.Leaderboard.top(10)
        .then((rows) => {
          if (!this.root.contains(box)) return;
          if (!rows.length) {
            box.innerHTML = `<p class="muted center">No scores yet. Be the first web warrior on the board!</p>`;
            return;
          }
          let marked = false;
          box.innerHTML = `<table class="board"><thead><tr><th>#</th><th>Name</th><th>Score</th><th>Levels</th><th>🕷</th><th>Lv</th></tr></thead><tbody>${rows
            .map((r, i) => {
              const mine = !marked && data.mine && r.name === data.mine.name && r.score === data.mine.score;
              if (mine) marked = true;
              return `<tr class="${mine ? "mine" : ""} ${i < 3 ? "top" + (i + 1) : ""}"><td>${i + 1}</td><td>${esc(r.name)}${r.finished ? ' <span class="badge">★</span>' : ""}<small class="muted">${esc(r.outfit)}</small></td><td>${U.fmt(r.score)}</td><td>${r.levels}/20</td><td>${r.symbols}</td><td>${r.spideyLevel}</td></tr>`;
            })
            .join("")}</tbody></table>${data.mine && !marked ? `<p class="muted center">Your score: ${U.fmt(data.mine.score)} (not in the top 10 yet)</p>` : ""}`;
        })
        .catch((error) => {
          if (this.root.contains(box)) box.innerHTML = `<p class="err center">${esc(SW.Leaderboard.explain(error))}</p>`;
        });
    }

    // ---------- shared bits ----------
    header(title, sub, backLabel = "Back") {
      return `<header class="bar"><button class="btn ghost" data-act="back" aria-label="${backLabel}">◀ ${backLabel}</button><h2>${title}</h2>${sub ? `<span class="sub">${sub}</span>` : "<span></span>"}</header>`;
    }

    logo() {
      return `<div class="logo"><span class="spider-badge"><svg viewBox="0 0 40 40" aria-hidden="true"><g fill="#120d1c"><ellipse cx="20" cy="15" rx="4" ry="5"/><ellipse cx="20" cy="25" rx="5" ry="7"/></g><g stroke="#120d1c" stroke-width="2" fill="none" stroke-linecap="round"><path d="M17 13 L9 6 L6 13 M17 16 L7 13 L3 19 M17 22 L8 24 L5 32 M17 26 L11 31 L10 38 M23 13 L31 6 L34 13 M23 16 L33 13 L37 19 M23 22 L32 24 L35 32 M23 26 L29 31 L30 38"/></g></svg></span><div><h1>SPIDEY</h1><h3>WEB WARRIORS</h3></div></div>`;
    }

    // ---------- screens ----------
    render_splash() {
      return `<div class="splash">${this.logo()}<p class="blink">${SW.Input.usingTouch ? "Tap to start" : "Press any key or click to start"}</p><p class="muted small">Plays in full screen. Headphones recommended.</p></div>`;
    }

    render_main() {
      const d = SW.Save.data;
      const t = SW.Progression.totals();
      const canContinue = d.campaign.started;
      const pend = d.pendingScore;
      return `<div class="main-menu">
        ${this.logo()}
        <nav class="menu-list">
          ${canContinue ? `<button class="btn primary" data-act="continue">Continue <small>Level ${Math.min(20, d.campaign.unlocked)} · Lv ${d.spidey.level}</small></button>` : ""}
          <button class="btn ${canContinue ? "" : "primary"}" data-act="newGame">New Game</button>
          <button class="btn" data-act="story">Story Mode <small>${t.cleared}/20</small></button>
          <button class="btn" data-act="levels">Level Select</button>
          <div class="row2">
            <button class="btn" data-act="outfits">Outfits ${d.spidey.newOutfits.length ? '<span class="badge">NEW</span>' : ""}</button>
            <button class="btn" data-act="upgrades">Upgrades ${d.spidey.points ? `<span class="badge">${d.spidey.points}</span>` : ""}</button>
          </div>
          <div class="row2">
            <button class="btn" data-act="collection">Collectibles <small>${t.symbols}/60</small></button>
            <button class="btn" data-act="achievements">Achievements <small>${SW.Achievements.count()}/${SW.Achievements.LIST.length}</small></button>
          </div>
          <div class="row2">
            <button class="btn" data-act="leaderboard">Leaderboard ${pend ? '<span class="badge">!</span>' : ""}</button>
            <button class="btn" data-act="options">Options</button>
          </div>
          <div class="row2">
            <button class="btn ghost" data-act="credits">Credits</button>
            <a class="btn ghost arcade-link" href="../../index.html">◀ Arcade</a>
          </div>
        </nav>
        <p class="disclaimer">A non-commercial fan game. Story, dialogue, levels and art are original.</p>
      </div>`;
    }

    render_confirm(d) {
      const text = {
        newGame: ["Start a new game?", "This erases your story progress, outfits, upgrades and collectibles. Achievements and settings are kept."],
        delete: ["Delete all saved data?", "Everything is erased: progress, outfits, upgrades, collectibles, achievements and settings. This can't be undone."],
        respec: ["Refund all upgrades?", "Every upgrade point comes back so you can spend them again."],
        restart: ["Restart this level?", "You'll lose progress made since the level started. Spider symbols you've found stay found."],
        quit: ["Quit to the main menu?", "Progress in this level will be lost. Spider symbols you've found stay found."],
      }[d.kind];
      return `<div class="modal"><div class="panel narrow center"><h2>${text[0]}</h2><p>${text[1]}</p><div class="actions"><button class="btn danger" data-act="confirmYes">Yes</button><button class="btn" data-act="back" autofocus>No</button></div></div></div>`;
    }

    render_story() {
      const d = SW.Save.data;
      const next = Math.min(19, d.levels.findIndex((l) => !l.cleared) === -1 ? 19 : d.levels.findIndex((l) => !l.cleared));
      const L = SW.LEVELS[next];
      const t = SW.Progression.totals();
      const pct = Math.round((t.cleared / 20) * 100);
      return `${this.header("Story Mode", `${t.cleared}/20 missions complete`)}
      <div class="scroll"><div class="panel">
        <div class="progress"><span style="width:${pct}%"></span></div>
        <p class="muted small">Campaign ${pct}% complete · Spidey level ${d.spidey.level} · ${t.symbols}/60 Spider symbols</p>
        <div class="story-next">
          <canvas data-pv="who" data-who="${L.buddy ? "spidey," + L.buddy : "spidey"}" class="art-pv"></canvas>
          <div>
            <h3>${d.campaign.finished ? "Campaign complete! Replay any mission:" : "Next mission"}</h3>
            <h2 class="lvl-title">Level ${L.number}: ${esc(L.name)}</h2>
            <p class="muted">${esc(L.location)}${L.buddy ? ` · Team-up with <b>${esc(SW.BUDDIES[L.buddy].name)}</b>` : " · Solo mission"}</p>
            <p>${esc(L.objective)}</p>
            <div class="actions left">
              <button class="btn primary" data-act="level" data-id="${next}">${d.levels[next].cleared ? "Replay" : "Start"} Mission ▶</button>
              <button class="btn" data-act="playOpening">Replay Opening</button>
              ${d.campaign.finished ? '<button class="btn" data-act="playFinale">Replay Finale</button>' : ""}
            </div>
          </div>
        </div>
      </div></div>`;
    }

    render_levels() {
      const d = SW.Save.data;
      return `${this.header("Level Select", `${d.levels.filter((l) => l.cleared).length}/20 cleared`)}
      <div class="scroll"><div class="lvl-grid">${SW.LEVELS.map((L, i) => {
        const s = d.levels[i];
        const locked = i + 1 > d.campaign.unlocked;
        const theme = SW.THEMES[L.theme].sky[1];
        const syms = s.symbols.map((g) => `<i class="sym ${g ? "on" : ""}"></i>`).join("");
        return `<button class="lvl-card ${locked ? "locked" : ""} ${s.cleared ? "done" : ""}" style="--theme:${theme}" data-act="level" data-id="${i}" ${locked ? 'aria-disabled="true"' : ""}>
          <span class="num">${locked ? "🔒" : i + 1}</span>
          <span class="name">${locked ? "Locked" : esc(L.name)}</span>
          <span class="loc">${locked ? "Clear the previous level to unlock" : esc(L.location)}</span>
          ${locked ? "" : `<span class="tags">${L.buddy ? `<em class="buddy-tag">+ ${esc(SW.BUDDIES[L.buddy].name)}</em>` : '<em class="solo-tag">Solo</em>'}${L.boss ? '<em class="boss-tag">BOSS</em>' : ""}</span>
          <span class="meta"><span class="stars">${stars(s.stars)}</span><span class="syms">${syms}</span><span class="best">${s.best ? U.fmt(s.best) : "—"}</span></span>`}
        </button>`;
      }).join("")}</div></div>`;
    }

    render_briefing(d) {
      const L = SW.LEVELS[d.level];
      const S = SW.Save.data;
      const s = S.levels[d.level];
      const sp = S.spidey;
      const o = SW.Outfits.OUTFITS[sp.outfit];
      const sub = SW.BOSSES[L.sub];
      const boss = L.boss ? SW.BOSSES[L.boss] : null;
      return `${this.header(`Level ${L.number}`, esc(L.location))}
      <div class="scroll"><div class="brief">
        <div class="panel">
          <h2 class="lvl-title">${esc(L.name)}</h2>
          <p>${esc(L.objective)}</p>
          <ul class="facts">
            <li><b>Mission:</b> ${L.buddy ? `Spidey with ${esc(SW.BUDDIES[L.buddy].name)}` : "Spidey solo mission"}</li>
            <li><b>Sub-boss:</b> ${s.cleared || S.stats.subBosses.includes(L.sub) ? esc(sub.name) : "???"}</li>
            ${boss ? `<li><b>Boss:</b> ${s.cleared ? esc(boss.name) : "???"}</li>` : ""}
            <li><b>Spider symbols:</b> ${s.symbols.filter(Boolean).length}/3 · <b>Best:</b> ${s.best ? U.fmt(s.best) : "—"} · ${stars(s.stars)}</li>
          </ul>
          ${L.buddy ? `<div class="buddy-card"><canvas data-pv="buddy" data-who="${L.buddy}"></canvas><p><b>${esc(SW.BUDDIES[L.buddy].name)}</b> fights alongside you. Fill Team Energy and press <b>${esc(SW.formatHint("[teamup]"))}</b> for a team-up attack!</p></div>` : ""}
        </div>
        <div class="panel outfit-pick">
          <h3>Choose your suit</h3>
          <div class="carousel">
            <button class="btn ghost" data-act="cycleOutfit" data-dir="-1" aria-label="Previous suit">◀</button>
            <canvas data-pv="outfit" data-outfit="${sp.outfit}" data-acc="${sp.accessory}" class="pv-big"></canvas>
            <button class="btn ghost" data-act="cycleOutfit" data-dir="1" aria-label="Next suit">▶</button>
          </div>
          <p class="center"><b>${esc(o.name)}</b><br><small class="muted">${esc(o.desc)} · ${sp.outfits.length}/20 unlocked</small></p>
          <div class="actions"><button class="btn primary" data-act="startMission" autofocus>Start Mission ▶</button><button class="btn" data-act="outfits">All Outfits</button><button class="btn" data-act="upgrades">Upgrades ${sp.points ? `<span class="badge">${sp.points}</span>` : ""}</button></div>
        </div>
      </div></div>`;
    }

    render_outfits(d) {
      const S = SW.Save.data.spidey;
      const tab = d.tab || "suits";
      const tabs = [["suits", "Suits"], ["acc", "Accessories"], ["victory", "Victory Poses"]].map(([k, n]) => `<button class="tab ${k === tab ? "on" : ""}" data-act="setTab" data-tab="${k}">${n}</button>`).join("");
      let body = "";
      if (tab === "suits") {
        body = `<div class="outfit-grid">${SW.Outfits.OUTFITS.map((o, i) => {
          const un = S.outfits.includes(i);
          return `<button class="outfit ${S.outfit === i ? "on" : ""} ${un ? "" : "locked"}" data-act="pickOutfit" data-id="${i}">
            <canvas data-pv="outfit" data-outfit="${i}" data-acc="${S.accessory}" data-locked="${un ? 0 : 1}"></canvas>
            <b>${un ? esc(o.name) : "Locked"}</b><small>${un ? (S.newOutfits.includes(i) ? '<span class="badge">NEW</span>' : esc(o.desc)) : `Clear Level ${i} to unlock`}</small></button>`;
        }).join("")}</div>`;
      } else if (tab === "acc") {
        body = `<p class="muted small">Accessories are won by finding all three Spider symbols in odd-numbered levels. They're cosmetic.</p><div class="outfit-grid">
          <button class="outfit ${S.accessory === -1 ? "on" : ""}" data-act="pickAcc" data-id="-1"><canvas data-pv="outfit" data-outfit="${S.outfit}" data-acc="-1"></canvas><b>None</b><small>Just the suit</small></button>
          ${SW.Outfits.ACCESSORIES.map((a, i) => {
            const un = S.accessories.includes(i);
            return `<button class="outfit ${S.accessory === i ? "on" : ""} ${un ? "" : "locked"}" data-act="pickAcc" data-id="${i}"><canvas data-pv="outfit" data-outfit="${S.outfit}" data-acc="${i}" data-locked="${un ? 0 : 1}"></canvas><b>${un ? esc(a.name) : "Locked"}</b><small>${un ? esc(a.desc) : `All 3 symbols in Level ${i * 2 + 1}`}</small></button>`;
          }).join("")}</div>`;
      } else {
        body = `<p class="muted small">Victory poses are won by finding all three Spider symbols in even-numbered levels.</p><div class="outfit-grid">${SW.Outfits.VICTORIES.map((v, i) => {
          const un = S.victories.includes(i);
          return `<button class="outfit ${S.victory === i ? "on" : ""} ${un ? "" : "locked"}" data-act="pickVictory" data-id="${i}"><canvas data-pv="outfit" data-outfit="${S.outfit}" data-acc="${S.accessory}" data-anim="victory" data-victory="${i}" data-locked="${un ? 0 : 1}"></canvas><b>${un ? esc(v.name) : "Locked"}</b><small>${un ? "" : `All 3 symbols in Level ${i * 2}`}</small></button>`;
        }).join("")}</div>`;
      }
      if (S.newOutfits.length && tab === "suits") setTimeout(() => {
        S.newOutfits = [];
        SW.Save.write();
      }, 50);
      return `${this.header("Outfits", `${S.outfits.length}/20 suits`)}<div class="tabs">${tabs}</div><div class="scroll">${body}</div>`;
    }

    render_upgrades() {
      const S = SW.Save.data.spidey;
      const P = SW.Progression;
      const st = P.stats();
      const vals = { health: `${st.maxHp} HP`, web: `${st.maxWeb}`, webDmg: `×${st.webDmg.toFixed(2)}`, attack: `×${st.atk.toFixed(2)}`, combo: `+${Math.round(st.combo * 100)}%/hit`, swing: `×${st.swing.toFixed(2)}`, recharge: `×${st.recharge.toFixed(2)}`, dodge: `${st.dodgeCD.toFixed(2)}s`, special: `×${st.special.toFixed(2)}`, team: `×${st.team.toFixed(2)}` };
      return `${this.header("Character Upgrades", `${S.points} point${S.points === 1 ? "" : "s"} to spend`)}
      <div class="scroll"><div class="panel">
        <div class="lvl-row"><span class="lv-badge">LV ${S.level}</span><div class="progress"><span style="width:${Math.round(P.xpFrac() * 100)}%"></span></div><small class="muted">${S.level >= 30 ? "MAX LEVEL" : `${U.fmt(S.xp)} / ${U.fmt(P.xpFor(S.level))} XP`}</small></div>
        <p class="muted small">Each level-up gives 2 points and raises health and web energy a little. Clearing a level for the first time always levels you up.</p>
      </div>
      <div class="up-grid">${P.UPGRADES.map((u) => {
        const r = S.upgrades[u.id];
        const can = P.canUpgrade(u.id);
        return `<div class="up"><div class="up-ico" style="--c:${u.color}">${ICONS[u.icon] || "★"}</div><div class="up-body"><b>${esc(u.name)}</b><small>${esc(u.desc)}</small><div class="pips">${[0, 1, 2, 3, 4].map((i) => `<i class="${i < r ? "on" : ""}"></i>`).join("")}</div><small class="muted">Now: ${vals[u.id]}</small></div>
          <button class="btn small ${can ? "primary" : ""}" data-act="upgrade" data-id="${u.id}" ${can ? "" : "disabled"}>${r >= 5 ? "MAX" : `+1 (${P.cost(r)})`}</button></div>`;
      }).join("")}</div>
      <div class="actions"><button class="btn ghost" data-act="respec">Refund points</button></div></div>`;
    }

    render_collection() {
      const d = SW.Save.data;
      const t = SW.Progression.totals();
      const st = d.stats;
      const rows = SW.LEVELS.map((L, i) => {
        const l = d.levels[i];
        return `<tr><td>${i + 1}</td><td>${esc(L.name)}</td><td class="syms">${l.symbols.map((g) => `<i class="sym ${g ? "on" : ""}"></i>`).join("")}</td><td>${l.tokensTotal ? `${l.tokens}/${l.tokensTotal}` : "—"}</td><td>${l.prize ? "🎁" : ""}</td></tr>`;
      }).join("");
      const art = SW.LEVELS.map((L, i) => {
        const un = d.seen.art.includes(i);
        const who = ART[i];
        return `<figure class="art ${un ? "" : "locked"}"><canvas data-pv="who" data-who="${who.who}" data-bg="${SW.THEMES[L.theme].sky[1]}" data-locked="${un ? 0 : 1}"></canvas><figcaption>${un ? esc(who.title) : `Find all 3 symbols in Level ${i + 1}`}</figcaption></figure>`;
      }).join("");
      return `${this.header("Collectibles", `${t.symbols}/60 Spider symbols`)}
      <div class="scroll">
        <div class="panel stat-row">
          <div><b>${t.symbols}/60</b><small>Spider symbols</small></div>
          <div><b>${U.fmt(st.tokens)}</b><small>Web tokens collected</small></div>
          <div><b>${st.secrets}</b><small>Secrets found</small></div>
          <div><b>${t.prizes}/20</b><small>Prizes won</small></div>
          <div><b>${t.stars}/60</b><small>Stars</small></div>
        </div>
        <div class="panel"><h3>Tracker</h3><table class="board"><thead><tr><th>#</th><th>Level</th><th>Symbols</th><th>Best tokens</th><th>Prize</th></tr></thead><tbody>${rows}</tbody></table></div>
        <div class="panel"><h3>Art Gallery</h3><div class="art-grid">${art}</div></div>
      </div>`;
    }

    render_achievements() {
      const got = SW.Save.data.achievements;
      return `${this.header("Achievements", `${SW.Achievements.count()}/${SW.Achievements.LIST.length}`)}<div class="scroll"><div class="ach-grid">${SW.Achievements.LIST.map((a) => `<div class="ach ${got[a.id] ? "on" : ""}"><span class="ico">${got[a.id] ? "🏆" : "🔒"}</span><div><b>${esc(a.name)}</b><small>${esc(a.desc)}</small></div></div>`).join("")}</div></div>`;
    }

    render_leaderboard(d) {
      const pending = SW.Save.data.pendingScore;
      return `${this.header("Leaderboard", "Top 10 campaign scores")}
      <div class="scroll"><div class="panel board-panel">
        <div id="lb-table"><p class="muted center">Loading…</p></div>
        ${pending && !d.mine ? `<div class="submit-box"><p>You have an unsubmitted score: <b>${U.fmt(pending.score)}</b></p><button class="btn primary" data-act="submitPending">Submit it</button></div>` : ""}
        <p class="muted small center">A campaign score is the best score from every level you've played. Submit it from the Game Over screen (where the run you just played is added) or after beating the game.</p>
      </div></div>`;
    }

    render_options(d) {
      const s = SW.Save.data.settings;
      const tab = d.tab || "audio";
      const tabs = [["audio", "Audio"], ["video", "Display"], ["controls", "Controls"], ["touch", "Touch"], ["data", "Data"]].map(([k, n]) => `<button class="tab ${k === tab ? "on" : ""}" data-act="setTab" data-tab="${k}">${n}</button>`).join("");
      const range = (key, label, val, min = 0, max = 1, step = 0.05) => `<label class="setting"><span>${label}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${val}" data-setting="${key}"><b>${Math.round(val * 100)}%</b></label>`;
      const check = (key, label, val) => `<label class="setting check"><span>${label}</span><input type="checkbox" data-setting="${key}" ${val ? "checked" : ""}></label>`;
      let body = "";
      if (tab === "audio") {
        body = range("master", "Master volume", s.master) + range("music", "Music volume", s.music) + range("sfx", "Sound effects volume", s.sfx) + `<p class="muted small">Add your own music and sound effects in the audio folder (see audio/README.txt). MP3, OGG and WAV work.</p>`;
      } else if (tab === "video") {
        const fs = !!(document.fullscreenElement || document.webkitFullscreenElement);
        body = `<label class="setting"><span>Full screen</span><button class="btn small" data-act="fullscreen">${fs ? "Exit full screen" : "Enter full screen"}</button></label>
          <label class="setting"><span>Graphics quality</span><select data-setting="quality">${["high", "medium", "low"].map((q) => `<option value="${q}" ${s.quality === q ? "selected" : ""}>${q[0].toUpperCase() + q.slice(1)}</option>`).join("")}</select></label>
          ${range("camera", "Camera sensitivity", s.camera, 0.2, 2, 0.1)}
          ${check("shake", "Screen shake", s.shake)}${check("vibration", "Vibration (supported phones)", s.vibration)}${check("hints", "Show tutorial hints", s.hints)}${check("pauseOnBlur", "Pause when the game loses focus", s.pauseOnBlur)}${check("showFps", "Show frame rate", s.showFps)}`;
      } else if (tab === "controls") {
        const k = s.keys;
        body = `<p class="muted small">Click a key slot, then press the new key. Esc cancels. Right-hand ✕ clears a slot.</p><table class="keys">${SW.Input.ACTIONS.map((a) => `<tr><td>${SW.Input.LABELS[a]}</td>${[0, 1].map((i) => `<td><button class="btn small key" data-act="rebind" data-action="${a}" data-slot="${i}">${SW.Input.keyName(k[a][i])}</button>${k[a][i] ? `<button class="x" data-act="clearKey" data-action="${a}" data-slot="${i}" aria-label="Clear">✕</button>` : ""}</td>`).join("")}</tr>`).join("")}</table>
          <p class="muted small">Gamepad: A jump, X attack, Y web, RB/RT swing, B dodge, LB special, LT team-up, Start pause.</p>
          <button class="btn" data-act="resetKeys">Restore default controls</button>`;
      } else if (tab === "touch") {
        body = `${range("touchSize", "Button size", s.touch.size, 0.6, 1.6, 0.05)}${range("touchOpacity", "Button transparency", s.touch.opacity, 0.2, 1, 0.05)}${check("touchForce", "Always show touch controls", s.touch.forceShow)}
          <p class="muted small">Drag each button where you like it and resize them one by one in the layout editor.</p>
          <div class="actions left"><button class="btn primary" data-act="touchEdit">Edit touch layout</button><button class="btn" data-act="touchReset">Restore default layout</button></div>`;
      } else {
        body = `<p>Your progress saves automatically in this browser after levels, outfit unlocks, Spider symbols, upgrades and settings changes.</p>
          <p class="muted small">Clearing browser data for this site erases your save.</p>
          <button class="btn danger" data-act="deleteSave">Delete saved progress…</button>`;
      }
      return `${this.header("Options")}<div class="tabs">${tabs}</div><div class="scroll"><div class="panel settings">${body}</div></div>`;
    }

    render_touchEdit() {
      return `<div class="touch-edit-bar" id="touch-bar"></div>`;
    }

    after_touchEdit() {
      SW.Touch.onSelect = () => this.renderTouchBar();
      this.renderTouchBar();
    }

    renderTouchBar() {
      const bar = this.root.querySelector("#touch-bar");
      if (!bar) return;
      const sel = SW.Touch.selected;
      bar.innerHTML = `<span><b>Drag</b> buttons to move them. Tap one to select it.</span>
        <span class="sel">Selected: <b>${esc(sel || "—")}</b> <button class="btn small" data-act="touchSmaller">−</button> ${Math.round(SW.Touch.selectedScale() * 100)}% <button class="btn small" data-act="touchBigger">+</button></span>
        <span><button class="btn small" data-act="touchReset">Defaults</button> <button class="btn small ghost" data-act="touchCancel">Cancel</button> <button class="btn small primary" data-act="touchSave">Save</button></span>`;
    }

    render_pause() {
      const w = this.app.world;
      const L = w ? SW.LEVELS[w.levelIndex] : null;
      return `<div class="modal"><div class="panel narrow center pause">
        <h2>PAUSED</h2>
        ${L ? `<p class="muted">Level ${L.number}: ${esc(L.name)}<br>${esc(w.objective || "")}</p>` : ""}
        <nav class="menu-list">
          <button class="btn primary" data-act="resume" autofocus>Resume</button>
          <button class="btn" data-act="info">Character Info</button>
          <button class="btn" data-act="options">Options</button>
          <button class="btn" data-act="restart">Restart Level</button>
          <button class="btn ghost" data-act="quit">Quit to Menu</button>
        </nav></div></div>`;
    }

    render_info() {
      const S = SW.Save.data.spidey;
      const st = SW.Progression.stats();
      const w = this.app.world;
      const p = w && w.player;
      const legend = SW.Controls.legend();
      return `${this.header("Character Info")}
      <div class="scroll"><div class="info-grid">
        <div class="panel center"><canvas data-pv="outfit" data-outfit="${S.outfit}" data-acc="${S.accessory}" class="pv-big"></canvas>
          <h3>Spidey · Level ${S.level}</h3><p class="muted small">${esc(SW.Outfits.OUTFITS[S.outfit].name)}</p>
          <div class="progress"><span style="width:${Math.round(SW.Progression.xpFrac() * 100)}%"></span></div>
          ${p ? `<p class="small">Health ${Math.ceil(p.hp)}/${p.maxHp} · Web ${Math.round(p.web)}/${p.maxWeb} · Spider Power ${Math.round(p.power)}%</p>` : ""}
        </div>
        <div class="panel"><h3>Stats</h3><ul class="facts">
          <li>Max health: <b>${st.maxHp}</b></li><li>Web energy: <b>${st.maxWeb}</b></li><li>Attack: <b>×${st.atk.toFixed(2)}</b></li><li>Web damage: <b>×${st.webDmg.toFixed(2)}</b></li><li>Combo bonus: <b>+${Math.round(st.combo * 100)}% per hit</b></li><li>Swing power: <b>×${st.swing.toFixed(2)}</b></li><li>Web recharge: <b>×${st.recharge.toFixed(2)}</b></li><li>Dodge cooldown: <b>${st.dodgeCD.toFixed(2)}s</b></li><li>Special: <b>×${st.special.toFixed(2)}</b></li><li>Team-up: <b>×${st.team.toFixed(2)}</b></li>
        </ul></div>
        <div class="panel"><h3>Controls</h3><table class="keys small">${legend.map((l) => `<tr><td>${esc(l.label)}</td><td><b>${esc(l.keys)}</b></td></tr>`).join("")}</table>
          <p class="muted small">Specials (Spider Power full): on the ground = Web Nova · ground + Down = Web Trap · in the air = Spinning Web Storm · air + Down = Aerial Web Combo.</p></div>
      </div></div>`;
    }

    render_results(d) {
      const r = d.results;
      const o = d.out;
      const L = SW.LEVELS[r.levelIndex];
      const next = r.levelIndex < 19 ? SW.LEVELS[r.levelIndex + 1] : null;
      return `<div class="modal"><div class="panel results">
        <h1>MISSION COMPLETE!</h1>
        <h3>Level ${L.number}: ${esc(L.name)}</h3>
        <div class="stars big">${stars(o.stars)}</div>
        <div class="res-grid">
          <div><small>Score</small><b>${U.fmt(r.score)}</b></div>
          <div><small>Time</small><b>${U.time(r.time)}</b></div>
          <div><small>Web tokens</small><b>${r.tokens}/${r.tokensTotal}</b></div>
          <div><small>Spider symbols</small><b>${r.symbols.filter(Boolean).length}/3</b></div>
          <div><small>Enemies</small><b>${r.kills}</b></div>
          <div><small>Best combo</small><b>${r.bestCombo}</b></div>
          <div><small>XP earned</small><b>+${U.fmt(o.xp)}</b></div>
          <div><small>Spidey level</small><b>${SW.Save.data.spidey.level}${o.levelsGained ? ` <span class="ok">▲${o.levelsGained}</span>` : ""}</b></div>
        </div>
        <p class="small muted">Bonuses: completion ${U.fmt(r.completion)} · time ${U.fmt(r.timeBonus)} · tokens ${U.fmt(r.tokenBonus)} · ${r.perfect ? `perfect ${U.fmt(r.perfectBonus)}` : "no perfect bonus"}</p>
        ${o.outfit >= 0 ? `<div class="unlock-row"><canvas data-pv="outfit" data-outfit="${o.outfit}"></canvas><p class="unlock">NEW SUIT UNLOCKED!<br><b>${esc(SW.Outfits.OUTFITS[o.outfit].name)}</b></p></div>` : ""}
        ${o.prize ? `<p class="unlock">🎁 Spider symbol prize: +${o.prize.xp} XP, art${o.prize.accessory >= 0 ? `, ${esc(SW.Outfits.ACCESSORIES[o.prize.accessory].name)}` : ""}${o.prize.victory >= 0 ? `, ${esc(SW.Outfits.VICTORIES[o.prize.victory].name)} pose` : ""}</p>` : ""}
        ${o.levelsGained ? `<p class="unlock">LEVEL UP! You have ${SW.Save.data.spidey.points} upgrade points.</p>` : ""}
        ${next ? `<p class="muted small">Next: Level ${next.number}, ${esc(next.name)} · ${esc(next.location)}</p>` : ""}
        <div class="actions">
          ${next ? '<button class="btn primary" data-act="nextMission" autofocus>Next Mission ▶</button>' : ""}
          <button class="btn" data-act="upgrades">Upgrades ${SW.Save.data.spidey.points ? `<span class="badge">${SW.Save.data.spidey.points}</span>` : ""}</button>
          <button class="btn" data-act="outfits">Outfits</button>
          <button class="btn" data-act="replay">Replay</button>
          <button class="btn" data-act="levels">Level Select</button>
          <button class="btn ghost" data-act="toMenu">Main Menu</button>
        </div></div></div>`;
    }

    submitBox(d, label) {
      const name = SW.Leaderboard.loadName();
      if (d.submitted) return `<p class="ok">Submitted as ${esc(d.submitted.name)}!</p>`;
      if (d.entry.score <= 0) return `<p class="muted">Score some points to get on the leaderboard!</p>`;
      return `<label for="lb-name">${label}</label>
        <div class="row2 tight"><input id="lb-name" maxlength="16" autocomplete="nickname" value="${esc(name)}" placeholder="Your name"><button class="btn primary" data-act="submitScore">Submit</button></div>
        <p id="lb-status" class="muted small" role="status"></p>`;
    }

    render_gameover(d) {
      const L = SW.LEVELS[d.levelIndex];
      return `<div class="modal"><div class="panel narrow gameover">
        <h1>${d.pendingOnly ? "SUBMIT SCORE" : "GAME OVER"}</h1>
        ${d.pendingOnly ? "" : `<p>Level ${L.number}: ${esc(L.name)}</p><p class="score">${U.fmt(d.runScore)} <small>points this run</small></p>`}
        <div class="submit-box">
          <p>Campaign score for the leaderboard: <b>${U.fmt(d.entry.score)}</b><br><small class="muted">Best score from every level${d.pendingOnly ? "" : " + this run"}</small></p>
          ${this.submitBox(d, "Your name")}
        </div>
        <nav class="menu-list">
          <button class="btn" data-act="boardFromOver">View Leaderboard</button>
          ${d.pendingOnly ? "" : '<button class="btn primary" data-act="retry">Try Again</button>'}
          <button class="btn ghost" data-act="toMenu">Main Menu</button>
        </nav></div></div>`;
    }

    render_finalscore(d) {
      return `<div class="modal"><div class="panel narrow gameover">
        <h1>CAMPAIGN COMPLETE!</h1>
        <p>The Sinister Six are wrapped up and New York is safe again.</p>
        <p class="score">${U.fmt(d.entry.score)} <small>campaign score</small></p>
        <div class="submit-box">${this.submitBox(d, "Add your name to the leaderboard")}</div>
        <nav class="menu-list"><button class="btn" data-act="boardFromOver">View Leaderboard</button><button class="btn primary" data-act="credits">Watch Credits</button><button class="btn ghost" data-act="toMenu">Main Menu</button></nav></div></div>`;
    }

    render_credits() {
      return `<div class="credits"><div class="roll">${SW.STORY.CREDITS.map(([a, b]) => `<div class="credit"><h3>${esc(a)}</h3>${b ? `<p>${esc(b)}</p>` : ""}</div>`).join("")}</div></div><button class="btn ghost credits-skip" data-act="toMenu">Skip ▶▶</button>`;
    }
  }

  // Art gallery: one illustration per level.
  const ART = [
    { who: "spidey,rhino", title: "Rhino Charges Midtown" },
    { who: "punisher,shocker", title: "Night at the Navy Yard" },
    { who: "vulture", title: "Wings Over Manhattan" },
    { who: "tinkerer", title: "The Tinkerer's Workshop" },
    { who: "torch,negative", title: "Fire and Shadow" },
    { who: "sandman", title: "The Living Sandstorm" },
    { who: "blackcat,morbius", title: "A Cat Among Vampires" },
    { who: "mysterio", title: "Curtain Call" },
    { who: "spot", title: "Holes in Reality" },
    { who: "deadpool,prowler", title: "Carnival of Chaos" },
    { who: "kraven,tombstone", title: "The Hunt Begins" },
    { who: "miles,hammerhead", title: "Brooklyn's Finest" },
    { who: "electro", title: "Shock to the System" },
    { who: "boomerang", title: "The Big Score" },
    { who: "venom,beetle", title: "Agent in Black" },
    { who: "venomVillain", title: "We Are Venom" },
    { who: "gwen,dpvariant", title: "Ghosts in the City" },
    { who: "goblin", title: "Goblin's Revenge" },
    { who: "daredevil,kingpin", title: "Devil's Deal" },
    { who: "spidey,docock", title: "The Final Web" },
  ];

  const ICONS = { heart: "❤", web: "🕸", shot: "💧", fist: "👊", combo: "✦", swing: "↝", recharge: "⟳", dodge: "💨", special: "✸", team: "🤝" };

  SW.Menus = Menus;
})(window.SW);
