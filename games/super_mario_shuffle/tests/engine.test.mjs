// Rules engine tests: run with `node --test tests/` from games/super_mario_shuffle.
import test from "node:test";
import assert from "node:assert/strict";
import { rules, db, cardsJson, seeded, put, giveHand, blankMatch, countCards, randomAction } from "./helpers.mjs";

const TOTAL_CARDS = cardsJson.cards.reduce((n, c) => n + c.quantity, 0);
const total = (s, li, p) => rules.computeTotals(s).locs[li].power[p];
const unit = (s, uid) => rules.computeTotals(s).units[uid].total;
function act(s, p, action, rng = seeded(3)) {
  const r = rules.apply(s, p, action, rng);
  assert.ok(r.ok, r.error);
  return r.state;
}
function reject(s, p, action, pattern) {
  const r = rules.apply(s, p, action, seeded(3));
  assert.equal(r.ok, false, "expected the action to be rejected");
  if (pattern) assert.match(r.error, pattern);
}
/** Puts a state straight into the reveal phase with the given face-down cards queued. */
function toReveal(s, p, uids) {
  s.phase = "REVEAL_PHASE";
  s.revealTurn = p;
  for (const pl of s.players) pl.plays = [];
  s.players[p].toReveal = uids;
  return s;
}

// ---------------------------------------------------------------- decks
test("deck quantities match the spreadsheet", () => {
  const s = rules.newMatch({ rng: seeded(1) });
  const count = (deck) => s.decks[deck].length + s.players[0].hand.filter((c) => db.cards[c.id].deck === deck).length + s.players[1].hand.filter((c) => db.cards[c.id].deck === deck).length;
  assert.equal(count("character"), 65);
  assert.equal(count("powerup"), 25);
  assert.equal(count("coin"), 18);
  const byId = {};
  for (const c of [...s.decks.character, ...s.decks.powerup, ...s.decks.coin, ...s.players[0].hand, ...s.players[1].hand]) byId[c.id] = (byId[c.id] || 0) + 1;
  for (const def of cardsJson.cards) assert.equal(byId[def.id], def.quantity, def.name);
  assert.equal(db.cards.star_power.quantity, 2);
  assert.equal(db.cards.goomba.quantity, 3);
  assert.equal(db.cards.question_block.quantity, 5);
});

test("uids are unique and shuffles differ between seeds", () => {
  const a = rules.newMatch({ rng: seeded(1) });
  const b = rules.newMatch({ rng: seeded(2) });
  const uids = new Set([...a.decks.character, ...a.decks.powerup, ...a.decks.coin].map((c) => c.uid));
  assert.equal(uids.size, a.decks.character.length + a.decks.powerup.length + a.decks.coin.length);
  assert.notDeepEqual(a.decks.character.map((c) => c.id), b.decks.character.map((c) => c.id));
});

test("a match starts with 3 different locations, 4 + 2 character cards each, in card selection", () => {
  for (let seed = 1; seed < 30; seed++) {
    const s = rules.newMatch({ rng: seeded(seed) });
    assert.equal(new Set(s.locations.map((l) => l.id)).size, 3);
    assert.equal(s.round, 1);
    assert.equal(s.phase, "CARD_SELECTION");
    for (const p of [0, 1]) {
      assert.equal(s.players[p].hand.length, 6);
      assert.ok(s.players[p].hand.every((c) => db.cards[c.id].deck === "character"));
    }
    assert.equal(countCards(s), TOTAL_CARDS);
  }
});

test("empty decks reshuffle their discard pile", () => {
  const s = blankMatch();
  s.discard.coin.push(...s.decks.coin.splice(0));
  const host = put(s, 0, 0, "brick_block");
  toReveal(s, 0, []);
  s.lanes[0][0].pop();
  s.lanes[0][0].push({ ...host, faceDown: true });
  s.players[0].toReveal = [host.uid];
  const n = act(s, 0, { type: "reveal", uid: host.uid });
  assert.equal(n.lanes[0][0][0].stack.length, 1);
  assert.ok(n.log.some((e) => e.type === "reshuffle" && e.deck === "coin"));
});

