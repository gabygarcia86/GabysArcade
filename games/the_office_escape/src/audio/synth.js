/*
 * Every sound in the game, made with oscillators and noise. Each entry gets a small kit:
 *   k.tone(freq, secs, { type, to, vol, at, attack, vib })
 *   k.noise(secs, { type, freq, to, q, vol, at, attack })
 *   k.o   the options of audio.play (size, rate, n ...)
 */
const R = (a, b) => a + Math.random() * (b - a);
const P = (l) => l[Math.floor(Math.random() * l.length)];
const midi = (n) => 440 * 2 ** ((n - 69) / 12);

export class Kit {
  constructor(ctx, out, o = {}, noiseBuffer) { this.ctx = ctx; this.out = out; this.o = o; this.buf = noiseBuffer; this.t = ctx.currentTime + 0.005; this.end = this.t; }
  env(g, t, secs, vol, attack) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(secs, attack + 0.01));
  }
  tone(freq, secs, { type = "sine", to, vol = 0.3, at = 0, attack = 0.005, vib, out } = {}) {
    const { ctx } = this, t = this.t + at, r = this.o.rate || 1;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq * r, t);
    if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(10, to * r), t + secs);
    if (vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = vib[0]; lg.gain.value = vib[1]; l.connect(lg).connect(osc.frequency); l.start(t); l.stop(t + secs + 0.05); }
    this.env(g, t, secs, vol, attack);
    osc.connect(g).connect(out || this.out);
    osc.start(t); osc.stop(t + secs + 0.05);
    this.end = Math.max(this.end, t + secs);
    return osc;
  }
  noise(secs, { type = "lowpass", freq = 1000, to, q = 1, vol = 0.3, at = 0, attack = 0.005 } = {}) {
    const { ctx } = this, t = this.t + at;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = this.buf; s.loop = true;
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + secs);
    this.env(g, t, secs, vol, attack);
    s.connect(f).connect(g).connect(this.out);
    s.start(t, Math.random()); s.stop(t + secs + 0.05);
    this.end = Math.max(this.end, t + secs);
  }
}

const steps = { carpet: [300, 0.1], hard: [900, 0.16], squish: [500, 0.2], water: [1400, 0.22], paper: [2600, 0.14] };

