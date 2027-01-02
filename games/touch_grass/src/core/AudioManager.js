// All sound goes through here. Everything runs on Web Audio: master <- music, effects, environment.
// The game makes its own sounds and songs in code, and plays a file instead when one is listed in
// audio/audio-config.js. A missing file only leaves a warning in the console.
import { LEVELS, LOOPS, SOUNDS } from '../../audio/audio-config.js';
import { clamp, lerp } from './utils.js';
import { GAG_SOUNDS } from './GagSounds.js';
import { Music } from './Music.js';

const R = (a, b) => a + Math.random() * (b - a);
const one = (v) => (Array.isArray(v) ? v[Math.floor(Math.random() * v.length)] : v);

export class AudioManager {
  constructor(save) {
    this.save = save;
    this.ctx = null;
    this.held = false;
    this.wanted = null;
    this.beds = null;
    this.files = new Map(); // path -> the sound, or null while it loads or when it is missing
    this.last = {};
    // iPhones and iPads only count the end of a touch or a click, not pointerdown. These listeners stay on
    // for good, because Safari can stop the sound again at any time.
    for (const type of ['pointerdown', 'touchend', 'click', 'keydown']) window.addEventListener(type, () => this.wake(), { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.ctx?.suspend().catch(() => {}); else this.wake(); });
  }
  // Safari also has an "interrupted" state, after a call or a locked screen, so this looks for anything but
  // "running". iOS wants a sound started during the tap itself, hence the one silent sample.
  wake() {
    const c = this.ctx;
    if (!c || document.hidden || this.held || c.state === 'running') return;
    c.resume().catch(() => {});
    const s = c.createBufferSource();
    s.buffer = c.createBuffer(1, 1, c.sampleRate);
    s.connect(c.destination);
    s.start();
  }
  hold() { this.held = true; this.ctx?.suspend().catch(() => {}); } // silent on purpose, such as behind "Turn your device"
  release() { this.held = false; this.wake(); }

  // Must be called inside a tap, a click or a key press.
  unlock() {
    if (this.ctx) return this.release();
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* older versions don't have it */ } // or the iPhone's silent switch mutes everything
    const c = (this.ctx = new AC()), gain = (v, to) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; };
    this.master = gain(0, c.destination);
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 3.5;
    comp.connect(this.master);
    this.musicBus = gain(0, comp);
    this.sfxBus = gain(0, comp);
    this.envBus = gain(0, comp);
    this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = Math.floor(c.sampleRate * 2.8), imp = c.createBuffer(2, n, c.sampleRate); // the echo of a wide valley
    for (let ch = 0; ch < 2; ch++) { const q = imp.getChannelData(ch); for (let i = 0; i < n; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; }
    const hall = (out, v) => { const e = c.createConvolver(); e.buffer = imp; e.connect(gain(v, out)); return e; };
    this.echo = hall(this.sfxBus, 0.35);
    this.hall = hall(this.musicBus, 0.55);
    this.music = new Music(this);
    this._beds();
    this.volumes();
    if (this.wanted) this.music.play(this.wanted);
    this.release();
    for (const v of Object.values(SOUNDS)) for (const f of [].concat(v)) if (f) this.file(`sfx/${f}`);
    if (LOOPS.ufo) this.file(`ambience/${LOOPS.ufo}`);
  }
  volumes() {
    if (!this.ctx) return;
    const s = this.save.settings, t = this.ctx.currentTime, set = (g, v) => g.gain.setTargetAtTime(v, t, 0.05);
    set(this.master, s.muted ? 0 : s.master);
    set(this.musicBus, s.music * 0.75 * (this.soft ? 0.45 : 1));
    set(this.sfxBus, s.sfx);
    set(this.envBus, s.env * (this.soft ? 0.35 : 1));
  }
  toggleMute() { const s = this.save.settings; s.muted = !s.muted; this.save.write(); this.volumes(); return s.muted; }
  soften(on) { if (on !== this.soft) { this.soft = on; this.volumes(); } } // while the game is paused
  setMusic(name) { this.wanted = name; this.music?.play(name); }

