/*
 * Everything with writing on it: signs, posters, notes, screens and door plates.
 * Each function returns a canvas texture that the room owns and disposes.
 */
import * as THREE from "three";

const FONT = "Sora, 'Segoe UI', Arial, sans-serif";

export function canvasTexture(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d");
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.redraw = (fn) => { g.setTransform(1, 0, 0, 1, 0, 0); fn(g, w, h); t.needsUpdate = true; };
  return t;
}

export function wrapLines(g, text, width) {
  const lines = [];
  for (const para of String(text).split("\n")) {
    let line = "";
    for (const word of para.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (g.measureText(next).width > width && line) { lines.push(line); line = word; } else line = next;
    }
    lines.push(line);
  }
  return lines;
}

/** Text as large as it can be inside a box, wrapped and centered. */
export function fitText(g, text, x, y, w, h, { max = 80, min = 12, weight = 600, color = "#111", align = "center", leading = 1.22, font = FONT } = {}) {
  let size = max, lines;
  for (; size > min; size -= 2) {
    g.font = `${weight} ${size}px ${font}`;
    lines = wrapLines(g, text, w);
    if (lines.length * size * leading <= h && lines.every((l) => g.measureText(l).width <= w)) break;
  }
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = "middle";
  const top = y + h / 2 - ((lines.length - 1) * size * leading) / 2;
  lines.forEach((l, i) => g.fillText(l, align === "center" ? x + w / 2 : x, top + i * size * leading));
  return size;
}

const SIGN_STYLES = {
  plate(g, w, h, text) {
    g.fillStyle = "#1d2b26"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#e9efe9"; g.lineWidth = 5; g.strokeRect(16, 16, w - 32, h - 32);
    for (const [x, y] of [[30, 30], [w - 30, 30], [30, h - 30], [w - 30, h - 30]]) { g.fillStyle = "#93a49c"; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
    fitText(g, text, 50, 40, w - 100, h - 80, { color: "#f3f6f2", max: 64 });
  },
  paper(g, w, h, text) {
    g.fillStyle = "#f7f5ee"; g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(230,220,160,.85)"; g.save(); g.translate(w / 2, 10); g.rotate(-0.03); g.fillRect(-60, -18, 120, 40); g.restore();
    fitText(g, text, 36, 46, w - 72, h - 80, { color: "#20242c", max: 70, weight: 700 });
  },
  notice(g, w, h, text) {
    g.fillStyle = "#fffdf6"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#17406d"; g.fillRect(0, 0, w, h * 0.24);
    g.font = `800 ${h * 0.15}px ${FONT}`; g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("NOTICE", w / 2, h * 0.125);
    fitText(g, text, 30, h * 0.28, w - 60, h * 0.66, { color: "#1b2430", max: 60 });
  },
  caution(g, w, h, text) {
    g.fillStyle = "#ffc52e"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#191919"; g.fillRect(12, 12, w - 24, h * 0.22);
    g.font = `800 ${h * 0.14}px ${FONT}`; g.fillStyle = "#ffc52e"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("CAUTION", w / 2, 12 + h * 0.115);
    fitText(g, text, 30, h * 0.28, w - 60, h * 0.66, { color: "#191919", max: 60, weight: 700 });
  },
  brass(g, w, h, text) {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, "#b98c3c"); gr.addColorStop(0.5, "#ecd38c"); gr.addColorStop(1, "#a67a2f");
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(70,44,10,.7)"; g.lineWidth = 4; g.strokeRect(14, 14, w - 28, h - 28);
    fitText(g, text, 40, 30, w - 80, h - 60, { color: "#3b2508", max: 60 });
  },
};
export const SIGN_KINDS = Object.keys(SIGN_STYLES);
export const signTexture = (text, style = "plate", w = 512, h = 320) => canvasTexture(w, h, (g) => SIGN_STYLES[style](g, w, h, text));

export const stickyTexture = (text, color = "#ffe27a") => canvasTexture(256, 256, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, color); gr.addColorStop(1, "#fff3b8");
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  g.fillStyle = "rgba(0,0,0,.07)"; g.fillRect(0, 0, 256, 34);
  fitText(g, text, 18, 40, 220, 200, { max: 34, min: 11, color: "#3a3322", weight: 600, font: "'Segoe Print', 'Bradley Hand', 'Comic Sans MS', Sora, sans-serif" });
});

export const whiteboardTexture = (text) => canvasTexture(768, 448, (g, w, h) => {
  g.fillStyle = "#f6f9fa"; g.fillRect(0, 0, w, h);
  g.globalAlpha = 0.12; g.fillStyle = "#5670a8";
  for (let i = 0; i < 9; i++) g.fillRect((i * 173) % w, (i * 97) % h, 160, 9);
  g.globalAlpha = 1;
  g.strokeStyle = "#d33f4a"; g.lineWidth = 5;
  g.beginPath(); g.moveTo(60, h - 60); g.bezierCurveTo(w * 0.4, h - 30, w * 0.6, h - 84, w - 70, h - 52); g.stroke();
  fitText(g, text, 50, 34, w - 100, h - 130, { max: 58, min: 20, color: "#21408e", weight: 600, font: "'Segoe Print', 'Bradley Hand', 'Comic Sans MS', Sora, sans-serif" });
});

