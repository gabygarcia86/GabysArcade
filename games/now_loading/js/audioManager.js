/*
 * All sound is synthesised with the Web Audio API. Nothing plays until the first tap or key
 * (browsers block audio before that). Three volume buses: master > music and master > sfx.
 *
 *   audio.sfx("coin", { pitch: 1.2 })          one-shot effect
 *   audio.playMusic(key, { style, bpm, seed })  generated song (or a custom file, see audioConfig.js)
 *   audio.setTempo(1.3) / audio.setIntensity(1) dynamic music during play
 */
import { AUDIO_CONFIG } from "./audioConfig.js";
import { rng } from "./draw.js";

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  pent: [0, 2, 4, 7, 9],
  minpent: [0, 3, 5, 7, 10],
  harm: [0, 2, 3, 5, 7, 8, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phryg: [0, 1, 3, 5, 7, 8, 10],
  whole: [0, 2, 4, 6, 8, 10],
};

// Each style: tempo, scale, voices, drum patterns (16 steps: k kick, s snare, h hat) and bass rhythm.
const STYLES = {
  chip: { bpm: 140, scale: "pent", lead: "square", bass: "triangle", prog: [0, 5, 3, 4], drums: ["k...s...k.k.s...", "h.h.h.h.h.h.h.h."], bassR: "x.x.x.x.x.x.xx.x", density: 0.55, root: 48 },
  synth: { bpm: 118, scale: "minor", lead: "sawtooth", bass: "sawtooth", prog: [0, 5, 2, 6], drums: ["k...k...k...k...", "..h...h...h...h.", "....s.......s..."], bassR: "xxxxxxxxxxxxxxxx", density: 0.35, root: 45, filter: 1400 },
  circus: { bpm: 168, scale: "major", lead: "square", bass: "triangle", prog: [0, 4, 0, 4], drums: ["k.......k.......", "....s.s.....s.s."], bassR: "x...x...x...x...", density: 0.7, root: 50, oompah: true },
  lofi: { bpm: 82, scale: "dorian", lead: "triangle", bass: "sine", prog: [0, 3, 5, 4], drums: ["k......k..k.....", "....s.......s...", "h.h.h.h.h.h.h.h."], bassR: "x.....x...x.....", density: 0.3, root: 45, swing: 0.18 },
  glitch: { bpm: 128, scale: "phryg", lead: "square", bass: "sawtooth", prog: [0, 1, 0, 6], drums: ["k..k..k...k.k...", "....s.......s.ss", "hhh.h.hhh.h.hhhh"], bassR: "x.xx.x.xx.x.x.xx", density: 0.45, root: 43, stutter: true, filter: 1800 },
  boss: { bpm: 158, scale: "harm", lead: "sawtooth", bass: "square", prog: [0, 5, 3, 4], drums: ["k.k.k.k.k.k.k.k.", "....s.......s...", "h.hhh.hhh.hhh.hh"], bassR: "xxxxxxxxxxxxxxxx", density: 0.6, root: 40, filter: 2200 },
  os: { bpm: 96, scale: "major", lead: "sine", bass: "triangle", prog: [0, 5, 1, 4], drums: ["k.......k.......", "....s.......s...", "h...h...h...h..."], bassR: "x...x.x.x...x...", density: 0.35, root: 48, sevenths: true },
  funk: { bpm: 112, scale: "dorian", lead: "square", bass: "sawtooth", prog: [0, 3, 0, 4], drums: ["k..k..k...k..k..", "....s..s....s...", "hhhhhhhhhhhhhhhh"], bassR: "x..x.xx.x..x.x.x", density: 0.5, root: 41, filter: 1100 },
  rhythm: { bpm: 120, scale: "minor", lead: "square", bass: "sawtooth", prog: [0, 5, 3, 4], drums: ["k...k...k...k...", "..h...h...h...h.", "....s.......s..."], bassR: "x.x.x.x.x.x.x.x.", density: 0.5, root: 45, filter: 1600 },
  tense: { bpm: 136, scale: "minor", lead: "sawtooth", bass: "sawtooth", prog: [0, 0, 5, 6], drums: ["k...k...k...k...", "h.h.h.h.h.h.h.h.", "....s.......s..."], bassR: "x.x.xxx.x.x.xxx.", density: 0.4, root: 42, filter: 1300 },
  menu: { bpm: 104, scale: "pent", lead: "triangle", bass: "triangle", prog: [0, 3, 4, 3], drums: ["k.......k.k.....", "....s.......s...", "h.h.h.h.h.h.h.h."], bassR: "x...x...x...x.x.", density: 0.4, root: 48 },
  space: { bpm: 90, scale: "whole", lead: "sine", bass: "triangle", prog: [0, 1, 2, 1], drums: ["k.......k.......", "........s.......", "..h...h...h...h."], bassR: "x.......x.......", density: 0.3, root: 43 },
};

