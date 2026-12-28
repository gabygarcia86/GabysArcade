/*
 * One playthrough of a level: the player, weapons, pickups, hazards and goals. There's no drawing,
 * sound or browser code here. Things worth showing or hearing go out through emit(), so
 * tests/combat.mjs and tests/routes.mjs can run whole levels in Node.
 */
import { TileMap, T, BREAKABLE, newBody, stepPlayer, touchesDeadly, overlap, moveX, PLAYER_H } from "./physics.js";
import { environment, pulse } from "./motion.js";
import { ENEMIES, WEAPONS, WEAPON_ITEM, TIER_BP } from "./data.js";
import { GAME, SCORE } from "../config.js";
import { spawnEnemy, stepEnemy, enemyBlocks, enemyDied } from "./enemies.js";
import { spawnBoss, stepBoss, bossBlocks } from "./bosses.js";

const ARMOR = new Set(["shield", "armor"]);
// The tip of the gun in the art, from the middle of the feet: forward for each form, and up. Shots leave from there.
// REACH is where they start inside the body, so something right in front of the hero is still hit
const GUN = [27, 28, 28, 29, 29], GUN_UP = 15, REACH = 13;
export const CHARGE_LEAD = [3, 6, 10]; // the glowing ball sits in front of the tip, by size
// The step cycles have 8 frames that start on the same foot. speed: how fast the ground passes, in pixels per game frame, when the
// animation plays at its own fps. animate() plays it faster or slower to match, so that feet don't slide
const GAIT = { walk: { fps: 15, speed: 0.75 }, run: { fps: 20, speed: 2.15 }, runshoot: { fps: 20, speed: 2.15 } };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const DEFAULT_LOADOUT = {
  form: 0, hearts: 3, maxHearts: 3, armorMax: 2, weapons: [0], weapon: 0, disks: [false, false, false], found: [], weaponLevel: 1,
  stats: { damage: 1, rate: 1, size: 1, multi: 0, energyMax: 100, energyRegen: GAME.energyRegen, speed: 1, doubleJump: false, glide: false, slam: false, magnet: 14, luck: 0.06, patch: 0, reactive: false, quarantine: false },
};

export class Stage {
  constructor(level, loadout = DEFAULT_LOADOUT, { rand = Math.random } = {}) {
    this.level = level;
    this.load = loadout;
    this.stats = loadout.stats;
    this.rand = rand;
    this.map = new TileMap(level.rows);
    this.map.phaseMode = level.phaseMode || "time";
    this.w = level.w * T; this.h = level.h * T;
    this.t = 0;
    this.state = { open: {}, switched: false, fallen: {} };
    this.events = [];
    this.shots = []; this.bolts = []; this.items = []; this.enemies = []; this.zones = []; this.temps = [];
    this.points = 0; this.bp = 0; this.kills = 0; this.bytes = 0; this.chips = 0; this.secretsFound = 0;
    this.newDisks = [false, false, false]; this.newSecrets = []; this.taken = []; this.newWeapons = [];
    this.hits = 0; this.over = null; this.overT = 0; this.freeze = 0; this.shake = 0; this.trans = null; this.deaths = 0;
    this.sight = 240; // how far enemies may shoot from, in pixels. main.js sets it to half the screen
    this.closed = []; // ambush gates that are shut right now
    this.timeLeft = level.seconds ? level.seconds * 60 : null;
    this.objects = level.objects.map((o, id) => ({ ...o, id, px: o.x * T, py: o.y * T }));
    const total = this.objects.filter((o) => o.t === "secret").length;
    this.secretsTotal = total;
    for (const o of this.objects) {
      if (o.t === "item") this.addItem(o.kind, o.px + 8, o.py + 8, { id: o.id, fixed: true, taken: loadout.found.includes(o.id) });
      if (o.t === "disk") this.addItem("floppy", o.px + 8, o.py + 8, { n: o.n, fixed: true, taken: loadout.disks[o.n] });
      if (o.t === "enemy") spawnEnemy(this, o.kind, o.px + 8, ENEMIES[o.kind].air ? o.py + 16 : o.py);
    }
    // Things found once and kept (chips, hearts, weapons) don't come back; bytes do
    this.items = this.items.filter((i) => !(i.taken && i.kind !== "floppy"));
    this.purge = this.objects.find((o) => o.t === "purge");
    if (this.purge) this.purge = { ...this.purge, on: false, wall: 0 };
    this.flood = this.objects.find((o) => o.t === "flood");
    if (this.flood) this.flood = { ...this.flood, y0: this.h, y: this.h + 20 };
    const [sx, sy] = level.start;
    this.p = this.newPlayer(sx * T + 2, sy * T - PLAYER_H);
    this.check = { x: this.p.x, y: this.p.y };
    this.env = environment(level, this.map, 0, this.state);
    if (level.boss) spawnBoss(this, level.boss);
  }
  emit(type, data = {}) { this.events.push({ type, ...data }); }
  drain() { const e = this.events; this.events = []; return e; }

  newPlayer(x, y) {
    const L = this.load;
    return Object.assign(newBody(x, y), {
      hearts: L.hearts, maxHearts: L.maxHearts, armor: 0, armorMax: L.armorMax, // armor is never given: it has to be found
      energy: this.stats.energyMax, weapon: L.weapon,
      inv: 0, stun: 0, cool: 0, charge: 0, admin: 0, anim: "idle", animT: 0, fireT: 0, swapT: 0, landT: 0, idleT: 0, dead: false, deadT: 0,
      safe: { x, y }, patchT: 0, squash: 0,
    });
  }
  get px() { return this.p.x + this.p.w / 2; }
  get py() { return this.p.y + this.p.h / 2; }
  addItem(kind, x, y, more = {}) { const i = { kind, x, y, vx: 0, vy: 0, t: 0, ...more }; this.items.push(i); return i; }
  award(points, x, y) {
    if (!points) return;
    this.points += points;
    this.emit("points", { n: points, x, y });
  }

