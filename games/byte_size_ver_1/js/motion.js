/*
 * Everything in a level that moves by the clock: platforms, blasts, crushers. Each is a pure
 * function of the level's frame count, so the game and the level solver always agree.
 * Coordinates in the map files are in tiles; the results here are in pixels.
 */
import { T } from "./physics.js";

const PI2 = Math.PI * 2;

// Top left corner of a moving platform at frame t
export function platformAt(o, t) {
  const k = ((t + (o.phase || 0)) % o.period) / o.period;
  if (o.mode === "circle") return [(o.x + Math.cos(k * PI2 * (o.dir || 1)) * o.r) * T, (o.y + Math.sin(k * PI2 * (o.dir || 1)) * o.r) * T];
  const s = (1 - Math.cos(k * PI2)) / 2; // eases at both ends
  return [(o.x + (o.dx || 0) * s) * T, (o.y + (o.dy || 0) * s) * T];
}

// Zappers, flames: "off", "warn" (safe, but about to fire) or "on"
export function pulse(o, t) {
  const k = (t + (o.phase || 0)) % (o.on + o.off);
  return k < o.off - 34 ? "off" : k < o.off ? "warn" : "on";
}

// How far a crusher has dropped, in pixels: waits, slams, rests, rises
export function crusherDrop(o, t) {
  const p = o.period || 180, k = (t + (o.phase || 0)) % p, far = o.drop * T;
  const slam = p * 0.45, rest = slam + 10, up = rest + 26;
  if (k < slam) return k > slam - 24 ? -Math.sin((k - slam + 24) * 0.9) * 1.5 : 0;
  if (k < rest) return (far * ((k - slam) / 10) ** 2);
  if (k < up) return far;
  return far * Math.max(0, 1 - (k - up) / (p - up - 6));
}

// The physics environment at frame t. `state` holds what the player has changed.
export function environment(level, map, t, state = {}) {
  map.time = t;
  map.switched = !!state.switched;
  const plats = [], boxes = [], fields = [], springs = [];
  level.objects.forEach((o, id) => {
    switch (o.t) {
      case "platform": {
        const [x, y] = platformAt(o, t), [px, py] = platformAt(o, t - 1);
        plats.push({ id, x, y, w: o.w * T, dx: x - px, dy: y - py });
        break;
      }
      case "fall": {
        const f = state.fallen?.[id];
        if (f && f.gone) break;
        plats.push({ id, x: o.x * T, y: o.y * T + (f ? f.y : 0), w: 2 * T, dx: 0, dy: f ? f.vy : 0 });
        break;
      }
      case "gate":
        if (!state.open?.[o.group]) boxes.push({ id, x: o.x * T, y: o.y * T, w: T, h: o.h * T });
        break;
      case "crusher":
        boxes.push({ id, x: o.x * T, y: o.y * T + crusherDrop(o, t) - 26, w: 2 * T, h: 26, crusher: true });
        break;
      case "fan":
        if (!o.group || state.open?.[o.group]) fields.push({ id, x: o.x * T + 2, y: (o.y + 1 - o.h) * T, w: 2 * T - 4, h: o.h * T, fy: -0.62, max: -(o.power || 3.1) });
        break;
      case "stream":
        fields.push({ id, x: o.x * T, y: o.y * T, w: o.w * T, h: o.h * T, fx: o.fx || 0, fy: o.fy || 0, max: -2.6 });
        break;
      case "spring":
        springs.push({ id, x: o.x * T + 1, y: o.y * T + 5, w: 14, power: o.power });
        break;
    }
  });
  return { map, plats, boxes, fields, springs };
}
