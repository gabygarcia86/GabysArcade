/* Every enemy alone against a player who runs and rests, one who never moves (being pushed off the edge counts as a hit), and one who shoots back. Reports broken numbers,
 * enemies that never hit anybody, and how many seconds they last: node tests/enemies.mjs [byte_bug ...] */
import { build } from "../js/kit.js";
import { FOES } from "../js/data.js";
import { Stage, STILL } from "../js/stage.js";
import { createFoe } from "../js/enemies.js";
import { testLoad } from "../js/save.js";
const lv = build({ id: "test", world: 1, seed: 3 }, (k) => { k.size(28, 28, 12).use("gpu_board", "gpu_core", "gpu_fins").floor(2, 2, 24, 24, 3, "gpu_board", 2); k.at(14, 14); }, {}); let bad = 0;
const world = (t) => { for (const [w, l] of Object.entries({ 1: ["byte_bug", "dead_pixel", "fan_bat", "ray_tracer", "virus"], 2: ["leak_blob", "spam_can", "junk_mail", "popup"], 3: ["web_crawler", "heat_sinker", "spark", "overclocker"], 4: ["rogue_av", "phisher", "usb_worm", "trojan_minion", "wall_breaker"] })) if (l.includes(t)) return +w; return 5; };
for (const type of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(FOES)) {
  const run = (shoot, rest) => { // "rest": the player never moves, and the enemy starts close enough to wake a disguised file
    let hits = 0, n = 0; const s = new Stage(lv, testLoad(world(type) - 1, { hearts: 99, maxHearts: 99, shield: 0 }), (e) => { if (e === "hurt" || e === "lock") hits++; if (e === "kill") n++; }), p = s.p; p.x = 14; p.y = 14; const f = createFoe(type, 14, rest ? 12 : 9.5, 3, { range: 9 }); s.foes.push(f); let i = 0;
    for (; i < 60 * 25; i++) { const d = Math.hypot(f.x - p.x, f.y - p.y) || 1, go = !rest && i % 130 < 70 ? 1 : 0, c = go * Math.cos(i / 55), q = go * Math.sin(i / 55); p.hearts = 99; s.step({ ...STILL, mx: shoot ? -(f.y - p.y) / d * 0.7 : c * 0.8, my: shoot ? (f.x - p.x) / d * 0.7 : q * 0.8, fire: shoot, aim: { x: (f.x - p.x) / d, y: (f.y - p.y) / d } }); if (![f.x, f.y, f.z, p.x, p.y, p.z].every(Number.isFinite)) return { broken: true }; if (p.z < -3) return { hits: hits + 1 }; if (shoot && !s.foes.length) break; }
    return { hits, secs: +(i / 60).toFixed(1), left: s.foes.length }; };
  const a = run(false), b = run(true), c = run(false, true), ok = !a.broken && !b.broken && !c.broken && a.hits + c.hits > 0 && !b.left; if (!ok) bad++; console.log(`${ok ? "ok " : "BAD"} ${type.padEnd(14)} hits a runner ${a.hits}x and a sleeper ${c.hits}x in 25 s | shot down in ${b.secs} s, hitting ${b.hits}x${b.left ? `, ${b.left} left` : ""}${a.broken || b.broken ? " BROKEN NUMBERS" : ""}`);
}
console.log(bad ? `${bad} to look at.` : "All enemies work."); process.exit(bad ? 1 : 0);
