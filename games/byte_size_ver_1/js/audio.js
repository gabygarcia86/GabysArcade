/*
 * All sound, made with the Web Audio API: a small chiptune synthesizer for the music and one
 * function per effect. Files listed in audio/tracks.js replace them; a file that's missing or broken
 * only logs a warning and the built-in sound plays instead.
 *
 * Safari rules this file follows: the audio session is "playback" so the silent switch doesn't mute
 * the game, sound starts inside a gesture, the gesture listeners stay on for good, and any state
 * other than "running" (also "interrupted") is resumed on the next tap or when the page comes back.
 */
import { SONGS, compile, noteNumber } from "./songs.js";
import { settings, storeSettings } from "./save.js";
import { FILES } from "../audio/tracks.js";

const hz = (n) => 440 * 2 ** ((n - 69) / 12), BASE = new URL("../audio/", import.meta.url);
let ctx = null, master, musicBus, sfxBus, duck, noiseBuf, paused = false;
const songs = {}, files = new Map(), last = {};
const music = { want: null, song: null, step: 0, next: 0, timer: 0, gain: null, source: null, rate: 1 };

export function initAudio() {
  const go = () => { if (!paused && ensure()) wake(); };
  // iPhones don't count pointerdown from a finger as a gesture, so touchend and click are here too
  for (const type of ["pointerdown", "touchend", "click", "keydown"]) window.addEventListener(type, go, { capture: true, passive: true });
  document.addEventListener("visibilitychange", () => { if (document.hidden) ctx?.suspend?.().catch(() => {}); else if (ctx && !paused) ctx.resume().catch(() => {}); });
}
export function ensure() {
  if (ctx) return true;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return false;
  try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch { /* older versions don't have it */ }
  try { ctx = new Ctx(); } catch { return false; }
  master = ctx.createGain();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 4;
  master.connect(comp); comp.connect(ctx.destination);
  duck = ctx.createGain(); duck.connect(master);
  musicBus = ctx.createGain(); musicBus.connect(duck);
  sfxBus = ctx.createGain(); sfxBus.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  volumes(true);
  for (const [group, list] of Object.entries(FILES)) for (const [name, file] of Object.entries(list || {})) loadFile(`${group}/${name}`, file);
  if (music.want) start(music.want);
  return true;
}
function wake() {
  if (ctx.state === "running" || document.hidden) return;
  ctx.resume().catch(() => {});
  const s = ctx.createBufferSource(); // iOS wants something to start during the tap itself
  s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); s.connect(ctx.destination); s.start();
}
async function loadFile(key, file) {
  try {
    const r = await fetch(new URL(file, BASE));
    if (!r.ok) throw new Error(r.status);
    files.set(key, await ctx.decodeAudioData(await r.arrayBuffer()));
    if (key === `music/${music.want}`) start(music.want);
  } catch (e) { console.warn(`Byte Size: audio/${file} could not be used (${e.message}). The built-in sound plays instead.`); }
}
export function volumes(now) {
  if (!ctx) return;
  const t = ctx.currentTime, k = now ? 0.001 : 0.04;
  master.gain.setTargetAtTime(settings.muted ? 0 : 0.9, t, k); musicBus.gain.setTargetAtTime(settings.music * 0.5, t, k); sfxBus.gain.setTargetAtTime(settings.sfx * 0.8, t, k);
}
export function setMuted(m) { settings.muted = m; storeSettings(); volumes(); }
// The pause screen keeps its clicks but hushes the music. Only Resume brings it back
export function hush(on) { if (ctx) duck.gain.setTargetAtTime(on ? 0.12 : 1, ctx.currentTime, 0.08); }
export const audioState = () => ({ state: ctx?.state || "none", song: music.want, session: navigator.audioSession?.type });

