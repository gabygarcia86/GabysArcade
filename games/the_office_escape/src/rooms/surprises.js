/*
 * What ordinary objects do when touched. Every room uses this table, so a printer is never
 * quite safe. Add a model name here and it works everywhere.
 *   label   the prompt     chance  how often this object does anything at all
 *   acts    one of these is chosen per object
 */
import { COMPUTER_JOKES } from "../data/messages.js";
import { pick } from "../core/util.js";

const play = (r, secs, fn, end) => {
  let t = 0;
  const f = (dt) => { t = Math.min(1, t + dt / secs); fn(t); if (t >= 1) { r.untick(f); end?.(); } };
  r.tick(f);
};
export const wobble = (r, p, secs = 0.5, size = 0.06) => play(r, secs, (t) => p.move({ rz: Math.sin(t * secs * 42) * size * (1 - t), x: Math.sin(t * secs * 57) * size * 0.2 * (1 - t) }));
export const spin = (r, p, turns = 2, secs = 1.4) => play(r, secs, (t) => p.move({ ry: (1 - (1 - t) ** 3) * turns * Math.PI * 2 }));
export const hop = (r, p, h = 0.3) => play(r, 0.42, (t) => p.move({ y: Math.sin(t * Math.PI) * h, ry: t * Math.PI * 2 }), () => r.sfx("thud", p.x, p.y, p.z));
export const topOf = (p) => p.y + p.box.max.y * (Array.isArray(p.s) ? p.s[1] : p.s) * 0.7;

const fart = (r, p) => { r.fart(p.x, topOf(p), p.z, 1.3); wobble(r, p); };
const noise = (name, size = 0.05) => (r, p) => { r.sfx(name, p.x, topOf(p), p.z); wobble(r, p, 0.4, size); };
const paper = (r, p) => { r.sfx("print", p.x, topOf(p), p.z); r.burst("paper", p.x, topOf(p), p.z, 12, { up: 3 }); wobble(r, p, 0.9, 0.03); };
const says = (list, o = {}) => (r, p) => { r.sfx(o.sound || "beep", p.x, topOf(p), p.z); r.say(null, pick(list), o); };
const tells = (list, sound) => (r, p) => { if (sound) r.sfx(sound, p.x, topOf(p), p.z); r.msg(pick(list)); };
const nothing = tells(["Nothing happens. It feels personal.", "It does absolutely nothing. Very professional.", "You interact with it. It does not interact back."]);

