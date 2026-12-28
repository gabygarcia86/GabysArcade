/* Particles, explosions, rings and floating numbers. Only for show: nothing here changes the game. */
import { drawSprite, animLength } from "./assets.js";
import { drawText } from "./font.js";

const R = Math.random, MAX = 420;
// Colours of the splash an enemy shot leaves
const TINT = {
  spit: ["#d0f24c", "#96cc1c", "#f8ffb0"], stinger: ["#ffe052", "#b7c1d6"], rivet: ["#eef3fb", "#6cf0ff"], bomb: ["#5c5c88", "#ffa84a", "#ffffff"], glitch: ["#ff3fa8", "#6cf0ff", "#ffffff"], spark: ["#fffbc0", "#ffe052", "#6cf0ff"],
  mine: ["#6cf0ff", "#3450b0"], key: ["#ffd868", "#dca035"], feather: ["#ff6a5e", "#961028"], shield: ["#3fc3ff", "#ffffff"], clip: ["#b7c1d6", "#eef3fb"], pixel: ["#ec3fa8", "#14c4e0", "#f2b61e", "#35b83a"], lag: ["#b3b8f0", "#4c4f96"], cursor: ["#ffffff", "#b478f4"],
  scan: ["#ff3fa8", "#ffe052", "#6cf0ff"], close: ["#ff6a5e", "#ffffff"], bone: ["#f0f4ff", "#a4aed0"], fire: ["#ffe052", "#f0701a", "#e02a38"], mail: ["#f0f4ff", "#e02a38"], gear: ["#b7c1d6", "#7f8aa8"],
};
export class Fx {
  constructor() { this.clear(); }
  clear() { this.bits = []; this.anims = []; this.rings = []; this.texts = []; }
  // Square pixels thrown from a point
  burst(x, y, n, colors, { speed = 2, up = 0.6, g = 0.1, life = 34, size = 2, spread = Math.PI * 2, angle = 0 } = {}) {
    for (let k = 0; k < n && this.bits.length < MAX; k++) { const a = angle + (R() - 0.5) * spread, v = speed * (0.35 + R() * 0.75); this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, g, life: life * (0.6 + R() * 0.7), t: 0, c: colors[Math.floor(R() * colors.length)], s: R() < 0.4 ? 1 : size }); }
  }
  bit(x, y, vx, vy, c, life, g = 0, s = 1) { if (this.bits.length < MAX) this.bits.push({ x, y, vx, vy, g, life, t: 0, c, s }); }
  play(name, x, y, o = {}) { this.anims.push({ name, x, y, t: 0, len: animLength(name, "play"), ...o }); }
  ring(x, y, r, c, life = 18) { this.rings.push({ x, y, r, c, life, t: 0 }); }
  text(x, y, t, color = "#ffffff") { if (this.texts.length < 14) this.texts.push({ x, y, t, color, k: 0 }); }

  // Turns what happened in the level into pictures
  on(e, s) {
    const glow = ["#ffffff", "#8ff3ff", "#37b6ff"], fire = ["#fff3b0", "#ffb13b", "#ff5a36"], bad = ["#ff86cc", "#d43a9a", "#7a2bd0"];
    switch (e.type) {
      case "jump": this.play("effect_puff", e.x, e.y - 3); break;
      case "double": this.ring(e.x, e.y, 14, "#8ff3ff"); this.burst(e.x, e.y, 7, glow, { up: -1 }); break;
      case "land": this.burst(e.x, e.y, 5, ["#c9d6e8", "#8b9ab4"], { speed: 1.2, up: 0.4, life: 16, size: 1 }); break;
      case "spring": this.burst(e.x, e.y, 8, ["#ffe052", "#ffffff"], { up: 2 }); break;
      case "slamLand": this.burst(e.x, e.y, 18, ["#ffffff", "#8ff3ff", "#c9d6e8"], { speed: 3, up: 1.4 }); break;
      case "dust": this.burst(e.x, e.y, 3, ["#c9d6e8", "#8b9ab4"], { speed: 1.4, up: 0.8, life: 22 }); break;
      case "shoot": this.play("effect_muzzle", e.x - e.face * 4, e.y, { flip: e.face < 0 }); break;
      case "spark": e.kind === "bolt" ? (e.pop ? (this.play("effect_puff", e.x, e.y), this.burst(e.x, e.y, 9, TINT[e.bolt] || bad, { speed: 2.2, life: 20 })) : this.burst(e.x, e.y, 5, TINT[e.bolt] || bad, { speed: 1.3, life: 15, size: 1 })) : this.play("effect_hit", e.x, e.y); break;
      case "clink": this.burst(e.x, e.y, 5, ["#ffffff", "#ffe052"], { speed: 2, life: 14, size: 1 }); break;
      case "hit": case "bossHit": this.play("effect_hit", e.x, e.y); if (e.weak) this.burst(e.x, e.y, 5, ["#ffe052", "#ffffff"], { life: 18 }); break;
      case "kill": this.play(e.tier === "large" ? "effect_big_boom" : "effect_explosion", e.x, e.y); this.burst(e.x, e.y, e.tier === "small" ? 9 : 18, [...bad, "#ffffff"], { speed: 2.6 }); break;
      case "boom": this.play(e.r > 32 ? "effect_big_boom" : "effect_explosion", e.x, e.y); this.burst(e.x, e.y, 12, fire, { speed: 3 }); break;
      case "bigBlast": for (let k = 0; k < 8; k++) this.play("effect_big_boom", (e.x ?? s.px) + (R() - 0.5) * 150, (e.y ?? s.py) + (R() - 0.5) * 90, { t: -k * 4 }); break;
      case "ring": this.ring(e.x, e.y, e.r, "#8ff3ff"); break;
      case "stomp": this.burst(e.x, e.y, e.big ? 26 : 8, ["#c9d6e8", "#ffffff", "#8b9ab4"], { speed: e.big ? 4 : 2, up: 1.2 }); break;
      case "crash": this.burst(e.x, e.y, 26, ["#c9d6e8", "#ffe052", "#8b9ab4"], { speed: 4, up: 1 }); break;
      case "break": this.burst(e.x, e.y, 9, e.ch === "C" ? ["#5a6a86", "#2b3550", "#8b9ab4"] : ["#e08a4a", "#8a4326", "#ffcf8a"], { speed: 2.2, up: 1.6, g: 0.18, life: 40, size: 3 }); break;
      case "take": if (e.kind === "armor") { this.play("effect_armor_up", s.px, s.py, { follow: s }); this.burst(e.x, e.y, 22, ["#ffa84a", "#ffe052", "#ffffff", "#f0701a"], { speed: 2.8, life: 34 }); } else if (e.kind === "byte") this.burst(e.x, e.y, 3, glow, { speed: 1, life: 14, size: 1 }); else { this.play("effect_sparkle", e.x, e.y); this.burst(e.x, e.y, 10, ["#ffe052", "#ffffff", "#8ff3ff"], { speed: 1.8, life: 28 }); if (e.kind === "floppy" || e.kind.startsWith("weapon") || e.kind === "heart_container" || e.kind === "armor_piece") this.ring(e.x, e.y, 46, "#ffe052", 26); } break;
      case "points": if (e.n >= 100) this.text(e.x, e.y, e.n.toLocaleString("en-US"), e.n >= 1000 ? "#ffe052" : "#ffffff"); break;
      case "hurt": this.burst(e.x, e.y, 14, ["#ff4a5e", "#ffffff", "#ff9aa6"], { speed: 2.6 }); break;
      case "armorHit": this.ring(e.x, e.y, 26, e.broke ? "#ff5a36" : "#ffb13b", 16); this.burst(e.x, e.y, e.broke ? 22 : 9, fire, { speed: 3 }); break;
      case "patch": this.ring(s.px, s.py, 24, "#7dff8a", 20); break;
      case "death": this.play("effect_explosion_blue", e.x, e.y); this.burst(e.x, e.y, 30, glow, { speed: 3.4, life: 60 }); break;
      case "splash": this.burst(e.x, e.y, 18, ["#ffffff", "#8ff3ff", "#ffe052"], { speed: 2.6, up: 2.4, g: 0.16, life: 40 }); break;
      case "checkpoint": this.burst(e.x, e.y, 18, ["#7dff8a", "#ffffff"], { up: 1.6, life: 46 }); this.text(e.x, e.y - 18, "SAVED!", "#7dff8a"); break;
      case "switch": if (!e.quiet) { this.ring(e.x, e.y - 6, 20, "#ffe052"); if (e.need > 1) this.text(e.x, e.y - 22, `${e.n}/${e.need}`, "#ffe052"); } break;
      case "secret": this.ring(e.x, e.y, 60, "#ffe052", 34); this.text(e.x, e.y - 22, "SECRET!", "#ffe052"); break;
      case "glitch": case "lag": this.burst(e.x, e.y, 16, ["#ff3ad0", "#2affea", "#ffffff"], { speed: 2.4, g: 0, up: 0, life: 20, size: 3 }); break;
      case "split": this.burst(e.x, e.y, 34, ["#7dff8a", "#ff86cc", "#ffffff"], { speed: 4, g: 0 }); break;
      case "puff": case "summon": this.play("effect_puff", e.x, e.y); this.burst(e.x, e.y, 10, bad, { speed: 1.8, g: 0, up: 0 }); break;
      case "reform": this.ring(e.x, e.y, 24, "#ffa84a", 22); this.burst(e.x, e.y, 10, ["#5c5c88", "#ffa84a", "#ffffff"], { speed: 1.6, g: 0, up: 0, life: 24 }); break;
      case "revived": this.text(e.x, e.y - 24, "NOT DONE", "#9affb0"); break;
      case "alert": this.text(e.x, e.y - 4, "!", "#ff5a5e"); break;
      case "ambushWon": this.text(s.px, s.p.y - 26, "ALL CLEAR", "#7dff8a"); break;
      case "bossDead": this.ring(e.x, e.y, 150, "#ffffff", 50); break;
      case "crusher": this.burst(e.x, e.y, 7, ["#c9d6e8", "#8b9ab4"], { speed: 2, up: 0.4, life: 18 }); break;
    }
  }
  step() {
    for (const b of this.bits) { b.t++; b.vy += b.g; b.x += b.vx; b.y += b.vy; b.vx *= 0.985; }
    this.bits = this.bits.filter((b) => b.t < b.life);
    for (const a of this.anims) { a.t++; if (a.follow) { a.x = a.follow.px; a.y = a.follow.py; } }
    this.anims = this.anims.filter((a) => a.t < a.len);
    for (const r of this.rings) r.t++;
    this.rings = this.rings.filter((r) => r.t < r.life);
    for (const t of this.texts) t.k++;
    this.texts = this.texts.filter((t) => t.k < 48);
  }
  draw(g) {
    for (const a of this.anims) if (a.t >= 0) drawSprite(g, a.name, "play", a.t, a.x, a.y, { flip: a.flip, sx: a.s, sy: a.s });
    for (const b of this.bits) { g.fillStyle = b.c; const s = b.t > b.life * 0.7 ? 1 : b.s; g.fillRect(Math.round(b.x - s / 2), Math.round(b.y - s / 2), s, s); }
    for (const r of this.rings) pixelRing(g, r.x, r.y, r.r * Math.sqrt(r.t / r.life), r.c, r.t < r.life / 2 ? 2 : 1);
    for (const t of this.texts) drawText(g, t.t, t.x, t.y - Math.min(16, t.k * 0.7) - 6, { color: t.k > 38 && t.k % 4 < 2 ? "#ffffff" : t.color, align: 0.5, outline: "#0b0b1a" });
  }
}
// A circle made of squares, so it fits the pixel art
export function pixelRing(g, x, y, r, color, size = 1) {
  g.fillStyle = color;
  const n = Math.max(8, Math.floor(r * 1.7));
  for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; g.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), size, size); }
}
