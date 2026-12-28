/* The world maps: walking between nodes, secret paths, and what each node says about itself. */
import { images, drawSprite } from "./assets.js";
import { drawText, textWidth } from "./font.js";
import { Fx } from "./fx.js";
import { MAPS, levelId } from "./data.js";
import { FORMS, WORLDS } from "../config.js";
import { save, store, nodeState, linked, disksOf, formOf, done } from "./save.js";
import { sfx } from "./audio.js";

const NODES = ["s", "1", "2", "3", "4", "5", "b", "+", "w"], MW = 480, MH = 272;
const LEVEL_NAMES = {
  1: ["Welcome to the Motherboard", "Circuit City", "Capacitor Canyon", "The Overclocked Factory", "The Virus Nest"],
  2: ["Memory Lane", "Cache Me If You Can", "The Data Stream", "RAM Rush", "Memory Overload"],
  3: ["Pixel Plains", "Shader Showdown", "Rendering Rapids", "GPU Overdrive", "The Artifact Zone"],
  4: ["Core Command", "Heat Sink Highway", "Logic Gate Labyrinth", "Overclocked", "Critical Temperature"],
  5: ["The Storage Sector", "File System Frenzy", "Recycle Bin Run", "Firewall Fortress", "The Final Download"],
};
export const BONUS_NAMES = ["Silicon Valley", "Lucky RAM Dip", "Pixel Rain", "Overclock Sprint", "The Temp Folder"];
export const levelName = (w, n) => LEVEL_NAMES[w][n - 1];

