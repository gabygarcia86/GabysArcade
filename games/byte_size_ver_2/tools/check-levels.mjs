/*
 * node tools/check-levels.mjs [01 02 s1 ...]: can every level be finished with a single jump, and which
 * form does each disk and secret need? Without names it checks all of them.
 */
import { getLevel, solve } from "./solver.mjs";
import { LEVELS, SECRETS } from "../js/data.js";
import { Worker, isMainThread, workerData, parentPort } from "node:worker_threads";
import { fileURLToPath } from "node:url";
const all = [...LEVELS.map((l) => l.id), ...SECRETS.map((s) => s.id)];
async function check(id) {
  const lv = await getLevel(id); if (!lv) return { id, text: `${id}: not built yet`, bad: true }; const t0 = Date.now(), best = {}; let r, first = null, odd = [];
  for (let form = 0; form <= 3; form++) { r = solve(lv, form); if (r.error) return { id, text: `${id}: ${r.error}`, bad: true }; first ||= r; odd = r.odd; for (const [k, ok] of Object.entries(r.ok)) if (ok && best[k] === undefined) best[k] = form; if (Object.keys(r.ok).every((k) => best[k] !== undefined)) break; }
  const lost = Object.keys(r.ok).filter((k) => best[k] === undefined), later = Object.entries(best).filter(([, f]) => f > 0).map(([k, f]) => `${k} form ${f}`), bad = best.goal !== 0 || lost.length > 0 || odd.length > 0 || lv.disks.some((d) => !d);
  const foes = lv.ents.filter((e) => e.kind === "foe").length + lv.ents.filter((e) => e.waves).reduce((a, e) => a + e.waves.flat().length, 0);
  return { id, bad, text: `${bad ? "BAD " : "ok  "}${id} ${lv.w}x${lv.d} goal ${best.goal === undefined ? "UNREACHABLE" : `form ${best.goal}`} | disks ${[1, 2, 3].map((n) => best[`disk${n}`] ?? "-").join(" ")} | foes ${foes} bytes ${lv.ents.filter((e) => e.kind === "bit").length} checks ${lv.ents.filter((e) => e.kind === "check").length}${later.length ? ` | later: ${later.join(", ")}` : ""}${lost.length ? ` | CAN'T REACH: ${lost.join(", ")}` : ""}${odd.length ? ` | ${odd.join("; ")}` : ""} (${((Date.now() - t0) / 1000).toFixed(1)} s, ${first.reached} places)` };
}
if (!isMainThread) { const out = []; for (const id of workerData) { try { out.push(await check(id)); } catch (e) { out.push({ id, bad: true, text: `BAD ${id}: ${e.stack}` }); } } parentPort.postMessage(out); }
else {
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : all, N = Math.min(4, ids.length), sets = Array.from({ length: N }, (_, i) => ids.filter((_, k) => k % N === i));
  const out = (await Promise.all(sets.map((l) => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: l }); w.on("message", ok); w.on("error", no); })))).flat().sort((a, b) => (a.id < b.id ? -1 : 1));
  for (const r of out) console.log(r.text); if (out.some((r) => r.bad)) { console.log("Some levels need work."); process.exitCode = 1; } else console.log("Every level can be finished.");
}
