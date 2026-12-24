/*
 * Audio: music and sound effects synthesized with the Web Audio API, so the game needs no
 * audio files. Any track or effect can be replaced with your own MP3, OGG or WAV file by
 * listing it in SW.AUDIO_FILES (see audio/README.txt). Missing files fall back quietly.
 */
(function (SW) {
  "use strict";

  // Add your own files here. Paths are relative to index.html.
  SW.AUDIO_FILES = {
    music: {
      // menu: "audio/music/menu.mp3",
    },
    sfx: {
      // thwip: "audio/sfx/thwip.wav",
    },
  };

  const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);

  // Each procedural track: tempo, root note, scale, chord progression (scale degrees),
  // and feel. The sequencer builds bass, chords, arpeggio, lead and drums from these.
  const SCALES = {
    minor: [0, 2, 3, 5, 7, 8, 10],
    dorian: [0, 2, 3, 5, 7, 9, 10],
    major: [0, 2, 4, 5, 7, 9, 11],
    phryg: [0, 1, 3, 5, 7, 8, 10],
    harm: [0, 2, 3, 5, 7, 8, 11],
  };
  const TRACKS = {
    menu: { bpm: 124, root: 50, scale: "dorian", prog: [0, 5, 3, 4], drums: "pop", lead: 0.7, wave: "sawtooth", seed: 3 },
    story: { bpm: 92, root: 52, scale: "major", prog: [0, 4, 5, 3], drums: "soft", lead: 0.4, wave: "triangle", seed: 7 },
    city: { bpm: 136, root: 52, scale: "dorian", prog: [0, 3, 4, 3], drums: "rock", lead: 0.8, wave: "square", seed: 11 },
    industrial: { bpm: 128, root: 45, scale: "phryg", prog: [0, 1, 0, 6], drums: "heavy", lead: 0.6, wave: "sawtooth", seed: 13 },
    subway: { bpm: 140, root: 47, scale: "minor", prog: [0, 6, 5, 6], drums: "break", lead: 0.6, wave: "square", seed: 17 },
    lab: { bpm: 118, root: 49, scale: "harm", prog: [0, 3, 4, 0], drums: "pulse", lead: 0.5, wave: "triangle", seed: 19 },
    museum: { bpm: 104, root: 51, scale: "harm", prog: [0, 5, 3, 4], drums: "sneak", lead: 0.5, wave: "triangle", seed: 23 },
    theater: { bpm: 110, root: 48, scale: "phryg", prog: [0, 1, 5, 4], drums: "sneak", lead: 0.6, wave: "sine", seed: 29 },
    carnival: { bpm: 150, root: 53, scale: "major", prog: [0, 3, 4, 0], drums: "pop", lead: 0.9, wave: "square", seed: 31 },
    park: { bpm: 112, root: 50, scale: "dorian", prog: [0, 6, 3, 4], drums: "tribal", lead: 0.5, wave: "triangle", seed: 37 },
    power: { bpm: 144, root: 46, scale: "minor", prog: [0, 5, 6, 4], drums: "pulse", lead: 0.7, wave: "sawtooth", seed: 41 },
    symbiote: { bpm: 100, root: 43, scale: "phryg", prog: [0, 1, 0, 5], drums: "heavy", lead: 0.4, wave: "sawtooth", seed: 43 },
    dimension: { bpm: 126, root: 54, scale: "harm", prog: [0, 2, 5, 4], drums: "break", lead: 0.6, wave: "sine", seed: 47 },
    finale: { bpm: 148, root: 45, scale: "harm", prog: [0, 5, 6, 4], drums: "heavy", lead: 0.9, wave: "sawtooth", seed: 53 },
    boss: { bpm: 156, root: 45, scale: "phryg", prog: [0, 1, 6, 5], drums: "heavy", lead: 0.9, wave: "sawtooth", seed: 59 },
    finalboss: { bpm: 164, root: 43, scale: "harm", prog: [0, 1, 5, 4], drums: "heavy", lead: 1, wave: "sawtooth", seed: 61 },
    credits: { bpm: 116, root: 52, scale: "major", prog: [0, 5, 3, 4], drums: "pop", lead: 0.8, wave: "triangle", seed: 67 },
    victory: { bpm: 140, root: 55, scale: "major", once: [0, 4, 7, 12, 7, 12, 16, 19] },
    defeat: { bpm: 90, root: 50, scale: "minor", once: [7, 5, 3, 0, -5] },
  };

  const Audio = {
    ctx: null,
    vol: { master: 0.8, music: 0.55, sfx: 0.8 },
    current: null,
    buffers: {},
    files: {},
    musicEl: null,
    noiseBuf: null,
    lastSfx: {},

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
    },

    init() {
      if (this.ctx) {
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
      try {
        this.ctx = new AC();
      } catch (error) {
        return;
      }
      const c = this.ctx;
      this.master = c.createGain();
      this.musicBus = c.createGain();
      this.sfxBus = c.createGain();
      this.comp = c.createDynamicsCompressor();
      this.musicBus.connect(this.master);
      this.sfxBus.connect(this.master);
      this.master.connect(this.comp);
      this.comp.connect(c.destination);
      // One second of white noise, reused by every noise-based sound.
      this.noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.applyVolumes();
      this.loadFiles();
      if (this.pendingMusic) {
        const m = this.pendingMusic;
        this.pendingMusic = null;
        this.music(m);
      }
      // iPhones and iPads only count the end of a touch or a click, not pointerdown. These stay
      // on for good, because Safari can stop the sound again at any time.
      for (const type of ["pointerdown", "touchend", "click", "keydown"]) {
        window.addEventListener(type, () => this.wake(), { capture: true, passive: true });
      }
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          this.ctx.suspend().catch(() => {});
          if (this.musicEl) this.musicEl.pause();
        } else this.wake();
      });
      this.wake();
    },

    setVolumes(v) {
      Object.assign(this.vol, v);
      this.applyVolumes();
    },

    applyVolumes() {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      this.master.gain.setTargetAtTime(this.vol.master, t, 0.02);
      this.musicBus.gain.setTargetAtTime(this.vol.music * 0.5, t, 0.02);
      this.sfxBus.gain.setTargetAtTime(this.vol.sfx * 0.7, t, 0.02);
      if (this.musicEl) {
        this.musicEl.volume = this.vol.master * this.vol.music;
        this.musicEl.muted = this.vol.master * this.vol.music === 0; // iPhones ignore volume
      }
    },

    // Loads custom files over http(s). From file:// browsers block this, so it's skipped.
    loadFiles() {
      if (location.protocol === "file:") return;
      const sfx = SW.AUDIO_FILES.sfx || {};
      for (const name of Object.keys(sfx)) {
        fetch(sfx[name])
          .then((r) => {
            if (!r.ok) throw new Error(r.status);
            return r.arrayBuffer();
          })
          .then((buf) => this.ctx.decodeAudioData(buf))
          .then((decoded) => (this.buffers[name] = decoded))
          .catch(() => console.info(`Custom sound "${name}" not loaded; using the built-in one.`));
      }
    },

    // ---------- music ----------
    music(name) {
      if (!this.ctx) {
        this.pendingMusic = name;
        return;
      }
      if (this.current === name) return;
      this.stopMusic();
      this.current = name;
      const file = (SW.AUDIO_FILES.music || {})[name];
      if (file && location.protocol !== "file:") {
        const el = new window.Audio(file);
        el.loop = !(name === "victory" || name === "defeat");
        el.volume = this.vol.master * this.vol.music;
        el.muted = this.vol.master * this.vol.music === 0; // iPhones ignore volume
        let fellBack = false;
        const fallback = () => {
          if (fellBack || this.current !== name || this.musicEl !== el) return;
          fellBack = true;
          console.info(`Custom music "${name}" not played; using the built-in track.`);
          this.musicEl = null;
          el.pause();
          this.startSequencer(name);
        };
        this.musicEl = el;
        el.addEventListener("error", fallback);
        // Refused outside a tap (iPhones): wake() starts it on the next one.
        el.play().catch((error) => error.name === "NotAllowedError" || fallback());
        return;
      }
      this.startSequencer(name);
    },

    stopMusic() {
      this.current = null;
      if (this.seqTimer) clearInterval(this.seqTimer);
      this.seqTimer = null;
      if (this.musicEl) {
        this.musicEl.pause();
        this.musicEl = null;
      }
      if (this.seqGain && this.ctx) {
        const g = this.seqGain;
        g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
        setTimeout(() => g.disconnect(), 600);
        this.seqGain = null;
      }
    },

    startSequencer(name) {
      const tr = TRACKS[name] || TRACKS.city;
      const c = this.ctx;
      const gain = c.createGain();
      gain.gain.value = 0;
      gain.gain.setTargetAtTime(1, c.currentTime, 0.3);
      gain.connect(this.musicBus);
      this.seqGain = gain;
      const beat = 60 / tr.bpm / 2; // eighth notes
      const scale = SCALES[tr.scale];
      const deg = (d, oct = 0) => {
        const n = scale.length;
        const o = Math.floor(d / n);
        const i = ((d % n) + n) % n;
        return tr.root + scale[i] + 12 * (o + oct);
      };
      if (tr.once) {
        tr.once.forEach((semi, i) => {
          const t = c.currentTime + 0.05 + i * beat;
          this.tone(gain, NOTE(tr.root + semi + 12), t, beat * (i === tr.once.length - 1 ? 4 : 1.2), "square", 0.12);
          this.tone(gain, NOTE(tr.root + semi), t, beat * 1.5, "triangle", 0.1);
        });
        return;
      }
      const rng = SW.U.rng(tr.seed);
      // A 16-step motif per bar, fixed per track so it's recognizable.
      const motif = [];
      for (let i = 0; i < 16; i++) motif.push(rng() < 0.55 ? rng.int(0, 6) : null);
      const motif2 = motif.map((m, i) => (i % 4 === 0 ? (m === null ? 2 : m) : rng() < 0.4 ? null : m));
      let step = 0;
      let next = c.currentTime + 0.1;
      const schedule = () => {
        if (!this.seqGain || this.seqGain !== gain) return;
        while (next < c.currentTime + 0.25) {
          const bar = Math.floor(step / 16) % tr.prog.length;
          const s = step % 16;
          const chord = tr.prog[bar];
          const section = Math.floor(step / 64) % 2;
          // bass
          if (s % 2 === 0) this.tone(gain, NOTE(deg(chord, -2) + (s % 8 === 6 ? 7 : 0)), next, beat * 1.6, "sawtooth", 0.09, 500);
          // chord pad on the bar
          if (s === 0) [0, 2, 4].forEach((k) => this.tone(gain, NOTE(deg(chord + k, 0)), next, beat * 15, "triangle", 0.025, 1800));
          // arpeggio
          if (s % 2 === 1) this.tone(gain, NOTE(deg(chord + [0, 2, 4, 7][(s >> 1) % 4], 1)), next, beat * 0.9, "square", 0.022, 2400);
          // lead motif
          const m = (section ? motif2 : motif)[s];
          if (m !== null && rng() < tr.lead + 0.1) this.tone(gain, NOTE(deg(chord + m, 1)), next, beat * 1.8, tr.wave, 0.035, 3200);
          this.drum(gain, tr.drums, s, next);
          next += beat;
          step++;
        }
      };
      schedule();
      this.seqTimer = setInterval(schedule, 60);
    },

    tone(dest, freq, t, dur, type, vol, cutoff) {
      const c = this.ctx;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      let node = o;
      if (cutoff) {
        const f = c.createBiquadFilter();
        f.type = "lowpass";
        f.frequency.value = cutoff;
        o.connect(f);
        node = f;
      }
      node.connect(g);
      g.connect(dest);
      o.start(t);
      o.stop(t + dur + 0.05);
    },

    noise(dest, t, dur, vol, type, freq, q = 1) {
      const c = this.ctx;
      const src = c.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = c.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = c.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f);
      f.connect(g);
      g.connect(dest);
      src.start(t, Math.random() * 0.5);
      src.stop(t + dur + 0.02);
    },

    drum(dest, style, s, t) {
      if (style === "soft") {
        if (s === 0 || s === 8) this.kick(dest, t, 0.25);
        if (s === 4 || s === 12) this.noise(dest, t, 0.08, 0.05, "highpass", 6000);
        return;
      }
      const kickOn = { rock: [0, 6, 8], heavy: [0, 3, 8, 10], pop: [0, 8], break: [0, 7, 10], pulse: [0, 4, 8, 12], sneak: [0, 10], tribal: [0, 3, 6, 10, 12] }[style] || [0, 8];
      if (kickOn.includes(s)) this.kick(dest, t, style === "heavy" ? 0.55 : 0.42);
      if (s === 4 || s === 12) {
        if (style === "tribal") this.tone(dest, 180, t, 0.18, "sine", 0.2);
        else this.noise(dest, t, 0.14, style === "sneak" ? 0.07 : 0.16, "bandpass", 1800, 0.8);
      }
      if (style !== "tribal" && s % 2 === 0) this.noise(dest, t, 0.03, style === "sneak" ? 0.03 : 0.05, "highpass", 8000);
      if (style === "break" && s === 14) this.noise(dest, t, 0.1, 0.12, "bandpass", 2200);
    },

    kick(dest, t, vol) {
      const c = this.ctx;
      const o = c.createOscillator();
      const g = c.createGain();
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.connect(g);
      g.connect(dest);
      o.start(t);
      o.stop(t + 0.25);
    },

    // ---------- sound effects ----------
    sfx(name, opts = {}) {
      if (!this.ctx || this.vol.sfx <= 0 || this.vol.master <= 0) return;
      const now = this.ctx.currentTime;
      // Rate-limit identical sounds so crowds don't clip.
      if (this.lastSfx[name] && now - this.lastSfx[name] < (opts.gap || 0.035)) return;
      this.lastSfx[name] = now;
      const out = this.sfxBus;
      if (this.buffers[name]) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.buffers[name];
        const g = this.ctx.createGain();
        g.gain.value = opts.vol || 1;
        src.connect(g);
        g.connect(out);
        src.start();
        return;
      }
      const t = now + 0.005;
      const v = opts.vol || 1;
      const r = (a, b) => a + Math.random() * (b - a);
      const sweep = (f0, f1, dur, type, vol, delay = 0) => {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(f0, t + delay);
        o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + delay + dur);
        g.gain.setValueAtTime(vol * v, t + delay);
        g.gain.exponentialRampToValueAtTime(0.0001, t + delay + dur);
        o.connect(g);
        g.connect(out);
        o.start(t + delay);
        o.stop(t + delay + dur + 0.02);
      };
      const nz = (dur, vol, type, f, q, delay = 0) => this.noise(out, t + delay, dur, vol * v, type, f, q);
      // a tone with a fast pitch wobble (for toots and burps)
      const wobble = (f0, f1, dur, type, vol, rate, depth, cutoff, delay = 0) => {
        const c = this.ctx;
        const o = c.createOscillator();
        const lfo = c.createOscillator();
        const lg = c.createGain();
        const f = c.createBiquadFilter();
        const g = c.createGain();
        const st = t + delay;
        o.type = type;
        o.frequency.setValueAtTime(f0, st);
        o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), st + dur);
        lfo.type = "square";
        lfo.frequency.value = rate;
        lg.gain.value = depth;
        lfo.connect(lg);
        lg.connect(o.frequency);
        f.type = "lowpass";
        f.frequency.value = cutoff;
        g.gain.setValueAtTime(0.0001, st);
        g.gain.exponentialRampToValueAtTime(vol * v, st + 0.03);
        g.gain.setValueAtTime(vol * v, st + dur * 0.7);
        g.gain.exponentialRampToValueAtTime(0.0001, st + dur);
        o.connect(f);
        f.connect(g);
        g.connect(out);
        o.start(st);
        lfo.start(st);
        o.stop(st + dur + 0.05);
        lfo.stop(st + dur + 0.05);
      };
      switch (name) {
        case "fart":
          wobble(r(95, 120), r(55, 70), 0.45, "sawtooth", 0.35, r(22, 30), 18, 700);
          nz(0.35, 0.18, "lowpass", 380);
          break;
        case "fartBig":
          wobble(r(75, 90), 42, 1.0, "sawtooth", 0.45, r(16, 22), 22, 600);
          nz(0.9, 0.25, "lowpass", 320);
          wobble(60, 40, 0.3, "square", 0.2, 30, 10, 400, 0.85);
          break;
        case "fartSqueak":
          wobble(r(320, 380), r(170, 210), 0.28, "square", 0.12, 45, 40, 1800);
          break;
        case "burp":
          wobble(130, 75, 0.6, "sawtooth", 0.3, 13, 25, 900);
          nz(0.5, 0.12, "bandpass", 500, 2);
          break;
        case "boing":
          sweep(160, 620, 0.35, "triangle", 0.18);
          sweep(620, 300, 0.25, "sine", 0.08, 0.3);
          break;
        case "pop":
          nz(0.06, 0.4, "highpass", 2500);
          sweep(900, 200, 0.08, "sine", 0.2);
          break;
        case "snore":
          nz(0.9, 0.22, "bandpass", 260, 3);
          wobble(70, 60, 0.9, "sawtooth", 0.08, 18, 8, 300);
          break;
        case "achoo":
          sweep(500, 900, 0.15, "triangle", 0.08);
          nz(0.4, 0.45, "bandpass", 2200, 1.2, 0.12);
          sweep(700, 180, 0.35, "sawtooth", 0.08, 0.12);
          break;
        case "camera":
          nz(0.04, 0.35, "highpass", 4000);
          nz(0.06, 0.25, "bandpass", 1500, 1, 0.08);
          break;
        case "munch":
          nz(0.09, 0.3, "bandpass", r(700, 1100), 2);
          break;
        case "strum":
          [0, 4, 7, 12].forEach((s, i) => sweep(NOTE(52 + s), NOTE(52 + s), 0.7, "sawtooth", 0.06, i * 0.025));
          nz(0.1, 0.1, "highpass", 3000);
          break;
        case "beep":
          sweep(r(700, 1100), r(700, 1100), 0.08, "square", 0.06);
          break;
        case "whistle":
          [0, 4, 7, 4].forEach((s, i) => sweep(NOTE(84 + s), NOTE(84 + s), 0.14, "sine", 0.06, i * 0.15));
          break;
        case "thwip":
          nz(0.12, 0.35, "bandpass", r(2500, 3200), 2);
          sweep(1800, 600, 0.1, "triangle", 0.12);
          break;
        case "swing":
          nz(0.35, 0.18, "bandpass", 700, 0.8);
          sweep(300, 120, 0.3, "sine", 0.08);
          break;
        case "zip":
          nz(0.18, 0.25, "highpass", 2500);
          sweep(500, 1400, 0.15, "triangle", 0.1);
          break;
        case "jump":
          sweep(260, 520, 0.12, "square", 0.06);
          break;
        case "djump":
          sweep(380, 760, 0.12, "square", 0.06);
          nz(0.1, 0.1, "highpass", 4000);
          break;
        case "land":
          nz(0.08, 0.2, "lowpass", 500);
          break;
        case "step":
          nz(0.03, 0.06, "lowpass", 900);
          break;
        case "punch":
          nz(0.08, 0.5, "lowpass", 1200);
          sweep(180, 60, 0.08, "sine", 0.4);
          break;
        case "kick":
          nz(0.1, 0.5, "lowpass", 900);
          sweep(140, 45, 0.12, "sine", 0.5);
          break;
        case "whiff":
          nz(0.08, 0.12, "bandpass", 1500, 1.5);
          break;
        case "hit":
          nz(0.06, 0.4, "bandpass", 2000);
          sweep(400, 120, 0.06, "square", 0.08);
          break;
        case "hitHeavy":
          nz(0.2, 0.6, "lowpass", 700);
          sweep(110, 35, 0.25, "sine", 0.6);
          break;
        case "webhit":
          nz(0.1, 0.3, "bandpass", 1200, 3);
          break;
        case "webbed":
          sweep(900, 300, 0.25, "triangle", 0.12);
          nz(0.2, 0.2, "bandpass", 1600, 4);
          break;
        case "finisher":
          sweep(200, 1200, 0.2, "sawtooth", 0.12);
          nz(0.3, 0.5, "lowpass", 800, 1, 0.12);
          sweep(120, 40, 0.3, "sine", 0.6, 0.12);
          break;
        case "dodge":
          nz(0.18, 0.2, "bandpass", 3500, 1);
          break;
        case "perfect":
          [880, 1320].forEach((f, i) => sweep(f, f, 0.12, "sine", 0.12, i * 0.05));
          break;
        case "hurt":
          sweep(300, 90, 0.25, "square", 0.15);
          nz(0.15, 0.3, "lowpass", 600);
          break;
        case "enemyHurt":
          sweep(r(220, 300), 100, 0.12, "sawtooth", 0.07);
          break;
        case "enemyDie":
          sweep(260, 50, 0.4, "sawtooth", 0.1);
          nz(0.25, 0.2, "lowpass", 600);
          break;
        case "token":
          sweep(1320, 1320, 0.06, "square", 0.05);
          sweep(1760, 1760, 0.12, "square", 0.05, 0.05);
          break;
        case "symbol":
          [0, 4, 7, 12, 16].forEach((s, i) => sweep(NOTE(76 + s), NOTE(76 + s), 0.25, "triangle", 0.13, i * 0.07));
          break;
        case "pickup":
          sweep(600, 1200, 0.15, "triangle", 0.14);
          break;
        case "heal":
          [0, 4, 7].forEach((s, i) => sweep(NOTE(72 + s), NOTE(72 + s), 0.2, "sine", 0.12, i * 0.06));
          break;
        case "break":
          nz(0.25, 0.5, "lowpass", 1400);
          nz(0.15, 0.3, "highpass", 3000, 1, 0.05);
          break;
        case "secret":
          [0, 3, 7, 10, 15].forEach((s, i) => sweep(NOTE(70 + s), NOTE(70 + s), 0.3, "sine", 0.11, i * 0.09));
          break;
        case "checkpoint":
          sweep(NOTE(79), NOTE(79), 0.15, "square", 0.08);
          sweep(NOTE(84), NOTE(84), 0.3, "square", 0.08, 0.12);
          break;
        case "special":
          sweep(120, 1200, 0.5, "sawtooth", 0.15);
          nz(0.6, 0.4, "bandpass", 900, 0.6, 0.2);
          break;
        case "teamup":
          [0, 7, 12, 19, 24].forEach((s, i) => sweep(NOTE(60 + s), NOTE(60 + s), 0.3, "sawtooth", 0.09, i * 0.06));
          nz(0.8, 0.4, "lowpass", 1200, 1, 0.3);
          break;
        case "powerReady":
          [0, 7, 12].forEach((s, i) => sweep(NOTE(74 + s), NOTE(74 + s), 0.15, "square", 0.07, i * 0.06));
          break;
        case "shoot":
          sweep(900, 200, 0.1, "square", 0.08);
          break;
        case "laser":
          sweep(1600, 400, 0.25, "sawtooth", 0.08);
          break;
        case "zap":
          nz(0.2, 0.35, "highpass", 3000);
          sweep(r(80, 120), 60, 0.2, "sawtooth", 0.15);
          break;
        case "fire":
          nz(0.4, 0.3, "lowpass", 1100);
          break;
        case "boom":
          nz(0.6, 0.7, "lowpass", 500);
          sweep(90, 30, 0.5, "sine", 0.6);
          break;
        case "splash":
          nz(0.4, 0.4, "bandpass", 900, 0.7);
          break;
        case "sand":
          nz(0.5, 0.3, "bandpass", 500, 0.5);
          break;
        case "roar":
          sweep(160, 70, 0.7, "sawtooth", 0.2);
          nz(0.7, 0.3, "lowpass", 600);
          break;
        case "laugh":
          [0, 1, 2, 3].forEach((i) => sweep(520 - i * 30, 380 - i * 30, 0.1, "square", 0.06, i * 0.13));
          break;
        case "portal":
          sweep(200, 1600, 0.4, "sine", 0.12);
          sweep(1600, 200, 0.4, "sine", 0.08, 0.2);
          break;
        case "alarm":
          [0, 1, 2].forEach((i) => sweep(880, 660, 0.18, "square", 0.08, i * 0.22));
          break;
        case "train":
          nz(1.2, 0.35, "lowpass", 300);
          sweep(440, 420, 0.6, "square", 0.05);
          break;
        case "bossDie":
          sweep(300, 30, 1.2, "sawtooth", 0.2);
          nz(1, 0.5, "lowpass", 800);
          break;
        case "levelup":
          [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => sweep(NOTE(64 + s), NOTE(64 + s), 0.25, "square", 0.07, i * 0.06));
          break;
        case "unlock":
          [0, 5, 9, 12].forEach((s, i) => sweep(NOTE(72 + s), NOTE(72 + s), 0.3, "triangle", 0.1, i * 0.08));
          break;
        case "achievement":
          [0, 4, 7, 11, 14].forEach((s, i) => sweep(NOTE(77 + s), NOTE(77 + s), 0.3, "sine", 0.1, i * 0.07));
          break;
        case "ui":
          sweep(700, 900, 0.05, "square", 0.04);
          break;
        case "uiBack":
          sweep(600, 400, 0.06, "square", 0.04);
          break;
        case "confirm":
          sweep(660, 660, 0.06, "square", 0.05);
          sweep(990, 990, 0.1, "square", 0.05, 0.06);
          break;
        case "denied":
          sweep(200, 150, 0.2, "square", 0.08);
          break;
        case "type":
          nz(0.02, 0.05, "highpass", 5000);
          break;
        case "talk":
          sweep(r(300, 420), r(250, 380), 0.05, "square", 0.025);
          break;
        default:
          sweep(500, 300, 0.08, "square", 0.05);
      }
    },
  };

  SW.Audio = Audio;
})(window.SW);