export const SFX = {
  // doors and building
  door: (k) => { k.noise(0.05, { type: "bandpass", freq: 2200, q: 3, vol: 0.5 }); k.tone(150, 0.07, { type: "square", vol: 0.12 }); k.tone(R(210, 300), 0.5, { type: "sawtooth", to: R(320, 480), vol: 0.035, at: 0.1, attack: 0.1, vib: [R(14, 22), 30] }); k.noise(0.45, { freq: 500, vol: 0.12, at: 0.06, attack: 0.1 }); },
  doorshut: (k) => { k.tone(95, 0.2, { to: 50, vol: 0.6 }); k.noise(0.12, { freq: 900, vol: 0.45 }); k.noise(0.04, { type: "bandpass", freq: 2600, q: 4, vol: 0.3, at: 0.05 }); },
  locked: (k) => { for (const at of [0, 0.11]) { k.noise(0.05, { type: "bandpass", freq: 1500, q: 4, vol: 0.5, at }); k.tone(120, 0.06, { type: "square", vol: 0.14, at }); } },
  unlock: (k) => { k.noise(0.04, { type: "bandpass", freq: 2400, q: 5, vol: 0.5 }); k.tone(660, 0.12, { type: "triangle", vol: 0.25, at: 0.05 }); k.tone(990, 0.22, { type: "triangle", vol: 0.25, at: 0.16 }); },
  bookcase: (k) => { k.noise(1.4, { freq: 260, to: 420, vol: 0.5, attack: 0.15 }); k.tone(62, 1.3, { type: "sawtooth", to: 70, vol: 0.12, attack: 0.1 }); k.tone(880, 0.5, { vol: 0.08, at: 0.1 }); k.tone(1320, 0.6, { vol: 0.07, at: 0.25 }); },
  ding: (k) => { k.tone(1046, 1.1, { vol: 0.3 }); k.tone(2093, 0.7, { vol: 0.08 }); k.tone(784, 1.2, { vol: 0.25, at: 0.28 }); },
  liftdoor: (k) => { k.noise(0.8, { type: "bandpass", freq: 700, to: 1100, q: 2, vol: 0.28, attack: 0.1 }); k.tone(70, 0.8, { type: "triangle", vol: 0.18 }); k.noise(0.06, { freq: 600, vol: 0.4, at: 0.82 }); },
  lift: (k) => { k.tone(58, 3.2, { type: "sawtooth", to: 74, vol: 0.12, attack: 0.5 }); k.noise(3.2, { freq: 260, vol: 0.2, attack: 0.5 }); },
  drawer: (k) => { k.noise(0.28, { type: "bandpass", freq: 900, to: 1700, q: 1.5, vol: 0.45, attack: 0.04 }); k.tone(190, 0.08, { type: "square", vol: 0.12, at: 0.26 }); },
  buzz: (k) => { k.tone(120, 0.25, { type: "sawtooth", vol: 0.12 }); k.tone(240, 0.2, { type: "square", vol: 0.05 }); },
  alarm: (k) => { for (let i = 0; i < 3; i++) { k.tone(720, 0.34, { type: "sawtooth", to: 470, vol: 0.16, at: i * 0.4 }); } },
  shutter: (k) => { k.noise(0.6, { type: "bandpass", freq: 1200, to: 400, q: 1, vol: 0.5 }); k.tone(60, 0.4, { to: 35, vol: 0.7, at: 0.5 }); },
  // items and interface
  collect: (k) => { [72, 76, 79, 84].forEach((n, i) => k.tone(midi(n), 0.22, { type: "triangle", vol: 0.24, at: i * 0.065 })); k.tone(midi(96), 0.5, { vol: 0.08, at: 0.26 }); },
  key: (k) => { [67, 72, 76, 79, 84].forEach((n, i) => k.tone(midi(n), 0.3, { type: "triangle", vol: 0.22, at: i * 0.08 })); },
  clue: (k) => { k.noise(0.16, { type: "highpass", freq: 2600, vol: 0.2 }); k.tone(midi(74), 0.25, { type: "triangle", vol: 0.2, at: 0.08 }); k.tone(midi(81), 0.5, { type: "triangle", vol: 0.2, at: 0.2 }); },
  click: (k) => { k.noise(0.025, { type: "bandpass", freq: 2600, q: 3, vol: 0.35 }); k.tone(420, 0.04, { type: "triangle", vol: 0.15 }); },
  hover: (k) => k.tone(700, 0.035, { type: "triangle", vol: 0.05 }),
  open: (k) => { k.noise(0.14, { type: "highpass", freq: 1800, vol: 0.12 }); k.tone(520, 0.12, { type: "triangle", to: 700, vol: 0.1 }); },
  close: (k) => k.tone(600, 0.1, { type: "triangle", to: 420, vol: 0.1 }),
  beep: (k) => k.tone(880, 0.09, { type: "square", vol: 0.1 }),
  digit: (k) => { const n = k.o.n || 0; k.tone(697 + n * 34, 0.1, { vol: 0.14 }); k.tone(1209 + n * 41, 0.1, { vol: 0.14 }); },
  error: (k) => { k.tone(220, 0.16, { type: "square", vol: 0.12 }); k.tone(165, 0.28, { type: "square", vol: 0.12, at: 0.15 }); },
  tada: (k) => { for (const n of [60, 64, 67]) k.tone(midi(n), 0.14, { type: "sawtooth", vol: 0.08 }); for (const n of [60, 64, 67, 72]) k.tone(midi(n), 0.8, { type: "sawtooth", vol: 0.08, at: 0.18 }); },
  coin: (k) => { k.tone(988, 0.07, { type: "square", vol: 0.1 }); k.tone(1319, 0.4, { type: "square", vol: 0.1, at: 0.07 }); },
  victory: (k) => { [60, 64, 67, 72, 67, 72, 76, 79, 84].forEach((n, i) => { k.tone(midi(n), 0.25, { type: "square", vol: 0.09, at: i * 0.1 }); k.tone(midi(n - 12), 0.25, { type: "triangle", vol: 0.14, at: i * 0.1 }); }); for (const n of [72, 76, 79, 84]) k.tone(midi(n), 1.6, { type: "sawtooth", vol: 0.05, at: 0.95 }); },
  // feet
  step: (k) => { const [f, v] = steps[k.o.floor] || steps.carpet; k.noise(0.09, { freq: f * R(0.8, 1.2), vol: v * R(0.7, 1.1) }); if (k.o.floor === "hard") k.tone(R(150, 200), 0.04, { vol: 0.07 }); if (k.o.floor === "water") k.tone(R(300, 600), 0.12, { to: R(700, 1000), vol: 0.06 }); },
  farstep: (k) => { k.noise(0.14, { freq: 420, vol: 0.5 }); k.tone(95, 0.12, { to: 60, vol: 0.4 }); },
  slip: (k) => { k.tone(420, 0.35, { to: 1500, type: "sine", vol: 0.2 }); k.noise(0.2, { type: "bandpass", freq: 900, to: 2500, q: 2, vol: 0.25 }); },
  // the classics
  fart: (k) => {
    const s = k.o.size || 1, secs = R(0.35, 0.8) * Math.min(1.8, 0.7 + s * 0.4), f = R(70, 130) / Math.sqrt(s), kind = Math.random();
    const { ctx } = k, t = k.t, osc = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain(), flap = ctx.createOscillator(), fg = ctx.createGain();
    osc.type = "sawtooth"; osc.frequency.setValueAtTime(f, t);
    for (let i = 1; i < 7; i++) osc.frequency.linearRampToValueAtTime(f * (kind < 0.4 ? 1 + i * 0.09 : 1 - i * 0.06) * R(0.8, 1.25), t + (secs * i) / 7);
    lp.type = "lowpass"; lp.frequency.setValueAtTime(R(500, 900), t); lp.frequency.linearRampToValueAtTime(R(250, 1300), t + secs); lp.Q.value = 5;
    flap.type = "square"; flap.frequency.setValueAtTime(R(22, 38), t); flap.frequency.linearRampToValueAtTime(R(10, 24), t + secs); fg.gain.value = 0.45;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.55, t + 0.02); g.gain.setValueAtTime(0.55, t + secs * 0.75); g.gain.linearRampToValueAtTime(0.0001, t + secs);
    flap.connect(fg).connect(g.gain); osc.connect(lp).connect(g).connect(k.out);
    osc.start(t); flap.start(t); osc.stop(t + secs + 0.02); flap.stop(t + secs + 0.02); k.end = t + secs;
    k.noise(secs * 0.9, { type: "bandpass", freq: 500, q: 1, vol: 0.12 * s });
  },
  flush: (k) => { const s = k.o.size || 1; k.noise(1.8 * s, { type: "bandpass", freq: 900, to: 260, q: 0.8, vol: 0.6, attack: 0.12 }); k.noise(1.2 * s, { type: "highpass", freq: 2500, vol: 0.14, attack: 0.1 }); for (let i = 0; i < 6; i++) k.tone(R(120, 260), 0.14, { to: R(70, 110), vol: 0.22, at: 1.1 * s + i * 0.13 }); },
  snore: (k) => { const n = k.o.note || 45, f = midi(n); k.tone(f, 0.95, { type: "sawtooth", to: f * 1.03, vol: 0.14, attack: 0.25, vib: [27, f * 0.06] }); k.noise(0.9, { type: "bandpass", freq: f * 5, q: 3, vol: 0.14, attack: 0.25 }); k.tone(f * 2, 0.6, { vol: 0.08, at: 1.15, attack: 0.15 }); },
  print: (k) => { for (let i = 0; i < 8; i++) k.noise(0.05, { type: "bandpass", freq: i % 2 ? 1700 : 1200, q: 3, vol: 0.26, at: i * 0.075 }); k.tone(180, 0.6, { type: "square", to: 210, vol: 0.05 }); },
  jam: (k) => { k.tone(90, 0.7, { type: "sawtooth", to: 45, vol: 0.2, vib: [30, 20] }); k.noise(0.6, { type: "bandpass", freq: 2500, to: 600, q: 2, vol: 0.35 }); k.tone(1200, 0.2, { type: "square", to: 300, vol: 0.1, at: 0.6 }); },
  shred: (k) => { k.noise(0.9, { type: "bandpass", freq: 1800, q: 1, vol: 0.45, attack: 0.03 }); k.tone(140, 0.9, { type: "sawtooth", vol: 0.1 }); },
  staple: (k) => { k.noise(0.03, { type: "highpass", freq: 2200, vol: 0.6 }); k.tone(240, 0.05, { type: "square", vol: 0.2 }); k.noise(0.03, { type: "bandpass", freq: 1200, vol: 0.4, at: 0.07 }); },
  type: (k) => { for (let i = 0; i < (k.o.n || 5); i++) k.noise(0.02, { type: "bandpass", freq: R(1600, 2800), q: 3, vol: 0.28, at: i * R(0.06, 0.1) }); },
  squeak: (k) => { const f = R(600, 900); k.tone(f, 0.14, { type: "triangle", to: f * 1.8, vol: 0.22 }); k.tone(f * 1.6, 0.12, { type: "triangle", to: f, vol: 0.18, at: 0.15 }); },
  ducksqueak: (k) => { const f = R(700, 1100) / (k.o.size || 1); k.tone(f, 0.12, { type: "sawtooth", to: f * 1.5, vol: 0.12 }); k.tone(f * 1.5, 0.16, { type: "sawtooth", to: f * 0.8, vol: 0.1, at: 0.11 }); },
  quack: (k) => { const s = k.o.size || 1, f = R(250, 330) / s; for (let i = 0; i < P([1, 2, 2, 3]); i++) { k.tone(f * R(0.95, 1.05), 0.17 * s ** 0.4, { type: "sawtooth", to: f * 0.72, vol: 0.22, at: i * 0.2, attack: 0.012 }); k.noise(0.13, { type: "bandpass", freq: 1150 / s, q: 6, vol: 0.5, at: i * 0.2 }); } },
  cluck: (k) => { const n = P([2, 3, 4]); for (let i = 0; i < n; i++) { const f = R(420, 560) * (i === n - 1 ? 1.7 : 1); k.tone(f, i === n - 1 ? 0.2 : 0.07, { type: "sawtooth", to: f * (i === n - 1 ? 0.8 : 0.7), vol: 0.1, at: i * 0.13 }); } },
  squawk: (k) => { k.tone(700, 0.4, { type: "sawtooth", to: 1100, vol: 0.18, vib: [38, 160] }); k.noise(0.35, { type: "bandpass", freq: 2000, q: 2, vol: 0.2 }); },
  roar: (k) => { const s = k.o.size || 1; k.tone(R(210, 270) / s, 0.8, { type: "sawtooth", to: 85 / s, vol: 0.22, attack: 0.06, vib: [26, 40] }); k.noise(0.75, { type: "bandpass", freq: 700, to: 300, q: 1, vol: 0.25, attack: 0.05 }); },
  noot: (k) => { k.tone(420, 0.16, { type: "square", to: 400, vol: 0.09 }); k.tone(420, 0.2, { type: "square", to: 390, vol: 0.09, at: 0.22 }); },
  hamster: (k) => { for (let i = 0; i < 4; i++) k.tone(R(1500, 2200), 0.05, { type: "triangle", to: R(1900, 2600), vol: 0.1, at: i * 0.08 }); },
  pop: (k) => { k.noise(0.07, { type: "highpass", freq: 700, vol: 0.9 }); k.tone(420, 0.09, { to: 110, vol: 0.5 }); },
  boing: (k) => { k.tone(150, 0.55, { to: 420, type: "triangle", vol: 0.35, vib: [17, 60] }); },
  whoosh: (k) => k.noise(0.32, { type: "bandpass", freq: 500, to: 1900, q: 1.2, vol: 0.3, attack: 0.1 }),
  plop: (k) => { k.tone(R(240, 320), 0.13, { to: 80, vol: 0.4 }); k.noise(0.06, { freq: 700, vol: 0.25 }); }, // a poop landing (menu logo gag)
  // the menu logo catching fire: a whoosh as it lights, a low roar and crackles for about 3 seconds
  fire: (k) => {
    k.noise(0.45, { type: "bandpass", freq: 260, to: 1800, q: 0.9, vol: 0.4, attack: 0.08 });
    k.noise(3.3, { freq: 420, to: 260, vol: 0.22, attack: 0.25, at: 0.1 });
    for (let i = 0; i < 26; i++) k.noise(R(0.012, 0.035), { type: "bandpass", freq: R(1800, 5200), q: 3, vol: R(0.12, 0.32), at: R(0.15, 3.2) });
  },
  neigh: (k) => { const f = R(760, 860); k.tone(f, 0.9, { type: "sawtooth", to: f * 0.5, vol: 0.07, vib: [12, 90], attack: 0.04 }); k.tone(f * 2, 0.75, { to: f, vol: 0.04, vib: [12, 160], attack: 0.04 }); k.noise(0.6, { type: "bandpass", freq: 1400, to: 700, q: 2, vol: 0.06 }); k.tone(f * 0.6, 0.25, { type: "sawtooth", to: f * 0.35, vol: 0.05, at: 0.85 }); }, // the rainbow room's unicorn
  thud: (k) => { k.tone(110, 0.16, { to: 48, vol: 0.5 }); k.noise(0.08, { freq: 600, vol: 0.3 }); },
  munch: (k) => { for (let i = 0; i < 3; i++) k.noise(0.05, { type: "bandpass", freq: R(900, 2200), q: 1.4, vol: 0.4, at: i * 0.045 }); k.tone(R(110, 150), 0.1, { to: 70, vol: 0.25 }); },
  brickclick: (k) => { k.noise(0.02, { type: "highpass", freq: 2400, vol: 0.4 }); k.tone(980, 0.05, { type: "triangle", to: 620, vol: 0.22 }); k.noise(0.03, { type: "bandpass", freq: 1500, q: 3, vol: 0.4, at: 0.035 }); },
  dig: (k) => { k.noise(0.08, { type: "bandpass", freq: R(500, 800), q: 1.2, vol: 0.6 }); k.tone(R(150, 190), 0.07, { type: "square", to: 90, vol: 0.12 }); k.noise(0.05, { type: "highpass", freq: 2600, vol: 0.12, at: 0.03 }); },
  punch: (k) => { k.noise(0.05, { type: "bandpass", freq: 1100, q: 0.8, vol: 0.9 }); k.tone(190, 0.13, { to: 55, vol: 0.6 }); k.noise(0.1, { freq: 420, vol: 0.5, at: 0.012 }); },
  ringbell: (k) => { for (const t of [0, 0.24, 0.48]) for (const [f, v, d] of [[1180, 0.2, 1.1], [2360, 0.09, 0.7], [3190, 0.07, 0.5], [790, 0.08, 0.9]]) k.tone(f, d, { type: "triangle", vol: v, at: t }); },
  bump: (k) => { k.tone(170, 0.12, { to: 70, vol: 0.5 }); k.noise(0.05, { freq: 1200, vol: 0.3 }); },
  scrape: (k) => k.noise(0.6, { type: "bandpass", freq: 420, to: 560, q: 2.2, vol: 0.4, attack: 0.1 }),
  rustle: (k) => { for (let i = 0; i < 4; i++) k.noise(0.07, { type: "highpass", freq: R(2400, 4000), vol: 0.16, at: i * 0.06 }); },
  glug: (k) => { for (let i = 0; i < 5; i++) k.tone(R(160, 240), 0.09, { to: R(320, 480), vol: 0.22, at: i * 0.12 }); },
  splash: (k) => { k.noise(0.4, { type: "bandpass", freq: 1500, to: 500, q: 0.8, vol: 0.45 }); k.tone(320, 0.15, { to: 700, vol: 0.12, at: 0.08 }); },
  spray: (k) => k.noise(0.9, { type: "highpass", freq: 1800, vol: 0.45, attack: 0.03 }),
  zap: (k) => { k.noise(0.25, { type: "highpass", freq: 2600, vol: 0.5 }); k.tone(90, 0.25, { type: "sawtooth", to: 400, vol: 0.16, vib: [60, 90] }); },
  spark: (k) => k.noise(0.06, { type: "highpass", freq: 3000, vol: 0.4 }),
  ow: (k) => { const f = R(380, 520); k.tone(f, 0.16, { type: "sawtooth", to: f * 1.4, vol: 0.12 }); k.tone(f * 1.4, 0.2, { type: "sawtooth", to: f * 0.7, vol: 0.12, at: 0.14 }); },
  robot: (k) => { for (let i = 0; i < 5; i++) k.tone(P([300, 420, 520, 640]), 0.08, { type: "square", vol: 0.1, at: i * 0.1 }); k.noise(0.6, { type: "bandpass", freq: 900, q: 4, vol: 0.1 }); },
  modem: (k) => { for (let i = 0; i < 9; i++) k.tone(P([980, 1180, 1650, 2100, 2400]), 0.09, { type: "square", vol: 0.05, at: i * 0.09 }); k.noise(0.8, { type: "bandpass", freq: 1800, q: 1, vol: 0.1, at: 0.5 }); },
  bleat: (k) => k.tone(520, 0.6, { type: "sawtooth", to: 430, vol: 0.12, vib: [9, 40] }),
  cheer: (k) => { for (let i = 0; i < 7; i++) k.tone(R(260, 560), R(0.5, 1), { type: "sawtooth", to: R(380, 760), vol: 0.05, at: R(0, 0.15), attack: 0.06, vib: [R(5, 9), 14] }); k.noise(1.1, { type: "bandpass", freq: 1400, q: 0.6, vol: 0.28, attack: 0.08 }); },
  horn: (k) => { k.tone(330, 0.5, { type: "sawtooth", to: 350, vol: 0.14 }); k.tone(415, 0.5, { type: "sawtooth", vol: 0.1 }); },
  // phones
  ring: (k) => { for (const at of [0, 0.45]) { k.tone(1050, 0.36, { type: "triangle", vol: 0.2, at, vib: [24, 210] }); k.tone(1330, 0.36, { vol: 0.12, at, vib: [24, 260] }); } },
  ringsoft: (k) => { k.tone(1180, 0.16, { vol: 0.08, vib: [20, 90] }); k.tone(1180, 0.16, { vol: 0.08, at: 0.24, vib: [20, 90] }); },
  pickup: (k) => { k.noise(0.05, { type: "bandpass", freq: 1300, q: 2, vol: 0.4 }); k.tone(440, 0.35, { vol: 0.05, at: 0.08 }); },
  // spooky
  ghost: (k) => { const f = R(380, 520); k.tone(f, 1.5, { to: f * 1.5, vol: 0.14, attack: 0.4, vib: [5, 22] }); k.tone(f * 1.5, 1.3, { to: f * 0.9, vol: 0.1, attack: 0.3, at: 0.7, vib: [6, 24] }); },
  vanish: (k) => { k.tone(900, 0.7, { to: 180, vol: 0.14, vib: [9, 40] }); k.noise(0.7, { type: "highpass", freq: 3000, vol: 0.08, attack: 0.2 }); },
  sting: (k) => { for (const n of [51, 52, 57, 63]) k.tone(midi(n), 1.5, { type: "sawtooth", vol: 0.05, attack: 0.02, vib: [6, 4] }); k.tone(55, 1.2, { vol: 0.3 }); },
  creak: (k) => k.tone(R(180, 260), 0.9, { type: "sawtooth", to: R(260, 420), vol: 0.05, attack: 0.2, vib: [R(16, 26), 40] }),
  whisper: (k) => { for (let i = 0; i < 6; i++) k.noise(0.14, { type: "bandpass", freq: R(1800, 4200), q: 2.4, vol: 0.16, at: i * 0.15, attack: 0.05 }); },
  scuttle: (k) => { for (let i = 0; i < 9; i++) k.noise(0.025, { type: "bandpass", freq: R(1400, 2600), q: 3, vol: 0.3, at: i * R(0.05, 0.08) }); },
  vent: (k) => { for (let i = 0; i < 4; i++) { k.tone(R(90, 150), 0.18, { to: 60, vol: 0.35, at: i * 0.24 }); k.noise(0.12, { type: "bandpass", freq: 520, q: 5, vol: 0.35, at: i * 0.24 }); } },
  tick: (k) => k.noise(0.018, { type: "bandpass", freq: k.o.n ? 2400 : 1800, q: 6, vol: 0.5 }),
  chime: (k) => { for (const [m, v] of [[1, 0.3], [2.4, 0.1], [2.98, 0.07], [0.5, 0.2]]) k.tone(196 * m, 2.6, { vol: v }); },
  musicbox: (k) => [76, 79, 84, 83, 79, 76].forEach((n, i) => k.tone(midi(n + (i % 5 === 4 ? -1 : 0)), 0.6, { vol: 0.1, at: i * 0.26 })),
  tuba: (k) => { const f = midi(k.o.note || 36); k.tone(f, 0.4, { type: "sawtooth", vol: 0.2, attack: 0.03 }); },
  race: (k) => { for (const [at, f] of [[0, 440], [0.7, 440], [1.4, 880]]) k.tone(f, at === 1.4 ? 0.8 : 0.3, { type: "square", vol: 0.12, at }); },
  insert: (k) => { SFX.coin(k); [60, 67, 72, 79].forEach((n, i) => k.tone(midi(n), 0.2, { type: "square", vol: 0.08, at: 0.4 + i * 0.09 })); },
};

