// The game: menu, opening, run, pause and game over. It moves the rider and Bigfoot, counts the points and
// tells the view, the sound and the pages what happened.
import * as THREE from 'three';
import { SCORE, RIDE, PRESET_ORDER, guessQuality } from './config.js';
import { clamp, damp, lerp, smooth, rng, wrapAngle } from './utils.js';
import { need, later, loaded, holdBackground } from './assets.js';
import { menuNeeds, rideNeeds } from './needs.js';
import { View } from './view.js';
import { Course, SECTION } from '../generation/course.js';
import { Ride, STEP } from '../physics/ride.js';
import { Tricks, describe } from '../tricks/tricks.js';
import { Weather } from '../weather/weather.js';
import { Rider } from '../characters/rider.js';
import { Antics } from '../characters/antics.js';
import { Bigfoot } from '../characters/bigfoot.js';
import { Chaser } from '../characters/chaser.js';
import { Pickups } from '../effects/pickups.js';
import { boardOf } from '../customization/boards.js';
import { helmetOf } from '../customization/helmets.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), INTRO = 5.2, MENU_S = 15, MENU_SEED = 4271;
const MOOD_ORDER = ['morning', 'midday', 'golden', 'dusk', 'moonlit'], query = new URLSearchParams(location.search);

export class Game {
  constructor({ save, audio, input, ui }) {
    this.save = save; this.audio = audio; this.input = input; this.ui = ui; this.state = 'boot'; this.view = new View(document.getElementById('view')); this.tricks = new Tricks(); this.weather = new Weather(); this.scale = 1; this.scaleTo = 1; this.acc = 0; this.pos = V(); this.nor = V(0, 1, 0); this.eye = V(); this.aim = V(); this.shot = 'main'; this.turn = 0; this.turnTo = 0; this.slow = 0; this.stats = null; this.fixed = query.has('fixed'); this.last = 0; this.roll = 0; this.lead = 0.4; this.ready = false;
  }

  // ---------------------------------------------------------------- Loading
  async load(onProgress) { await need(menuNeeds(this.save.gfx), onProgress); this.menuReady(); later(rideNeeds(this.save.gfx)); }
  menuReady() {
    const v = this.view; this.rider = new Rider(v.scene); this.rider.setDetail(this.save.gfx.textures !== 'low'); this.graphics(); this.dress(); this.display = this._display(); this.antics = new Antics({ view: v, rider: this.rider, audio: this.audio, ground: (x, z) => this.course.surface(x, v.origin.s - z) - v.origin.y }); this.menu(true); this.ready = true; this.last = performance.now(); v.renderer.setAnimationLoop((t) => this.frame(t)); this.scatterFor = Object.keys(this.view.scatter.batches).length;
  }
  graphics() { const g = this.save.gfx, v = this.view; v.userScale = this.save.settings.resolution; v.cams.calm = !this.save.settings.shake; v.configure(g, this.save.preset); this.rider?.setDetail(g.textures !== 'low'); if (this.ready) { later([...menuNeeds(g), ...rideNeeds(g)]); if (this.course) { v.terrain.update(this.ride?.s ?? 0, 60); v.scatter.tick = 0; } } }
  look(over = {}) { const d = this.save.data; return { board: boardOf(over.board || d.board), helmet: helmetOf(over.helmet || d.helmet), jacket: over.jacket || d.jacket, pants: over.pants || d.pants, gloves: over.gloves || d.gloves }; }
  dress(over) { this.rider.dress(this.look(over)); } // over: something from the shop to try on
  _display() { const g = new THREE.Group(); for (const m of this.rider.board.children) { const c = new THREE.Mesh(m.geometry, m.material); c.castShadow = true; g.add(c); } g.visible = false; this.view.scene.add(g); return g; }