  // ---------------------------------------------------------------- A step
  step(i) {
    if (this.freeze > 0) { this.freeze--; return; }
    if (this.over) { this.overT++; this.finishing(i); return; }
    if (this.trans) {
      const tr = this.trans;
      tr.t++;
      if (tr.t === 16) { this.p.x = tr.x; this.p.y = tr.y; this.p.vx = this.p.vy = 0; this.p.on = null; this.p.climbing = false; this.p.safe = { x: tr.x, y: tr.y }; this.emit("jumpcut"); }
      if (tr.t >= 32) this.trans = null;
      return;
    }
    this.t++;
    if (this.shake > 0) this.shake--;
    this.env = environment(this.level, this.map, this.t, this.state);
    for (const g of this.closed) this.env.boxes.push(g);
    for (const b of this.temps) { b.life--; if (b.warn > 0) b.warn--; else if (b.plat) this.env.plats.push(b); else this.env.boxes.push(b); }
    this.temps = this.temps.filter((b) => b.life > 0);
    if (this.boss?.boxes) for (const b of this.boss.boxes) this.env.boxes.push(b);
    this.stepFalls();
    if (this.timeLeft !== null && !this.p.dead && --this.timeLeft <= 0) { this.finish("time"); return; }
    this.player(i);
    if (this.over) return;
    this.objectsStep(i);
    for (const e of this.enemies) stepEnemy(this, e);
    this.enemies = this.enemies.filter((e) => !e.gone);
    if (this.boss) stepBoss(this, this.boss);
    this.stepZones();
    this.stepShots();
    this.stepBolts();
    this.stepItems();
  }

  // ---------------------------------------------------------------- Player
  player(i) {
    const p = this.p, st = this.stats;
    if (p.dead) {
      p.deadT++;
      p.anim = "death"; p.animT++;
      if (p.deadT > 24) { p.vy = Math.min(4, p.vy + 0.2); }
      if (p.deadT === 95) this.finish("dead");
      return;
    }
    if (p.inv > 0) p.inv--;
    if (p.admin > 0) { p.admin--; if (p.admin === 0) this.emit("adminEnd"); }
    if (p.stun > 0) p.stun--;
    const inp = p.stun > 0 ? { x: 0, up: false, down: false, downP: false, jump: false, jumpP: false } : i;
    const vy = p.vy, col0 = Math.floor((p.x + 2) / T), col1 = Math.floor((p.x + p.w - 2) / T), headRow = Math.floor((p.y - 4) / T);
    const did = stepPlayer(p, inp, this.env, { speed: st.speed, doubleJump: st.doubleJump, glide: st.glide, slam: st.slam });
    // Bumping a cracked block from below breaks it
    if (vy < -1 && p.vy === 0 && !p.climbing) for (const c of new Set([col0, col1])) if (BREAKABLE.has(this.map.at(c, headRow))) this.breakTile(c, headRow);
    for (const d of did) {
      if (d === "wall") continue;
      this.emit(d, { x: this.px, y: p.y + p.h, face: p.face });
      if (d === "jump" || d === "double") p.squash = -6;
      if (d === "land") { p.landT = 8; p.squash = 6; }
      if (d === "slamLand") this.slam();
      if (d === "spring") { for (const s of this.env.springs) if (s.hit) this.objects[s.id].bounceT = this.t; }
    }
    if (p.squash) p.squash -= Math.sign(p.squash);
    p.x = clamp(p.x, 0, this.w - p.w);

    // Caught inside something that became solid, under a crusher or in a hole
    const box = this.env.boxes.find((b) => b.crusher && overlap(p, { x: b.x + 2, y: b.y + 2, w: b.w - 4, h: b.h - 3 }));
    const inside = this.map.solid(Math.floor(this.px / T), Math.floor(this.py / T));
    if (p.y > this.h + 8) this.fell("pit");
    else if (box || inside) this.fell("crush");
    else {
      const bad = touchesDeadly(p, this.map);
      if (bad === "~" || bad === "w") this.fell("pool");
      else if (bad && this.hurt(1, this.px - p.face)) { p.vy = bad === "v" ? 1 : -4.2; p.climbing = false; }
    }
    if (p.dead) return;

    // Remember the last safe place: solid ground with nothing deadly beside it
    if (p.ground && !p.on && this.t % 6 === 0) {
      const y = Math.floor((p.y + p.h + 2) / T), x = Math.floor(this.px / T), ok = (c) => "#%B=T".includes(this.map.at(c, y));
      const bad = [-2, -1, 0, 1, 2].some((k) => this.map.deadly(x + k, y - 1) || this.map.deadly(x + k, y)) || this.objects.some((o) => (o.t === "crusher" || o.t === "flame" || o.t === "zap") && Math.abs(o.px + 8 - this.px) < 44 && Math.abs(o.py - p.y) < 260);
      if (ok(x) && ok(x - 1) && ok(x + 1) && !bad) p.safe = { x: p.x, y: p.y };
    }

    // The firewall patches itself, as long as some of it is left
    if (st.patch && p.armor > 0 && p.armor < p.armorMax && ++p.patchT >= st.patch) { p.patchT = 0; p.armor++; this.emit("patch"); }
    p.energy = Math.min(st.energyMax, p.energy + st.energyRegen);
    this.weapons(p.stun > 0 ? { fire: i.fire, fireP: false, swapP: false } : i);
    this.animate(i);
  }

  animate(i) {
    const p = this.p, was = p.anim;
    let a;
    if (p.stun > 0) a = "hurt";
    else if (p.climbing) a = "climb";
    else if (p.slamming) a = "slam";
    else if (p.swapT > 0 && p.ground && Math.abs(p.vx) < 0.4) a = "switch";
    else if (!p.ground) a = p.fireT > 0 || p.charge > 8 ? "airshoot" : p.vy < 0 ? "jump" : "fall";
    else if (Math.abs(p.vx) > 0.35) a = p.fireT > 0 || p.charge > 8 ? "runshoot" : Math.abs(p.vx) > 1.5 ? "run" : "walk";
    else if (p.fireT > 0 || p.charge > 8) a = "shoot";
    else if (p.landT > 0) a = "land";
    else a = p.idleT > 60 * 12 ? "sleep" : "idle";
    if (p.landT > 0) p.landT--;
    if (p.fireT > 0) p.fireT--;
    if (p.swapT > 0) p.swapT--;
    p.idleT = i.x || i.fire || i.jump || i.up || i.down || !p.ground ? 0 : p.idleT + 1;
    // Climbing only moves its legs while it moves
    const step = GAIT[a];
    if (a !== was) { p.animT = step && GAIT[was] ? p.animT * GAIT[was].fps / step.fps : 0; p.anim = a; } // walk to run: the same foot stays in front
    else if (step) p.animT += clamp(p.vx * p.face / step.speed, 0, 1.6); // stands still while skidding around
    else if (a !== "climb" || i.up || i.down) p.animT++;
  }