/** Vowel shapes for the mumbling voices: two resonances each. */
const VOWELS = [[730, 1090], [530, 1840], [390, 1990], [570, 840], [440, 1020], [660, 1720]];
export const VOICES = {
  person: { f: 130, wave: "sawtooth", rate: 8 }, tiny: { f: 330, wave: "sawtooth", rate: 12 }, giant: { f: 52, wave: "sawtooth", rate: 3.6 },
  robot: { f: 150, wave: "square", rate: 9, flat: true }, phone: { f: 140, wave: "sawtooth", rate: 7.5, thin: true }, pa: { f: 175, wave: "sawtooth", rate: 7, thin: true },
  ghost: { f: 290, wave: "triangle", rate: 5, airy: true }, duck: { f: 260, wave: "sawtooth", rate: 6 },
};

export function speak(k, secs, kind, pitch) {
  const v = VOICES[kind] || VOICES.person, { ctx } = k;
  let out = k.out;
  if (v.thin) { const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1500; f.Q.value = 1.1; f.connect(out); out = f; }
  const base = v.f * pitch;
  for (let at = 0; at < secs; at += R(0.8, 1.3) / v.rate) {
    if (Math.random() < 0.12) continue; // a gap between words
    const d = R(0.7, 1.05) / v.rate, t = k.t + at, f = base * (v.flat ? P([1, 1, 1.12, 0.94]) : R(0.85, 1.28) * (1 - 0.15 * (at / secs)));
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = v.wave; osc.frequency.setValueAtTime(f, t); osc.frequency.linearRampToValueAtTime(f * (v.flat ? 1 : R(0.85, 1.15)), t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5, t + d * 0.2); g.gain.linearRampToValueAtTime(0.0001, t + d);
    const shift = Math.max(0.75, Math.min(1.6, (base / 130) ** 0.3));
    for (const [i, fr] of P(VOWELS).entries()) { const b = ctx.createBiquadFilter(), bg = ctx.createGain(); b.type = "bandpass"; b.frequency.value = fr * shift; b.Q.value = 5; bg.gain.value = i ? 0.45 : 0.9; osc.connect(b).connect(bg).connect(g); }
    g.connect(out);
    osc.start(t); osc.stop(t + d + 0.02);
    if (v.airy) k.noise(d, { type: "bandpass", freq: 2400, q: 1, vol: 0.05, at });
  }
  k.end = k.t + secs;
}

