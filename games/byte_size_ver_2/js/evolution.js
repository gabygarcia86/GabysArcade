/*
 * The film after every world boss: the boss blows up and drops a piece of hardware, Byte is lifted into
 * energy space and evolves. Every world has its own show in the middle (SHOWS).
 * Scripts work as in cutscenes.js. Whatever moves is worked out from the time or from tweens, never
 * counted per picture, so a film looks the same at 30 and at 144 pictures a second.
 */
import { FORMS, WORLDS } from "./config.js";
import { models, frameOf, imageOf, makeCanvas, lengthOf } from "./assets.js";
import { settings } from "./save.js";
import { view } from "./view.js";
import { put, bolt } from "./draw.js";
import { burst, pop, shake, shatter, fx } from "./fx.js";
import { font } from "./font.js";
import { sfx, playMusic, stopMusic } from "./audio.js";
import { CONFETTI, glitchCloud, ringUp } from "./cutscenes.js";

const TAU = Math.PI * 2, X = 13, Y = 13, Z = 4, LIFT = 1.25, HEART = Z + LIFT + 0.6, PAD = 1.875;
const RGB = [[1, 0.25, 0.35], [0.3, 1, 0.45], [0.35, 0.55, 1]], WHITE = [1, 1, 1], INK = [0.05, 0.02, 0.14];
const h = (i, k = 1) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); }, mix = (a, b, k) => a + (b - a) * k, clamp = (v) => Math.max(0, Math.min(1, v)), smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
const many = (n) => Math.round(n * Math.min(1, 0.4 + fx.amount * 0.6)); // fewer sparks on the low graphics settings
const PIP = { face: "pip/idle", voice: "type_pip", by: "pip" };

// pal: the light from dark to bright. boss: its last words. find: two lines about the hardware. me, joke: two lines at the end
const LOOK = [
  { c: [0.3, 1, 0.72], pal: [[0.01, 0.03, 0.07], [0.02, 0.12, 0.15], [0.03, 0.32, 0.32], [0.06, 0.62, 0.5], [0.3, 1, 0.72], [0.88, 1, 0.95]], part: "GRAPHICS CARD", unit: "BYTES", foe: "byte_bug", size: "1,024 bytes of trouble",
    boss: ["trojan_horse", "But... I was... a GIFT..."], find: ["A graphics card! It's bigger than my whole apartment!", "It's yours now. Hold on tight and think in pixels."], me: "I feel... roomier!", joke: "You can finally store a whole email! A short one.", next: "Next stop: RAM City. Mind the traffic, it's all 1s and 0s." },
  { c: [0.45, 0.78, 1], pal: [[0.03, 0.02, 0.1], [0.1, 0.05, 0.28], [0.24, 0.14, 0.58], [0.24, 0.42, 0.95], [0.48, 0.8, 1], [0.92, 0.97, 1]], part: "MEMORY MODULE", unit: "KILOBYTES", foe: "spam_can", size: "1,024 kilobytes, zero spam",
    boss: ["email_scam", "Kind regards... and... goodbye..."], find: ["A memory stick! I used to have one. I forgot where.", "All that deleted spam is free space now. Open wide!"], me: "I remember everything! Even my passwords!", joke: "Please don't say them out loud.", next: "The CPU is next. Bring sunscreen." },
  { c: [1, 0.62, 0.2], pal: [[0.07, 0.01, 0.03], [0.23, 0.04, 0.04], [0.55, 0.12, 0.04], [0.95, 0.4, 0.08], [1, 0.72, 0.25], [1, 0.96, 0.78]], part: "PROCESSOR CORE", unit: "MEGABYTES", foe: "heat_sinker", size: "1,024 megabytes, slightly toasted",
    boss: ["binary_beast", "01000010 01011001 01000101!  (It says BYE.)"], find: ["It's glowing. Should it be glowing?", "The safe speed is 3 GHz. So let's try 10."], me: "I can feel my GHz!", joke: "That's a lot of muscle for somebody without bones.", next: "Motherboard ahead! Call your mother, by the way." },
  { c: [0.55, 1, 0.35], pal: [[0.01, 0.035, 0.04], [0.02, 0.12, 0.08], [0.04, 0.3, 0.12], [0.14, 0.62, 0.18], [0.55, 1, 0.35], [0.93, 1, 0.82]], part: "ROOT KEY", unit: "MEGABYTES", foe: "usb_worm", size: "Overclocked and out of warranty",
    boss: ["hiv", "Connection... closed... by... hero..."], find: ["The hacker dropped the root key! Is this stealing?", "It's YOUR computer. It's called administration."], me: "sudo make me AWESOME!", joke: "You just lost your warranty. It looks great on you.", next: "Only the hard drive is left. It's... not in great shape." },
  { c: [1, 0.6, 0.95], pal: [[0.04, 0.01, 0.1], [0.17, 0.04, 0.31], [0.42, 0.1, 0.62], [0.85, 0.27, 0.82], [1, 0.66, 0.9], [1, 0.95, 0.84]], part: "HEART OF THE DRIVE", unit: "GIGABYTES", foe: "corrupt_file", size: "1,024 gigabytes. ALL the holiday photos",
    boss: ["corruption_mask", "I never... made... a BACKUP..."], find: ["It's warm. And I can hear... everybody.", "Every file you saved is sending you its light. Byte... this is it."], me: "I'm... I'm a TERABYTE!", joke: "I'm not crying. My LED is leaking.", next: "" },
];

