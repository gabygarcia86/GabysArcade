/*
 * Main menu easter egg: click or tap the logo for a random gag. The logo itself never moves.
 *   fire   the EXIT sign catches fire: flames, embers, smoke and a flickering glow
 *   fart   the logo lets one rip, and green clouds puff out from under it
 *   poop   poop emojis rain down from the top of the screen
 * Taps deal from a shuffled deck, so the same gag never plays twice in a row.
 *
 * Safety, so a burst of taps can't slow down or break the game:
 *   - one gag at a time: taps while one is playing are ignored
 *   - every particle goes through spawn(), which refuses once MAX_PARTICLES are on screen
 *   - every gag stops after its own length, and is cut off at MAX_MS whatever happens
 *   - a gag stops at once when the menu closes, and an error in a gag only ends that gag
 *   - time is capped per frame, so coming back to a hidden tab doesn't spawn a huge burst
 * To add a gag, write a function like fire() below and add it to GAGS.
 */
const MAX_PARTICLES = 160; // on screen at once, over every gag
const MAX_MS = 6000; // longest a gag may run, tail included
const R = (a, b) => a + Math.random() * (b - a);

let running = null; // the gag that's playing
let live = 0; // particles on screen
let deck = [];
let last = -1;

export function setupLogoGags(logo, audio) {
  if (!logo) return;
  logo.classList.add("logo-gag");
  logo.title = "Do not touch the sign.";
  logo.addEventListener("click", (e) => start(logo, e, audio));
}

function next() {
  if (!deck.length) {
    deck = GAGS.map((_, i) => i).sort(() => Math.random() - 0.5);
    if (deck[deck.length - 1] === last) deck.reverse(); // never twice in a row
  }
  return (last = deck.pop());
}

