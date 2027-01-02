// The weather and the time of day. Weather changes at random moments and always gradually: clouds first, then rain
// or snow, then wet stones or a white field that take their time to dry or melt.
import { WEATHER } from '../config.js';
import { clamp, damp, lerp, smooth } from '../core/utils.js';
import { G } from '../effects/shading.js';
import { DAY } from './Environment.js';

// gloom: how gray the sky is, fog, wind: how much stronger it blows, calm: how much life there is in the air
const KINDS = {
  clear: { name: 'Clear', gloom: 0, fog: 0, raining: 0, snowing: 0, wind: 0 },
  rain: { name: 'Light rain', gloom: 0.58, fog: 0.22, raining: 0.6, snowing: 0, wind: 0.3 },
  storm: { name: 'Thunderstorm', gloom: 0.96, fog: 0.34, raining: 1.3, snowing: 0, wind: 0.95 },
  snow: { name: 'Snow', gloom: 0.52, fog: 0.55, raining: 0, snowing: 1, wind: 0.12 },
};
const PARTS = ['gloom', 'fog', 'raining', 'snowing', 'wind'];
const between = ([a, b]) => a + Math.random() * (b - a);

export class WeatherSystem {
  constructor() {
    this.now = { gloom: 0, fog: 0, raining: 0, snowing: 0, wind: 0 };
    this.wet = 0;
    this.snow = 0;
    this.flash = 0;
    this.flashes = true; // the player can switch lightning off
    this.enabled = true;
    this.onThunder = null; // (how near, 0 to 1)
    this.onChange = null; // (name)
    this.reset();
  }
  // day: a name from DAY, or a number: 0 is the first one, 1 the second, and everything in between
  reset({ kind = 'clear', day = 0, dayMinutes = WEATHER.dayMinutes, keep = false } = {}) {
    this.kind = kind;
    this.from = { ...KINDS[kind] };
    this.t = 1;
    this.next = between(WEATHER.first);
    this.day = typeof day === 'string' ? DAY.indexOf(day) : day;
    this.dayMinutes = dayMinutes;
    this.strikes = [];
    this.strikeIn = 5;
    if (keep) return;
    for (const p of PARTS) this.now[p] = KINDS[kind][p];
    this.wet = clamp(this.now.raining, 0, 1);
    this.snow = this.now.snowing;
    this.flash = 0;
  }
  // The time of day for a new game: mostly day, sometimes a sunrise, a sunset or a night
  static pickDay() {
    const pick = WEATHER.begin;
    let r = Math.random() * Object.values(pick).reduce((a, b) => a + b, 0), list = WEATHER.times.day;
    for (const k in pick) { r -= pick[k]; if (r <= 0) { list = WEATHER.times[k]; break; } }
    return list[Math.floor(Math.random() * list.length)];
  }
  // What the sky looks like in one or two words, and which sign fits
  get sky() {
    if (this.kind !== 'clear') return { name: this.name, icon: this.kind };
    const m = this.mood(), now = m.t < 0.5 ? m.a : m.b;
    return { sunrise: { name: 'Sunrise', icon: 'sunrise' }, sunset: { name: 'Sunset', icon: 'sunset' }, moonlit: { name: 'Clear night', icon: 'night' } }[now] || { name: this.name, icon: 'clear' };
  }
  get name() { return KINDS[this.kind].name; }
  change(kind) {
    if (kind === this.kind) return;
    this.from = { ...this.now };
    this.kind = kind;
    this.t = 0;
    this.next = between(WEATHER.every) + WEATHER.change;
    this.onChange?.(kind, KINDS[kind].name);
  }
  _pick() {
    const list = { ...WEATHER.chances };
    delete list[this.kind];
    if (this.kind === 'rain' || this.kind === 'storm') delete list.snow; // rain clears up before it can snow
    if (this.kind === 'snow') { delete list.rain; delete list.storm; }
    let r = Math.random() * Object.values(list).reduce((a, b) => a + b, 0);
    for (const k in list) { r -= list[k]; if (r <= 0) return k; }
    return 'clear';
  }
  update(dt) {
    this.day = (this.day + (dt / 60 / this.dayMinutes) * DAY.length) % DAY.length;
    this.next -= dt;
    if (!this.enabled) { if (this.kind !== 'clear') this.change('clear'); } else if (this.next < 0) this.change(this._pick());
    const to = KINDS[this.kind], n = this.now;
    if (this.t < 1) {
      this.t = Math.min(1, this.t + dt / WEATHER.change);
      const sky = smooth(0, 0.8, this.t), fall = this.kind === 'clear' ? smooth(0, 0.6, this.t) : smooth(0.4, 1, this.t); // the sky darkens before the first drop, and the last drop falls before it clears
      for (const p of PARTS) n[p] = lerp(this.from[p], to[p], p === 'raining' || p === 'snowing' ? fall : sky);
    }
    // wet and white
    this.wet = damp(this.wet, clamp(n.raining * 1.4, 0, 1), n.raining > 0.1 ? 0.13 : 0.035, dt);
    this.snow = n.snowing > 0.05 ? Math.min(1, this.snow + dt * n.snowing / 48) : Math.max(0, this.snow - dt * (0.018 + n.raining * 0.03));
    G.uWet.value = this.wet;
    G.uSnow.value = smooth(0, 1, this.snow);
    this._lightning(dt);
  }
  // Far away and behind the clouds: a soft flicker over about half a second, and thunder a while later
  _lightning(dt) {
    if (this.kind === 'storm' && this.t > 0.7) {
      this.strikeIn -= dt;
      if (this.strikeIn < 0) {
        const near = Math.random() ** 1.6;
        this.strikeIn = 6 + Math.random() * 13;
        this.strikes.push({ t: 0, near, angle: Math.random() * 6.28, thunder: lerp(4.5, 0.9, near) });
      }
    }
    let light = 0;
    for (const s of this.strikes) {
      s.t += dt;
      const f = Math.exp(-(((s.t - 0.09) / 0.06) ** 2)) * 0.8 + Math.exp(-(((s.t - 0.34) / 0.16) ** 2)) * 0.55;
      if (f > light) { light = f * lerp(0.35, 0.9, s.near); this.boltAngle = s.angle; }
      if (!s.heard && s.t > s.thunder) { s.heard = true; this.onThunder?.(s.near); }
    }
    this.strikes = this.strikes.filter((s) => !s.heard);
    this.flash = this.flashes ? light : 0;
  }
  // The two moods of the day around this moment, and how far it is between them
  mood() {
    const i = Math.floor(this.day) % DAY.length;
    return { a: DAY[i], b: DAY[(i + 1) % DAY.length], t: smooth(0.3, 1, this.day - Math.floor(this.day)) };
  }
  get night() { const m = this.mood(); return m.a === 'moonlit' ? 1 - m.t : m.b === 'moonlit' ? m.t : 0; }
}
