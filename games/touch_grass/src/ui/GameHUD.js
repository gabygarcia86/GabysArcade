// What is on the screen during a game: points, time, distance, weather, what earns points right now, floating
// numbers and the hints for new players. The parts in front of the robot fade, so that it can always be seen.
import { SCORE } from '../config.js';
import { clamp, fmt, metres } from '../core/utils.js';
import { ICON } from './icons.js';

const $ = (id) => document.getElementById(id);
const clock = (s) => { const t = Math.ceil(s - 1e-6); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const long = (s) => { const t = Math.floor(s), h = Math.floor(t / 3600); return `${h ? `${h}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}` : Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const SKY = { clear: ICON.clear, rain: ICON.rain, storm: ICON.storm, snow: ICON.snow };
const DOING = { touch: 'Touching grass', roll: 'Rolling', walk: 'Walking in grass' };

export class GameHUD {
  constructor(ui) {
    this.ui = ui;
    this.el = $('hud');
    this.score = $('h-score');
    this.now = $('h-now');
    this.dims = [...document.querySelectorAll('[data-dim]')].map((el) => ({ el, on: false, clear: 0 }));
    this.pops = Array.from({ length: 8 }, () => { const e = document.createElement('div'); e.className = 'pop'; e.hidden = true; e.addEventListener('animationend', () => { e.hidden = true; }); $('pops').appendChild(e); return e; });
    this.popAt = 0;
    this.shown = 0;
    this.was = {};
    this.hint = null;
  }
  show(on) { if (this.el.hidden === on) this.el.hidden = !on; }
  reset() { this.shown = 0; this.was = {}; this.hint = null; $('hint').hidden = true; for (const p of this.pops) p.hidden = true; }
  // Writes to the page only when something has changed
  put(id, v, how = 'textContent') { if (this.was[id] === v) return; this.was[id] = v; $(id)[how] = v; }

  // ---------------------------------------------------------------- Hints: one at a time, and only until they were done once
  begin() {
    const seen = this.ui.save.data.seen;
    this.todo = ['walk', 'touch', 'roll', 'golden'].filter((h) => !seen[h]);
    this.hintIn = 1.4;
    this.walked = 0;
    this.ui.toast(this.ui.game.mode.id === 'zen' ? 'Zen Mode. Take your time.' : 'Go!');
  }
  _hint(name) {
    const t = this.ui.wantsTouch, pad = this.ui.input.usingPad, text = {
      walk: `Walk through the grass to earn points. ${t ? 'Use the joystick.' : pad ? 'Use the left stick.' : 'Use W A S D.'}`,
      touch: t ? 'Hold <b>Touch Grass</b>. It pays the most.' : `Hold <b>${pad ? 'X' : 'F'}</b> to touch the grass. It pays the most.`,
      roll: t ? 'Tap <b>Roll</b>, or hold it to keep rolling.' : `Press <b>${pad ? 'B' : 'E'}</b> to roll, or hold it to keep rolling.`,
      golden: 'Golden grass is close by. Touch it for double points.',
    }[name];
    this.hint = name;
    $('hint').innerHTML = text;
    $('hint').hidden = false;
  }
  did(what) {
    const s = this.ui.save.data.seen;
    if (!s[what]) { s[what] = true; this.ui.save.write(); }
    if (this.todo) this.todo = this.todo.filter((h) => h !== what);
    if (this.hint === what) { this.hint = null; this.hintIn = 1.6; setTimeout(() => { if (!this.hint) $('hint').hidden = true; }, 700); }
  }

  // ---------------------------------------------------------------- Moments
  weather(name) { const w = $('h-weather'); w.classList.remove('new'); void w.offsetWidth; w.classList.add('new'); this.ui.toast(name === 'Clear' ? 'The sky is clearing up' : { 'Light rain': 'Light rain is on its way', Thunderstorm: 'A thunderstorm is rolling in', Snow: 'It is starting to snow' }[name] || name); }
  // A number that floats up from the robot
  pop(n, kind, golden) {
    const g = this.ui.game, at = g._screen(g.body.touching || g.body.rolling ? 1.3 : 1.9), e = this.pops[this.popAt++ % this.pops.length];
    if (!at.front) return;
    e.hidden = true;
    void e.offsetWidth; // starts the animation again
    e.className = `pop ${kind || ''}${golden ? ' golden' : ''}`;
    e.textContent = `+${n}`;
    e.style.left = `${clamp(at.x + (Math.random() - 0.5) * 46, 30, innerWidth - 30)}px`;
    const hint = $('hint'), top = Math.max(innerHeight * 0.34, hint.hidden ? 0 : hint.getBoundingClientRect().bottom + 110); // they rise, and must not cover the hint
    e.style.top = `${clamp(at.y, top, Math.max(top, innerHeight - 90))}px`;
    e.hidden = false;
    this.score.classList.remove('bump');
    void this.score.offsetWidth;
    this.score.classList.add('bump');
  }

  // ---------------------------------------------------------------- Every frame
  frame(dt, ms) {
    const g = this.ui.game, s = this.ui.save.settings;
    $('fps').hidden = !s.fps;
    if (s.fps) { this.fps = this.fps ? this.fps + (ms - this.fps) * 0.05 : ms; if ((this.fpsIn = (this.fpsIn || 0) - 1) < 0) { this.fpsIn = 20; $('fps').textContent = `${Math.round(1000 / this.fps)} fps`; } }
    if (this.el.hidden || !g.mode) return;
    const S = g.scoring, p = S.points;
    if (this.shown !== p) { this.shown = p - this.shown > 60 ? p - 60 : Math.min(p, this.shown + Math.max(1, Math.ceil((p - this.shown) * 0.25))); this.put('h-score', fmt(this.shown)); }
    const timed = g.mode.id === 'timed';
    this.put('h-time', timed ? clock(g.mode.left) : long(g.mode.played));
    $('h-clock').classList.toggle('late', timed && g.mode.left <= 10 && g.mode.left > 0);
    this.put('h-dist', s.distance ? metres(S.stats.distance) : '');
    const w = g.weather, night = w.kind === 'clear' && w.night > 0.5;
    this.put('h-sky', night ? ICON.night : SKY[w.kind], 'innerHTML');
    this.put('h-skyname', night ? 'Clear night' : w.name);
    // what earns points right now
    const b = g.body, kind = g.state === 'play' ? S.kind : this.lastKind;
    this.lastKind = kind;
    let text = '', cls = kind || 'none';
    if (kind) { text = `${S.golden ? 'Golden grass' : DOING[kind]}<b>+${S.rate}/s</b>`; if (S.golden) cls = 'golden'; } else if (g.noGrass && b.touching) text = 'No grass here'; else if (b.grounded && b.here.path < 0.1 && b.speed > 0.4) text = 'Stone path';
    if (text !== this.was.now) { this.was.now = text; if (text) { this.now.innerHTML = text; this.now.className = `now on ${cls}`; } else this.now.classList.remove('on'); }

    if (g.state !== 'play') { for (const d of this.dims) if (d.on) { d.on = false; d.el.classList.remove('behind'); } return; }
    // hints
    if (S.kind === 'walk' && (this.walked += dt) > 1.5) this.did('walk');
    if (!this.hint && this.todo?.length && (this.hintIn -= dt) < 0) { const h = this.todo[0]; if (h !== 'golden' || g.touching.tufts[0]?.d < 900) this._hint(h); }
    if (this.hint === 'golden' && !(g.touching.tufts[0]?.d < 2500)) { this.hint = null; $('hint').hidden = true; }
    // fades the parts in front of the robot
    const r = g.box();
    for (const d of this.dims) {
      const q = d.el.getBoundingClientRect(), m = d.on ? 14 : 0, hit = q.width > 0 && r.right > q.left - m && r.left < q.right + m && r.bottom > q.top - m && r.top < q.bottom + m;
      d.clear = hit ? 0 : d.clear + dt;
      const on = hit || (d.on && d.clear < 0.2);
      if (on !== d.on) { d.on = on; d.el.classList.toggle('behind', on); }
    }
  }
}
