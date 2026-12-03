/*
 * HUD: Spidey's portrait and level, health, web energy and Spider Power, lives, score,
 * web tokens, Spider symbols, the buddy portrait with Team Energy, the mission objective,
 * hints, combo counter, boss name card and health bar. Drawn on the canvas, so it scales
 * with the screen. Also the pop-up toast messages.
 */
(function (SW) {
  "use strict";
  const U = SW.U;
  const D = () => SW.Draw;
  const INK = "#120d1c";

  const TOUCH_NAMES = { left: "◀", right: "▶", up: "▲", down: "▼", jump: "JUMP", attack: "ATK", web: "WEB", swing: "SWING", dodge: "DODGE", interact: "USE", special: "SPC", teamup: "TEAM", pause: "❚❚", info: "PAUSE ▸ INFO" };

  // Replaces [action] in hint text with the current key (or touch button) name.
  function formatHint(text) {
    return text.replace(/\[(\w+)\]/g, (m, a) => {
      if (SW.Input.usingTouch) return TOUCH_NAMES[a] || a;
      const k = SW.Save.data.settings.keys[a];
      if (!k) return a;
      return [k[0], k[1]].filter(Boolean).map((c) => SW.Input.keyName(c)).join(" / ");
    });
  }

  function circlePortrait(ctx, x, y, r, drawFn, ring = "#ffd23f") {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = "#1e1530";
    ctx.fill();
    ctx.clip();
    const g = ctx.createRadialGradient(x, y - r * 0.3, 2, x, y, r);
    g.addColorStop(0, "rgba(255,210,63,0.45)");
    g.addColorStop(1, "rgba(255,210,63,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    drawFn();
    ctx.restore();
    ctx.lineWidth = 4;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = ring;
    ctx.beginPath();
    ctx.arc(x, y, r - 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  class HUD {
    draw(ctx, world) {
      const W = SW.VIEW.w;
      const p = world.player;
      const t = world.t;
      const s = SW.Save.data.spidey;
      // ---- Spidey panel ----
      const px = 48;
      const py = 46;
      circlePortrait(ctx, px, py, 34, () => {
        const pose = SW.Poses.get("idle", t);
        // head-and-shoulders framing: scale the rig up and push the feet below the circle
        SW.Rig.draw(ctx, px + 2, py + 104, 1, pose, p.look, t, { scale: 1.75 / p.look.scale });
      });
      D().burst(ctx, px + 28, py + 28, 15, 8, "#c8202a", INK, 0.75);
      D().text(ctx, String(s.level), px + 28, py + 33, { size: 14, align: "center", color: "#ffffff", strokeW: 3 });
      const bx = 88;
      D().bar(ctx, bx, 16, 230, 17, p.hp / p.maxHp, p.hp / p.maxHp < 0.3 ? (Math.floor(t * 6) % 2 ? "#ff3a3a" : "#ff8a6a") : "#3ad85a");
      D().text(ctx, `${Math.ceil(p.hp)}/${p.maxHp}`, bx + 120, 29, { size: 11, align: "center", color: "#fff", strokeW: 2.5, font: "Oxanium, sans-serif" });
      D().bar(ctx, bx + 2, 37, 190, 10, p.web / p.maxWeb, p.webEmpty > 0 ? "#ff6a6a" : "#7fd9ff");
      const pw = p.power >= 100;
      D().bar(ctx, bx + 4, 51, 160, 10, p.power / 100, pw ? (Math.floor(t * 8) % 2 ? "#ff7ad9" : "#ffd23f") : "#ff7ad9");
      ctx.font = "700 9px Oxanium, sans-serif";
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText("WEB", bx + 198, 42);
      ctx.fillText(pw ? "SPECIAL READY!" : "SPIDER POWER", bx + 170, 56);
      // lives
      for (let i = 0; i < 3; i++) {
        ctx.globalAlpha = i < world.lives ? 1 : 0.25;
        D().spider(ctx, bx + 10 + i * 18, 74, 0.9, i < world.lives ? "#ff4a5e" : "#888");
      }
      ctx.globalAlpha = 1;
      D().text(ctx, SW.Outfits.OUTFITS[s.outfit].name.toUpperCase(), bx + 64, 78, { size: 10, color: "#d8d0ec", strokeW: 2.5, font: "Oxanium, sans-serif" });

      // ---- buddy ----
      if (world.buddy) {
        const b = world.buddy;
        const by = 122;
        circlePortrait(ctx, 34, by, 22, () => {
          const pose = SW.Poses.get("idle", t);
          SW.Rig.draw(ctx, 35, by + 68, 1, pose, b.def.look, t, { scale: 1.15 / b.def.look.scale });
        }, b.def.color);
        const tf = p.team / 100;
        D().bar(ctx, 62, by - 8, 140, 11, tf, tf >= 1 ? (Math.floor(t * 8) % 2 ? "#ffd23f" : "#ffffff") : "#ffd23f");
        D().text(ctx, tf >= 1 ? `TEAM-UP READY! [${formatHint("[teamup]")}]` : b.name.toUpperCase(), 64, by + 16, { size: 11, color: tf >= 1 ? "#ffd23f" : "#ffffff", strokeW: 2.5, font: "Oxanium, sans-serif" });
      }

      // ---- score, tokens, symbols ----
      const rx = W - 16;
      D().text(ctx, U.fmt(world.score), rx, 34, { size: 26, align: "right", color: "#ffd23f", strokeW: 5 });
      SW.Collectibles.drawToken(ctx, rx - 96, 56, t, 0.8);
      D().text(ctx, `${world.tokens}/${world.tokensTotal}`, rx, 62, { size: 15, align: "right", color: "#e8f6ff", strokeW: 3.5 });
      for (let i = 0; i < 3; i++) {
        const got = world.symbolsFound[i];
        const prev = SW.Save.data.levels[world.levelIndex].symbols[i];
        const sx = rx - 58 + i * 22;
        ctx.save();
        ctx.globalAlpha = got ? 1 : prev ? 0.5 : 0.28;
        ctx.fillStyle = got ? "#c8202a" : "#3a3048";
        ctx.strokeStyle = got ? "#ffd23f" : "#8a80a0";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, 86, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        D().spider(ctx, sx, 85, 0.65, got ? INK : "#8a80a0");
        ctx.restore();
      }
      const found = world.symbolsFound.filter(Boolean).length;
      D().text(ctx, `${found}/3`, rx - 84, 91, { size: 13, align: "right", color: "#ffd23f", strokeW: 3 });

      // ---- objective ----
      if (world.objective) {
        ctx.font = "700 13px Oxanium, sans-serif";
        const text = "▶ " + world.objective;
        const left = 330;
        const right = W - 130;
        const tw = Math.min(right - left, ctx.measureText(text).width + 22);
        const ox = left + (right - left - tw) / 2;
        ctx.fillStyle = "rgba(255,210,63,0.92)";
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(ox + 8, 8);
        ctx.lineTo(ox + tw, 8);
        ctx.lineTo(ox + tw - 8, 32);
        ctx.lineTo(ox, 32);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(text, ox + tw / 2, 21, tw - 16);
      }

      // ---- hint ----
      if (world.hint) {
        const h = world.hint;
        const a = Math.min(1, h.t * 4, (7 - h.t) * 2);
        ctx.save();
        ctx.globalAlpha = Math.max(0, a);
        ctx.font = "700 14px Oxanium, sans-serif";
        const left = 330;
        const right = W - 130;
        const hw = Math.min(640, right - left);
        const lines = U.wrap(ctx, formatHint(h.text), hw - 24);
        const hh = lines.length * 19 + 16;
        const hx = left + (right - left - hw) / 2;
        const hy = world.boss ? 98 : 42;
        ctx.fillStyle = "rgba(247,241,227,0.95)";
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.fillRect(hx, hy, hw, hh);
        ctx.strokeRect(hx, hy, hw, hh);
        ctx.fillStyle = INK;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        lines.forEach((l, i) => ctx.fillText(l, hx + hw / 2, hy + 9 + i * 19));
        ctx.restore();
      }

      // ---- combo ----
      if (world.combo.count >= 3) {
        const c = world.combo.count;
        const k = Math.min(1, world.combo.timer / 2.4);
        ctx.save();
        ctx.translate(W - 90, 150);
        ctx.rotate(-0.12);
        ctx.globalAlpha = 0.4 + k * 0.6;
        D().burst(ctx, 0, 0, 42 + Math.min(20, c), 12, c >= 20 ? "#ff5a4e" : c >= 10 ? "#ffb347" : "#ffd23f", INK, 0.75, t);
        D().text(ctx, String(c), 0, 6, { size: 26, align: "center", color: "#ffffff", strokeW: 5 });
        D().text(ctx, "HIT COMBO!", 0, 30, { size: 13, align: "center", color: "#ffffff", strokeW: 3 });
        ctx.restore();
      }

      // ---- boss ----
      const b = world.boss;
      if (b && b.state !== "intro") {
        const bw = Math.min(460, W - 460);
        const bx2 = 330 + (W - 460 - bw) / 2;
        const by2 = world.objective ? 40 : 14;
        D().text(ctx, b.def.name, bx2, by2 + 12, { size: 18, color: "#ff5a4e", strokeW: 4 });
        if (b.def.title) D().text(ctx, b.def.title, bx2 + bw, by2 + 12, { size: 11, align: "right", color: "#d8d0ec", strokeW: 2.5, font: "Oxanium, sans-serif" });
        D().bar(ctx, bx2, by2 + 18, bw, 14, b.hp / b.maxHp, b.vulnerable > 0 ? "#9dff6a" : "#ff3a3a", "rgba(0,0,0,0.6)", 8);
        if (b.phases.length > 1) {
          for (let i = 0; i < b.phases.length; i++) {
            ctx.fillStyle = i <= b.phase ? "#ffd23f" : "rgba(255,255,255,0.25)";
            ctx.strokeStyle = INK;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(bx2 + bw - 10 - i * 16, by2 + 44, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          D().text(ctx, `PHASE ${b.phase + 1}`, bx2 + bw - 14 - b.phases.length * 16, by2 + 48, { size: 10, align: "right", color: "#ffd23f", strokeW: 2.5, font: "Oxanium, sans-serif" });
        }
        if (b.stun > 0 && !b.def.noStun) {
          ctx.fillStyle = "rgba(232,244,255,0.85)";
          ctx.fillRect(bx2 + 8, by2 + 34, (bw * 0.4 * Math.min(100, b.stun)) / 100, 3);
        }
      }

      // ---- boss card ----
      if (world.card) {
        const c = world.card;
        const k = c.t < 0.4 ? U.easeOut(c.t / 0.4) : c.t > 2.6 ? 1 - (c.t - 2.6) / 0.4 : 1;
        ctx.save();
        ctx.translate(W - 220 * k + 20, SW.VIEW.h * 0.42);
        ctx.rotate(-0.06);
        ctx.fillStyle = "#c8202a";
        ctx.strokeStyle = INK;
        ctx.lineWidth = 5;
        ctx.fillRect(-160, -50, 400, 100);
        ctx.strokeRect(-160, -50, 400, 100);
        D().halftone(ctx, -160, -50, 400, 100, "rgba(0,0,0,0.15)", 8, 1.4);
        D().text(ctx, c.name, -140, 6, { size: 34, color: "#ffd23f", strokeW: 6 });
        D().text(ctx, c.title || "", -140, 34, { size: 15, color: "#ffffff", strokeW: 3 });
        ctx.restore();
      }

      // ---- banner ----
      if (world.banner) {
        const bn = world.banner;
        const k = Math.min(1, bn.t * 5);
        ctx.save();
        ctx.translate(W / 2, SW.VIEW.h * 0.36);
        ctx.scale(0.6 + k * 0.4, 0.6 + k * 0.4);
        ctx.globalAlpha = Math.min(1, (bn.time - bn.t) * 2);
        D().text(ctx, bn.text, 0, 0, { size: 38, align: "center", color: bn.color, strokeW: 8 });
        ctx.restore();
      }

      // interaction prompt
      if (world.nearInteractable() && !SW.Input.usingTouch) {
        D().text(ctx, `Press ${formatHint("[interact]")}`, p.cx - world.cam.x, p.y - world.cam.y - 24, { size: 14, align: "center", color: "#ffd23f", strokeW: 3.5 });
      }

      if (SW.Save.data.settings.showFps && SW.app) D().text(ctx, `${SW.app.engine.fps} FPS`, 10, SW.VIEW.h - 10, { size: 12, color: "#9dff6a", strokeW: 3, font: "Oxanium, sans-serif" });
    }
  }

  // ---------- toasts ----------
  SW.toast = function (text, kind = "info", ms = 3200) {
    const box = document.getElementById("toasts");
    if (!box) return;
    const el = document.createElement("div");
    el.className = "toast " + kind;
    el.textContent = text;
    box.appendChild(el);
    while (box.children.length > 4) box.firstChild.remove();
    setTimeout(() => el.classList.add("out"), ms);
    setTimeout(() => el.remove(), ms + 500);
  };

  SW.HUD = HUD;
  SW.formatHint = formatHint;
})(window.SW);
