/*
 * Sound: every effect is synthesized with Web Audio, so the game ships no sound files.
 *
 * Music: if audio/manifest.json lists tracks (see audio/README.md) they are streamed
 * and looped per mood (menu, faction, battle, victory, defeat). With no tracks, a
 * small procedural medieval score plays instead (lute, drones, flute and drums).
 * Battles also get a quiet ambience bed (wind, distant birds or crackling fire).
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
    if (this.pendingAmb) { const k = this.pendingAmb; this.pendingAmb = null; this.ambience(k); }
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
      for (const mood of MOODS) {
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
    const fallback = { faction: "menu", defeat: null };
    let list = this.tracks[mood] || [];
    if (!list.length && fallback[mood]) list = this.tracks[fallback[mood]] || [];
    if (list.length) this.playTrack(list, 0);
    else if (mood) this.startProcedural(mood);
  }

  playTrack(list, i) {
    const src = list[i % list.length];
    const el = new Audio(new URL(src, AUDIO_DIR).href);
    el.crossOrigin = "anonymous";
    el.loop = list.length === 1 && this.mood !== "victory" && this.mood !== "defeat";
    el.preload = "auto";
    try {
      const node = this.ctx.createMediaElementSource(el);
      node.connect(this.musicBus);
    } catch (e) {
      el.volume = Settings.get().music;
    }
    el.addEventListener("ended", () => { if (this.trackEl === el && el.loop === false && list.length > 1) this.playTrack(list, i + 1); });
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

  /** A small medieval score: drones and lute in the menus, drums and horns in battle. */
  startProcedural(mood) {
    const ctx = this.ctx;
    const out = ctx.createGain();
    out.gain.value = 0.0001;
    out.gain.setTargetAtTime(1, ctx.currentTime, 1.2);
    out.connect(this.musicBus);
    out.connect(this.verb);
    const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
    const seq = { out, step: 0, next: ctx.currentTime + 0.1, timer: 0 };
    if (mood === "victory" || mood === "defeat") {
      const win = mood === "victory";
      const notes = win ? [[62, 0], [66, 0.18], [69, 0.36], [74, 0.54], [74, 1.1], [76, 1.3], [78, 1.5]] : [[62, 0], [60, 0.45], [58, 0.9], [57, 1.4]];
      const t0 = ctx.currentTime + 0.2;
      for (const [n, o] of notes) this.horn(midi(n), t0 + o, win ? 0.5 : 0.7, out, 0.09);
      this.pad(midi(win ? 50 : 50), t0, 3.5, out, 0.05);
      this.pad(midi(win ? 57 : 53), t0, 3.5, out, 0.04);
      if (win) for (let i = 0; i < 4; i++) this.drum(t0 + i * 0.18, out, 0.3);
      this.seq = seq;
      return;
    }
    const battle = mood === "battle";
    const faction = mood === "faction";
    const bpm = battle ? 104 : faction ? 84 : 72;
    const stepDur = 60 / bpm / 4;
    // D dorian: i - VII - i - IV (menus), i - VI - VII - i (battle)
    const roots = battle ? [50, 46, 48, 50] : faction ? [50, 48, 53, 50] : [50, 48, 50, 55];
    const scale = [0, 2, 3, 5, 7, 9, 10, 12, 14, 15];
    let melodyIx = 4;
    const tick = () => {
      while (seq.next < ctx.currentTime + 0.25) {
        const s = seq.step;
        const bar = Math.floor(s / 16) % 4;
        const root = roots[bar];
        const t = seq.next;
        const pos = s % 16;
        if (pos === 0) {
          this.pad(midi(root - 12), t, stepDur * 16, out, battle ? 0.03 : 0.04);
          this.pad(midi(root - 5), t, stepDur * 16, out, battle ? 0.022 : 0.03);
        }
        if (battle) {
          // war drums
          if (pos === 0 || pos === 3 || pos === 8 || pos === 11) this.drum(t, out, pos % 8 === 0 ? 0.5 : 0.32);
          if (pos === 6 || pos === 14) this.drum(t, out, 0.18, 1.6);
          if (pos % 4 === 2) this.hat(t, out, 0.02);
          if (pos % 2 === 0) this.lute(midi(root - 12 + [0, 7, 12, 7][(pos / 2) % 4]), t, stepDur * 2, out, 0.06);
          if (Math.floor(s / 64) % 2 === 1 && (pos === 0 || pos === 8)) this.horn(midi(root + 12 + (pos ? 7 : 0)), t, stepDur * 7, out, 0.05);
        } else {
          const arp = [0, 7, 12, 15, 12, 7, 3, 7];
          if (pos % 2 === 0) this.lute(midi(root + arp[(pos / 2) % 8]), t, stepDur * 4, out, faction ? 0.06 : 0.05);
          if (pos % 4 === 0 && Math.floor(s / 32) % 2 === 1) {
            melodyIx = Math.max(0, Math.min(scale.length - 1, melodyIx + [-1, 1, 2, -2, 0, 1][(s / 4 + bar) % 6]));
            this.flute(midi(root + 12 + scale[melodyIx]), t, stepDur * (pos % 8 === 0 ? 7 : 3.5), out, 0.035);
          }
          if (faction && (pos === 0 || pos === 10)) this.drum(t, out, 0.16);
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
    f1.frequency.value = 700;
    for (const det of [-6, 6]) {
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

  /** Plucked string (lute / harp). */
  lute(f, t, dur, dest, vol) {
    const ctx = this.ctx;
    for (const [type, mul, v] of [["triangle", 1, 1], ["sawtooth", 2, 0.25]]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f * mul;
      const fl = ctx.createBiquadFilter();
      fl.type = "lowpass";
      fl.frequency.setValueAtTime(3200, t);
      fl.frequency.exponentialRampToValueAtTime(500, t + dur * 0.6);
      const g = ctx.createGain();
      this.env(g, t, 0.003, vol * v, dur);
      o.connect(fl).connect(g).connect(dest);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
  }

  flute(f, t, dur, dest, vol) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.value = f;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 5.2;
    const lg = ctx.createGain();
    lg.gain.value = f * 0.008;
    lfo.connect(lg).connect(o.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.08);
    g.gain.setValueAtTime(vol, t + dur * 0.7);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest);
    this.noiseBurst(t, 0.08, dest, { type: "bandpass", f0: f * 2, f1: f * 2, q: 4, gain: vol * 0.3 });
    o.start(t); lfo.start(t);
    o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
  }

  /** Brass-like horn. */
  horn(f, t, dur, dest, vol) {
    const ctx = this.ctx;
    const fl = ctx.createBiquadFilter();
    fl.type = "lowpass";
    fl.frequency.setValueAtTime(400, t);
    fl.frequency.linearRampToValueAtTime(1800, t + 0.12);
    fl.frequency.linearRampToValueAtTime(900, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.08);
    g.gain.setValueAtTime(vol * 0.85, t + dur * 0.8);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    for (const det of [-4, 4]) {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = f;
      o.detune.value = det;
      o.connect(fl);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
    fl.connect(g).connect(dest);
  }

  /** Frame drum / war drum. */
  drum(t, dest, vol, pitch = 1) {
    this.osc("sine", 120 * pitch, 48 * pitch, t, 0.32, dest, vol, 0.002);
    this.noiseBurst(t, 0.09, dest, { type: "lowpass", f0: 900, f1: 200, gain: vol * 0.35 });
  }

  hat(t, dest, vol) {
    this.noiseBurst(t, 0.04, dest, { type: "highpass", f0: 7000, f1: 6000, q: 0.5, gain: vol });
  }

  // ------------------------------------------------------------------ ambience
  ambience(kind) {
    if (!this.ctx) { this.pendingAmb = kind; return; }
    if (this.amb) {
      const a = this.amb;
      a.g.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.4);
      setTimeout(() => { for (const n of a.nodes) try { n.stop(); } catch (e) { /* stopped */ } clearInterval(a.timer); }, 1500);
      this.amb = null;
    }
    if (!kind) return;
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.value = 0.0001;
    g.gain.setTargetAtTime(0.5, ctx.currentTime, 1.5);
    g.connect(this.sfxBus);
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = kind === "fire" ? 500 : 380;
    f.Q.value = 0.5;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lg = ctx.createGain();
    lg.gain.value = 180;
    lfo.connect(lg).connect(f.frequency);
    const wg = ctx.createGain();
    wg.gain.value = kind === "wind" || kind === "snow" ? 0.09 : 0.04;
    src.connect(f).connect(wg).connect(g);
    src.start(); lfo.start();
    const amb = { g, nodes: [src, lfo], timer: 0 };
    amb.timer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== "running") return;
      const t = ctx.currentTime;
      if (kind === "birds" && Math.random() < 0.35) {
        const f0 = 2400 + Math.random() * 1600;
        for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) this.osc("sine", f0, f0 * 1.25, t + i * 0.11, 0.07, g, 0.025);
      } else if (kind === "fire" && Math.random() < 0.8) {
        this.noiseBurst(t + Math.random() * 0.3, 0.03, g, { type: "highpass", f0: 3000, f1: 2000, gain: 0.05 + Math.random() * 0.05 });
      } else if (kind === "crows" && Math.random() < 0.12) {
        this.osc("sawtooth", 520, 380, t, 0.22, g, 0.02);
        this.osc("sawtooth", 500, 360, t + 0.3, 0.2, g, 0.015);
      } else if (kind === "forge" && Math.random() < 0.25) {
        this.osc("sine", 1900, 1800, t, 0.4, g, 0.03);
        this.osc("sine", 2850, 2700, t, 0.3, g, 0.015);
      } else if (kind === "chimes" && Math.random() < 0.3) {
        this.osc("sine", [1568, 1760, 2093, 2349][Math.floor(Math.random() * 4)], null, t, 1.2, g, 0.02);
      }
    }, 450);
    this.amb = amb;
  }
}

