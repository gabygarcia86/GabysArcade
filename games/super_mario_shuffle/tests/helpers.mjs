// Shared test helpers: loads the real card data and builds hand-made board positions.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { buildCardDb } from "../js/cardManager.js";
import { createRules } from "../js/gameRules.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const cardsJson = JSON.parse(readFileSync(path.join(root, "data/cards.json"), "utf8"));
export const locationsJson = JSON.parse(readFileSync(path.join(root, "data/locations.json"), "utf8"));
export const db = buildCardDb(cardsJson, locationsJson);
export const rules = createRules(db);

export function seeded(seed = 1) {
  let a = seed >>> 0;
  return function mulberry32() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pulls a specific card out of wherever it is (deck, discard or hand) so totals stay consistent. */
export function take(s, id) {
  const pools = [s.decks.character, s.decks.powerup, s.decks.coin, s.discard.character, s.discard.powerup, s.discard.coin, s.players[0].hand, s.players[1].hand];
  for (const pool of pools) {
    const i = pool.findIndex((c) => c.id === id);
    if (i >= 0) return pool.splice(i, 1)[0];
  }
  throw new Error("No free copy of " + id);
}

/** Puts a face-up character with face-up stacked cards on the board. */
export function put(s, p, li, id, stackIds = [], opts = {}) {
  const inst = take(s, id);
  const host = { uid: inst.uid, id, owner: p, faceDown: !!opts.faceDown, stack: [] };
  for (const sid of stackIds) {
    const it = take(s, sid);
    host.stack.push({ uid: it.uid, id: sid, owner: opts.itemOwner ?? p, faceDown: false });
  }
  s.lanes[li][p].push(host);
  return host;
}

export function giveHand(s, p, id) {
  const inst = take(s, id);
  s.players[p].hand.push(inst);
  return inst;
}

/** A fresh match with fixed locations, both hands emptied back into the deck. */
export function blankMatch(locationIds = ["toad_house", "airship", "star_road"], seed = 7) {
  const s = rules.newMatch({ names: ["A", "B"], rng: seeded(seed), firstPlayer: 0, locationIds });
  for (const p of [0, 1]) {
    s.decks.character.push(...s.players[p].hand.splice(0));
  }
  s.log = [];
  return s;
}

/** Counts every physical card in a state; must always equal the deck total. */
export function countCards(s) {
  let n = s.decks.character.length + s.decks.powerup.length + s.decks.coin.length;
  n += s.discard.character.length + s.discard.powerup.length + s.discard.coin.length;
  n += s.players[0].hand.length + s.players[1].hand.length;
  for (const lane of s.lanes) for (const side of lane) for (const h of side) n += 1 + h.stack.length;
  return n;
}

/** Picks a random legal action from a player's view: used for fuzzing whole matches. */
export function randomAction(view, rng) {
  const p = view.you;
  const me = view.players[p];
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  if (view.phase === "ROUND_START" && !me.moveDone) {
    const mo = rules.moveOptions(view, p);
    if (mo.powerUps.length && rng() < 0.5) {
      const o = pick(mo.powerUps);
      return { type: "movePowerUp", uid: o.uid, to: pick(o.targets) };
    }
    if (mo.characters.length && rng() < 0.5) {
      const o = pick(mo.characters);
      return { type: "moveCharacter", uid: o.uid, loc: pick(o.targets) };
    }
    return { type: "endMoves" };
  }
  if (view.phase === "CARD_SELECTION" && !me.submitted) {
    const sim = JSON.parse(JSON.stringify(view));
    const plays = [];
    for (let k = 0; k < 2; k++) {
      const options = [];
      for (const c of sim.players[p].hand) for (const pl of rules.legalPlacements(sim, p, c)) options.push({ c, pl });
      if (!options.length) break;
      const { c, pl } = pick(options);
      rules.placeCard(sim, p, c, pl.loc, pl.target, true);
      plays.push({ uid: c.uid, loc: pl.loc, target: pl.target });
    }
    return { type: "submit", plays };
  }
  if (view.phase === "REVEAL_PHASE" && view.revealTurn === p) return { type: "reveal", uid: pick(me.toReveal) };
  if (view.phase === "ABILITY_RESOLUTION" && view.pending && view.pending.player === p) {
    const pend = view.pending;
    if (pend.optional && rng() < 0.25) return { type: "choose", value: "skip" };
    const o = pick(pend.options);
    if (pend.mode === "pick") return { type: "choose", value: o.uid };
    const pl = pick(o.placements);
    return { type: "choose", value: { uid: o.uid, loc: pl.loc, target: pl.target } };
  }
  return null;
}