  // Lost a segment or a heart. Returns false when it didn't count.
  hurt(dmg, fromX, { always = false, still = false } = {}) {
    const p = this.p;
    if (p.dead || this.over || this.trans) return false;
    if (!always && (p.inv > 0 || p.admin > 0)) return false;
    this.hits++;
    p.patchT = 0;
    const soaked = Math.min(p.armor, dmg);
    p.armor -= soaked;
    p.hearts -= dmg - soaked;
    this.emit(soaked ? "armorHit" : "hurt", { x: this.px, y: this.py, left: p.armor, broke: soaked > 0 && p.armor === 0 });
    if (soaked && this.stats.reactive) this.blast(this.px, this.py, 62, 4, true);
    p.inv = GAME.invincibleFrames;
    p.charge = 0;
    p.climbing = p.slamming = false;
    if (!still) { p.stun = 15; p.vx = (this.px < fromX ? -1 : 1) * 2.3; p.vy = -2.7; p.ground = false; p.on = null; }
    this.shake = 8;
    if (p.hearts <= 0) this.die();
    else this.freeze = 4;
    return true;
  }
  die() {
    const p = this.p;
    p.hearts = 0; p.dead = true; p.deadT = 0; p.animT = 0; p.vx = 0;
    this.freeze = 14;
    this.emit("death", { x: this.px, y: this.py });
  }
  // Fell into a hole or a pool, or got squeezed: costs a hit and goes back to safe ground
  fell(kind) {
    const p = this.p;
    if (this.trans || p.dead) return;
    this.emit(kind === "pool" ? "splash" : kind === "crush" ? "crushed" : "fall", { x: this.px, y: Math.min(p.y, this.h - 8) });
    if (p.admin > 0) p.admin = 0;
    this.hurt(GAME.pitDamage, this.px, { always: true, still: true });
    this.freeze = 0;
    if (p.dead) return;
    p.inv = 130;
    this.trans = { t: 0, x: p.safe.x, y: p.safe.y };
    if (this.flood) this.flood.y = Math.max(this.flood.y, p.safe.y + 11 * T);
  }
  // "Restore checkpoint" on the game over screen
  revive() {
    const p = this.p, { x, y } = this.check;
    this.deaths++;
    this.p = Object.assign(this.newPlayer(x, y), { weapon: p.weapon });
    this.p.inv = 120;
    this.over = null; this.overT = 0; this.bolts = []; this.zones = []; this.temps = []; this.trans = null;
    if (this.purge) { this.purge.on = false; this.purge.wall = 0; this.purge.x = Math.max(this.purge.x, x / T + 6); }
    if (this.flood) { this.flood.y = Math.max(this.flood.y, y + 13 * T); }
    for (const o of this.objects) if (o.t === "ambush" && o.on && !o.done) { o.on = false; this.closed = this.closed.filter((g) => g.owner !== o.id); this.enemies = this.enemies.filter((e) => e.owner !== o.id); }
    for (const e of this.enemies) { e.thrown = false; e.casting = 0; e.rest = 60; }
    if (this.boss) spawnBoss(this, this.level.boss);
    // Armor that was picked up is back in its place, because the player starts without any
    for (const o of this.objects) if (o.t === "item" && ARMOR.has(o.kind) && !this.items.some((i) => i.id === o.id)) this.addItem(o.kind, o.px + 8, o.py + 8, { id: o.id, fixed: true });
    this.emit("revive");
  }

