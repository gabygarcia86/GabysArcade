import { DIFFICULTIES } from './config.js';
import { leaderboard, cleanName, loadName, saveName, NAME_MAX } from './leaderboard.js';

const $ = (id) => document.getElementById(id);

/**
 * Thin wrapper around the DOM overlay: screens, HUD values, popups and button wiring.
 * Holds no game rules; the Game decides what to show and when.
 */
export class UI {
  constructor() {
    this.screens = {
      menu: $('screen-menu'),
      pause: $('screen-pause'),
      over: $('screen-over'),
      leaderboard: $('screen-leaderboard'),
      error: $('screen-error'),
    };
    this.hud = $('hud');
    this.hudControls = $('hud-controls');
    this.scoreBox = $('hud-score-box');
    this.scoreValue = $('hud-score');
    this.timeBox = $('hud-time-box');
    this.timeValue = $('hud-time');
    this.bestValue = $('hud-best');
    this.hudDifficulty = $('hud-difficulty');
    this.hint = $('hint');
    this.banner = $('banner');
    this.popupLayer = $('popup-layer');
    this.pauseButton = $('btn-pause');
    this.multiplierBadge = $('hud-mult');
    this.streakBadge = $('hud-streak');
    this.difficultyButtons = Array.from(document.querySelectorAll('.diff-btn'));
    this.muteButtons = Array.from(document.querySelectorAll('.mute-toggle'));
    this._lastTime = null;
    this._bannerTimer = 0;
    this.selectedDifficulty = 'easy';
    this.boardReturn = 'menu';
    this.boardDifficulty = 'easy';
    this.boardRequest = 0;
    // Turning the phone changes the panel's width, so the final score is fitted again.
    window.addEventListener('resize', () => {
      if (!this.screens.over.classList.contains('hidden')) this._fitFinalScore();
    });
    this.pendingScore = null;
    this.overRun = 0;
    this.submitting = false;
  }

  /** Wires buttons to handler callbacks. Every handler receives no arguments except onDifficulty. */
  bind(handlers) {
    const on = (id, handler) => $(id).addEventListener('click', () => handler());
    on('btn-start', handlers.onStart);
    on('btn-pause', handlers.onPauseToggle);
    on('btn-restart', handlers.onRestart);
    on('btn-resume', handlers.onPauseToggle);
    on('btn-pause-restart', handlers.onRestart);
    on('btn-pause-menu', handlers.onMenu);
    on('btn-play-again', handlers.onRestart);
    on('btn-over-menu', handlers.onMenu);
    on('btn-menu-board', () => this.openLeaderboard('menu'));
    on('btn-over-board', () => this.openLeaderboard('over'));
    on('btn-board-back', () => this.closeLeaderboard());
    for (const tab of document.querySelectorAll('.board-tab')) {
      tab.addEventListener('click', () => this.loadBoard(tab.dataset.board));
    }
    $('score-name').maxLength = NAME_MAX;
    $('score-form').addEventListener('submit', (event) => {
      event.preventDefault();
      this.submitScore();
    });
    for (const button of this.muteButtons) button.addEventListener('click', () => handlers.onMuteToggle());
    for (const button of this.difficultyButtons) {
      button.addEventListener('click', () => handlers.onDifficulty(button.dataset.difficulty));
    }
    // Any button press counts as the user gesture that unlocks audio.
    // iPhones and iPads only count the end of a touch or a click, not pointerdown. These stay
    // on for good, because Safari can stop the sound again at any time.
    for (const type of ['pointerdown', 'touchend', 'click', 'keydown']) {
      document.addEventListener(type, handlers.onAnyInteraction, { capture: true, passive: true });
    }
  }

  showScreen(name) {
    for (const [key, element] of Object.entries(this.screens)) {
      element.classList.toggle('hidden', key !== name);
    }
    this.currentScreen = name;
  }

  setHudVisible(visible) {
    this.hud.classList.toggle('hidden', !visible);
    this.hudControls.classList.toggle('hidden', !visible);
  }

  setDifficulty(key) {
    this.selectedDifficulty = key;
    for (const button of this.difficultyButtons) {
      button.setAttribute('aria-checked', String(button.dataset.difficulty === key));
    }
    const label = DIFFICULTIES[key].label;
    $('selected-difficulty').textContent = label;
    this.hudDifficulty.textContent = label;
  }

  setBestScores(bestByDifficulty) {
    for (const [key, value] of Object.entries(bestByDifficulty)) {
      const element = document.querySelector(`[data-best="${key}"]`);
      if (element) element.textContent = String(value);
    }
  }

  setScore(score, animate = false) {
    this.scoreValue.textContent = String(score);
    if (animate) {
      this.scoreBox.classList.remove('bump');
      // Force a reflow so the animation restarts on rapid hits.
      void this.scoreBox.offsetWidth;
      this.scoreBox.classList.add('bump');
    }
  }

