/* Draws a Stage: background layers, tiles, objects, characters and effects, all on a small canvas. */
import { T, phaseOn, PHASE_CYCLE } from "./physics.js";
import { platformAt, pulse, crusherDrop } from "./motion.js";
import { images, sprites, drawSprite, makeCanvas, frameAt, animLength } from "./assets.js";
import { drawText, textWidth, wrap } from "./font.js";
import { pixelRing } from "./fx.js";
import { FORMS, WORLDS } from "../config.js";
import { ENEMIES } from "./data.js";
import { CHARGE_LEAD } from "./stage.js";

// How high above the feet the gun is in each frame of the shooting animations
const GUN_UP = { shoot: [14, 15, 14], airshoot: [15, 15], runshoot: [15, 14, 15, 16, 15, 14, 15, 16] };

const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const CH = 16, CP = CH * T; // a chunk is 16 x 16 tiles
const BODY = "#%SCBD<>";

export class LevelArt {
  constructor(stage) {
    this.s = stage;
    this.world = stage.level.world || 3;
    this.key = WORLDS[this.world - 1].key;
    this.tiles = images[`tileset_${this.key}`];
    this.chunks = new Map();
    this.fakes = this.findFakes();
    this.inside = this.findInside();
    this.decor = this.placeDecor();
    this.back = ["far", "mid", "near"].map((l) => this.tint(images[`background_${this.key}_${l}`], stage.level.tint));
    const c = this.back[0].getContext("2d", { willReadFrequently: true }).getImageData(0, 0, 1, 1).data;
    this.sky = `rgb(${c[0]},${c[1]},${c[2]})`;
    this.fade = new Map(); // how see-through each fake wall is
  }
  tint(img, color) {
    const c = makeCanvas(img.width, img.height), g = c.getContext("2d");
    g.drawImage(img, 0, 0);
    if (color) { g.globalCompositeOperation = "multiply"; g.globalAlpha = 0.55; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height); g.globalAlpha = 1; g.globalCompositeOperation = "destination-in"; g.drawImage(img, 0, 0); }
    return c;
  }
  at(x, y) { const { map } = this.s; return y < 0 || y >= map.h ? map.at(x, Math.max(0, Math.min(map.h - 1, y))) : x < 0 || x >= map.w ? "#" : map.at(x, y); }

  // Fake walls: connected groups that fade together, drawn in the material around them
  findFakes() {
    const { map } = this.s, id = new Map(), list = [];
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) if (map.at(x, y) === "S" && !id.has(y * map.w + x)) {
      const group = { id: list.length, cells: [], ground: 0, alt: 0, a: 1 }, todo = [[x, y]];
      id.set(y * map.w + x, group);
      while (todo.length) {
        const [a, b] = todo.pop();
        group.cells.push([a, b]);
        for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ch = map.at(a + i, b + j), k = (b + j) * map.w + a + i; if (ch === "S" && !id.has(k)) { id.set(k, group); todo.push([a + i, b + j]); } else if (ch === "#") group.ground++; else if (ch === "%") group.alt++; }
      }
      group.row = group.alt > group.ground ? 1 : 0;
      list.push(group);
    }
    this.fakeAt = id;
    return list;
  }
  // Air with solid ground above it and on both sides is indoors: it gets a dark back wall
  findInside() {
    const { map } = this.s, solid = (x, y) => BODY.includes(this.at(x, y)) && y >= 0 && y < map.h, out = new Uint8Array(map.w * map.h);
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
      if (solid(x, y)) continue;
      let up = 0;
      for (let k = 1; k < 15 && y - k >= 0; k++) if (solid(x, y - k)) { up = solid(x, y - k - 1) || y - k === 0 ? k : 0; break; }
      if (!up) continue;
      let l = false, r = false;
      for (let k = 1; k < 26; k++) { l ||= x - k < 0 || solid(x - k, y); r ||= x + k >= map.w || solid(x + k, y); }
      if (l && r) out[y * map.w + x] = 1;
    }
    return out;
  }
  placeDecor() {
    const { map, objects } = this.s, out = [], busy = (x) => objects.some((o) => ["goal", "checkpoint", "sign", "switch", "door", "bonus_door", "warp_door", "warp_to", "spring", "fan", "flame"].includes(o.t) && Math.abs(o.x - x) < 3);
    let last = -9;
    for (let x = 2; x < map.w - 3; x++) for (let y = 2; y < map.h; y++) {
      if (!"#%".includes(map.at(x, y)) || map.at(x, y - 1) !== ".") continue;
      if (x - last < 5 || hash(x, y) > 0.24 || busy(x)) continue;
      if (![-1, 0, 1].every((k) => "#%".includes(map.at(x + k, y)) && [1, 2, 3].every((j) => map.at(x + k, y - j) === "."))) continue;
      const n = Math.floor(hash(y, x) * 5), size = sprites[`decor_w${this.world}_${n}`]?.size;
      if (!size) continue;
      const room = Math.ceil(size[1] / 16), wide = Math.ceil(size[0] / 32);
      let ok = true;
      for (let j = 1; j <= room && ok; j++) for (let k = -wide + 1; k < wide; k++) if (map.at(x + k, y - j) !== ".") ok = false;
      for (let k = -wide + 1; k < wide && ok; k++) if (!"#%".includes(map.at(x + k, y))) ok = false;
      if (!ok) continue;
      out.push({ n: `decor_w${this.world}_${n}`, x: x * T + 8, y: y * T, flip: hash(x, 7) > 0.5 && ![11, 41, 43, 53].includes(this.world * 10 + n) }); // those have letters on them
      last = x;
    }
    return out;
  }
  mask(x, y) { const on = (a, b) => BODY.includes(this.at(a, b)) && !"BD".includes(this.at(a, b)) && !("<>".includes(this.at(a, b)) && b === y); return (on(x, y - 1) ? 1 : 0) | (on(x + 1, y) ? 2 : 0) | (on(x, y + 1) ? 4 : 0) | (on(x - 1, y) ? 8 : 0); }
  tile(g, col, row, x, y) { g.drawImage(this.tiles, col * T, row * T, T, T, x, y, T, T); }
  material(g, x, y, row, px, py) {
    const m = this.mask(x, y);
    if (m === 15) { const h = hash(x, y); this.tile(g, (row ? 8 : 0) + (h < 0.62 ? 0 : Math.floor(((h - 0.62) / 0.38) * 8)), 2, px, py); } else this.tile(g, m, row, px, py);
  }
  chunk(cx, cy) {
    const key = cx + "," + cy;
    if (this.chunks.has(key)) return this.chunks.get(key);
    const c = makeCanvas(CP, CP), g = c.getContext("2d"), { map } = this.s;
    let any = false;
    for (let j = 0; j < CH; j++) for (let i = 0; i < CH; i++) {
      const x = cx * CH + i, y = cy * CH + j, px = i * T, py = j * T;
      if (x < 0 || x >= map.w || y >= map.h) { if (y >= map.h || x < 0 || x >= map.w) { const e = this.at(x, Math.min(y, map.h - 1)); if (y >= map.h ? "#%".includes(e) : true) { this.tile(g, e === "%" ? 8 : 0, 2, px, py); any = true; } } continue; }
      if (y < 0) { if ("#%".includes(map.at(x, 0))) { this.tile(g, map.at(x, 0) === "%" ? 8 : 0, 2, px, py); any = true; } continue; }
      const ch = map.at(x, y);
      if (this.inside[y * map.w + x]) {
        g.fillStyle = "rgba(6,6,18,0.62)"; g.fillRect(px, py, T, T);
        const h = hash(x * 3, y * 5);
        if (h < 0.11) { g.globalAlpha = 0.3; this.tile(g, 13 + Math.floor((h / 0.11) * 3), 4, px, py); g.globalAlpha = 1; }
        any = true;
      }
      if (ch === "." || ch === "S") continue;
      any = true;
      if (ch === "#") this.material(g, x, y, 0, px, py);
      else if (ch === "%") this.material(g, x, y, 1, px, py);
      else if (ch === "=") { const l = map.at(x - 1, y) === "=", r = map.at(x + 1, y) === "="; this.tile(g, l && r ? 1 : l ? 2 : r ? 0 : 3, 3, px, py); }
      else if (ch === "B") this.tile(g, 4, 3, px, py);
      else if (ch === "D") this.tile(g, 12, 4, px, py);
      else if (ch === "C") this.tile(g, 5, 3, px, py);
      else if (ch === "^") this.tile(g, 6, 3, px, py);
      else if (ch === "v") this.tile(g, 7, 3, px, py);
      else if (ch === "L") this.tile(g, 8, 3, px, py);
      else if (ch === "T") this.tile(g, 9, 3, px, py);
      else if (ch === "w") this.tile(g, 10, 3, px, py);
    }
    const out = any ? c : null;
    this.chunks.set(key, out);
    if (this.chunks.size > 60) this.chunks.delete(this.chunks.keys().next().value);
    return out;
  }
  // A block broke: redraw the chunks around it
  dirty(x, y) { for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) this.chunks.delete(Math.floor((x + i) / CH) + "," + Math.floor((y + j) / CH)); }

  // ---------------------------------------------------------------- The whole picture
  draw(g, cam, W, H, fx, t) {
    const s = this.s, x0 = Math.floor(cam.x), y0 = Math.floor(cam.y);
    this.background(g, x0, y0, W, H, t);
    g.save();
    g.translate(-x0, -y0);
    const view = { l: x0 - 40, r: x0 + W + 40, t: y0 - 40, b: y0 + H + 40 }, seen = (x, y, m = 40) => x > view.l - m && x < view.r + m && y > view.t - m && y < view.b + m;
    this.streams(g, view, t);
    for (let cy = Math.floor(y0 / CP); cy <= Math.floor((y0 + H) / CP); cy++) for (let cx = Math.floor(x0 / CP); cx <= Math.floor((x0 + W) / CP); cx++) { const c = this.chunk(cx, cy); if (c) g.drawImage(c, cx * CP, cy * CP); }
    for (const d of this.decor) if (seen(d.x, d.y)) drawSprite(g, d.n, "idle", t, d.x, d.y, { flip: d.flip });
    this.livingTiles(g, x0, y0, W, H, t);
    for (const o of s.objects) this.object(g, o, seen, t);
    this.items(g, seen, t);
    if (s.boss && !s.boss.gone) this.zones(g, t, true);
    for (const e of s.enemies) if (seen(e.x, e.y)) this.enemy(g, e, t);
    if (s.boss && !s.boss.gone) this.boss(g, s.boss, t);
    for (const b of s.bolts) this.bolt(g, b, t);
    this.player(g, t);
    for (const q of s.shots) this.shot(g, q);
    this.temps(g, t);
    this.zones(g, t, false);
    this.fakesDraw(g, view);
    fx.draw(g);
    this.chase(g, view, t);
    g.restore();
  }
  background(g, x, y, W, H, t) {
    const s = this.s, h = this.back[0].height, w = this.back[0].width, room = Math.max(1, s.h - H), k = Math.max(0, Math.min(1, y / room));
    g.fillStyle = this.sky; g.fillRect(0, 0, W, H);
    const speed = [0.12, 0.3, 0.52];
    this.back.forEach((img, n) => {
      const top = H >= h ? H - h : -(h - H) * k, ox = Math.floor((x * speed[n] + (n === 0 ? t * 0.04 : 0)) % w);
      for (let px = -(((ox % w) + w) % w); px < W; px += w) g.drawImage(img, px, Math.round(top));
    });
  }
  streams(g, view, t) {
    for (const o of this.s.objects) if (o.t === "stream") {
      const w = o.w * T, h = o.h * T;
      if (o.px > view.r || o.px + w < view.l || o.py > view.b || o.py + h < view.t) continue;
      const fall = o.fy > 0;
      g.fillStyle = fall ? "rgba(90,180,255,0.30)" : "rgba(160,235,255,0.10)"; g.fillRect(o.px, o.py, w, h);
      const n = Math.floor((w * h) / (fall ? 700 : 1500));
      for (let k = 0; k < n; k++) {
        const v = 1.4 + hash(k, 3) * 2, len = 6 + hash(k, 9) * 12;
        g.fillStyle = hash(k, 5) > 0.6 ? "rgba(255,255,255,0.75)" : "rgba(130,220,255,0.6)";
        if (fall) g.fillRect(Math.round(o.px + hash(k, 1) * w), Math.round(o.py + ((hash(k, 2) * h + t * v * 1.6) % h)), 1, Math.round(len));
        else { const dir = Math.sign(o.fx), q = (hash(k, 1) * w + t * v * Math.abs(o.fx) * 4 + 1e4) % w; g.fillRect(Math.round(dir > 0 ? o.px + q : o.px + w - q), Math.round(o.py + hash(k, 2) * h), Math.round(len), 1); }
      }
    }
  }
  livingTiles(g, x0, y0, W, H, t) {
    const { map } = this.s, wave = Math.floor(t / 9) % 4;
    for (let y = Math.max(0, Math.floor(y0 / T)); y <= Math.min(map.h - 1, Math.floor((y0 + H) / T)); y++) for (let x = Math.max(0, Math.floor(x0 / T)); x <= Math.min(map.w - 1, Math.floor((x0 + W) / T)); x++) {
      const ch = map.rows[y][x];
      if (ch === "~") this.tile(g, 4 + ((wave + x) % 4), 4, x * T, y * T);
      else if (ch === ">" || ch === "<") this.tile(g, (ch === ">" ? 0 : 8) + (Math.floor(t / 4) % 4), 4, x * T, y * T);
      else if (ch === "a" || ch === "b") {
        let on = map.blockOn(ch);
        // Blink before switching, so nobody is surprised
        if (map.phaseMode === "time") { const left = PHASE_CYCLE / 2 - (map.time % (PHASE_CYCLE / 2)); if (left < 32 && Math.floor(left / 5) % 2) on = !phaseOn(ch, map.time); }
        this.tile(g, (ch === "a" ? 11 : 13) + (on ? 0 : 1), 3, x * T, y * T);
      }
    }
  }
  object(g, o, seen, t) {
    const s = this.s, { px, py } = o, x = px + 8;
    if (!seen(px, py, 420)) return;
    const time = s.t;
    switch (o.t) {
      case "platform": { const [x1, y1] = platformAt(o, time); const w = o.w * T; if (o.w === 3) drawSprite(g, `object_platform_w${this.world}_48`, "idle", t, x1, y1); else for (let k = 0; k < w; k += 32) drawSprite(g, `object_platform_w${this.world}_32`, "idle", t, x1 + Math.min(k, w - 32), y1); break; }
      case "platter": drawSprite(g, "object_platter", "idle", t, px, py + 8); break;
      case "fall": { const f = s.state.fallen[o.id]; if (!f || !f.gone) drawSprite(g, "object_fall_platform", f ? "shake" : "idle", t, px + (f && f.t < 27 ? (t % 4 < 2 ? 1 : -1) : 0), py + (f ? f.y : 0)); break; }
      case "fan": {
        const on = !o.group || s.state.open[o.group];
        drawSprite(g, "object_fan", "idle", on ? t * 2 : 0, px + 16, py + T);
        if (on) for (let k = 0; k < o.h; k++) { const q = (hash(k, o.id) * o.h * T + t * 2.4) % (o.h * T); g.fillStyle = `rgba(200,240,255,${0.65 * (1 - q / (o.h * T))})`; g.fillRect(Math.round(px + 3 + hash(k, 77) * 26), Math.round(py + T - q - 10), 1, 7); }
        break;
      }
      case "zap": {
        const p = pulse(o, time), len = o.len * T, h = o.dir === "h", ex = h ? px + len : x, ey = h ? py + 8 : py + len;
        if (p !== "off") {
          const n = Math.floor(len / 6);
          for (const [c, q, amp] of p === "on" ? [["#ffffff", 0, 5], ["#ffe052", 5, 7], ["#6cf0ff", 9, 9]] : [["#ffe052", 0, 2]]) { if (p === "warn" && t % 6 > 2) break; g.fillStyle = c; for (let k = 0; k <= n; k++) { const j = (hash(k + q, Math.floor(t / 2)) - 0.5) * amp * 2, a = (k / n) * len; g.fillRect(Math.round(h ? px + a : x + j), Math.round(h ? py + 8 + j : py + a), h ? 6 : 2, h ? 2 : 6); } }
        }
        drawSprite(g, "object_zapper", "idle", t, h ? px : x, h ? py + 8 : py); drawSprite(g, "object_zapper", "idle", t, ex, ey);
        break;
      }
      case "flame": { const p = pulse(o, time); if (p !== "off") drawSprite(g, "object_flame", p === "on" ? "fire" : "warn", t, x, py); g.fillStyle = "#151524"; g.fillRect(px + 2, py - 3, 12, 3); g.fillStyle = p === "off" ? "#5a6a86" : "#ffb13b"; g.fillRect(px + 4, py - 2, 8, 1); break; }
      case "crusher": {
        const d = crusherDrop(o, time), y = py + d;
        g.fillStyle = "#151524"; g.fillRect(px + 12, py - 26, 8, d + 4); g.fillStyle = "#5a6a86"; g.fillRect(px + 14, py - 26, 2, d + 4);
        drawSprite(g, "object_crusher", Math.abs(d - o.drop * T) < 3 ? "slam" : "idle", t, px + 16, y - 26 + 0);
        break;
      }
      case "spring": drawSprite(g, "object_spring", o.bounceT && s.t - o.bounceT < 22 ? "bounce" : "idle", s.t - (o.bounceT || 0), x, py + T); break;
      case "switch": drawSprite(g, "object_switch", s.map.phaseMode === "switch" ? (s.state.switched ? "on" : "off") : o.on ? "on" : "off", t, x, py); break;
      case "gate": this.gate(g, px, py, o.h, s.state.open[o.group] ? (o.slide = Math.min(1, (o.slide || 0) + 0.05)) : 0); break;
      case "checkpoint": drawSprite(g, "object_checkpoint", o.on ? "on" : "off", t, x, py); break;
      case "goal": if (!s.level.boss) drawSprite(g, "object_goal", "idle", t, x, py); break;
      case "door": drawSprite(g, "object_door", "idle", t, x, py); break;
      case "bonus_door": drawSprite(g, "object_bonus_door", "idle", t, x, py); break;
      case "warp_door": drawSprite(g, "object_warp_door", "idle", t, x, py); break;
      case "warp_to": drawSprite(g, "object_warp_door", "idle", t, x, py); if (s.warpNames) drawText(g, s.warpNames[o.n], x, py - 58, { align: 0.5, color: "#ffe052", outline: "#0b0b1a" }); break;
      case "sign": drawSprite(g, "object_sign", "idle", t, x, py); break;
    }
  }
  gate(g, x, y, h, open) { const n = Math.round(h * T * (1 - open)); for (let k = 0; k < h; k++) { const top = k * T; if (top < n) g.drawImage(this.tiles, 15 * T, 3 * T, T, Math.min(T, n - top), x, y + top, T, Math.min(T, n - top)); } }
  items(g, seen, t) {
    for (const i of this.s.items) if (seen(i.x, i.y, 10)) {
      if (i.life && i.life < 120 && t % 8 < 4) continue;
      const bob = (i.fixed && i.kind !== "byte" ? Math.round(Math.sin(t * 0.06 + i.x) * 2) : 0) - (i.kind === "armor" ? 11 : 0); // the suit is tall: keep it off the floor
      if (i.kind === "floppy" && !i.taken && t % 40 < 20) pixelRing(g, i.x, i.y + bob, 13 + (t % 40) / 4, "rgba(255,224,82,0.6)");
      if (i.kind === "armor") for (const k of [0, 1]) { const q = (t + k * 24) % 48; pixelRing(g, i.x, i.y + bob, 15 + q / 4, `rgba(255,177,59,${(0.75 * (1 - q / 48)).toFixed(2)})`, q < 14 ? 2 : 1); }
      drawSprite(g, `item_${i.kind}`, "idle", t + (i.kind === "byte" ? i.x * 0.7 : 0), i.x, i.y + bob, { alpha: i.taken ? 0.35 : 1 });
    }
    for (const c of this.s.closed) this.gate(g, c.x, c.y, c.h / T, 1 - Math.min(1, (this.s.t - c.born) / 10));
  }
  enemy(g, e, t) {
    const name = `enemy_${e.kind}`, x = e.x + e.w / 2, y = e.y + e.h, d = ENEMIES[e.kind];
    if (e.appear > 0) { const k = 1 - e.appear / 40; drawSprite(g, "effect_warp", "play", 40 - e.appear, x, y - e.h / 2, { alpha: 0.8 }); if (k > 0.4) drawSprite(g, name, "idle", t, x, y, { flip: e.face < 0, color: "#ff86cc", alpha: k * 0.7 }); return; }
    if (e.aura) { const on = e.aura > 0; if (on || t % 8 < 4) for (const r of on ? [22 + (t % 6), 32 - (t % 5)] : [30]) pixelRing(g, x, y - e.h / 2, r, on ? "#ffe052" : "rgba(255,224,82,0.6)", on ? 2 : 1); }
    if (e.field) { g.fillStyle = e.field > 0 ? "rgba(255,58,208,0.22)" : "rgba(42,255,234,0.14)"; for (let k = 0; k < 7; k++) { const w = 110 + hash(k, Math.floor(t / 4)) * 30; g.fillRect(e.face < 0 ? x - w : x, Math.round(y - 42 + k * 6 + (t % 3)), w, 2); } }
    const a = e.alpha ?? (e.ghost ? 0.4 : 1), hurt = e.hurtT > 0 && !e.dead;
    if (a <= 0.02) return;
    if (e.ghostTrail) for (const k of [3, 2, 1]) drawSprite(g, name, e.anim, e.at, x - e.vx * k * 2.6, y, { flip: e.face < 0, color: "#ff3ad0", alpha: 0.16 * (4 - k) });
    const o = { flip: e.face < 0 && e.kind !== "spambot", alpha: a, ...(e.mini ? { sx: 0.7, sy: 0.7 } : null) };
    drawSprite(g, name, hurt ? "hurt" : e.anim, hurt ? 9 - e.hurtT : e.at, x, y, e.flash > 3 ? { ...o, color: "#ffffff" } : o);
    // Hard ones show their health once they've been hit
    if (d.tier !== "small" && e.hp < e.max && !e.dead && !e.hidden) { const w = 20; g.fillStyle = "#0b0b1a"; g.fillRect(Math.round(x - w / 2) - 1, Math.round(e.y - 9), w + 2, 4); g.fillStyle = "#ff4a5e"; g.fillRect(Math.round(x - w / 2), Math.round(e.y - 8), Math.max(1, Math.round((w * e.hp) / e.max)), 2); }
  }
  boss(g, b, t) {
    const name = `boss_${b.id}`, x = b.x + b.w / 2, y = b.y + b.h;
    if (b.parts) { for (const q of b.parts) { drawSprite(g, `shot_bit_${q.bit}`, "play", t, q.x + 9, q.y + 9, { sx: 1.6, sy: 1.6, ...(b.flash > 2 ? { color: "#ffffff" } : null) }); } return; }
    if (b.trail) for (const k of [3, 2, 1]) drawSprite(g, name, b.anim, b.at, x - b.face * k * 14, y, { flip: b.face > 0 ? false : true, color: "#ff3a5e", alpha: 0.14 * (4 - k) });
    const jx = b.shift > 0 || (b.dead && b.deadT < 130) ? (t % 4 < 2 ? 2 : -2) : 0, o = { flip: b.face < 0, alpha: b.intro > 110 ? 1 - (b.intro - 110) / 40 : b.alpha };
    if (b.dead && b.deadT > 120) o.alpha = Math.max(0, 1 - (b.deadT - 120) / 24);
    drawSprite(g, name, b.anim, b.at, x + jx, y, b.flash > 3 ? { ...o, color: "#ffffff" } : o);
    if (b.weak > 0 && !b.dead) for (let k = 0; k < 4; k++) { const a = t * 0.09 + (k * Math.PI) / 2; drawSprite(g, "effect_sparkle", "play", (t + k * 7) % 24, x + Math.cos(a) * 28, b.y - 6 + Math.sin(a) * 6); }
  }
  // The tip of the gun in the frame that shows now, from the middle of the feet. Only for the shooting animations
  gunTip(name, p) {
    const s = sprites[name], up = GUN_UP[p.anim]; if (!s || !up) return null;
    const k = frameAt(name, p.anim, p.animT), f = s.frames[k];
    return [(f[4] + f[2] - s.pivot[0]) * p.face, -up[k - s.anims[p.anim].from]];
  }
  player(g, t) {
    const s = this.s, p = s.p, x = p.x + p.w / 2, y = p.y + p.h, name = `character_${FORMS[s.load.form].id}`;
    if (p.dead && p.deadT > 78) return;
    if (p.inv > 0 && p.inv < 900 && !s.trans && !p.dead && Math.floor(t / 3) % 2 && !s.over) return;
    const k = p.squash / 6, o = { flip: p.face < 0, sx: 1 + k * 0.12, sy: 1 - k * 0.12 };
    if (p.admin > 0) for (const q of [2, 1]) drawSprite(g, name, p.anim, p.animT, x - p.vx * q * 3, y - p.vy * q * 2, { ...o, color: ["#ffe052", "#ff86cc", "#6cf0ff"][(Math.floor(t / 4) + q) % 3], alpha: 0.4 });
    if (p.slamming) for (const q of [3, 2, 1]) drawSprite(g, name, p.anim, p.animT, x, y - q * 12, { ...o, color: "#8ff3ff", alpha: 0.3 });
    drawSprite(g, name, p.anim, p.animT, x, y, p.inv > 84 && p.inv < 900 ? { ...o, color: "#ffffff" } : p.admin > 0 && t % 6 < 2 ? { ...o, color: "#fff3b0" } : o);
    const tip = this.gunTip(name, p);
    if (tip) {
      const age = 16 - p.fireT, q = p.charge >= 70 ? 2 : p.charge >= 32 ? 1 : 0, cx = x + tip[0] + p.face * CHARGE_LEAD[q], cy = y + tip[1];
      if (p.fireT > 0 && age < animLength("effect_muzzle", "play")) drawSprite(g, "effect_muzzle", "play", age, x + tip[0], y + tip[1], { flip: p.face < 0 });
      if (p.charge > 10) { drawSprite(g, `shot_charge_${"sml"[q]}`, "play", t, cx, cy, { alpha: 0.9 }); if (t % 4 === 0) pixelRing(g, cx, cy, 16 - (t % 12), q === 2 ? "#ffe052" : "#ff86cc"); }
    }
    // The firewall: a shell with a look for every tier
    if (p.armor > 0 && !p.dead) drawSprite(g, `armor_${Math.max(1, Math.min(5, Math.ceil(p.armorMax / 2)))}`, "play", t, x, p.y + p.h / 2, { alpha: p.inv > 60 && p.inv < 900 ? 1 : 0.55 + 0.35 * (p.armor / p.armorMax) });
    if (p.gliding) { g.fillStyle = "#ffffff"; g.fillRect(x - 13, p.y - 17, 26, 3); g.fillStyle = "#37b6ff"; g.fillRect(x - 11, p.y - 20, 22, 3); g.fillStyle = "#c9d6e8"; for (const q of [-12, -6, 6, 12]) g.fillRect(x + q, p.y - 14, 1, 9); }
  }
  shot(g, q) {
    const flip = q.vx < 0 || (q.still && q.face < 0);
    switch (q.kind) {
      case "av": drawSprite(g, `shot_av_${"sml"[q.size || 0]}`, "play", q.t, q.x, q.y, { flip }); break;
      case "fire": drawSprite(g, "shot_fire", "play", q.t, q.x, q.y, { flip }); break;
      case "charge": drawSprite(g, `shot_charge_${"sml"[q.lvl]}`, "play", q.t, q.x, q.y, { flip }); break;
      case "bit": drawSprite(g, `shot_bit_${q.bit}`, "play", q.t, q.x, q.y); break;
      case "beam": { const s = sprites.shot_beam, f = s.frames[frameAt("shot_beam", "play", q.t * 2)], a = 1 - q.t / 11; g.globalAlpha = a; for (let k = 0; k < q.len; k += 16) { const w = Math.min(f[2], q.len - k); g.drawImage(s.img, f[0], f[1], w, f[3], Math.round(flip ? q.x - k - w : q.x + k), Math.round(q.y - s.pivot[1] + f[5]), w, f[3]); } g.globalAlpha = 1; drawSprite(g, "effect_hit", "play", q.t, q.x + (flip ? -q.len : q.len), q.y); break; }
    }
  }
  bolt(g, b, t) {
    if (b.wait > 0) return;
    if (b.line) { g.fillStyle = "rgba(220,230,255,0.7)"; g.fillRect(Math.round(b.x), 0, 1, Math.round(b.y - 8)); }
    if (b.kind === "shockwave") { drawSprite(g, "shot_shockwave", "play", b.t, b.x, b.y + 2, { flip: b.vx < 0, alpha: b.life < 12 ? b.life / 12 : 1 }); return; }
    if (b.bit !== undefined) { drawSprite(g, `shot_bit_${b.bit}`, "play", b.t, b.x, b.y, { color: b.t % 12 < 2 ? "#ffffff" : undefined, sx: 0.8, sy: 0.8 }); return; }
    if (b.kind === "spark" && b.ground) return drawSprite(g, "shot_enemy_spark", "idle", b.t, b.x, b.y - 5);
    const s = sprites[`shot_enemy_${b.kind}`];
    // Pointed ones turn the way they fly, in steps of 45 degrees. The pictures aim right and down
    if (s?.anims.diag) { const a = Math.abs(b.vy) / (Math.abs(b.vx) + 0.01); drawSprite(g, `shot_enemy_${b.kind}`, a > 2.4 ? "down" : a > 0.42 ? "diag" : "play", b.t, b.x, b.y, { flip: b.vx < 0, sy: b.vy < 0 ? -1 : 1 }); return; }
    // About to go: mines, spores and bombs blink
    if (b.soft && b.life < 36 && b.t % 6 < 3) { drawSprite(g, `shot_enemy_${b.kind}`, "idle", b.t, b.x, b.y, { color: "#ffffff" }); return; }
    if (OWN_SIZE.has(b.kind)) { drawSprite(g, `shot_enemy_${b.kind}`, "idle", b.t, b.x, b.y, { flip: b.vx < 0 }); return; }
    drawSprite(g, `shot_enemy_${b.kind}`, "play", b.t, b.x, b.y, { flip: b.vx < 0, sx: b.r > 6 && b.kind !== "hook" ? 1.2 : 1, sy: b.r > 6 && b.kind !== "hook" ? 1.2 : 1 });
  }
  temps(g, t) { for (const b of this.s.temps) { if (b.warn > 0 && t % 6 < 3) continue; if (b.life < 40 && t % 6 < 3) continue; for (let x = 0; x < b.w; x += T) this.tile(g, b.bit ? 13 : 11, 3, Math.round(b.x + x), Math.round(b.y)); } }

  // Danger areas. The first half is the warning, the second half hurts
  zones(g, t, under) {
    for (const z of this.s.zones) {
      const warn = z.t <= z.warn, x = Math.round(z.x), y = Math.round(z.y), w = Math.round(z.w), h = Math.round(z.h), k = z.t / z.warn, blink = t % (k > 0.6 ? 6 : 12) < (k > 0.6 ? 3 : 6);
      if (under !== warn) continue;
      if (warn) {
        const c = z.kind === "fake" || z.kind === "safe" ? "110,255,140" : z.kind === "drop" ? "255,220,120" : "255,70,90";
        g.fillStyle = `rgba(${c},${blink ? 0.3 : 0.14})`; g.fillRect(x, y, w, h);
        g.fillStyle = `rgba(${c},0.85)`;
        for (let q = -((t >> 1) % 8); q < h; q += 8) { const a = Math.max(0, q), b = Math.min(h, q + 4); if (b > a) { g.fillRect(x, y + a, 1, b - a); g.fillRect(x + w - 1, y + a, 1, b - a); } }
        const label = { notice: "!!", fake: "WIN!", safe: "SAFE", wipe: "DEL", stream: "<<<", corrupt: "404", bits: z.bit ? "1" : "0", mail: "RE:" }[z.kind];
        if (label && w > 12 && h > 9) { const ly = z.kind === "corrupt" ? y - 10 : y + Math.min(h - 10, h * 0.45); drawText(g, label, x + w / 2, ly, { align: 0.5, color: `rgb(${c})`, outline: "#0b0b1a" }); }
      } else if (!z.soft) {
        if (z.kind === "bits") { g.fillStyle = z.bit ? "rgba(255,80,150,0.5)" : "rgba(80,170,255,0.5)"; g.fillRect(x, y, w, h); for (let q = 0; q < h; q += 10) for (let r = 4; r < w; r += 9) drawText(g, hash(r, q + Math.floor(t / 4)) > 0.5 ? "1" : "0", x + r - 2, y + ((q + t * 3) % h), { color: "#ffffff", shadow: false }); }
        else if (z.kind === "corrupt") { for (let r = 0; r < w; r += 4) { const q = 5 + hash(r, Math.floor(t / 4)) * (h + 3); g.fillStyle = ["#ff3ad0", "#2affea", "#ffffff", "#ff4a5e"][Math.floor(hash(r, Math.floor(t / 3)) * 4)]; g.fillRect(x + r, y + h - Math.round(q), 3, Math.round(q)); } }
        else if (z.kind === "mail") { for (let q = 0; q < h; q += 11) for (let r = 0; r < w; r += 15) drawSprite(g, "shot_enemy_mail", "play", t + r * 3, x + r + 8, y + q + 6); }
        else { const c = z.kind === "wipe" ? ["#ffffff", "#ff4a5e"] : z.kind === "notice" ? ["#ffd0d6", "#ff4a5e"] : ["#eafff0", "#3affa0"]; g.globalAlpha = 0.55; g.fillStyle = c[1]; g.fillRect(x, y, w, h); g.globalAlpha = 0.9; g.fillStyle = c[0]; for (let q = 0; q < (w * h) / 160; q++) { const r = hash(q, Math.floor(t / 2)); g.fillRect(x + Math.floor(r * w), y + Math.floor(hash(q, 5 + Math.floor(t / 3)) * h), w > h ? 14 : 2, w > h ? 1 : 10); } g.globalAlpha = 1; }
      }
    }
  }
  fakesDraw(g, view) {
    const { map, px, py } = this.s, here = this.fakeAt.get(Math.floor(py / T) * map.w + Math.floor(px / T));
    for (const f of this.fakes) {
      f.a += ((f === here || (this.s.p.y > 0 && f === this.fakeAt.get(Math.floor((this.s.p.y + 2) / T) * map.w + Math.floor(px / T))) ? 0.12 : 1) - f.a) * 0.14;
      g.globalAlpha = f.a;
      for (const [x, y] of f.cells) if (x * T > view.l - 16 && x * T < view.r && y * T > view.t - 16 && y * T < view.b) this.material(g, x, y, f.row, x * T, y * T);
      g.globalAlpha = 1;
    }
  }
  chase(g, view, t) {
    const { purge: u, flood: f } = this.s;
    if (u?.on && !u.done) {
      const x = Math.round(u.wall);
      if (x > view.l) { g.fillStyle = "#0b0b1a"; g.fillRect(view.l, view.t, x - view.l - 30, view.b - view.t); for (let y = Math.floor(view.t / 64) * 64; y < view.b; y += 64) drawSprite(g, "object_purge_wall", "idle", t + y, x - 48, y); }
    }
    if (f && f.y < view.b) {
      const y = Math.round(f.y + Math.sin(t * 0.05) * 1.5);
      for (let x = Math.floor(view.l / T) * T; x < view.r; x += T) { g.globalAlpha = 0.9; this.tile(g, 4 + ((Math.floor(t / 9) + x / T + 400) % 4), 4, x, y); for (let q = y + T; q < view.b; q += T) this.tile(g, 10, 3, x, q); }
      g.globalAlpha = 1;
    }
  }
}