  // ---------------------------------------------------------------- Menu
  menu(first = false) {
    this.state = 'menu'; this.antics.stop(); this.stats = null; this.scale = this.scaleTo = 1; const v = this.view; v.cams.moved = 0; const pick = ['morning', 'golden', 'golden', 'dusk'][Math.floor(Math.random() * 4)]; v.setMood(query.get('mood') || pick); this.weather.start(query.get('weather') || (Math.random() < 0.7 ? 'light' : 'medium')); this.weather.left = 1e9; this.weather.update(0); v.light(this.weather); this.course = new Course(MENU_SEED); this.ride = new Ride(this.course); this.ride.s = this.ride.ps = MENU_S; this.ride.x = this.ride.px = this.course.center(MENU_S) + 0.4; this.ride.y = this.ride.py = this.course.surface(this.ride.x, MENU_S);
    v.setCourse(this.course, 0); v.terrain.update(MENU_S, first ? 400 : 1500); if (this.bigfoot) this.bigfoot.root.visible = false; this.pickups?.update(null, v.origin, 0, 0); this.rider.visible = true; this.shot = 'main'; this.turn = this.turnTo = 0; this._shot(0, true); this.audio.setMusic('menu'); this.audio.quiet?.(); holdBackground(false); v.post.speed = 0;
  }
  // which: main, board, helmet, outfit. The camera moves to the thing that is being chosen.
  show(which) { if (which !== 'main') this.antics.stop(); this.shot = which; this.turnTo = which === 'outfit' ? 0.25 : which === 'helmet' ? 0.35 : which === 'board' ? -0.5 : 0; this.turn = ((this.turn + Math.PI) % (Math.PI * 2)) - Math.PI; if (which === 'board') this.dress(); }
  // Is this place on the page on the rider? He can be tapped in the main menu, and then he does something silly.
  over(x, y) {
    if (this.state !== 'menu' || this.shot !== 'main' || !this.rider.visible) return false; const c = this.view.camera, at = (v) => { v.project(c); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }, p = this.pos, [fx, fy] = at(V(p.x, p.y, p.z)), [, hy] = at(V(p.x, p.y + 1.9, p.z)), tall = Math.max(60, fy - hy), [bx, by] = at(this.rider.spot('chest', 0, 0, 0, V()));
    return (Math.abs(x - fx) < tall * 0.30 && y > hy - tall * 0.05 && y < fy + tall * 0.08) || Math.hypot(x - bx, y - by) < tall * 0.42;
  }
  poke(x, y) { if (!this.over(x, y)) return false; this.turnTo = 0; this.turn = wrapAngle(this.turn); this.antics.tap(); return true; }
  drag(dx) { this.turnTo += dx * 0.009; this.turned = 2.5; }
  _shot(dt, snap = false) {
    const v = this.view, r = this.ride, p = v.toScene(this.pos, r.x, r.y, r.s), up = innerHeight > innerWidth, wide = !up; this.turned = Math.max(0, (this.turned || 0) - dt); if (!this.turned && this.shot !== 'main') this.turnTo += dt * (this.shot === 'board' ? 0.55 : 0.22); this.turn = damp(this.turn, this.turnTo, 8, dt);
    const S = { main: [V(p.x - 1.5, p.y + 1.55, p.z + 4.7), V(p.x + 0.1, p.y + 1.02, p.z), 40, 0.20, 0.02], outfit: [V(p.x - 0.5, p.y + 1.25, p.z + 4.0), V(p.x, p.y + 0.93, p.z), 38, 0.23, -0.22], helmet: [V(p.x - 0.25, p.y + 1.72, p.z + 1.75), V(p.x, p.y + 1.62, p.z), 30, 0.23, -0.22], board: [V(p.x - 0.3, p.y + 1.15, p.z + 3.3), V(p.x, p.y + 0.93, p.z), 37, 0.23, -0.22] }[this.shot];
    const t = v.time, sway = this.shot === 'main' ? 1 : 0.3; S[0].x += Math.sin(t * 0.17) * 0.35 * sway; S[0].y += Math.sin(t * 0.23) * 0.10 * sway; const gag = this.shot === 'main' ? this.antics.update(dt) : null, calm = v.cams.calm, tilt = calm ? 0 : this.antics.cam; if (gag && !calm) S[0].lerp(S[1], 0.22 * this.antics.near); S[1].y += tilt; S[0].y -= tilt * 0.12; if (snap) v.cams.set(S[0], S[1], S[2]); v.cams.hold(dt || 0.001, S[0], S[1], S[2], 3.2, v.course.height(r.x, r.s - 4) - v.origin.y + 0.5); v.offset(wide ? S[3] + (this.shot === 'main' && innerHeight <= 480 ? 0.08 : 0) : 0, wide ? 0 : S[4]); const board = this.shot === 'board'; this.rider.visible = !board; this.display.visible = board; if (board) { this.display.position.set(p.x, p.y + 0.90, p.z); this.display.rotation.set(0, this.turn + Math.PI / 2, 0); this.display.children.forEach((m) => { m.rotation.z = Math.PI / 2; m.rotation.y = 0; }); this.display.rotation.x = 0.05; }
    this.rider.pose(dt, gag || { state: 'stand', lookYaw: -0.12 + Math.sin(t * 0.31) * 0.18, lookDown: -0.03 }); const n = this._normal(r.x, r.s); this.rider.place(p, n.lerp(_up, 0.75), Math.PI / 2 - this.turn, 0); if (gag) this.antics.after(dt, p); v.fill.position.set(p.x - 3, p.y + 3.2, p.z + 6); v.fill.target.position.copy(p); v.fill.target.updateMatrixWorld(); v.fill.intensity = this.view.sky.now.night ? 0.9 : 1.35; v.post.focus = this.view.fx.dof ? 4.4 - (this.shot === 'helmet' ? 2.7 : 0) : 0; v.post.aperture = 0.22; return p;
  }
  _normal(x, s) { const c = this.course, e = 0.6; return V(-(c.surface(x + e, s) - c.surface(x - e, s)) / (2 * e), 1, (c.surface(x, s + e) - c.surface(x, s - e)) / (2 * e)).normalize(); }

