/*
 * The five bosses. A boss picks attacks from the list of its current phase. Every attack is a
 * generator: each `yield` is one frame, so a pattern reads from top to bottom. All of them start
 * with a warning the player can see. HP, phases and attack lists are in BOSSES, ready to tune.
 */
import { T, overlap } from "./physics.js";
import { spawnEnemy } from "./enemies.js";
import { SCORE } from "../config.js";

const FLOOR = 14 * T, TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * k;

export const BOSSES = {
  trojan_horse: {
    name: "TROJAN HORSE", hp: 80, w: 70, h: 78, x: 24, ground: true, rest: [70, 52, 34],
    phases: [["charge", "spit", "gift"], ["charge", "leap", "spit", "gift"], ["charge2", "leap", "rain", "gift", "spit"]],
    says: ["A gift for you! No refunds!", "Fine. The gift is VIOLENCE.", "RELEASE THE EVERYTHING!"],
  },
  email_scam: {
    name: "EMAIL SCAM", hp: 115, w: 78, h: 66, x: 24, air: true, rest: [64, 48, 32],
    phases: [["volley", "notices", "junk"], ["volley", "notices", "hooks", "junk"], ["hooks", "notices2", "flood", "junk", "swoop"]],
    says: ["Dear valued victim, act NOW!", "Your warranty has expired. So will you!", "FINAL NOTICE! FINAL FINAL NOTICE!"],
  },
  binary_code: {
    name: "BINARY CODE", hp: 150, w: 66, h: 80, x: 24, air: true, rest: [58, 44, 30],
    phases: [["columns", "bits", "walls"], ["columns", "split", "walls", "steps"], ["columns2", "split", "spiral", "steps", "walls"]],
    says: ["01000010 01011001 01000101", "ERROR: too many ones.", "THERE ARE ONLY 10 KINDS OF PAIN!"],
  },
  hacker_virus: {
    name: "HACKER-INFECTED VIRUS", hp: 200, w: 72, h: 84, x: 26, air: true, rest: [54, 40, 28, 22],
    phases: [["lanes", "burst", "bugs"], ["lanes", "corrupt", "dash", "bugs"], ["corrupt", "sweep", "dash", "platforms", "bugs"], ["lanes2", "sweep", "platforms", "dash", "burst"]],
    says: ["I'm in. Your password was 'password'.", "Deleting your floor. You're welcome.", "sudo make me a victory!", "Okay, who unplugged my second monitor?"],
  },
  master_virus: {
    name: "THE MASTER VIRUS", hp: 330, w: 92, h: 104, x: 28, air: true, rest: [52, 42, 32, 20],
    phases: [["stomp", "ring", "legion"], ["hooks", "columns", "notices", "legion", "stomp"], ["lanes", "corrupt", "split", "wipe", "legion"], ["wipe", "spiral", "sweep", "stomp", "columns2"]],
    says: ["So. The little number has arrived.", "I learned this from my email.", "I AM the terms and conditions!", "FORMAT. EVERYTHING."],
  },
};
// Where each phase starts, as a share of health
const STEPS = { 3: [0.68, 0.34], 4: [0.76, 0.5, 0.22] };

export function spawnBoss(s, id) {
  const d = BOSSES[id];
  s.enemies = s.enemies.filter((e) => !e.minion);
  s.boss = { id, d, x: d.x * T - d.w / 2, y: FLOOR - d.h - (d.air ? 34 : 0), w: d.w, h: d.h, vx: 0, vy: 0, hp: d.hp, max: d.hp, phase: 0, face: -1, anim: "idle", at: 0, t: 0, flash: 0, intro: 150, weak: 0, dead: false, deadT: 0, script: null, state: "intro", bag: [], alpha: 1, tilt: 0 };
  s.state.switched = false;
}
const set = (b, a) => { if (b.anim !== a) { b.anim = a; b.at = 0; } };
const cx = (b) => b.x + b.w / 2, cy = (b) => b.y + b.h / 2;
const face = (s, b) => { b.face = s.px < cx(b) ? -1 : 1; };
const edge = (s) => [2 * T, s.w - 2 * T];

