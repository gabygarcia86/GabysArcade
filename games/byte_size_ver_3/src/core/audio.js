/*
 * All sound, made with the Web Audio API: a synthesizer band for the music (lead, second voice, pad,
 * bass, arpeggio, drums, echo) and one function per effect. Files listed in audio/tracks.js replace
 * them; a file that's missing or broken only logs a warning and the built-in sound plays instead.
 *
 * Safari rules this file follows: the audio session is "playback" so the silent switch doesn't mute
 * the game, sound starts inside a gesture, the gesture listeners stay on for good, and any state
 * other than "running" (also "interrupted") is resumed on the next tap or when the page comes back.
 */
import { SONGS, compile, noteNumber } from "./songs.js";
import { settings, storeSettings } from "./storage.js";
import { FILES } from "../../audio/tracks.js";

const hz = (n) => 440 * 2 ** ((n - 69) / 12), BASE = new URL("../../audio/", import.meta.url);
let ctx = null, master, musicBus, sfxBus, duck, echoIn, noiseBuf, pulse, out = null;
const songs = {}, files = new Map(), last = {};
const music = { want: null, song: null, step: 0, next: 0, timer: 0, gain: null, echo: null, source: null, rate: 1 };

export function initAudio() {
  const go = () => { if (ensure()) wake(); };
  // iPhones don't count pointerdown from a finger as a gesture, so touchend and click are here too
  for (const type of ["pointerdown", "touchend", "click", "keydown"]) window.addEventListener(type, go, { capture: true, passive: true });
  document.addEventListener("visibilitychange", () => { if (document.hidden) ctx?.suspend?.().catch(() => {}); else if (ctx) ctx.resume().catch(() => {}); });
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
  // One small echo for effects that should sound like a big room
  echoIn = ctx.createGain(); echoIn.gain.value = 0.35;
  const d1 = ctx.createDelay(1), fb = ctx.createGain(), lp = ctx.createBiquadFilter(); d1.delayTime.value = 0.17; fb.gain.value = 0.38; lp.frequency.value = 2600;
  echoIn.connect(d1); d1.connect(lp); lp.connect(fb); fb.connect(d1); lp.connect(sfxBus);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // A narrow pulse wave: brighter than a square, the voice of the series
  const re = new Float32Array(32), im = new Float32Array(32); for (let k = 1; k < 32; k++) re[k] = (2 / (k * Math.PI)) * Math.sin(Math.PI * k * 0.27); pulse = ctx.createPeriodicWave(re, im);
  volumes(true);
  for (const [name, file] of Object.entries(FILES.sfx || {})) loadFile(`sfx/${name}`, file);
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
  if (files.has(key)) return; files.set(key, null);
  try {
    const r = await fetch(new URL(file, BASE));
    if (!r.ok) throw new Error(r.status);
    files.set(key, await ctx.decodeAudioData(await r.arrayBuffer()));
    if (key === `music/${music.want}`) start(music.want);
  } catch (e) { console.warn(`Byte Size 3: audio/${file} could not be used (${e.message}). The built-in sound plays instead.`); }
}
export function volumes(now) {
  if (!ctx) return;
  const t = ctx.currentTime, k = now ? 0.001 : 0.04;
  master.gain.setTargetAtTime(settings.muted ? 0 : 0.9, t, k); musicBus.gain.setTargetAtTime(settings.music * 0.5, t, k); sfxBus.gain.setTargetAtTime(settings.sfx * 0.8, t, k);
}
export function setMuted(m) { settings.muted = m; storeSettings(); volumes(); }
// The pause screen keeps its clicks but silences the music. Only Resume brings it back
export function hush(on) { if (ctx) duck.gain.setTargetAtTime(on ? 0 : 1, ctx.currentTime, 0.08); hushed = on; }
let hushed = false;
export const audioState = () => ({ state: ctx?.state || "none", song: music.want, session: navigator.audioSession?.type, muted: settings.muted, hushed });

// ---------------------------------------------------------------- Building blocks
function tone(f, at, len, { type = "pulse", vol = 0.2, to, attack = 0.004, bus = out || sfxBus, curve = 1, cut, cutTo, detune = 0, vib = 0, hold = 0.45 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  if (type === "pulse") o.setPeriodicWave(pulse); else o.type = type === "saw" ? "sawtooth" : type;
  o.frequency.setValueAtTime(f, at); o.detune.value = detune;
  if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + len * curve);
  if (vib) { const l = ctx.createOscillator(), q = ctx.createGain(); l.frequency.value = 6; q.gain.value = vib; l.connect(q); q.connect(o.frequency); l.start(at + 0.12); l.stop(at + len + 0.05); }
  g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + attack); g.gain.setValueAtTime(vol, at + Math.max(attack, len * hold)); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  let n = o;
  if (cut) { const q = ctx.createBiquadFilter(); q.type = "lowpass"; q.frequency.setValueAtTime(cut, at); if (cutTo) q.frequency.exponentialRampToValueAtTime(cutTo, at + len); o.connect(q); n = q; }
  n.connect(g); g.connect(bus); o.start(at); o.stop(at + len + 0.03);
}
function noise(at, len, { vol = 0.2, type = "bandpass", f = 1500, to, q = 0.8, bus = out || sfxBus, attack = 0 } = {}) {
  const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true; b.type = type; b.frequency.setValueAtTime(f, at); b.Q.value = q;
  if (to) b.frequency.exponentialRampToValueAtTime(to, at + len);
  if (attack) { g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + attack); } else g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  s.connect(b); b.connect(g); g.connect(bus); s.start(at, Math.random() * 0.6); s.stop(at + len + 0.03);
}
// A bell: two sine waves whose upper one fades sooner
const bell = (n, t, len, vol) => { const f = typeof n === "string" ? hz(noteNumber(n)) : hz(n); tone(f, t, len, { type: "sine", vol, hold: 0.05 }); tone(f * 2.76, t, len * 0.5, { type: "sine", vol: vol * 0.35, hold: 0.02 }); tone(f, t, len * 0.8, { type: "sine", vol: vol * 0.4, bus: echoIn, hold: 0.05 }); };
const thump = (t, f, len, vol) => { tone(f, t, len, { type: "sine", to: f * 0.3, vol, hold: 0.1 }); noise(t, len * 0.8, { f: f * 7, to: f, vol: vol * 0.7, type: "lowpass" }); };
const run = (t, notes, gap, o) => notes.forEach((n, k) => tone(hz(noteNumber(n)), t + k * gap, o?.len || gap * 1.5, { vol: 0.16, ...o }));
// A flutter of low, short buzzes, never quite the same. It's exactly what it sounds like
const rasp = (t, len, { f = 110, to = 90, rate = 28, vol = 0.22, cut = 760, wild = 0.22 } = {}) => { for (let a = 0; a < len;) { const p = a / len, h = (f + (to - f) * p) * (1 + (Math.random() - 0.5) * wild), g = (1 / rate) * (0.75 + Math.random() * 0.5); tone(h, t + a, g * 1.05, { type: "saw", to: h * 0.72, vol: vol * (1 - p * 0.35), cut, hold: 0.3 }); a += g; } noise(t, len, { f: cut * 0.7, vol: vol * 0.3, type: "lowpass" }); };
const chime = (t, notes, gap, vol, len = 0.5) => notes.forEach((n, k) => bell(n, t + k * gap, len, vol));

