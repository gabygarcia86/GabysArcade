/* The status display during a level. Drawn on the game canvas in the pixel font. */
import { drawSprite } from "./assets.js";
import { drawText, textWidth, wrap } from "./font.js";
import { textBox } from "./render.js";
import { FORMS, WORLDS } from "../config.js";
import { WEAPONS } from "./data.js";

export class Hud {
  constructor() { this.reset(); }
  reset() { this.toast = null; this.say = null; this.title = 150; this.bump = {}; this.shown = 0; this.bossBar = 0; this.lastPoints = 0; }
  note(text, color = "#ffe052", time = 150) { this.toast = { text, color, t: 0, time }; }
  hit(what) { this.bump[what] = 12; }

  // safeR: canvas pixels the corner buttons take on the right. base: points from other levels
  draw(g, s, W, H, { safeR = 0, safeT = 0, safeL = 0, corner = 30, base = 0, t = 0, label = "", hints = true }) {
    const p = s.p, b = this.bump, jig = (k) => (b[k] > 0 ? (b[k] % 4 < 2 ? -1 : 1) : 0);
    for (const k in b) if (b[k] > 0) b[k]--;
    const L = 6 + safeL, T0 = 5 + safeT;
    // Hearts, firewall, energy
    for (let k = 0; k < p.maxHearts; k++) { const low = p.hearts === 1 && k === 0 && t % 40 < 20; drawSprite(g, k < p.hearts ? "ui_heart_full" : "ui_heart_empty", "idle", t, L + 5 + k * 12, T0 + 6 + jig("heart") - (low ? 1 : 0)); }
    for (let k = 0; k < p.armorMax; k++) drawSprite(g, k < p.armor ? "ui_shield_full" : "ui_shield_empty", "idle", t, L + 5 + k * 11, T0 + 18 + jig("armor"));
    const w = WEAPONS[p.weapon], ey = T0 + 28;
    g.fillStyle = "#0b0b1a"; g.fillRect(L - 1, ey, 21, 18); g.fillStyle = "#1d2450"; g.fillRect(L, ey + 1, 19, 16);
    drawSprite(g, `ui_weapon_${p.weapon}`, "idle", t, L + 9, ey + 9 + jig("weapon"));
    drawText(g, `${w.short} LV${s.load.weaponLevel}`, L + 23, ey, { color: "#c9d6e8" });
    const bw = 34 + Math.round((s.stats.energyMax - 100) * 0.2), fill = Math.round((bw * p.energy) / s.stats.energyMax);
    g.fillStyle = "#0b0b1a"; g.fillRect(L + 22, ey + 10, bw + 2, 6); g.fillStyle = "#26305e"; g.fillRect(L + 23, ey + 11, bw, 4);
    g.fillStyle = b.empty > 0 ? "#ff4a5e" : "#3affa0"; g.fillRect(L + 23, ey + 11, fill, 4); g.fillStyle = "#d5ffe9"; g.fillRect(L + 23, ey + 11, fill, 1);
    if (p.admin > 0) drawText(g, `ADMIN MODE ${Math.ceil(p.admin / 60)}`, L, ey + 22, { color: ["#ffe052", "#ff86cc", "#6cf0ff"][Math.floor(t / 5) % 3], outline: "#0b0b1a" });

    // Score, bytes, disks: under the corner buttons, or beside them when there's room
    const roomy = W > 400, R = roomy ? W - safeR - 8 : W - 6, y = roomy ? T0 + 1 : Math.round(corner);
    this.shown += Math.ceil((s.points - this.shown) / 8);
    drawText(g, String(base + this.shown).padStart(7, "0"), R, y, { align: 1, color: b.score > 0 ? "#ffe052" : "#ffffff", outline: "#0b0b1a" });
    const disks = s.disksHeld;
    drawText(g, `x${s.bytes}`, R, y + 13, { align: 1, color: "#8ff3ff", outline: "#0b0b1a" });
    drawSprite(g, "ui_byte", "idle", t, R - textWidth(`x${s.bytes}`) - 9, y + 17 + jig("byte"));
    if (s.objects.some((o) => o.t === "disk")) for (let k = 0; k < 3; k++) drawSprite(g, disks[k] ? "ui_disk_full" : "ui_disk_empty", "idle", t, R - 7 - (2 - k) * 14, y + 32 + (b[`disk${k}`] > 0 ? jig(`disk${k}`) : 0));
    // Form and level in the middle when it fits
    if (roomy && !s.boss) { drawText(g, FORMS[s.load.form].name, W / 2 - 20, T0 + 1, { align: 0.5, color: WORLDS[s.level.world - 1]?.glow || "#c0a0ff", outline: "#0b0b1a" }); drawText(g, label, W / 2 - 20, T0 + 12, { align: 0.5, color: "#c9d6e8", outline: "#0b0b1a" }); }
    else if (!s.boss) drawText(g, `${FORMS[s.load.form].name}  ${label}`, L, ey + 21 + (p.admin > 0 ? 11 : 0), { color: "#c9d6e8", outline: "#0b0b1a" });

    if (s.timeLeft !== null) { const sec = Math.ceil(s.timeLeft / 60); drawText(g, sec, W / 2, T0 + (roomy ? 26 : 22), { align: 0.5, scale: 2, color: sec < 10 && t % 30 < 15 ? "#ff4a5e" : "#ffe052", outline: "#0b0b1a" }); }
    if (s.boss && !s.boss.gone) this.boss(g, s.boss, W, H, t);

    // Level title at the start
    if (this.title > 0 && !s.boss) {
      this.title--;
      const k = this.title > 130 ? (150 - this.title) / 20 : this.title < 20 ? this.title / 20 : 1, yy = H * 0.34;
      const name = s.level.name, wide = Math.max(textWidth(name) * 2 + 40, 160), one = wide > W - 10 ? 1 : 2;
      g.globalAlpha = k * 0.82; g.fillStyle = "#0b0b1a"; g.fillRect(0, yy - 20, W, 48); g.globalAlpha = k;
      g.fillStyle = WORLDS[s.level.world - 1]?.glow || "#c0a0ff"; g.fillRect(0, yy - 20, Math.round(W * k), 1); g.fillRect(Math.round(W * (1 - k)), yy + 27, W, 1);
      drawText(g, label, W / 2, yy - 13, { align: 0.5, color: "#8ff3ff" }); drawText(g, name, W / 2, yy + (one === 2 ? 0 : 4), { align: 0.5, scale: one });
      g.globalAlpha = 1;
    }
    if (this.toast) {
      const q = this.toast; q.t++;
      const k = Math.min(1, q.t / 8, (q.time - q.t) / 12), lines = wrap(q.text, Math.min(W - 40, 260));
      if (q.t >= q.time) this.toast = null;
      else { g.globalAlpha = Math.max(0, k); const yy = this.title > 0 && !s.boss ? H * 0.5 : H * 0.24, ww = Math.max(...lines.map(textWidth)) + 20; g.fillStyle = "#0b0b1a"; g.fillRect(W / 2 - ww / 2, yy - 6, ww, lines.length * 11 + 10); g.fillStyle = q.color; g.fillRect(W / 2 - ww / 2, yy - 6, ww, 1); g.fillRect(W / 2 - ww / 2, yy + lines.length * 11 + 3, ww, 1); lines.forEach((l, n) => drawText(g, l, W / 2, yy + n * 11, { align: 0.5, color: q.color })); g.globalAlpha = 1; }
    }
    if (hints && s.near && !s.over && !s.trans) this.near(g, s, W, H);
  }
  near(g, s, W, H) {
    const o = s.near;
    if (o.t === "sign") textBox(g, o.text, W / 2, H * 0.42, Math.min(W - 16, 250), { edge: "#ffcf8a" });
    else textBox(g, { door: "Press UP to open", bonus_door: "A SECRET EXIT! Press UP", warp_door: "A BACKDOOR! Press UP", warp_to: "Press UP to travel" }[o.t], W / 2, H * 0.34, 200, { edge: o.t === "door" ? "#37b6ff" : "#ffe052" });
  }
  boss(g, b, W, H, t) {
    if (b.intro > 0) {
      // Name card
      const k = Math.min(1, (150 - b.intro) / 14, b.intro / 14), y = Math.round(H * 0.3), d = b.d;
      g.globalAlpha = 0.85 * k; g.fillStyle = "#0b0b1a"; g.fillRect(0, y - 16, W, 50); g.globalAlpha = k; g.fillStyle = "#ff4a5e"; g.fillRect(0, y - 16, W, 2); g.fillRect(0, y + 32, W, 2);
      const big = textWidth(d.name) * 2 < W - 10 ? 2 : 1;
      drawText(g, "WARNING! MALWARE DETECTED", W / 2, y - 9, { align: 0.5, color: t % 20 < 10 ? "#ff4a5e" : "#ffe052" }); drawText(g, d.name, W / 2, y + 5, { align: 0.5, scale: big });
      g.globalAlpha = 1;
      this.bossBar = 0;
      return;
    }
    this.bossBar = Math.min(1, this.bossBar + 0.02);
    const w = Math.min(230, W - 90), x = Math.round(W / 2 - w / 2), y = H - 18, hp = Math.max(0, b.hp / b.max) * this.bossBar;
    drawText(g, b.d.name, W / 2, y - 11, { align: 0.5, color: b.weak > 0 && t % 10 < 5 ? "#ffe052" : "#ffffff", outline: "#0b0b1a" });
    g.fillStyle = "#0b0b1a"; g.fillRect(x - 2, y - 2, w + 4, 10); g.fillStyle = "#c9d6e8"; g.fillRect(x - 1, y - 1, w + 2, 8); g.fillStyle = "#26102a"; g.fillRect(x, y, w, 6);
    this.ghost = b.dead ? hp : Math.max(hp, (this.ghost ?? 1) - 0.004);
    g.fillStyle = "#ffe052"; g.fillRect(x, y, Math.round(w * this.ghost), 6);
    g.fillStyle = b.weak > 0 ? "#ff86cc" : "#ff4a5e"; g.fillRect(x, y, Math.round(w * hp), 6); g.fillStyle = "#ffb0ba"; g.fillRect(x, y, Math.round(w * hp), 1);
    g.fillStyle = "#c9d6e8"; const n = b.d.phases.length; for (const q of { 3: [0.68, 0.34], 4: [0.76, 0.5, 0.22] }[n]) g.fillRect(x + Math.round(w * q), y, 1, 6);
    if (this.say) { this.say.t++; if (this.say.t > 170) this.say = null; else textBox(g, this.say.text, W / 2, y - 18, Math.min(W - 20, 240), { edge: "#ff4a5e" }); }
  }
}