  // ---------------------------------------------------------------- Weapons
  weapons(i) {
    const p = this.p, st = this.stats;
    if (p.cool > 0) p.cool--;
    if (i.swapP && this.load.weapons.length > 1) {
      const list = this.load.weapons;
      p.weapon = list[(list.indexOf(p.weapon) + 1) % list.length];
      p.charge = 0; p.swapT = 14;
      this.emit("swap", { weapon: p.weapon });
    }
    const w = WEAPONS[p.weapon];
    if (w.id === "charge") {
      if (i.fire && p.stun <= 0) { p.charge = Math.min(75, p.charge + st.rate); if (p.charge >= 12 && p.charge - st.rate < 12) this.emit("chargeStart"); if (p.charge >= 70 && p.charge - st.rate < 70) this.emit("charged"); return; }
      if (p.charge > 0 && !p.cool) { const lvl = p.charge >= 70 ? 2 : p.charge >= 32 ? 1 : 0; p.charge = 0; this.fire(w, lvl); }
      return;
    }
    p.charge = 0;
    if (i.fire && !p.cool) this.fire(w, 0);
  }
  fire(w, lvl) {
    const p = this.p, st = this.stats, cost = w.cost * (w.id === "charge" ? [1, 2, 3][lvl] : 1);
    if (p.energy < cost) {
      if (w.id === "charge" && lvl > 0) return this.fire(w, lvl - 1);
      p.cool = 18;
      this.emit("empty", { x: this.px, y: p.y });
      return;
    }
    if (p.climbing) return;
    p.energy -= cost;
    p.cool = Math.round(w.cool / st.rate);
    p.fireT = 16;
    const f = p.face, x = this.px + f * REACH, y = p.y + p.h - GUN_UP, big = st.size, spd = 0.7 + big * 0.3;
    const add = ({ lead = 0, ...o }) => { const s = { x, y, vx: 0, vy: 0, t: 0, life: 60, r: 4, hits: new Set(), dmg: 1, face: f, ...o }; this.shots.push(s); this.fly(s, f * (this.gunX - REACH + lead), 0); };
    if (w.id === "av") for (let k = 0; k <= st.multi; k++) add({ kind: "av", lead: 5, vx: f * 5.6 * spd, vy: (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.55, dmg: st.damage, r: 4 * big, size: Math.min(2, Math.round((big - 1) * 3.4)), life: 62 });
    if (w.id === "spread") { const n = 5 + st.multi * 2; for (let k = 0; k < n; k++) { const a = ((k / (n - 1)) - 0.5) * 1.05; add({ kind: "fire", vx: f * Math.cos(a) * 5.2 * spd, vy: Math.sin(a) * 5.2, dmg: 1.05 * st.damage, r: 6 * big, life: 17 + big * 3, drag: 0.93 }); } p.vx -= f * 0.8; }
    if (w.id === "beam") this.beam(x, y, f, big);
    if (w.id === "charge") add({ kind: "charge", lvl, lead: CHARGE_LEAD[lvl], vx: f * [5, 4.8, 4.4][lvl] * spd, dmg: [1.4, 5, 12][lvl] * st.damage, r: [5, 9, 14][lvl] * (0.8 + big * 0.2), life: 90, pierce: lvl === 2, boom: lvl ? [0, 26, 46][lvl] : 0 });
    if (w.id === "charge" && st.multi && lvl) for (let k = 0; k < st.multi * 2; k++) add({ kind: "charge", lvl: 0, vx: f * 4.6 * spd, vy: (k % 2 ? -1 : 1) * (1 + (k >> 1) * 0.6), dmg: 1.4 * st.damage, r: 5, life: 60 });
    if (w.id === "binary") for (let k = 0; k <= st.multi; k++) { this.bit = (this.bit || 0) + 1; add({ kind: "bit", lead: 4, bit: this.bit % 2, vx: f * 4.4 * spd, vy: ((this.bit % 3) - 1) * 0.7 + (k ? (k % 2 ? -0.9 : 0.9) : 0), dmg: 0.62 * st.damage, r: 5 * big, life: 75, home: true }); }
    this.emit("shoot", { weapon: w.id, lvl }); // the picture draws the flash at the gun
    if (w.id === "charge" && lvl === 2) { p.vx -= f * 1.6; this.shake = 6; }
  }
  get gunX() { return GUN[this.load.form] ?? GUN[0]; }
  beam(x, y, f, big) {
    const max = 150 + big * 60, r = 5 * big;
    let len = 0;
    while (len < max && !this.blocked(x + f * len, y)) len += 4;
    const tx = Math.floor((x + f * (len + 2)) / T), ty = Math.floor(y / T);
    if (BREAKABLE.has(this.map.at(tx, ty))) this.breakTile(tx, ty);
    const n = this.stats.multi, tip = Math.min(len, this.gunX - REACH); // it hits from the body on, but shows from the gun
    for (let k = 0; k <= n; k++) {
      const oy = k ? (k % 2 ? -1 : 1) * 12 : 0, area = { x: f > 0 ? x : x - len, y: y + oy - r, w: len, h: r * 2 };
      this.shots.push({ kind: "beam", x: x + f * tip, y: y + oy, len: len - tip, face: f, t: 0, life: 9, r, vx: 0, vy: 0, still: true, hits: new Set() });
      for (const e of this.enemies) if (!e.dead && overlap(e, area)) this.hitEnemy(e, 2.1 * this.stats.damage * (k ? 0.5 : 1), { kind: "beam", x: x, face: f, pierce: true });
      for (const q of this.bolts) if (q.soft && !q.gone && overlap({ x: q.x - q.r, y: q.y - q.r, w: q.r * 2, h: q.r * 2 }, area)) this.pop(q);
      const b = this.boss;
      if (b && !b.dead && bossHit(b, area)) this.hitBoss(2.1 * this.stats.damage * (k ? 0.5 : 1), { kind: "beam", x: clamp(b.x + b.w / 2, area.x, area.x + len), y: y + oy, face: f });
    }
  }
  blocked(x, y) {
    if (this.map.solidPx(x, y)) return true;
    for (const b of this.env.boxes) if (!b.ghost && x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) return true;
    return false;
  }
  slam() {
    const p = this.p, x = this.px, y = p.y + p.h;
    this.shake = 10;
    this.blast(x, y - 6, 40, 3 * this.stats.damage, true);
    const row = Math.floor((y + 3) / T);
    for (const c of new Set([Math.floor((p.x - 2) / T), Math.floor(x / T), Math.floor((p.x + p.w + 2) / T)])) if (BREAKABLE.has(this.map.at(c, row))) { this.breakTile(c, row); p.ground = false; }
  }
  // Damage around a point. quiet: no explosion picture
  blast(x, y, r, dmg, quiet) {
    if (!quiet) this.emit("boom", { x, y, r });
    else this.emit("ring", { x, y, r });
    for (const e of this.enemies) if (!e.dead && Math.hypot(e.x + e.w / 2 - x, e.y + e.h / 2 - y) < r + e.w / 2) this.hitEnemy(e, dmg, { kind: "blast", x, face: e.x > x ? 1 : -1, pierce: true });
    if (this.boss && !this.boss.dead && bossHit(this.boss, { x: x - r, y: y - r, w: r * 2, h: r * 2 })) this.hitBoss(dmg, { kind: "blast", x, y, face: 1 });
    for (const q of this.bolts) if (q.soft && !q.gone && Math.hypot(q.x - x, q.y - y) < r + q.r) this.pop(q);
    for (let ty = Math.floor((y - r * 0.8) / T); ty <= (y + r * 0.8) / T; ty++) for (let tx = Math.floor((x - r * 0.8) / T); tx <= (x + r * 0.8) / T; tx++) if (BREAKABLE.has(this.map.at(tx, ty))) this.breakTile(tx, ty);
  }
  breakTile(x, y) {
    const ch = this.map.at(x, y);
    if (!BREAKABLE.has(ch)) return;
    this.map.set(x, y, ".");
    this.emit("break", { x: x * T + 8, y: y * T + 8, tx: x, ty: y, ch });
    // A cracked wall comes down in one piece
    if (ch === "C") for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (this.map.at(x + a, y + b) === "C") this.breakTile(x + a, y + b);
  }

  hitEnemy(e, dmg, shot) {
    if (e.dead || e.dying || e.appear > 0) return false;
    if (enemyBlocks(this, e, shot)) { this.emit("clink", { x: e.x + e.w / 2 - (shot.face || 1) * e.w / 2, y: e.y + e.h / 2 }); return false; }
    e.hp -= dmg;
    e.flash = 7;
    e.awake = true;
    e.hurtT = 9;
    if (ENEMIES[e.kind].tier === "small" && shot.kind !== "beam") e.push = (shot.face || 0) * 1.4;
    this.emit("hit", { x: e.x + e.w / 2, y: e.y + e.h / 2, dmg, big: dmg >= 4 });
    if (e.hp <= 0) this.killEnemy(e, shot);
    return true;
  }
  killEnemy(e, shot = {}) {
    if (e.dead || e.dying) return;
    // Going out with a bang can hit others, whose own bang must not come back to this one
    e.dying = true;
    const stays = enemyDied(this, e, shot);
    e.dying = false;
    if (stays) return; // it had other plans
    const d = ENEMIES[e.kind], x = e.x + e.w / 2, y = e.y + e.h / 2;
    e.dead = true; e.deadT = 0; e.anim = "defeat"; e.at = 0;
    this.kills++;
    this.emit("kill", { x, y, tier: d.tier, kind: e.kind });
    if (!e.free) {
      this.award(e.mini ? 50 : SCORE[d.tier], x, y - 12);
      this.bp += TIER_BP[d.tier];
      const n = e.mini ? 0 : { small: 1, medium: 2, large: 6, special: 8 }[d.tier];
      for (let k = 0; k < n; k++) this.addItem("byte", x, y, { vx: (this.rand() - 0.5) * 3, vy: -2 - this.rand() * 2, loose: true, life: 480 });
    }
    const p = this.p, roll = this.rand();
    if (roll < this.stats.luck * (p.hearts < p.maxHearts ? 1.6 : 0.4)) this.addItem("heart", x, y, { vy: -3, loose: true, life: 600 });
    else if (roll < 0.2) this.addItem("energy", x, y, { vy: -3, loose: true, life: 600 });
    else if (roll < 0.24) this.addItem("shield", x, y, { vy: -3, loose: true, life: 600 });
    if (this.stats.quarantine && shot.kind !== "quarantine") { this.emit("ring", { x, y, r: 40 }); for (const o of this.enemies) if (!o.dead && o !== e && Math.hypot(o.x + o.w / 2 - x, o.y + o.h / 2 - y) < 44) this.hitEnemy(o, 2 * this.stats.damage, { kind: "quarantine", x, face: 0, pierce: true }); }
  }
  hitBoss(dmg, shot) {
    const b = this.boss;
    if (!b || b.dead || b.intro > 0) return false;
    if (bossBlocks(this, b, shot)) { if (this.t % 4 === 0) this.emit("clink", { x: shot.x, y: shot.y }); return false; }
    if (b.weak > 0) dmg *= 1.6;
    b.hp -= dmg;
    b.flash = 5;
    this.emit("bossHit", { x: shot.x, y: shot.y, dmg, weak: b.weak > 0 });
    return true;
  }

  stepShots() {
    for (const s of this.shots) {
      s.t++;
      if (--s.life <= 0) { s.gone = true; continue; }
      if (s.still) { // the beam stays on the gun while the hero runs
        const x = this.px + s.face * this.gunX, len = (s.x + s.face * s.len - x) * s.face;
        if (this.p.face === s.face && len > 0) { s.x = x; s.len = len; }
        continue;
      }
      if (s.home && s.t > 5) {
        let best = null, d = 130;
        for (const e of this.enemies) if (!e.dead && !e.hidden && (e.x + e.w / 2 - s.x) * s.face > -10) { const q = Math.hypot(e.x + e.w / 2 - s.x, e.y + e.h / 2 - s.y); if (q < d) { d = q; best = e; } }
        const b = this.boss;
        if (b && !b.dead && !best) best = b;
        if (best) { const a = Math.atan2(best.y + best.h / 2 - s.y, best.x + best.w / 2 - s.x), v = Math.hypot(s.vx, s.vy); s.vx += Math.cos(a) * 0.55; s.vy += Math.sin(a) * 0.55; const n = Math.hypot(s.vx, s.vy); s.vx *= v / n; s.vy *= v / n; }
      }
      if (s.drag) { s.vx *= s.drag; s.vy *= s.drag; }
      this.fly(s, s.vx, s.vy);
      if (s.x < -20 || s.x > this.w + 20) s.gone = true;
    }
    this.shots = this.shots.filter((s) => !s.gone);
  }
  // Moves a shot in small steps, and stops it at the first thing it hits
  fly(s, dx, dy) {
    const steps = Math.ceil(Math.hypot(dx, dy) / 6);
    for (let k = 0; k < steps && !s.gone; k++) {
      s.x += dx / steps; s.y += dy / steps;
      if (this.blocked(s.x, s.y)) {
        const tx = Math.floor(s.x / T), ty = Math.floor(s.y / T);
        if (BREAKABLE.has(this.map.at(tx, ty))) this.breakTile(tx, ty);
        this.endShot(s, true);
        break;
      }
      const area = { x: s.x - s.r, y: s.y - s.r, w: s.r * 2, h: s.r * 2 };
      for (const e of this.enemies) if (!e.dead && !s.hits.has(e) && !e.hidden && overlap(e, area)) {
        s.hits.add(e);
        this.hitEnemy(e, s.dmg, { kind: s.kind, x: s.x, face: s.face, pierce: s.pierce || s.boom });
        if (!s.pierce) { this.endShot(s); break; }
      }
      const b = this.boss;
      if (!s.gone && b && !b.dead && !s.hits.has(b) && bossHit(b, area)) { s.hits.add(b); this.hitBoss(s.dmg, { kind: s.kind, x: s.x, y: s.y, face: s.face }); this.endShot(s); }
      // The big one also wipes out enemy fire
      // Any shot pops the soft ones: bombs, mines and spores
      for (const q of this.bolts) if (!s.gone && !q.gone && !q.tough && (s.pierce || q.soft) && !(q.wait > 0) && Math.hypot(q.x - s.x, q.y - s.y) < s.r + (q.soft ? q.r + 3 : 6)) { this.pop(q); if (!s.pierce) this.endShot(s); }
    }
  }
  endShot(s, wall) {
    if (s.gone) return;
    s.gone = true;
    if (s.boom) this.blast(s.x, s.y, s.boom, s.dmg * 0.35);
    else this.emit("spark", { x: s.x, y: s.y, kind: s.kind, wall });
  }

  // ---------------------------------------------------------------- Enemy fire and marked danger areas
  /*
   * more: g gravity, bounce, life, r radius (hh: half height when it's taller), wave, home (follows
   * the player for that many frames), wait (not there yet), hang (floats, then flies at the player
   * with speed), ground (runs along the floor), back (returns to that enemy), stay (goes through the
   * player), ghost (through walls), soft (can be shot down), tough (nothing removes it), onEnd.
   */
  bolt(kind, x, y, vx, vy, more = {}) { if (this.bolts.length < 90) this.bolts.push({ kind, x, y, vx, vy, t: 0, life: 260, r: 4, ...more }); }
  aim(kind, x, y, speed, spread = 0, more) {
    const a = Math.atan2(this.py - y, this.px - x) + spread;
    this.bolt(kind, x, y, Math.cos(a) * speed, Math.sin(a) * speed, more);
  }
  ring(kind, x, y, n, speed, turn = 0, more) { for (let k = 0; k < n; k++) { const a = turn + (k / n) * Math.PI * 2; this.bolt(kind, x, y, Math.cos(a) * speed, Math.sin(a) * speed, more); } }
  pop(b) { b.gone = b.popped = true; this.emit("spark", { x: b.x, y: b.y, kind: "bolt", bolt: b.kind, pop: b.soft }); }
  stepBolts() {
    const p = this.p;
    for (const b of this.bolts) {
      if (b.popped) continue;
      b.t++;
      if (--b.life <= 0) { b.gone = true; b.onEnd?.(b); continue; }
      if (b.wait > 0) { b.wait--; continue; }
      if (b.hang > 0 && --b.hang === 0) { const a = Math.atan2(this.py - b.y, this.px - b.x); b.vx = Math.cos(a) * b.speed; b.vy = Math.sin(a) * b.speed; }
      if (b.back && b.t > 26) {
        // Slows down, turns round and flies home
        const o = b.back, dx = o.x + o.w / 2 - b.x, dy = o.y + o.h / 2 - b.y, d = Math.hypot(dx, dy) || 1, v = Math.min(3.6, (b.t - 26) * 0.14);
        b.vx += ((dx / d) * v - b.vx) * 0.12; b.vy += ((dy / d) * v - b.vy) * 0.12;
        if (o.dead || (b.t > 40 && d < 16)) { b.gone = true; b.onEnd?.(b); if (o.dead) this.emit("spark", { x: b.x, y: b.y, kind: "bolt", bolt: b.kind }); continue; }
      }
      if (b.g) b.vy = Math.min(5, b.vy + b.g);
      if (b.home && b.t < b.home) { const a = Math.atan2(this.py - b.y, this.px - b.x), v = Math.hypot(b.vx, b.vy); b.vx += Math.cos(a) * 0.09; b.vy += Math.sin(a) * 0.09; const n = Math.hypot(b.vx, b.vy) || 1; b.vx *= v / n; b.vy *= v / n; }
      if (b.wave) b.y += Math.cos(b.t * 0.12) * b.wave;
      b.x += b.vx; b.y += b.vy;
      if (b.ground) {
        // Runs along the floor
        const below = this.map.solidPx(b.x, b.y + 4) || this.map.oneWay(Math.floor(b.x / T), Math.floor((b.y + 4) / T));
        if (!below || this.blocked(b.x + Math.sign(b.vx) * 6, b.y - 6)) b.gone = true;
      } else if (!b.ghost && b.t > 3 && this.blocked(b.x, b.y)) {
        if (b.bounce > 0) { b.bounce--; b.y -= b.vy; if (this.blocked(b.x, b.y)) { b.x -= b.vx; b.vx *= -1; } else b.vy *= -0.82; }
        else { b.gone = true; this.emit("spark", { x: b.x, y: b.y, kind: "bolt", bolt: b.kind }); }
      }
      if (b.y > this.h + 30 || b.x < -30 || b.x > this.w + 30 || b.y < -200) b.gone = true;
      const tall = b.kind === "shockwave" ? 16 : 0;
      if (!b.gone && overlap({ x: p.x + 1, y: p.y + 2, w: p.w - 2, h: p.h - 3 }, { x: b.x - b.r, y: b.y - (b.hh ?? b.r) - tall, w: b.r * 2, h: (b.hh ?? b.r) * 2 + tall }) && this.hurt(b.dmg || 1, b.x) && !b.stay) b.gone = true;
      if (b.gone && b.onEnd) b.onEnd(b);
    }
    this.bolts = this.bolts.filter((b) => !b.gone);
  }
  // An area that blinks for `warn` frames and then hurts for `on` frames
  zone(x, y, w, h, warn, on, more = {}) { const z = { x, y, w, h, warn, on, t: 0, kind: "data", ...more }; this.zones.push(z); return z; }
  stepZones() {
    for (const z of this.zones) {
      z.t++;
      if (z.vx && z.t > z.warn) z.x += z.vx;
      if (z.t === z.warn) this.emit("zoneOn", { x: z.x + z.w / 2, y: z.y + z.h / 2, kind: z.kind });
      if (z.t > z.warn && z.t <= z.warn + z.on && overlap(this.p, { x: z.x + 2, y: z.y + 2, w: z.w - 4, h: z.h - 4 })) this.hurt(1, z.x + z.w / 2);
    }
    this.zones = this.zones.filter((z) => z.t < z.warn + z.on);
  }

  // ---------------------------------------------------------------- Pickups
  stepItems() {
    const p = this.p, me = { x: p.x - 3, y: p.y - 3, w: p.w + 6, h: p.h + 6 }, reach = this.stats.magnet;
    if (p.dead) return;
    for (const i of this.items) {
      i.t++;
      if (i.life && --i.life <= 0) { i.gone = true; continue; }
      const dx = this.px - i.x, dy = this.py - i.y;
      if (Math.abs(dx) > 300 && i.fixed) continue;
      const d = Math.hypot(dx, dy);
      if (!i.taken && d < reach + 12 && d > 1 && (i.t > 20 || i.fixed) && !["floppy", "heart_container", "armor_piece"].includes(i.kind) && !(i.fixed && ARMOR.has(i.kind) && p.armor >= p.armorMax)) { i.pulled = true; i.x += (dx / d) * Math.min(d, 4.4); i.y += (dy / d) * Math.min(d, 4.4); }
      else if (i.loose && !i.pulled) {
        i.vy = Math.min(4, i.vy + 0.2);
        const b = { x: i.x - 5, y: i.y - 5, w: 10, h: 10 };
        if (moveX(b, i.vx, this.env)) i.vx *= -0.5;
        i.x = b.x + 5;
        if (this.map.solidPx(i.x, i.y + i.vy + 6) || (i.vy > 0 && this.map.oneWay(Math.floor(i.x / T), Math.floor((i.y + i.vy + 6) / T)) && (i.y + 6) % T < 5)) { i.vy = i.vy > 1 ? -i.vy * 0.45 : 0; i.vx *= 0.8; } else i.y += i.vy;
      }
      const r = i.kind === "byte" ? 5 : 8;
      if (overlap(me, { x: i.x - r, y: i.y - r, w: r * 2, h: r * 2 }) && (i.t > 14 || i.fixed)) this.take(i);
    }
    this.items = this.items.filter((i) => !i.gone);
  }
  take(i) {
    const p = this.p, { x, y } = i;
    if (i.taken) return; // the ghost of a disk already owned
    // Left for later when there's no use for it now
    if (i.fixed && ((i.kind === "energy" && p.energy >= this.stats.energyMax) || (ARMOR.has(i.kind) && p.armor >= p.armorMax))) return;
    i.gone = true;
    if (i.fixed && i.id !== undefined && !["byte", "gem", "heart", "energy", "shield", "armor", "admin"].includes(i.kind)) this.taken.push(i.id);
    switch (i.kind) {
      case "byte": this.bytes++; this.bp += 5; this.points += SCORE.byte; break;
      case "gem": this.bp += 40; this.award(SCORE.gem, x, y); break;
      case "heart": p.hearts = Math.min(p.maxHearts, p.hearts + 1); break;
      case "shield": p.armor = Math.min(p.armorMax, p.armor + 1); break;
      case "armor": p.armor = p.armorMax; p.patchT = 0; break;
      case "energy": p.energy = Math.min(this.stats.energyMax, p.energy + 45); break;
      case "admin": p.admin = GAME.adminModeFrames; break;
      case "silicon": this.chips++; break;
      case "heart_container": p.maxHearts = Math.min(GAME.maxHearts, p.maxHearts + 1); p.hearts = p.maxHearts; this.load.maxHearts = p.maxHearts; this.heartFound = true; break;
      case "armor_piece": p.armorMax++; p.armor = p.armorMax; this.load.armorMax = p.armorMax; this.armorFound = true; break;
      case "floppy": this.newDisks[i.n] = true; this.award(SCORE.disk, x, y); break;
      default: if (i.kind in WEAPON_ITEM) { const w = WEAPON_ITEM[i.kind]; if (!this.load.weapons.includes(w)) { this.load.weapons = [...this.load.weapons, w].sort(); this.newWeapons.push(w); } p.weapon = w; p.energy = this.stats.energyMax; }
    }
    this.emit("take", { kind: i.kind, x, y, n: i.kind === "shield" || i.kind === "armor" ? p.armor : i.n });
  }
  get disksHeld() { return this.load.disks.map((d, k) => d || this.newDisks[k]); }

  // ---------------------------------------------------------------- Everything else in the level
  stepFalls() {
    for (const o of this.objects) if (o.t === "fall") {
      let f = this.state.fallen[o.id];
      if (!f && this.p.on?.id === o.id) f = this.state.fallen[o.id] = { t: 0, y: 0, vy: 0, gone: false };
      if (!f) continue;
      f.t++;
      if (f.t === 1) this.emit("shake", { x: o.px + 16, y: o.py });
      if (f.t > 26) { f.vy = Math.min(4.5, f.vy + 0.2); f.y += f.vy; }
      if (f.y > 260) f.gone = true;
      if (f.t > 260 && Math.abs(o.px - this.px) > 40) delete this.state.fallen[o.id];
    }
  }
  objectsStep(i) {
    const p = this.p, t = this.t;
    this.near = null;
    if (p.dead) return;
    for (const o of this.objects) {
      const { px, py } = o;
      switch (o.t) {
        case "zap": {
          if (Math.abs(px - this.px) > 420 || pulse(o, t) !== "on") break;
          const len = o.len * T, area = o.dir === "h" ? { x: px, y: py + 5, w: len, h: 6 } : { x: px + 5, y: py, w: 6, h: len };
          if (overlap(p, area)) this.hurt(1, px + 8);
          break;
        }
        case "flame":
          if (Math.abs(px - this.px) < 420 && pulse(o, t) === "on" && overlap(p, { x: px + 3, y: py - 44, w: 10, h: 44 })) this.hurt(1, px + 8);
          break;
        case "crusher": {
          const b = this.env.boxes.find((q) => q.id === o.id);
          const low = b && Math.abs(b.y + b.h - (py + o.drop * T)) < 2;
          if (low && !o.low && Math.abs(px - this.px) < 300) { this.emit("crusher", { x: px + 16, y: b.y + b.h }); if (Math.abs(px - this.px) < 170) this.shake = Math.max(this.shake, 4); }
          o.low = low;
          for (const e of this.enemies) if (b && !e.dead && !ENEMIES[e.kind].air && overlap(e, { x: b.x + 4, y: b.y + 6, w: b.w - 8, h: b.h - 6 })) { e.free = true; this.killEnemy(e, { kind: "crusher" }); }
          break;
        }
        case "switch": {
          const on = overlap(p, { x: px, y: py - 12, w: 16, h: 12 });
          if (this.map.phaseMode === "switch") { if (on && !o.under) { this.state.switched = !this.state.switched; this.emit("switch", { x: px + 8, y: py }); } o.under = on; o.on = on; }
          else if (on && !o.on) {
            o.on = true;
            const group = this.objects.filter((q) => q.t === "switch" && q.group === o.group), need = Math.max(1, ...this.objects.filter((q) => q.t === "gate" && q.group === o.group).map((q) => q.need || 1));
            const n = group.filter((q) => q.on).length;
            this.emit("switch", { x: px + 8, y: py, n, need });
            if (n >= need) { this.state.open[o.group] = true; this.emit("gate", { group: o.group }); }
          }
          break;
        }
        case "checkpoint":
          if (!o.on && overlap(p, { x: px - 4, y: py - 34, w: 24, h: 34 })) {
            for (const q of this.objects) if (q.t === "checkpoint") q.last = false;
            o.on = o.last = true;
            this.check = { x: px + 2, y: py - PLAYER_H };
            p.hearts = Math.min(p.maxHearts, p.hearts + 1);
            p.energy = this.stats.energyMax;
            this.emit("checkpoint", { x: px + 8, y: py - 20 });
          }
          break;
        case "sign": if (Math.abs(px + 8 - this.px) < 22 && Math.abs(py - (p.y + p.h)) < 20) this.near = o; break;
        case "secret":
          if (!o.found && overlap(p, { x: px, y: py, w: o.w * T, h: o.h * T })) {
            o.found = true;
            if (!this.load.found.includes(o.id)) { this.newSecrets.push(o.id); this.award(SCORE.secret, this.px, p.y - 10); this.emit("secret", { x: this.px, y: p.y }); }
          }
          break;
        case "door": case "bonus_door": case "warp_door": case "warp_to":
          if (Math.abs(px + 8 - this.px) < 14 && Math.abs(py - (p.y + p.h)) < 6 && p.ground) {
            this.near = o;
            if (i.upP && !p.stun) {
              if (o.t === "door") { this.trans = { t: 0, x: o.to[0] * T + 2, y: o.to[1] * T - PLAYER_H, door: true }; this.emit("door"); }
              else this.finish(o.t === "bonus_door" ? "bonus" : o.t === "warp_door" ? "warp" : `to${o.n}`);
            }
          }
          break;
        case "goal":
          if (overlap(p, { x: px - 4, y: py - 48, w: 24, h: 48 }) && !(this.level.boss)) { this.goalAt = px + 8; this.finish("goal"); }
          break;
        case "ambush": this.ambush(o); break;
      }
      if (this.over) return;
    }
    this.chase();
  }
  ambush(o) {
    if (o.done) return;
    const area = { x: o.px + 8, y: o.py, w: o.w * T - 16, h: o.h * T };
    if (!o.on) {
      if (!overlap(this.p, area) || !this.p.ground) return;
      o.on = true;
      o.wait = 40;
      for (const [x, y, h] of o.gates) this.closed.push({ x: x * T, y: y * T, w: T, h: h * T, owner: o.id, ambush: true, born: this.t });
      // Never shut a gate on top of the player
      for (const g of this.closed) if (overlap(this.p, g)) this.p.x = this.p.x + this.p.w / 2 < area.x + area.w / 2 ? g.x + g.w : g.x - this.p.w;
      for (const f of o.foes) { const e = spawnEnemy(this, f.kind, f.x * T + 8, ENEMIES[f.kind].air ? f.y * T + 16 : f.y * T); for (const q of [e].flat()) { q.owner = o.id; q.appear = 40; q.awake = true; q.free = !!o.tried; } }
      o.tried = true; // foes of a second try, after a restored checkpoint, give no points
      this.emit("ambush");
      return;
    }
    if (o.wait > 0) { o.wait--; return; }
    if (!this.enemies.some((e) => e.owner === o.id && !e.dead)) {
      o.done = true;
      this.closed = this.closed.filter((g) => g.owner !== o.id);
      this.award(SCORE.medium, this.px, this.p.y - 8);
      this.emit("ambushWon");
    }
  }
  chase() {
    const p = this.p, u = this.purge, f = this.flood;
    if (u && !u.done) {
      if (!u.on && this.px / T > u.x) { u.on = true; u.wall = this.px - 15 * T; this.emit("purge"); }
      if (u.on) {
        u.wall = Math.max(u.wall + u.speed, this.px - 17 * T);
        if (u.wall / T > u.end || this.px / T > u.end + 5) { u.done = true; this.emit("purgeEnd"); }
        else if (p.x < u.wall + 2) { if (this.hurt(1, this.px - 20, { always: p.inv === 0 })) { p.vx = 3.4; p.vy = -3.6; } u.wall = Math.min(u.wall, p.x - 5 * T); }
      }
    }
    if (f && this.t > (f.delay || 0)) {
      if (!f.on) { f.on = true; this.emit("purge"); }
      f.y = Math.max(f.top * T, Math.min(f.y - f.speed, p.y + 17 * T));
      if (p.y + p.h - 5 > f.y) { p.safe = this.highSafe(p.safe, f.y); this.fell("pool"); }
    }
  }
  // While the flood rises, the last safe spot can be under it. Then the checkpoint is used and the flood drops.
  highSafe(spot, y) { return spot.y + PLAYER_H < y - 24 ? spot : { ...this.check }; }

  // ---------------------------------------------------------------- The end of a level
  finish(how) {
    if (this.over) return;
    this.over = how;
    this.overT = 0;
    this.bolts = []; this.zones = [];
    this.p.charge = 0; this.p.admin = 0;
    if (how !== "dead") { this.p.inv = 9999; this.emit("finish", { how }); }
  }
  finishing() {
    const p = this.p;
    if (this.over === "dead") return;
    this.env = environment(this.level, this.map, this.t, this.state);
    p.inv = 0;
    if (!p.ground) stepPlayer(p, { x: 0 }, this.env, {});
    p.anim = "victory"; p.animT++;
  }
  results() {
    const secs = this.t / 60, par = (this.level.w + this.level.h * (this.level.vertical ? 2 : 0.4)) / 2.6;
    const time = Math.round((SCORE.timeBonusMax * clamp(1 - (secs - par) / (par * 2), 0, 1)) / 10) * 10;
    return { secs, time, noDamage: this.hits === 0 && !this.deaths, kills: this.kills, bytes: this.bytes, points: this.points };
  }
}
// Bosses can have a smaller body than their picture, or several parts
export function bossHit(b, area) { return b.parts ? b.parts.some((q) => !q.dead && overlap(q, area)) : overlap(b, area); }
