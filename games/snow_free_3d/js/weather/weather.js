// Three kinds of snowfall. A run starts with one of them and drifts from one to the next while it lasts.
import { lerp, smooth } from '../core/utils.js';

// flakes: share of all flakes. fall and wind in m/s. storm: how gray the sky is. fog: density of the haze.
export const WEATHER = {
  light: { name: 'Light snow', flakes: 0.22, fall: 1.3, wind: 1.6, storm: 0.0, fog: 0.00125, gust: 0.3 },
  medium: { name: 'Snowfall', flakes: 0.55, fall: 2.1, wind: 4.2, storm: 0.42, fog: 0.0026, gust: 0.6 },
  heavy: { name: 'Snowstorm', flakes: 1.0, fall: 3.2, wind: 9.5, storm: 0.88, fog: 0.0052, gust: 1.0 },
};
const NEXT = { light: ['medium', 'medium', 'heavy'], medium: ['light', 'heavy', 'light'], heavy: ['medium', 'medium', 'light'] };
const NUMS = ['flakes', 'fall', 'wind', 'storm', 'fog', 'gust'];

export class Weather {
  constructor(random = Math.random) { this.rand = random; this.now = { ...WEATHER.light }; this.start(); }
  start(kind = null) { const keys = Object.keys(WEATHER); this.kind = kind || keys[Math.floor(this.rand() * keys.length)]; this.from = this.to = WEATHER[this.kind]; this.t = 1; this.left = 28 + this.rand() * 30; this.angle = this.rand() * 0.9 - 0.45 + (this.rand() < 0.5 ? 0 : Math.PI); this.turn = this.angle; this.time = 0; Object.assign(this.now, this.from); }
  update(dt) {
    this.time += dt; this.left -= dt; if (this.left <= 0) { const list = NEXT[this.kind]; this.from = { ...this.now }; this.kind = list[Math.floor(this.rand() * list.length)]; this.to = WEATHER[this.kind]; this.t = 0; this.left = 40 + this.rand() * 35; this.turn = this.angle + (this.rand() - 0.5) * 1.2; this.changed = true; }
    if (this.t < 1) { this.t = Math.min(1, this.t + dt / 14); const k = smooth(0, 1, this.t); for (const n of NUMS) this.now[n] = lerp(this.from[n], this.to[n], k); } this.angle += (this.turn - this.angle) * (1 - Math.exp(-dt * 0.15));
    const g = 1 + this.now.gust * (0.45 * Math.sin(this.time * 0.7) + 0.3 * Math.sin(this.time * 1.9 + 1)); this.x = Math.cos(this.angle) * this.now.wind * g; this.z = Math.sin(this.angle) * this.now.wind * g + this.now.wind * 0.35;
  }
}
