/*
 * Main menu scene: a city street under the skyline. Spidey swings overhead; click him and
 * he drops to the sidewalk for one of 20 silly antics (yes, some are fart jokes), then
 * thwips back up. A random buddy hangs out on the sidewalk with their own bag of antics,
 * and a different buddy shows up each time the game is loaded.
 */
(function (SW) {
  "use strict";
  const U = SW.U;
  const INK = "#120d1c";
  const BUDDY_KEY = "spideyWebWarriors.menuBuddy";
  const GREEN = "rgba(150,200,70,0.65)";

  // ---------------------------------------------------------------- antic DSL
  // A(name, duration, timeline, motion)
  //   timeline: [[time, {anim, style, say, sfx, fart, word, prop, stars, flash, rings, sparks, notes, fire, hearts, zzz}], ...]
  //   motion(a, t, k): per-frame offsets (dx, dy, rot, alpha, flipY)
  const A = (name, dur, steps, motion) => ({ name, dur, steps, motion });

  // ---------------------------------------------------------------- Spidey's 20 antics
  const SPIDEY = [
    A("Thwip Toot", 3.2, [
      [0, { anim: "shoot" }],
      [0.15, { sfx: "thwip", webShot: true }],
      [0.9, { fart: "small", anim: "cower" }],
      [1.1, { say: "Uh... that was my web shooter. Totally." }],
    ]),
    A("Spider-Sense", 3.4, [
      [0, { anim: "stun", prop: "tingle" }],
      [0.2, { say: "My spider-sense is tingling!" }],
      [1.6, { fart: "squeak", prop: null, anim: "cower" }],
      [1.8, { say: "...Oh. That's just the burrito." }],
    ]),
    A("Moonwalk", 3, [
      [0, { anim: "walk", reverse: true, sfx: "whistle" }],
      [0.4, { say: "Hee-hee!" }],
      [2.4, { anim: "victory", style: 9 }],
    ], (a, t, k) => {
      a.dx = -Math.sin(Math.min(1, k * 1.25) * Math.PI) * 110;
    }),
    A("Rocket Toot", 3.4, [
      [0, { anim: "crouch" }],
      [0.6, { fart: "big", anim: "jump", word: ["BRAAAP!", "#9adf4a"] }],
      [0.8, { say: "PROPULSION!" }],
      [1.7, { anim: "fall" }],
      [2.35, { anim: "land", sfx: "land", puff: true }],
      [2.6, { say: "...I need a better ride." }],
    ], (a, t) => {
      if (t > 0.6 && t < 2.35) {
        const k = (t - 0.6) / 1.75;
        a.dy = -Math.sin(k * Math.PI) * 240;
        if (t < 1.7) a.trail = true;
      } else a.dy = 0;
    }),
    A("Web Yo-Yo", 3.6, [
      [0, { anim: "jump", sfx: "thwip" }],
      [0.4, { anim: "raise", flip: true, line: true }],
      [0.6, { say: "What's up? Ha! Get it?" }],
      [3.1, { flip: false, line: false, anim: "land", sfx: "land" }],
    ], (a, t) => {
      a.dy = t > 0.4 && t < 3.1 ? -175 + Math.sin(t * 5) * 22 : 0;
    }),
    A("Selfie", 3, [
      [0, { anim: "victory", style: 6, prop: "phone" }],
      [0.8, { flash: true, sfx: "camera" }],
      [1.2, { say: "#FriendlyNeighborhood" }],
      [1.9, { flash: true, sfx: "camera" }],
      [2.7, { prop: null }],
    ]),
    A("Floss", 3, [
      [0, { anim: "floss", notes: true }],
      [0.4, { say: "Still got it!" }],
    ]),
    A("Banana Slip", 3.4, [
      [0, { anim: "walk", prop: "banana" }],
      [0.8, { anim: "hurt", sfx: "boing", word: ["WHOOPS!", "#ffd23f"] }],
      [1.05, { anim: "ko", sfx: "hitHeavy", stars: true }],
      [2.4, { anim: "land" }],
      [2.6, { say: "I meant to do that." }],
    ], (a, t) => {
      a.dx = Math.min(t, 0.8) * 55;
      a.dy = t > 0.8 && t < 1.05 ? -Math.sin(((t - 0.8) / 0.25) * Math.PI) * 50 : 0;
    }),
    A("Pizza Break", 3.4, [
      [0, { anim: "eat", prop: "pizza" }],
      [0.3, { sfx: "munch" }],
      [0.8, { sfx: "munch" }],
      [1.3, { sfx: "munch" }],
      [1.8, { anim: "raise", prop: null, sfx: "burp", word: ["BUUURP!", "#ffb347"] }],
      [2.2, { say: "Excuse me! Pizza powers, activate!" }],
    ]),
    A("Silent But Deadly", 3.8, [
      [0, { anim: "idle", sfx: "whistle" }],
      [0.6, { fart: "quiet", prop: "stink" }],
      [1.3, { say: "Wasn't me." }],
      [2.6, { anim: "cower", say: "...Okay, it was me." }],
    ]),
    A("Acrobat", 2.8, [
      [0, { anim: "victory", style: 3 }],
      [1.3, { anim: "spin", sfx: "whiff" }],
      [2.0, { anim: "victory", style: 2, say: "Ta-da!" }],
    ], (a, t) => {
      a.dx = t > 1.3 && t < 2 ? Math.sin(((t - 1.3) / 0.7) * Math.PI) * -60 : 0;
      a.dy = t > 1.3 && t < 2 ? -Math.sin(((t - 1.3) / 0.7) * Math.PI) * 50 : 0;
    }),
    A("Air Guitar", 3.2, [
      [0, { anim: "guitar", prop: "guitar", sfx: "strum" }],
      [0.6, { sfx: "strum", notes: true }],
      [1.0, { say: "THWIP-THWIP ROCK AND ROLL!" }],
      [1.2, { sfx: "strum" }],
      [1.8, { sfx: "strum", notes: true }],
      [2.4, { sfx: "strum", word: ["SHREDDING!", "#ff7ad9"] }],
    ]),
    A("Web Sneeze", 3, [
      [0, { anim: "windup", say: "Ah... ahh..." }],
      [1.1, { anim: "slam", sfx: "achoo", word: ["ACHOO!", "#ffffff"], sneeze: true }],
      [1.8, { anim: "idle", say: "Ugh. Web snot." }],
    ]),
    A("Toot Hover", 3.6, [
      [0, { anim: "crouch" }],
      [0.4, { anim: "hover", fart: "small" }],
      [0.6, { say: "Stark Industries wishes they had this tech." }],
      [1.2, { fart: "small" }],
      [2.0, { fart: "squeak" }],
      [2.9, { anim: "land", sfx: "land" }],
    ], (a, t) => {
      a.dy = t > 0.4 && t < 2.9 ? -Math.min(1, (t - 0.4) * 3) * 70 + Math.sin(t * 6) * 6 : 0;
      a.trail = t > 0.4 && t < 2.9;
    }),
    A("Yoga", 3.4, [
      [0, { anim: "yoga" }],
      [0.4, { say: "Namaste..." }],
      [2.2, { anim: "hurt", sfx: "boing" }],
      [2.5, { anim: "ko", stars: true, say: "...nama-STAY on the ground." }],
    ], (a, t) => {
      a.rot = t < 2.2 ? Math.sin(t * 3) * Math.min(0.3, t * 0.12) : 0;
    }),
    A("Pit Check", 3.4, [
      [0, { anim: "sniff" }],
      [0.8, { prop: "pitstink" }],
      [1.0, { say: "Whoa. Nineteen hours of crime fighting." }],
      [2.2, { anim: "ko", prop: null, sfx: "hitHeavy", stars: true, word: ["FAINT!", "#9adf4a"] }],
    ]),
    A("Web Hammock Nap", 4, [
      [0, { anim: "lie", prop: "hammock", sfx: "thwip" }],
      [0.5, { zzz: true, sfx: "snore" }],
      [1.1, { fart: "squeak" }],
      [1.3, { say: "Zzz... five more minutes..." }],
      [1.8, { zzz: true, sfx: "snore" }],
      [2.6, { fart: "squeak" }],
      [3.0, { zzz: true, sfx: "snore" }],
      [3.6, { anim: "land", prop: null }],
    ], (a, t) => {
      a.dy = t < 3.6 ? -46 : 0;
    }),
    A("Spider-Bot", 3, [
      [0, { anim: "robot", sfx: "beep" }],
      [0.33, { sfx: "beep" }],
      [0.4, { say: "BEEP BOOP. I AM SPIDER-BOT." }],
      [0.66, { sfx: "beep" }],
      [1.0, { sfx: "beep" }],
      [1.33, { sfx: "beep" }],
      [1.66, { sfx: "beep" }],
      [2.0, { sfx: "beep" }],
    ]),
    A("Bubble Gum", 3.2, [
      [0, { anim: "idle", prop: "gum" }],
      [2.1, { sfx: "pop", word: ["POP!", "#ff7ad9"], prop: "gumface" }],
      [2.3, { say: "...Pink is my color now." }],
    ]),
    A("Invisible Wall", 3.2, [
      [0, { anim: "wall", moving: true }],
      [0.4, { say: "Watch this wall crawl!" }],
      [1.4, { sfx: "whiff", anim: "fall" }],
      [1.9, { anim: "land", sfx: "land" }],
      [2.1, { say: "Huh. Invisible walls are NOT sticky." }],
    ], (a, t) => {
      a.dy = t < 1.4 ? -Math.min(1, t * 1.2) * 60 : t < 1.9 ? -60 * (1 - (t - 1.4) / 0.5) : 0;
    }),
  ];

  // ---------------------------------------------------------------- buddy antic bags
  const BUDDY_ANTICS = {
    daredevil: [
      A("Radar Ping", 3, [[0, { anim: "raise", rings: "#ff4040" }], [0.6, { rings: "#ff4040", say: "I count 47 heartbeats and one hot dog cart." }]]),
      A("Club Juggle", 3, [[0, { anim: "juggle", prop: "clubs" }], [0.5, { say: "Look, no eyes!" }]]),
      A("Objection", 3.4, [[0, { anim: "point", say: "OBJECTION!" }], [1.4, { fart: "small", anim: "cower" }], [1.7, { say: "...Withdrawn." }]]),
      A("Super Smell", 3.2, [[0, { anim: "sniff" }], [0.4, { prop: "stink" }], [0.8, { say: "Somebody on 5th Avenue had chili. Super senses are a curse." }]]),
      A("Devil Pose", 2.6, [[0, { anim: "victory", style: 8, rings: "#c0161c", say: "The devil of Hell's Kitchen!" }]]),
      A("Flip Kick", 2.4, [[0, { anim: "flip", sfx: "whiff" }], [0.7, { anim: "kick", sfx: "kick", word: ["HYAH!", "#ff5a4e"] }]], (a, t) => (a.dy = t < 0.7 ? -Math.sin((t / 0.7) * Math.PI) * 70 : 0)),
      A("Meditate", 3.4, [[0, { anim: "sit", say: "Finding my center..." }], [1.6, { fart: "squeak" }], [1.9, { say: "...found something else." }]], (a, t) => (a.dy = -14 - Math.sin(t * 2) * 6)),
    ],
    torch: [
      A("Flame On", 2.8, [[0, { anim: "raise", fire: true, sfx: "fire", rings: "#ff8a10" }], [0.5, { say: "FLAME ON!" }]]),
      A("Marshmallow", 3.6, [[0, { anim: "cast", prop: "marshmallow", say: "Perfect golden brown..." }], [1.6, { fire: true, sfx: "fire" }], [2.0, { say: "...okay, extra crispy." }]]),
      A("Hot Foot", 3, [[0, { anim: "run", fire: true, sfx: "fire" }], [0.4, { say: "Hot! Hot! Hot!" }]], (a, t) => (a.dy = -Math.abs(Math.sin(t * 10)) * 18)),
      A("Flaming Toot", 3.4, [[0, { anim: "idle" }], [0.5, { fart: "fire", word: ["FWOOSH!", "#ff8a10"] }], [1.0, { anim: "cower", say: "Note to self: never toot while flamed on." }]]),
      A("Sky Writing", 3.4, [[0, { anim: "point", prop: "cool", sfx: "fire" }], [0.8, { say: "Autographs are extra." }]]),
      A("Fire Juggle", 3, [[0, { anim: "juggle", prop: "fireballs" }], [0.5, { say: "Kids, don't try this at home." }]]),
      A("Torch Selfie", 3, [[0, { anim: "victory", style: 6, prop: "phone" }], [0.8, { flash: true, sfx: "camera" }], [1.2, { fire: true, say: "Aaand I melted my phone. Again." }]]),
    ],
    punisher: [
      A("The Stare", 3, [[0, { anim: "idle" }], [0.6, { say: "..." }], [1.8, { say: "......" }]]),
      A("Coffee Break", 3, [[0, { anim: "eat", prop: "coffee" }], [0.5, { sfx: "munch" }], [0.9, { say: "Black. Like my everything." }]]),
      A("Smile Practice", 3, [[0, { anim: "taunt" }], [0.4, { say: "Is this... smiling? Feels wrong." }]]),
      A("Tactical Toot", 3.4, [[0, { anim: "ready" }], [0.5, { fart: "small" }], [0.8, { anim: "idle", say: "You didn't hear anything." }], [2.2, { say: "Nobody heard anything." }]]),
      A("Flex", 2.8, [[0, { anim: "flex", say: "Leg day was yesterday." }]]),
      A("Salute", 2.4, [[0, { anim: "victory", style: 9, say: "Stay frosty." }]]),
      A("Push It", 2.6, [[0, { anim: "slam" }], [0.4, { anim: "crouch" }], [0.8, { anim: "slam" }], [1.2, { anim: "crouch", say: "One hundred and one..." }]]),
    ],
    blackcat: [
      A("Cat Stretch", 2.8, [[0, { anim: "crouch" }], [0.8, { anim: "raise", say: "Mrrrow~" }]]),
      A("Hairball", 3, [[0, { anim: "cower", sfx: "burp" }], [0.8, { say: "Hack! ...Kidding. Mostly." }]]),
      A("Gem Juggle", 3, [[0, { anim: "juggle", prop: "gems" }], [0.5, { say: "Finders keepers." }]]),
      A("Bad Luck", 3.4, [[0, { anim: "idle", prop: "pot" }], [0.75, { sfx: "hitHeavy", stars: true, anim: "stun", word: ["BONK!", "#ffd23f"] }], [1.2, { say: "Ow. Bad luck works both ways." }]]),
      A("Purr-fect", 2.8, [[0, { anim: "victory", style: 2, hearts: true }], [0.4, { say: "Purr-fect." }]]),
      A("Tiptoe", 3, [[0, { anim: "tiptoe", say: "Shhh, I'm stealing this moment." }]], (a, t, k) => (a.dx = -Math.sin(k * Math.PI) * 70)),
      A("Cat Toot", 3.2, [[0, { anim: "idle" }], [0.4, { fart: "squeak" }], [0.7, { anim: "point", say: "The spider did it." }]]),
    ],
    deadpool: [
      A("Fourth Wall", 3.4, [[0, { anim: "point", say: "Hey! You! Stop poking the screen!" }], [1.8, { anim: "wave", say: "...Okay, do it again." }]]),
      A("Chimichanga", 3.4, [[0, { anim: "eat", prop: "chimi" }], [0.3, { sfx: "munch" }], [0.8, { sfx: "munch" }], [1.4, { prop: null, anim: "raise", sfx: "burp", word: ["BURRRP!", "#ffb347"] }], [1.8, { say: "Chimichanga: 10/10. Would burp again." }]]),
      A("Maximum Toot", 3.4, [[0, { anim: "crouch" }], [0.5, { fart: "big", anim: "raise", word: ["MAXIMUM EFFORT!", "#ff3048"] }], [1.6, { say: "That one had a sequel." }]]),
      A("Dance Break", 3, [[0, { anim: "victory", style: 7, notes: true }], [0.4, { say: "Cue the soundtrack!" }]]),
      A("Katana Juggle", 3, [[0, { anim: "juggle", prop: "swords" }], [0.5, { say: "Totally safe. Probably." }]]),
      A("Unicorn Ride", 3.4, [[0, { anim: "run", prop: "unicorn", sfx: "boing" }], [0.3, { say: "Giddy-up, Mr. Sparkles!" }]], (a, t, k) => (a.dx = -Math.sin(k * Math.PI * 2) * 90)),
      A("Pratfall", 3, [[0, { anim: "walk", prop: "banana" }], [0.6, { anim: "ko", sfx: "boing", stars: true }], [1.2, { say: "Ow! Worth it for the laugh." }]], (a, t) => (a.dx = Math.min(t, 0.6) * 60)),
      A("Taco Time", 3, [[0, { anim: "eat", prop: "taco" }], [0.5, { sfx: "munch" }], [1.0, { say: "Taco Tuesday is every day if you believe." }]]),
    ],
    miles: [
      A("Camouflage", 3.4, [[0, { anim: "idle", say: "Now you see me..." }], [1.6, { say: "...now you don't." }]], (a, t) => (a.alpha = t > 0.8 && t < 2.8 ? 0.12 + Math.sin(t * 20) * 0.06 : 1)),
      A("Self Zap", 3, [[0, { anim: "cast", sparks: "#ffe94a", sfx: "zap" }], [0.4, { anim: "stun", stars: true }], [0.8, { say: "Ow! Zapped myself. Again." }]]),
      A("Headphones", 3, [[0, { anim: "floss", notes: true, prop: "phones" }], [0.5, { say: "This beat goes hard." }]]),
      A("Graffiti", 3.2, [[0, { anim: "cast", prop: "spray", sfx: "fire" }], [0.6, { prop: "tag" }], [0.9, { say: "Fresh." }]]),
      A("Ghost Toot", 3.4, [[0, { anim: "idle" }], [0.4, { fart: "small" }], [0.7, { say: "That never happened." }]], (a, t) => (a.alpha = t > 1.2 && t < 3 ? 0.15 : 1)),
      A("Flip", 2.4, [[0, { anim: "flip", sfx: "whiff" }], [0.8, { anim: "victory", style: 1, say: "Stuck the landing!" }]], (a, t) => (a.dy = t < 0.8 ? -Math.sin((t / 0.8) * Math.PI) * 90 : 0)),
      A("Wave", 2.4, [[0, { anim: "wave", say: "Hey! Over here!" }]]),
    ],
    gwen: [
      A("Air Drums", 3.2, [[0, { anim: "drums", sfx: "hitHeavy" }], [0.3, { sfx: "punch" }], [0.6, { sfx: "hitHeavy", say: "And a one, two, three, four!" }], [0.9, { sfx: "punch" }], [1.2, { sfx: "hitHeavy", notes: true }], [1.5, { sfx: "punch" }], [1.8, { sfx: "hitHeavy" }]]),
      A("Ballet Twirl", 3, [[0, { anim: "spin", sfx: "whiff" }], [1.6, { anim: "victory", style: 9, say: "Fourteen years of ballet, baby." }]]),
      A("Texting", 3, [[0, { anim: "eat", prop: "phone" }], [0.5, { say: "Sorry, my other dimension is calling." }]]),
      A("Hood Up", 2.8, [[0, { anim: "crouch" }], [0.5, { anim: "idle", say: "Brooding mode: activated." }]]),
      A("Multiverse Toot", 3.4, [[0, { anim: "idle" }], [0.4, { fart: "small" }], [0.8, { say: "Different dimension, same beans." }]]),
      A("Upside Down", 3.4, [[0, { anim: "raise", flip: true, line: true, sfx: "thwip" }], [0.5, { say: "Everything looks better upside down." }], [3.0, { flip: false, line: false, anim: "land" }]], (a, t) => (a.dy = t < 3 ? -170 + Math.sin(t * 4) * 16 : 0)),
      A("Splits", 2.6, [[0, { anim: "crouch", sfx: "boing" }], [0.4, { say: "Ow. Okay, maybe not the splits." }]]),
    ],
    venom: [
      A("Tendril Wave", 3, [[0, { anim: "wave", prop: "tendrils", say: "The suit says hi." }]]),
      A("Hot Dog", 3.2, [[0, { anim: "eat", prop: "hotdog" }], [0.4, { sfx: "munch" }], [0.9, { sfx: "munch" }], [1.3, { say: "WE are... still hungry." }]]),
      A("Flex", 2.8, [[0, { anim: "flex", say: "Symbiote-enhanced biceps." }]]),
      A("Suit Toot", 3.4, [[0, { anim: "idle" }], [0.4, { fart: "big", word: ["SQUELCH!", "#9adf4a"] }], [0.9, { say: "That was the suit. ...Mostly the suit." }]]),
      A("Roar", 2.6, [[0, { anim: "taunt", sfx: "roar", rings: "#ffffff" }], [0.5, { say: "Sorry. Old habits." }]]),
      A("Tire Juggle", 3, [[0, { anim: "juggle", prop: "tires" }], [0.5, { say: "Leg day? Every day is arm day." }]]),
      A("Slime Slip", 3, [[0, { anim: "walk" }], [0.6, { anim: "ko", sfx: "boing", stars: true }], [1.2, { say: "Slipped on my own goo. Classic." }]], (a, t) => (a.dx = Math.min(t, 0.6) * 50)),
    ],
  };

  // ---------------------------------------------------------------- actor
  class Actor {
    constructor(look, bag, isSpidey) {
      this.look = look;
      this.bag = bag;
      this.order = [];
      this.isSpidey = isSpidey;
      this.anim = "idle";
      this.at = 0;
      this.t = 0;
      this.face = -1;
      this.dx = this.dy = this.rot = 0;
      this.alpha = 1;
      this.flipY = false;
      this.prop = null;
      this.antic = null;
      this.speech = null;
      this.pose = null;
    }

    next() {
      if (!this.order.length) {
        this.order = this.bag.map((_, i) => i).sort(() => Math.random() - 0.5);
        if (this.order[0] === this.lastIndex && this.order.length > 1) this.order.push(this.order.shift());
      }
      const i = this.order.shift();
      this.lastIndex = i;
      return this.bag[i];
    }

    start(antic) {
      this.antic = antic;
      this.aT = 0;
      this.fired = 0;
      this.prop = null;
      this.propT = 0;
      this.flipY = false;
      this.line = false;
      this.alpha = 1;
      this.dx = this.dy = this.rot = 0;
      this.reverse = false;
      this.style = 0;
      this.moving = false;
    }

    setAnim(name) {
      this.anim = name;
      this.at = 0;
    }

    say(text, time = 2.4) {
      this.speech = { text, t: time };
      SW.Audio.sfx("talk", { gap: 0.1 });
    }
  }

  // ---------------------------------------------------------------- scene
  class MenuScene {
    constructor() {
      const s = SW.Save.data.spidey;
      this.spidey = new Actor(SW.Outfits.look(s.outfit, s.accessory), SPIDEY, true);
      this.spidey.state = "swing";
      this.swingT = 0;
      // a different buddy every time the game loads
      const ids = Object.keys(SW.BUDDIES);
      let last = "";
      try {
        last = localStorage.getItem(BUDDY_KEY) || "";
      } catch (error) {
        /* storage blocked */
      }
      const choices = ids.filter((id) => id !== last);
      this.buddyId = U.pick(choices.length ? choices : ids);
      try {
        localStorage.setItem(BUDDY_KEY, this.buddyId);
      } catch (error) {
        /* storage blocked */
      }
      const def = SW.BUDDIES[this.buddyId];
      this.buddy = new Actor(def.look, BUDDY_ANTICS[this.buddyId], false);
      this.buddy.walkIn = 1.6;
      this.buddy.idleT = 0;
      this.particles = [];
      this.clicks = 0;
      this.hintT = 4;
      this.t = 0;
    }

    refreshLook() {
      const s = SW.Save.data.spidey;
      this.spidey.look = SW.Outfits.look(s.outfit, s.accessory);
    }

    layout() {
      const W = SW.VIEW.w;
      const H = SW.VIEW.h;
      this.street = H - 64;
      // stay clear of the menu buttons on narrow screens
      const left = this.menuRight ? this.menuRight + 70 : W * 0.55;
      this.spideyX = Math.min(W - 200, Math.max(W * 0.58, left));
      this.buddyX = Math.min(W - 55, Math.max(W * 0.86, this.spideyX + 170));
      this.anchorX = Math.min(W - 160, Math.max(W * 0.68, this.spideyX + 80)) + Math.sin(this.t * 0.3) * 40;
    }

    // Is the logical point (x, y) on Spidey or the buddy?
    hit(x, y) {
      const sp = this.spidey;
      if (sp.box && x > sp.box.x0 && x < sp.box.x1 && y > sp.box.y0 && y < sp.box.y1) return "spidey";
      const b = this.buddy;
      if (b.box && x > b.box.x0 && x < b.box.x1 && y > b.box.y0 && y < b.box.y1) return "buddy";
      return null;
    }

    click(x, y) {
      const who = this.hit(x, y);
      if (!who) return false;
      this.clicks++;
      if (who === "spidey") {
        const sp = this.spidey;
        if (sp.state === "swing") {
          // let go of the web and drop to the sidewalk
          sp.state = "drop";
          sp.dropT = 0;
          sp.from = { x: this.swingPos.x, y: this.swingPos.y };
          sp.setAnim("fall");
          SW.Audio.sfx("swing");
        } else if (sp.state === "ground") {
          this.play(sp);
        } else if (sp.state === "antic" && Math.random() < 0.5) sp.say(U.pick(["Hey! I'm working here!", "One at a time!", "Patience, web-head fan!"]), 1.4);
      } else {
        const b = this.buddy;
        if (b.walkIn <= 0 && !b.antic) this.play(b);
        else if (b.antic && Math.random() < 0.5) b.say(U.pick(["Hold on!", "Busy!", "Wait your turn!"]), 1.2);
      }
      return true;
    }

    play(actor) {
      const a = actor.next();
      actor.start(a);
      actor.state = actor.isSpidey ? "antic" : actor.state;
    }

    // ---------- effects ----------
    fx(kind, x, y, o = {}) {
      this.particles.push(Object.assign({ kind, x, y, t: 0, life: o.life || 1, vx: o.vx || 0, vy: o.vy || 0, size: o.size || 10, color: o.color || GREEN, text: o.text }, o));
      if (this.particles.length > 220) this.particles.shift();
    }

    fart(actor, kind, base) {
      const x = base.x - actor.face * 20 * base.s;
      const y = base.y - 34 * base.s;
      const big = kind === "big";
      if (kind === "fire") {
        SW.Audio.sfx("fart");
        SW.Audio.sfx("fire");
        for (let i = 0; i < 18; i++) this.fx("puff", x, y, { vx: -actor.face * U.rand(60, 260), vy: U.rand(-90, 40), size: U.rand(8, 18), color: U.pick(["rgba(255,140,30,0.8)", "rgba(255,210,60,0.8)", "rgba(255,90,20,0.75)"]), life: 0.8, grow: 20 });
        return;
      }
      SW.Audio.sfx(big ? "fartBig" : kind === "squeak" ? "fartSqueak" : kind === "quiet" ? "fartSqueak" : "fart", { vol: kind === "quiet" ? 0.4 : 1 });
      const n = big ? 22 : kind === "quiet" ? 5 : 10;
      for (let i = 0; i < n; i++) this.fx("puff", x, y, { vx: -actor.face * U.rand(30, big ? 220 : 120), vy: U.rand(-60, 30), size: U.rand(6, big ? 22 : 14), color: GREEN, life: U.rand(0.8, 1.6), grow: 18 });
      if (kind !== "quiet") this.fx("word", x - actor.face * 30, y - 20, { text: big ? "BRAAAP!" : kind === "squeak" ? "pfft!" : "TOOT!", color: "#9adf4a", life: 1, vy: -40 });
      this.fx("stink", x, y, { life: 2.4 });
    }

    runSteps(actor, base, dt) {
      const an = actor.antic;
      const prevT = actor.aT;
      actor.aT += dt;
      const t = actor.aT;
      for (let i = actor.fired; i < an.steps.length; i++) {
        const [at, st] = an.steps[i];
        if (at > t) break;
        actor.fired = i + 1;
        if (st.anim) {
          actor.setAnim(st.anim);
          actor.style = st.style || 0;
          actor.reverse = !!st.reverse;
          actor.moving = !!st.moving;
        }
        if (st.flip !== undefined) actor.flipY = st.flip;
        if (st.line !== undefined) actor.line = st.line;
        if (st.prop !== undefined) {
          actor.prop = st.prop;
          actor.propT = 0;
        }
        if (st.say) actor.say(st.say, Math.max(1.6, Math.min(3.2, an.dur - at + 0.4)));
        if (st.sfx) SW.Audio.sfx(st.sfx);
        if (st.fart) this.fart(actor, st.fart, base);
        if (st.word) this.fx("word", base.x, base.y - 150 * base.s / 1.6, { text: st.word[0], color: st.word[1], life: 1, vy: -40 });
        if (st.stars) this.fx("stars", base.x, base.y - 120 * base.s / 1.6, { life: 1.4 });
        if (st.flash) this.fx("flash", base.x, base.y - 100, { life: 0.25 });
        if (st.rings) for (let k = 0; k < 3; k++) this.fx("ring", base.x, base.y - 60 * base.s, { life: 0.6 + k * 0.25, size: 140 + k * 30, color: st.rings });
        if (st.sparks) for (let k = 0; k < 12; k++) this.fx("spark", base.x, base.y - 70 * base.s, { vx: U.rand(-200, 200), vy: U.rand(-220, 60), color: st.sparks, life: 0.5 });
        if (st.notes) for (let k = 0; k < 4; k++) this.fx("note", base.x + U.rand(-30, 30), base.y - 120 * base.s / 1.6, { vy: -60, vx: U.rand(-30, 30), life: 1.4 + k * 0.2 });
        if (st.fire) for (let k = 0; k < 16; k++) this.fx("puff", base.x + U.rand(-25, 25), base.y - U.rand(0, 110), { vy: U.rand(-160, -60), size: U.rand(6, 14), color: U.pick(["rgba(255,140,30,0.8)", "rgba(255,210,60,0.8)"]), life: 0.7, grow: 10 });
        if (st.hearts) for (let k = 0; k < 5; k++) this.fx("heart", base.x + U.rand(-30, 30), base.y - 110, { vy: -50, vx: U.rand(-20, 20), life: 1.6 });
        if (st.zzz) this.fx("word", base.x + 20, base.y - 90, { text: "Z z z", color: "#ffffff", life: 1.4, vy: -30, vx: 20 });
        if (st.puff) for (let k = 0; k < 6; k++) this.fx("puff", base.x, base.y, { vx: U.rand(-120, 120), vy: U.rand(-30, 0), size: 8, color: "rgba(220,220,230,0.6)", life: 0.5, grow: 12 });
        if (st.webShot) this.fx("web", base.x + actor.face * 30 * base.s, base.y - 70 * base.s, { vx: actor.face * 700, life: 0.7 });
        if (st.sneeze) {
          for (let k = 0; k < 10; k++) this.fx("spark", base.x + actor.face * 25, base.y - 90 * base.s / 1.6, { vx: actor.face * U.rand(150, 400), vy: U.rand(-80, 80), color: "#f4f7ff", life: 0.6 });
          this.fx("web", base.x + actor.face * 40, base.y - 90, { vx: actor.face * 500, life: 0.6 });
        }
      }
      if (an.motion) an.motion(actor, t, Math.min(1, t / an.dur));
      if (actor.trail && Math.random() < 0.6) this.fx("puff", base.x - actor.face * 10, base.y + actor.dy - 20, { vx: U.rand(-30, 30), vy: U.rand(40, 120), size: U.rand(6, 12), color: GREEN, life: 0.9, grow: 14 });
      actor.trail = false;
      if (actor.prop === "stink" && Math.random() < dt * 4) this.fx("stink", base.x + U.rand(-30, 30), base.y - U.rand(10, 90), { life: 1.6 });
      if (actor.prop === "pitstink" && Math.random() < dt * 6) this.fx("puff", base.x + actor.face * 10, base.y - 95 * base.s / 1.6, { vx: actor.face * 40, vy: -30, size: 8, color: GREEN, life: 1, grow: 10 });
      actor.propT += dt;
      if (prevT < an.dur && t >= an.dur) {
        actor.antic = null;
        actor.prop = null;
        actor.flipY = false;
        actor.line = false;
        actor.alpha = 1;
        actor.dx = actor.dy = actor.rot = 0;
        actor.setAnim("idle");
        return true;
      }
      return false;
    }

    // ---------- update ----------
    update(dt) {
      this.t += dt;
      this.layout();
      const sp = this.spidey;
      const b = this.buddy;
      const sScale = 1.95;
      for (const a of [sp, b]) {
        a.t += dt;
        a.at += dt;
        if (a.speech && (a.speech.t -= dt) <= 0) a.speech = null;
      }
      // Spidey: swing -> drop -> antic -> ground idle -> thwip back up
      const gx = this.spideyX;
      const gy = this.street;
      if (sp.state === "swing") {
        this.swingT += dt;
      } else if (sp.state === "drop") {
        sp.dropT += dt;
        const k = Math.min(1, sp.dropT / 0.7);
        sp.pos = { x: U.lerp(sp.from.x, gx, k), y: U.lerp(sp.from.y, gy, k) - Math.sin(k * Math.PI) * 60 };
        if (k >= 1) {
          SW.Audio.sfx("land");
          for (let i = 0; i < 6; i++) this.fx("puff", gx, gy, { vx: U.rand(-120, 120), vy: U.rand(-30, 0), size: 8, color: "rgba(220,220,230,0.6)", life: 0.5, grow: 12 });
          sp.face = -1;
          this.play(sp);
        }
      } else if (sp.state === "antic") {
        if (this.runSteps(sp, { x: gx + sp.dx, y: gy, s: sScale }, dt)) {
          sp.state = "ground";
          sp.groundT = 0;
        }
      } else if (sp.state === "ground") {
        sp.groundT += dt;
        if (sp.groundT > 5) {
          sp.state = "zip";
          sp.zipT = 0;
          sp.setAnim("jump");
          SW.Audio.sfx("zip");
        }
      } else if (sp.state === "zip") {
        sp.zipT += dt;
        const k = Math.min(1, sp.zipT / 0.6);
        const target = this.swingPosAt(this.swingT);
        sp.pos = { x: U.lerp(gx, target.x, U.easeOut(k)), y: U.lerp(gy, target.y, U.easeOut(k)) };
        if (k >= 1) sp.state = "swing";
      }
      // buddy: walks in, idles, does antics on click (and now and then on its own)
      if (b.walkIn > 0) {
        b.walkIn -= dt;
        b.anim = "walk";
        if (b.walkIn <= 0) {
          b.setAnim("idle");
          b.say(U.pick(SW.BUDDIES[this.buddyId].lines.start), 3);
        }
      } else if (b.antic) {
        this.runSteps(b, { x: this.buddyX + b.dx, y: gy, s: 1.95 }, dt);
      } else {
        b.idleT += dt;
        if (b.idleT > 14 && Math.random() < dt * 0.3) {
          b.idleT = 0;
          this.play(b);
        }
      }
      // "click me" hint until the player discovers it
      if (this.clicks === 0) {
        this.hintT -= dt;
        if (this.hintT <= 0) {
          this.hintT = 9;
          if (sp.state === "swing") sp.say(U.pick(["Psst! Click me!", "Go on, poke me!", "Tap me for a trick!"]), 2.4);
        }
      }
      // particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.t += dt;
        if (p.t >= p.life) {
          this.particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.vy *= 0.96;
        if (p.grow) p.size += p.grow * dt;
      }
    }

    swingPosAt(t) {
      const H = SW.VIEW.h;
      const ax = this.anchorX;
      const ay = -20;
      const L = H * 0.62;
      const ang = Math.sin(t * 1.5) * 0.85;
      return { x: ax + Math.sin(ang) * L, y: ay + Math.cos(ang) * L + 48, ang, ax, ay };
    }

    // ---------- drawing ----------
    drawStreet(ctx, W, H) {
      const y = this.street;
      // sidewalk
      ctx.fillStyle = "#6e6a78";
      ctx.fillRect(0, y, W, 18);
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      for (let x = 0; x < W; x += 60) ctx.fillRect(x, y + 2, 2, 14);
      ctx.fillStyle = "#4a4654";
      ctx.fillRect(0, y + 18, W, 6);
      // road
      ctx.fillStyle = "#2a2832";
      ctx.fillRect(0, y + 24, W, H - y - 24);
      ctx.fillStyle = "#e8d84a";
      const off = (this.t * 40) % 120;
      for (let x = -off; x < W; x += 120) ctx.fillRect(x, y + 46, 60, 5);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
      // lamp post and fire hydrant for flavor
      const lx = W * 0.73;
      ctx.fillStyle = "#3a3844";
      ctx.fillRect(lx - 3, y - 170, 6, 170);
      ctx.fillRect(lx - 3, y - 170, 34, 5);
      ctx.fillStyle = "#ffe9a0";
      ctx.beginPath();
      ctx.arc(lx + 30, y - 160, 7, 0, Math.PI * 2);
      ctx.fill();
      const g = ctx.createRadialGradient(lx + 30, y - 160, 2, lx + 30, y - 160, 70);
      g.addColorStop(0, "rgba(255,233,160,0.35)");
      g.addColorStop(1, "rgba(255,233,160,0)");
      ctx.fillStyle = g;
      ctx.fillRect(lx - 40, y - 230, 140, 140);
      const hx = W * 0.95;
      ctx.fillStyle = "#c8202a";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      SW.Draw.roundRect(ctx, hx - 9, y - 30, 18, 30, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(hx - 14, y - 22, 28, 6);
    }

    drawActor(ctx, a, x, y, scale, opts = {}) {
      const P = SW.Poses;
      let target;
      if (a.anim === "victory") target = P.victory(a.style, a.at);
      else if (a.anim === "walk" || a.anim === "run" || a.anim === "tiptoe") target = P.get(a.anim, a.reverse ? -a.t : a.t);
      else target = P.get(a.anim, a.at, Math.min(1, a.at / 0.6), Object.assign({ moving: a.moving }, opts.poseOpt || {}));
      a.pose = P.blend(a.pose, target, opts.snap ? 1 : 0.3);
      if (a.rot) a.pose.rot = a.rot;
      const fx = x + a.dx;
      const fy = y + a.dy;
      if (a.line) {
        ctx.strokeStyle = "#f4f7ff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx, -10);
        ctx.stroke();
      }
      if (a.prop) this.drawPropBehind(ctx, a, fx, fy, scale);
      SW.Rig.draw(ctx, fx, fy, a.face, a.pose, a.look, a.t, { scale, alpha: a.alpha, flipY: a.flipY });
      if (a.prop) this.drawProp(ctx, a, fx, fy, scale);
      // hit box (feet at fy; the rig is about 75 units tall)
      const h = 78 * a.look.scale * scale;
      a.box = a.flipY ? { x0: fx - 40, x1: fx + 40, y0: fy, y1: fy + h } : { x0: fx - 40, x1: fx + 40, y0: fy - h, y1: fy + 6 };
      a.headY = a.flipY ? fy + h + 10 : fy - h - 6;
      a.headX = fx;
    }

    hand(a, x, y, scale) {
      return SW.Rig.jointWorld("hF", x, y, a.face, a.pose, a.look, scale);
    }

    drawPropBehind(ctx, a, x, y, s) {
      if (a.prop === "hammock") {
        ctx.strokeStyle = "rgba(244,247,255,0.9)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x - 110, y - 140);
        ctx.quadraticCurveTo(x, y + 30, x + 110, y - 140);
        ctx.moveTo(x - 110, y - 140);
        ctx.quadraticCurveTo(x, y + 10, x + 110, y - 140);
        for (let k = -4; k <= 4; k++) {
          ctx.moveTo(x + k * 20, y - 60 + Math.abs(k) * -6);
          ctx.lineTo(x + k * 20, y - 30 + Math.abs(k) * -10);
        }
        ctx.stroke();
      } else if (a.prop === "cool") {
        const k = Math.min(1, a.propT / 1.2);
        SW.Draw.text(ctx, "COOL".slice(0, Math.ceil(k * 4)), x - a.face * 90, y - 190, { size: 40, color: "#ff8a10", align: "center", strokeColor: "#ffe94a", strokeW: 3 });
      } else if (a.prop === "tag") {
        ctx.save();
        ctx.translate(SW.VIEW.w * 0.79, this.street - 120);
        ctx.rotate(-0.08);
        SW.Draw.text(ctx, "MILES ✦", 0, 0, { size: 28, color: "#e02632", align: "center", strokeColor: "#ffe94a", strokeW: 4 });
        ctx.restore();
      } else if (a.prop === "tendrils") {
        ctx.strokeStyle = "#0b0b10";
        ctx.lineCap = "round";
        for (let k = 0; k < 4; k++) {
          ctx.lineWidth = 6 - k;
          ctx.beginPath();
          ctx.moveTo(x, y - 80);
          ctx.bezierCurveTo(x - 60 + k * 20, y - 160 + Math.sin(a.t * 5 + k) * 20, x + 40 - k * 30, y - 200, x - 80 + k * 50, y - 230 + Math.cos(a.t * 4 + k) * 20);
          ctx.stroke();
        }
      }
    }

    drawProp(ctx, a, x, y, s) {
      const h = this.hand(a, x, y, s);
      const t = a.t;
      ctx.save();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      switch (a.prop) {
        case "phone":
          ctx.fillStyle = "#2a2a34";
          SW.Draw.roundRect(ctx, h.x - 7, h.y - 22, 14, 24, 3);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#7fd9ff";
          ctx.fillRect(h.x - 5, h.y - 19, 10, 17);
          break;
        case "pizza":
        case "taco":
        case "chimi":
        case "hotdog":
        case "coffee": {
          ctx.translate(h.x, h.y - 6);
          if (a.prop === "pizza") {
            ctx.fillStyle = "#f2c84a";
            ctx.beginPath();
            ctx.moveTo(-10, -14);
            ctx.lineTo(14, -10);
            ctx.lineTo(0, 14);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = "#c8202a";
            ctx.beginPath();
            ctx.arc(1, -5, 3, 0, Math.PI * 2);
            ctx.arc(5, 3, 2.5, 0, Math.PI * 2);
            ctx.fill();
          } else if (a.prop === "coffee") {
            ctx.fillStyle = "#f4f4f8";
            ctx.fillRect(-7, -14, 14, 16);
            ctx.strokeRect(-7, -14, 14, 16);
            ctx.fillStyle = "#e0e0e8";
            for (let k = 0; k < 2; k++) {
              ctx.globalAlpha = 0.5;
              ctx.beginPath();
              ctx.arc(-2 + k * 4, -22 - ((t * 20 + k * 10) % 16), 3, 0, Math.PI * 2);
              ctx.fill();
            }
          } else {
            ctx.fillStyle = a.prop === "hotdog" ? "#e8b060" : a.prop === "taco" ? "#f2c84a" : "#d9a441";
            SW.Draw.roundRect(ctx, -14, -7, 28, 14, 7);
            ctx.fill();
            ctx.stroke();
            if (a.prop === "hotdog") {
              ctx.fillStyle = "#c8402a";
              SW.Draw.roundRect(ctx, -16, -4, 32, 7, 3);
              ctx.fill();
            }
            if (a.prop === "taco") {
              ctx.fillStyle = "#5aa04a";
              ctx.fillRect(-12, -8, 24, 3);
            }
          }
          break;
        }
        case "guitar":
          ctx.translate(h.x, h.y);
          ctx.rotate(-0.5);
          ctx.fillStyle = "#c8202a";
          ctx.beginPath();
          ctx.ellipse(-6, 4, 16, 11, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#3a2a1a";
          ctx.fillRect(8, 1, 40, 5);
          ctx.strokeRect(8, 1, 40, 5);
          break;
        case "marshmallow": {
          ctx.strokeStyle = "#8a6a3a";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(h.x, h.y);
          ctx.lineTo(h.x + a.face * 40, h.y - 20);
          ctx.stroke();
          const burnt = a.propT > 1.6;
          ctx.fillStyle = burnt ? "#2a1a10" : a.propT > 0.8 ? "#e8b060" : "#fff6e8";
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2;
          SW.Draw.roundRect(ctx, h.x + a.face * 40 - 6, h.y - 28, 12, 14, 4);
          ctx.fill();
          ctx.stroke();
          if (burnt) for (let k = 0; k < 2; k++) this.fx("puff", h.x + a.face * 40, h.y - 30, { vy: -40, size: 4, color: "rgba(60,60,60,0.5)", life: 0.6, grow: 6 });
          break;
        }
        case "spray":
          ctx.fillStyle = "#3a8ae0";
          ctx.fillRect(h.x - 4, h.y - 16, 8, 16);
          ctx.strokeRect(h.x - 4, h.y - 16, 8, 16);
          if (Math.random() < 0.6) this.fx("puff", h.x + a.face * 8, h.y - 14, { vx: a.face * 160, vy: U.rand(-20, 20), size: 4, color: U.pick(["rgba(224,38,50,0.7)", "rgba(255,233,74,0.7)"]), life: 0.5, grow: 8 });
          break;
        case "phones":
          ctx.strokeStyle = "#20202a";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(a.headX, a.headY + 18, 15, Math.PI * 1.1, Math.PI * 1.9);
          ctx.stroke();
          break;
        case "unicorn":
          ctx.translate(x + a.face * 10, y - 20);
          ctx.strokeStyle = "#8a6a3a";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(-a.face * 40, 20);
          ctx.lineTo(a.face * 40, -50);
          ctx.stroke();
          ctx.fillStyle = "#ffffff";
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(a.face * 50, -58, 16, 10, a.face * -0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#ffd23f";
          ctx.beginPath();
          ctx.moveTo(a.face * 56, -66);
          ctx.lineTo(a.face * 70, -86);
          ctx.lineTo(a.face * 62, -64);
          ctx.fill();
          ctx.fillStyle = U.pick(["#ff6b6b", "#c56bff", "#6bc5ff"]);
          ctx.fillRect(a.face * 38 - 4, -70, 8, 8);
          break;
        case "banana": {
          const bx = this.spideyBananaX || x + 30;
          if (!a.bananaX) a.bananaX = x + 40;
          ctx.fillStyle = "#ffe94a";
          ctx.beginPath();
          ctx.ellipse(a.bananaX, this.street - 4, 12, 4, 0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          void bx;
          break;
        }
        case "pot": {
          const k = Math.min(1, a.propT / 0.75);
          const py = U.lerp(-60, a.headY - 6, k * k);
          if (a.propT < 1.4) {
            ctx.fillStyle = "#c86a3a";
            ctx.beginPath();
            ctx.moveTo(x - 12, py - 16);
            ctx.lineTo(x + 12, py - 16);
            ctx.lineTo(x + 8, py);
            ctx.lineTo(x - 8, py);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = "#3ac85a";
            ctx.beginPath();
            ctx.arc(x, py - 22, 7, 0, Math.PI * 2);
            ctx.fill();
          }
          break;
        }
        case "gum":
        case "gumface": {
          const r = a.prop === "gum" ? 4 + Math.min(1, a.propT / 2.1) * 26 : 0;
          const fx = a.headX + a.face * 12;
          const fy = a.headY + 22;
          ctx.fillStyle = "rgba(255,122,217,0.85)";
          if (a.prop === "gum") {
            ctx.beginPath();
            ctx.arc(fx + a.face * r * 0.6, fy, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.ellipse(a.headX + a.face * 4, a.headY + 18, 18, 14, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          break;
        }
        case "tingle":
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 2.5;
          for (let k = 0; k < 6; k++) {
            const ang = -Math.PI / 2 + (k - 2.5) * 0.4;
            const r1 = 28 + Math.sin(t * 20 + k) * 3;
            ctx.beginPath();
            ctx.moveTo(a.headX + Math.cos(ang) * r1, a.headY + 18 + Math.sin(ang) * r1);
            ctx.lineTo(a.headX + Math.cos(ang) * (r1 + 14), a.headY + 18 + Math.sin(ang) * (r1 + 14));
            ctx.stroke();
          }
          break;
        case "clubs":
        case "swords":
        case "gems":
        case "fireballs":
        case "tires":
          for (let k = 0; k < 3; k++) {
            const ph = t * 4 + (k * Math.PI * 2) / 3;
            const jx = x + Math.cos(ph) * 26;
            const jy = a.headY - 20 - Math.abs(Math.sin(ph)) * 50;
            ctx.save();
            ctx.translate(jx, jy);
            ctx.rotate(t * 8 + k);
            if (a.prop === "gems") {
              ctx.fillStyle = ["#5ad1ff", "#ff5a8a", "#9dff6a"][k];
              ctx.beginPath();
              ctx.moveTo(0, -8);
              ctx.lineTo(7, 0);
              ctx.lineTo(0, 8);
              ctx.lineTo(-7, 0);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            } else if (a.prop === "fireballs") {
              ctx.fillStyle = "#ffb030";
              ctx.beginPath();
              ctx.arc(0, 0, 8, 0, Math.PI * 2);
              ctx.fill();
            } else if (a.prop === "tires") {
              ctx.strokeStyle = "#1a1a1e";
              ctx.lineWidth = 6;
              ctx.beginPath();
              ctx.arc(0, 0, 11, 0, Math.PI * 2);
              ctx.stroke();
            } else if (a.prop === "swords") {
              SW.Draw.katana(ctx, -12, 0, 0, 30, { scale: 1.1 });
            } else {
              ctx.fillStyle = "#a8121a";
              ctx.fillRect(-2, -16, 4, 32);
              ctx.strokeRect(-2, -16, 4, 32);
            }
            ctx.restore();
          }
          break;
      }
      ctx.restore();
    }

    drawParticles(ctx) {
      for (const p of this.particles) {
        const k = 1 - p.t / p.life;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, k * 1.5));
        switch (p.kind) {
          case "puff":
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
            break;
          case "stink":
            ctx.strokeStyle = "rgba(150,200,70,0.8)";
            ctx.lineWidth = 2.5;
            for (let i = 0; i < 3; i++) {
              const sx = p.x + (i - 1) * 14;
              ctx.beginPath();
              for (let j = 0; j <= 8; j++) ctx.lineTo(sx + Math.sin(j * 1.2 + p.t * 6 + i) * 5, p.y - p.t * 30 - j * 5);
              ctx.stroke();
            }
            break;
          case "word":
            ctx.translate(p.x, p.y);
            ctx.rotate(-0.1);
            SW.Draw.text(ctx, p.text, 0, 0, { size: 24, color: p.color, align: "center", base: "middle", strokeW: 5 });
            break;
          case "ring":
            ctx.strokeStyle = p.color;
            ctx.lineWidth = 3 * k + 0.5;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * (1 - k * 0.9), 0, Math.PI * 2);
            ctx.stroke();
            break;
          case "spark":
            ctx.strokeStyle = p.color;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
            ctx.stroke();
            break;
          case "note":
            SW.Draw.text(ctx, "♪", p.x + Math.sin(p.t * 6) * 6, p.y, { size: 22, color: "#ffd23f", align: "center", strokeW: 3 });
            break;
          case "heart":
            SW.Draw.text(ctx, "♥", p.x, p.y, { size: 20, color: "#ff5a8a", align: "center", strokeW: 3 });
            break;
          case "stars":
            for (let i = 0; i < 3; i++) {
              const a = p.t * 6 + (i * Math.PI * 2) / 3;
              SW.Draw.burst(ctx, p.x + Math.cos(a) * 22, p.y + Math.sin(a) * 6, 6, 5, "#ffe04a", INK, 0.45);
            }
            break;
          case "flash":
            ctx.globalAlpha = k * 0.8;
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, SW.VIEW.w, SW.VIEW.h);
            break;
          case "web":
            ctx.strokeStyle = "#f4f7ff";
            ctx.lineWidth = 2;
            SW.Draw.web(ctx, p.x, p.y, 10 + (1 - k) * 8, "#f4f7ff", 6, 2, 1.2);
            break;
        }
        ctx.restore();
      }
    }

    draw(ctx, W, H) {
      this.layout();
      this.drawStreet(ctx, W, H);
      const sp = this.spidey;
      const sScale = 1.95;
      // buddy first (behind Spidey's swing)
      const b = this.buddy;
      let bx = this.buddyX;
      if (b.walkIn > 0) {
        bx = this.buddyX + (b.walkIn / 1.6) * (W - this.buddyX + 80);
        b.face = -1;
      }
      ctx.save();
      if (b.look === SW.BUDDIES.torch.look && SW.Rig.glow) {
        ctx.shadowColor = "#ff8a10";
        ctx.shadowBlur = 16;
      }
      this.drawActor(ctx, b, bx, this.street, 1.62 / b.look.scale);
      ctx.restore();
      // Spidey
      const look = sp.look;
      const spScale = 1.62 / look.scale;
      if (sp.state === "swing") {
        const sw = this.swingPosAt(this.swingT);
        this.swingPos = sw;
        ctx.strokeStyle = "rgba(20,14,30,0.6)";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(sw.ax, sw.ay);
        ctx.lineTo(sw.x, sw.y - 70);
        ctx.stroke();
        ctx.strokeStyle = "#f4f7ff";
        ctx.lineWidth = 2;
        ctx.stroke();
        sp.face = Math.cos(this.swingT * 1.5) > 0 ? 1 : -1;
        sp.anim = "swing";
        this.drawActor(ctx, sp, sw.x, sw.y, spScale, { poseOpt: { rot: -sw.ang * sp.face }, snap: true });
        // speed lines
        ctx.strokeStyle = "rgba(255,255,255,0.18)";
        ctx.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
          const y = sw.y - 90 + i * 14;
          ctx.beginPath();
          ctx.moveTo(sw.x - sp.face * (60 + i * 6), y);
          ctx.lineTo(sw.x - sp.face * (160 + i * 20), y);
          ctx.stroke();
        }
        // easier to click while he's moving
        sp.box = { x0: sw.x - 60, x1: sw.x + 60, y0: sw.y - 150, y1: sw.y + 20 };
      } else if (sp.state === "drop" || sp.state === "zip") {
        if (sp.state === "zip") {
          const target = this.swingPosAt(this.swingT);
          ctx.strokeStyle = "#f4f7ff";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(target.ax, target.ay);
          ctx.lineTo(sp.pos.x, sp.pos.y - 90);
          ctx.stroke();
        }
        this.drawActor(ctx, sp, sp.pos.x, sp.pos.y, spScale);
      } else {
        this.drawActor(ctx, sp, this.spideyX, this.street, spScale);
      }
      this.drawParticles(ctx);
      // speech bubbles on top
      for (const a of [b, sp]) {
        if (!a.speech || !a.headX) continue;
        SW.Draw.bubble(ctx, a.headX, a.flipY ? a.headY + 40 : a.headY - 4, a.speech.text, { size: 14, max: 220, minX: 8, maxX: W - 8, alpha: Math.min(1, a.speech.t * 3) });
      }
    }
  }

  SW.MenuScene = MenuScene;
  SW.MENU_ANTICS = { SPIDEY, BUDDY_ANTICS };
})(window.SW);
