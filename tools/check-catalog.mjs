// Checks data/catalog.js against the real folders, the sitemap and the size of the site. Run from anywhere:
//   node tools/check-catalog.mjs
// Errors would show up as broken cards on the site. Warnings are worth a look.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { isPublished } from "./prepare-site.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const COMING_SOON = /^\s*coming\s+soon\b/i;
const GUARD_SCRIPT = "assets/js/coming-soon-guard.js";
const STATS_SCRIPT = "assets/js/stats.js";
const SITE_PAGES = ["games.html", "apps.html", "contact.html", "about.html"];
// Public, but always left out of sitemap.xml on purpose.
const NOT_IN_SITEMAP = ["games/touch_the_beat"];
const MB = 1024 * 1024;
// GitHub Pages limits a published site to 1 GB. The warning leaves time to plan a move.
const SITE_LIMIT_MB = 1024;
const SITE_WARNING_MB = 800;

const errors = [];
const warnings = [];
// Public games and apps that belong in sitemap.xml. It must list exactly these.
const publicPages = [];

const sandbox = { window: {} };
vm.runInNewContext(readFileSync(path.join(root, "data/catalog.js"), "utf8"), sandbox);
const catalog = sandbox.window.ARCADE_CATALOG;

const pageTitle = (html) => html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1].trim() ?? "";
const decode = (text) => text.replace(/&amp;/g, "&");

function checkSection(entries, baseFolder) {
  const folders = readdirSync(path.join(root, baseFolder), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
  const listed = new Set();

  for (const entry of entries) {
    const label = `${baseFolder}/${entry.folder}`;
    if (listed.has(entry.folder)) errors.push(`${label}: listed twice`);
    listed.add(entry.folder);

    // Exact-case match, because GitHub Pages paths are case-sensitive and Windows isn't.
    if (!folders.includes(entry.folder)) {
      errors.push(`${label}: folder not found (check the spelling and capitals)`);
      continue;
    }

    const entryPage = path.join(root, entry.url ?? `${label}/index.html`);
    const icon = path.join(root, entry.icon ?? `${label}/icon/icon-256.png`);
    if (!existsSync(entryPage)) errors.push(`${label}: missing entry page`);
    if (!existsSync(icon)) warnings.push(`${label}: missing icon, the card will show its initial`);
    if (!entry.description) warnings.push(`${label}: no description`);
    if (entry.category) errors.push(`${label}: use categories: ["${entry.category}"] instead of category`);
    const categories = entry.categories ?? [];
    if (!Array.isArray(categories)) {
      errors.push(`${label}: categories must be a list, like ["Arcade"]`);
    } else if (categories.length === 0) {
      warnings.push(`${label}: no categories, it will be filed under "Other"`);
    } else if (new Set(categories).size !== categories.length) {
      errors.push(`${label}: categories lists the same name twice`);
    }
    if (entry.added && !/^\d{4}-\d{2}-\d{2}$/.test(entry.added)) {
      errors.push(`${label}: added must look like YYYY-MM-DD`);
    }

    if (existsSync(entryPage) && !readFileSync(entryPage, "utf8").includes(STATS_SCRIPT)) {
      errors.push(`${label}: add <script src="../../${STATS_SCRIPT}" defer></script> after the <title>, or its visits aren't counted`);
    }

    let comingSoon = false;
    if (baseFolder === "games" && existsSync(entryPage)) {
      const html = readFileSync(entryPage, "utf8");
      const title = decode(pageTitle(html));
      if (!title) warnings.push(`${label}: index.html has no <title>`);
      if (title && title !== entry.title) {
        warnings.push(`${label}: catalog title "${entry.title}" differs from <title> "${title}"`);
      }
      comingSoon = COMING_SOON.test(title);
      if (comingSoon && !html.includes(GUARD_SCRIPT)) {
        errors.push(`${label}: Coming Soon game is missing the guard script, so its URL is open`);
      }
    }
    if (!comingSoon && !NOT_IN_SITEMAP.includes(label)) publicPages.push((entry.url ?? `${label}/index.html`).replace(/(^|\/)index\.html$/, "$1"));
  }

  for (const folder of folders) {
    if (!listed.has(folder)) warnings.push(`${baseFolder}/${folder}: folder has no catalog entry`);
  }

  console.log(`${baseFolder}: ${entries.length} catalog entries, ${folders.length} folders`);
}

// Search engines should find every public game and app, except NOT_IN_SITEMAP, and no Coming Soon game.
function checkSitemap() {
  const siteUrl = `https://${readFileSync(path.join(root, "CNAME"), "utf8").trim()}/`;
  const sitemap = readFileSync(path.join(root, "sitemap.xml"), "utf8");
  const listed = [...sitemap.matchAll(/<loc>\s*([^<]*?)\s*<\/loc>/g)].map((match) => match[1]);
  const expected = new Set(["", ...SITE_PAGES, ...publicPages].map((page) => siteUrl + page));

  for (const url of expected) {
    if (!listed.includes(url)) errors.push(`sitemap.xml: add <url><loc>${url}</loc></url>`);
  }
  for (const url of new Set(listed)) {
    if (!expected.has(url)) errors.push(`sitemap.xml: remove ${url} (Coming Soon, left out on purpose, or not a page on the site)`);
    if (listed.indexOf(url) !== listed.lastIndexOf(url)) errors.push(`sitemap.xml: ${url} is listed twice`);
  }
  console.log(`sitemap: ${listed.length} pages listed, ${expected.size} expected`);
}

// Counts committed files plus new ones that aren't ignored, so it's right before a commit too.
// Only published files count toward the limit (see prepare-site.mjs).
function checkSiteSize() {
  let files;
  try {
    const list = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
      cwd: root,
      encoding: "utf8",
      maxBuffer: 64 * MB,
    });
    files = new Set(list.split("\0").filter(Boolean));
  } catch (error) {
    warnings.push(`site size: couldn't be measured (${error.message.split("\n")[0]})`);
    return;
  }

  let bytes = 0;
  let skippedBytes = 0;
  for (const file of files) {
    const fileBytes = statSync(path.join(root, file), { throwIfNoEntry: false })?.size ?? 0;
    if (isPublished(file)) bytes += fileBytes;
    else skippedBytes += fileBytes;
  }
  const size = Math.round(bytes / MB);
  console.log(`site size: ${size} MB of GitHub Pages' ${SITE_LIMIT_MB} MB limit (${Math.round(skippedBytes / MB)} MB more stays in the repository only)`);
  if (bytes >= SITE_WARNING_MB * MB) {
    warnings.push(
      `site size: ${size} MB is past the ${SITE_WARNING_MB} MB mark. GitHub Pages stops at ${SITE_LIMIT_MB} MB, ` +
        "so plan the move to Cloudflare Pages (see Site size in the README)",
    );
  }
}

checkSection(catalog.games, "games");
checkSection(catalog.apps, "apps");
for (const page of ["index.html", "404.html", ...SITE_PAGES]) {
  if (!readFileSync(path.join(root, page), "utf8").includes(STATS_SCRIPT)) errors.push(`${page}: missing ${STATS_SCRIPT}`);
}
checkSitemap();
checkSiteSize();

warnings.forEach((message) => console.warn(`WARNING  ${message}`));
errors.forEach((message) => console.error(`ERROR    ${message}`));
console.log(errors.length || warnings.length
  ? `${errors.length} error(s), ${warnings.length} warning(s)`
  : "Everything looks good.");
process.exit(errors.length ? 1 : 0);
