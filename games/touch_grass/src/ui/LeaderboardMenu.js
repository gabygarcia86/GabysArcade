// The five online leaderboards, one tab for each number of minutes
import { DURATIONS } from '../config.js';
import { escapeHtml as esc, fmt } from '../core/utils.js';
import { topScores } from '../services/LeaderboardService.js';
import { head } from './MainMenu.js';

const date = (d) => { const t = new Date(d); return Number.isNaN(t.getTime()) ? '' : t.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }); };

export class LeaderboardMenu {
  constructor(ui) { this.ui = ui; this.minutes = 1; this.mine = null; }
  html(arg) {
    if (arg) { this.minutes = arg.minutes; this.mine = arg.id || null; }
    return `<div class="panel wide">${head('Leaderboards')}<div class="tabs" role="tablist">${DURATIONS.map((m) => `<button type="button" role="tab" class="tab" data-do="board:${m}">${m} min</button>`).join('')}</div><div class="scroll" id="b-list" aria-live="polite"></div></div>`;
  }
  enter() { this.ui.game.view.offset(0, 0); this.load(); }
  act(act, arg) { if (act === 'board') { this.minutes = Number(arg); this.load(); } if (act === 'reload') this.load(); }
  async load() {
    const m = this.minutes, box = () => document.getElementById('b-list'), job = (this.job = {});
    for (const t of document.querySelectorAll('.p-boards .tab')) { const on = t.dataset.do === `board:${m}`; t.classList.toggle('on', on); t.setAttribute('aria-selected', on); }
    box().innerHTML = '<div class="wait"><i class="spin"></i><p>Loading the scores</p></div>';
    try {
      const rows = await topScores(m);
      if (job !== this.job || !box()) return;
      const best = this.ui.save.data.best[m], own = best ? `<p class="hint">Your best on this device: <b>${fmt(best)}</b></p>` : '';
      box().innerHTML = rows.length ? `<table class="board"><thead><tr><th scope="col">Rank</th><th scope="col">Nickname</th><th scope="col">Score</th><th scope="col" class="c-d">Date</th></tr></thead><tbody>${rows.map((r, i) => `<tr class="top${i + 1} ${r.id === this.mine ? 'me' : ''}"><td><b>${i + 1}</b></td><td>${esc(r.name)}</td><td>${fmt(r.score)}</td><td class="c-d">${date(r.date)}</td></tr>`).join('')}</tbody></table>${own}` : `<div class="wait"><p>No scores here yet. Play ${m === 1 ? '1 minute' : `${m} minutes`} and be the first.</p><button type="button" class="btn go" data-do="play:${m}">Play ${m} min</button></div>`;
    } catch (error) {
      if (job !== this.job || !box()) return;
      box().innerHTML = `<div class="wait"><p>${esc(error.friendly ? error.message : 'The leaderboard can’t be shown right now.')}</p><button type="button" class="btn small" data-do="reload">Try again</button></div>`;
    }
  }
}
