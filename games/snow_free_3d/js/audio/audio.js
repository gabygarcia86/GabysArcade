// All sound goes through here: effects made in code, the wind and the board, and the music.
// Everything runs on Web Audio: master <- music, effects. A made-up echo adds the feel of a valley.
import { Music } from './music.js';
import { SOUNDS } from '../../assets/audio/music-config.js';
import { clamp, lerp } from '../core/utils.js';

export class AudioEngine {
  constructor(save) {
    this.save = save; this.ctx = null; this.held = false; this.last = new Map(); this.wanted = null; this.beds = null; this.samples = {}; // sound files from music-config.js
    // iPhones and iPads only count the end of a touch or a click, not pointerdown. These stay on for
    // good, because Safari can stop the sound again at any time.
    for (const type of ['pointerdown', 'touchend', 'click', 'keydown']) window.addEventListener(type, () => this.wake(), { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.ctx?.suspend().catch(() => {}); else this.wake(); });
  }
  // Safari also has an "interrupted" state, after a call or a locked screen, so this looks for anything
  // but "running". iOS wants a sound started during the tap itself, hence the one silent sample.
  wake() {
    const c = this.ctx; if (!c || document.hidden || this.held || c.state === 'running') return; c.resume().catch(() => {});
    const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, c.sampleRate); s.connect(c.destination); s.start();
  }
  hold() { this.held = true; this.ctx?.suspend().catch(() => {}); } // the pause screen is silent on purpose
  release() { this.held = false; this.wake(); }

  // Must be called inside a tap, a click or a key press.
  unlock() {
    if (this.ctx) return this.release(); const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* older versions don't have it */ } // or the iPhone's silent switch mutes everything
    const c = (this.ctx = new AC()), g = (v, to) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; }; this.master = g(1, c.destination); const comp = c.createDynamicsCompressor(); comp.threshold.value = -15; comp.ratio.value = 4; comp.connect(this.master);
    this.musicBus = g(0, comp); this.sfxBus = g(0, comp); this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const echo = c.createConvolver(), n = Math.floor(c.sampleRate * 2.4), imp = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const q = imp.getChannelData(ch); for (let i = 0; i < n; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2.6; } echo.buffer = imp; echo.connect(g(0.5, this.sfxBus)); this.echo = echo;
    this.music = new Music(this); this._beds(); this.volumes(); if (this.wanted) this.music.play(this.wanted); this.release();
    for (const [name, file] of Object.entries(SOUNDS)) if (file) this.music._file(file).then((b) => { this.samples[name] = b; }).catch((error) => console.warn(`Sound file missing, so the built-in sound plays: ${file}`, error));
  }
  volumes() { if (!this.ctx) return; const s = this.save.settings, m = s.muted ? 0 : 1, t = this.ctx.currentTime; this.musicBus.gain.setTargetAtTime(s.music * 0.6 * m * (this.ducked ?? 1), t, 0.05); this.sfxBus.gain.setTargetAtTime(s.sfx * m, t, 0.05); }
  toggleMute() { const s = this.save.settings; s.muted = !s.muted; this.save.write(); this.volumes(); return s.muted; }
  duck(v) { if (v === this.ducked) return; this.ducked = v; this.volumes(); } // softer music, so that the rider's gags in the menu can be heard
  setMusic(name) { this.wanted = name; this.music?.play(name); }

  // ---------------------------------------------------------------- Sounds that go on: wind, board, ice
  _beds() {
    const c = this.ctx, bed = (type, f, q) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(this.sfxBus); s.start(0, Math.random()); return { f: b.frequency, g: g.gain }; };
    this.beds = { wind: bed('bandpass', 420, 0.7), howl: bed('bandpass', 700, 7), snow: bed('lowpass', 900, 0.4), edge: bed('bandpass', 2600, 0.8), ice: bed('bandpass', 5200, 2.2) };
  }
  // o: { on, speed, air, edge, ice, storm, calm }
  ride(o) {
    const B = this.beds; if (!B || this.ctx.state !== 'running') return; const t = this.ctx.currentTime, set = (p, v, k = 0.08) => p.setTargetAtTime(v, t, k), v = clamp(o.speed / 45, 0, 1.2), snow = o.on && !o.air ? 1 : 0, e = Math.abs(o.edge || 0), gust = 0.75 + 0.25 * Math.sin(t * 0.8) * Math.sin(t * 0.37 + 1);
    set(B.wind.g, (0.02 + v * v * 0.24 * (o.on ? 1 : 0) + o.storm * 0.09 * gust) * (o.air ? 1.2 : 1)); set(B.wind.f, 300 + v * 900 + (o.air ? 250 : 0)); set(B.howl.g, (0.004 + o.storm * 0.05 * gust) * (o.calm ? 0.7 : 1)); set(B.howl.f, 480 + 260 * gust, 0.4);
    set(B.snow.g, snow * v * 0.30 * (1 - o.ice * 0.7), 0.04); set(B.snow.f, 420 + v * 1500); set(B.edge.g, snow * v * e * 0.34 * (1 - o.ice * 0.4), 0.05); set(B.edge.f, 1600 + v * 1700 + e * 700); set(B.ice.g, snow * v * o.ice * (0.10 + e * 0.12), 0.05);
  }
  quiet() { if (this.beds) for (const k in this.beds) this.beds[k].g.setTargetAtTime(0, this.ctx.currentTime, 0.1); }

  // ---------------------------------------------------------------- Short sounds
  _env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  hiss(t, d, type, f, q, peak, a = 0.004, to = null, out = this.sfxBus) { const c = this.ctx, n = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); n.buffer = this.noise; b.type = type; b.frequency.setValueAtTime(f, t); b.Q.value = q; if (to) b.frequency.exponentialRampToValueAtTime(to, t + d); n.connect(b).connect(g).connect(out); this._env(g, t, a, peak, d); n.start(t, Math.random() * 1.5); n.stop(t + a + d + 0.05); }
  tone(t, type, f0, f1, d, peak, a = 0.004, out = this.sfxBus) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + d); o.connect(g).connect(out); this._env(g, t, a, peak, d); o.start(t); o.stop(t + a + d + 0.05); return o; }
  // A growl: a low voice through two moving filters, shaped like an open mouth
  growl(t, d, f, peak, open = 1) {
    const c = this.ctx, g = c.createGain(), shake = c.createOscillator(), sg = c.createGain(); shake.type = 'sawtooth'; shake.frequency.setValueAtTime(23, t); shake.frequency.linearRampToValueAtTime(15, t + d); sg.gain.value = 0.42; const am = c.createGain(); am.gain.value = 0.62; shake.connect(sg).connect(am.gain); shake.start(t); shake.stop(t + d + 0.3);
    for (const [k, v] of [[1, 1], [1.505, 0.5], [0.5, 0.8]]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * k * 0.8, t); o.frequency.linearRampToValueAtTime(f * k * 1.25, t + d * 0.25); o.frequency.exponentialRampToValueAtTime(f * k * 0.6, t + d); const og = c.createGain(); og.gain.value = v * 0.4; o.connect(og).connect(am); o.start(t); o.stop(t + d + 0.1); } const n = c.createBufferSource(); n.buffer = this.noise; const ng = c.createGain(); ng.gain.value = 0.5; n.connect(ng).connect(am); n.start(t); n.stop(t + d + 0.1);
    for (const [f0, f1, q, v] of [[340, 760, 3.5, 1.2], [900, 1500, 5, 0.7], [160, 220, 2, 1]]) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.linearRampToValueAtTime(lerp(f0, f1, open), t + d * 0.3); b.frequency.linearRampToValueAtTime(f0, t + d); const bg = c.createGain(); bg.gain.value = v; am.connect(b).connect(bg).connect(g); } this._env(g, t, 0.06, peak, d); g.connect(this.sfxBus); g.connect(this.echo);
  }
  // A voice without words: buzz through two mouth filters. f and mouth: lists of values that it glides through.
  voice(t, d, f, mouth, peak, vibrato = 0) {
    const c = this.ctx, g = c.createGain(), o = c.createOscillator(), n = f.length - 1; o.type = 'sawtooth'; f.forEach((v, i) => (i ? o.frequency.linearRampToValueAtTime(v, t + d * i / n) : o.frequency.setValueAtTime(v, t))); if (vibrato) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 7; lg.gain.value = vibrato; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + d + 0.1); }
    for (const [k, q, v] of [[1, 5, 1], [2.4, 7, 0.55]]) { const b = c.createBiquadFilter(), bg = c.createGain(), m = mouth.length - 1; b.type = 'bandpass'; b.Q.value = q; mouth.forEach((v2, i) => (i ? b.frequency.linearRampToValueAtTime(v2 * k, t + d * i / Math.max(1, m)) : b.frequency.setValueAtTime(v2 * k, t))); bg.gain.value = v; o.connect(b).connect(bg).connect(g); } g.connect(this.sfxBus); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + Math.min(0.05, d * 0.25)); g.gain.setValueAtTime(peak, t + d * 0.65); g.gain.linearRampToValueAtTime(0.0001, t + d); o.start(t); o.stop(t + d + 0.05);
  }
  // A fart, worked out sample by sample: air pushes two soft edges open again and again, a little unevenly,
  // and what's behind them rings. o: { len, f0, f1, wet (0 to 1), tuned (keeps its pitch), bend (up and down), vol }
  fart(t, o) {
    const c = this.ctx, sr = c.sampleRate, len = o.len || 0.5, n = Math.floor(sr * (len + 0.08)), b = c.createBuffer(1, n, sr), d = b.getChannelData(0), wet = o.wet || 0, R = [[190, 130, 1], [430, 190, 0.8], [980, 320, 0.60], [2300, 900, 0.28]].map(([f, w, g]) => { const r = Math.exp(-Math.PI * w / sr); return { a: 2 * r * Math.cos(2 * Math.PI * f * (0.9 + Math.random() * 0.2) / sr), b: -r * r, g: g * (1 - r) * 3, y1: 0, y2: 0 }; }), loose = o.tuned ? 0.012 : 0.07 + wet * 0.12;
    let ph = 0, amp = 1, off = 1, drift = 0, gate = 1, peak = 0.001; for (let i = 0; i < n; i++) {
      const u = i / (sr * len), k = o.bend ? Math.sin(Math.min(1, u) * Math.PI) : Math.min(1, u), f = (o.f0 + (o.f1 - o.f0) * k) * off * (1 + drift) * (o.tuned ? 1 : 1 + 0.05 * Math.sin(i / sr * 31)); ph += f / sr;
      if (ph >= 1) { ph -= 1; off = 1 + (Math.random() - 0.5) * 2 * loose; amp = 1 - Math.random() * (0.15 + wet * 0.45); drift = drift * 0.9 + (Math.random() - 0.5) * loose * 0.3; gate = u > 0.78 && !o.tuned && Math.random() < 0.35 || Math.random() < wet * 0.14 ? 0.12 : 1; } // sputters towards the end
      const open = 0.42, x = (ph < open ? Math.sin(ph / open * Math.PI) ** 2 - 0.32 : -0.10) * amp * gate + (Math.random() - 0.5) * (ph < open ? 0.32 + wet * 0.5 : 0.04) * gate; let y = x * 0.10; for (const q of R) { const v = x * q.g + q.a * q.y1 + q.b * q.y2; q.y2 = q.y1; q.y1 = v; y += v; }
      const e = Math.min(1, i / (sr * 0.012)) * (u < 0.82 ? 1 : Math.max(0, 1 - (u - 0.82) / 0.2)); d[i] = Math.tanh(y * 1.6) * e; peak = Math.max(peak, Math.abs(d[i]));
    } for (let i = 0; i < n; i++) d[i] *= 0.85 / peak; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = 0.36 * (o.vol ?? 1); s.connect(g).connect(this.sfxBus); const far = c.createGain(); far.gain.value = 0.10; g.connect(far).connect(this.echo); s.start(t);
  }
  play(name, o = {}) {
    const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime + (o.delay || 0), v = o.vol ?? 1, p = o.pitch || 1; if (t - (this.last.get(name) ?? -1) < 0.03) return; this.last.set(name, t); const E = this.echo, own = this.samples[name];
    if (own) { const s = c.createBufferSource(), g = c.createGain(); s.buffer = own; s.playbackRate.value = p; g.gain.value = v; s.connect(g).connect(this.sfxBus); s.start(t); return; }
    switch (name) {
      case 'click': this.tone(t, 'triangle', 620, 880, 0.07, 0.16 * v); this.hiss(t, 0.03, 'highpass', 5000, 0.7, 0.06 * v); break;
      case 'back': this.tone(t, 'triangle', 640, 420, 0.09, 0.15 * v); break;
      case 'no': this.tone(t, 'square', 180, 150, 0.12, 0.08 * v); this.tone(t + 0.1, 'square', 150, 120, 0.14, 0.08 * v); break;
      case 'start': for (let i = 0; i < 4; i++) this.tone(t + i * 0.07, 'triangle', [392, 523, 659, 784][i], null, 0.3, 0.15 * v, 0.005, E); this.hiss(t, 0.7, 'bandpass', 700, 0.7, 0.2 * v, 0.2, 4200); break;
      case 'buy': for (let i = 0; i < 6; i++) this.tone(t + i * 0.06, 'triangle', 523 * 2 ** ([0, 4, 7, 12, 16, 19][i] / 12), null, 0.4, 0.13 * v, 0.004, i > 3 ? E : undefined); this.hiss(t + 0.1, 0.5, 'highpass', 6500, 0.7, 0.07 * v, 0.05); break;
      case 'token': this.tone(t, 'sine', 1318 * p, null, 0.10, 0.15 * v); this.tone(t + 0.055, 'sine', 1976 * p, null, 0.32, 0.17 * v); this.tone(t + 0.055, 'sine', 3952 * p, null, 0.16, 0.04 * v); break;
      case 'crystal': for (let i = 0; i < 5; i++) this.tone(t + i * 0.05, 'sine', 1568 * 2 ** ([0, 4, 7, 11, 14][i] / 12), null, 0.5, 0.11 * v, 0.003, i > 2 ? E : undefined); break;
      case 'jump': this.hiss(t, 0.22, 'bandpass', 900, 0.8, 0.34 * v, 0.01, 2600); this.tone(t, 'sine', 150, 260, 0.13, 0.22 * v); break;
      case 'pop': this.tone(t, 'sine', 240, 620, 0.12, 0.26 * v); this.tone(t + 0.08, 'triangle', 988, null, 0.25, 0.10 * v, 0.004, E); break;
      case 'launch': this.hiss(t, 0.55, 'bandpass', 500, 0.7, 0.30 * v, 0.05, 2400); break;
      case 'spin': this.hiss(t, 0.26, 'bandpass', 700, 1.6, 0.22 * v, 0.07, 2100); break;
      case 'land': { const h = clamp(o.hard ?? 0.5, 0.2, 1.3); this.tone(t, 'sine', 120, 42, 0.20 + h * 0.1, 0.55 * h * v); this.hiss(t, 0.18 + h * 0.2, 'lowpass', 1900, 0.5, 0.6 * h * v, 0.004, 340); break; }
      case 'rough': this.tone(t, 'sine', 130, 50, 0.2, 0.4 * v); this.hiss(t, 0.5, 'bandpass', 1500, 0.8, 0.45 * v, 0.01, 500); break;
      case 'crash': this.tone(t, 'sine', 140, 32, 0.45, 0.8 * v); this.hiss(t, 0.75, 'lowpass', 2600, 0.5, 0.8 * v, 0.004, 220); for (let i = 0; i < 3; i++) { this.tone(t + 0.22 + i * 0.17, 'sine', 100, 40, 0.14, (0.4 - i * 0.1) * v); this.hiss(t + 0.22 + i * 0.17, 0.2, 'lowpass', 1200, 0.6, (0.35 - i * 0.08) * v); } break;
      case 'wood': this.hiss(t, 0.07, 'bandpass', 1900, 1.5, 0.6 * v); for (let i = 0; i < 4; i++) this.tone(t + i * 0.03, 'sine', 170 + Math.random() * 220, 90, 0.09, 0.3 * v); break;
      case 'rock': this.tone(t, 'sine', 210, 70, 0.12, 0.5 * v); this.hiss(t, 0.08, 'bandpass', 1500, 2, 0.5 * v); break;
      case 'smash': this.hiss(t, 0.35, 'lowpass', 2400, 0.6, 0.6 * v, 0.004, 420); this.tone(t, 'triangle', 330, 110, 0.14, 0.24 * v); break;
      case 'whoosh': this.hiss(t, 0.24, 'bandpass', 2800, 1.2, 0.30 * v, 0.04, 700); break;
      case 'trick': { const s = [0, 3, 7, 10, 12, 15][Math.min(o.level || 0, 5)]; this.tone(t, 'triangle', 523 * 2 ** (s / 12), null, 0.2, 0.16 * v); this.tone(t + 0.08, 'triangle', 784 * 2 ** (s / 12), null, 0.38, 0.16 * v, 0.004, E); this.tone(t + 0.08, 'sawtooth', 392 * 2 ** (s / 12), null, 0.2, 0.04 * v); break; }
      case 'combo': for (let i = 0; i < 5; i++) this.tone(t + i * 0.055, 'triangle', 587 * 2 ** ([0, 4, 7, 12, 16][i] / 12), null, 0.34, 0.14 * v, 0.004, i > 2 ? E : undefined); this.hiss(t, 0.5, 'highpass', 5000, 0.7, 0.08 * v, 0.15); break;
      case 'heart': this.tone(t, 'sine', 523, 1046, 0.25, 0.18 * v); this.tone(t + 0.14, 'sine', 784, 1568, 0.3, 0.14 * v, 0.004, E); break;
      case 'warn': for (let i = 0; i < 3; i++) { this.tone(t + i * 0.3, 'sawtooth', 220, 208, 0.22, 0.15 * v); this.tone(t + i * 0.3, 'square', 311, 294, 0.22, 0.07 * v); } this.tone(t, 'sine', 62, 38, 1.1, 0.6 * v); break;
      case 'roar': this.growl(t, 1.35, 105, 1.0 * v); this.tone(t, 'sine', 70, 34, 1.1, 0.4 * v); break;
      case 'grunt': this.growl(t, 0.34, 140 * p, 0.5 * v, 0.5); break;
      case 'lunge': this.growl(t, 0.6, 170, 0.85 * v); this.hiss(t, 0.5, 'bandpass', 500, 0.8, 0.4 * v, 0.1, 1800); break;
      case 'step': this.tone(t, 'sine', 74, 34, 0.16, 0.62 * v); this.hiss(t, 0.13, 'lowpass', 820, 0.6, 0.34 * v); break;
      case 'pant': this.hiss(t, 0.3, 'bandpass', 800, 1.4, 0.2 * v, 0.1, 500); this.growl(t, 0.25, 120, 0.12 * v, 0.2); break;
      case 'caught': this.growl(t, 0.5, 150, 0.8 * v); for (let i = 0; i < 6; i++) this.growl(t + 0.75 + i * 0.19, 0.13, 175 + (i % 2) * 40, 0.42 * v, 0.7); break;
      case 'escape': for (let i = 0; i < 6; i++) this.tone(t + i * 0.09, 'triangle', 523 * 2 ** ([0, 4, 7, 12, 7, 16][i] / 12), null, 0.4, 0.15 * v, 0.004, i > 2 ? E : undefined); break;
      case 'over': for (let i = 0; i < 4; i++) { this.tone(t + i * 0.2, 'triangle', [523, 466, 392, 311][i], null, 0.6, 0.16 * v, 0.01, E); this.tone(t + i * 0.2, 'sine', [131, 117, 98, 78][i], null, 0.5, 0.24 * v); } break;
      case 'record': for (let i = 0; i < 9; i++) this.tone(t + i * 0.085, 'triangle', 523 * 2 ** ([0, 4, 7, 12, 7, 12, 16, 19, 24][i] / 12), null, 0.5, 0.15 * v, 0.004, i > 4 ? E : undefined); break;
      case 'count': this.tone(t, 'square', 1400 * p, null, 0.025, 0.035 * v); break;
      // The rider's gags in the main menu (characters/antics.js)
      case 'fart': this.fart(t, o); break;
      case 'poke': this.tone(t, 'sine', 520 * p, 900 * p, 0.09, 0.16 * v); this.tone(t + 0.07, 'sine', 900 * p, 640 * p, 0.10, 0.10 * v); break;
      case 'hush': this.hiss(t, 1.3, 'bandpass', 3800, 1.1, 0.17 * v, 0.25, 2100); break;
      case 'whistle': [[0, 1175], [0.24, 1319], [0.48, 1480], [0.72, 1175], [1.06, 988], [1.30, 1175]].forEach(([a, f], i) => { this.tone(t + a, 'sine', f * 0.97, f, 0.24, 0.10 * v, 0.03, i > 3 ? E : undefined); this.hiss(t + a, 0.16, 'bandpass', f, 9, 0.05 * v, 0.03); }); break;
      case 'strain': { const L = o.len || 1; this.voice(t, L, [105 * p, 128 * p, 150 * p, 176 * p], [310, 330, 420], 0.42 * v, 9); break; }
      case 'slidedown': { const L = o.len || 1, a = c.createOscillator(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); a.frequency.setValueAtTime(1900, t); a.frequency.exponentialRampToValueAtTime(330, t + L); l.frequency.value = 9; lg.gain.value = 26; l.connect(lg).connect(a.frequency); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.09 * v, t + 0.04); g.gain.setValueAtTime(0.09 * v, t + L * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + L); a.connect(g).connect(this.sfxBus); for (const q of [a, l]) { q.start(t); q.stop(t + L + 0.05); } break; }
      case 'dizzy': for (let i = 0; i < 7; i++) this.tone(t + i * 0.16, 'sine', 1500 + (i % 3) * 330, 1900 + (i % 3) * 330, 0.12, 0.055 * v, 0.01, i > 3 ? E : undefined); break;
      case 'sniff': for (const a of [0, 0.24]) this.hiss(t + a, 0.16, 'bandpass', 1700, 1.3, 0.22 * v, 0.05, 3400); break;
      case 'gasp': this.hiss(t, 0.32, 'bandpass', 1100, 1.5, 0.24 * v, 0.12, 2600); this.voice(t + 0.05, 0.25, [240, 420], [620, 900], 0.16 * v); break;
      case 'ah': this.hiss(t, o.len || 0.4, 'bandpass', 1300, 1.2, 0.10 * v, 0.2, 2200); this.voice(t, o.len || 0.4, [150 * p, 175 * p, 215 * p], [640, 760, 860], 0.40 * v); break;
      case 'choo': this.hiss(t, 0.45, 'bandpass', 3400, 0.7, 0.75 * v, 0.006, 900); this.voice(t, 0.40, [330, 240, 130], [900, 420, 320], 0.60 * v); this.hiss(t + 0.02, 0.5, 'highpass', 4200, 0.6, 0.20 * v, 0.02, undefined, E); break;
      case 'giggle': for (let i = 0; i < 6; i++) this.voice(t + i * 0.13, 0.09, [330 - i * 12, 290 - i * 12], [560, 480], 0.30 * v); break;
      case 'cluck': { const L = o.len || 0.12; this.voice(t, L, L > 0.2 ? [420 * p, 640 * p, 760 * p, 520 * p] : [400 * p, 620 * p, 330 * p], [900, 1250, 800], 0.50 * v); break; }
      case 'crack': for (let i = 0; i < 3; i++) this.hiss(t + i * 0.035, 0.03, 'bandpass', 2900 * p, 2.4, 0.38 * v); this.tone(t, 'triangle', 900 * p, 420, 0.04, 0.12 * v); break;
      case 'peep': for (const a of [0, 0.15]) this.tone(t + a, 'sine', 2700 * p, 3700 * p, 0.09, 0.12 * v, 0.012); break;
      case 'beep': { const f = [440, 660, 550, 880, 440, 740, 330, 990][(o.n || 0) % 8]; this.tone(t, 'square', f, f, 0.09, 0.055 * v); this.tone(t + 0.10, 'square', f * 1.5, null, 0.05, 0.035 * v); this.hiss(t, 0.09, 'bandpass', 1300, 5, 0.12 * v, 0.02, 2300); this.tone(t, 'sine', o.n % 2 ? 190 : 120, 45, 0.12, 0.30 * v); break; }
      case 'powerdown': this.tone(t, 'sawtooth', 520, 38, 1.15, 0.13 * v, 0.02); this.tone(t, 'square', 262, 24, 1.15, 0.06 * v, 0.02); break;
      case 'boot': for (let i = 0; i < 5; i++) this.tone(t + i * 0.055, 'square', 330 * 2 ** (i * 5 / 12), null, 0.08, 0.05 * v); this.tone(t + 0.28, 'triangle', 1760, null, 0.4, 0.10 * v, 0.004, E); break;
      case 'hello': this.voice(t, 0.20, [190, 250], [430, 640], 0.36 * v); this.voice(t + 0.24, 0.32, [260, 230, 170], [480, 420], 0.40 * v); break;
      case 'shake': for (let i = 0; i < 9; i++) this.hiss(t + i * 0.1, 0.08, 'bandpass', i % 2 ? 1500 : 2100, 1.2, 0.20 * v, 0.02); this.voice(t, 0.95, [180, 230, 170, 220, 160], [420, 700, 420, 700, 420], 0.22 * v, 22); break;
      case 'mutter': for (let i = 0; i < 6; i++) this.voice(t + i * 0.14, 0.12, [150 + (i * 53) % 70, 120 + (i * 37) % 60], [360 + (i * 170) % 420, 620 - (i * 90) % 260], 0.34 * v); break;
      case 'drum': { const i = o.n || 0; this.tone(t, 'sine', 150, 46, 0.16, 0.50 * v); if (i % 2) { this.hiss(t, 0.10, 'bandpass', 1700, 0.9, 0.36 * v); } for (const a of [0, 0.23]) this.hiss(t + a, 0.03, 'highpass', 7500, 0.7, 0.10 * v); const f = [110, 110, 131, 147, 110, 110, 165, 147][i % 8]; this.tone(t, 'sawtooth', f, null, 0.16, 0.09 * v); this.tone(t + 0.23, 'sawtooth', f * 2, null, 0.09, 0.05 * v); break; }
      case 'tada': for (const [a, l] of [[0, 0.12], [0.16, 0.7]]) for (const f of [523, 659, 784, 1047]) this.tone(t + a, 'sawtooth', f, null, l, 0.045 * v, 0.01, a ? E : undefined); for (const [a, l] of [[0, 0.12], [0.16, 0.5]]) this.tone(t + a, 'triangle', 262, null, l, 0.16 * v); break;
      case 'ding': this.tone(t, 'sine', 2093, null, 0.5, 0.12 * v, 0.003); this.tone(t, 'sine', 3136, null, 0.35, 0.07 * v, 0.003, E); break;
      case 'yawn': this.voice(t, 0.95, [210, 290, 230, 130], [420, 820, 640, 330], 0.30 * v); this.hiss(t, 0.9, 'bandpass', 900, 1, 0.07 * v, 0.3, 600); break;
      case 'snore': for (let i = 0; i < 16; i++) this.hiss(t + i * 0.05, 0.035, 'bandpass', 300 + i * 10, 2.2, (0.16 + i * 0.022) * v, 0.006); this.voice(t, 0.8, [62, 74, 82], [260, 330], 0.34 * v); this.tone(t + 1.0, 'sine', 1250, 720, 0.6, 0.045 * v, 0.12); this.hiss(t + 1.0, 0.6, 'bandpass', 1400, 2, 0.07 * v, 0.15, 800); break;
      default: console.warn('Unknown sound', name);
    }
  }
}
