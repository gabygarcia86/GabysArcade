/*
 * What happens when somebody pokes Byte in the main menu: a silly little act, drawn from a shuffled bag so
 * that none comes back before all the others had their turn. The acts themselves are in gag-list.js.
 */
import { T, gfx, isTouch } from "../core/gfx.js";
import { get, make, load } from "../core/assets.js";
import { sfx } from "../core/audio.js";
import { spark, puff, ring } from "../game/fx.js";
import { FORMS } from "../config.js";
import { GAGS } from "./gag-list.js";
export { GAGS };
export const GAG_MODELS = [...new Set(GAGS.flatMap((g) => Object.values(g.props || {}).map((p) => p.model)))];

// ---------------------------------------------------------------- Movement from a few key poses
const EASE = { lin: (k) => k, in: (k) => k * k, out: (k) => 1 - (1 - k) * (1 - k), back: (k) => { const q = k - 1; return 1 + 2.7 * q * q * q + 1.7 * q * q; }, hold: (k) => (k < 1 ? 0 : 1), soft: (k) => k * k * (3 - 2 * k) };
/* keys: [[seconds, ...values, "ease"]] or a function of the time. The ease is how it gets to that key, "soft" when left out. */
function at(keys, t, out) {
  if (typeof keys === "function") { const v = keys(t); for (let i = 0; i < v.length; i++) out[i] = v[i]; return out; }
  const size = (k) => (typeof k.at(-1) === "string" ? k.length - 1 : k.length); let a = keys[0], b = a; for (const k of keys) { if (k[0] <= t) { a = b = k; } else { b = k; break; } }
  const k = b === a ? 1 : (EASE[typeof b.at(-1) === "string" ? b.at(-1) : "soft"])((t - a[0]) / (b[0] - a[0])); for (let i = 1; i < size(a); i++) out[i - 1] = a[i] + (b[i] - a[i]) * k; return out;
}
const REST = { armL: [0, -10, 0], armR: [0, 10, 0], foreL: [-16, 0, 0], foreR: [-16, 0, 0] }, RAD = Math.PI / 180, FPS = 30;
const BONES = ["hips", "chest", "head", "top", ...["arm", "fore", "hand", "leg", "shin", "foot", "wing"].flatMap((b) => [`${b}L`, `${b}R`])];
// The acts are written like the clips in make_characters.py: degrees and meters around the bone's rest pose, z up
function clip(gag, model) {
  const scene = get(model).scene, n = Math.ceil(gag.len * FPS), times = Float32Array.from({ length: n + 1 }, (_, i) => i / FPS), tracks = [], q = new T.Quaternion(), e = new T.Euler(), v = [0, 0, 0];
  for (const name of BONES) {
    const b = scene.getObjectByName(name), P = gag.pose?.[name] || {}; if (!b) continue; const r = new Float32Array((n + 1) * 4), l = new Float32Array((n + 1) * 3), s = new Float32Array((n + 1) * 3);
    for (let i = 0; i <= n; i++) {
      const t = times[i]; at(P.r || [[0, ...(REST[name] || [0, 0, 0])]], t, v); q.setFromEuler(e.set(v[0] * RAD, v[1] * RAD, v[2] * RAD, "ZYX")).premultiply(b.quaternion).toArray(r, i * 4);
      at(P.l || [[0, 0, 0, 0]], t, v); l.set([b.position.x + v[0], b.position.y + v[1], b.position.z + v[2]], i * 3); at(P.s || [[0, 1, 1, 1]], t, v); s.set(v, i * 3);
    }
    tracks.push(new T.QuaternionKeyframeTrack(`${name}.quaternion`, times, r), new T.VectorKeyframeTrack(`${name}.position`, times, l), new T.VectorKeyframeTrack(`${name}.scale`, times, s));
  }
  return new T.AnimationClip(`gag_${gag.id}`, gag.len, tracks);
}

