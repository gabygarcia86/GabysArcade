/* Funny rooms, part five: the Roach Room, home of the roachweight champion. */
import * as THREE from "three";
import { chatty } from "./common.js";
import { crowd } from "./kit.js";
import { boxGeo, mergeGeo, at } from "../world/geometry.js";
import { model } from "../core/assets.js";
import { glow } from "../core/materials.js";
import { pick, rand, clamp, damp, dampAngle, wrap, smooth } from "../core/util.js";

const G = (fn) => ({ build: fn });
/** How high the top of a model is, to put a roach on it. */
const topOf = (name, s = 1) => model(name).box.max.y * s;
const COATS = ["#7a3a16", "#8a431a", "#66300f", "#94501f", "#5a2a12", "#a05a24"];

/** Roaches on any surface: put(i, x, y, z, up, heading, size, step) stands one on the plane with normal `up`. */
function roaches(r, n) {
  const body = r.swarm("roach", n, { hide: ["LegsA", "LegsB"] }), legs = ["LegsA", "LegsB"].map((k) => r.swarm("roach", n, { only: [k], shadow: false }));
  for (let i = 0; i < n; i++) { const c = COATS[i % COATS.length]; for (const s of [body, ...legs]) s.color(i, c); }
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), B = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, "YXZ");
  return {
    put(i, x, y, z, up, head, s, step, sway = 0) {
      Y.set(...up); Z.set(...head).normalize(); X.crossVectors(Y, Z);
      if (sway) Z.addScaledVector(X, sway).normalize(), X.crossVectors(Y, Z);
      E.setFromRotationMatrix(B.makeBasis(X, Y, Z));
      body.set(i, x, y, z, E.x, E.y, E.z, s);
      legs.forEach((l, k) => {
        const a = step + k * Math.PI, f = step ? Math.sin(a) * 0.045 * s : 0, h = step ? Math.max(0, Math.cos(a)) * 0.014 * s : 0;
        l.set(i, x + Z.x * f + Y.x * h, y + Z.y * f + Y.y * h, z + Z.z * f + Y.z * h, E.x, E.y, E.z, s);
      });
      return E;
    },
  };
}

