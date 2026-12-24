/*
 * Sound: every effect is synthesized with Web Audio, so the game ships no sound files.
 *
 * Music: if audio/manifest.json lists tracks (see audio/README.md) they are streamed
 * and looped per mood (menu, workshop, battle). With no tracks, a small procedural
 * synth score plays instead.
 *
 * Volumes: master, music and sfx from Settings, plus a mute toggle.
 */
import { Settings } from "../core/settings.js";
import { bus } from "../core/events.js";

const MANIFEST_URL = new URL("../../audio/manifest.json", import.meta.url).href;
const AUDIO_DIR = new URL("../../audio/", import.meta.url).href;

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.mood = null;
    this.tracks = null;
    this.trackEl = null;
    this.seq = null;
    this.loops = new Map();
    this.lastPlay = new Map();
    bus.on("settings", () => this.applyVolumes());
    document.addEventListener("visibilitychange", () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend().catch(() => {});
      else this.wake();
    });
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
    if (this.trackEl?.paused && !this.trackEl.ended) this.trackEl.play().catch(() => {});
    if (c.state === "running") return;
    c.resume().catch(() => {});
    const silence = c.createBufferSource();
    silence.buffer = c.createBuffer(1, 1, c.sampleRate);
    silence.connect(c.destination);
    silence.start();
  }

  /** Must be called from a user gesture (tap / click / key). */
  unlock() {
    if (this.ctx) {
      this.wake();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      // Without this, the iPhone's silent switch mutes all Web Audio.
      if (navigator.audioSession) navigator.audioSession.type = "playback";
    } catch (e) {
      // Optional: older versions don't have it.
    }
    const ctx = new AC({ latencyHint: "interactive" });
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -14;
    this.comp.ratio.value = 4;
    this.master.connect(this.comp).connect(ctx.destination);
    this.musicBus = ctx.createGain();
    this.sfxBus = ctx.createGain();
    this.musicBus.connect(this.master);
    this.sfxBus.connect(this.master);
    // shared noise buffer
    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // small reverb for space
    this.verb = ctx.createConvolver();
    this.verb.buffer = this.impulse(1.6, 2.5);
    this.verbGain = ctx.createGain();
    this.verbGain.gain.value = 0.18;
    this.verb.connect(this.verbGain).connect(this.master);
    this.applyVolumes();
    this.loadManifest();
    if (this.mood) this.setMood(this.mood, true);
  }

  impulse(sec, decay) {
    const ctx = this.ctx;
    const n = Math.floor(ctx.sampleRate * sec);
    const b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay);
    }
    return b;
  }

  applyVolumes() {
    if (!this.ctx) return;
    const s = Settings.get();
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(s.muted ? 0 : s.master, t, 0.05);
    this.musicBus.gain.setTargetAtTime(s.music * 0.55, t, 0.1);
    this.sfxBus.gain.setTargetAtTime(s.sfx, t, 0.05);
    if (this.trackEl) this.trackEl.volume = 1;
  }

  // ------------------------------------------------------------------ building blocks
  env(g, t, a, peak, d, sustain = 0.0001) {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, sustain), t + a + d);
  }

  out(opts = {}) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    let node = g;
    if (opts.pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, opts.pan));
      g.connect(p);
      node = p;
    }
    node.connect(opts.bus || this.sfxBus);
    if (opts.verb) node.connect(this.verb);
    return g;
  }

  osc(type, f0, f1, t, dur, dest, gainPeak = 0.3, attack = 0.004) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain();
    this.env(g, t, attack, gainPeak, dur);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + attack + dur + 0.05);
    return o;
  }

  noiseBurst(t, dur, dest, { type = "lowpass", f0 = 2000, f1 = 300, q = 0.8, gain = 0.4, attack = 0.003 } = {}) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = ctx.createGain();
    this.env(g, t, attack, gain, dur);
    src.connect(f).connect(g).connect(dest);
    src.start(t, Math.random() * 1.5);
    src.stop(t + attack + dur + 0.05);
    return src;
  }

  // ------------------------------------------------------------------ effects
  /** name: effect id. opts: { pan, vol, pitch, color } */
  play(name, opts = {}) {
    if (!this.ctx || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    // throttle identical rapid sounds
    const minGap = opts.gap ?? 0.03;
    const last = this.lastPlay.get(name) || 0;
    if (now - last < minGap) return;
    this.lastPlay.set(name, now);
    const fn = SFX[name];
    if (!fn) return;
    const vol = opts.vol ?? 1;
    if (vol <= 0.01) return;
    const dest = this.out({ pan: opts.pan, verb: opts.verb });
    dest.gain.value = vol;
    try {
      fn(this, now, dest, opts.pitch || 1, opts);
    } catch (e) {
      /* never let audio break the game */
    }
  }

  /** Continuous sounds (beam, flame, boost). */
  loop(name, on, opts = {}) {
    if (!this.ctx) return;
    const cur = this.loops.get(name);
    if (on && !cur) {
      const ctx = this.ctx;
      const t = ctx.currentTime;
      const g = this.out({ pan: opts.pan });
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(opts.vol || 0.25, t + 0.06);
      const nodes = LOOPS[name] ? LOOPS[name](this, t, g) : [];
      this.loops.set(name, { g, nodes });
    } else if (!on && cur) {
      const t = this.ctx.currentTime;
      cur.g.gain.cancelScheduledValues(t);
      cur.g.gain.setTargetAtTime(0.0001, t, 0.04);
      for (const n of cur.nodes) try { n.stop(t + 0.25); } catch (e) { /* already stopped */ }
      this.loops.delete(name);
    }
  }

  stopLoops() {
    for (const k of [...this.loops.keys()]) this.loop(k, false);
  }

  // ------------------------------------------------------------------ music
  async loadManifest() {
    try {
      const res = await fetch(MANIFEST_URL, { cache: "no-cache" });
      if (!res.ok) throw new Error("no manifest");
      const m = await res.json();
      const tracks = {};
      for (const mood of ["menu", "workshop", "battle", "victory"]) {
        const list = (m.tracks && m.tracks[mood]) || [];
        tracks[mood] = list.filter((s) => typeof s === "string" && /\.(mp3|ogg|m4a|wav|webm)$/i.test(s));
      }
      this.tracks = tracks;
    } catch (e) {
      this.tracks = {};
    }
    if (this.mood) this.setMood(this.mood, true);
  }

  setMood(mood, force = false) {
    if (mood === this.mood && !force) return;
    this.mood = mood;
    if (!this.ctx || this.tracks === null) return;
    this.stopMusic();
    const list = this.tracks[mood] && this.tracks[mood].length ? this.tracks[mood] : mood === "workshop" ? this.tracks.menu || [] : [];
    if (list.length) this.playTrack(list, 0);
    else if (mood) this.startProcedural(mood);
  }

  playTrack(list, i) {
    const src = list[i % list.length];
    const el = new Audio(new URL(src, AUDIO_DIR).href);
    el.crossOrigin = "anonymous";
    el.loop = list.length === 1;
    el.preload = "auto";
    try {
      const node = this.ctx.createMediaElementSource(el);
      node.connect(this.musicBus);
    } catch (e) {
      el.volume = Settings.get().music;
    }
    el.addEventListener("ended", () => { if (this.trackEl === el) this.playTrack(list, i + 1); });
    el.addEventListener("error", () => { if (this.trackEl === el) { this.trackEl = null; this.startProcedural(this.mood); } });
    el.play().catch(() => {});
    this.trackEl = el;
  }

  stopMusic() {
    if (this.trackEl) {
      this.trackEl.pause();
      this.trackEl.src = "";
      this.trackEl = null;
    }
    if (this.seq) {
      clearInterval(this.seq.timer);
      const t = this.ctx.currentTime;
      this.seq.out.gain.setTargetAtTime(0.0001, t, 0.3);
      const o = this.seq.out;
      setTimeout(() => o.disconnect(), 1500);
      this.seq = null;
    }
  }

  /** A small step sequencer: pads and arpeggios for menus, a driving groove for battle. */
  startProcedural(mood) {
    if (mood === "victory") return;
    const ctx = this.ctx;
    const out = ctx.createGain();
    out.gain.value = 0.0001;
    out.gain.setTargetAtTime(1, ctx.currentTime, 1.2);
    out.connect(this.musicBus);
    out.connect(this.verb);
    const battle = mood === "battle";
    const bpm = battle ? 124 : 92;
    const stepDur = 60 / bpm / 4;
    // A minor-ish progression: i - VI - III - VII
    const roots = battle ? [45, 41, 48, 43] : [45, 41, 36, 43];
    const seq = { out, step: 0, next: ctx.currentTime + 0.1, timer: 0 };
    const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
    const tick = () => {
      while (seq.next < ctx.currentTime + 0.25) {
        const s = seq.step;
        const bar = Math.floor(s / 16) % 4;
        const root = roots[bar];
        const t = seq.next;
        const pos = s % 16;
        if (battle) {
          if (pos % 4 === 0) this.kick(t, out, 0.55);
          if (pos === 4 || pos === 12) this.snare(t, out, 0.22);
          if (pos % 2 === 1) this.hat(t, out, 0.05);
          const bassNotes = [0, 0, 12, 0, 0, 7, 0, 10];
          if (pos % 2 === 0) this.pluck(midi(root - 12 + bassNotes[(pos / 2) % 8]), t, stepDur * 1.8, out, 0.2, "sawtooth", 600);
          if (pos % 4 === 2 && Math.floor(s / 64) % 2 === 1) this.pluck(midi(root + 24 + [0, 3, 7, 10][(pos / 4) | 0]), t, stepDur * 2, out, 0.05, "square", 2400);
        } else {
          if (pos === 0) {
            for (const iv of [0, 7, 12, 15]) this.pad(midi(root + iv), t, stepDur * 16, out, 0.035);
          }
          const arp = [0, 7, 12, 15, 19, 15, 12, 7];
          if (pos % 2 === 0) this.pluck(midi(root + 12 + arp[(pos / 2) % 8]), t, stepDur * 3, out, 0.04, "triangle", 1800);
          if (pos === 0 || pos === 10) this.kick(t, out, 0.18);
          if (pos % 4 === 2) this.hat(t, out, 0.018);
        }
        seq.step++;
        seq.next += stepDur;
      }
    };
    tick();
    seq.timer = setInterval(tick, 60);
    this.seq = seq;
  }

  pad(f, t, dur, dest, vol) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.3);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    const f1 = ctx.createBiquadFilter();
    f1.type = "lowpass";
    f1.frequency.value = 900;
    for (const det of [-7, 7]) {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = f;
      o.detune.value = det;
      o.connect(f1);
      o.start(t);
      o.stop(t + dur + 0.1);
    }
    f1.connect(g).connect(dest);
  }

  pluck(f, t, dur, dest, vol, type, cutoff) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    const fl = ctx.createBiquadFilter();
    fl.type = "lowpass";
    fl.frequency.setValueAtTime(cutoff, t);
    fl.frequency.exponentialRampToValueAtTime(cutoff * 0.25, t + dur);
    const g = ctx.createGain();
    this.env(g, t, 0.005, vol, dur);
    o.connect(fl).connect(g).connect(dest);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  kick(t, dest, vol) {
    this.osc("sine", 150, 42, t, 0.28, dest, vol, 0.002);
  }

  snare(t, dest, vol) {
    this.noiseBurst(t, 0.16, dest, { type: "bandpass", f0: 2200, f1: 1200, q: 0.6, gain: vol });
    this.osc("triangle", 220, 160, t, 0.08, dest, vol * 0.5);
  }

  hat(t, dest, vol) {
    this.noiseBurst(t, 0.04, dest, { type: "highpass", f0: 8000, f1: 7000, q: 0.5, gain: vol });
  }
}

