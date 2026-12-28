/* Terrain textures: models -> tileset_terrain.sss -> one 32x32 tile per layer. node build_tiles.mjs [name ...] */
import { existsSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { connect } from "./sss_client.mjs";
import { steps, LIGHT } from "./vox.mjs";
import { TILES, TILE_NAMES } from "./tiles.mjs";
const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = path.resolve(HERE, ".."), OUT = path.join(SRC, "exports/tilesets"), GAME = path.resolve(HERE, "../../../assets/sprites/tilesets"), win = (p) => p.replaceAll("/", "\\");
for (const d of [OUT, GAME, path.join(SRC, "tilesets"), path.join(HERE, "look")]) mkdirSync(d, { recursive: true });
const WORLDS = [["steel", "hazard"], ...["gpu_", "ram_", "cpu_", "mb_", "hd_"].map((p) => TILE_NAMES.filter((n) => n.startsWith(p)))], s = await connect(), want = process.argv.slice(2).filter((a) => !a.startsWith("--"));
for (const [i, list] of WORLDS.entries()) {
  const id = `tileset_${["shared", "gpu", "ram", "cpu", "motherboard", "drive"][i]}`; if (want.length && !want.includes(id)) continue;
  const t0 = Date.now(), file = path.join(SRC, "tilesets", `${id}.sss`), again = existsSync(file), models = list.flatMap((n) => TILES[n]);
  const pr = again ? await s.call("open_project", { path: win(file) }) : await s.call("create_project", { name: id }), project_id = pr.project_id ?? pr.id;
  const info = await s.call("get_project_info", { project_id }), old = (info.models || []).map((m) => m.name);
  for (const n of (info.spritesheets || info.sheets || []).map((m) => m.name)) await s.call("delete_spritesheet", { project_id, sheet: n });
  for (const n of old) await s.call("rename_model", { project_id, model: n, name: `old ${n}` });
  await s.batch(LIGHT.filter((l) => l.args.name !== "Sky"));
  await s.batch([{ tool: "set_light_intensity", args: { light: "ambient", intensity: 0.86 } }, { tool: "set_light_intensity", args: { light: "Sun", intensity: 0.4 } }]);
  for (const m of models) await s.batch(steps(m));
  for (const n of old) await s.call("delete_model", { project_id, model: `old ${n}` });
  for (const kind of ["color", "normal"]) {
    const sheet = `${id}_${kind}`; await s.call("create_spritesheet", { name: sheet });
    for (const m of models) { if (kind === "normal" && m.name.endsWith("_glow")) continue; const top = /_top/.test(m.name); await s.call("render_to_spritesheet", { sheet, model: m.name, yaw: 0, elevation: top ? 90 : 0, zoom: 1, width: 80, height: 80, normal_maps: kind === "normal" }); }
    await s.call("set_packing_settings", { sheet, trim: false, padding: 0, spacing: 0, border: 0, share_equal: false, algorithm: "maxrects", multiple_pages: false, max_width: 1024, max_height: 4096, power_of_two: false, square: false, rotate: false });
    await s.call("export_spritesheet", { sheet, folder: win(OUT), name: sheet, preset: "html5", texture: "png" });
  }
  again ? await s.call("save_project", { project_id }) : await s.call("save_project_as", { project_id, path: win(file) });
  await s.call("close_project", { project_id });
  console.log(id, models.length, "models", ((Date.now() - t0) / 1000).toFixed(1), "s");
}
s.close();
execFileSync("python", [path.join(HERE, "pack_tiles.py"), OUT, GAME], { stdio: "inherit" });
setTimeout(() => process.exit(0), 300);
