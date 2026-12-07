/**
 * Screenshot of the page: the 3D scene plus whatever screen is showing over it, painted
 * into a canvas exactly where it sits on screen, then put on the clipboard as a PNG.
 *
 * Browsers can't screenshot a page by themselves, so this paints the visible HTML the way
 * the page shows it: backgrounds and gradients, rounded corners, solid drop shadows,
 * borders, frosted glass (the blurred scene behind it), text with its font, colour and
 * shadow, and input values. That covers everything the game's screens use.
 */

const MAX_SCALE = 2; // device pixels per CSS pixel in the image

// ------------------------------------------------------------------ public API

/**
 * Paints the page now. The WebGL canvas only holds its picture until the frame ends, so
 * `renderScene` draws a fresh frame right before it is copied.
 * Returns a canvas.
 */
export function capturePage({ glCanvas, renderScene, exclude = [] }) {
  const w = innerWidth;
  const h = innerHeight;
  const scale = Math.min(MAX_SCALE, devicePixelRatio || 1);
  const out = document.createElement("canvas");
  out.width = Math.round(w * scale);
  out.height = Math.round(h * scale);
  const ctx = out.getContext("2d");
  ctx.scale(scale, scale);

  // the 3D scene, freshly drawn so its buffer still holds the picture
  renderScene?.();
  const glRect = glCanvas.getBoundingClientRect();
  ctx.drawImage(glCanvas, glRect.left, glRect.top, glRect.width, glRect.height);
  // an unblurred copy for frosted glass panels
  const scene = document.createElement("canvas");
  scene.width = out.width;
  scene.height = out.height;
  scene.getContext("2d").drawImage(out, 0, 0);

  const painter = new Painter(ctx, scene, scale, new Set(exclude));
  for (const el of document.body.children) {
    if (el === glCanvas || el.contains(glCanvas)) continue;
    painter.paint(el, 1);
  }
  return out;
}

/**
 * Copies a canvas to the clipboard as a PNG. Call it straight from a tap or click: the
 * clipboard only takes images during one. Resolves to "copied", "shared" or "downloaded".
 */
export async function copyCanvas(canvas, filename = "screenshot.png") {
  const blob = new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/png"),
  );
  // Safari needs the ClipboardItem made right away with a promise, inside the tap
  if (navigator.clipboard?.write && typeof ClipboardItem !== "undefined") {
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      return "copied";
    } catch (e) {
      /* fall through */
    }
  }
  const file = new File([await blob], filename, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return "shared";
    } catch (e) {
      if (e?.name === "AbortError") return "cancelled";
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return "downloaded";
}

// ------------------------------------------------------------------ painter
class Painter {
  constructor(ctx, scene, scale, exclude) {
    this.ctx = ctx;
    this.scene = scene;
    this.scale = scale;
    this.exclude = exclude;
  }

  paint(el, parentOpacity) {
    if (this.exclude.has(el) || el.nodeName === "SCRIPT" || el.nodeName === "STYLE") return;
    const cs = getComputedStyle(el);
    if (cs.display === "none") return;
    const opacity = parentOpacity * parseFloat(cs.opacity || 1);
    if (opacity < 0.02) return;
    const visible = cs.visibility !== "hidden";
    const ctx = this.ctx;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0 && el.children.length === 0) return;

    if (visible) this.box(el, cs, r, opacity);

