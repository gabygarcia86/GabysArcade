// The wind over the whole field. It turns slowly, never blows evenly, and gets stronger with bad weather. The
// gusts themselves travel over the grass in the shaders: this class only says where to, how fast and how hard.
import { clamp, damp, lerp, TAU, wrapAngle } from '../core/utils.js';
import { G } from '../effects/shading.js';

const REPEAT = 99840; // metres after which every pattern of gusts starts over

export class WindSystem {
  constructor() {
    this.angle = Math.random() * TAU;
    this.want = this.angle;
    this.strength = 0.5;
    this.gusty = 0.5;
    this.time = Math.random() * 100;
    this.turnIn = 20;
    this.x = Math.sin(this.angle);
    this.z = Math.cos(this.angle);
    this.now = 0; // how hard it blows right here, for the sound
  }
  // force: 0 calm to 1 storm
  update(dt, force) {
    this.time += dt;
    this.turnIn -= dt;
    if (this.turnIn < 0) { this.turnIn = 18 + Math.random() * 30; this.want = this.angle + (Math.random() - 0.5) * 2.2; }
    this.angle += clamp(wrapAngle(this.want - this.angle), -1, 1) * dt * 0.09;
    const t = this.time, breath = 0.5 + 0.5 * Math.sin(t * 0.21) * Math.sin(t * 0.083 + 1.3);
    this.strength = damp(this.strength, lerp(0.30, 0.52, breath) + force * 0.85, 0.5, dt);
    this.gusty = damp(this.gusty, lerp(0.35, 0.65, breath) + force * 0.3, 0.5, dt);
    this.x = Math.sin(this.angle);
    this.z = Math.cos(this.angle);
    const speed = 2.6 + this.strength * 7.5, g = G.uGust.value;
    g.set((g.x + this.x * speed * dt) % REPEAT, (g.y + this.z * speed * dt) % REPEAT);
    G.uWind.value.set(this.x, this.z, this.strength, this.gusty);
    this.now = this.strength * (0.7 + 0.3 * Math.sin(t * 0.9) * Math.sin(t * 0.37 + 2) + 0.25 * Math.sin(t * 0.23));
  }
  shift(dx, dz) { G.uGust.value.x += dx; G.uGust.value.y += dz; } // the gusts stay where they are when the zero point moves
}