// ---------------------------------------------------------------- Tools
const move = (f, dur, step, end) => { f.tweens.push({ o: {}, from: {}, to: {}, dur, t: 0, ease: "line", step, end }); return dur; };
// Turns a model of 16 directions. how(k) bends the time
const turn = (f, a, rounds, dur, how = (k) => k) => { const d = a.dir; return move(f, dur, (k) => { a.dir = (((d + Math.floor(how(k) * rounds * 16)) % 16) + 16) % 16; }); };
const spinner = (a, id) => Object.assign(a, { m: `evo_${id}`, anim: "spin", scale: 0.5, dir: 0, t: 0 }), walker = (a, id, anim = "idle") => Object.assign(a, { m: id, anim, scale: 1, dir: 0, t: 0 });
const q$ = (f, c) => f.box.querySelector(c);
function count(f, big, unit = "") { const e = q$(f, ".count"); e.hidden = big === null; if (big === null) return; e.innerHTML = `<b>${big}</b><span>${unit}</span>`; e.classList.toggle("word", /[A-Z]/.test(big)); e.classList.remove("hit"); void e.offsetWidth; e.classList.add("hit"); }
const say = (f, S, words, o) => f.say(S.H.form.name, words, { face: `${S.H.form.id}/idle`, by: S.H.m === S.H.form.id ? "hero" : null, ...o });
// Light behind the hero, so an outline stays dark in front of it. Moved back along the line of sight
const backlight = (r, z, size, c, a) => r.glow(X - 2.4, Y - 2.4, z - 1.92, size, ...c, a);
const wide = (a, b) => (view.portrait ? b : a); // how far to zoom in: landscape, portrait
// Sparks that spiral into the hero, faster and faster
const stream = (S, n = 60) => ({ on: 0, draw(f, r, t) { const N = many(n) * this.on; for (let i = 0; i < N; i++) { const q = (t * (0.35 + h(i) * 0.4 + S.space.power * 0.5) + h(i, 2)) % 1, d = (1 - q) ** 1.5 * 6 + 0.2, a = h(i, 3) * TAU + q * 2.4, z = HEART + (h(i, 4) - 0.5) * 5 * (1 - q), c = i % 3 ? S.L.c : WHITE; for (let k = 0; k < 3; k++) { const e = d + k * 0.12 * (0.4 + d * 0.3); r.pixel(X + Math.cos(a - k * 0.03) * e, Y + Math.sin(a - k * 0.03) * e, z, 5 - k - (q > 0.7 ? 1 : 0), ...c, clamp(q * 5) * clamp((1 - q) * 6) * (1 - k * 0.3)); } } } });
// A circle that runs outwards, facing the camera
function halo(f, z, c, far = 9, dur = 0.8, n = 72) { const q = { r: 0.2 }, hook = f.hook((_, r) => { const a0 = clamp(1.2 - q.r / far); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, u = (Math.cos(a) * q.r) / 2, v = Math.sin(a) * q.r * 0.8; for (let k = 0; k < 2; k++) r.pixel(X + u * (1 - k * 0.07), Y - u * (1 - k * 0.07), z + v * (1 - k * 0.07), 7 - k * 3, ...(k ? WHITE : c), a0); } }); f.tween(q, { r: far }, dur, "out"); f.later(dur, () => f.unhook(hook)); }
const flashOn = (a, c, k = 1) => { a.flash = [...c, k]; return a.flash; };
// Every fourth dot of a sprite with its place and color
function dots(name, gap = 4) {
  const m = models[name], w = frameOf(m, "spin", 0, 0), img = imageOf(m.sheet), c = makeCanvas(w[2], w[3]), g = c.getContext("2d", { willReadFrequently: true }), out = []; g.drawImage(img, w[0], w[1], w[2], w[3], 0, 0, w[2], w[3]); const p = g.getImageData(0, 0, w[2], w[3]).data;
  for (let y = 1; y < w[3]; y += gap) for (let x = 1; x < w[2]; x += gap) { const i = (y * w[2] + x) * 4; if (p[i + 3] > 128) out.push({ u: ((w[4] + x) * 0.5) / 64, v: (-(w[5] + y) * 0.5) / 40, c: [p[i] / 255, p[i + 1] / 255, p[i + 2] / 255], n: out.length }); } return out;
}
function cube(r, x, y, z, s, yaw, pitch, c, a) {
  const p = []; for (let i = 0; i < 8; i++) { let u = i & 1 ? s : -s, v = i & 2 ? s : -s, w = i & 4 ? s : -s; [u, v] = [u * Math.cos(yaw) - v * Math.sin(yaw), u * Math.sin(yaw) + v * Math.cos(yaw)]; [v, w] = [v * Math.cos(pitch) - w * Math.sin(pitch), v * Math.sin(pitch) + w * Math.cos(pitch)]; p.push([x + u, y + v, z + w]); }
  for (let i = 0; i < 8; i++) for (const b of [1, 2, 4]) if (!(i & b)) r.beam(...p[i], ...p[i | b], 3, ...c, a);
}
// The number doubles until it reaches 1,024
function* doubling(f, S, dur, each) { for (let i = 0; i <= 10; i++) { count(f, (2 ** i).toLocaleString("en-US"), S.L.unit); sfx("evoTick", 1, { step: i }); each?.(i); yield (dur / 11) * (1.45 - i * 0.09); } }