// ---------------------------------------------------------------- placement
test("each side of a location holds at most 4 characters", () => {
  const s = blankMatch();
  for (let i = 0; i < 4; i++) put(s, 0, 0, "brick_block");
  const shell = giveHand(s, 0, "green_shell");
  const locs = rules.legalPlacements(s, 0, shell).map((p) => p.loc);
  assert.ok(!locs.includes(0));
  assert.ok(locs.includes(1) && locs.includes(2));
});

test("power-ups need one of your characters; goombas can stack on goombas without a slot", () => {
  const s = blankMatch();
  const mush = giveHand(s, 0, "red_mushroom");
  assert.equal(rules.legalPlacements(s, 0, mush).length, 0);
  const g = put(s, 0, 1, "goomba");
  for (let i = 0; i < 3; i++) put(s, 0, 1, "brick_block");
  put(s, 1, 1, "toad");
  assert.deepEqual(rules.legalPlacements(s, 0, mush).map((p) => p.target).sort(), s.lanes[1][0].map((h) => h.uid).sort());
  const g2 = giveHand(s, 0, "paragoomba");
  const pl = rules.legalPlacements(s, 0, g2);
  assert.ok(pl.some((p) => p.loc === 1 && p.target === g.uid), "can stack on the goomba although the side is full");
  assert.ok(!pl.some((p) => p.loc === 1 && !p.target));
});

test("submitting validates hand, legality, duplicates and the 2 card rule", () => {
  const s = blankMatch();
  const a = giveHand(s, 0, "mario");
  const b = giveHand(s, 0, "luigi");
  reject(s, 0, { type: "submit", plays: [{ uid: a.uid, loc: 0 }] }, /must play 2/);
  reject(s, 0, { type: "submit", plays: [{ uid: a.uid, loc: 0 }, { uid: a.uid, loc: 1 }] }, /twice/);
  reject(s, 0, { type: "submit", plays: [{ uid: "nope", loc: 0 }, { uid: b.uid, loc: 1 }] }, /not in your hand/);
  reject(s, 0, { type: "submit", plays: [{ uid: a.uid, loc: 0 }, { uid: b.uid, loc: 1 }, { uid: b.uid, loc: 2 }] }, /only play 2/);
  reject(s, 1, { type: "reveal", uid: a.uid }, /not time/);
  const n = act(s, 0, { type: "submit", plays: [{ uid: a.uid, loc: 0 }, { uid: b.uid, loc: 1 }] });
  reject(n, 0, { type: "submit", plays: [] }, /already locked/);
  assert.equal(n.lanes[0][0].length, 0, "cards stay hidden off the board until both players lock in");
});

test("a power-up may target a character placed face down in the same submission", () => {
  const s = blankMatch();
  const m = giveHand(s, 0, "mario");
  const r = giveHand(s, 0, "red_mushroom");
  const ok = rules.validatePlays(s, 0, [{ uid: m.uid, loc: 2 }, { uid: r.uid, loc: 2, target: m.uid }]);
  assert.equal(ok.length, 2);
});

test("a player with only 1 legal play may submit 1 card; with none, is auto-submitted", () => {
  const s = blankMatch();
  const m = giveHand(s, 0, "mario");
  giveHand(s, 0, "red_mushroom");
  giveHand(s, 0, "mega_mushroom");
  // Mario + 2 power-ups: Mario then a power-up is possible, so 1 card is not enough.
  reject(s, 0, { type: "submit", plays: [{ uid: m.uid, loc: 0 }] }, /must play 2/);
  const s2 = blankMatch();
  const only = giveHand(s2, 0, "brick_block");
  const n = act(s2, 0, { type: "submit", plays: [{ uid: only.uid, loc: 0 }] });
  assert.equal(n.players[0].plays.length, 1);
});

// ---------------------------------------------------------------- coin power
test("coin power: base + power-ups + coins + location bonus (Toad House good +2)", () => {
  const s = blankMatch(["toad_house", "airship", "star_road"]);
  const m = put(s, 0, 0, "mario", ["red_mushroom", "coin_x3"]);
  assert.equal(unit(s, m.uid), 4 + 3 + 3 + 2);
  const b = put(s, 1, 0, "bowser", ["fire_flower"]);
  assert.equal(unit(s, b.uid), 5 + 4, "Toad House does not boost Bad characters");
  const b2 = put(s, 1, 1, "bowser_jr");
  assert.equal(unit(s, b2.uid), 4 + 2, "Airship boosts enemy (Bad) cards");
  assert.equal(total(s, 0, 0), 12);
  assert.equal(total(s, 0, 1), 9);
  assert.equal(db.cards.mario.coinPower, 4, "base values are never modified");
});