// Enemy shots whose picture never needs stretching
const OWN_SIZE = new Set(["shield", "bomb", "spore", "mine", "lag", "scan", "close", "bone", "clip", "key"]);

// Follows the player: looks ahead, moves up and down only when needed
export class Camera {
  constructor() { this.x = this.y = 0; this.look = 0; this.ready = false; }
  follow(s, W, H, snap) {
    const p = s.p;
    this.look += ((p.stun > 0 ? 0 : p.face * W * 0.09 + p.vx * 9) - this.look) * 0.045;
    let tx = s.px + this.look - W / 2, ty = s.py - H * 0.56;
    if (p.climbing || Math.abs(p.vy) > 4.2) ty = s.py - H / 2 + Math.sign(p.vy) * 10;
    if (s.level.boss && s.w - 32 <= W * 1.3) { tx = (s.w - W) / 2 + Math.max(-1, Math.min(1, (s.px - s.w / 2) / (s.w / 2))) * Math.max(0, (s.w - W) / 2); }
    const maxX = s.w - W, maxY = s.h - H;
    tx = maxX < 0 ? maxX / 2 : Math.max(0, Math.min(maxX, tx));
    ty = maxY < 0 ? maxY * 0.5 : Math.max(0, Math.min(maxY, ty));
    if (snap || !this.ready) { this.x = tx; this.y = ty; this.ready = true; return; }
    this.x += (tx - this.x) * 0.13;
    const dy = ty - this.y, slack = p.ground || p.climbing ? 3 : H * 0.12;
    if (Math.abs(dy) > slack) this.y += (dy - Math.sign(dy) * slack) * (Math.abs(p.vy) > 3 ? 0.16 : 0.09);
  }
}

// A speech or sign box on the canvas
export function textBox(g, text, x, y, max, o = {}) {
  const lines = wrap(text, max - 16), w = Math.min(max, Math.max(...lines.map(textWidth)) + 16), h = lines.length * 11 + 11 + (o.title ? 11 : 0);
  const l = Math.round(x - w / 2), t = Math.round(y - h);
  g.fillStyle = "#0b0b1a"; g.fillRect(l - 2, t, w + 4, h); g.fillRect(l, t - 2, w, h + 4);
  g.fillStyle = o.edge || "#37b6ff"; g.fillRect(l, t, w, h);
  g.fillStyle = "#10142e"; g.fillRect(l + 1, t + 1, w - 2, h - 2);
  let q = t + 6;
  if (o.title) { drawText(g, o.title, l + 8, q, { color: o.edge || "#6cf0ff" }); q += 11; }
  for (const line of lines) { drawText(g, line, l + 8, q, { color: "#eaf6ff" }); q += 11; }
}