// ---------------------------------------------------------------- One show for each world. Each takes about eight seconds
const SHOWS = [
  // Graphics card: the hero falls apart into pixels, and the pixels become a galaxy
  function* (f, S) {
    const { H } = S, D = dots(H.m), q = { g: 0, all: 0, cube: 0 }, wild = settings.flashes ? 1 : 0.4; H.hidden = true; S.part.hidden = true;
    const hook = f.hook((_, r, t) => {
      const copies = 1 + Math.round(q.all * 2 * Math.min(1, fx.amount));
      for (const d of D) for (let k = 0; k < copies; k++) {
        const i = d.n + k * 997, w = smooth(q.g * 1.7 - h(i) * 0.7), R0 = 0.7 + Math.sqrt(h(i, 2)) * 3.1, a = Math.floor(h(i, 3) * 3) * 2.094 + R0 * 1.05 + (h(i, 4) - 0.5) * 0.7 + t * (0.5 + 1.8 / (0.7 + R0)), c = RGB[(i + Math.floor(t * 2)) % 3], u = w * 0.8;
        const x = mix(X + d.u, X + Math.cos(a) * R0, w), y = mix(Y - d.u, Y + Math.sin(a) * R0, w), z = mix(H.z + H.lift + d.v, HEART + (h(i, 5) - 0.5) * (1.4 - R0 * 0.3) + Math.sin(w * 3.14) * 1.2, w);
        if (k && w < 0.5) continue; r.pixel(x, y, z, w > 0.5 ? (i % 5 ? 3 : 4) : 2, mix(d.c[0], c[0], u), mix(d.c[1], c[1], u), mix(d.c[2], c[2], u), 1, w > 0.5 && i % 5 === 0);
      }
      if (q.cube > 0.02) for (let k = 0; k < 3; k++) cube(r, X, Y, HEART, (0.75 + k * 0.42) * q.cube, t * (0.9 - k * 0.5) + k, t * 0.7 * (k % 2 ? -1 : 1), RGB[k], 0.8);
      backlight(r, HEART, 150 + q.all * 160, S.L.c, 0.4 * q.g);
    });
    yield 0.35; sfx("evoGather"); f.tween(q, { g: 1 }, 1.7); f.tween(S.space, { power: 0.5 }, 5); f.look(X, Y, 5.2, wide(1.6, 1.25), 2.4); yield 1.5; f.tween(q, { cube: 1 }, 1, "out"); f.tween(q, { all: 1 }, 3.6);
    yield* doubling(f, S, 4.2, (i) => { if (i % 3 === 0) halo(f, HEART, RGB[(i / 3) % 3], 5 + i * 0.3, 0.7, 48); shake(i * 0.35 * wild); });
    sfx("evoGather"); f.tween(q, { g: 0, cube: 0 }, 1.1, "in"); f.look(X, Y, 5.4, 1.7, 1.1); yield 1.12; f.unhook(hook); H.hidden = S.part.hidden = false; f.tween(flashOn(H, WHITE), { 3: 0 }, 0.5); shake(5); sfx("evoCrack", 1, { step: 4 }); halo(f, HEART, S.L.c); yield 0.4;
  },
  // Memory: a ring of modules switches on one after the other and slams together
  function* (f, S) {
    const { H } = S, n = 8, q = { r: 2.7, a: 0, v: 0.35, up: -4.5, lit: 0, pull: 0 }; let last = f.t; S.part.hidden = true;
    const hook = f.hook((_, r, t) => {
      q.a += Math.min(0.05, f.t - last) * q.v; last = f.t;
      for (let i = 0; i < n; i++) {
        const a = q.a + (i / n) * TAU, x = X + Math.cos(a) * q.r, y = Y + Math.sin(a) * q.r, z = HEART - 0.6 + clampUp(q.up + i * 0.25) + Math.sin(t * 2 + i) * 0.08, on = q.lit > i, k = clamp((q.lit - i) * 2);
        put("evo_part_2", "idle", t * 0.6 + i / 12, x, y, z, { scale: 0.42, glow: on ? 0.95 : 0.25, tint: on ? undefined : [0.35, 0.35, 0.55], bias: 0.3, flash: on && k < 1 ? [1, 1, 1, 1 - k] : undefined });
        if (on) { r.beam(x, y, z + 0.4, X, Y, HEART, 2 + ((t * 12 + i) & 1), ...(i % 2 ? S.L.c : [1, 0.5, 0.95]), 0.75); r.glow(x, y, z + 0.4, 46, ...S.L.c, 0.4); for (let b = 0; b < 3; b++) { const s = (t * 1.6 + b / 3 + i * 0.13) % 1; r.pixel(mix(x, X, s), mix(y, Y, s), mix(z + 0.4, HEART, s) + Math.sin(s * 3.14) * 0.3, 6, ...WHITE, 1); } }
      }
      // Deleted mail turns back into free space
      for (let i = 0; i < 9; i++) { const s = (t * 0.3 + i / 9) % 1, a = i * 2.4 + t * 0.5, d = 6.2 - s * 3.4; if (s < 0.82) put("shot_mail", "idle", t + i, X + Math.cos(a) * d, Y + Math.sin(a) * d, HEART + 1.6 - s * 2, { glow: 0.9, scale: 0.8, alpha: clamp(s * 6) < 1 ? clamp(s * 6) : undefined }); else for (let b = 0; b < 5; b++) r.pixel(X + Math.cos(a) * d + (h(i, b) - 0.5) * (s - 0.8) * 5, Y + Math.sin(a) * d + (h(b, i) - 0.5) * (s - 0.8) * 5, HEART + 1.8 - s * 2, 5, ...S.L.c, (1 - s) * 5); }
    });
    sfx("gate"); f.tween(q, { up: 0 }, 1.4, "out"); f.look(X, Y, 5.2, wide(1.6, 1.25), 1.6); yield 1.5; f.tween(q, { v: 1.6 }, 4); f.tween(S.space, { power: 0.7 }, 5);
    yield* doubling(f, S, 4.4, (i) => { q.lit = Math.min(n, i + 1); f.tween(flashOn(H, S.L.c, 0.7), { 3: 0 }, 0.3); });
    f.tween(q, { v: 9 }, 1.1, "in"); f.tween(q, { r: 3.5 }, 0.5); sfx("evoCharge"); f.look(X, Y, 5.4, 1.6, 1.3); yield 0.6; f.tween(q, { r: 0.15 }, 0.5, "in"); yield 0.5; f.unhook(hook); S.part.hidden = false; f.white = 0.6; shake(8); sfx("evoCrack", 1, { step: 5 }); f.tween(flashOn(H, WHITE), { 3: 0 }, 0.6); halo(f, HEART, S.L.c); burst(X, Y, HEART, { n: 40, c: [S.L.c, WHITE, [1, 0.5, 0.95]], v: 7, up: 5, life: 1, size: 4 }); yield 0.45;
  },
  // Processor: the overclock forge. Lightning is the hammer
  function* (f, S) {
    const { H } = S, q = { heat: 0, plates: 0, far: 2.6, ghz: 3 }; let next = 3.4;
    const hook = f.hook((_, r, t) => {
      for (let i = 0; i < many(70) * q.heat; i++) { const s = (t * (0.7 + h(i) * 0.8) + h(i, 2)) % 1, a = h(i, 3) * TAU + s * 1.6, d = (0.35 + h(i, 4) * 1.3) * (1 - s * 0.55); r.pixel(X + Math.cos(a) * d, Y + Math.sin(a) * d, Z + 0.4 + s * 3.4, 9 - s * 7, 1, 0.85 - s * 0.65, 0.25 - s * 0.2, 0.9 - s * 0.7); }
      const m = models.firewall_plate; for (let i = 0; i < 6; i++) { const k = clamp(q.plates * 6 - i); if (k <= 0) continue; const a = t * 2.2 + (i / 6) * TAU, d = mix(7, q.far * 0.42, smooth(k)); r.sprite(m.sheet, frameOf(m, "idle", 0, ((Math.round((Math.PI / 2 - a) / (Math.PI / 4)) % 8) + 8) % 8), X + Math.cos(a) * d, Y + Math.sin(a) * d, HEART - 0.5 + Math.sin(a * 2 + i) * 0.15, { key: [1, 0.6, 0.2], glow: 0.9, scale: 1.2, bias: 0.3 }); if (k < 1) r.beam(X + Math.cos(a) * d, Y + Math.sin(a) * d, HEART, X + Math.cos(a) * (d + 1), Y + Math.sin(a) * (d + 1), HEART, 3, ...S.L.c, 0.6); }
      backlight(r, HEART, 120 + q.heat * 150, [1, 0.5, 0.1], 0.6 * q.heat);
    });
    count(f, "3.0", "GHz"); f.tween(q, { heat: 0.35 }, 0.8); f.look(X, Y, 5.2, wide(1.6, 1.25), 1); yield 0.9;
    for (let i = 0; i < 3; i++) {
      sfx("charge"); const to = [5.2, 7.7, 10.2][i], from = [3, 5.2, 7.7][i]; move(f, 0.8, (k) => { const v = mix(from, to, k); if (v >= next) { next += 0.4; count(f, v.toFixed(1), "GHz"); sfx("evoTick", 0.7, { step: Math.floor((next - 3) / 0.7) }); } }); yield 0.85;
      // The blow
      const bang = f.hook((_, r) => { for (let k = 0; k < 3; k++) bolt(X + (k - 1) * 0.5, Y - (k - 1) * 0.5, HEART + 6, X, Y, HEART + 0.3, k === 1 ? [1, 0.95, 0.7] : [1, 0.65, 0.2], 7 - k); }); f.later(0.22, () => f.unhook(bang));
      sfx("evoCrack", 1, { step: i * 2 }); sfx("bigBoom", 0.5); shake(5 + i * 2); f.white = settings.flashes ? 0.25 : 0; f.tween(flashOn(H, [1, 0.85, 0.5]), { 3: 0 }, 0.6); H.sx = 1.35; H.sy = 0.65; f.tween(H, { sx: 1, sy: 1 }, 0.4, "out"); halo(f, HEART - 0.4, S.L.c, 6 + i * 2, 0.7); burst(X, Y, HEART, { n: 26 + i * 8, c: [[1, 0.8, 0.3], [1, 0.45, 0.1], WHITE], v: 6 + i, up: 7, life: 0.9, size: 4 });
      f.tween(q, { heat: 0.5 + i * 0.25, plates: (i + 1) / 3 }, 0.7); f.tween(S.space, { power: (i + 1) * 0.3 }, 0.6); yield 0.75;
      if (i === 1) { count(f, null); yield* f.say("PIP", "Is that smoke? That's fine. That's the GOOD smoke.", { ...PIP, by: null, hold: 0.8 }); f.quiet(); }
    }
    count(f, "10.2", "GHz. The fan has left the chat"); yield 1; f.tween(q, { far: 0.2 }, 0.45, "in"); yield 0.45; f.unhook(hook); sfx("shieldUp"); shake(6); f.tween(flashOn(H, WHITE), { 3: 0 }, 0.5); halo(f, HEART, S.L.c); yield 0.4;
  },
  // Motherboard: asking the computer nicely, then five of me become one
  function* (f, S) {
    const { H, A } = S, term = q$(f, ".term"), q = { locks: 1 }; term.innerHTML = ""; term.hidden = false; f.look(X, Y, 5.8, wide(1.5, 1.25), 1);
    const bars = f.hook((_, r, t) => { if (q.locks > 0.02) for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + t * 0.5, d = 1.5 + (1 - q.locks) * 4; r.beam(X + Math.cos(a) * d, Y + Math.sin(a) * d, HEART - 0.9, X + Math.cos(a) * d, Y + Math.sin(a) * d, HEART + 1.1, 2, 1, 0.25, 0.35, q.locks * 0.85); } });
    const type = function* (words) { const e = document.createElement("div"); term.append(e); for (let i = 1; i <= words.length; i++) { e.textContent = `> ${words.slice(0, i)}`; if (i % 2) sfx("type_pip", 0.6); yield 0.028; } yield 0.18; }, answer = (words, cls) => { const e = document.createElement("div"); e.className = cls; e.textContent = words; term.append(e); };
    const no = function* (words) { answer(words, "red"); sfx("locked"); f.glitch = 0.5; shake(3); f.tween(flashOn(H, [1, 0.2, 0.3], 0.85), { 3: 0 }, 0.5); yield 0.65; };
    yield* type("evolve --now"); yield* no("ACCESS DENIED"); yield* type("evolve --now --please"); yield* no("ACCESS DENIED. But thank you for asking."); yield* type("sudo evolve --now"); yield 0.3; answer("ACCESS GRANTED. Welcome, administrator.", "green");
    sfx("levelUp"); f.tween(q, { locks: 0 }, 0.6, "out"); f.tween(S.space, { power: 1 }, 1.5); halo(f, HEART, S.L.c); burst(X, Y, HEART, { n: 40, c: [[1, 0.3, 0.4], S.L.c], v: 6, up: 5, life: 0.9, size: 4 }); yield 0.9; term.hidden = true; f.unhook(bars); f.look(X, Y, 5.2, wide(1.6, 1.25), 0.6);
    // Four copies step out of the hero, show off and jump back in
    const twins = [0, 1, 2, 3].map((i) => { const a = (i / 4) * TAU, w = f.put(`twin${i}`, A.id, X, Y, { z: Z + LIFT, alpha: 0, fly: true, anim: ["celebrate", "shoot", "slam", "collect"][i], tint: i % 2 ? [1.5, 0.5, 1.3] : [0.5, 1.5, 1.4], glow: 0.95 }); f.tween(w, { x: X + Math.cos(a) * 2.8, y: Y + Math.sin(a) * 2.8, alpha: 0.75 }, 0.7, "out"); return w; });
    const wires = f.hook((_, r, t) => { for (const w of twins) if (!w.hidden) { for (let k = 0; k < 6; k++) { const s = (t * 1.4 + k / 6) % 1; r.pixel(mix(X, w.x, s), mix(Y, w.y, s), HEART - 0.1, 5, ...(k % 2 ? S.L.c : WHITE), w.alpha); } r.decal(12, w.x, w.y, Z + LIFT - 0.1, 0.5, 0.5, ...S.L.c, w.alpha); } });
    sfx("blink"); yield 1.1; count(f, "1,024", "MEGABYTES");
    for (const [i, w] of twins.entries()) { f.tween(w, { x: X, y: Y }, 0.32, "in"); yield 0.34; w.hidden = true; count(f, (1024 + (i + 1) * 256).toLocaleString("en-US"), "MEGABYTES. Is that allowed?"); sfx("evoTick", 1, { step: 4 + i * 2 }); f.tween(flashOn(H, WHITE, 0.9), { 3: 0 }, 0.35); H.sx = 1.25; H.sy = 0.8; f.tween(H, { sx: 1, sy: 1 }, 0.25, "out"); shake(3 + i); halo(f, HEART, i % 2 ? [1, 0.4, 0.9] : S.L.c, 4 + i, 0.5, 44); yield 0.2; }
    f.unhook(wires); twins.forEach((_, i) => delete f.actors[`twin${i}`]); yield 0.6;
  },
  // Hard drive: everybody the hero has ever been comes back
  function* (f, S) {
    const { H } = S, q = { rays: 0, ring: 0 }, old = FORMS.slice(0, 4), c5 = WORLDS.map((w) => w.glow); S.part.hidden = true;
    const hook = f.hook((_, r, t) => {
      for (let i = 0; i < 5; i++) { const k = clamp(q.rays - i); if (!k) continue; const a = (i / 5) * TAU + t * 0.25, x = X + Math.cos(a) * 6, y = Y + Math.sin(a) * 6; r.beam(x, y, HEART + 5, mix(x, X, k), mix(y, Y, k), mix(HEART + 5, HEART, k), 5 + ((t * 10 + i) & 1) * 2, ...c5[i], 0.8); }
      for (let k = 0; k < 3; k++) for (let i = 0; i < many(44); i++) { const a = (i / many(44)) * TAU + t * (k % 2 ? -0.8 : 1.1), d = (1.5 + k * 0.75) * q.ring, tilt = Math.sin(a + k * 2) * 0.35 * q.ring; if (h(i, k) > 0.25) r.pixel(X + Math.cos(a) * d, Y + Math.sin(a) * d, HEART - 0.3 + tilt, i % 6 ? 3 : 5, ...c5[(i + k) % 5], 0.9 * q.ring); }
      backlight(r, HEART, 120 + q.rays * 34, S.L.c, 0.5);
    });
    f.tween(q, { ring: 1 }, 1, "out"); f.look(X, Y, 5.2, wide(1.6, 1.25), 1.2); sfx("warp"); yield 0.8;
    const ghosts = old.map((F, i) => { const a = [3, 2, 0, 1][i] * 1.571 + 3.142, w = spinner(f.put(`old${i}`, `evo_${F.id}`, X + Math.cos(a) * 2.8, Y + Math.sin(a) * 2.8, { z: Z + LIFT + 3, alpha: 0, fly: true }), F.id); f.later(i * 0.35, () => { f.tween(w, { z: Z + LIFT, alpha: 1 }, 0.6, "out"); sfx("evoLetter", 1, { step: i * 2 }); f.tween(flashOn(w, c5[i], 1), { 3: 0 }, 0.7); }); return w; });
    yield 1.9; yield* f.say("EVERYBODY YOU'VE EVER BEEN", "We always knew we'd be somebody BIG!", { face: "byte/idle", hold: 0.9 }); f.quiet();
    for (const [i, w] of ghosts.entries()) { count(f, old[i].name, old[i].size); turn(f, w, 2, 0.9); f.tween(flashOn(w, c5[i], 0), { 3: 1 }, 0.4); sfx("evoTick", 1, { step: i * 3 }); yield 0.45; f.tween(w, { x: X, y: Y, scale: 0.15, z: HEART - 0.3 }, 0.38, "in"); yield 0.4; delete f.actors[`old${i}`]; f.tween(flashOn(H, c5[i], 0.9), { 3: 0 }, 0.4); f.tween(q, { rays: i + 1 }, 0.3); halo(f, HEART, c5[i], 5 + i, 0.6, 52); shake(3 + i); sfx("pickup"); }
    f.tween(q, { rays: 5 }, 0.3); count(f, "1,024", "GIGABYTES"); sfx("evoCrown"); f.tween(S.space, { power: 0.8 }, 1.2); yield 1.3; f.tween(q, { ring: 0, rays: 0 }, 0.5, "in"); yield 0.5; f.unhook(hook); S.part.hidden = false;
  },
];
const clampUp = (v) => Math.min(0, v);