  setMultiplier(multiplier) {
    this.multiplierBadge.textContent = `${multiplier}\u00d7`;
    this.multiplierBadge.setAttribute('aria-label', `${multiplier} times points`);
    this.multiplierBadge.classList.toggle('hidden', multiplier <= 1);
  }

  // Shows the current run of latkes landed in a row (hidden below 2).
  setStreak(streak) {
    this.streakBadge.textContent = `\u{1F525} ${streak} in a row`;
    this.streakBadge.classList.toggle('hidden', streak < 2);
  }

  // Final Fry styling on the HUD for the last seconds of the round.
  setFinalFry(active) {
    this.timeBox.classList.toggle('final-fry', active);
  }

  setBest(best) {
    this.bestValue.textContent = String(best);
  }

  setTime(secondsLeft) {
    const shown = Math.max(0, Math.ceil(secondsLeft));
    if (shown === this._lastTime) return;
    this._lastTime = shown;
    this.timeValue.textContent = String(shown);
    this.timeBox.classList.toggle('low', shown <= 10 && shown > 0);
  }

  resetTime() {
    this._lastTime = null;
  }

  setPaused(paused) {
    this.pauseButton.innerHTML = paused ? '&#9654;' : '&#10074;&#10074;';
    this.pauseButton.setAttribute('aria-label', paused ? 'Resume' : 'Pause');
  }

  setMuted(muted) {
    for (const button of this.muteButtons) {
      if (button.classList.contains('icon-btn')) {
        button.innerHTML = muted ? '&#128263;' : '&#128266;';
        button.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
      } else {
        button.textContent = muted ? 'Sound: Off' : 'Sound: On';
      }
    }
  }

  showHint(visible) {
    this.hint.classList.toggle('hidden', !visible);
    this.hint.classList.remove('faded');
  }

  fadeHint() {
    this.hint.classList.add('faded');
  }

  showBanner(text, { gold = false, duration = 900 } = {}) {
    clearTimeout(this._bannerTimer);
    this.banner.textContent = text;
    this.banner.classList.toggle('gold', gold);
    this.banner.classList.remove('hidden');
    // Restart the entry animation.
    this.banner.style.animation = 'none';
    void this.banner.offsetWidth;
    this.banner.style.animation = '';
    if (duration > 0) {
      this._bannerTimer = setTimeout(() => this.hideBanner(), duration);
    }
  }

  hideBanner() {
    clearTimeout(this._bannerTimer);
    this.banner.classList.add('hidden');
  }

  /** Floating text at a canvas pixel position (e.g. "+1" above the pot). */
  popup(x, y, html, className = '') {
    const element = document.createElement('div');
    element.className = `popup ${className}`.trim();
    element.innerHTML = html;
    element.style.left = `${x}px`;
    element.style.top = `${y}px`;
    element.addEventListener('animationend', () => element.remove(), { once: true });
    this.popupLayer.appendChild(element);
    // Safety net in case animationend never fires (e.g. reduced motion settings).
    setTimeout(() => element.remove(), 1500);
  }

  clearPopups() {
    this.popupLayer.replaceChildren();
  }

  showGameOver({ score, difficulty, difficultyLabel, best, isNewBest, stats, round }) {
    this._renderStats(stats);
    $('final-score').textContent = score.toLocaleString();
    $('final-difficulty').textContent = difficultyLabel;
    $('final-best').textContent = best.toLocaleString();
    $('final-new-best').classList.toggle('hidden', !isNewBest);
    // `round` ({ ticket, events }) is what the leaderboard checks before accepting the score.
    this.pendingScore = score > 0 ? { difficulty, score, round } : null;
    this.overRun += 1;
    $('score-form').classList.toggle('hidden', !this.pendingScore);
    $('score-name').value = loadName();
    this.setScoreMessage('');
    this.showScreen('over');
    this._fitFinalScore();
    // The display font can arrive after the panel opens, and its digits are wider.
    if (document.fonts) document.fonts.ready.then(() => this._fitFinalScore());
    $('btn-play-again').focus({ preventScroll: true });
  }

  // A big score is drawn smaller rather than running past the edge of the panel.
  _fitFinalScore() {
    const element = $('final-score');
    element.style.fontSize = '';
    const room = element.clientWidth;
    const needed = element.scrollWidth;
    if (room > 0 && needed > room) {
      const size = parseFloat(getComputedStyle(element).fontSize);
      element.style.fontSize = `${Math.floor(size * (room / needed) * 0.97)}px`;
    }
  }