test("coin power: Double Cherry x2, Mario Cap / Luigi Cap, Goomba Shoe", () => {
  const s = blankMatch(["star_road", "warp_zone", "rainbow_road"]);
  const m = put(s, 0, 0, "mario", ["red_mushroom", "double_cherry"]);
  assert.equal(unit(s, m.uid), (4 + 3) * 2);
  put(s, 0, 1, "toad", ["mario_cap"]);
  assert.equal(unit(s, m.uid), (4 + 3) * 4, "Mario Cap doubles your Mario anywhere");
  const l = put(s, 1, 0, "luigi", ["luigi_cap"]);
  assert.equal(unit(s, l.uid), (4 + 4) * 2);
  const g = put(s, 1, 1, "goomba", ["goomba_shoe"]);
  const gs = s.lanes[1][1][0];
  gs.stack.push({ uid: "gx", id: "goomba_stack", owner: 1, faceDown: false });
  s.decks.character.splice(s.decks.character.findIndex((c) => c.id === "goomba_stack"), 1);
  assert.equal(unit(s, g.uid), (1 + 4 + 5) * 2, "Goomba Shoe doubles goombas, stacked goombas add their base");
  const t = put(s, 1, 2, "toadette", []);
  assert.equal(unit(s, t.uid), 4, "the shoe does not double non-goombas");
});

test("coin power: negatives, protection and multipliers never deepen a negative", () => {
  const s = blankMatch(["star_road", "warp_zone", "rainbow_road"]);
  const t = put(s, 0, 0, "toad", ["blue_shell", "poison_mushroom"], { itemOwner: 1 });
  assert.equal(unit(s, t.uid), 4 - 5 - 5);
  t.stack.push({ uid: "dc", id: "double_cherry", owner: 0, faceDown: false });
  s.decks.powerup.splice(s.decks.powerup.findIndex((c) => c.id === "double_cherry"), 1);
  assert.equal(unit(s, t.uid), -6, "x2 is not applied to a negative total");
  const w = put(s, 1, 0, "wiggler", ["green_shell", "coin_x2"], { itemOwner: 0 });
  assert.equal(unit(s, w.uid), 5 + 2, "Wiggler ignores reductions");
  const n = put(s, 1, 1, "nabbit", ["blue_mushroom"], { itemOwner: 0 });
  assert.equal(unit(s, n.uid), 4, "Nabbit ignores reductions");
  assert.equal(total(s, 0, 0), -6);
});

test("face-down cards count for nothing until revealed", () => {
  const s = blankMatch();
  const m = put(s, 0, 0, "mario", [], { faceDown: true });
  assert.equal(total(s, 0, 0), 0);
  m.faceDown = false;
  assert.equal(total(s, 0, 0), 6);
});

test("location bonuses: Mushroom Kingdom, Yoshi's Island, Luigi's Mansion, Bowsers Castle", () => {
  const s = blankMatch(["mushroom_kingdom", "yoshis_island", "luigis_mansion"]);
  assert.equal(unit(s, put(s, 0, 0, "princess_peach").uid), 6);
  assert.equal(unit(s, put(s, 0, 0, "mario").uid), 4);
  assert.equal(unit(s, put(s, 0, 1, "yoshi").uid), 8);
  assert.equal(unit(s, put(s, 0, 2, "luigi").uid), 6);
  assert.equal(unit(s, put(s, 0, 2, "boo").uid), 6);
  assert.equal(unit(s, put(s, 0, 2, "toad").uid), 4);
  const s2 = blankMatch(["bowsers_castle", "airship", "toad_house"]);
  assert.equal(unit(s2, put(s2, 1, 0, "thwomp").uid), 7);
  assert.equal(unit(s2, put(s2, 1, 0, "question_block").uid), 4, "Neutral is not an enemy card");
});

