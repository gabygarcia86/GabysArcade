// The silly sounds of the robot's gags in the main menu, made in code like all the others. They are added to
// AudioManager, so play('toot') works, and a file can replace each one in audio/audio-config.js.
import { clamp, lerp, smooth } from './utils.js';

const R = (a, b) => a + Math.random() * (b - a);

export const GAG_SOUNDS = {
  // A fart is lips that flap: short bursts of air whose rhythm is the pitch. It wanders, stumbles and runs out of air.
  // from, to: bursts a second. rough: how uneven, wet: how much hiss
  fart(t, { len = 0.5, from = 120, to = 80, rough = 0.5, wet = 0.4, loud = 0.5, bright = 1300 } = {}) {
    const c = this.ctx, n = Math.ceil(c.sampleRate * len), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    let p = 1, amp = 1, drift = 0, want = 0, next = 0, hiss = 0, y = 0;
    for (let i = 0; i < n; i++) {
      const s = i / n;
      if (i >= next) { next = i + c.sampleRate * R(0.02, 0.07); want = R(-1, 1) * rough * 0.32; }
      drift += (want - drift) * 0.0016;
      p += (lerp(from, to, s ** 0.8) * (1 + drift) * (1 - 0.45 * rough * smooth(0.82, 1, s))) / c.sampleRate;
      if (p >= 1) { p -= 1; amp = 1 - Math.random() * rough * 0.6; if (Math.random() < rough * 0.10 * smooth(0.5, 1, s)) amp = 0.05; }
      hiss += (Math.random() * 2 - 1 - hiss) * 0.45;
      const flap = Math.exp(-p * 5.5) - 0.18 + 0.35 * Math.exp(-(((p - 0.36) * 9) ** 2)), v = (flap + hiss * wet * (0.25 + Math.exp(-p * 3))) * amp;
      y += (v - y) * 0.55;
      d[i] = y * smooth(0, Math.min(0.06, 0.02 / len), s) * smooth(1, 0.86, s);
    }
    const src = c.createBufferSource(), low = c.createBiquadFilter(), body = c.createBiquadFilter(), g = c.createGain();
    src.buffer = buf; low.type = 'lowpass'; low.frequency.value = bright; low.Q.value = 0.8; body.type = 'peaking'; body.frequency.value = clamp(from * 2.6, 180, 900); body.gain.value = 9; body.Q.value = 1.1; g.gain.value = loud * 0.62;
    src.connect(body).connect(low).connect(g).connect(this.sfxBus); src.start(t);
  },
  _toot(t, k) { this.fart(t, { len: 0.30 + 0.16 * k, from: R(150, 210), to: R(120, 170), rough: 0.4, loud: 0.34 + 0.16 * k }); },
  _squeak(t) { this.fart(t, { len: 0.34, from: 420, to: 690, rough: 0.25, wet: 0.15, loud: 0.26, bright: 2600 }); },
  _fart(t, k, o) { if (o) { this.fart(t, o); return; } this.fart(t, { len: 0.8 + 1.1 * k, from: R(95, 120), to: R(48, 62), rough: 0.85, wet: 0.6, loud: 0.6 }); this.fart(t, { len: 0.7 + k, from: 52, to: 34, rough: 0.5, wet: 0.2, loud: 0.34, bright: 420 }); },
  _blast(t) { this.fart(t, { len: 2.1, from: 62, to: 150, rough: 0.7, wet: 1.1, loud: 0.68, bright: 1900 }); this.hiss(t, 1.9, 'bandpass', 420, 0.5, 0.42, 0.03, 2600); this.tone(t, 'sine', 70, 38, 0.7, 0.42, 0.004); },
  _balloon(t) { this.fart(t, { len: 2.7, from: 210, to: 74, rough: 1, wet: 0.7, loud: 0.5, bright: 2100 }); this.hiss(t, 2.5, 'bandpass', 2600, 1.2, 0.10, 0.02, 900); },
  _wind(t) { this.hiss(t, 0.9, 'lowpass', 700, 0.6, 0.42, 0.10, 160); }, // silent, but deadly
  _boing(t, k) { const c = this.ctx, o = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), g = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(390, t + 0.5); l.frequency.setValueAtTime(23, t); l.frequency.linearRampToValueAtTime(9, t + 0.55); lg.gain.value = 75; l.connect(lg).connect(o.frequency); o.connect(g).connect(this.sfxBus); this._env(g, t, 0.006, 0.10 + 0.08 * k, 0.55); for (const n of [o, l]) { n.start(t); n.stop(t + 0.65); } },
  _pop(t) { this.tone(t, 'sine', 320, 1500, 0.06, 0.30, 0.002); this.hiss(t, 0.03, 'highpass', 2600, 0.7, 0.16, 0.001); },
  _up(t) { this.tone(t, 'sine', 420, 1750, 0.75, 0.10, 0.03); this.tone(t, 'triangle', 424, 1762, 0.75, 0.03, 0.03); },
  _down(t) { this.tone(t, 'sine', 1750, 300, 0.85, 0.10, 0.03); this.tone(t, 'triangle', 1762, 303, 0.85, 0.03, 0.03); },
  _quack(t, k) { for (const [w, f] of k > 0.7 ? [[0, 1], [0.19, 0.92]] : [[0, R(0.9, 1.25)]]) { const c = this.ctx, o = c.createOscillator(), b = c.createBiquadFilter(), g = c.createGain(), a = t + w; o.type = 'sawtooth'; o.frequency.setValueAtTime(330 * f, a); o.frequency.exponentialRampToValueAtTime(215 * f, a + 0.14); b.type = 'bandpass'; b.Q.value = 3.5; b.frequency.setValueAtTime(900, a); b.frequency.linearRampToValueAtTime(1500, a + 0.05); b.frequency.linearRampToValueAtTime(800, a + 0.15); o.connect(b).connect(g).connect(this.sfxBus); this._env(g, a, 0.012, 0.95, 0.14); o.start(a); o.stop(a + 0.2); } },
  _ah(t, k) { this._voice(t, 0.28, 300 + 130 * k, 430 + 210 * k, 900, 0.16); },
  _sneeze(t) { this._voice(t, 0.10, 520, 480, 1100, 0.22); this.hiss(t + 0.06, 0.42, 'bandpass', 3800, 0.6, 0.55, 0.006, 1100); this._voice(t + 0.12, 0.34, 620, 240, 700, 0.24); },
  _burp(t, k) { this.fart(t, { len: 0.35 + 1.25 * k, from: 66, to: 88, rough: 0.35, wet: 0.35, loud: 0.62, bright: 900 }); this._voice(t, 0.3 + 1.2 * k, 92, 74, 560, 0.20); },
  _hic(t) { this._voice(t, 0.10, 380, 820, 1300, 0.26); this.tone(t + 0.09, 'sine', 760, 700, 0.03, 0.06); },
  _giggle(t, k) { const n = 4 + Math.round(3 * k), f = R(0.94, 1.08); for (let i = 0; i < n; i++) this._voice(t + i * 0.125, 0.085, (640 - i * 26) * f, (520 - i * 24) * f, 1250, 0.17); },
  _snore(t) { this.fart(t, { len: 0.75, from: 38, to: 46, rough: 0.25, wet: 0.9, loud: 0.30, bright: 620 }); this.tone(t + 0.95, 'sine', 620, 980, 0.5, 0.035, 0.12); },
  _sleep(t) { [0, 1, 2, 3].forEach((i) => this.bell(t + i * 0.16, 784 * 2 ** (-i * 5 / 12), 0.05, 0.4)); this.tone(t + 0.1, 'sawtooth', 210, 38, 0.95, 0.045, 0.02); },
  _wake(t) { this.tone(t, 'sawtooth', 60, 330, 0.35, 0.05, 0.02); [0, 7, 12, 19].forEach((s, i) => this.bell(t + 0.18 + i * 0.07, 523.25 * 2 ** (s / 12), 0.055, 0.5)); },
  _dizzy(t) { for (let i = 0; i < 5; i++) { this.tone(t + i * 0.2, 'sine', 980 - i * 70, 760 - i * 70, 0.17, 0.085, 0.03); this.bell(t + i * 0.2 + 0.1, 1700 - i * 130, 0.018, 0.2); } },
  _bonk(t, k) { this.tone(t, 'sine', 420, 170, 0.10, 0.34 * (0.5 + 0.5 * k), 0.001); this.bell(t, 610, 0.05, 0.22); this.hiss(t, 0.02, 'highpass', 1800, 0.7, 0.12, 0.001); },
  _tada(t) { for (const [w, d] of [[0, 0.12], [0.16, 0.7]]) for (const s of [0, 4, 7, 12]) { this.tone(t + w, 'sawtooth', 392 * 2 ** (s / 12), 0, d, 0.022, 0.012); this.tone(t + w, 'triangle', 392 * 2 ** (s / 12), 0, d, 0.035, 0.012); } },
  _kiss(t) { this.hiss(t, 0.09, 'bandpass', 2400, 5, 0.34, 0.05, 4600); this.tone(t + 0.10, 'sine', 900, 1900, 0.05, 0.14, 0.003); },
  _strum(t, k) { const root = 98 * 2 ** ([0, 3, 5, 7, 10][Math.floor(Math.random() * 5)] / 12), c = this.ctx, w = c.createWaveShaper(), b = c.createBiquadFilter(), g = c.createGain(); w.curve = (DRIVE ??= Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 9))); b.type = 'lowpass'; b.frequency.value = 2600; g.gain.value = 0.10 + 0.05 * k; w.connect(b).connect(g).connect(this.sfxBus); for (const s of [0, 7, 12, 19]) this.tone(t + s * 0.0008, 'sawtooth', root * 2 ** (s / 12), 0, 0.28 + 0.9 * k, 0.16, 0.004, w); },
  _whistle(t, k) { const f = [1175, 1319, 1568, 1760][Math.floor(k * 3.99)]; this.tone(t, 'sine', f * 0.94, f, 0.22, 0.09, 0.04); this.hiss(t, 0.2, 'bandpass', f * 2, 6, 0.02, 0.04); },
  _squish(t) { this.hiss(t, 0.16, 'lowpass', 900, 2, 0.34, 0.004, 240); this.tone(t, 'sine', 240, 70, 0.13, 0.30, 0.003); },
  // A little voice: one buzzing tone through a mouth-shaped filter
  _voice(t, d, f0, f1, mouth, peak) { const c = this.ctx, o = c.createOscillator(), b = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); b.type = 'bandpass'; b.Q.value = 2.2; b.frequency.value = mouth; o.connect(b).connect(g).connect(this.sfxBus); this._env(g, t, Math.min(0.03, d * 0.3), peak * 2.3, d); o.start(t); o.stop(t + d + 0.1); },
};
let DRIVE;
