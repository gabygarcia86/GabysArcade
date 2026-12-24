/*
 * Every sound in the game is synthesised here with the Web Audio API, so the game
 * ships no audio files. Custom files listed in audio-config.js replace the generated
 * versions. Nothing plays until the first tap (browser autoplay rules).
 */
import { AUDIO_FILES } from "./audio-config.js";

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

// ------------------------------------------------------------------ music data
// Playful arctic tune in F major: I - vi - IV - V, with a marimba lead.
const PROGRESSION = [
  { root: 41, chord: [57, 60, 65] }, // F
  { root: 38, chord: [57, 62, 65] }, // Dm
  { root: 34, chord: [58, 62, 65] }, // Bb
  { root: 36, chord: [55, 60, 64] }, // C
];
const _ = null;
const MELODY_A = [
  [72, _, 69, _, 72, _, 77, _, 76, _, 74, _, 72, _, _, _],
  [74, _, 69, _, 74, _, 77, _, 76, _, 74, _, 69, _, _, _],
  [70, _, 74, _, 77, _, 74, _, 72, _, 70, _, 69, _, 67, _],
  [67, _, 72, _, 76, _, 72, _, 79, _, _, _, 76, _, _, _],
];
const MELODY_B = [
  [77, _, 76, 77, 79, _, 77, _, 72, _, _, 69, 72, _, _, _],
  [74, _, 72, 74, 77, _, 74, _, 69, _, _, 65, 69, _, _, _],
  [70, 72, 74, _, 77, _, 79, _, 81, _, 79, _, 77, _, 74, _],
  [76, _, 79, _, 84, _, 79, _, 76, _, 72, _, 74, _, 76, _],
];

export class Audio {
  constructor() {
    this.ctx = null;
    this.musicVolume = 0.55;
    this.sfxVolume = 0.8;
    this.custom = {};
    this.song = null;
    this.wantSong = null;
    this.step = 0;
    this.nextNoteTime = 0;
    this.slideGain = null;
    this.musicEl = null;
    this.muted = false;
    this.lastPlayed = {};
    // iPhones and iPads only count the end of a touch or a click, not pointerdown. These stay
    // on for good, because Safari can stop the sound again at any time.
    for (const type of ["pointerdown", "touchend", "click", "keydown"]) {
      window.addEventListener(type, () => this.wake(), { capture: true, passive: true });
    }
  }

  /**
   * Restarts stopped sound; runs on every tap and key press. Safari also has an "interrupted"
   * state (after a call, Siri or locking the phone), and iOS wants a sound started during the
   * tap itself, so this plays one silent sample.
   */
  wake() {
    const c = this.ctx;
    if (!c || document.hidden) return;
    if (this.musicEl?.paused && !this.musicEl.ended) this.musicEl.play().catch(() => {});
    if (c.state === "running") return;
    c.resume().catch(() => {});
    const silence = c.createBufferSource();
    silence.buffer = c.createBuffer(1, 1, c.sampleRate);
    silence.connect(c.destination);
    silence.start();
  }