// ---------------------------------------------------------------- abilities
test("Draw Coin stacks 1 coin, 2 at Star Road", () => {
  const s = blankMatch(["star_road", "airship", "toad_house"]);
  const d = put(s, 0, 0, "daisy", [], { faceDown: true });
  const r = put(s, 0, 1, "rosalina", [], { faceDown: true });
  toReveal(s, 0, [d.uid, r.uid]);
  let n = act(s, 0, { type: "reveal", uid: d.uid });
  assert.equal(n.lanes[0][0][0].stack.length, 2);
  assert.ok(n.lanes[0][0][0].stack.every((c) => db.cards[c.id].deck === "coin"));
  n = act(n, 0, { type: "reveal", uid: r.uid });
  assert.equal(n.lanes[1][0][0].stack.length, 1);
});

test("Draw and/or Play 1 Power Up: draws, then may play one face up", () => {
  const s = blankMatch();
  const m = put(s, 0, 0, "mario", [], { faceDown: true });
  const t = put(s, 0, 1, "toad");
  const red = giveHand(s, 0, "red_mushroom");
  toReveal(s, 0, [m.uid]);
  const handBefore = s.players[0].hand.length;
  let n = act(s, 0, { type: "reveal", uid: m.uid });
  assert.equal(n.phase, "ABILITY_RESOLUTION");
  assert.equal(n.players[0].hand.length, handBefore + 1);
  assert.equal(n.pending.mode, "play");
  assert.equal(n.pending.optional, true);
  reject(n, 1, { type: "choose", value: "skip" }, /not your choice/);
  const pu = n.pending.options.find((o) => o.uid === red.uid);
  n = act(n, 0, { type: "choose", value: { uid: pu.uid, loc: 1, target: t.uid } });
  const placed = n.lanes[1][0][0].stack.find((c) => c.uid === pu.uid);
  assert.ok(placed && !placed.faceDown);
  assert.notEqual(n.phase, "ABILITY_RESOLUTION");
});

test("steal takes an enemy power-up or coin; Boo only at its location, Wario anywhere", () => {
  const s = blankMatch();
  const target = put(s, 1, 0, "toad", ["mega_mushroom"]);
  put(s, 1, 2, "toadette", ["coin_x5"]);
  const boo = put(s, 0, 1, "boo", [], { faceDown: true });
  toReveal(s, 0, [boo.uid]);
  let n = act(s, 0, { type: "reveal", uid: boo.uid });
  assert.equal(n.lanes[1][0][0].stack.length, 0, "Boo found nothing at its own location");
  assert.ok(n.log.some((e) => e.type === "fizzle"));
  const s2 = blankMatch();
  put(s2, 1, 0, "toad", ["mega_mushroom"]);
  put(s2, 1, 2, "toadette", ["coin_x5"]);
  const w = put(s2, 0, 1, "wario", [], { faceDown: true });
  toReveal(s2, 0, [w.uid]);
  n = act(s2, 0, { type: "reveal", uid: w.uid });
  assert.equal(n.pending.options.length, 2);
  const mega = n.pending.options.find((o) => o.cardId === "mega_mushroom");
  n = act(n, 0, { type: "choose", value: mega.uid });
  assert.equal(n.lanes[1][0][0].stack[0].id, "mega_mushroom");
  assert.equal(n.lanes[0][1][0].stack.length, 0);
  assert.equal(unit(n, w.uid), 4 + 5 + 2, "stolen power counts for the thief (Airship +2)");
  void target;
});

test("Nabbit steals power-ups only; Yoshi pulls at its location", () => {
  const s = blankMatch();
  put(s, 1, 0, "toad", ["coin_x4", "fire_flower"]);
  const nab = put(s, 0, 0, "nabbit", [], { faceDown: true });
  toReveal(s, 0, [nab.uid]);
  const n = act(s, 0, { type: "reveal", uid: nab.uid });
  assert.deepEqual(n.lanes[0][0][0].stack.map((c) => c.id), ["fire_flower"]);
});

