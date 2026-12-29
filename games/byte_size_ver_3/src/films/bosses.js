/* The films inside levels: a boss makes its entrance, a boss falls and its world recovers, a new world opens. */
import { T, gfx, post, setArea } from "../core/gfx.js";
import { AREAS, BOSSES, WORLDS } from "../config.js";
import { save, store } from "../core/storage.js";
import { enable, lock } from "../core/input.js";
import { sfx, playMusic } from "../core/audio.js";
import { G } from "../game/state.js";
import { bank, complete, points } from "../game/game.js";
import { bits, burst, puff, ring, spark } from "../game/fx.js";
import { cam } from "../game/camera.js";
import { orbit, EASE, rnd } from "./director.js";
const color = (n) => AREAS[`w${n}`].accent;
function backToGame() { G.mode = "play"; cam.free = false; G.ui.show(true); G.ui.refresh(); enable(true); lock(); G.ui.corner?.(); }

// ---------------------------------------------------------------- A boss comes in
const SUB = { 1: "A gift with a mind of its own", 2: "Unsubscribe is not an option", 3: "Ones, zeros and very bad manners", 4: "Hacker-Invaded Virus", 5: "Root of all errors" };
const ENTER = {
  *1(f, b) { b.y = 16; f.move(1.5, { at: [5, 1.2, -4], to: [4.4, 1, -3], look: [0, 9, 7], lookTo: [0, 2.2, 7], fov: 52, ease: "in" }); sfx("whoosh"); yield* f.wait(0.75, (t) => (b.y = 16 * (1 - (t / 0.75) ** 2))); b.y = 0; sfx("slam"); f.shake(1); puff({ x: 0, y: 0, z: b.z }, 26, undefined, { size: 1.6, speed: 8 }); ring({ x: 0, y: 0, z: b.z }, 0xffc53d, 10, 0.7); yield* f.wait(0.8); sfx("neigh"); b.play("special", { once: true }); yield* f.shot(1.5, { at: [2.6, 1.3, 1.2], to: [1.7, 1.6, 2], look: [0, 3.4, 7], fov: 40 }); },
  *2(f, b) { b.a.root.visible = false; f.move(2.2, { at: [0, 2, -8], to: [0, 2.6, -3], look: [0, 3.4, 7], fov: 50 }); for (let i = 0; i < 7; i++) { sfx("notify", 0.8); const x = rnd(-5, 5), y = rnd(1.5, 6); burst({ x, y, z: 6 }, [0xff5de8, 0xffffff, 0x5db4ff], 12, { speed: 3, gravity: 0 }); spark("ring", x, y, 6, 0, 0, 0, 0xff5de8, 2.4, 0.5); yield* f.wait(0.42 - i * 0.045); } b.a.root.visible = true; b.y = 9; sfx("mail"); yield* f.wait(0.6, (t) => (b.y = 9 * (1 - EASE.out(Math.min(1, t / 0.6))))); b.y = 0; sfx("popup"); ring({ x: 0, y: 0.2, z: 7 }, 0xff5de8, 9, 0.7); yield* f.shot(1.4, { at: [-3.4, 2, 0], to: [-2.2, 2.6, 1], look: [0, 3.4, 7], fov: 42 }); },
  *3(f, b) { b.a.cut = b.a.cutTo = 1; b.a.uniform("uCut", 1); b.a.root.visible = false; f.move(2.4, { at: orbit([0, 0, 7], 11, 8, Math.PI + 0.9, Math.PI + 0.2, 1.6, 2.2), look: [0, 2, 7], fov: 50, ease: "lin" }); sfx("evoGather"); yield* f.wait(1.5, () => f.swirl([0, 0.2, 7], [0x5dff8a, 0xffe14d, 0xffffff], 3.4, 2.6, 5, { h: 2, pull: 2.4 })); b.a.root.visible = true; b.a.dissolve(0, 0.9); sfx("blink"); yield* f.wait(1); yield* f.shot(1.1, { at: [2.4, 1, 1.4], to: [1.8, 1.3, 2.2], look: [0, 2.6, 7], fov: 42 }); },
  *4(f, b) { b.y = 12; f.move(2.3, { at: [-3, 0.8, -1], to: [-1.8, 1, 0], look: [0, 8, 7], lookTo: [0, 2.4, 7], fov: 50 }); sfx("dig"); yield* f.wait(1.7, (t) => { b.y = 12 * (1 - EASE.io(Math.min(1, t / 1.7))); b.yaw = Math.PI + Math.sin(t * 3) * 0.8 * (1 - t / 1.7); if (Math.random() < 0.4) spark("smoke", rnd(-1, 1), b.y + 5, 7, 0, 1, 0, 0x9dff5d, 1.2, 0.8, { power: 0.8 }); }); b.y = 0; b.yaw = Math.PI; sfx("slam"); f.shake(0.7); puff({ x: 0, y: 0, z: 7 }, 16, 0xb6ff9a, { size: 1.4, speed: 6 }); post.glitch = 0.7; sfx("glitch"); yield* f.shot(1.5, { at: [2.6, 1.2, 1.4], to: [1.6, 1.8, 2], look: [0, 3, 7], fov: 42 }); },
  *5(f, b) { b.y = -11; sfx("overload"); f.move(3.4, { at: [0, 1.4, -12], to: [0, 1.6, -7], look: [0, 1, 7], lookTo: [0, 5.5, 7], fov: 54 }); for (let i = 0; i < 5; i++) { f.shake(0.6); sfx("crush"); const n = i + 1, a = (i / 5) * 6.28; f.bolt([Math.sin(a) * 13, 14, 7 + Math.cos(a) * 9], [Math.sin(a) * 4, 0, 7 + Math.cos(a) * 4], color(n), { w: 0.1, life: 0.3 }); ring({ x: 0, y: 0.1, z: 7 }, color(n), 5 + i * 2, 0.7); yield* f.wait(0.28); } sfx("bossPhase"); yield* f.wait(1.5, (t) => { b.y = -11 * (1 - EASE.out(Math.min(1, t / 1.5))); f.shake(0.35); if (Math.random() < 0.6) puff({ x: rnd(-4, 4), y: 0, z: 7 + rnd(-4, 4) }, 2, 0xb08fd0, { size: 1.8, speed: 4 }); }); b.y = 0; yield* f.shot(1.7, { at: [-4.6, 1, -2], to: [-3.2, 2, -0.5], look: [0, 5.4, 7], lookTo: [0, 7, 7], fov: 46 }); yield* f.line("Corruptor", "You're a file, little one. And I am the Recycle Bin.", 2.6); },
};
export const bossIntro = {
  inLevel: true,
  *play(f, n) {
    const b = G.boss, short = G.introSeen === n; f.home = { x: b.x, y: b.y, z: b.z, yaw: b.yaw }; if (short) { cam.free = false; b.play("roar", { once: true }); sfx("bossRoar"); f.canSkip = false; yield* f.wait(0.9); return; } G.introSeen = n; enable(false); G.hero.face.set("wow", 6); sfx("bossIntro"); yield* ENTER[n](f, b);
    sfx("bossRoar"); b.play("roar", { once: true }); f.shake(0.8); post.chroma = 0.012; f.big(BOSSES[n].name.toUpperCase(), SUB[n], n === 5 ? 0xff3d5a : color(n), true); const h = n === 5 ? 6.6 : 3; yield* f.shot(1.9, { at: [0, h * 0.5, n === 5 ? -4 : -0.5], to: [0, h * 0.62, n === 5 ? -2.6 : 0.6], look: [0, h, 7], fov: 50, fn: () => (post.chroma *= 0.94) }); f.big(""); const B = G.body; yield* f.shot(0.6, { at: [f.pos.x, f.pos.y, f.pos.z], to: [B.x, B.y + 2.6, B.z - 7], look: [0, h, 7], lookTo: [0, 1.6, 0], fov: 50, fovTo: 58, blur: 0 });
  },
  end(n, f) { const b = G.boss; if (!b) return; Object.assign(b, f.home); b.a.cut = b.a.cutTo = 0; b.a.uniform("uCut", 0); b.a.root.visible = true; b.play("idle"); b.awake = true; post.chroma = 0; backToGame(); },
};

