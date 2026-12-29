/*
 * What gets downloaded when, in two steps. First only what the main menu shows. Once that can be used, the
 * rest of the game follows quietly in the background, in the order a player gets to it. Starting a level
 * before that is done shows the loading screen, which waits for just what that level needs.
 */
import { loadAll, loadQuietly, missing } from "../core/assets.js";
import { loadTextures, SURFACES } from "../core/gfx.js";
import { save } from "../core/storage.js";
import { FORMS, WEAPONS, WORLDS } from "../config.js";
import { levelData, MATRIX } from "../levels/index.js";
import { namesFor } from "./game.js";
import { filmNames } from "../films/index.js";
import { GAG_MODELS } from "../ui/gags.js";

// Step 1. The menu shows the plaza and the first world's terrace from one side, so it leaves out what it can't see
const MENU_AREAS = ["hub", "w1"], MENU_PROPS = ["cpu_tower", "lamp", "hologram", "cable_bundle"];
export const MENU_SURFACES = ["plastic", "metal", "panel", "pcb"]; // the rest of the textures come later: until then, small things like bow ties are plain
export function menuLevel() { const L = levelData("hub"); return { ...L, solids: L.solids.filter((s) => MENU_AREAS.includes(s.look?.area || L.area)), props: L.props.filter((p) => MENU_PROPS.includes(p.k)), objs: [], foes: [] }; }
export const menuNames = () => [`character_${FORMS[save.form].model}`, "character_byte", "character_pip", `weapon_${WEAPONS[save.weapon].model}`, ...[1, 2, 3].filter((n) => n <= save.up.firewall).map((n) => `armor_${n}`), ...MENU_AREAS.flatMap((a) => [`block_${a}`, `slab_${a}`]), "disc_hub", "prop_far_tower", ...MENU_PROPS.map((k) => `prop_${k}`)];
export async function loadMenu(onStep) {
  let a = 0, b = 0; const all = MENU_SURFACES.length * 3, tell = () => onStep?.((a / all) * 0.5 + b * 0.5);
  await Promise.all([loadTextures(MENU_SURFACES, () => { a++; tell(); }), loadAll(menuNames(), (n, m) => { b = n / Math.max(1, m); tell(); })]);
}

// Step 2. Byte's silly props first, then what New Game or Continue opens, then everything else
function* later() {
  yield GAG_MODELS; const done = (id) => save.levels[id]?.done;
  if (!save.started) yield filmNames("intro"); yield namesFor("hub");
  const ids = WORLDS.flatMap((w) => [1, 2, 3, 4, 5].map((k) => `${w.n}-${k}`).concat(`b${w.n}`)); ids.sort((a, b) => !!done(a) - !!done(b));
  for (const id of ids) { yield namesFor(id); if (id[0] === "b") yield filmNames(+id[1] === 5 ? "ending" : "evolve", +id[1]); if (id === "1-1" && save.started) yield filmNames("intro"); }
  for (const w of WORLDS) yield namesFor(`s${w.n}`); for (const id of MATRIX) yield namesFor(id);
}
export const rest = { done: false, running: null };
export function loadRest() { return (rest.running ??= (async () => { const parts = later(); await loadQuietly(parts.next().value); await loadTextures(Object.keys(SURFACES)); for (const names of parts) await loadQuietly(names); rest.done = true; })().catch((e) => { console.warn(`Byte Size 3: the rest of the game isn't loaded yet (${e.message}). It's tried again when it's needed.`); rest.running = null; })); }

/* What the loading screen waits for. When something still can't be downloaded, it throws an error with `lost`. */
export async function need(names, onStep) {
  let a = 0, b = 0; const all = Object.keys(SURFACES).length * 3, tell = () => onStep?.((a / all) * 0.3 + b * 0.7);
  for (let go = 0; go < 2; go++) { await Promise.all([loadTextures(Object.keys(SURFACES), () => { a = Math.min(all, a + 1); tell(); }), loadAll(names, (n, m) => { b = Math.max(b, m ? n / m : 1); tell(); })]); if (!missing(names).length) break; }
  const lost = missing(names); if (lost.length) throw Object.assign(new Error(`${lost.length} files couldn't be downloaded`), { lost });
}