// ---------------------------------------------------------------- Effects, by the folder their files go in
const SFX = {
  // player/
  step: (t) => noise(t, 0.035, { f: 900 + Math.random() * 500, vol: 0.05 }),
  jump: (t) => { tone(230, t, 0.17, { to: 610, vol: 0.13 }); noise(t, 0.08, { f: 1200, to: 3000, vol: 0.04 }); },
  double: (t) => { tone(420, t, 0.15, { to: 980, vol: 0.12 }); tone(840, t + 0.04, 0.14, { to: 1700, vol: 0.05, type: "triangle" }); },
  land: (t) => { noise(t, 0.07, { f: 300, vol: 0.14, type: "lowpass" }); tone(120, t, 0.06, { to: 60, vol: 0.12, type: "sine" }); },
  bump: (t) => tone(160, t, 0.07, { to: 90, vol: 0.12, type: "triangle" }),
  dash: (t) => { noise(t, 0.24, { f: 700, to: 4200, vol: 0.2, q: 1.2 }); tone(300, t, 0.18, { to: 900, vol: 0.07, type: "saw", cut: 2200 }); },
  slam: (t) => { thump(t, 120, 0.4, 0.5); noise(t, 0.35, { f: 2600, to: 160, vol: 0.2 }); },
  hurt: (t) => { tone(440, t, 0.26, { to: 110, vol: 0.2, type: "saw", cut: 2600 }); noise(t, 0.1, { f: 900, vol: 0.14 }); },
  shield: (t) => { tone(720, t, 0.2, { to: 330, vol: 0.13, type: "triangle" }); noise(t, 0.16, { f: 3000, to: 1200, vol: 0.18 }); bell("C5", t, 0.4, 0.09); },
  resist: (t) => { bell("G5", t, 0.3, 0.08); bell("D6", t + 0.05, 0.3, 0.06); },
  shieldUp: (t) => { for (let k = 0; k < 4; k++) { noise(t + k * 0.07, 0.05, { f: 1500 + k * 500, vol: 0.14 }); tone(196 * (1 + k * 0.25), t + k * 0.07, 0.07, { vol: 0.12, type: "triangle" }); } chime(t + 0.3, ["C5", "G5", "C6"], 0.07, 0.12); },
  death: (t) => { run(t, ["B5", "G5", "E5", "C5", "A4", "F#4", "D4"], 0.09, { vol: 0.15 }); tone(300, t + 0.65, 0.7, { to: 40, vol: 0.18, type: "saw", cut: 1200 }); },
  fall: (t) => tone(950, t, 0.42, { to: 120, vol: 0.12, type: "triangle" }),
  splash: (t) => { noise(t, 0.4, { f: 700, to: 2800, vol: 0.24 }); tone(300, t, 0.2, { to: 90, vol: 0.1, type: "sine" }); },
  shot_blaster: (t) => { tone(920, t, 0.1, { to: 330, vol: 0.1 }); noise(t, 0.03, { f: 4600, vol: 0.05 }); },
  empty: (t) => { tone(150, t, 0.06, { vol: 0.09 }); tone(120, t + 0.07, 0.07, { vol: 0.09 }); },
  swap: (t) => run(t, ["E5", "A5"], 0.045, { vol: 0.08 }),
  locked_gun: (t) => { noise(t, 0.12, { f: 1000, vol: 0.12, q: 4 }); tone(180, t, 0.2, { to: 120, vol: 0.12 }); },
  // The five guns
  shot_rapid: (t) => { tone(1500 + Math.random() * 200, t, 0.055, { to: 800, vol: 0.055, type: "square" }); noise(t, 0.02, { f: 6000, vol: 0.04 }); },
  shot_spread: (t) => { thump(t, 190, 0.18, 0.24); for (let k = 0; k < 4; k++) tone(700 + k * 170, t + k * 0.008, 0.1, { to: 260, vol: 0.045 }); noise(t, 0.16, { f: 2600, to: 500, vol: 0.18 }); },
  charge_up: (t) => { tone(110, t, 0.75, { to: 660, vol: 0.09, type: "saw", cut: 900, cutTo: 4200 }); tone(220, t, 0.75, { to: 1320, vol: 0.04, type: "sine" }); },
  charge_full: (t) => { bell("A5", t, 0.3, 0.09); tone(1320, t, 0.2, { vol: 0.04, vib: 40 }); },
  shot_pulse: (t) => { tone(880, t, 0.42, { to: 110, vol: 0.15, type: "saw", cut: 5000, cutTo: 700 }); thump(t, 150, 0.4, 0.4); noise(t, 0.35, { f: 4000, to: 400, vol: 0.17 }); chime(t + 0.02, ["A5", "E6"], 0.04, 0.05, 0.4); },
  shot_firewall: (t) => { noise(t, 0.7, { f: 300, to: 1900, vol: 0.3, attack: 0.08 }); noise(t + 0.1, 0.6, { f: 700, to: 200, vol: 0.26, type: "lowpass" }); tone(70, t, 0.6, { to: 190, vol: 0.18, type: "saw", cut: 700 }); },
  wallHit: (t) => { noise(t, 0.05, { f: 1900, vol: 0.06 }); tone(500, t, 0.04, { to: 300, vol: 0.035 }); },
  hover: (t) => noise(t, 0.25, { f: 900, to: 1500, vol: 0.05, attack: 0.05 }),
  flip: (t) => { noise(t, 0.3, { f: 600, to: 5000, vol: 0.14 }); run(t, ["C5", "G5", "D6"], 0.05, { vol: 0.09, type: "triangle" }); },
  portal: (t) => { chime(t, ["C5", "G5", "C6", "G6"], 0.07, 0.1, 0.9); noise(t, 0.9, { f: 500, to: 3000, vol: 0.1, attack: 0.3 }); },
  laserOn: (t) => { tone(1900, t, 0.16, { to: 1300, vol: 0.05, type: "saw", cut: 5200 }); tone(95, t, 0.2, { vol: 0.07, type: "saw", cut: 800 }); },
  steal: (t) => { run(t, ["E6", "C6", "A5", "F5"], 0.05, { vol: 0.09 }); },
  countdown: (t) => { tone(740, t, 0.08, { vol: 0.1, type: "square", cut: 3000 }); },
  powerOn: (t) => { thump(t, 60, 0.5, 0.4); tone(50, t + 0.1, 2.2, { to: 180, vol: 0.14, type: "saw", cut: 500, cutTo: 1800 }); noise(t + 0.2, 2, { f: 200, to: 2600, vol: 0.07, attack: 1.2 }); bell("E6", t + 0.05, 0.6, 0.12); },
  powerOff: (t) => { tone(620, t, 1.5, { to: 28, vol: 0.24, type: "saw", cut: 2400, cutTo: 200 }); noise(t, 1.2, { f: 2600, to: 90, vol: 0.16 }); thump(t + 1.35, 70, 0.5, 0.45); },
  crowd: (t) => { for (let k = 0; k < 14; k++) { const a = t + Math.random() * 1.2; tone(300 + Math.random() * 500, a, 0.3, { to: 500 + Math.random() * 600, vol: 0.03, type: "triangle", vib: 12 }); } noise(t, 1.6, { f: 1400, vol: 0.05, attack: 0.4, q: 0.4 }); },
  sneeze: (t) => { noise(t, 0.35, { f: 900, to: 2200, vol: 0.1, attack: 0.3 }); noise(t + 0.38, 0.22, { f: 3400, to: 700, vol: 0.3 }); tone(500, t + 0.38, 0.18, { to: 190, vol: 0.12, type: "saw", cut: 2600 }); },
  // enemies/
  hit: (t) => { noise(t, 0.05, { f: 2600, vol: 0.12 }); tone(340, t, 0.05, { to: 200, vol: 0.08 }); },
  clank: (t) => { bell(91, t, 0.12, 0.05); bell(98, t + 0.01, 0.1, 0.04); },
  kill: (t) => { noise(t, 0.2, { f: 1800, to: 220, vol: 0.2 }); tone(540, t, 0.18, { to: 90, vol: 0.13 }); tone(880, t + 0.05, 0.12, { to: 1500, vol: 0.05, type: "triangle" }); },
  stompFoe: (t) => { tone(200, t, 0.14, { to: 520, vol: 0.15, type: "triangle" }); noise(t, 0.06, { f: 600, vol: 0.14 }); },
  spot: (t) => run(t, ["E5", "A5"], 0.06, { vol: 0.05, len: 0.06 }),
  warn: (t) => run(t, ["A5", "A5"], 0.07, { vol: 0.07, len: 0.05 }),
  spit: (t) => tone(620, t, 0.13, { to: 230, vol: 0.09, type: "saw", cut: 2400 }),
  throw: (t) => { noise(t, 0.12, { f: 900, to: 2600, vol: 0.1 }); tone(400, t, 0.12, { to: 700, vol: 0.06, type: "triangle" }); },
  beam: (t) => { tone(1500, t, 0.34, { to: 1200, vol: 0.06, type: "saw", cut: 5000 }); tone(90, t, 0.34, { vol: 0.12, type: "saw", cut: 700 }); },
  popup: (t) => { tone(1568, t, 0.09, { vol: 0.07 }); tone(1175, t + 0.08, 0.12, { vol: 0.07 }); },
  charge: (t) => tone(220, t, 0.4, { to: 900, vol: 0.07, type: "triangle" }),
  whoosh: (t) => noise(t, 0.28, { f: 500, to: 2400, vol: 0.16, q: 1.4 }),
  dig: (t) => noise(t, 0.3, { f: 380, to: 160, vol: 0.24, type: "lowpass" }),
  blink: (t) => { for (let k = 0; k < 5; k++) tone(300 + Math.random() * 2200, t + k * 0.026, 0.03, { vol: 0.06, type: "square" }); },
  neigh: (t) => { tone(700, t, 0.5, { to: 340, vol: 0.12, type: "saw", cut: 2600, vib: 46 }); },
  roar: (t) => { tone(150, t, 0.6, { to: 60, vol: 0.2, type: "saw", cut: 1100, vib: 18 }); noise(t, 0.5, { f: 500, to: 200, vol: 0.14 }); },
  spawn: (t) => { tone(180, t, 0.24, { to: 520, vol: 0.09 }); noise(t, 0.16, { f: 1600, vol: 0.08 }); },
  // bosses/
  bossIntro: (t) => { run(t, ["A2", "A2", "Bb2", "A2", "E3", "A2"], 0.34, { vol: 0.24, type: "saw", cut: 900, len: 0.5 }); noise(t, 2, { f: 120, to: 1600, vol: 0.12, attack: 1 }); },
  bossRoar: (t) => { tone(110, t, 1.1, { to: 44, vol: 0.32, type: "saw", cut: 1500, vib: 22 }); tone(165, t, 1, { to: 60, vol: 0.18, type: "square", cut: 1000 }); noise(t, 0.9, { f: 900, to: 160, vol: 0.28 }); },
  bossWarn: (t) => { tone(180, t, 0.3, { to: 440, vol: 0.12, type: "saw", cut: 1800 }); run(t, ["A5", "A5"], 0.09, { vol: 0.06, len: 0.06 }); },
  bossBeam: (t) => { tone(70, t, 0.8, { vol: 0.2, type: "saw", cut: 1200 }); tone(1400, t, 0.7, { to: 900, vol: 0.06, type: "saw", cut: 6000 }); noise(t, 0.6, { f: 3000, vol: 0.08 }); },
  bossHit: (t) => { noise(t, 0.05, { f: 1500, vol: 0.13 }); tone(240, t, 0.06, { to: 130, vol: 0.11 }); },
  bossStun: (t) => { for (let k = 0; k < 6; k++) tone(700 + (k % 2) * 260, t + k * 0.09, 0.09, { vol: 0.07, type: "triangle" }); thump(t, 100, 0.3, 0.3); },
  bossPhase: (t) => { noise(t, 0.8, { f: 300, to: 3400, vol: 0.24 }); tone(80, t, 0.8, { to: 560, vol: 0.2, type: "saw", cut: 1800 }); thump(t + 0.75, 110, 0.5, 0.4); },
  bossDying: (t) => { for (let k = 0; k < 10; k++) { thump(t + k * 0.27 + Math.random() * 0.06, 90 + Math.random() * 60, 0.3, 0.3); } tone(500, t, 2.6, { to: 40, vol: 0.14, type: "saw", cut: 1600 }); },
  bossDead: (t) => { noise(t, 1.6, { f: 3000, to: 50, vol: 0.5, type: "lowpass" }); thump(t, 100, 1.1, 0.5); run(t + 0.35, ["C5", "C5", "C5", "F5", "A5", "C6", "A5", "C6", "F6"], 0.13, { vol: 0.14 }); run(t + 0.35, ["F3", "C4", "F3", "C4", "F4"], 0.24, { vol: 0.2, type: "triangle" }); },
  shieldHit: (t) => { bell(86, t, 0.2, 0.08); noise(t, 0.05, { f: 4000, vol: 0.08 }); },
  stomp: (t) => thump(t, 80, 0.4, 0.45),
  mail: (t) => { noise(t, 0.1, { f: 2400, vol: 0.1 }); tone(700, t, 0.08, { to: 1000, vol: 0.05 }); },
  notify: (t) => chime(t, ["E6", "C6"], 0.12, 0.13, 0.6),
  overload: (t) => { noise(t, 0.8, { f: 5000, to: 1600, vol: 0.2, q: 3 }); tone(120, t, 0.8, { to: 900, vol: 0.14, type: "saw", cut: 3000 }); },
  glitch: (t) => { for (let k = 0; k < 9; k++) tone(160 + Math.random() * 2600, t + k * 0.03, 0.035, { vol: 0.07, type: "square" }); noise(t, 0.2, { f: 3000, vol: 0.08 }); },
  // collectibles/
  byte: (t, k = 0) => { const n = 88 + Math.min(12, k); tone(hz(n), t, 0.05, { vol: 0.055 }); tone(hz(n + 5), t + 0.045, 0.1, { vol: 0.055, type: "triangle" }); },
  pickup: (t) => chime(t, ["G5", "C6", "E6"], 0.055, 0.1, 0.3),
  heart: (t) => chime(t, ["C5", "E5", "G5", "C6"], 0.06, 0.12, 0.4),
  floppy: (t) => { chime(t, ["C5", "E5", "G5", "C6", "G5", "C6", "E6", "G6"], 0.07, 0.13, 0.6); noise(t, 0.08, { f: 2400, vol: 0.12 }); },
  weapon: (t) => { run(t, ["G4", "C5", "E5", "G5", "C6", "E6", "G6"], 0.08, { vol: 0.12 }); run(t, ["C4", "C4", "G4", "C5"], 0.14, { vol: 0.14, type: "triangle" }); },
  life: (t) => run(t, ["E5", "G5", "E6", "C6", "D6", "G6"], 0.09, { vol: 0.12 }),
  secret: (t) => { run(t, ["F5", "E5", "C#5", "G4", "F#4", "D5", "F#5", "A5"], 0.08, { vol: 0.09, type: "triangle", len: 0.2 }); chime(t + 0.6, ["A5", "D6"], 0.1, 0.07); },
  combo: (t, k = 0) => bell(72 + Math.min(18, k * 2), t, 0.3, 0.08),
  // environment/
  crate: (t) => { noise(t, 0.16, { f: 1300, to: 360, vol: 0.22 }); tone(210, t, 0.08, { to: 90, vol: 0.12, type: "triangle" }); },
  crateHit: (t) => { noise(t, 0.05, { f: 900, vol: 0.14 }); tone(170, t, 0.05, { to: 120, vol: 0.1, type: "triangle" }); },
  fuse: (t) => { for (let k = 0; k < 6; k++) tone(1200 + k * 90, t + k * 0.13, 0.04, { vol: 0.06 }); },
  boom: (t) => { noise(t, 0.5, { f: 1300, to: 70, vol: 0.4, type: "lowpass" }); thump(t, 120, 0.4, 0.36); },
  bigBoom: (t) => { noise(t, 1.1, { f: 2200, to: 60, vol: 0.5, type: "lowpass" }); thump(t, 90, 0.9, 0.5); },
  wall: (t) => { noise(t, 0.6, { f: 700, to: 120, vol: 0.36, type: "lowpass" }); for (let k = 0; k < 4; k++) thump(t + k * 0.08, 110 - k * 12, 0.16, 0.2); },
  spring: (t) => { tone(180, t, 0.32, { to: 940, vol: 0.16, type: "triangle", vib: 30 }); tone(360, t, 0.26, { to: 1300, vol: 0.05 }); },
  click: (t) => { tone(500, t, 0.04, { vol: 0.12 }); noise(t, 0.02, { f: 3000, vol: 0.1 }); },
  button: (t) => { tone(500, t, 0.05, { vol: 0.12 }); tone(750, t + 0.06, 0.1, { vol: 0.12 }); },
  gate: (t) => { noise(t, 0.5, { f: 400, vol: 0.18, type: "lowpass" }); tone(110, t, 0.5, { to: 230, vol: 0.12, type: "saw", cut: 900 }); },
  locked: (t) => { tone(170, t, 0.08, { vol: 0.11 }); tone(150, t + 0.1, 0.12, { vol: 0.11 }); },
  tick: (t) => tone(1000, t, 0.03, { vol: 0.05, type: "square" }),
  vent: (t) => noise(t, 0.6, { f: 1500, to: 600, vol: 0.14 }),
  zap: (t) => { noise(t, 0.22, { f: 5200, to: 2400, vol: 0.13, q: 3 }); tone(100, t, 0.18, { vol: 0.08, type: "saw", cut: 3000 }); },
  crush: (t) => thump(t, 75, 0.24, 0.26),
  crumble: (t) => { noise(t, 0.35, { f: 600, to: 250, vol: 0.14 }); },
  checkpoint: (t) => chime(t, ["C5", "G5", "E5", "C6"], 0.09, 0.14, 0.7),
  warp: (t) => { for (let k = 0; k < 12; k++) tone(200 + k * 110, t + k * 0.05, 0.1, { to: 400 + k * 160, vol: 0.08, type: "triangle" }); noise(t, 0.8, { f: 400, to: 4000, vol: 0.12 }); },
  rise: (t) => { for (let k = 0; k < 4; k++) { tone(520, t + k * 0.42, 0.22, { to: 880, vol: 0.12, type: "saw", cut: 3000 }); tone(880, t + 0.21 + k * 0.42, 0.21, { to: 520, vol: 0.12, type: "saw", cut: 3000 }); } },
  ambush: (t) => { run(t, ["E4", "Bb4", "E4", "Bb4"], 0.11, { vol: 0.13, type: "saw", cut: 2600 }); },
  cleared: (t) => chime(t, ["D5", "G5", "B5", "D6"], 0.08, 0.12, 0.6),
  // ui/
  ui_move: (t) => tone(880, t, 0.03, { vol: 0.045, type: "triangle" }),
  ui_ok: (t) => { run(t, ["E5", "B5"], 0.05, { vol: 0.09 }); bell("E6", t + 0.05, 0.25, 0.04); },
  ui_back: (t) => run(t, ["B4", "E4"], 0.05, { vol: 0.09 }),
  ui_no: (t) => { tone(150, t, 0.16, { vol: 0.13, to: 110 }); },
  ui_open: (t) => { tone(400, t, 0.12, { to: 900, vol: 0.05, type: "triangle" }); noise(t, 0.08, { f: 2600, vol: 0.03 }); },
  buy: (t) => { noise(t, 0.05, { f: 5000, vol: 0.08 }); chime(t, ["C5", "E5", "G5", "B5", "C6"], 0.055, 0.12, 0.5); },
  unlock: (t) => chime(t, ["G5", "B5", "D6", "G6"], 0.08, 0.12, 0.6),
  walk: (t) => tone(330, t, 0.05, { to: 420, vol: 0.05, type: "triangle" }),
  levelUp: (t) => { run(t, ["C5", "E5", "G5", "C6", "E6"], 0.07, { vol: 0.12 }); chime(t + 0.36, ["G6"], 0, 0.12, 0.8); },
  stamp: (t) => { thump(t, 150, 0.2, 0.4); bell("C6", t, 0.5, 0.08); },
  // cinematics/
  type: (t) => tone(500 + Math.random() * 160, t, 0.022, { vol: 0.045 }),
  type_pip: (t) => tone(980 + Math.random() * 420, t, 0.03, { vol: 0.04, type: "triangle" }),
  type_low: (t) => tone(150 + Math.random() * 60, t, 0.045, { vol: 0.08, type: "saw", cut: 1200 }),
  levelComplete: (t) => { run(t, ["G4", "C5", "E5", "G5", "E5", "G5", "C6"], 0.11, { vol: 0.14 }); run(t, ["C3", "G3", "C4"], 0.24, { vol: 0.2, type: "triangle" }); chime(t + 0.7, ["C6", "E6", "G6"], 0.07, 0.08, 1); },
  gameOver: (t) => { tone(98, t, 1.2, { vol: 0.2 }); tone(104, t, 1.2, { vol: 0.14 }); },
  evoFind: (t) => { run(t, ["E5", "G#5", "B5", "E6", "G#6", "B6"], 0.07, { vol: 0.09, type: "triangle", len: 0.3 }); noise(t, 0.6, { f: 3000, to: 7000, vol: 0.06 }); },
  evoTick: (t, k = 0) => { const n = 62 + [0, 2, 4, 7, 9][Math.floor(k) % 5] + Math.floor(k / 5) * 12; tone(hz(n), t, 0.12, { vol: 0.1 }); tone(hz(n + 12), t + 0.03, 0.16, { vol: 0.05, type: "triangle" }); },
  evoEyes: (t) => { noise(t, 0.22, { f: 900, to: 6500, vol: 0.18 }); tone(1760, t + 0.18, 0.7, { vol: 0.07, type: "triangle", vib: 14 }); tone(2637, t + 0.2, 0.7, { vol: 0.05, type: "triangle", vib: 18 }); },
  evoCrown: (t) => ["C5", "E5", "G5", "B5", "D6"].forEach((n, k) => tone(hz(noteNumber(n)), t + k * 0.06, 1 - k * 0.06, { vol: 0.055, type: "triangle", vib: 4 })),
  evoCharge: (t) => { tone(55, t, 2.4, { to: 440, vol: 0.13, type: "saw", cut: 1500, curve: 0.98 }); tone(82, t, 2.4, { to: 665, vol: 0.08, cut: 1300, curve: 0.98 }); noise(t, 2.4, { f: 240, to: 5200, vol: 0.1, attack: 1.6 }); },
  evoGather: (t) => { for (let k = 0; k < 14; k++) tone(1900 - k * 60, t + k * 0.045, 0.08, { to: 400 + k * 70, vol: 0.05, type: "triangle" }); noise(t, 0.75, { f: 6000, to: 500, vol: 0.13 }); },
  evoCrack: (t, k = 0) => { noise(t, 0.09, { f: 4200, vol: 0.24, q: 1.5 }); noise(t + 0.05, 0.16, { f: 1700 + k * 200, vol: 0.16 }); tone(130 + k * 24, t, 0.22, { to: 60, vol: 0.2, type: "triangle" }); },
  evoBurst: (t) => { noise(t, 1.5, { f: 3200, to: 50, vol: 0.55, type: "lowpass" }); thump(t, 110, 1.2, 0.5); for (const n of ["C4", "G4", "C5", "E5", "G5"]) tone(hz(noteNumber(n)), t + 0.05, 1.4, { vol: 0.055, type: "saw", cut: 3200 }); chime(t + 0.1, ["C6", "E6", "G6", "C6"], 0.09, 0.08, 1.2); },
  evoLetter: (t, k = 0) => { noise(t, 0.09, { f: 700, to: 140, vol: 0.26, type: "lowpass" }); tone(hz(48 + [0, 4, 7, 12, 16, 19, 24, 28][Math.floor(k) % 8]), t, 0.13, { vol: 0.13 }); },
  boot: (t) => { chime(t, ["D5", "A5", "F#5", "D6"], 0.16, 0.14, 1.4); for (const n of ["D3", "A3", "F#4"]) tone(hz(noteNumber(n)), t, 1.8, { vol: 0.06, type: "saw", cut: 700, cutTo: 2600, attack: 0.3 }); },
  // gags/: what Byte does when he's poked in the main menu
  toot: (t) => rasp(t, 0.42, { f: 130, to: 92, rate: 30 }),
  toot_squeak: (t) => { rasp(t, 0.5, { f: 330, to: 560, rate: 44, vol: 0.11, cut: 2600 }); rasp(t + 0.5, 0.12, { f: 600, to: 420, rate: 40, vol: 0.08, cut: 2600 }); },
  toot_long: (t) => { rasp(t, 0.9, { f: 112, to: 84, rate: 24, vol: 0.24 }); rasp(t + 0.92, 0.5, { f: 90, to: 150, rate: 17, vol: 0.2 }); rasp(t + 1.5, 0.16, { f: 170, to: 120, rate: 34, vol: 0.14 }); },
  toot_tiny: (t) => rasp(t, 0.13, { f: 250, to: 300, rate: 46, vol: 0.1, cut: 1900 }),
  toot_note: (t, k = 60) => { rasp(t, 0.2, { f: hz(k), to: hz(k), rate: 40, vol: 0.17, cut: 1500, wild: 0 }); tone(hz(k), t, 0.2, { vol: 0.07, type: "triangle", vib: 9 }); },
  hiss: (t) => { noise(t, 1.7, { f: 5200, to: 3000, vol: 0.09, attack: 0.2, q: 2 }); rasp(t + 1.55, 0.1, { f: 280, to: 330, rate: 40, vol: 0.05, cut: 1600 }); },
  strain: (t) => { for (let k = 0; k < 3; k++) tone(170 + k * 34, t + k * 0.3, 0.27, { to: 205 + k * 42, vol: 0.08, type: "saw", cut: 1000 + k * 240, vib: 24 }); },
  jet: (t) => { noise(t, 1.5, { f: 260, to: 1500, vol: 0.34, type: "lowpass" }); rasp(t, 1.3, { f: 120, to: 230, rate: 34, vol: 0.2, cut: 1300 }); },
  inflate: (t, k = 0) => { noise(t, 0.4, { f: 700 + k * 260, to: 1700 + k * 420, vol: 0.13, attack: 0.1 }); tone(180 + k * 60, t, 0.4, { to: 320 + k * 110, vol: 0.09, type: "triangle", vib: 34 }); },
  deflate: (t) => { for (let k = 0; k < 7; k++) rasp(t + k * 0.36, 0.38, { f: 300 + (k % 2 ? 130 : 0) - k * 18, to: 420 - (k % 2 ? 190 : 0) - k * 18, rate: 42, vol: 0.12, cut: 2300 }); noise(t, 2.6, { f: 3400, to: 900, vol: 0.09 }); },
  hic: (t, k = 0) => { tone(330 + k * 60, t, 0.09, { to: 840 + k * 170, vol: 0.16, type: "triangle" }); noise(t + 0.07, 0.03, { f: 1900, vol: 0.12 }); },
  gasp: (t) => { noise(t, 0.3, { f: 900, to: 2900, vol: 0.13, attack: 0.16 }); tone(420, t, 0.26, { to: 780, vol: 0.05, type: "triangle" }); },
  giggle: (t) => { for (let k = 0; k < 6; k++) tone(760 - (k % 3) * 70 + (k > 2 ? 60 : 0), t + k * 0.095, 0.075, { to: 620 - (k % 3) * 60, vol: 0.09, type: "triangle" }); },
  squeak: (t) => { tone(950, t, 0.09, { to: 1700, vol: 0.13, type: "triangle", vib: 50 }); tone(1500, t + 0.11, 0.1, { to: 880, vol: 0.09, type: "triangle", vib: 50 }); },
  boing: (t) => { tone(150, t, 0.5, { to: 520, vol: 0.17, type: "triangle", vib: 70 }); tone(300, t, 0.4, { to: 900, vol: 0.05, vib: 60 }); },
  slip: (t) => { tone(420, t, 0.32, { to: 1750, vol: 0.12, type: "triangle" }); tone(1750, t + 0.34, 0.42, { to: 220, vol: 0.12, type: "triangle" }); },
  splat: (t) => { noise(t, 0.14, { f: 900, to: 260, vol: 0.3, type: "lowpass" }); tone(210, t, 0.12, { to: 70, vol: 0.13, type: "sine" }); },
  plop: (t) => { tone(260, t, 0.07, { to: 130, vol: 0.14, type: "sine" }); tone(420, t + 0.09, 0.12, { to: 980, vol: 0.18, type: "sine" }); noise(t + 0.1, 0.16, { f: 1500, to: 2600, vol: 0.07 }); },
  flush: (t) => { noise(t, 1.9, { f: 900, to: 240, vol: 0.28, attack: 0.15, q: 0.6 }); noise(t + 0.2, 1.7, { f: 2600, to: 700, vol: 0.1 }); for (let k = 0; k < 7; k++) tone(300 - k * 14, t + 1 + k * 0.13, 0.09, { to: 170, vol: 0.07, type: "sine" }); },
  snore: (t) => { rasp(t, 0.75, { f: 74, to: 98, rate: 21, vol: 0.13, cut: 520 }); tone(620, t + 0.95, 0.5, { to: 1040, vol: 0.035, type: "sine" }); },
  bubble: (t) => { noise(t, 0.03, { f: 3600, vol: 0.26 }); tone(900, t, 0.06, { to: 2300, vol: 0.13, type: "sine" }); },
  cluck: (t, k = 0) => { tone(560, t, 0.07, { to: 390, vol: 0.12, type: "saw", cut: 2100 }); if (k) { tone(520, t + 0.13, 0.08, { to: 400, vol: 0.12, type: "saw", cut: 2100 }); tone(540, t + 0.27, 0.3, { to: 980, vol: 0.13, type: "saw", cut: 2700, vib: 20 }); } },
  whistle: (t) => run(t, ["G5", "A5", "G5", "E5", "G5", "A5", "C6"], 0.2, { vol: 0.055, type: "sine", len: 0.17 }),
  ratchet: (t) => { for (let k = 0; k < 6; k++) noise(t + k * 0.075, 0.025, { f: 2300 + k * 130, vol: 0.2, q: 4 }); },
  tada: (t) => { run(t, ["G4", "C5"], 0.1, { vol: 0.13 }); for (const n of ["E5", "G5", "C6"]) tone(hz(noteNumber(n)), t + 0.22, 0.65, { vol: 0.085 }); },
  musicbox: (t) => chime(t, ["E6", "D6", "C6", "D6", "E6", "G6", "E6", "C6", "D6", "E6", "D6", "G5", "C6"], 0.24, 0.085, 0.8),
  groove: (t) => { for (let k = 0; k < 16; k++) { const b = t + k * 0.25; if (k % 2 === 0) thump(b, 120, 0.14, 0.26); else noise(b, 0.06, { f: 7800, vol: 0.09, type: "highpass" }); tone(hz([45, 45, 57, 45, 43, 43, 55, 43, 41, 41, 53, 41, 43, 55, 43, 47][k]), b, 0.2, { vol: 0.13, type: "saw", cut: 900 }); if (k % 4 === 2) for (const n of [69, 72, 76]) tone(hz(n - (k > 7 ? 4 : 0)), b, 0.12, { vol: 0.035 }); } },
  heehee: (t) => { tone(820, t, 0.1, { to: 1250, vol: 0.12, type: "triangle", vib: 14 }); tone(1050, t + 0.17, 0.26, { to: 1500, vol: 0.13, type: "triangle", vib: 18 }); },
};
export const SFX_NAMES = Object.keys(SFX), SONG_NAMES = Object.keys(SONGS);
const GAP = { shot_rapid: 0.05, wallHit: 0.05, laserOn: 0.15, hover: 0.2, byte: 0.04, hit: 0.05, bossHit: 0.05, kill: 0.04, spot: 0.25, warn: 0.12, step: 0.05, updraft: 0.3, vent: 0.2, zap: 0.1, clank: 0.06, spit: 0.05, beam: 0.15, crush: 0.12 };
// pan: -1 left to 1 right. step: the note of a series
export function sfx(name, vol = 1, { pan = 0, step } = {}) {
  if (!ctx || ctx.state !== "running" || settings.muted || !settings.sfx || !(name in SFX) || vol < 0.04) return;
  const t = ctx.currentTime;
  if (t - (last[name] ?? -1) < (GAP[name] ?? 0.025)) return;
  last[name] = t;
  const buf = files.get(`sfx/${name}`), plain = vol > 0.96 && Math.abs(pan) < 0.08; let bus = sfxBus;
  if (!plain) { bus = ctx.createGain(); bus.gain.value = vol; if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-0.7, Math.min(0.7, pan)); bus.connect(p); p.connect(sfxBus); } else bus.connect(sfxBus); }
  if (buf) { const s = ctx.createBufferSource(); s.buffer = buf; s.connect(bus); s.start(); return; }
  out = bus; try { SFX[name](t + 0.002, step); } finally { out = null; }
}

