// The music. It's played by the game itself, note by note, from the patterns below. When a file is
// listed in assets/audio/music-config.js, that file plays instead. See assets/audio/README.md.
import { TRACKS } from '../../assets/audio/music-config.js';

const midi = (n) => 440 * 2 ** ((n - 69) / 12);
// chords: the notes over the bass, one line for each bar. 16 steps to a bar.
const SONGS = {
  menu: { bpm: 92, level: 0.85, bars: 8, chords: [[45, 0, 3, 7, 10], [41, 0, 4, 7, 11], [48, 0, 4, 7, 14], [43, 0, 4, 7, 9]], pad: 0.5, arp: { every: 2, gain: 0.10, oct: 1 }, kick: 'x.......x.x.....', snare: '....x.......x...', hat: '..x...x...x...x.', drums: 0.45, bass: 'x.....x.x.......', lead: [[0, 76, 6], [8, 79, 4], [12, 81, 4], [16, 84, 8], [28, 83, 4], [32, 79, 10], [44, 76, 4], [48, 74, 6], [56, 71, 8]] },
  ride: { bpm: 150, level: 1, bars: 16, chords: [[45, 0, 7, 12, 15], [41, 0, 7, 12, 16], [48, 0, 7, 12, 16], [43, 0, 7, 12, 14]], pad: 0.32, arp: { every: 1, gain: 0.085, oct: 1 }, kick: 'x.....x...x.....', snare: '....x.......x..x', hat: 'x.xxx.xxx.xxx.xx', drums: 0.9, bass: 'x.xx..x.x.xx..xx', drive: 0.7, lead: [[0, 81, 3], [3, 84, 3], [6, 86, 4], [12, 84, 4], [16, 81, 8], [28, 79, 4], [32, 81, 3], [35, 84, 3], [38, 88, 6], [48, 86, 6], [56, 83, 8]] },
  bigfoot: { bpm: 164, level: 1.05, bars: 8, chords: [[40, 0, 6, 12, 15], [40, 0, 7, 12, 16], [41, 0, 6, 12, 15], [39, 0, 7, 11, 15]], pad: 0.4, arp: { every: 1, gain: 0.075, oct: 0 }, kick: 'x..x..x.x..x..x.', snare: '....x..x....x.x.', hat: 'xxxxxxxxxxxxxxxx', drums: 1.1, bass: 'xxx.xxx.xxx.x.xx', drive: 1, toms: 'x.....x.....x.xx', lead: [[0, 76, 2], [2, 77, 2], [4, 76, 6], [16, 82, 2], [18, 81, 2], [20, 76, 8], [32, 76, 2], [34, 77, 2], [36, 79, 6], [48, 75, 10]] },
};

