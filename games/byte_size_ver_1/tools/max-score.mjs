/* The highest score anyone could reach, and the limits used in database/supabase_leaderboard.sql. */
import { readFileSync } from "node:fs";
import { ENEMIES } from "../js/data.js";
import { SCORE } from "../config.js";
const LOOT = { small: 1, medium: 2, large: 6, special: 8 };
const foe = (kind) => { const d = ENEMIES[kind]; return (d.group || 1) * (SCORE[d.tier] + LOOT[d.tier] * SCORE.byte) + (kind === "splitvirus" ? 200 : 0); };
let total = 0, once = 0, best = 0;
for (const l of JSON.parse(readFileSync(new URL("../maps/index.json", import.meta.url)))) {
  const level = JSON.parse(readFileSync(new URL(`../${l.file}`, import.meta.url)));
  if (level.warp) continue;
  let n = level.bonus ? 0 : SCORE.noDamage;
  if (level.boss) { n += SCORE.boss + 26 * SCORE.byte; once += SCORE.world; } else if (level.bonus) once += SCORE.bonus + SCORE.warp; else n += SCORE.level + SCORE.timeBonusMax;
  for (const o of level.objects) {
    if (o.t === "enemy") n += foe(o.kind);
    if (o.t === "ambush") n += SCORE.medium + o.foes.reduce((a, f) => a + foe(f.kind), 0);
    if (o.t === "item") n += o.kind === "byte" ? SCORE.byte : o.kind === "gem" ? SCORE.gem : 0;
    if (o.t === "disk") once += SCORE.disk;
    if (o.t === "secret") once += SCORE.secret;
  }
  if (/^\d/.test(l.id)) once += SCORE.allDisks;
  total += n; best = Math.max(best, n);
}
console.log(`Levels ${total}, once only ${once}, together ${total + once}. Best single level ${best}.`);