// ---------- things that keep going ----------
const bed = (k, { type = "lowpass", freq, q = 0.7, vol }) => {
  const s = k.ctx.createBufferSource(), f = k.ctx.createBiquadFilter(), g = k.ctx.createGain();
  s.buffer = k.buf; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol;
  s.connect(f).connect(g).connect(k.out); s.start();
  return { s, f, g, stop: () => s.stop() };
};
const drone = (k, freq, { type = "sine", vol = 0.1, wobble = 0 } = {}) => {
  const o = k.ctx.createOscillator(), g = k.ctx.createGain(); o.type = type; o.frequency.value = freq; g.gain.value = vol;
  let l; if (wobble) { l = k.ctx.createOscillator(); const lg = k.ctx.createGain(); l.frequency.value = wobble; lg.gain.value = vol * 0.6; l.connect(lg).connect(g.gain); l.start(); }
  o.connect(g).connect(k.out); o.start();
  return { stop: () => { o.stop(); l?.stop(); } };
};

/** A looping pattern: fn(step, time) schedules notes a little ahead. */
function sequence(k, bpm, fn) {
  let step = 0, next = k.ctx.currentTime + 0.1;
  const len = 60 / bpm / 4;
  const run = () => { if (k.ctx.state !== "running") { next = Math.max(next, k.ctx.currentTime + 0.1); return; } while (next < k.ctx.currentTime + 0.35) { k.t = next; fn(step++); next += len; } };
  const id = setInterval(run, 90);
  return { stop: () => clearInterval(id) };
}

