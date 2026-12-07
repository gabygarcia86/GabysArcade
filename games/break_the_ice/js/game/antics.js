/*
 * Pebble's antics: tap Pebble on the main menu for a silly bit.
 *
 * A shuffled bag of gags is dealt one at a time, so every gag plays once before any
 * repeats. Each gag is a short timeline:
 *   clip   the body clip to hold underneath ("Idle" unless it says otherwise)
 *   yaw    turn away from the camera (radians, eased by the penguin)
 *   spin   extra yaw applied directly (pirouettes)
 *   pose   called every frame after the clip: bends bones, squashes the body, puffs the belly
 *   tick   called every frame for continuous effects (fart trails, snores)
 *   cues   [time, fn] one-off events: sounds, speech bubbles, clouds, flying emoji
 * Every pose eases back to neutral by the gag's end.
 */
import * as THREE from "three";

const TAU = Math.PI * 2;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
// 0 -> 1 between a and b, smoothly
const ease = (t, a, b) => {
  const k = clamp01((t - a) / (b - a));
  return k * k * (3 - 2 * k);
};
// up between a and b, held, down between c and d
const hold = (t, a, b, c, d) => ease(t, a, b) * (1 - ease(t, c, d));
// a jump: 0 outside [t0, t0 + d], a parabola of height h inside
const hop = (t, t0, d, h) => {
  const k = (t - t0) / d;
  return k > 0 && k < 1 ? 4 * h * k * (1 - k) : 0;
};
// a ringing wobble that starts at t0 and dies away
const ring = (t, t0, freq, damp) => (t < t0 ? 0 : Math.sin((t - t0) * freq * TAU) * Math.exp(-(t - t0) * damp));
const kick = (t, t0, damp) => (t < t0 ? 0 : Math.exp(-(t - t0) * damp));
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const jitter = (s) => new THREE.Vector3(rnd(-s, s), rnd(-s, s), rnd(-s, s));

const FART_GREEN = ["#9fcf45", "#b4d957", "#8cc23c", "#c9e070"];