    // children are clipped to boxes that scroll or hide overflow
    const clip = cs.overflowX !== "visible" || cs.overflowY !== "visible";
    if (clip) {
      ctx.save();
      roundRect(ctx, r, radii(cs, r));
      ctx.clip();
    }
    if (el.nodeName === "INPUT" || el.nodeName === "TEXTAREA") {
      if (visible) this.inputText(el, cs, r, opacity);
    } else if (el.nodeName === "IMG" || el.nodeName === "CANVAS") {
      if (visible) this.image(el, cs, r, opacity);
    } else {
      for (const node of el.childNodes) {
        if (node.nodeType === Node.TEXT_NODE) {
          if (visible) this.text(node, cs, opacity);
        } else if (node.nodeType === Node.ELEMENT_NODE) {
          this.paint(node, opacity);
        }
      }
    }
    if (clip) ctx.restore();
  }

  // background, frosted glass, shadows and border of one element
  box(el, cs, r, opacity) {
    const ctx = this.ctx;
    const rad = radii(cs, r);
    const bg = parseColor(cs.backgroundColor);
    const grad = cs.backgroundImage.includes("gradient") ? cs.backgroundImage : null;
    const hasFill = (bg && bg.a > 0) || grad;
    const blur = backdropBlur(cs);

    // outer shadows (drawn first, underneath)
    if (hasFill || blur) {
      for (const s of parseShadows(cs.boxShadow)) {
        if (s.inset) continue;
        ctx.save();
        ctx.globalAlpha = opacity;
        if (s.blur > 0) {
          ctx.shadowColor = s.color;
          ctx.shadowBlur = s.blur * this.scale;
          ctx.shadowOffsetX = s.x * this.scale;
          ctx.shadowOffsetY = s.y * this.scale;
          // draw the shape far off screen so only its shadow lands here
          ctx.shadowOffsetX += 10000 * this.scale;
          roundRect(ctx, { left: r.left - 10000, top: r.top, width: r.width, height: r.height }, rad);
          ctx.fillStyle = "#000";
          ctx.fill();
        } else {
          ctx.fillStyle = s.color;
          roundRect(ctx, { left: r.left + s.x - s.spread, top: r.top + s.y - s.spread, width: r.width + s.spread * 2, height: r.height + s.spread * 2 }, rad);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // frosted glass: the scene behind, blurred
    if (blur) {
      ctx.save();
      roundRect(ctx, r, rad);
      ctx.clip();
      if ("filter" in ctx) ctx.filter = `blur(${blur * this.scale}px)`;
      ctx.globalAlpha = opacity;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(this.scene, 0, 0);
      ctx.restore();
    }

    if (hasFill) {
      ctx.save();
      ctx.globalAlpha = opacity;
      roundRect(ctx, r, rad);
      if (bg && bg.a > 0) {
        ctx.fillStyle = bg.css;
        ctx.fill();
      }
      if (grad) {
        const g = gradientFill(ctx, grad, r);
        if (g) {
          ctx.fillStyle = g;
          ctx.fill();
        }
      }
      // inset shadows as an inner stroke
      for (const s of parseShadows(cs.boxShadow)) {
        if (!s.inset) continue;
        ctx.save();
        ctx.clip();
        ctx.strokeStyle = s.color;
        if (s.spread > 0) {
          ctx.lineWidth = s.spread * 2;
          roundRect(ctx, r, rad);
          ctx.stroke();
        } else if (s.y) {
          ctx.lineWidth = Math.abs(s.y) * 2;
          ctx.beginPath();
          const y = s.y > 0 ? r.top : r.top + r.height;
          ctx.moveTo(r.left, y);
          ctx.lineTo(r.left + r.width, y);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();
    }

    // border (uniform width is all the game uses)
    const bw = parseFloat(cs.borderTopWidth) || 0;
    const bc = parseColor(cs.borderTopColor);
    if (bw > 0 && bc && bc.a > 0 && cs.borderTopStyle !== "none") {
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.strokeStyle = bc.css;
      ctx.lineWidth = bw;
      const inner = { left: r.left + bw / 2, top: r.top + bw / 2, width: r.width - bw, height: r.height - bw };
      roundRect(ctx, inner, rad.map((v) => Math.max(0, v - bw / 2)));
      ctx.stroke();
      ctx.restore();
    }
  }

  // one text node, word by word at the positions the browser laid them out
  text(node, cs, opacity) {
    const raw = node.textContent;
    if (!raw.trim()) return;
    const ctx = this.ctx;
    const color = parseColor(cs.color);
    if (!color || color.a === 0) return;
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    if ("letterSpacing" in ctx && cs.letterSpacing !== "normal") ctx.letterSpacing = cs.letterSpacing;
    ctx.textBaseline = "alphabetic";
    const transform = cs.textTransform;
    const shadows = parseShadows(cs.textShadow);
    const range = document.createRange();
    const m = ctx.measureText("Hg");
    const ascent = m.fontBoundingBoxAscent ?? parseFloat(cs.fontSize) * 0.8;
    const descent = m.fontBoundingBoxDescent ?? parseFloat(cs.fontSize) * 0.2;

    // runs of non-space characters; neighbours on the same line are drawn together
    const re = /\S+/g;
    let match;
    let line = null;
    const flush = () => {
      if (!line) return;
      let str = raw.slice(line.start, line.end);
      if (transform === "uppercase") str = str.toUpperCase();
      else if (transform === "lowercase") str = str.toLowerCase();
      const y = line.top + (line.height - (ascent + descent)) / 2 + ascent;
      for (const s of shadows) {
        ctx.save();
        ctx.fillStyle = s.color;
        if (s.blur) {
          ctx.shadowColor = s.color;
          ctx.shadowBlur = s.blur * this.scale;
        }
        ctx.fillText(str, line.left + s.x, y + s.y);
        ctx.restore();
      }
      ctx.fillStyle = color.css;
      ctx.fillText(str, line.left, y);
      line = null;
    };
    while ((match = re.exec(raw))) {
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      const rects = range.getClientRects();
      if (!rects.length) continue;
      const wr = rects[0];
      if (rects.length > 1) {
        // a word broken across lines: draw it alone
        flush();
        line = { start: match.index, end: match.index + match[0].length, left: wr.left, top: wr.top, height: wr.height };
        flush();
        continue;
      }
      if (line && Math.abs(wr.top - line.top) < 2) {
        line.end = match.index + match[0].length;
      } else {
        flush();
        line = { start: match.index, end: match.index + match[0].length, left: wr.left, top: wr.top, height: wr.height };
      }
    }
    flush();
    ctx.restore();
  }

  inputText(el, cs, r, opacity) {
    const value = el.value || el.placeholder;
    if (!value || el.type === "range" || el.type === "checkbox") return;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = opacity * (el.value ? 1 : 0.55);
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    ctx.fillStyle = parseColor(cs.color)?.css || "#000";
    ctx.textBaseline = "middle";
    const left = r.left + (parseFloat(cs.borderLeftWidth) || 0) + (parseFloat(cs.paddingLeft) || 0);
    ctx.fillText(value, left, r.top + r.height / 2);
    ctx.restore();
  }

  image(el, cs, r, opacity) {
    try {
      this.ctx.save();
      this.ctx.globalAlpha = opacity;
      roundRect(this.ctx, r, radii(cs, r));
      this.ctx.clip();
      this.ctx.drawImage(el, r.left, r.top, r.width, r.height);
      this.ctx.restore();
    } catch (e) {
      this.ctx.restore();
    }
  }
}

// ------------------------------------------------------------------ CSS helpers
function radii(cs, r) {
  const max = Math.min(r.width, r.height) / 2;
  return [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map((v) => {
    const n = v.endsWith("%") ? (parseFloat(v) / 100) * Math.min(r.width, r.height) : parseFloat(v) || 0;
    return Math.min(max, n);
  });
}

function roundRect(ctx, r, [tl, tr, br, bl]) {
  const { left: x, top: y, width: w, height: h } = r;
  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  ctx.arcTo(x + w, y, x + w, y + tr, tr);
  ctx.lineTo(x + w, y + h - br);
  ctx.arcTo(x + w, y + h, x + w - br, y + h, br);
  ctx.lineTo(x + bl, y + h);
  ctx.arcTo(x, y + h, x, y + h - bl, bl);
  ctx.lineTo(x, y + tl);
  ctx.arcTo(x, y, x + tl, y, tl);
  ctx.closePath();
}

const COLOR_RE = /rgba?\([^)]*\)|#[0-9a-f]{3,8}\b|transparent/gi;

function parseColor(str) {
  if (!str || str === "transparent") return null;
  const m = str.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)/i);
  if (!m) return { css: str, a: 1 };
  let a = m[4] === undefined ? 1 : parseFloat(m[4]);
  if (m[4]?.endsWith("%")) a /= 100;
  return { css: `rgba(${m[1]}, ${m[2]}, ${m[3]}, ${a})`, a };
}

// "rgba(...) 0px 4px 0px 0px, inset ..." -> [{color, x, y, blur, spread, inset}]
function parseShadows(str) {
  if (!str || str === "none") return [];
  const parts = [];
  let depth = 0;
  let cur = "";
  for (const ch of str) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      parts.push(cur);
      cur = "";
    } else cur += ch;
  }
  parts.push(cur);
  return parts
    .map((p) => {
      const color = (p.match(COLOR_RE) || ["rgba(0,0,0,1)"])[0];
      const nums = p.replace(COLOR_RE, "").match(/-?[\d.]+px/g)?.map(parseFloat) || [];
      return { color, inset: /\binset\b/.test(p), x: nums[0] || 0, y: nums[1] || 0, blur: nums[2] || 0, spread: nums[3] || 0 };
    })
    .filter((s) => parseColor(s.color)?.a > 0);
}

