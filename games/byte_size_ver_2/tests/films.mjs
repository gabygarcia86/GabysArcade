/*
 * The evolution films: beats every boss, goes through the results and watches the film to its end.
 * Also skipping, tapping, all graphics presets, phones and the setting without flashes.
 *   node tests/films.mjs            everything (about a minute)
 *   node tests/films.mjs story      one part: story, looks or skip
 */
import { serve, launch, sleep } from "./browser_kit.mjs";
const G = "byteSize2", FORMS = ["byte", "kilobyte", "megabyte", "gigabyte", "gigabyte_plus", "terabyte"], want = process.argv.slice(2), on = (n) => !want.length || want.includes(n);
let bad = 0; const ok = (v, what) => { console.log(`${v ? "ok  " : "FAIL"} ${what}`); if (!v) bad++; };
const srv = await serve(), chrome = await launch();
const open = async (size, settings) => { const p = await chrome.page(srv.url, size, { before: settings ? `localStorage.setItem("byteSize2.settings.v1", ${JSON.stringify(JSON.stringify(settings))});` : "" }); await p.until(`window.${G}?.mode==="ready"`, 40000); await p.key("Space"); await p.until(`${G}.mode==="title" && !${G}.wipe`, 20000); return p; };
// Runs the film as fast as the computer can and looks at it every half second of film time
const watch = (p) => p.eval(`(async () => { const G = ${G}, f = G.film, seen = new Set(), big = new Set(); let next = 0, calls = 0, tris = 0; const out = new Set(); const end = Date.now() + 26000;
  while (!f.done && G.film === f && Date.now() < end) { if (f.busy) { await new Promise((r) => setTimeout(r, 10)); continue; } G.step(); for (const id in f.actors) if (!f.actors[id].hidden) seen.add(f.actors[id].m); if (f.t > next) { next = f.t + 0.5; G.draw(); calls = Math.max(calls, G.R.stats.calls || 0); tris = Math.max(tris, G.R.stats.tris || 0); const b = document.querySelector("#film .big:not([hidden]) .b"); if (b) big.add(b.textContent.replace(/\\u00a0/g, " ")); for (const e of document.querySelectorAll("#film .big:not([hidden]) > *, #film .say:not([hidden]), #film .count:not([hidden]) > *, #film .term:not([hidden])")) { const r = e.getBoundingClientRect(); if (r.width && (r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)) out.add(\`\${e.className || e.tagName}: \${e.textContent.slice(0, 40)} (\${Math.round(r.left)} to \${Math.round(r.right)}, down to \${Math.round(r.bottom)})\`); } await new Promise((r) => setTimeout(r, 0)); } }
  return { t: f.t, done: f.done || G.film !== f, seen: [...seen], big: [...big], calls, tris, out: [...out] }; })()`);
const start = async (p, w) => { await p.eval(`${G}.roll(${G}.films.evolve, { from: ${w - 1}, to: ${w}, world: ${w} }, () => new Promise(() => {}))`); await p.until(`${G}.mode==="film" && !${G}.wipe && ${G}.film?.t > 0.1`, 30000); };
const beat = async (p, w) => { const id = String(w * 5).padStart(2, "0"); await p.eval(`${G}.startLevel("${id}")`); await p.until(`${G}.mode==="play" && ${G}.id==="${id}" && !${G}.wipe`, 30000); await p.eval(`${G}.stage.win("goal")`); await p.until(`document.querySelector('[data-act="next"]')`, 9000); await sleep(800); await p.tap('[data-act="next"]'); await p.until(`${G}.mode==="film" && !${G}.wipe`, 30000); }; // the way a player gets there
const calm = (p, mode) => p.until(`${G}.mode===${JSON.stringify(mode)} && !${G}.wipe`, 20000);
const clean = (p, what) => { ok(!p.problems.length, `${what}: no errors ${p.problems.slice(0, 3).join(" | ")}`); p.close(); };
const PARTS = {
  async story() {
    const p = await open("desktop");
    for (let w = 1; w <= 5; w++) {
      await beat(p, w);
      const r = await watch(p); ok(r.done && r.t > 40, `world ${w}: the film plays to its end (${r.t.toFixed(0)} s, at most ${r.calls} draw calls and ${r.tris} triangles)`); ok(r.seen.includes(`evo_${FORMS[w - 1]}`) && r.seen.includes(FORMS[w]) && r.big.length >= 3, `world ${w}: ${FORMS[w - 1]} becomes ${FORMS[w]}, titles ${r.big.join(", ")}`);
      if (w < 5) { await calm(p, "map"); ok(await p.eval(`${G}.map.world`) === w + 1, `world ${w + 1} is next`); } else { await p.until(`${G}.mode==="film" && ${G}.film.script===${G}.films.ending`, 20000); ok(true, "the ending follows the last evolution"); }
    }
    clean(p, "story");
  },
  async looks() {
    await Promise.all([["phone", "low", 1], ["landscape", "medium", 4], ["small", "ultra", 5]].map(async ([size, quality, w], i) => { const p = await open(size, { quality, flashes: i !== 1 }); await start(p, w); const r = await watch(p); ok(r.done && r.t > 40, `world ${w} on ${size} with ${quality} graphics${i === 1 ? " and no flashes" : ""} (at most ${r.calls} draw calls)`); ok(!r.out.length, `${size}: every text fits on the screen ${r.out.join(" | ")}`); clean(p, size); }));
  },
  async skip() {
    const p = await open("phone"); await beat(p, 1); await p.until(`!document.querySelector("#film .say").hidden`, 20000); await sleep(200); await p.click(195, 300); ok(await p.eval(`${G}.film.line === null || ${G}.film.line.t >= 1000 || ${G}.film.line.done`), "a tap finishes the line");
    await p.eval(`(async () => { const f = ${G}.film; while (f.t < 24) { if (f.busy) await new Promise((r) => setTimeout(r, 10)); else ${G}.step(); } })()`); await p.tap("#skip"); await calm(p, "map"); ok(await p.eval(`document.querySelector("#film").hidden && [...document.querySelectorAll("#film .eyes, #film .count, #film .term")].every((e) => e.hidden)`), "Skip leaves the film from inside energy space, with nothing left behind");
    await p.eval(`for (const k of [2, 3]) ${G}.save.bosses[k - 1] = true`); await beat(p, 4); await p.eval(`(async () => { const f = ${G}.film; while (document.querySelector("#film .term").hidden) { if (f.busy) await new Promise((r) => setTimeout(r, 10)); else ${G}.step(); } })()`); await p.key("Escape"); await calm(p, "map"); ok(await p.eval(`document.querySelector("#film .term").hidden`), "Esc leaves it too"); clean(p, "skip");
  },
};
try { const list = Object.keys(PARTS).filter(on); for (const n of list) await PARTS[n](); } catch (e) { ok(false, e.message); }
await chrome.close(); srv.close(); console.log(bad ? `${bad} problems` : "All good"); process.exit(bad ? 1 : 0);
