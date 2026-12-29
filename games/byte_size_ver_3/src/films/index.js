/* Which films there are, and starting, updating and skipping them. The films themselves are in the other files here. */
import { G } from "../game/state.js";
import { gfx, post } from "../core/gfx.js";
import { save, store } from "../core/storage.js";
import { sfx } from "../core/audio.js";
import { cam } from "../game/camera.js";
import { enable } from "../core/input.js";
import { need } from "../game/preload.js";
import { Film } from "./director.js";
import { bossIntro, bossDown, unlock } from "./bosses.js";
import { evolve } from "./evolve.js";
import { intro, ending } from "./story.js";
/*
 * names(arg): models it needs. play(f, arg): the film. end(arg): what comes after, also after skipping.
 * inLevel: the game goes on underneath. once: can only be skipped when it has been seen before.
 */
const FILMS = { intro, evolve, ending, bossIntro, bossDown, unlock }; let now = null;
const $ = (id) => document.getElementById(id);
export const filmNames = (name, arg) => FILMS[name].names?.(arg) || [];
export const film = () => now, seen = (name) => !!save.seen[name];
export async function startFilm(name, arg) {
  const D = FILMS[name], key = `${name}${arg?.n ?? arg ?? ""}`; if (!D) return; now?.dispose(); now = null; if (D.names) { G.mode = "load"; G.ui.loading(true, { name: D.title || "Loading", intro: "Popcorn is being compiled..." }); await need(D.names(arg), (k) => G.ui.progress(k)); G.ui.loading(false); }
  const f = new Film(name, { inLevel: !!D.inLevel, canSkip: !D.once || seen(key) }); f.key = key; f.arg = arg; f.D = D; G.mode = "film"; enable(false); cam.free = true; cam.shake = 0; if (!D.inLevel) { post.fade = 0; post.glitch = post.flash = post.hurt = 0; if (G.hero) G.hero.group.visible = false; G.ui.show(false); } if (D.inLevel && !D.hud) G.ui.show(false);
  $("film").hidden = false; for (const b of document.querySelectorAll("#film .bar")) b.hidden = !!D.noBars; $("skip").hidden = !f.canSkip || !!D.noSkip; f.main = D.play(f, arg); now = f; f.main.next(); G.ui.corner?.(); return f;
}
function finish() { const f = now; if (!f) return; now = null; if (!f.inLevel) G.mode = "load"; f.dispose(); $("film").hidden = true; if (G.hero) G.hero.group.visible = true; if (!save.seen[f.key]) { save.seen[f.key] = true; store(); } f.D.end?.(f.arg, f); }
export function updateFilm(dt) { if (!now) return; gfx.dt = dt; let done; try { done = now.update(dt); } catch (e) { console.error(e); done = true; } if (done) finish(); }
export function skipFilm() { if (!now || !now.canSkip || now.D.noSkip || G.ui.fading) return; sfx("ui_ok"); if (now.D.inLevel) return finish(); G.ui.fade(() => finish()); }
document.getElementById("skip")?.addEventListener("click", (e) => { e.stopPropagation(); skipFilm(); });
