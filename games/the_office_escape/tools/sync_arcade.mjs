/*
 * Copies the games of Gaby's Arcade into the last room: one picture with every game's icon
 * and a list of their names. Run it after adding, renaming or publishing a game:
 *
 *   node games/the_office_escape/tools/sync_arcade.mjs          needs ffmpeg
 *   node games/the_office_escape/tools/sync_arcade.mjs --check  only says if it's out of date
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createContext, runInContext } from "node:vm";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const game = path.join(here, ".."), root = path.join(game, "..", "..");
const TILE = 256, COLS = 8;

const sandbox = { window: {} };
runInContext(readFileSync(path.join(root, "data/catalog.js"), "utf8"), createContext(sandbox));
const decode = (s) => s.replace(/&amp;/g, "&").replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"');

export const games = sandbox.window.ARCADE_CATALOG.games.map((g) => {
  const html = readFileSync(path.join(root, "games", g.folder, "index.html"), "utf8");
  const title = decode((html.match(/<title>([^<]*)<\/title>/) || [])[1]?.trim() || g.title);
  const soon = /^coming soon/i.test(title);
  return { folder: g.folder, title: title.replace(/^coming soon\s*[-:]?\s*/i, ""), soon, icon: path.join(root, g.icon || `games/${g.folder}/icon/icon-256.png`) };
}).filter((g) => existsSync(g.icon));
export const logo = path.join(root, "icon/icon-256.png");

const rows = Math.ceil((games.length + 1) / COLS);
const source = `/* Made by tools/sync_arcade.mjs from data/catalog.js. Don't edit it by hand. */
export const ATLAS = { file: "assets/ui/arcade_games.webp", cols: ${COLS}, rows: ${rows}, logo: ${games.length} };
export const GAMES = [
${games.map((g) => `  { folder: ${JSON.stringify(g.folder)}, title: ${JSON.stringify(g.title)}, soon: ${g.soon} },`).join("\n")}
];
`;
const listFile = path.join(game, "src/data/arcade_games.js"), picture = path.join(game, "assets/ui/arcade_games.webp");
export const upToDate = () => existsSync(picture) && existsSync(listFile) && readFileSync(listFile, "utf8").replace(/\r/g, "") === source;

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--check")) {
    console.log(upToDate() ? "The arcade room matches the catalog." : "Out of date: run node games/the_office_escape/tools/sync_arcade.mjs");
    process.exit(upToDate() ? 0 : 1);
  }
  const files = [...games.map((g) => g.icon), logo];
  const scaled = files.map((_, i) => `[${i}:v]format=rgba,scale=${TILE}:${TILE}:flags=lanczos[t${i}]`);
  const layout = files.map((_, i) => `${(i % COLS) * TILE}_${Math.floor(i / COLS) * TILE}`).join("|");
  execFileSync("ffmpeg", ["-v", "error", "-y", ...files.flatMap((f) => ["-i", f]), "-filter_complex", `${scaled.join(";")};${files.map((_, i) => `[t${i}]`).join("")}xstack=inputs=${files.length}:layout=${layout}:fill=0x070b16[o]`, "-map", "[o]", "-frames:v", "1", "-c:v", "libwebp", "-quality", "82", picture], { stdio: "inherit" });
  writeFileSync(listFile, source);
  console.log(`${games.length} games, ${games.filter((g) => g.soon).length} of them coming soon.`);
}