class Sequencer {
  constructor(am, opts) {
    this.am = am;
    this.ac = am.ac;
    const st = STYLES[opts.style] || STYLES.chip;
    this.st = st;
    this.bpm = opts.bpm || st.bpm;
    this.tempo = 1;
    this.intensity = opts.intensity ?? 0.6;
    this.out = this.ac.createGain();
    this.out.gain.value = 0.0001;
    this.out.connect(am.musicGain);
    this.out.gain.exponentialRampToValueAtTime(0.9, this.ac.currentTime + 0.4);
    const r = rng(opts.seed || 1);
    const scale = SCALES[st.scale];
    const root = st.root + Math.floor(r() * 5) - 2;
    this.root = root;
    this.scale = scale;
    // chord tones for each bar
    this.chords = st.prog.map((deg) => {
      const tones = [0, 2, 4, 6].map((k) => {
        const i = deg + k;
        return root + scale[i % scale.length] + 12 * Math.floor(i / scale.length);
      });
      return st.sevenths ? tones : tones.slice(0, 3);
    });
    // a two-bar motif, repeated with variations
    this.lead = [];
    for (let i = 0; i < 32; i++) {
      if (r() < st.density && (i % 2 === 0 || r() < 0.4)) {
        const deg = Math.floor(r() * (scale.length + 3));
        this.lead.push(root + 12 + scale[deg % scale.length] + 12 * Math.floor(deg / scale.length));
      } else this.lead.push(null);
    }
    this.step = 0;
    this.nextTime = this.ac.currentTime + 0.08;
    this.timer = setInterval(() => this.schedule(), 25);
  }
  get stepDur() {
    return 60 / (this.bpm * this.tempo) / 4;
  }
  schedule() {
    const ac = this.ac;
    while (this.nextTime < ac.currentTime + 0.12) {
      this.play(this.step, this.nextTime);
      let d = this.stepDur;
      if (this.st.swing) d *= this.step % 2 ? 1 - this.st.swing : 1 + this.st.swing;
      this.nextTime += d;
      this.step++;
    }
  }
  play(step, t) {
    const st = this.st;
    const s16 = step % 16;
    const bar = Math.floor(step / 16) % this.chords.length;
    const chord = this.chords[bar];
    const I = this.intensity;
    const am = this.am;
    // drums
    const kick = st.drums[0][s16] === "k";
    const snare = st.drums.some((p) => p[s16] === "s");
    const hat = st.drums.some((p) => p[s16] === "h");
    if (kick) am.kick(t, this.out, 0.9);
    if (snare && I > 0.2) am.snare(t, this.out, 0.35);
    if (hat && I > 0.35) am.hat(t, this.out, 0.12);
    if (st.stutter && I > 0.5 && Math.random() < 0.06) am.blipAt(t, this.out, 1200 + Math.random() * 2000, 0.03, 0.06);
    // bass
    if (st.bassR[s16] === "x") {
      let n = chord[0] - 12;
      if (st.oompah) n = s16 % 8 === 0 ? chord[0] - 12 : chord[2] - 12;
      else if (s16 % 8 === 6) n = chord[2] - 12;
      am.note(t, this.out, mtof(n), this.stepDur * 1.6, st.bass, 0.22, st.filter ? st.filter * 0.6 : 0);
    }
    // chord pad on the bar
    if (s16 === 0 && I > 0.15) for (const n of chord) am.note(t, this.out, mtof(n), this.stepDur * 14, "triangle", 0.045, 0, 0.3);
    // arpeggio at higher intensity
    if (I > 0.65 && s16 % 2 === 1) am.note(t, this.out, mtof(chord[(step >> 1) % chord.length] + 12), this.stepDur * 0.9, st.lead === "sine" ? "triangle" : "square", 0.04, 0);
    // lead
    const n = this.lead[step % 32];
    if (n !== null && I > 0.3) {
      const vary = Math.floor(step / 32) % 4 === 3 ? 12 : 0;
      am.note(t, this.out, mtof(n + vary), this.stepDur * 1.8, st.lead, 0.085, st.filter || 0);
    }
  }
  stop(fade = 0.4) {
    clearInterval(this.timer);
    const g = this.out.gain;
    const now = this.ac.currentTime;
    try {
      g.cancelScheduledValues(now);
      g.setValueAtTime(Math.max(0.0001, g.value), now);
      g.exponentialRampToValueAtTime(0.0001, now + fade);
    } catch (e) {
      /* context closed */
    }
    setTimeout(() => this.out.disconnect(), fade * 1000 + 300);
  }
}