  // ---------------------------------------------------------------- A run
  // Waits for the files a run needs. Resolves false when the player went back to the menu instead.
  async play(quick = false) {
    if (this.starting) return; this.starting = true;
    try { const list = [...menuNeeds(this.save.gfx), ...rideNeeds(this.save.gfx)]; if (!loaded(list)) { const ok = await this.ui.loading((step) => need(list, step)); if (!ok) return; } this._people(); this.begin(quick); } finally { this.starting = false; }
  }
  _people() { const v = this.view; v.scatter.configure(this.save.gfx); if (!this.pickups) this.pickups = new Pickups(v.scene); if (!this.bigfoot) this.bigfoot = new Bigfoot(v.scene, this.save.gfx.textures !== 'low'); if (!this.warm) { this.warm = true; const b = this.bigfoot.root; b.visible = true; v.renderer.compile(v.scene, v.camera); b.visible = false; } }
  begin(quick) {
    this.antics.stop();
    const v = this.view, seed = query.has('seed') ? Number(query.get('seed')) >>> 0 : (Math.random() * 2 ** 32) >>> 0; this.seed = seed; const r = rng(seed, 3); this.random = r; this.course = new Course(seed); this.ride = new Ride(this.course, (e, d) => this.event(e, d)); this.chaser = new Chaser(this.course, r, (e, d) => this.beast(e, d)); this.weather = new Weather(r); if (query.get('weather')) this.weather.start(query.get('weather'));
    this.moodAt = Math.floor(r() * MOOD_ORDER.length); const m = query.get('mood') || MOOD_ORDER[this.moodAt]; this.moodAt = MOOD_ORDER.indexOf(m); this.moodStart = 2200; v.setMood(m); this.weather.update(0); v.light(this.weather); if (query.has('from')) this.ride.reset(Number(query.get('from')));
    v.setCourse(this.course, this.ride.s); v.terrain.update(this.ride.s, 2500); this.tricks.reset(); this.stats = { score: 0, bonus: 0, tokens: 0, distance: 0, streak: 0, escapes: 0, near: 0 }; this.acc = 0; this.scale = this.scaleTo = 1; this.slow = 0; this.roll = 0; this.resSpin = 0; this.resFlip = 0; this.input.clear(); this.view.fill.intensity = 0; v.post.focus = 0; v.offset(0, this._raise()); v.off.x = v.off.y = 0.0001; v._offset(); this.display.visible = false; this.rider.visible = true; this.bigfoot.root.visible = false; this.held = false; this.dress(); holdBackground(true); this.endAt = 0; this.mile = 0; this.zone = '';
    this.frameTimes = []; this.introT = quick ? 1 : 0; this.state = 'intro'; this.audio.setMusic('ride'); this.audio.play('start'); this.ui.run(!quick); if (quick) this.go(true);
  }
  go(snap = false) { // the opening is over or was skipped
    if (this.state !== 'intro') return; const jump = this.introT < 0.98; this.state = 'run'; this.input.enabled = true; this.input.clear(); this.ride.reset(this.ride.s); if (jump || snap) this._chase(0.016, true); this.ui.go();
  }
  pause() { if (this.state !== 'run' && this.state !== 'intro') return; this.before = this.state; this.state = 'paused'; this.input.enabled = false; this.input.clear(); this.audio.hold(); this.ui.pause(); }
  // Only the pause screen's own Resume may call this. ui.canResume() refuses while any other page is open.
  resume() { if (this.state !== 'paused' || !this.ui.canResume()) return; this.state = this.before; this.input.enabled = this.state === 'run'; this.input.clear(); this.last = performance.now(); this.audio.release(); this.ui.resumed(); }
  restart() { this.audio.release(); this.input.enabled = false; this.play(true); }
  quit() { this.audio.release(); this.input.enabled = false; this.menu(); }

