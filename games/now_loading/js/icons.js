/*
 * A unique code-drawn icon for every mini-game, painted once to a 128px canvas and cached
 * as an image URL for the game grid, intro card and results screen.
 */
import { GAMES } from "./registry.js";
import {
  TAU, circle, fillRR, rr, poly, star, line, text, pixelText, spinner, ringSpinner, hourglass, wifi, fileIcon, folderIcon,
  cursor, virus, skull, face, progressBar, shape, bevel, burstShape, hsl,
} from "./draw.js";

const S = 128;
const cache = new Map();

const P = {
  "99-forever": (c) => {
    bevel(c, 14, 36, 100, 56);
    c.fillStyle = "#0a1f8f";
    c.fillRect(18, 40, 92, 12);
    c.fillStyle = "#fff";
    c.fillRect(22, 66, 84, 14);
    for (let i = 0; i < 9; i++) {
      c.fillStyle = "#0a1f8f";
      c.fillRect(24 + i * 9, 68, 7, 10);
    }
    text(c, "99%", 64, 106, { size: 22, color: "#fff", stroke: "#000" });
  },
  "bar-balancer": (c) => {
    fillRR(c, 16, 58, 96, 14, 7, "#d9d3c7");
    fillRR(c, 44, 56, 36, 18, 9, "#6fcf97");
    c.fillStyle = "#222";
    c.fillRect(60, 44, 6, 40);
    poly(c, 63, 96, 10, 3);
    c.fillStyle = "#e07a5f";
    c.fill();
  },
  "progress-panic": (c) => {
    ["#4df0a0", "#ff3b3b", "#4df0a0", "#ffe14d"].forEach((col, i) => progressBar(c, 18, 26 + i * 20, 92, 12, [0.7, 0.4, 0.85, 0.55][i], { fill: col, track: "rgba(0,0,0,0.25)" }));
    text(c, "!", 108, 48, { size: 28, color: "#fff", stroke: "#c00" });
  },
  "bar-jumper": (c) => {
    c.fillStyle = "#3be37f";
    c.fillRect(8, 88, 46, 14);
    c.fillRect(72, 88, 48, 14);
    c.fillStyle = "#ffe14d";
    c.fillRect(54, 40, 16, 16);
    c.fillStyle = "#000";
    c.fillRect(64, 44, 3, 3);
    c.fillStyle = "#ff5a5a";
    c.fillRect(54, 56, 16, 10);
    c.fillStyle = "#fff";
    c.fillRect(56, 66, 4, 6);
    c.fillRect(64, 66, 4, 6);
  },
  "fake-progress": (c) => {
    progressBar(c, 14, 50, 100, 20, 0.62, { grad: ["#ff2bd6", "#00f0ff"], track: "#220833" });
    c.fillStyle = "rgba(0,240,255,0.5)";
    c.fillRect(30, 48, 60, 4);
    text(c, "73%?", 64, 94, { size: 22, color: "#fff", font: "mono" });
  },
  "spinner-survivor": (c) => {
    c.strokeStyle = "#00e5ff";
    c.lineWidth = 5;
    c.strokeRect(14, 14, 100, 100);
    line(c, 14, 50, 74, 50, "#00e5ff", 5);
    line(c, 54, 82, 114, 82, "#00e5ff", 5);
    spinner(c, 34, 98, 12, 0, { color: "#ff3df0", spokes: 8, angle: 0.3 });
    text(c, "%", 90, 32, { size: 22, color: "#ffe14d" });
  },
  "spin-cycle": (c) => {
    circle(c, 64, 64, 44, "#fff", "#333", 5);
    circle(c, 64, 64, 32, "#7ad3ff");
    spinner(c, 64, 64, 24, 0, { color: "#fff", spokes: 6, angle: 0.4 });
    c.beginPath();
    c.arc(64, 64, 52, -2.6, -0.6);
    c.strokeStyle = "#e63946";
    c.lineWidth = 6;
    c.stroke();
  },
  "spinner-smash": (c) => {
    burstShape(c, 64, 64, 54, 12, "#ffe14d");
    c.save();
    c.translate(64, 64);
    for (let i = 0; i < 3; i++) {
      c.rotate(TAU / 3);
      fillRR(c, 0, -6, 44, 12, 6, "#ff3b3b", "#000", 3);
    }
    c.restore();
    circle(c, 64, 64, 14, "#000");
  },
  "spinning-circus": (c) => {
    [32, 64, 96].forEach((x, i) => {
      line(c, x, 116, x, 50, "#fdf0d5", 4);
      c.save();
      c.translate(x, 46);
      c.scale(1, 0.35);
      circle(c, 0, 0, 18, ["#ffd166", "#06d6a0", "#118ab2"][i], "#000", 4);
      c.restore();
    });
    star(c, 64, 20, 10);
    c.fillStyle = "#ffe14d";
    c.fill();
  },
  "spin-download": (c) => {
    for (let i = 0; i < 8; i++) {
      c.beginPath();
      c.moveTo(64, 68);
      c.arc(64, 68, 46, (i / 8) * TAU, ((i + 1) / 8) * TAU);
      c.fillStyle = i === 3 ? "#ff3b6b" : i % 2 ? "#00ffd5" : "#00a0b0";
      c.fill();
    }
    circle(c, 64, 68, 12, "#001a33", "#00ffd5", 3);
    poly(c, 64, 16, 10, 3, Math.PI);
    c.fillStyle = "#fff";
    c.fill();
  },
  "dot-catcher": (c) => {
    [[34, 40, "#ff6b6b", 1], [80, 34, "#ffd93d", 2], [56, 78, "#6bcb77", 3], [96, 88, "#4d96ff", 4]].forEach(([x, y, col, n]) => {
      circle(c, x, y, 16, col, "#fff", 3);
      text(c, n, x, y + 1, { size: 16, color: "#fff", stroke: "#0006" });
    });
  },
  "dot-domino": (c) => {
    const pts = [[24, 30], [64, 52], [100, 28], [92, 96], [36, 98]];
    c.strokeStyle = "#222";
    c.lineWidth = 4;
    c.beginPath();
    pts.forEach(([x, y], i) => c[i ? "lineTo" : "moveTo"](x, y));
    c.stroke();
    const sh = ["circle", "circle", "square", "square", "triangle"];
    const col = ["#e63946", "#457b9d", "#457b9d", "#2a9d8f", "#2a9d8f"];
    pts.forEach(([x, y], i) => shape(c, sh[i], x, y, 11, col[i], "#222", 2));
  },
  "dot-escape": (c) => {
    fillRR(c, 12, 14, 104, 78, 8, "#111", "#ddd", 5);
    c.fillStyle = "#555";
    c.fillRect(54, 94, 20, 12);
    c.fillRect(38, 104, 52, 8);
    c.fillStyle = "#8338ec";
    c.fillRect(22, 66, 84, 6);
    [36, 52, 68].forEach((x) => circle(c, x, 58, 6, "#fff"));
    fillRR(c, 92, 40, 16, 26, 3, "#ffe14d");
  },
  "dot-detective": (c) => {
    circle(c, 52, 52, 28, null, "#e9d8a6", 7);
    line(c, 72, 72, 104, 104, "#e9d8a6", 10);
    [[42, 48], [54, 44], [60, 58]].forEach(([x, y], i) => circle(c, x, y, 5, i === 1 ? "#ffe14d" : "#a67c52"));
  },
  "dot-storm": (c) => {
    for (let i = 0; i < 9; i++) circle(c, 14 + ((i * 37) % 100), 14 + ((i * 23) % 60), 6, i % 3 ? "#ff00aa" : "#00f0ff");
    star(c, 40, 70, 9, 8, 0.4);
    c.fillStyle = "#ff3b3b";
    c.fill();
    fillRR(c, 34, 100, 60, 12, 6, "#fff");
  },
  "download-dash": (c) => {
    for (let i = 5; i > 0; i--) circle(c, 64, 64, i * 11, null, `rgba(0,180,216,${0.2 + i * 0.12})`, 3);
    poly(c, 64, 70, 16, 3, Math.PI);
    c.fillStyle = "#fff";
    c.fill();
    c.fillRect(58, 40, 12, 20);
  },
  "install-disaster": (c) => {
    bevel(c, 12, 16, 104, 96);
    [0, 1, 2].forEach((i) => {
      bevel(c, 22, 32 + i * 22, 14, 14, true, "#fff");
      if (i) text(c, "✓", 29, 39 + i * 22, { size: 14, color: "#000", font: "sora" });
      c.fillStyle = "#000";
      c.fillRect(42, 37 + i * 22, 56 - i * 8, 4);
    });
    bevel(c, 72, 92, 36, 14);
  },
  "disk-panic": (c) => {
    fillRR(c, 16, 26, 96, 76, 10, "#7678ed", "#fff", 3);
    progressBar(c, 26, 80, 76, 12, 0.97, { fill: "#ff3b3b", track: "#2b2b6b" });
    fileIcon(c, 48, 50, 30, "#fff");
    folderIcon(c, 84, 52, 30);
  },
  "download-defender": (c) => {
    progressBar(c, 12, 104, 104, 12, 0.6, { fill: "#4df0a0", track: "#331a55" });
    virus(c, 40, 34, 10, 0, "#ff3b6b");
    virus(c, 88, 52, 8, 1, "#ffb000");
    line(c, 64, 92, 64, 62, "#e0aaff", 4);
    poly(c, 64, 94, 10, 3);
    c.fillStyle = "#fff";
    c.fill();
  },
  "update-or-else": (c) => {
    ringSpinner(c, 64, 52, 26, 0.3, "#fff", 6);
    text(c, "UPDATE", 64, 98, { size: 18, color: "#fff", font: "sora" });
  },
  "buffering-bounce": (c) => {
    fillRR(c, 16, 98, 40, 8, 4, "#ff70a6");
    fillRR(c, 70, 70, 40, 8, 4, "#70d6ff");
    fillRR(c, 30, 40, 40, 8, 4, "#ffd670");
    ringSpinner(c, 86, 40, 14, 0.2, "#fff", 5, "rgba(255,255,255,0.3)");
  },
  "glitch-hunter": (c) => {
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const bad = (x * 7 + y * 3) % 5 === 0 || (x > 3 && y > 4);
      c.fillStyle = bad ? ["#ff00aa", "#00ff9c", "#ffe600"][(x + y) % 3] : "#1b1b1b";
      c.fillRect(16 + x * 12, 16 + y * 12, 11, 11);
    }
  },
  "pixel-repair": (c) => {
    const heart = ["01100110", "11111111", "11111111", "11111111", "01111110", "00111100", "00011000"];
    heart.forEach((row, y) => [...row].forEach((v, x) => {
      if (v === "1" && !(x === 5 && y === 2) && !(x === 2 && y === 4)) {
        c.fillStyle = "#e76f51";
        c.fillRect(16 + x * 12, 24 + y * 12, 11, 11);
      } else if (v === "1") {
        c.strokeStyle = "#e9c46a";
        c.lineWidth = 2;
        c.strokeRect(17 + x * 12, 25 + y * 12, 9, 9);
      }
    }));
  },
  "connection-lost": (c) => {
    c.strokeStyle = "#1b98e0";
    c.lineWidth = 10;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(16, 40);
    c.lineTo(64, 40);
    c.lineTo(64, 88);
    c.moveTo(78, 88);
    c.lineTo(112, 88);
    c.stroke();
    text(c, "⚡", 72, 74, { size: 22, color: "#ffe14d", font: "sora" });
  },
  "glitch-world": (c) => {
    c.fillStyle = "#e94560";
    c.fillRect(10, 92, 40, 10);
    c.fillStyle = "#0f3460";
    c.fillRect(70, 70, 46, 10);
    c.fillStyle = "rgba(0,240,255,0.8)";
    c.fillRect(74, 66, 46, 4);
    c.fillStyle = "#fff";
    c.fillRect(24, 64, 14, 22);
    c.fillStyle = "#ff2bd6";
    c.fillRect(20, 64, 14, 6);
    text(c, "⇅", 96, 34, { size: 30, color: "#00f0ff", font: "sora" });
  },
  "wifi-warrior": (c) => {
    wifi(c, 64, 84, 70, 3, "#48cae4", "#123");
    c.fillStyle = "#fff";
    c.fillRect(30, 96, 68, 14);
    circle(c, 40, 103, 3, "#4df0a0");
    circle(c, 52, 103, 3, "#4df0a0");
  },
  "ping-pong": (c) => {
    c.fillStyle = "#33ff33";
    c.fillRect(16, 34, 8, 40);
    c.fillRect(104, 56, 8, 40);
    c.fillRect(58, 52, 10, 10);
    for (let y = 10; y < 120; y += 14) c.fillRect(63, y, 2, 7);
    pixelText(c, "PING", 64, 110, 3, "#33ff33");
  },
  "server-overload": (c) => {
    [0, 1, 2].forEach((i) => {
      fillRR(c, 22, 22 + i * 30, 84, 24, 5, "#e9f5f2", "#1d3557", 2);
      circle(c, 34, 34 + i * 30, 4, i === 2 ? "#ff3b3b" : "#2a9d8f");
      c.fillStyle = "#1d3557";
      c.fillRect(46, 32 + i * 30, 50, 4);
    });
    text(c, "!!!", 64, 116, { size: 16, color: "#ffe14d" });
  },
  "packet-racer": (c) => {
    c.fillStyle = "#ff6ec7";
    c.beginPath();
    c.moveTo(56, 40);
    c.lineTo(72, 40);
    c.lineTo(120, 120);
    c.lineTo(8, 120);
    c.closePath();
    c.fill();
    c.fillStyle = "#2b1055";
    for (let i = 0; i < 4; i++) c.fillRect(62, 50 + i * 18, 4, 8 + i * 2);
    circle(c, 64, 26, 16, "#ffe14d");
    fillRR(c, 50, 92, 28, 16, 4, "#00f0ff", "#fff", 2);
  },
  "router-reset": (c) => {
    fillRR(c, 18, 58, 92, 40, 8, "#222", "#fff", 3);
    line(c, 36, 58, 30, 22, "#fff", 4);
    line(c, 92, 58, 98, 22, "#fff", 4);
    [36, 52, 68, 84].forEach((x, i) => circle(c, x, 80, 5, i < 2 ? "#4df0a0" : "#ff3b3b"));
    text(c, "🔥", 64, 112, { size: 18, font: "sora" });
  },
  "please-wait": (c) => {
    fillRR(c, 14, 36, 100, 56, 28, "#e63946", "#6b0f1a", 4);
    text(c, "PLEASE", 64, 56, { size: 15, color: "#fff" });
    text(c, "WAIT", 64, 74, { size: 15, color: "#fff" });
    cursor(c, 92, 80, 22);
  },
  "loading-forever": (c) => {
    for (let i = 0; i < 4; i++) fillRR(c, 16 + i * 6, 16 + i * 10, 96 - i * 12, 60 - i * 8, 6, ["#22223b", "#4a4e69", "#9a8c98", "#c9ada7"][i], "#fff", 2);
    text(c, "∞", 64, 104, { size: 34, color: "#fff" });
  },
  "spinning-potato": (c) => {
    c.save();
    c.translate(64, 60);
    c.rotate(-0.3);
    c.beginPath();
    c.ellipse(0, 0, 40, 26, 0, 0, TAU);
    c.fillStyle = "#c68b59";
    c.fill();
    c.strokeStyle = "#6b4226";
    c.lineWidth = 3;
    c.stroke();
    [[-16, -6], [10, 8], [20, -10], [-4, 12]].forEach(([x, y]) => circle(c, x, y, 3, "#8b5a2b"));
    c.restore();
    c.save();
    c.translate(64, 104);
    c.scale(1, 0.3);
    circle(c, 0, 0, 44, "#fff", "#999", 3);
    c.restore();
  },
  "download-bear": (c) => {
    circle(c, 40, 34, 12, "#8d5524");
    circle(c, 88, 34, 12, "#8d5524");
    circle(c, 64, 60, 34, "#a0673a");
    circle(c, 64, 72, 14, "#ffdbac");
    circle(c, 52, 54, 4, "#000");
    circle(c, 76, 54, 4, "#000");
    circle(c, 64, 66, 5, "#000");
    progressBar(c, 20, 104, 88, 10, 0.45, { fill: "#4df0a0", track: "#0005" });
  },
  "screen-escaped": (c) => {
    fillRR(c, 10, 12, 108, 84, 8, "#003566", "#ffd60a", 4);
    c.fillStyle = "#ffc300";
    [[30, 30], [42, 30], [54, 30], [30, 42], [30, 54]].forEach(([x, y]) => c.fillRect(x, y, 11, 11));
    fillRR(c, 60, 52, 34, 14, 7, "#4df0a0", "#000", 2);
    face(c, 77, 59, 9, "angry", "#000");
  },
  "perfect-timing": (c) => {
    fillRR(c, 48, 14, 32, 100, 16, "#e0e1dd", "#415a77", 4);
    fillRR(c, 52, 30, 24, 80, 12, "#778da9");
    line(c, 40, 30, 88, 30, "#e63946", 4);
    text(c, "100", 104, 30, { size: 14, color: "#fff" });
  },
  "loading-rhythm": (c) => {
    ["#ff9e00", "#ff6d00", "#9d4edd", "#c77dff"].forEach((col, i) => {
      c.fillStyle = "rgba(255,255,255,0.08)";
      c.fillRect(14 + i * 26, 10, 22, 108);
      circle(c, 25 + i * 26, 30 + ((i * 29) % 60), 9, col);
    });
    line(c, 10, 100, 118, 100, "#fff", 4);
  },
  "click-spinner": (c) => {
    circle(c, 64, 64, 40, null, "rgba(255,255,255,0.3)", 12);
    c.beginPath();
    c.arc(64, 64, 40, -0.5, 0.4);
    c.strokeStyle = "#ffe14d";
    c.lineWidth = 12;
    c.stroke();
    poly(c, 112, 64, 9, 3, -Math.PI / 2);
    c.fillStyle = "#fff";
    c.fill();
  },
  "buffer-blitz": (c) => {
    hourglass(c, 40, 46, 30, 0.5);
    ringSpinner(c, 88, 46, 16, 0.4, "#fff", 5);
    [0, 1, 2].forEach((i) => fillRR(c, 18 + i * 32, 82, 28, 28, 6, "#fff", "#000", 3));
    text(c, "S", 32, 96, { size: 16, color: "#000" });
    text(c, "H", 64, 96, { size: 16, color: "#000" });
    text(c, "D", 96, 96, { size: 16, color: "#000" });
  },
  "quick-connect": (c) => {
    line(c, 24, 30, 100, 92, "#94d2bd", 4);
    line(c, 24, 96, 96, 30, "#ee9b00", 4);
    shape(c, "circle", 24, 30, 9, "#94d2bd");
    shape(c, "circle", 100, 92, 9, "#94d2bd");
    shape(c, "square", 24, 96, 9, "#ee9b00");
    shape(c, "square", 96, 30, 9, "#ee9b00");
    circle(c, 61, 62, 8, "#ae2012");
  },
  "loading-logic": (c) => {
    [30, 50, 70, 90].forEach((h, i) => fillRR(c, 18 + i * 25, 112 - h, 18, h, 4, hsl(200 + i * 30, 60, 55)));
  },
  "data-sorter": (c) => {
    c.fillStyle = "#555";
    c.fillRect(10, 44, 108, 14);
    for (let x = 14; x < 118; x += 12) {
      c.fillStyle = "#777";
      c.fillRect(x, 46, 6, 10);
    }
    shape(c, "square", 34, 34, 9, "#e07a5f");
    shape(c, "triangle", 64, 33, 9, "#81b29a");
    line(c, 100, 58, 82, 90, "#f2cc8f", 6);
    fillRR(c, 20, 90, 34, 28, 4, "#e07a5f");
    fillRR(c, 74, 90, 34, 28, 4, "#81b29a");
  },
  "memory-buffer": (c) => {
    fillRR(c, 12, 22, 104, 84, 10, "#0f0800", "#ffb000", 3);
    pixelText(c, "> # % +", 64, 52, 3, "#ffb000");
    pixelText(c, "> # _", 50, 80, 3, "#ffb000");
  },
  "file-transfer": (c) => {
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) fillRR(c, 14 + x * 20, 14 + y * 20, 18, 18, 3, (x === 2 && y < 3) || (x === 3 && y === 3) ? "#ef476f" : "#dee2e6");
    c.strokeStyle = "#4361ee";
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(23, 23);
    c.lineTo(23, 103);
    c.lineTo(103, 103);
    c.stroke();
    fileIcon(c, 23, 23, 16, "#fff");
    folderIcon(c, 103, 103, 18);
  },
  "repair-bar": (c) => {
    c.save();
    c.translate(36, 56);
    c.rotate(-0.4);
    fillRR(c, -20, -10, 40, 20, 4, "#56cfe1", "#fff", 2);
    c.restore();
    c.save();
    c.translate(88, 46);
    c.rotate(0.6);
    fillRR(c, -20, -10, 40, 20, 4, "#48bfe3", "#fff", 2);
    c.restore();
    fillRR(c, 24, 88, 80, 20, 4, null, "#fff", 2);
    fillRR(c, 24, 88, 30, 20, 4, "#5390d9");
  },
  "boss-100": (c) => {
    fillRR(c, 12, 30, 104, 44, 10, "#370617", "#f48c06", 4);
    progressBar(c, 20, 40, 88, 24, 1, { fill: "#f48c06", track: "#000", r: 6 });
    face(c, 64, 52, 18, "angry", "#000");
    text(c, "%", 32, 102, { size: 22, color: "#ffba08" });
    text(c, "%", 96, 96, { size: 18, color: "#ffba08" });
  },
  "spinner-king": (c) => {
    spinner(c, 64, 72, 42, 0, { colors: ["#ffd60a", "#ffc300", "#9d4edd"], spokes: 10, angle: 0.2 });
    c.fillStyle = "#ffd60a";
    c.beginPath();
    c.moveTo(40, 30);
    c.lineTo(48, 14);
    c.lineTo(56, 26);
    c.lineTo(64, 10);
    c.lineTo(72, 26);
    c.lineTo(80, 14);
    c.lineTo(88, 30);
    c.closePath();
    c.fill();
    circle(c, 64, 72, 12, "#240046", "#ffd60a", 3);
  },
  "final-download": (c) => {
    progressBar(c, 12, 54, 104, 22, 0.75, { fill: "#dc2f02", track: "#222", stripes: true });
    [0, 1, 2, 3].forEach((i) => line(c, 12 + i * 26 + 26, 50, 12 + i * 26 + 26, 80, "#fff", 2));
    text(c, "FINAL", 64, 30, { size: 18, color: "#ffba08" });
    text(c, "75%", 64, 102, { size: 18, color: "#fff" });
  },
  "loading-sim": (c) => {
    [[10, 14], [44, 40], [24, 70]].forEach(([x, y], i) => {
      fillRR(c, x, y, 74, 44, 4, "#e0d7f5", "#240046", 2);
      c.fillStyle = "#5a189a";
      c.fillRect(x, y, 74, 9);
      progressBar(c, x + 8, y + 24, 58, 8, [0.3, 0.7, 0.5][i], { fill: "#9d4edd", track: "#fff", r: 2 });
    });
  },
  "endless-loading": (c) => {
    for (let i = 0; i < 6; i++) circle(c, 64, 64, 10 + i * 9, null, `rgba(199,125,255,${1 - i * 0.15})`, 3);
    text(c, "∞", 64, 66, { size: 30, color: "#fff" });
  },
  // secret game 51: the most generic loading icon possible
  "just-loading": (c) => {
    spinner(c, 64, 50, 24, 0, { color: "#d4d8de", angle: 0.4 });
    progressBar(c, 24, 88, 80, 8, 0.35, { fill: "#d4d8de", track: "rgba(255,255,255,0.15)" });
  },
};

export function iconURL(meta) {
  if (cache.has(meta.id)) return cache.get(meta.id);
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const c = cv.getContext("2d");
  const g = c.createLinearGradient(0, 0, S, S);
  g.addColorStop(0, meta.colors[0]);
  g.addColorStop(1, meta.colors[1]);
  rr(c, 0, 0, S, S, 22);
  c.fillStyle = g;
  c.fill();
  c.save();
  rr(c, 0, 0, S, S, 22);
  c.clip();
  c.fillStyle = "rgba(255,255,255,0.08)";
  c.beginPath();
  c.arc(S * 0.2, S * 0.1, S * 0.6, 0, TAU);
  c.fill();
  try {
    (P[meta.id] || ((cc) => spinner(cc, 64, 64, 40, 0)))(c);
  } catch (e) {
    spinner(c, 64, 64, 40, 0);
  }
  c.restore();
  const url = cv.toDataURL("image/png");
  cache.set(meta.id, url);
  return url;
}

export function warmIcons() {
  for (const g of GAMES) iconURL(g);
}