  // Accuracy, best streak and clean shots for the round, each with the personal best.
  _renderStats(stats) {
    const host = $('final-stats');
    host.replaceChildren();
    if (!stats) return;
    const accuracyValue = stats.throws > 0 ? `${stats.accuracy}%` : '\u2013';
    const items = [
      {
        label: 'Accuracy',
        value: accuracyValue,
        detail: `${stats.hits} of ${stats.throws}`,
        best: stats.best.accuracy ? `${stats.best.accuracy}%` : '\u2013',
        record: stats.records.accuracy,
      },
      { label: 'Best streak', value: String(stats.bestStreak), best: String(stats.best.streak), record: stats.records.streak },
      { label: 'Clean shots', value: String(stats.clean), best: String(stats.best.clean), record: stats.records.clean },
    ];
    for (const item of items) {
      const cell = document.createElement('div');
      cell.className = `final-stat${item.record ? ' record' : ''}`;
      const label = document.createElement('span');
      label.className = 'final-stat-label';
      label.textContent = item.label;
      const value = document.createElement('b');
      value.className = 'final-stat-value';
      value.textContent = item.value;
      const best = document.createElement('span');
      best.className = 'final-stat-best';
      best.textContent = item.record ? 'New best!' : `Best ${item.best}`;
      cell.append(label, value);
      if (item.detail) {
        const detail = document.createElement('span');
        detail.className = 'final-stat-detail';
        detail.textContent = item.detail;
        cell.append(detail);
      }
      cell.append(best);
      host.append(cell);
    }
  }

  setScoreMessage(text, isError = false) {
    const message = $('score-message');
    message.textContent = text;
    message.classList.toggle('hidden', !text);
    message.classList.toggle('error', isError);
  }

  // ---------- Leaderboard ----------

  async submitScore() {
    if (this.submitting || !this.pendingScore) return;
    const input = $('score-name');
    const name = cleanName(input.value);
    if (!name) {
      this.setScoreMessage('Enter a name first', true);
      input.focus();
      return;
    }

    const { difficulty, score, round } = this.pendingScore;
    const run = this.overRun;
    const button = $('score-form').querySelector('button');
    const label = button.textContent;
    this.submitting = true;
    button.disabled = true;
    button.textContent = 'Sending…';
    this.setScoreMessage('');
    saveName(name);

    let failure = null;
    try {
      await leaderboard.submit(difficulty, name, score, round);
    } catch (error) {
      // The server explains rejections. Anything else is most likely the connection.
      failure = error?.fromServer ? error.message : 'Score not sent. Check your connection and try again.';
    }

    this.submitting = false;
    button.disabled = false;
    button.textContent = label;
    if (run !== this.overRun) return;

    if (failure) {
      this.setScoreMessage(failure, true);
      return;
    }
    this.pendingScore = null;
    $('score-form').classList.add('hidden');
    this.setScoreMessage('Score submitted');
    if (this.currentScreen === 'over') this.openLeaderboard('over', { name, score });
  }

  /** Opens the board for the current difficulty. `own` ({ name, score }) highlights a score just submitted. */
  openLeaderboard(returnTo, own = null) {
    this.boardReturn = returnTo;
    this.showScreen('leaderboard');
    this.loadBoard(this.selectedDifficulty, own);
    if (!this.isTouch) $('btn-board-back').focus({ preventScroll: true });
  }

  closeLeaderboard() {
    this.showScreen(this.boardReturn);
  }

  async loadBoard(difficulty, own = null) {
    const list = $('board-list');
    const status = $('board-status');
    const request = ++this.boardRequest;
    this.boardDifficulty = difficulty;
    for (const tab of document.querySelectorAll('.board-tab')) {
      tab.setAttribute('aria-pressed', String(tab.dataset.board === difficulty));
    }
    list.replaceChildren();
    status.textContent = 'Loading…';

    let rows = null;
    try {
      rows = await leaderboard.top(difficulty);
    } catch {
      rows = null;
    }
    if (request !== this.boardRequest) return;

    if (!rows) {
      status.textContent = 'Leaderboard unavailable. Check your connection and try again.';
      return;
    }
    if (!rows.length) {
      status.textContent = 'No scores yet. Be the first!';
      return;
    }

    let ownRow = null;
    for (const row of rows) {
      const item = document.createElement('li');
      const name = document.createElement('span');
      const score = document.createElement('b');
      name.textContent = row.name;
      score.textContent = row.score.toLocaleString();
      item.append(name, score);
      if (own && !ownRow && row.name === own.name && row.score === own.score) ownRow = item;
      list.append(item);
    }

    if (ownRow) ownRow.classList.add('own');
    status.textContent = own && !ownRow ? `Your ${own.score.toLocaleString()} didn't reach the top 10` : '';
  }

  showError(message) {
    if (message) $('error-message').textContent = message;
    this.setHudVisible(false);
    this.showScreen('error');
  }

  setGrabCursor(canGrab) {
    document.body.classList.toggle('can-grab', canGrab);
  }

  setAimingCursor(aiming) {
    document.body.classList.toggle('is-aiming', aiming);
  }
}
