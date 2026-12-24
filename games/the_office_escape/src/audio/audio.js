/*
 * The sound system: volumes, positions in space, and the choice between a file from audio/
 * and the game's own synthesized version. Nothing sounds before the first click.
 */
import manifest from "../../audio/manifest.js";
import { Kit, SFX, LOOPS, speak } from "./synth.js";
import { clamp } from "../core/util.js";

const base = new URL("../../audio/", import.meta.url);
const NONE = { stop() {}, volume() {}, move() {} };

export class Audio {
  constructor(settings) {
    this.settings = settings;
    this.files = new Map(); this.missing = new Set();
    this.voices = 0;
    this.ear = { x: 0, y: 0, z: 0 };
    this.ambientName = this.musicName = null;
    // iPhones and iPads only count the end of a touch or a click, not pointerdown. These stay
    // on for good, because Safari can stop the sound again at any time.
    for (const type of ["pointerdown", "touchend", "click", "keydown"]) {
      window.addEventListener(type, () => this.wake(), { capture: true, passive: true });
    }
  }

  /**
   * Restarts stopped sound; runs on every tap and key press. Safari also has an "interrupted"
   * state (after a call, Siri or locking the phone), and iOS wants a sound started during the
   * tap itself, so this plays one silent sample.
   */
  wake() {
    const c = this.ctx;
    if (!c || document.hidden) return;
    if (c.state === "running") return;
    c.resume().catch(() => {});
    const silence = c.createBufferSource();
    silence.buffer = c.createBuffer(1, 1, c.sampleRate);
    silence.connect(c.destination);
    silence.start();
  }

