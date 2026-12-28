/* Writes art_source/SPRITES.md: every sheet with its models, animations, frame rates and sizes. node tools/list-sprites.mjs */
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
const base = new URL("../assets/sprites/", import.meta.url), out = ["# Sprite list", "", "Made by `node tools/list-sprites.mjs` from the exported JSON files. Run it again after exporting sprites.", "", "- **Directions:** 8 = one picture for each way the model can face, in the order S, SE, E, NE, N, NW, W, SW on screen. 1 = looks the same from all sides.", "- **Frames** are per direction. **Speed** is in frames per second.", "- **Origin:** every frame stores where its top left corner lies, measured from the point where the model stands on the ground.", ""];
for (const dir of readdirSync(base)) for (const f of readdirSync(new URL(`${dir}/`, base)).filter((n) => n.endsWith(".json"))) {
  const j = JSON.parse(readFileSync(new URL(`${dir}/${f}`, base), "utf8")), kb = Math.round(statSync(new URL(`${dir}/${j.sheet || f.replace("json", "webp")}`, base)).size / 1024); out.push(`## ${dir}/${f.replace(".json", "")}`, "");
  if (j.materials) { out.push(`Terrain, ${kb} KB. One row per material, tiles of 32 x 32: ${j.materials.map((m) => `\`${m}\``).join(", ")}. Each row holds 8 color tiles (4 top, 2 wall, 2 edge), 8 glow masks and 8 normal maps.`, ""); continue; }
  out.push(`${kb} KB, ${j.frames.length} pictures.`, "", "| Model | Animation | Directions | Frames | Speed | Repeats | Largest picture |", "| --- | --- | --- | --- | --- | --- | --- |");
  for (const [n, m] of Object.entries(j.models)) for (const [a, q] of Object.entries(m.anims)) { const all = q.dirs.flat().map((i) => j.frames[i]); out.push(`| ${n} | ${a} | ${q.dirs.length} | ${q.n ?? q.dirs[0].length} | ${q.fps ?? "-"} | ${q.loop === false ? "no" : "yes"} | ${Math.max(...all.map((x) => x[2]))} x ${Math.max(...all.map((x) => x[3]))} |`); }
  out.push("");
}
writeFileSync(new URL("../art_source/SPRITES.md", import.meta.url), out.join("\n")); console.log(`${out.length} lines written.`);
