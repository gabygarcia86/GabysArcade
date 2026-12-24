// Procedural Japanese-inspired score. Each track picks a pentatonic mode, tempo and ensemble
// (koto, shamisen, shakuhachi, taiko, string drone) and generates seeded phrases, so every level
// keeps its own identity. A combat layer (taiko + shamisen ostinato) fades in during fights.
// Any track can be replaced with a recorded file through assets/audio/music-config.js.
import { rng } from './utils.js';

const SCALES = {
  in: [0, 1, 5, 7, 8],
  hirajoshi: [0, 2, 3, 7, 8],
  yo: [0, 2, 5, 7, 9],
  iwato: [0, 1, 5, 6, 10],
  kumoi: [0, 2, 3, 7, 9],
  ryukyu: [0, 4, 5, 7, 11],
};

export const TRACKS = {
  menu: { tempo: 64, root: 50, scale: 'in', seed: 11, koto: 0.5, flute: 0.6, drone: 0.6, taiko: 0, shamisen: 0, bell: 0.3 },
  level1: { tempo: 84, root: 48, scale: 'in', seed: 21, koto: 0.45, flute: 0.35, drone: 0.7, taiko: 0.5, shamisen: 0.2, bell: 0.1, dark: true },
  level2: { tempo: 72, root: 52, scale: 'yo', seed: 31, koto: 0.6, flute: 0.55, drone: 0.4, taiko: 0.15, shamisen: 0.1, bell: 0.2 },
  level3: { tempo: 66, root: 50, scale: 'kumoi', seed: 41, koto: 0.5, flute: 0.4, drone: 0.6, taiko: 0.2, shamisen: 0.1, bell: 0.5 },
  level4: { tempo: 70, root: 49, scale: 'hirajoshi', seed: 51, koto: 0.35, flute: 0.6, drone: 0.8, taiko: 0.25, shamisen: 0, bell: 0.15 },
  level5: { tempo: 90, root: 50, scale: 'yo', seed: 61, koto: 0.5, flute: 0.3, drone: 0.5, taiko: 0.45, shamisen: 0.4, bell: 0.1 },
  level6: { tempo: 68, root: 47, scale: 'in', seed: 71, koto: 0.4, flute: 0.45, drone: 0.7, taiko: 0.15, shamisen: 0.15, bell: 0.2, dark: true },
  level7: { tempo: 76, root: 53, scale: 'yo', seed: 81, koto: 0.7, flute: 0.5, drone: 0.4, taiko: 0.1, shamisen: 0.05, bell: 0.4 },
  level8: { tempo: 88, root: 48, scale: 'hirajoshi', seed: 91, koto: 0.4, flute: 0.3, drone: 0.7, taiko: 0.6, shamisen: 0.4, bell: 0.1, dark: true },
  level9: { tempo: 74, root: 49, scale: 'kumoi', seed: 101, koto: 0.4, flute: 0.6, drone: 0.7, taiko: 0.35, shamisen: 0.2, bell: 0.2 },
  level10: { tempo: 92, root: 47, scale: 'iwato', seed: 111, koto: 0.4, flute: 0.3, drone: 0.8, taiko: 0.6, shamisen: 0.45, bell: 0.15, dark: true },
  boss: { tempo: 124, root: 47, scale: 'iwato', seed: 121, koto: 0.35, flute: 0.2, drone: 0.8, taiko: 1, shamisen: 0.7, bell: 0, dark: true, combatOnly: true },
  finalPhase: { tempo: 136, root: 46, scale: 'iwato', seed: 131, koto: 0.4, flute: 0.25, drone: 0.9, taiko: 1, shamisen: 0.85, bell: 0, dark: true, combatOnly: true },
  victory: { tempo: 70, root: 52, scale: 'yo', seed: 141, koto: 0.7, flute: 0.7, drone: 0.5, taiko: 0.2, shamisen: 0, bell: 0.5 },
  ending: { tempo: 58, root: 50, scale: 'kumoi', seed: 151, koto: 0.6, flute: 0.8, drone: 0.6, taiko: 0, shamisen: 0, bell: 0.4 },
};

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

export class Music {
  constructor(audio) {
    this.audio = audio;
    this.ctx = audio.ctx;
    this.out = audio.musicGain;
    this.layerMain = this.ctx.createGain();
    this.layerCombat = this.ctx.createGain();
    this.layerCombat.gain.value = 0;
    this.layerMain.connect(this.out);
    this.layerCombat.connect(this.out);
    this.track = null;
    this.step = 0;
    this.nextTime = 0;
    this.timer = null;
    this.custom = null;
  }

  play(name) {
    if (this.name === name) return;
    this.name = name;
    this.stopCustom();
    const file = (window.TLS_MUSIC || {})[name];
    if (file) {
      this._playFile(file, name);
      return;
    }
    this._startProcedural(name);
  }