const CH = { // chords for the muzak, as midi notes
  Dm9: [50, 65, 69, 72, 76], G13: [43, 65, 71, 76, 81], Cmaj9: [48, 64, 67, 71, 74], A7: [45, 61, 67, 70, 77],
  Fmaj7: [41, 64, 69, 72, 76], Fm6: [41, 62, 68, 72, 77], Em7: [52, 62, 67, 71, 74], Am7: [45, 60, 67, 72, 76],
};
const bossa = (k, bpm, prog, melody) => sequence(k, bpm, (s) => {
  const bar = Math.floor(s / 16) % prog.length, b = s % 16, c = CH[prog[bar]];
  if ([0, 6, 8, 14].includes(b)) k.tone(midi(c[0] - (b === 6 || b === 14 ? 5 : 0) + (b === 6 ? 12 : 0)), 0.32, { type: "triangle", vol: 0.2 });
  if ([0, 3, 6, 10, 12].includes(b)) for (const n of c.slice(1)) k.tone(midi(n), 0.34, { type: "sine", vol: 0.045, attack: 0.012 });
  if (b % 2 === 0) k.noise(0.04, { type: "highpass", freq: 7000, vol: b % 4 === 2 ? 0.035 : 0.018 });
  if ([3, 6, 10, 12, 0].includes(b)) k.noise(0.025, { type: "bandpass", freq: 1900, q: 5, vol: 0.06 });
  const m = melody[Math.floor(s / 2) % melody.length];
  if (s % 2 === 0 && m) k.tone(midi(m), 0.5, { type: "sine", vol: 0.085, attack: 0.03, vib: [5.2, 4] });
});