  // ---------------------------------------------------------------- What happens
  get score() { return Math.floor(this.ride.distance * SCORE.perMetre) + this.stats.bonus; }
  give(points, text, kind = '', at = null) { this.stats.bonus += points; this.ui.points(points, text, kind, at); }
  event(e, d) {
    const r = this.ride, A = this.audio, v = this.view, p = v.toScene(_a, r.x, r.y, r.s), P = v.powder;
    if (e === 'launch') { if (d.perfect) { A.play('pop'); this.ui.note('Perfect pop!', 'ice'); } A.play(d.ramp ? 'launch' : 'jump'); P.burst(p.x, p.y, p.z, d.ramp ? 14 : 8, 2.6, 0.8, r.vx, -r.vs); this.lastSpin = this.lastFlip = 0; }
    else if (e === 'land') {
      this.resSpin = r.offSpin || 0; this.resFlip = r.offFlip || 0; const h = clamp(d.hard / 14, 0.15, 1.3); if (d.how !== 'crash') { A.play(d.how === 'rough' ? 'rough' : 'land', { hard: h }); P.burst(p.x, p.y, p.z, 10 + h * 46, 2.5 + h * 4.5, 0.9 + h * 0.7, r.vx * 0.7, -r.vs * 0.75, true); if (h > 0.55) v.cams.bump(h * 0.55); }
      const t = this.tricks.land(d); if (!t) return; if (t.failed) { this.ui.trickFail(t.name); return; } this.stats.bonus += t.total; r.boost = Math.min(1, r.boost + 0.10 * t.lines.length + (t.how === 'clean' ? 0.06 : 0)); this.ui.trick(t); A.play(t.combo || t.mult > 1.4 ? 'combo' : 'trick', { level: Math.floor((t.mult - 1) / 0.5), delay: 0.08 });
    } else if (e === 'near') { this.stats.near++; this.tricks.hold(); this.give(Math.round(SCORE.nearMiss * this.tricks.multiplier), 'Close call', 'near'); A.play('whoosh'); r.boost = Math.min(1, r.boost + 0.06); }
    else if (e === 'over it') { const n = d.thing.type; this.give(Math.round(75 * this.tricks.multiplier), n.startsWith('log') ? 'Log jump' : n.startsWith('rock') ? 'Rock hop' : 'Clean over', 'near'); }
    else if (e === 'smash') { this._break(d.thing); this.give(Math.round((d.thing.type === 'snowman' ? SCORE.snowman : 25) * this.tricks.multiplier), d.thing.type === 'snowman' ? 'Snowman smash' : 'Gate bash', 'near'); }
    else if (e === 'scrape') { A.play(d.thing.type.startsWith('rock') || d.thing.type.startsWith('ice') ? 'rock' : 'wood'); v.cams.bump(0.5); P.burst(p.x, p.y + 0.6, p.z, 24, 4, 0.9, r.vx, -r.vs * 0.6, true); this.ui.note('Careful!', 'red'); }
    else if (e === 'crash') { A.play('crash'); if (d.thing) A.play(d.thing.type.startsWith('rock') || d.thing.type.startsWith('ice') ? 'rock' : 'wood'); v.cams.bump(1); P.burst(p.x, p.y + 0.2, p.z, 46, 7.5, 1.1, r.vx, -r.vs, true); if (d.thing?.type.startsWith('tree')) this._dust(d.thing); this.tricks.chain = 0; this.tricks.chainLeft = 0; this.stats.streak = 0; this.ui.hurt(r.hearts); this.slow = d.dead ? 1.1 : 0.35; navigatorBuzz(d.dead ? 200 : 90); if (d.dead) this.input.enabled = false; }
    else if (e === 'up') P.burst(p.x, p.y, p.z, 12, 2, 0.8); else if (e === 'over') this.finish('crash'); else if (e === 'caught') { this.input.enabled = false; this.held = true; this.endAt = v.time + 4.1; this.catchT = 0; v.cams.bump(1); P.burst(p.x, p.y, p.z, 70, 6, 1.6, 0, 0, true); }
  }
  _break(t) { this.view.scatter.tick = 0; const p = this.view.toScene(_b, t.x, t.y, t.s); this.view.powder.burst(p.x, p.y + 0.8, p.z, 70, 6, 1.3, this.ride.vx * 0.6, -this.ride.vs * 0.7); this.audio.play('smash'); }
  _dust(t) { const p = this.view.toScene(_b, t.x, t.y, t.s), P = this.view.powder; for (let i = P.chance(46); i > 0; i--) { const h = 1.5 + Math.random() * t.h * 0.7, a = Math.random() * 6.28, q = (1 - h / t.h) * 1.8; P.add(p.x + Math.cos(a) * q, p.y + h, p.z + Math.sin(a) * q, Math.cos(a) * 0.8, -0.5, Math.sin(a) * 0.8, 1.2 + Math.random() * 1.2, 0.4, 1.9, 0.55, undefined, 3.4, 1.4); } } // snow falling out of the branches
  beast(e, d) { // what Bigfoot does
    const A = this.audio, r = this.ride, c = this.chaser, near = clamp(1.15 - Math.abs(c.gap) / 60, 0.25, 1);
    if (e === 'appear') { this.bigfoot.root.visible = true; this.slow = 0.95; A.play('warn'); A.play('roar', { delay: 0.12 }); A.setMusic('bigfoot'); this.ui.beast('Bigfoot is coming!'); navigatorBuzz(160); const p = this.view.toScene(_b, c.x, this.course.height(c.x, c.s), c.s); this.view.powder.burst(p.x, p.y + 0.5, p.z, 120, 8, 2.4); this.view.cams.bump(0.6); }
    else if (e === 'windup') { A.play('grunt', { vol: near }); this.ui.beast('Dodge!', true); } else if (e === 'lunge') { A.play('lunge', { vol: near }); this.view.cams.bump(0.4); } else if (e === 'missed') { this.view.cams.bump(0.5); const p = this.view.toScene(_b, c.x, this.course.height(c.x, c.s), c.s); this.view.powder.burst(p.x, p.y + 0.4, p.z, 80, 6, 2.1); this.give(Math.round(200 * this.tricks.multiplier), 'Bigfoot dodged', 'near'); A.play('step'); }
    else if (e === 'trample') { this._break(d.thing); } else if (e === 'escaped') { this.stats.escapes++; this.give(SCORE.bigfootEscape, 'Escaped Bigfoot', 'gold'); A.play('escape'); this.ui.beast(''); this.ui.note('You outran Bigfoot!', 'gold'); A.setMusic('ride'); r.boost = 1; } else if (e === 'caught') { A.play('caught'); A.setMusic('menu'); this.ui.beast(''); this.ui.note('Bigfoot got you!', 'red'); } else if (e === 'gone') this.bigfoot.root.visible = false;
  }
  _tokens() {
    const r = this.ride, i = Math.floor(r.s / SECTION), my = r.y + (r.state === 'air' ? 0.6 : 0.9);
    for (let j = i; j <= i + 1; j++) for (const t of this.course.section(j).tokens) {
      if (t.gone) continue; const dx = t.x - r.x, ds = t.s - r.s, dy = t.y - my, d2 = dx * dx + ds * ds + dy * dy; if (d2 > 14 || r.state === 'crash') continue; if (d2 > 2.9) { const k = 0.13; t.x -= dx * k; t.y -= dy * k; t.s -= ds * k * 0.5; t.pull = true; continue; } // a light pull when it's close
      t.gone = true; this.stats.tokens++; this.stats.streak++; const flake = t.kind === 'flake', pts = flake ? SCORE.flake : SCORE.token; this.audio.play(flake ? 'crystal' : 'token', { pitch: 2 ** (Math.min(this.stats.streak % 13, 12) / 24) }); this.give(pts, '', flake ? 'crystal' : 'token', t); r.boost = Math.min(1, r.boost + (flake ? 0.15 : 0.03)); this.ui.token(); const p = this.view.toScene(_b, t.x, t.y, t.s); for (let k = this.view.powder.chance(flake ? 14 : 7); k > 0; k--) this.view.powder.add(p.x, p.y, p.z, (Math.random() - 0.5) * 6 + r.vx * 0.8, Math.random() * 4, (Math.random() - 0.5) * 6 - r.vs * 0.8, 0.5, 0.07, 0.02, 1, 4, 5, 1);
      if (this.stats.tokens % RIDE.tokensPerHeart === 0 && r.hearts < RIDE.hearts) { r.hearts++; this.audio.play('heart'); this.ui.heart(r.hearts); }
    }
  }
  finish(why) {
    if (this.state !== 'run') return; this.state = 'over'; this.input.enabled = false; const T = this.tricks, s = this.stats, score = this.score, run = { why, score, distance: Math.floor(this.ride.distance), tokens: s.tokens, tricks: T.count, best: T.best.name, bestPoints: T.best.points, escapes: s.escapes, topSpeed: this.ride.topSpeed, currency: Math.floor(score * SCORE.currencyShare) + s.tokens * 10, seed: this.seed };
    Object.assign(run, this.save.finishRun(run)); run.oldBest = run.best; this.run = run; run.best = T.best.name; this.audio.setMusic('menu'); this.audio.play(run.record && score > 0 ? 'record' : 'over'); this.ui.over(run); holdBackground(false);
  }

