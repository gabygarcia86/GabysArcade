/* Lets Byte stand still for five seconds at every start and checkpoint. Nothing may hurt a player who has just come back:
 * node tests/checkpoints.mjs [01 02 ...] */
import { getLevel } from "../tools/solver.mjs";
import { Stage, STILL } from "../js/stage.js";
import { testLoad } from "../js/save.js";
const all = [...Array.from({ length: 25 }, (_, i) => String(i + 1).padStart(2, "0")), "s1", "s2", "s3", "s4", "s5"], ids = process.argv.slice(2).length ? process.argv.slice(2) : all; let bad = 0, spots = 0;
for (const id of ids) {
  const lv = await getLevel(id), world = id[0] === "s" ? +id[1] : Math.ceil(+id / 5), checks = lv.ents.filter((e) => e.kind === "checkpoint" || e.kind === "check");
  for (const [i, c] of [null, ...checks].entries()) {
    const why = []; let hits = 0; const s = new Stage(lv, testLoad(world - 1, { hearts: 9, maxHearts: 9, shield: 0 }), (n, d) => { if (n === "hurt") { hits++; why.push(`${s.t.toFixed(1)}s`); } }); spots++;
    if (c) { s.place({ x: c.x, y: c.y, z: c.z }); for (let k = 0; k < 6; k++) s.step(STILL); s.die("hit"); for (let k = 0; k < 60; k++) s.step(STILL); s.respawn(); hits = 0; why.length = 0; s.t = 0; }
    for (let k = 0; k < 300; k++) s.step(STILL);
    if (hits) { bad++; const p = s.p; console.log(`${id} ${c ? `checkpoint ${i}` : "start"} (${p.x.toFixed(1)}, ${p.y.toFixed(1)}): hit ${hits}x at ${why.join(" ")}. Near: ${s.foes.map((f) => [f.type, Math.hypot(f.x - p.x, f.y - p.y)]).sort((a, b) => a[1] - b[1]).slice(0, 3).map(([t, d]) => `${t} ${d.toFixed(1)}`).join(", ")}`); }
  }
}
console.log(bad ? `${bad} of ${spots} places aren't safe.` : `All ${spots} places are safe.`); process.exit(bad ? 1 : 0);