  /** Call from a click or key press. */
  start() {
    if (this.ctx) { this.wake(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      // Without this, the iPhone's silent switch mutes all Web Audio.
      if (navigator.audioSession) navigator.audioSession.type = "playback";
    } catch (e) {
      // Optional: older versions don't have it.
    }
    try { this.ctx = new AC({ latencyHint: "interactive" }); } catch (error) { console.warn("Audio is not available", error); return; }
    const c = this.ctx;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 5;
    this.master = c.createGain(); this.sfx = c.createGain(); this.music = c.createGain();
    this.sfx.connect(this.master); this.music.connect(this.master); this.master.connect(comp).connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.volumes();
    this.wake();
    // music asked for before the first click
    if (this.musicName) { const n = this.musicName; this.musicName = null; this.setMusic(n); }
    if (this.ambientName) { const n = this.ambientName; this.ambientName = null; this.setAmbient(n); }
    for (const group of ["sfx", "ui", "characters"]) for (const v of Object.values(manifest[group])) this.load(v);
  }
  volumes() {
    if (!this.ctx) return;
    const s = this.settings, t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(s.muted ? 0 : s.master * s.master, t, 0.03);
    this.sfx.gain.setTargetAtTime(s.sfx * s.sfx * 1.2, t, 0.03);
    this.music.gain.setTargetAtTime(s.music * s.music, t, 0.03);
  }
  suspend() { this.ctx?.suspend().catch(() => {}); }
  resume() { this.wake(); }

  /** A file from the manifest. Returns its buffer, or null while loading or when missing. */
  load(entry) {
    const src = typeof entry === "string" ? entry : entry?.src;
    if (!src || !this.ctx) return null;
    if (!this.files.has(src)) {
      this.files.set(src, null);
      fetch(new URL(src, base)).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.arrayBuffer(); }).then((b) => this.ctx.decodeAudioData(b)).then((b) => this.files.set(src, b))
        .catch((error) => { this.missing.add(src); console.warn(`Audio file audio/${src} could not be used, playing the built-in sound instead.`, error.message); });
    }
    return this.files.get(src);
  }

  /** Where a sound goes: a position in the world, or straight to the mix. */
  route(at, vol, bus = this.sfx) {
    const g = this.ctx.createGain();
    g.gain.value = vol;
    if (!at) { g.connect(bus); return g; }
    const p = this.ctx.createPanner();
    p.panningModel = "equalpower"; p.distanceModel = "inverse"; p.refDistance = 1.6; p.rolloffFactor = 1.25;
    if (p.positionX) { p.positionX.value = at.x; p.positionY.value = at.y; p.positionZ.value = at.z; } else p.setPosition(at.x, at.y, at.z);
    g.connect(p).connect(bus);
    g.panner = p;
    return g;
  }
  listen(pos, dir) {
    this.ear = pos;
    const l = this.ctx?.listener;
    if (!l) return;
    if (l.positionX) { const t = this.ctx.currentTime; for (const [a, v] of [["positionX", pos.x], ["positionY", pos.y], ["positionZ", pos.z], ["forwardX", dir.x], ["forwardY", dir.y], ["forwardZ", dir.z]]) l[a].setTargetAtTime(v, t, 0.02); }
    else { l.setPosition(pos.x, pos.y, pos.z); l.setOrientation(dir.x, dir.y, dir.z, 0, 1, 0); }
  }

  play(name, o = {}) {
    if (!this.ctx || this.ctx.state !== "running" || this.voices > 26) return;
    if (o.at && Math.hypot(o.at.x - this.ear.x, o.at.z - this.ear.z) > 24) return;
    const entry = manifest.sfx[name] || manifest.ui[name];
    const buffer = entry && this.load(entry);
    const out = this.route(o.at, (o.vol ?? 1) * (entry?.volume ?? 1));
    let end;
    if (buffer) { const s = this.ctx.createBufferSource(); s.buffer = buffer; s.playbackRate.value = o.rate || 1; s.connect(out); s.start(); end = buffer.duration; }
    else {
      const make = SFX[name];
      if (!make) { console.warn(`No sound called ${name}`); return; }
      const k = new Kit(this.ctx, out, o, this.noise);
      make(k);
      end = k.end - this.ctx.currentTime;
    }
    this.done(out, end);
  }
  done(out, secs) { this.voices++; setTimeout(() => { this.voices--; out.disconnect(); out.panner?.disconnect(); }, secs * 1000 + 200); }

  /** Speech: a recorded voice if there is one, otherwise mumbling in character. */
  voice(text, { kind = "person", pitch = 1, at = null, time = 2, vol = 1 } = {}) {
    if (!this.ctx || this.ctx.state !== "running") return;
    const entry = manifest.characters[kind], buffer = entry && this.load(entry);
    const out = this.route(at, 0.8 * vol);
    if (buffer) { const s = this.ctx.createBufferSource(); s.buffer = buffer; s.connect(out); s.start(); this.done(out, buffer.duration); return; }
    const k = new Kit(this.ctx, out, {}, this.noise);
    speak(k, clamp(time, 0.5, 6), kind, pitch);
    this.done(out, time);
  }

  /** A sound that goes on until stopped. */
  loop(name, o = {}) {
    if (!this.ctx) return NONE;
    const g = this.route(o.at, 0, o.bus || this.sfx);
    const t = this.ctx.currentTime;
    g.gain.setTargetAtTime(o.vol ?? 1, t, 0.25);
    const entry = o.entry;
    const buffer = entry && this.load(entry);
    let src;
    if (entry && !buffer) { // still loading: start when it's there, fall back if it never is
      let stopped = false, inner = NONE, vol = o.vol;
      const src = typeof entry === "string" ? entry : entry.src;
      const wait = setInterval(() => {
        const ready = this.load(entry), gone = this.missing.has(src);
        if (stopped || (!ready && !gone)) return;
        clearInterval(wait);
        inner = this.loop(name, { ...o, vol, entry: gone ? null : entry });
      }, 400);
      return { stop() { stopped = true; clearInterval(wait); inner.stop(); }, volume(v) { vol = v; inner.volume?.(v); }, move(p) { o.at = p; inner.move?.(p); } };
    }
    if (buffer) { src = this.ctx.createBufferSource(); src.buffer = buffer; src.loop = entry.loop !== false; const v = this.ctx.createGain(); v.gain.value = entry.volume ?? 1; src.connect(v).connect(g); src.start(); }
    else { if (!LOOPS[name]) { console.warn(`No loop called ${name}`); return NONE; } src = LOOPS[name](new Kit(this.ctx, g, o, this.noise)); }
    let off = false;
    return { gain: g.gain, move: (p) => { const q = g.panner; if (q?.positionX) { q.positionX.value = p.x; q.positionY.value = p.y; q.positionZ.value = p.z; } }, volume: (v) => g.gain.setTargetAtTime(v, this.ctx.currentTime, 0.1), stop: () => { if (off) return; off = true; g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12); setTimeout(() => { try { src.stop(); } catch { /* already stopped */ } g.disconnect(); g.panner?.disconnect(); }, 600); } };
  }
  setMusic(name) {
    if (name === this.musicName) return;
    this.musicName = name;
    this.musicLoop?.stop(); this.musicLoop = null;
    if (name && this.ctx) this.musicLoop = this.loop(name, { bus: this.music, vol: 0.9, entry: manifest.music[name] });
  }
  /** Room tone: a name, or a room id that has its own file in the manifest. */
  setAmbient(name, room) {
    const own = room && manifest.rooms[room], key = own ? `room:${room}` : name;
    if (key === this.ambientName) return;
    this.ambientName = key;
    this.ambientLoop?.stop(); this.ambientLoop = null;
    if (key && this.ctx) this.ambientLoop = this.loop(name, { bus: own ? this.music : this.sfx, vol: 0.5, entry: own || manifest.ambient[name] });
  }
}