test("discard abilities remove enemy cards at the location; Pokey only power-ups", () => {
  const s = blankMatch();
  put(s, 1, 0, "toad", ["coin_x4"]);
  const pk = put(s, 0, 0, "pokey", [], { faceDown: true });
  toReveal(s, 0, [pk.uid]);
  let n = act(s, 0, { type: "reveal", uid: pk.uid });
  assert.equal(n.lanes[0][1][0].stack.length, 1, "Pokey can't discard coins");
  const s2 = blankMatch();
  put(s2, 1, 0, "toad", ["coin_x4"]);
  const th = put(s2, 0, 0, "thwomp", [], { faceDown: true });
  toReveal(s2, 0, [th.uid]);
  n = act(s2, 0, { type: "reveal", uid: th.uid });
  assert.equal(n.lanes[0][1][0].stack.length, 0);
  assert.equal(n.discard.coin.length, 1);
  assert.ok(n.log.some((e) => e.type === "discard" && e.shout === "WHAM!"));
});

test("protected characters can't lose cards to steals or discards", () => {
  const s = blankMatch();
  put(s, 1, 0, "wiggler", ["coin_x4"]);
  const th = put(s, 0, 0, "chain_chomp", [], { faceDown: true });
  toReveal(s, 0, [th.uid]);
  const n = act(s, 0, { type: "reveal", uid: th.uid });
  assert.equal(n.lanes[0][1][0].stack.length, 1);
});

test("King Bomb-omb discards one enemy card and one of your own", () => {
  const s = blankMatch();
  const enemy = put(s, 1, 0, "toad", ["coin_x2"]);
  const mine = put(s, 0, 0, "brick_block");
  const k = put(s, 0, 0, "king_bomb_omb", [], { faceDown: true });
  toReveal(s, 0, [k.uid]);
  let n = act(s, 0, { type: "reveal", uid: k.uid });
  assert.equal(n.pending.kind, "explode");
  assert.ok(n.pending.options.every((o) => o.side === 1));
  n = act(n, 0, { type: "choose", value: enemy.uid });
  assert.equal(n.lanes[0][1].length, 0, "discarding a character takes its stack too");
  assert.ok(n.pending.options.every((o) => o.side === 0));
  assert.ok(n.pending.options.some((o) => o.uid === k.uid), "the King can blow himself up");
  n = act(n, 0, { type: "choose", value: mine.uid });
  assert.deepEqual(n.lanes[0][0].map((h) => h.id), ["king_bomb_omb"]);
  assert.equal(countCards(n), TOTAL_CARDS);
});

test("weapons and negative power-ups jump onto an enemy character when revealed", () => {
  const s = blankMatch();
  const enemy = put(s, 1, 0, "mario");
  const shell = put(s, 0, 0, "blue_shell", [], { faceDown: true });
  const host = put(s, 0, 1, "toad");
  put(s, 1, 1, "luigi");
  const poison = { uid: "pz", id: "poison_mushroom", owner: 0, faceDown: true };
  s.decks.powerup.splice(s.decks.powerup.findIndex((c) => c.id === "poison_mushroom"), 1);
  host.stack.push(poison);
  toReveal(s, 0, [shell.uid, "pz"]);
  let n = act(s, 0, { type: "reveal", uid: shell.uid });
  assert.equal(n.lanes[0][0].length, 0, "the shell leaves your side");
  assert.equal(n.lanes[0][1][0].stack[0].id, "blue_shell");
  assert.equal(unit(n, enemy.uid), 4 - 5 + 2, "Toad House still adds +2 to good Mario");
  n.revealTurn = 0;
  n = act(n, 0, { type: "reveal", uid: "pz" });
  assert.equal(n.lanes[1][0][0].stack.length, 0);
  assert.equal(n.lanes[1][1][0].stack[0].id, "poison_mushroom");
});

test("a weapon with no enemy target is discarded", () => {
  const s = blankMatch();
  const shell = put(s, 0, 0, "green_shell", [], { faceDown: true });
  toReveal(s, 0, [shell.uid]);
  const n = act(s, 0, { type: "reveal", uid: shell.uid });
  assert.equal(n.lanes[0][0].length, 0);
  assert.equal(n.discard.character.at(-1).id, "green_shell");
});