const MOODS = ["menu", "faction", "battle", "victory", "defeat"];

/* ---------------------------------------------------------------- effect recipes */
const metal = (a, t, d, p, v = 1) => {
  for (const [f, g, dur] of [[2350, 0.09, 0.35], [3720, 0.06, 0.25], [5110, 0.04, 0.18], [1560, 0.05, 0.4]]) a.osc("sine", f * p, f * p * 0.995, t, dur, d, g * v, 0.001);
  a.noiseBurst(t, 0.06, d, { type: "highpass", f0: 5000, f1: 3000, gain: 0.25 * v });
};
const whoosh = (a, t, d, f0 = 600, f1 = 2400, dur = 0.22, gain = 0.25) => a.noiseBurst(t, dur, d, { type: "bandpass", f0, f1, q: 1.2, gain, attack: 0.03 });
const thud = (a, t, d, f = 120, gain = 0.4) => { a.osc("sine", f, f * 0.4, t, 0.22, d, gain, 0.002); a.noiseBurst(t, 0.08, d, { f0: 1200, f1: 200, gain: gain * 0.5 }); };

const SFX = {
  // UI
  click: (a, t, d) => { a.osc("triangle", 900, 600, t, 0.05, d, 0.12); a.noiseBurst(t, 0.03, d, { type: "bandpass", f0: 2000, f1: 1400, q: 3, gain: 0.08 }); },
  hover: (a, t, d) => a.osc("sine", 1600, 1500, t, 0.03, d, 0.025),
  back: (a, t, d) => a.osc("triangle", 520, 300, t, 0.09, d, 0.12),
  select: (a, t, d) => { a.osc("triangle", 660, null, t, 0.08, d, 0.1); a.osc("triangle", 990, null, t + 0.05, 0.1, d, 0.08); },
  deselect: (a, t, d) => a.osc("triangle", 660, 440, t, 0.08, d, 0.08),
  place: (a, t, d) => { thud(a, t, d, 220, 0.25); a.noiseBurst(t, 0.04, d, { type: "bandpass", f0: 2600, f1: 1800, q: 2, gain: 0.12 }); },
  page: (a, t, d) => a.noiseBurst(t, 0.16, d, { type: "bandpass", f0: 1800, f1: 3800, q: 0.7, gain: 0.1, attack: 0.02 }),
  error: (a, t, d) => { a.osc("square", 180, 130, t, 0.18, d, 0.1); a.osc("square", 186, 134, t, 0.18, d, 0.08); },
  coins: (a, t, d) => { for (let i = 0; i < 7; i++) a.osc("sine", 2000 + Math.random() * 900, 2600, t + i * 0.045, 0.12, d, 0.08); },
  unlock: (a, t, d) => { [523, 659, 784, 1047].forEach((f, i) => a.lute(f, t + i * 0.07, 0.6, d, 0.12)); a.osc("sine", 2093, null, t + 0.3, 0.8, d, 0.06); },
  levelup: (a, t, d) => { [587, 740, 880, 1175].forEach((f, i) => a.horn(f, t + i * 0.12, i === 3 ? 0.8 : 0.25, d, 0.12)); },
  bell: (a, t, d) => { for (const [f, g] of [[523, 0.16], [1046, 0.08], [1568, 0.05], [2637, 0.03]]) a.osc("sine", f, f * 0.998, t, 1.6, d, g, 0.002); },
  turnEnemy: (a, t, d) => { for (const [f, g] of [[392, 0.14], [784, 0.06], [1176, 0.03]]) a.osc("sine", f, f * 0.998, t, 1.2, d, g, 0.002); },
  fanfare: (a, t, d) => { [587, 740, 880].forEach((f, i) => a.horn(f, t + i * 0.12, 0.3, d, 0.12)); a.horn(1175, t + 0.4, 0.8, d, 0.13); },
  warhorn: (a, t, d) => { a.horn(147, t, 1.3, d, 0.25); a.horn(220, t + 0.05, 1.2, d, 0.12); },
  // movement
  step: (a, t, d, p) => { thud(a, t, d, 180 * p, 0.12); },
  hoof: (a, t, d) => { thud(a, t, d, 240, 0.12); thud(a, t + 0.07, d, 260, 0.1); },
  wings: (a, t, d) => { whoosh(a, t, d, 300, 900, 0.3, 0.3); whoosh(a, t + 0.3, d, 300, 900, 0.3, 0.2); },
  rumble: (a, t, d) => { a.noiseBurst(t, 0.6, d, { f0: 300, f1: 120, gain: 0.25, attack: 0.05 }); a.osc("sawtooth", 50, 45, t, 0.6, d, 0.05); },
  // weapons
  swing: (a, t, d, p) => whoosh(a, t, d, 500 * p, 2200 * p, 0.2, 0.28),
  sword: (a, t, d, p) => { metal(a, t, d, p, 1); thud(a, t, d, 200, 0.2); },
  blunt: (a, t, d) => { thud(a, t, d, 100, 0.55); a.noiseBurst(t, 0.15, d, { f0: 900, f1: 120, gain: 0.35 }); },
  shield: (a, t, d) => { thud(a, t, d, 160, 0.4); metal(a, t, d, 0.6, 0.6); },
  bow: (a, t, d) => { a.osc("triangle", 220, 140, t, 0.18, d, 0.18); whoosh(a, t + 0.02, d, 1200, 4000, 0.25, 0.18); },
  crossbow: (a, t, d) => { a.osc("square", 160, 90, t, 0.08, d, 0.2); a.noiseBurst(t, 0.05, d, { type: "bandpass", f0: 2400, f1: 1600, q: 3, gain: 0.25 }); whoosh(a, t + 0.03, d, 1600, 4500, 0.18, 0.15); },
  throw: (a, t, d) => whoosh(a, t, d, 400, 1600, 0.35, 0.3),
  arrowHit: (a, t, d) => { a.noiseBurst(t, 0.05, d, { type: "bandpass", f0: 1500, f1: 800, q: 2, gain: 0.3 }); a.osc("triangle", 300, 180, t, 0.08, d, 0.12); },
  siege: (a, t, d) => { a.osc("sawtooth", 70, 60, t, 0.35, d, 0.1); a.noiseBurst(t, 0.3, d, { type: "bandpass", f0: 600, f1: 300, q: 3, gain: 0.15 }); whoosh(a, t + 0.3, d, 200, 900, 0.5, 0.35); },
  boom: (a, t, d) => { a.noiseBurst(t, 0.9, d, { f0: 1400, f1: 50, gain: 0.7, attack: 0.002 }); a.osc("sine", 90, 28, t, 0.7, d, 0.7); },
  // dice
  diceRoll: (a, t, d) => { for (let i = 0; i < 9; i++) { const tt = t + i * 0.075 + Math.random() * 0.03; a.noiseBurst(tt, 0.025, d, { type: "bandpass", f0: 2600 + Math.random() * 1200, f1: 1800, q: 4, gain: 0.25 - i * 0.02 }); a.osc("triangle", 900 + Math.random() * 300, 600, tt, 0.03, d, 0.05); } },
  diceLand: (a, t, d) => { thud(a, t, d, 300, 0.18); a.noiseBurst(t, 0.03, d, { type: "bandpass", f0: 2400, f1: 1800, q: 4, gain: 0.2 }); },
  weak: (a, t, d) => a.osc("triangle", 330, 260, t, 0.25, d, 0.1),
  medium: (a, t, d) => { a.osc("triangle", 440, null, t, 0.25, d, 0.12); a.osc("triangle", 554, null, t + 0.08, 0.25, d, 0.1); },
  hard: (a, t, d) => { [440, 554, 659].forEach((f, i) => a.osc("triangle", f, null, t + i * 0.06, 0.3, d, 0.12)); },
  critical: (a, t, d) => { a.horn(294, t, 0.5, d, 0.2); a.horn(440, t + 0.02, 0.5, d, 0.12); a.horn(587, t + 0.15, 0.7, d, 0.16); a.noiseBurst(t, 0.6, d, { f0: 3000, f1: 200, gain: 0.35 }); a.osc("sine", 80, 30, t, 0.6, d, 0.6); },
  miss: (a, t, d) => whoosh(a, t, d, 2000, 600, 0.25, 0.2),
  // magic
  magic: (a, t, d) => { for (let i = 0; i < 6; i++) a.osc("sine", 880 * Math.pow(1.122, i), null, t + i * 0.04, 0.35, d, 0.06); a.noiseBurst(t, 0.4, d, { type: "bandpass", f0: 800, f1: 4000, q: 2, gain: 0.12, attack: 0.05 }); },
  fire: (a, t, d) => { a.noiseBurst(t, 0.6, d, { type: "lowpass", f0: 2500, f1: 300, gain: 0.45, attack: 0.04 }); a.osc("sine", 120, 60, t, 0.4, d, 0.25); },
  ice: (a, t, d) => { for (let i = 0; i < 5; i++) a.osc("sine", 2600 + i * 400, 3600, t + i * 0.03, 0.18, d, 0.05); a.noiseBurst(t, 0.3, d, { type: "highpass", f0: 6000, f1: 3500, gain: 0.15 }); },
  lightning: (a, t, d) => { a.noiseBurst(t, 0.5, d, { f0: 6000, f1: 200, gain: 0.6, attack: 0.001 }); a.osc("square", 70, 40, t, 0.3, d, 0.2); },
  heal: (a, t, d) => { [784, 988, 1175, 1568].forEach((f, i) => a.osc("sine", f, null, t + i * 0.07, 0.5, d, 0.07)); },
  buff: (a, t, d) => { a.horn(392, t, 0.35, d, 0.08); a.horn(587, t + 0.1, 0.4, d, 0.08); },
  dark: (a, t, d) => { a.osc("sawtooth", 110, 70, t, 0.8, d, 0.08); a.osc("sawtooth", 116, 72, t, 0.8, d, 0.06); a.noiseBurst(t, 0.6, d, { type: "bandpass", f0: 300, f1: 900, q: 2, gain: 0.15 }); },
  build: (a, t, d) => { for (let i = 0; i < 4; i++) thud(a, t + i * 0.12, d, 260, 0.22); },
  roar: (a, t, d) => { a.osc("sawtooth", 140, 70, t, 0.7, d, 0.18); a.noiseBurst(t, 0.7, d, { type: "bandpass", f0: 500, f1: 250, q: 1, gain: 0.3, attack: 0.05 }); },
  // outcomes
  hurt: (a, t, d) => { thud(a, t, d, 140, 0.3); },
  defeat: (a, t, d) => { thud(a, t, d, 90, 0.5); a.noiseBurst(t + 0.05, 0.7, d, { f0: 700, f1: 80, gain: 0.3 }); a.osc("triangle", 220, 110, t + 0.1, 0.6, d, 0.06); },
  crumble: (a, t, d) => { for (let i = 0; i < 6; i++) a.noiseBurst(t + i * 0.06, 0.08, d, { f0: 1600, f1: 300, gain: 0.2 }); },
  victory: (a, t, d) => SFX.fanfare(a, t, d),
  lose: (a, t, d) => { [392, 349, 311, 262].forEach((f, i) => a.horn(f, t + i * 0.25, i === 3 ? 1.0 : 0.3, d, 0.1)); },
};