/* ---------------------------------------------------------------- effect recipes */
const SFX = {
  // UI
  click: (a, t, d) => a.osc("square", 1400, 900, t, 0.04, d, 0.08),
  hover: (a, t, d) => a.osc("sine", 2200, 2000, t, 0.025, d, 0.03),
  back: (a, t, d) => a.osc("triangle", 700, 380, t, 0.08, d, 0.12),
  equip: (a, t, d) => { a.noiseBurst(t, 0.08, d, { type: "bandpass", f0: 3000, f1: 1200, q: 3, gain: 0.25 }); a.osc("square", 180, 90, t, 0.08, d, 0.12); a.osc("sine", 1200, 1600, t + 0.05, 0.08, d, 0.08); },
  purchase: (a, t, d) => { [0, 0.07, 0.14].forEach((o, i) => a.osc("triangle", [988, 1319, 1976][i], null, t + o, 0.25, d, 0.18)); },
  error: (a, t, d) => { a.osc("square", 160, 120, t, 0.18, d, 0.15); a.osc("square", 166, 125, t, 0.18, d, 0.12); },
  levelup: (a, t, d) => { [523, 659, 784, 1047, 1319].forEach((f, i) => a.osc("triangle", f, null, t + i * 0.08, 0.35, d, 0.16)); },
  coins: (a, t, d) => { for (let i = 0; i < 6; i++) a.osc("sine", 1800 + i * 180, 2400 + i * 120, t + i * 0.05, 0.12, d, 0.1); },
  countdown: (a, t, d) => a.osc("square", 660, null, t, 0.14, d, 0.18),
  go: (a, t, d) => { a.osc("square", 990, null, t, 0.35, d, 0.2); a.osc("sawtooth", 495, null, t, 0.35, d, 0.1); },
  victory: (a, t, d) => { [523, 659, 784, 1047].forEach((f, i) => a.osc("triangle", f, null, t + i * 0.13, i === 3 ? 0.9 : 0.25, d, 0.22)); [262, 330, 392].forEach((f) => a.osc("sawtooth", f, null, t + 0.39, 0.9, d, 0.05)); },
  defeat: (a, t, d) => { [392, 349, 311, 262].forEach((f, i) => a.osc("triangle", f, null, t + i * 0.18, i === 3 ? 0.9 : 0.3, d, 0.2)); },
  servo: (a, t, d, p) => { a.osc("sawtooth", 140 * p, 220 * p, t, 0.22, d, 0.05); a.noiseBurst(t, 0.2, d, { type: "bandpass", f0: 900 * p, f1: 1400 * p, q: 4, gain: 0.05 }); },
  weld: (a, t, d) => a.noiseBurst(t, 0.12, d, { type: "highpass", f0: 5000, f1: 3000, q: 1, gain: 0.08 }),
  // weapons
  laser: (a, t, d, p) => { a.osc("sawtooth", 1500 * p, 220 * p, t, 0.13, d, 0.2); a.osc("square", 760 * p, 120 * p, t, 0.1, d, 0.08); },
  rapid: (a, t, d, p) => a.osc("square", 1900 * p, 500 * p, t, 0.06, d, 0.1),
  burst: (a, t, d, p) => a.osc("sawtooth", 1250 * p, 300 * p, t, 0.09, d, 0.15),
  rifle: (a, t, d, p) => { a.osc("sawtooth", 2600 * p, 160 * p, t, 0.28, d, 0.22); a.noiseBurst(t, 0.15, d, { type: "highpass", f0: 4000, f1: 1500, gain: 0.12 }); },
  plasma: (a, t, d, p) => { a.osc("sine", 320 * p, 90 * p, t, 0.35, d, 0.35); a.noiseBurst(t, 0.3, d, { f0: 1200, f1: 200, gain: 0.25 }); },
  launch: (a, t, d, p) => { a.noiseBurst(t, 0.45, d, { type: "bandpass", f0: 600 * p, f1: 2400 * p, q: 1.2, gain: 0.35, attack: 0.02 }); a.osc("sine", 120, 60, t, 0.2, d, 0.3); },
  thump: (a, t, d, p) => { a.osc("sine", 180 * p, 60, t, 0.18, d, 0.4); a.noiseBurst(t, 0.1, d, { f0: 1500, f1: 300, gain: 0.2 }); },
  shotgun: (a, t, d) => { a.noiseBurst(t, 0.25, d, { f0: 3500, f1: 400, gain: 0.45 }); a.osc("sine", 140, 50, t, 0.15, d, 0.4); },
  cryo: (a, t, d) => { a.osc("triangle", 2400, 900, t, 0.2, d, 0.12); a.noiseBurst(t, 0.2, d, { type: "highpass", f0: 6000, f1: 3500, gain: 0.12 }); },
  shock: (a, t, d) => { a.osc("square", 90, 60, t, 0.2, d, 0.2); a.noiseBurst(t, 0.18, d, { type: "bandpass", f0: 2500, f1: 4000, q: 2, gain: 0.25 }); },
  zap: (a, t, d) => { a.noiseBurst(t, 0.07, d, { type: "bandpass", f0: 3500, f1: 1800, q: 3, gain: 0.28 }); a.osc("square", 60 + Math.random() * 40, 40, t, 0.06, d, 0.1); },
  sonic: (a, t, d) => { a.osc("sine", 90, 40, t, 0.5, d, 0.5); a.osc("triangle", 700, 160, t, 0.35, d, 0.12); },
  rail: (a, t, d) => { a.osc("sawtooth", 200, 4000, t, 0.08, d, 0.15); a.osc("sawtooth", 3800, 80, t + 0.08, 0.45, d, 0.25); a.noiseBurst(t + 0.08, 0.4, d, { type: "highpass", f0: 7000, f1: 1500, gain: 0.25 }); },
  mine: (a, t, d) => { a.osc("square", 300, 300, t, 0.05, d, 0.1); a.osc("square", 600, 600, t + 0.1, 0.05, d, 0.1); },
  nova: (a, t, d) => { a.osc("sine", 200, 30, t, 0.6, d, 0.6); a.noiseBurst(t, 0.6, d, { f0: 2500, f1: 120, gain: 0.5 }); },
  empty: (a, t, d) => a.osc("square", 2600, 2400, t, 0.02, d, 0.06),
  reload: (a, t, d) => { a.noiseBurst(t, 0.05, d, { type: "bandpass", f0: 2500, f1: 2000, q: 4, gain: 0.2 }); a.noiseBurst(t + 0.18, 0.05, d, { type: "bandpass", f0: 1600, f1: 1200, q: 4, gain: 0.2 }); },
  reloaded: (a, t, d) => { a.noiseBurst(t, 0.04, d, { type: "bandpass", f0: 3200, f1: 2800, q: 5, gain: 0.25 }); a.osc("sine", 1500, 1800, t + 0.03, 0.06, d, 0.08); },
  // impacts
  hit: (a, t, d, p) => { a.noiseBurst(t, 0.12, d, { type: "bandpass", f0: 2400 * p, f1: 900, q: 2, gain: 0.35 }); a.osc("triangle", 900 * p, 500 * p, t, 0.15, d, 0.12); },
  hitme: (a, t, d) => { a.noiseBurst(t, 0.18, d, { f0: 1800, f1: 200, gain: 0.45 }); a.osc("square", 110, 70, t, 0.12, d, 0.2); },
  shieldHit: (a, t, d) => { a.osc("sine", 1800, 900, t, 0.18, d, 0.15); a.osc("sine", 2700, 1300, t, 0.14, d, 0.08); },
  ricochet: (a, t, d) => a.noiseBurst(t, 0.06, d, { type: "bandpass", f0: 4000, f1: 2500, q: 3, gain: 0.1 }),
  explosion: (a, t, d, p) => { a.noiseBurst(t, 0.9 / p, d, { f0: 1600 * p, f1: 60, gain: 0.7, attack: 0.002 }); a.osc("sine", 110 * p, 30, t, 0.6, d, 0.7); },
  big: (a, t, d) => { a.noiseBurst(t, 1.6, d, { f0: 2000, f1: 40, gain: 0.9 }); a.osc("sine", 80, 22, t, 1.2, d, 0.9); a.noiseBurst(t + 0.15, 1.2, d, { type: "bandpass", f0: 900, f1: 150, q: 0.6, gain: 0.4 }); },
  ko: (a, t, d) => { SFX.big(a, t, d); a.osc("sawtooth", 600, 40, t, 1.4, d, 0.2); },
  // abilities
  special: (a, t, d) => { [440, 554, 659, 880].forEach((f, i) => a.osc("sawtooth", f, f * 1.5, t + i * 0.04, 0.4, d, 0.08)); a.noiseBurst(t, 0.5, d, { type: "bandpass", f0: 500, f1: 3500, q: 1, gain: 0.2 }); },
  shieldUp: (a, t, d) => { a.osc("sine", 300, 1200, t, 0.4, d, 0.2); a.osc("sine", 450, 1800, t, 0.4, d, 0.1); },
  dash: (a, t, d) => a.noiseBurst(t, 0.3, d, { type: "bandpass", f0: 400, f1: 3000, q: 1, gain: 0.4 }),
  slam: (a, t, d) => { a.osc("sine", 90, 25, t, 0.8, d, 0.9); a.noiseBurst(t, 0.7, d, { f0: 900, f1: 50, gain: 0.7 }); },
  repair: (a, t, d) => { for (let i = 0; i < 5; i++) a.osc("sine", 700 + i * 140, 900 + i * 140, t + i * 0.06, 0.12, d, 0.08); },
  status: (a, t, d) => a.osc("square", 420, 300, t, 0.12, d, 0.08),
  lock: (a, t, d) => a.osc("square", 1800, null, t, 0.04, d, 0.06),
};

