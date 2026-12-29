/*
 * The film director. A film is a generator: `yield* f.shot(3, {...})` moves the camera for three seconds,
 * `yield* f.line("Byte", "Hi!")` lets somebody talk, and f.run(...) does something next to it. When the
 * film ends, or the player skips it, everything it made is thrown away again.
 */
import { T, gfx, post, beamMaterial, setArea } from "../core/gfx.js";
import { make } from "../core/assets.js";
import { sfx, playMusic } from "../core/audio.js";
import { settings } from "../core/storage.js";
import { Actor, Hero } from "../game/actor.js";
import { World } from "../game/world.js";
import { Stage } from "../game/stage.js";
import { spark, burst, clearFx, blob } from "../game/fx.js";
import { cam } from "../game/camera.js";
import { G } from "../game/state.js";
const $ = (s) => document.querySelector(`#film ${s}`), rnd = (a, b) => a + Math.random() * (b - a), v3 = (p) => (p.isVector3 ? p : new T.Vector3(p[0], p[1], p[2]));
export const EASE = { lin: (k) => k, io: (k) => k * k * (3 - 2 * k), in: (k) => k * k, out: (k) => 1 - (1 - k) ** 3, slam: (k) => k ** 5, back: (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2 };
export const VOICES = { Byte: ["#35e6ff", "type"], Pip: ["#ffe14d", "type_pip"], Sniffles: ["#ff5de8", "type_pip"], Everyone: ["#5dffb0", "type_pip"], Computer: ["#9fc3ff", "type_low"], Corruptor: ["#ff4d6a", "type_low"] };
// A camera path around a point: radius, angle and height go from the first to the second value
export const orbit = (c, r0, r1, a0, a1, y0, y1) => (k) => { const a = a0 + (a1 - a0) * k, r = r0 + (r1 - r0) * k; return [c[0] + Math.sin(a) * r, c[1] + y0 + (y1 - y0) * k, c[2] + Math.cos(a) * r]; };
const node = (a) => a.group || a.root || a, body = (a) => a.actor || a;

export class Film {
  constructor(name, o = {}) { Object.assign(this, { name, inLevel: false, canSkip: true, cast: [], trash: [], side: [], t: 0, pos: new T.Vector3(0, 2, 8), look: new T.Vector3(), focus: new T.Vector3(), fov: 50, blur: 0.6, sway: 1, near: null, stage: null, text: null }, o); this.root = new T.Group(); gfx.scene.add(this.root); }
  // ---- sets and actors
  set(L) { this.strike(); this.world = new World(L); this.stage = new Stage(this.world, L); this.L = L; return L; }
  strike() { for (const a of this.cast) a.dispose?.(); this.cast.length = 0; for (const x of this.trash) { x.removeFromParent?.(); x.geometry?.dispose(); if (x.own) x.material?.dispose(); x.dispose?.(); } this.trash.length = 0; this.root.clear(); this.stage?.dispose(); this.stage = null; this.world = null; this.side.length = 0; clearFx(); }
  mood(m, dark = 0) { setArea(this.L?.area || gfx.area, m, dark); }
  place(o, p = {}) { const n = node(o); if (p.at) n.position.set(...p.at); if (p.yaw !== undefined) n.rotation.y = p.yaw; if (p.s) (o.group ? o.actor.root : n).scale.setScalar(p.s); return o; }
  actor(name, p = {}) { const a = new Actor(name); a.shadow = p.shadow ?? 0.5; this.root.add(a.root); this.cast.push(a); a.play(p.clip || "idle"); a.mixer.update(Math.random() * 2); return this.place(a, p); }
  hero(form, p = {}) { const h = new Hero(form); h.shadow = 0.5; this.root.add(h.group); this.cast.push(h); h.setArmor(p.armor || 0); if (p.gun !== undefined) h.setWeapon(p.gun, true); else h.gun?.removeFromParent(); h.actor.play(p.clip || "idle"); return this.place(h, p); }
  prop(name, p = {}) { const m = make(name, p.mat ? { mat: p.mat } : {}); this.root.add(m); this.trash.push(m); m.geometry = undefined; return this.place(m, p); }
  mesh(geo, mat, p = {}) { const m = new T.Mesh(geo, mat); m.own = true; m.castShadow = !!p.shadow; m.receiveShadow = !!p.shadow; this.root.add(m); this.trash.push(m); if (p.at) m.position.set(...p.at); return m; }
  light(color, power, at, far = 14) { const l = new T.PointLight(color, power, far, 1.6); l.position.set(...at); this.root.add(l); this.trash.push(l); return l; }
  drop(a) { const i = this.cast.indexOf(a); if (i >= 0) this.cast.splice(i, 1); a.dispose?.(); }
  // ---- acting
  play(a, clip, o) { return body(a).play(clip, o); }
  // Plays a clip once and goes back to idle
  act(a, clip, o = {}) { const d = body(a).play(clip, { once: true, again: true, fade: 0.15, ...o }); this.run(this.after(d * 0.96, () => { if (body(a).now === clip && !o.stay) body(a).play(o.then || "idle", { fade: 0.25 }); })); return d; }
  mood_(h, m, t = 0) { h.face?.set(m, t); }
  turn(a, x, z) { const n = node(a); n.rotation.y = Math.atan2(x - n.position.x, z - n.position.z); }
  *walk(a, to, speed = 2.6, clip = "run", then = "idle") { const n = node(a), p = v3(to), d = Math.hypot(p.x - n.position.x, p.z - n.position.z), s = d / speed, x = n.position.x, y = n.position.y, z = n.position.z; this.turn(a, p.x, p.z); body(a).play(clip, { fade: 0.12 }); yield* this.wait(s, (t) => { const k = Math.min(1, t / s); n.position.set(x + (p.x - x) * k, y + (p.y - y) * k, z + (p.z - z) * k); }); if (then) body(a).play(then, { fade: 0.2 }); }
  *fly(a, to, s, o = {}) { const n = node(a), from = n.position.clone(), p = v3(to), e = EASE[o.ease || "io"]; yield* this.wait(s, (t) => { const k = e(Math.min(1, t / s)); n.position.lerpVectors(from, p, k); n.position.y += Math.sin(k * Math.PI) * (o.high || 0); if (o.spin) n.rotation.y += o.spin * gfx.dt; }); }
  // ---- time
  *wait(s, fn) { for (let t = 0; t < s; ) { const dt = yield; t += dt; fn?.(t, dt); } }
  *after(s, fn) { yield* this.wait(s); fn(); }
  run(g) { g.next(); this.side.push(g); return g; }
  *all(...l) { const live = l.map((g) => (g.next().done ? null : g)); for (;;) { const a = live.filter(Boolean); if (!a.length) return; const dt = yield; live.forEach((g, i) => { if (g && g.next(dt).done) live[i] = null; }); } }
  // ---- camera. at / to and look / lookTo: points, or functions of the progress
  *shot(s, o) {
    const e = EASE[o.ease || "io"], at = (out, a, b, k, t) => { if (!a) return; if (typeof a === "function") out.copy(v3(a(k, t))); else if (b) out.copy(v3(a)).lerp(v3(b), k); else out.copy(v3(a)); }, f0 = o.fov ?? 46, f1 = o.fovTo ?? f0; this.blur = o.blur ?? 0.6; this.near = o.focus || null; this.sway = o.sway ?? 1;
    for (let t = 0, dt = 0; ; ) { const k = s > 0 ? e(Math.min(1, t / s)) : 1; at(this.pos, o.at, o.to, k, t); at(this.look, o.look, o.lookTo, k, t); this.fov = f0 + (f1 - f0) * k; this.tilt = (o.tilt || 0) + ((o.tiltTo ?? o.tilt ?? 0) - (o.tilt || 0)) * k; o.fn?.(t, dt, k); if (t >= s) return; dt = yield; t += dt; }
  }
  // Starts a shot without waiting for it. A new one takes over
  move(s, o) { if (this.camJob) this.side = this.side.filter((g) => g !== this.camJob); return (this.camJob = this.run(this.shot(s, o))); }
  shake(n) { if (settings.shake) cam.shake = Math.min(1, Math.max(cam.shake, n)); }
  flash(n = 1, color = 0xffffff) { post.flashColor.set(color); post.flash = n; }
  // ---- words
  say(who, text, hold) { const [c, snd] = VOICES[who] || VOICES.Computer, e = $(".say"); e.hidden = false; e.style.setProperty("--who", c); $(".say b").textContent = who; $(".say p").textContent = ""; const s = hold ?? 1.05 + text.length * 0.052; this.text = { e, p: $(".say p"), text, n: 0, left: s, snd }; const a = this.cast.find((q) => (who === "Byte" ? q.group : who === "Pip" ? /pip/.test(q.name) : false)); if (a?.face) a.face.talk = Math.min(s, text.length * 0.045); return s; }
  *line(who, text, hold) { yield* this.wait(this.say(who, text, hold)); }
  hush() { this.text = null; $(".say").hidden = true; }
  big(title, sub = "", color = 0x35b8ff, low = false) { const e = $(".big"); e.hidden = !title; if (!title) return; e.className = `big${low ? " low" : ""}`; e.style.setProperty("--c", `#${new T.Color(color).getHexString()}`); e.innerHTML = "<b></b><small></small>"; e.children[0].textContent = title; e.children[1].textContent = sub; }
  blue(on) { document.getElementById("film").classList.toggle("blue", on); }
  cap(text = "") { const e = $(".cap"); e.hidden = !text; if (e.textContent !== text) e.textContent = text; }
  // ---- effects
  beam(x, y, z, r0, r1, h, color, power = 0.5) { const m = this.mesh(new T.CylinderGeometry(r0, r1, h, 32, 1, true), beamMaterial(color, power)); m.position.set(x, y + h / 2, z); m.renderOrder = 4; return m; }
  bolt(a, b, color = 0x9fe8ff, o = {}) {
    a = v3(a); b = v3(b); const n = 9, p = [], amp = a.distanceTo(b) * (o.wild ?? 0.09); for (let i = 0; i <= n; i++) { const q = a.clone().lerp(b, i / n), k = Math.sin((i / n) * Math.PI) * amp; p.push(q.add(new T.Vector3(rnd(-k, k), rnd(-k, k), rnd(-k, k)))); }
    const mat = new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(3), transparent: true, blending: T.AdditiveBlending, depthWrite: false }), m = this.mesh(new T.TubeGeometry(new T.CatmullRomCurve3(p, false, "catmullrom", 0.05), 40, o.w ?? 0.035, 5), mat), life = o.life ?? 0.16;
    this.run((function* (f) { yield* f.wait(life, (t) => (mat.opacity = 1 - t / life)); f.junk(m); })(this)); return m;
  }
  junk(m) { m.removeFromParent(); m.geometry?.dispose(); if (m.own) m.material.dispose(); const i = this.trash.indexOf(m); if (i >= 0) this.trash.splice(i, 1); }
  // Zeros and ones that circle around a point and rise
  swirl(p, color, r, up = 1.4, n = 2, o = {}) { for (let i = 0; i < n * Math.max(0.5, gfx.q.particles); i++) { const a = rnd(0, 6.28), v = o.v ?? 2.6; spark(Math.random() < 0.5 ? "one" : "zero", p[0] + Math.sin(a) * r, p[1] + rnd(0, o.h ?? 0.4), p[2] + Math.cos(a) * r, Math.cos(a) * v - Math.sin(a) * (o.pull ?? 0.6), up, -Math.sin(a) * v - Math.cos(a) * (o.pull ?? 0.6), Array.isArray(color) ? color[i % color.length] : color, o.size ?? 0.34, o.life ?? 1.1, { drag: 0.4, gravity: 0 }); } }
  confetti(p, n = 60, r = 5) { for (let i = 0; i < n * Math.max(0.4, gfx.q.particles); i++) spark(["square", "star", "one", "zero"][i % 4], p[0] + rnd(-r, r), p[1] + rnd(0, 2), p[2] + rnd(-r, r), rnd(-1.5, 1.5), rnd(-1, 2), rnd(-1.5, 1.5), [0xffe14d, 0x5dffb0, 0xff5de8, 0x35e6ff, 0xff9a3d][i % 5], rnd(0.16, 0.32), rnd(1.8, 3.4), { gravity: -2.4, drag: 1.2, grow: -0.2, power: 1.2 }); }
  boom(p, colors, n = 60, o = {}) { burst(p.isVector3 ? p : { x: p[0], y: p[1], z: p[2] }, colors, n, { speed: 9, life: 1.1, size: 0.5, gravity: -5, ...o }); }
  // ---- every frame
  update(dt) {
    this.t += dt; if (!this.inLevel) { this.world?.step(dt); if (this.world) this.world.events.length = 0; this.stage?.update(dt, this.world.t); }
    for (const g of [...this.side]) if (this.side.includes(g) && g.next(dt).done) this.side = this.side.filter((q) => q !== g);
    if (this.main && this.main.next(dt).done) return true;
    for (const a of this.cast) { a.update(dt); const n = node(a); if (a.shadow && n.visible) blob(n.position.x, a.floor ?? 0, n.position.z, a.shadow); }
    if (this.text) { const q = this.text; q.left -= dt; const n = Math.min(q.text.length, q.n + dt * 42); if (Math.floor(n / 3) !== Math.floor(q.n / 3)) sfx(q.snd, 0.8); q.n = n; q.p.textContent = q.text.slice(0, Math.ceil(n)); if (q.left <= -0.1) this.hush(); }
    const c = gfx.camera, s = cam.shake ** 2 * 0.35, t = this.t; cam.shake = Math.max(0, cam.shake - dt * 1.5); c.position.copy(this.pos); const w = 0.018 * this.sway; c.position.x += Math.sin(t * 0.9) * w + Math.sin(t * 41) * s; c.position.y += Math.sin(t * 1.3 + 1) * w + Math.sin(t * 57) * s; c.lookAt(this.look); if (this.tilt) c.rotateZ(this.tilt); gfx.fov = this.fov * (gfx.w / gfx.h < 1.35 ? 1.2 : 1);
    gfx.focus = this.near ? c.position.distanceTo(v3(this.near)) : c.position.distanceTo(this.look); gfx.cinema += (this.blur - gfx.cinema) * Math.min(1, dt * 5); this.focus.copy(this.look); return false;
  }
  dispose() { this.strike(); this.root.removeFromParent(); this.hush(); this.big(""); this.cap(""); this.blue(false); gfx.cinema = 0; cam.free = false; cam.shake = 0; }
}
export { rnd, G, playMusic };