export class Overworld {
  constructor() { this.fx = new Fx(); this.t = 0; this.cam = 0; this.enter(save.pos.world, save.pos.node); }
  enter(world, node, news = []) {
    if (!MAPS[world] || !save.worlds[world]) world = 1;
    if (!NODES.includes(node) || ["hidden", "locked"].includes(nodeState(world, node))) node = "s";
    this.world = world; this.node = node; this.path = []; this.face = 1; this.arrive = 0;
    [this.x, this.y] = MAPS[world].points[node];
    save.pos = { world, node };
    this.news = news.map((n, k) => ({ n, at: 30 + k * 26 }));
    this.popped = {};
    this.cam = null;
    this.r = 0;
  }
  get walking() { return this.path.length > 0; }
  // The shortest way over open paths
  route(to) {
    const from = this.node, back = { [from]: null }, todo = [from];
    while (todo.length) { const a = todo.shift(); if (a === to) break; for (const b of NODES) if (!(b in back) && linked(this.world, a, b)) { back[b] = a; todo.push(b); } }
    if (!(to in back)) return null;
    const out = [];
    for (let n = to; n !== from; n = back[n]) out.unshift(n);
    return out;
  }
  // dir: the pressed direction. Picks the open path that points that way best
  move(dx, dy) {
    if (this.walking) return;
    const P = MAPS[this.world].points, [x, y] = P[this.node];
    let best = null, score = 0.35;
    for (const b of NODES) if (linked(this.world, this.node, b)) { const [bx, by] = P[b], d = Math.hypot(bx - x, by - y), s = ((bx - x) * dx + (by - y) * dy) / d; if (s > score) { score = s; best = b; } }
    if (best) { this.path = [best]; sfx("step"); return; }
    // The two ends of a map lead to the neighbouring worlds
    if (dx > 0 && this.node === "b" && save.worlds[this.world + 1]) return { world: this.world + 1, node: "s" };
    if (dx < 0 && this.node === "s" && save.worlds[this.world - 1]) return { world: this.world - 1, node: save.bosses[this.world - 2] ? "b" : "s" };
    sfx("ui_no");
  }
  // A tap on the map, in map pixels. Returns "enter" when the hero already stands there
  tap(mx, my) {
    if (this.walking) return null;
    let best = null, d = 26;
    for (const n of NODES) { if (nodeState(this.world, n) === "hidden") continue; const [x, y] = MAPS[this.world].points[n], q = Math.hypot(x - mx, y - my); if (q < d) { d = q; best = n; } }
    if (!best) return null;
    if (best === this.node) return "enter";
    const r = this.route(best);
    if (!r) { sfx("ui_no"); return "locked"; }
    this.path = r; sfx("step");
    return null;
  }
  // What the current node starts
  target() {
    const s = nodeState(this.world, this.node);
    if (this.node === "s" || this.walking || s === "locked" || s === "hidden") return null;
    if (this.node === "b") return { id: `boss_${this.world}` };
    if (this.node === "+") return { id: `bonus_${this.world}` };
    if (this.node === "w") return { id: "warp_room", from: this.world };
    return { id: levelId(this.world, this.node) };
  }
  info() {
    const w = this.world, n = this.node, s = nodeState(w, n);
    if (n === "s") return { title: `WORLD ${w}`, name: WORLDS[w - 1].name, note: save.bosses[w - 1] ? "World restored!" : "Follow the path." };
    if (n === "b") return { title: "BOSS", name: WORLDS[w - 1].bossName, note: save.bosses[w - 1] ? "Defeated. Rematch any time." : WORLDS[w - 1].bossLine };
    if (n === "+") return { title: "BONUS ROOM", name: BONUS_NAMES[w - 1], note: s === "done" ? "Cleared. Free bytes, though." : "No bugs, just loot." };
    if (n === "w") return { title: "WARP", name: "Backdoor Lounge", note: `Leads to Worlds ${MAPS[w].to.join(" and ")}.` };
    const id = levelId(w, n);
    if (id === "25" && done(id) && formOf() < 4) return { title: "LEVEL 5-5", name: levelName(5, 5), disks: disksOf(id), note: "The last door stays shut until the other four bosses are beaten." };
    return { title: `LEVEL ${w}-${n}`, name: levelName(w, n), disks: disksOf(id), note: done(id) ? `Best ${(save.levels[id].best || 0).toLocaleString("en-US")}` : "New!" };
  }
  step() {
    this.t++;
    this.fx.step();
    if (this.path.length) {
      const [tx, ty] = MAPS[this.world].points[this.path[0]], d = Math.hypot(tx - this.x, ty - this.y), v = 2.1;
      if (Math.abs(tx - this.x) > 1) this.face = tx < this.x ? -1 : 1;
      if (d <= v) { this.x = tx; this.y = ty; this.node = this.path.shift(); save.pos = { world: this.world, node: this.node }; if (!this.path.length) { store(); this.arrive = 20; sfx("ui_move"); } }
      else { this.x += ((tx - this.x) / d) * v; this.y += ((ty - this.y) / d) * v; if (this.t % 9 === 0) this.fx.burst(this.x, this.y, 2, ["#ffffff", "#c9d6e8"], { speed: 0.8, up: 0.5, life: 14, size: 1 }); }
    }
    if (this.arrive) this.arrive--;
    for (const q of this.news) if (--q.at === 0) { const [x, y] = MAPS[this.world].points[q.n]; this.popped[q.n] = this.t; this.fx.ring(x, y, 40, "#ffe052", 30); this.fx.burst(x, y, 24, ["#ffe052", "#ffffff", "#8ff3ff"], { speed: 2.6, up: 1, life: 44 }); sfx("unlock"); }
  }
  offset(W, H) {
    const cx = MW <= W ? (MW - W) / 2 : Math.max(0, Math.min(MW - W, this.x - W / 2)), low = H - (this.pad || 0), cy = MH <= low ? (MH - low) * 0.45 : Math.max(0, Math.min(MH - low, this.y - low / 2)); // pad: the bar at the bottom
    if (!this.cam) this.cam = { x: cx, y: cy };
    this.cam.x += (cx - this.cam.x) * 0.12; this.cam.y += (cy - this.cam.y) * 0.12;
    return [Math.round(this.cam.x), Math.round(this.cam.y)];
  }
  draw(g, W, H) {
    const w = WORLDS[this.world - 1], img = images[`map_${w.key}`], P = MAPS[this.world].points, t = this.t, saved = save.bosses[this.world - 1];
    const [ox, oy] = this.offset(W, H);
    g.fillStyle = "#07070f"; g.fillRect(0, 0, W, H);
    // The void around the map: the map's own edge, mirrored
    if (ox < 0 || oy < 0) { g.save(); g.globalAlpha = 0.22; for (const [sx, sy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.save(); g.translate(-ox + MW / 2 + sx * MW, -oy + MH / 2 + sy * MH); g.scale(sx ? -1 : 1, sy ? -1 : 1); g.drawImage(img, -MW / 2, -MH / 2); g.restore(); } g.restore(); }
    g.save(); g.translate(-ox, -oy);
    g.drawImage(img, 0, 0);
    if (!saved) {
      // Infected worlds are darker, with glitches crawling over them
      g.fillStyle = "rgba(40,0,60,0.26)"; g.fillRect(0, 0, MW, MH);
      for (let k = 0; k < 9; k++) { const q = Math.floor(t / 11) + k * 37, a = Math.sin(q * 91.7) * 0.5 + 0.5, b = Math.sin(q * 47.3 + k) * 0.5 + 0.5; g.fillStyle = ["rgba(255,58,208,0.4)", "rgba(42,255,234,0.3)", "rgba(255,74,94,0.35)"][k % 3]; g.fillRect(Math.floor(a * MW), Math.floor(b * MH), 6 + (q % 14), 2); }
    } else for (let k = 0; k < 7; k++) { const q = (t * 0.4 + k * 71) % 300; g.fillStyle = `rgba(255,255,255,${0.5 * Math.sin((q / 300) * Math.PI)})`; g.fillRect(Math.floor((k * 83.7) % MW), Math.floor(MH - q), 1, 3); }
    // Paths
    const seg = (a, b) => {
      const s1 = nodeState(this.world, b), secret = "+w".includes(b);
      if (secret && s1 === "hidden") return;
      const open = linked(this.world, a, b), [x1, y1] = P[a], [x2, y2] = P[b], n = Math.round(Math.hypot(x2 - x1, y2 - y1) / 10);
      for (let k = 1; k < n; k++) { const q = k / n; drawSprite(g, secret ? "map_path_dot_secret" : open ? "map_path_dot" : "map_path_dot_off", "idle", t, x1 + (x2 - x1) * q, y1 + (y2 - y1) * q + (open && (t >> 2) % n === k ? -1 : 0)); }
    };
    ["s", "1", "2", "3", "4", "5"].forEach((a, k) => seg(a, ["1", "2", "3", "4", "5", "b"][k]));
    seg(MAPS[this.world].bonus, "+"); seg(MAPS[this.world].warp, "w");
    // Nodes, back to front
    for (const n of [...NODES].sort((a, b) => P[a][1] - P[b][1])) {
      const s = nodeState(this.world, n), [x, y] = P[n];
      if (s === "hidden" || n === "s") continue;
      if (this.news.some((q) => q.n === n && q.at > 0)) continue;
      const pop = this.popped[n] ? Math.max(0, 1 - (t - this.popped[n]) / 16) : 0;
      const name = n === "b" ? (s === "done" ? "map_node_boss_done" : "map_node_boss") : n === "+" ? "map_node_bonus" : n === "w" ? "map_node_warp" : `map_node_${s}`;
      drawSprite(g, name, "idle", t, x, y, { sx: 1 + pop * 0.8, sy: 1 + pop * 0.8 });
      if (n === "b" && s === "locked") { g.fillStyle = "rgba(10,10,26,0.5)"; g.fillRect(x - 13, y - 12, 26, 22); drawSprite(g, "map_node_locked", "idle", t, x, y + 8); }
      if (+n && s !== "locked") { const d = disksOf(levelId(this.world, n)); d.forEach((on, k) => { g.fillStyle = "#0b0b1a"; g.fillRect(x - 9 + k * 6, y + 12, 6, 5); g.fillStyle = on ? "#ffe052" : "#3a4468"; g.fillRect(x - 8 + k * 6, y + 13, 4, 3); }); }
    }
    // The hero
    const name = `character_${FORMS[formOf()].id}`, bob = this.walking ? 0 : Math.sin(t * 0.08) > 0.6 ? 1 : 0;
    g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(this.x - 7, this.y + 3, 14, 3);
    drawSprite(g, name, this.walking ? "run" : this.arrive ? "land" : "idle", t, this.x, this.y + 5 - bob, { flip: this.face < 0 });
    if (this.target() && !this.walking) drawSprite(g, "ui_arrow", "idle", t, this.x, this.y - 48 + Math.round(Math.sin(t * 0.12) * 2));
    this.fx.draw(g);
    g.restore();
    // World name
    const full = `WORLD ${this.world}: ${w.name.toUpperCase()}`, tw = textWidth(full) + 20;
    const x = W > 420 ? W / 2 : tw / 2 + 4;
    g.fillStyle = "rgba(11,11,26,0.85)"; g.fillRect(x - tw / 2, 5, tw, 16); g.fillStyle = w.glow; g.fillRect(x - tw / 2, 20, tw, 1);
    drawText(g, full, x, 9, { align: 0.5, color: w.glow });
  }
}
