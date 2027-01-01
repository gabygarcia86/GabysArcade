// The pause screen: the only page from which a game can go on
export class PauseMenu {
  constructor(ui) { this.ui = ui; }
  html() {
    const g = this.ui.game, zen = g.mode?.id === 'zen';
    return `<div class="panel slim"><h2 class="solo">Paused</h2><div class="stack">
      <button type="button" class="btn go big" data-do="resume" data-first>Resume</button>
      <button type="button" class="btn" data-do="restart">Restart</button>
      <div class="pair"><button type="button" class="btn ghost" data-do="settings:graphics">Graphics</button><button type="button" class="btn ghost" data-do="settings:audio">Audio</button></div>
      <button type="button" class="btn ghost" data-do="settings:controls">Controls</button>
      <button type="button" class="btn ghost" data-do="leave">${zen ? 'Finish session' : 'Main Menu'}</button></div></div>`;
  }
  act(act, arg) { if (act === 'settings') { this.ui.pages.settings.tab = arg; this.ui.open('settings'); } }
}
