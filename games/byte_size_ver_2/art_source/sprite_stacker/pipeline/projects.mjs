/* Which models go into which project and sheet. ZOOM makes one 32-voxel cell exactly 64 pixels wide on screen. */
import { HEROES } from "./heroes.mjs";
import { ENEMIES } from "./enemies.mjs";
import { BOSSES } from "./bosses.mjs";
import { SETS } from "./props.mjs";
import { SPINS, FACES, PARTS, PAD } from "./evolution.mjs";
export const ZOOM = Math.SQRT2;
const enemies = (...names) => names.map((n) => ENEMIES.find((e) => e.name === n));
const BUGS = [["byte_bug", "dead_pixel", "fan_bat", "ray_tracer", "virus"], ["leak_blob", "spam_can", "junk_mail", "popup"], ["web_crawler", "heat_sinker", "spark", "overclocker"], ["rogue_av", "phisher", "usb_worm", "trojan_minion", "wall_breaker"], ["ransomware", "corrupt_file", "glitch", "null_pointer", "broken_exe"]];
export const PROJECTS = [
  ...HEROES.map((m) => ({ id: `character_${m.name}`, folder: "characters", outline: true, models: () => [m] })),
  ...BUGS.map((list, i) => ({ id: `enemies_w${i + 1}`, folder: "enemies", outline: true, models: () => enemies(...list) })),
  ...BOSSES.map((m) => ({ id: `boss_${m.name}`, folder: "bosses", outline: true, models: () => [m] })),
  ...["props_gpu", "props_ram", "props_cpu", "props_mb", "props_hd", "objects"].map((id) => ({ id, folder: id === "objects" ? "objects" : "environment", models: () => SETS[id] })),
  { id: "items", folder: "items", outline: true, models: () => SETS.items },
  { id: "effects", folder: "effects", models: () => SETS.effects },
  { id: "evolution_forms", folder: "characters", outline: true, models: () => SPINS },
  { id: "evolution_faces", folder: "characters", models: () => FACES },
  { id: "evolution_parts", folder: "effects", outline: true, models: () => PARTS },
  { id: "evolution_pad", folder: "effects", models: () => [PAD] },
  { id: "npcs", folder: "characters", outline: true, models: () => SETS.npcs },
];
