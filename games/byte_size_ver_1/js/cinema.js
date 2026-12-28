/*
 * Cutscenes, played with the game's own sprites. Each scene is a generator: `yield` is one frame,
 * so a scene reads from top to bottom like a script. Any press finishes the current line or goes to
 * the next one; the Skip button ends the whole thing.
 */
import { images, drawSprite, sprites } from "./assets.js";
import { drawText, textWidth, wrap } from "./font.js";
import { Fx } from "./fx.js";
import { sfx, playMusic, stopMusic } from "./audio.js";
import { FORMS, WORLDS } from "../config.js";

const COLORS = { BYTE: "#6cf0ff", KILOBYTE: "#6cf0ff", MEGABYTE: "#6cf0ff", GIGABYTE: "#6cf0ff", TERABYTE: "#ffe052", SYSTEM: "#7dff8a", "MASTER VIRUS": "#ff5a8a", UPDATE: "#ffffff" };

export class Cinema {
  constructor(script, args = {}) {
    this.fx = new Fx();
    this.actors = []; this.bgs = []; this.text = null; this.card = null; this.lines = [];
    this.dark = 0; this.white = 0; this.shake = 0; this.bars = 0; this.t = 0; this.done = false; this.x = 0; this.press = false; this.tint = null;
    this.play = script(this, args);
  }
  // --- Words the scripts use
  *wait(n, each) { for (let k = 0; k < n; k++) { each?.(k, k / n); yield; } }
  *fade(to, n = 24) { const from = this.dark; yield* this.wait(n, (k) => { this.dark = from + ((to - from) * (k + 1)) / n; }); }
  bg(key, tint) { this.key = key; this.tint = tint || null; }
  actor(name, x, y, more = {}) { const a = { name, x, y, anim: "idle", t: 0, flip: false, alpha: 1, ...more }; this.actors.push(a); return a; }
  act(a, anim) { if (a.anim !== anim) { a.anim = anim; a.t = 0; } }
  *go(a, x, n, y = a.y) { const x0 = a.x, y0 = a.y; if (x !== x0) a.flip = x < x0; yield* this.wait(n, (k) => { const q = (k + 1) / n; a.x = x0 + (x - x0) * q; a.y = y0 + (y - y0) * q; }); }
  clear() { this.actors = []; this.fx.clear(); this.lines = []; this.card = null; }
  // A line of dialogue, typed letter by letter. Waits for a press, or goes on by itself after a while
  *say(who, text, { talker, hold = 210 } = {}) {
    const old = talker?.anim;
    if (talker && sprites[talker.name]?.anims.talk) this.act(talker, "talk");
    this.text = { who, text, n: 0 };
    this.press = false;
    while (this.text.n < text.length) { this.text.n += 0.65; if (Math.floor(this.text.n) % 3 === 0 && this.t % 4 === 0) sfx(who === "MASTER VIRUS" || who === "SYSTEM" ? "type_low" : "type"); if (this.press) { this.text.n = text.length; this.press = false; } yield; }
    if (talker) this.act(talker, old === "talk" ? "idle" : old);
    for (let k = 0; k < hold + text.length * 1.5 && !this.press; k++) yield;
    this.press = false; this.text = null;
    yield* this.wait(4);
  }
  step() {
    if (this.done) return;
    this.t++;
    this.fx.step();
    for (const a of this.actors) { a.t++; if (a.vx) a.x += a.vx; if (a.vy) a.y += a.vy; a.tick?.(a); }
    if (this.shake > 0) this.shake--;
    if (this.white > 0) this.white = Math.max(0, this.white - 0.03);
    if (this.play.next().done) this.done = true;
  }
  tap() { this.press = true; }

