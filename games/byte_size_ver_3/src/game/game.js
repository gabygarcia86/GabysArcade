/*
 * One visit of a level, from loading it to leaving it: the loop, points, checkpoints, secrets, disks,
 * dying, winning and saving. What's on screen around it comes from src/ui, the films from src/films.
 */
import { T, gfx, post, render } from "../core/gfx.js";
import { loadAll } from "../core/assets.js";
import { AREAS, FORMS, POINTS, WORLDS, FOES, WEAPONS } from "../config.js";
import { save, store, levelSave, levelOpen, worldOpen, matrixOpen, totalScore, diskCount, worldDone, needs } from "../core/storage.js";
import { input, poll, enable, unlock, showDash } from "../core/input.js";
import { sfx, sound, ear, playMusic, stopMusic } from "../core/audio.js";
import { G, newRun } from "./state.js";
import { World } from "./world.js";
import { Stage, PROP_NAMES, KIT_NAMES } from "./stage.js";
import { Objects, OBJECT_NAMES, HUB_NAMES } from "./objects.js";
import { Hero } from "./actor.js";
import { spawnPlayer, updatePlayer, heal, refreshStats } from "./player.js";
import { updateGun, updateShots, resetGun, blast } from "./combat.js";
import { FOE_NAMES, spawnFoes, updateFoes, clearFoes, updateWaves } from "./enemies.js";
import { makeBoss, BOSS_NAMES } from "./bosses.js";
import { updateDangers, clearDangers } from "./danger.js";
import { updateFx, clearFx, drawShots, burst, ring, bits } from "./fx.js";
import { updateCam, resetCam, cam, shake } from "./camera.js";
import { levelData, LEVELS, MATRIX } from "../levels/index.js";
export const BACKUPS = 3;
export const heroNames = (form = save.form) => [`character_${FORMS[form].model}`, "character_byte", ...WEAPONS.map((w) => `weapon_${w.model}`), "armor_1", "armor_2", "armor_3"];
export const namesFor = (id) => { const L = levelData(id); return [...KIT_NAMES(L), ...PROP_NAMES(L), ...OBJECT_NAMES, ...(L.hub ? HUB_NAMES : []), ...FOE_NAMES(L), ...(L.bossId ? BOSS_NAMES(L.bossId) : []), ...heroNames()]; };

export function closeLevel() { clearFoes(); G.boss?.dispose(); G.boss = null; G.objs?.dispose(); G.objs = null; G.stage?.dispose(); G.stage = null; clearFx(); clearDangers(); resetGun(); G.world = null; }
/*
 * Opens a level. o.at: where Byte stands (default: the start), o.run: a visit that goes on (coming back
 * from a secret level), o.quiet: no title card.
 */