// ---------------------------------------------------------------- Building blocks
function tone(f, at, len, { type = "square", vol = 0.2, to, attack = 0.004, bus = sfxBus, curve = 1, cut, detune = 0, vib = 0 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, at); o.detune.value = detune;
  if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + len * curve);
  if (vib) { const l = ctx.createOscillator(), q = ctx.createGain(); l.frequency.value = 6; q.gain.value = vib; l.connect(q); q.connect(o.frequency); l.start(at + 0.12); l.stop(at + len + 0.05); }
  g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + attack); g.gain.setValueAtTime(vol, at + Math.max(attack, len * 0.45)); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  let n = o;
  if (cut) { const q = ctx.createBiquadFilter(); q.type = "lowpass"; q.frequency.value = cut; o.connect(q); n = q; }
  n.connect(g); g.connect(bus); o.start(at); o.stop(at + len + 0.03);
}
function noise(at, len, { vol = 0.2, type = "bandpass", f = 1500, to, q = 0.8, bus = sfxBus } = {}) {
  const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; b.type = type; b.frequency.setValueAtTime(f, at); b.Q.value = q;
  if (to) b.frequency.exponentialRampToValueAtTime(to, at + len);
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  s.connect(b); b.connect(g); g.connect(bus); s.start(at, Math.random() * 0.6); s.stop(at + len + 0.03);
}
const run = (t, notes, gap, o) => notes.forEach((n, k) => tone(hz(noteNumber(n)), t + k * gap, o?.len || gap * 1.5, { vol: 0.16, ...o }));