function* wait(n, each) { for (let k = 0; k < n; k++) { each?.(k); yield; } }
function* warn(s, b, n, sound = "bossWarn") { set(b, "warn"); face(s, b); s.emit(sound, { x: cx(b), y: cy(b) }); yield* wait(n); }
function* glide(s, b, x, y, n) { const x0 = b.x, y0 = b.y; set(b, "move"); if (Math.abs(x - x0) > 8) b.face = x < x0 ? -1 : 1; yield* wait(n, (k) => { const q = (1 - Math.cos(((k + 1) / n) * Math.PI)) / 2; b.x = lerp(x0, x, q); b.y = lerp(y0, y, q); }); }
const minions = (s) => s.enemies.filter((e) => e.minion && !e.dead).length;
function summon(s, kind, x, y) { for (const e of [spawnEnemy(s, kind, x, y, { minion: true, free: true, awake: true })].flat()) { e.appear = 34; e.minion = e.free = true; e.awake = true; e.hp = Math.min(e.hp, 4); } s.emit("summon", { x, y: y - 10 }); }

// ---------------------------------------------------------------- Attacks
const A = {
  // --- Trojan Horse
  *charge(s, b, times = 1) {
    for (let n = 0; n < times; n++) {
      yield* warn(s, b, n ? 26 : 44);
      const dir = b.face, [l, r] = edge(s);
      set(b, "attack_a");
      let v = 1;
      while (dir < 0 ? b.x > l + 1 : b.x + b.w < r - 1) { v = Math.min(4.6 + b.phase * 0.5, v + 0.2); b.x = dir < 0 ? Math.max(l, b.x - v) : Math.min(r - b.w, b.x + v); if (s.t % 7 === 0) s.emit("dust", { x: cx(b) - dir * 30, y: FLOOR }); yield; }
      s.shake = 14;
      s.emit("crash", { x: dir < 0 ? l : r, y: cy(b) });
      // The wall wins: loose capacitors fall and the horse sees stars
      for (let k = 0; k < 2 + b.phase; k++) { const x = l + 20 + s.rand() * (r - l - 40); s.zone(x - 9, 0, 18, FLOOR, 40, 1, { kind: "drop", soft: true }); s.bolt("gear", x, 6, 0, 0, { g: 0.16, wait: 40, r: 7 }); }
      if (n === times - 1) { set(b, "hurt"); b.weak = 100; yield* wait(100, (k) => { b.x += k < 12 ? -dir * 1.2 : 0; }); } else { b.face = -dir; yield* wait(14); }
    }
  },
  *charge2(s, b) { yield* A.charge(s, b, 2); },
  *spit(s, b) {
    for (let n = 0; n < 1 + b.phase; n++) {
      yield* warn(s, b, 28);
      set(b, "attack_b");
      for (let k = 0; k < 3; k++) { const dx = s.px - cx(b); s.bolt("data", cx(b) + b.face * 34, b.y + 24, (dx / 62) * (0.7 + k * 0.32), -3.4 - k * 0.5, { g: 0.12, r: 5 }); s.emit("enemyShoot", { x: cx(b), y: b.y }); yield* wait(9); }
      yield* wait(16);
    }
  },
  *gift(s, b) {
    if (minions(s) > 2) return;
    yield* warn(s, b, 36);
    set(b, "attack_b"); s.emit("bossLaugh");
    b.weak = 50; // the hatch is open
    for (const [k, kind] of [["crawler", "crawler"], ["crawler", "bombug", "crawler"], ["hopper", "bombug", "crawler"]][b.phase].entries()) { summon(s, kind, cx(b) + b.face * (46 + k * 22), FLOOR); yield* wait(12); }
    yield* wait(30);
  },
  *leap(s, b) {
    for (let n = 0; n < b.phase; n++) {
      yield* warn(s, b, 32);
      set(b, "attack_a");
      const [l, r] = edge(s), x0 = b.x, x1 = Math.max(l, Math.min(r - b.w, s.px - b.w / 2));
      s.zone(x1 + 6, FLOOR - 10, b.w - 12, 10, 40, 1, { kind: "drop", soft: true });
      yield* wait(44, (k) => { const q = (k + 1) / 44; b.x = lerp(x0, x1, q); b.y = FLOOR - b.h - Math.sin(q * Math.PI) * 92; });
      s.shake = 14; s.emit("stomp", { x: cx(b), y: FLOOR, big: true });
      for (const d of [-1, 1]) s.bolt("shockwave", cx(b) + d * b.w * 0.4, FLOOR - 2, d * 2.5, 0, { ground: true, r: 7, life: 170, stay: true });
      set(b, "idle"); yield* wait(26);
    }
  },
  *rain(s, b) {
    yield* warn(s, b, 34);
    set(b, "attack_b"); s.shake = 20;
    const [l, r] = edge(s), n = 9, gap = Math.floor(s.rand() * n);
    for (let round = 0; round < 2; round++) { for (let k = 0; k < n; k++) if ((k + round * 4) % n !== gap && k % 2 === round) { const x = l + ((k + 0.5) / n) * (r - l); s.zone(x - 9, 0, 18, FLOOR, 44, 1, { kind: "drop", soft: true }); s.bolt("gear", x, 4, 0, 0, { g: 0.15, wait: 44, r: 7 }); } yield* wait(56); }
  },

  // --- Email Scam
  *volley(s, b) {
    const [l, r] = edge(s), side = s.px < s.w / 2 ? 1 : -1;
    yield* glide(s, b, side > 0 ? r - b.w - 14 : l + 14, 78 + s.rand() * 40, 50);
    yield* warn(s, b, 26);
    set(b, "attack_a");
    for (let k = 0; k < 4 + b.phase * 2; k++) { s.aim("mail", cx(b) + b.face * 30, cy(b), 2.4 + b.phase * 0.25, (s.rand() - 0.5) * 0.5, { r: 6, wave: k % 2 ? 0.8 : 0 }); s.emit("mail", { x: cx(b), y: cy(b) }); yield* wait(13 - b.phase * 2); }
  },
  // Pop-up boxes. Red ones are real, green ones promise prizes and do nothing
  *notices(s, b, rounds = 1) {
    yield* glide(s, b, s.w / 2 - b.w / 2, 40, 44);
    const [l, r] = edge(s), n = 6, w = (r - l) / n;
    for (let q = 0; q < rounds + (b.phase > 0 ? 1 : 0); q++) {
      yield* warn(s, b, 18, "ding");
      set(b, "attack_b");
      const safe = new Set([Math.floor(s.rand() * n)]);
      while (safe.size < 3 - (b.phase > 1 ? 1 : 0)) safe.add(Math.floor(s.rand() * n));
      for (let k = 0; k < n; k++) s.zone(l + k * w + 2, 60, w - 4, FLOOR - 60, 66 - b.phase * 6, safe.has(k) ? 1 : 26, { kind: safe.has(k) ? "fake" : "notice", soft: safe.has(k) });
      yield* wait(98 - b.phase * 6);
    }
  },
  *notices2(s, b) { yield* A.notices(s, b, 2); },
  *junk(s, b) {
    if (minions(s) > 2) return;
    yield* warn(s, b, 30);
    set(b, "attack_b"); s.emit("bossLaugh");
    const [l, r] = edge(s);
    for (const [k, kind] of [["envelope", "envelope"], ["envelope", "mailbomb"], ["mailbomb", "notifier", "envelope"]][b.phase % 3].entries()) { summon(s, kind, k % 2 ? l + 60 : r - 60, kind === "mailbomb" ? FLOOR : 90 + k * 12); yield* wait(10); }
    yield* wait(20);
  },
  // Phishing: hooks come down on lines, with one gap to stand in
  *hooks(s, b) {
    yield* warn(s, b, 34);
    set(b, "attack_a");
    const [l, r] = edge(s), n = 10;
    for (let q = 0; q < 2; q++) { const gap = 1 + Math.floor(s.rand() * (n - 3)); for (let k = 0; k < n; k++) if (k !== gap && k !== gap + 1) { const x = l + ((k + 0.5) / n) * (r - l); s.zone(x - 5, 0, 10, 20, 34, 1, { kind: "drop", soft: true }); s.bolt("hook", x, -10, 0, 1.75 + b.phase * 0.12, { wait: 34, r: 7, ghost: true, line: true }); } yield* wait(86); }
  },
  *flood(s, b) {
    // Unread mail piles up from one side and rolls across the floor
    yield* glide(s, b, b.x < s.w / 2 ? edge(s)[0] + 10 : edge(s)[1] - b.w - 10, 66, 40);
    yield* warn(s, b, 36);
    set(b, "attack_a");
    const from = b.x < s.w / 2 ? 1 : -1, x = from > 0 ? edge(s)[0] : edge(s)[1];
    for (let k = 0; k < 3; k++) { s.zone(from > 0 ? x : x - 30, FLOOR - 34, 30, 34, 30, 96, { kind: "mail", vx: from * 4.4 }); s.emit("mail", { x, y: FLOOR - 20 }); yield* wait(58); }
  },
  *swoop(s, b) {
    for (let n = 0; n < 2; n++) {
      yield* warn(s, b, 30);
      set(b, "attack_a");
      const x0 = b.x, y0 = b.y, [l, r] = edge(s), x1 = b.x < s.w / 2 ? r - b.w - 8 : l + 8;
      yield* wait(64, (k) => { const q = (k + 1) / 64; b.x = lerp(x0, x1, q); b.y = lerp(y0, y0, q) + Math.sin(q * Math.PI) * (FLOOR - b.h - y0 + 4); });
    }
    b.weak = 60; set(b, "hurt"); yield* wait(60);
  },

  // --- Binary Code
  *columns(s, b, rounds = 2) {
    yield* warn(s, b, 24);
    set(b, "attack_a");
    const [l, r] = edge(s), n = 10, w = (r - l) / n;
    for (let q = 0; q < rounds; q++) { for (let k = 0; k < n; k++) if ((k + q) % 2 === 0) s.zone(l + k * w + 1, 0, w - 2, FLOOR, 58 - b.phase * 5, 20, { kind: "bits", bit: q % 2 }); if (b.id === "binary_code") flip(s); yield* wait(72 - b.phase * 5); }
  },
  *columns2(s, b) { yield* A.columns(s, b, 4); },
  *bits(s, b) {
    for (let n = 0; n < 2 + b.phase; n++) { yield* warn(s, b, 20); set(b, "attack_b"); s.ring("orb", cx(b), cy(b), 10, 1.8, n * 0.31, { bit: n % 2 }); s.emit("enemyShoot", { x: cx(b), y: cy(b) }); yield* wait(24); }
  },
  // Walls of ones and zeroes with a hole, rolling across the arena
  *walls(s, b) {
    yield* warn(s, b, 30);
    set(b, "attack_b");
    const [l, r] = edge(s);
    for (let q = 0; q < 2 + b.phase; q++) {
      const from = q % 2 ? 1 : -1, x = from > 0 ? l : r - 14, hole = [FLOOR - 40, FLOOR - 78][Math.floor(s.rand() * 2)];
      s.zone(x, 20, 14, hole - 20, 26, 180, { kind: "bits", bit: q % 2, vx: from * 2.7 });
      if (hole + 38 < FLOOR) s.zone(x, hole + 38, 14, FLOOR - hole - 38, 26, 180, { kind: "bits", bit: q % 2, vx: from * 2.7 });
      yield* wait(74);
    }
  },
  // Comes apart into small numbers. Each one that breaks hurts the whole
  *split(s, b) {
    yield* warn(s, b, 30);
    s.emit("glitch", { x: cx(b), y: cy(b) }); s.emit("split", { x: cx(b), y: cy(b) });
    const n = 5, [l, r] = edge(s);
    b.parts = Array.from({ length: n }, (_, k) => ({ x: cx(b) - 9, y: cy(b) - 9, w: 18, h: 18, vx: Math.cos((k / n) * TAU) * 2.1, vy: Math.sin((k / n) * TAU) * 1.7 - 0.4, bit: k % 2 }));
    yield* wait(230, (k) => {
      for (const q of b.parts) { q.x += q.vx; q.y += q.vy; if (q.x < l || q.x + q.w > r) { q.vx *= -1; q.x = Math.max(l, Math.min(r - q.w, q.x)); } if (q.y < 30 || q.y + q.h > FLOOR) { q.vy *= -1; q.y = Math.max(30, Math.min(FLOOR - q.h, q.y)); } }
      if (k % 70 === 60) { const q = b.parts[Math.floor(s.rand() * n)]; s.aim("orb", q.x + 9, q.y + 9, 1.9); s.emit("enemyShoot", { x: q.x, y: q.y }); }
    });
    const x = Math.max(l + 6, Math.min(r - b.w - 6, s.px < s.w / 2 ? r - b.w - 60 : l + 60));
    const from = b.parts.map((q) => ({ ...q }));
    yield* wait(26, (k) => b.parts.forEach((q, m) => { const z = (k + 1) / 26; q.x = lerp(from[m].x, x + b.w / 2 - 9, z); q.y = lerp(from[m].y, 90 + b.h / 2, z); }));
    b.parts = null; b.x = x; b.y = 90;
    s.emit("glitch", { x: cx(b), y: cy(b) });
  },
  // Builds and deletes steps while the floor turns into data
  *steps(s, b) {
    yield* glide(s, b, s.w / 2 - b.w / 2, 26, 40);
    yield* warn(s, b, 24);
    set(b, "attack_a");
    const [l, r] = edge(s);
    for (let k = 0; k < 4; k++) s.temps.push({ id: `t${k}${s.t}`, plat: true, x: l + 26 + k * ((r - l - 100) / 3), y: FLOOR - 42 - (k % 2) * 26, w: 48, h: 8, dx: 0, dy: 0, warn: 20, life: 230, bit: k % 2 });
    s.zone(l, FLOOR - 12, r - l, 12, 84, 110, { kind: "bits", bit: 0 });
    for (let n = 0; n < 4; n++) { yield* wait(50); s.aim("orb", cx(b), b.y + b.h, 2, 0); s.emit("enemyShoot", { x: cx(b), y: cy(b) }); }
  },
  *spiral(s, b) {
    yield* glide(s, b, s.w / 2 - b.w / 2, 60, 40);
    yield* warn(s, b, 34);
    set(b, "attack_b");
    for (let k = 0; k < 34; k++) { for (const o of [0, Math.PI]) s.bolt("orb", cx(b), cy(b), Math.cos(k * 0.37 + o) * 1.7, Math.sin(k * 0.37 + o) * 1.7, { bit: k % 2 }); if (k % 4 === 0) s.emit("enemyShoot", { x: cx(b), y: cy(b) }); yield* wait(5); }
    b.weak = 60; set(b, "hurt"); yield* wait(60);
  },

  // --- Hacker-Infected Virus
  // Three lanes of code across the arena; one stays free
  *lanes(s, b, rounds = 1) {
    yield* warn(s, b, 24);
    set(b, "attack_a");
    const [l, r] = edge(s), tops = [FLOOR - 128, FLOOR - 78, FLOOR - 28], hs = [48, 48, 28];
    for (let q = 0; q < rounds + Math.min(2, b.phase + 1); q++) { const free = Math.floor(s.rand() * 3); tops.forEach((y, k) => k !== free && s.zone(l, y, r - l, hs[k], 64 - b.phase * 5, 26, { kind: "stream" })); yield* wait(94 - b.phase * 5); }
  },
  *lanes2(s, b) { yield* A.lanes(s, b, 2); },
  *burst(s, b) {
    const [l, r] = edge(s);
    yield* glide(s, b, s.px < s.w / 2 ? r - b.w - 20 : l + 20, 80, 40);
    for (let n = 0; n < 2 + (b.phase > 2 ? 1 : 0); n++) { yield* warn(s, b, 22); set(b, "attack_b"); for (const a of [-0.44, -0.22, 0, 0.22, 0.44]) s.aim("data", cx(b) + b.face * 26, cy(b), 2.3, a, { r: 5 }); s.emit("enemyShoot", { x: cx(b), y: cy(b) }); yield* wait(22); }
  },
  *bugs(s, b) {
    if (minions(s) > 2) return;
    yield* warn(s, b, 30);
    set(b, "attack_b"); s.emit("bossLaugh");
    const [l, r] = edge(s);
    for (const [k, kind] of [["virus", "virus"], ["virus", "drone"], ["speedvirus", "drone"], ["virus", "wingvirus", "virus"]][Math.min(3, b.phase)].entries()) { summon(s, kind, k % 2 ? l + 50 : r - 50, 80); yield* wait(10); }
    yield* wait(16);
  },
  // Overwrites half of the floor for a while
  *corrupt(s, b) {
    yield* warn(s, b, 34);
    set(b, "attack_a");
    const [l, r] = edge(s), n = 6, w = (r - l) / n, start = Math.floor(s.rand() * 2);
    for (let k = 0; k < n; k++) if ((k + start) % 2 === 0 || (b.phase > 2 && k % 3 === start)) s.zone(l + k * w, FLOOR - 16, w, 16, 60, 170, { kind: "corrupt" });
    yield* wait(50);
  },
  // Overwrites platforms instead
  *platforms(s, b) {
    yield* warn(s, b, 30);
    set(b, "attack_a");
    const runs = [];
    s.map.rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] === "=" && row[x - 1] !== "=") { let n = 1; while (row[x + n] === "=") n++; runs.push([x, y, n]); } });
    for (const [x, y, n] of runs) if (s.rand() < 0.6) s.zone(x * T, y * T - 14, n * T, 18, 56, 150, { kind: "corrupt" });
    for (let k = 0; k < 3; k++) { yield* wait(30); s.aim("orb", cx(b), cy(b), 2.2); s.emit("enemyShoot", { x: cx(b), y: cy(b) }); }
  },
  // Blinks away, shows where it's going, and dashes across
  *dash(s, b) {
    for (let n = 0; n < Math.min(3, b.phase + 1); n++) {
      yield* warn(s, b, 20);
      s.emit("glitch", { x: cx(b), y: cy(b) });
      yield* wait(14, (k) => { b.alpha = 1 - k / 14; });
      const [l, r] = edge(s), dir = s.px < s.w / 2 ? -1 : 1;
      b.x = dir < 0 ? r - b.w : l; b.y = Math.max(30, Math.min(FLOOR - b.h - 2, s.p.y + s.p.h - b.h)); b.face = dir;
      s.zone(l, b.y + 14, r - l, b.h - 22, 34, 1, { kind: "drop", soft: true });
      yield* wait(34, (k) => { b.alpha = k / 34; });
      b.alpha = 1; set(b, "attack_b"); s.emit("glitch", { x: cx(b), y: cy(b) });
      while (dir < 0 ? b.x > l : b.x < r - b.w) { b.x = dir < 0 ? Math.max(l, b.x - 6.2) : Math.min(r - b.w, b.x + 6.2); b.trail = true; yield; }
      b.trail = false; s.shake = 8;
    }
    b.weak = 70; set(b, "hurt"); yield* wait(70);
  },
  // One tall beam that crosses the arena. Jump through with the platforms, or outrun it
  *sweep(s, b) {
    yield* glide(s, b, s.w / 2 - b.w / 2, 30, 40);
    yield* warn(s, b, 40);
    set(b, "attack_a");
    const [l, r] = edge(s), from = s.px < s.w / 2 ? 1 : -1;
    s.zone(from > 0 ? l : r - 22, FLOOR - 46, 22, 46, 50, (r - l) / 2.5, { kind: "stream", vx: from * 2.5 });
    s.zone(from > 0 ? r - 22 : l, 60, 22, FLOOR - 60 - 62, 50, (r - l) / 2.5, { kind: "stream", vx: -from * 2.5 });
    yield* wait(50 + (r - l) / 2.5);
  },

  // --- The Master Virus
  *ring(s, b) {
    for (let n = 0; n < 3; n++) { yield* warn(s, b, 24); set(b, "attack_b"); s.ring("orb", cx(b), cy(b), 12, 1.7, n * 0.26, { r: 5 }); s.emit("enemyShoot", { x: cx(b), y: cy(b) }); yield* wait(26); }
  },
  *stomp(s, b) {
    const [l, r] = edge(s);
    for (let n = 0; n < 2; n++) {
      yield* glide(s, b, Math.max(l, Math.min(r - b.w, s.px - b.w / 2)), 14, 40);
      set(b, "warn"); s.emit("bossWarn", { x: cx(b), y: cy(b) });
      s.zone(b.x + 4, 0, b.w - 8, FLOOR, 34, 1, { kind: "drop", soft: true });
      yield* wait(34);
      set(b, "attack_a");
      let v = 1;
      while (b.y < FLOOR - b.h) { v = Math.min(9, v + 0.8); b.y = Math.min(FLOOR - b.h, b.y + v); yield; }
      s.shake = 16; s.emit("stomp", { x: cx(b), y: FLOOR, big: true });
      for (const d of [-1, 1]) s.bolt("shockwave", cx(b) + d * b.w * 0.4, FLOOR - 2, d * 2.7, 0, { ground: true, r: 7, life: 170, stay: true });
      b.weak = 60; yield* wait(60);
    }
  },
  *legion(s, b) {
    if (minions(s) > 2) return;
    yield* warn(s, b, 34);
    set(b, "attack_b"); s.emit("bossLaugh");
    const [l, r] = edge(s), casts = [["armorbug", "flybug"], ["envelope", "splitvirus"], ["deadpixel", "wingvirus", "deadpixel"], ["firebot", "drone"]];
    const cast = casts[(b.cast = ((b.cast ?? -1) + 1) % casts.length)];
    for (const [k, kind] of cast.entries()) { const air = ["flybug", "envelope", "wingvirus", "drone"].includes(kind); summon(s, kind, k % 2 ? l + 54 : r - 54, air ? 90 : FLOOR); yield* wait(12); }
    yield* wait(20);
  },
  // The whole screen, except two marked gaps
  *wipe(s, b) {
    yield* glide(s, b, s.w / 2 - b.w / 2, 16, 44);
    set(b, "warn"); s.emit("siren"); s.emit("say", { text: "SELECT ALL... DELETE!" });
    const [l, r] = edge(s), n = 9, w = (r - l) / n, a = Math.floor(s.rand() * 4), safe = new Set([a, a + 4 + Math.floor(s.rand() * 2)]);
    for (let k = 0; k < n; k++) s.zone(l + k * w, 0, w, FLOOR, 128 - b.phase * 8, safe.has(k) ? 1 : 40, { kind: safe.has(k) ? "safe" : "wipe", soft: safe.has(k) });
    yield* wait(128 - b.phase * 8);
    set(b, "attack_a"); s.shake = 26; s.emit("bigBlast");
    yield* wait(44);
    set(b, "hurt"); b.weak = 90;
    yield* glide(s, b, b.x, FLOOR - b.h - 6, 24); set(b, "hurt");
    yield* wait(80);
  },
};
function flip(s) { s.state.switched = !s.state.switched; s.emit("switch", { x: s.w / 2, y: 60, quiet: true }); }