// ---------- 36. The Roach Room: whoever left that pizza out is going to pay for it ----------
const roach_room = G((r) => {
  const rng = r.rng, L = r.hw;
  r.look({ floor: { tex: "tiles", color: "#c9c3a4" }, wall: { tex: "plaster", color: "#a9b48c" }, ceil: { tex: "ceiling", color: "#ddd9bf" }, skirt: "#4a3a28" });
  r.mood = { ...r.mood, ambient: 0.42, color: "#fff3d0", keyColor: "#ffeec4", env: 0.42, fog: 0.004, fogColor: "#2a2614" };
  r.panels(2, 2, { power: 0.75, color: "#fbf0c0" });
  r.panels(2, 2, { w: 2.6, d: 2.6, power: 0.7, reach: 5.5, color: "#ffffff" });

  // ---------- the ring and the champion ----------
  const DECK = 0.31, S = 1.36, HOME = 0.7;
  r.prop("boxing_ring", 0, 0, { solid: false, keep: true }); r.solid(0, 0, 4.3, 4.3, 1.62);
  const champ = r.rig("roach_boxer", 0, 0, { s: S, solid: false }), P = champ.parts, obj = champ.obj;
  obj.position.y = DECK; obj.rotation.y = HOME;
  const jaw0 = P.Jaw.position.y, brow0 = P.BrowL.position.y;
  const F = { x: 0, z: 0, state: "up", hits: 0, talk: 0, blink: 2, fall: 0, hurt: 0, duck: 0, side: 1, next: 0, until: 0, flurry: 0, punch: { L: 0, R: 0 }, ready: 0, eye: 0, down: 0 };
  const says = (t) => { F.talk = r.say(null, t, { name: "Crusher McCrumbs, Roachweight Champion", voice: "giant", pitch: 1.35 }); };
  const headAt = () => [F.x, DECK + 1.6 * S, F.z];
  const jab = (arm) => { F.punch[arm] = 1; r.sfx("whoosh", F.x, 1.9, F.z, { vol: 0.35, rate: 1.4 }); };
  const crowdGoes = { wild: 0 };
  const cheer = (secs = 2.5) => { crowdGoes.wild = Math.max(crowdGoes.wild, secs); r.sfx("cheer", 0, 1, 0, { vol: 0.55, rate: 1.5 }); };
  r.tick((dt, t) => {
    const near = r.here && Math.hypot(r.p.x, r.p.z) < 5.2, up = F.state === "up";
    for (const k of ["talk", "hurt", "duck", "flurry"]) F[k] = Math.max(0, F[k] - dt);
    F.blink -= dt; if (F.blink < -0.13) F.blink = rand(1.5, 4);
    F.fall = damp(F.fall, up ? 0 : 1, up ? 5 : 7, dt);
    // he follows you along the ropes, or trains on his own
    if (up) {
      const w = near ? 1 : 0, a = Math.atan2(r.p.x, r.p.z) + 0.3 * Math.sin(t * 0.9), lim = 1.02;
      const gx = w ? clamp(Math.sin(a) * 1.6, -lim, lim) : Math.sin(t * 0.5) * 0.7, gz = w ? clamp(Math.cos(a) * 1.6, -lim, lim) : Math.cos(t * 0.37) * 0.7;
      F.x = damp(F.x, gx, 1.8, dt); F.z = damp(F.z, gz, 1.8, dt);
      const face = r.here ? Math.atan2(r.p.x - F.x, r.p.z - F.z) : t * 0.4;
      obj.rotation.y = dampAngle(obj.rotation.y, face, 6, dt);
      // shadowboxing, and a real fight once somebody starts one
      if (t > F.next) { const busy = F.flurry > 0; F.next = t + (busy ? 0.17 : rand(0.5, 2.2)); F.side = -F.side; if (F.hurt <= 0) jab(F.side > 0 ? "L" : "R"); }
    }
    const hop = up ? Math.abs(Math.sin(t * 5.2)) : 0, down = smooth(F.fall), swing = Math.sin(t * 5.2), wild = up ? 0 : 1;
    obj.position.set(F.x, DECK + hop * 0.05 * S + down * 0.33 * S, F.z);
    obj.rotation.x = -down * (Math.PI / 2 - 0.06) - (F.hurt > 0 && up ? 0.22 * F.hurt : 0);
    obj.rotation.z = up ? F.duck * 0.75 * F.side : 0.05 * Math.sin(t * 9);
    P.Body.rotation.set(up ? 0.1 : 0, 0.1 * swing + (F.punch.L - F.punch.R) * -0.35, 0.03 * swing);
    for (const [k, s] of [["L", 1], ["R", -1]]) {
      const p = (F.punch[k] = Math.max(0, F.punch[k] - dt * 4.2)), q = Math.sin(Math.min(1, (1 - p) * 1.05) * Math.PI) * (p > 0 ? 1 : 0), flail = Math.sin(t * 13 + s);
      const A = P[`Arm1${k}`].rotation, B = P[`Fore1${k}`].rotation, a = P[`Arm2${k}`].rotation, b = P[`Fore2${k}`].rotation, g = 0.09 * Math.sin(t * 5.2 + s);
      A.set(wild ? -1.3 + 0.5 * flail : -0.85 + g - q * 0.8, 0, wild ? s * 0.5 : -s * (0.02 + 0.2 * q)); B.set(wild ? -0.4 : -1.75 + q * 1.65, 0, -s * 0.22 * (1 - q));
      a.set(wild ? -1.2 - 0.5 * flail : -0.5 - g, 0, wild ? s * 0.4 : s * 0.12); b.set(wild ? -0.5 : -1.35 + g * 2, 0, -s * 0.3);
      const G = P[`Leg${k}`].rotation, H = P[`Shin${k}`].rotation, st = Math.sin(t * 5.2 + (s > 0 ? 0 : 1.6));
      G.set(wild ? -0.9 + 0.5 * Math.sin(t * 12 + s * 1.5) : -0.2 + s * 0.16 + 0.1 * st, 0, s * 0.1); H.set(wild ? 0.7 : 0.3 - 0.08 * st, 0, 0);
      P[`Feeler${k}`].rotation.set(0.14 * Math.sin(t * 2.3 + s) + (F.hurt > 0 ? 0.6 : 0), 0, 0.12 * Math.sin(t * 1.7 + s * 2));
      const lid = up ? (F.blink < 0 ? 1.4 : F.hurt > 0 ? 1.1 : 0.12) : 0.5 + s * 0.35; P[`Lid${k}`].rotation.x = damp(P[`Lid${k}`].rotation.x, lid, 26, dt);
      P[`Brow${k}`].position.y = brow0 + (up ? 0.006 * Math.sin(t * 2) : 0.03); P[`Brow${k}`].rotation.z = up ? s * 0.22 : -s * 0.3;
      P[`Eye${k}`].rotation.set(up ? 0.12 : 0.25 * Math.sin(t * 7), up ? 0 : 0.5 * Math.cos(t * 7 + s), 0);
    }
    P.Head.rotation.set((up ? 0.22 : 0.15 * Math.sin(t * 6)) - F.hurt * 1.3, up ? 0.08 * Math.sin(t * 2.1) : 0.3 * Math.sin(t * 4), F.hurt * 0.6 * F.side);
    P.Jaw.position.y = jaw0 - (F.talk > 0 ? 0.022 + 0.02 * Math.sin(t * 17) : up ? 0.004 : 0.03);
    if (!up && r.here && Math.random() < dt * 5) { const h = obj.rotation.y; r.burst("star", F.x - Math.sin(h) * 1.6 * S, DECK + 0.9, F.z - Math.cos(h) * 1.6 * S, 1, { spread: 0.3 }); }
    fight.x = F.x; fight.z = F.z; fight.y = DECK + 1.25 * S;
    if (up && r.here && t < F.until && t > F.ready + 1.3 && r.range(F.x, F.z) < 2.15 && Math.random() < dt * 0.35) counter();
  });
  const counter = () => {
    F.ready = r.t + 0.9; F.side = -F.side; jab(F.side > 0 ? "L" : "R");
    r.after(0.11, () => { if (!r.here || r.range(F.x, F.z) > 2.3) return; const dx = r.p.x - F.x, dz = r.p.z - F.z, d = Math.hypot(dx, dz) || 1; r.shove(dx / d, dz / d, 3.2); r.sfx("punch", r.p.x, 1.5, r.p.z); r.sfx("ow", r.p.x, 1.5, r.p.z, { vol: 0.6 }); r.burst("star", r.p.x + r.lookDir.x * 0.6, 1.6, r.p.z + r.lookDir.z * 0.6, 7); r.msg(pick(["Boop. Right in the lanyard.", "You were just jabbed by a cockroach.", "HR has a form for this. It has a drawing of a roach on it.", "He has three more arms where that came from."])); cheer(1.2); });
  };
  const KO = 5;
  const fight = r.use({ x: 0, y: 1.9, z: 0, size: 0.75, range: 3.1, label: "THROW A PUNCH", when: () => F.state === "up" && r.t > F.ready, on: () => {
    F.ready = r.t + 0.45; F.until = r.t + 14;
    r.sfx("whoosh", r.p.x, 1.4, r.p.z, { vol: 0.5, rate: 1.2 });
    if (Math.random() < 0.34) { F.duck = 0.55; F.side = -F.side; if (Math.random() < 0.5) r.after(0.45, () => F.state === "up" && counter()); else says(pick(["TOO SLOW.", "I HAVE DODGED SLIPPERS FASTER THAN YOU.", "I LIVED UNDER A FRIDGE. I SEE EVERYTHING.", "WAS THAT A PUNCH OR A BREEZE?"])); return; }
    F.hits++; F.hurt = 0.45; F.side = -F.side;
    const [x, y, z] = headAt(); r.sfx("punch", x, y, z, { rate: 0.9 + F.hits * 0.05 }); r.burst("star", x, y, z, 10); F.x -= Math.sin(obj.rotation.y) * 0.16; F.z -= Math.cos(obj.rotation.y) * 0.16;
    if (F.hits < KO) { if (F.hits === 2) r.after(0.3, () => says(pick(["HA. THAT TICKLED MY THORAX.", "MY MOTHER HITS HARDER. SHE HAS SIX LEGS."]))); if (F.hits === KO - 1) r.after(0.3, () => says("OKAY. OW. ACTUALLY, OW.")); return; }
    // down he goes: on his back, like every roach before him
    F.state = "down"; F.down++; F.hits = 0; r.sfx("ow", x, y, z, { rate: 0.6 });
    r.after(0.35, () => { r.sfx("thud", F.x, DECK, F.z, { vol: 1 }); r.burst("smoke", F.x, DECK + 0.1, F.z, 10); cheer(6); });
    const n = 8; for (let i = 1; i <= n; i++) r.after(0.8 + i * 0.62, () => r.say(null, `${i}!`, { name: "Referee (also a roach)", voice: "tiny" }));
    r.after(1.2 + n * 0.62 + 0.4, () => { r.sfx("ringbell", 2.9, 1, 2.9); F.state = "up"; F.until = 0; F.ready = r.t + 1.5; cheer(3); r.after(0.6, () => says(F.down % 3 === 0 ? "WE SURVIVED THE DINOSAURS. YOU ARE A TUESDAY." : pick(["YOU CANNOT KEEP A ROACH DOWN. ASK ANYONE.", "I CAN LIVE A WEEK WITHOUT MY HEAD. YOU BARELY RATTLED IT.", "NICE HOOK. YOU'RE HIRED. BRING CRUMBS."]))); });
  } });
  let hello = 0;
  r.tick(() => { if (!r.here || F.state !== "up" || r.t < hello || r.t < F.until || Math.hypot(r.p.x, r.p.z) > 3.7) return; hello = r.t + 24; says(pick(["YOU LEFT A SANDWICH OUT IN 2009. I REMEMBER.", "FLOAT LIKE A CRUMB. STING LIKE A BEE. I DON'T KNOW. I'M A ROACH.", "SIX LIMBS. FOUR GLOVES. NO MERCY.", "I STARTED AT THE BOTTOM. OF THE TRASH CAN."])); });

  // ---------- the crowd ----------
  const seats = []; for (let k = 0; k < 4; k++) for (const u of [-1.95, -1.3, 1.3, 1.95]) { const c = [0, 1, 0, -1][k], s = [1, 0, -1, 0][k], d = 2.62 + (Math.abs(u) > 1.5 ? 0.08 : 0); seats.push([u * s + d * c, -u * c + d * s]); }
  const FOAM = seats.filter((_, i) => i % 3 === 1), PLAIN = seats.filter((_, i) => i % 3 !== 1);
  for (const [x, z] of seats) r.round(x, z, 0.24, 1.1, { extra: { noStand: true } });
  const fans = [[FOAM, r.swarm("roach_fan", FOAM.length)], [PLAIN, r.swarm("roach_fan", PLAIN.length, { hide: ["Foam"] })]].flatMap(([list, sw]) => list.map(([x, z], i) => { sw.color(i, rng.pick(COATS)); return { sw, i, x, z, ry: Math.atan2(-x, -z), s: rng.range(0.5, 0.62), seed: rng.range(0, 6) }; }));
  r.tick((dt, t) => {
    crowdGoes.wild = Math.max(0, crowdGoes.wild - dt); const w = Math.min(1, crowdGoes.wild);
    for (const f of fans) { const v = 4 + 5 * w; f.ph = (f.ph ?? f.seed) + dt * v; f.look = dampAngle(f.look ?? f.ry, Math.atan2(F.x - f.x, F.z - f.z), 3, dt); f.sw.set(f.i, f.x, Math.abs(Math.sin(f.ph)) * (0.025 + 0.2 * w), f.z, 0.06 * Math.sin(f.ph), f.look + 0.1 * Math.sin(f.ph * 0.5), 0.09 * Math.sin(f.ph + f.seed), f.s); }
  });

  // ---------- the bell ----------
  const bx = 3.25, bz = 3.25; r.prop("round_table", bx, bz, { s: 0.8, keep: true });
  const bell = r.rig("ring_bell", bx - 0.1, bz - 0.1, { y: 0.61, s: 1.35, ry: Math.PI / 4, solid: false }); r.prop("trophy", bx + 0.24, bz + 0.12, { y: 0.61, s: 0.8, solid: false, keep: true });
  let ding = 0; r.tick((dt, t) => { ding = Math.max(0, ding - dt); bell.parts.Hammer.rotation.z = ding > 0 ? 0.28 * Math.abs(Math.sin(t * 15)) : 0; });
  r.use({ x: bx - 0.1, y: 0.82, z: bz - 0.1, size: 0.42, label: "RING THE BELL", when: () => ding <= 0 && F.state === "up", on: () => { ding = 1.1; F.flurry = 3; F.next = 0; F.until = r.t + 10; r.sfx("ringbell", bx, 0.9, bz); cheer(3.5); r.after(0.9, () => says(pick(["ROUND ONE. ALSO THE LAST ONE.", "DING DING. THAT'S THE SOUND OF LUNCH.", "LET'S GET READY TO CRUMBLE!", "IN THIS CORNER: ME. IN ALL THE OTHER CORNERS: MY FAMILY."]))); } });

  // ---------- a break room nobody dares to clean ----------
  const spots = []; // roaches that sit on things: x, y, z, heading
  const sit = (x, y, z, ry = rng.range(0, 6.28)) => spots.push([x, y, z, ry]);
  const wall = (name, w, u, d, o = {}) => { const p = r.wallPoint(w, u, d); return r.prop(name, p.x, p.z, { ry: p.ry, ...o }); };
  wall("kitchen_counter", "N", -4.6, 0.36); wall("fridge", "W", -4.75, 0.4, { solid: true }); sit(-6.1, topOf("fridge"), -4.75, 1.5);
  wall("vending_machine", "E", -4.9, 0.46); wall("couch", "S", -4.6, 0.55, { color: "#7d6a3c", solid: true }); wall("shelf_metal", "E", 4.6, 0.3); wall("water_cooler", "N", 3.1, 0.26); wall("filing_cabinet", "W", 2.9, 0.36);
  r.prop("round_table", -4.3, -3.6, { keep: true }); r.prop("pizza_box", -4.35, -3.6, { y: 0.755, ry: 0.5, solid: false, keep: true }); sit(-4.05, 0.755, -3.2, 3.6); sit(-4.72, 0.755, -3.85, 0.9);
  r.prop("chair_plain", -3.5, -4.3, { ry: -0.6, color: "#b0522e" }); r.prop("chair_plain", -5.2, -2.9, { ry: 2.2, color: "#b0522e" });
  const floorPizza = (x, z, ry) => { r.prop("pizza_box", x, z, { ry, solid: false, keep: true }); const a = ry + 0.4; sit(x + Math.sin(a) * 0.42, 0, z + Math.cos(a) * 0.42, a + Math.PI); sit(x + Math.sin(a + 1.5) * 0.46, 0, z + Math.cos(a + 1.5) * 0.46, a + 1.5 + Math.PI); };
  floorPizza(-3.6, 4.2, 0.7); floorPizza(4.3, -2.6, -1.1);
  for (const [x, z, y, s, ry] of [[-5.9, 3.9, 0, 1.2, 0.2], [-5.85, 3.95, 0.5, 1, 0.8], [5.7, 5.9, 0, 1.3, 0.1], [4.5, 5.95, 0, 1.1, 0.5], [5.6, 5.8, 0.55, 1.05, 0.6]]) r.prop("cardboard_box", x, z, { y, s, ry, keep: true, solid: y === 0 });
  sit(4.5, topOf("cardboard_box", 1.1), 5.95, 2.6); sit(5.6, 0.55 + topOf("cardboard_box", 1.05), 5.8, 3.6); sit(-5.85, 0.5 + topOf("cardboard_box"), 3.95, 1.9);
  r.prop("trash_bin", -3.1, -5.9, { solid: true }); r.prop("trash_bin", -2.7, 5.2, { rx: Math.PI / 2, y: 0.15, ry: 0.8, solid: false });
  for (const [x, z] of [[-2.6, -5.4], [-3.4, 5.3], [3.9, -5.6], [5.4, 2.7], [-5.3, 2.1], [3.6, 5.2]]) r.prop("cracker", x, z, { ry: rng.range(0, 6), s: 1.1, solid: false });
  sit(-4.95, 0.93, -6.0, 0.4); sit(-4.0, 0.93, -6.05, 5.4); sit(-5.1, 0.47, 5.9, 2.9); sit(-4.0, 0.47, 5.8, 3.5);
  for (const [x, z, h] of [[-1.4, 2.1, 0], [0.9, 2.1, 0], [2.1, -0.8, -1.57], [-2.1, 0.6, 1.57], [0.2, -2.1, 3.14]]) sit(x, DECK + 0.004, z, h + Math.PI);

  // the exterminator, who has made his peace with it
  r.prop("desk", 4.6, -4.1, { ry: 0, keep: true }); for (const [x, z, c] of [[4.1, -4.2, "#2f8f4e"], [4.28, -4.02, "#2a66c8"], [5.05, -4.25, "#c9a227"]]) r.prop("bug_spray", x, z, { y: 0.75, ry: rng.range(-0.5, 0.5), colors: { Can: c }, solid: false, keep: true }); sit(4.72, 0.755, -4.0, 0.5);
  const bugs = r.person(5, { x: 4.6, z: -5.0, ry: 0, pose: "idle" }); bugs.title = "Exterminator (Retired)";
  chatty(r, bugs, ["I sprayed for six years. Now they call me 'Coach'.", "There were four of them on Monday. It's Tuesday.", "Don't step on that one. That's Dennis. He does our payroll.", "The big one? He ate a protein bar out of the lost and found.", "I'd say 'nobody panic', but they can smell sarcasm."]);
  let spray = 0; const cloud = { t: -9, x: 4.4, z: -3.2 };
  r.use({ x: 4.2, y: 0.95, z: -4.1, size: 0.4, label: "USE THE BUG SPRAY", when: () => r.t > spray, on: () => {
    spray = r.t + 3.5; cloud.t = r.t; cloud.x = r.p.x; cloud.z = r.p.z; r.sfx("spray", r.p.x, 1.3, r.p.z);
    for (let i = 0; i < 5; i++) r.after(i * 0.13, () => r.burst("smoke", r.p.x + r.lookDir.x * 0.8, 1.2, r.p.z + r.lookDir.z * 0.8, 5, { colors: ["#d9ffd0", "#c4f2dc"], dir: { x: r.lookDir.x, y: 0.05, z: r.lookDir.z } }));
    r.after(1.5, () => (Math.random() < 0.5 && F.state === "up" ? says(pick(["MMM. MINTY.", "IS THAT THE '98? GOOD YEAR.", "THANK YOU. I HAD A STUFFY NOSE."])) : r.msg(pick(["They ran off. They'll be back, and they'll smell like pine.", "The can says 'Kills 99%'. You have met the 1%.", "One of them asked if it comes in lavender."]))));
  } });

  // ---------- the light switch ----------
  let dark = 0, stare = 0;
  const sw = r.freeWall(0.4, { only: "S", reach: true }) || r.freeWall(0.4, { reach: true });
  if (sw) {
    const p = r.wallPoint(sw.wall, sw.u, 0.012), plate = r.mesh(mergeGeo([boxGeo(0.12, 0.18, 0.02, "#f4f0e2", "plastic")]), p.x, 1.25, p.z, undefined, false), key = r.mesh(mergeGeo([at(boxGeo(0.045, 0.08, 0.03, "#fffdf6", "gloss"), 0, 0, 0.018)]), p.x, 1.25, p.z, undefined, false);
    plate.rotation.y = p.ry; key.rotation.set(-0.25, p.ry, 0, "YXZ"); r.claims.push({ wall: sw.wall, u: sw.u, w: 0.3 });
    r.use({ x: p.x, y: 1.25, z: p.z, size: 0.25, label: "SWITCH OFF THE LIGHT", when: () => dark <= 0 && stare <= 0, on: () => { dark = 4; key.rotation.x = 0.25; r.sfx("click", p.x, 1.25, p.z); r.sfx("scuttle", 0, 0.2, 0, { vol: 0.9 }); r.msg("Something moves. A lot of somethings."); } });
    r.tick((dt) => {
      if (stare > 0) stare -= dt;
      if (dark <= 0) return;
      if (Math.random() < dt * 5) r.sfx("scuttle", rand(-4, 4), 0.1, rand(-4, 4), { vol: 0.5, rate: rand(0.8, 1.4) });
      dark -= dt; r.setLevel(dark > 0 ? Math.max(0.05, 1 - (4 - dark) * 6) : 1);
      if (dark <= 0) { stare = 1.5; key.rotation.x = -0.25; r.sfx("click", p.x, 1.25, p.z); r.msg(pick(["Everybody freeze.", "Oh. They're closer now.", "You have their full attention."])); r.after(1.5, () => { r.sfx("scuttle", r.p.x, 0.1, r.p.z, { vol: 1 }); r.sfx("squeak", r.p.x, 0.2, r.p.z, { rate: 1.6, vol: 0.5 }); }); }
    });
  }

  // ---------- roaches, roaches, roaches ----------
  const nFloor = crowd(r, 54), nWall = crowd(r, 30), n = nFloor + nWall + spots.length, all = roaches(r, n);
  const eyes = r.swarm(mergeGeo([-1, 1].map((s) => at(new THREE.SphereGeometry(0.024, 8, 6), s * 0.036, 0.119, 0.235))), n, { material: glow("#ffd977"), shadow: false });
  const list = Array.from({ length: nFloor }, (_, i) => { const p = r.freePoint(0.3); return { i, x: p.x, z: p.z, ry: rand(0, 6.28), to: p, rest: rand(0, 3), s: rand(0.75, 1.45), sp: 0, ph: rand(1, 9), a: (i / nFloor) * 6.283, seed: rand(0, 6) }; });
  // on the walls and on the ceiling: [normal, along u, along v], and where that is in the room
  const planes = { N: 1, S: 1, E: 1, W: 1 }, UP = [0, 1, 0];
  const clear = (on, u, v, m) => !r.nearDoor(on, u, m, v > 2.75 ? 9 : 1) && !(on === "N" && Math.abs(u) < 1.35 && v > 2.4);
  const spotOn = (c) => { for (let k = 0; k < 20; k++) { const u = rand(-L + 0.5, L - 0.5), v = c.on === "top" ? rand(-L + 0.5, L - 0.5) : rand(0.4, r.H - 0.4); if (c.on === "top" || clear(c.on, u, v, 0.35)) return { u, v }; } return { u: c.u ?? 5, v: c.v ?? 3.4 }; };
  const climbers = Array.from({ length: nWall }, (_, i) => { const c = { i: nFloor + i, on: i % 3 === 0 ? "top" : Object.keys(planes)[i % 4], rest: rand(0, 5), s: rand(0.8, 1.5), sp: 0, ph: rand(1, 9), hu: 0, hv: 1, seed: rand(0, 6) }; Object.assign(c, spotOn(c)); c.to = spotOn(c); const a = rand(0, 6.28); c.hu = Math.cos(a); c.hv = Math.sin(a); return c; });
  const blink = (i, x, y, z, e, s) => (dark > 0 && dark < 3.7 ? eyes.set(i, x, y, z, e.x, e.y, e.z, s) : eyes.hide(i));
  r.tick((dt, t) => {
    const gas = t - cloud.t < 1.2;
    for (const m of list) {
      const dp = r.here ? r.range(m.x, m.z) : 99, night = dark > 0, frozen = stare > 0;
      const scared = !night && !frozen && (dp < 1.5 || (gas && Math.hypot(m.x - cloud.x, m.z - cloud.z) < 3.6));
      m.rest -= dt;
      if (night) { const q = 0.75 + (m.i % 4) * 0.36; m.to = { x: r.p.x + Math.sin(m.a) * q, z: r.p.z + Math.cos(m.a) * q }; m.rest = 0; }
      else if (scared && (m.rest > 0 || m.sp < 2.4)) { const a = Math.atan2(m.x - r.p.x, m.z - r.p.z) + rand(-0.8, 0.8); m.to = { x: clamp(m.x + Math.sin(a) * 2.6, -L + 0.3, L - 0.3), z: clamp(m.z + Math.cos(a) * 2.6, -L + 0.3, L - 0.3) }; if (m.rest > 0 && Math.random() < 0.4) r.sfx("scuttle", m.x, 0.1, m.z, { vol: 0.35, rate: rand(0.9, 1.4) }); m.rest = 0; }
      const d = Math.hypot(m.to.x - m.x, m.to.z - m.z), go = !frozen && m.rest <= 0 && d > 0.14;
      m.sp = damp(m.sp, go ? (scared ? 3.6 : night ? 3 : 1.5) : 0, frozen ? 30 : 10, dt);
      if (!frozen && !night && m.rest <= 0 && !go) { m.rest = rand(0.5, 4); m.to = r.freePoint(0.3); }
      if (go) m.ry = dampAngle(m.ry, Math.atan2(m.to.x - m.x, m.to.z - m.z), 11, dt);
      else if (night || frozen) m.ry = dampAngle(m.ry, Math.atan2(r.p.x - m.x, r.p.z - m.z), 9, dt);
      const nx = m.x + Math.sin(m.ry) * m.sp * dt, nz = m.z + Math.cos(m.ry) * m.sp * dt;
      if (r.free(nx, nz, 0.16)) { m.x = nx; m.z = nz; } else if (go) { if (!night) m.to = r.freePoint(0.3); m.ry += dt * 6; }
      for (const o of list) { if (o.i <= m.i) continue; const ox = m.x - o.x, oz = m.z - o.z, gap = 0.27 * (m.s + o.s), q = ox * ox + oz * oz; if (q > gap * gap || q < 1e-6) continue; const dd = Math.sqrt(q), k = ((gap - dd) / dd) * Math.min(0.5, dt * 5); if (r.free(m.x + ox * k, m.z + oz * k, 0.16)) { m.x += ox * k; m.z += oz * k; } if (r.free(o.x - ox * k, o.z - oz * k, 0.16)) { o.x -= ox * k; o.z -= oz * k; } }
      m.ph += (m.sp * dt * 26) / m.s;
      const hop = crowdGoes.wild > 0 && !scared ? Math.max(0, Math.sin(t * 11 + m.seed)) * 0.07 : 0;
      const e = all.put(m.i, m.x, hop, m.z, UP, [Math.sin(m.ry), 0, Math.cos(m.ry)], m.s, m.sp > 0.15 ? m.ph : 0, m.sp > 0.15 ? Math.sin(m.ph) * 0.07 : 0.05 * Math.sin(t * 1.3 + m.seed));
      blink(m.i, m.x, hop, m.z, e, m.s);
    }
    for (const c of climbers) {
      const top = c.on === "top"; c.rest -= dt;
      const du = c.to.u - c.u, dv = c.to.v - c.v, d = Math.hypot(du, dv), go = c.rest <= 0 && d > 0.12 && stare <= 0;
      c.sp = damp(c.sp, go ? (dark > 0 ? 2.2 : 0.9) : 0, 9, dt);
      if (c.rest <= 0 && d <= 0.12) { c.rest = rand(1, 7); c.to = spotOn(c); }
      if (go) { const k = Math.min(1, dt * 8); c.hu += (du / d - c.hu) * k; c.hv += (dv / d - c.hv) * k; const h = Math.hypot(c.hu, c.hv) || 1; c.hu /= h; c.hv /= h; }
      const u = c.u + c.hu * c.sp * dt, v = c.v + c.hv * c.sp * dt;
      if (Math.abs(u) < L - 0.3 && (top ? Math.abs(v) < L - 0.3 : v > 0.3 && v < r.H - 0.3) && (top || clear(c.on, u, v, 0.2))) { c.u = u; c.v = v; } else if (go) c.to = spotOn(c);
      c.ph += (c.sp * dt * 26) / c.s;
      let e, x, y, z; const step = c.sp > 0.1 ? c.ph : 0, sway = step ? Math.sin(c.ph) * 0.07 : 0.04 * Math.sin(t + c.seed);
      if (top) { x = c.u; y = r.H; z = c.v; e = all.put(c.i, x, y, z, [0, -1, 0], [c.hu, 0, c.hv], c.s, step, sway); }
      else { const p = r.wallPoint(c.on, c.u, 0), q = r.wallPoint(c.on, c.u, 1), ns = c.on === "N" || c.on === "S"; x = p.x; y = c.v; z = p.z; e = all.put(c.i, x, y, z, [q.x - p.x, 0, q.z - p.z], [ns ? c.hu : 0, c.hv, ns ? 0 : c.hu], c.s, step, sway); }
      blink(c.i, x, y, z, e, c.s);
    }
    spots.forEach(([x, y, z, ry], k) => { const i = nFloor + nWall + k, j = Math.sin(t * 1.1 + k * 2.3), a = ry + 0.12 * j, up = crowdGoes.wild > 0 ? Math.max(0, Math.sin(t * 11 + k)) * 0.05 : 0; blink(i, x, y + up, z, all.put(i, x, y + up, z, UP, [Math.sin(a), 0, Math.cos(a)], 0.95 + (k % 3) * 0.14, j > 0.7 ? t * 22 : 0, 0.05 * Math.sin(t * 9 + k)), 1); });
  });
  r.every(2.5, 6, () => { if (r.here) r.sfx("scuttle", rand(-5, 5), rand(0, 3.5), rand(-5, 5), { vol: 0.3, rate: rand(0.7, 1.3) }); });

  r.onEnter((v) => { r.after(0.8, () => { r.sfx("scuttle", 0, 0.2, 0, { vol: 0.8 }); if (v === 1) { cheer(3); r.after(1.2, () => says("FINALLY. A CHALLENGER. OR A SNACK.")); } }); });
  r.sign("TONIGHT: THE CHAMP vs. YOU", { wall: "N", u: 0, w: 1.9, h: 0.95, y: 3.2, fixed: true });
  r.sign("Please do not feed, name or promote the roaches.", { w: 0.95, y: 1.75 }); r.sign("Do NOT switch off the light.", { w: 0.75, style: "caution", y: 1.75 }); r.poster("Resilience", "300 million years. No sick days."); r.poster("Teamwork", "There is never just one of us.");
});

export default { roach_room };