  // Call from inside a tap/click handler.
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
      this.master.connect(c.destination);
      this.musicBus = c.createGain();
      this.sfxBus = c.createGain();
      // gentle glue on everything so stacked breaks never clip
      this.comp = c.createDynamicsCompressor();
      this.comp.threshold.value = -16;
      this.comp.ratio.value = 4;
      this.sfxBus.connect(this.comp);
      this.musicBus.connect(this.comp);
      this.comp.connect(this.master);
      this.noise = this.makeNoise();
      this.applyVolumes();
      this.startAmbience();
      this.loadCustom();
      this.scheduler = setInterval(() => this.schedule(), 25);
    }
    this.wake();
    if (this.wantSong !== undefined) this.playMusic(this.wantSong);
  }

  setVolumes(music, sfx) {
    this.musicVolume = music;
    this.sfxVolume = sfx;
    this.applyVolumes();
  }

  applyVolumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.musicBus.gain.setTargetAtTime(this.musicVolume * 0.5, t, 0.05);
    this.sfxBus.gain.setTargetAtTime(this.sfxVolume, t, 0.05);
    if (this.musicEl) {
      this.musicEl.volume = Math.min(1, this.musicVolume * (this.musicEl.dataset.boost || 1));
      this.musicEl.muted = this.musicVolume === 0; // iPhones ignore volume
    }
  }

  suspend(on) {
    if (!this.ctx) return;
    if (on) {
      this.ctx.suspend().catch(() => {});
      if (this.musicEl) this.musicEl.pause();
    } else this.wake();
  }

  makeNoise() {
    const c = this.ctx;
    const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  async loadCustom() {
    for (const [name, path] of Object.entries(AUDIO_FILES.sfx)) {
      if (!path) continue;
      try {
        const res = await fetch(path);
        if (!res.ok) throw new Error(res.status);
        this.custom[name] = await this.ctx.decodeAudioData(await res.arrayBuffer());
      } catch (error) {
        // keep the generated sound
      }
    }
  }

  // ---------------------------------------------------------------- building blocks
  env(gain, t, a, peak, decay, end = 0.0001) {
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peak, t + a);
    gain.gain.exponentialRampToValueAtTime(end, t + a + decay);
  }

  tone(type, freq, t, dur, peak, { to = null, out = this.sfxBus, attack = 0.004, detune = 0 } = {}) {
    const c = this.ctx;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.detune.value = detune;
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    this.env(g, t, attack, peak, dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + attack + dur + 0.05);
    return o;
  }

  noiseBurst(t, dur, peak, { type = "bandpass", freq = 1000, q = 1, to = null, out = this.sfxBus, attack = 0.003 } = {}) {
    const c = this.ctx;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    f.Q.value = q;
    const g = c.createGain();
    this.env(g, t, attack, peak, dur);
    s.connect(f).connect(g).connect(out);
    s.start(t, Math.random() * 1.5);
    s.stop(t + attack + dur + 0.05);
  }

  // ---------------------------------------------------------------- effects
  play(name, opts = {}) {
    if (!this.ctx || this.ctx.state !== "running") return;
    // don't machine-gun the same sound
    const now = this.ctx.currentTime;
    const gap = { step: 0.06, score: 0.03, click: 0.03 }[name] ?? 0.012;
    if (this.lastPlayed[name] && now - this.lastPlayed[name] < gap) return;
    this.lastPlayed[name] = now;
    if (this.custom[name]) {
      const s = this.ctx.createBufferSource();
      s.buffer = this.custom[name];
      const g = this.ctx.createGain();
      g.gain.value = opts.volume ?? 1;
      s.connect(g).connect(this.sfxBus);
      s.start();
      return;
    }
    const fn = this[`sfx_${name}`];
    if (fn) fn.call(this, now + 0.005, opts);
  }

  sfx_crack(t, { heavy = false } = {}) {
    for (let i = 0; i < 3; i++) {
      this.noiseBurst(t + i * 0.025, 0.05, heavy ? 0.5 : 0.35, { type: "highpass", freq: 2500 + Math.random() * 1500, q: 2 });
    }
    this.tone("sine", 2400 + Math.random() * 900, t, 0.12, 0.12);
    if (heavy) this.tone("sine", 320, t, 0.16, 0.35, { to: 110 });
  }

  sfx_break(t, { size = 1 } = {}) {
    this.noiseBurst(t, 0.32 * size, 0.7, { type: "lowpass", freq: 7000, to: 700, q: 0.7 });
    this.tone("sine", 150, t, 0.18, 0.5, { to: 55 });
    const n = 5 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      this.tone("triangle", 1800 + Math.random() * 3600, t + 0.02 + Math.random() * 0.28, 0.08 + Math.random() * 0.1, 0.06 + Math.random() * 0.06);
    }
  }

  sfx_splash(t, { size = 1 } = {}) {
    const s = Math.min(2, size);
    this.noiseBurst(t, 0.35 + 0.35 * s, 0.35 + 0.2 * s, { type: "lowpass", freq: 2200, to: 350, q: 0.6, attack: 0.01 });
    this.tone("sine", 700 / s, t, 0.18, 0.18 * s, { to: 160 / s });
    for (let i = 0; i < 3 + s * 3; i++) {
      this.tone("sine", 1200 + Math.random() * 1400, t + 0.05 + Math.random() * 0.35, 0.05, 0.05, { to: 2400 + Math.random() * 1000 });
    }
  }

  sfx_explosion(t) {
    this.noiseBurst(t, 0.9, 0.9, { type: "lowpass", freq: 1500, to: 120, q: 0.5 });
    this.tone("sine", 110, t, 0.6, 0.8, { to: 30 });
    this.tone("square", 70, t, 0.25, 0.15, { to: 35 });
    for (let i = 0; i < 10; i++) {
      this.noiseBurst(t + 0.05 + Math.random() * 0.5, 0.04, 0.25, { type: "highpass", freq: 3000, q: 1 });
    }
  }

  sfx_select(t) {
    this.tone("sine", 880, t, 0.08, 0.18, { to: 1320 });
    this.tone("triangle", 1760, t + 0.03, 0.06, 0.06);
  }

  sfx_whoosh(t) {
    this.noiseBurst(t, 0.16, 0.2, { type: "bandpass", freq: 500, to: 2600, q: 1.5 });
  }

  sfx_step(t) {
    this.noiseBurst(t, 0.05, 0.12, { type: "bandpass", freq: 900 + Math.random() * 500, q: 1.2 });
  }

  sfx_squeak(t) {
    this.voice(t, [520, 880, 640], 0.28, 0.22);
  }

  sfx_happy(t) {
    this.voice(t, [700, 1100], 0.12, 0.2);
    this.voice(t + 0.14, [800, 1300], 0.14, 0.2);
  }

  sfx_uhoh(t) {
    this.voice(t, [760, 700], 0.14, 0.18);
    this.voice(t + 0.18, [600, 480], 0.22, 0.18);
  }

  sfx_scream(t) {
    this.voice(t, [1100, 900, 380], 1.1, 0.25, 9);
  }

  // A squeaky penguin "voice": a buzzy tone through a mouth-like filter.
  voice(t, freqs, dur, peak, vibRate = 6) {
    const c = this.ctx;
    const o = c.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(freqs[0], t);
    freqs.slice(1).forEach((f, i) => o.frequency.exponentialRampToValueAtTime(f, t + (dur * (i + 1)) / (freqs.length - 1)));
    const vib = c.createOscillator();
    const vg = c.createGain();
    vib.frequency.value = vibRate;
    vg.gain.value = 18;
    vib.connect(vg).connect(o.frequency);
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 1500;
    f.Q.value = 2.5;
    const g = c.createGain();
    this.env(g, t, 0.015, peak, dur);
    o.connect(f).connect(g).connect(this.sfxBus);
    o.start(t);
    vib.start(t);
    o.stop(t + dur + 0.1);
    vib.stop(t + dur + 0.1);
  }

  sfx_combo(t, { level = 2 } = {}) {
    const notes = [72, 76, 79, 84, 88, 91, 96];
    const n = Math.min(notes.length, Math.max(2, level));
    for (let i = 0; i < n; i++) this.tone("triangle", midi(notes[i]), t + i * 0.045, 0.14, 0.13);
  }

  sfx_score(t) {
    this.tone("sine", midi(88), t, 0.07, 0.08);
  }

  sfx_click(t) {
    this.tone("triangle", 660, t, 0.04, 0.12, { to: 990 });
  }

  sfx_freeze(t) {
    for (let i = 0; i < 6; i++) {
      this.tone("sine", 1800 + i * 430 + Math.random() * 80, t + i * 0.05, 0.5, 0.04, { attack: 0.12 });
    }
    this.noiseBurst(t, 0.6, 0.08, { type: "highpass", freq: 6000, q: 0.5, attack: 0.2 });
  }

  sfx_warn(t) {
    const c = this.ctx;
    const o = c.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(85, t);
    const lfo = c.createOscillator();
    const lg = c.createGain();
    lfo.frequency.value = 23;
    lg.gain.value = 30;
    lfo.connect(lg).connect(o.frequency);
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 380;
    f.Q.value = 3;
    const g = c.createGain();
    this.env(g, t, 0.05, 0.25, 0.45);
    o.connect(f).connect(g).connect(this.sfxBus);
    o.start(t);
    lfo.start(t);
    o.stop(t + 0.6);
    lfo.stop(t + 0.6);
  }

  sfx_clunk(t) {
    this.tone("sine", 280, t, 0.18, 0.4, { to: 120 });
    this.noiseBurst(t, 0.06, 0.3, { type: "bandpass", freq: 1800, q: 2 });
  }

  sfx_gameOver(t) {
    const notes = [67, 66, 65, 64];
    notes.forEach((n, i) => {
      const long = i === 3;
      const c = this.ctx;
      const o = c.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = midi(n - 12);
      const f = c.createBiquadFilter();
      f.type = "lowpass";
      f.Q.value = 6;
      const st = t + i * 0.42;
      f.frequency.setValueAtTime(400, st);
      f.frequency.linearRampToValueAtTime(1600, st + 0.12);
      f.frequency.linearRampToValueAtTime(500, st + (long ? 1.1 : 0.35));
      if (long) {
        const vib = c.createOscillator();
        const vg = c.createGain();
        vib.frequency.value = 6;
        vg.gain.value = 5;
        vib.connect(vg).connect(o.frequency);
        vib.start(st);
        vib.stop(st + 1.3);
      }
      const g = c.createGain();
      this.env(g, st, 0.03, 0.22, long ? 1.1 : 0.34);
      o.connect(f).connect(g).connect(this.sfxBus);
      o.start(st);
      o.stop(st + 1.4);
    });
  }

  sfx_victory(t) {
    [72, 76, 79, 84].forEach((n, i) => this.tone("triangle", midi(n), t + i * 0.09, 0.22, 0.16));
    [72, 76, 79].forEach((n) => this.tone("triangle", midi(n), t + 0.4, 0.7, 0.1));
    this.tone("sine", midi(96), t + 0.4, 0.8, 0.05);
  }

  sfx_unlock(t) {
    [79, 84, 88, 91, 96].forEach((n, i) => this.tone("sine", midi(n), t + i * 0.07, 0.3, 0.09));
  }

  sfx_tick(t) {
    this.tone("square", 880, t, 0.05, 0.06);
  }

  sfx_go(t) {
    this.tone("square", 1320, t, 0.18, 0.08);
    this.tone("triangle", 1760, t, 0.22, 0.08);
  }

  // power-ups and hazards -------------------------------------------------
  sfx_appear(t) {
    [91, 96, 100].forEach((n, i) => this.tone("sine", midi(n), t + i * 0.06, 0.25, 0.05, { attack: 0.02 }));
  }

  sfx_pickup(t) {
    [84, 88, 91, 96].forEach((n, i) => this.tone("triangle", midi(n), t + i * 0.05, 0.16, 0.14));
    this.tone("sine", midi(103), t + 0.2, 0.3, 0.06);
  }

  sfx_powerup(t) {
    for (let i = 0; i < 8; i++) this.tone("square", midi(72 + i * 3), t + i * 0.04, 0.09, 0.05);
    [84, 88, 91].forEach((n) => this.tone("triangle", midi(n), t + 0.34, 0.5, 0.09));
  }

  sfx_wind(t) {
    this.noiseBurst(t, 2.6, 0.3, { type: "bandpass", freq: 300, to: 900, q: 0.8, attack: 0.6 });
    this.noiseBurst(t + 0.3, 2.0, 0.12, { type: "highpass", freq: 2500, q: 0.4, attack: 0.5 });
  }

  sfx_wave(t) {
    this.noiseBurst(t, 1.4, 0.85, { type: "lowpass", freq: 3200, to: 300, q: 0.5, attack: 0.04 });
    this.tone("sine", 90, t, 0.5, 0.45, { to: 40 });
    for (let i = 0; i < 14; i++) {
      this.tone("sine", 900 + Math.random() * 1800, t + 0.1 + Math.random() * 0.8, 0.05, 0.05, { to: 2600 + Math.random() * 900 });
    }
  }

  sfx_bump(t) {
    this.tone("sine", 70, t, 0.7, 0.9, { to: 28 });
    this.noiseBurst(t, 0.5, 0.7, { type: "lowpass", freq: 900, to: 120, q: 0.7 });
    for (let i = 0; i < 6; i++) {
      this.noiseBurst(t + 0.03 + i * 0.04, 0.06, 0.3, { type: "highpass", freq: 2200 + Math.random() * 2000, q: 2 });
    }
  }

  // ---------------------------------------------------------------- Pebble's antics (main menu)
  /*
   * A fluttering buzz: a wobbly sawtooth chopped by a fast square-wave tremolo, through a
   * filter. Low and lowpassed it's a toot; through a mouth-like bandpass it's a burp or a
   * raspberry.
   */
  buzz(t, { f0 = 90, f1 = null, dur = 0.5, peak = 0.4, flutter = 30, wobble = 0.25, filter = "lowpass", freq = 700, q = 2, air = 0.2 } = {}) {
    const c = this.ctx;
    const o = c.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(f0, t);
    const steps = Math.max(2, Math.round(dur * 10));
    for (let i = 1; i <= steps; i++) {
      const k = i / steps;
      const base = f1 ? f0 + (f1 - f0) * k : f0;
      o.frequency.linearRampToValueAtTime(Math.max(30, base * (1 + (Math.random() - 0.5) * 2 * wobble)), t + dur * k);
    }
    const trem = c.createOscillator();
    trem.type = "square";
    trem.frequency.setValueAtTime(flutter, t);
    trem.frequency.linearRampToValueAtTime(flutter * (0.7 + Math.random() * 0.6), t + dur);
    const depth = c.createGain();
    depth.gain.value = 0.5;
    const chop = c.createGain();
    chop.gain.value = 0.5;
    trem.connect(depth).connect(chop.gain);
    const f = c.createBiquadFilter();
    f.type = filter;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.025);
    g.gain.setValueAtTime(peak, t + dur * 0.75);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f).connect(chop).connect(g).connect(this.sfxBus);
    o.start(t);
    trem.start(t);
    o.stop(t + dur + 0.05);
    trem.stop(t + dur + 0.05);
    if (air) this.noiseBurst(t, dur * 0.9, peak * air, { type: "lowpass", freq: freq * 0.9, q: 0.8, attack: 0.02 });
  }

  // kind: tiny, normal, squeaky, long, thunder, or note (with freq) for a toot tune
  sfx_fart(t, { kind = "normal", freq = 0 } = {}) {
    const K = {
      tiny: { f0: 170, f1: 210, dur: 0.22, peak: 0.32, flutter: 38, freq: 900 },
      normal: { f0: 95, f1: 80, dur: 0.6, peak: 0.45, flutter: 30, freq: 650 },
      squeaky: { f0: 240, f1: 420, dur: 0.7, peak: 0.3, flutter: 44, freq: 1400, q: 4, wobble: 0.15 },
      long: { f0: 110, f1: 70, dur: 1.4, peak: 0.42, flutter: 26, freq: 600, wobble: 0.35 },
      thunder: { f0: 62, f1: 48, dur: 1.6, peak: 0.6, flutter: 22, freq: 420, air: 0.45, wobble: 0.3 },
      note: { f0: freq || 130, dur: 0.26, peak: 0.38, flutter: 34, freq: 900, wobble: 0.04, air: 0.12 },
    }[kind] || {};
    this.buzz(t, K);
    if (kind === "thunder") {
      this.tone("sine", 48, t, 1.5, 0.5, { to: 32 });
      this.noiseBurst(t + 0.05, 1.3, 0.3, { type: "lowpass", freq: 300, q: 0.7 });
    }
  }

  sfx_burp(t, { big = false } = {}) {
    this.buzz(t, { f0: big ? 85 : 110, f1: big ? 70 : 95, dur: big ? 0.9 : 0.5, peak: 0.45, flutter: 19, wobble: 0.2, filter: "bandpass", freq: 520, q: 1.6, air: 0.15 });
  }

  sfx_raspberry(t) {
    this.buzz(t, { f0: 150, f1: 130, dur: 0.8, peak: 0.35, flutter: 34, wobble: 0.12, filter: "bandpass", freq: 1300, q: 0.9, air: 0.4 });
  }

  sfx_boing(t, { pitch = 1 } = {}) {
    const c = this.ctx;
    const o = c.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(150 * pitch, t);
    o.frequency.exponentialRampToValueAtTime(420 * pitch, t + 0.45);
    const vib = c.createOscillator();
    const vg = c.createGain();
    vib.frequency.setValueAtTime(14, t);
    vg.gain.setValueAtTime(70 * pitch, t);
    vg.gain.exponentialRampToValueAtTime(4, t + 0.5);
    vib.connect(vg).connect(o.frequency);
    const g = c.createGain();
    this.env(g, t, 0.005, 0.35, 0.55);
    o.connect(g).connect(this.sfxBus);
    o.start(t);
    vib.start(t);
    o.stop(t + 0.65);
    vib.stop(t + 0.65);
  }

  sfx_gulp(t) {
    this.tone("sine", 520, t, 0.1, 0.4, { to: 170 });
    this.tone("sine", 380, t + 0.12, 0.12, 0.35, { to: 120 });
    this.noiseBurst(t + 0.1, 0.03, 0.15, { type: "bandpass", freq: 900, q: 3 });
  }

  sfx_chomp(t) {
    this.noiseBurst(t, 0.05, 0.35, { type: "bandpass", freq: 1800, q: 1.5 });
    this.tone("square", 220, t, 0.05, 0.08, { to: 120 });
  }

  sfx_snore(t) {
    this.buzz(t, { f0: 70, f1: 85, dur: 1.0, peak: 0.3, flutter: 21, wobble: 0.1, freq: 500, air: 0.6 });
    this.tone("sine", 1100, t + 1.15, 0.55, 0.12, { to: 1600, attack: 0.08 });
  }

  sfx_kiss(t) {
    this.noiseBurst(t, 0.03, 0.4, { type: "highpass", freq: 2500, q: 1 });
    this.tone("sine", 700, t + 0.02, 0.14, 0.22, { to: 1500 });
  }

  sfx_drum(t, { pitch = 1 } = {}) {
    this.tone("sine", 150 * pitch, t, 0.22, 0.6, { to: 55 * pitch, attack: 0.002 });
    this.noiseBurst(t, 0.05, 0.25, { type: "lowpass", freq: 500, q: 0.8 });
  }

  sfx_cymbal(t) {
    this.noiseBurst(t, 0.55, 0.28, { type: "highpass", freq: 6500, q: 0.6 });
  }

  // a slide whistle; down for falls, up for jumps
  sfx_slide(t, { up = true, dur = 0.6 } = {}) {
    const [a, b] = up ? [500, 1500] : [1500, 380];
    const c = this.ctx;
    const o = c.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(a, t);
    o.frequency.exponentialRampToValueAtTime(b, t + dur);
    const vib = c.createOscillator();
    const vg = c.createGain();
    vib.frequency.value = 6;
    vg.gain.value = 18;
    vib.connect(vg).connect(o.frequency);
    const g = c.createGain();
    this.env(g, t, 0.04, 0.2, dur);
    o.connect(g).connect(this.sfxBus);
    o.start(t);
    vib.start(t);
    o.stop(t + dur + 0.1);
    vib.stop(t + dur + 0.1);
  }

  // an innocent little whistled tune
  sfx_whistle(t) {
    const notes = [1046, 1318, 1174, 1568, 1318];
    notes.forEach((f, i) => this.tone("sine", f, t + i * 0.17, 0.15, 0.13, { attack: 0.02, to: f * 1.02 }));
  }

  sfx_giggle(t) {
    for (let i = 0; i < 4; i++) this.voice(t + i * 0.09, [880 + i * 60, 1250 + i * 60], 0.07, 0.15, 10);
  }

  sfx_strain(t) {
    this.voice(t, [260, 300, 280, 320], 0.9, 0.13, 16);
  }

  sfx_yawn(t) {
    this.voice(t, [520, 900, 340], 1.0, 0.16, 4);
  }

  sfx_ah(t, { n = 0 } = {}) {
    this.voice(t, [560 + n * 90, 700 + n * 120], 0.3, 0.15, 5);
  }

  sfx_achoo(t) {
    this.voice(t, [1000, 420], 0.18, 0.2);
    this.noiseBurst(t + 0.03, 0.35, 0.5, { type: "highpass", freq: 2000, to: 900, q: 0.8 });
  }

  sfx_hic(t) {
    this.voice(t, [480, 1150], 0.08, 0.24, 1);
  }

  sfx_pop(t) {
    this.tone("sine", 380, t, 0.06, 0.35, { to: 1100 });
  }

  sfx_sparkle(t) {
    [2093, 2637, 3136, 4186].forEach((f, i) => this.tone("triangle", f, t + i * 0.05, 0.14, 0.07));
  }

  // a four-beat disco groove (about 2 seconds)
  sfx_beat(t) {
    const out = this.sfxBus;
    const bass = [55, 55, 82.4, 73.4, 55, 55, 98, 82.4];
    for (let i = 0; i < 8; i++) {
      const s = t + i * 0.25;
      if (i % 2 === 0) this.kick(s, out);
      if (i % 4 === 2) this.clap(s, out);
      this.shaker(s + 0.125, 0.08, out);
      this.pluck(bass[i] * 2, s, 0.22, 0.25, out);
    }
  }

  // ---------------------------------------------------------------- loops
  startAmbience() {
    const c = this.ctx;
    // wind
    const wind = c.createBufferSource();
    wind.buffer = this.noise;
    wind.loop = true;
    const wf = c.createBiquadFilter();
    wf.type = "lowpass";
    wf.frequency.value = 520;
    const wg = c.createGain();
    wg.gain.value = 0.035;
    const lfo = c.createOscillator();
    const lg = c.createGain();
    lfo.frequency.value = 0.08;
    lg.gain.value = 0.025;
    lfo.connect(lg).connect(wg.gain);
    const lfo2 = c.createOscillator();
    const lg2 = c.createGain();
    lfo2.frequency.value = 0.13;
    lg2.gain.value = 250;
    lfo2.connect(lg2).connect(wf.frequency);
    wind.connect(wf).connect(wg).connect(this.sfxBus);
    wind.start();
    lfo.start();
    lfo2.start();
    // slide hiss, driven by Pebble's speed
    const slide = c.createBufferSource();
    slide.buffer = this.noise;
    slide.loop = true;
    const sf = c.createBiquadFilter();
    sf.type = "bandpass";
    sf.frequency.value = 1700;
    sf.Q.value = 0.6;
    this.slideGain = c.createGain();
    this.slideGain.gain.value = 0;
    slide.connect(sf).connect(this.slideGain).connect(this.sfxBus);
    slide.start();
    this.nextLap = c.currentTime + 2;
  }

  setSlide(level) {
    if (!this.slideGain) return;
    this.slideGain.gain.setTargetAtTime(Math.min(0.12, level * 0.06), this.ctx.currentTime, 0.08);
  }

  // waves lapping at the floe
  lap(t) {
    this.noiseBurst(t, 0.9 + Math.random() * 0.6, 0.06 + Math.random() * 0.04, { type: "lowpass", freq: 500, to: 220, q: 0.4, attack: 0.35 });
  }

  // ---------------------------------------------------------------- music
  playMusic(name) {
    this.wantSong = name;
    if (!this.ctx) return;
    const file = name && (AUDIO_FILES.music[name] || (name === "timeAttack" ? AUDIO_FILES.music.game : null));
    if (this.musicEl && this.musicEl.dataset.song !== name) {
      this.musicEl.pause();
      this.musicEl = null;
    }
    if (file && !this.musicEl) {
      const spec = typeof file === "string" ? { file } : file;
      const el = new window.Audio(spec.file);
      el.loop = spec.loop !== false;
      el.dataset.song = name;
      el.dataset.boost = spec.volume || 1;
      el.volume = Math.min(1, this.musicVolume * (spec.volume || 1));
      el.muted = this.musicVolume === 0; // iPhones ignore volume
      el.addEventListener("error", () => {
        if (this.musicEl === el) {
          this.musicEl = null;
          this.startSequencer(name);
        }
      });
      el.play().catch(() => {});
      this.musicEl = el;
      this.song = null;
      return;
    }
    if (!file) this.startSequencer(name);
  }

  startSequencer(name) {
    if (this.song === name) return;
    this.song = name;
    this.step = 0;
    this.bar = 0;
    this.nextNoteTime = this.ctx.currentTime + 0.1;
  }

  schedule() {
    const c = this.ctx;
    if (!c || c.state !== "running") return;
    if (c.currentTime > this.nextLap) {
      this.lap(c.currentTime + 0.05);
      this.nextLap = c.currentTime + 2.5 + Math.random() * 3;
    }
    if (!this.song) return;
    const bpm = this.song === "menu" ? 92 : this.song === "timeAttack" ? 120 : 106;
    const stepDur = 60 / bpm / 4;
    while (this.nextNoteTime < c.currentTime + 0.12) {
      this.playStep(this.step, this.nextNoteTime, stepDur);
      this.nextNoteTime += stepDur;
      this.step++;
    }
  }

  playStep(step, t, dur) {
    const s = step % 16;
    const bar = Math.floor(step / 16);
    const chord = PROGRESSION[bar % 4];
    const section = Math.floor(bar / 4) % 4; // A A' B A
    const out = this.musicBus;
    const menu = this.song === "menu";

    // bass
    if (s === 0 || s === 8) this.pluck(midi(chord.root + (s === 8 && !menu ? 7 : 0)), t, 0.3, 0.32, out);
    if (!menu && (s === 6 || s === 14)) this.pluck(midi(chord.root + 12), t, 0.12, 0.18, out);

    if (menu) {
      // music-box arpeggio
      const arp = [...chord.chord, chord.chord[0] + 12];
      if (s % 2 === 0) this.bell(midi(arp[(s / 2) % 4] + 12), t, 0.5, 0.07, out);
      const mel = (section === 2 ? MELODY_B : MELODY_A)[bar % 4][s];
      if (mel && s % 4 === 0) this.marimba(midi(mel), t, 0.5, 0.12, out);
      return;
    }

    // off-beat chord stabs
    if (s === 4 || s === 12) chord.chord.forEach((n) => this.marimba(midi(n), t, 0.18, 0.06, out));
    // lead
    const melody = section === 2 ? MELODY_B : MELODY_A;
    let n = melody[bar % 4][s];
    if (n && section === 1 && s % 8 === 0) n += 12;
    if (n) this.marimba(midi(n), t, 0.35, 0.15, out);
    if (n && section === 3) this.bell(midi(n + 12), t, 0.4, 0.04, out);
    // percussion
    if (s % 2 === 0) this.shaker(t, s % 4 === 2 ? 0.05 : 0.025, out);
    if (s === 0 || s === 8 || (s === 10 && bar % 2)) this.kick(t, out);
    if (s === 4 || s === 12) this.clap(t, out);
  }

  marimba(f, t, dur, peak, out) {
    this.tone("sine", f, t, dur, peak, { out, attack: 0.003 });
    this.tone("sine", f * 4, t, dur * 0.25, peak * 0.25, { out, attack: 0.002 });
  }

  bell(f, t, dur, peak, out) {
    this.tone("triangle", f, t, dur, peak, { out, attack: 0.002 });
    this.tone("sine", f * 2.76, t, dur * 0.4, peak * 0.3, { out, attack: 0.002 });
  }

  pluck(f, t, dur, peak, out) {
    const c = this.ctx;
    const o = c.createOscillator();
    o.type = "triangle";
    o.frequency.value = f;
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(1800, t);
    lp.frequency.exponentialRampToValueAtTime(300, t + dur);
    const g = c.createGain();
    this.env(g, t, 0.005, peak, dur);
    o.connect(lp).connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  shaker(t, peak, out) {
    this.noiseBurst(t, 0.04, peak, { type: "highpass", freq: 7000, q: 0.7, out });
  }

  kick(t, out) {
    this.tone("sine", 130, t, 0.16, 0.35, { to: 45, out, attack: 0.002 });
  }

  clap(t, out) {
    this.noiseBurst(t, 0.08, 0.1, { type: "bandpass", freq: 1600, q: 0.9, out });
  }
}