  // ---------------------------------------------------------------- Every frame
  frame(now) {
    const raw = clamp((now - this.last) / 1000, 0, 0.25), dt = Math.min(raw, 0.05); this.last = now; if (!raw) return; this.input.pads(); if (this.ui.blocked) return; const v = this.view, s = this.state;
    if (s === 'paused') { if (this.dirty) { this.dirty = false; this._draw(0); } return; }
    this.weather.update(dt); if (s === 'menu') { v.light(this.weather); const p = this._shot(dt); v.draw(dt, this.course, p, this.ride.s, this.weather, 2); }
    else if (s === 'intro') { this.introT += dt / INTRO; v.light(this.weather); this._visuals(dt, 1); const r = this._riderData(); v.cams.moved = 0; if (this.introT >= 1) { this.go(); this._chase(dt, true); } else v.cams.intro(dt, this.introT, r, this._floor()); v.draw(dt, this.course, this.pos, this.ride.s, this.weather, 4); }
    else { this._run(dt); this._draw(dt); }
    this._adapt(raw);
  }
  _run(dt) {
    const r = this.ride, v = this.view; this.slow = Math.max(0, this.slow - dt); this.scaleTo = this.slow > 0 ? (r.dead ? 0.35 : 0.42) : 1; this.scale = damp(this.scale, this.scaleTo, 9, dt); const gdt = dt * this.scale; this.gdt = gdt;
    this.acc += gdt; const input = this.input.read(); let n = 0; while (this.acc >= STEP && n < 12) { r.step(input); input.jump = false; this.chaser.update(STEP, r); this.acc -= STEP; n++; } if (n === 12) this.acc = 0; if (n && this.state === 'run' && !r.dead) this._tokens(); if (n === 0 && input.jump) this.input.jumped = true; this.tricks.tick(gdt, r.flying);
    if (r.state === 'air') { const q = describe({ spins: Math.trunc(r.spin / Math.PI + Math.sign(r.spin) * 0.15), flips: Math.trunc(r.flip / (Math.PI * 2) + Math.sign(r.flip) * 0.18), grabTime: r.grabTime, grabKind: r.lastGrab || 0 }); this.ui.airborne(q, r.air); const a = Math.floor(Math.abs(r.spin) / Math.PI), b = Math.floor(Math.abs(r.flip) / (Math.PI * 2)); if (a > (this.lastSpin || 0) || b > (this.lastFlip || 0)) this.audio.play('spin', { pitch: 1 + a * 0.05 }); this.lastSpin = a; this.lastFlip = b; } else this.ui.airborne(null);
    if (this.held && v.time > this.endAt) { this.held = false; this.finish('bigfoot'); } this.course.forget(Math.floor(r.s / SECTION) - 5); this.stats.distance = r.distance;
    const D = r.distance - this.moodStart; if (D > 0) { const t = clamp(D / 700, 0, 1), a = MOOD_ORDER[this.moodAt], b = MOOD_ORDER[(this.moodAt + 1) % 5]; v.setMood(a, b, smooth(0, 1, t)); if (t >= 1) { this.moodAt = (this.moodAt + 1) % 5; this.moodStart = r.distance + 1800; v.setMood(b); } } v.light(this.weather);
    const z = this.course.zoneAt(r.s); if (z !== this.zone && this.state === 'run') { if (this.zone && this.zone.id !== z.id) this.ui.zone(z); this.zone = z; } const mile = Math.floor(r.distance / 1000); if (mile > this.mile) { this.mile = mile; this.ui.note(`${mile} km`, 'ice'); }
  }
  _draw(dt) { this._visuals(this.state === 'run' || this.state === 'over' ? this.gdt || 0 : dt, this.acc / STEP); this._chase(dt); this.view.rebase(this.ride.s); this.view.draw(dt, this.course, this.pos, this.ride.s, this.weather); this.ui.hud(this, dt); }
  _riderData() { const r = this.ride; const g = -(this.course.base(r.s + 7) - this.course.base(Math.max(0, r.s - 5))) / 12; this.grade = g; return Object.assign((this._rd ??= {}), { x: this.pos.x, y: this.pos.y, z: this.pos.z, vx: r.vx, vy: r.vy, speed: r.speed, heading: r.heading, air: r.state === 'air', high: this.high || 0, steer: r.steer, boosting: r.boosting, crash: r.state === 'crash', slope: g, hunted: this.chaser?.hunting && this.chaser.passed ? clamp(1.5 - this.chaser.gap / 9, 0, 1) : 0 }); }
  _raise() { return innerHeight > innerWidth * 1.15 ? -0.12 : 0; } // upright phones: the rider sits above the touch buttons
  _floor() { const c = this.view.cams.at, o = this.view.origin; return this.course.surface(c.x, o.s - c.z) - o.y + 1.0; }
  _chase(dt, snap = false) {
    const v = this.view, r = this.ride, far = this.chaser?.hunting ? clamp(1.25 - Math.max(0, this.chaser.gap) / 45, 0.45, 1) : 0, d = this._riderData(); v.cams.moved = snap ? 0 : this.movedS || 0;
    if (this.held || r.state === 'caught') { this.inWay = damp(this.inWay || 0, 0, 9, dt); this.bigfoot.clear(this.inWay); this.catchT = (this.catchT || 0) + dt; const b = this.bigfoot.root.position, a = 0.5 + this.catchT * 0.16; v.cams.hold(dt, _a.set(b.x + Math.sin(a) * 6.8, b.y + 2.4, b.z - Math.cos(a) * 6.8), _b.set(b.x, b.y + 2.3, b.z), 48, 2.6, this._floor()); v.post.speed = 0; return; }
    v.offset(0, this._raise()); v.cams.chase(dt, d, far, this._floor(), snap); { const b = this.bigfoot?.root.position, e = v.cams.at, q = b ? (e.z - b.z) / Math.max(0.1, e.z - d.z) : 0; this.inWay = damp(this.inWay || 0, b && this.chaser.active && q > -0.1 && q < 0.95 && Math.abs(b.x - lerp(e.x, d.x, q)) < 2.6 ? 1 : 0, 7, dt); this.bigfoot?.clear(this.inWay); } const S = v.gfx.blur ? clamp((r.speed - 10) / 16, 0, 1) + (r.boosting ? 0.35 : 0) : 0; v.post.speed = damp(v.post.speed, this.state === 'over' ? 0 : S, 4, dt); v.post.desat = damp(v.post.grade.uDesat, r.dead ? 0.35 : 0, 2, dt);
  }
  // Puts the rider, Bigfoot and the snow around them where they are now. k: how far between the last two steps
  _visuals(dt, k) {
    const v = this.view, r = this.ride, c = this.course, P = v.powder, x = lerp(r.px, r.x, k), y = lerp(r.py, r.y, k), s = lerp(r.ps, r.s, k); this.movedS = s - (this.lastS ?? s); if (Math.abs(this.movedS) > 20) this.movedS = 0; this.lastS = s; const p = v.toScene(this.pos, x, y, s), ground = r.state === 'ride' || r.state === 'crash'; this.high = r.state === 'air' ? y - c.surface(x, s) : 0; this.nor.set(r.nx, r.ny, -r.ns);
    this.resSpin = damp(this.resSpin || 0, 0, 9, dt); this.resFlip = damp(this.resFlip || 0, 0, 10, dt); const bank = r.state === 'ride' ? clamp(r.edge * (0.28 + clamp(r.speed / 40, 0, 1) * 0.55), -0.85, 0.85) : r.state === 'air' ? r.steer * 0.16 : 0; this.roll = damp(this.roll, bank, 10, dt);
    const vy = r.vy, hh = Math.max(0.01, this.high), toLand = r.state === 'air' ? (vy + Math.sqrt(vy * vy + 2 * RIDE.gravity * hh)) / RIDE.gravity - (this.grade || 0.4) * 0.2 : 1;
    const caught = r.state === 'caught', intro = this.state === 'intro'; const pose = (this._po ??= {}); Object.assign(pose, { state: caught ? 'held' : intro && this.introT < 0.55 ? 'stand' : r.state === 'ride' ? 'ride' : r.state, spin: (r.state === 'air' ? r.spin : 0) + this.resSpin, flip: (r.state === 'air' ? r.flip : 0) + this.resFlip, spinV: r.spinV, flipV: r.flipV, edge: r.edge, lean: r.lean, speed: r.speed, compress: r.compress, stumble: r.stumble > 0, grab: r.grab, grabKind: r.grabKind, switched: r.switched, boosting: r.boosting, vy, air: r.air, toLand, ice: r.ice, crash: r.crash, crashTime: r.crashTime, crashKind: r.crashKind, crashSide: r.crashSide, crashSpeed: r.crashSpeed, crashFlip: r.crashFlip, dead: r.dead, lookYaw: 0.9 * smooth(0.2, 0.5, this.introT), fist: intro ? smooth(0.12, 0.2, this.introT) * (1 - smooth(0.34, 0.42, this.introT)) : r.state === 'ride' && r.landed > 0 && r.landing?.peak > 4.5 ? 0 : 0 });
    this.rider.pose(dt, pose); if (intro) { const turn = 1 - smooth(0.42, 0.66, this.introT); this.rider.place(p, this._normal(r.x, r.s), turn * 1.45, 0); if (this.introT > 0.6) P.add(p.x, p.y + 0.05, p.z + 0.7, 0, 0.5, 1, 0.5, 0.2, 0.8, 0.25); }
    else if (!caught) { const off = r.slip * 0.35 * (r.state === 'ride' ? 1 : 0); this.rider.place(p, this.nor, r.heading + off, this.roll); this.rider.visible = !(r.ghost > 0 && r.state === 'ride' && r.time > 3 && Math.sin(v.time * 32) > 0.35); }
    if (dt > 0 && r.state === 'ride' && !intro) this._spray(dt, r, p, s, x); if (dt > 0 && r.state === 'crash' && y - c.surface(x, s) < 0.35) for (let i = P.chance(r.speed * dt * 6); i > 0; i--) P.add(p.x + (Math.random() - 0.5), p.y + 0.2, p.z + (Math.random() - 0.5), r.vx * 0.5 + (Math.random() - 0.5) * 3, 1.5 + Math.random() * 3, -r.vs * 0.5 + (Math.random() - 0.5) * 3, 1.1, 0.3, 1.2, 0.4);
    this.pickups?.update(c, v.origin, s, v.time); this._bigfoot(dt, p); const st = this.weather.now.storm; this.audio.ride({ on: this.state === 'run' && !caught, speed: r.speed, air: r.state === 'air', edge: r.edge, ice: r.ice, storm: st, calm: false });
  }
  _spray(dt, r, p, s, x) {
    const v = this.view, P = v.powder, e = Math.abs(r.edge), sp = clamp(r.speed / 38, 0, 1.3), dry = 1 - r.ice * 0.85, side = -Math.sign(r.edge || 1), hx = Math.sin(r.heading), hz = -Math.cos(r.heading), rx = -hz, rz = hx, brake = Math.max(0, -r.lean) * sp;
    for (let i = P.chance(dt * dry * sp * (46 + e * 300 + brake * 260 + (r.boosting ? 140 : 0))); i > 0; i--) { const a = Math.random() * 1.4 - 0.75, q = 0.5 + Math.random(), out = side * (e * 5.2 * sp + 0.4) * q + (Math.random() - 0.5) * (1 + brake * 6), up = (0.8 + e * 3.6 * sp + brake * 3) * q; P.add(p.x + hx * a + rx * side * 0.13, p.y + 0.04, p.z + hz * a + rz * side * 0.13, r.vx * 0.55 + rx * out, up + r.vy * 0.5, -r.vs * 0.55 + rz * out, 0.55 + Math.random() * 0.75, 0.14 + sp * 0.12, 0.7 + e * 1.1 * sp + brake * 0.9, 0.34 + e * 0.34, undefined, 5.5, 2.2); if (Math.random() < 0.55) P.add(p.x + hx * a, p.y + 0.05, p.z + hz * a, r.vx * 0.7 + rx * out * 1.2, up * 1.35 + r.vy * 0.5, -r.vs * 0.7 + rz * out * 1.2, 0.5 + Math.random() * 0.4, 0.035 + Math.random() * 0.03, 0.02, 0.95, 4, 12, 0.6); }
    const h = r.heading + r.slip * 0.35, skid = Math.abs(r.slip); v.trail.add(this.course, v.origin, x, s, Math.sin(h), Math.cos(h), 0.17 + skid * 0.45 + e * 0.05, clamp((0.35 + e * 0.65) * dry, 0.1, 1), r.ice < 0.75 && !r.ramp);
    if (this.weather.now.wind > 3 && v.fx.drift) for (let i = P.chance(dt * this.weather.now.wind * 1.5 * v.fx.drift); i > 0; i--) { const a = (Math.random() - 0.5) * 46, d = 8 + Math.random() * 60, X = p.x + a, S = s + d, y = this.course.height(X, S) - v.origin.y; P.add(X, y + 0.25, -(S - v.origin.s), this.weather.x * 1.1, 0.3, this.weather.z * 1.1, 2.4, 0.9, 3.4, 0.16, undefined, 0.1, 0.35); } // snow drifting over the ground
  }
  _bigfoot(dt, p) {
    const c = this.chaser, B = this.bigfoot; if (!c || !B || !c.active) { if (B) B.root.visible = false; return; } const v = this.view, o = this.course, y = o.surface(c.x, c.s), at = v.toScene(_a, c.x, y, c.s), slope = -(o.height(c.x, c.s + 1.5) - o.height(c.x, c.s - 1.5)) / 3; if (dt > 0 || !B.posed) { B.update(dt, c, at, (X, Z) => o.surface(X, v.origin.s - Z) - v.origin.y, Math.atan(slope)); B.posed = true; } B.root.updateMatrixWorld(true); const near = clamp(1.2 - Math.abs(c.gap) / 55, 0, 1);
    if (B.step && dt > 0) { this.audio.play('step', { vol: near }); if (near > 0.5) v.cams.bump(near * 0.32); v.powder.burst(at.x, at.y + 0.1, at.z, 11, 3.4, 1.7, 0, -c.v * 0.5); } if (c.state === 'tired' && dt > 0 && Math.sin(v.time * 6) > 0.99) this.audio.play('pant', { vol: near }); if (dt > 0 && c.state === 'chase' && Math.random() < dt * 0.5) this.audio.play('grunt', { vol: near, pitch: 0.8 + Math.random() * 0.4 });
    if (this.ride.state === 'caught') { const h = B.between(_b), kick = Math.sin(v.time * 7) * 0.07; _side.set(1, kick, 0).applyQuaternion(B.root.quaternion).normalize(); h.addScaledVector(_side, -0.92); h.y += 0.32; this.rider.place(h, _side, -c.face + Math.sin(v.time * 5) * 0.10, Math.sin(v.time * 9) * 0.15); /* lying in both hands, over his head */ this.rider.visible = true; }
  }
  // Slow frames: first fewer pixels, then, with Auto, the next lower preset.
  _adapt(raw) {
    if (this.fixed || document.hidden || raw > 0.2 || this.state === 'intro') return; const T = (this.frameTimes ??= []); T.push(raw); if (T.length < 100) return; T.sort((a, b) => a - b); const mid = T[50]; T.length = 0; const v = this.view, slow = mid > 1 / 43;
    if (slow && v.resolution > 0.62) { v.resolution = Math.max(0.6, v.resolution - 0.12); v.resize(); } else if (slow && mid > 1 / 34 && this.save.settings.quality === 'auto') { const i = PRESET_ORDER.indexOf(this.save.preset); if (i > 0) { this.save.settings.auto = PRESET_ORDER[i - 1]; this.save.write(); v.resolution = 0.85; this.graphics(); } } else if (mid < 1 / 57 && v.resolution < 1 && this.state === 'menu') { v.resolution = Math.min(1, v.resolution + 0.08); v.resize(); }
  }
}
const _a = V(), _b = V(), _side = V(), _up = V(0, 1, 0), navigatorBuzz = (ms) => { try { navigator.vibrate?.(ms); } catch (e) { /* not allowed */ } };
export { guessQuality };
