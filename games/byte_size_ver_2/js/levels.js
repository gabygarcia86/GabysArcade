/* Loads the levels of a world when they're needed, and the pictures each level uses. */
import { WORLDS } from "./config.js";
import { FOES, worldOf } from "./data.js";
import { build } from "./kit.js";
import { BOSS_SHEETS } from "./bosses.js";
import { models, sheet, useTiles } from "./assets.js";
const worlds = new Map();
export const loadWorld = (n) => { if (!worlds.has(n)) worlds.set(n, import(`./levels/world${n}.js`).catch((e) => { worlds.delete(n); throw e; })); return worlds.get(n); };
export async function makeLevel(id) {
  const n = worldOf(id), W = WORLDS[n - 1], [mod] = await Promise.all([loadWorld(n), sheet(`environment/${W.props}`)]), def = mod.LEVELS[id];
  if (def.props) await Promise.all(def.props.map((p) => sheet(`environment/${p}`)));
  const lv = build({ id, world: n, seed: n * 100 + (parseInt(id.replace("s", "9"), 10) || 0), ...def, make: undefined }, def.make, models);
  lv.glow = W.glow; if (lv.boss) lv.bossSheets = BOSS_SHEETS[lv.boss.type]; lv.env = { ...W.env, ...(def.env || {}) }; return lv;
}
// Every sheet the enemies and bosses of a level need
export function sheetsOf(lv) { const l = new Set(); for (const e of lv.ents) { if (e.kind === "foe") l.add(FOES[e.type].sheet); if (e.waves) for (const w of e.waves) for (const [t] of w) l.add(FOES[t].sheet); if (e.type === "trojan_minion") l.add(FOES.byte_bug.sheet); } if (JSON.stringify(lv.ents.map((e) => e.waves || 0)).includes("trojan_minion")) l.add(FOES.byte_bug.sheet); for (const b of lv.bossSheets || []) l.add(b); return [...l]; }
export async function readyLevel(lv) { const W = WORLDS[lv.world - 1], sets = new Set(["shared", W.tiles, ...(lv.sets || [])]); lv.palette.length || lv.palette.push("steel"); await Promise.all([useTiles([...sets], lv.palette), ...sheetsOf(lv).map(sheet)]); }