export class Music {
  constructor(engine) { this.e = engine; this.c = engine.ctx; this.song = null; this.name = null; this.out = null; this.files = new Map(); this.timer = setInterval(() => this._tick(), 60); }
  play(name) {
    if (name === this.name) return; this.name = name; const t = this.c.currentTime; if (this.out) { const old = this.out; old.gain.setTargetAtTime(0, t, 0.25); setTimeout(() => old.disconnect(), 1600); } if (this.source) { const s = this.source; setTimeout(() => { try { s.stop(); } catch (e) { /* it had ended */ } }, 1500); this.source = null; } this.song = null; this.out = null; if (!name) return;
    const out = (this.out = this.c.createGain()); out.gain.value = 0; out.connect(this.e.musicBus); out.gain.setTargetAtTime(1, t, 0.2); const begin = () => { this.song = SONGS[name]; this.step = 0; this.at = this.c.currentTime + 0.12; };
    if (!TRACKS[name]) return begin();
    this._file(TRACKS[name]).then((buffer) => { if (this.out !== out) return; const s = (this.source = this.c.createBufferSource()); s.buffer = buffer; s.loop = true; s.connect(out); s.start(); }).catch((error) => { console.warn(`Music file missing, so the built-in song plays: ${TRACKS[name]}`, error); if (this.out === out) begin(); });
  }
  _file(name) { if (!this.files.has(name)) this.files.set(name, fetch(new URL(`../../assets/audio/${name}`, import.meta.url)).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.arrayBuffer(); }).then((b) => this.c.decodeAudioData(b))); return this.files.get(name); }
  _tick() { const s = this.song; if (!s || this.c.state !== 'running') return; const len = 60 / s.bpm / 4; if (this.at < this.c.currentTime - 0.3) this.at = this.c.currentTime + 0.05; while (this.at < this.c.currentTime + 0.22) { this._step(s, this.step, this.at + (this.step % 2 ? len * 0.06 : 0), len); this.step++; this.at += len; } }
  _voice(t, type, f, d, peak, cut, a = 0.005, detune = 0) { const c = this.c, o = c.createOscillator(), b = c.createBiquadFilter(), g = c.createGain(); o.type = type; o.frequency.value = f; o.detune.value = detune; b.type = 'lowpass'; b.frequency.setValueAtTime(cut, t); b.frequency.exponentialRampToValueAtTime(Math.max(120, cut * 0.35), t + d); b.Q.value = 1.5; o.connect(b).connect(g).connect(this.out); this.e._env(g, t, a, peak, d); o.start(t); o.stop(t + a + d + 0.05); }
  _step(s, n, t, len) {
    const L = s.level, k = n % 16, bar = Math.floor(n / 16) % s.bars, ch = s.chords[bar % s.chords.length], root = ch[0], full = bar >= s.bars / 2, hit = (p) => p?.[k] === 'x', out = this.out;
    if (k === 0) for (const i of [1, 2, 3, 4]) if (ch[i] !== undefined) for (const det of [-7, 7]) this._voice(t, 'sawtooth', midi(root + 12 + ch[i]), len * 15, 0.028 * s.pad * L, 900, len * 3, det);
    if (hit(s.bass)) { const f = midi(root - 12 + (k === 14 ? 12 : 0)); this._voice(t, 'sawtooth', f, len * 1.6, 0.17 * L, 520 + (s.drive || 0) * 500); this._voice(t, 'sine', f, len * 1.8, 0.20 * L, 400); }
    if (n % s.arp.every === 0) { const i = [1, 2, 3, 4, 3, 2, 4, 3][(n / s.arp.every) % 8]; this._voice(t, 'square', midi(root + 24 + 12 * (s.arp.oct - 1) + ch[i]), len * 1.4, s.arp.gain * 0.5 * L * (full ? 1 : 0.7), 2400); }
    if (s.drive && full && k % 4 === 0) this._voice(t, 'sawtooth', midi(root + 7), len * 2.6, 0.045 * s.drive * L, 1500, 0.004, 5);
    const at = n % 64; if (full) for (const [when, note, d] of s.lead) if (when === at) { this._voice(t, 'triangle', midi(note), len * d, 0.11 * L, 3600, 0.012); this._voice(t, 'sawtooth', midi(note), len * d, 0.026 * L, 2600, 0.02, 9); }
    const e = this.e, D = s.drums * L; if (hit(s.kick)) { e.tone(t, 'sine', 150, 42, 0.16, 0.42 * D, 0.002, out); e.hiss(t, 0.015, 'highpass', 3000, 0.7, 0.08 * D, 0.001, null, out); } if (hit(s.snare)) { e.hiss(t, 0.14, 'bandpass', 2100, 0.7, 0.26 * D, 0.002, null, out); e.tone(t, 'triangle', 210, 150, 0.09, 0.14 * D, 0.002, out); } if (hit(s.hat)) e.hiss(t, k % 4 === 2 ? 0.07 : 0.028, 'highpass', 8200, 0.7, 0.055 * D, 0.001, null, out); if (hit(s.toms)) e.tone(t, 'sine', 130 - k * 3, 62, 0.22, 0.26 * D, 0.003, out);
    if (k === 0 && bar === 0 && s.drums > 0.6) e.hiss(t, 1.3, 'highpass', 5200, 0.5, 0.10 * D, 0.002, null, out);
  }
}