const LOOPS = {
  beam: (a, t, g) => {
    const ctx = a.ctx;
    const o = ctx.createOscillator();
    o.type = "sawtooth";
    o.frequency.value = 180;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 24;
    const lg = ctx.createGain();
    lg.gain.value = 40;
    lfo.connect(lg).connect(o.frequency);
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 1400;
    f.Q.value = 1.5;
    o.connect(f).connect(g);
    o.start(t); lfo.start(t);
    return [o, lfo];
  },
  flame: (a, t, g) => {
    const ctx = a.ctx;
    const src = ctx.createBufferSource();
    src.buffer = a.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 900;
    src.connect(f).connect(g);
    src.start(t);
    return [src];
  },
  boost: (a, t, g) => {
    const ctx = a.ctx;
    const src = ctx.createBufferSource();
    src.buffer = a.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 700;
    f.Q.value = 0.8;
    src.connect(f).connect(g);
    const o = ctx.createOscillator();
    o.type = "sawtooth";
    o.frequency.value = 70;
    const og = ctx.createGain();
    og.gain.value = 0.25;
    o.connect(og).connect(g);
    src.start(t); o.start(t);
    return [src, o];
  },
  drive: (a, t, g) => {
    const ctx = a.ctx;
    const o = ctx.createOscillator();
    o.type = "sawtooth";
    o.frequency.value = 55;
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 260;
    o.connect(f).connect(g);
    o.start(t);
    a.driveOsc = o;
    return [o];
  },
};

/** Which firing sound each weapon uses. */
export const WEAPON_SOUND = {
  w_laser: "laser", w_rapid: "rapid", w_burst: "burst", w_dual: "laser", w_rifle: "rifle", w_plasma: "plasma",
  w_arc: "zap", w_beam: null, w_grenade: "thump", w_rocket: "launch", w_egrenade: "thump", w_mortar: "thump",
  w_guided: "launch", w_cluster: "thump", w_pburst: "shotgun", w_flame: null, w_cryo: "cryo", w_mine: "mine",
  w_sonic: "sonic", w_shock: "shock", w_emp: "thump", w_shockwave: "nova", w_swarm: "launch", w_rail: "rail",
};

export const audio = new AudioEngine();
