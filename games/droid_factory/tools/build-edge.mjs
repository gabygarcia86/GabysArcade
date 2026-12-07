// Bundles the shared combat rules, the item catalog, the arenas and the multiplayer
// server into one file for the Supabase Edge Function:
//   node tools/build-edge.mjs
// Output: supabase/functions/droid-factory/index.ts (paste it into the dashboard editor,
// or deploy with the Supabase CLI). Re-run after changing src/data or src/rules.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fn = "supabase/functions/droid-factory";
const sources = [
  "src/data/catalog.js",
  "src/data/arenas.js",
  "src/rules/rng.js",
  "src/rules/geometry.js",
  "src/rules/stats.js",
  "src/rules/sim.js",
  `${fn}/server.js`,
  `${fn}/entry.js`,
];

const externalImports = [];
let body = "";
for (const rel of sources) {
  let src = readFileSync(path.join(root, rel), "utf8");
  // Relative imports become plain references: everything lives in one module now.
  src = src.replace(/^import\s[^;]*?from\s+["']([^"']+)["'];[ \t]*\r?\n/gm, (m, spec) => {
    if (!spec.startsWith(".")) externalImports.push(m.trim());
    return "";
  });
  src = src.replace(/^export\s+\{[^}]*\};?[ \t]*\r?\n/gm, "");
  src = src.replace(/^export\s+(async\s+function|function|const|let|class)\b/gm, "$1");
  if (/^\s*(import|export)\s/m.test(src)) throw new Error(`Unhandled import/export left in ${rel}`);
  body += `\n// ===== ${rel} =====\n${src}`;
}

const out = `// @ts-nocheck
// GENERATED FILE: do not edit. Built by tools/build-edge.mjs from src/data, src/rules,
// ${fn}/server.js and ${fn}/entry.js.
// Droid Factory multiplayer server (Supabase Edge Function).
${[...new Set(externalImports)].join("\n")}
${body}`;

writeFileSync(path.join(root, fn, "index.ts"), out);
console.log(`Wrote ${fn}/index.ts (${(out.length / 1024).toFixed(1)} KB)`);
