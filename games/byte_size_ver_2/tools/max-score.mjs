/*
 * The highest score the levels allow: every enemy at the best combo, every byte, disk, secret and bonus.
 * The limits in database/supabase-setup.sql are based on it, so run this after changing levels or points:
 *   node tools/max-score.mjs
 */
import { getLevel } from "./solver.mjs";
import { SCORE } from "../js/config.js";
import { FOES } from "../js/data.js";
const BITS = { basic: 3, advanced: 5, elite: 10 }, LOOT = { bits: 14, file: 3 }, foe = (type) => { const t = FOES[type].tier, own = SCORE[t] * 5 + BITS[t] * SCORE.byte; return own + (type === "leak_blob" ? 2 * SCORE.advanced * 5 : type === "trojan_minion" ? SCORE.basic * 5 : 0); };
let total = 0, top = 0; const ids = [...Array.from({ length: 25 }, (_, i) => String(i + 1).padStart(2, "0")), "s1", "s2", "s3", "s4", "s5"];
for (const id of ids) {
  const lv = await getLevel(id), boss = !!lv.boss, secret = id[0] === "s"; let n = 0;
  for (const e of lv.ents) {
    if (e.kind === "foe") n += foe(e.type); if (e.kind === "arena") for (const w of e.waves) { for (const [t] of w) n += foe(t); n += 500; }
    if (e.kind === "bit") n += SCORE.byte; if (e.kind === "crate") n += 20 + (LOOT[e.type] ?? 4) * SCORE.byte; if (e.kind === "crack") n += 50; if (e.kind === "chest") n += 600; if (e.kind === "item") n += 200;
  }
  if (boss) n += 15 * (SCORE.elite * 5 + 100); // the helpers it calls, up to the limit in stage.js
  const run = n + (boss ? SCORE.boss : SCORE.level) + SCORE.timeMax, once = lv.disks.filter(Boolean).length * SCORE.disk + lv.secrets.length * SCORE.secret + (boss || secret ? 1 : 3) * SCORE.challenge + (boss ? SCORE.world : 0) + (secret ? SCORE.warp : 0) + (id === "25" ? SCORE.final : 0);
  top = Math.max(top, run + once); total += run + once; console.log(`${id}  best run ${run}  once ${once}`);
}
console.log(`\nHighest possible score: ${total.toLocaleString("en-US")}. Highest for one level: ${top.toLocaleString("en-US")}.`);
