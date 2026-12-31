// All DOM UI: screens (menus, results, game over, settings, upgrades, leaderboard), the in-game HUD,
// captions and title cards, floating combat text and enemy health bars.
import * as THREE from 'three';
import { UPGRADES, CATEGORIES, upgradeCost, LEVEL_COUNT } from './progression.js';
import { fetchTop, submitScore, fetchRank, explain, cleanName, NAME_MAX, leaderboardConfigured } from './leaderboard.js';
import { CREDITS } from './story.js';
import { fmtNum, fmtTime, escapeHtml, clamp } from './utils.js';
import { PRESETS, activePreset } from './config.js';

const $ = (id) => document.getElementById(id);
const _p = new THREE.Vector3();
// The box around several elements. The message area is much wider than what it shows.
function bounds(els) {
  let b = null;
  for (const el of els) {
    const r = el.getBoundingClientRect();
    if (!b) b = { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    else { b.left = Math.min(b.left, r.left); b.right = Math.max(b.right, r.right); b.top = Math.min(b.top, r.top); b.bottom = Math.max(b.bottom, r.bottom); }
  }
  return b;
}
const GRAPHICS = Object.keys(PRESETS.low); // the settings that belong to a preset

export class UI {
  constructor(game) {
    this.game = game;
    this.screens = $('screens');
    this.hud = $('hud');
    this.floaterHost = $('hud-floaters');
    this.fades = ['.hud-tl', '.hud-score', '.hud-combo', '.hud-counts', '.hud-objective', '.target-bar', '.boss-bar', '.hud-messages', '#corner']
      .map((q) => ({ el: document.querySelector(q), rect: null, on: false }));
    for (const f of this.fades) if (f.el.id !== 'corner') f.el.classList.add('fades');
    this.barHost = $('hud-enemy-bars');
    this.floaters = [];
    this.bars = new Map();
    this.marks = [];
    this.current = null;
    this.lastHp = 1;
    this.lastBoss = 1;
    this.fpsT = 0; this.fpsN = 0;
    this.targetT = 0;
    this.lastTarget = null;
    this.screens.addEventListener('mouseover', (e) => { if (e.target.closest('button:not([disabled])')) this.game.audio.sfx('uiHover'); });
  }

  // ---------------------------------------------------------------- screen helpers
  show(name, html, cls = '') {
    this.current = name;
    this.screens.innerHTML = `<div class="screen ${cls}" data-screen="${name}">${html}</div>`;
    this.screens.classList.add('open');
    const first = this.screens.querySelector('[autofocus], button:not([disabled])');
    if (first && !this.game.controls.usingTouch) first.focus({ preventScroll: true });
    return this.screens.firstElementChild;
  }
  hide() {
    this.current = null;
    this.screens.innerHTML = '';
    this.screens.classList.remove('open');
  }
  // Esc, Tab or Start on a page: one page back, never straight into the game.
  back() {
    const t = this.game.controls.touchUI;
    if (t && t.editing) return t.endEdit(false);
    const b = this.screens.querySelector('[data-a="back"], [data-a="no"]');
    if (b) b.click();
  }
  // The loading screen. ask: a question for the player with Try again and, if canLeave, a way back.
  // Resolves to 'retry' or 'leave'. Without a question it resolves only when the player leaves.
  loading(title) {
    $('loading').classList.remove('hidden');
    $('load-text').textContent = title;
    $('load-fill').style.width = '0%';
    $('load-retry').hidden = $('load-leave').hidden = true;
  }
  loadingShare(v) { $('load-fill').style.width = `${Math.round(v * 100)}%`; }
  loadingDone() { $('loading').classList.add('hidden'); }
  loadingAsk({ text = null, canLeave = true } = {}) {
    if (text) $('load-text').textContent = text;
    $('load-retry').hidden = !text;
    $('load-leave').hidden = !canLeave;
    if (text && !this.game.controls.usingTouch) $('load-retry').focus({ preventScroll: true });
    return new Promise((done) => {
      $('load-retry').onclick = () => { this.game.audio.sfx('ui'); done('retry'); };
      $('load-leave').onclick = () => { this.game.audio.sfx('uiBack'); done('leave'); };
    });
  }
  bind(root, actions) {
    root.querySelectorAll('[data-a]').forEach((el) => {
      el.addEventListener('click', (e) => {
        const a = el.dataset.a;
        if (actions[a]) {
          this.game.audio.sfx(a === 'back' ? 'uiBack' : 'ui');
          actions[a](el, e);
        }
      });
    });
  }
  setHud(on) {
    this.hudOn = on;
    this.hud.classList.toggle('hidden', !on);
    this.corner();
    this.refreshTouch();
  }
  // Touch controls show during play on touch screens, or always if the player chose that.
  refreshTouch() {
    const t = this.game.controls.touchUI;
    if (!t || t.editing) return;
    const show = !!this.hudOn && t.wanted;
    $('touch').classList.toggle('hidden', !show);
    this.hud.classList.toggle('touch-on', show);
    document.body.classList.toggle('touch-on', show);
    if (show) t.apply();
  }

  // ---------------------------------------------------------------- main menu
  mainMenu() {
    const g = this.game, save = g.save.data;
    const camp = save.campaign;
    const root = this.show('menu', `
      <div class="menu-layout">
        <div class="title-block left">
          <div class="title-kanji">最後の侍</div>
          <h1 class="game-title">THE LAST <span>SAMURAI</span></h1>
        </div>
        <nav class="menu-list">
          <button class="btn" data-a="continue" ${camp ? '' : 'disabled'}>Continue${camp ? `<small>Chapter ${camp.level} · ${fmtNum(camp.score)} pts</small>` : ''}</button>
          <button class="btn" data-a="new">New Game</button>
          <button class="btn" data-a="levels">Level Select</button>
          <button class="btn" data-a="upgrades">Upgrades</button>
          <button class="btn" data-a="leaderboard">Leaderboard</button>
          <button class="btn" data-a="settings">Settings</button>
          <button class="btn" data-a="howto">How to Play</button>
          <button class="btn" data-a="credits">Credits</button>
          <a class="btn ghost" href="../../index.html">Back to Gaby's Arcade</a>
        </nav>
        <div class="menu-footer">
          <span>◎ ${fmtNum(save.coins)} coins</span><span>⛓ ${save.steel} steel</span><span>📜 ${g.save.foundCount()} found</span>
        </div>
      </div>`, 'menu-screen');
    this.bind(root, {
      continue: () => g.continueCampaign(),
      new: () => {
        if (camp) this.confirm('Start a new campaign? Your current run will be lost. Upgrades and unlocked levels are kept.', () => g.newCampaign(), () => this.mainMenu());
        else g.newCampaign();
      },
      levels: () => this.levelSelect(),
      upgrades: () => this.upgrades(() => this.mainMenu()),
      leaderboard: () => this.leaderboard(() => this.mainMenu()),
      settings: () => this.settings(() => this.mainMenu()),
      howto: () => this.howTo(() => this.mainMenu()),
      credits: () => this.credits(),
    });
  }

  confirm(text, yes, no) {
    const root = this.show('confirm', `
      <div class="panel narrow">
        <h2>Are you sure?</h2>
        <p>${escapeHtml(text)}</p>
        <div class="row"><button class="btn" data-a="yes">Yes</button><button class="btn ghost" data-a="no" autofocus>Cancel</button></div>
      </div>`);
    this.bind(root, { yes, no });
  }

  levelSelect() {
    const g = this.game, save = g.save.data;
    const cards = [];
    for (let i = 1; i <= LEVEL_COUNT; i++) {
      const def = g.level.getDef(i);
      const unlocked = i <= save.unlocked && def;
      const best = save.best[i];
      const found = (save.found[i] || []).length;
      cards.push(`
        <button class="level-card ${unlocked ? '' : 'locked'}" data-a="play" data-level="${i}" ${unlocked ? '' : 'disabled'}>
          <span class="lc-num">${i}</span>
          <span class="lc-kanji">${def ? def.kanji : '?'}</span>
          <span class="lc-name">${unlocked ? def.name : 'Locked'}</span>
          <span class="lc-meta">${best ? `Best ${fmtNum(best.score)} · Rank ${best.rating}` : unlocked ? 'Not cleared yet' : ''}</span>
          ${unlocked ? `<span class="lc-found">📜 ${found}/5</span>` : ''}
          ${def && def.bossName ? `<span class="lc-boss">Boss: ${def.bossName}</span>` : ''}
        </button>`);
    }
    const root = this.show('levels', `
      <div class="panel wide">
        <h2><span class="kanji">章</span> Level Select</h2>
        <p class="sub">Replay any unlocked chapter to find collectibles, earn coins and improve your rank. Replays aren't ranked on the leaderboard.</p>
        <div class="level-grid">${cards.join('')}</div>
        <div class="row"><button class="btn ghost" data-a="back">Back</button></div>
      </div>`);
    this.bind(root, { play: (el) => g.startLevel(Number(el.dataset.level), { practice: true }), back: () => this.mainMenu() });
  }

  upgrades(onBack, opts = {}) {
    const g = this.game, save = g.save;
    const render = () => {
      const cols = CATEGORIES.map((c) => `
        <div class="up-col">
          <h3><span class="kanji">${c.kanji}</span>${c.name}</h3>
          ${UPGRADES.filter((u) => u.cat === c.id).map((u) => {
            const rank = save.rank(u.id);
            const maxed = rank >= u.max;
            const cost = upgradeCost(rank + 1);
            const pips = Array.from({ length: u.max }, (_, i) => `<i class="${i < rank ? 'on' : ''}"></i>`).join('');
            return `<div class="up-card ${maxed ? 'maxed' : ''}">
              <div class="up-head"><b>${u.name}</b><span class="pips">${pips}</span></div>
              <p>${u.desc}</p>
              <button class="btn small" data-a="buy" data-id="${u.id}" ${maxed || !save.canBuy(u.id) ? 'disabled' : ''}>${maxed ? 'Mastered' : `◎ ${cost.coins} · ⛓ ${cost.steel}`}</button>
            </div>`;
          }).join('')}
        </div>`).join('');
      const root = this.show('upgrades', `
        <div class="panel wide">
          <h2><span class="kanji">鍛</span> Forge and Dojo</h2>
          <p class="sub">Spend coins and tamahagane steel to strengthen Hiroshi. <span class="wallet">◎ <b>${fmtNum(save.data.coins)}</b> coins · ⛓ <b>${save.data.steel}</b> steel</span></p>
          <div class="up-grid">${cols}</div>
          <div class="row"><button class="btn" data-a="back" autofocus>${opts.continueLabel || 'Back'}</button></div>
        </div>`);
      this.bind(root, {
        buy: (el) => {
          if (save.buy(el.dataset.id)) { g.audio.sfx('buy'); if (g.player) g.player.refreshStats(); render(); }
          else g.audio.sfx('error');
        },
        back: () => onBack(),
      });
    };
    render();
  }

  // ---------------------------------------------------------------- leaderboard
  leaderboard(onBack, highlightId = null) {
    const g = this.game;
    const root = this.show('leaderboard', `
      <div class="panel">
        <h2><span class="kanji">誉</span> Hall of Honor</h2>
        <p class="sub">The top 10 campaign scores from around the world.</p>
        <div class="lb" id="lb-table"><p class="lb-status">Loading...</p></div>
        <div class="lb-mine" id="lb-mine"></div>
        <div class="row"><button class="btn small" data-a="refresh">Refresh</button><button class="btn ghost" data-a="back" autofocus>Back</button></div>
      </div>`);
    this.bind(root, { refresh: () => this._loadBoard(highlightId), back: () => onBack() });
    this._loadBoard(highlightId);
  }

  async _loadBoard(highlightId) {
    const box = $('lb-table'), mine = $('lb-mine');
    if (!box) return;
    box.innerHTML = '<p class="lb-status">Loading...</p>';
    try {
      const rows = await fetchTop(10);
      if (!$('lb-table')) return;
      box.innerHTML = rows.length ? this._boardHtml(rows, highlightId) : '<p class="lb-status">No scores yet. Finish a run and be the first!</p>';
    } catch (e) {
      if ($('lb-table')) box.innerHTML = `<p class="lb-status error">${escapeHtml(explain(e))}</p>`;
    }
    // The player's own submitted scores.
    const list = this.game.save.data.leaderboard.mine || [];
    if (mine && list.length) {
      const best = [...list].sort((a, b) => b.score - a.score)[0];
      mine.innerHTML = `<p>Your best submitted score: <b>${fmtNum(best.score)}</b> as <b>${escapeHtml(best.name)}</b><span id="lb-my-rank"></span></p>`;
      if (best.id && leaderboardConfigured()) {
        try {
          const rank = await fetchRank(best.id);
          const el = $('lb-my-rank');
          if (el && rank) el.textContent = `  ·  current rank #${rank}`;
        } catch (e) { /* rank is a nice extra */ }
      }
    }
  }

  _boardHtml(rows, highlightId) {
    return `<table><thead><tr><th>#</th><th>Samurai</th><th>Score</th><th>Chapters</th><th>Time</th><th>Date</th></tr></thead><tbody>${
      rows.map((r, i) => `<tr class="${r.id && r.id === highlightId ? 'me' : ''} ${i < 3 ? 'top' + (i + 1) : ''}">
        <td>${i + 1}</td><td>${escapeHtml(r.name)}${r.victory ? ' <span title="Defeated Lord Akuma">⚔</span>' : ''}</td><td>${fmtNum(r.score)}</td>
        <td>${r.levels}/10</td><td>${fmtTime(r.time)}</td><td>${r.date ? new Date(r.date).toLocaleDateString() : ''}</td></tr>`).join('')
    }</tbody></table>`;
  }

  // Inline submit form used on the game over and victory screens.
  _submitForm(root, run) {
    const g = this.game;
    const form = root.querySelector('.submit-form');
    if (!form) return;
    const input = form.querySelector('input');
    const status = form.querySelector('.submit-status');
    const btn = form.querySelector('button');
    input.value = g.save.data.leaderboard.name || '';
    input.maxLength = NAME_MAX;
    const submit = async () => {
      const name = cleanName(input.value);
      if (!name) { status.textContent = 'Enter a name of 1 to 16 characters.'; status.className = 'submit-status error'; input.focus(); return; }
      btn.disabled = true; input.disabled = true;
      status.textContent = 'Submitting...'; status.className = 'submit-status';
      try {
        const res = await submitScore({ name, score: run.score, time: run.time, levels: run.levels, kills: run.kills, victory: run.victory });
        g.save.data.leaderboard.name = name;
        g.save.data.leaderboard.mine.push({ id: res.id, name, score: run.score, date: Date.now() });
        if (g.save.campaign) g.save.campaign.submitted = run.score;
        g.save.save();
        run.submitted = true;
        g.audio.sfx('collectible');
        status.innerHTML = `Score submitted${res.rank ? `: you placed <b>#${res.rank}</b>` : ''}!`;
        status.className = 'submit-status ok';
        form.querySelector('.after').classList.remove('hidden');
        const box = root.querySelector('.inline-board');
        if (box) {
          box.innerHTML = '<p class="lb-status">Loading the top 10...</p>';
          try { const rows = await fetchTop(10); box.innerHTML = this._boardHtml(rows, res.id); } catch (e) { box.innerHTML = `<p class="lb-status error">${escapeHtml(explain(e))}</p>`; }
        }
      } catch (e) {
        btn.disabled = false; input.disabled = false;
        status.textContent = explain(e);
        status.className = 'submit-status error';
      }
    };
    btn.addEventListener('click', () => { g.audio.sfx('ui'); submit(); });
    input.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') submit(); });
    input.addEventListener('keyup', (e) => e.stopPropagation());
  }

  _submitHtml(run) {
    if (!run || !run.canSubmit) return run && run.practice ? '<p class="sub">Chapter replays aren\'t ranked. Start a campaign from New Game to compete.</p>' : '';
    if (run.alreadySubmitted) return '<p class="sub">This score is already on the leaderboard.</p>';
    return `
      <div class="submit-form">
        <label>Enter your name for the leaderboard</label>
        <div class="row tight"><input type="text" maxlength="${NAME_MAX}" placeholder="Your name" autocomplete="nickname" spellcheck="false"><button class="btn small">Submit Score</button></div>
        <p class="submit-status"></p>
        <div class="after hidden"><div class="inline-board"></div></div>
      </div>`;
  }

  // ---------------------------------------------------------------- settings, help, credits
  settings(onBack) {
    const g = this.game, s = g.save.settings;
    const t = g.controls.touchUI.settings;
    const opt = (v, cur, label) => `<option value="${v}" ${String(cur) === String(v) ? 'selected' : ''}>${label}</option>`;
    const root = this.show('settings', `
      <div class="panel">
        <h2><span class="kanji">設</span> Settings</h2>
        <div class="settings-grid">
          <h3>Graphics</h3>
          <label>Quality <select data-k="quality">${opt('auto', s.quality, 'Auto')}${opt('low', s.quality, 'Low')}${opt('medium', s.quality, 'Medium')}${opt('high', s.quality, 'High')}${opt('ultra', s.quality, 'Ultra')}</select></label>
          <label>Shadows <select data-k="shadows">${opt('off', s.shadows, 'Off')}${opt('low', s.shadows, 'Low')}${opt('medium', s.shadows, 'Medium')}${opt('high', s.shadows, 'High (soft)')}${opt('ultra', s.shadows, 'Ultra (soft)')}</select></label>
          <label>Light shafts <select data-k="volumetric">${opt('off', s.volumetric, 'Off')}${opt('simple', s.volumetric, 'Simple')}${opt('full', s.volumetric, 'Full')}</select></label>
          <label>Particles <input type="range" min="0.25" max="1.5" step="0.05" data-k="particles" value="${s.particles}"></label>
          <label>Grass and bamboo <input type="range" min="0.2" max="1.4" step="0.05" data-k="foliage" value="${s.foliage}"></label>
          <label>Draw distance <input type="range" min="0.4" max="1.5" step="0.05" data-k="drawDistance" value="${s.drawDistance}"></label>
          <label>Resolution <input type="range" min="0.5" max="1" step="0.05" data-k="resolution" value="${s.resolution}"></label>
          <label class="check"><input type="checkbox" data-k="reflections" ${s.reflections ? 'checked' : ''}> Reflections in the water</label>
          <label class="check"><input type="checkbox" data-k="bloom" ${s.bloom ? 'checked' : ''}> Glow around fire and light</label>
          <label class="check"><input type="checkbox" data-k="ao" ${s.ao ? 'checked' : ''}> Soft contact shading</label>
          <label class="check"><input type="checkbox" data-k="post" ${s.post ? 'checked' : ''}> Film colours</label>
          <p class="hint-text wide" id="gfx-note"></p>
          <label class="check"><input type="checkbox" data-k="showFps" ${s.showFps ? 'checked' : ''}> Show FPS</label>
          <h3>Audio</h3>
          <label>Music <input type="range" min="0" max="1" step="0.05" data-k="music" value="${s.music}"></label>
          <label>Effects <input type="range" min="0" max="1" step="0.05" data-k="sfx" value="${s.sfx}"></label>
          <label class="check"><input type="checkbox" data-k="muted" ${s.muted ? 'checked' : ''}> Mute all sound</label>
          <h3>Controls</h3>
          <label>Camera sensitivity <input type="range" min="0.3" max="2.5" step="0.05" data-k="sensitivity" value="${s.sensitivity}"></label>
          <label>Camera shake <input type="range" min="0" max="1.5" step="0.05" data-k="shake" value="${s.shake}"></label>
          <label class="check"><input type="checkbox" data-k="invertY" ${s.invertY ? 'checked' : ''}> Invert camera Y</label>
          <label class="check"><input type="checkbox" data-k="fullscreen" ${s.fullscreen ? 'checked' : ''}> Go full screen when the game starts</label>
          <div class="row left"><button class="btn small" data-a="fs">${g.isFullscreen() ? 'Exit full screen' : 'Full screen now'}</button><button class="btn small danger" data-a="reset">Reset progress</button></div>
          <h3>Touch controls</h3>
          <label>Button size <span class="val" id="v-touchSize">${Math.round(t.size * 100)}%</span><input type="range" min="0.6" max="1.6" step="0.05" data-touch="size" value="${t.size}"></label>
          <label>Button transparency <span class="val" id="v-touchOpacity">${Math.round(t.opacity * 100)}%</span><input type="range" min="0.2" max="1" step="0.05" data-touch="opacity" value="${t.opacity}"></label>
          <label class="check touch-row"><input type="checkbox" data-touch="forceShow" ${t.forceShow ? 'checked' : ''}> Always show touch controls (for tablets and touch laptops)</label>
          <p class="touch-row hint-text">Drag the joystick and each button wherever suits your hands, and resize them one by one.</p>
          <div class="row left touch-row"><button class="btn small" data-a="touchEdit">Edit touch layout</button><button class="btn small" data-a="touchReset">Restore default layout</button></div>
        </div>
        <div class="row"><button class="btn" data-a="back" autofocus>Done</button></div>
      </div>`);
    root.querySelectorAll('[data-touch]').forEach((el) => {
      el.addEventListener('input', () => {
        const k = el.dataset.touch;
        t[k] = el.type === 'checkbox' ? el.checked : Number(el.value);
        const lbl = $(k === 'size' ? 'v-touchSize' : 'v-touchOpacity');
        if (lbl && el.type === 'range') lbl.textContent = `${Math.round(t[k] * 100)}%`;
        g.controls.touchUI.apply();
        this.refreshTouch();
        g.save.save();
      });
    });
    root.querySelectorAll('[data-k]').forEach((el) => {
      el.addEventListener('input', () => {
        const k = el.dataset.k;
        const v = el.type === 'checkbox' ? el.checked : el.type === 'range' ? Number(el.value) : el.value;
        if (k === 'quality') g.applyPreset(v);
        else {
          s[k] = v;
          // Glow, contact shading and full light shafts are part of the film pass.
          const set = { [k]: v };
          if (!s.post && ((k === 'bloom' || k === 'ao') && v || k === 'volumetric' && v === 'full')) set.post = true;
          if (k === 'post' && !v) { set.bloom = set.ao = false; if (s.volumetric === 'full') set.volumetric = 'simple'; }
          Object.assign(s, set);
          if (GRAPHICS.includes(k)) s.own = { ...s.own, ...set };
          g.applySettings(k);
        }
        g.save.save();
        sync();
      });
    });
    // Shows what a preset or another switch changed, without building the page again.
    const sync = () => {
      root.querySelectorAll('[data-k]').forEach((el) => { const v = s[el.dataset.k]; if (el.type === 'checkbox') el.checked = !!v; else el.value = v; });
      const name = activePreset(s), auto = s.quality === 'auto' ? `Auto is using ${name[0].toUpperCase()}${name.slice(1)}. ` : '';
      $('gfx-note').textContent = `${auto}Changes show at once. The detail of models and textures, and extra grass, follow in the next chapter.`;
    };
    sync();
    this.bind(root, {
      back: () => { g.save.save(); onBack(); },
      fs: async () => { await g.toggleFullscreen(); setTimeout(() => { if (this.current === 'settings') this.settings(onBack); }, 250); },
      reset: () => this.confirm('Erase all progress, upgrades and unlocked levels on this device?', () => { g.save.reset(); this.mainMenu(); }, () => this.settings(onBack)),
      touchEdit: () => {
        this.hide();
        g.controls.touchUI.startEdit(() => this.settings(onBack));
      },
      touchReset: () => {
        g.controls.touchUI.resetLayout();
        this.toast('Touch layout restored to defaults');
      },
    });
  }

  howTo(onBack) {
    const touch = this.game.controls.isTouch;
    const root = this.show('howto', `
      <div class="panel">
        <h2><span class="kanji">道</span> How to Play</h2>
        <div class="howto">
          <div>
            <h3>${touch ? 'Touch' : 'Keyboard and mouse'}</h3>
            ${touch ? `
            <p><b>Touch anywhere on the left</b> and drag to move: the stick appears under your thumb. The camera follows behind you (drag the right side to look around).</p>
            <p><b>Attack</b> · <b>Heavy</b> · <b>Dodge</b> (hold to sprint)</p>
            <p><b>Block</b> (tap just before a hit to parry) · <b>Jump</b> · <b>Special</b> · <b>Lock</b> on</p>
            <p>Move and resize every button in <b>Settings &gt; Touch controls &gt; Edit touch layout</b>.</p>` : `
            <p><b>WASD</b> move · <b>Mouse</b> camera (click to capture) · <b>Wheel</b> zoom</p>
            <p><b>Left click</b> light attack · <b>Right click</b> heavy attack</p>
            <p><b>Shift</b> dodge (hold to sprint) · <b>Space</b> jump · <b>F</b> block / parry</p>
            <p><b>Q</b> special · <b>E</b> interact · <b>R</b> or <b>middle click</b> lock on · <b>Tab</b> pause · <b>M</b> mute</p>`}
            <p>Controllers work too: X attack, Y heavy, A jump, B dodge, RB block, RT special, LB lock on.</p>
          </div>
          <div>
            <h3>The way of the sword</h3>
            <p>Chain light attacks into combos. Heavy attacks break guards and armour.</p>
            <p>Watch for the <span class="glint">white glint</span> before an enemy strikes. Block just as it lands to <b>parry</b>: they stagger and your next strike counters for double damage.</p>
            <p>Blocking stops every attack and you take no damage, and so does a dodge roll. A <span class="peril">red flash</span> means the attack can't be parried, so block or dodge it.</p>
            <p>Strike an unaware enemy from behind for a silent kill.</p>
            <p>Hits build <b>Ki</b>. When the meter is full, press <b>Q</b> to unleash the Spirit Blade.</p>
            <p>Break crates, barrels, pots and bamboo for coins and power-ups. Hidden scrolls, emblems and treasure await off the main path.</p>
          </div>
        </div>
        <div class="row"><button class="btn" data-a="back" autofocus>Back</button></div>
      </div>`);
    this.bind(root, { back: () => onBack() });
  }

  credits() {
    const root = this.show('credits', `
      <div class="panel narrow">
        <h2><span class="kanji">謝</span> Credits</h2>
        <dl class="credits">${CREDITS.map(([a, b]) => `<dt>${escapeHtml(a)}</dt><dd>${escapeHtml(b)}</dd>`).join('')}</dl>
        <div class="row"><button class="btn" data-a="back" autofocus>Back</button></div>
      </div>`);
    this.bind(root, { back: () => this.mainMenu() });
  }

  // ---------------------------------------------------------------- in-game screens
  // from: the page the player came back from. Its button is selected, so a second press can't resume.
  pauseMenu(from = null) {
    const g = this.game;
    const root = this.show('pause', `
      <div class="panel narrow pause-panel">
        <h2><span class="kanji">休</span> Paused</h2>
        <p class="sub">${escapeHtml(g.levelDef.chapter)}: ${escapeHtml(g.levelDef.name)}</p>
        <nav class="menu-list center">
          <button class="btn" data-a="resume" autofocus>Resume</button>
          <button class="btn" data-a="restart">Restart Level</button>
          <button class="btn" data-a="fs">${g.isFullscreen() ? 'Exit Full Screen' : 'Full Screen'}</button>
          <button class="btn" data-a="settings">Settings</button>
          <button class="btn" data-a="howto">Controls</button>
          <button class="btn" data-a="menu">Main Menu</button>
        </nav>
      </div>`, 'dim');
    this.bind(root, {
      resume: () => g.resume(),
      fs: async () => { await g.toggleFullscreen(); setTimeout(() => { if (this.current === 'pause') this.pauseMenu('fs'); }, 250); },
      restart: () => this.confirm('Restart this level from the beginning?', () => g.restartLevel(), () => this.pauseMenu('restart')),
      settings: () => this.settings(() => this.pauseMenu('settings')),
      howto: () => this.howTo(() => this.pauseMenu('howto')),
      menu: () => this.confirm('Return to the main menu? Your campaign is saved at the start of this level.', () => g.toMenu(), () => this.pauseMenu('menu')),
    });
    if (from && !g.controls.usingTouch) root.querySelector(`[data-a="${from}"]`).focus({ preventScroll: true });
  }

  results(r, onContinue) {
    const g = this.game;
    const rows = [
      ['Enemies defeated', `${r.kills} / ${r.enemyTotal}`], ['Objects destroyed', r.destroyed], ['Collectibles found', `${r.collectibles} / ${r.collectTotal}`],
      ['Time', fmtTime(r.time)], ['Best combo', `${r.bestCombo} hits`], ['Perfect parries', r.parries],
    ];
    const root = this.show('results', `
      <div class="panel results">
        <h2><span class="kanji">勝</span> ${escapeHtml(r.title)}</h2>
        <p class="sub">${escapeHtml(r.subtitle)}</p>
        <div class="results-body">
          <div class="rating rating-${r.rating}"><span>${r.rating}</span><small>Rank</small></div>
          <div class="stats">
            ${rows.map(([a, b]) => `<div class="stat"><span>${a}</span><b>${b}</b></div>`).join('')}
            <div class="stat bonus"><span>Level complete</span><b>+${fmtNum(r.completeBonus)}</b></div>
            ${r.flawless ? `<div class="stat bonus"><span>Undefeated bonus</span><b>+${fmtNum(r.flawlessBonus)}</b></div>` : ''}
            <div class="stat total"><span>Level score</span><b>${fmtNum(r.levelScore)}</b></div>
            ${r.campaign ? `<div class="stat total"><span>Campaign score</span><b>${fmtNum(r.campaignScore)}</b></div>` : ''}
            <div class="stat reward"><span>Rewards</span><b>◎ ${fmtNum(r.coins)} · ⛓ ${r.steel}</b></div>
          </div>
        </div>
        <div class="row">
          <button class="btn" data-a="cont" autofocus>${escapeHtml(r.continueLabel || 'Continue')}</button>
          <button class="btn ghost" data-a="up">Upgrades</button>
        </div>
      </div>`);
    this.bind(root, { cont: () => onContinue(), up: () => this.upgrades(() => this.results(r, onContinue)) });
  }

  gameOver(run, opts) {
    const g = this.game;
    const root = this.show('gameover', `
      <div class="panel">
        <h2 class="defeat"><span class="kanji">敗</span> Defeated</h2>
        <p class="sub">${escapeHtml(opts.message || 'Hiroshi has fallen. But a samurai rises again.')}</p>
        <div class="results-body single">
          <div class="stats">
            <div class="stat total"><span>${run.practice ? 'Score this attempt' : 'Campaign score'}</span><b>${fmtNum(run.score)}</b></div>
            <div class="stat"><span>Chapters completed</span><b>${run.levels} / 10</b></div>
            <div class="stat"><span>Enemies defeated</span><b>${run.kills}</b></div>
            <div class="stat"><span>Play time</span><b>${fmtTime(run.time)}</b></div>
          </div>
        </div>
        ${this._submitHtml(run)}
        <div class="row">
          ${opts.checkpoint ? '<button class="btn" data-a="checkpoint" autofocus>Retry Boss</button>' : ''}
          <button class="btn" data-a="retry" ${opts.checkpoint ? '' : 'autofocus'}>Restart Level</button>
          <button class="btn ghost" data-a="board">Leaderboard</button>
          <button class="btn ghost" data-a="menu">Main Menu</button>
        </div>
      </div>`, 'dim red');
    this._submitForm(root, run);
    this.bind(root, {
      checkpoint: () => g.retryCheckpoint(),
      retry: () => g.restartLevel(),
      board: () => this.leaderboard(() => this.gameOver(run, opts)),
      menu: () => g.toMenu(),
    });
  }

  victory(run) {
    const g = this.game;
    const root = this.show('victory', `
      <div class="panel">
        <h2><span class="kanji">完</span> The Last Samurai</h2>
        <p class="sub">Lord Akuma is defeated. The valley is free.</p>
        <div class="results-body single">
          <div class="stats">
            <div class="stat total"><span>Final campaign score</span><b>${fmtNum(run.score)}</b></div>
            <div class="stat"><span>Total time</span><b>${fmtTime(run.time)}</b></div>
            <div class="stat"><span>Enemies defeated</span><b>${run.kills}</b></div>
            <div class="stat"><span>Times defeated</span><b>${run.defeats}</b></div>
          </div>
        </div>
        ${this._submitHtml(run)}
        <div class="row"><button class="btn ghost" data-a="board">Leaderboard</button><button class="btn" data-a="menu">Main Menu</button></div>
      </div>`);
    this._submitForm(root, run);
    this.bind(root, { board: () => this.leaderboard(() => this.victory(run)), menu: () => g.toMenu() });
  }

  // ---------------------------------------------------------------- captions, title cards
  letterbox(on) { $('letterbox').classList.toggle('on', on); }
  caption(text) {
    const c = $('caption');
    if (!text) { c.classList.add('hidden'); return; }
    $('caption-text').textContent = text;
    c.classList.remove('hidden');
    c.classList.remove('in');
    void c.offsetWidth;
    c.classList.add('in');
  }
  titleCard(chapter, name, kanji, sub = '') {
    const el = $('title-card');
    el.innerHTML = `<div class="tc-kanji">${kanji}</div><div class="tc-chapter">${escapeHtml(chapter)}</div><div class="tc-name">${escapeHtml(name)}</div>${sub ? `<div class="tc-sub">${escapeHtml(sub)}</div>` : ''}`;
    el.classList.remove('hidden', 'out');
    el.classList.add('in');
    clearTimeout(this._tcT);
    this._tcT = setTimeout(() => { el.classList.add('out'); setTimeout(() => el.classList.add('hidden'), 900); }, 3600);
  }
  fade(on, time = 0.6) {
    const f = $('fade');
    f.style.transitionDuration = `${time}s`;
    f.classList.toggle('on', on);
  }
  flash(color = 'rgba(255,255,255,0.6)') {
    const f = $('flash');
    f.style.background = color;
    f.classList.remove('go');
    void f.offsetWidth;
    f.classList.add('go');
  }
  inkSlash() {
    const el = document.createElement('div');
    el.className = 'ink-slash';
    document.getElementById('app').appendChild(el);
    setTimeout(() => el.remove(), 1600);
  }

  // ---------------------------------------------------------------- HUD
  message(text, size = 'big') {
    const host = $('hud-messages');
    const el = document.createElement('div');
    el.className = `msg ${size}`;
    el.textContent = text;
    host.appendChild(el);
    setTimeout(() => el.classList.add('out'), size === 'big' ? 2600 : 2000);
    setTimeout(() => el.remove(), size === 'big' ? 3400 : 2800);
  }
  toast(text, color) {
    const host = $('toasts');
    const el = document.createElement('div');
    el.className = 'toast';
    if (color) el.style.setProperty('--tc', `#${new THREE.Color(color).getHexString()}`);
    el.textContent = text;
    host.appendChild(el);
    setTimeout(() => el.classList.add('out'), 1800);
    setTimeout(() => el.remove(), 2400);
  }
  showScroll(s) {
    const host = $('hud-messages');
    const el = document.createElement('div');
    el.className = 'scroll-note';
    el.innerHTML = `<b>📜 ${escapeHtml(s.title)}</b><p>${escapeHtml(s.text)}</p>`;
    host.appendChild(el);
    setTimeout(() => el.classList.add('out'), 7000);
    setTimeout(() => el.remove(), 7800);
  }
  hurt(frac) {
    const v = $('hud-vignette');
    v.style.opacity = String(clamp(0.35 + frac * 2, 0.35, 0.9));
    clearTimeout(this._hurtT);
    this._hurtT = setTimeout(() => { v.style.opacity = '0'; }, 140);
  }
  setLock(e) { this.lockTarget = e; }
  bossPhase(phase) { this.message(`Phase ${phase}`, 'small'); }
  bossBar(boss) {
    const el = $('hud-boss');
    if (!boss) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    $('hud-boss-name').textContent = boss.info.name;
    $('hud-boss-kanji').textContent = boss.info.kanji;
    $('hud-boss-phases').innerHTML = boss.phaseMarks.map((m) => `<i style="left:${m * 100}%"></i>`).join('');
    this.boss = boss;
    this.lastBoss = 1;
  }
  setLevelName(def) {
    $('hud-chapter').textContent = def.chapter;
    $('hud-level-name').textContent = def.name;
  }

  floatText(pos, text, kind = 'points') {
    this._floater(pos, text, `ft ${kind}`, 1.1);
  }
  damageNumber(pos, dmg, big) {
    this._floater(pos, String(Math.round(dmg)), `dmg ${big ? 'big' : ''}`, 0.8);
  }
  alertMark(enemy, ch) {
    this._floater(enemy.pos.clone().setY(enemy.pos.y + enemy.height + 0.4), ch, ch === '!' ? 'alert' : 'alert q', 1.0, enemy);
  }
  _floater(pos, text, cls, life, follow = null) {
    if (this.floaters.length > 40) { const old = this.floaters.shift(); old.el.remove(); }
    const el = document.createElement('div');
    el.className = cls;
    el.textContent = text;
    this.floaterHost.appendChild(el);
    this.floaters.push({ el, pos: pos.clone(), life, max: life, vx: (Math.random() - 0.5) * 30, follow });
  }

  update(dt) {
    this.corner();
    const g = this.game, p = g.player;
    if (!p || this.hud.classList.contains('hidden')) return;
    const s = g.scoring;
    const hp = p.hp / p.maxHp;
    $('hud-hp').style.width = `${hp * 100}%`;
    this.lastHp = Math.max(hp, this.lastHp - dt * 0.35);
    $('hud-hp-lag').style.width = `${this.lastHp * 100}%`;
    $('hud-hp').parentElement.classList.toggle('low', hp < 0.25);
    $('hud-ki').style.width = `${(p.ki / p.maxKi) * 100}%`;
    $('hud-ki-ready').classList.toggle('hidden', p.ki < p.maxKi);
    $('hud-ki').parentElement.classList.toggle('full', p.ki >= p.maxKi);
    $('hud-score').textContent = fmtNum(s.total);
    const mult = s.multiplier;
    const combo = $('hud-combo');
    combo.classList.toggle('active', s.hits > 1);
    $('hud-combo-mult').textContent = `x${mult.toFixed(1)}`;
    $('hud-combo-hits').textContent = `${s.hits} hits`;
    $('hud-combo-timer').style.width = `${clamp(s.comboProgress, 0, 1) * 100}%`;
    $('hud-kills').textContent = s.kills;
    $('hud-collect').textContent = s.collectibles;
    $('hud-coins').textContent = fmtNum(s.coins);
    // Buffs.
    const buffs = [];
    if (p.buffs.damage > 0) buffs.push(['刃', 'Damage', p.buffs.damage, '#ff5a4a']);
    if (p.buffs.speed > 0) buffs.push(['疾', 'Speed', p.buffs.speed, '#ffe04a']);
    if (p.buffs.defense > 0) buffs.push(['盾', 'Defense', p.buffs.defense, '#5a8aff']);
    if (s.doubleT > 0) buffs.push(['倍', 'x2 Score', s.doubleT, '#d86aff']);
    if (p.spiritT > 0) buffs.push(['魂', 'Spirit Blade', p.spiritT, '#7ae0ff']);
    if (p.counterT > 0) buffs.push(['返', 'Counter', p.counterT, '#ffd070']);
    const key = buffs.map((b) => b[1] + Math.ceil(b[2])).join('|');
    if (key !== this._buffKey) {
      this._buffKey = key;
      $('hud-buffs').innerHTML = buffs.map((b) => `<span class="buff" style="--bc:${b[3]}" title="${b[1]}"><b>${b[0]}</b>${Math.ceil(b[2])}</span>`).join('');
    }
    // Target bar: lock target or the last enemy you hit.
    const lt = p.lockTarget && p.lockTarget.alive ? p.lockTarget : (p.attackTarget && p.attackTarget.alive && !p.attackTarget.boss ? p.attackTarget : null);
    if (lt && !lt.boss) { this.lastTarget = lt; this.targetT = 3; }
    this.targetT -= dt;
    const tb = $('hud-target');
    if (this.lastTarget && this.lastTarget.alive && this.targetT > 0) {
      tb.classList.remove('hidden');
      $('hud-target-name').textContent = this.lastTarget.name + (p.lockTarget === this.lastTarget ? '  ◎' : '');
      $('hud-target-hp').style.width = `${(this.lastTarget.hp / this.lastTarget.maxHp) * 100}%`;
    } else tb.classList.add('hidden');
    // Boss bar.
    if (this.boss) {
      const bh = Math.max(0, this.boss.hp / this.boss.maxHp);
      $('hud-boss-hp').style.width = `${bh * 100}%`;
      this.lastBoss = Math.max(bh, this.lastBoss - dt * 0.25);
      $('hud-boss-lag').style.width = `${this.lastBoss * 100}%`;
      if (!this.boss.alive) { this.bossBar(null); this.boss = null; }
    }
    // Interact prompt.
    const it = g.nearestInteractable();
    const ip = $('hud-interact');
    if (it) { ip.classList.remove('hidden'); $('hud-interact-text').textContent = it.label; ip.querySelector('kbd').textContent = g.controls.usingTouch ? 'Use' : g.controls.lastInput === 'gamepad' ? '↑' : 'E'; }
    else ip.classList.add('hidden');
    $('t-interact').classList.toggle('ghost', !it);
    // Objective compass.
    const obj = g.level.nextObjective();
    const oe = $('hud-objective');
    if (obj && !g.cinematic) {
      const cam = g.cam;
      const ang = Math.atan2(obj.x - p.pos.x, obj.z - p.pos.z) - cam.yaw;
      oe.classList.remove('hidden');
      oe.innerHTML = `<i style="transform: rotate(${(-ang * 180) / Math.PI}deg)"></i><span>${escapeHtml(g.objectiveText())}${obj.d > 12 ? ` · ${Math.round(obj.d)}m` : ''}</span>`;
    } else oe.classList.add('hidden');
    this._updateFloaters(dt);
    this._updateBars();
    this._fadePanels(dt);
    // FPS.
    this.fpsT += dt; this.fpsN++;
    if (this.fpsT > 0.5) {
      const f = $('hud-fps');
      f.textContent = `${Math.round(this.fpsN / this.fpsT)} fps`;
      f.classList.toggle('hidden', !g.save.settings.showFps);
      g.reportFps(this.fpsN / this.fpsT);
      this.fpsT = 0; this.fpsN = 0;
    }
  }

  // Mute, full screen and pause. They stay up on the pause pages, where only the pause screen
  // itself can resume: on the pages behind it the pause button is dimmed.
  corner() {
    const g = this.game;
    const paused = g.state === 'paused', editing = g.controls.touchUI.editing;
    const show = !!this.hudOn || paused || editing;
    const resume = paused && this.current === 'pause' && !editing;
    const off = !(resume || (g.state === 'playing' && !g.cinematic));
    const muted = g.audio.muted;
    const key = `${show}${resume}${off}${muted}`;
    if (key === this._cornerKey) return;
    this._cornerKey = key;
    const corner = $('corner'), pause = $('pause-btn'), mute = $('mute-btn');
    corner.classList.toggle('hidden', !show);
    if (!this.hudOn) corner.classList.remove('is-behind'); // solid while paused
    document.body.classList.toggle('corner-on', show);
    pause.disabled = off;
    pause.classList.toggle('on', paused);
    pause.setAttribute('aria-label', paused ? 'Resume' : 'Pause');
    pause.title = paused ? 'Resume' : 'Pause';
    mute.classList.toggle('on', muted);
    mute.setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off');
    const box = this.screens.querySelector('[data-k="muted"]');
    if (box) box.checked = muted;
  }

  // Fades the parts of the HUD that Hiroshi is behind. Where the parts are is read ten times a
  // second, because asking the browser every frame is slow; where he is, every frame.
  _fadePanels(dt) {
    if ((this._rectT = (this._rectT || 0) - dt) <= 0) {
      this._rectT = 0.1;
      for (const f of this.fades) f.rect = f.el.id === 'hud-messages' ? bounds(f.el.children) : f.el.getBoundingClientRect();
    }
    const b = this._playerBox();
    for (const f of this.fades) {
      const r = f.rect;
      const gap = f.on ? 14 : 0; // he has to get a little clear of it first, so it can't flicker
      const on = !!(b && r && r.right > r.left && r.bottom > r.top && b.x1 > r.left - gap && b.x0 < r.right + gap && b.y1 > r.top - gap && b.y0 < r.bottom + gap);
      f.on = on;
      f.el.classList.toggle('is-behind', on);
    }
  }

  // Hiroshi on the screen, with some room for his sword and clothes.
  _playerBox() {
    const p = this.game.player.pos;
    let b = null;
    for (let i = 0; i < 8; i++) {
      const s = this._project(_p.set(p.x + (i & 1 ? 0.5 : -0.5), p.y + (i & 2 ? 2 : 0), p.z + (i & 4 ? 0.5 : -0.5)));
      if (!s) continue;
      if (!b) b = { x0: s.x, x1: s.x, y0: s.y, y1: s.y };
      else { b.x0 = Math.min(b.x0, s.x); b.x1 = Math.max(b.x1, s.x); b.y0 = Math.min(b.y0, s.y); b.y1 = Math.max(b.y1, s.y); }
    }
    return b;
  }

  _project(pos) {
    _p.copy(pos).project(this.game.camera);
    if (_p.z > 1) return null;
    return { x: (_p.x * 0.5 + 0.5) * innerWidth, y: (-_p.y * 0.5 + 0.5) * innerHeight };
  }

  _updateFloaters(dt) {
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.life -= dt;
      if (f.life <= 0) { f.el.remove(); this.floaters.splice(i, 1); continue; }
      if (f.follow) f.pos.set(f.follow.pos.x, f.follow.pos.y + f.follow.height + 0.4, f.follow.pos.z);
      const s = this._project(f.pos);
      if (!s) { f.el.style.opacity = '0'; continue; }
      const t = 1 - f.life / f.max;
      f.el.style.opacity = String(Math.min(1, f.life * 3));
      f.el.style.transform = `translate(${s.x + f.vx * t}px, ${s.y - t * 50}px) translate(-50%, -50%) scale(${1 + (1 - t) * 0.3})`;
    }
  }

  _updateBars() {
    const g = this.game;
    const seen = new Set();
    for (const e of g.enemies.list) {
      if (!e.alive || !e.active || e.boss || e.def.harmless || !e.engaged || e.hp >= e.maxHp) continue;
      const d = e.pos.distanceTo(g.camera.position);
      if (d > 28) continue;
      const s = this._project(_p.set(e.pos.x, e.pos.y + e.height + 0.25, e.pos.z).clone());
      if (!s) continue;
      seen.add(e);
      let el = this.bars.get(e);
      if (!el) {
        el = document.createElement('div');
        el.className = 'ebar';
        el.innerHTML = '<i></i>';
        this.barHost.appendChild(el);
        this.bars.set(e, el);
      }
      el.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -50%)`;
      el.firstChild.style.width = `${(e.hp / e.maxHp) * 100}%`;
      el.classList.toggle('locked', g.player && g.player.lockTarget === e);
    }
    for (const [e, el] of this.bars) if (!seen.has(e)) { el.remove(); this.bars.delete(e); }
  }

  clearHud() {
    for (const f of this.floaters) f.el.remove();
    this.floaters.length = 0;
    for (const el of this.bars.values()) el.remove();
    this.bars.clear();
    $('hud-messages').innerHTML = '';
    this.bossBar(null);
    this.boss = null;
    this.lastTarget = null;
    this._buffKey = null;
  }
}