  // ---------------------------------------------------------------- Files
  file(path) {
    if (this.files.has(path)) return Promise.resolve(this.files.get(path));
    this.files.set(path, null);
    return fetch(new URL(`../../audio/${path}`, import.meta.url)).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.arrayBuffer(); }).then((b) => this.ctx.decodeAudioData(b)).then((b) => { this.files.set(path, b); return b; })
      .catch((error) => { console.warn(`Sound file missing, so the built-in sound plays: audio/${path}`, error); return null; });
  }

  // ---------------------------------------------------------------- Sounds that go on: wind, rain, snow, grass
  _beds() {
    const c = this.ctx, bed = (name, type, f, q, out = this.envBus) => {
      const g = c.createGain(), b = c.createBiquadFilter(), s = c.createBufferSource();
      g.gain.value = 0;
      b.type = type; b.frequency.value = f; b.Q.value = q;
      s.buffer = this.noise; s.loop = true;
      s.connect(b).connect(g).connect(out);
      s.start(0, Math.random() * 2);
      const me = { g: g.gain, f: b.frequency, k: 1 };
      if (LOOPS[name]) this.file(`ambience/${LOOPS[name]}`).then((buf) => { if (!buf) return; const n = c.createBufferSource(); n.buffer = buf; n.loop = true; s.stop(); n.connect(g); n.start(); me.k = 3 * (LEVELS[name] ?? 1); });
      return me;
    };
    this.beds = { wind: bed('wind', 'bandpass', 380, 0.6), air: bed('', 'bandpass', 760, 5), rain: bed('rain', 'highpass', 1700, 0.3), drum: bed('', 'lowpass', 340, 0.5), snow: bed('snow', 'lowpass', 700, 0.4), grass: bed('grass', 'bandpass', 3000, 0.7, this.sfxBus), hum: bed('', 'bandpass', 180, 6, this.sfxBus) };
  }
  // Every frame. o: { wind, raining, snowing, night, brush (0 to 1: how much grass moves past), speed, rolling }
  ambience(dt, o) {
    const B = this.beds;
    if (!B || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime, set = (p, v, k = 0.25) => p.setTargetAtTime(v, t, k);
    set(B.wind.g, (0.035 + o.wind * 0.10) * B.wind.k); set(B.wind.f, 280 + o.wind * 380);
    set(B.air.g, 0.003 + o.wind * o.wind * 0.022); set(B.air.f, 520 + o.wind * 520);
    set(B.rain.g, Math.min(1.3, o.raining) * 0.075 * B.rain.k); set(B.drum.g, Math.min(1.3, o.raining) * 0.10);
    set(B.snow.g, o.snowing * 0.05 * B.snow.k);
    set(B.grass.g, o.brush * 0.11 * B.grass.k, 0.05); set(B.grass.f, 2100 + o.speed * 260, 0.08);
    set(B.hum.g, o.rolling ? 0.10 : 0, 0.05);
    this._saucers(o.ufo);
    // birds by day, crickets at night, both quiet in bad weather
    this.lifeIn = (this.lifeIn ?? 3) - dt;
    if (this.lifeIn < 0) { const calm = 1 - clamp(o.raining + o.snowing, 0, 1); if (o.night > 0.6) { this.lifeIn = R(1.2, 3.5); if (calm > 0.3) this._cricket(); } else { this.lifeIn = R(2.5, 9); if (calm > 0.3) this._bird(); } }
  }
  // The hum of the saucers: two notes that waver like an old theremin, over a deep drone. It only exists during a visit.
  // o: { near (0 to 1), side (-1 to 1), lock (0 to 1: one shines on the robot) }, or null
  _saucers(o) {
    const c = this.ctx, t = c.currentTime;
    if (!o) { const U = this.ufo; if (U) { this.ufo = null; U.g.gain.setTargetAtTime(0, t, 0.4); for (const s of U.stop) s.stop(t + 2.5); } return; }
    if (!this.ufo) {
      const g = c.createGain(), pan = c.createStereoPanner?.(), stop = [], osc = (type, f, v, to = g) => { const s = c.createOscillator(), n = c.createGain(); s.type = type; s.frequency.value = f; n.gain.value = v; s.connect(n).connect(to); s.start(); stop.push(s); return { f: s.frequency, v: n.gain }; };
      g.gain.value = 0;
      if (pan) g.connect(pan).connect(this.envBus); else g.connect(this.envBus); // softer while the game is paused, like the wind
      const U = (this.ufo = { g, pan: pan?.pan, stop }), file = LOOPS.ufo && this.files.get(`ambience/${LOOPS.ufo}`);
      if (file) { const s = c.createBufferSource(); s.buffer = file; s.loop = true; s.connect(g); s.start(); stop.push(s); U.k = 6 * (LEVELS.ufo ?? 1); } else {
        U.hi = osc('sine', 415, 0.34); U.mid = osc('triangle', 208, 0.20); U.low = osc('sine', 62, 0.8); osc('sine', 62.7, 0.6);
        U.wave = osc('sine', 5.2, 16, U.hi.f); osc('sine', 5.2, 8, U.mid.f); osc('sine', 0.23, 46, U.hi.f); osc('sine', 0.23, 23, U.mid.f);
      }
    }
    const U = this.ufo;
    U.g.gain.setTargetAtTime((0.004 + 0.075 * o.near) * (U.k || 1), t, 0.25);
    U.pan?.setTargetAtTime(clamp(o.side * 0.8, -0.8, 0.8), t, 0.2);
    if (U.wave) { U.wave.f.setTargetAtTime(5.2 + 3.2 * o.lock, t, 0.5); U.hi.f.setTargetAtTime(415 + 108 * o.lock, t, 0.6); U.mid.f.setTargetAtTime(208 + 54 * o.lock, t, 0.6); }
  }
  _bird() {
    const t = this.ctx.currentTime + 0.02, n = 2 + Math.floor(Math.random() * 5), f = R(2400, 4200), out = this._pan(R(-0.8, 0.8), this.envBus), v = R(0.008, 0.022);
    for (let i = 0; i < n; i++) this.tone(t + i * R(0.09, 0.16), 'sine', f * R(0.9, 1.15), f * R(0.75, 1.35), R(0.05, 0.11), v, 0.012, out);
  }
  _cricket() { const t = this.ctx.currentTime + 0.02, out = this._pan(R(-0.9, 0.9), this.envBus), f = R(4100, 4700); for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) this.tone(t + i * 0.24 + k * 0.035, 'sine', f, f, 0.02, 0.009, 0.004, out); }
  _pan(x, to) { const c = this.ctx; if (!c.createStereoPanner) return to; const p = c.createStereoPanner(); p.pan.value = x; p.connect(to); return p; }

  // ---------------------------------------------------------------- Short sounds
  _env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  hiss(t, d, type, f, q, peak, a = 0.004, to = null, out = this.sfxBus) {
    const c = this.ctx, n = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
    n.buffer = this.noise;
    b.type = type; b.Q.value = q;
    b.frequency.setValueAtTime(f, t);
    if (to) b.frequency.exponentialRampToValueAtTime(to, t + d);
    n.connect(b).connect(g).connect(out);
    this._env(g, t, a, peak, d);
    n.start(t, Math.random() * 2);
    n.stop(t + a + d + 0.05);
  }
  tone(t, type, f0, f1, d, peak, a = 0.004, out = this.sfxBus) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + d);
    o.connect(g).connect(out);
    this._env(g, t, a, peak, d);
    o.start(t);
    o.stop(t + a + d + 0.05);
  }
  bell(t, f, peak, d = 0.5, out = this.sfxBus) { this.tone(t, 'sine', f, f, d, peak, 0.004, out); this.tone(t, 'sine', f * 2.01, f * 2.01, d * 0.55, peak * 0.35, 0.003, out); this.tone(t, 'triangle', f * 3.98, f * 3.98, d * 0.2, peak * 0.10, 0.002, out); }

  // name: see SOUNDS in audio/audio-config.js. k: how strong, 0 to 1. o: more about it, for sounds that take it
  play(name, k = 1, o) {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    const t = c.currentTime + 0.001, gap = { step: 0.06, stone: 0.06, point: 0.05, click: 0.03 }[name] || 0.02;
    if (t - (this.last[name] ?? -1) < gap) return;
    this.last[name] = t;
    const file = one(SOUNDS[name]), own = file && this.files.get(`sfx/${file}`);
    if (own) { const s = c.createBufferSource(), g = c.createGain(); s.buffer = own; g.gain.value = lerp(0.4, 1, k) * (LEVELS[name] ?? 1); s.connect(g).connect(this.sfxBus); s.start(t); return; }
    this[`_${name}`]?.(t, k, o);
  }
  _step(t, k) { this.hiss(t, 0.09 + 0.05 * k, 'bandpass', R(2300, 3400), 0.8, 0.05 + 0.10 * k, 0.012, 1300); this.hiss(t + 0.02, 0.05, 'highpass', 5200, 0.7, 0.03 * k, 0.006); this.tone(t, 'sine', 105, 58, 0.07, 0.10 * k); this._servo(t, k * 0.6); }
  _stone(t, k) { this.hiss(t, 0.035, 'bandpass', R(1500, 2100), 1.6, 0.18 * k, 0.001); this.tone(t, 'triangle', R(230, 280), 120, 0.05, 0.13 * k, 0.001); this.hiss(t + 0.03, 0.05, 'highpass', 4300, 0.8, 0.03 * k); this._servo(t, k * 0.7); }
  _servo(t, k) { const f = R(380, 520); this.tone(t, 'triangle', f, f * R(1.15, 1.4), 0.07, 0.010 * k, 0.02); this.tone(t, 'sine', f * 2.5, f * 3.1, 0.06, 0.006 * k, 0.02); }
  _jump(t) { this.tone(t, 'sine', 210, 640, 0.20, 0.13, 0.01); this.tone(t, 'triangle', 420, 1150, 0.15, 0.035, 0.01); this.hiss(t, 0.22, 'bandpass', 1300, 0.8, 0.10, 0.01, 3600); }
  _land(t, k) { this.tone(t, 'sine', 140, 46, 0.16, 0.18 + 0.2 * k, 0.002); this.hiss(t, 0.20, 'bandpass', 2400, 0.6, 0.10 + 0.12 * k, 0.004, 900); this._servo(t + 0.02, 1.4); }
  _roll(t) { this.hiss(t, 0.75, 'bandpass', 1500, 0.8, 0.17, 0.10, 3000); this.tone(t, 'sine', 90, 150, 0.6, 0.10, 0.08); for (let i = 0; i < 4; i++) this.hiss(t + i * 0.19, 0.08, 'highpass', 3800, 0.7, 0.05, 0.02); }
  _touch(t) { this.hiss(t, 0.35, 'bandpass', 2700, 0.9, 0.07, 0.10, 4200); [523.25, 659.25, 783.99].forEach((f, i) => this.bell(t + i * 0.07, f, 0.030, 0.6)); this._servo(t, 1.5); }
  _point(t, k) { const scale = [0, 2, 4, 7, 9, 12, 14, 16], n = (this.climb = ((this.climb ?? -1) + 1) % 16), f = 523.25 * 2 ** (scale[n < 8 ? n : 15 - n] / 12); this.bell(t, f, 0.022 + 0.022 * k, 0.35); }
  _golden(t) { [0, 4, 7, 12, 16].forEach((s, i) => this.bell(t + i * 0.06, 659.25 * 2 ** (s / 12), 0.055, 0.8)); }
  _goldenDone(t) { [16, 12, 19, 24].forEach((s, i) => { this.bell(t + i * 0.08, 523.25 * 2 ** (s / 12), 0.05, 1.0); }); }
  _thunder(t, k) { for (let i = 0; i < 4; i++) this.hiss(t + i * R(0.18, 0.5), R(1.4, 2.6), 'lowpass', lerp(150, 420, k) * R(0.7, 1.2), 0.5, 0.20 + 0.34 * k, R(0.08, 0.3), 60, this.envBus); this.tone(t, 'sine', 52, 30, 2.4, 0.16 * k, 0.2, this.envBus); }
  _ufoArrive(t) { for (let i = 0; i < 4; i++) { const w = t + i * R(0.35, 0.6), out = this._pan(R(-0.7, 0.7), this.sfxBus); this.tone(w, 'sine', R(1150, 1500), R(300, 420), 1.7, 0.060, 0.25, out); this.hiss(w, 1.5, 'bandpass', 2600, 1.2, 0.11, 0.35, 420, out); } [0, 6, 1, 7].forEach((s, i) => this.tone(t + 0.3 + i * 0.28, 'sine', 622 * 2 ** (s / 12), 622 * 2 ** ((s - 0.4) / 12), 0.5, 0.045, 0.06, this.echo)); }
  _ufoFound(t) { [0, 7, 3, 12].forEach((s, i) => { this.tone(t + i * 0.13, 'sine', 523 * 2 ** (s / 12), 0, 0.22, 0.045, 0.02); this.tone(t + i * 0.13, 'triangle', 1046 * 2 ** (s / 12), 0, 0.16, 0.012, 0.02, this.echo); }); this.tone(t, 'sine', 70, 118, 0.9, 0.12, 0.25); }
  // after: seconds until the first one shoots away
  _ufoLeave(t, k, after = 0.8) { this.tone(t, 'sine', 392, 262, 0.5, 0.04, 0.03); for (let i = 0; i < 4; i++) { const w = t + after + i * R(0.3, 0.55), out = this._pan(R(-0.7, 0.7), this.sfxBus); this.tone(w, 'sine', R(230, 320), R(1900, 2600), 0.75, 0.065, 0.10, out); this.hiss(w, 0.85, 'bandpass', 500, 1.1, 0.16, 0.12, 5200, out); } }
  _tick(t, k) { this.bell(t, k > 0.9 ? 1046.5 : 784, 0.06, 0.16); }
  _finish(t) { [[0, 0], [0.13, 4], [0.26, 7], [0.42, 12]].forEach(([w, s]) => { this.bell(t + w, 523.25 * 2 ** (s / 12), 0.10, 1.1); this.tone(t + w, 'triangle', 261.6 * 2 ** (s / 12), 0, 0.5, 0.05, 0.01); }); }
  _record(t) { [12, 16, 19, 24, 28].forEach((s, i) => this.bell(t + 0.5 + i * 0.1, 523.25 * 2 ** (s / 12), 0.06, 1.2)); }
  _start(t) { this.tone(t, 'sine', 196, 392, 0.4, 0.10, 0.02); [0, 7, 12, 16].forEach((s, i) => this.bell(t + 0.08 + i * 0.08, 392 * 2 ** (s / 12), 0.06, 0.9)); }
  _click(t) { this.bell(t, 880, 0.045, 0.09); }
  _back(t) { this.bell(t, 587, 0.045, 0.10); }
  _buy(t) { [0, 4, 7, 11, 14].forEach((s, i) => this.bell(t + i * 0.055, 587.3 * 2 ** (s / 12), 0.06, 0.7)); }
  _deny(t) { this.tone(t, 'triangle', 220, 196, 0.12, 0.09); this.tone(t + 0.13, 'triangle', 196, 165, 0.18, 0.09); }
}
Object.assign(AudioManager.prototype, GAG_SOUNDS);
