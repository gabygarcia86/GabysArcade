/*
 * Visual effects that aren't particles: screen shake, flashes, shockwaves, lightning arcs,
 * beams, ground telegraphs, transient lights, damage numbers and stage weather.
 */
(function (M) {
  "use strict";
  const TAU = M.TAU;
  const iso = (x, y, z) => [x - y, (x + y) * 0.5 - (z || 0)];

  const E = {
    trauma: 0, shakeX: 0, shakeY: 0,
    flashA: 0, flashColor: "#ffffff",
    zoomKick: 0,
    waves: [], arcs: [], beams: [], marks: [], lights: [], numbers: [], weather: [],

    clear() {
      this.trauma = 0;
      this.flashA = 0;
      this.zoomKick = 0;
      this.waves.length = this.arcs.length = this.beams.length = this.marks.length = this.lights.length = this.numbers.length = 0;
    },
    shake(amount) {
      this.trauma = Math.min(1.2, this.trauma + amount * M.Save.settings.shake);
    },
    flash(color, a) {
      this.flashColor = color;
      this.flashA = Math.max(this.flashA, a);
    },
    // Ground ring that expands from r0 to r1.
    wave(x, y, r0, r1, dur, color, width = 6, z = 2) {
      this.waves.push({ x, y, z, r0, r1, dur, t: 0, color, width });
    },
    // Jagged lightning between world points.
    arc(x0, y0, z0, x1, y1, z1, color = "#a6d8ff", dur = 0.16, width = 2) {
      const pts = [];
      const n = Math.max(3, Math.floor(Math.hypot(x1 - x0, y1 - y0) / 18));
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const j = i === 0 || i === n ? 0 : 14;
        pts.push([x0 + (x1 - x0) * t + (Math.random() - 0.5) * j, y0 + (y1 - y0) * t + (Math.random() - 0.5) * j, z0 + (z1 - z0) * t + (Math.random() - 0.5) * j * 0.6]);
      }
      this.arcs.push({ pts, t: 0, dur, color, width });
    },
    beam(x0, y0, x1, y1, z, color, width, dur) {
      this.beams.push({ x0, y0, x1, y1, z, color, width, dur, t: 0 });
    },
    // Telegraph marker. kind: circle | line. Returns the object so callers can track it.
    mark(kind, o) {
      const m = Object.assign({ kind, t: 0, dur: 1, color: "#ff3a2a", r: 50, w: 30 }, o);
      this.marks.push(m);
      return m;
    },
    light(x, y, z, r, color, dur) {
      this.lights.push({ x, y, z, r, color, dur, t: 0 });
    },
    number(x, y, z, value, color, big) {
      if (!M.Save.settings.dmgNumbers) return;
      if (this.numbers.length > 70) this.numbers.shift();
      this.numbers.push({ x: x + (Math.random() - 0.5) * 10, y, z, text: typeof value === "number" ? String(Math.max(1, Math.round(value))) : value, color, big, t: 0, dur: big ? 0.9 : 0.65, vx: (Math.random() - 0.5) * 30 });
    },

    update(dt) {
      this.trauma = Math.max(0, this.trauma - dt * 1.6);
      const s = this.trauma * this.trauma;
      this.shakeX = (Math.random() * 2 - 1) * 16 * s;
      this.shakeY = (Math.random() * 2 - 1) * 12 * s;
      this.flashA = Math.max(0, this.flashA - dt * 2.2);
      this.zoomKick = Math.max(0, this.zoomKick - dt * 0.8);
      const step = (arr) => {
        for (let i = arr.length - 1; i >= 0; i--) {
          arr[i].t += dt;
          if (arr[i].t >= arr[i].dur) arr.splice(i, 1);
        }
      };
      step(this.waves);
      step(this.arcs);
      step(this.beams);
      step(this.marks);
      step(this.lights);
      for (const n of this.numbers) { n.z += dt * 50 * (1 - n.t / n.dur); n.x += n.vx * dt; }
      step(this.numbers);
    },

    /* ---------- ground layer: telegraphs and shockwaves ---------- */
    renderGround(g, t) {
      for (const m of this.marks) {
        const k = m.t / m.dur;
        const pulse = 0.5 + Math.sin(t * 20) * 0.2;
        if (m.kind === "circle") {
          const [sx, sy] = iso(m.x, m.y, 0);
          g.fillStyle = M.rgba(m.color, 0.12 + k * 0.12);
          g.strokeStyle = M.rgba(m.color, 0.5 + pulse * 0.4);
          g.lineWidth = 2;
          g.beginPath();
          g.ellipse(sx, sy, m.r, m.r * 0.5, 0, 0, TAU);
          g.fill();
          g.stroke();
          g.fillStyle = M.rgba(m.color, 0.3);
          g.beginPath();
          g.ellipse(sx, sy, m.r * k, m.r * 0.5 * k, 0, 0, TAU);
          g.fill();
        } else if (m.kind === "line") {
          const a = Math.atan2(m.y1 - m.y, m.x1 - m.x);
          const nx = -Math.sin(a) * m.w * 0.5, ny = Math.cos(a) * m.w * 0.5;
          const p = [iso(m.x + nx, m.y + ny), iso(m.x1 + nx, m.y1 + ny), iso(m.x1 - nx, m.y1 - ny), iso(m.x - nx, m.y - ny)];
          g.fillStyle = M.rgba(m.color, 0.1 + k * 0.18);
          g.strokeStyle = M.rgba(m.color, 0.5 + pulse * 0.4);
          g.lineWidth = 1.5;
          g.beginPath();
          g.moveTo(p[0][0], p[0][1]);
          for (let i = 1; i < 4; i++) g.lineTo(p[i][0], p[i][1]);
          g.closePath();
          g.fill();
          g.stroke();
        }
      }
      for (const w of this.waves) {
        const k = w.t / w.dur;
        const r = w.r0 + (w.r1 - w.r0) * M.easeOut(k);
        const [sx, sy] = iso(w.x, w.y, w.z);
        g.globalCompositeOperation = "lighter";
        g.strokeStyle = M.rgba(w.color, (1 - k) * 0.9);
        g.lineWidth = w.width * (1 - k * 0.6);
        g.beginPath();
        g.ellipse(sx, sy, r, r * 0.5, 0, 0, TAU);
        g.stroke();
        g.strokeStyle = M.rgba("#ffffff", (1 - k) * 0.5);
        g.lineWidth = Math.max(1, w.width * 0.3 * (1 - k));
        g.stroke();
        g.globalCompositeOperation = "source-over";
      }
    },

    /* ---------- top layer: arcs, beams, lights, numbers ---------- */
    renderTop(g, t) {
      g.globalCompositeOperation = "lighter";
      for (const l of this.lights) {
        const k = 1 - l.t / l.dur;
        const [sx, sy] = iso(l.x, l.y, l.z);
        g.globalAlpha = k * 0.8;
        g.drawImage(M.glowSprite(l.color), sx - l.r, sy - l.r * 0.7, l.r * 2, l.r * 1.4);
      }
      g.globalAlpha = 1;
      for (const a of this.arcs) {
        const k = 1 - a.t / a.dur;
        g.strokeStyle = M.rgba(a.color, k);
        g.lineWidth = a.width + 2;
        g.beginPath();
        a.pts.forEach((p, i) => {
          const [sx, sy] = iso(p[0], p[1], p[2]);
          if (i) g.lineTo(sx, sy);
          else g.moveTo(sx, sy);
        });
        g.stroke();
        g.strokeStyle = M.rgba("#ffffff", k);
        g.lineWidth = Math.max(1, a.width * 0.5);
        g.stroke();
      }
      for (const b of this.beams) {
        const k = 1 - b.t / b.dur;
        const [x0, y0] = iso(b.x0, b.y0, b.z), [x1, y1] = iso(b.x1, b.y1, b.z);
        g.lineCap = "round";
        g.strokeStyle = M.rgba(b.color, 0.5 * k);
        g.lineWidth = b.width * 2.2 * (0.6 + k * 0.4);
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
        g.strokeStyle = M.rgba("#ffffff", k);
        g.lineWidth = b.width * 0.6 * k + 0.5;
        g.stroke();
      }
      g.globalCompositeOperation = "source-over";
      g.textAlign = "center";
      g.lineJoin = "round";
      for (const n of this.numbers) {
        const k = n.t / n.dur;
        const [sx, sy] = iso(n.x, n.y, n.z);
        const s = n.big ? 1.25 + (k < 0.15 ? (0.15 - k) * 4 : 0) : 1;
        g.globalAlpha = 1 - Math.max(0, k - 0.6) / 0.4;
        g.font = `800 ${Math.round((n.big ? 15 : 11) * s)}px Oxanium, sans-serif`;
        g.strokeStyle = "rgba(0,0,0,0.75)";
        g.lineWidth = 3;
        g.strokeText(n.text, sx, sy);
        g.fillStyle = n.color;
        g.fillText(n.text, sx, sy);
      }
      g.globalAlpha = 1;
    },

    /* ---------- weather (screen space, stage flavored) ---------- */
    initWeather(kind, w, h, quality) {
      this.weatherKind = kind;
      const n = quality === "low" ? 30 : quality === "medium" ? 60 : 110;
      this.weather = [];
      for (let i = 0; i < n; i++) this.weather.push(this.newFlake(kind, w, h, true));
    },
    newFlake(kind, w, h, anywhere) {
      return {
        x: Math.random() * w, y: anywhere ? Math.random() * h : -10,
        s: Math.random(), ph: Math.random() * TAU,
      };
    },
    renderWeather(g, dt, w, h, wind = 0) {
      const kind = this.weatherKind;
      if (!kind) return;
      for (const f of this.weather) {
        let vx = 0, vy = 0, col, size;
        switch (kind) {
          case "snow": vx = Math.sin(f.ph += dt) * 20 + wind * 0.5 - 15; vy = 40 + f.s * 50; col = "rgba(255,255,255,0.8)"; size = 1 + f.s * 2.5; break;
          case "sand": vx = 260 + f.s * 200 + wind; vy = 30 + f.s * 30; col = "rgba(230,200,140,0.45)"; size = 1 + f.s * 1.5; break;
          case "rain": vx = -60; vy = 700 + f.s * 300; col = "rgba(160,200,255,0.35)"; size = 1; break;
          case "embers": vx = 20 + Math.sin(f.ph += dt * 2) * 30; vy = -30 - f.s * 40; col = f.s > 0.5 ? "rgba(255,150,50,0.8)" : "rgba(255,90,30,0.6)"; size = 1 + f.s * 1.5; break;
          case "sparks": vx = Math.sin(f.ph += dt * 3) * 40; vy = 60 + f.s * 80; col = "rgba(255,210,90,0.7)"; size = 1 + f.s; break;
          case "spores": vx = Math.sin(f.ph += dt) * 15; vy = -10 - f.s * 15; col = "rgba(140,255,170,0.45)"; size = 1.5 + f.s * 2; break;
          case "ash": vx = 15 + Math.sin(f.ph += dt) * 20; vy = 25 + f.s * 25; col = "rgba(150,140,130,0.55)"; size = 1 + f.s * 2; break;
          case "smoke": vx = 30 + f.s * 20; vy = -8; col = "rgba(80,90,70,0.18)"; size = 10 + f.s * 26; break;
          case "data": vx = 0; vy = 90 + f.s * 120; col = f.s > 0.6 ? "rgba(255,255,255,0.6)" : "rgba(80,170,255,0.55)"; size = 1.5; break;
          case "motes": vx = Math.sin(f.ph += dt) * 25; vy = -20 - f.s * 20; col = f.s > 0.5 ? "rgba(200,120,255,0.6)" : "rgba(255,210,90,0.5)"; size = 1 + f.s * 2; break;
        }
        f.x += vx * dt;
        f.y += vy * dt;
        if (f.y > h + 20 || f.y < -30 || f.x > w + 40 || f.x < -40) {
          Object.assign(f, this.newFlake(kind, w, h, false));
          if (vy < 0) f.y = h + 10;
          if (vx > 150) { f.x = -20; f.y = Math.random() * h; }
        }
        g.fillStyle = col;
        if (kind === "rain") {
          g.fillRect(f.x, f.y, 1, 12);
        } else if (kind === "data") {
          g.fillRect(f.x, f.y, size, 6 + f.s * 8);
        } else if (kind === "sand") {
          g.fillRect(f.x, f.y, 8 + f.s * 10, size);
        } else {
          g.beginPath();
          g.arc(f.x, f.y, size, 0, TAU);
          g.fill();
        }
      }
    },
  };

  M.Effects = E;
})(window.MVM);