  _startProcedural(name) {
    const t = TRACKS[name] || TRACKS.menu;
    this.track = t;
    this.r = rng(t.seed);
    this.scale = SCALES[t.scale];
    this.phrases = [this._phrase(), this._phrase(), this._phrase()];
    this.form = [0, 0, 1, 0, 2, 1];
    this.bar = 0;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.1;
    this.layerCombat.gain.setTargetAtTime(t.combatOnly ? 1 : this.combatOn ? 1 : 0, this.ctx.currentTime, 0.4);
    if (!this.timer) this.timer = setInterval(() => this._schedule(), 30);
  }

  stop() {
    this.name = null;
    this.track = null;
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    this.stopCustom();
  }

  stopCustom() {
    if (this.custom) {
      try { this.custom.el.pause(); this.custom.src.disconnect(); } catch (e) { /* ignore */ }
      this.custom = null;
    }
  }

  _playFile(path, name) {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    const el = new window.Audio();
    el.src = path;
    el.loop = true;
    el.crossOrigin = 'anonymous';
    const src = this.ctx.createMediaElementSource(el);
    src.connect(this.out);
    this.custom = { el, src };
    el.play().catch((e) => {
      if (e.name === 'NotAllowedError') return; // refused outside a tap (iPhones): the next tap starts it
      console.warn(`[music] Couldn't play ${path}; using the built-in "${name}" track instead.`, e);
      this.stopCustom();
      this._startProcedural(name);
    });
    el.onerror = () => {
      console.warn(`[music] ${path} is missing or can't be played; using the built-in "${name}" track.`);
      this.stopCustom();
      if (this.name === name) this._startProcedural(name);
    };
  }

  setCombat(on) {
    this.combatOn = on;
    if (!this.track) return;
    const v = on || this.track.combatOnly ? 1 : 0;
    this.layerCombat.gain.setTargetAtTime(v, this.ctx.currentTime, on ? 0.6 : 2.5);
  }

  // A phrase is 16 sixteenth-note steps of melody degrees (or null) per bar, 4 bars long.
  _phrase() {
    const r = this.r, out = [];
    let deg = 5 + Math.floor(r() * 4);
    for (let i = 0; i < 64; i++) {
      const strong = i % 4 === 0;
      if ((strong && r() < 0.7) || (!strong && r() < 0.18)) {
        deg += Math.round((r() - 0.5) * 4);
        deg = Math.max(0, Math.min(12, deg));
        out.push({ deg, len: strong && r() < 0.4 ? 4 : 2 });
      } else out.push(null);
    }
    return out;
  }

  _note(deg, octave = 0) {
    const s = this.scale;
    const o = Math.floor(deg / s.length);
    return this.track.root + 12 * (o + octave) + s[((deg % s.length) + s.length) % s.length];
  }

  _schedule() {
    if (!this.track || this.ctx.state !== 'running') return;
    const spb = 60 / this.track.tempo / 4;
    while (this.nextTime < this.ctx.currentTime + 0.2) {
      this._playStep(this.step, this.nextTime, spb);
      this.nextTime += spb;
      this.step++;
      if (this.step % 64 === 0) this.bar++;
    }
  }

  _playStep(step, t, spb) {
    const T = this.track, r = this.r;
    const s = step % 64;
    const phrase = this.phrases[this.form[this.bar % this.form.length]];
    const ev = phrase[s];
    // Drone: root and fifth swell every bar.
    if (s % 16 === 0 && T.drone) this.drone(this._note(0, -1), t, spb * 16, T.drone * (T.dark ? 0.9 : 0.7));
    // Koto melody.
    if (ev && r() < T.koto + 0.25) this.koto(mtof(this._note(ev.deg)), t, T.koto);
    // Shakuhachi long tones on some phrase starts.
    if (s % 16 === 0 && r() < T.flute * 0.5) {
      const deg = 5 + Math.floor(r() * 5);
      this.flute(mtof(this._note(deg, 1)), t, spb * (8 + Math.floor(r() * 8)), T.flute);
    }
    // Bell accents.
    if (s === 0 && r() < T.bell) this.bell(mtof(this._note(0, 1)), t, 0.25 * T.bell);
    // Exploration taiko: a heartbeat.
    if (T.taiko && (s === 0 || s === 32) && !T.combatOnly) this.taiko(t, 0.5 * T.taiko, this.layerMain, 1);
    // Combat layer.
    if (s % 8 === 0) this.taiko(t, 0.9 * Math.max(0.5, T.taiko), this.layerCombat, s % 16 === 0 ? 1 : 0.7);
    if (s % 4 === 2) this.shime(t, 0.35, this.layerCombat);
    if (s % 16 === 14 || s % 16 === 15) this.shime(t, 0.25, this.layerCombat);
    if (T.shamisen && s % 2 === 0) {
      const pattern = [0, 0, 3, 0, 4, 0, 3, 2];
      const deg = pattern[(s / 2) % 8];
      if (r() < 0.75) this.shamisen(mtof(this._note(deg, -1)), t, T.shamisen * 0.6, this.layerCombat);
    }
  }