export async function openLevel(id, o = {}) {
  G.mode = "load"; enable(false); G.ui.loading(true, levelData(id)); const L = levelData(id); await loadAll(namesFor(id), (n, all) => G.ui.progress(n / Math.max(1, all))); G.epoch = (G.epoch || 0) + 1;
  closeLevel(); G.level = L; G.dead = false; G.slow = 1; G.stop = 0; G.freeze = 0; G.finish = 0; G.god = !!G.cheat; G.leaving = false; G.time = 0; post.glitch = post.hurt = post.flash = 0; G.bossDone = false;
  G.run = o.run || newRun(id); G.run.id = id; G.run.taken ||= new Set(); G.run.got ||= 0; if (!o.run) G.lives = BACKUPS;
  const w = (G.world = new World(L)); L.objs.forEach((d, i) => { if (G.run.taken.has(i) && d.solid !== undefined) w.break(w.solids[d.solid]); }); for (const s of G.run.switches || []) w.press(s); w.events.length = 0;
  G.shut = 0; if (L.hub) { G.shut = [2, 3, 4, 5].find((n) => worldOpen(n) && !save.seen[`unlock${n}`]) || (matrixOpen() && !save.seen.unlockmatrix ? "matrix" : 0); for (let n = 1; n <= 5; n++) { if (worldOpen(n) && G.shut !== n) w.press(`w${n}`); if (save.bosses.includes(n)) w.press(`done${n}`); } if (matrixOpen() && G.shut !== "matrix") w.press("matrix"); for (let k = 0; k < 80; k++) w.step(1 / 20); w.events.length = 0; }
  G.stage = new Stage(w, L); if (!G.hero || G.hero.form !== save.form) { G.hero?.dispose(); G.hero = new Hero(save.form); gfx.scene.add(G.hero.group); } else { G.hero.setForm(save.form); gfx.scene.add(G.hero.group); } G.hero.setWeapon(save.weapon, true); G.hero.face.set("happy");
  const ls = L.hub ? null : levelSave(id); G.objs = new Objects(L, hooks, { disks: ls?.disks, bonusDone: !!save.bonus[id], taken: G.run.taken, warped: G.run.warped }); if (L.hub) for (const e of G.objs.list) if (["big"].includes(e.k) && save.hub.picked.includes(e.i)) { e.on = false; e.m.visible = false; }
  const s = o.at || L.spawn; spawnPlayer(s, !o.run); showDash(save.up.move > 1); G.start = { ...L.spawn }; G.canRam = save.up.move > 3; if (o.run?.hp) { G.hp = Math.min(G.maxHp, o.run.hp); } spawnFoes(L); if (o.run) G.run.foes = o.run.foes;
  if (L.bossId) { G.boss = makeBoss(L.bossId); G.boss.awake = false; }
  if (L.timed) G.clock = L.timed; else G.clock = 0; G.warnAt = 10; playMusic(L.music || L.area); updateCam(0.016, w, G.body); for (let i = 0; i < 3; i++) { G.stage.update(1 / 60, w.t); G.objs.update(1 / 60); } G.foes.forEach((f) => f.a.update(0.02));
  gfx.renderer.compile(gfx.scene, gfx.camera); render(0.016, new T.Vector3(G.body.x, G.body.y, G.body.z)); post.fade = 0; G.ui.enterLevel(L, o); G.ui.loading(false); G.mode = "play"; enable(true); if (L.bossId) G.film?.("bossIntro", L.bossId); else if (G.shut && G.film) G.film("unlock", G.shut); else if (!o.quiet) G.ui.title(L); save.started = true; store(); return L;
}
// ---------------------------------------------------------------- Points
export const best = () => (G.level?.hub ? 0 : save.levels[G.run.id]?.best || 0);
export const shownScore = () => totalScore() - best() + Math.max(best(), G.run?.points || 0);
export function points(n, at, kind) { if (G.level.hub) { save.extra += n; } else G.run.points += n; if (at) G.ui.pop(`+${n}`, at, kind); G.ui.score(); }
export function bank() { const n = G.run?.bytes || 0; if (n) { save.bytes += n; save.stats.bytes += n; G.run.bytes = 0; } G.ui.bytes(); }
G.onKill = (f, own) => { if (own) { /* a bomb that went off by itself is still gone */ } const n = f.minion ? Math.round(f.F.points / 4) : f.small ? Math.round(f.F.points / 3) : f.F.points; if (f.minion) { if ((G.run.extra = (G.run.extra || 0) + n) > 2000) return; } G.run.kills++; save.stats.kills++; points(n, { x: f.x, y: f.y + f.h + 0.4, z: f.z }, "kill"); };

