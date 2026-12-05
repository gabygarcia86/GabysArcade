// Bundles the shared rules engine, the multiplayer server and the card data into one
// file for the Supabase Edge Function:
//   node tools/build-edge.mjs
// Output: supabase/functions/super-mario-shuffle/index.ts (paste into the dashboard
// editor, or deploy with the Supabase CLI). Re-run after changing js/ or data/.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fn = "supabase/functions/super-mario-shuffle";
const sources = [
  "js/cardManager.js",
  "js/deckManager.js",
  "js/locationManager.js",
  "js/gameRules.js",
  `${fn}/server.js`,
  `${fn}/entry.js`,
];

const externalImports = [];
let body = "";
for (const rel of sources) {
  let src = readFileSync(path.join(root, rel), "utf8");
  // Relative imports become plain references: everything lives in one module now.
  // Import statements never contain ";" before their end, so [^;] can't run into the next one.
  src = src.replace(/^import\s[^;]*?from\s+["']([^"']+)["'];[ \t]*\r?\n/gm, (m, spec) => {
    if (!spec.startsWith(".")) externalImports.push(m.trim());
    return "";
  });
  src = src.replace(/^export\s+\{[^}]*\};?[ \t]*\r?\n/gm, "");
  src = src.replace(/^export\s+(async\s+function|function|const|let|class)\b/gm, "$1");
  if (/^\s*(import|export)\s/m.test(src)) throw new Error(`Unhandled import/export left in ${rel}`);
  body += `\n// ===== ${rel} =====\n${src}`;
}

const cards = JSON.parse(readFileSync(path.join(root, "data/cards.json"), "utf8"));
const locations = JSON.parse(readFileSync(path.join(root, "data/locations.json"), "utf8"));

const out = `// @ts-nocheck
// GENERATED FILE: do not edit. Built by tools/build-edge.mjs from js/*.js,
// ${fn}/server.js, ${fn}/entry.js and data/*.json.
// Super Mario Shuffle multiplayer server (Supabase Edge Function).
${[...new Set(externalImports)].join("\n")}

const CARDS_JSON = ${JSON.stringify(cards)};
const LOCATIONS_JSON = ${JSON.stringify(locations)};
${body}`;

writeFileSync(path.join(root, fn, "index.ts"), out);
console.log(`Wrote ${fn}/index.ts (${(out.length / 1024).toFixed(1)} KB)`);
