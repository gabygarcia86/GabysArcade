// The result of a round, and sending it to the leaderboard. After a Zen session: what it was worth.
import { escapeHtml as esc, fmt, metres } from '../core/utils.js';
import { submitScore } from '../services/LeaderboardService.js';
import { nameProblem, NAME_MAX, tidyName } from '../services/names.js';
import { points } from './icons.js';

const time = (s) => (s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.floor(s / 60) % 60} min` : s >= 60 ? `${Math.floor(s / 60)} min ${Math.floor(s % 60)} s` : `${Math.floor(s)} s`);

export class GameOver {
  constructor(ui) { this.ui = ui; }
  html(r) {
    if (r !== this.result) { this.result = r; this.sent = null; }
    const s = r.stats, zen = r.mode === 'zen', cell = (n, v) => `<div><dt>${n}</dt><dd>${v}</dd></div>`;
    return `<div class="panel over"><h2 class="solo">${zen ? 'Nicely touched' : 'Time’s up!'}</h2>
      <p class="final"><b>${fmt(r.score)}</b><span>${zen ? 'points for your robot' : r.record && r.best ? 'points, a new personal best!' : r.record ? 'points, your first score here' : `points. Your best is ${fmt(r.best)}`}</span></p>
      <dl class="nums">${zen ? cell('Time', time(r.seconds)) : ''}${cell('Distance', metres(s.distance))}${cell('Grass interactions', fmt(s.interactions))}${cell('Rolls', fmt(s.rolls))}${cell('Times touched', fmt(s.touches))}${zen ? '' : cell('Golden tufts', fmt(s.golden))}</dl>
      ${zen ? '' : `<div id="o-send">${this.form()}</div>`}
      <div class="three">${zen ? '<button type="button" class="btn go" data-do="again" data-first>Play again</button><button type="button" class="btn" data-do="open:shop">Customize Robot</button>' : `<button type="button" class="btn ${this.sent ? 'go' : ''}" data-do="again" data-first>Play again</button><button type="button" class="btn" data-do="view">Leaderboard</button>`}<button type="button" class="btn ghost" data-do="menu">Main Menu</button></div>
      <p class="hint">You have ${points(fmt(this.ui.save.data.points))} to spend in the workshop.</p></div>`;
  }
  enter() { this.ui.game.view.offset(0, 0); }
  form() {
    const r = this.result;
    if (this.sent) return `<p class="done">Your score is on the ${r.minutes} minute leaderboard${this.sent.rank ? `, at number ${fmt(this.sent.rank)}` : ''}.</p>`;
    if (!r.score) return '<p class="done">Touch some grass next time, and you can enter the leaderboard.</p>';
    return `<form class="send" novalidate><label for="o-name">Your nickname for the leaderboard</label><div><input id="o-name" name="name" type="text" maxlength="${NAME_MAX}" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="send" value="${esc(this.ui.save.data.name)}"><button type="submit" class="btn go">Submit</button></div><p id="o-say" role="alert"></p></form>`;
  }
  act(act) { if (act === 'view') this.ui.open('boards', { minutes: this.result.minutes, id: this.sent?.entry.id }); }
  async submit(form) {
    const input = form.querySelector('input'), button = form.querySelector('button'), say = form.querySelector('p'), name = tidyName(input.value), r = this.result;
    if (button.disabled) return;
    input.value = name;
    input.blur(); // closes the keyboard, so that the answer is visible
    const wrong = nameProblem(name);
    if (wrong) { say.textContent = wrong; this.ui.audio.play('deny'); return; }
    this.ui.save.data.name = name;
    this.ui.save.write();
    button.disabled = input.disabled = true;
    button.textContent = 'Sending';
    say.textContent = '';
    try {
      const sent = await submitScore({ nickname: name, minutes: r.minutes, score: r.score, runId: r.runId });
      if (r !== this.result) return;
      this.sent = sent;
      this.ui.audio.play('goldenDone');
      const box = document.getElementById('o-send');
      if (box) { box.innerHTML = this.form(); this.act('view'); }
    } catch (error) {
      if (!form.isConnected) return;
      button.disabled = input.disabled = false;
      button.textContent = 'Submit';
      say.textContent = error.friendly ? error.message : 'Something went wrong. Please try again.';
      this.ui.audio.play('deny');
    }
  }
}