// ---------------------------------------------------------------- Every frame
export function bossBlocks(s, b) { return b.shift > 0 || b.alpha < 0.5; }

export function stepBoss(s, b) {
  b.t++; b.at++;
  if (b.flash > 0) b.flash--;
  if (b.weak > 0) b.weak--;
  if (b.dead) return dying(s, b);
  if (b.intro > 0) {
    if (b.intro === 150) s.emit("bossIntro", { id: b.id });
    if (b.intro === 110) { set(b, "warn"); s.emit("say", { text: b.d.says[0] }); }
    b.intro--;
    if (b.intro === 0) { set(b, "idle"); s.emit("bossStart", { id: b.id }); }
    return;
  }
  if (s.p.dead) { if (!b.script || b.state !== "gloat") { b.state = "gloat"; b.parts = null; b.alpha = 1; set(b, "idle"); s.zones = []; } return; }
  if (b.hp <= 0) return defeat(s, b);

  const n = b.d.phases.length, next = STEPS[n].filter((k) => b.hp / b.max <= k).length;
  if (next > b.phase) {
    b.phase = next; b.script = null; b.bag = []; b.shift = 100; b.parts = null; b.alpha = 1; b.weak = 0; b.trail = false; b.boxes = null;
    b.state = "phase"; b.y0 = b.y;
    set(b, "phase");
    s.bolts = []; s.zones = []; s.temps = []; s.shake = 24; s.freeze = 8;
    s.emit("phase", { id: b.id, phase: next }); s.emit("say", { text: b.d.says[next] });
    for (const k of [-1, 1]) s.addItem(k < 0 ? "energy" : next % 2 ? "heart" : "shield", cx(b) + k * 20, cy(b), { vx: k * 1.6, vy: -3, loose: true, life: 900 });
    return;
  }
  if (b.shift > 0) { b.shift--; if (!b.d.ground) b.y = lerp(b.y, 70, 0.04); else b.y = Math.min(FLOOR - b.h, b.y + 4); if (b.shift === 0) set(b, "idle"); return contact(s, b); }

  if (!b.script) {
    // Every attack of the phase once, in a random order, before any repeats
    if (!b.bag.length) { b.bag = [...b.d.phases[b.phase]].sort(() => s.rand() - 0.5); if (b.bag.at(-1) === b.last && b.bag.length > 1) b.bag.unshift(b.bag.pop()); }
    b.state = b.last = b.bag.pop();
    b.script = (function* () { yield* rest(s, b); yield* A[b.state](s, b); set(b, "idle"); })();
  }
  if (b.script.next().done) b.script = null;
  contact(s, b);
}
function* rest(s, b) {
  const n = b.d.rest[b.phase], [l, r] = edge(s);
  set(b, "idle");
  if (b.d.ground) { yield* wait(n, () => { face(s, b); if (Math.abs(s.px - cx(b)) > 90) { b.x = Math.max(l, Math.min(r - b.w, b.x + b.face * 0.6)); set(b, "move"); } else set(b, "idle"); b.y = Math.min(FLOOR - b.h, b.y + 4); }); return; }
  // Fliers come low between attacks, within reach
  const x0 = b.x, y0 = b.y, x1 = Math.max(l + 4, Math.min(r - b.w - 4, s.px + (cx(b) < s.px ? -110 : 110) - b.w / 2)), y1 = FLOOR - b.h - 14;
  yield* wait(n, (k) => { const q = (1 - Math.cos(((k + 1) / n) * Math.PI)) / 2; b.x = lerp(x0, x1, q); b.y = lerp(y0, y1, q) + Math.sin(b.t * 0.08) * 1.2; face(s, b); });
}
function contact(s, b) {
  if (b.weak > 0 || b.alpha < 0.7 || s.p.dead) return;
  const list = b.parts || [{ x: b.x + 10, y: b.y + 12, w: b.w - 20, h: b.h - 14 }];
  for (const q of list) if (overlap(s.p, q)) { s.hurt(1, cx(b)); return; }
}
function defeat(s, b) {
  b.dead = true; b.deadT = 0; b.hp = 0; b.script = null; b.parts = null; b.alpha = 1; b.weak = 0;
  set(b, "defeat");
  s.bolts = []; s.zones = []; s.temps = []; s.freeze = 26; s.shake = 40;
  for (const e of s.enemies) if (!e.dead) { e.free = true; s.killEnemy(e, { kind: "admin" }); }
  s.p.inv = 9999;
  s.emit("bossDead", { id: b.id, x: cx(b), y: cy(b) });
}
function dying(s, b) {
  b.deadT++;
  if (b.deadT < 130 && b.deadT % 9 === 0) { s.emit("boom", { x: b.x + s.rand() * b.w, y: b.y + s.rand() * b.h, r: 24 }); s.shake = 6; }
  if (b.y < FLOOR - b.h) b.y = Math.min(FLOOR - b.h, b.y + 1.4);
  if (b.deadT === 130) {
    s.emit("bigBlast", { x: cx(b), y: cy(b) }); s.shake = 34; s.freeze = 6;
    s.award(SCORE.boss, cx(b), cy(b) - 20);
    s.bp += 250 + 150 * s.level.world; s.chips += 2;
    for (let k = 0; k < 26; k++) s.addItem("byte", cx(b), cy(b), { vx: (s.rand() - 0.5) * 7, vy: -2 - s.rand() * 4, loose: true, life: 600 });
  }
  if (b.deadT === 150) b.gone = true;
  if (b.deadT > 330) s.finish("boss");
}