export const SURPRISES = {
  printer: { label: "USE PRINTER", chance: 0.85, acts: [fart, fart, paper, noise("print")] },
  photocopier: { label: "USE COPIER", chance: 0.9, acts: [paper, fart, noise("print")] },
  shredder: { label: "USE SHREDDER", chance: 0.7, acts: [noise("shred"), (r, p) => { r.sfx("shred", p.x, 0.7, p.z); r.burst("confetti", p.x, 0.7, p.z, 30); }] },
  water_cooler: { label: "DRINK WATER", chance: 0.7, acts: [(r, p) => { r.sfx("glug", p.x, 1, p.z); r.burst("bubble", p.x, 1.2, p.z, 10); }, fart] },
  chair_office: { label: "SPIN CHAIR", chance: 0.22, acts: [(r, p) => { spin(r, p, 3); r.sfx("squeak", p.x, 0.5, p.z); }, (r, p) => r.fart(p.x, 0.5, p.z)] },
  chair_plain: { label: "SIT DOWN", chance: 0.2, acts: [tells(["You sit for a moment. It's exactly as comfortable as it looks."]), (r, p) => r.fart(p.x, 0.5, p.z)] },
  plant: { label: "TOUCH PLANT", chance: 0.4, acts: [noise("rustle"), (r, p) => { wobble(r, p); says(["Ow. I'm plastic, not heartless."], { name: "Plant", pitch: 1.5, sound: "ow" })(r, p); }] },
  plant_small: { label: "TOUCH CACTUS", chance: 0.35, acts: [tells(["It's a cactus. That one's on you."], "ow")] },
  trash_bin: { label: "LOOK IN BIN", chance: 0.25, acts: [tells(["Crumpled paper. One says: \"Plan B\". It's blank.", "Somebody's dreams. Also a banana."], "rustle"), (r, p) => r.fart(p.x, 0.4, p.z)] },
  monitor: { label: "USE COMPUTER", chance: 0.4, acts: [says(COMPUTER_JOKES, { name: "Computer", voice: "robot" }), tells(["\"Keyboard not found. Press any key to continue.\""], "error"), nothing] },
  crt_retro: { label: "USE COMPUTER", chance: 0.4, acts: [says(COMPUTER_JOKES, { name: "Computer", voice: "robot" }), tells(["It's connecting. It has been connecting since 1996."], "modem")] },
  phone_desk: { label: "ANSWER PHONE", chance: 0.5, acts: [says(["Hi, this is you from tomorrow. Don't eat the sandwich.", "You have reached the end of this phone call.", "We've been trying to reach you about your chair's extended warranty.", "Please hold. Please hold. Please let go."], { name: "Phone", voice: "phone", sound: "pickup" })] },
  stapler: { label: "USE STAPLER", chance: 0.8, acts: [(r, p) => { r.sfx("staple", p.x, p.y, p.z); hop(r, p, 0.15); r.msg("Hands off my stapler!"); }] },
  vending_machine: { label: "BUY SNACK", chance: 0.9, acts: [(r, p) => { r.sfx("thud", p.x, 0.5, p.z); wobble(r, p, 0.6, 0.02); r.msg("Your snack is stuck. It waves at you."); }, tells(["You receive one (1) warm regret."], "coin"), fart] },
  fridge: { label: "OPEN FRIDGE", chance: 0.6, acts: [tells(["A note inside says: \"This lunch has my name on it. Stop writing your name on my lunch.\""], "click")] },
  extinguisher: { label: "USE EXTINGUISHER", chance: 0.7, acts: [(r, p) => { r.sfx("spray", p.x, 0.6, p.z); r.burst("smoke", p.x, 0.7, p.z, 18); }] },
  toilet: { label: "FLUSH", chance: 0.5, acts: [(r, p) => { r.sfx("flush", p.x, 0.5, p.z); r.burst("water", p.x, 0.6, p.z, 16); }, fart] },
  sink: { label: "USE SINK", chance: 0.5, acts: [(r, p) => { r.sfx("glug", p.x, 0.9, p.z); r.burst("water", p.x, 0.95, p.z, 10); }] },
  couch: { label: "SIT DOWN", chance: 0.5, acts: [(r, p) => r.fart(p.x, 0.5, p.z, 1.4), tells(["The couch remembers everybody who has sat here. Vividly."], "squeak")] },
  armchair: { label: "SIT DOWN", chance: 0.4, acts: [(r, p) => r.fart(p.x, 0.5, p.z, 1.2), tells(["It swallows you slightly, then gives you back."], "squeak")] },
  bookshelf: { label: "READ A BOOK", chance: 0.5, acts: [tells(["\"Who Moved My Cubicle?\" It doesn't say.", "\"Meetings: A Memoir\". 4,000 pages. No pictures.", "\"How to Escape Any Building\". Page 1: \"Use the door.\""], "rustle")] },
  server_rack: { label: "TOUCH SERVER", chance: 0.6, acts: [(r, p) => { r.sfx("zap", p.x, 1, p.z); r.burst("spark", p.x, 1.2, p.z, 24); r.msg("Somewhere, the internet gets a little worse."); }] },
  cardboard_box: { label: "OPEN BOX", chance: 0.3, acts: [tells(["A smaller box. You decide to stop there.", "Packing peanuts. No packing. No peanuts.", "It's full of other people's chargers."], "rustle"), (r, p) => { r.sfx("quack", p.x, p.y + 0.3, p.z); wobble(r, p); }] },
  lamp: { label: "USE LAMP", chance: 0.4, acts: [noise("click", 0.08)] },
  toy_robot: { label: "WIND UP ROBOT", chance: 0.8, acts: [(r, p) => { r.sfx("robot", p.x, 0.3, p.z); spin(r, p, 1, 0.9); }] },
  trophy: { label: "TOUCH TROPHY", chance: 0.8, acts: [(r, p) => { r.sfx("tada", p.x, 1, p.z); r.burst("star", p.x, 1, p.z, 16); r.msg("\"Participant of the Year\". It's engraved with nobody's name."); }] },
  snowman: { label: "SHAKE HANDS", chance: 0.9, acts: [(r, p) => { wobble(r, p); says(["Cold hands, warm spreadsheet."], { name: "Snowman", sound: "squeak" })(r, p); }] },
  poop: { label: "POKE", chance: 0.6, acts: [fart, noise("squeak", 0.1)] },
  inflatable_flamingo: { label: "SQUEEZE", chance: 0.6, acts: [noise("squeak", 0.1)] },
};

/** Make one object touchable. */
export function surprise(r, p) {
  const s = SURPRISES[p.name];
  const act = r.rng.pick(s.acts);
  let ready = 0;
  p.used = true;
  r.use({ prop: p, label: s.label, minor: true, when: () => r.t > ready, on: () => { ready = r.t + 1; act(r, p); } });
}