// ---------------------------------------------------------------- Showing the new power
const line = (k) => [X + k, Y - k];
function foes(f, S, spots) { return spots.map(([x, y], i) => { const w = f.put(`foe${i}`, S.L.foe, x, y, { anim: "move", alpha: 0 }); w.dir = Math.round(((Math.atan2(Y - y, X - x) - Math.PI / 4) / (Math.PI / 4)) * -1 + 8) % 8; f.tween(w, { alpha: 1 }, 0.25); pop("puff", x, y, w.z); return w; }); }
function smash(f, w, i, dx = 0, dy = 0) { if (w.gone) return; w.gone = true; delete f.actors[`foe${i}`]; shatter(w.m, "move", w.dir, w.x, w.y, w.z, { dx, dy }); pop("hit", w.x, w.y, w.z + 0.3, { scale: 1.3 }); burst(w.x, w.y, w.z + 0.5, { n: 14, c: CONFETTI, v: 4, up: 4, life: 0.6, size: 3 }); sfx("kill"); }
const leap = (f, H, to, dur, how = "out") => { const a = H.lift; return move(f, dur, (k) => { H.lift = mix(a, to, how === "out" ? 1 - (1 - k) ** 2 : k * k); }); };
const land = (f, S, big = 1) => { const { H } = S; H.lift = 0; H.anim = "land"; H.t = 0; H.sx = 1.25; H.sy = 0.8; f.tween(H, { sx: 1, sy: 1 }, 0.2, "out"); shake(2 * big); pop("puff", H.x, H.y, H.z, { scale: big }); sfx("land"); };
const after = (f, H, c) => { const l = []; return f.hook(() => { l.unshift([H.x, H.y, H.z + H.lift]); l.length = Math.min(l.length, 13); for (let i = 3; i < l.length; i += 3) put(H.m, H.anim, H.t, ...l[i], { alpha: 0.5 - i * 0.033, tint: c.map((v) => v * 1.5), glow: 0.9, bias: 0.2 }, H.dir); }); };
const ground = (f, S, high) => (function* () { const { H } = S; H.anim = "jump"; H.t = 0; sfx("jump"); yield leap(f, H, high, 0.42); H.anim = "slam"; H.t = 0; sfx("slamStart"); yield 0.22; yield leap(f, H, 0, 0.13, "in"); H.sx = 1.4; H.sy = 0.6; f.tween(H, { sx: 1, sy: 1 }, 0.3, "out"); sfx("slam"); shake(8); ringUp(f, X, Y, Z, S.L.c); burst(X, Y, Z + 0.1, { n: 34, c: [S.L.c, WHITE], v: 8, up: 3, life: 0.6, size: 4 }); pop("puff", X, Y, Z, { scale: 2 }); })();
const POWERS = [
  null,
  function* (f, S) { const { H } = S, bits = [0, 1, 2].map((i) => f.put(`bit${i}`, "byte_bit", ...line((i - 1) * 0.35), { z: Z + 3.3 + (i === 1 ? 0.2 : 0), fly: true, glow: 0.9 })), tr = after(f, H, S.L.c); yield 0.5; H.dir = 0; H.anim = "jump"; H.t = 0; sfx("jump"); yield leap(f, H, 1.3, 0.34); yield leap(f, H, 1.15, 0.12, "in"); H.anim = "jump"; H.t = 0; sfx("double"); ringUp(f, X, Y, Z + 1.1, [0.5, 1, 1]); burst(X, Y, Z + 1.1, { n: 22, c: [[0.4, 0.9, 1], WHITE], v: 3, up: 0.6, g: 2, life: 0.5, size: 3 }); yield leap(f, H, 2.75, 0.4); bits.forEach((b, i) => { delete f.actors[`bit${i}`]; pop("sparkle", b.x, b.y, b.z, { scale: 1.2 }); sfx("byte", 1, { step: i * 4 }); }); H.anim = "fall"; yield leap(f, H, 0, 0.42, "in"); land(f, S, 1.4); f.unhook(tr); },
  function* (f, S) { const { H } = S; f.walk("hero", ...line(-2.7), 7, "run"); yield 0.6; H.dir = 2; H.anim = "idle"; const w = foes(f, S, [-1.2, 0, 1.2].map((k) => line(k))); w.forEach((q) => { q.dir = 6; }); yield 0.75; const tr = after(f, H, S.L.c); H.anim = "dash"; H.t = 0; sfx("dash"); shake(3); let n = 0; yield move(f, 0.34, (k) => { [H.x, H.y] = line(-2.7 + k * 5.4); H.z = f.s.world.floor(H.x, H.y, 20, 0.1); while (n < 3 && -2.7 + k * 5.4 > -1.2 + n * 1.2) { smash(f, w[n], n, 5, -5); n++; } burst(H.x, H.y, H.z + 0.4, { n: 3, c: [S.L.c, WHITE], v: 1.5, up: 1, life: 0.5, size: 3 }); }); H.anim = "idle"; yield 0.3; f.unhook(tr); H.dir = 0; H.anim = "celebrate"; H.t = 0; yield 0.8; f.walk("hero", X, Y, 6, "run"); yield 0.62; },
  function* (f, S) { const w = foes(f, S, [0, 1, 2, 3, 4].map((i) => [X + Math.cos((i / 5) * TAU + 0.3) * 1.75, Y + Math.sin((i / 5) * TAU + 0.3) * 1.75])); yield 0.7; const tr = after(f, S.H, S.L.c); yield* ground(f, S, 2.5); w.forEach((q, i) => smash(f, q, i, q.x - X, q.y - Y)); yield 0.35; f.unhook(tr); },
  function* (f, S) {
    const { H } = S, m = models.firewall_plate, q = { k: 0 }, plates = f.hook((_, r, t) => { for (let i = 0; i < 4; i++) { const a = t * 1.9 + (i / 4) * TAU; r.sprite(m.sheet, frameOf(m, "idle", 0, ((Math.round((Math.PI / 2 - a) / (Math.PI / 4)) % 8) + 8) % 8), H.x + Math.cos(a) * 0.75, H.y + Math.sin(a) * 0.75, H.z + H.lift + 0.22, { key: S.L.c, glow: 0.5, scale: q.k }); } });
    sfx("shieldUp"); f.tween(q, { k: 1 }, 0.4, "out"); const w = foes(f, S, [0, 1, 2, 3, 4, 5].map((i) => [X + Math.cos((i / 6) * TAU) * 3, Y + Math.sin((i / 6) * TAU) * 3])); yield 0.8; yield* ground(f, S, 1.9); const wave = { r: 0.4 }; f.tween(wave, { r: 6 }, 0.6, "line"); const ring = f.hook((_, r) => { for (let k = 0; k < 4; k++) r.decal(12, X, Y, Z + 0.1 + k * 0.16, wave.r, wave.r, ...S.L.c, clamp(1.3 - wave.r / 5)); }); yield 0.26;
    w.forEach((e, i) => { e.fly = true; sfx("hit"); const d = Math.hypot(e.x - X, e.y - Y), dx = (e.x - X) / d, dy = (e.y - Y) / d; move(f, 0.7, (k) => { e.x = X + dx * (3 + k * 5); e.y = Y + dy * (3 + k * 5); e.lift = Math.sin(k * 3) * 2.4; e.dir = Math.floor(k * 24) % 8; }, () => { delete f.actors[`foe${i}`]; pop("sparkle", e.x, e.y, e.z + 0.4, {}); }); }); yield 0.9; f.unhook(ring); f.unhook(plates); },
  function* (f, S) {
    const { H } = S, tr = after(f, H, S.L.c); yield 0.4; f.look(X, Y, 5.6, wide(1.4, 1.1), 0.9);
    for (let i = 0; i < 3; i++) { H.anim = "jump"; H.t = 0; sfx(i ? "double" : "jump"); if (i) { ringUp(f, X, Y, Z + i * 1.05, WORLDS[i].glow); burst(X, Y, Z + i * 1.05, { n: 20, c: [WORLDS[i].glow, WHITE], v: 3, up: 0.6, g: 2, life: 0.5, size: 3 }); } yield leap(f, H, 1.15 + i * 1.05, 0.33); }
    const q = { d: 0.4, n: 0 }, fan = f.hook((_, r, t) => { for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + q.d * 0.3, c = WORLDS[i % 5].glow, x = X + Math.cos(a) * q.d, y = Y + Math.sin(a) * q.d; put("shot_quantum", "idle", t + i, x, y, Z + 3.3, { glow: 1, scale: 0.9 }); r.beam(x, y, Z + 3.6, X + Math.cos(a) * Math.max(0.3, q.d - 1.6), Y + Math.sin(a) * Math.max(0.3, q.d - 1.6), Z + 3.6, 4, ...c, 0.8); } }); H.anim = "celebrate"; H.t = 0; sfx("shot_quantum"); shake(5); halo(f, Z + 3.6, S.L.c); f.tween(q, { d: 9 }, 0.8, "line"); yield 0.8; f.unhook(fan); H.anim = "fall"; f.look(X, Y, 4.2, wide(1.4, 1.1), 0.45); yield leap(f, H, 0, 0.45, "in"); land(f, S, 2); ringUp(f, X, Y, Z, S.L.c); f.unhook(tr);
  },
];