// ---------------------------------------------------------------- A boss falls and the world breathes again
export const bossDown = {
  inLevel: true, noSkip: true,
  *play(f, b) {
    const n = b.n, first = !save.bosses.includes(n), h = n === 5 ? 5 : 2.4, B = G.body, L = G.level; b.first = first; if (first) save.bosses.push(n); if (first) save.form = Math.max(save.form, Math.min(4, n)); bank(); save.bytes += BOSSES[n].bytes; save.stats.bytes += BOSSES[n].bytes; G.run.got += BOSSES[n].bytes; store(); G.hero.face.set("wow", 5);
    const a = Math.atan2(B.x - b.x, B.z - b.z), far = n === 5 ? 15 : 9; f.move(n === 5 ? 4.2 : 3.2, { at: orbit([b.x, 0, b.z], far, far * 0.8, a + 0.5, a - 0.9, 1.6, h + 1), look: [b.x, h, b.z], fov: 50, ease: "lin" }); yield* f.wait(n === 5 ? 3.9 : 3, () => { if (Math.random() < 0.2) f.shake(0.4); }); sfx("bossDead"); post.flashColor.set(0xd9ffe8); post.flash = 1; f.shake(0.9);
    // what's left of it flows into Byte: that's where the next evolution comes from
    const hero = [B.x, B.y + 0.8, B.z]; setArea(L.area, "", 0); for (const c of [color(n), 0xffffff]) ring({ x: b.x, y: 0.1, z: b.z }, c, 26, 1.6); f.confetti([0, 5, 0], 110, 13); playMusic("victory"); B.yaw = a + Math.PI; for (let i = 0; i < 12; i++) { const y = a + Math.PI + [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2, 2.5, -2.5, 3.1][i]; if ([0.1, 0.3, 0.5].every((q) => G.world.ray(B.x, B.y + 0.9, B.z, Math.sin(y + q), 0, Math.cos(y + q), 5.6) > 5.4)) { B.yaw = y; break; } } f.move(2.3, { at: [B.x + Math.sin(B.yaw + 0.5) * 5, B.y + 0.7, B.z + Math.cos(B.yaw + 0.5) * 5], to: [B.x + Math.sin(B.yaw + 0.1) * 3.4, B.y + 1, B.z + Math.cos(B.yaw + 0.1) * 3.4], look: [B.x, B.y + 0.8, B.z], fov: 46 }); sfx("evoGather");
    yield* f.wait(1.2, () => { for (let i = 0; i < 3; i++) { const p = [b.x + rnd(-1.5, 1.5), h + rnd(-1, 1), b.z + rnd(-1.5, 1.5)], s = rnd(0.6, 0.9); spark(Math.random() < 0.5 ? "one" : "zero", p[0], p[1], p[2], (hero[0] - p[0]) / s, (hero[1] - p[1]) / s, (hero[2] - p[2]) / s, [color(n), 0xffffff][i % 2], 0.4, s, { drag: 0, gravity: 0 }); } }); G.hero.once("victory", { lock: 9 }); G.hero.face.set("star", 9); sfx("life"); bits(B, color(n), 40, { lift: 3, r: 1 }); f.big(n === 5 ? "THE COMPUTER IS SAVED" : `WORLD ${n} RESTORED`, WORLDS[n - 1].name, color(n), true); yield* f.wait(3); f.big("");
  },
  end(b) { G.god = true; G.ui.show(true); cam.free = false; complete({ boss: b.n, evolve: b.first, bossBytes: BOSSES[b.n].bytes }); },
};

