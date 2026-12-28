/*
 * Fights without a screen: every enemy for 25 seconds, every boss against a simple robot player,
 * and a walk through every level with the enemies switched on. Reports crashes, bad numbers,
 * attacks that never happened and how long bosses last.
 *   node tests/combat.mjs [enemies|bosses|levels]
 */
import { readFileSync } from "node:fs";
import { Stage, DEFAULT_LOADOUT } from "../js/stage.js";
import { ENEMIES } from "../js/data.js";
import { BOSSES } from "../js/bosses.js";
import { spawnEnemy } from "../js/enemies.js";

const read = (f) => JSON.parse(readFileSync(new URL("../" + f, import.meta.url)));
const rng = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
const what = process.argv[2], none = { x: 0, up: false, down: false, downP: false, upP: false, jump: false, jumpP: false, fire: false, fireP: false, swapP: false };
const sane = (s, tag) => { for (const o of [s.p, ...s.enemies, ...s.bolts, ...s.shots, ...(s.boss ? [s.boss] : [])]) if (![o.x, o.y].every(Number.isFinite)) throw new Error(`${tag}: ${o.kind || o.id || "player"} is at ${o.x},${o.y}`); };
let bad = 0;
const fail = (t) => { bad++; console.log("FAIL", t); };

if (!what || what === "enemies") {
  const rows = Array.from({ length: 17 }, (_, y) => (y >= 14 ? "#".repeat(60) : "#" + ".".repeat(58) + "#"));
  const line = [];
  for (const kind in ENEMIES) {
    const s = new Stage({ id: "x", world: 1, w: 60, h: 17, rows, start: [30, 14], objects: [] }, structuredClone(DEFAULT_LOADOUT), { rand: rng(7) });
    const list = [spawnEnemy(s, kind, 40 * 16, ENEMIES[kind].air ? 11 * 16 : 14 * 16)].flat(), anims = new Set();
    let hurt = 0, far = 0;
    const x0 = list[0].x;
    for (let t = 0; t < 1500; t++) {
      s.p.hearts = 3; s.p.armor = 0;
      s.step({ ...none, x: Math.floor(t / 90) % 4 === 1 ? 1 : Math.floor(t / 90) % 4 === 3 ? -1 : 0 });
      sane(s, kind);
      for (const e of s.drain()) if (e.type === "hurt") hurt++;
      for (const e of list) { anims.add(e.anim); far = Math.max(far, Math.abs(e.x - x0)); }
      if (s.p.dead) { s.p.dead = false; }
    }
    if (!anims.has("attack") && !["crawler", "swarmlet", "virus"].includes(kind)) fail(`${kind} never attacked (${[...anims]})`);
    // Then shoot it until it's gone
    let t = 0;
    for (const e of list) while (!e.dead && !e.gone && t++ < 3000) { s.p.hearts = 3; s.step(none); s.hitEnemy(e, 1, { kind: "charge", face: e.face, pierce: true }); }
    if (list.some((e) => !e.dead && !e.gone)) fail(`${kind} can't be defeated`);
    line.push(`${kind} ${hurt}`);
  }
  console.log("Hits on a player who doesn't fight back, 25 s:", line.join(", "));
}

if (!what || what === "bosses") {
  for (const [n, id] of Object.keys(BOSSES).entries()) {
    const level = read(`maps/world${n + 1}/boss_${n + 1}.json`), runs = [];
    const seen = new Set();
    for (let seed = 1; seed <= 6; seed++) {
      const L = structuredClone(DEFAULT_LOADOUT);
      L.maxHearts = L.hearts = 3 + n; L.armorMax = 2 + n; L.stats.damage = 1 + n * 0.25; L.stats.rate = 1 + n * 0.12;
      const s = new Stage(level, L, { rand: rng(seed * 99) });
      let t = 0, dir = 1, hits = 0;
      for (; t < 60 * 240 && !s.over; t++) {
        const b = s.boss, p = s.p, i = { ...none };
        if (!b.gone && !b.dead && b.intro <= 0) {
          const bx = b.x + b.w / 2, dx = bx - s.px, danger = s.zones.find((z) => !z.soft && s.px > z.x - 8 && s.px < z.x + z.w + 8 && z.y + z.h > p.y);
          const bolt = s.bolts.find((q) => Math.hypot(q.x - s.px, q.y - s.py) < 46);
          if (danger) i.x = s.px < danger.x + danger.w / 2 ? -1 : 1; else if (Math.abs(dx) < 80) i.x = -Math.sign(dx); else if (Math.abs(dx) > 150) i.x = Math.sign(dx); else if (p.face !== Math.sign(dx)) i.x = Math.sign(dx);
          if ((bolt || danger?.h < 60 || t % 70 < 2) && p.ground) i.jumpP = true;
          i.jump = p.vy < 0; i.fire = true;
        }
        p.hearts = Math.max(p.hearts, 1) + 0;
        const before = s.hits;
        if (p.hearts + p.armor <= 1) p.armor += 1; // the robot can't die, we count its hits
        s.step(i); hits += s.hits - before;
        seen.add(b.state); sane(s, id); s.drain();
      }
      if (s.over !== "boss") fail(`${id} seed ${seed}: not beaten in 240 s (hp ${s.boss?.hp?.toFixed(0)}, over ${s.over})`);
      runs.push(`${(t / 60).toFixed(0)}s/${hits}`);
    }
    const all = new Set(BOSSES[id].phases.flat());
    const missing = [...all].filter((a) => !seen.has(a));
    if (missing.length) fail(`${id} never used ${missing}`);
    console.log(`${id}: time/hits for a clumsy robot: ${runs.join("  ")}`);
  }
}

if (!what || what === "levels") {
  // A player who can't be stopped, carried through every level from left to right and top to bottom
  for (const l of read("maps/index.json").filter((q) => /^\d/.test(q.id))) {
    const s = new Stage(read(l.file), structuredClone(DEFAULT_LOADOUT), { rand: rng(3) }), n = s.enemies.length;
    try {
      const stops = s.objects.filter((o) => ["enemy", "checkpoint", "ambush", "sign", "switch"].includes(o.t)).sort((a, b) => a.px - b.px);
      for (const o of stops) {
        s.p.x = o.px + (o.t === "ambush" ? o.w * 8 : -40); s.p.y = o.py - 24 + (o.t === "ambush" ? o.h * 16 - 24 : 0); s.p.vy = 0;
        for (let t = 0; t < (o.t === "ambush" ? 400 : 110); t++) { s.p.hearts = 3; s.p.armor = 1; s.p.dead = false; s.over = s.over === "dead" ? null : s.over; if (s.over) break; s.step({ ...none, fire: t % 3 === 0, x: Math.sin(t * 0.05) > 0 ? 1 : -1, jumpP: t % 50 === 1, jump: t % 50 < 20 }); sane(s, l.id); }
        for (const e of s.enemies) if (e.owner && !e.dead && e.appear <= 0) s.killEnemy(e, { kind: "admin" });
        for (let t = 0; t < 40; t++) s.step(none);
        s.over = null; s.p.dead = false; s.drain();
      }
    } catch (e) { fail(`${l.id}: ${e.stack}`); }
  }
  console.log("Levels walked with enemies on.");
}
process.exitCode = bad ? 1 : 0;
console.log(bad ? `${bad} problem(s)` : "Combat is fine.");