// ---------------------------------------------------------------- Close-up of the new eyes: drawn on a strip of its own, over the picture
const EYES = { kilobyte: [104, 116], megabyte: [120, 98], gigabyte: [144, 112], gigabyte_plus: [144, 148], terabyte: [176, 140] };
function closeUp(f, id, c) {
  const e = q$(f, ".eyes"), g = e.getContext("2d"), m = models[`eyes_${id}`], img = imageOf(m.sheet), [u, v] = EYES[id], s = { look: 0, k: 0 }, css = (a, b = 1) => `rgba(${a.map((q) => Math.round(q * 255)).join()},${b})`; e.hidden = false;
  const hook = f.hook((_, r, t) => {
    const V = f.view, W = V.W, H = Math.round(Math.min(V.H * 0.42, 200)), k = Math.max(1, Math.round((W / 330) * 2) / 2); if (e.width !== W || e.height !== H) { e.width = W; e.height = H; } e.style.clipPath = `inset(${(1 - s.k) * 50}% 0)`; g.imageSmoothingEnabled = false;
    g.fillStyle = css(c.map((q) => q * 0.16)); g.fillRect(0, 0, W, H); for (let i = 0; i < 46; i++) { const l = 40 + h(i) * 160, x = W - ((t * (500 + h(i, 2) * 900) + h(i, 3) * 2000) % (W + 400)) + 200, y = Math.floor(h(i, 4) * H); g.fillStyle = css(i % 5 ? c : WHITE, 0.25 + h(i, 5) * 0.5); g.fillRect(Math.round(x), y, Math.round(l), 1 + (i % 3)); }
    const w = frameOf(m, "look", s.look / 6 + 0.01), j = s.look === 2 ? Math.round(Math.sin(t * 70)) : 0; g.drawImage(img, w[0], w[1], w[2], w[3], Math.round(W / 2 - u * k * 1) + j, Math.round(H / 2 - v * k), w[2] * k, w[3] * k); g.fillStyle = css(c); g.fillRect(0, 0, W, 2); g.fillRect(0, H - 2, W, 2);
    if (s.look === 2) { const q = (s.glint = (s.glint || 0) + 1), z = Math.max(0, 14 - Math.abs(q - 14)); g.fillStyle = "#fff"; const x = Math.round(W / 2 + 36 * k), y = Math.round(H / 2 - 14 * k); g.fillRect(x - z * 2, y, z * 4, 1 + (z > 6)); g.fillRect(x, y - z, 1 + (z > 6), z * 2); }
  });
  return { s, stop() { f.unhook(hook); e.hidden = true; } };
}