// ---------------------------------------------------------------- Effects
const SFX = {
  jump: (t) => tone(260, t, 0.16, { to: 620, vol: 0.14 }),
  double: (t) => { tone(420, t, 0.14, { to: 940, vol: 0.13 }); tone(840, t + 0.04, 0.12, { to: 1500, vol: 0.05 }); },
  land: (t) => noise(t, 0.06, { f: 320, vol: 0.12, type: "lowpass" }),
  spring: (t) => { tone(180, t, 0.3, { to: 900, vol: 0.16, type: "triangle" }); tone(360, t, 0.26, { to: 1300, vol: 0.06 }); },
  slam: (t) => tone(900, t, 0.2, { to: 200, vol: 0.12, type: "sawtooth", cut: 2400 }),
  slamLand: (t) => { noise(t, 0.28, { f: 700, to: 90, vol: 0.4, type: "lowpass" }); tone(110, t, 0.24, { to: 40, vol: 0.32, type: "triangle" }); },
  shoot_av: (t) => { tone(880, t, 0.09, { to: 320, vol: 0.1 }); noise(t, 0.03, { f: 4200, vol: 0.05 }); },
  shoot_spread: (t) => { noise(t, 0.22, { f: 1900, to: 320, vol: 0.26 }); tone(300, t, 0.14, { to: 90, vol: 0.14, type: "sawtooth", cut: 1800 }); },
  shoot_beam: (t) => { tone(1300, t, 0.2, { to: 1180, vol: 0.09, type: "sawtooth", cut: 5000 }); tone(1950, t, 0.16, { to: 900, vol: 0.06 }); },
  shoot_charge: (t) => { tone(500, t, 0.24, { to: 130, vol: 0.16 }); noise(t, 0.14, { f: 900, vol: 0.12 }); },
  shoot_big: (t) => { tone(700, t, 0.5, { to: 60, vol: 0.24, type: "sawtooth", cut: 2600 }); noise(t, 0.4, { f: 1600, to: 120, vol: 0.32, type: "lowpass" }); },
  shoot_binary: (t) => tone(Math.random() > 0.5 ? 1046 : 784, t, 0.05, { vol: 0.08 }),
  chargeStart: (t) => tone(200, t, 0.5, { to: 560, vol: 0.06, type: "triangle" }),
  charged: (t) => run(t, ["C6", "G6"], 0.05, { vol: 0.08 }),
  empty: (t) => tone(140, t, 0.09, { vol: 0.1 }),
  swap: (t) => run(t, ["E5", "A5"], 0.045, { vol: 0.08 }),
  hit: (t) => { noise(t, 0.05, { f: 2600, vol: 0.12 }); tone(340, t, 0.05, { to: 200, vol: 0.08 }); },
  clink: (t) => { tone(2300, t, 0.06, { vol: 0.06, type: "triangle" }); tone(3100, t, 0.05, { vol: 0.04, type: "triangle" }); },
  kill: (t) => { noise(t, 0.2, { f: 1800, to: 220, vol: 0.2 }); tone(520, t, 0.18, { to: 90, vol: 0.13 }); },
  boom: (t) => { noise(t, 0.42, { f: 1100, to: 70, vol: 0.4, type: "lowpass" }); tone(130, t, 0.34, { to: 36, vol: 0.3, type: "triangle" }); },
  bigBlast: (t) => { noise(t, 1.1, { f: 2200, to: 60, vol: 0.55, type: "lowpass" }); tone(90, t, 0.9, { to: 28, vol: 0.4, type: "triangle" }); },
  break: (t) => { noise(t, 0.13, { f: 1300, to: 380, vol: 0.2 }); tone(210, t, 0.08, { to: 90, vol: 0.1 }); },
  hurt: (t) => { tone(420, t, 0.26, { to: 110, vol: 0.2, type: "sawtooth", cut: 2600 }); noise(t, 0.1, { f: 900, vol: 0.14 }); },
  armorHit: (t) => { tone(720, t, 0.18, { to: 360, vol: 0.13, type: "triangle" }); noise(t, 0.12, { f: 3000, vol: 0.15 }); },
  armorBreak: (t) => { noise(t, 0.35, { f: 3600, to: 500, vol: 0.25 }); run(t, ["A4", "E4", "A3"], 0.07, { vol: 0.14 }); },
  armorUp: (t) => { for (let k = 0; k < 4; k++) { noise(t + k * 0.07, 0.05, { f: 1500 + k * 500, vol: 0.16 }); tone(196 * (1 + k * 0.25), t + k * 0.07, 0.07, { vol: 0.12, type: "triangle" }); } run(t + 0.3, ["C5", "G5", "C6"], 0.07, { vol: 0.12 }); },
  patch: (t) => run(t, ["C5", "E5"], 0.06, { vol: 0.07, type: "triangle" }),
  death: (t) => { run(t, ["B5", "G5", "E5", "C5", "A4", "F#4", "D4"], 0.09, { vol: 0.15 }); tone(300, t + 0.65, 0.7, { to: 40, vol: 0.18, type: "sawtooth", cut: 1200 }); },
  byte: (t) => { tone(1318, t, 0.05, { vol: 0.06 }); tone(1760, t + 0.045, 0.09, { vol: 0.06 }); },
  gem: (t) => run(t, ["E6", "G6", "C7"], 0.05, { vol: 0.07 }),
  pickup: (t) => run(t, ["G5", "C6", "E6"], 0.055, { vol: 0.09 }),
  floppy: (t) => run(t, ["C5", "E5", "G5", "C6", "G5", "C6", "E6"], 0.07, { vol: 0.12 }),
  weapon: (t) => { run(t, ["G4", "C5", "E5", "G5", "C6", "E6", "G6"], 0.08, { vol: 0.13 }); run(t, ["C4", "C4", "G4", "C5"], 0.14, { vol: 0.12, type: "triangle" }); },
  secret: (t) => run(t, ["F5", "E5", "C#5", "G4", "F#4", "D5", "F#5", "A5"], 0.075, { vol: 0.1, type: "triangle" }),
  checkpoint: (t) => run(t, ["C5", "G5", "E5", "C6"], 0.08, { vol: 0.12 }),
  switch: (t) => { tone(500, t, 0.05, { vol: 0.13 }); tone(750, t + 0.06, 0.09, { vol: 0.13 }); },
  gate: (t) => { noise(t, 0.4, { f: 400, vol: 0.18, type: "lowpass" }); tone(120, t, 0.4, { to: 220, vol: 0.12, type: "sawtooth", cut: 900 }); },
  door: (t) => { tone(300, t, 0.22, { to: 130, vol: 0.12, type: "triangle" }); noise(t + 0.05, 0.12, { f: 700, vol: 0.09 }); },
  fall: (t) => tone(900, t, 0.4, { to: 120, vol: 0.13, type: "triangle" }),
  splash: (t) => noise(t, 0.4, { f: 900, to: 2600, vol: 0.24 }),
  enemyShoot: (t) => tone(620, t, 0.12, { to: 240, vol: 0.09, type: "sawtooth", cut: 2400 }),
  aim: (t) => tone(300, t, 0.34, { to: 900, vol: 0.035, type: "triangle" }),
  mail: (t) => { noise(t, 0.1, { f: 2400, vol: 0.1 }); tone(700, t, 0.08, { to: 1000, vol: 0.05 }); },
  flame: (t) => noise(t, 0.16, { f: 900, to: 400, vol: 0.12 }),
  alert: (t) => run(t, ["A5", "A5"], 0.07, { vol: 0.08, len: 0.05 }),
  ding: (t) => { tone(1568, t, 0.3, { vol: 0.08, type: "triangle" }); tone(2093, t + 0.09, 0.32, { vol: 0.08, type: "triangle" }); },
  zap: (t) => noise(t, 0.2, { f: 5200, to: 2400, vol: 0.13, q: 3 }),
  glitch: (t) => { for (let k = 0; k < 6; k++) tone(200 + Math.random() * 2400, t + k * 0.028, 0.03, { vol: 0.07 }); },
  stomp: (t) => { noise(t, 0.2, { f: 420, to: 80, vol: 0.3, type: "lowpass" }); tone(90, t, 0.18, { to: 40, vol: 0.24, type: "triangle" }); },
  crusher: (t) => { noise(t, 0.12, { f: 500, vol: 0.16, type: "lowpass" }); tone(80, t, 0.12, { to: 50, vol: 0.15, type: "triangle" }); },
  fuse: (t) => { for (let k = 0; k < 6; k++) tone(1200 + k * 90, t + k * 0.13, 0.04, { vol: 0.06 }); },
  ambush: (t) => { run(t, ["E4", "Bb4", "E4", "Bb4"], 0.11, { vol: 0.13, type: "sawtooth", cut: 2600 }); },
  siren: (t) => { for (let k = 0; k < 4; k++) { tone(520, t + k * 0.42, 0.22, { to: 880, vol: 0.13, type: "sawtooth", cut: 3000 }); tone(880, t + 0.21 + k * 0.42, 0.21, { to: 520, vol: 0.13, type: "sawtooth", cut: 3000 }); } },
  bossWarn: (t) => tone(180, t, 0.3, { to: 420, vol: 0.13, type: "sawtooth", cut: 1800 }),
  bossLaugh: (t) => { for (let k = 0; k < 5; k++) tone(260 - k * 22, t + k * 0.1, 0.08, { to: 180 - k * 14, vol: 0.14, type: "sawtooth", cut: 1600 }); },
  bossIntro: (t) => { run(t, ["A2", "A2", "Bb2", "A2"], 0.3, { vol: 0.26, type: "sawtooth", cut: 900, len: 0.4 }); noise(t, 1.2, { f: 120, to: 1400, vol: 0.12 }); },
  bossHit: (t) => { noise(t, 0.05, { f: 1500, vol: 0.13 }); tone(240, t, 0.06, { to: 130, vol: 0.11 }); },
  phase: (t) => { noise(t, 0.7, { f: 300, to: 3000, vol: 0.24 }); tone(90, t, 0.7, { to: 500, vol: 0.2, type: "sawtooth", cut: 1600 }); },
  points: (t) => tone(1400, t, 0.03, { vol: 0.04 }),
  ui_move: (t) => tone(660, t, 0.035, { vol: 0.06 }),
  ui_ok: (t) => run(t, ["E5", "B5"], 0.05, { vol: 0.1 }),
  ui_back: (t) => run(t, ["B4", "E4"], 0.05, { vol: 0.09 }),
  ui_no: (t) => tone(150, t, 0.16, { vol: 0.13, to: 110 }),
  buy: (t) => run(t, ["C5", "E5", "G5", "B5", "C6"], 0.055, { vol: 0.12 }),
  type: (t) => tone(500 + Math.random() * 160, t, 0.022, { vol: 0.045 }),
  type_low: (t) => tone(210 + Math.random() * 60, t, 0.03, { vol: 0.07, type: "sawtooth", cut: 1400 }),
  step: (t) => tone(330, t, 0.05, { to: 420, vol: 0.06, type: "triangle" }),
  unlock: (t) => run(t, ["G5", "B5", "D6", "G6"], 0.08, { vol: 0.11, type: "triangle" }),
  warp: (t) => { for (let k = 0; k < 12; k++) tone(200 + k * 110, t + k * 0.05, 0.1, { to: 400 + k * 160, vol: 0.09, type: "triangle" }); noise(t, 0.8, { f: 400, to: 4000, vol: 0.12 }); },
  levelComplete: (t) => { run(t, ["G4", "C5", "E5", "G5", "E5", "G5", "C6"], 0.11, { vol: 0.15 }); run(t, ["C3", "G3", "C4"], 0.24, { vol: 0.2, type: "triangle" }); },
  bossDefeat: (t) => { run(t, ["C5", "C5", "C5", "F5", "A5", "C6", "A5", "C6", "F6"], 0.13, { vol: 0.15 }); run(t, ["F3", "C4", "F3", "C4", "F4"], 0.24, { vol: 0.2, type: "triangle" }); },
  evolve: (t) => { for (let k = 0; k < 20; k++) tone(hz(60 + [0, 4, 7, 12][k % 4] + Math.floor(k / 4) * 3), t + k * 0.075, 0.14, { vol: 0.1 }); noise(t + 1.4, 0.8, { f: 800, to: 5000, vol: 0.2 }); },
  // The evolution film. k is the step of a series, so ticks and letters climb
  evoFind: (t) => { run(t, ["E5", "G#5", "B5", "E6", "G#6", "B6"], 0.07, { vol: 0.09, type: "triangle", len: 0.3 }); noise(t, 0.6, { f: 3000, to: 7000, vol: 0.06 }); },
  evoCharge: (t) => { tone(55, t, 1.9, { to: 440, vol: 0.13, type: "sawtooth", cut: 1500, curve: 0.98 }); tone(82, t, 1.9, { to: 665, vol: 0.08, type: "square", cut: 1300, curve: 0.98 }); noise(t, 1.9, { f: 240, to: 5200, vol: 0.1 }); },
  evoTick: (t, k = 0) => { const n = 62 + [0, 2, 4, 7, 9][Math.floor(k) % 5] + Math.floor(k / 5) * 12; tone(hz(n), t, 0.12, { vol: 0.1 }); tone(hz(n + 12), t + 0.03, 0.16, { vol: 0.05, type: "triangle" }); },
  evoGather: (t) => { for (let k = 0; k < 14; k++) tone(1900 - k * 60, t + k * 0.045, 0.08, { to: 400 + k * 70, vol: 0.05, type: "triangle" }); noise(t, 0.75, { f: 6000, to: 500, vol: 0.13 }); },
  evoCrack: (t, k = 0) => { noise(t, 0.09, { f: 4200, vol: 0.24, q: 1.5 }); noise(t + 0.05, 0.16, { f: 1700 + k * 200, vol: 0.16 }); tone(130 + k * 24, t, 0.22, { to: 60, vol: 0.2, type: "triangle" }); },
  evoEyes: (t) => { noise(t, 0.22, { f: 900, to: 6500, vol: 0.18 }); tone(1760, t + 0.18, 0.7, { vol: 0.07, type: "triangle", vib: 14 }); tone(2637, t + 0.2, 0.7, { vol: 0.05, type: "triangle", vib: 18 }); },
  evoCrown: (t) => { for (const [k, n] of ["C5", "E5", "G5", "B5", "D6"].entries()) tone(hz(noteNumber(n)), t + k * 0.06, 1 - k * 0.06, { vol: 0.055, type: "triangle", vib: 4 }); },
  evoBurst: (t) => { noise(t, 1.5, { f: 3200, to: 50, vol: 0.6, type: "lowpass" }); tone(110, t, 1.2, { to: 26, vol: 0.42, type: "triangle" }); for (const n of ["C4", "G4", "C5", "E5", "G5"]) tone(hz(noteNumber(n)), t + 0.05, 1.3, { vol: 0.055, type: "sawtooth", cut: 3200 }); noise(t + 0.1, 1.4, { f: 7000, to: 2500, vol: 0.07 }); },
  evoLetter: (t, k = 0) => { noise(t, 0.09, { f: 700, to: 140, vol: 0.26, type: "lowpass" }); tone(hz(48 + [0, 4, 7, 12, 16, 19, 24, 28][Math.floor(k) % 8]), t, 0.13, { vol: 0.13 }); },
  gameOver: (t) => { tone(98, t, 1.2, { vol: 0.2 }); tone(104, t, 1.2, { vol: 0.14 }); },
};
export const SFX_NAMES = Object.keys(SFX), SONG_NAMES = Object.keys(SONGS);
export function sfx(name, vol = 1, step) {
  if (!ctx || ctx.state !== "running" || settings.muted || !settings.sfx || !(name in SFX)) return;
  const t = ctx.currentTime, gap = name === "byte" || name === "hit" || name === "bossHit" ? 0.045 : 0.025;
  if (t - (last[name] ?? -1) < gap) return;
  last[name] = t;
  const buf = files.get(`sfx/${name}`);
  if (buf) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf; g.gain.value = vol; s.connect(g); g.connect(sfxBus); s.start(); return; }
  SFX[name](t + 0.002, step);
}