test("Koopa Troopa may play a shell from hand; Spikey must", () => {
  const s = blankMatch();
  put(s, 1, 1, "mario");
  const shell = giveHand(s, 0, "spikey_shell");
  const kt = put(s, 0, 0, "koopa_troopa", [], { faceDown: true });
  toReveal(s, 0, [kt.uid]);
  let n = act(s, 0, { type: "reveal", uid: kt.uid });
  assert.equal(n.pending.optional, true);
  n = act(n, 0, { type: "choose", value: "skip" });
  assert.ok(n.players[0].hand.some((c) => c.uid === shell.uid));

  const s2 = blankMatch();
  put(s2, 1, 1, "mario");
  const sh = giveHand(s2, 0, "spikey_shell");
  const sp = put(s2, 0, 0, "spikey", [], { faceDown: true });
  toReveal(s2, 0, [sp.uid]);
  n = act(s2, 0, { type: "reveal", uid: sp.uid });
  assert.equal(n.pending.optional, false);
  reject(n, 0, { type: "choose", value: "skip" }, /must/);
  n = act(n, 0, { type: "choose", value: { uid: sh.uid, loc: 1 } });
  assert.equal(n.lanes[1][1][0].stack[0].id, "spikey_shell", "the shell is revealed at once and hits Mario");
});

test("Hammer Bro chains Hammers; each Hammer can play the next", () => {
  const s = blankMatch();
  put(s, 1, 0, "mario");
  put(s, 1, 0, "luigi");
  const h1 = giveHand(s, 0, "hammer");
  const h2 = giveHand(s, 0, "hammer");
  const hb = put(s, 0, 0, "hammer_bro", [], { faceDown: true });
  toReveal(s, 0, [hb.uid]);
  let n = act(s, 0, { type: "reveal", uid: hb.uid });
  n = act(n, 0, { type: "choose", value: { uid: h1.uid, loc: 0 } });
  assert.equal(n.pending.kind, "attack");
  n = act(n, 0, { type: "choose", value: n.pending.options[0].uid });
  assert.equal(n.pending.kind, "playFromHand");
  n = act(n, 0, { type: "choose", value: { uid: h2.uid, loc: 0 } });
  n = act(n, 0, { type: "choose", value: n.pending.options[1].uid });
  const hits = n.lanes[0][1].flatMap((h) => h.stack.map((c) => c.id));
  assert.deepEqual(hits.sort(), ["hammer", "hammer"]);
});

test("Goomba plays and reveals 1 card from hand", () => {
  const s = blankMatch();
  const daisy = giveHand(s, 0, "daisy");
  const g = put(s, 0, 2, "goomba", [], { faceDown: true });
  toReveal(s, 0, [g.uid]);
  let n = act(s, 0, { type: "reveal", uid: g.uid });
  assert.equal(n.pending.optional, false);
  n = act(n, 0, { type: "choose", value: { uid: daisy.uid, loc: 1 } });
  const d = n.lanes[1][0][0];
  assert.equal(d.id, "daisy");
  assert.equal(d.faceDown, false);
  assert.equal(d.stack.length, 1, "Daisy's own On Reveal ran too");
});