function backdropBlur(cs) {
  const f = cs.backdropFilter || cs.webkitBackdropFilter || "";
  const m = f.match(/blur\(([\d.]+)px\)/);
  return m ? parseFloat(m[1]) : 0;
}

// linear-gradient(angle, color stop, ...) -> CanvasGradient (first gradient layer only)
function gradientFill(ctx, str, r) {
  const m = str.match(/linear-gradient\((.*)\)/);
  if (!m) return null;
  let body = m[1];
  let angle = 180;
  const am = body.match(/^\s*(-?[\d.]+)deg\s*,/);
  if (am) {
    angle = parseFloat(am[1]);
    body = body.slice(am[0].length);
  } else {
    const tm = body.match(/^\s*to ([a-z ]+),/);
    if (tm) {
      angle = { top: 0, right: 90, bottom: 180, left: 270 }[tm[1].trim()] ?? 180;
      body = body.slice(tm[0].length);
    }
  }
  const colors = [];
  let cm;
  const re = /(rgba?\([^)]*\)|#[0-9a-f]{3,8})\s*([\d.]+%)?/gi;
  while ((cm = re.exec(body))) colors.push({ c: cm[1], at: cm[2] ? parseFloat(cm[2]) / 100 : null });
  if (colors.length < 2) return null;
  colors.forEach((s, i) => {
    if (s.at === null) s.at = i / (colors.length - 1);
  });
  const rad = (angle * Math.PI) / 180;
  const dx = Math.sin(rad);
  const dy = -Math.cos(rad);
  const half = (Math.abs(r.width * dx) + Math.abs(r.height * dy)) / 2;
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  const g = ctx.createLinearGradient(cx - dx * half, cy - dy * half, cx + dx * half, cy + dy * half);
  for (const s of colors) {
    try {
      g.addColorStop(Math.min(1, Math.max(0, s.at)), s.c);
    } catch (e) {
      /* skip an unreadable stop */
    }
  }
  return g;
}