// ---------------------------------------------------------------- Music
export function playMusic(name, { rate = 1 } = {}) {
  music.rate = rate;
  if (music.want === name && (music.song || music.source || !ctx)) return;
  music.want = name;
  if (ctx) start(name);
}
export function stopMusic(fade = 0.25) { music.want = null; halt(fade); }
function halt(fade = 0.15) {
  clearInterval(music.timer); music.timer = 0; music.song = null;
  const { gain: g, source: s } = music;
  if (g) { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(0, ctx.currentTime, fade / 3); setTimeout(() => { g.disconnect(); try { s?.stop(); } catch { /* not started */ } }, fade * 1000 + 300); }
  music.gain = music.source = null;
}
function start(name) {
  halt();
  if (!name) return;
  music.gain = ctx.createGain(); music.gain.connect(musicBus);
  const buf = files.get(`music/${name}`);
  if (buf) { const s = (music.source = ctx.createBufferSource()); s.buffer = buf; s.loop = true; s.connect(music.gain); s.start(); return; }
  if (!SONGS[name]) return;
  music.song = songs[name] ??= compile(SONGS[name]);
  music.step = 0; music.next = ctx.currentTime + 0.08;
  music.timer = setInterval(schedule, 45);
}
function schedule() {
  const s = music.song;
  if (!s || ctx.state !== "running") return;
  if (music.next < ctx.currentTime - 0.3) music.next = ctx.currentTime + 0.05; // back from a hidden tab
  while (music.next < ctx.currentTime + 0.16) { stepSong(s, music.step, music.next); music.next += 60 / (s.bpm * music.rate) / 4; music.step = (music.step + 1) % s.steps; }
}
const DRUMS = {
  pop: { k: "x.......x.x.....", s: "....x.......x...", h: "x.x.x.x.x.x.x.x." }, dance: { k: "x...x...x...x...", s: "....x.......x..x", h: "..x...x...x...xx" },
  rock: { k: "x..x..x.x..x..x.", s: "....x.......x.x.", h: "xxx.xxx.xxx.xxx." }, groove: { k: "x.....x...x.....", s: "....x..x....x...", h: "x.xxx.x.x.xxx.x." }, soft: { k: "x.......x.......", s: "", h: "....x.......x..." }, none: { k: "", s: "", h: "" },
};
const BASS = { root: "0.......0.....2.", walk: "0...2...1...2...", bounce: "0..80...2..82...", pump: "0.8.0.8.0.8.2.8.", gallop: "0.000.000.002.20" };
const ARP = { up: "0.1.2.1.0.1.2.1.", roll: "0123210101232101", fast: "0120120120120120", sparkle: "2...1...0...1.2.", none: "" };
function stepSong(s, n, t) {
  const bus = music.gain, beat = 60 / (s.bpm * music.rate) / 4, c = s.chords[Math.floor(n / 16)], q = n % 16, v = s.vol, L = s.lead[n];
  if (L) { const len = L.len * beat; tone(hz(L.n), t, len * 0.92, { type: s.wave, vol: (s.wave === "triangle" ? 0.26 : 0.115) * v, bus, cut: s.wave === "sawtooth" ? 3600 : 6500, vib: L.len >= 4 ? 5 : 0 }); if (s.wave !== "triangle") tone(hz(L.n), t + beat * 1.5, len * 0.7, { type: s.wave, vol: 0.028 * v, bus, cut: 2600 }); }
  const b = BASS[s.bass][q];
  if (b !== "." && b !== undefined) tone(hz(b === "8" ? c[0] + 12 : c[+b] ?? c[0]), t, beat * (s.bass === "root" ? 5 : 1.7), { type: "triangle", vol: 0.27 * v, bus });
  const a = ARP[s.arp][q];
  if (a && a !== ".") tone(hz((c[+a] ?? c[0] + 12) + 24), t, beat * (s.arp === "sparkle" ? 3 : 0.9), { type: s.arp === "sparkle" ? "triangle" : "square", vol: (s.arp === "sparkle" ? 0.09 : 0.034) * v, bus, cut: 4200 });
  const d = DRUMS[s.drums];
  if (d.k[q] === "x") tone(150, t, 0.11, { type: "triangle", to: 42, vol: 0.42 * v, bus });
  if (d.s[q] === "x" || (n % 64 === 62 && d.s)) { noise(t, 0.12, { f: 2000, vol: 0.17 * v, bus, q: 0.5 }); tone(210, t, 0.06, { type: "triangle", to: 120, vol: 0.16 * v, bus }); }
  if (d.h[q] === "x") noise(t, 0.035, { f: 8000, vol: 0.055 * v, bus, type: "highpass" });
}
