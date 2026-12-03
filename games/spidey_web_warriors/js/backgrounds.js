/*
 * Environment art: 20 themes with skies, pre-rendered parallax layers and weather, plus
 * the drawing for every kind of platform, hazard, prop and swing anchor. Parallax layers
 * are painted once per level into offscreen canvases, so scrolling them is cheap.
 */
(function (SW) {
  "use strict";
  const U = SW.U;
  const INK = "#120d1c";
  const GY = SW.GY;

  // ---------------------------------------------------------------- themes
  const T = (o) => o;
  const THEMES = {
    manhattan: T({ road: true, sky: ["#2a5aa8", "#e88a5a", "#ffd08a"], sun: { x: 0.7, y: 0.62, r: 60, c: "#ffe7a0" }, layers: [["skyline", { colors: ["#7a6a9a", "#8a7aa8"], win: "#ffe9a8", min: 120, max: 300, haze: 0.35 }], ["skyline", { colors: ["#3a3458", "#4a3e66"], win: "#ffd27a", min: 160, max: 360, water: true }], ["skyline", { colors: ["#241f36", "#2c2540"], win: "#ffc860", min: 60, max: 200, near: true }]], facade: ["#8a4a3a", "#6a3a2e", "#ffd88a"], ground: ["#8a8a92", "#3a3a44"], ledge: "#5a5a66", particles: null }),
    docks: T({ road: true, sky: ["#1a2a4a", "#a8584a", "#f0a060"], sun: { x: 0.3, y: 0.7, r: 70, c: "#ff9a5a" }, layers: [["skyline", { colors: ["#5a4a6a"], win: "#ffd27a", min: 80, max: 220, haze: 0.4 }], ["industrial", { colors: ["#3a3040", "#2e2838"] }], ["industrial", { colors: ["#1e1a26"], near: true }]], facade: ["#6a5a4a", "#4a3e34", "#ffc070"], ground: ["#6a6a62", "#2e2e2a"], ledge: "#7a6a52", particles: "dust" }),
    skyscraper: T({ road: true, sky: ["#3a8ae0", "#8ac4f0", "#e8f4ff"], sun: { x: 0.8, y: 0.25, r: 50, c: "#fff6d0" }, clouds: true, layers: [["skyline", { colors: ["#9ab8d8"], win: "#d8ecff", min: 200, max: 420, haze: 0.5 }], ["skyline", { colors: ["#5a7aa0", "#6a88aa"], win: "#e8f4ff", min: 260, max: 480, glass: true }], ["cranes", { colors: ["#e8a82a"] }]], facade: ["#7a8aa0", "#5a6a80", "#cfe8ff"], ground: ["#8a8a92", "#3a3a44"], ledge: "#e8a82a", particles: null }),
    subway: T({ sky: ["#0e0c14", "#1a1620", "#24202c"], interior: true, layers: [["interior", { wall: "#3a4a3a", tile: "#4a5e4a", pillar: "#2a2a30", light: "#ffe9a8", deco: "tiles" }], ["interior", { wall: "#26262e", pillar: "#1a1a20", light: "#ffd27a", deco: "pillars", near: true }]], facade: ["#4a5a4a", "#34402f", "#ffe9a8"], ground: ["#5a5650", "#26241f"], ledge: "#6a6a72", particles: "dust", dim: 0.25 }),
    oscorp_lab: T({ sky: ["#0a1a14", "#1a3a2a", "#3a2a1a"], interior: true, layers: [["interior", { wall: "#cfd8d4", tile: "#e8eeec", pillar: "#2d8a5a", light: "#9affd0", deco: "lab" }], ["interior", { wall: "#3a4a44", pillar: "#1e2a26", light: "#ff8a3a", deco: "pipes", near: true }]], facade: ["#dfe8e4", "#2d8a5a", "#9affd0"], ground: ["#c8d0cc", "#5a6a64"], ledge: "#2d8a5a", particles: "embers", tint: "rgba(255,120,40,0.08)" }),
    sand: T({ road: true, sky: ["#6a4a2a", "#d89a5a", "#f0d098"], sun: { x: 0.5, y: 0.5, r: 90, c: "#ffd88a" }, layers: [["skyline", { colors: ["#a88a6a"], win: "#ffe0a0", min: 120, max: 260, haze: 0.5 }], ["cranes", { colors: ["#6a4a2a"] }], ["industrial", { colors: ["#4a3420"], near: true }]], facade: ["#b8925a", "#8a6a3a", "#ffe0a0"], ground: ["#c8a46a", "#6a5232"], ledge: "#8a6a3a", particles: "sand" }),
    museum: T({ sky: ["#0c0a1e", "#1e1a3a", "#3a2e5a"], moon: { x: 0.8, y: 0.2, r: 34 }, stars: true, layers: [["skyline", { colors: ["#2a2648"], win: "#ffe9a8", min: 140, max: 300, haze: 0.3 }], ["interior", { wall: "#e8e0d0", tile: "#d8ccb8", pillar: "#c8b898", light: "#ffe9b8", deco: "columns" }], ["interior", { wall: "#3a3248", pillar: "#2a2438", light: "#ffd88a", deco: "frames", near: true }]], facade: ["#d8ccb8", "#a89878", "#ffe9b8"], ground: ["#e8e0d0", "#8a806e"], ledge: "#a89878", particles: null }),
    theater: T({ road: true, sky: ["#1a0a2a", "#4a1a5a", "#2a8a6a"], moon: { x: 0.25, y: 0.25, r: 40 }, stars: true, layers: [["skyline", { colors: ["#3a2a5a"], win: "#9affd0", min: 120, max: 280, haze: 0.3 }], ["theater", { colors: ["#2a1a3a", "#3a1a4a"], light: "#ffd23f" }], ["skyline", { colors: ["#1a1026"], win: "#7affc8", min: 60, max: 180, near: true }]], facade: ["#4a2a5a", "#2e1a3a", "#7affc8"], ground: ["#4a4058", "#221a2c"], ledge: "#7a4a8a", particles: "fog", tint: "rgba(80,255,180,0.06)" }),
    tech: T({ sky: ["#050a1a", "#0a1a3a", "#1a2a5a"], interior: true, layers: [["interior", { wall: "#1a2a4a", tile: "#22365e", pillar: "#0e1a30", light: "#3dd6ff", deco: "tech" }], ["rift", { colors: ["#7a4aff", "#3dd6ff"] }], ["interior", { wall: "#0e1628", pillar: "#0a1020", light: "#3dd6ff", deco: "pipes", near: true }]], facade: ["#24385e", "#162440", "#3dd6ff"], ground: ["#3a4a6a", "#141e34"], ledge: "#3dd6ff", particles: "sparks" }),
    carnival: T({ road: true, sky: ["#0a0a2a", "#2a1a5a", "#8a3a7a"], moon: { x: 0.15, y: 0.2, r: 30 }, stars: true, layers: [["skyline", { colors: ["#2a2050"], win: "#ffd27a", min: 80, max: 200, haze: 0.3 }], ["carnival", { colors: ["#c8202a", "#ffd23f", "#2a5ac8"] }], ["carnival", { colors: ["#3a1a3a"], near: true }]], facade: ["#c8402a", "#8a2a1a", "#ffd23f"], ground: ["#6a5a4a", "#2a221a"], ledge: "#ffd23f", particles: "confetti" }),
    park: T({ sky: ["#1a2a4a", "#6a6a8a", "#f0b878"], sun: { x: 0.85, y: 0.72, r: 60, c: "#ffc890" }, layers: [["skyline", { colors: ["#6a6a8a"], win: "#ffe0a0", min: 160, max: 320, haze: 0.5 }], ["nature", { colors: ["#2a4a2a", "#345a30"] }], ["nature", { colors: ["#16261a"], near: true }]], facade: ["#4a3a2a", "#2e2418", "#ffe0a0"], ground: ["#4a8a3a", "#3a2a1a"], ledge: "#6a4a2a", particles: "leaves" }),
    brooklyn: T({ road: true, sky: ["#0a0a1e", "#2a1a3a", "#6a3a4a"], moon: { x: 0.7, y: 0.18, r: 36 }, stars: true, layers: [["skyline", { colors: ["#3a2a4a"], win: "#ffd27a", min: 100, max: 260, haze: 0.3, bridge: true }], ["skyline", { colors: ["#2a1e30", "#30222e"], win: "#ffb860", min: 120, max: 240, water: true }], ["skyline", { colors: ["#16101e"], win: "#ff9a5a", min: 40, max: 160, near: true }]], facade: ["#8a3a2a", "#5a2a20", "#ffb860"], ground: ["#5a5a62", "#26262e"], ledge: "#6a4a3a", particles: null }),
    power: T({ road: true, sky: ["#0a0a14", "#1a1a2e", "#2a2a44"], storm: true, layers: [["skyline", { colors: ["#1e1e30"], win: "#ffe94a", min: 80, max: 200, haze: 0.2 }], ["power", { colors: ["#2a2a3a"] }], ["power", { colors: ["#14141e"], near: true }]], facade: ["#4a4a5a", "#2e2e3a", "#ffe94a"], ground: ["#4a4a52", "#1e1e24"], ledge: "#ffd400", particles: "rain" }),
    bank: T({ road: true, sky: ["#0a0e1e", "#1a2240", "#2a3a5a"], moon: { x: 0.6, y: 0.2, r: 30 }, layers: [["skyline", { colors: ["#2a3450"], win: "#ffe9a8", min: 200, max: 420, haze: 0.3, glass: true }], ["interior", { wall: "#d8c8a0", tile: "#c8b890", pillar: "#a89060", light: "#ffe9a8", deco: "gold" }], ["skyline", { colors: ["#141a2a"], win: "#ffd88a", min: 80, max: 220, near: true }]], facade: ["#c8b890", "#8a7a5a", "#ffe9a8"], ground: ["#d8d0c0", "#6a6050"], ledge: "#c8a040", particles: null }),
    military: T({ road: true, sky: ["#1a1e1a", "#3a4234", "#5a6248"], layers: [["industrial", { colors: ["#3a4232"] }], ["interior", { wall: "#4a5440", tile: "#545e48", pillar: "#2e3428", light: "#ff4a3a", deco: "pipes" }], ["industrial", { colors: ["#1e221a"], near: true }]], facade: ["#5a6448", "#3a4230", "#ffcf5a"], ground: ["#5a5e50", "#262a20"], ledge: "#6a7458", particles: "dust" }),
    symbiote: T({ sky: ["#050308", "#0e0812", "#1a0e1e"], interior: true, layers: [["interior", { wall: "#1a1620", tile: "#221c28", pillar: "#0e0a12", light: "#ff2a3a", deco: "goo" }], ["interior", { wall: "#0e0a12", pillar: "#060408", light: "#ff2a3a", deco: "pipes", near: true }]], facade: ["#2a2430", "#16121a", "#ff3a4a"], ground: ["#3a3440", "#141018"], ledge: "#4a3a4a", particles: "drips", dark: true }),
    dimension: T({ road: true, sky: ["#1a0a3a", "#5a2a8a", "#2a8aa8"], stars: true, layers: [["rift", { colors: ["#c87aff", "#7ae8ff"] }], ["skyline", { colors: ["#3a2a5a"], win: "#c87aff", min: 120, max: 280, broken: true }], ["skyline", { colors: ["#1a1030"], win: "#7ae8ff", min: 60, max: 180, near: true, broken: true }]], facade: ["#4a3a5a", "#2e2440", "#c87aff"], ground: ["#4a4258", "#1e1a28"], ledge: "#7ae8ff", particles: "motes" }),
    oscorp_tower: T({ road: true, sky: ["#2a1a4a", "#e8602a", "#ffc860"], sun: { x: 0.2, y: 0.75, r: 80, c: "#ff9a4a" }, clouds: true, layers: [["skyline", { colors: ["#8a4a6a"], win: "#ffd88a", min: 160, max: 360, haze: 0.4 }], ["tower", { colors: ["#2a4a3a", "#3a6a4a"] }], ["skyline", { colors: ["#2a1a2e"], win: "#ffb860", min: 100, max: 260, near: true }]], facade: ["#3a5a4a", "#2a3e34", "#9affd0"], ground: ["#6a6a72", "#2a2a32"], ledge: "#4f9a35", particles: "ash" }),
    hellskitchen: T({ road: true, sky: ["#0a0608", "#2a0e14", "#4a1a22"], storm: true, layers: [["skyline", { colors: ["#2a1218"], win: "#ff5a5a", min: 140, max: 320, haze: 0.3 }], ["skyline", { colors: ["#1e0e12", "#24121a"], win: "#ff7a4a", min: 120, max: 260, neon: true }], ["skyline", { colors: ["#0e0608"], win: "#ff4a4a", min: 60, max: 160, near: true }]], facade: ["#5a2a2a", "#3a1a1a", "#ff8a6a"], ground: ["#3a3438", "#161214"], ledge: "#6a3a3a", particles: "rain", tint: "rgba(255,30,40,0.06)" }),
    ock_hq: T({ sky: ["#020a10", "#0a2030", "#123a4a"], interior: true, layers: [["interior", { wall: "#1a3a44", tile: "#22464e", pillar: "#0e2026", light: "#3affd8", deco: "ock" }], ["interior", { wall: "#0e1e24", pillar: "#081418", light: "#ff4a3a", deco: "pipes", near: true }]], facade: ["#3a5a62", "#22383e", "#3affd8"], ground: ["#4a5a60", "#162024"], ledge: "#d4a637", particles: "bubbles" }),
  };

  // ---------------------------------------------------------------- layer painters
  const LW = 1200; // layer tile width
  function painter(kind, ctx, w, h, rng, o) {
    const near = !!o.near;
    switch (kind) {
      case "skyline": {
        let x = -20;
        while (x < w) {
          const bw = rng.int(50, 120);
          const bh = rng.int(o.min, o.max);
          const c = rng.pick(o.colors);
          ctx.fillStyle = c;
          const top = h - bh;
          if (o.broken && rng() < 0.4) {
            ctx.beginPath();
            ctx.moveTo(x, h);
            ctx.lineTo(x, top + 20);
            ctx.lineTo(x + bw * 0.3, top);
            ctx.lineTo(x + bw * 0.6, top + 30);
            ctx.lineTo(x + bw, top + 10);
            ctx.lineTo(x + bw, h);
            ctx.fill();
          } else ctx.fillRect(x, top, bw, bh);
          if (o.glass) {
            ctx.fillStyle = "rgba(255,255,255,0.12)";
            ctx.fillRect(x + bw * 0.6, top, bw * 0.15, bh);
          }
          // windows
          const lit = o.win;
          for (let wy = top + 10; wy < h - 10; wy += near ? 16 : 12) {
            for (let wx = x + 6; wx < x + bw - 8; wx += near ? 14 : 10) {
              if (rng() < 0.35) {
                ctx.fillStyle = U.rgba(lit, near ? 0.55 : 0.4 + rng() * 0.3);
                ctx.fillRect(wx, wy, near ? 6 : 4, near ? 8 : 6);
              }
            }
          }
          if (rng() < 0.25) {
            ctx.fillStyle = c;
            ctx.fillRect(x + bw / 2 - 1, top - 30, 2, 30);
          }
          if (o.water && rng() < 0.3) {
            // rooftop water tower
            ctx.fillStyle = U.shade(c, -0.2);
            ctx.fillRect(x + bw * 0.3, top - 28, 22, 20);
            ctx.beginPath();
            ctx.moveTo(x + bw * 0.3 - 3, top - 28);
            ctx.lineTo(x + bw * 0.3 + 11, top - 40);
            ctx.lineTo(x + bw * 0.3 + 25, top - 28);
            ctx.fill();
            ctx.fillRect(x + bw * 0.3 + 2, top - 8, 3, 8);
            ctx.fillRect(x + bw * 0.3 + 17, top - 8, 3, 8);
          }
          if (o.neon && rng() < 0.4) {
            ctx.fillStyle = rng.pick(["#ff3a6a", "#3affd8", "#ffd23f", "#ff7a2a"]);
            ctx.fillRect(x + 6, top + rng.int(20, 60), bw * 0.5, 8);
          }
          x += bw + rng.int(-6, 10);
        }
        if (o.bridge) {
          ctx.strokeStyle = U.rgba("#8a7aa8", 0.7);
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(0, h - 120);
          ctx.lineTo(w, h - 120);
          for (const px of [w * 0.25, w * 0.75]) {
            ctx.moveTo(px, h - 220);
            ctx.lineTo(px, h - 60);
          }
          ctx.stroke();
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (let i = 0; i <= 20; i++) {
            const px = (w * i) / 20;
            const sag = Math.abs(Math.sin((i / 20) * Math.PI * 2)) * 90;
            ctx.moveTo(px, h - 120);
            ctx.lineTo(px, h - 210 + sag);
          }
          ctx.stroke();
        }
        break;
      }
      case "industrial": {
        let x = 0;
        while (x < w) {
          const c = rng.pick(o.colors);
          ctx.fillStyle = c;
          if (rng() < 0.4) {
            // container stacks
            const n = rng.int(1, 4);
            for (let k = 0; k < n; k++) ctx.fillRect(x, h - 40 - k * 40, 110, 38);
            x += 120;
          } else if (rng() < 0.5) {
            // warehouse with sawtooth roof
            const bw = rng.int(160, 260);
            const bh = rng.int(near ? 60 : 100, near ? 140 : 200);
            ctx.fillRect(x, h - bh, bw, bh);
            ctx.beginPath();
            for (let k = 0; k < bw; k += 40) {
              ctx.moveTo(x + k, h - bh);
              ctx.lineTo(x + k + 40, h - bh - 20);
              ctx.lineTo(x + k + 40, h - bh);
            }
            ctx.fill();
            x += bw + 20;
          } else {
            // smokestack
            ctx.fillRect(x + 20, h - rng.int(180, 280), 26, 300);
            x += 70;
          }
        }
        if (!near) {
          // crane silhouettes
          ctx.strokeStyle = o.colors[0];
          ctx.lineWidth = 6;
          for (let i = 0; i < 2; i++) {
            const cx = rng.int(100, w - 100);
            ctx.beginPath();
            ctx.moveTo(cx, h);
            ctx.lineTo(cx, h - 300);
            ctx.lineTo(cx + 160, h - 300);
            ctx.moveTo(cx - 60, h - 300);
            ctx.lineTo(cx, h - 300);
            ctx.stroke();
          }
        }
        break;
      }
      case "cranes": {
        ctx.strokeStyle = o.colors[0];
        ctx.fillStyle = o.colors[0];
        for (let i = 0; i < 3; i++) {
          const cx = 150 + i * 400 + rng.int(-40, 40);
          const ch = rng.int(320, 440);
          ctx.lineWidth = 4;
          ctx.strokeRect(cx, h - ch, 18, ch);
          ctx.beginPath();
          for (let y = h - ch; y < h; y += 18) {
            ctx.moveTo(cx, y);
            ctx.lineTo(cx + 18, y + 18);
          }
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(cx - 80, h - ch);
          ctx.lineTo(cx + 240, h - ch);
          ctx.stroke();
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(cx + 180, h - ch);
          ctx.lineTo(cx + 180, h - ch + 120);
          ctx.stroke();
          ctx.fillRect(cx + 170, h - ch + 120, 20, 14);
        }
        // girder skeletons
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 3;
        for (let i = 0; i < 2; i++) {
          const gx = rng.int(0, w - 200);
          for (let fy = 0; fy < 6; fy++) {
            ctx.strokeRect(gx, h - 60 - fy * 50, 180, 50);
          }
        }
        ctx.globalAlpha = 1;
        break;
      }
      case "interior": {
        // the near layer only adds pillars and pipes in front of the far wall
        if (!near) {
          ctx.fillStyle = o.wall;
          ctx.fillRect(0, 0, w, h);
        }
        if (o.tile && !near) {
          ctx.fillStyle = o.tile;
          for (let y = 0; y < h; y += 24) for (let x = (y / 24) % 2 ? 0 : 20; x < w; x += 40) ctx.fillRect(x, y, 36, 20);
        }
        const step = near ? 300 : 240;
        for (let x = 40; x < w; x += step) {
          ctx.fillStyle = o.pillar;
          ctx.fillRect(x, 0, near ? 50 : 34, h);
          if (o.deco === "columns") {
            ctx.fillStyle = U.shade(o.pillar, 0.2);
            ctx.fillRect(x - 6, h * 0.25, 46, 14);
            ctx.fillRect(x - 6, h - 30, 46, 30);
          }
        }
        switch (o.deco) {
          case "lab":
          case "tech":
            for (let x = 120; x < w; x += 240) {
              ctx.fillStyle = U.rgba(o.light, 0.35);
              ctx.fillRect(x, h * 0.3, 90, 140);
              ctx.strokeStyle = U.rgba(o.light, 0.8);
              ctx.lineWidth = 2;
              ctx.strokeRect(x, h * 0.3, 90, 140);
              ctx.fillStyle = U.rgba(o.light, 0.8);
              ctx.fillRect(x + 10, h * 0.3 + 100, 70, 4);
            }
            break;
          case "pipes":
            ctx.strokeStyle = o.pillar;
            for (let i = 0; i < 4; i++) {
              ctx.lineWidth = rng.int(8, 18);
              ctx.beginPath();
              const y = rng.int(20, h * 0.6);
              ctx.moveTo(0, y);
              ctx.lineTo(w, y);
              ctx.stroke();
            }
            break;
          case "tiles":
            ctx.fillStyle = U.rgba("#000000", 0.25);
            ctx.fillRect(0, h * 0.55, w, 30);
            ctx.fillStyle = U.rgba(o.light, 0.6);
            ctx.font = "bold 22px sans-serif";
            for (let x = 100; x < w; x += 400) ctx.fillText("◉ " + rng.pick(["14 ST", "CANAL", "FULTON", "34 ST"]), x, h * 0.55 + 24);
            break;
          case "frames":
          case "gold":
            for (let x = 80; x < w; x += 260) {
              ctx.fillStyle = o.deco === "gold" ? "#a88a3a" : "#7a5a2a";
              ctx.fillRect(x, h * 0.3, 110, 80);
              ctx.fillStyle = o.deco === "gold" ? "#ffe9a8" : rng.pick(["#3a5a8a", "#8a3a3a", "#3a7a5a"]);
              ctx.fillRect(x + 8, h * 0.3 + 8, 94, 64);
            }
            break;
          case "goo":
            ctx.fillStyle = "#050308";
            for (let x = 0; x < w; x += rng.int(30, 80)) {
              const len = rng.int(30, 160);
              ctx.beginPath();
              ctx.moveTo(x, 0);
              ctx.quadraticCurveTo(x + 10, len, x + 20, 0);
              ctx.fill();
              ctx.beginPath();
              ctx.arc(x + 10, len - 4, 5, 0, Math.PI * 2);
              ctx.fill();
            }
            break;
          case "ock":
            ctx.strokeStyle = U.shade(o.pillar, 0.3);
            ctx.lineWidth = 14;
            for (let i = 0; i < 5; i++) {
              ctx.beginPath();
              const x0 = rng.int(0, w);
              ctx.moveTo(x0, 0);
              ctx.bezierCurveTo(x0 + 100, h * 0.4, x0 - 100, h * 0.6, x0 + rng.int(-80, 80), h);
              ctx.stroke();
            }
            break;
        }
        // light pools
        for (let x = 60; x < w; x += 300) {
          const g = ctx.createRadialGradient(x, 0, 0, x, 0, 220);
          g.addColorStop(0, U.rgba(o.light, near ? 0.18 : 0.25));
          g.addColorStop(1, U.rgba(o.light, 0));
          ctx.fillStyle = g;
          ctx.fillRect(x - 220, 0, 440, 240);
        }
        break;
      }
      case "theater": {
        let x = 0;
        while (x < w) {
          const bw = rng.int(140, 220);
          const bh = rng.int(200, 300);
          ctx.fillStyle = rng.pick(o.colors);
          ctx.fillRect(x, h - bh, bw, bh);
          ctx.fillStyle = "#1a0e22";
          ctx.fillRect(x + 20, h - bh + 60, bw - 40, 40);
          for (let k = 0; k < (bw - 40) / 12; k++) {
            ctx.fillStyle = k % 2 ? o.light : "#fff6c0";
            ctx.beginPath();
            ctx.arc(x + 26 + k * 12, h - bh + 56, 3, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = "#ffd23f";
          ctx.font = "bold 18px serif";
          ctx.fillText(rng.pick(["ILLUSIONS", "GRAND", "MYSTERY", "ODEON"]), x + 26, h - bh + 88);
          x += bw + 30;
        }
        break;
      }
      case "carnival": {
        if (near) {
          let x = 0;
          while (x < w) {
            ctx.fillStyle = o.colors[0];
            const tw = rng.int(120, 200);
            ctx.beginPath();
            ctx.moveTo(x, h);
            ctx.lineTo(x, h - 80);
            ctx.lineTo(x + tw / 2, h - 150);
            ctx.lineTo(x + tw, h - 80);
            ctx.lineTo(x + tw, h);
            ctx.fill();
            x += tw + rng.int(40, 120);
          }
          break;
        }
        // tents with stripes
        for (let i = 0; i < 4; i++) {
          const x = 80 + i * 300;
          const tw = 200;
          for (let k = 0; k < 8; k++) {
            ctx.fillStyle = k % 2 ? o.colors[0] : "#f4f0e8";
            ctx.beginPath();
            ctx.moveTo(x + tw / 2, h - 230);
            ctx.lineTo(x + (k * tw) / 8, h - 120);
            ctx.lineTo(x + ((k + 1) * tw) / 8, h - 120);
            ctx.fill();
            ctx.fillRect(x + (k * tw) / 8, h - 120, tw / 8, 120);
          }
        }
        // string lights
        for (let i = 0; i < 40; i++) {
          ctx.fillStyle = rng.pick(o.colors);
          const x = (i / 40) * w;
          ctx.beginPath();
          ctx.arc(x, h - 260 + Math.sin(i * 0.8) * 20, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        // coaster silhouette
        ctx.strokeStyle = "#2a1a3a";
        ctx.lineWidth = 4;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 20) ctx.lineTo(x, h - 300 + Math.sin(x / 120) * 80);
        ctx.stroke();
        ctx.lineWidth = 2;
        for (let x = 0; x <= w; x += 60) {
          ctx.beginPath();
          ctx.moveTo(x, h - 300 + Math.sin(x / 120) * 80);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
        break;
      }
      case "nature": {
        for (let x = -40; x < w + 40; x += rng.int(near ? 70 : 50, near ? 130 : 90)) {
          const c = rng.pick(o.colors);
          const th = rng.int(near ? 160 : 200, near ? 260 : 340);
          ctx.fillStyle = U.shade(c, -0.3);
          ctx.fillRect(x - 6, h - th * 0.5, 12, th * 0.5);
          ctx.fillStyle = c;
          for (let k = 0; k < 4; k++) {
            ctx.beginPath();
            ctx.arc(x + rng.int(-30, 30), h - th * 0.5 - k * 30 - rng.int(0, 20), rng.int(30, 50), 0, Math.PI * 2);
            ctx.fill();
          }
        }
        if (!near) {
          ctx.fillStyle = "#c8a878";
          ctx.fillRect(0, h - 20, w, 20);
        }
        break;
      }
      case "power": {
        for (let i = 0; i < 4; i++) {
          const x = 80 + i * 300;
          const ph = near ? 220 : 320;
          ctx.strokeStyle = o.colors[0];
          ctx.lineWidth = near ? 6 : 4;
          ctx.beginPath();
          ctx.moveTo(x - 40, h);
          ctx.lineTo(x, h - ph);
          ctx.lineTo(x + 40, h);
          ctx.moveTo(x - 50, h - ph + 30);
          ctx.lineTo(x + 50, h - ph + 30);
          ctx.moveTo(x - 30, h - ph + 80);
          ctx.lineTo(x + 30, h - ph + 80);
          ctx.stroke();
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (let y = h - ph + 30; y < h; y += 30) {
            ctx.moveTo(x - 30 * ((y - h + ph) / ph) - 5, y);
            ctx.lineTo(x + 30 * ((y - h + ph + 30) / ph) + 5, y + 30);
          }
          ctx.stroke();
        }
        ctx.strokeStyle = U.rgba("#9aa0b0", 0.5);
        ctx.lineWidth = 1.5;
        for (let k = 0; k < 2; k++) {
          ctx.beginPath();
          for (let x = 0; x <= w; x += 10) ctx.lineTo(x, h - (near ? 190 : 290) + k * 50 + Math.cos(((x % 300) / 300) * Math.PI * 2) * -20);
          ctx.stroke();
        }
        if (!near) {
          ctx.fillStyle = o.colors[0];
          ctx.fillRect(w * 0.4, h - 200, 300, 200);
          ctx.beginPath();
          ctx.ellipse(w * 0.4 + 60, h - 200, 40, 90, 0, Math.PI, 0);
          ctx.fill();
        }
        break;
      }
      case "rift": {
        for (let i = 0; i < 14; i++) {
          const x = rng.int(0, w);
          const y = rng.int(40, h - 160);
          const s = rng.int(14, 50);
          ctx.fillStyle = U.rgba(rng.pick(o.colors), 0.35);
          ctx.beginPath();
          ctx.moveTo(x, y - s);
          ctx.lineTo(x + s, y);
          ctx.lineTo(x + s * 0.3, y + s * 0.8);
          ctx.lineTo(x - s * 0.8, y + s * 0.2);
          ctx.fill();
        }
        for (let i = 0; i < 3; i++) {
          const x = rng.int(100, w - 100);
          const y = rng.int(80, h - 200);
          for (let k = 0; k < 5; k++) {
            ctx.strokeStyle = U.rgba(o.colors[k % 2], 0.5 - k * 0.08);
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.ellipse(x, y, 30 + k * 16, 14 + k * 8, 0.3, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        break;
      }
      case "tower": {
        // the Oscorp Tower looming in the middle distance
        ctx.fillStyle = o.colors[0];
        const tx = w * 0.45;
        ctx.beginPath();
        ctx.moveTo(tx - 90, h);
        ctx.lineTo(tx - 70, 60);
        ctx.lineTo(tx, 0);
        ctx.lineTo(tx + 70, 60);
        ctx.lineTo(tx + 90, h);
        ctx.fill();
        ctx.fillStyle = U.rgba("#9affd0", 0.5);
        for (let y = 80; y < h; y += 20) ctx.fillRect(tx - 60, y, 120, 3);
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 28px sans-serif";
        ctx.fillText("OSCORP", tx - 58, 120);
        let x = 0;
        while (x < w) {
          if (Math.abs(x - tx) > 140) {
            const bw = rng.int(60, 120);
            const bh = rng.int(200, 380);
            ctx.fillStyle = o.colors[1];
            ctx.fillRect(x, h - bh, bw, bh);
            x += bw + 10;
          } else x += 40;
        }
        break;
      }
    }
  }

  // ---------------------------------------------------------------- background object
  class Background {
    constructor(themeId, quality) {
      this.id = themeId;
      this.theme = THEMES[themeId] || THEMES.manhattan;
      const th = this.theme;
      this.layers = [];
      const factors = th.layers.length === 3 ? [0.12, 0.3, 0.55] : [0.25, 0.5];
      th.layers.forEach(([kind, o], i) => {
        const c = document.createElement("canvas");
        const h = o.near ? 420 : 540;
        c.width = LW;
        c.height = h;
        const ctx = c.getContext("2d");
        const rng = U.rng(7 + i * 131 + themeId.length * 17);
        painter(kind, ctx, LW, h, rng, o);
        if (o.haze) {
          ctx.globalCompositeOperation = "source-atop";
          ctx.fillStyle = U.rgba(th.sky[2], o.haze);
          ctx.fillRect(0, 0, LW, h);
          ctx.globalCompositeOperation = "source-over";
        }
        this.layers.push({ canvas: c, f: factors[i] || 0.5, h, interior: kind === "interior" });
      });
      // window pattern for building facades
      const pc = document.createElement("canvas");
      pc.width = 40;
      pc.height = 48;
      const p = pc.getContext("2d");
      p.fillStyle = th.facade[0];
      p.fillRect(0, 0, 40, 48);
      p.fillStyle = th.facade[1];
      p.fillRect(0, 44, 40, 4);
      p.fillStyle = U.rgba("#0a0a14", 0.55);
      p.fillRect(8, 10, 10, 18);
      p.fillRect(24, 10, 10, 18);
      p.fillStyle = U.rgba(th.facade[2], 0.5);
      p.fillRect(8, 10, 10, 5);
      p.fillStyle = U.rgba("#ffffff", 0.08);
      p.fillRect(0, 0, 3, 48);
      this.facadePattern = null;
      this.patternCanvas = pc;
      this.particles = [];
      const n = { rain: 120, embers: 50, leaves: 30, dust: 30, sparks: 30, sand: 70, confetti: 50, fog: 12, drips: 30, motes: 50, ash: 60, bubbles: 40 }[th.particles] || 0;
      const count = Math.round(n * (quality === "low" ? 0.3 : quality === "medium" ? 0.6 : 1));
      for (let i = 0; i < count; i++) this.particles.push({ x: Math.random() * 1400, y: Math.random() * 540, s: Math.random(), c: i % 5 });
      this.lightning = 0;
    }

    pattern(ctx) {
      if (!this.facadePattern) this.facadePattern = ctx.createPattern(this.patternCanvas, "repeat");
      return this.facadePattern;
    }

    drawSky(ctx, cam, t) {
      const th = this.theme;
      const W = SW.VIEW.w;
      const H = SW.VIEW.h;
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, th.sky[0]);
      g.addColorStop(0.6, th.sky[1]);
      g.addColorStop(1, th.sky[2]);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      if (th.stars) {
        ctx.fillStyle = "#ffffff";
        for (let i = 0; i < 50; i++) {
          const x = (i * 197.3 - cam.x * 0.02) % W;
          const y = (i * 71.7) % (H * 0.5);
          ctx.globalAlpha = 0.4 + 0.4 * Math.sin(t * 2 + i);
          ctx.fillRect((x + W) % W, y, 2, 2);
        }
        ctx.globalAlpha = 1;
      }
      if (th.sun) {
        const s = th.sun;
        const gx = W * s.x - cam.x * 0.01;
        const gy = H * s.y - cam.y * 0.03;
        const sg = ctx.createRadialGradient(gx, gy, 0, gx, gy, s.r * 3);
        sg.addColorStop(0, s.c);
        sg.addColorStop(0.3, U.rgba(s.c, 0.6));
        sg.addColorStop(1, U.rgba(s.c, 0));
        ctx.fillStyle = sg;
        ctx.fillRect(gx - s.r * 3, gy - s.r * 3, s.r * 6, s.r * 6);
      }
      if (th.moon) {
        const m = th.moon;
        const mx = W * m.x - cam.x * 0.01;
        const my = H * m.y - cam.y * 0.02;
        ctx.fillStyle = "#f4f0dc";
        ctx.shadowColor = "#f4f0dc";
        ctx.shadowBlur = SW.Rig.glow ? 30 : 0;
        ctx.beginPath();
        ctx.arc(mx, my, m.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = "rgba(0,0,0,0.08)";
        ctx.beginPath();
        ctx.arc(mx - m.r * 0.3, my - m.r * 0.2, m.r * 0.25, 0, Math.PI * 2);
        ctx.arc(mx + m.r * 0.3, my + m.r * 0.3, m.r * 0.18, 0, Math.PI * 2);
        ctx.fill();
      }
      if (th.clouds) {
        ctx.fillStyle = "rgba(255,255,255,0.55)";
        for (let i = 0; i < 6; i++) {
          const x = ((i * 380 - cam.x * 0.05 - t * 8) % (W + 400) + W + 400) % (W + 400) - 200;
          const y = 60 + (i % 3) * 50;
          ctx.beginPath();
          ctx.ellipse(x, y, 90, 22, 0, 0, Math.PI * 2);
          ctx.ellipse(x + 50, y - 12, 60, 20, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (th.storm) {
        this.lightning -= 1 / 60;
        if (this.lightning < -U.rand(3, 7)) this.lightning = 0.25;
        if (this.lightning > 0) {
          ctx.fillStyle = `rgba(220,230,255,${this.lightning * 1.2})`;
          ctx.fillRect(0, 0, W, H);
        }
      }
      // parallax layers anchored to street level
      for (const L of this.layers) {
        const off = -((cam.x * L.f) % LW);
        const baseY = L.interior ? -cam.y * L.f * 0.3 : H - L.h + 60 - (cam.y - 0) * L.f * 0.5 + (L.f > 0.4 ? 40 : 0);
        for (let x = off - LW; x < W; x += LW) ctx.drawImage(L.canvas, Math.floor(x), Math.floor(baseY));
        if (!L.interior) {
          // fill below the layer so tall camera angles don't show sky under buildings
          ctx.fillStyle = L.fillColor || (L.fillColor = this.layerBottomColor(L));
          ctx.fillRect(0, baseY + L.h - 1, W, H);
        }
      }
      if (th.tint) {
        ctx.fillStyle = th.tint;
        ctx.fillRect(0, 0, W, H);
      }
    }

    layerBottomColor(L) {
      try {
        const d = L.canvas.getContext("2d").getImageData(LW / 2, L.h - 2, 1, 1).data;
        return `rgb(${d[0]},${d[1]},${d[2]})`;
      } catch (error) {
        return "#111";
      }
    }

    // Weather and ambient particles, in screen space.
    drawParticles(ctx, cam, t, dt) {
      const th = this.theme;
      const W = SW.VIEW.w;
      const H = SW.VIEW.h;
      const kind = th.particles;
      if (!kind) return;
      ctx.save();
      for (const p of this.particles) {
        switch (kind) {
          case "rain":
            p.y += (700 + p.s * 300) * dt;
            p.x -= 120 * dt;
            ctx.strokeStyle = "rgba(170,190,230,0.45)";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x - 4, p.y + 14);
            ctx.stroke();
            break;
          case "embers":
          case "sparks":
            p.y -= (40 + p.s * 60) * dt;
            p.x += Math.sin(t * 2 + p.s * 10) * 20 * dt;
            ctx.fillStyle = kind === "embers" ? `rgba(255,${120 + p.c * 20},40,${0.5 + p.s * 0.5})` : `rgba(120,230,255,${0.4 + p.s * 0.5})`;
            ctx.fillRect(p.x, p.y, 2, 2);
            break;
          case "leaves":
          case "confetti":
            p.y += (30 + p.s * 40) * dt;
            p.x += Math.sin(t + p.s * 6) * 30 * dt - 10 * dt;
            ctx.fillStyle = kind === "leaves" ? ["#c86a2a", "#e8a82a", "#8a4a1a", "#6a8a2a", "#a83a1a"][p.c] : ["#ff3a6a", "#ffd23f", "#3affd8", "#7a5aff", "#ffffff"][p.c];
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(t * 2 + p.s * 6);
            ctx.fillRect(-3, -1.5, 6, 3);
            ctx.restore();
            break;
          case "dust":
          case "sand":
          case "ash":
            p.x += (kind === "sand" ? 160 : 20) * dt * (0.5 + p.s);
            p.y += Math.sin(t + p.s * 9) * 10 * dt + (kind === "ash" ? 20 * dt : 0);
            ctx.fillStyle = kind === "sand" ? "rgba(230,200,140,0.5)" : kind === "ash" ? "rgba(90,80,80,0.5)" : "rgba(220,210,190,0.25)";
            ctx.fillRect(p.x, p.y, 2 + p.s * 2, 2);
            break;
          case "fog":
            p.x += (10 + p.s * 15) * dt;
            ctx.fillStyle = "rgba(140,255,200,0.05)";
            ctx.beginPath();
            ctx.ellipse(p.x, H - 80 - p.s * 120, 220, 50, 0, 0, Math.PI * 2);
            ctx.fill();
            break;
          case "drips":
            p.y += (200 + p.s * 300) * dt;
            ctx.fillStyle = "rgba(10,6,14,0.8)";
            ctx.fillRect(p.x, p.y, 2, 6);
            break;
          case "motes":
            p.y += Math.sin(t + p.s * 8) * 12 * dt - 8 * dt;
            p.x += Math.cos(t * 0.7 + p.s * 5) * 12 * dt;
            ctx.fillStyle = p.c % 2 ? "rgba(200,122,255,0.6)" : "rgba(122,232,255,0.6)";
            ctx.fillRect(p.x, p.y, 2, 2);
            break;
          case "bubbles":
            p.y -= (30 + p.s * 40) * dt;
            ctx.strokeStyle = "rgba(160,255,240,0.35)";
            ctx.beginPath();
            ctx.arc(p.x + Math.sin(t + p.s * 9) * 4, p.y, 2 + p.s * 3, 0, Math.PI * 2);
            ctx.stroke();
            break;
        }
        if (p.y > H + 20) p.y = -20;
        if (p.y < -30) p.y = H + 10;
        if (p.x > W + 240) p.x = -200;
        if (p.x < -240) p.x = W + 200;
      }
      ctx.restore();
    }
  }

  // ---------------------------------------------------------------- level pieces
  const Art = {
    THEMES,
    Background,

    drawSolid(ctx, s, bg, t) {
      if (s.style === "none") return;
      const th = bg.theme;
      const x = s.x + (s.shakeX || 0);
      const y = s.y;
      const w = s.w;
      const h = Math.min(s.h, 1400);
      if (s.off && !s.fake) {
        if (s.phasePeriod) {
          ctx.strokeStyle = "rgba(200,140,255,0.35)";
          ctx.setLineDash([4, 4]);
          ctx.strokeRect(x, y, w, h);
          ctx.setLineDash([]);
        }
        return;
      }
      ctx.lineWidth = 2;
      ctx.strokeStyle = INK;
      switch (s.style) {
        case "ground":
        case "grass":
        case "marble": {
          const c = th.ground;
          ctx.fillStyle = c[1];
          ctx.fillRect(x, y, w, h);
          const top = s.style === "grass" ? "#4a8a3a" : s.style === "marble" ? "#e8e0d0" : c[0];
          ctx.fillStyle = top;
          ctx.fillRect(x, y, w, 14);
          ctx.fillStyle = "rgba(0,0,0,0.25)";
          ctx.fillRect(x, y + 14, w, 4);
          if (s.style === "grass") {
            ctx.fillStyle = "#5aa04a";
            for (let gx = x; gx < x + w; gx += 9) ctx.fillRect(gx, y - 3, 2, 4);
          } else if (s.style !== "marble" && th.road) {
            ctx.fillStyle = "rgba(255,255,255,0.12)";
            for (let lx = x - (x % 80); lx < x + w; lx += 80) ctx.fillRect(lx, y + 3, 2, 10);
            ctx.fillStyle = "#e8d84a";
            for (let lx = x - (x % 120) + 40; lx < x + w; lx += 120) ctx.fillRect(lx, y + 60, 50, 5);
          }
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + w, y);
          ctx.stroke();
          break;
        }
        case "building": {
          ctx.fillStyle = bg.pattern(ctx);
          ctx.fillRect(x, y, w, h);
          ctx.fillStyle = th.facade[1];
          ctx.fillRect(x - 4, y - 8, w + 8, 12);
          ctx.fillStyle = "rgba(0,0,0,0.25)";
          ctx.fillRect(x + w - 8, y, 8, h);
          ctx.strokeRect(x - 4, y - 8, w + 8, 12);
          ctx.strokeRect(x, y, w, h);
          break;
        }
        case "fakewall": {
          ctx.save();
          ctx.globalAlpha = s.revealed ? 0.25 : 1;
          ctx.fillStyle = bg.pattern(ctx);
          ctx.fillRect(x, y, w, h);
          ctx.restore();
          ctx.strokeStyle = "rgba(0,0,0,0.25)";
          ctx.beginPath();
          ctx.moveTo(x + w * 0.4, y + 20);
          ctx.lineTo(x + w * 0.6, y + 60);
          ctx.stroke();
          break;
        }
        case "cracked": {
          ctx.fillStyle = bg.pattern(ctx);
          ctx.fillRect(x, y, w, h);
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x + w * 0.5, y + 10);
          ctx.lineTo(x + w * 0.2, y + h * 0.35);
          ctx.lineTo(x + w * 0.7, y + h * 0.55);
          ctx.lineTo(x + w * 0.3, y + h * 0.85);
          ctx.moveTo(x + w * 0.7, y + h * 0.55);
          ctx.lineTo(x + w, y + h * 0.6);
          ctx.stroke();
          ctx.strokeRect(x, y, w, h);
          break;
        }
        case "ledge":
        case "catwalk":
        case "awning":
        case "fire":
        case "beam":
        case "display":
        case "branch":
        case "stage":
        case "goo":
        case "rift": {
          if (s.shimmer) ctx.globalAlpha = 0.75 + Math.sin(t * 9 + x) * 0.2;
          if (s.ghostly) ctx.globalAlpha = 0.6;
          if (s.blink) ctx.globalAlpha = Math.floor(t * 12) % 2 ? 0.3 : 1;
          const col = { catwalk: "#6a7280", awning: "#c8402a", fire: "#3a3a40", beam: th.ledge, display: "#e8e0d0", branch: "#6a4a2a", stage: "#8a3a8a", goo: "#141018", rift: "#7a4aff" }[s.style] || th.ledge;
          ctx.fillStyle = col;
          ctx.fillRect(x, y, w, h);
          if (s.style === "awning") {
            for (let k = 0; k < w; k += 20) {
              ctx.fillStyle = k % 40 ? "#f4f0e8" : "#c8402a";
              ctx.fillRect(x + k, y, 10, h);
            }
          } else if (s.style === "catwalk" || s.style === "fire") {
            ctx.strokeStyle = "rgba(255,255,255,0.25)";
            ctx.beginPath();
            for (let k = 6; k < w; k += 12) {
              ctx.moveTo(x + k, y + 2);
              ctx.lineTo(x + k, y + h - 2);
            }
            ctx.stroke();
            ctx.strokeStyle = INK;
          } else if (s.style === "goo") {
            ctx.fillStyle = "#050308";
            for (let k = 8; k < w; k += 22) {
              ctx.beginPath();
              ctx.ellipse(x + k, y + h, 4, 6 + Math.sin(t * 3 + k) * 3, 0, 0, Math.PI * 2);
              ctx.fill();
            }
          } else if (s.style === "rift") {
            ctx.fillStyle = "rgba(200,170,255,0.6)";
            ctx.fillRect(x, y, w, 3);
          }
          ctx.strokeRect(x, y, w, h);
          ctx.globalAlpha = 1;
          break;
        }
        case "car": {
          ctx.fillStyle = s.color || "#c8202a";
          SW.Draw.roundRect(ctx, x, y + 14, w, h - 20, 8);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(x + 24, y + 14);
          ctx.lineTo(x + 40, y);
          ctx.lineTo(x + w - 40, y);
          ctx.lineTo(x + w - 20, y + 14);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "rgba(170,220,255,0.7)";
          ctx.fillRect(x + 44, y + 3, w / 2 - 50, 10);
          ctx.fillRect(x + w / 2 + 4, y + 3, w / 2 - 46, 10);
          ctx.fillStyle = "#18181e";
          for (const wx of [x + 26, x + w - 26]) {
            ctx.beginPath();
            ctx.arc(wx, y + h - 6, 10, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = "#ffe9a0";
          ctx.fillRect(x + w - 6, y + 20, 5, 6);
          break;
        }
        case "crate":
        case "crateBig": {
          ctx.fillStyle = "#b8823a";
          ctx.fillRect(x, y, w, h);
          ctx.strokeStyle = "#7a5220";
          ctx.lineWidth = 3;
          ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
          ctx.beginPath();
          ctx.moveTo(x + 4, y + 4);
          ctx.lineTo(x + w - 4, y + h - 4);
          ctx.stroke();
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2;
          ctx.strokeRect(x, y, w, h);
          if (s.breakable && s.hp < s.maxHp) {
            ctx.beginPath();
            ctx.moveTo(x + w * 0.3, y);
            ctx.lineTo(x + w * 0.5, y + h * 0.5);
            ctx.lineTo(x + w * 0.4, y + h);
            ctx.stroke();
          }
          break;
        }
        case "container": {
          ctx.fillStyle = s.color || "#c8402a";
          ctx.fillRect(x, y, w, h);
          ctx.strokeStyle = U.shade(s.color || "#c8402a", -0.35);
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let k = 8; k < w; k += 10) {
            ctx.moveTo(x + k, y + 4);
            ctx.lineTo(x + k, y + h - 4);
          }
          ctx.stroke();
          ctx.strokeStyle = INK;
          ctx.strokeRect(x, y, w, h);
          break;
        }
        case "girder":
        case "metal":
        case "spire":
        case "platform": {
          ctx.fillStyle = s.style === "platform" ? "#8a8a80" : s.style === "spire" ? "#9aa2b0" : "#6a7280";
          ctx.fillRect(x, y, w, h);
          if (s.style === "girder") {
            ctx.strokeStyle = "rgba(0,0,0,0.35)";
            ctx.beginPath();
            for (let k = 0; k < w; k += h) {
              ctx.moveTo(x + k, y);
              ctx.lineTo(x + k + h, y + h);
            }
            ctx.stroke();
          }
          if (s.style === "platform") {
            ctx.fillStyle = "#e8d84a";
            ctx.fillRect(x, y, w, 6);
          }
          ctx.strokeStyle = INK;
          ctx.strokeRect(x, y, w, h);
          break;
        }
        case "ceiling":
        case "wall": {
          ctx.fillStyle = th.interior ? th.facade[1] : "#3a3a44";
          ctx.fillRect(x, y, w, h);
          ctx.fillStyle = "rgba(0,0,0,0.3)";
          ctx.fillRect(x, y + h - 8, w, 8);
          ctx.strokeRect(x, y, w, h);
          break;
        }
        case "trunk": {
          ctx.fillStyle = "#5a3a22";
          ctx.fillRect(x, y, w, h);
          ctx.strokeStyle = "rgba(0,0,0,0.3)";
          ctx.beginPath();
          for (let k = y + 20; k < y + h; k += 34) {
            ctx.moveTo(x + 8, k);
            ctx.lineTo(x + w - 10, k + 10);
          }
          ctx.stroke();
          ctx.strokeStyle = INK;
          ctx.strokeRect(x, y, w, h);
          ctx.fillStyle = "#2e5a2a";
          for (let k = 0; k < 5; k++) {
            ctx.beginPath();
            ctx.arc(x + w / 2 + Math.cos(k * 1.3) * 60, y - 20 + Math.sin(k * 2.1) * 26, 48, 0, Math.PI * 2);
            ctx.fill();
          }
          break;
        }
        case "gold": {
          ctx.fillStyle = "#e8b923";
          for (let k = 0; k < h; k += 20) {
            for (let j = 0; j < w; j += 30) {
              ctx.fillRect(x + j + (k % 40 ? 8 : 0), y + k, 26, 18);
              ctx.strokeRect(x + j + (k % 40 ? 8 : 0), y + k, 26, 18);
            }
          }
          break;
        }
        case "vaultdoor":
        case "gate": {
          ctx.fillStyle = s.style === "gate" ? "#5a6270" : "#a8a090";
          ctx.fillRect(x, y, w, h);
          ctx.strokeStyle = "rgba(0,0,0,0.4)";
          for (let k = y + 20; k < y + h; k += 30) {
            ctx.beginPath();
            ctx.moveTo(x, k);
            ctx.lineTo(x + w, k);
            ctx.stroke();
          }
          ctx.strokeStyle = INK;
          ctx.strokeRect(x, y, w, h);
          ctx.fillStyle = "#ff3a3a";
          ctx.beginPath();
          ctx.arc(x + w / 2, y + 30, 5, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case "crumble": {
          ctx.fillStyle = s.debris || "#8c7a64";
          ctx.fillRect(x, y, w, h);
          ctx.strokeStyle = "rgba(0,0,0,0.45)";
          ctx.beginPath();
          ctx.moveTo(x + w * 0.3, y);
          ctx.lineTo(x + w * 0.4, y + h);
          ctx.moveTo(x + w * 0.7, y);
          ctx.lineTo(x + w * 0.62, y + h);
          ctx.stroke();
          ctx.strokeStyle = INK;
          ctx.strokeRect(x, y, w, h);
          break;
        }
        default: {
          ctx.fillStyle = th.ledge;
          ctx.fillRect(x, y, w, h);
          ctx.strokeRect(x, y, w, h);
        }
      }
    },

    drawMover(ctx, m, bg, t) {
      const x = m.x;
      const y = m.y;
      ctx.lineWidth = 2;
      ctx.strokeStyle = INK;
      switch (m.style) {
        case "train": {
          ctx.fillStyle = "#c8ccd4";
          SW.Draw.roundRect(ctx, x, y, m.w, m.h, 10);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#2a5ac8";
          ctx.fillRect(x, y + m.h - 24, m.w, 8);
          ctx.fillStyle = "rgba(40,60,90,0.85)";
          for (let k = 20; k < m.w - 40; k += 60) ctx.fillRect(x + k, y + 14, 40, 26);
          ctx.fillStyle = "#ffe9a0";
          ctx.fillRect(x + m.w - 8, y + 30, 6, 10);
          ctx.fillStyle = "#18181e";
          for (let k = 30; k < m.w; k += 110) {
            ctx.beginPath();
            ctx.arc(x + k, y + m.h, 9, 0, Math.PI * 2);
            ctx.fill();
          }
          break;
        }
        case "crusher": {
          ctx.fillStyle = "#5a6270";
          ctx.fillRect(x, y, m.w, m.h);
          ctx.strokeRect(x, y, m.w, m.h);
          ctx.fillStyle = "#ffd23f";
          for (let k = 0; k < m.w; k += 20) {
            ctx.beginPath();
            ctx.moveTo(x + k, y + m.h);
            ctx.lineTo(x + k + 10, y + m.h - 12);
            ctx.lineTo(x + k + 20, y + m.h);
            ctx.fill();
          }
          ctx.fillStyle = "#3a4048";
          ctx.fillRect(x + m.w / 2 - 8, y - 600, 16, 600);
          break;
        }
        case "gondola": {
          ctx.strokeStyle = "#6a6a72";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x + m.w / 2, y);
          ctx.lineTo(x + m.w / 2, y - 20);
          ctx.stroke();
          ctx.fillStyle = ["#e8344a", "#ffd23f", "#2a8ae0", "#3ac85a", "#c85aff", "#ff8a2a"][Math.round(m.phase * 0.95) % 6];
          SW.Draw.roundRect(ctx, x, y, m.w, m.h + 14, 6);
          ctx.fill();
          ctx.strokeStyle = INK;
          ctx.stroke();
          break;
        }
        case "cart": {
          ctx.fillStyle = "#e8344a";
          SW.Draw.roundRect(ctx, x, y, m.w, m.h + 16, 6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#18181e";
          ctx.beginPath();
          ctx.arc(x + 20, y + m.h + 16, 6, 0, Math.PI * 2);
          ctx.arc(x + m.w - 20, y + m.h + 16, 6, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case "crate": {
          ctx.strokeStyle = "#3a3a40";
          ctx.beginPath();
          ctx.moveTo(x + m.w / 2, y);
          ctx.lineTo(x + m.w / 2, y - 400);
          ctx.stroke();
          ctx.fillStyle = "#b8823a";
          ctx.fillRect(x, y, m.w, m.h + 30);
          ctx.strokeStyle = INK;
          ctx.strokeRect(x, y, m.w, m.h + 30);
          break;
        }
        default: {
          ctx.fillStyle = bg.theme.ledge;
          ctx.fillRect(x, y, m.w, m.h);
          ctx.fillStyle = "rgba(255,255,255,0.3)";
          ctx.fillRect(x, y, m.w, 3);
          ctx.strokeRect(x, y, m.w, m.h);
          ctx.fillStyle = "rgba(255,210,63,0.9)";
          ctx.fillRect(x + m.w / 2 - 10, y + m.h - 4, 20, 3);
        }
      }
    },

    drawAnchor(ctx, a, t, camY) {
      ctx.save();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      const k = a.kind;
      // a support running up out of view for floating anchors
      if (k !== "branch" && k !== "ledge" && k !== "tower") {
        ctx.strokeStyle = k === "hook" ? "#3a3a40" : "rgba(40,40,50,0.8)";
        ctx.lineWidth = k === "hook" ? 3 : 2;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y - 8);
        ctx.lineTo(a.x, Math.min(a.y - 40, camY - 10));
        ctx.stroke();
      }
      switch (k) {
        case "hook":
          ctx.strokeStyle = "#e8a82a";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(a.x, a.y + 6, 8, -Math.PI * 0.2, Math.PI * 1.1);
          ctx.stroke();
          break;
        case "chandelier":
          ctx.fillStyle = "#e8c860";
          ctx.beginPath();
          ctx.moveTo(a.x - 22, a.y);
          ctx.lineTo(a.x + 22, a.y);
          ctx.lineTo(a.x + 10, a.y + 14);
          ctx.lineTo(a.x - 10, a.y + 14);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#fff6c0";
          for (const dx of [-18, 0, 18]) {
            ctx.beginPath();
            ctx.arc(a.x + dx, a.y - 4, 3, 0, Math.PI * 2);
            ctx.fill();
          }
          break;
        case "branch":
          ctx.fillStyle = "#5a3a22";
          ctx.beginPath();
          ctx.ellipse(a.x, a.y, 16, 6, 0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#3a6a2a";
          ctx.beginPath();
          ctx.arc(a.x - 10, a.y - 14, 18, 0, Math.PI * 2);
          ctx.arc(a.x + 14, a.y - 10, 16, 0, Math.PI * 2);
          ctx.fill();
          break;
        case "ledge":
          ctx.fillStyle = "#8a8a92";
          ctx.fillRect(a.x - 14, a.y - 4, 28, 10);
          ctx.strokeRect(a.x - 14, a.y - 4, 28, 10);
          ctx.fillStyle = "#c8202a";
          ctx.beginPath();
          ctx.moveTo(a.x, a.y - 4);
          ctx.lineTo(a.x, a.y - 40);
          ctx.stroke();
          ctx.fillRect(a.x, a.y - 40, 22, 14);
          break;
        case "tower":
          ctx.strokeStyle = "#6a6a72";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(a.x, a.y + 70);
          ctx.stroke();
          ctx.fillStyle = Math.sin(t * 4) > 0 ? "#ff3030" : "#7a1010";
          ctx.beginPath();
          ctx.arc(a.x, a.y - 2, 4, 0, Math.PI * 2);
          ctx.fill();
          break;
        case "rift":
          ctx.fillStyle = "#c87aff";
          ctx.beginPath();
          ctx.moveTo(a.x, a.y - 12);
          ctx.lineTo(a.x + 8, a.y);
          ctx.lineTo(a.x, a.y + 12);
          ctx.lineTo(a.x - 8, a.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          break;
        case "spot":
        case "lights":
          ctx.fillStyle = "#3a3a44";
          ctx.fillRect(a.x - 10, a.y - 6, 20, 12);
          ctx.strokeRect(a.x - 10, a.y - 6, 20, 12);
          ctx.fillStyle = k === "lights" ? U.pick(["#ffd23f", "#ff3a6a"]) : "#fff6c0";
          ctx.beginPath();
          ctx.arc(a.x, a.y + 6, 4, 0, Math.PI * 2);
          ctx.fill();
          break;
        default:
          ctx.fillStyle = "#9aa2b0";
          ctx.beginPath();
          ctx.arc(a.x, a.y, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#3a3a44";
          ctx.beginPath();
          ctx.arc(a.x, a.y, 3, 0, Math.PI * 2);
          ctx.fill();
      }
      ctx.restore();
    },

    // Hazards. active: currently harmful; warn: about to be.
    drawHazard(ctx, hz, t, cam) {
      const { x, y, w, h } = hz;
      const active = hz.active !== false;
      const warn = hz.warning;
      ctx.save();
      switch (hz.kind) {
        case "traffic": {
          const g = ctx.createLinearGradient(0, y, 0, y + 200);
          g.addColorStop(0, "#1a1a24");
          g.addColorStop(1, "#050508");
          ctx.fillStyle = g;
          ctx.fillRect(x, y, w, h);
          for (let k = 0; k < w; k += 90) {
            const cx = x + ((k + t * 160) % w);
            ctx.fillStyle = k % 180 ? "#ffe9a0" : "#ff3030";
            ctx.fillRect(cx, y + 60, 6, 3);
          }
          break;
        }
        case "water":
        case "chem":
        case "goo":
        case "energy":
        case "sand":
        case "rail":
        case "void": {
          if (hz.pit) {
            const col = { water: ["#2a6ac8", "#0a1a40"], chem: ["#5aff6a", "#0a3a14"], goo: ["#1a1020", "#050308"], energy: ["#a86aff", "#14082a"], sand: ["#d8b878", "#5a4220"], rail: ["#3a3434", "#0a0808"], void: ["#14101e", "#020204"] }[hz.kind];
            const g = ctx.createLinearGradient(0, y, 0, y + 200);
            g.addColorStop(0, col[0]);
            g.addColorStop(1, col[1]);
            ctx.fillStyle = g;
            ctx.fillRect(x, y, w, h);
            ctx.strokeStyle = U.rgba("#ffffff", 0.35);
            ctx.lineWidth = 2;
            ctx.beginPath();
            for (let k = 0; k <= w; k += 20) ctx.lineTo(x + k, y + Math.sin(k * 0.05 + t * 3) * 4);
            ctx.stroke();
            break;
          }
          if (hz.kind === "rail") {
            ctx.fillStyle = "#4a4448";
            ctx.fillRect(x, y, w, h);
            ctx.fillStyle = active ? "#9ff3ff" : warn ? "#ffe94a" : "#6a6468";
            ctx.fillRect(x, y, w, 3);
            if (active && Math.random() < 0.4) SW.FX.spark(x + Math.random() * w, y, "#9ff3ff", 1, 100);
          } else if (hz.kind === "sand") {
            ctx.fillStyle = "#b89458";
            ctx.beginPath();
            ctx.ellipse(x + w / 2, y + h / 2, w / 2, h, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = "rgba(90,60,20,0.5)";
            ctx.beginPath();
            ctx.ellipse(x + w / 2, y + h / 2, w / 3 + Math.sin(t * 3) * 4, h * 0.6, 0, 0, Math.PI * 2);
            ctx.stroke();
          } else if (hz.kind === "goo") {
            ctx.fillStyle = "#0a0610";
            ctx.beginPath();
            for (let k = 0; k <= w; k += 10) ctx.lineTo(x + k, y + Math.sin(k * 0.3 + t * 4) * 3);
            ctx.lineTo(x + w, y + h);
            ctx.lineTo(x, y + h);
            ctx.fill();
          }
          break;
        }
        case "fire":
        case "steam": {
          const on = active || warn;
          if (hz.jet) {
            ctx.fillStyle = "#3a3a40";
            ctx.fillRect(x - 6, y + h - 10, w + 12, 10);
          }
          if (on) {
            const k = active ? 1 : 0.3;
            for (let i = 0; i < 6; i++) {
              const fx = x + (i + 0.5) * (w / 6);
              const fh = (hz.jet ? h : h + 10) * k * (0.7 + 0.3 * Math.sin(t * 15 + i));
              ctx.fillStyle = hz.kind === "fire" ? (i % 2 ? "rgba(255,200,60,0.85)" : "rgba(255,100,20,0.8)") : "rgba(230,240,255,0.6)";
              ctx.beginPath();
              ctx.moveTo(fx - w / 10, y + h);
              ctx.quadraticCurveTo(fx - w / 8, y + h - fh * 0.6, fx, y + h - fh);
              ctx.quadraticCurveTo(fx + w / 8, y + h - fh * 0.6, fx + w / 10, y + h);
              ctx.fill();
            }
          }
          break;
        }
        case "shock": {
          ctx.fillStyle = "#2a2a34";
          ctx.fillRect(x, y, w, h);
          ctx.fillStyle = active ? "#9ff3ff" : warn ? (Math.floor(t * 10) % 2 ? "#ffe94a" : "#3a3a44") : "#3a3a44";
          ctx.fillRect(x, y, w, 3);
          if (active) {
            ctx.strokeStyle = "#e8fbff";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            for (let k = 0; k < w; k += 14) {
              ctx.moveTo(x + k, y);
              ctx.lineTo(x + k + 6, y - 10 - Math.random() * 14);
              ctx.lineTo(x + k + 12, y);
            }
            ctx.stroke();
          }
          break;
        }
        case "laser": {
          ctx.fillStyle = "#3a3a44";
          ctx.fillRect(x - 6, y - 4, w + 12, 10);
          ctx.fillRect(x - 6, y + h - 6, w + 12, 10);
          if (active) {
            ctx.fillStyle = "rgba(255,40,40,0.85)";
            ctx.fillRect(x + w / 2 - 2, y, 4, h);
            ctx.fillStyle = "rgba(255,120,120,0.3)";
            ctx.fillRect(x - 2, y, w + 4, h);
          } else if (warn) {
            ctx.fillStyle = "rgba(255,40,40,0.25)";
            ctx.fillRect(x + w / 2 - 1, y, 2, h);
          }
          break;
        }
        case "spikes":
        case "snare": {
          if (hz.trap && !hz.sprung) {
            ctx.fillStyle = "#6a8a3a";
            for (let k = 0; k < w; k += 8) ctx.fillRect(x + k, y + h - 6, 6, 6);
            break;
          }
          if (hz.kind === "spikes") {
            ctx.fillStyle = warn && !active ? "rgba(220,220,230,0.4)" : "#d8dce4";
            ctx.strokeStyle = INK;
            ctx.lineWidth = 1.5;
            for (let k = 0; k < w; k += 12) {
              ctx.beginPath();
              ctx.moveTo(x + k, y + h);
              ctx.lineTo(x + k + 6, y);
              ctx.lineTo(x + k + 12, y + h);
              ctx.fill();
              ctx.stroke();
            }
          } else {
            ctx.strokeStyle = "#a88a5a";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2 + 2, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          break;
        }
        case "log": {
          const p = hz.pendulum;
          ctx.strokeStyle = "#8a7a5a";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(p.ax, p.ay);
          ctx.lineTo(x + w / 2, y + h / 2);
          ctx.stroke();
          ctx.fillStyle = "#6a4a2a";
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(x + w / 2, y + h / 2, w * 0.9, h / 2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          break;
        }
        case "mist":
        case "gas":
        case "acid": {
          const col = hz.kind === "mist" ? [120, 255, 200] : hz.kind === "gas" ? [160, 230, 110] : [150, 255, 60];
          const a = active ? 0.55 : 0.2;
          ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${a})`;
          if (hz.kind === "acid") {
            ctx.beginPath();
            ctx.ellipse(x + w / 2, y + h - 2, w / 2, 5, 0, 0, Math.PI * 2);
            ctx.fill();
          } else {
            for (let k = 0; k < 4; k++) {
              ctx.beginPath();
              ctx.ellipse(x + (k + 0.5) * (w / 4) + Math.sin(t * 2 + k) * 6, y + h - 10 - (hz.kind === "gas" ? 20 : 0), w / 5, hz.kind === "gas" ? 30 : 14, 0, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          break;
        }
        default: {
          ctx.fillStyle = active ? "rgba(255,60,60,0.5)" : "rgba(255,60,60,0.15)";
          ctx.fillRect(x, y, w, h);
        }
      }
      ctx.restore();
    },

    drawProp(ctx, p, t, world) {
      ctx.save();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      switch (p.kind) {
        case "exit": {
          // police van at the extraction point
          ctx.fillStyle = "#f2f2f6";
          SW.Draw.roundRect(ctx, p.x - 70, p.y - 70, 140, 60, 8);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#1a3a8a";
          ctx.fillRect(p.x - 70, p.y - 44, 140, 12);
          ctx.fillStyle = "#18181e";
          ctx.beginPath();
          ctx.arc(p.x - 40, p.y - 8, 12, 0, Math.PI * 2);
          ctx.arc(p.x + 40, p.y - 8, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = Math.floor(t * 4) % 2 ? "#ff3030" : "#3060ff";
          ctx.fillRect(p.x - 14, p.y - 80, 28, 10);
          SW.Draw.text(ctx, "NYPD", p.x, p.y - 22, { size: 12, color: "#1a3a8a", align: "center", stroke: false });
          SW.Draw.text(ctx, "EXTRACTION", p.x, p.y - 104 + Math.sin(t * 3) * 3, { size: 15, color: "#ffd23f", align: "center" });
          break;
        }
        case "valve":
        case "rod":
        case "emitter": {
          const ready = p.cd <= 0;
          if (p.kind === "valve") {
            ctx.fillStyle = "#4a6a8a";
            ctx.fillRect(p.x - 10, p.y - 90, 20, 90);
            ctx.strokeRect(p.x - 10, p.y - 90, 20, 90);
            ctx.fillStyle = ready ? "#ff3a3a" : "#7a3a3a";
            ctx.beginPath();
            ctx.arc(p.x, p.y - 60, 14, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            if (p.spray > 0) {
              p.spray -= 1 / 60;
              for (let i = 0; i < 6; i++) SW.FX.add("dot", p.x, p.y - 80, U.rand(-260, 260), U.rand(-300, -100), 0.6, 3, "#6ac8ff", { g: 900 });
            }
          } else if (p.kind === "rod") {
            ctx.fillStyle = "#9aa2b0";
            ctx.fillRect(p.x - 4, p.y - 120, 8, 120);
            ctx.strokeRect(p.x - 4, p.y - 120, 8, 120);
            ctx.fillStyle = ready ? "#ffe94a" : "#6a6a50";
            ctx.beginPath();
            ctx.arc(p.x, p.y - 124, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          } else {
            ctx.fillStyle = "#3a3a44";
            SW.Draw.roundRect(ctx, p.x - 22, p.y - 70, 44, 70, 6);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = ready ? "#9adfff" : "#4a5a6a";
            ctx.beginPath();
            ctx.arc(p.x, p.y - 46, 14, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          if (ready && world && Math.abs(world.player.cx - p.x) < 70) SW.Draw.text(ctx, "E", p.x, p.y - (p.kind === "rod" ? 150 : 110), { size: 18, color: "#ffd23f", align: "center" });
          break;
        }
        case "lever": {
          ctx.fillStyle = "#5a5a64";
          ctx.fillRect(p.x - 14, p.y - 10, 28, 10);
          ctx.strokeRect(p.x - 14, p.y - 10, 28, 10);
          ctx.strokeStyle = INK;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - 8);
          ctx.lineTo(p.x + (p.used ? 16 : -16), p.y - 36);
          ctx.stroke();
          ctx.fillStyle = p.used ? "#3ac85a" : "#ff3a3a";
          ctx.beginPath();
          ctx.arc(p.x + (p.used ? 16 : -16), p.y - 36, 6, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case "webswitch": {
          ctx.fillStyle = "#3a3a44";
          ctx.fillRect(p.x - 18, p.y - 18, 36, 36);
          ctx.strokeRect(p.x - 18, p.y - 18, 36, 36);
          ctx.fillStyle = p.used ? "#3ac85a" : Math.floor(t * 3) % 2 ? "#ff3a3a" : "#ffd23f";
          ctx.beginPath();
          ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
          ctx.fill();
          if (p.used) SW.Draw.web(ctx, p.x, p.y, 16, "rgba(255,255,255,0.9)", 6, 2, 1);
          break;
        }
        case "camera": {
          const ang = Math.PI / 2 + Math.sin(t * p.sweep) * 0.7;
          p.ang = ang;
          ctx.fillStyle = p.alarmed ? "rgba(255,40,40,0.25)" : "rgba(255,240,150,0.16)";
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.arc(p.x, p.y, p.range, ang - 0.28, ang + 0.28);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "#5a5a64";
          ctx.fillRect(p.x - 12, p.y - 8, 24, 14);
          ctx.strokeRect(p.x - 12, p.y - 8, 24, 14);
          ctx.fillStyle = "#ff3030";
          ctx.fillRect(p.x + 6, p.y - 4, 4, 4);
          break;
        }
        case "portal": {
          for (let k = 0; k < 4; k++) {
            ctx.strokeStyle = U.rgba(k % 2 ? "#c87aff" : "#7ae8ff", 0.8 - k * 0.15);
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.ellipse(p.x, p.y, 18 + k * 6 + Math.sin(t * 4 + k) * 2, 34 + k * 6, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.fillStyle = "rgba(20,10,40,0.7)";
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, 16, 32, 0, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case "trainSign": {
          ctx.fillStyle = "#1a1a1e";
          ctx.fillRect(p.x - 40, p.y - 160, 80, 30);
          ctx.strokeRect(p.x - 40, p.y - 160, 80, 30);
          SW.Draw.text(ctx, "⚠ TRAINS", p.x, p.y - 140, { size: 13, color: "#ffd23f", align: "center", stroke: false });
          break;
        }
      }
      ctx.restore();
    },

    drawDecor(ctx, d, t) {
      ctx.save();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      switch (d.kind) {
        case "sign":
          ctx.fillStyle = "#3a3a44";
          ctx.fillRect(d.x - 3, d.y - 110, 6, 110);
          ctx.fillStyle = "#2a8a4a";
          ctx.fillRect(d.x - 50, d.y - 120, 100, 24);
          ctx.strokeRect(d.x - 50, d.y - 120, 100, 24);
          SW.Draw.text(ctx, d.text || "5TH AVE", d.x, d.y - 103, { size: 11, color: "#ffffff", align: "center", stroke: false });
          break;
        case "antenna":
          ctx.strokeStyle = "#6a6a72";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x, d.y - 90);
          ctx.moveTo(d.x - 14, d.y - 60);
          ctx.lineTo(d.x + 14, d.y - 60);
          ctx.stroke();
          ctx.fillStyle = Math.sin(t * 3) > 0 ? "#ff3030" : "#5a1010";
          ctx.beginPath();
          ctx.arc(d.x, d.y - 92, 4, 0, Math.PI * 2);
          ctx.fill();
          break;
        case "wheel": {
          ctx.strokeStyle = "#e8e0d0";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.lineWidth = 2;
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2 + (t / 14) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(d.x, d.y);
            ctx.lineTo(d.x + Math.cos(a) * d.r, d.y + Math.sin(a) * d.r);
            ctx.stroke();
            ctx.fillStyle = ["#ff3a6a", "#ffd23f", "#3affd8"][i % 3];
            ctx.beginPath();
            ctx.arc(d.x + Math.cos(a) * d.r, d.y + Math.sin(a) * d.r, 3, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.strokeStyle = "#a8a090";
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(d.x - 80, GY);
          ctx.lineTo(d.x, d.y);
          ctx.lineTo(d.x + 80, GY);
          ctx.stroke();
          break;
        }
        case "pylon":
          ctx.strokeStyle = "#4a4a58";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(d.x - 30, d.y);
          ctx.lineTo(d.x, d.y - 420);
          ctx.lineTo(d.x + 30, d.y);
          ctx.moveTo(d.x - 40, d.y - 380);
          ctx.lineTo(d.x + 40, d.y - 380);
          ctx.stroke();
          break;
      }
      ctx.restore();
    },
  };

  SW.LevelArt = Art;
  SW.THEMES = THEMES;
})(window.SW);