export class AudioManager {
  constructor() {
    this.ac = null;
    this.vol = { master: 0.8, music: 0.6, sfx: 0.8, muted: false };
    this.seq = null;
    this.fileMusic = null;
    this.musicKey = null;
    this.buffers = {};
    this.lastSfx = {};
    this.halted = false; // suspend() was called: music files wait for resume()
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
    const c = this.ac;
    if (!c || document.hidden) return;
    const track = this.fileMusic?.el;
    if (track?.paused && !this.halted) track.play().catch(() => {});
    if (c.state === "running") return;
    c.resume().catch(() => {});
    const silence = c.createBufferSource();
    silence.buffer = c.createBuffer(1, 1, c.sampleRate);
    silence.connect(c.destination);
    silence.start();
  }

  unlock() {
    if (this.ac) {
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
    this.ac = new AC();
    this.master = this.ac.createGain();
    this.comp = this.ac.createDynamicsCompressor();
    this.master.connect(this.comp);
    this.comp.connect(this.ac.destination);
    this.musicGain = this.ac.createGain();
    this.sfxGain = this.ac.createGain();
    this.musicGain.connect(this.master);
    this.sfxGain.connect(this.master);
    const len = this.ac.sampleRate;
    this.noiseBuf = this.ac.createBuffer(1, len, this.ac.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.applyVolumes();
    this.loadCustomSfx();
  }

  setVolumes(v) {
    Object.assign(this.vol, v);
    this.applyVolumes();
  }
  applyVolumes() {
    if (!this.ac) return;
    const m = this.vol.muted ? 0 : this.vol.master;
    this.master.gain.value = m;
    this.musicGain.gain.value = this.vol.music * 0.55;
    this.sfxGain.gain.value = this.vol.sfx;
    if (this.fileMusic) {
      const level = Math.min(1, m * this.vol.music * this.fileMusic.boost);
      this.fileMusic.el.volume = level;
      this.fileMusic.el.muted = level === 0; // iPhones ignore volume
    }
  }
  suspend() {
    this.halted = true;
    this.ac?.suspend().catch(() => {});
    this.fileMusic?.el.pause();
  }
  resume() {
    this.halted = false;
    this.wake();
  }
  now() {
    return this.ac ? this.ac.currentTime : 0;
  }

  // ---------------------------------------------------------------- music
  playMusic(key, opts = {}) {
    if (!this.ac) return;
    const id = `${key}|${opts.style}|${opts.seed}|${opts.bpm}`;
    if (this.musicKey === id && (this.seq || this.fileMusic)) return;
    this.stopMusic();
    this.musicKey = id;
    const file = this.customMusic(key, opts);
    if (file) {
      const el = new Audio(file.file);
      el.loop = true;
      this.fileMusic = { el, boost: file.volume || 1 };
      this.applyVolumes();
      el.play().catch((error) => {
        // refused outside a tap (iPhones): wake() starts it on the next one
        if (error.name === "NotAllowedError") return;
        // the file couldn't play: fall back to the generated song
        if (this.fileMusic?.el === el) {
          this.fileMusic = null;
          this.seq = new Sequencer(this, opts);
        }
      });
      el.addEventListener("error", () => {
        if (this.fileMusic?.el === el) {
          this.fileMusic = null;
          this.seq = new Sequencer(this, opts);
        }
      });
      return;
    }
    this.seq = new Sequencer(this, opts);
  }
  customMusic(key, opts) {
    const m = AUDIO_CONFIG.music;
    const norm = (v) => (v ? (typeof v === "string" ? { file: v } : v) : null);
    if (opts.noCustom) return null;
    if (opts.gameId && AUDIO_CONFIG.games?.[opts.gameId]) return norm(AUDIO_CONFIG.games[opts.gameId]);
    if (key === "boss") return norm(m.boss) || norm(m.gameplay);
    if (key === "endless") return norm(m.endless) || norm(m.gameplay);
    return norm(m[key]);
  }
  stopMusic(fade = 0.35) {
    this.seq?.stop(fade);
    this.seq = null;
    if (this.fileMusic) {
      this.fileMusic.el.pause();
      this.fileMusic.el.src = "";
      this.fileMusic = null;
    }
    this.musicKey = null;
  }
  setTempo(mul) {
    if (this.seq) this.seq.tempo = Math.max(0.5, Math.min(2.2, mul));
    if (this.fileMusic) this.fileMusic.el.playbackRate = Math.max(0.8, Math.min(1.25, mul));
  }
  setIntensity(v) {
    if (this.seq) this.seq.intensity = v;
  }

  // ---------------------------------------------------------------- synth voices
  note(t, out, freq, dur, type = "square", vol = 0.1, filter = 0, attack = 0.005) {
    const ac = this.ac;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (filter) {
      const f = ac.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = filter;
      o.connect(f);
      f.connect(g);
    } else o.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  kick(t, out, vol = 0.8) {
    const ac = this.ac;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + 0.22);
  }
  noiseHit(t, out, dur, vol, type = "highpass", freq = 6000, q = 0.7) {
    const ac = this.ac;
    const s = ac.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = ac.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(out);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.02);
    return f;
  }
  snare(t, out, vol = 0.4) {
    this.noiseHit(t, out, 0.14, vol, "bandpass", 1800, 0.6);
    this.note(t, out, 190, 0.08, "triangle", vol * 0.5);
  }
  hat(t, out, vol = 0.12) {
    this.noiseHit(t, out, 0.04, vol, "highpass", 7500);
  }
  blipAt(t, out, f, dur, vol) {
    this.note(t, out, f, dur, "square", vol);
  }
  sweep(t, out, f1, f2, dur, type = "square", vol = 0.2) {
    const ac = this.ac;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f1, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  /** A synthesized fart: a low buzzy tone with a wobbling pitch and volume, through a muffled
   *  filter, plus a breath of noise. Length and pitch are random, so every one is different. */
  fart(t, out, p = 1, v = 1) {
    const ac = this.ac;
    const dur = 0.45 + Math.random() * 0.6;
    const base = (62 + Math.random() * 42) * p;
    const end = t + dur;
    const o = ac.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(base * 1.3, t);
    o.frequency.exponentialRampToValueAtTime(base, t + dur * 0.25);
    o.frequency.exponentialRampToValueAtTime(base * (Math.random() < 0.3 ? 1.6 : 0.65), end); // sometimes it squeaks up at the end
    // flutter: a fast wobble on both pitch and volume
    const lfo = ac.createOscillator();
    lfo.frequency.setValueAtTime(16 + Math.random() * 14, t);
    lfo.frequency.linearRampToValueAtTime(7 + Math.random() * 5, end);
    const pitchWobble = ac.createGain();
    pitchWobble.gain.value = base * 0.3;
    lfo.connect(pitchWobble);
    pitchWobble.connect(o.frequency);
    const trem = ac.createGain();
    trem.gain.value = 0.6;
    const tremDepth = ac.createGain();
    tremDepth.gain.value = 0.4;
    lfo.connect(tremDepth);
    tremDepth.connect(trem.gain);
    const lp = ac.createBiquadFilter();
    lp.type = "lowpass";
    lp.Q.value = 5;
    lp.frequency.setValueAtTime(650, t);
    lp.frequency.exponentialRampToValueAtTime(260, end);
    const env = ac.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(0.5 * v, t + 0.025);
    env.gain.setValueAtTime(0.45 * v, end - dur * 0.35);
    env.gain.exponentialRampToValueAtTime(0.0001, end);
    o.connect(lp);
    lp.connect(trem);
    trem.connect(env);
    env.connect(out);
    o.start(t);
    lfo.start(t);
    o.stop(end + 0.05);
    lfo.stop(end + 0.05);
    this.noiseHit(t, out, dur * 0.85, 0.06 * v, "lowpass", 380, 1.2);
  }
  arp(t, out, notes, step, type = "square", vol = 0.15, dur) {
    notes.forEach((n, i) => this.note(t + i * step, out, mtof(n), dur || step * 1.6, type, vol));
  }

  // ---------------------------------------------------------------- sound effects
  async loadCustomSfx() {
    for (const [name, file] of Object.entries(AUDIO_CONFIG.sfx || {})) {
      if (!file) continue;
      try {
        const res = await fetch(typeof file === "string" ? file : file.file);
        if (!res.ok) continue;
        this.buffers[name] = await this.ac.decodeAudioData(await res.arrayBuffer());
      } catch (e) {
        // keep the generated sound
      }
    }
  }

  sfx(name, o = {}) {
    if (!this.ac || this.vol.muted) return;
    const ac = this.ac;
    const now = ac.currentTime;
    // the same sound triggered in the same instant only plays once
    if (this.lastSfx[name] && now - this.lastSfx[name] < 0.025) return;
    this.lastSfx[name] = now;
    const out = this.sfxGain;
    const p = o.pitch || 1;
    const v = o.vol ?? 1;
    const t = now + 0.005;
    if (this.buffers[name]) {
      const s = ac.createBufferSource();
      s.buffer = this.buffers[name];
      s.playbackRate.value = p;
      const g = ac.createGain();
      g.gain.value = v;
      s.connect(g);
      g.connect(out);
      s.start(t);
      return;
    }
    switch (name) {
      case "click":
        this.note(t, out, 900 * p, 0.05, "square", 0.08 * v);
        break;
      case "tap":
        this.note(t, out, 520 * p, 0.06, "sine", 0.25 * v);
        break;
      case "blip":
        this.sweep(t, out, 660 * p, 990 * p, 0.08, "square", 0.12 * v);
        break;
      case "coin":
        this.note(t, out, 988 * p, 0.07, "square", 0.12 * v);
        this.note(t + 0.07, out, 1319 * p, 0.18, "square", 0.12 * v);
        break;
      case "good":
        this.arp(t, out, [72, 76, 79].map((n) => n + 12 * Math.log2(p)), 0.05, "triangle", 0.2 * v);
        break;
      case "error":
        this.sweep(t, out, 220 * p, 110 * p, 0.28, "sawtooth", 0.16 * v);
        break;
      case "buzz":
        this.note(t, out, 110 * p, 0.22, "square", 0.14 * v, 900);
        this.note(t, out, 116 * p, 0.22, "square", 0.14 * v, 900);
        break;
      case "jump":
        this.sweep(t, out, 280 * p, 720 * p, 0.16, "square", 0.12 * v);
        break;
      case "land":
        this.noiseHit(t, out, 0.08, 0.3 * v, "lowpass", 600);
        break;
      case "hit":
        this.noiseHit(t, out, 0.18, 0.5 * v, "lowpass", 1400);
        this.sweep(t, out, 180 * p, 60, 0.2, "sawtooth", 0.18 * v);
        break;
      case "explode": {
        const f = this.noiseHit(t, out, 0.6, 0.7 * v, "lowpass", 2400);
        f.frequency.exponentialRampToValueAtTime(80, t + 0.55);
        this.sweep(t, out, 120, 30, 0.5, "sine", 0.4 * v);
        break;
      }
      case "shoot":
        this.sweep(t, out, 1100 * p, 280 * p, 0.09, "square", 0.07 * v);
        break;
      case "laser":
        this.sweep(t, out, 1500 * p, 180 * p, 0.18, "sawtooth", 0.09 * v);
        break;
      case "glitch":
        for (let i = 0; i < 6; i++) this.note(t + i * 0.025, out, (200 + Math.random() * 1800) * p, 0.03, "square", 0.08 * v);
        this.noiseHit(t, out, 0.12, 0.15 * v, "bandpass", 3000, 8);
        break;
      case "whoosh": {
        const f = this.noiseHit(t, out, 0.32, 0.3 * v, "bandpass", 400, 2);
        f.frequency.exponentialRampToValueAtTime(3000 * p, t + 0.3);
        break;
      }
      case "tick":
        this.note(t, out, 1600 * p, 0.025, "sine", 0.18 * v);
        break;
      case "beep":
        this.note(t, out, 880 * p, 0.12, "sine", 0.22 * v);
        break;
      case "warn":
        this.note(t, out, 660 * p, 0.12, "square", 0.1 * v);
        this.note(t + 0.15, out, 440 * p, 0.14, "square", 0.1 * v);
        break;
      case "powerup":
        this.arp(t, out, [60, 64, 67, 72, 76, 79, 84].map((n) => n + 12 * Math.log2(p)), 0.035, "square", 0.08 * v);
        break;
      case "win":
        this.arp(t, out, [72, 76, 79, 84], 0.09, "square", 0.12 * v, 0.2);
        this.arp(t + 0.36, out, [79, 84, 88], 0.0, "triangle", 0.1 * v, 0.6);
        break;
      case "bigwin":
        this.arp(t, out, [60, 64, 67, 72, 67, 72, 76, 79, 84], 0.08, "square", 0.1 * v, 0.18);
        this.arp(t + 0.75, out, [72, 76, 79, 84], 0, "triangle", 0.12 * v, 1.2);
        break;
      case "lose":
        [67, 66, 65, 64].forEach((n, i) => this.sweep(t + i * 0.22, out, mtof(n), mtof(n - 1), i === 3 ? 0.6 : 0.2, "square", 0.1 * v));
        break;
      case "countdown":
        this.note(t, out, 660, 0.14, "square", 0.12 * v);
        break;
      case "go":
        this.note(t, out, 990, 0.3, "square", 0.14 * v);
        this.note(t, out, 1320, 0.3, "triangle", 0.1 * v);
        break;
      case "pop":
        this.sweep(t, out, 400 * p, 1000 * p, 0.06, "sine", 0.3 * v);
        break;
      case "spin":
        this.note(t, out, 220 * p, 0.05, "triangle", 0.15 * v);
        break;
      case "fart": // the main menu logo easter egg
        this.fart(t, out, p, v);
        break;
      case "boing":
        this.sweep(t, out, 180 * p, 520 * p, 0.12, "sine", 0.3 * v);
        this.sweep(t + 0.12, out, 520 * p, 260 * p, 0.2, "sine", 0.2 * v);
        break;
      case "ding":
        this.note(t, out, 1320 * p, 0.8, "sine", 0.2 * v);
        this.note(t, out, 2640 * p, 0.4, "sine", 0.06 * v);
        break;
      case "type":
        this.noiseHit(t, out, 0.025, 0.25 * v, "bandpass", 2500 * p, 3);
        break;
      case "splat":
        this.noiseHit(t, out, 0.25, 0.5 * v, "lowpass", 700);
        break;
      case "startup":
        this.arp(t, out, [60, 67, 72, 76], 0.12, "triangle", 0.12 * v, 1.4);
        break;
      case "zap":
        for (let i = 0; i < 4; i++) this.sweep(t + i * 0.03, out, 2000 * p, 400 * p, 0.04, "sawtooth", 0.06 * v);
        break;
      case "drum":
        this.kick(t, out, 0.6 * v);
        break;
      case "snare":
        this.snare(t, out, 0.4 * v);
        break;
      case "hum":
        this.note(t, out, 90 * p, 0.12, "sawtooth", 0.06 * v, 400 * p);
        break;
      default:
        this.note(t, out, 600 * p, 0.06, "square", 0.08 * v);
    }
  }
}
