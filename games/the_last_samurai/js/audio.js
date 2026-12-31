// Sound design: every effect and ambience is synthesized with the Web Audio API (no files needed).
// Buses: master <- music, sfx, ambience; a generated convolution reverb adds space.
import { Music } from './music.js';

export class AudioEngine {
  constructor(game) {
    this.game = game;
    this.ctx = null;
    this.ambient = [];
    this.pendingMusic = null;
    this.lastPlayed = new Map();
    this.held = false; // suspended on purpose (pause screen), so taps must not restart it
    // iPhones and iPads only count the end of a touch or a click, not pointerdown. These stay
    // on for good, because Safari can stop the sound again at any time.
    for (const type of ["pointerdown", "touchend", "click", "keydown"]) {
      window.addEventListener(type, () => this.wake(), { capture: true, passive: true });
    }
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.ctx?.suspend().catch(() => {});
      else this.wake();
    });
  }

  /**
   * Restarts stopped sound; runs on every tap and key press. Safari also has an "interrupted"
   * state (after a call, Siri or locking the phone), and iOS wants a sound started during the
   * tap itself, so this plays one silent sample.
   */
  wake() {
    const c = this.ctx;
    if (!c || document.hidden || this.held) return;
    const track = this.music?.custom?.el;
    if (track?.paused) track.play().catch(() => {});
    if (c.state === "running") return;
    c.resume().catch(() => {});
    const silence = c.createBufferSource();
    silence.buffer = c.createBuffer(1, 1, c.sampleRate);
    silence.connect(c.destination);
    silence.start();
  }

  suspend() {
    this.held = true;
    this.ctx?.suspend().catch(() => {});
  }
  resume() {
    this.held = false;
    this.wake();
  }

  // Must be called from a user gesture.
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        // Without this, the iPhone's silent switch mutes all Web Audio.
        if (navigator.audioSession) navigator.audioSession.type = "playback";
      } catch (e) {
        // Optional: older versions don't have it.
      }
      this.ctx = new AC();
      const c = this.ctx;
      this.master = c.createGain();
      this.comp = c.createDynamicsCompressor();
      this.comp.threshold.value = -14; this.comp.ratio.value = 4;
      this.master.connect(this.comp); this.comp.connect(c.destination);
      this.musicGain = c.createGain();
      this.sfxGain = c.createGain();
      this.ambGain = c.createGain();
      // From silence: a muted game must not let the first moment of sound through.
      for (const g of [this.musicGain, this.sfxGain, this.ambGain]) g.gain.value = 0;
      this.musicGain.connect(this.master); this.sfxGain.connect(this.master); this.ambGain.connect(this.master);
      // Noise buffer shared by everything.
      const len = c.sampleRate * 2;
      this.noise = c.createBuffer(1, len, c.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      // Reverb.
      this.reverb = c.createConvolver();
      this.reverb.buffer = this._impulse(2.6, 2.2);
      this.reverbSend = c.createGain();
      this.reverbSend.gain.value = 0.28;
      this.reverbSend.connect(this.reverb);
      this.reverb.connect(this.master);
      this.music = new Music(this);
      this.applyVolumes();
      if (this.pendingMusic) { this.music.play(this.pendingMusic); this.pendingMusic = null; }
      if (this.pendingAmb) { this.setAmbience(this.pendingAmb); this.pendingAmb = null; }
    }
    this.resume();
  }

  _impulse(seconds, decay) {
    const c = this.ctx;
    const len = Math.floor(c.sampleRate * seconds);
    const buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  applyVolumes() {
    if (!this.ctx) return;
    const s = this.game.save.settings;
    const m = this.muted ? 0 : 1;
    this.musicGain.gain.setTargetAtTime(s.music * 0.55 * m, this.ctx.currentTime, 0.05);
    this.sfxGain.gain.setTargetAtTime(s.sfx * m, this.ctx.currentTime, 0.05);
    this.ambGain.gain.setTargetAtTime(s.sfx * 0.8 * m, this.ctx.currentTime, 0.05);
  }
  // Kept with the settings, so the game stays muted after a reload.
  get muted() { return !!this.game.save.settings.muted; }
  toggleMute() {
    this.game.save.settings.muted = !this.muted;
    this.game.save.save();
    this.applyVolumes();
    return this.muted;
  }

  setMusic(name) {
    if (!this.ctx) { this.pendingMusic = name; return; }
    if (!name) { this.music.stop(); return; }
    this.music.play(name);
  }
  combat(on) {
    if (this.music) this.music.setCombat(on);
  }

  // ---------------------------------------------------------------- building blocks
  _gain(v, dest) {
    const g = this.ctx.createGain();
    g.gain.value = v;
    g.connect(dest || this.sfxGain);
    return g;
  }
  _env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  _noise(t, dur, filterType, freq, q, peak, attack = 0.003, dest, sweepTo = null) {
    const c = this.ctx;
    const n = c.createBufferSource();
    n.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = filterType; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = c.createGain();
    n.connect(f); f.connect(g); g.connect(dest || this.sfxGain);
    this._env(g, t, attack, peak, dur);
    n.start(t, Math.random() * 1.5);
    n.stop(t + attack + dur + 0.05);
    return g;
  }
  _tone(t, type, f0, f1, dur, peak, attack = 0.003, dest) {
    const c = this.ctx;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain();
    o.connect(g); g.connect(dest || this.sfxGain);
    this._env(g, t, attack, peak, dur);
    o.start(t); o.stop(t + attack + dur + 0.05);
    return g;
  }
  _ring(t, freqs, dur, peak, dest) {
    for (const [f, a] of freqs) this._tone(t, 'sine', f, f * 0.998, dur * (1 - f / 12000), peak * a, 0.002, dest);
  }

  // ---------------------------------------------------------------- sound effects
  sfx(name, o = {}) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    // Throttle identical sounds stacking in the same frame.
    const now = this.ctx.currentTime;
    const last = this.lastPlayed.get(name) || 0;
    if (now - last < 0.025 && name !== 'step') return;
    this.lastPlayed.set(name, now);
    const t = now + (o.delay || 0);
    const v = o.vol ?? 1;
    const p = o.pitch || 1;
    const rev = this.reverbSend;
    switch (name) {
      case 'swing': this._noise(t, 0.16, 'bandpass', 3200 * p, 1.4, 0.32 * v, 0.03, null, 700 * p); break;
      case 'swingHeavy': this._noise(t, 0.3, 'bandpass', 2000 * p, 1.2, 0.45 * v, 0.06, null, 380); this._tone(t, 'sine', 180, 90, 0.25, 0.1 * v); break;
      case 'hit':
        this._tone(t, 'sine', o.heavy ? 140 : 180, 45, o.heavy ? 0.22 : 0.13, 0.55 * v);
        this._noise(t, o.heavy ? 0.16 : 0.09, 'bandpass', 1400, 1.5, 0.5 * v);
        this._noise(t, 0.03, 'highpass', 4000, 0.7, 0.3 * v);
        break;
      case 'hitArmor':
        this._ring(t, [[620, 1], [1150, 0.6], [1730, 0.4], [2900, 0.2]], 0.28, 0.16 * v);
        this._noise(t, 0.05, 'highpass', 3000, 0.7, 0.3 * v);
        this._tone(t, 'sine', 150, 60, 0.12, 0.35 * v);
        break;
      case 'clash': case 'block':
        this._ring(t, [[1250, 1], [1870, 0.7], [2690, 0.5], [3480, 0.35], [5100, 0.2]], name === 'clash' ? 0.6 : 0.4, 0.13 * v, rev);
        this._ring(t, [[1250, 1], [1870, 0.7]], 0.4, 0.1 * v);
        this._noise(t, 0.06, 'highpass', 2500, 0.7, 0.45 * v);
        break;
      case 'parry':
        this._ring(t, [[1480, 1], [2220, 0.8], [2960, 0.6], [4440, 0.4]], 1.2, 0.14 * v, rev);
        this._noise(t, 0.08, 'highpass', 2000, 0.7, 0.5 * v);
        for (let i = 0; i < 3; i++) this._tone(t + 0.05 + i * 0.06, 'sine', 1760 * [1, 1.25, 1.5][i], null, 0.5, 0.06 * v, 0.002, rev);
        break;
      case 'perfect': this._tone(t, 'sine', 700, 180, 0.5, 0.22 * v, 0.01, rev); this._tone(t + 0.05, 'sine', 2093, null, 0.6, 0.06 * v, 0.003, rev); break;
      case 'glint': this._tone(t, 'sine', 3600, 5200, 0.22, 0.09 * v, 0.005, rev); this._noise(t, 0.12, 'highpass', 6000, 0.7, 0.12 * v); break;
      case 'peril':
        this._tone(t, 'sawtooth', 110, 104, 0.6, 0.12 * v, 0.02);
        this._tone(t, 'sawtooth', 116.5, 110, 0.6, 0.12 * v, 0.02);
        this._tone(t, 'sine', 90, 40, 0.4, 0.5 * v);
        break;
      case 'step': {
        const s = o.surface || 'dirt';
        const sv = 0.22 * v;
        if (s === 'stone') { this._noise(t, 0.04, 'bandpass', 2200, 1.2, sv * 0.9); this._tone(t, 'sine', 160, 80, 0.04, sv * 0.6); }
        else if (s === 'wood') { this._tone(t, 'sine', 210 * (0.9 + Math.random() * 0.2), 120, 0.07, sv * 1.4); this._noise(t, 0.04, 'bandpass', 900, 1.5, sv * 0.6); }
        else if (s === 'snow') { for (let i = 0; i < 4; i++) this._noise(t + i * 0.018, 0.03, 'highpass', 2500 + Math.random() * 1500, 0.8, sv * 0.7); }
        else if (s === 'grass') this._noise(t, 0.09, 'bandpass', 3000, 0.8, sv * 0.7, 0.01);
        else if (s === 'water' || s === 'puddle') { this._noise(t, 0.14, 'bandpass', 1200, 1, sv * 1.1, 0.005, null, 3000); }
        else if (s === 'sand') this._noise(t, 0.08, 'lowpass', 1500, 0.7, sv * 0.8, 0.01);
        else { this._noise(t, 0.06, 'lowpass', 700, 0.8, sv * 1.2); this._tone(t, 'sine', 90, 60, 0.05, sv * 0.5); }
        break;
      }
      case 'jump': this._noise(t, 0.15, 'bandpass', 1200, 1, 0.12 * v, 0.02, null, 2500); break;
      case 'dodge': this._noise(t, 0.28, 'bandpass', 900, 0.9, 0.22 * v, 0.03, null, 2600); this._noise(t + 0.15, 0.1, 'lowpass', 600, 0.8, 0.15 * v); break;
      case 'woodHit': this._tone(t, 'sine', 240 * (0.85 + Math.random() * 0.3), 140, 0.08, 0.35 * v); this._noise(t, 0.05, 'bandpass', 1500, 1.4, 0.25 * v); break;
      case 'woodBreak':
        this._noise(t, 0.08, 'bandpass', 2400, 1.6, 0.6 * v);
        for (let i = 0; i < 5; i++) this._tone(t + 0.02 + i * 0.04 * Math.random(), 'sine', 150 + Math.random() * 300, 90, 0.08, 0.25 * v);
        this._noise(t + 0.05, 0.35, 'lowpass', 1200, 0.7, 0.18 * v);
        break;
      case 'bigBreak':
        this._noise(t, 0.12, 'bandpass', 1800, 1.4, 0.7 * v);
        this._tone(t, 'sine', 120, 45, 0.4, 0.6 * v);
        for (let i = 0; i < 8; i++) this._tone(t + 0.05 + Math.random() * 0.3, 'sine', 120 + Math.random() * 260, 80, 0.1, 0.22 * v);
        this._noise(t + 0.1, 0.6, 'lowpass', 900, 0.7, 0.25 * v);
        break;
      case 'bambooCut':
        this._tone(t, 'sine', 640, 560, 0.16, 0.35 * v);
        this._tone(t, 'sine', 960, 900, 0.12, 0.2 * v);
        this._noise(t, 0.05, 'bandpass', 3500, 2, 0.5 * v);
        this._noise(t + 0.1, 0.8, 'highpass', 3000, 0.5, 0.08 * v, 0.1);
        break;
      case 'bambooFall': this._tone(t, 'sine', 300, 180, 0.18, 0.25 * v); this._noise(t, 0.5, 'bandpass', 2500, 0.7, 0.12 * v, 0.02); break;
      case 'potBreak':
        for (let i = 0; i < 7; i++) this._tone(t + Math.random() * 0.12, 'sine', 1800 + Math.random() * 2600, null, 0.06, 0.12 * v);
        this._noise(t, 0.12, 'highpass', 2000, 0.8, 0.4 * v);
        break;
      case 'paperBreak': this._noise(t, 0.3, 'highpass', 3000, 0.6, 0.25 * v, 0.01); this._noise(t, 0.4, 'lowpass', 500, 0.7, 0.1 * v); break;
      case 'strawHit': this._noise(t, 0.2, 'lowpass', 1800, 0.7, 0.35 * v, 0.005); break;
      case 'chestOpen':
        this._tone(t, 'sawtooth', 90, 130, 0.35, 0.05 * v, 0.05);
        for (let i = 0; i < 6; i++) this._tone(t + 0.25 + i * 0.05, 'sine', 2200 + Math.random() * 900, null, 0.15, 0.07 * v);
        break;
      case 'explosion':
        this._noise(t, 1.4, 'lowpass', 1400, 0.7, 0.9 * v, 0.005, null, 120);
        this._tone(t, 'sine', 80, 28, 0.9, 0.8 * v);
        this._noise(t, 0.08, 'highpass', 2000, 0.7, 0.5 * v);
        break;
      case 'slam':
        this._tone(t, 'sine', 90, 30, 0.6, 0.75 * v);
        this._noise(t, 0.6, 'lowpass', 600, 0.7, 0.5 * v, 0.005, null, 100);
        break;
      case 'smoke': this._noise(t, 0.5, 'lowpass', 2500, 0.7, 0.35 * v, 0.01, null, 300); break;
      case 'throw': this._noise(t, 0.12, 'bandpass', 4000, 2, 0.25 * v, 0.01, null, 1500); break;
      case 'wave': this._noise(t, 0.5, 'bandpass', 2600, 1.2, 0.35 * v, 0.03, null, 600); this._tone(t, 'sawtooth', 220, 110, 0.4, 0.05 * v, 0.02); break;
      case 'flame': this._noise(t, 1.3, 'lowpass', 1600, 0.6, 0.6 * v, 0.1, null, 500); this._tone(t, 'sawtooth', 70, 50, 1.2, 0.08 * v, 0.1); break;
      case 'stance': this._tone(t, 'sawtooth', 65, 65, 0.9, 0.08 * v, 0.2); this._ring(t + 0.1, [[2400, 1], [3600, 0.5]], 1.2, 0.06 * v, rev); break;
      case 'armorBreak':
        this._ring(t, [[420, 1], [910, 0.8], [1530, 0.6], [2380, 0.4]], 0.9, 0.18 * v, rev);
        this._noise(t, 0.3, 'highpass', 1500, 0.6, 0.5 * v);
        this._tone(t, 'sine', 110, 40, 0.5, 0.6 * v);
        break;
      case 'charge': this._tone(t, 'sawtooth', 95, 75, 0.5, 0.08 * v, 0.05); this._noise(t, 0.5, 'lowpass', 400, 0.7, 0.3 * v, 0.05); break;
      case 'hurt':
        this._tone(t, 'sawtooth', 190, 120, 0.2, 0.1 * v, 0.01);
        this._noise(t, 0.12, 'bandpass', 600, 2, 0.25 * v);
        break;
      case 'shout': {
        const base = o.type === 'sumo' ? 95 : o.type === 'heavy' ? 110 : o.type === 'ninja' ? 190 : 140;
        const c = this.ctx;
        const src = c.createOscillator();
        src.type = 'sawtooth';
        src.frequency.setValueAtTime(base * (0.9 + Math.random() * 0.2), t);
        src.frequency.linearRampToValueAtTime(base * 0.75, t + 0.3);
        const f1 = c.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 750; f1.Q.value = 6;
        const f2 = c.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 1150; f2.Q.value = 7;
        const g = c.createGain();
        src.connect(f1); src.connect(f2); f1.connect(g); f2.connect(g); g.connect(this.sfxGain); g.connect(rev);
        this._env(g, t, 0.02, 0.45 * v, 0.3);
        src.start(t); src.stop(t + 0.4);
        this._noise(t, 0.12, 'bandpass', 2000, 1, 0.08 * v);
        break;
      }
      case 'bossRoar': {
        const c = this.ctx;
        const src = c.createOscillator();
        src.type = 'sawtooth';
        src.frequency.setValueAtTime(80, t); src.frequency.linearRampToValueAtTime(110, t + 0.4); src.frequency.linearRampToValueAtTime(70, t + 1.5);
        const f1 = c.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 520; f1.Q.value = 4;
        const g = c.createGain();
        src.connect(f1); f1.connect(g); g.connect(this.sfxGain); g.connect(rev);
        this._env(g, t, 0.1, 0.5 * v, 1.5);
        src.start(t); src.stop(t + 1.8);
        this._noise(t, 1.4, 'lowpass', 900, 0.6, 0.35 * v, 0.1);
        this._tone(t, 'sine', 60, 40, 1.4, 0.4 * v, 0.1);
        break;
      }
      case 'thunder': {
        const near = o.near;
        if (near) this._noise(t, 0.25, 'highpass', 1200, 0.5, 0.8 * v, 0.002);
        this._noise(t + (near ? 0.05 : 0.1), near ? 3 : 4, 'lowpass', near ? 800 : 300, 0.5, (near ? 0.9 : 0.55) * v, 0.08, null, 60);
        for (let i = 0; i < 5; i++) this._noise(t + 0.2 + Math.random() * 1.6, 0.3, 'lowpass', 500, 0.7, 0.3 * v * Math.random(), 0.02);
        break;
      }
      case 'pickup': this._tone(t, 'sine', 880, null, 0.18, 0.12 * v); this._tone(t + 0.07, 'sine', 1318, null, 0.25, 0.12 * v, 0.003, rev); break;
      case 'heal': for (let i = 0; i < 4; i++) this._tone(t + i * 0.07, 'sine', [587, 740, 880, 1175][i], null, 0.35, 0.1 * v, 0.003, rev); break;
      case 'powerup':
        for (let i = 0; i < 5; i++) this._tone(t + i * 0.05, 'triangle', [523, 659, 784, 1046, 1318][i], null, 0.4, 0.09 * v, 0.003, rev);
        this._noise(t, 0.4, 'bandpass', 2000, 1, 0.12 * v, 0.05, null, 5000);
        break;
      case 'coin': this._tone(t, 'sine', 1975, null, 0.1, 0.09 * v); this._tone(t + 0.05, 'sine', 2637, null, 0.22, 0.08 * v); break;
      case 'steel': this._ring(t, [[880, 1], [1320, 0.6], [2200, 0.3]], 0.6, 0.09 * v, rev); break;
      case 'collectible':
        for (let i = 0; i < 6; i++) this._tone(t + i * 0.08, 'triangle', [392, 440, 587, 659, 784, 880][i], null, 0.6, 0.1 * v, 0.003, rev);
        this._ring(t + 0.5, [[1568, 1], [3136, 0.4]], 1.5, 0.08 * v, rev);
        break;
      case 'lock': this._tone(t, 'square', 1500, 1200, 0.04, 0.04 * v); break;
      case 'clear': for (let i = 0; i < 4; i++) this._tone(t + i * 0.1, 'triangle', [440, 523, 659, 880][i], null, 0.5, 0.1 * v, 0.003, rev); break;
      case 'special':
        this._noise(t, 0.8, 'bandpass', 600, 0.8, 0.6 * v, 0.01, null, 4000);
        this._tone(t, 'sine', 60, 40, 0.7, 0.7 * v);
        for (const f of [440, 554, 659, 880]) this._tone(t, 'triangle', f, null, 1.4, 0.06 * v, 0.01, rev);
        break;
      case 'specialCharge': this._tone(t, 'sine', 220, 880, 0.5, 0.14 * v, 0.1, rev); this._noise(t, 0.5, 'bandpass', 800, 2, 0.15 * v, 0.1, null, 4000); break;
      case 'defeat':
        this._tone(t, 'sine', 70, 35, 1.5, 0.6 * v);
        this._tone(t + 0.3, 'triangle', 392, 370, 1.6, 0.08 * v, 0.2, rev);
        break;
      case 'bell':
        this._ring(t, [[196, 1], [392, 0.6], [541, 0.5], [686, 0.35], [1058, 0.2]], 4.5, 0.22 * v, rev);
        this._tone(t, 'sine', 196, 194, 4, 0.2 * v, 0.003);
        break;
      case 'gong': this._ring(t, [[110, 1], [174, 0.7], [262, 0.5], [395, 0.4]], 5, 0.25 * v, rev); break;
      case 'ui': this._tone(t, 'triangle', 1200, 900, 0.05, 0.06 * v); break;
      case 'uiHover': this._tone(t, 'sine', 1800, null, 0.03, 0.025 * v); break;
      case 'uiConfirm': this._tone(t, 'triangle', 660, null, 0.1, 0.09 * v); this._tone(t + 0.06, 'triangle', 990, null, 0.2, 0.08 * v, 0.003, rev); break;
      case 'uiBack': this._tone(t, 'triangle', 700, 500, 0.12, 0.07 * v); break;
      case 'buy': this._ring(t, [[1046, 1], [1568, 0.6]], 0.5, 0.1 * v, rev); this._tone(t + 0.1, 'triangle', 1318, null, 0.3, 0.08 * v); break;
      case 'error': this._tone(t, 'square', 180, 150, 0.15, 0.06 * v); break;
      case 'fanfare':
        for (let i = 0; i < 6; i++) this._tone(t + i * 0.12, 'triangle', [294, 349, 440, 523, 587, 880][i], null, 0.8, 0.1 * v, 0.003, rev);
        this._tone(t, 'sine', 90, 40, 0.6, 0.6 * v);
        this._tone(t + 0.72, 'sine', 90, 40, 0.8, 0.7 * v);
        break;
      default: break;
    }
  }

  // ---------------------------------------------------------------- ambience loops
  // list: ['rain', 'wind', 'fire', 'water', 'forest', 'night', 'storm', 'snowstorm', 'birds']
  setAmbience(list) {
    if (!this.ctx) { this.pendingAmb = list; return; }
    for (const a of this.ambient) {
      try { a.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.5); setTimeout(() => { a.nodes.forEach((n) => { try { n.stop(); } catch (e) { /* ignore */ } }); a.gain.disconnect(); }, 2500); } catch (e) { /* ignore */ }
    }
    this.ambient = [];
    if (this.ambTimer) clearInterval(this.ambTimer);
    const c = this.ctx;
    for (const name of list || []) {
      const gain = c.createGain();
      gain.gain.value = 0;
      gain.connect(this.ambGain);
      const nodes = [];
      const loopNoise = (type, freq, q, vol, lfo = 0, lfoRate = 0.1) => {
        const n = c.createBufferSource();
        n.buffer = this.noise; n.loop = true;
        const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
        const g = c.createGain(); g.gain.value = vol;
        n.connect(f); f.connect(g); g.connect(gain);
        if (lfo) {
          const l = c.createOscillator(), lg = c.createGain();
          l.frequency.value = lfoRate; lg.gain.value = lfo;
          l.connect(lg); lg.connect(f.frequency); l.start(); nodes.push(l);
          const l2 = c.createOscillator(), lg2 = c.createGain();
          l2.frequency.value = lfoRate * 0.7; lg2.gain.value = vol * 0.5;
          l2.connect(lg2); lg2.connect(g.gain); l2.start(); nodes.push(l2);
        }
        n.start(0, Math.random() * 1.5);
        nodes.push(n);
      };
      let target = 0.5;
      if (name === 'rain') { loopNoise('highpass', 600, 0.5, 0.35); loopNoise('lowpass', 900, 0.6, 0.2); target = 0.55; }
      else if (name === 'wind') { loopNoise('bandpass', 420, 0.9, 0.5, 250, 0.08); target = 0.45; }
      else if (name === 'snowstorm') { loopNoise('bandpass', 600, 0.7, 0.6, 400, 0.12); loopNoise('highpass', 3000, 0.5, 0.1); target = 0.6; }
      else if (name === 'fire') { loopNoise('lowpass', 900, 0.7, 0.35); target = 0.4; }
      else if (name === 'water') { loopNoise('bandpass', 1300, 0.6, 0.35); loopNoise('lowpass', 400, 0.6, 0.25); target = 0.35; }
      else if (name === 'storm') { loopNoise('lowpass', 250, 0.6, 0.5, 80, 0.05); target = 0.5; }
      else if (name === 'forest' || name === 'night' || name === 'birds') { loopNoise('bandpass', 2500, 0.5, 0.05); target = 0.4; }
      gain.gain.setTargetAtTime(target, c.currentTime, 1.5);
      this.ambient.push({ name, gain, nodes, target });
    }
    // Sparse events layered on top: crackles, birdsong, crickets, drips.
    this.ambTimer = setInterval(() => this._ambientEvents(), 120);
  }

  _ambientEvents() {
    if (!this.ctx || this.ctx.state !== 'running' || this.game.state === 'paused') return;
    const t = this.ctx.currentTime;
    for (const a of this.ambient) {
      const g = a.gain;
      if (a.name === 'fire' && Math.random() < 0.5) {
        const n = 1 + Math.floor(Math.random() * 3);
        for (let i = 0; i < n; i++) this._noise(t + Math.random() * 0.1, 0.015, 'highpass', 2000 + Math.random() * 3000, 0.7, 0.15 * Math.random(), 0.001, g);
      } else if ((a.name === 'forest' || a.name === 'birds') && Math.random() < 0.04) {
        const f = 2500 + Math.random() * 1800;
        for (let i = 0; i < 2 + Math.floor(Math.random() * 4); i++) this._tone(t + i * 0.09, 'sine', f * (1 + Math.random() * 0.2), f * 1.3, 0.06, 0.05, 0.005, g);
      } else if (a.name === 'night' && Math.random() < 0.3) {
        for (let i = 0; i < 4; i++) this._tone(t + i * 0.035, 'sine', 4300, null, 0.02, 0.015, 0.002, g);
      } else if (a.name === 'rain' && Math.random() < 0.5) {
        this._tone(t + Math.random() * 0.1, 'sine', 2000 + Math.random() * 2500, 800, 0.03, 0.03, 0.001, g);
      }
    }
  }

  // Positional loudness for fire and water based on the nearest source.
  setAmbientLevel(name, level) {
    const a = this.ambient.find((x) => x.name === name);
    if (a && this.ctx) a.gain.gain.setTargetAtTime(a.target * level, this.ctx.currentTime, 0.3);
  }
}