// ---------------------------------------------------------------- The stage
const V = new T.Vector3(), W = new T.Vector3(), Q = new T.Quaternion(), O = [0, 0, 0], GREEN = [0x9fd84a, 0x7fbf3c, 0xc6e35c, 0x8ccc58];
let bag = [], lastId = "", poked = false; // the bag stays the same when the player comes back to the menu
export class Gags {
  constructor(hero, pip, spot, spotP) {
    Object.assign(this, { hero, pip, spot, spotP, now: null, t: 0, next: null, idle: 0, box: null, held: {}, said: [], extra: {} }); this.home = { p: hero.group.position.clone(), yaw: hero.group.rotation.y, q: pip.root.position.clone(), qy: pip.root.rotation.y };
    const el = (tag, cls) => { const e = document.createElement(tag); e.className = cls; document.body.append(e); return e; }; this.words = [el("div", "gag-say"), el("div", "gag-say pip")]; for (const w of this.words) w.hidden = true;
    const b = (this.btn = el("button", "gag-poke")); b.type = "button"; b.hidden = true; b.setAttribute("aria-label", "Poke Byte"); b.addEventListener("click", (e) => { e.stopPropagation(); this.poke(); });
  }
  get active() { return !!this.now; }
  // ---- choosing
  draw() { const ready = (g) => Object.values(g.props || {}).every((p) => get(p.model)); if (!bag.length) { bag = GAGS.map((g) => g.id); for (let i = bag.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [bag[i], bag[k]] = [bag[k], bag[i]]; } if (bag[0] === lastId) bag.push(bag.shift()); }
    let i = bag.findIndex((id) => ready(GAGS.find((g) => g.id === id))); if (i < 0) i = 0; return (lastId = bag.splice(i, 1)[0]); } // an act whose props are still downloading waits a little
  static bag() { return bag; }
  poke() { poked = true; sfx("squeak", 0.5); if (this.now) { this.next = true; return; } this.play(this.draw()); } // one more poke is remembered for after this act
  async play(id) {
    const gag = GAGS.find((g) => g.id === id), props = Object.entries(gag.props || {}); this.stop(); this.now = gag; this.t = -1; const run = (this.run = {});
    if (props.some(([, p]) => !get(p.model))) await Promise.all(props.map(([, p]) => load(p.model))); if (this.run !== run || this.gone) return; // still downloading: he starts a moment later
    const h = this.hero, a = h.actor, name = `gag_${id}`; if (!a.acts[name]) a.acts[name] = a.mixer.clipAction((gag.clips ??= {})[a.name] ??= clip(gag, a.name));
    for (const [k, p] of props) if (get(p.model)) { const m = make(p.model, p.o || {}), g = new T.Group(); g.add(m); this.hang(g, p); g.visible = !p.from; this.held[k] = Object.assign(g, { spec: p, model: m }); }
    a.play(name, { once: true, again: true, fade: 0.18 }); this.t = 0; this.done = new Set(); this.pipClip = ""; h.face.set("happy");
  }
  // Props hang on a bone (which has z up) or stand on the floor in front of the camera, next to where Byte lives
  hang(g, p) { if (p.bone) { const w = (p.pip ? this.pip : this.hero.actor).bones[p.bone]; g.rotation.set(Math.PI / 2, 0, 0); if (p.rot) g.rotation.x += p.rot[0], (g.rotation.y = p.rot[1]), (g.rotation.z = p.rot[2]); g.position.set(...(p.at || O)); w?.add(g); } else { gfx.scene.add(g); this.place(g, ...(p.at || O)); g.rotation.set(0, this.home.yaw + (p.yaw || 0) * RAD, 0); } g.scale.setScalar(p.size || 1); }
  // From Byte's own spot: x to the right of the picture, y up, z toward the camera
  spotAt(x, y, z, out = V) { const c = Math.cos(this.home.yaw), s = Math.sin(this.home.yaw); return out.set(this.home.p.x + x * c + z * s, this.home.p.y + y, this.home.p.z - x * s + z * c); }
  place(g, x, y, z) { this.spotAt(x, y, z, g.position); }
  // A point on a bone, in the world. Used for clouds, tears and bubbles
  on(bone, x = 0, y = 0, z = 0, out = new T.Vector3()) { const b = this.hero.actor.bones[bone]; b.updateWorldMatrix(true, false); return b.localToWorld(out.set(x, y, z)); }
  butt() { return this.on("hips", 0, 0.15, 0); }
  back() { return this.on("hips", 0, 1.15, 0).sub(this.butt()).normalize(); }
  // ---- effects the acts share
  gas(n = 8, o = {}) { const p = o.at || this.butt(), d = o.dir || this.back(), k = Math.max(1, Math.round(n * Math.max(0.6, gfx.q.particles))), v = o.speed ?? 1.5; for (let i = 0; i < k; i++) { const s = v * (0.35 + Math.random() * 0.9), r = () => (Math.random() - 0.5) * (o.wide ?? 0.7); spark("smoke", p.x + r() * 0.12, p.y + r() * 0.12, p.z + r() * 0.12, d.x * s + r(), d.y * s + r() * 0.6 + 0.18, d.z * s + r(), GREEN[i % 4], (o.size ?? 0.42) * (0.7 + Math.random() * 0.6), (o.life ?? 1.3) * (0.7 + Math.random() * 0.6), { solid: 0.55, power: 0.8, drag: 2.4, grow: 1.5 }); } }
  dust(n = 8, p = this.hero.group.position) { puff({ x: p.x, y: p.y, z: p.z }, n, 0xcfe4ff, { size: 0.5 }); }
  hoop(color = 0xffffff, r = 1.4) { ring(this.hero.group.position, color, r, 0.4); }
  stars(n = 6, bone = "head", z = 0.55, color = 0xffe14d) { const p = this.on(bone, 0, 0, z); for (let i = 0; i < n; i++) { const a = (i / n) * 6.28 + this.t; spark("star", p.x + Math.cos(a) * 0.35, p.y, p.z + Math.sin(a) * 0.35, Math.cos(a) * 0.9, 0.7, Math.sin(a) * 0.9, color, 0.26, 0.7, { gravity: -1.5 }); } }
  say(text, len = 1.8, who = 0) { const w = this.words[who]; w.textContent = text; w.hidden = false; const room = innerWidth - (this.edge || 0) - 20; w.style.maxWidth = room > 130 && this.edge ? `min(17em, ${room.toFixed(0)}px)` : ""; w.classList.remove("fresh"); void w.offsetWidth; w.classList.add("fresh"); this.said[who] = len; }
  face(m) { this.hero.face.set(m); }
  // Something made in code: built the first time, gone when the act ends
  thing(name, build) { const m = (this.extra[name] ??= build()); if (!m.parent) gfx.scene.add(m); return m; }
  // ---- every frame, after the hero moved
  update(dt, onMenu) {
    const h = this.hero, g = h.group, gag = this.now, P = this.pip; this.idle += dt; if (gag) this.idle = 0; let shown = 1;
    if (gag && this.t >= 0) {
      const t = (this.t += dt); shown = gag.gun ? 1 : 0;
      for (const e of gag.face || []) if (e[0] <= t && !this.done.has(e)) { this.done.add(e); h.face.set(e[1]); }
      for (const e of gag.pip || []) if (e[0] <= t && !this.done.has(e)) { this.done.add(e); P.play(e[1], { fade: 0.2 }); }
      for (const e of gag.at || []) if (e[0] <= t && !this.done.has(e)) { this.done.add(e); e[1](this); }
      const w = [0, 0, 0]; if (gag.move) { this.spotAt(...at(gag.move, t, w), g.position); } if (gag.turn) g.rotation.y = this.home.yaw + at(gag.turn, t, w)[0] * RAD; const s = FORMS[h.form].scale; if (gag.grow) { at(gag.grow, t, w); h.actor.root.scale.set(s * w[0], s * w[1], s * w[2]); } if (gag.tilt) { at(gag.tilt, t, w); g.rotation.x = w[0] * RAD; g.rotation.z = w[1] * RAD; }
      if (gag.pipMove) { at(gag.pipMove, t, w); const c = Math.cos(this.home.yaw), n = Math.sin(this.home.yaw); P.root.position.set(this.home.q.x + w[0] * c + w[2] * n, this.home.q.y + w[1], this.home.q.z - w[0] * n + w[2] * c); } if (gag.pipTilt) { at(gag.pipTilt, t, w); P.root.rotation.set(w[0] * RAD, this.home.qy + w[2] * RAD, w[1] * RAD, "YXZ"); }
      for (const m of Object.values(this.held)) { const p = m.spec; if (p.from !== undefined) { const on = t >= p.from && t < (p.to ?? 99), k = Math.min(1, (t - p.from) / 0.16, ((p.to ?? 99) - t) / 0.16); m.visible = on; if (on) m.scale.setScalar((p.size || 1) * Math.max(0.01, k * (1 + 0.35 * Math.sin(Math.min(1, k) * Math.PI)))); } if (p.move) { at(p.move, t, w); if (p.bone) m.position.set(...w); else this.place(m, ...w); } if (p.turn) { const r = at(p.turn, t, w); m.model.rotation.set(r[0] * RAD, r[1] * RAD, r[2] * RAD); } if (p.stretch) { at(p.stretch, t, w); m.model.scale.set(...w); } }
      gag.each?.(this, t, dt); if (t >= gag.len) { const more = this.next; this.stop(); if (more) this.play(this.draw()); }
    }
    // The gun pops away for the act and comes back afterwards
    if (h.gun) { this.gunK = Math.max(0, Math.min(1, (this.gunK ?? 1) + (shown ? dt : -dt) * 7)); h.gun.visible = this.gunK > 0.02; h.gun.scale.setScalar(1.25 * Math.max(0.02, this.gunK)); }
    // A bubble now and then for players who haven't found out
    if (onMenu && !poked && !this.now && this.idle > 7) { this.idle = -18; this.say(isTouch() ? "Psst! Tap me!" : "Psst! Click me!", 3.2); }
    this.overlay(dt, onMenu);
  }
  // The words over their heads, and an invisible button that follows Byte: it gives a hand cursor, works with a finger and with the Tab key
  overlay(dt, onMenu) {
    const c = gfx.camera, w = innerWidth, h = innerHeight; c.updateMatrixWorld(); const to = (x, y, z) => { W.set(x, y, z).project(c); return [(W.x * 0.5 + 0.5) * w, (0.5 - W.y * 0.5) * h]; }, s = FORMS[this.hero.form].scale;
    this.words.forEach((e, i) => { if (!(this.said[i] > 0)) return; this.said[i] -= dt; if (this.said[i] <= 0 || !onMenu) { e.hidden = true; this.said[i] = 0; return; } const p = i ? this.pip.root.position : this.on("head", 0, 0, 0.3), [x, y] = to(p.x, p.y + (i ? 0.95 : 0.42 * s + (this.now?.high || 0)), p.z), r = e.offsetWidth / 2 + 10, lo = (this.edge || 0) + e.offsetWidth + 14 < w ? (this.edge || 0) + e.offsetWidth / 2 + 4 : r; e.style.translate = `${(Math.max(lo, Math.min(w - r, x)) - e.offsetWidth / 2).toFixed(1)}px ${(Math.max(e.offsetHeight + 12, Math.min(h - 20, y)) - e.offsetHeight).toFixed(1)}px`; });
    const b = this.btn; if (b.hidden === !!onMenu) b.hidden = !onMenu; if (!onMenu) return; const p = this.on("hips", 0, 0, 0.25 * s), [x, y] = to(p.x, p.y, p.z), [, y2] = to(p.x, p.y + 1.25 * s, p.z), hh = Math.max(60, y - y2), ww = hh * 0.8; let left = x - ww / 2; if ((this.look = (this.look || 0) - dt) <= 0) { this.look = 0.5; const n = document.querySelector("#ui nav")?.getBoundingClientRect(); this.edge = n ? n.right + 6 : 0; } if (left < this.edge && left + ww > this.edge) left = this.edge;
    b.style.transform = `translate(${left.toFixed(1)}px, ${(y - hh / 2).toFixed(1)}px)`; b.style.width = `${ww.toFixed(0)}px`; b.style.height = `${hh.toFixed(0)}px`;
  }
  // Everything back to normal, whenever it ends
  stop() {
    if (!this.now) return; const h = this.hero, P = this.pip; for (const m of Object.values(this.held)) m.removeFromParent(); this.held = {}; for (const m of Object.values(this.extra)) m.removeFromParent(); this.run = null; this.now = null; this.next = null; this.t = 0; this.idle = 0;
    h.group.position.copy(this.home.p); h.group.rotation.set(0, this.home.yaw, 0); h.actor.root.scale.setScalar(FORMS[h.form].scale); h.actor.play("idle", { fade: 0.3 }); h.face.set("happy"); h.face.done = 0; P.root.position.copy(this.home.q); P.root.rotation.set(0, this.home.qy, 0); P.play("idle", { fade: 0.3 });
  }
  dispose() { this.gone = true; this.stop(); if (this.hero.gun) { this.hero.gun.visible = true; this.hero.gun.scale.setScalar(1.25); } for (const e of [...this.words, this.btn]) e.remove(); }
}