// ---------------------------------------------------------------- Music
export function playMusic(name, { rate = 1 } = {}) {
  music.rate = rate;
  if (music.want === name && (music.song || music.source || !ctx)) return;
  music.want = name;
  if (ctx) start(name);
}
export function stopMusic(fade = 0.25) { music.want = null; if (ctx) halt(fade); }
function halt(fade = 0.15) {
  clearInterval(music.timer); music.timer = 0; music.song = null;
  const { gain: g, source: s, echo: e } = music;
  if (g) { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(0, ctx.currentTime, fade / 3); setTimeout(() => { g.disconnect(); e?.forEach((n) => n.disconnect()); try { s?.stop(); } catch { /* not started */ } }, fade * 1000 + 300); }
  music.gain = music.source = music.echo = null;
}
function start(name) {
  halt();
  if (!name) return;
  music.gain = ctx.createGain(); music.gain.connect(musicBus);
  const file = FILES.music?.[name], buf = files.get(`music/${name}`);
  if (file && buf === undefined) loadFile(`music/${name}`, file); // loaded the first time it's needed
  if (buf) { const s = (music.source = ctx.createBufferSource()); s.buffer = buf; s.loop = true; s.connect(music.gain); s.start(); return; }
  if (!SONGS[name]) return;
  const s = (music.song = songs[name] ??= compile(SONGS[name]));
  // The echo repeats the lead a dotted eighth later
  const send = ctx.createGain(), dl = ctx.createDelay(1.5), fb = ctx.createGain(), lp = ctx.createBiquadFilter();
  send.gain.value = s.echo; dl.delayTime.value = Math.min(1.4, (60 / s.bpm) * 0.75); fb.gain.value = 0.36; lp.frequency.value = 2400;
  send.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(music.gain); music.echo = [send, dl, fb, lp];
  music.step = 0; music.next = ctx.currentTime + 0.08;
  music.timer = setInterval(schedule, 45);
}
function schedule() {
  const s = music.song;
  if (!s || ctx.state !== "running") return;
  if (music.next < ctx.currentTime - 0.3) music.next = ctx.currentTime + 0.05; // back from a hidden tab
  if (hushed) { music.next = ctx.currentTime + 0.05; return; }
  while (music.next < ctx.currentTime + 0.16) { stepSong(s, music.step, music.next); music.next += 60 / (s.bpm * music.rate) / 4; music.step = (music.step + 1) % s.steps; }
}
const DRUMS = {
  pop: { k: "x.......x.x.....", s: "....x.......x...", h: "x.x.x.x.x.x.x.x." }, dance: { k: "x...x...x...x...", s: "....x.......x..x", h: "..x...x...x...xx" },
  rock: { k: "x..x..x.x..x..x.", s: "....x.......x.x.", h: "xxx.xxx.xxx.xxx." }, groove: { k: "x.....x...x.....", s: "....x..x....x...", h: "x.xxx.x.x.xxx.x." },
  soft: { k: "x.......x.......", s: "", h: "....x.......x..." }, metal: { k: "x...x..xx...x...", s: "....x.......x...", h: "x.x.x.x.x.x.x.x.", a: "..x...x..x....x." }, none: { k: "", s: "", h: "" },
};
const BASS = { root: "0.......0.....2.", walk: "0...2...1...2...", bounce: "0..80...2..82...", pump: "0.8.0.8.0.8.2.8.", gallop: "0.000.000.002.20" };
const ARP = { up: "0.1.2.1.0.1.2.1.", roll: "0123210101232101", fast: "0120120120120120", sparkle: "2...1...0...1.2.", none: "" };
function stepSong(s, n, t) {
  const bus = music.gain, echo = music.echo[0], beat = 60 / (s.bpm * music.rate) / 4, c = s.chords[Math.floor(n / 16)], q = n % 16, v = s.vol, L = s.lead[n];
  if (L) {
    const len = L.len * beat, soft = s.wave === "triangle", vol = (soft ? 0.24 : s.wave === "saw" ? 0.075 : 0.12) * v, o = { type: s.wave, bus, cut: s.wave === "saw" ? 3400 : 6500, vib: L.len >= 4 ? 5 : 0 };
    tone(hz(L.n), t, len * 0.94, { ...o, vol }); if (s.wave === "saw") tone(hz(L.n), t, len * 0.94, { ...o, vol: vol * 0.8, detune: 13 });
    if (s.echo) tone(hz(L.n), t, len * 0.8, { type: soft ? "sine" : s.wave, vol: vol * 0.7, bus: echo, cut: 3000 });
    if (L.low) tone(hz(L.low), t, len * 0.9, { ...o, vol: vol * 0.42 });
  }
  // The pad: a slow, soft chord in stereo-like detuned saws
  if (s.pad && q === 0) for (const [k, m] of c.entries()) for (const d of [-9, 8]) tone(hz(m + (k ? 12 : 24)), t, beat * 16.5, { type: "saw", vol: 0.0145 * s.pad * v, bus, detune: d, cut: 500, cutTo: 1500, attack: beat * 3, hold: 0.8 });
  const b = BASS[s.bass][q];
  if (b !== "." && b !== undefined) { const f = hz(b === "8" ? c[0] + 12 : c[+b] ?? c[0]), len = beat * (s.bass === "root" ? 5 : 1.7); tone(f, t, len, { type: "triangle", vol: 0.27 * v, bus }); tone(f, t, len * 0.7, { type: "saw", vol: 0.05 * v, bus, cut: 900, cutTo: 200 }); }
  const a = ARP[s.arp][q];
  if (a && a !== ".") { const bell2 = s.arp === "sparkle"; tone(hz((c[+a] ?? c[0] + 12) + 24), t, beat * (bell2 ? 3.4 : 0.9), { type: bell2 ? "sine" : "pulse", vol: (bell2 ? 0.1 : 0.036) * v, bus, cut: 4200, hold: bell2 ? 0.05 : 0.45 }); if (bell2) tone(hz((c[+a] ?? c[0]) + 24), t, beat * 2, { type: "sine", vol: 0.05 * v, bus: echo }); }
  const d = DRUMS[s.drums], fill = n % 128 >= 120 && d.s;
  if (d.k[q] === "x") { tone(155, t, 0.13, { type: "sine", to: 40, vol: 0.5 * v, bus }); noise(t, 0.012, { f: 3000, vol: 0.08 * v, bus }); }
  if (d.s[q] === "x" || (fill && q % 2 === 0)) { noise(t, 0.14, { f: 1900, vol: 0.17 * v, bus, q: 0.5 }); tone(fill ? 300 - (q - 8) * 16 : 210, t, 0.08, { type: "triangle", to: 110, vol: 0.17 * v, bus }); }
  if (d.h[q] === "x") noise(t, q % 4 === 2 ? 0.07 : 0.03, { f: 8200, vol: 0.05 * v, bus, type: "highpass" });
  if (d.a?.[q] === "x") { tone(520, t, 0.14, { type: "square", vol: 0.026 * v, bus, cut: 3000, hold: 0.05 }); tone(787, t, 0.12, { type: "square", vol: 0.02 * v, bus, cut: 3000, hold: 0.05 }); } // an anvil
}

// ---------------------------------------------------------------- Sounds with a place
let coins = 0, coinT = 0; export const ear = { x: 0, y: 0, z: 0, yaw: 0 };
// Quieter with distance, and left or right as the camera sees it
export function sound(name, p, o = {}) {
  if (!ctx) return; let vol = o.vol ?? 1, pan = 0;
  if (p) { const dx = p.x - ear.x, dy = (p.y || 0) - ear.y, dz = p.z - ear.z, d = Math.hypot(dx, dy, dz); vol *= Math.max(0, Math.min(1, 1.2 - d / (o.far || 30))); pan = Math.max(-1, Math.min(1, (-dx * Math.cos(ear.yaw) + dz * Math.sin(ear.yaw)) / 14)); }
  if (name === "byte") { const t = ctx.currentTime; coins = t - coinT < 0.8 ? coins + 1 : 0; coinT = t; return sfx("byte", vol, { step: coins, pan }); } // a row of bytes plays a rising scale
  sfx(name, vol, { pan, step: o.step });
}