// ================================================================ the gags
const GAGS = [
  // ---------------------------------------------------------------- toots
  {
    id: "toot",
    dur: 3.2,
    yaw: (t) => 1.25 * hold(t, 0, 0.35, 2.5, 3.1),
    pose(t, P) {
      const pop = kick(t, 0.8, 6);
      P.body({ y: hop(t, 0.8, 0.3, 0.07), sy: 1 + 0.08 * pop, sx: 1 - 0.04 * pop });
      P.tail(0.5 * hold(t, 0.5, 0.7, 1.1, 1.5) + 0.6 * pop);
      P.eyes(1 + 0.4 * hold(t, 0.8, 0.9, 1.8, 2.3));
      P.brows(0.03 * hold(t, 0.8, 0.9, 2.0, 2.4), 0);
      P.head(0.15 * hold(t, 1.1, 1.4, 2.0, 2.4), 0.9 * hold(t, 1.1, 1.4, 2.0, 2.4), 0); // looks back at its bottom
      P.wings(0.5 * pop);
    },
    cues: [
      [0.8, (A) => { A.sfx("fart", { kind: "tiny" }); A.fart(0.5); }],
      [1.2, (A) => A.say(pick(["Toot! ...excuse me!", "Oops! Pardon my tail feathers.", "Did a duck just quack?"]), 2.2)],
    ],
  },
  {
    id: "thunder",
    dur: 4.6,
    yaw: (t) => 1.3 * hold(t, 0, 0.4, 3.8, 4.5),
    pose(t, P) {
      const strain = hold(t, 0.2, 0.6, 1.6, 1.75);
      const shake = strain * Math.sin(t * 70) * 0.025;
      const land = kick(t, 2.55, 7);
      P.body({ x: shake, y: hop(t, 1.75, 0.8, 0.75), sy: 1 - 0.1 * strain + 0.1 * kick(t, 1.75, 5) - 0.12 * land, sx: 1 + 0.06 * strain + 0.08 * land, sz: 1 + 0.06 * strain });
      P.brows(-0.01 * strain, 0.45 * strain);
      P.lids(0.55 * strain);
      P.jaw(0.25 * hold(t, 1.75, 1.85, 2.4, 2.8));
      P.eyes(1 + 0.6 * hold(t, 1.75, 1.85, 2.6, 3.2));
      P.tail(0.9 * hold(t, 1.7, 1.8, 2.6, 3.2));
      P.wings(1.3 * hold(t, 1.75, 1.9, 2.6, 3.0) + 0.2 * strain);
    },
    tick(t, dt, A) {
      if (t > 1.75 && t < 2.5 && Math.random() < dt * 30) A.fart(0.35, { burst: false });
    },
    cues: [
      [0.25, (A) => { A.sfx("strain"); A.say("Hnnnngh...", 1.4); }],
      [1.75, (A) => { A.sfx("fart", { kind: "thunder" }); A.fart(2.2); A.shake(0.35); }],
      [2.55, (A) => A.sfx("drum", { pitch: 0.6 })],
      [2.9, (A) => A.say(pick(["Phew! Better out than in.", "That one had fish in it.", "Sorry, that was the herring."]), 2.4)],
    ],
  },
  {
    id: "sneaky",
    dur: 5.0,
    yaw: (t) => 0.5 * hold(t, 0, 0.4, 4.3, 4.9),
    pose(t, P) {
      const innocent = hold(t, 0.5, 0.8, 4.0, 4.6);
      P.head(0.05, 0.45 * Math.sin(t * 2.6) * innocent, 0.12 * innocent);
      P.lids(0.4 * innocent);
      P.brows(0.035 * innocent, -0.2 * innocent);
      P.wingFwd(-0.7 * innocent); // flippers behind its back
      P.jaw(0.05 * innocent);
      const busted = hold(t, 3.4, 3.6, 4.4, 4.8);
      P.eyes(1 + 0.25 * busted);
      P.body({ sy: 1 - 0.04 * busted });
    },
    tick(t, dt, A) {
      // a slow, silent cloud
      if (t > 0.3 && t < 1.6 && Math.random() < dt * 9) {
        A.fx.puff(A.butt().add(jitter(0.06)), { vel: A.dir(rnd(-0.2, 0.2), 0.25, -0.35), color: pick(FART_GREEN), size: rnd(0.22, 0.34), grow: 2.4, life: 3.2, opacity: 0.6, drag: 0.6, rise: 0.04 });
      }
    },
    cues: [
      [0.7, (A) => { A.sfx("whistle"); A.notes(3); }],
      [1.6, (A) => A.say("Wasn't me...", 1.9)],
      [2.4, (A) => { A.sfx("whistle"); A.notes(2); }],
      [3.4, (A) => { A.say(pick(["...okay, it was me.", "...it was the walrus. Honest.", "...silent but deadly."]), 1.6); A.icon("😅", A.head(0.25), { size: 0.3, life: 1.4, vel: new THREE.Vector3(0, 0.25, 0) }); }],
    ],
  },
  {
    id: "jet",
    dur: 4.0,
    yaw: (t) => 0.9 * hold(t, 0, 0.3, 3.3, 3.9),
    spin: (t) => TAU * 2 * ease(t, 0.6, 2.3),
    clip: (t) => (t > 2.3 && t < 3.1 ? "Wobble" : "Idle"),
    pose(t, P) {
      const up = hop(t, 0.6, 1.7, 1.1);
      const land = kick(t, 2.3, 6);
      P.body({ y: up, sy: 1 - 0.15 * land + 0.08 * kick(t, 0.6, 5), sx: 1 + 0.1 * land });
      P.wings(1.4 * hold(t, 0.6, 0.8, 2.1, 2.4) + 0.3 * Math.sin(t * 30) * hold(t, 0.6, 0.8, 2.1, 2.3));
      P.eyes(1 + 0.5 * hold(t, 0.6, 0.7, 2.2, 2.6));
      P.jaw(0.3 * hold(t, 0.7, 0.9, 2.0, 2.3));
      P.tail(0.8 * hold(t, 0.6, 0.7, 2.2, 2.4));
    },
    tick(t, dt, A) {
      if (t > 0.6 && t < 2.1 && Math.random() < dt * 40) {
        A.fx.puff(A.butt(), { vel: new THREE.Vector3(rnd(-0.3, 0.3), -rnd(0.6, 1.3), rnd(-0.3, 0.3)), color: pick(FART_GREEN), size: rnd(0.16, 0.28), grow: 2.2, life: 1.6, opacity: 0.9, rise: 0.25 });
      }
    },
    cues: [
      [0.55, (A) => A.sfx("fart", { kind: "long" })],
      [0.6, (A) => A.sfx("slide", { up: true, dur: 0.8 })],
      [1.0, (A) => A.say("Wheee! Fart power!", 1.6)],
      [1.4, (A) => A.sfx("slide", { up: false, dur: 0.9 })],
      [2.3, (A) => A.sfx("drum", { pitch: 0.7 })],
    ],
  },
  {
    id: "frozen",
    dur: 4.0,
    yaw: (t) => 1.2 * hold(t, 0, 0.35, 3.4, 3.95),
    clip: (t) => (t > 1.45 && t < 2.6 ? "Shiver" : "Idle"),
    pose(t, P) {
      const pop = kick(t, 0.6, 6);
      P.body({ y: hop(t, 0.6, 0.25, 0.05), sy: 1 + 0.06 * pop });
      P.tail(0.8 * pop);
      const look = hold(t, 1.0, 1.25, 2.6, 3.0);
      P.head(0.5 * look, 0.7 * look, 0);
      P.eyes(1 + 0.35 * hold(t, 1.3, 1.4, 2.3, 2.7));
      P.brows(0.03 * hold(t, 1.3, 1.4, 2.6, 3.0), -0.15 * look);
    },
    cues: [
      [0.6, (A) => { A.sfx("fart", { kind: "normal" }); A.fart(0.6, { colors: ["#e8f8ff", "#cdeeff", "#b3e4ff"] }); }],
      [0.85, (A) => {
        A.sfx("freeze");
        A.icon("🧊", A.butt().add(A.dir(0, 0.05, -0.15)), { size: 0.26, life: 2.4, vel: A.dir(0, 0.6, -0.35), gravity: 4, floor: 0.12, spin: 4 });
      }],
      [1.3, (A) => A.sfx("clunk")],
      [1.5, (A) => A.say(pick(["Brrr! Even my toots freeze out here!", "Look! A fart-sicle."]), 2.3)],
    ],
  },
  {
    id: "tune",
    dur: 5.4,
    yaw: (t) => 1.1 * hold(t, 0, 0.35, 2.7, 3.2),
    pose(t, P) {
      let bob = 0;
      for (const n of [0.5, 0.82, 1.14, 1.46, 1.9]) bob += kick(t, n, 9);
      P.body({ y: 0.04 * bob, sy: 1 + 0.05 * bob });
      P.tail(0.3 + 0.6 * Math.min(1, bob));
      P.wings(0.35 * hold(t, 0.4, 0.5, 2.3, 2.5));
      P.lids(0.5 * hold(t, 0.45, 0.6, 2.3, 2.6)); // eyes closed, feeling the music
      const bow = hold(t, 3.3, 3.7, 4.3, 4.9);
      P.chest(0.55 * bow, 0, 0);
      P.head(0.25 * bow, 0, 0);
      P.wingFwd(0.6 * bow);
    },
    cues: [
      ...[[0.5, 131], [0.82, 165], [1.14, 196], [1.46, 262]].map(([t, f]) => [t, (A) => { A.sfx("fart", { kind: "note", freq: f }); A.fart(0.2, { burst: false }); A.notes(1); }]),
      [1.9, (A) => { A.sfx("fart", { kind: "squeaky" }); A.fart(0.4); A.notes(2); }],
      [3.0, (A) => A.say("Thank you! I'm here all week!", 2.2)],
      [3.4, (A) => A.sfx("happy")],
    ],
  },
  // ---------------------------------------------------------------- belly
  {
    id: "jiggle",
    dur: 3.8,
    pose(t, P) {
      const fat = 0.32 * hold(t, 0, 0.35, 3.0, 3.7);
      const wob = 0.12 * (ring(t, 0.35, 5, 2.6) + ring(t, 1.7, 5, 2.6));
      P.fat(fat + wob);
      P.body({ sy: 1 - 0.5 * wob });
      const poke = hold(t, 0.2, 0.35, 0.45, 0.6) + hold(t, 1.55, 1.7, 1.8, 1.95);
      P.wingFwd(0.9 * poke);
      P.wings(0.1 * poke);
      P.head(0.35 * hold(t, 0.15, 0.4, 2.2, 2.6), 0, 0); // looks down at its belly
      P.brows(0.02 * hold(t, 0.8, 1.0, 2.6, 3.0), 0);
    },
    cues: [
      [0.35, (A) => A.sfx("boing")],
      [0.7, (A) => A.say(pick(["It's not fat, it's insulation!", "I'm not chubby, I'm fluffy!", "This belly took years of fish."]), 2.4)],
      [1.7, (A) => A.sfx("boing", { pitch: 0.8 })],
    ],
  },
  {
    id: "drum",
    dur: 3.8,
    pose(t, P) {
      const beats = [0.4, 0.7, 1.0, 1.15, 1.3, 1.6];
      const fat = 0.22 * hold(t, 0, 0.3, 3.0, 3.6);
      let hitL = 0;
      let hitR = 0;
      let rip = 0;
      beats.forEach((b, i) => {
        const h = hold(t, b - 0.12, b, b, b + 0.12);
        if (i % 2) hitR += h;
        else hitL += h;
        rip += ring(t, b, 7, 6) * 0.06;
      });
      P.fat(fat + rip);
      P.wing("L", 0.25 - 0.15 * hitL, 0.25 + 0.75 * hitL);
      P.wing("R", 0.25 - 0.15 * hitR, 0.25 + 0.75 * hitR);
      P.head(0.12 * Math.sin(t * 13) * hold(t, 0.3, 0.4, 1.7, 1.9), 0, 0);
      const tss = hold(t, 1.9, 2.0, 2.8, 3.2);
      P.brows(0.03 * tss, 0);
      P.eyes(1 + 0.15 * tss);
      P.wings(0.8 * tss);
    },
    cues: [
      ...[0.4, 0.7, 1.0, 1.15, 1.3, 1.6].map((b, i) => [b, (A) => A.sfx("drum", { pitch: [1, 1.3, 1, 1.2, 1.4, 0.8][i] })]),
      [1.9, (A) => { A.sfx("cymbal"); A.say("Ba-dum tss! Thank you, belly.", 1.9); }],
    ],
  },
  {
    id: "suckin",
    dur: 4.6,
    pose(t, P) {
      const thin = hold(t, 0.1, 0.6, 2.0, 2.1);
      const shake = ease(t, 0.7, 2.0) * thin;
      const poof = t > 2.05 ? 0.45 * (1 - ease(t, 3.4, 4.4)) + 0.15 * ring(t, 2.05, 4, 3) : 0;
      P.fat(-0.2 * thin + poof);
      P.body({ x: Math.sin(t * 60) * 0.02 * shake, sy: 1 + 0.06 * thin });
      P.chest(-0.12 * thin, 0, 0);
      P.lids(0.6 * shake);
      P.brows(0.02 * thin, 0.4 * shake);
      P.eyes(1 + 0.4 * hold(t, 2.05, 2.15, 2.8, 3.3));
    },
    cues: [
      [0.15, (A) => { A.sfx("yawn"); A.say("*sucks it in*", 1.2); }],
      [0.9, (A) => A.sfx("strain")],
      [2.05, (A) => { A.sfx("pop"); A.sfx("boing", { pitch: 0.7 }); A.ringOfPuffs(A.belly(), 0.25, "#ffffff"); }],
      [2.4, (A) => A.say(pick(["Nope. Can't hold it in.", "Swimsuit season is cancelled.", "Is the ice shrinking, or...?"]), 2.1)],
    ],
  },
  {
    id: "snack",
    dur: 5.0,
    pose(t, P) {
      const open = hold(t, 0.25, 0.4, 0.7, 0.75);
      let chew = 0;
      for (const c of [0.75, 0.95, 1.15]) chew += hold(t, c, c + 0.06, c + 0.06, c + 0.16);
      const burp = hold(t, 2.3, 2.4, 2.9, 3.1);
      P.jaw(0.45 * open + 0.2 * chew + 0.5 * burp);
      P.head(-0.3 * hold(t, 1.3, 1.4, 1.5, 1.7) - 0.25 * burp, 0, 0);
      const fat = 0.38 * ease(t, 1.4, 1.9) * (1 - ease(t, 3.8, 4.8));
      P.fat(fat + 0.08 * ring(t, 1.5, 5, 3));
      P.eyes(1 + 0.3 * open + 0.3 * burp);
      P.body({ y: hop(t, 2.3, 0.3, 0.06) });
      P.lids(0.5 * hold(t, 3.2, 3.4, 4.2, 4.6)); // content
    },
    cues: [
      [0.1, (A) => A.icon("🐟", A.mouth().add(A.dir(0, 0.5, 0.8)), { size: 0.3, life: 0.62, vel: A.dir(0, -0.75, -1.25), spin: 8 })],
      [0.75, (A) => A.sfx("chomp")],
      [0.95, (A) => A.sfx("chomp")],
      [1.15, (A) => A.sfx("chomp")],
      [1.4, (A) => A.sfx("gulp")],
      [2.3, (A) => { A.sfx("burp", { big: true }); A.mouthPuff(0.6, ["#fff2b8", "#ffe7a0"]); }],
      [2.7, (A) => A.say(pick(["BURP! ...pardon me.", "Mmm. Tastes like fish. Because it was.", "Room for one more? ...or ten?"]), 2.2)],
    ],
  },
  {
    id: "coma",
    dur: 5.8,
    pose(t, P) {
      const fat = 0.48 * ease(t, 0, 0.6) * (1 - ease(t, 4.6, 5.6));
      P.fat(fat + 0.05 * Math.sin(t * 2.2) * hold(t, 1.8, 2.2, 3.8, 4.0));
      const sleep = hold(t, 1.2, 1.9, 3.9, 4.0);
      P.lids(sleep + 0.4 * hold(t, 0.3, 0.6, 1.2, 1.3));
      P.head(0.35 * sleep + 0.05 * Math.sin(t * 2.2) * sleep, 0, 0.12 * sleep);
      P.chest(0.08 * sleep, 0, 0);
      P.wings(-0.05 * sleep);
      const wake = kick(t, 4.0, 3);
      P.eyes(1 + 0.6 * wake);
      P.brows(0.04 * wake, 0);
      P.body({ y: hop(t, 4.0, 0.3, 0.12) });
      P.wings(1.0 * hold(t, 4.0, 4.1, 4.4, 4.8));
    },
    tick(t, dt, A) {
      if (t > 2.0 && t < 3.8 && (A.mem.z ?? 0) < t) {
        A.mem.z = t + 0.55;
        A.icon("💤", A.head(0.3).add(A.dir(0.15, 0, 0)), { size: 0.22, life: 1.5, vel: A.dir(0.25, 0.4, 0), grow: 0.8 });
      }
    },
    cues: [
      [0.25, (A) => A.say("Ugh. I ate the whole fish buffet.", 1.6)],
      [1.0, (A) => A.sfx("yawn")],
      [2.0, (A) => A.sfx("snore")],
      [3.0, (A) => A.sfx("snore")],
      [4.0, (A) => { A.sfx("squeak"); A.say(pick(["I'm up! I'm up!", "I wasn't sleeping! I was resting my eyes."]), 1.7); }],
    ],
  },
  {
    id: "flex",
    dur: 4.2,
    pose(t, P) {
      const flex = hold(t, 0.2, 0.5, 2.2, 2.4);
      const pump = Math.sin(t * 9) * 0.12 * hold(t, 0.6, 0.7, 2.0, 2.2);
      P.wings(1.9 * flex + pump, 0.6 * flex);
      P.body({ sx: 1 + 0.04 * flex, sz: 1 + 0.05 * flex });
      P.chest(-0.12 * flex, 0, 0);
      P.fat(-0.12 * flex + 0.4 * ease(t, 2.3, 2.45) * (1 - ease(t, 3.4, 4.1)) + 0.1 * ring(t, 2.35, 4, 3));
      P.brows(0.02 * Math.max(0, Math.sin(t * 12)) * flex + 0.015 * flex, 0);
      P.lids(0.3 * flex);
      const oops = hold(t, 2.35, 2.45, 3.3, 3.8);
      P.eyes(1 + 0.4 * oops);
      P.head(0.3 * oops, 0, 0);
    },
    cues: [
      [0.55, (A) => { A.sfx("sparkle"); A.sparkles(5); }],
      [0.8, (A) => A.say("Pure muscle. Under all this fluff.", 1.6)],
      [2.35, (A) => { A.sfx("boing", { pitch: 0.65 }); A.say(pick(["...and it's gone.", "Okay, mostly fluff."]), 1.6); }],
    ],
  },
  {
    id: "bounce",
    dur: 4.6,
    pose(t, P) {
      P.fat(0.3 * hold(t, 0, 0.3, 3.8, 4.5));
      const down = hold(t, 0.3, 0.6, 2.6, 3.1);
      const bounce = Math.abs(Math.sin((t - 0.6) * Math.PI * 2.2)) * 0.45 * Math.exp(-(t - 0.6) * 0.9) * hold(t, 0.6, 0.7, 2.4, 2.6);
      P.body({ rx: 1.35 * down, y: 0.25 * down + bounce, sy: 1 - 0.06 * down });
      P.wings(1.3 * down + 0.3 * Math.sin(t * 20) * down);
      P.head(-0.6 * down, 0, 0);
      P.feet(0.08 * Math.max(0, Math.sin(t * 16)) * down, 0.08 * Math.max(0, -Math.sin(t * 16)) * down);
      P.eyes(1 + 0.3 * down);
      P.jaw(0.2 * down);
    },
    cues: [
      [0.3, (A) => A.sfx("slide", { up: false, dur: 0.35 })],
      [0.62, (A) => A.sfx("boing")],
      [1.05, (A) => A.sfx("boing", { pitch: 1.15 })],
      [1.5, (A) => A.sfx("boing", { pitch: 1.3 })],
      [1.1, (A) => A.say(pick(["Built-in bouncy castle!", "Belly slide? No. Belly BOUNCE."]), 2.0)],
      [2.7, (A) => A.sfx("pop")],
    ],
  },
  // ---------------------------------------------------------------- faces
  {
    id: "googly",
    dur: 3.4,
    pose(t, P) {
      const big = ease(t, 0.3, 0.42) * (1 - ease(t, 2.6, 3.2));
      P.eyes(1 + 1.1 * big + 0.25 * ring(t, 0.42, 6, 3) * big);
      P.brows(0.06 * big, -0.2 * big);
      P.head(-0.1 * big, 0.25 * Math.sin(t * 7) * hold(t, 1.4, 1.6, 2.4, 2.6), 0);
      P.body({ sy: 1 - 0.06 * big, z: 0.08 * big });
      P.jaw(0.2 * hold(t, 0.3, 0.4, 0.7, 0.9));
    },
    cues: [
      [0.3, (A) => A.sfx("boing", { pitch: 1.4 })],
      [0.8, (A) => A.say(pick(["I've got my eye on you!", "FISH?! Where?!", "Whoa, HD vision!"]), 2.0)],
    ],
  },
  {
    id: "raspberry",
    dur: 3.2,
    pose(t, P) {
      const blow = hold(t, 0.4, 0.5, 1.3, 1.45);
      P.chest(0.22 * hold(t, 0.2, 0.45, 1.4, 1.8), 0, 0);
      P.jaw(0.12 * blow + 0.1 * Math.abs(Math.sin(t * 55)) * blow);
      P.lids(0.65 * blow);
      P.brows(-0.01 * blow, 0.25 * blow);
      P.head(0.1 * blow, 0.08 * Math.sin(t * 40) * blow, 0);
      P.wings(0.3 * blow + 0.05 * Math.sin(t * 50) * blow);
    },
    tick(t, dt, A) {
      if (t > 0.5 && t < 1.3 && Math.random() < dt * 14) {
        A.icon("💦", A.mouth().add(A.dir(0, 0, 0.1)), { size: rnd(0.08, 0.13), life: 0.7, vel: A.dir(rnd(-0.5, 0.5), rnd(0.2, 0.7), rnd(0.8, 1.4)), gravity: 3 });
      }
    },
    cues: [
      [0.45, (A) => A.sfx("raspberry")],
      [1.5, (A) => A.say(pick(["Pbbbbbt!", "Pbbbt! Ha! Got you."]), 1.5)],
      [1.6, (A) => A.sfx("giggle")],
    ],
  },
  {
    id: "sneeze",
    dur: 4.0,
    clip: (t) => (t > 1.9 && t < 2.6 ? "Wobble" : "Idle"),
    pose(t, P) {
      const build = ease(t, 0.15, 1.7) * (1 - ease(t, 1.72, 1.8));
      const snap = kick(t, 1.75, 4.5);
      P.head(-0.45 * build + 0.55 * snap, 0, 0);
      P.chest(-0.15 * build + 0.2 * snap, 0, 0);
      P.lids(0.85 * build + 0.6 * hold(t, 1.75, 1.8, 2.0, 2.3));
      P.brows(0.04 * build, -0.2 * build);
      P.jaw(0.3 * build + 0.2 * hold(t, 1.75, 1.8, 1.9, 2.1));
      P.body({ z: -0.3 * snap, rx: -0.25 * snap, y: 0.05 * snap });
      P.wings(0.3 * build + 0.9 * snap);
      P.eyes(1 + 0.3 * hold(t, 2.3, 2.5, 3.2, 3.6));
    },
    cues: [
      [0.2, (A) => A.sfx("ah", { n: 0 })],
      [0.75, (A) => A.sfx("ah", { n: 1 })],
      [1.3, (A) => A.sfx("ah", { n: 2 })],
      [0.3, (A) => A.say("Ah... ah...", 1.3)],
      [1.75, (A) => { A.sfx("achoo"); A.mouthPuff(1, ["#ffffff", "#eaf7ff"], 1.8); A.say("ACHOO!", 1.0); }],
      [2.7, (A) => A.say(pick(["Bless me! ...anyone? No?", "Sorry. Allergic to snow. Bad career choice."]), 1.9)],
    ],
  },
  {
    id: "hiccups",
    dur: 4.6,
    pose(t, P) {
      let h = 0;
      let jump = 0;
      for (const c of [0.3, 1.0, 1.5, 2.3, 2.7, 4.0]) {
        h += kick(t, c, 9);
        jump += hop(t, c, 0.22, 0.12);
      }
      P.body({ y: jump, sy: 1 + 0.06 * h });
      P.eyes(1 + 0.45 * Math.min(1, h));
      P.wings(0.7 * Math.min(1, h));
      P.brows(0.025 * Math.min(1, h), -0.1);
      P.jaw(0.12 * Math.min(1, h));
    },
    cues: [
      ...[0.3, 1.0, 1.5, 2.3, 2.7, 4.0].map((c) => [c, (A) => { A.sfx("hic"); A.icon("hic!", A.head(0.25).add(A.dir(rnd(-0.25, 0.25), 0, 0)), { size: 0.17, life: 0.9, vel: new THREE.Vector3(0, 0.45, 0), text: true }); }]),
      [3.1, (A) => A.say("I think they're gone n-", 1.0)],
    ],
  },
  {
    id: "smooch",
    dur: 3.8,
    pose(t, P) {
      const love = hold(t, 0.2, 0.5, 3.0, 3.6);
      P.eyes(1 + 0.3 * love);
      P.lids(0.45 * hold(t, 0.9, 1.0, 1.7, 1.8));
      P.brows(0.03 * love, -0.25 * love);
      P.wing("L", 0.15 * love, 1.0 * love);
      P.wing("R", 0.15 * love, 1.0 * love);
      P.head(0, 0, 0.2 * Math.sin(t * 3) * love);
      P.body({ rz: 0.06 * Math.sin(t * 3) * love, z: 0.1 * hold(t, 0.9, 1.0, 1.6, 1.9) });
      P.jaw(0.06 * hold(t, 0.9, 1.0, 1.5, 1.7));
    },
    tick(t, dt, A) {
      if (t > 0.4 && t < 2.8 && Math.random() < dt * 4) {
        A.icon(pick(["❤️", "💕", "💖"]), A.head(0.1).add(A.dir(rnd(-0.4, 0.4), 0, 0.05)), { size: rnd(0.14, 0.22), life: 1.6, vel: new THREE.Vector3(0, rnd(0.35, 0.6), 0), wobble: 1 });
      }
    },
    cues: [
      [1.0, (A) => { A.sfx("kiss"); A.icon("💋", A.mouth().add(A.dir(0, 0, 0.1)), { size: 0.18, life: 1.0, vel: A.towardCamera(1.6), grow: 2 }); }],
      [1.3, (A) => A.say(pick(["Mwah! Love you!", "You're my favourite human!", "Hey there, good looking!"]), 2.0)],
    ],
  },
  {
    id: "tantrum",
    dur: 4.0,
    pose(t, P) {
      const mad = hold(t, 0.1, 0.3, 2.6, 3.2);
      const stomp = Math.sin(t * Math.PI * 4) * hold(t, 0.3, 0.4, 2.2, 2.4);
      P.feet(0.1 * Math.max(0, stomp), 0.1 * Math.max(0, -stomp));
      P.body({ y: 0.03 * Math.abs(stomp), rz: 0.08 * stomp });
      P.brows(-0.015 * mad, 0.6 * mad);
      P.lids(0.35 * mad);
      P.wings(0.45 * mad + 0.1 * Math.sin(t * 40) * mad);
      P.head(0.08 * mad, 0, 0);
      P.jaw(0.12 * hold(t, 0.5, 0.6, 1.6, 1.8));
    },
    tick(t, dt, A) {
      if (t > 0.5 && t < 2.4 && Math.random() < dt * 10) {
        A.fx.puff(A.head(0.18).add(A.dir(rnd(-0.12, 0.12), 0, 0)), { vel: new THREE.Vector3(rnd(-0.2, 0.2), rnd(0.8, 1.2), rnd(-0.2, 0.2)), color: "#ffffff", size: 0.1, grow: 2.5, life: 0.9, opacity: 0.8 });
      }
    },
    cues: [
      ...[0.45, 0.7, 0.95, 1.2, 1.45, 1.7, 1.95, 2.2].map((c) => [c, (A) => A.sfx("drum", { pitch: 0.55 })]),
      [0.6, (A) => { A.sfx("uhoh"); A.say(pick(["Hmph! Stop poking me!", "I'm a penguin, not a button!", "Rude! I'm trying to look cool!"]), 2.0); A.icon("💢", A.head(0.25).add(A.dir(0.2, 0, 0)), { size: 0.22, life: 1.4 }); }],
    ],
  },
  // ---------------------------------------------------------------- moves
  {
    id: "dizzy",
    dur: 4.8,
    spin: (t) => TAU * 3 * ease(t, 0.2, 1.6),
    clip: (t) => (t > 1.6 && t < 3.9 ? "Wobble" : "Idle"),
    pose(t, P) {
      const spinning = hold(t, 0.2, 0.4, 1.4, 1.6);
      const dizzy = hold(t, 1.6, 1.8, 3.8, 4.4);
      P.wings(1.4 * spinning + 0.4 * dizzy);
      P.body({ rx: 0.12 * Math.sin(t * 5) * dizzy, rz: 0.15 * Math.cos(t * 5) * dizzy, sy: 1 + 0.06 * spinning });
      P.head(0.15 * Math.sin(t * 5 + 1) * dizzy, 0, 0.25 * Math.cos(t * 5 + 1) * dizzy);
      P.lids(0.45 * dizzy);
      P.eyes(1 + 0.2 * dizzy);
      P.jaw(0.15 * dizzy);
      P.brows(0.02 * dizzy, -0.3 * dizzy);
    },
    cues: [
      [0.2, (A) => A.sfx("slide", { up: true, dur: 1.2 })],
      [1.6, (A) => { A.sfx("sparkle"); A.stars(); }],
      [2.0, (A) => A.say(pick(["Which way is up?", "Wheee... I mean, oof.", "Three of you! Hi, all of you!"]), 2.0)],
    ],
  },
  {
    id: "disco",
    dur: 4.8,
    pose(t, P) {
      const on = hold(t, 0.1, 0.3, 4.1, 4.6);
      const beat = t * 4; // two moves a second
      const side = Math.sin(beat * Math.PI) * on;
      P.body({ rz: 0.12 * side, y: 0.03 * Math.abs(Math.sin(beat * Math.PI * 2)) * on });
      P.head(0.08 * Math.sin(beat * Math.PI * 2) * on, 0.2 * side, 0);
      const point = Math.floor(beat) % 2 ? 1 : 0;
      P.wing("R", (point ? 2.4 : 0.3) * on, (point ? 0.2 : 0.5) * on);
      P.wing("L", (point ? 0.2 : 0.6) * on, 0.2 * on);
      P.feet(0.06 * Math.max(0, side), 0.06 * Math.max(0, -side));
      const finale = hold(t, 3.9, 4.0, 4.4, 4.7);
      P.wings(2.2 * finale);
      P.lids(0.4 * on * (1 - finale));
    },
    tick(t, dt, A) {
      if (t > 0.3 && t < 4.0 && Math.random() < dt * 5) A.notes(1, pick(["🎵", "🎶", "✨"]));
    },
    cues: [
      [0.2, (A) => A.sfx("beat")],
      [2.2, (A) => A.sfx("beat")],
      [0.8, (A) => A.say(pick(["Disco penguin!", "Can't stop the waddle!"]), 1.8)],
      [3.95, (A) => { A.sfx("sparkle"); A.sparkles(6); }],
    ],
  },
  {
    id: "chicken",
    dur: 4.0,
    pose(t, P) {
      const on = hold(t, 0.15, 0.3, 3.0, 3.4);
      P.wings((0.7 + 0.6 * Math.sin(t * 18)) * on);
      P.head(0.25 * Math.sin(t * 9) * on, 0, 0);
      P.body({ z: 0.05 * Math.sin(t * 9) * on, y: 0.03 * Math.abs(Math.sin(t * 9)) * on });
      P.tail(0.3 * on, 0.6 * Math.sin(t * 14) * on);
      P.feet(0.06 * Math.max(0, Math.sin(t * 9)) * on, 0.06 * Math.max(0, -Math.sin(t * 9)) * on);
      P.eyes(1 + 0.3 * on);
      P.jaw(0.15 * Math.max(0, Math.sin(t * 9)) * on);
    },
    cues: [
      [0.3, (A) => A.sfx("squeak")],
      [0.7, (A) => A.say("Bawk bawk BAWK!", 1.4)],
      [1.0, (A) => A.sfx("squeak")],
      [2.3, (A) => A.say(pick(["...wait. Wrong bird.", "I identify as a chicken today."]), 1.8)],
    ],
  },
  {
    id: "tipover",
    dur: 4.8,
    clip: (t) => (t > 1.3 && t < 2.9 ? "Fall" : "Idle"),
    pose(t, P) {
      const wob = Math.sin(t * 9) * 0.15 * ease(t, 0.1, 0.9) * (1 - ease(t, 0.9, 1.0));
      const down = ease(t, 0.95, 1.3) * (1 - ease(t, 2.9, 3.4));
      const settle = ring(t, 1.3, 4, 5) * 0.08 + ring(t, 3.4, 3, 4) * 0.1;
      P.body({ rx: wob - 1.45 * down + settle, y: 0.28 * down });
      P.feet(0.12 * Math.max(0, Math.sin(t * 18)) * hold(t, 1.4, 1.5, 2.7, 2.9), 0.12 * Math.max(0, -Math.sin(t * 18)) * hold(t, 1.4, 1.5, 2.7, 2.9));
      P.eyes(1 + 0.4 * hold(t, 0.6, 0.8, 1.3, 1.5));
      P.lids(0.4 * hold(t, 3.5, 3.7, 4.3, 4.7));
      P.brows(0.02 * hold(t, 3.5, 3.7, 4.3, 4.7), -0.2 * hold(t, 3.5, 3.7, 4.3, 4.7));
    },
    cues: [
      [0.3, (A) => A.say("Whoa... whoa... WHOA!", 1.2)],
      [0.95, (A) => A.sfx("slide", { up: false, dur: 0.4 })],
      [1.3, (A) => { A.sfx("drum", { pitch: 0.5 }); A.ringOfPuffs(A.feet(), 0.4, "#f4fbff"); }],
      [2.9, (A) => A.sfx("boing", { pitch: 0.9 })],
      [3.5, (A) => A.say(pick(["I meant to do that.", "Ice is slippery. Not my fault.", "Nailed it."]), 1.8)],
    ],
  },
  {
    id: "tailshake",
    dur: 4.4,
    yaw: (t) => Math.PI * hold(t, 0.1, 0.8, 2.9, 3.7),
    pose(t, P) {
      const shake = hold(t, 0.9, 1.1, 2.6, 2.8);
      P.body({ rz: 0.16 * Math.sin(t * 16) * shake, x: 0.03 * Math.sin(t * 16) * shake });
      P.tail(0.6 * shake, 0.9 * Math.sin(t * 16) * shake);
      P.head(0, -1.1 * hold(t, 1.0, 1.3, 2.4, 2.8), 0); // looks back over its shoulder
      P.wings(0.5 * shake + 0.2 * Math.sin(t * 16) * shake);
      P.lids(0.3 * shake);
    },
    cues: [
      [1.0, (A) => A.sfx("giggle")],
      [1.2, (A) => A.say(pick(["Shake your tail feather!", "Look at this caboose!", "Bottoms up!"]), 1.9)],
      [1.9, (A) => { A.sfx("fart", { kind: "tiny" }); A.fart(0.3); }],
    ],
  },
];