// ---------------------------------------------------------------- What Byte touches
const PICK = { heart: "heart", heartMax: "life", shield: "shieldUp", energy: "weapon", big: "pickup", disk: "floppy" }; let combo = 0, comboT = 0;
const hooks = {
  collect(k, e) {
    const at = { x: e.x, y: e.y + 0.5, z: e.z };
    if (k === "byte") { G.run.bytes++; G.run.got++; combo = comboT > 0 ? Math.min(24, combo + 1) : 0; comboT = 0.7; sfx("pickup", 0.5, { step: combo }); points(POINTS.byte); if (e.i >= 0) G.run.taken.add(e.i); spark2(at, 0x7df3ff); G.ui.bytes(); return; }
    if (k === "heart") { if (G.hp >= G.maxHp) { if ((e.full || 0) < G.time) { e.full = G.time + 3; G.ui.toast("Hearts are already full. Save it for later!", "heart"); } return false; } heal(2); }
    if (k === "shield") { if (G.armor >= G.maxArmor) { if ((e.full || 0) < G.time) { e.full = G.time + 3; G.ui.toast("The firewall is already full. Save it for later!", "shield"); } return false; } G.armor = G.maxArmor; G.ui.armor(); }
    if (k === "energy") { if (G.energy > G.maxEnergy - 5) return false; G.energy = G.maxEnergy; }
    if (e.i >= 0) G.run.taken.add(e.i); sfx(PICK[k]);
    if (k === "big") { G.run.bytes += 25; G.run.got += 25; points(POINTS.big, at); G.ui.bytes(); if (G.level.hub) { save.hub.picked.push(e.i); store(); } }
    if (k === "heartMax") { save.bonus[G.run.id] = true; refreshStats(); G.hp = G.maxHp; G.ui.hearts(); points(POINTS.bonus, at); G.ui.banner("HEART CONTAINER", "One more heart, for good.", "heart"); G.hero.once("victory", { lock: 1 }); store(); }
    if (k === "disk") {
      const l = levelSave(G.run.id), was = l.disks[e.n]; l.disks[e.n] = true; G.run.disks[e.n] = true; const n = l.disks.filter(Boolean).length; G.stop = 0.05; shake(0.2);
      if (!was) { G.run.fresh++; G.ui.disks(); G.ui.pop(`+${POINTS.disk}`, at, "disk"); G.ui.banner(n === 5 ? "ALL 5 DISKS!" : "FLOPPY DISK", n === 5 ? `+${POINTS.allDisks} bonus points` : `${n} of 5 in this level`, "floppy", l.disks); if (n === 5) { sfx("secret"); G.hero.once("victory", { lock: 0.9 }); G.hero.face.set("star", 2); if (!G.level.matrix && diskCount() === 125) { G.ui.toast("All 125 disks! Something opened high above the Computer Core...", "star"); sfx("unlock"); } } } else G.ui.toast("You already have this disk.", "floppy"); G.ui.score(); store();
    }
  },
  checkpoint(e) { const first = !G.run.checks.includes(e.n); G.run.check = { n: e.n, x: e.x, y: e.y, z: e.z + 0, yaw: e.yaw }; const c = Math.cos(e.yaw), s = Math.sin(e.yaw); G.run.check.x += c * 0 + s * 1.2; G.run.check.z += c * 1.2; if (!G.world.floorBelow(G.run.check.x, e.y + 0.5, G.run.check.z)) { G.run.check.x = e.x; G.run.check.z = e.z; } if (first) { G.run.checks.push(e.n); points(POINTS.checkpoint, { x: e.x, y: e.y + 2.4, z: e.z }); heal(2); G.armor = G.maxArmor; G.energy = G.maxEnergy; G.ui.armor(); G.ui.toast("Checkpoint! One heart and the firewall restored.", "check"); } bank(); store(); G.ui.saved(); },
  goal(e) { if (e.used) return; if (G.level.bossId) return; e.used = true; finish(e); },
  warp(e) { if (G.leaving) return; if (e.used) { if ((e.told || 0) < G.time) { e.told = G.time + 4; sfx("ui_no"); G.ui.toast("This secret is used up. Restart the level to open it again.", "clock"); } return; } if (e.to === "back" || !LEVELS[e.to]) return; G.leaving = true; G.freeze = 9; sfx("warp"); G.hero.once("special", { lock: 2 }); G.hero.actor.dissolve(1, 1.6); G.secretFrom = { id: G.run.id, run: G.run, at: { x: e.x + Math.sin(G.body.yaw + Math.PI) * 2.4, y: e.y, z: e.z + Math.cos(G.body.yaw + Math.PI) * 2.4, yaw: G.body.yaw + Math.PI } }; keepRun(); after(0.8, () => { G.hero.actor.cut = 0; G.hero.actor.dissolve(0); G.hero.actor.uniform("uCut", 0); G.hero.actor.root.visible = true; G.ui.fade(() => openLevel(e.to)); }); },
  door: (e) => doorInfo(e),
  enter(e) { if (G.leaving) return; G.leaving = true; G.freeze = 9; sfx("portal"); const id = e.k === "matrixGate" ? MATRIX.find((m) => !save.levels[m]?.done && levelOpen(m)) || "m1" : e.id; G.from = { gate: e.id || "matrix" }; bank(); G.ui.fade(() => openLevel(id)); },
  timer(s) { G.ui.timer(s); },
  broke(e) { G.run.crates++; if (e.i >= 0) G.run.taken.add(e.i); points(e.k === "crate" ? POINTS.crate : POINTS.crate * 2, { x: e.x, y: e.y + 1.4, z: e.z }); shake(0.2); },
  used(e) { if (!e.timer) (G.run.switches ||= []).push(e.id); },
};
// An express pad in the overworld: Byte turns into light and comes out at the other end
function express(to) {
  if (G.leaving || G.riding) return; G.riding = true; G.freeze = 9; sfx("warp"); G.hero.once("special", { lock: 0.9 }); G.hero.actor.dissolve(1, 1.8);
  after(0.6, () => { const b = G.body; b.place(to.x, to.y + 0.05, to.z); b.yaw = cam.yaw = to.yaw; cam.x = b.x; cam.y = b.y + 1.25; cam.z = b.z; cam.now = cam.dist; G.hero.actor.cut = 1; G.hero.actor.dissolve(0, 2.2); G.hero.actor.root.visible = true; ring(b, 0xffc53d, 2.6, 0.5); G.freeze = 0; G.riding = false; });
}
const spark2 = (p, c) => burst(p, c, 5, { speed: 2.4, life: 0.3, size: 0.22, gravity: 0 });
function keepRun() { G.run.hp = G.hp; }
export function doorInfo(e) {
  if (e.k === "worldGate") { const W = WORLDS[e.n - 1], open = worldOpen(e.n) && G.shut !== e.n; return { open, lines: [[`WORLD ${e.n}`, 54, open ? "#fff" : "#9aa6c8"], [open ? W.name : "LOCKED", 66, open ? `#${new T.Color(AREAS[W.area].accent).getHexString()}` : "#ff7a8a"]] }; }
  if (e.k === "matrixGate") { const open = matrixOpen() && G.shut !== "matrix"; return { open, lines: [[open ? "THE MATRIX" : "? ? ?", 80, open ? "#7dffa8" : "#9aa6c8"], [`${diskCount()} / 125 disks`, 56]] }; }
  const open = levelOpen(e.id), l = save.levels[e.id], L = levelData(e.id); if (e.k === "bossGate") return { open, lines: open ? [["BOSS", 60, "#ff7a8a"], [L.name.toUpperCase(), 54], [l?.done ? "DEFEATED" : "READY?", 44, l?.done ? "#7dffa8" : "#ffe14d"]] : [["BOSS", 60, "#9aa6c8"], [`Finish level ${e.n}-5 first`, 44, "#ff9aa8"]] };
  const n = +e.id[2], w = +e.id[0]; return { open, lines: open ? [[e.id, 74, "#fff"], [L.name, 52, "#ffe14d"], [l ? `${l.disks.filter(Boolean).length} / 5 disks${l.done ? "  DONE" : ""}` : "NEW", 46, l?.done ? "#7dffa8" : "#fff"]] : [[e.id, 74, "#9aa6c8"], ["LOCKED", 56, "#ff7a8a"], [worldOpen(w) ? `Finish ${needs[n - 1]} levels of this world (${worldDone(w)})` : `Beat boss ${w - 1}`, 38]] };
}
// ---------------------------------------------------------------- Winning
const jobs = []; export function after(s, fn) { jobs.push({ t: s, fn }); }
export function dropJobs() { jobs.length = 0; }
function finish(e) {
  G.finish = 1; G.god = true; G.freeze = 99; enable(false); stopMusic(); sfx("levelComplete"); G.body.vx = G.body.vz = 0; const h = G.hero; h.aim = 0; h.face.set("joy"); after(0.25, () => { G.body.yaw = cam.yaw + Math.PI; h.once("victory", { lock: 9 }); burst({ x: G.body.x, y: G.body.y + 1, z: G.body.z }, [0xffe14d, 0x5dffb0, 0xff5de8, 0x35e6ff], 50, { speed: 8, life: 1.2 }); bits(G.body, 0x5dffb0, 30, { lift: 3, r: 1.4 }); }); after(2.1, () => { h.actor.dissolve(1, 1.4); ring(G.body, 0xffffff, 4, 0.6); sfx("warp"); }); after(2.9, () => { h.actor.cut = 0; h.actor.cutTo = 0; h.actor.uniform("uCut", 0); h.actor.root.visible = true; complete(); });
}
// Inside a secret level that was entered through a pad
export const inSecret = () => !!G.secretFrom && /^s\d$/.test(G.run?.id);
// Adds everything up, saves it and shows the summary
export function complete(extra = {}) {
  if (inSecret()) (G.secretFrom.run.warped ||= []).push(G.run.id); // its pad is used up until the whole level starts again
  const L = G.level, r = G.run, l = levelSave(r.id), first = !l.done, time = r.time, par = L.par || (L.timed ? 0 : 240), sum = { id: r.id, L, first, kills: r.kills, foes: r.foes, bytes: r.got, disks: [...l.disks], fresh: r.fresh, secrets: r.secrets.length, allSecrets: L.secrets.length, time, deaths: r.deaths, crates: r.crates, boss: L.bossId, ...extra };
  sum.play = r.points; sum.clear = L.timed ? 0 : POINTS.level; sum.speed = par ? Math.max(0, Math.round(par - time)) * POINTS.perSecond : 0; sum.safe = r.deaths === 0 && !L.timed ? POINTS.noDeath : 0; r.points += sum.clear + sum.speed + sum.safe; sum.total = r.points; sum.record = r.points > l.best && !first; sum.disksPoints = r.fresh * POINTS.disk + (r.fresh && l.disks.every(Boolean) ? POINTS.allDisks : 0);
  l.best = Math.max(l.best, r.points); l.time = l.done && l.time ? Math.min(l.time, time) : time; l.done = true; bank(); save.stats.seconds += time - (r.counted || 0); r.counted = time; sum.score = totalScore(); store(); G.mode = "summary"; enable(false); unlock(); G.ui.summary(sum); return sum;
}
// Leaves without finishing. Bytes and disks are kept
export function abandon() { if (!G.run || !G.level) return; if (inSecret()) { G.run.bytes += G.secretFrom.run.bytes; G.secretFrom.run.bytes = 0; } bank(); save.stats.seconds += G.run.time - (G.run.counted || 0); G.run.counted = G.run.time; if (!G.level.hub && G.run.id && save.levels[G.run.id]) { /* points only count for finished levels */ } store(); }
export function leaveSecret() { const b = G.secretFrom; G.secretFrom = null; if (!b) return hub(); G.god = false; return G.ui.fade(() => openLevel(b.id, { run: b.run, at: b.at, quiet: true })); }
// Back to the Computer Core, next to the gate Byte came from
export function hub(o = {}) {
  G.god = false; dropJobs(); const L = levelData("hub"), g = o.gate || G.from?.gate, e = g && L.objs.find((q) => q.id === g || (g === "matrix" && q.k === "matrixGate") || (typeof g === "number" && q.k === "worldGate" && q.n === g)); let at = null; if (e) { const d = e.k === "bossGate" ? 4 : 3.2; at = { x: e.x + Math.sin(e.yaw) * d, y: e.y, z: e.z + Math.cos(e.yaw) * d, yaw: e.yaw }; } return G.ui.fade(() => openLevel("hub", { at, quiet: o.quiet ?? !!at }));
}
// ---------------------------------------------------------------- Losing
G.onDeath = () => { G.run.deaths++; save.stats.deaths++; stopMusic?.(0.3); after(1.15, () => { G.slow = 1; if (G.level.hub) return respawn(); if (G.lives > 0) { G.lives--; G.ui.lives(); respawn(); } else gameOver(); }); };
function respawn() { G.ui.fade(() => { if (G.level.bossId) { const r = G.run; return openLevel(r.id, { quiet: true, run: Object.assign(newRun(r.id), { deaths: r.deaths, time: r.time, got: r.got, bytes: r.bytes, taken: new Set() }) }); } const c = G.run.check || G.start; G.dead = false; spawnPlayer(c); G.hero.face.set("happy"); G.hurtT = 2; clearDangers(); clearFx(); for (const f of G.foes) if (Math.hypot(f.x - c.x, f.z - c.z) < 5 && f.b && !f.F.fly) { f.b.place(f.hx, f.hy + 0.05, f.hz); f.x = f.hx; f.y = f.hy; f.z = f.hz; f.go("idle"); f.seen = false; } if (G.level.timed) { G.clock = Math.max(G.clock, 8); } playMusic(G.level.music || G.level.area); G.ui.refresh(); ring(G.body, FORMS[save.form].glow, 3, 0.6); G.ui.toast(G.level.hub ? "Rebooted!" : `Rebooted from a backup. ${G.lives} left.`, "life"); }); }
function gameOver() { abandon(); G.mode = "over"; enable(false); unlock(); stopMusic(); G.ui.gameOver(); }
// Restart at the last checkpoint from the pause menu. Costs nothing but the hearts stay as they are
export function toCheckpoint() { if (G.level.bossId) return G.ui.fade(() => openLevel(G.run.id, { quiet: true })); const c = G.run.check || G.start, hp = G.hp; G.dead = false; spawnPlayer(c, false); G.hp = Math.max(2, hp); G.hurtT = 1.5; G.ui.refresh(); }

