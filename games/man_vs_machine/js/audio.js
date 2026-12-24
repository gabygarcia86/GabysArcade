/*
 * Audio: every sound effect is synthesized with the Web Audio API, and each stage has its
 * own procedural music. To use your own music instead, list files in audio/music-config.js
 * (audio/README.txt explains how). The game never needs any audio files.
 */
(function (M) {
  "use strict";

  let ctx = null, master = null, sfxBus = null, musicBus = null, noiseBuf = null, comp = null;
  const last = {};

  function note(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  const A = {
    ready: false,
    // Restarts stopped sound; runs on every tap and key press. Safari also has an
    // "interrupted" state (after a call, Siri or locking the phone), and iOS wants a sound
    // started during the tap itself, so this plays one silent sample.
    wake() {
      if (!ctx || document.hidden) return;
      if (customEl && customEl.paused) customEl.play().catch(() => {});
      if (ctx.state === "running") return;
      ctx.resume().catch(() => {});
      const silence = ctx.createBufferSource();
      silence.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      silence.connect(ctx.destination);
      silence.start();
    },
    init() {
      if (ctx) {
        this.wake();
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        // Without this, the iPhone's silent switch mutes all Web Audio.
        if (navigator.audioSession) navigator.audioSession.type = "playback";
      } catch (e) {
        // Optional: older versions don't have it.
      }
      ctx = new AC();
      // iPhones and iPads only count the end of a touch or a click, not pointerdown. These stay
      // on for good, because Safari can stop the sound again at any time.
      for (const type of ["pointerdown", "touchend", "click", "keydown"]) {
        window.addEventListener(type, () => this.wake(), { capture: true, passive: true });
      }
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          ctx.suspend().catch(() => {});
          if (customEl) customEl.pause();
        } else this.wake();
      });
      this.wake();
      comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 6;
      comp.attack.value = 0.003;
      comp.release.value = 0.2;
      master = ctx.createGain();
      sfxBus = ctx.createGain();
      musicBus = ctx.createGain();
      sfxBus.connect(comp);
      musicBus.connect(comp);
      comp.connect(master);
      master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.ready = true;
      this.applyVolume();
      if (this.pendingTrack) this.playMusic(this.pendingTrack);
    },
    applyVolume() {
      const s = M.Save.settings;
      if (master) master.gain.value = s.muted ? 0 : 1;
      if (sfxBus) sfxBus.gain.value = s.sfx * 0.9;
      if (musicBus) musicBus.gain.value = s.music * 0.5;
      if (customEl) {
        customEl.volume = Math.min(1, s.music);
        customEl.muted = s.muted || s.music === 0; // iPhones ignore volume
      }
    },
    toggleMute() {
      const s = M.Save.settings;
      s.muted = !s.muted;
      M.Save.write();
      this.applyVolume();
      return s.muted;
    },

    /* ---------- synthesis building blocks ---------- */
    tone(type, f0, f1, dur, vol, opts = {}) {
      if (!ctx) return;
      const t = ctx.currentTime + (opts.delay || 0);
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      if (opts.detune) o.detune.value = opts.detune;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + (opts.attack || 0.005));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      let node = o;
      if (opts.filter) {
        const f = ctx.createBiquadFilter();
        f.type = opts.filter;
        f.frequency.value = opts.ff || 1200;
        f.Q.value = opts.q || 1;
        o.connect(f);
        node = f;
      }
      node.connect(g);
      g.connect(opts.bus || sfxBus);
      o.start(t);
      o.stop(t + dur + 0.05);
    },
    noise(dur, vol, type, f0, f1, opts = {}) {
      if (!ctx) return;
      const t = ctx.currentTime + (opts.delay || 0);
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.playbackRate.value = opts.rate || 1;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.setValueAtTime(f0, t);
      if (f1) f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
      f.Q.value = opts.q || 0.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + (opts.attack || 0.004));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f);
      f.connect(g);
      g.connect(opts.bus || sfxBus);
      src.start(t, Math.random() * 0.5);
      src.stop(t + dur + 0.05);
    },
    // Rate-limits repeated sounds so dense fights don't turn to mush.
    gate(name, ms) {
      const now = performance.now();
      if (last[name] && now - last[name] < ms) return false;
      last[name] = now;
      return true;
    },

    /* ---------- sound effects ---------- */
    play(name, arg) {
      if (!ctx || M.Save.settings.muted) return;
      // The demo battle behind the main menu is silent: only the music and menu sounds play there.
      if (M.Game && M.Game.mode === "attract" && !name.startsWith("ui")) return;
      const fn = SFX[name];
      if (fn) fn(arg);
    },

    /* ---------- music ---------- */
    playMusic(track) {
      this.pendingTrack = track;
      if (!ctx) return;
      if (this.track === track) return;
      this.track = track;
      stopCustom();
      seq.stop();
      const url = (window.MVM_MUSIC || {})[track];
      if (url) {
        playCustom(url, track);
        return;
      }
      const def = TRACKS[track] || TRACKS.menu;
      seq.start(def);
    },
    stopMusic() {
      this.track = null;
      this.pendingTrack = null;
      stopCustom();
      seq.stop();
    },
    setIntensity(v) {
      seq.intensity = v;
    },
  };

  /* ---------- custom music files ---------- */
  let customEl = null;
  function playCustom(url, track) {
    customEl = new Audio();
    customEl.src = url;
    customEl.loop = true;
    A.applyVolume();
    customEl.onerror = () => {
      console.info(`[Man VS Machines] Couldn't play custom music "${url}", using the built-in track.`);
      customEl = null;
      if (A.track === track) seq.start(TRACKS[track] || TRACKS.menu);
    };
    const p = customEl.play();
    if (p && p.catch) p.catch(() => {});
  }
  function stopCustom() {
    if (customEl) {
      customEl.pause();
      customEl.src = "";
      customEl = null;
    }
  }

  /* ---------- procedural music sequencer ---------- */
  const SCALES = {
    minor: [0, 2, 3, 5, 7, 8, 10],
    phrygian: [0, 1, 3, 5, 7, 8, 10],
    dorian: [0, 2, 3, 5, 7, 9, 10],
    harmonic: [0, 2, 3, 5, 7, 8, 11],
    major: [0, 2, 4, 5, 7, 9, 11],
    lydian: [0, 2, 4, 6, 7, 9, 11],
  };
  // kick/snare/hat: 16-step strings. bass/arp: scale degrees per step ("." = rest).
  const TRACKS = {
    menu: { bpm: 84, root: 45, scale: "minor", prog: [0, 5, 3, 4], kick: "x.......x.......", snare: "................", hat: "....x.......x...", bass: "0.......0...0...", arp: "0.2.4.2.0.2.4.6.", lead: "square", pad: 1, bassWave: "sawtooth" },
    stage1: { bpm: 110, root: 40, scale: "minor", prog: [0, 5, 6, 4], kick: "x...x...x...x...", snare: "....x.......x...", hat: "..x...x...x...x.", bass: "0.0..0.00.0..0.0", arp: "0...4...2...4...", lead: "triangle", pad: 1, bassWave: "sawtooth" },
    stage2: { bpm: 118, root: 38, scale: "phrygian", prog: [0, 1, 0, 6], kick: "x..x..x.x..x..x.", snare: "....x.......x..x", hat: "x.x.x.x.x.x.x.x.", bass: "00.00.0.00.00.0.", arp: "0.0.1.0.0.0.3.0.", lead: "square", pad: 0.6, bassWave: "square" },
    stage3: { bpm: 100, root: 41, scale: "harmonic", prog: [0, 1, 0, 4], kick: "x.....x...x.....", snare: "....x.......x...", hat: "x..x..x..x..x..x", bass: "0.....0...0..4..", arp: "4.3.1.0.1.3.4...", lead: "triangle", pad: 1, bassWave: "triangle" },
    stage4: { bpm: 96, root: 43, scale: "dorian", prog: [0, 3, 5, 4], kick: "x.......x.......", snare: "....x.......x...", hat: "..x...x...x...x.", bass: "0...0...3...4...", arp: "0.2.4.6.7.6.4.2.", lead: "sine", pad: 1.2, bassWave: "triangle" },
    stage5: { bpm: 112, root: 39, scale: "minor", prog: [0, 6, 5, 4], kick: "x...x..xx...x...", snare: "....x.......x...", hat: ".xx..xx..xx..xx.", bass: "0..0..0.0..0..3.", arp: "0.3.0.4.0.3.0.6.", lead: "square", pad: 0.8, bassWave: "sawtooth" },
    stage6: { bpm: 124, root: 42, scale: "minor", prog: [0, 5, 2, 6], kick: "x...x...x...x...", snare: "....x.......x...", hat: "x.xxx.xxx.xxx.xx", bass: "0.00.00.0.00.00.", arp: "0.4.7.4.0.4.7.9.", lead: "sawtooth", pad: 1, bassWave: "sawtooth" },
    stage7: { bpm: 104, root: 36, scale: "phrygian", prog: [0, 1, 5, 4], kick: "x..x....x..x....", snare: "....x.......x.x.", hat: "x...x...x...x...", bass: "0..0..1.0..0..6.", arp: "0...1...0...6...", lead: "square", pad: 0.8, bassWave: "square" },
    stage8: { bpm: 126, root: 38, scale: "minor", prog: [0, 0, 5, 4], kick: "x.x.x.x.x.x.x.x.", snare: "....x.......x...", hat: "xxxxxxxxxxxxxxxx", bass: "0000000033334444", arp: "0.......4.......", lead: "sawtooth", pad: 0.6, bassWave: "sawtooth" },
    stage9: { bpm: 130, root: 44, scale: "lydian", prog: [0, 1, 5, 4], kick: "x...x...x...x...", snare: "....x.......x...", hat: ".x.x.x.x.x.x.x.x", bass: "0.0.0.0.0.0.0.0.", arp: "0246024602460246", lead: "square", pad: 1, bassWave: "sawtooth" },
    stage10: { bpm: 136, root: 37, scale: "harmonic", prog: [0, 5, 1, 4], kick: "x..xx..xx..xx..x", snare: "....x.......x...", hat: "x.xxx.xxx.xxx.xx", bass: "0.000.000.000.00", arp: "0.4.6.7.6.4.1.4.", lead: "sawtooth", pad: 1.2, bassWave: "sawtooth" },
    boss: { bpm: 142, root: 36, scale: "phrygian", prog: [0, 1, 0, 5], kick: "x.x.x.x.x.x.x.x.", snare: "....x..x....x..x", hat: "xxxxxxxxxxxxxxxx", bass: "0000110000005544", arp: "0.1.0.4.0.1.0.6.", lead: "sawtooth", pad: 0.8, bassWave: "sawtooth" },
    endless: { bpm: 128, root: 40, scale: "minor", prog: [0, 5, 3, 4], kick: "x...x...x...x...", snare: "....x.......x...", hat: "x.xxx.xxx.xxx.xx", bass: "0.00.00.0.00.0.0", arp: "0.2.4.2.0.4.6.4.", lead: "square", pad: 1, bassWave: "sawtooth" },
    victory: { bpm: 100, root: 48, scale: "major", prog: [0, 4, 5, 3], kick: "x.......x.......", snare: "....x.......x...", hat: "..x...x...x...x.", bass: "0...0...0...0...", arp: "0.2.4.7.4.2.0.4.", lead: "triangle", pad: 1.2, bassWave: "triangle" },
  };
  M.MUSIC_TRACKS = Object.keys(TRACKS);

  const seq = {
    timer: null, def: null, step: 0, nextT: 0, intensity: 1,
    start(def) {
      this.stop();
      this.def = def;
      this.step = 0;
      this.nextT = ctx.currentTime + 0.1;
      this.timer = setInterval(() => this.tick(), 25);
    },
    stop() {
      if (this.timer) clearInterval(this.timer);
      this.timer = null;
    },
    tick() {
      if (!ctx || !this.def) return;
      const d = this.def;
      const stepDur = 60 / d.bpm / 4;
      const sc = SCALES[d.scale];
      while (this.nextT < ctx.currentTime + 0.15) {
        const s = this.step % 16;
        const bar = Math.floor(this.step / 16) % d.prog.length;
        const chord = d.prog[bar];
        const t = this.nextT;
        const deg = (n) => {
          const i = n + chord;
          return d.root + sc[((i % 7) + 7) % 7] + 12 * Math.floor(i / 7);
        };
        if (d.kick[s] === "x") kick(t);
        if (d.snare[s] === "x" && this.intensity > 0.3) snare(t);
        if (d.hat[s] === "x") hat(t, s % 4 === 2 ? 0.05 : 0.03);
        const b = d.bass[s];
        if (b !== ".") voice(d.bassWave, note(deg(+b)), t, stepDur * 1.6, 0.11, 380 + 300 * this.intensity);
        const a = d.arp[s];
        if (a !== "." && this.intensity > 0.2) voice(d.lead, note(deg(+a) + 24), t, stepDur * 0.9, 0.035, 2600);
        if (s === 0 && d.pad) {
          const dur = stepDur * 16;
          for (const n of [0, 2, 4]) padVoice(note(deg(n) + 12), t, dur, 0.022 * d.pad);
        }
        this.step++;
        this.nextT += stepDur;
      }
    },
  };
  function voice(type, f, t, dur, vol, cutoff) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const fl = ctx.createBiquadFilter();
    o.type = type;
    o.frequency.value = f;
    fl.type = "lowpass";
    fl.frequency.setValueAtTime(cutoff, t);
    fl.frequency.exponentialRampToValueAtTime(Math.max(120, cutoff * 0.3), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(fl);
    fl.connect(g);
    g.connect(musicBus);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  function padVoice(f, t, dur, vol) {
    for (const det of [-9, 9]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const fl = ctx.createBiquadFilter();
      o.type = "sawtooth";
      o.frequency.value = f;
      o.detune.value = det;
      fl.type = "lowpass";
      fl.frequency.value = 900;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + dur * 0.3);
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(fl);
      fl.connect(g);
      g.connect(musicBus);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
  }
  function kick(t) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g);
    g.connect(musicBus);
    o.start(t);
    o.stop(t + 0.25);
  }
  function snare(t) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 1800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    src.connect(f);
    f.connect(g);
    g.connect(musicBus);
    src.start(t, Math.random());
    src.stop(t + 0.2);
  }
  function hat(t, vol) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = "highpass";
    f.frequency.value = 7000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    src.connect(f);
    f.connect(g);
    g.connect(musicBus);
    src.start(t, Math.random());
    src.stop(t + 0.08);
  }

  /* ---------- effect library ---------- */
  const r = (a, b) => a + Math.random() * (b - a);
  const SFX = {
    rifle: () => A.gate("gun", 45) && (A.noise(0.09, 0.22, "bandpass", 2400, 700, { q: 0.7 }), A.tone("square", 180, 60, 0.07, 0.08)),
    pistol: () => A.gate("gun", 45) && (A.noise(0.07, 0.18, "bandpass", 3000, 900), A.tone("square", 260, 90, 0.05, 0.06)),
    smg: () => A.gate("gun", 40) && A.noise(0.06, 0.16, "bandpass", 2800, 1100),
    hmg: () => A.gate("gun", 50) && (A.noise(0.12, 0.26, "lowpass", 2200, 400), A.tone("square", 120, 45, 0.1, 0.1)),
    minigun: () => A.gate("gun", 38) && A.noise(0.05, 0.15, "bandpass", 2000 + r(0, 800), 900),
    burst: () => A.gate("gun", 40) && (A.noise(0.07, 0.2, "bandpass", 3200, 1200), A.tone("triangle", 600, 200, 0.05, 0.05)),
    shotgun: () => (A.noise(0.28, 0.38, "lowpass", 3000, 200), A.tone("sine", 110, 40, 0.18, 0.22)),
    sniper: () => (A.noise(0.5, 0.35, "lowpass", 6000, 150), A.tone("square", 900, 80, 0.12, 0.12), A.tone("sine", 80, 35, 0.3, 0.25)),
    rocket: () => (A.noise(0.45, 0.2, "bandpass", 600, 2400, { q: 1.5 }), A.tone("sawtooth", 90, 50, 0.2, 0.08)),
    missile: () => A.gate("missile", 60) && A.noise(0.25, 0.12, "bandpass", 900, 3000, { q: 2 }),
    grenade: () => (A.tone("sine", 220, 70, 0.14, 0.25), A.noise(0.08, 0.12, "lowpass", 1500, 300)),
    laser: () => A.gate("gun", 45) && A.tone("sawtooth", r(1400, 1700), 300, 0.11, 0.07, { filter: "lowpass", ff: 3500 }),
    plasma: () => (A.tone("sine", 300, 900, 0.22, 0.18), A.tone("square", 150, 70, 0.25, 0.06, { filter: "lowpass", ff: 900 })),
    rail: () => (A.tone("sawtooth", 3000, 200, 0.3, 0.12), A.noise(0.4, 0.3, "highpass", 4000, 300), A.tone("sine", 70, 30, 0.4, 0.3)),
    eshotgun: () => (A.tone("square", 900, 200, 0.16, 0.08), A.tone("square", 1300, 300, 0.12, 0.06, { delay: 0.02 }), A.noise(0.15, 0.15, "bandpass", 2500, 800)),
    flame: () => A.gate("flame", 70) && A.noise(0.16, 0.13, "lowpass", 900, 500, { rate: 0.6 }),
    arc: () => A.gate("arc", 60) && (A.noise(0.12, 0.18, "bandpass", 5000, 2000, { q: 4 }), A.tone("square", r(2000, 3000), 400, 0.08, 0.05)),
    disc: () => A.tone("triangle", 500, 1500, 0.18, 0.1),
    cryo: () => A.gate("gun", 50) && (A.tone("sine", 2200, 1200, 0.12, 0.08), A.tone("sine", 3300, 1800, 0.1, 0.05)),
    particle: () => A.gate("beam", 90) && A.tone("sawtooth", r(110, 130), 120, 0.11, 0.07, { filter: "bandpass", ff: 900, q: 3 }),
    dryfire: () => A.gate("dry", 200) && A.tone("square", 1200, 1100, 0.03, 0.05),
    reload: () => (A.tone("square", 600, 500, 0.04, 0.06), A.tone("square", 900, 800, 0.04, 0.06, { delay: 0.12 })),
    swap: () => A.tone("triangle", 400, 800, 0.08, 0.08),
    explosion: (size = 1) => {
      if (!A.gate("boom", 50)) return;
      A.noise(0.5 + size * 0.4, 0.4 * Math.min(1.4, size), "lowpass", 1800, 60);
      A.tone("sine", 90, 28, 0.4 + size * 0.3, 0.35 * Math.min(1.5, size));
    },
    smallBoom: () => A.gate("sboom", 60) && (A.noise(0.25, 0.18, "lowpass", 2000, 200), A.tone("sine", 140, 50, 0.15, 0.12)),
    hit: () => A.gate("hit", 35) && A.tone("triangle", r(700, 1100), 200, 0.05, 0.05),
    armorHit: () => A.gate("hit", 35) && (A.tone("square", r(1500, 1900), 900, 0.05, 0.04), A.noise(0.04, 0.06, "highpass", 4000)),
    shieldBlock: () => A.gate("shieldb", 60) && A.tone("sine", 1800, 2400, 0.08, 0.08),
    crit: () => A.gate("crit", 60) && A.tone("square", 1600, 2400, 0.06, 0.06),
    enemyShot: () => A.gate("eshot", 70) && A.tone("square", 520, 260, 0.08, 0.04, { filter: "lowpass", ff: 1800 }),
    enemyLaser: () => A.gate("elaser", 120) && A.tone("sawtooth", 200, 600, 0.3, 0.07, { filter: "lowpass", ff: 1500 }),
    charge: () => A.gate("charge", 150) && A.tone("sine", 200, 1200, 0.6, 0.06),
    robotDie: () => A.gate("die", 45) && (A.noise(0.25, 0.2, "bandpass", 1200, 300), A.tone("square", 400, 60, 0.25, 0.07)),
    servo: () => A.gate("servo", 400) && A.tone("sawtooth", 90, 140, 0.25, 0.02, { filter: "lowpass", ff: 600 }),
    beep: () => A.gate("beep", 110) && A.tone("square", 1800, 1800, 0.05, 0.05),
    pickup: (kind) => {
      if (!A.gate("pick", 40)) return;
      const base = { health: 660, pulse: 880, nova: 740, score: 1046 }[kind] || 990;
      A.tone("sine", base, base * 1.5, 0.08, 0.1);
      A.tone("sine", base * 1.5, base * 2, 0.1, 0.08, { delay: 0.05 });
    },
    charged: () => (A.tone("triangle", 600, 600, 0.1, 0.08), A.tone("triangle", 900, 900, 0.1, 0.08, { delay: 0.08 }), A.tone("triangle", 1200, 1200, 0.14, 0.08, { delay: 0.16 })),
    pulse: () => (A.tone("sine", 600, 60, 0.6, 0.3), A.noise(0.6, 0.25, "bandpass", 1500, 200), A.tone("sawtooth", 200, 50, 0.4, 0.08, { filter: "lowpass", ff: 800 })),
    nova: () => {
      A.tone("sine", 50, 25, 2.2, 0.45);
      A.noise(2.0, 0.4, "lowpass", 3000, 50);
      A.tone("sawtooth", 100, 1600, 1.2, 0.08, { filter: "lowpass", ff: 3000 });
      A.tone("sine", 1200, 300, 1.5, 0.08, { delay: 0.1 });
    },
    hurt: () => A.gate("hurt", 90) && (A.tone("sawtooth", 160, 60, 0.2, 0.15, { filter: "lowpass", ff: 900 }), A.noise(0.15, 0.15, "lowpass", 1000, 200)),
    shieldHit: () => A.gate("hurt", 90) && A.tone("sine", 900, 300, 0.15, 0.12),
    phantom: () => A.tone("sine", 1500, 3000, 0.12, 0.07),
    dodge: () => A.noise(0.2, 0.12, "bandpass", 800, 3000, { q: 1.2 }),
    death: () => (A.tone("sawtooth", 300, 30, 1.6, 0.18, { filter: "lowpass", ff: 1200 }), A.noise(1.2, 0.25, "lowpass", 1500, 80)),
    uiHover: () => A.gate("uih", 40) && A.tone("sine", 1400, 1400, 0.03, 0.03),
    uiClick: () => A.tone("square", 900, 1300, 0.05, 0.05),
    uiBack: () => A.tone("square", 900, 500, 0.06, 0.05),
    select: (rarity) => {
      const n = { common: 3, uncommon: 4, rare: 5, epic: 6, legendary: 8 }[rarity] || 3;
      for (let i = 0; i < n; i++) A.tone("triangle", 523 * Math.pow(1.122, i * 2), 0, 0.14, 0.07, { delay: i * 0.05 });
    },
    levelClear: () => [523, 659, 784, 1046].forEach((f, i) => A.tone("square", f, f, 0.16, 0.06, { delay: i * 0.09, filter: "lowpass", ff: 3000 })),
    levelStart: () => (A.tone("sawtooth", 200, 400, 0.4, 0.06, { filter: "lowpass", ff: 1500 }), A.tone("sine", 800, 800, 0.1, 0.05, { delay: 0.35 })),
    rankUp: () => [784, 988, 1175].forEach((f, i) => A.tone("triangle", f, f, 0.12, 0.07, { delay: i * 0.06 })),
    warp: () => A.gate("warp", 80) && A.tone("sine", 300, 1400, 0.35, 0.05),
    bossIntro: () => {
      for (let i = 0; i < 3; i++) {
        A.tone("sawtooth", 220, 440, 0.45, 0.1, { delay: i * 0.55, filter: "lowpass", ff: 1600 });
        A.tone("sawtooth", 440, 220, 0.45, 0.1, { delay: i * 0.55 + 0.25, filter: "lowpass", ff: 1600 });
      }
      A.tone("sine", 45, 30, 2.5, 0.35, { delay: 0.2 });
    },
    bossRoar: () => A.gate("roar", 400) && (A.tone("sawtooth", 70, 45, 0.9, 0.18, { filter: "lowpass", ff: 500 }), A.noise(0.8, 0.12, "lowpass", 600, 100)),
    bossCharge: () => A.gate("bcharge", 300) && A.tone("sawtooth", 80, 400, 0.8, 0.08, { filter: "lowpass", ff: 1200 }),
    slam: () => (A.tone("sine", 70, 25, 0.5, 0.4), A.noise(0.4, 0.3, "lowpass", 800, 60)),
    warning: () => A.gate("warn", 300) && A.tone("square", 880, 880, 0.12, 0.05),
    victory: () => [523, 659, 784, 1046, 1318].forEach((f, i) => A.tone("triangle", f, f, 0.4, 0.08, { delay: i * 0.12 })),
    gameOver: () => [392, 330, 262, 196].forEach((f, i) => A.tone("sawtooth", f, f * 0.98, 0.35, 0.07, { delay: i * 0.22, filter: "lowpass", ff: 1400 })),
  };

  M.Audio = A;
})(window.MVM);
