// The music. The game plays it itself, note by note and never twice the same, unless a file is listed in
// audio/audio-config.js. Soft chords, a slow bass and a few bells that walk up and down a scale without wrong notes.
import { LEVELS, TRACKS } from '../../audio/audio-config.js';

const midi = (n) => 440 * 2 ** ((n - 69) / 12);
const R = (a, b) => a + Math.random() * (b - a);
// chords: bass note, then the notes over it. scale: for the bells. busy: how many bells, beat: soft drums
const SONGS = {
  menu: { bpm: 66, chords: [[41, 0, 7, 12, 16, 23], [48, 0, 7, 12, 14, 19], [45, 0, 7, 12, 15, 22], [43, 0, 7, 12, 14, 21]], scale: [72, 74, 76, 79, 81, 84, 86, 88], busy: 0.34, pad: 1, beat: 0 },
  zen: { bpm: 54, chords: [[38, 0, 7, 12, 14, 21], [43, 0, 7, 11, 14, 21], [40, 0, 7, 12, 15, 19], [45, 0, 7, 12, 14, 16], [41, 0, 7, 12, 16, 18], [43, 0, 7, 12, 14, 21]], scale: [69, 71, 74, 76, 78, 81, 83, 86], busy: 0.24, pad: 1.1, beat: 0 },
  timed: { bpm: 96, chords: [[45, 0, 7, 12, 15, 19], [41, 0, 7, 12, 16, 19], [48, 0, 7, 12, 16, 19], [43, 0, 7, 12, 14, 19]], scale: [72, 74, 76, 79, 81, 84, 86, 88], busy: 0.52, pad: 0.75, beat: 1 },
};

export class Music {
  constructor(engine) { this.e = engine; this.c = engine.ctx; this.name = null; this.song = null; this.out = null; this.walk = 3; this.timer = setInterval(() => this._tick(), 80); }
  play(name) {
    if (name === this.name) return;
    this.name = name;
    const t = this.c.currentTime, old = this.out, source = this.source;
    if (old) { old.gain.setTargetAtTime(0, t, 0.6); setTimeout(() => { try { source?.stop(); } catch (e) { /* it had ended */ } old.disconnect(); }, 3500); }
    this.song = this.out = this.source = null;
    if (!name) return;
    const out = (this.out = this.c.createGain());
    out.gain.value = 0;
    out.connect(this.e.musicBus);
    out.gain.setTargetAtTime(LEVELS[name] ?? 1, t, 0.8);
    const list = [].concat(TRACKS[name] || []).filter(Boolean), begin = () => { this.song = SONGS[name]; this.step = 0; this.at = this.c.currentTime + 0.15; };
    if (list.length) this._files(out, list, 0, begin); else begin();
  }
  // One file goes around forever. Of several, the next one follows when one ends.
  async _files(out, list, i, orElse) {
    const buffer = await this.e.file(`music/${list[i % list.length]}`);
    if (this.out !== out) return;
    if (!buffer) { if (i + 1 < list.length) this._files(out, list, i + 1, orElse); else if (!this.source) orElse(); return; }
    const s = (this.source = this.c.createBufferSource());
    s.buffer = buffer;
    s.loop = list.length === 1;
    s.connect(out);
    s.onended = () => { if (this.out === out) this._files(out, list, i + 1, orElse); };
    s.start();
  }
  _tick() {
    const s = this.song;
    if (!s || this.c.state !== 'running') return;
    const len = 30 / s.bpm; // eighths
    if (this.at < this.c.currentTime - 0.4) this.at = this.c.currentTime + 0.05;
    while (this.at < this.c.currentTime + 0.3) { this._step(s, this.step, this.at, len); this.step++; this.at += len; }
  }
  _note(t, type, f, a, d, peak, cut, detune = 0) {
    const c = this.c, o = c.createOscillator(), b = c.createBiquadFilter(), g = c.createGain();
    o.type = type;
    o.frequency.value = f;
    o.detune.value = detune;
    b.type = 'lowpass';
    b.frequency.value = cut;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setTargetAtTime(0.0001, t + a, d / 3);
    o.connect(b).connect(g).connect(this.out);
    g.connect(this.e.hall);
    o.start(t);
    o.stop(t + a + d * 1.6);
  }
  _bell(t, f, v) { this._note(t, 'sine', f, 0.006, 1.5, v, 6000); this._note(t, 'sine', f * 2, 0.004, 0.6, v * 0.28, 8000); this._note(t, 'triangle', f * 3, 0.003, 0.22, v * 0.09, 9000); }
  _step(s, n, t, len) {
    const bars = s.beat ? 16 : 16, k = n % bars, bar = Math.floor(n / bars), ch = s.chords[bar % s.chords.length], long = len * bars;
    if (k === 0) {
      for (let i = 1; i < ch.length; i++) for (const d of [-6, 6]) this._note(t + R(0, 0.12), i % 2 ? 'triangle' : 'sawtooth', midi(ch[0] + 12 + ch[i]), long * 0.32, long * 0.9, (i % 2 ? 0.030 : 0.010) * s.pad, 620 + 220 * Math.sin(bar * 0.7), d);
      this._note(t, 'sine', midi(ch[0]), 0.05, long * 0.7, 0.13, 300);
      if (bar % 4 === 3) this._bell(t + len * 12, midi(ch[0] + 48), 0.022);
    }
    if (s.beat) {
      const e = this.e, out = this.out;
      if (k % 8 === 0) e.tone(t, 'sine', 108, 44, 0.16, 0.17, 0.003, out);
      if (k % 8 === 4) e.hiss(t, 0.09, 'bandpass', 1900, 0.9, 0.05, 0.002, null, out);
      if (k % 2 === 1) e.hiss(t, 0.035, 'highpass', 7600, 0.7, 0.020, 0.004, null, out);
      if (bar % 2 && k % 3 === 0) this._note(t, 'triangle', midi(ch[0] + 24 + ch[1 + ((k / 3) % 4)]), 0.005, 0.35, 0.034, 1700);
      if (k === 6 || k === 11) this._note(t, 'sine', midi(ch[0] + (k === 11 ? 7 : 0)), 0.01, 0.4, 0.10, 400);
    }
    if (Math.random() < s.busy * (k % 2 ? 0.55 : 1) && !(bar % 8 === 7)) {
      this.walk += Math.floor(R(-2, 3));
      if (this.walk < 0 || this.walk >= s.scale.length) this.walk = Math.floor(s.scale.length / 2);
      this._bell(t + R(0, 0.02), midi(s.scale[this.walk]), R(0.018, 0.042));
    }
  }
}