const LOOPS = {};

/** Which attack sound each unit makes. */
export function attackSound(unit) {
  if (!unit) return "sword";
  const id = unit.id;
  if (["archer", "mounted_archer", "shadow_ranger", "fire_archer", "falconer"].includes(id)) return "bow";
  if (["crossbowman", "ballista", "war_wagon"].includes(id)) return "crossbow";
  if (["javelin_thrower", "slinger"].includes(id)) return "throw";
  if (["catapult", "trebuchet"].includes(id)) return "siege";
  if (["fire_mage", "phoenix", "dragon_rider"].includes(id)) return "fire";
  if (id === "ice_mage") return "ice";
  if (id === "storm_mage") return "lightning";
  if (["necromancer", "spectral_knight"].includes(id)) return "dark";
  if (["druid", "battle_mage", "holy_guardian"].includes(id)) return "magic";
  if (["warhammer_brute", "mace_warrior", "battering_ram", "stone_golem", "ogre", "troll", "treant", "minotaur", "war_bear"].includes(id)) return "blunt";
  return "sword";
}

export function moveSound(unit) {
  if (!unit) return "step";
  if (unit.tags.includes("flying")) return "wings";
  if (unit.tags.includes("mounted")) return "hoof";
  if (unit.cls === "Siege") return "rumble";
  return "step";
}

export const audio = new AudioEngine();