function start(logo, e, audio) {
  if (running) return;
  const layer = document.createElement("div");
  layer.className = "logo-gag-fx";
  layer.setAttribute("aria-hidden", "true");
  document.body.appendChild(layer);
  const ctx = {
    logo, audio, layer, x: e.clientX, y: e.clientY, over: false,
    reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
    /** A decoration that doesn't count towards the limit (one glow, say). */
    el(kind, x, y, w, h, text) {
      const p = document.createElement("i");
      p.className = kind;
      p.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
      if (text) p.textContent = text;
      layer.appendChild(p);
      return p;
    },
    /** A particle that animates once and goes away. Returns null when there are too many. */
    spawn(kind, x, y, w, h, frames, timing, text) {
      if (live >= MAX_PARTICLES || !layer.isConnected) return null;
      const p = ctx.el(kind, x, y, w, h, text);
      live++;
      const a = p.animate(frames, { easing: "ease-out", fill: "backwards", ...timing });
      const gone = () => { if (p.isConnected) { p.remove(); live--; } };
      a.onfinish = gone; a.oncancel = gone;
      return a;
    },
    /** Calls fn(t, k, dt) every frame for ms milliseconds; k fades from 1 to 0 over the last fade ms. */
    loop(ms, fade, fn, done) {
      const t0 = performance.now(); let prev = t0;
      const frame = (now) => {
        if (ctx.over) return;
        const t = now - t0, dt = Math.min(0.1, Math.max(0, (now - prev) / 1000)); prev = now;
        if (!logo.isConnected || t >= ms) { done?.(); return; }
        const k = Math.min(1, (ms - t) / fade);
        try { fn(t, k, dt); } catch (error) { console.warn("Logo gag failed", error); finish(); return; }
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    },
  };
  running = ctx;
  // the tail: particles already on screen finish, then the layer goes. Another gag can start now.
  const finish = (tail = 2600) => {
    if (ctx.over) return;
    ctx.over = true; clearTimeout(guard);
    if (running === ctx) running = null;
    setTimeout(() => clear(layer), logo.isConnected ? tail : 0);
  };
  const guard = setTimeout(() => { finish(0); }, MAX_MS);
  ctx.finish = finish;
  try { GAGS[next()](ctx); } catch (error) { console.warn("Logo gag failed", error); finish(0); }
}

function clear(layer) {
  for (const p of layer.querySelectorAll("i")) for (const a of p.getAnimations()) a.cancel(); // counts them off
  layer.remove();
}

/** The two lines of the logo ("THE OFFICE" and the green ESCAPE sign). */
function lines(logo) {
  const parts = [...logo.children].map((c) => c.getBoundingClientRect()).filter((b) => b.width > 0);
  return parts.length ? parts : [logo.getBoundingClientRect()];
}
function bounds(rows) {
  const left = Math.min(...rows.map((b) => b.left)), right = Math.max(...rows.map((b) => b.right));
  const top = Math.min(...rows.map((b) => b.top)), bottom = Math.max(...rows.map((b) => b.bottom));
  return { left, right, top, bottom, w: right - left, h: bottom - top };
}

// ---------- fire ----------
/** The sign catches where it was tapped, the fire spreads along both lines, then dies down. */
function fire(ctx) {
  ctx.audio.play("fire");
  let rows = lines(ctx.logo);
  const b = bounds(rows), rate = ctx.reduced ? 18 : 70;
  const from = ctx.x ? Math.min(1, Math.max(0, (ctx.x - b.left) / b.w)) : 0.5;
  const glow = ctx.el("glow", b.left - b.w * 0.3, b.top - b.h * 0.9, b.w * 1.6, b.h * 2.2);
  glow.animate([{ opacity: 0 }, { opacity: 0.95, offset: 0.15 }, { opacity: 0.6 }, { opacity: 1 }, { opacity: 0.7 }], { duration: 420, iterations: Infinity, direction: "alternate" });
  let debt = 0;
  ctx.loop(3200, 800, (t, k, dt) => {
    rows = lines(ctx.logo);
    const reach = Math.min(1, t / 650);
    for (debt += dt * rate * k; debt >= 1; debt--) {
      const x = b.left + Math.min(1, Math.max(0, from + R(-1, 1) * reach)) * b.w;
      const under = rows.filter((r) => x >= r.left && x <= r.right), row = under.length ? under[Math.floor(Math.random() * under.length)] : rows[rows.length - 1];
      const lx = Math.min(row.right, Math.max(row.left, x)), y = row.top + row.height * R(0.25, 0.8);
      flame(ctx, lx, y, row.height * R(0.5, 0.95) * (0.55 + 0.45 * k));
      if (Math.random() < 0.25) ember(ctx, lx, y, row.height);
      if (Math.random() < 0.16) smoke(ctx, lx, row.top, row.height);
    }
  }, () => { glow.animate([{ opacity: 0.8 }, { opacity: 0 }], { duration: 700, fill: "forwards" }); ctx.finish(); });
}

/** A red-orange tongue of flame with a yellow-white core: a rounded square turned point up. */
function flame(ctx, x, y, s) {
  const life = R(480, 820), dx = R(-0.35, 0.35) * s, up = s * R(1, 1.9);
  const turn = (sx, sy) => `scale(${sx}, ${sy}) rotate(-45deg)`; // stretch upright, after turning
  for (const [kind, k, delay] of [["flame", 1, 0], ["flame core", 0.55, 40]]) {
    const z = s * k;
    ctx.spawn(kind, x - z / 2, y - z / 2, z, z, [
      { transform: `translate(0, 0) ${turn(0.4, 0.4)}`, opacity: 0 },
      { transform: `translate(${dx * 0.3}px, ${-up * 0.25}px) ${turn(1, 1.15)}`, opacity: 1, offset: 0.18 },
      { transform: `translate(${-dx * 0.2}px, ${-up * 0.6}px) ${turn(0.75, 1.3)}`, opacity: 0.85, offset: 0.55 },
      { transform: `translate(${dx}px, ${-up}px) ${turn(0.2, 0.5)}`, opacity: 0 },
    ], { duration: life - delay, delay });
  }
}

/** A spark that floats up and drifts sideways. */
function ember(ctx, x, y, h) {
  const dx = R(-0.8, 0.8) * h, up = h * R(1.5, 3);
  ctx.spawn("ember", x, y, 4, 4, [
    { transform: "translate(0, 0)", opacity: 1 },
    { transform: `translate(${dx * 0.4}px, ${-up * 0.5}px)`, opacity: 1, offset: 0.5 },
    { transform: `translate(${dx}px, ${-up}px)`, opacity: 0 },
  ], { duration: R(900, 1600) });
}

/** A puff of dark smoke that rises above the flames and spreads out. */
function smoke(ctx, x, top, h) {
  const s = h * R(0.6, 1), dx = R(-0.6, 0.6) * h, up = h * R(1.5, 2.6);
  ctx.spawn("smoke", x - s / 2, top - s * 0.6, s, s, [
    { transform: "translate(0, 0) scale(0.6)", opacity: 0 },
    { transform: `translate(${dx * 0.3}px, ${-up * 0.3}px) scale(1.2)`, opacity: 0.5, offset: 0.25 },
    { transform: `translate(${dx}px, ${-up}px) scale(2.4)`, opacity: 0 },
  ], { duration: R(1500, 2400) });
}

// ---------- fart ----------
/** One long fart (sometimes a little encore), green clouds rolling out under the logo. */
function fart(ctx) {
  ctx.audio.play("fart", { size: R(1.2, 1.6) });
  const encore = Math.random() < 0.45;
  const b = bounds(lines(ctx.logo)), rate = ctx.reduced ? 10 : 34;
  let debt = 0, again = false;
  ctx.loop(1900, 700, (t, k, dt) => {
    if (encore && !again && t > 900) { again = true; ctx.audio.play("fart", { size: 0.6 }); }
    for (debt += dt * rate * k; debt >= 1; debt--) cloud(ctx, b);
    if (Math.random() < dt * 2.5) stink(ctx, b);
  }, () => ctx.finish());
}

/** A green cloud that puffs out from under the logo, swells, rises a little and fades. */
function cloud(ctx, b) {
  const s = Math.min(b.h, 160) * R(0.4, 0.85), x = b.left + b.w * R(0.1, 0.9), y = b.bottom + b.h * 0.05;
  const side = x < b.left + b.w / 2 ? -1 : 1, dx = side * R(0.3, 1.1) * b.w * 0.55, dy = R(0.1, 0.55) * b.h;
  ctx.spawn(`cloud c${Math.floor(R(0, 3))}`, x - s / 2, y - s / 2, s, s, [
    { transform: "translate(0, 0) scale(0.25)", opacity: 0 },
    { transform: `translate(${dx * 0.4}px, ${dy * 0.5}px) scale(1)`, opacity: 0.85, offset: 0.2 },
    { transform: `translate(${dx}px, ${dy - b.h * 0.2}px) scale(2.1)`, opacity: 0 },
  ], { duration: R(1300, 2200) });
}

/** A wavy stink line drifting up from the logo. */
function stink(ctx, b) {
  const x = b.left + b.w * R(0.15, 0.85), s = Math.max(18, Math.min(40, b.h * 0.3));
  ctx.spawn("stink", x, b.top + b.h * 0.3, s * 2, s, [
    { transform: "translate(0, 0) rotate(-8deg)", opacity: 0 },
    { transform: `translate(${R(-10, 10)}px, ${-b.h * 0.35}px) rotate(8deg)`, opacity: 0.9, offset: 0.35 },
    { transform: `translate(${R(-20, 20)}px, ${-b.h * 0.9}px) rotate(-8deg)`, opacity: 0 },
  ], { duration: R(1200, 1700), easing: "ease-in-out" }, "〰");
}

// ---------- poop rain ----------
/** Poop emojis fall from the top of the screen for a few seconds. Some land with a plop. */
function poop(ctx) {
  ctx.audio.play("whoosh");
  const rate = ctx.reduced ? 3 : 10;
  let debt = 1; // the first one straight away
  ctx.loop(3500, 900, (t, k, dt) => {
    for (debt += dt * rate * k; debt >= 1; debt--) drop(ctx);
  }, () => ctx.finish(2900));
}

function drop(ctx) {
  const W = innerWidth, H = innerHeight, s = Math.round(R(26, 54) * Math.min(1.4, Math.max(0.75, Math.min(W, H) / 600)));
  const x = R(0, W - s), sway = R(-0.12, 0.12) * W, spin = R(-300, 300), life = R(1500, 2500);
  const a = ctx.spawn("poop", x, -s * 1.3, s, s * 1.2, [
    { transform: "translate(0, 0) rotate(0deg)" },
    { transform: `translate(${sway * 0.6}px, ${(H + s * 2.6) * 0.45}px) rotate(${spin * 0.5}deg)`, offset: 0.6 },
    { transform: `translate(${sway}px, ${H + s * 2.6}px) rotate(${spin}deg)` },
  ], { duration: life, easing: "cubic-bezier(.45, 0, .9, .6)" }, "💩");
  if (!a) return;
  a.effect.target.style.fontSize = `${s}px`;
  if (Math.random() < 0.3) a.addEventListener("finish", () => ctx.audio.play("plop", { vol: 0.5 })); // lands at the bottom
}

const GAGS = [fire, fart, poop];
