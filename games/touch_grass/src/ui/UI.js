// The pages and everything that opens and closes them. Pages are kept as a list, so Back, Esc and a gamepad always
// go one page back. What a page shows is in the other files of this folder.
import { MainMenu, ModeMenu, Credits, Help } from './MainMenu.js';
import { CustomizeMenu } from './CustomizeMenu.js';
import { LeaderboardMenu } from './LeaderboardMenu.js';
import { SettingsMenu } from './SettingsMenu.js';
import { PauseMenu } from './PauseMenu.js';
import { GameOver } from './GameOver.js';
import { GameHUD } from './GameHUD.js';

const $ = (id) => document.getElementById(id);
const full = () => document.fullscreenElement || document.webkitFullscreenElement;
const canFull = () => !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);

export class UI {
  constructor({ save, audio, input }) {
    Object.assign(this, { save, audio, input, game: null, touch: null, blocked: false });
    this.page = $('page');
    this.corner = $('corner');
    this.stack = []; // [{ name, arg, from: which button opened it }]
    this.hud = new GameHUD(this);
    this.pages = { main: new MainMenu(this), modes: new ModeMenu(this), shop: new CustomizeMenu(this), boards: new LeaderboardMenu(this), settings: new SettingsMenu(this), credits: new Credits(this), help: new Help(this), pause: new PauseMenu(this), over: new GameOver(this) };
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-do]');
      if (!b || b.disabled || b.getAttribute('aria-disabled') === 'true') return;
      const [act, arg] = b.dataset.do.split(':');
      if (act !== 'sound' && act !== 'item') this.audio.play(act === 'back' ? 'back' : 'click');
      this.act(act, arg, b);
    });
    this.page.addEventListener('input', (e) => this.current?.changed?.(e.target));
    this.page.addEventListener('submit', (e) => { e.preventDefault(); this.current?.submit?.(e.target); });
    input.onKey = (e) => this.key(e);
    input.onPad = (n) => this.pad(n);
    input.onDrag = (dx, dy) => this.game?.turn(dx, dy);
    input.onFree = () => this.game?.pause();
    let down = null;
    input.tapped = (e) => { down = { x: e.clientX, y: e.clientY, t: e.timeStamp }; };
    addEventListener('pointerup', (e) => { if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 12 && e.timeStamp - down.t < 500 && this.top === 'main') this.game.poke(e.clientX, e.clientY); down = null; });
    // the mouse shows that the robot in the main menu can be clicked
    addEventListener('pointermove', (e) => { const on = e.pointerType === 'mouse' && this.top === 'main' && !!this.game?.onRobot(e.clientX, e.clientY); if (on !== this.onRobot) { this.onRobot = on; input.surface.style.cursor = on ? 'pointer' : ''; } });
    for (const t of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(t, () => this.sync());
  }
  get top() { return this.stack.at(-1)?.name || ''; }
  get current() { return this.pages[this.top]; }

  // ---------------------------------------------------------------- Opening and closing
  open(name, arg) { const f = document.activeElement?.closest?.('[data-do]')?.dataset.do; if (this.stack.length) this.stack.at(-1).from = f; this.current?.leave?.(); this.stack.push({ name, arg }); this.render(); }
  only(name, arg) { this.current?.leave?.(); this.stack = name ? [{ name, arg }] : []; this.render(); }
  back() {
    if (this.stack.length < 2) return false;
    this.current?.leave?.();
    this.stack.pop();
    this.render();
    // the button that opened the page the player just left, and not the first one, such as Resume
    const from = this.stack.at(-1).from, b = from && this.page.querySelector(`[data-do="${from}"]`);
    if (b) b.focus({ preventScroll: true });
    return true;
  }
  render() {
    const p = this.current;
    this.page.hidden = !p;
    this.page.className = `page p-${this.top}`;
    this.page.innerHTML = p ? p.html(this.stack.at(-1).arg) : '';
    this.page.scrollTop = 0;
    this.sync();
    if (!p) { document.activeElement?.blur?.(); return; }
    p.enter?.(this.stack.at(-1).arg);
    (this.page.querySelector('[data-first]') || this.page.querySelector('.btn:not(:disabled)'))?.focus({ preventScroll: true });
  }
  // Which buttons and displays are visible right now
  sync() {
    const g = this.game, s = g?.state, run = s === 'play' || s === 'paused' || s === 'ready', paused = s === 'paused', b = $('pause-btn'), sub = paused && (this.stack.length > 1 || this.touch?.editing || !!this.asking);
    document.body.dataset.state = s || 'boot';
    this.corner.hidden = !window.SplashScreen || window.SplashScreen.open;
    b.hidden = !run;
    b.classList.toggle('is-paused', paused);
    b.classList.toggle('is-off', sub); // only the main pause screen can resume
    b.disabled = sub;
    b.setAttribute('aria-label', paused ? 'Resume' : 'Pause');
    $('mute-btn').classList.toggle('is-muted', this.save.settings.muted);
    $('mute-btn').setAttribute('aria-label', this.save.settings.muted ? 'Turn sound on' : 'Turn sound off');
    const f = !!full() || document.documentElement.classList.contains('fake-full');
    $('fs-btn').classList.toggle('is-full', f);
    $('fs-btn').setAttribute('aria-label', f ? 'Leave full screen' : 'Full screen');
    this.hud.show(run && s !== 'ready');
    if (!this.touch?.editing) this.touch?.show(s === 'play' && this.wantsTouch);
  }
  get wantsTouch() { return this.input.usingTouch || (matchMedia('(pointer: coarse)').matches && !this.input.usingPad); }
  mayResume() { return this.stack.length <= 1 && !this.touch?.editing && !this.asking && !this.blocked; }

  // ---------------------------------------------------------------- What the buttons do
  act(act, arg, b) {
    const g = this.game;
    switch (act) {
      case 'open': this.open(arg); break;
      case 'back': this.goBack(); break;
      case 'play': this.play(arg === 'zen' ? 'zen' : Number(arg)); break;
      case 'again': this.play(g.choice); break;
      case 'pause': if (g.state === 'play') g.pause(); else if (g.state === 'paused' && g.resume()) this.only(''); break;
      case 'resume': if (g.resume()) this.only(''); break;
      case 'restart': this.ask('Start over?', g.mode?.ranked ? 'You keep the points you earned, but this score won’t count.' : 'A new field, from the start. You keep your points.', 'Start over', () => this.play(g.choice)); break;
      case 'leave': if (g.mode?.id === 'zen') this.ask('Finish this session?', 'Your points are already saved.', 'Finish', () => { g.finish(); }); else this.ask('Leave this game?', 'You keep the points you earned, but this score won’t count.', 'Leave', () => { g.toMenu(); this.only('main'); }); break;
      case 'menu': g.toMenu(); this.only('main'); break;
      case 'sound': this.audio.toggleMute(); this.sync(); this.audio.play('click'); break;
      case 'full': this.fullScreen(); break;
      case 'yes': { const f = this.asking; this.closeAsk(); f?.(); break; }
      case 'no': this.closeAsk(); break;
      default: this.current?.act?.(act, arg, b);
    }
  }
  goBack() { if (this.asking) return this.closeAsk(); if (this.top === 'shop' && this.current.stepBack?.()) return; this.back(); }
  paused() { this.quiet(); this.only('pause'); }
  over(result) { this.quiet(); this.hud.show(false); this.only('over', result); }

  async play(mode) {
    const g = this.game, box = $('loading'), bar = box.querySelector('i'), text = box.querySelector('p'), again = box.querySelector('[data-l="again"]');
    if (this.busy) return;
    this.busy = true;
    if (g.state === 'play' || g.state === 'paused' || g.state === 'over') { g.bank(); this.audio.soften(false); }
    this.only('');
    this.quiet();
    this.hud.reset();
    if (this.input.capture && !this.input.usingTouch) this.input.lock(); // inside the click, or the browser refuses
    bar.style.width = '0';
    text.textContent = mode === 'zen' ? 'Growing an endless field' : 'Growing the grass';
    again.hidden = true;
    box.hidden = false;
    const leave = () => { this.busy = false; box.hidden = true; g.cancelStart(); g.toMenu(); this.only('main'); };
    box.querySelector('[data-l="leave"]').onclick = leave;
    for (;;) {
      try {
        const ok = await g.start(mode, (v) => { bar.style.width = `${Math.round(v * 100)}%`; });
        if (!ok) return;
        break;
      } catch (error) {
        if (!this.busy) return;
        console.warn(error);
        this.input.free();
        text.textContent = 'A download failed. Check your connection.';
        again.hidden = false;
        again.focus();
        await new Promise((r) => { again.onclick = r; });
        again.hidden = true;
        text.textContent = 'Growing the grass';
      }
    }
    this.busy = false;
    box.hidden = true;
    this.sync();
    this.hud.begin();
  }

  // ---------------------------------------------------------------- Questions
  ask(title, text, yes, then) {
    this.asking = then;
    const box = $('ask');
    box.innerHTML = `<div class="panel ask"><h2 id="ask-title">${title}</h2><p>${text}</p><div class="pair"><button type="button" class="btn ghost" data-do="no">Cancel</button><button type="button" class="btn go" data-do="yes">${yes}</button></div></div>`;
    this.askFrom = document.activeElement;
    box.hidden = false;
    this.sync();
    box.querySelector('[data-do="no"]').focus({ preventScroll: true });
  }
  closeAsk() { this.asking = null; $('ask').hidden = true; $('ask').innerHTML = ''; this.askFrom?.focus?.({ preventScroll: true }); this.sync(); }

  // ---------------------------------------------------------------- Keyboard and gamepad
  key(e) {
    if (this.blocked) return true;
    if (this.busy) return false;
    const typing = e.target.matches?.('input:not([type="range"]):not([type="checkbox"])');
    if (e.code === 'Escape' || (e.code === 'KeyP' && !typing)) { if (!e.repeat) this.escape(); return true; }
    if (e.code === 'KeyM' && !typing && !e.repeat && !e.ctrlKey) { this.audio.toggleMute(); this.sync(); return true; }
    if ((!this.stack.length && !this.asking) || typing) return false;
    const dir = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.code];
    if (dir && !e.target.matches?.('input[type="range"], select')) { this.move(dir); return true; }
    if (dir && e.target.matches('input[type="range"]') && (dir === 'up' || dir === 'down')) { this.move(dir); return true; }
    return false;
  }
  escape() {
    const g = this.game;
    if (this.touch?.editing) return this.touch.stop(false);
    if (this.asking) return this.closeAsk();
    if (g.state === 'play') return void g.pause();
    if (this.stack.length > 1) { this.audio.play('back'); return this.goBack(); }
    if (g.state === 'paused' && g.resume()) this.only('');
  }
  pad(name) {
    if (this.blocked || this.busy) return;
    const g = this.game;
    if (window.SplashScreen?.open) return;
    if (name === 'start') return this.escape();
    if (g.state === 'play') return;
    if (name === 'b') { if (this.asking || this.stack.length > 1) { this.audio.play('back'); this.touch?.editing ? this.touch.stop(false) : this.goBack(); } return; }
    if (name === 'a') return void document.activeElement?.click?.();
    this.move(name);
  }
  // Moves the selection to the nearest button in a direction
  move(dir) {
    const root = this.asking ? $('ask') : this.page, all = [...root.querySelectorAll('button, a, input, select')].filter((e) => !e.disabled && e.offsetParent), now = document.activeElement;
    if (!all.length) return;
    if (!all.includes(now)) return all[0].focus();
    if (now.type === 'range' && (dir === 'left' || dir === 'right')) { now.value = Number(now.value) + (dir === 'right' ? 1 : -1) * Number(now.step || 1); now.dispatchEvent(new Event('input', { bubbles: true })); return; }
    if (now.tagName === 'SELECT' && (dir === 'left' || dir === 'right')) { now.selectedIndex = Math.max(0, Math.min(now.options.length - 1, now.selectedIndex + (dir === 'right' ? 1 : -1))); now.dispatchEvent(new Event('input', { bubbles: true })); return; }
    const a = now.getBoundingClientRect(), x = a.x + a.width / 2, y = a.y + a.height / 2, v = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir];
    let best = null, least = Infinity;
    for (const e of all) {
      if (e === now) continue;
      const r = e.getBoundingClientRect(), dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom), cx = r.x + r.width / 2 - x, cy = r.y + r.height / 2 - y, along = cx * v[0] + cy * v[1];
      if (along < 4) continue;
      const d = v[0] ? dx + dy * 3 + Math.abs(cy) * 0.3 : dy + dx * 3 + Math.abs(cx) * 0.3;
      if (d < least) { least = d; best = e; }
    }
    best?.focus();
    best?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }
  async fullScreen() {
    const root = document.documentElement;
    try {
      if (full()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else if (canFull()) await window.SplashScreen.fullScreen();
      else { root.classList.toggle('fake-full'); scrollTo(0, 1); } // iPhones: the game already fills the window
    } catch (error) { console.warn('Full screen was refused.', error?.message); }
    this.sync();
  }

  // ---------------------------------------------------------------- Messages
  toast(text) { const t = $('toast'); t.textContent = text; t.hidden = false; $('hint').classList.add('wait'); clearTimeout(this.toastTimer); this.toastTimer = setTimeout(() => { t.hidden = true; $('hint').classList.remove('wait'); }, 2600); }
  quiet() { clearTimeout(this.toastTimer); $('toast').hidden = true; $('hint').classList.remove('wait'); }
  did(what) { this.hud.did(what); }
  pop(n, kind, golden) { this.hud.pop(n, kind, golden); }
  weather(name) { this.hud.weather(name); }
  frame(dt, ms) { this.hud.frame(dt, ms); this.current?.frame?.(dt); }
}
