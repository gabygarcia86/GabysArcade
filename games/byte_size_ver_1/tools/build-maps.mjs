/*
 * Builds maps/ from tools/levels/ and checks every level with the solver:
 *   node tools/build-maps.mjs            build and check all
 *   node tools/build-maps.mjs 7 8        only these levels
 *   node tools/build-maps.mjs --fast     build without solving
 *   node tools/build-maps.mjs 7 --show   also draw the level in the terminal
 *   node tools/build-maps.mjs 7 --traps  also list places a player can get into but not out of (slower)
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { availableParallelism } from "node:os";
import { solve } from "./solver.mjs";
import { ENEMIES } from "../js/data.js";
import { ARMOR } from "./levels/armor.mjs";

// Worker threads only solve; the main thread builds, checks and writes
if (!isMainThread) {
  const t0 = Date.now(), r = solve(workerData.level, workerData.options);
  delete r.reach; delete r.route; delete r.got;
  parentPort.postMessage({ ...r, ms: Date.now() - t0 });
  process.exit(0);
}
let running = 0;
const queue = [], limit = Math.max(1, Math.min(12, availableParallelism() - 4));
const next = () => { while (running < limit && queue.length) { const { data, done } = queue.shift(); running++; const w = new Worker(fileURLToPath(import.meta.url), { workerData: data }); w.once("message", done); w.once("error", (e) => { throw e; }); w.once("exit", () => { running--; next(); }); } };
const solveInWorker = (data) => new Promise((done) => { queue.push({ data, done }); next(); });

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2), fast = args.includes("--fast"), show = args.includes("--show"), traps = args.includes("--traps"), only = args.filter((a) => !a.startsWith("--"));
const files = ["world1", "world2", "world3", "world4", "world5", "extras"].filter((f) => existsSync(path.join(ROOT, `tools/levels/${f}.mjs`)));
let bad = 0;
const jobs = [];
const index = [];
for (const f of files) {
  const { default: levels } = await import(`./levels/${f}.mjs`);
  for (const l of levels) {
    const data = l.json(), dir = path.join(ROOT, "maps", l.world ? `world${l.world}` : "special"), name = `${/^\d/.test(l.id) ? `level_${l.id}` : l.id}`;
    for (const [kind, x, y, text] of ARMOR[l.id] || []) data.objects.push(kind === "sign" ? { t: "sign", x, y, text } : { t: "item", x, y, kind });
    index.push({ id: l.id, world: l.world, name: l.name, file: `maps/${l.world ? `world${l.world}` : "special"}/${name}.json` });
    if (only.length && !only.some((o) => l.id === o || +l.id === +o)) continue;
    mkdirSync(dir, { recursive: true });
    const count = (t) => data.objects.filter((o) => o.t === t).length, problems = [];
    if (/^\d/.test(l.id) && count("disk") !== 3) problems.push(`${count("disk")} disks`);
    data.objects.forEach((o) => { if (o.x < 0 || o.x >= l.w || o.y > l.h) problems.push(`${o.t} outside at ${o.x},${o.y}`); });
    // Anything standing needs a floor, anything floating needs air
    const at = (x, y) => data.rows[Math.floor(y)]?.[Math.floor(x)] ?? ".";
    for (const o of data.objects) {
      if (["goal", "checkpoint", "sign", "switch", "door", "bonus_door", "warp_door", "flame"].includes(o.t) && /[.LSxy]/.test(at(o.x, o.y))) problems.push(`${o.t} has no floor at ${o.x},${o.y}`);
      if (["disk", "item", "goal", "checkpoint", "sign", "switch", "door", "bonus_door", "warp_door"].includes(o.t) && /[#%^vw~]/.test(at(o.x, ["disk", "item"].includes(o.t) ? o.y : o.y - 1))) problems.push(`${o.t} ${o.kind || ""} inside a wall at ${o.x},${o.y}`);
      // Electric traps belong in the air the player walks through, not inside the floor
      if (o.t === "zap") for (let k = 0; k < o.len; k++) if (/[#%BDC]/.test(at(o.x + (o.dir === "h" ? k : 0), o.y + (o.dir === "h" ? 0 : k)))) { problems.push(`zap is buried at ${o.x},${o.y}`); break; }
      if (o.t === "platform" && 480 % o.period) problems.push(`platform period ${o.period} doesn't divide 480`);
      if (o.t === "crusher" && 480 % (o.period || 180)) problems.push(`crusher period ${o.period || 180} doesn't divide 480`);
    }
    for (const o of data.objects.flatMap((q) => (q.t === "enemy" ? [q] : q.t === "ambush" ? q.foes : []))) {
      const d = ENEMIES[o.kind], wide = Math.ceil(d.w / 32), tall = Math.ceil(d.h / 16), foot = d.air ? o.y : o.y - 1;
      if (!d.air && !/[#%=BDCab<>T]/.test(at(o.x, o.y))) problems.push(`${o.kind} has no floor at ${o.x},${o.y}`);
      for (let j = 0; j < tall; j++) for (const i of [-wide + 1, 0, wide - 1]) if (/[#%BDCvw~^]/.test(at(o.x + i, foot - j))) { problems.push(`${o.kind} is inside something at ${o.x},${o.y}`); j = 99; break; }
    }
    // Walls that a switch swaps: no switch may be close enough for a wall to close on the player, and wherever
    // the walls can lock the player in, there must be a switch to open them again
    if (data.phaseMode === "switch") {
      const sws = data.objects.filter((o) => o.t === "switch"), wall = (x, y, shut) => /[#%BDC]/.test(at(x, y)) || at(x, y) === shut;
      for (const o of sws) for (const x of [o.x - 1, o.x + 1]) if (/[ab]/.test(at(x, o.y - 1) + at(x, o.y - 2))) problems.push(`switch at ${o.x},${o.y} touches a wall it swaps`);
      for (const shut of ["a", "b"]) {
        const seen = new Set(), key = (x, y) => y * l.w + x;
        for (let y0 = 0; y0 < l.h; y0++) for (let x0 = 0; x0 < l.w; x0++) {
          if (seen.has(key(x0, y0)) || wall(x0, y0, shut)) continue;
          const area = [[x0, y0]]; seen.add(key(x0, y0));
          for (const [x, y] of area) for (const [q, w] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (q >= 0 && w >= 0 && q < l.w && w < l.h && !seen.has(key(q, w)) && !wall(q, w, shut)) { seen.add(key(q, w)); area.push([q, w]); }
          const locked = area.some(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => at(x + i, y + j) === shut)), sky = area.some(([, y]) => y === 0), pool = area.some(([x, y]) => at(x, y) === "~"); // a pool puts the player back on land
          if (locked && !sky && !pool && !sws.some((o) => area.some(([x, y]) => x === o.x && y === o.y - 1))) problems.push(`no switch in the area around ${x0},${y0} when the ${shut} blocks are solid`);
        }
      }
    }
    // Every level offers armor, on something you can stand on
    if ((/^\d/.test(l.id) || l.id.startsWith("boss")) && !data.objects.some((o) => o.kind === "armor")) problems.push("no armor to find");
    for (const o of data.objects) if (o.kind === "armor" && !/[#%=BT]/.test(at(o.x, o.y + 1) + at(o.x, o.y + 2))) problems.push(`armor hangs in the air at ${o.x},${o.y}`);
    const kinds = new Set(data.objects.flatMap((o) => (o.t === "enemy" ? [o.kind] : o.t === "ambush" ? o.foes.map((e) => e.kind) : [])));
    if (show) data.rows.forEach((r, y) => console.log(String(y).padStart(2), r));
    let line = `${l.id} ${l.name}: ${l.w}x${l.h}, ${count("enemy") + data.objects.filter((o) => o.t === "ambush").reduce((a, o) => a + o.foes.length, 0)} enemies of ${kinds.size} kinds`;
    jobs.push((async () => {
    if (!fast && !l.meta.arena) {
      const r = await solveInWorker({ level: data, options: { traps } });
      if (!r.ok) problems.push(`${r.timedOut ? "ran out of time before reaching" : "can't reach"}: ${r.missing.join("; ")} (got to x ${r.far})`);
      line += `, solved ${r.nodes} spots in ${(r.ms / 1000).toFixed(1)} s`;
      if (r.stuck.length) problems.push(`no way out from ${r.stuck.slice(0, 24).join(" ")}`);
      if (r.softMissing.length) line += `, ${r.softMissing.length} bytes out of reach: ${r.softMissing.slice(0, 6).map((s) => s.slice(10)).join(" ")}`;
    }
    console.log(`${problems.length ? "PROBLEM" : "ok     "} ${line}`);
    for (const p of problems) console.log(`          ${p}`);
    bad += problems.length ? 1 : 0;
    })());
    // One tile row and one object per line, so a change shows up clearly in git
    const { rows, objects, ...head } = data;
    writeFileSync(path.join(dir, `${name}.json`), `{\n${Object.entries(head).map(([k, v]) => `"${k}": ${JSON.stringify(v)}`).join(",\n")},\n"rows": [\n${rows.map((r) => JSON.stringify(r)).join(",\n")}\n],\n"objects": [\n${objects.map((o) => JSON.stringify(o)).join(",\n")}\n]\n}\n`);
  }
}
await Promise.all(jobs);
writeFileSync(path.join(ROOT, "maps/index.json"), JSON.stringify(index, null, 1) + "\n");
console.log(bad ? `${bad} level(s) need work.` : "All levels are fine.");
process.exitCode = bad ? 1 : 0;