// ---------------------------------------------------------------- Back in the Computer Core, a new gate opens
export const unlock = {
  inLevel: true,
  *play(f, n) {
    const mx = n === "matrix", e = G.level.objs.find((q) => (mx ? q.k === "matrixGate" : q.k === "worldGate" && q.n === n)), c = mx ? 0x4dff88 : color(n), s = Math.sin(e.yaw), k = Math.cos(e.yaw), at = (d, u, side = 0) => [e.x + s * d + k * side, e.y + u, e.z + k * d - s * side]; G.hero.group.visible = false; f.cap("Meanwhile, somewhere in the Computer Core...");
    yield* f.shot(2.4, { at: at(24, 11, 7), to: at(15, 5, 3), look: at(0, 3.4), fov: 50 }); f.cap(""); sfx("rise"); f.shake(0.4); yield* f.shot(1.3, { at: at(11, 1.2, 2), to: at(9.6, 1.4, 1.6), look: at(0, 3.2), fov: 48, fn: () => { f.shake(0.22); if (Math.random() < 0.5) spark("square", e.x + rnd(-3, 3) * k, e.y + 0.3, e.z - rnd(-3, 3) * s, 0, rnd(1, 3), 0, c, 0.24, 0.8); } });
    G.shut = 0; if (mx) G.world.press("matrix"); else G.world.press(`w${n}`); G.objs.refresh(); sfx("gate"); sfx("unlock"); f.flash(0.5, c); for (let i = 0; i < 3; i++) ring({ x: e.x, y: e.y + 3, z: e.z }, c, 5 + i * 2, 0.6 + i * 0.25, { rx: Math.PI / 2, rz: 0 }); burst({ x: e.x, y: e.y + 3, z: e.z }, [c, 0xffffff], 70, { speed: 9, spread: 2, life: 1.2 }); f.beam(e.x, e.y, e.z, 2.4, 3.2, 46, c, 0.4);
    f.big(mx ? "THE MATRIX IS OPEN" : `WORLD ${n} UNLOCKED`, mx ? "All 125 floppy disks" : WORLDS[n - 1].name, c, true); sfx("levelUp"); yield* f.shot(3, { at: at(9.6, 1.4, 1.6), to: at(13, 4.6, -4), look: at(0, 4), fov: 48, fovTo: 54, fn: () => f.swirl([e.x, e.y, e.z], [c, 0xffffff], 4, 3.4, 1, { size: 0.44 }) }); f.big(""); yield* f.line("Pip", mx ? "You found ALL of them? Then up you go. Mind the falling letters." : WORLDS[n - 2].line);
  },
  end(n) { G.shut = 0; G.world.press(n === "matrix" ? "matrix" : `w${n}`); G.objs.refresh(); backToGame(); },
};
export { T, gfx };