export const LOOPS = {
  // ambience
  office: (k) => { const a = bed(k, { freq: 240, vol: 0.22 }), b = drone(k, 120, { type: "triangle", vol: 0.012 }); return { stop() { a.stop(); b.stop(); } }; },
  spooky: (k) => { const l = [bed(k, { freq: 170, vol: 0.3 }), drone(k, 55, { vol: 0.12, wobble: 0.11 }), drone(k, 82.6, { vol: 0.05, wobble: 0.17 }), drone(k, 233, { vol: 0.012, wobble: 0.07 })]; const id = setInterval(() => { if (Math.random() < 0.35) { k.t = k.ctx.currentTime; P([SFX.creak, SFX.whisper, () => k.tone(R(600, 1200), 2, { vol: 0.02, attack: 0.8 })])(k); } }, 7000); return { stop() { l.forEach((x) => x.stop()); clearInterval(id); } }; },
  machine: (k) => { const a = bed(k, { freq: 420, vol: 0.3 }), b = drone(k, 60, { type: "sawtooth", vol: 0.04 }); return { stop() { a.stop(); b.stop(); } }; },
  // objects
  hum: (k) => drone(k, 100, { type: "sawtooth", vol: 0.04 }),
  fan: (k) => { const a = bed(k, { type: "bandpass", freq: 500, vol: 0.9 }), b = drone(k, 46, { type: "triangle", vol: 0.25, wobble: 7 }); return { stop() { a.stop(); b.stop(); } }; },
  coffee: (k) => { const a = bed(k, { type: "bandpass", freq: 900, vol: 0.5 }); const id = setInterval(() => { k.t = k.ctx.currentTime; k.tone(R(140, 260), 0.1, { to: R(280, 420), vol: 0.14 }); }, 170); return { stop() { a.stop(); clearInterval(id); } }; },
  blaze: (k) => { const a = bed(k, { freq: 360, vol: 0.34 }), b = bed(k, { type: "bandpass", freq: 1300, q: 0.6, vol: 0.07 }); const id = setInterval(() => { k.t = k.ctx.currentTime; for (let i = 0, n = 1 + Math.floor(Math.random() * 3); i < n; i++) k.noise(R(0.01, 0.035), { type: "bandpass", freq: R(1800, 5000), q: 3, vol: R(0.05, 0.16), at: R(0, 0.13) }); if (Math.random() < 0.04) k.noise(0.5, { freq: 300, to: 900, vol: 0.12, attack: 0.15 }); }, 140); return { stop() { a.stop(); b.stop(); clearInterval(id); } }; }, // the fire room
  wheel: (k) => { const id = setInterval(() => { k.t = k.ctx.currentTime; k.noise(0.03, { type: "bandpass", freq: 1200, q: 3, vol: 0.14 }); if (Math.random() < 0.3) k.tone(R(900, 1200), 0.12, { type: "triangle", vol: 0.03 }); }, 130); return { stop: () => clearInterval(id) }; },
  chatter: (k) => { const id = setInterval(() => { k.t = k.ctx.currentTime; if (Math.random() < 0.7) speak(k, R(0.4, 1.1), "person", R(0.8, 1.6)); }, 900); return { stop: () => clearInterval(id) }; },
  // music
  menu: (k) => bossa(k, 112, ["Cmaj9", "Cmaj9", "Dm9", "G13", "Em7", "A7", "Dm9", "G13"], [79, 0, 76, 0, 74, 0, 71, 74, 0, 0, 0, 0, 0, 0, 0, 0, 77, 0, 76, 74, 0, 72, 0, 69, 0, 0, 71, 0, 74, 0, 0, 0, 74, 0, 71, 0, 67, 0, 71, 0, 73, 0, 0, 76, 0, 0, 0, 0, 77, 76, 74, 0, 72, 0, 69, 0, 71, 0, 0, 0, 0, 0, 0, 0]),
  credits: (k) => bossa(k, 126, ["Fmaj7", "Fm6", "Em7", "A7", "Dm9", "G13", "Cmaj9", "Am7"], [72, 0, 76, 0, 79, 0, 76, 0, 77, 0, 0, 74, 0, 0, 72, 0, 71, 0, 74, 0, 79, 0, 0, 0, 78, 0, 76, 0, 73, 0, 0, 0, 74, 0, 77, 0, 81, 0, 77, 0, 79, 0, 0, 76, 0, 74, 0, 71, 72, 0, 0, 76, 0, 79, 0, 0, 84, 0, 0, 0, 0, 0, 0, 0]),
  elevator: (k) => bossa(k, 104, ["Dm9", "G13", "Cmaj9", "Am7"], [69, 0, 72, 0, 74, 0, 72, 0, 71, 0, 0, 0, 67, 0, 0, 0, 64, 0, 67, 0, 71, 0, 67, 0, 69, 0, 0, 0, 0, 0, 0, 0]),
  rainbow: (k) => sequence(k, 124, (s) => { // the rainbow room: bright, bouncy, a bit much
    const b = s % 16, bar = Math.floor(s / 16) % 4, root = [60, 67, 69, 65][bar], chord = bar === 2 ? [0, 3, 7] : [0, 4, 7];
    if (b % 4 === 0) k.tone(midi(root - 24), 0.28, { type: "triangle", vol: 0.2 });
    if (b % 4 === 2) k.tone(midi(root - 12), 0.14, { type: "triangle", vol: 0.1 });
    if (b % 2 === 1) k.noise(0.03, { type: "highpass", freq: 8000, vol: 0.025 });
    k.tone(midi(root + 12 + chord[s % 3] + (b >= 8 ? 12 : 0)), 0.2, { type: "sine", vol: 0.055 });
    const m = [76, 0, 79, 0, 84, 0, 83, 81, 79, 0, 76, 0, 77, 0, 79, 0][b]; if (m && bar % 2 === 0) k.tone(midi(m), 0.32, { type: "triangle", vol: 0.05, vib: [5.5, 3] });
    if (b === 0 && bar === 3) for (let i = 0; i < 6; i++) k.tone(midi(84 + [0, 4, 7, 12, 16, 19][i]), 0.4, { vol: 0.03, at: i * 0.05 });
  }),
  disco: (k) => sequence(k, 118, (s) => {
    const b = s % 16, bar = Math.floor(s / 16) % 4, root = [45, 41, 48, 43][bar];
    if (b % 4 === 0) { k.tone(150, 0.16, { to: 45, vol: 0.55 }); }
    if (b % 4 === 2) k.noise(0.09, { type: "highpass", freq: 6500, vol: 0.14 });
    if (b === 4 || b === 12) k.noise(0.14, { type: "bandpass", freq: 1800, q: 0.8, vol: 0.28 });
    if (b % 2 === 0) k.tone(midi(root + (b % 4 === 2 ? 12 : 0)), 0.16, { type: "sawtooth", vol: 0.13 });
    if ([2, 5, 8, 11, 14].includes(b)) for (const n of [12, 15, 19, 22]) k.tone(midi(root + n + (bar % 2 ? 1 * (n === 15) : 0)), 0.12, { type: "square", vol: 0.028 });
    const m = [69, 0, 72, 0, 76, 0, 74, 72, 0, 74, 0, 72, 69, 0, 67, 0][b]; if (m && bar !== 3) k.tone(midi(m + 12), 0.14, { type: "square", vol: 0.04 });
  }),
  arcade: (k) => sequence(k, 132, (s) => {
    const b = s % 16, bar = Math.floor(s / 16) % 4, root = [48, 55, 57, 53][bar], tri = [[0, 4, 7], [0, 4, 7], [0, 3, 7], [0, 4, 7]][bar];
    k.tone(midi(root + 12 + tri[s % 3] + (s % 6 > 2 ? 12 : 0)), 0.09, { type: "square", vol: 0.03 });
    if (b % 4 === 0) { k.tone(midi(root - 12), 0.2, { type: "triangle", vol: 0.2 }); k.tone(130, 0.1, { to: 45, vol: 0.3 }); }
    if (b % 8 === 4) k.noise(0.1, { type: "bandpass", freq: 2200, vol: 0.14 });
    if (b % 2) k.noise(0.03, { type: "highpass", freq: 8000, vol: 0.05 });
    const mel = [76, 0, 79, 76, 0, 72, 74, 0, 76, 0, 79, 84, 0, 83, 79, 0]; const n = mel[b]; if (n && Math.floor(s / 64) % 2) k.tone(midi(n + [0, -1, 0, 1][bar] * 0 + (bar === 1 ? 2 : 0)), 0.16, { type: "square", vol: 0.04 });
  }),
  arcadefar: (k) => { const f = k.ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 420; f.connect(k.out); const far = new Kit(k.ctx, f, k.o, k.buf); return LOOPS.arcade(far); },
};