// ---------------------------------------------------------------- The film
export const evolutionSheets = (to, world) => [...["characters/evolution_forms", "characters/evolution_faces", "effects/evolution_parts", "effects/evolution_pad"], ...[to - 1, to].map((i) => `characters/character_${FORMS[i].id}`), `bosses/boss_${LOOK[world - 1].boss[0]}`, `enemies/enemies_w${world}`, "characters/character_byte"];
export function* evolve(f, { from, to, world }) {
  const L = LOOK[world - 1], A = FORMS[from], B = FORMS[to], heart = [X, Y, HEART], rnd = (a, b) => a + Math.random() * (b - a); f.box.classList.add("bars");
  yield* f.set(world, evolutionSheets(to, world));

  // 1. The boss has had enough
  const [boss, words] = L.boss, [bx, by] = [15.4, 10.6], H = f.put("hero", A.id, 10.6, 15.4, { dir: 1 }), S = { L, A, B, H, space: null, part: null }; H.form = A; f.dim = 0.25; const bad = f.put("boss", boss, bx, by, { anim: "stun", dir: 7 }), pip = f.put("pip", "pip", 9.3, 14.6, { fly: true, z: 4.2, dir: 1 });
  f.look(X, Y, 3.9, wide(1.35, 0.9)); f.look(X, Y, 3.9, wide(1.65, 1), 3); if (boss === "corruption_mask") f.hook((q, r, t) => { if (f.actors.boss) glitchCloud(bx, by, bad.z, 3.4, 24)(q, r, t); });
  const hits = f.hook((_, r) => { if (f.actors.boss) r.glow(bx, by, bad.z + 1.2, 120 + Math.sin(f.t * 9) * 20, 1, 0.4, 0.2, 0.3); }); yield* f.fadeIn(0.5);
  const crackle = (n) => { for (let i = 0; i < n; i++) f.later(i * 0.24, () => { if (!f.actors.boss) return; pop("boom", bx + rnd(-1, 1), by + rnd(-1, 1), bad.z + rnd(0.2, 2), { scale: rnd(0.7, 1.2) }); sfx("boom", 0.6); shake(3); bad.flash = [1, 0.8, 0.5, 0.8]; f.tween(bad.flash, { 3: 0 }, 0.15); burst(bx, by, bad.z + 1, { n: 10, c: [[1, 0.6, 0.2], [1, 0.95, 0.6]], v: 5, up: 5, life: 0.6, size: 3 }); }); };
  crackle(5); yield 0.7; yield* f.say(WORLDS[world - 1].bossName, words, { face: `${boss}/stun`, voice: "type_low", hold: 0.9 }); f.quiet();
  crackle(4); sfx("evoCharge"); f.tween(flashOn(bad, WHITE, 0), { 3: 1 }, 1); f.tween(bad, { sx: 1.18, sy: 1.18 }, 1, "in"); H.anim = "hurt"; yield 1;
  delete f.actors.boss; f.unhook(hits); f.white = 1; sfx("bossDead"); shake(9); shatter(boss, "stun", 7, bx, by, bad.z, { piece: 10 }); pop("boom", bx, by, bad.z + 0.4, { scale: 3 }); ringUp(f, bx, by, bad.z, L.c); for (let i = 0; i < 5; i++) burst(bx, by, bad.z + 0.4 + i * 0.5, { n: 26, c: [L.c, WHITE, [1, 0.6, 0.2]], v: 6 + i, up: 7, life: 1.3, size: 4 }); f.walk("hero", 10.4, 15.6, 1, "hurt"); yield 1.5; H.dir = 1;

  // 2. It drops something
  const P = (S.part = f.put("part", `evo_part_${world}`, bx, by, { z: 9, fly: true, scale: 0.5, glow: 0.9 })); f.hook((_, r, t) => { if (P.hidden || !f.actors.part) return; const z = P.z + P.lift + 0.45; r.glow(P.x, P.y, z, 120 * P.scale * 2 + Math.sin(t * 5) * 10, ...L.c, 0.4); if (!f.space.length) for (const w of [26, 12]) r.beam(P.x, P.y, Z - 0.4, P.x, P.y, Z + 9, w + Math.sin(t * 7) * 2, ...L.c, 0.1); for (let i = 0; i < 8; i++) { const q = (t * 0.6 + i / 8) % 1, a = i * 2.4 + t * 2; r.pixel(P.x + Math.cos(a) * 0.6, P.y + Math.sin(a) * 0.6, z - 0.7 + q * 1.5, 4 - q * 3, ...(i % 2 ? L.c : WHITE), 1 - q); } });
  sfx("evoFind"); f.tween(P, { z: 3.9 }, 1.5, "out"); f.look(14.6, 11.4, 4.9, 2, 1.2); yield 1.1; f.title(L.part, "You found hardware!", "calm"); yield 1.6; f.title("");
  f.look(14, 12, 4, wide(2, 1.7), 0.7); yield f.walk("hero", 14.1, 11.9, 6, "run"); f.tween(pip, { x: 12.5, y: 13.3, z: 4.15 }, 0.7); pip.dir = 1;
  H.dir = 1; yield* say(f, S, L.find[0]); yield* f.say("PIP", L.find[1], PIP); f.quiet();

  // 3. Into energy space
  playMusic("evolve"); f.tween(P, { x: X, y: Y, z: Z + 2.1 }, 1.1); sfx("whoosh"); yield f.walk("hero", X + 0.02, Y + 0.02, 4, "walk"); H.dir = 0; f.look(X, Y, 5.2, 1.5, 1.4); yield 0.5; f.hop("hero", 0.25, 0.25); sfx("jump"); yield 0.2;
  S.space = f.open(0, L.pal, heart, 1.3); sfx("warp"); sfx("evoCharge"); shake(5); H.fly = true; H.anim = "evolve"; H.t = 0; f.tween(H, { z: Z + LIFT }, 1.6); f.tween(pip, { alpha: 0 }, 0.3);
  const pad = f.put("pad", "evo_pad", X, Y, { z: Z + 0.55, fly: true, bias: -0.9, scale: 0.02, key: L.c, glow: 0.9 }); f.later(0.7, () => { f.tween(pad, { scale: 0.8 }, 0.6, "out"); sfx("evoFind"); }); const go = f.hook(stream(S)); f.tween(go, { on: 1 }, 1.5); yield 1.9; f.tween(go, { on: 0.35 }, 1);
  // The hardware starts to circle, and the world's own show opens
  const orbit = { a: -0.785, r: 0, z: 1.5, v: 1.7 }; let was = f.t; const ring = f.hook((_, r) => { orbit.a += Math.min(0.05, f.t - was) * orbit.v; was = f.t; P.x = X + Math.cos(orbit.a) * orbit.r; P.y = Y + Math.sin(orbit.a) * orbit.r; P.z = Z + LIFT + orbit.z; }); f.tween(orbit, { r: 1.35, z: 0.1 }, 0.9);
  spinner(H, A.id); S.space = f.open(world, L.pal, heart, 0.9); halo(f, HEART, L.c); sfx("whoosh"); yield 0.6;

  // 4. The show
  yield* SHOWS[world - 1](f, S); count(f, null); f.quiet();

  // 5. The hardware dives in, and two outlines take turns
  f.tween(orbit, { v: 14 }, 0.9, "in"); f.tween(orbit, { r: 0, z: 0.25 }, 1, "in"); f.tween(P, { scale: 0.12 }, 1, "in"); f.look(X, Y, 5.4, 2, 1.6); sfx("evoGather"); yield 1; f.unhook(ring); P.hidden = true; shake(4); sfx("pickup"); halo(f, HEART, WHITE, 5, 0.5);
  f.tween(flashOn(H, INK, 0), { 3: 1 }, 0.5); H.sx = H.sy = 1; const q = { k: 0 }, rounds = settings.flashes ? 6 : 2.5, D = 3.8; let side = 0, cracks = 0; f.tween(S.space, { power: 1.5 }, D); f.tween(go, { on: 1 }, 1); sfx("evoCharge"); f.later(D / 2, () => sfx("evoCharge"));
  const morph = f.hook((_, r, t) => {
    for (const [ox, oy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) put(H.m, "spin", 0, X, Y, H.z + H.lift + Math.sin(f.t * 2.4) * 0.07, { scale: 0.5, sx: H.sx, sy: H.sy, ox, oy, flash: [...(q.k > 0.7 ? WHITE : L.c), H.flash[3]], glow: 0.9, bias: 0.3 }, H.dir); // a bright rim around the outline, before it turns on
    const n = q.k * q.k * rounds; H.dir = Math.floor(n * 16) % 16; const s = q.k > 0.08 ? Math.floor(n * 2 + 0.75) % 2 : 0; if (s !== side) { side = s; H.m = `evo_${(s ? B : A).id}`; sfx("evoTick", 0.8, { step: Math.floor(q.k * 14) }); }
    const w = Math.sin(t * 24) * 0.05 * q.k; H.sx = 1 + w; H.sy = 1 - w; backlight(r, HEART, 170 + q.k * 150, L.c, 0.7); backlight(r, HEART, 110 + q.k * 120, WHITE, 0.5 + q.k * 0.4);
    if (h(Math.floor(t * 11)) < q.k * 0.75) { const a = h(Math.floor(t * 11), 2) * TAU; bolt(X + Math.cos(a) * PAD, Y + Math.sin(a) * PAD, Z + 0.7, X, Y, HEART + 0.3, L.c, 3); bolt(X - Math.cos(a) * 3, Y - Math.sin(a) * 3, HEART + 3, X, Y, HEART, WHITE, 3); }
    // Light breaks out of the shell
    const c = [0.35, 0.5, 0.64, 0.76, 0.87, 0.95].filter((v) => q.k > v).length; if (c !== cracks) { cracks = c; sfx("evoCrack", 1, { step: c }); shake(2 + c); } for (let i = 0; i < c * 2; i++) { const a = h(i, 8) * TAU, l = 0.8 + q.k * 2.4 + Math.sin(t * 9 + i) * 0.3; for (const [e, v] of [[1, 9], [0.6, 4]]) r.beam(X, Y, HEART, X + Math.cos(a) * l * e, Y + Math.sin(a) * l * e, HEART + (h(i, 9) - 0.4) * 2.6 * e, v, ...(v > 5 ? L.c : WHITE), 0.35 + q.k * 0.4); }
  });
  yield f.tween(q, { k: 1 }, D, "line"); H.m = `evo_${B.id}`; H.dir = 0;
  const eyes = closeUp(f, B.id, L.c); stopMusic(0.15); f.tween(eyes.s, { k: 1 }, 0.16, "out"); sfx("evoEyes"); yield 0.55; eyes.s.look = 1; yield 0.45; eyes.s.look = 2; sfx("evoCrack", 1, { step: 6 }); shake(5); yield 0.75;
  f.unhook(morph); f.fade = 1; eyes.stop(); yield 0.28; // a breath in the dark

  // 6. The big moment
  f.fade = 0; f.white = 1.4; playMusic("evolved"); sfx("evoBurst"); shake(9); f.open(6, L.pal, heart, 0.01); go.on = 0.35; H.sx = H.sy = 1; spinner(H, B.id); f.look(X, Y, 5.5, 2); f.look(X, Y, 6.2, 1.6, 1.4); f.tween(flashOn(H, WHITE), { 3: 0 }, 1.1); H.sx = 1.6; H.sy = 0.6; f.tween(H, { sx: 1, sy: 1 }, 0.5, "out");
  shatter(`evo_${A.id}`, "spin", 0, X, Y, Z + LIFT, { piece: 12, scale: 0.5 }); for (let i = 0; i < 3; i++) f.later(i * 0.16, () => halo(f, HEART, i % 2 ? WHITE : L.c, 11, 0.9)); for (let i = 0; i < 5; i++) burst(X, Y, HEART - 0.6 + i * 0.3, { n: 28, c: [L.c, WHITE, ...CONFETTI], v: 6 + i, up: 6, life: 1.5, size: 4 });
  yield 0.7; turn(f, H, 1, 2.4, smooth); [...B.name].forEach((_, i) => f.later(i * 0.07, () => sfx("evoLetter", 1, { step: i }))); f.title(B.name, L.size); if (world === 5) f.later(0.9, () => sfx("evoCrown")); yield 3.3; f.title("");

  // 7. Back in the world, which is bright again
  f.dim = 0; H.form = B; walker(H, B.id, "fall"); H.glow = 0.5; f.shut(0.7); f.unhook(go); delete f.actors.pad; f.look(X, Y, 4.6, wide(1.4, 1.1), 0.6); sfx("whoosh"); H.lift = 0; f.tween(H, { z: Z }, 0.42, "in"); yield 0.43; H.fly = false; land(f, S, 2); sfx("slam"); shake(6); ringUp(f, X, Y, Z, L.c); burst(X, Y, Z + 0.1, { n: 40, c: [L.c, WHITE], v: 7, up: 4, life: 0.8, size: 4 }); Object.assign(pip, { x: X + 1.7, y: Y - 1.5, z: 4.6, dir: 6, alpha: 0 }); f.tween(pip, { alpha: 1 }, 0.4);
  let rain = 1; f.hook((_, r, t) => { if (rain) for (let i = 0; i < many(30); i++) { const k = (t * (0.12 + h(i) * 0.1) + h(i, 2)) % 1; r.pixel(X + (h(i, 3) - 0.5) * 11 + Math.sin(t * 2 + i) * 0.2, Y + (h(i, 4) - 0.5) * 11, 9 - k * 6, 3, ...CONFETTI[i % 4], clamp((1 - k) * 4)); } }); yield 0.5; H.anim = "idle"; f.look(X, Y, 4, 2, 0.5);
  yield* say(f, S, L.me); yield* f.say("PIP", L.joke, PIP); f.quiet();
  f.look(X, Y, 4.2, wide(1.4, 1.1), 0.5); sfx("levelUp"); f.title("NEW POWER", B.perk, "perk low"); f.tween(pip, { x: X + 3.4, y: Y - 3.4, z: 5 }, 0.5); yield 0.9; yield* POWERS[to](f, S); H.anim = "celebrate"; H.t = 0; H.dir = 0; yield Math.max(1.4, lengthOf(models[B.id], "celebrate")); f.title("");

  // 8. The family photo: everybody so far, and who's still to come
  yield* f.fadeOut(0.25); H.hidden = true; const place = (i) => { const k = (i - 2.5) * 0.82; return [X + k + 1.7, Y - k + 1.7]; }, crew = FORMS.map((F, i) => { const [x, y] = place(i), w = f.put(`fam${i}`, `evo_${F.id}`, x, y); spinner(w, F.id); w.glow = 0.4; if (i > to) w.flash = [...INK, 1]; return w; }); Object.assign(pip, { x: X + 2.4, y: Y + 0.2, z: 4.6, dir: 0 });
  f.hook((_, r, t) => { crew.forEach((w, i) => { if (w.alpha < 0.6) return; if (i > to) r.text("?", w.x, w.y, w.z + 1.75 + Math.sin(t * 3 + i) * 0.05, { font, scale: 2, color: [0.8, 0.85, 1] }); else if (i === to) r.glow(w.x, w.y, w.z + 0.6, 90, ...L.c, 0.4); }); }); f.look(X + 1.3, Y + 1.3, 3.8, wide(1.8, 1.3)); yield* f.fadeIn(0.25);
  yield* f.say("PIP", world < 5 ? "Family photo! Everybody say CHEESE.EXE!" : "Family photo! Look at you. All of you. Say CHEESE.EXE!", PIP); f.quiet(); for (let i = 0; i <= to; i++) { f.later(i * 0.09, () => f.hop(`fam${i}`, i === to ? 0.8 : 0.45, 0.4)); f.later(i * 0.09, () => sfx("evoTick", 0.7, { step: i })); } yield 0.75 + to * 0.09; sfx("click"); f.white = 0.8; sfx("evoFind"); yield 1.5;
  if (L.next) { yield* f.say("PIP", L.next, PIP); f.quiet(); }
  for (let i = 0; i < 6; i++) if (i !== to) f.tween(f.actors[`fam${i}`], { alpha: 0 }, 0.4); if (world < 5) { delete f.actors[`fam${to}`]; H.hidden = false; [H.x, H.y] = place(to); H.z = f.s.world.floor(H.x, H.y, 20, 0.1); f.look(15, 15, 3.6, 1, 0.8); yield f.walk("hero", 19, 19, 7, "run") * 0.8; } else yield 0.8;
  rain = 0; yield* f.fadeOut(0.6);
}