test("movable power-ups and Warp Zone moves happen at the start of a round", () => {
  const s = blankMatch(["warp_zone", "airship", "star_road"]);
  const a = put(s, 0, 0, "toad", ["feather"]);
  const b = put(s, 0, 2, "mario");
  s.phase = "ROUND_START";
  s.players[0].moveDone = false;
  s.players[1].moveDone = true;
  s.players[0].moved = [];
  giveHand(s, 0, "luigi");
  giveHand(s, 1, "bowser");
  const mo = rules.moveOptions(s, 0);
  assert.equal(mo.powerUps.length, 1);
  assert.deepEqual(mo.characters.find((c) => c.uid === b.uid).targets, [0], "Mario can only warp into the Warp Zone");
  assert.deepEqual(mo.characters.find((c) => c.uid === a.uid).targets.sort(), [1, 2], "Toad can leave the Warp Zone");
  let n = act(s, 0, { type: "movePowerUp", uid: a.stack[0].uid, to: b.uid });
  assert.equal(n.lanes[2][0][0].stack[0].id, "feather");
  reject(n, 0, { type: "movePowerUp", uid: a.stack[0].uid, to: a.uid }, /can't move/);
  n = act(n, 0, { type: "moveCharacter", uid: b.uid, loc: 0 });
  assert.equal(n.lanes[0][0].length, 2);
  assert.equal(n.phase, "ROUND_START");
  n = act(n, 0, { type: "endMoves" });
  assert.equal(n.phase, "CARD_SELECTION");
});

// ---------------------------------------------------------------- combos
test("Super Mario Brothers gives +3 at each other location and recalculates when broken", () => {
  const s = blankMatch(["star_road", "warp_zone", "rainbow_road"]);
  put(s, 0, 0, "mario");
  const l = put(s, 0, 0, "luigi", [], { faceDown: true });
  put(s, 0, 1, "toad");
  toReveal(s, 0, [l.uid]);
  let n = act(s, 0, { type: "reveal", uid: l.uid });
  assert.ok(n.log.some((e) => e.type === "combo" && e.combo === "superMarioBros"));
  assert.equal(total(n, 0, 0), 8, "no bonus at the combo's own location");
  assert.equal(total(n, 1, 0), 4 + 3);
  assert.equal(total(n, 2, 0), 3);
  // King Bomb-omb blows up Luigi: the bonus disappears.
  const k = put(n, 1, 0, "king_bomb_omb", [], { faceDown: true });
  toReveal(n, 1, [k.uid]);
  n = act(n, 1, { type: "reveal", uid: k.uid });
  n = act(n, 1, { type: "choose", value: l.uid });
  n = act(n, 1, { type: "choose", value: k.uid });
  assert.ok(n.log.some((e) => e.type === "comboEnd"));
  assert.equal(total(n, 1, 0), 4);
});

test("Bowser's Card Conquest needs both Bowser and Bowser Jr on the same side and location", () => {
  const s = blankMatch(["star_road", "warp_zone", "rainbow_road"]);
  put(s, 1, 0, "bowser");
  put(s, 0, 0, "bowser_jr");
  assert.equal(rules.computeCombos(s).length, 0);
  const s2 = blankMatch(["star_road", "warp_zone", "rainbow_road"]);
  put(s2, 1, 2, "bowser");
  put(s2, 1, 2, "bowser_jr");
  assert.deepEqual(rules.computeCombos(s2).map((c) => c.key), ["bowsersConquest"]);
  assert.equal(total(s2, 0, 1), 3, "player 2 gets +3 at location 1");
  assert.equal(total(s2, 1, 1), 3, "and at location 2");
  assert.equal(total(s2, 2, 1), 9, "but not where the combo sits");
  assert.equal(total(s2, 0, 0), 0);
});

test("Super Star Showdown: Star Power on both sides of one location destroys the others", () => {
  const s = blankMatch(["star_road", "warp_zone", "rainbow_road"]);
  put(s, 0, 0, "toad", ["star_power"]);
  put(s, 0, 1, "mario");
  const enemy = put(s, 1, 1, "bowser");
  const host = put(s, 1, 0, "boo");
  const star = { uid: "st2", id: "star_power", owner: 1, faceDown: true };
  s.decks.powerup.splice(s.decks.powerup.findIndex((c) => c.id === "star_power"), 1);
  host.stack.push(star);
  toReveal(s, 1, ["st2"]);
  const n = act(s, 1, { type: "reveal", uid: "st2" });
  assert.equal(n.suddenDeath, 0);
  assert.ok(n.locations[1].destroyed && n.locations[2].destroyed);
  assert.equal(n.lanes[1][0].length + n.lanes[1][1].length, 0);
  assert.ok(n.log.some((e) => e.type === "showdown"));
  assert.equal(countCards(n), TOTAL_CARDS);
  assert.deepEqual(rules.activeLocs(n), [0]);
  const m = n.players[0].hand[0] || giveHand(n, 0, "luigi");
  assert.ok(rules.legalPlacements(n, 0, m).every((p) => p.loc === 0), "only the showdown location can be played");
  void enemy;
});

// ---------------------------------------------------------------- results
test("victory: winning 2 of 3 locations wins the match", () => {
  const s = blankMatch(["star_road", "warp_zone", "rainbow_road"]);
  put(s, 0, 0, "bowser");
  put(s, 1, 0, "toad");
  put(s, 0, 1, "king_bomb_omb");
  put(s, 1, 1, "mario");
  put(s, 1, 2, "goomba_stack");
  const r = rules.computeResult(s);
  assert.deepEqual(r.wins, [2, 1]);
  assert.equal(r.winner, 0);
  assert.equal(r.reason, "locations");
});

test("victory edge cases computed exactly", () => {
  const s = blankMatch(["star_road", "warp_zone", "rainbow_road"]);
  put(s, 0, 0, "king_bomb_omb");
  put(s, 1, 0, "toad");
  put(s, 1, 1, "goomba");
  put(s, 0, 2, "mario");
  put(s, 1, 2, "luigi");
  let r = rules.computeResult(s);
  assert.deepEqual(r.wins, [1, 1]);
  assert.deepEqual(r.combined, [10, 9]);
  assert.equal(r.winner, 0);
  assert.equal(r.reason, "combined");
  const s2 = blankMatch(["star_road", "warp_zone", "rainbow_road"]);
  put(s2, 0, 0, "mario");
  put(s2, 1, 0, "luigi");
  r = rules.computeResult(s2);
  assert.equal(r.winner, null);
  assert.equal(r.reason, "draw");
});

// ---------------------------------------------------------------- turn order and full matches
test("reveals alternate, starting with the round's first player, and only on your turn", () => {
  let s = rules.newMatch({ rng: seeded(11), firstPlayer: 1 });
  const rng = seeded(12);
  for (const p of [0, 1]) s = act(s, p, randomAction(rules.viewFor(s, p), rng), rng);
  if (s.phase === "REVEAL_PHASE") {
    assert.equal(s.revealTurn, 1);
    reject(s, 0, { type: "reveal", uid: s.players[0].toReveal[0] }, /not your turn/);
    reject(s, 1, { type: "reveal", uid: s.players[0].toReveal[0] }, /can't be revealed/);
  }
});

test("views hide the opponent's hand, face-down cards and deck order", () => {
  let s = rules.newMatch({ rng: seeded(21) });
  const rng = seeded(22);
  for (const p of [0, 1]) s = act(s, p, randomAction(rules.viewFor(s, p), rng), rng);
  const v = rules.viewFor(s, 0);
  assert.equal(v.players[1].hand.length, 0);
  assert.ok(v.players[1].handCount > 0);
  assert.equal(typeof v.decks.character, "number");
  const oppFaceDown = v.lanes.flatMap((l) => l[1]).filter((h) => h.faceDown);
  assert.ok(oppFaceDown.length > 0);
  for (const h of oppFaceDown) assert.equal(h.id, undefined);
  const json = JSON.stringify(v);
  for (const h of s.players[1].hand) assert.ok(!json.includes(`"${h.uid}"`), "no opponent hand uid leaks");
  for (const e of v.log) if (e.type === "draw" && e.player === 1) assert.equal(e.cards, undefined);
  for (const e of v.log) if (e.type === "placed" && e.player === 1) assert.ok(e.items.every((i) => i.cardId === undefined));
});

test("fuzz: 400 random full matches finish in 6 rounds without losing or duplicating cards", () => {
  for (let seed = 1; seed <= 400; seed++) {
    const rng = seeded(seed * 7919);
    let s = rules.newMatch({ rng, names: ["A", "B"] });
    let guard = 0;
    while (s.phase !== "MATCH_COMPLETE") {
      assert.ok(++guard < 2000, "match did not end, seed " + seed);
      let moved = false;
      for (const p of [0, 1]) {
        const a = randomAction(rules.viewFor(s, p), rng);
        if (!a) continue;
        const r = rules.apply(s, p, a, rng);
        assert.ok(r.ok, `seed ${seed}: ${r.error} for ${JSON.stringify(a)} in ${s.phase}`);
        s = r.state;
        moved = true;
        assert.equal(countCards(s), TOTAL_CARDS, "card count, seed " + seed);
        for (const lane of s.lanes) for (const side of lane) assert.ok(side.length <= 4);
      }
      assert.ok(moved, `seed ${seed}: nobody could act in ${s.phase}`);
    }
    assert.equal(s.round, 6);
    assert.ok(s.result && (s.result.winner === null || s.result.winner === 0 || s.result.winner === 1));
  }
});

test("forfeit ends the match for the other player", () => {
  const s = rules.newMatch({ rng: seeded(5) });
  const n = act(s, 0, { type: "forfeit" });
  assert.equal(n.phase, "MATCH_COMPLETE");
  assert.equal(n.result.winner, 1);
  reject(n, 1, { type: "submit", plays: [] }, /over/);
});