// ---------------------------------------------------------------- The boss falls: the world breathes again
G.onBossDown = (boss) => { G.god = true; G.freeze = 99; G.bossDone = true; stopMusic(0.4); enable(false); post.flash = 0.8; G.slow = 0.35; shake(1); after(0.5, () => { G.slow = 1; }); points(POINTS.boss, null); for (const s of G.world.hazards) s.live = false; clearDangers(); G.ui.bossBar(null); G.film?.("bossDown", boss); };

// ---------------------------------------------------------------- One frame
const F = new T.Vector3(); let secretT = 0;
export function tick(dt) {
  poll(dt); for (let i = jobs.length - 1; i >= 0; i--) { const j = jobs[i]; if ((j.t -= dt) <= 0) { jobs.splice(i, 1); j.fn(); } } if (G.mode !== "play" && G.mode !== "film") return;
  if (G.stop > 0) { G.stop -= dt; dt *= 0.08; } dt *= G.slow; const n = Math.max(1, Math.ceil(dt / 0.021)), h = dt / n; for (let i = 0; i < n; i++) { step(h); if (i === 0) for (const k of ["jump", "dash", "fire", "fireUp", "swap", "use"]) input[k] = k === "swap" ? 0 : false; if (!G.world) return; }
  finishFrame(dt);
}
function step(dt) {
  const w = G.world, L = G.level; G.time += dt; w.step(dt); for (const e of w.events) worldEvent(e); w.events.length = 0; updatePlayer(dt); updateGun(dt); if (!G.world) return; updateFoes(dt); G.boss?.update(dt); updateWaves(dt); updateDangers(dt); updateShots(dt); G.objs.update(dt); G.stage.update(dt, w.t); comboT -= dt;
  if (G.finish || G.bossDone || G.leaving || G.mode !== "play") return; if (!L.hub) G.run.time += dt; else save.stats.seconds += dt;
  if (L.timed && !G.dead) { G.clock -= dt; G.ui.clock(G.clock); if (G.clock < G.warnAt) { G.warnAt = Math.ceil(G.clock) - 1; sfx("countdown"); } if (G.clock <= 0) { G.finish = 1; G.god = true; G.freeze = 99; enable(false); sfx("ui_no"); G.ui.banner("TIME'S UP!", `${G.run.got} Bytes collected`, "clock"); after(1.8, () => complete({ timeUp: true })); } }
  if ((secretT -= dt) <= 0) { secretT = 0.25; const b = G.body; for (const s of L.secrets) if (Math.abs(b.y - s.y) < 3.5 && Math.hypot(b.x - s.x, b.z - s.z) < s.r) { const list = L.hub ? save.hub.secrets : G.run.secrets; if (list.includes(s.n)) continue; list.push(s.n); save.stats.secrets++; sfx("secret"); G.ui.banner("SECRET FOUND", s.name, "star"); points(POINTS.secret, { x: b.x, y: b.y + 2, z: b.z }); if (!L.hub) { const l = levelSave(G.run.id); if (!l.secrets.includes(s.n)) l.secrets.push(s.n); } store(); } }
  const near = G.objs.near; G.ui.near(near); if (near?.k === "station" && input.use) { input.use = false; G.ui.station(); } if (near?.k === "lane" && input.use) { input.use = false; express(near.to); }
}
function worldEvent(e) { if (e.e === "switch") G.ui.switched?.(e.id); if (e.e === "switchOff") { sfx("click"); G.ui.timer(0); } if (e.e === "toggle") sfx("tick", 0.4); if (e.e === "crumble") { sound("crumble", e.s); burst({ x: e.s.x, y: e.s.y1, z: e.s.z }, 0xb9c4de, 8, { gravity: -12, power: 0.8, kind: "square" }); } if (e.e === "crush") { sound("crush", e.s, { far: 26 }); const b = G.body, d = Math.hypot(b.x - e.s.x, b.z - e.s.z); if (d < 9) shake(0.5 - d * 0.05); } }
export function finishFrame(dt) {
  const b = G.body, c = gfx.camera; updateFx(dt); drawShots(); G.hero.update(dt); updateCam(dt, G.world, b, { dist: G.boss ? 9 : G.level.hub ? 6.4 : 0 }); ear.x = c.position.x; ear.y = c.position.y; ear.z = c.position.z; ear.yaw = cam.yaw; fades(dt); G.ui.frame(dt); F.set(b.x, b.y + 0.6, b.z);
}
export function fades(dt) { post.glitch = Math.max(0, post.glitch - dt * 2.4); post.hurt = Math.max(0, post.hurt - dt * 2.2); post.flash = Math.max(0, post.flash - dt * 1.8); if (!G.ui.fading) post.fade = Math.min(1, post.fade + dt * 3); }
export const focus = () => F;
export { resetCam, blast, FOES };