  // ---------------------------------------------------------------- instruments
  _env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  koto(f, t, vol) {
    const c = this.ctx;
    const o1 = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
    o1.type = 'triangle'; o2.type = 'sine';
    o1.frequency.setValueAtTime(f * 1.01, t); o1.frequency.exponentialRampToValueAtTime(f, t + 0.05);
    o2.frequency.value = f * 2.005;
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 8, t); lp.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.8);
    const g2 = c.createGain(); g2.gain.value = 0.35;
    o1.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(this.layerMain);
    this._env(g, t, 0.004, 0.16 * vol + 0.05, 1.4);
    o1.start(t); o2.start(t); o1.stop(t + 1.6); o2.stop(t + 1.6);
    if (this.audio.reverbSend) g.connect(this.audio.reverbSend);
  }
  shamisen(f, t, vol, dest) {
    const c = this.ctx;
    const o = c.createOscillator(), g = c.createGain(), bp = c.createBiquadFilter();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f * 1.02, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.03);
    bp.type = 'bandpass'; bp.frequency.value = f * 3; bp.Q.value = 2.5;
    o.connect(bp); bp.connect(g); g.connect(dest);
    this._env(g, t, 0.003, 0.22 * vol, 0.25);
    o.start(t); o.stop(t + 0.35);
  }
  flute(f, t, dur, vol) {
    const c = this.ctx;
    const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), vib = c.createOscillator(), vg = c.createGain();
    o.type = 'sine'; o2.type = 'triangle';
    o.frequency.setValueAtTime(f * 0.94, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.25);
    o2.frequency.setValueAtTime(f * 0.94, t); o2.frequency.exponentialRampToValueAtTime(f, t + 0.25);
    vib.frequency.value = 5; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * 0.012, t + dur * 0.6);
    vib.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency);
    const g2 = c.createGain(); g2.gain.value = 0.25;
    o.connect(g); o2.connect(g2); g2.connect(g);
    // Breath noise.
    const n = c.createBufferSource(); n.buffer = this.audio.noise;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * 2; bp.Q.value = 3;
    const ng = c.createGain(); ng.gain.value = 0.35;
    n.connect(bp); bp.connect(ng); ng.connect(g);
    g.connect(this.layerMain);
    if (this.audio.reverbSend) g.connect(this.audio.reverbSend);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.07 * vol + 0.02, t + 0.35);
    g.gain.setValueAtTime(0.07 * vol + 0.02, t + dur * 0.75);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.start(t); o2.start(t); vib.start(t); n.start(t, Math.random());
    o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05); vib.stop(t + dur + 0.05); n.stop(t + dur + 0.05);
  }
  drone(midi, t, dur, vol) {
    const c = this.ctx;
    const g = c.createGain(), lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 600;
    lp.connect(g); g.connect(this.layerMain);
    for (const [m, d] of [[midi, -6], [midi, 6], [midi + 7, 0]]) {
      const o = c.createOscillator();
      o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = d;
      o.connect(lp); o.start(t); o.stop(t + dur + 0.6);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.03 * vol, t + dur * 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.5);
  }
  bell(f, t, vol) {
    const c = this.ctx;
    const g = c.createGain();
    g.connect(this.layerMain);
    if (this.audio.reverbSend) g.connect(this.audio.reverbSend);
    for (const [ratio, amp] of [[1, 1], [2.0, 0.5], [2.76, 0.35], [5.4, 0.15]]) {
      const o = c.createOscillator(), og = c.createGain();
      o.frequency.value = f * ratio;
      o.connect(og); og.connect(g);
      this._env(og, t, 0.005, amp * vol * 0.3, 3.5 / ratio + 0.5);
      o.start(t); o.stop(t + 4);
    }
    g.gain.value = 1;
  }
  taiko(t, vol, dest, accent = 1) {
    const c = this.ctx;
    const o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.3);
    o.connect(g); g.connect(dest);
    this._env(g, t, 0.004, 0.5 * vol * accent, 0.5);
    o.start(t); o.stop(t + 0.6);
    const n = c.createBufferSource(); n.buffer = this.audio.noise;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    const ng = c.createGain();
    n.connect(lp); lp.connect(ng); ng.connect(dest);
    this._env(ng, t, 0.002, 0.25 * vol * accent, 0.12);
    n.start(t, Math.random()); n.stop(t + 0.2);
  }
  shime(t, vol, dest) {
    const c = this.ctx;
    const o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(260, t + 0.05);
    o.connect(g); g.connect(dest);
    this._env(g, t, 0.002, 0.18 * vol, 0.09);
    o.start(t); o.stop(t + 0.12);
  }
}