  // The stage is 320 x 180 in the middle of the canvas; x runs from -160 to 160, y = 0 is the floor
  draw(g, W, H) {
    const sx = this.shake ? (this.t % 4 < 2 ? 2 : -2) : 0, floor = Math.round(H * 0.68), mid = Math.round(W / 2);
    g.fillStyle = "#05050c"; g.fillRect(0, 0, W, H);
    if (this.key) {
      const top = floor + 34 - 288;
      for (const [k, l] of ["far", "mid", "near"].entries()) { const img = images[`background_${this.key}_${l}`], ox = Math.floor((this.x * [0.2, 0.5, 0.9][k] + (k ? 0 : this.t * 0.05)) % 480); for (let x = -((ox + 480) % 480); x < W; x += 480) { g.drawImage(img, x + sx, top); if (k === 0 && top > 0) g.drawImage(img, 0, 0, 480, 1, x, 0, 480, top); } }
      const tile = images[`tileset_${this.key}`];
      for (let x = -16 - (Math.floor(this.x) % 16); x < W + 16; x += 16) { g.drawImage(tile, 14 * 16, 0, 16, 16, x + sx, floor, 16, 16); for (let y = floor + 16; y < H; y += 16) g.drawImage(tile, 0, 32, 16, 16, x + sx, y, 16, 16); }
      if (this.tint) { g.fillStyle = this.tint; g.fillRect(0, 0, W, H); }
    }
    this.painter?.(g, W, H, mid, floor);
    for (const a of this.actors) if (a.t >= 0) drawSprite(g, a.name, a.bare ? (a.anim === "sleep" ? "sleep" : "talk") : a.anim, a.bare && a.anim !== "sleep" && a.anim !== "talk" ? 0 : a.t, mid + a.x + sx, floor + a.y, { flip: a.flip, alpha: a.alpha, sx: a.s || 1, sy: a.s || 1, color: a.color });
    g.save(); g.translate(mid + sx, floor); this.fx.draw(g); g.restore();
    this.lines.forEach((l, k) => drawText(g, l.t, l.c ? W / 2 : 14, 18 + k * 13, { color: l.color || "#7dff8a", align: l.c ? 0.5 : 0, shadow: false }));
    if (this.white > 0) { g.globalAlpha = Math.min(1, this.white); g.fillStyle = "#ffffff"; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
    if (this.dark > 0) { g.globalAlpha = Math.min(1, this.dark); g.fillStyle = "#05050c"; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
    this.card?.(g, W, H);
    if (this.text) this.box(g, W, H);
  }
  box(g, W, H) {
    const { who, text, n } = this.text, w = Math.min(W - 12, 330), x = Math.round((W - w) / 2), lines = wrap(text, w - 22), h = 22 + Math.max(2, lines.length) * 12, y = H - h - 8, c = COLORS[who] || "#ffffff";
    g.fillStyle = "#0b0b1a"; g.fillRect(x - 2, y, w + 4, h); g.fillRect(x, y - 2, w, h + 4);
    g.fillStyle = c; g.fillRect(x, y, w, h); g.fillStyle = "#10142e"; g.fillRect(x + 2, y + 2, w - 4, h - 4);
    const tw = textWidth(who) + 12; g.fillStyle = c; g.fillRect(x + 8, y - 6, tw, 13); drawText(g, who, x + 14, y - 3, { color: "#0b0b1a", shadow: false });
    let left = Math.floor(n);
    lines.forEach((l, k) => { if (left > 0) drawText(g, l.slice(0, left), x + 11, y + 12 + k * 12, { color: "#eaf6ff" }); left -= l.length + 1; });
    if (n >= text.length && this.t % 40 < 24) drawSprite(g, "ui_arrow", "idle", this.t, x + w - 14, y + h - 10);
  }
}

// ---------------------------------------------------------------- Intro
export function* intro(c) {
  playMusic("intro");
  const print = function* (t, n = 26, color) { c.lines.push({ t, color }); sfx("type_low"); yield* c.wait(n); };
  c.dark = 0;
  yield* print("GABY-BIOS v1.0"); yield* print("MEMORY CHECK ............ OK"); yield* print("FANS .................... LOUD");
  yield* print("ANTIVIRUS ............... LAST UPDATED IN 2009", 50, "#ffe052");
  sfx("siren"); c.shake = 40;
  yield* print("WARNING: VIRUS DETECTED", 22, "#ff5a5e"); yield* print("WARNING: MORE VIRUSES DETECTED", 22, "#ff5a5e"); yield* print("WARNING: OK, ALL OF THE VIRUSES", 80, "#ff5a5e");
  yield* c.fade(1); c.clear();

  // The attack
  c.bg("motherboard", "rgba(60,0,40,0.34)");
  yield* c.fade(0);
  for (const [k, [n, y]] of [["virus", -70], ["wingvirus", -96], ["envelope", -58], ["speedvirus", -40], ["flybug", -84], ["swarmlet", -62], ["popup", -108], ["virus", -46], ["drone", -92]].entries()) c.actor(`enemy_${n}`, 230 + k * 34, y, { anim: "move", flip: true, vx: -2.1 - (k % 3) * 0.3, tick: (a) => { a.y += Math.sin(a.t * 0.1 + k) * 0.8; } });
  for (const k of [0, 1, 2]) c.actor("enemy_crawler", 260 + k * 40, 0, { anim: "move", flip: true, vx: -1.7 });
  yield* c.wait(110, (k) => { if (k % 26 === 0) { sfx("boom"); c.shake = 10; c.fx.play("effect_big_boom", -130 + ((k * 53) % 260), -30 - ((k * 31) % 60)); } });
  yield* c.say("SYSTEM", "Attention, all programs. We're under attack. Please panic in an orderly fashion.");
  yield* c.fade(1); c.clear();

  // Byte wakes up
  c.bg("motherboard");
  const b = c.actor("character_byte", -40, 0, { anim: "sleep", bare: true }); // bare: no gun yet
  yield* c.fade(0, 34);
  yield* c.wait(50);
  yield* c.say("SYSTEM", "You there. The small one. Wake up.");
  c.act(b, "hurt"); sfx("jump"); yield* c.go(b, -40, 12, -16); yield* c.go(b, -40, 10, 0); c.act(b, "idle");
  yield* c.say("BYTE", "Five more milliseconds...", { talker: b });
  yield* c.say("SYSTEM", "The Master Virus has taken the whole computer. You're our last hope. You are a Byte.");
  yield* c.say("BYTE", "Wait... I'm a WHAT?", { talker: b });
  yield* c.say("SYSTEM", "A Byte. Eight bits. The smallest unit anybody bothers to count.");
  yield* c.say("BYTE", "That's it? I thought I was something important.", { talker: b });
  yield* c.say("SYSTEM", "You have potential.");
  c.act(b, "victory");
  yield* c.say("BYTE", "Great! Let's download some potential!", { talker: b });

  // The AV Gun
  c.act(b, "idle");
  const gun = c.actor("ui_weapon_0", 0, -130, { s: 2 });
  sfx("fall"); yield* c.go(gun, 0, 34, -8); gun.flip = false; sfx("land"); c.fx.burst(0, -4, 14, ["#c9d6e8", "#ffffff"], { up: 1 });
  yield* c.say("SYSTEM", "Take this. The AV Gun. It deletes malware, pop-ups and, in one case, a printer.");
  for (let k = 0; k < 3; k++) { yield* c.go(b, b.x + 6, 6, -7); yield* c.go(b, b.x + 6, 6, 0); }
  b.bare = false; c.actors = c.actors.filter((a) => a !== gun); sfx("weapon"); c.fx.ring(0, -14, 40, "#ffe052", 26); c.fx.burst(0, -14, 20, ["#ffe052", "#ffffff", "#8ff3ff"], { up: 1, life: 40 });
  c.act(b, "victory"); yield* c.wait(60);
  c.act(b, "run"); yield* c.go(b, 50, 34);
  const bug = c.actor("enemy_crawler", 190, 0, { anim: "move", flip: true });
  c.act(b, "idle"); b.flip = false; yield* c.go(bug, 118, 44); bug.anim = "idle";
  yield* c.say("BYTE", "Hello, little bug! Do you come in pe--", { talker: b, hold: 60 });
  c.act(b, "shoot"); sfx("shoot_av"); c.fx.play("effect_muzzle", 70, -13);
  const shot = c.actor("shot_av_s", 74, -13, { anim: "play" }); yield* c.go(shot, 112, 8); shot.alpha = 0;
  c.act(bug, "defeat"); sfx("boom"); c.fx.play("effect_explosion", 118, -8); c.shake = 8; yield* c.wait(30); bug.alpha = 0;
  yield* c.say("BYTE", "...ace. Okay. I like this thing.", { talker: b });
  yield* c.fade(1); c.clear();

  // The villain
  c.bg("storage", "rgba(40,0,50,0.45)");
  const m = c.actor("boss_master_virus", 0, 0, { color: "#0b0b1a" });
  yield* c.fade(0, 40);
  yield* c.say("MASTER VIRUS", "Eight bits? They sent EIGHT BITS? My loading screen is bigger than that.");
  m.color = undefined; c.white = 1; c.shake = 24; sfx("bigBlast"); c.act(m, "warn"); yield* c.wait(40);
  yield* c.say("MASTER VIRUS", "Let the little number come. I'll put it in the Recycle Bin.");
  yield* c.fade(1); c.clear();
  c.key = null; c.dark = 0;
  c.card = (g, W, H) => { drawSprite(g, "ui_logo", "idle", c.t, W / 2, H / 2 - 14); };
  sfx("levelComplete"); yield* c.wait(130);
  yield* c.fade(1, 20);
}

// ---------------------------------------------------------------- After a world boss: Byte grows
const GROW = [
  null,
  { lines: [["BYTE", "Whoa. I feel... rounder. In a powerful way."], ["SYSTEM", "Upgrade complete. You are now 1,024 bytes. Please stop poking your own muscles."], ["KILOBYTE", "All 1,024 of me say hello!"]] },
  { lines: [["KILOBYTE", "It's happening again! Everyone stand back! Stand further back!"], ["SYSTEM", "You're a Megabyte. In 1981 you would have filled a room and cost a house."], ["MEGABYTE", "Finally. I can hold an entire low-quality song."]] },
  { lines: [["MEGABYTE", "Is it warm in here or am I rendering?"], ["SYSTEM", "Gigabyte reached. Browsers will now try to eat you. Do not open more than three tabs."], ["GIGABYTE", "I am the snack AND the lunchbox."]] },
  { lines: [["GIGABYTE", "One more level? One more level. ONE MORE LEVEL!"], ["SYSTEM", "TERABYTE clearance granted. The Master Virus just stopped laughing."], ["TERABYTE", "Hard Drive Hell? I AM a hard drive."]] },
];
export function* evolve(c, { form, world }) {
  const old = `character_${FORMS[form - 1].id}`, now = `character_${FORMS[form].id}`, G = GROW[form];
  playMusic("map");
  c.dark = 1; c.bg(WORLDS[world - 1].key);
  const b = c.actor(old, 0, 0, { anim: "victory" });
  yield* c.fade(0, 30);
  yield* c.say(...G.lines[0], { talker: b });
  stopMusic(0.2); sfx("evolve"); c.act(b, "victory");
  const glow = c.actor("effect_evolve", 0, -20, { anim: "play" });
  for (let k = 0; k < 10; k++) { b.color = k % 2 ? undefined : "#ffffff"; b.name = k % 3 === 2 ? now : old; c.fx.ring(0, -16, 60 - k * 3, k % 2 ? "#ffe052" : "#8ff3ff", 22); if (k === 5) glow.t = 0; yield* c.wait(Math.max(4, 12 - k)); }
  b.name = now; b.color = undefined; c.white = 1; c.shake = 20; sfx("bigBlast"); glow.t = 0;
  c.fx.burst(0, -18, 50, ["#ffe052", "#ffffff", "#8ff3ff", "#ff86cc"], { speed: 5, life: 70 });
  yield* c.wait(24); c.actors = c.actors.filter((a) => a !== glow);
  playMusic("menu");
  c.card = (g, W) => { drawText(g, "EVOLUTION!", W / 2, 14, { align: 0.5, color: "#ffe052", outline: "#0b0b1a" }); drawText(g, FORMS[form].name, W / 2, 26, { align: 0.5, scale: 3, outline: "#0b0b1a" }); drawText(g, FORMS[form].size, W / 2, 56, { align: 0.5, color: "#8ff3ff", outline: "#0b0b1a" }); wrap(FORMS[form].perk, Math.min(W - 20, 260)).forEach((l, k) => drawText(g, l, W / 2, 70 + k * 11, { align: 0.5, color: "#7dff8a", outline: "#0b0b1a" })); };
  yield* c.wait(40);
  yield* c.say(...G.lines[1]);
  yield* c.say(...G.lines[2], { talker: b });
  yield* c.fade(1);
}

// ---------------------------------------------------------------- The end
export function* ending(c) {
  stopMusic(0.4);
  c.dark = 1; c.bg("storage", "rgba(40,0,50,0.4)");
  const m = c.actor("boss_master_virus", 50, 0, { anim: "hurt", flip: true }), b = c.actor("character_terabyte", -80, 0);
  yield* c.fade(0, 30);
  yield* c.say("MASTER VIRUS", "Impossible! Beaten by... by a STORAGE UNIT!");
  yield* c.say("TERABYTE", "I started with eight bits and a dream. Mostly the bits.", { talker: b });
  yield* c.say("MASTER VIRUS", "You'll never fully uninstall me! I left files in seventeen folders! SEVENTEEEEN...");
  c.act(m, "defeat"); for (let k = 0; k < 12; k++) { c.fx.play("effect_big_boom", 50 + Math.sin(k * 5) * 40, -40 - (k * 17) % 60); sfx("boom"); c.shake = 8; yield* c.wait(8); }
  c.white = 1.4; sfx("bigBlast"); m.alpha = 0; c.tint = null; yield* c.wait(60);
  yield* c.say("SYSTEM", "Master Virus deleted. Recycle Bin emptied. Twice.");
  yield* c.fade(1); c.clear();

  // Every world comes back, one after the other
  playMusic("ending");
  const cast = { motherboard: ["crawler", "hopper", "armorbug"], ram: ["envelope", "spambot", "notifier"], gpu: ["deadpixel", "popup", "glitchbug"], cpu: ["firebot", "drone", "rogueapp"], storage: ["corruptfile", "zombieprocess", "attachment"] };
  const lines = { motherboard: "The Motherboard hums again. Quietly, for once.", ram: "Memory is free. We remember everything, sadly including 2009.", gpu: "Graphics restored. Everyone is 40% prettier.", cpu: "The CPU is down to a healthy 52 degrees. Marshmallows are cancelled.", storage: "All files recovered. Yes, also the embarrassing ones." };
  for (const w of WORLDS) {
    c.clear(); c.bg(w.key, "rgba(40,0,60,0.55)"); c.x = 0;
    const list = cast[w.key].map((n, k) => c.actor(`enemy_${n}`, -90 + k * 90, sprites[`enemy_${n}`] && ["envelope", "drone", "notifier", "popup"].includes(n) ? -46 : 0, { anim: "attack", flip: k > 1 }));
    yield* c.fade(0, 16); yield* c.wait(24);
    c.white = 1; sfx("evolve"); c.tint = null;
    list.forEach((a, k) => { c.act(a, "idle"); c.fx.burst(a.x, a.y - 16, 16, ["#7dff8a", "#ffffff", "#ffe052"], { up: 1.4, life: 50 }); const y0 = a.y; a.tick = (q) => { q.y = y0 - Math.abs(Math.sin(q.t * 0.12 + k)) * 12; }; });
    yield* c.say("SYSTEM", lines[w.key], { hold: 110 });
    yield* c.fade(1, 16);
  }

  // The party
  c.clear(); c.bg("motherboard"); c.key = "motherboard";
  const t = c.actor("character_terabyte", 0, 0, { anim: "victory" });
  const party = [["enemy_crawler", -150], ["enemy_spambot", -118], ["enemy_deadpixel", -84], ["enemy_hopper", -56], ["enemy_firebot", 54], ["enemy_corruptfile", 86], ["enemy_errormsg", 118], ["enemy_giantbug", 162]].map(([n, x], k) => c.actor(n, x, 0, { anim: "idle", flip: x > 0, tick: (a) => { a.y = -Math.abs(Math.sin(a.t * 0.1 + k * 0.9)) * (10 + (k % 3) * 5); } }));
  const rain = () => { if (c.t % 5 === 0) c.fx.bit(-170 + Math.random() * 340, -170, (Math.random() - 0.5) * 0.5, 1 + Math.random(), ["#ffe052", "#ff86cc", "#6cf0ff", "#7dff8a", "#ffffff"][c.t % 5], 170, 0, 3); };
  c.actor("ui_byte", 0, 0, { alpha: 0, tick: rain });
  yield* c.fade(0, 26); yield* c.wait(50);
  yield* c.say("SYSTEM", "Everyone, please welcome the hero who saved the computer!");
  yield* c.say("TERABYTE", "Thanks! And look, the bugs are friendly now!", { talker: t });
  yield* c.say("SYSTEM", "They're not bugs. They're features.");
  // The very last evolution
  stopMusic(0.2); sfx("evolve"); const glow = c.actor("effect_evolve", 0, -24, { anim: "play", s: 1.4 });
  yield* c.wait(100, (k) => { if (k % 12 === 0) { c.fx.ring(0, -20, 90 - k * 0.5, k % 24 ? "#ffe052" : "#ffffff", 26); glow.t = 0; } });
  c.white = 1.2; c.shake = 20; sfx("bigBlast"); t.s = 1.6; c.act(t, "victory"); c.actors = c.actors.filter((a) => a !== glow);
  c.actor("armor_5", 0, -30, { anim: "play", s: 1.5 }); c.fx.burst(0, -30, 60, ["#ffe052", "#ffffff", "#ff86cc", "#6cf0ff"], { speed: 6, life: 80 });
  playMusic("ending");
  yield* c.wait(70);
  yield* c.say("SYSTEM", "Terabyte, fully restored. You've come a long way from eight bits.");
  yield* c.say("TERABYTE", "So... we did it? Everything's finally perfect?", { talker: t });
  sfx("ding"); yield* c.wait(30);
  yield* c.say("UPDATE", "1 software update is waiting to install. Restart now, or be reminded every four minutes?");
  party.forEach((a) => { a.tick = null; a.y = 0; }); c.act(t, "hurt"); yield* c.wait(50);
  c.act(t, "idle");
  yield* c.say("TERABYTE", "...Remind me tomorrow.", { talker: t });
  yield* c.wait(20);
  yield* c.fade(1, 40); c.clear(); c.key = null; c.dark = 0;
  c.card = (g, W, H) => {
    const y = H / 2 - 66;
    for (let k = 0; k < 40; k++) { const q = (c.t * (0.3 + (k % 5) * 0.12) + k * 47) % (H + 20); g.fillStyle = ["#ffe052", "#ff86cc", "#6cf0ff", "#7dff8a"][k % 4]; g.fillRect((k * 97.3) % W, q - 10, 2, 2); }
    drawText(g, "BYTE SIZE VER. 1.0", W / 2, y, { align: 0.5, scale: 2, color: "#6cf0ff", outline: "#13306e" });
    drawText(g, "SYSTEM RESTORED!", W / 2, y + 34, { align: 0.5, scale: 2, color: "#7dff8a", outline: "#0c4424" });
    drawText(g, "THE END", W / 2, y + 70, { align: 0.5, scale: 3, color: "#ffe052", outline: "#6e3a06" });
    drawText(g, "THANKS FOR PLAYING!", W / 2, y + 112, { align: 0.5 });
    drawSprite(g, "character_terabyte", "victory", c.t, W / 2, y + 166);
  };
  c.press = false;
  yield* c.wait(60);
  for (let k = 0; k < 900 && !c.press; k++) yield;
  yield* c.fade(1, 20);
}
