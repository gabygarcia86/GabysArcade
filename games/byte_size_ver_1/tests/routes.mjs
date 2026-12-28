/*
 * Proves that the real game engine agrees with the level solver: replays the solver's route to the
 * goal, to every disk and to every secret exit inside js/stage.js, button by button.
 *   node tests/routes.mjs [level ids]
 * Enemies are removed and the player can't be hurt, but floors, platforms, holes and pools are real.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { solve } from "../tools/solver.mjs";
import { Stage, DEFAULT_LOADOUT } from "../js/stage.js";
import { TileMap } from "../js/physics.js";

const ROOT = new URL("../", import.meta.url), read = (f) => JSON.parse(readFileSync(new URL(f, ROOT)));
if (isMainThread) {
  const only = process.argv.slice(2), list = read("maps/index.json").filter((l) => !l.id.startsWith("boss") && (!only.length || only.includes(l.id)));
  let bad = 0, at = 0;
  const run = () => new Promise((done) => { const next = () => { const l = list[at++]; if (!l) return done(); const w = new Worker(fileURLToPath(import.meta.url), { workerData: l.file }); w.once("message", (m) => { console.log(m.text); bad += m.bad; }); w.once("error", (e) => { console.log("FAIL", l.id, e); bad++; }); w.once("exit", next); }; next(); });
  await Promise.all(Array.from({ length: 8 }, run));
  console.log(bad ? `${bad} route(s) failed` : "Every route works in the game.");
  process.exitCode = bad ? 1 : 0;
} else {
  const level = read(workerData), r = solve(level), out = [];
  for (const [key, end] of r.got) {
    if (key.startsWith("item") || key.startsWith("check") || key.startsWith("secret")) continue;
    const legs = [{ ...end }];
    for (let n = end.node; n.from; n = n.from) legs.unshift({ node: n.from, macro: n.macro, frames: n.macro[n.macro.lastIndexOf("@") + 1], door: n.macro.includes("door"), t0: n.t0, broken: n.broken });
    const s = new Stage(level, structuredClone(DEFAULT_LOADOUT));
    s.enemies = []; s.purge = null; s.flood = null; s.stepFalls = () => {}; s.objects.forEach((o) => { if (o.t === "ambush") o.done = true; if (o.t === "gate") s.state.open[o.group] = true; });
    const maps = [level.rows, level.rows.map((q) => q.replace(/[BDC]/g, "."))].map((q) => Object.assign(new TileMap(q), { phaseMode: s.map.phaseMode }));
    let why = null, falls = 0;
    const none = { x: 0, up: false, down: false, downP: false, upP: false, jump: false, jumpP: false };
    const tick = (i) => { s.p.inv = 9999; s.freeze = 0; s.step(i); if (s.drain().some((e) => ["fall", "splash", "crushed"].includes(e.type))) falls++; };
    for (const [n, leg] of legs.entries()) {
      const m = leg.macro, kind = m[0];
      // Each move starts exactly where the solver had the player and the platforms
      s.map = maps[leg.broken ? 1 : 0]; // cracked blocks shot away, or still there
      s.t = leg.t0 + 479;
      Object.assign(s.p, structuredClone(leg.node.p), { inv: 9999 });
      s.state.switched = s.map.switched = leg.node.flip;
      for (const o of s.objects) if (o.t === "switch") o.under = Math.abs(o.px + 8 - s.px) < 14 && Math.abs(o.py - s.p.y - s.p.h) < 12;
      let left = false;
      for (let f = 0; f <= leg.frames; f++) {
        const i = { ...none };
        if (kind === "drop") { i.down = f < 3; i.jumpP = f === 1; } else if (kind === "up") i.up = true; else if (kind === "down") i.down = true;
        else if (kind !== "wait") {
          const [d, runup, hold, ad, change, nd] = m;
          if (f < runup) i.x = d; else if (hold || !s.p.ground) { const af = f - runup; i.jumpP = !!hold && af === 0; i.jump = !!hold && af < hold; i.x = change && af > change ? nd : ad; if (!hold && f < runup + 2) i.x = d; if (left && s.p.ground) i.x = 0; }
        }
        tick(i);
        if (!s.p.ground) left = true;
      }
      if (leg.door) { s.step({ ...none, upP: true }); for (let k = 0; k < 40; k++) tick(none); }
      const to = legs[n + 1]?.node.p;
      if (to && !leg.door && Math.hypot(to.x - s.p.x, to.y - s.p.y) > 3) { why = `${JSON.stringify(m)} from ${Math.round(leg.node.p.x / 16)},${Math.round(leg.node.p.y / 16)} ended ${Math.round(s.p.x - to.x)},${Math.round(s.p.y - to.y)} px away`; break; }
      if (falls) { why = `fell after ${JSON.stringify(m)} from ${Math.round(leg.node.p.x / 16)},${Math.round(leg.node.p.y / 16)}`; break; }
    }
    for (let k = 0; k < 3; k++) tick(none);
    const ok = !why && (key === "goal" ? s.over === "goal" : key.startsWith("disk") ? s.newDisks[+key.slice(5) - 1] : s.near?.t === key);
    if (!ok) out.push(`${key}: ${why || `ended at ${(s.p.x / 16).toFixed(1)},${(s.p.y / 16).toFixed(1)}`}`);
  }
  parentPort.postMessage({ bad: out.length, text: `${out.length ? "FAIL" : "ok  "} ${level.id} ${level.name}: ${[...r.got.keys()].filter((k) => !/^(item|check|secret)/.test(k)).join(", ")}${out.length ? "\n       " + out.join("\n       ") : ""}` });
}
