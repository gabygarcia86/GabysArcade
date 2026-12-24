// Copies the files players need into a new folder, ready to publish:
//   node tools/prepare-site.mjs _site
// .github/workflows/publish.yml runs this on every push to main. The files left out stay
// safe in the repository. They just aren't on the website.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MB = 1024 * 1024;

// Skipped only at the top of a game, an app or the repository, such as games/<game>/supabase/.
// Deeper folders with the same name are kept: some games load src/supabase/ in the browser.
const SKIPPED_FOLDERS = new Set(["blender", "art_source", "supabase", "server", "tests", "tools"]);
// Skipped everywhere: notes, database scripts, and projects from Blender (.blend), Pixel Craft
// Studio (.pcs), Art Motion Studio (.ams) and Sprite Stacker Studio (.sss, .sssheet).
const SKIPPED_TYPES = /\.(md|sql|blend|pcs|ams|sss|sssheet)$/i;
// Notes saved as text. Other .txt files, such as font and library licenses, are published.
const README_TEXT = /(^|\/)readme\.txt$/i;

export function isPublished(file) {
  const parts = file.split("/");
  const inProject = (parts[0] === "games" || parts[0] === "apps") && parts.length > 2;
  const local = inProject ? parts.slice(2) : parts;

  if (parts.some((part) => part.startsWith("."))) return false;
  if (local.length > 1 && SKIPPED_FOLDERS.has(local[0])) return false;
  if (local.length === 1 && local[0] === "package.json") return false;
  return !SKIPPED_TYPES.test(file) && !README_TEXT.test(file);
}

function prepareSite(outputFolder) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const output = path.resolve(outputFolder);
  if (existsSync(output) && readdirSync(output).length) {
    throw new Error(`${output} isn't empty. Delete it first, or choose another folder.`);
  }

  const files = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8", maxBuffer: 64 * MB })
    .split("\0")
    .filter(Boolean);
  const totals = { published: { files: 0, bytes: 0 }, skipped: { files: 0, bytes: 0 } };

  for (const file of files) {
    const source = path.join(root, file);
    const total = isPublished(file) ? totals.published : totals.skipped;
    total.files += 1;
    total.bytes += statSync(source).size;
    if (total === totals.skipped) continue;
    const target = path.join(output, file);
    mkdirSync(path.dirname(target), { recursive: true });
    copyFileSync(source, target);
  }

  for (const [name, { files: count, bytes }] of Object.entries(totals)) {
    console.log(`${name}: ${count} files, ${Math.round(bytes / MB)} MB`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) {
    console.error("Say where to put the site: node tools/prepare-site.mjs _site");
    process.exit(1);
  }
  prepareSite(process.argv[2]);
}