export function drawScreen(g, w, h, text, { color = "#7dffb0", bg = "#04140c", title = "" } = {}) {
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  let y = h * 0.1;
  if (title) { g.fillStyle = color; g.fillRect(0, 0, w, h * 0.16); g.fillStyle = bg; g.font = `700 ${h * 0.1}px ui-monospace, Consolas, monospace`; g.textAlign = "left"; g.textBaseline = "middle"; g.fillText(title, w * 0.04, h * 0.085); y = h * 0.2; }
  fitText(g, text, w * 0.06, y, w * 0.88, h - y - h * 0.08, { max: h * 0.16, min: 10, color, align: "left", weight: 600, font: "ui-monospace, Consolas, monospace" });
  g.fillStyle = "rgba(0,0,0,.22)";
  for (let i = 0; i < h; i += 4) g.fillRect(0, i, w, 1.5);
}
export const screenTexture = (text, opts = {}) => canvasTexture(512, 384, (g, w, h) => drawScreen(g, w, h, text, opts));

/** The plate on a door. */
export const plateTexture = (number, color = "#f4f1e8", bg = "#23282f") => canvasTexture(256, 128, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, 256, 128);
  g.strokeStyle = color; g.globalAlpha = 0.5; g.lineWidth = 3; g.strokeRect(8, 8, 240, 112); g.globalAlpha = 1;
  g.font = `700 78px Oxanium, ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = color; g.fillText(number, 128, 70);
});

/** Motivational posters: a painted landscape, a large word and a small lie. */
export function posterTexture(word, caption, seed = 0) {
  let s = 1234 + seed * 7919;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  return canvasTexture(512, 704, (g, w) => {
    g.fillStyle = "#0b0d11"; g.fillRect(0, 0, w, 704);
    const X = 44, Y = 44, W = w - 88, H = 420;
    g.save(); g.beginPath(); g.rect(X, Y, W, H); g.clip();
    const skies = [["#20386b", "#e98a5c", "#ffd795"], ["#0c3b58", "#4ba3b5", "#e8f3d6"], ["#3a1f52", "#c5507c", "#ffc27a"], ["#26466d", "#8fb7dd", "#f5efe2"], ["#10322d", "#4f9a75", "#f2e7a5"]];
    const sky = skies[Math.floor(r() * skies.length)];
    const gr = g.createLinearGradient(0, Y, 0, Y + H); gr.addColorStop(0, sky[0]); gr.addColorStop(0.55, sky[1]); gr.addColorStop(0.75, sky[2]); g.fillStyle = gr; g.fillRect(X, Y, W, H);
    const sx = X + W * (0.25 + r() * 0.5);
    g.fillStyle = "rgba(255,245,210,.9)"; g.beginPath(); g.arc(sx, Y + H * 0.58, 34, 0, 7); g.fill();
    const scene = Math.floor(r() * 4);
    for (let k = 0; k < 4; k++) {
      g.fillStyle = `rgba(${14 + (3 - k) * 26},${22 + (3 - k) * 30},${46 + (3 - k) * 30},1)`;
      g.beginPath(); g.moveTo(X, Y + H);
      const base = Y + H * (0.6 + k * 0.1), jag = scene === 1 ? 10 : 70 - k * 14;
      for (let x = 0; x <= W; x += 22) g.lineTo(X + x, base - (Math.abs(Math.sin(x * 0.011 * (k + 1) + r() * 0.5 + k * 2)) * jag + r() * jag * 0.25));
      g.lineTo(X + W, Y + H); g.fill();
    }
    g.fillStyle = "#070a12";
    if (scene === 0) { const x = X + W * 0.62, y = Y + H * 0.5; g.fillRect(x - 3, y, 6, 30); g.beginPath(); g.arc(x, y - 6, 6, 0, 7); g.fill(); g.fillRect(x + 4, y + 6, 22, 14); } // a person with a briefcase on a peak
    if (scene === 1) { const y = Y + H * 0.8; g.beginPath(); g.moveTo(X + W * 0.35, y); g.lineTo(X + W * 0.65, y); g.lineTo(X + W * 0.6, y + 18); g.lineTo(X + W * 0.4, y + 18); g.fill(); g.fillRect(X + W * 0.49, y - 70, 4, 70); g.beginPath(); g.moveTo(X + W * 0.505, y - 70); g.lineTo(X + W * 0.6, y - 8); g.lineTo(X + W * 0.505, y - 8); g.fill(); }
    if (scene === 2) for (let i = 0; i < 5; i++) { const x = X + W * (0.2 + r() * 0.6), y = Y + H * (0.15 + r() * 0.25); g.beginPath(); g.moveTo(x - 20, y - 6); g.quadraticCurveTo(x - 8, y - 10, x, y); g.quadraticCurveTo(x + 8, y - 10, x + 20, y - 6); g.quadraticCurveTo(x + 8, y - 4, x, y + 5); g.quadraticCurveTo(x - 8, y - 4, x - 20, y - 6); g.fill(); }
    if (scene === 3) { const x = X + W * 0.4, y = Y + H * 0.83; g.fillRect(x, y - 44, 60, 5); g.fillRect(x + 3, y - 40, 4, 40); g.fillRect(x + 53, y - 40, 4, 40); g.fillRect(x + 20, y - 68, 26, 20); } // a desk, alone
    g.restore();
    g.strokeStyle = "#e9e6dc"; g.lineWidth = 2; g.strokeRect(X - 8, Y - 8, W + 16, H + 16);
    fitText(g, word.toUpperCase(), X - 10, 486, W + 20, 76, { max: 62, color: "#f5f2e8", weight: 700 });
    fitText(g, caption, X, 566, W, 108, { max: 30, min: 14, color: "#b9bcc4", weight: 500 });
  });
}

/** A small flat picture with its own unlit-ish paper material. */
export function panel(tex, w, h, { glow = false, rough = 0.8 } = {}) {
  const mat = glow ? new THREE.MeshBasicMaterial({ map: tex }) : new THREE.MeshStandardMaterial({ map: tex, roughness: rough });
  if (glow) mat.color.setScalar(typeof glow === "number" ? glow : 1.15);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.userData.own = true;
  return mesh;
}