const GAG_BY_ID = Object.fromEntries(GAGS.map((g) => [g.id, g]));
export const GAG_IDS = GAGS.map((g) => g.id);

// ================================================================ posing Pebble
/*
 * Bends Pebble's bones on top of the playing clip. Rotations are in the parent's frame,
 * which for the body, head and wings is Pebble's own: x right, y up, z toward the camera.
 */
class Pose {
  constructor(penguin) {
    this.p = penguin;
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
  }
  rot(name, x, y, z) {
    const b = this.p.bones[name];
    if (!b || (!x && !y && !z)) return;
    b.quaternion.premultiply(this._q.setFromEuler(this._e.set(x, y, z)));
  }
  move(name, x, y, z) {
    const b = this.p.bones[name];
    if (b) b.position.set(b.position.x + x, b.position.y + y, b.position.z + z);
  }
  scale(name, x, y = x, z = x) {
    const b = this.p.bones[name];
    if (b) b.scale.set(b.scale.x * x, b.scale.y * y, b.scale.z * z);
  }
  // the whole penguin, pivoting at its feet
  body({ x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) {
    const m = this.p.model;
    m.position.x += x;
    m.position.y += y;
    m.position.z += z;
    if (rx || ry || rz) m.quaternion.premultiply(this._q.setFromEuler(this._e.set(rx, ry, rz)));
    m.scale.set(m.scale.x * sx, m.scale.y * sy, m.scale.z * sz);
  }
  head(x, y, z) {
    this.rot("head", x, y, z);
  }
  chest(x, y, z) {
    this.rot("chest", x, y, z);
  }
  // up: raise the flipper out to the side; fwd: swing it forward
  wing(side, up, fwd = 0) {
    const s = side === "L" ? 1 : -1;
    this.rot(`wing${side}`, -fwd, 0, s * up);
  }
  wings(up, fwd = 0) {
    this.wing("L", up, fwd);
    this.wing("R", up, fwd);
  }
  wingFwd(fwd) {
    this.wings(0, fwd);
  }
  tail(up, wag = 0) {
    this.rot("tail", up, wag, 0);
  }
  feet(l, r) {
    if (l) this.move("footL", 0, l, 0.3 * l);
    if (r) this.move("footR", 0, r, 0.3 * r);
  }
  jaw(open) {
    this.rot("jaw", open * 1.6, 0, 0); // the lower beak is small: exaggerate so it reads
  }
  // raise: lift both brows; angry: tilt the inner ends down (negative for worried)
  brows(raise, angry = 0) {
    this.move("browL", 0, raise, 0);
    this.move("browR", 0, raise, 0);
    this.rot("browL", 0, 0, angry);
    this.rot("browR", 0, 0, -angry);
  }
  eyes(s) {
    if (s !== 1) {
      this.scale("eyeL", s);
      this.scale("eyeR", s);
      this.scale("lidL", s);
      this.scale("lidR", s);
    }
  }
  lids(v) {
    if (v > 0) this.p.setLids(v);
  }
  // a rounder (k > 0) or sucked-in (k < 0) belly; the head keeps its size
  fat(k) {
    if (!k) return;
    const sx = 1 + k;
    const sy = 1 + k * 0.25;
    this.scale("chest", sx, sy, sx);
    this.scale("head", 1 / sx, 1 / sy, 1 / sx);
    this.scale("hips", 1 + k * 0.5, 1, 1 + k * 0.5);
  }
}

// ================================================================ clouds and flying emoji
function cloudTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const blobs = [[64, 66, 44], [42, 70, 28], [86, 68, 30], [58, 46, 28], [78, 48, 24]];
  for (const [x, y, r] of blobs) {
    const grd = g.createRadialGradient(x, y, r * 0.15, x, y, r);
    grd.addColorStop(0, "rgba(255,255,255,0.95)");
    grd.addColorStop(0.6, "rgba(255,255,255,0.55)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const EMOJI_FONT = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", "Twemoji Mozilla", sans-serif';

class GagFx {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.name = "PebbleAntics";
    scene.add(this.group);
    this.cloud = cloudTexture();
    this.puffs = [];
    this.icons = [];
    this.textures = new Map();
  }

  puff(pos, { vel = new THREE.Vector3(), color = "#ffffff", size = 0.2, grow = 1.6, life = 1.2, opacity = 0.75, rise = 0.15, drag = 1.6 } = {}) {
    if (this.puffs.length > 120) this.remove(this.puffs, 0);
    const m = new THREE.SpriteMaterial({ map: this.cloud, color, transparent: true, depthWrite: false, opacity: 0, fog: false });
    m.rotation = Math.random() * TAU;
    const s = new THREE.Sprite(m);
    s.position.copy(pos);
    s.scale.setScalar(size);
    this.group.add(s);
    this.puffs.push({ s, m, vel: vel.clone(), size, grow, life, t: 0, opacity, rise, drag, spin: rnd(-1.2, 1.2) });
  }

  texture(key, text) {
    if (this.textures.has(key)) return this.textures.get(key);
    const c = document.createElement("canvas");
    c.width = text ? 256 : 128;
    c.height = 128;
    const g = c.getContext("2d");
    g.textAlign = "center";
    g.textBaseline = "middle";
    if (text) {
      g.font = '800 80px "Oxanium", "Sora", sans-serif';
      g.lineJoin = "round";
      g.lineWidth = 16;
      g.strokeStyle = "#0b3f73";
      g.strokeText(key, 128, 68);
      g.fillStyle = "#ffffff";
      g.fillText(key, 128, 68);
    } else {
      g.font = `96px ${EMOJI_FONT}`;
      g.fillText(key, 64, 72);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const entry = { t, aspect: c.width / c.height };
    this.textures.set(key, entry);
    return entry;
  }

  icon(key, pos, { vel = new THREE.Vector3(), size = 0.25, life = 1.4, gravity = 0, spin = 0, wobble = 0, grow = 0, floor = null, text = false, orbit = null } = {}) {
    const tex = this.texture(key, text);
    const m = new THREE.SpriteMaterial({ map: tex.t, transparent: true, depthWrite: false, fog: false, toneMapped: false, opacity: 0 });
    const s = new THREE.Sprite(m);
    s.position.copy(pos);
    s.scale.set(0.001, 0.001, 1);
    this.group.add(s);
    this.icons.push({ s, m, vel: vel.clone(), size, aspect: tex.aspect, life, t: 0, gravity, spin, wobble, grow, floor, orbit, phase: Math.random() * TAU, base: pos.clone() });
  }

  update(dt) {
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i];
      p.t += dt;
      const k = p.t / p.life;
      if (k >= 1) {
        this.remove(this.puffs, i);
        continue;
      }
      p.vel.multiplyScalar(Math.exp(-p.drag * dt));
      p.vel.y += p.rise * dt;
      p.s.position.addScaledVector(p.vel, dt);
      p.s.scale.setScalar(p.size * (1 + p.grow * (1 - (1 - k) * (1 - k))));
      p.m.rotation += p.spin * dt;
      p.m.opacity = p.opacity * Math.min(1, p.t / 0.08) * Math.pow(1 - k, 1.4);
    }
    for (let i = this.icons.length - 1; i >= 0; i--) {
      const c = this.icons[i];
      c.t += dt;
      const k = c.t / c.life;
      if (k >= 1) {
        this.remove(this.icons, i);
        continue;
      }
      if (c.orbit) {
        const o = c.orbit;
        const a = c.phase + c.t * o.speed;
        const centre = o.centre();
        c.s.position.set(centre.x + Math.cos(a) * o.r, centre.y + Math.sin(a * 2) * 0.03, centre.z + Math.sin(a) * o.r);
      } else {
        c.vel.y -= c.gravity * dt;
        c.s.position.addScaledVector(c.vel, dt);
        if (c.wobble) c.s.position.x += Math.sin(c.t * 6 + c.phase) * c.wobble * 0.004;
        if (c.floor !== null && c.s.position.y < c.floor) {
          c.s.position.y = c.floor;
          c.vel.set(c.vel.x * 0.3, Math.abs(c.vel.y) * 0.25, c.vel.z * 0.3);
          c.spin *= 0.3;
        }
      }
      const pop = c.t < 0.15 ? 1.25 * Math.sin((c.t / 0.15) * Math.PI * 0.5) : 1 + 0.25 * Math.max(0, 1 - (c.t - 0.15) / 0.15);
      const sz = c.size * Math.min(1.25, pop) * (1 + c.grow * k);
      c.s.scale.set(sz * c.aspect, sz, 1);
      c.m.rotation += c.spin * dt;
      c.m.opacity = Math.min(1, c.t / 0.08) * (k > 0.7 ? (1 - k) / 0.3 : 1);
    }
  }

  remove(list, i) {
    const it = list[i];
    this.group.remove(it.s);
    it.m.dispose();
    list.splice(i, 1);
  }

  clear() {
    while (this.puffs.length) this.remove(this.puffs, 0);
    while (this.icons.length) this.remove(this.icons, 0);
  }
}

// ================================================================ the director
export class Antics {
  constructor(game) {
    this.g = game;
    this.p = game.penguin;
    this.pose = new Pose(this.p);
    this.fx = new GagFx(game.stage.scene);
    this.gag = null;
    this.t = 0;
    this.cue = 0;
    this.mem = {};
    this.bag = [];
    this.last = null;
    this.boopT = -1;
    this.menuTime = 0;
    this.hinted = false;
    this.hover = false;
    // menu values the game passes on to the penguin
    this.clip = null;
    this.yaw = 0;
    this.spin = 0;
    this.applyPose = () => this.apply();

    // tap target: a generous invisible capsule around Pebble
    this.hit = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.05, 12), new THREE.MeshBasicMaterial({ visible: false }));
    this.hit.position.y = 0.52;
    this.hit.name = "PebbleTapTarget";
    this.p.root.add(this.hit);
    this.ray = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this._v = new THREE.Vector3();
    this._q = new THREE.Quaternion();
    this.bindInput();
  }

  get active() {
    return !!this.gag;
  }

  // the yaw that turns Pebble to face the camera (the menu camera drifts around the floe)
  cameraYaw() {
    const cam = this._v.copy(this.g.stage.camera.position);
    this.p.root.parent.worldToLocal(cam);
    return Math.atan2(cam.x - this.p.root.position.x, cam.z - this.p.root.position.z);
  }

  // ---------------------------------------------------------------- input
  onMenu() {
    return this.g.state === "menu" && this.g.ui.current === "menu";
  }

  bindInput() {
    const ignore = "button, a, input, select, textarea, label, [data-action]";
    addEventListener("pointerdown", (e) => {
      if (e.button > 0 || !this.onMenu() || e.target.closest?.(ignore)) return;
      if (this.hitTest(e.clientX, e.clientY)) this.tap();
    });
    addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const over = this.onMenu() && !e.target.closest?.(ignore) && this.hitTest(e.clientX, e.clientY);
      if (over !== this.hover) {
        this.hover = over;
        document.body.style.cursor = over ? "pointer" : "";
      }
    });
  }

  hitTest(x, y) {
    if (!this.p.root.visible) return false;
    this.ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.g.stage.camera);
    return this.ray.intersectObject(this.hit, false).length > 0;
  }

  tap() {
    this.hinted = true;
    if (this.gag) {
      // poked mid-gag: a squishy boop
      if (this.boopT < 0 || this.boopT > 0.25) {
        this.boopT = 0;
        this.g.audio.play("giggle");
      }
      return;
    }
    this.start(this.deal());
  }

  // ---------------------------------------------------------------- the bag
  deal() {
    if (!this.bag.length) {
      this.bag = GAG_IDS.slice();
      for (let i = this.bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
      }
      if (this.bag[0] === this.last) this.bag.push(this.bag.shift());
    }
    const id = this.bag.shift();
    this.last = id;
    return GAG_BY_ID[id];
  }

  start(gag) {
    if (typeof gag === "string") gag = GAG_BY_ID[gag];
    if (!gag) return;
    this.gag = gag;
    this.t = 0;
    this.cue = 0;
    this.mem = {};
    this.cues = (gag.cues || []).slice().sort((a, b) => a[0] - b[0]);
  }

  stop() {
    this.gag = null;
    this.clip = null;
    this.yaw = 0;
    this.spin = 0;
    this.boopT = -1;
    this.fx.clear();
    for (const el of document.querySelectorAll(".bubble.front")) el.remove();
    if (this.hover) {
      this.hover = false;
      document.body.style.cursor = "";
    }
  }

  // ---------------------------------------------------------------- per frame
  update(dt) {
    this.fx.update(dt);
    if (this.g.state !== "menu") {
      if (this.gag || this.fx.puffs.length || this.fx.icons.length) this.stop();
      this.menuTime = 0;
      return;
    }
    if (this.boopT >= 0) {
      this.boopT += dt;
      if (this.boopT > 0.5) this.boopT = -1;
    }
    // a gentle nudge so people find out Pebble can be tapped
    if (this.onMenu() && !this.gag) {
      this.menuTime += dt;
      if (!this.hinted && this.menuTime > 6) {
        this.hinted = true;
        this.say("Psst... tap me!", 2.0);
        this.g.audio.play("squeak");
      }
    }
    const gag = this.gag;
    if (!gag) {
      this.clip = null;
      this.yaw = 0;
      this.spin = 0;
      return;
    }
    this.t += dt;
    const t = this.t;
    while (this.cue < this.cues.length && this.cues[this.cue][0] <= t) {
      this.cues[this.cue][1](this);
      this.cue++;
    }
    gag.tick?.(t, dt, this);
    this.clip = typeof gag.clip === "function" ? gag.clip(t) : gag.clip || "Idle";
    this.yaw = gag.yaw ? gag.yaw(t) : 0;
    this.spin = gag.spin ? gag.spin(t) : 0;
    if (t >= gag.dur) {
      this.gag = null;
      this.clip = null;
      this.yaw = 0;
      this.spin = 0;
    }
  }

  // after the clip is applied this frame
  apply() {
    if (this.gag) this.gag.pose(this.t, this.pose, this);
    if (this.boopT >= 0) {
      const b = Math.sin((this.boopT / 0.5) * Math.PI) * Math.exp(-this.boopT * 3);
      this.pose.body({ sy: 1 - 0.12 * b, sx: 1 + 0.08 * b, sz: 1 + 0.08 * b });
      this.pose.eyes(1 + 0.3 * b);
    }
  }

  // ---------------------------------------------------------------- helpers for gags
  sfx(name, opts) {
    this.g.audio.play(name, opts);
  }

  say(text, dur = 2) {
    const p = this.g.project(this.g.penguinWorld(undefined, 1.08));
    if (!p.behind) this.g.ui.bubble(text, p.x, p.y, dur, { front: true });
  }

  shake(amount) {
    this.g.camRig.shake?.(amount);
  }

  boneWorld(name, out = new THREE.Vector3()) {
    const b = this.p.bones[name];
    return b ? b.getWorldPosition(out) : this.g.penguinWorld(out, 0.5);
  }

  // a direction in Pebble's frame (x right, y up, z toward its front) in world space
  dir(x, y, z) {
    this.p.pivot.getWorldQuaternion(this._q);
    return new THREE.Vector3(x, y, z).applyQuaternion(this._q);
  }

  butt() {
    return this.boneWorld("tail").add(this.dir(0, 0.02, -0.12));
  }

  head(up = 0) {
    return this.boneWorld("head").add(new THREE.Vector3(0, 0.2 + up, 0));
  }

  mouth() {
    return this.boneWorld("jaw").add(this.dir(0, 0, 0.08));
  }

  belly() {
    return this.boneWorld("chest").add(this.dir(0, -0.05, 0.2));
  }

  feet() {
    return this.g.penguinWorld(new THREE.Vector3(), 0.05);
  }

  towardCamera(speed) {
    const v = this.g.stage.camera.position.clone().sub(this.mouth()).normalize();
    return v.multiplyScalar(speed);
  }

  fart(power = 1, { colors = FART_GREEN, burst = true } = {}) {
    const at = this.butt();
    const back = this.dir(0, 0.3, -1).normalize();
    const n = burst ? Math.round(4 + power * 7) : 1;
    for (let i = 0; i < n; i++) {
      const v = back.clone().multiplyScalar(rnd(0.3, 0.9) * (0.6 + power * 0.5)).add(jitter(0.3 * Math.min(1.5, power)));
      this.fx.puff(at.clone().add(jitter(0.05)), { vel: v, color: pick(colors), size: rnd(0.16, 0.26) * (0.7 + power * 0.35), grow: 2.4, life: rnd(1.2, 1.8) + power * 0.5, opacity: 0.92 });
    }
  }

  mouthPuff(power, colors, speed = 1) {
    const at = this.mouth();
    for (let i = 0; i < Math.round(5 + power * 6); i++) {
      const v = this.dir(rnd(-0.4, 0.4), rnd(-0.1, 0.4), rnd(0.8, 1.4)).multiplyScalar(speed);
      this.fx.puff(at.clone().add(jitter(0.03)), { vel: v, color: pick(colors), size: rnd(0.06, 0.12), grow: 2, life: rnd(0.7, 1.1), opacity: 0.85 });
    }
  }

  ringOfPuffs(at, r, color) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      const v = new THREE.Vector3(Math.cos(a), rnd(0.05, 0.3), Math.sin(a)).multiplyScalar(rnd(0.9, 1.4));
      this.fx.puff(at.clone().add(new THREE.Vector3(Math.cos(a) * r * 0.3, 0, Math.sin(a) * r * 0.3)), { vel: v, color, size: 0.1, grow: 2, life: 0.8, opacity: 0.8 });
    }
  }

  icon(key, pos, opts) {
    this.fx.icon(key, pos, opts);
  }

  notes(n, key = null) {
    for (let i = 0; i < n; i++) {
      const side = rnd(-0.45, 0.45);
      this.fx.icon(key || pick(["🎵", "🎶"]), this.head(rnd(-0.1, 0.1)).add(this.dir(side, 0, 0)), { size: rnd(0.15, 0.22), life: 1.4, vel: new THREE.Vector3(side * 0.4, rnd(0.35, 0.55), 0), wobble: 1.2 });
    }
  }

  sparkles(n) {
    for (let i = 0; i < n; i++) {
      this.fx.icon("✨", this.boneWorld("chest").add(this.dir(rnd(-0.5, 0.5), rnd(0, 0.6), 0.1)), { size: rnd(0.12, 0.2), life: 1.0, vel: new THREE.Vector3(0, 0.2, 0) });
    }
  }

  stars() {
    for (let i = 0; i < 3; i++) {
      this.fx.icon("⭐", this.head(0.1), { size: 0.15, life: 2.3, orbit: { r: 0.32, speed: 4.5, centre: () => this.head(0.12) } });
      this.fx.icons[this.fx.icons.length - 1].phase = (i / 3) * TAU;
    }
  }
}
