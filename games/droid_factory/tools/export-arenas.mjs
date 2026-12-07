// Writes blender/pipeline/arenas.json from src/data/arenas.js so the Blender arena
// builder places every cover piece exactly on its collider.
//   node tools/export-arenas.mjs
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ARENAS } from "../src/data/arenas.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "blender/pipeline/arenas.json");
writeFileSync(out, JSON.stringify(ARENAS, null, 1));
console.log(`Wrote ${path.relative(root, out)} (${ARENAS.length} arenas)`);
