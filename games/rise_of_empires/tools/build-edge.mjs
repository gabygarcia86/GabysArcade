// Bundles the shared rules engine, the game data and the multiplayer server into one
// file for the Supabase Edge Function:
//   node tools/build-edge.mjs
// Output: supabase/functions/rise-of-empires/index.ts (paste it into the dashboard
// editor, or deploy with the Supabase CLI). Re-run after changing src/data or src/rules.
//
// Each source file becomes a function scope (so helper names can't clash) that returns
// its exports; imports between them become plain variable lookups.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fn = "supabase/functions/rise-of-empires";
const sources = [
  "src/data/units.js",
  "src/data/factions.js",
  "src/data/maps.js",
  "src/rules/rng.js",
  "src/rules/grid.js",
  "src/rules/army.js",
  "src/rules/combat.js",
  "src/rules/engine.js",
  `${fn}/server.js`,
  `${fn}/entry.js`,
];

const modVar = (rel) => "__m_" + rel.replace(/[^a-zA-Z0-9]/g, "_");
const resolve = (from, spec) => path.posix.normalize(path.posix.join(path.posix.dirname(from), spec));

const externalImports = [];
let body = "";
for (const rel of sources) {
  let src = readFileSync(path.join(root, rel), "utf8").replace(/\r\n/g, "\n");
  const exports = [];
  const pre = [];
  src = src.replace(/^import\s+([\s\S]*?)\s+from\s+["']([^"']+)["'];[ \t]*\n/gm, (m, what, spec) => {
    if (!spec.startsWith(".")) { externalImports.push(m.trim()); return ""; }
    const target = resolve(rel, spec);
    if (!sources.includes(target)) throw new Error(`${rel} imports ${target}, which isn't bundled`);
    const names = what.trim().replace(/^\{|\}$/g, "").split(",").map((s) => s.trim()).filter(Boolean)
      .map((s) => { const [a, b] = s.split(/\s+as\s+/); return b ? `${a}: ${b}` : a; });
    pre.push(`const { ${names.join(", ")} } = ${modVar(target)};`);
    return "";
  });
  src = src.replace(/^export\s+\{([^}]*)\};?[ \t]*\n/gm, (m, list) => {
    for (const n of list.split(",").map((s) => s.trim()).filter(Boolean)) exports.push(n);
    return "";
  });
  src = src.replace(/^export\s+(async\s+function|function|const|let|class)\s+([A-Za-z0-9_$]+)/gm, (m, kw, name) => {
    exports.push(name);
    return `${kw} ${name}`;
  });
  if (/^\s*(import|export)\s/m.test(src)) throw new Error(`Unhandled import/export left in ${rel}`);
  const last = rel.endsWith("entry.js");
  body += `\n// ===== ${rel} =====\n`;
  body += last
    ? `{\n${pre.join("\n")}\n${src}\n}\n`
    : `const ${modVar(rel)} = (() => {\n${pre.join("\n")}\n${src}\nreturn { ${[...new Set(exports)].join(", ")} };\n})();\n`;
}

const out = `// @ts-nocheck
// GENERATED FILE: do not edit. Built by tools/build-edge.mjs from src/data, src/rules,
// ${fn}/server.js and ${fn}/entry.js.
// RISE OF EMPIRES game server (Supabase Edge Function "rise-of-empires").
${[...new Set(externalImports)].join("\n")}
${body}`;

writeFileSync(path.join(root, fn, "index.ts"), out);
console.log(`Wrote ${fn}/index.ts (${(out.length / 1024).toFixed(1)} KB)`);
