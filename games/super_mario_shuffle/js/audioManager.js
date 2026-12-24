/*
 * Audio: background music and sound effects.
 *
 * Files are optional. audio/manifest.json maps each sound name to a file in audio/.
 * Empty entries are skipped, so the game runs fine with an empty audio folder. When a
 * sound effect has no file, a short synthesized blip (original, generated with the Web
 * Audio API) plays instead, unless "Built-in sound effects" is off in Settings.
 * See audio/README.txt.
 */
import { Settings } from "./settings.js";

const SFX_NAMES = ["button", "place", "reveal", "coin", "powerup", "steal", "discard", "attack", "combo", "showdown", "draw", "shuffle", "victory", "defeat", "turn", "error"];

export class AudioManager {
  constructor(base = "audio/") {
    this.base = base;
    this.manifest = { music: {}, sfx: {} };
    this.buffers = new Map();
    this.ctx = null;
    this.master = null;
    this.musicEl = null;
    this.musicName = null;
    this.wantedMusic = null;
    this.unlocked = false;
    Settings.subscribe(() => this.applyVolumes());
    // iPhones and iPads only count the end of a touch or a click, not pointerdown. These stay
    // on for good, because Safari can stop the sound again at any time.
    for (const type of ["pointerdown", "touchend", "click", "keydown"]) {
      window.addEventListener(type, () => this.wake(), { capture: true, passive: true });
    }
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        this.ctx?.suspend().catch(() => {});
        this.musicEl?.pause();
      } else this.wake();
    });
  }

  /**
   * Restarts stopped sound; runs on every tap and key press. Safari also has an "interrupted"
   * state (after a call, Siri or locking the phone), and iOS wants a sound started during the
   * tap itself, so this plays one silent sample.
   */
  wake() {
    const c = this.ctx;
    if (!c || document.hidden) return;
    if (this.musicEl?.paused && !this.musicEl.ended) this.musicEl.play().catch(() => {});
    if (c.state === "running") return;
    c.resume().catch(() => {});
    const silence = c.createBufferSource();
    silence.buffer = c.createBuffer(1, 1, c.sampleRate);
    silence.connect(c.destination);
    silence.start();
  }

  async loadManifest() {
    try {
      const res = await fetch(this.base + "manifest.json", { cache: "no-cache" });
      if (res.ok) {
        const m = await res.json();
        this.manifest = { music: m.music || {}, sfx: m.sfx || {} };
      }
    } catch (e) {
      // No manifest: built-in sounds only.
    }
  }

  /** Must run inside a user gesture (tap) for browsers to allow sound. */
  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      try {
        // Without this, the iPhone's silent switch mutes all Web Audio.
        if (navigator.audioSession) navigator.audioSession.type = "playback";
      } catch (e) {
        // Optional: older versions don't have it.
      }
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.connect(this.ctx.destination);
        this.applyVolumes();
      } catch (e) {
        this.ctx = null;
      }
    }
    this.wake();
    if (this.wantedMusic) this.playMusic(this.wantedMusic);
  }

  applyVolumes() {
    const s = Settings.get();
    if (this.master) this.master.gain.value = s.muted ? 0 : 1;
    if (this.musicEl) {
      this.musicEl.volume = s.musicVolume;
      this.musicEl.muted = s.muted || s.musicVolume === 0; // iPhones ignore volume
    }
  }

  toggleMute() {
    Settings.set({ muted: !Settings.get().muted });
    return Settings.get().muted;
  }

  // ---------------------------------------------------------------- music
  playMusic(name) {
    this.wantedMusic = name;
    if (!this.unlocked) return;
    const file = this.manifest.music[name];
    if (this.musicName === name && this.musicEl) return;
    this.stopMusic();
    if (!file) return;
    const el = new Audio(this.base + file);
    el.loop = true;
    el.preload = "auto";
    this.musicEl = el;
    this.applyVolumes();
    el.play().catch(() => {});
    this.musicName = name;
  }

  stopMusic() {
    if (this.musicEl) {
      this.musicEl.pause();
      this.musicEl.src = "";
    }
    this.musicEl = null;
    this.musicName = null;
  }

  // ---------------------------------------------------------------- effects
  async loadBuffer(name) {
    if (this.buffers.has(name)) return this.buffers.get(name);
    const file = this.manifest.sfx[name];
    let buf = null;
    if (file && this.ctx) {
      try {
        const res = await fetch(this.base + file);
        if (res.ok) buf = await this.ctx.decodeAudioData(await res.arrayBuffer());
      } catch (e) {
        buf = null;
      }
    }
    this.buffers.set(name, buf);
    return buf;
  }

  async sfx(name) {
    const s = Settings.get();
    if (!this.ctx || s.muted || s.sfxVolume <= 0) return;
    this.wake();
    const buf = await this.loadBuffer(name);
    const gain = this.ctx.createGain();
    gain.gain.value = s.sfxVolume;
    gain.connect(this.master);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.connect(gain);
      src.start();
      return;
    }
    if (s.synthSfx) this.synth(name, gain);
  }

  /** Tiny original tones and noise bursts used when no sound file is provided. */
  synth(name, out) {
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const tone = (freq, start, dur, type = "square", vol = 0.18, slideTo = null) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t + start);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + start + dur);
      g.gain.setValueAtTime(0.0001, t + start);
      g.gain.exponentialRampToValueAtTime(vol, t + start + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + start + dur);
      o.connect(g);
      g.connect(out);
      o.start(t + start);
      o.stop(t + start + dur + 0.02);
    };
    const noise = (start, dur, vol = 0.2, freq = 1200) => {
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const b = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = b;
      const f = ctx.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = vol;
      src.connect(f);
      f.connect(g);
      g.connect(out);
      src.start(t + start);
    };
    switch (name) {
      case "button":
        tone(660, 0, 0.06, "square", 0.08);
        break;
      case "place":
        tone(180, 0, 0.09, "triangle", 0.25, 90);
        noise(0, 0.05, 0.12, 600);
        break;
      case "draw":
      case "shuffle":
        noise(0, 0.12, 0.14, 2600);
        noise(0.07, 0.1, 0.1, 3200);
        break;
      case "reveal":
        noise(0, 0.16, 0.12, 1800);
        tone(420, 0.02, 0.14, "triangle", 0.12, 840);
        break;
      case "coin":
        tone(988, 0, 0.07, "square", 0.12);
        tone(1319, 0.07, 0.22, "square", 0.12);
        break;
      case "powerup":
        [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.06, 0.1, "square", 0.1));
        break;
      case "steal":
        tone(880, 0, 0.18, "sawtooth", 0.08, 220);
        break;
      case "discard":
      case "attack":
        noise(0, 0.32, 0.35, 260);
        tone(110, 0, 0.3, "sawtooth", 0.14, 50);
        break;
      case "combo":
        [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.07, 0.16, "square", 0.1));
        break;
      case "showdown":
        [262, 330, 392, 523].forEach((f, i) => tone(f, i * 0.12, 0.4, "sawtooth", 0.09));
        noise(0.45, 0.6, 0.25, 400);
        break;
      case "victory":
        [[523, 0], [659, 0.12], [784, 0.24], [1047, 0.36], [784, 0.56], [1047, 0.7]].forEach(([f, s]) => tone(f, s, 0.2, "square", 0.11));
        break;
      case "defeat":
        [[494, 0], [440, 0.18], [392, 0.36], [262, 0.56]].forEach(([f, s]) => tone(f, s, 0.3, "triangle", 0.16));
        break;
      case "turn":
        tone(740, 0, 0.08, "sine", 0.18);
        tone(988, 0.09, 0.12, "sine", 0.16);
        break;
      case "error":
        tone(160, 0, 0.18, "square", 0.12, 120);
        break;
      default:
        tone(600, 0, 0.05, "square", 0.06);
    }
  }
}

export { SFX_NAMES };
