/*
 * Story: an original storyline told in animated comic panels before and after every
 * level. Each line is a panel with a portrait, a speech bubble or caption, and a themed
 * backdrop. Scenes can be skipped once they've been seen.
 */
(function (SW) {
  "use strict";
  const U = SW.U;
  const INK = "#120d1c";

  // ---------------------------------------------------------------- script
  const N = (text) => ({ who: "narrator", text });
  const S = (text, mood) => ({ who: "spidey", text, mood });
  const W = (who, text, mood) => ({ who, text, mood });

  const OPENING = [
    N("New York City. Eight million people, a thousand rooftops, and one friendly neighborhood Spidey."),
    N("Lately, something's wrong. Experimental tech is vanishing: power cells, drone parts, prototype armor. Gone overnight."),
    W("reyes", "Third lab break-in this week, Spidey. Whoever's behind it knows exactly what they're taking."),
    S("Stolen science and nobody to blame. That's my least favorite flavor of mystery."),
    S("Don't worry, Detective. I'll find out who's shopping for doomsday parts. With my webs. Professionally.", "wave"),
  ];

  const LEVEL_STORY = [
    {
      intro: [N("Midtown, 9:47 PM. A string of robberies has the whole block on edge."), W("reyes", "Robbers just hit a tech courier on 5th. They're heading for the rooftops!"), S("Rooftops? Oh, they're playing on MY court now."), W("rhino", "Heh. Let the bug come. I've been itching to flatten something.")],
      outro: [W("rhino", "Ugh... ain't my plan, bug... I just haul the crates..."), S("Crates of what? And to who?"), N("A shipping label on the stolen case points to a sealed underground facility nobody's supposed to know about."), S("A secret underground lair. Of course. Why is it never a secret underground bakery?")],
    },
    {
      intro: [N("The Brooklyn Navy Yard. Shipping containers stacked like building blocks... full of weapons parts."), W("punisher", "You're in my way, Spidey."), S("Funny, I was gonna say the same thing. Same bad guys, right? Truce?"), W("punisher", "Fine. You web 'em, I'll stop 'em. Nobody gets hurt that doesn't have to."), W("shocker", "Two heroes for the price of one? Good thing I brought extra vibrations.")],
      outro: [W("punisher", "These crates aren't street hardware. Somebody's arming an army."), S("Every manifest has the same logo. Six arms in a circle."), W("punisher", "Six arms. Six players. This is bigger than a gang."), S("Great. I was hoping for smaller.")],
    },
    {
      intro: [N("Hudson Yards. A half-built skyscraper reaches into the clouds."), W("reyes", "Something's been snatching cargo drones out of the sky. Witnesses say it has wings."), S("Wings, huh? A bird-themed bad guy. Haven't had one of those since... Tuesday."), W("vulture", "Look up, little spider. The sky's no place for crawlers.")],
      outro: [W("vulture", "You don't understand... the parts were ordered. Paid in advance."), S("Ordered by who?"), W("vulture", "Someone collecting tech from all over the city... someone with very long reach."), S("Long reach. Why do I suddenly have a bad feeling about arms?")],
    },
    {
      intro: [N("Beneath the city: abandoned stations, forgotten tunnels, and very active trains."), S("Smugglers are moving the stolen tech underground. Literally."), S("Note to self: trains are bigger than me. Respect the trains."), W("tinkerer", "A field test! My newest gadgets have been begging for a moving target.")],
      outro: [W("tinkerer", "You've ruined months of work! The client wanted those prototypes by Friday!"), S("Your client's going to need a new supplier. And a lawyer."), N("Blueprints on the Tinkerer's bench show a huge machine: a power grid tied into every stolen part."), S("Someone's not building gadgets. They're building something enormous.")],
    },
    {
      intro: [N("Oscorp Research Complex. An experiment went critical, and the whole facility is burning."), W("torch", "Spidey! Thought you could use somebody who actually likes fire."), S("Torch! Great timing. There are scientists trapped inside. We get them out first."), W("torch", "Rescue first, villains second. Got it. Flame on!"), W("negative", "Light and dark make such a fine fire, Spider. Stay and watch it burn.")],
      outro: [W("torch", "Everybody's out. Nice work, webhead."), S("Not everything's out. The main vault's empty. Experimental energy cells, gone."), W("torch", "Somebody started this fire just to cover a burglary?"), S("Somebody's planning big. And they're stealing their batteries.")],
    },
    {
      intro: [N("A construction site in Queens. A living sandstorm is tearing through it, heading straight for downtown."), S("Okay. That's a lot of sand. That's a really, REALLY lot of sand."), W("reyes", "It's flattening everything in its path! Evacuations are underway."), W("hydro", "Sandy's busy. Guess you'll have to deal with me first, wall-crawler.")],
      outro: [W("sandman", "I didn't want this... They said they'd help me hold myself together..."), S("Who? Who said that?"), W("sandman", "A voice on a radio... a calm, clever voice. He said the city would be ours."), S("Someone's using people. Pulling strings. Lots of strings.")],
    },
    {
      intro: [N("The museum district. Priceless artifacts disappearing, one gala at a time."), W("blackcat", "Well, well. If it isn't my favorite spider."), S("Black Cat. Let me guess: you're not here for the art."), W("blackcat", "Not this time. Someone's stealing scientific relics, and they're making ME look bad."), W("morbius", "The night belongs to hunters, Spider. Tonight, you are prey.")],
      outro: [W("blackcat", "Found something in the curator's office. A list of names."), S("Rhino, Shocker, Vulture, Tinkerer... it's a recruitment list."), W("blackcat", "Someone's building a team of villains. And look at the top: six names circled."), S("Six names. Six arms. I hate when the clues rhyme.")],
    },
    {
      intro: [N("The old theater district. Tonight, the streets don't look the way they should."), S("Did that building just... wink at me?"), N("Mysterious green fog rolls through the city. Nothing here is what it seems."), W("mysterio", "Welcome, Spider, to the greatest show on Earth. Do try to keep your eyes open.")],
      outro: [W("mysterio", "Bravo... a fine performance. But the real show hasn't even started."), S("You're a smokescreen. Literally. What are you hiding?"), W("mysterio", "The Sinister Six, my dear Spider. Six minds. One stage. And you're not invited."), S("The Sinister Six. Great. They even have a name. And probably jackets.")],
    },
    {
      intro: [N("A secret research facility on the edge of the city. Space itself is starting to bend."), S("Stolen tech, power cells, and now dimensional experiments. These guys aren't small-time."), N("Doors open onto rooms that shouldn't exist. Floors flicker in and out of reality."), W("spot", "Every spot's a door, Spider. And every door leads to a punch!")],
      outro: [W("spot", "The holes... they connect everything... every hideout... every crew..."), S("Someone's using portal tech to link their whole operation together."), N("A dimensional map reveals hideouts all over the city, all wired to one hidden hub."), S("Find the hub, find the boss. Simple. Ha. Nothing's ever simple.")],
    },
    {
      intro: [N("An abandoned amusement park. Tonight, it's hosting a secret criminal auction."), W("deadpool", "Spidey! Buddy! Pal! Fancy meeting you at the creepy clown park!"), S("Deadpool. Why are you here?"), W("deadpool", "Same as you! Busting up auctions! Also I heard there were churros."), S("Fine. We do this my way. Nobody gets hurt, nobody gets 'unalived.'"), W("deadpool", "Aww. Okay. PG-rated Deadpool, coming right up!")],
      outro: [W("deadpool", "Look at this catalog. Armor upgrades, power cells, villain starter kits..."), S("They're not selling to random crooks. They're outfitting the Sinister Six."), W("deadpool", "Six villains, one shopping spree. Somebody's got a big credit card."), S("And a bigger plan. Thanks, Deadpool. Seriously."), W("deadpool", "Aww. Group hug? No? Next level then!")],
    },
    {
      intro: [N("Central Park after dark. Traps hide under every leaf."), W("kraven", "For weeks I have watched you, Spider. Now, the hunt begins."), S("Pass. Hard pass. I'm more of a 'leave the animals alone' kind of guy."), W("tombstone", "Kraven's busy setting traps. You can deal with me first, kid.")],
      outro: [W("kraven", "You fought like a true predator. The Six were right to fear you."), S("You're with them?"), W("kraven", "I was hired to test you. To learn your instincts. You passed, Spider... for now."), S("A villain using a job interview to study me. That's somehow worse.")],
    },
    {
      intro: [N("Brooklyn. Miles Morales has been tracking strange energy spikes across the borough."), W("miles", "Spidey! The readings are off the charts. Something huge is drawing power underground."), S("Then let's follow the power. Two spiders, one city."), W("miles", "Race you to the first rooftop!"), W("hammerhead", "Ain't nobody goin' underground. Not past me, anyway.")],
      outro: [W("miles", "The energy's flowing toward a reactor deep under the city!"), S("All those stolen power cells... they're feeding something."), W("miles", "Whatever it is, it's big enough to power all of New York."), S("Or control it. Thanks, Miles. Couldn't have done it without you.")],
    },
    {
      intro: [N("A massive power station. Across the city, the lights are flickering out."), W("reyes", "Rolling blackouts everywhere! The grid can't take much more!"), S("Somebody's draining the city's batteries. I've got a pretty good guess who."), W("electro", "The whole city's power, flowing through me! Come and get a shock, Spider!")],
      outro: [W("electro", "You think stopping me changes anything? The power's already been sent!"), S("Sent where?"), W("electro", "To the Doc's reactor. He's going to light up the whole city... his way."), S("'The Doc.' Okay. I'm officially worried now.")],
    },
    {
      intro: [N("The financial district. Beneath the banks lie vaults full of experimental equipment."), S("Banks don't usually keep robot parts. These ones do. Weird flex."), W("reyes", "A crew is drilling into the federal tech vault right now!"), W("boomerang", "Aw, look! The bug wants to play catch!")],
      outro: [W("boomerang", "You blew it, mate. The armor's already been shipped."), S("Armor? What kind of armor?"), N("The vault records show advanced combat armor, heavy, mechanical, and built for something with many arms."), S("I keep hoping the arms thing is a coincidence. It is never a coincidence.")],
    },
    {
      intro: [N("A military research facility, now overrun. Its experiment: controlled symbiotes."), W("venom", "Spidey. The program I was protecting got hijacked. Those things are loose."), S("Flash! Agent Venom! Glad you're on our side of the goo."), W("venom", "Let's clean this place up. Together."), W("beetle", "Intruders detected. Engaging.")],
      outro: [W("venom", "They weren't just studying symbiotes. They were growing them."), S("An army of symbiotes. For who?"), W("venom", "Same people as everything else, I'll bet. This is an invasion plan."), S("Thanks, Flash. Get some rest. I've got a containment lab to visit.")],
    },
    {
      intro: [N("The symbiote containment lab. The lights are out. Something is breathing in the dark."), S("Every horror movie ever: 'Let's split up and search the dark lab.' Yeah, no."), N("Black goo spreads across the walls. It's moving... and it's getting closer."), W("silvermane", "The Six cleared this place for my boys. You're trespassing, kid.")],
      outro: [W("venomVillain", "WE... were promised... a feast... a whole city of hosts..."), S("By who?"), W("venomVillain", "The Six... the Doctor... his army of symbiotes... and his armor..."), S("Doctor Octopus. It's always the arms.")],
    },
    {
      intro: [N("An abandoned district where reality is coming apart at the seams."), W("gwen", "Hey, partner. Long time no see. My dimension's getting the aftershocks of whatever's happening here."), S("Ghost-Spider! Okay, gravity's broken and so's my brain. Lead the way."), W("gwen", "Stick close. Up might be down in a minute."), W("dpvariant", "Whoa! Another Spider-person? In my dimension, you two would be getting a spin-off!")],
      outro: [W("gwen", "The rifts are stable again. But someone is controlling them, very precisely."), S("All of this, the portals, the power, the armor, it's one mastermind."), W("gwen", "Whoever it is, they're good. Too good. Stop them, Spidey."), S("I will. Hey, Gwen? Thanks. Come visit when the multiverse isn't on fire.")],
    },
    {
      intro: [N("Oscorp Tower. A cackle echoes across the skyline."), W("goblin", "Ha-ha-HA! Hello, New York! Did you miss me?"), S("Green Goblin's tearing up the skyline with stolen Oscorp gear."), S("Note to self: buy the city a new skyline when this is over."), W("swarm", "Bzzzz... the Goblin's party... you're not on the guest list...")],
      outro: [W("goblin", "Fine! You win this round! But I'm not the brains, Spider. Not this time."), S("Then who is?"), W("goblin", "Our fearless leader. Waiting for you under the river. He's got EIGHT limbs' worth of plans!"), S("Eight limbs. I KNEW IT.")],
    },
    {
      intro: [N("Hell's Kitchen. Daredevil has traced the money behind everything."), W("daredevil", "Every stolen part, every hired villain, it was all paid for by one man."), S("Let me guess. Big guy, bigger suit, office with a view?"), W("daredevil", "Kingpin. He's been funding the Six from Fisk Tower. We go in together."), W("vermin", "Skreee! No one passes the tunnels! The tunnels are MINE!")],
      outro: [W("kingpin", "You've cost me everything, Spider. But Octavius doesn't need my money anymore."), W("daredevil", "His heartbeat's steady. He's telling the truth."), S("Where's Doc Ock?"), W("kingpin", "Beneath the East River. His headquarters. His machine. It wakes at dawn."), S("Then I'd better get there before dawn.")],
    },
    {
      intro: [N("Beneath the East River: Doctor Octopus's hidden headquarters. The heart of the Sinister Six."), W("docock", "Spider. You've disrupted every piece of my plan. Impressive, for an insect."), W("docock", "With the stolen power, my reactor will control every machine in New York. The city will finally run on order. MY order."), S("Yeah, about that. I'm going to have to say no. Loudly. With webs.", "wave")],
      outro: [W("docock", "My machine... my perfect machine..."), S("Your machine's offline, Doc. And the Six are out of business."), W("reyes", "Spidey! The grid's back! The whole city's lighting up!")],
    },
  ];

  const FINALE = [
    N("Dawn breaks over New York City. One by one, the lights come back on."),
    W("reyes", "Rhino, Vulture, Electro, Kingpin... the whole Sinister Six, wrapped up in webs. Nice work, Spidey."),
    S("Just doing my job. Being friendly. In the neighborhood."),
    N("High above the city, Spidey watches the streets wake up, safe again."),
    S("Another day, another save. And maybe, just maybe, a nap.", "victory"),
    N("Far away, in a dark room, a screen flickers to life. A shadowy figure studies footage of a certain web-slinger..."),
    W("unknown", "Interesting. Very interesting. The Six were only the beginning..."),
    N("THE END... for now?"),
  ];

  const CREDITS = [
    ["SPIDEY : WEB WARRIORS", ""],
    ["Game design, code and art", "Generated entirely in JavaScript"],
    ["Music and sound", "Synthesized live with the Web Audio API"],
    ["Story", "An original adventure"],
    ["Starring", "Spidey"],
    ["With", "Daredevil · Human Torch · The Punisher · Black Cat · Deadpool · Miles Morales · Ghost-Spider · Agent Venom"],
    ["Villains", "Rhino · Shocker · Scorpion · Tinkerer · Mister Negative · Hydro-Man · Morbius · Molten Man · The Spot · Prowler · Tombstone · Hammerhead · Tarantula · Boomerang · Beetle · Silvermane · Swarm · Vermin"],
    ["The Sinister Six and friends", "Vulture · Sandman · Mysterio · Kraven · Electro · Venom · Green Goblin · Kingpin · Doctor Octopus"],
    ["Made for", "Gaby's Arcade"],
    ["Disclaimer", "A non-commercial fan game. Characters belong to their owners. Story, dialogue, levels and artwork are original."],
    ["Thanks for playing!", "Your friendly neighborhood web warrior will return..."],
  ];

  // ---------------------------------------------------------------- portraits
  const REYES = { scale: 0.86, head: "#a8724e", face: null, eyes: { style: "face" }, torso: "#3a4a6a", arms: ["#3a4a6a", "#3a4a6a", "#a8724e"], legs: ["#2a2a34", "#2a2a34", "#1a1a1a"], belt: "#2a2a2a", buckle: "#ffd23f", hair: (ctx, hr) => { ctx.fillStyle = "#1a1210"; ctx.beginPath(); ctx.ellipse(-hr * 0.3, -hr * 0.3, hr * 1.1, hr * 0.9, -0.2, Math.PI * 0.8, Math.PI * 2.05); ctx.fill(); }, emblem: { type: "diamond", color: "#ffd23f" } };
  const UNKNOWN = { scale: 0.9, head: "#1a1a22", eyes: { style: "dots", color: "#ff3a3a", glow: "#ff3a3a" }, torso: "#14141a", arms: ["#14141a", "#14141a", "#14141a"], legs: ["#14141a", "#14141a", "#14141a"], shade: false };

  const NAMES = { narrator: "", spidey: "SPIDEY", reyes: "DET. REYES", unknown: "???", dpvariant: "DEADPOOL?!", venomVillain: "VENOM" };
  // Speakers who share an id with a buddy but are the villain version.
  const ALIAS = { dpvariant: "deadpool", venomVillain: "venom" };

  function speakerName(who) {
    if (NAMES[who] !== undefined) return NAMES[who];
    if (SW.BUDDIES[who]) return SW.BUDDIES[who].name.toUpperCase();
    if (SW.BOSSES[who]) return SW.BOSSES[who].name;
    return who.toUpperCase();
  }

  function speakerLook(who) {
    if (who === "spidey") {
      const s = SW.Save.data.spidey;
      return SW.Outfits.look(s.outfit, s.accessory);
    }
    if (who === "reyes") return REYES;
    if (who === "unknown") return UNKNOWN;
    if (ALIAS[who]) return SW.BOSSES[ALIAS[who]].look;
    if (SW.BUDDIES[who]) return SW.BUDDIES[who].look;
    if (SW.BOSSES[who] && SW.BOSSES[who].look) return SW.BOSSES[who].look;
    return null;
  }

  // Draws a character portrait (also used by the HUD and the collection gallery).
  function portrait(ctx, who, x, y, h, t, mood) {
    const look = speakerLook(who);
    if (!look) {
      if (who === "symbiotes") {
        ["#c8102e", "#7a2a9a", "#1a8a8a"].forEach((c, i) => {
          ctx.fillStyle = c;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(x + (i - 1) * h * 0.28, y - h * 0.25 - (i === 1 ? h * 0.1 : 0), h * 0.2, h * 0.24, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#fff";
          ctx.fillRect(x + (i - 1) * h * 0.28, y - h * 0.32, h * 0.08, h * 0.04);
        });
      }
      return;
    }
    const anim = mood === "wave" ? "wave" : mood === "victory" ? "victory" : who === "spidey" ? "idle" : "ready";
    const pose = anim === "victory" ? SW.Poses.victory(SW.Save.data.spidey.victory, t) : SW.Poses.get(anim, t);
    const scale = (h / 75) / (look.scale || 1);
    SW.Rig.draw(ctx, x, y, 1, pose, look, t, { scale });
  }

  // ---------------------------------------------------------------- player
  class StoryPlayer {
    constructor() {
      this.active = false;
    }

    // panels: [{who, text, mood}], opts: {title, subtitle, theme, key, objective, done}
    play(panels, opts) {
      this.panels = panels;
      this.opts = opts;
      this.i = -1;
      this.active = true;
      this.t = 0;
      this.key = opts.key;
      const seen = SW.Save.data.seen.stories;
      this.canSkip = !this.key || seen.includes(this.key);
      this.bg = new SW.LevelArt.Background(opts.theme || "manhattan", "low");
      this.titleCard = !!opts.title;
      this.cardT = 0;
      if (!this.titleCard) this.advance();
      return this.canSkip;
    }

    advance() {
      if (!this.active) return;
      if (this.titleCard) {
        this.titleCard = false;
        this.i = 0;
        this.start();
        return;
      }
      const cur = this.panels[this.i];
      // first tap finishes the typing, second goes to the next panel
      if (cur && this.typed < cur.text.length) {
        this.typed = cur.text.length;
        return;
      }
      this.i++;
      if (this.i >= this.panels.length) return this.finish(true);
      this.start();
    }

    start() {
      this.typed = 0;
      this.panelT = 0;
      SW.Audio.sfx("ui");
    }

    finish(watched) {
      if (!this.active) return;
      this.active = false;
      if (this.key && watched !== false) {
        const seen = SW.Save.data.seen.stories;
        if (!seen.includes(this.key)) {
          seen.push(this.key);
          SW.Save.write();
        }
      }
      const done = this.opts.done;
      done && done();
    }

    skip() {
      if (!this.canSkip) return false;
      this.finish(true);
      return true;
    }

    update(dt) {
      if (!this.active) return;
      this.t += dt;
      this.cardT += dt;
      if (this.titleCard) {
        if (this.cardT > 3.2) this.advance();
        return;
      }
      this.panelT += dt;
      const cur = this.panels[this.i];
      if (cur && this.typed < cur.text.length) {
        const before = Math.floor(this.typed);
        this.typed = Math.min(cur.text.length, this.typed + dt * 55);
        if (Math.floor(this.typed) !== before && Math.floor(this.typed) % 3 === 0) SW.Audio.sfx(cur.who === "narrator" ? "type" : "talk", { gap: 0.04 });
      }
    }

    draw(ctx) {
      if (!this.active) return;
      const W = SW.VIEW.w;
      const H = SW.VIEW.h;
      const t = this.t;
      // backdrop: the level's sky, slowly panning, with a halftone wash
      this.bg.drawSky(ctx, { x: t * 20, y: 40 }, t);
      ctx.fillStyle = "rgba(10,6,20,0.45)";
      ctx.fillRect(0, 0, W, H);
      SW.Draw.halftone(ctx, 0, 0, W, H, "rgba(255,255,255,0.035)", 10, 1.6);
      if (this.titleCard) return this.drawTitle(ctx, W, H);
      const p = this.panels[this.i];
      if (!p) return;
      const k = U.easeOut(Math.min(1, this.panelT * 4));
      // panel frame
      const px = 40;
      const py = 40;
      const pw = W - 80;
      const ph = H - 110;
      ctx.save();
      ctx.translate((1 - k) * 60, 0);
      ctx.globalAlpha = k;
      ctx.fillStyle = "#f7f1e3";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5;
      ctx.fillRect(px, py, pw, ph);
      // inner art area
      ctx.save();
      ctx.beginPath();
      ctx.rect(px + 8, py + 8, pw - 16, ph - 16);
      ctx.clip();
      this.bg.drawSky(ctx, { x: 200 + this.i * 160 + this.panelT * 10, y: 0 }, t);
      // speed lines for excitement
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.lineWidth = 2;
      const cx = p.who === "narrator" ? W / 2 : px + pw * 0.27;
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2 + t * 0.1;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 120, py + ph * 0.6 + Math.sin(a) * 120);
        ctx.lineTo(cx + Math.cos(a) * 700, py + ph * 0.6 + Math.sin(a) * 700);
        ctx.stroke();
      }
      if (p.who === "narrator") {
        // Spidey swinging across the scene
        const s = SW.Save.data.spidey;
        const look = SW.Outfits.look(s.outfit, s.accessory);
        const k2 = (this.panelT * 0.35 + this.i * 0.3) % 1;
        const ax = px + pw * (0.25 + k2 * 0.6);
        const ay = py - 40;
        const ang = Math.sin(this.panelT * 1.8 + this.i) * 0.7;
        const len = ph * 0.75;
        const sx2 = ax + Math.sin(ang) * len;
        const sy2 = ay + Math.cos(ang) * len;
        ctx.strokeStyle = "#f4f7ff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(sx2, sy2 - 24);
        ctx.stroke();
        const pose = SW.Poses.get("swing", t, 0, { rot: -ang });
        SW.Rig.draw(ctx, sx2, sy2 + 50, 1, pose, look, t, { scale: 1.9 / look.scale * 0.84 });
      } else {
        const g = ctx.createRadialGradient(cx, py + ph * 0.65, 10, cx, py + ph * 0.65, 260);
        g.addColorStop(0, "rgba(255,210,63,0.45)");
        g.addColorStop(1, "rgba(255,210,63,0)");
        ctx.fillStyle = g;
        ctx.fillRect(px, py, pw, ph);
        portrait(ctx, p.who, cx, py + ph + 40, ph * 0.95, t, p.mood);
      }
      ctx.restore();
      ctx.strokeRect(px, py, pw, ph);
      // text
      const shown = p.text.slice(0, Math.floor(this.typed));
      if (p.who === "narrator") {
        ctx.font = `700 20px Oxanium, "Trebuchet MS", sans-serif`;
        const lines = U.wrap(ctx, p.text, pw - 160);
        const bh = lines.length * 28 + 24;
        const bx = px + 60;
        const by = py + 30;
        ctx.fillStyle = "#ffd23f";
        ctx.fillRect(bx, by, pw - 120, bh);
        ctx.lineWidth = 3;
        ctx.strokeRect(bx, by, pw - 120, bh);
        ctx.fillStyle = INK;
        ctx.textBaseline = "top";
        ctx.textAlign = "left";
        const sl = U.wrap(ctx, shown, pw - 160);
        sl.forEach((l, i) => ctx.fillText(l, bx + 20, by + 14 + i * 28));
      } else {
        ctx.font = `700 21px Oxanium, "Trebuchet MS", sans-serif`;
        const maxW = pw * 0.5;
        const lines = U.wrap(ctx, p.text, maxW);
        const bw = Math.min(maxW, Math.max(...lines.map((l) => ctx.measureText(l).width))) + 40;
        const bh = lines.length * 29 + 50;
        const bx = px + pw * 0.46;
        const by = py + 40;
        ctx.fillStyle = "#ffffff";
        ctx.lineWidth = 3;
        SW.Draw.roundRect(ctx, bx, by, bw, bh, 22);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(bx + 10, by + bh - 30);
        ctx.lineTo(bx - 50, by + bh + 30);
        ctx.lineTo(bx + 30, by + bh - 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillRect(bx + 8, by + bh - 34, 30, 30);
        SW.Draw.text(ctx, speakerName(p.who), bx + 20, by + 28, { size: 18, color: SW.BUDDIES[p.who] ? SW.BUDDIES[p.who].color : p.who === "spidey" ? "#d4202c" : "#7a3aaa", strokeW: 3 });
        ctx.font = `700 21px Oxanium, "Trebuchet MS", sans-serif`;
        ctx.fillStyle = INK;
        ctx.textBaseline = "top";
        ctx.textAlign = "left";
        const sl = U.wrap(ctx, shown, maxW);
        sl.forEach((l, i) => ctx.fillText(l, bx + 20, by + 38 + i * 29));
      }
      ctx.restore();
      // progress and prompt
      const done = this.typed >= p.text.length;
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      ctx.font = "700 13px Oxanium, sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(`${this.i + 1} / ${this.panels.length}`, 44, H - 46);
      if (done) SW.Draw.text(ctx, SW.Input.usingTouch ? "TAP ▶" : "ENTER / CLICK ▶", W / 2, H - 44 + Math.sin(t * 6) * 2, { size: 16, color: "#ffd23f", align: "center", base: "middle" });
      if (this.opts.objective && this.i === this.panels.length - 1 && done) {
        SW.Draw.text(ctx, "MISSION: " + this.opts.objective.toUpperCase(), W / 2, py + ph - 26, { size: 18, color: "#ffffff", align: "center" });
      }
    }

    drawTitle(ctx, W, H) {
      const k = U.easeOut(Math.min(1, this.cardT * 2));
      const o = this.opts;
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.scale(0.6 + k * 0.4, 0.6 + k * 0.4);
      ctx.rotate(-0.04);
      SW.Draw.burst(ctx, 0, 0, 300, 18, "#c8202a", INK, 0.82, this.t * 0.1);
      SW.Draw.web(ctx, 0, 0, 260, "rgba(0,0,0,0.25)", 12, 5, 2);
      SW.Draw.text(ctx, o.title, 0, -20, { size: 44, color: "#ffd23f", align: "center", strokeW: 8 });
      SW.Draw.text(ctx, o.subtitle || "", 0, 30, { size: 22, color: "#ffffff", align: "center", strokeW: 5 });
      if (o.buddy) SW.Draw.text(ctx, "TEAM-UP: SPIDEY & " + o.buddy.toUpperCase(), 0, 70, { size: 18, color: "#9adfff", align: "center", strokeW: 4 });
      ctx.restore();
    }
  }

  SW.STORY = { OPENING, LEVELS: LEVEL_STORY, FINALE, CREDITS };
  SW.StoryPlayer = StoryPlayer;
  SW.storyPortrait = portrait;
  SW.speakerName = speakerName;
})(window.SW);
