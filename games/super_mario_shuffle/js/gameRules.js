/*
 * Super Mario Shuffle rules engine.
 *
 * Pure and deterministic given an rng. No DOM, no network. The same file runs in
 * the browser (single player) and inside the Supabase Edge Function (multiplayer,
 * server-authoritative), so both modes follow identical rules.
 *
 *   const rules = createRules(db);
 *   let state = rules.newMatch({ names, rng });
 *   const res = rules.apply(state, player, action, rng);   // never mutates `state`
 *   if (res.ok) state = res.state; else show(res.error);
 *   const view = rules.viewFor(state, player);             // hidden info removed
 *
 * Actions (validated against the phase and the acting player):
 *   { type: "movePowerUp", uid, to }        ROUND_START  move a movable power-up
 *   { type: "moveCharacter", uid, loc }     ROUND_START  Warp Zone / Rainbow Road
 *   { type: "endMoves" }                    ROUND_START
 *   { type: "submit", plays: [{uid, loc, target}] }  CARD_SELECTION (face down)
 *   { type: "reveal", uid }                 REVEAL_PHASE, on your reveal turn
 *   { type: "choose", value }               ABILITY_RESOLUTION, answering a prompt
 *   { type: "forfeit" }                     any time before the match ends
 */
import {
  isCharacterDef,
  isWeaponDef,
  isPowerUpDef,
  isNegativeDef,
  isGoombaDef,
  isProtectedDef,
  isMovableDef,
  matchesFilter,
  defHasTag,
} from "./cardManager.js";
import { buildDecks, drawFromDeck, shuffleInPlace } from "./deckManager.js";
import { locationBonusFor, isMoverLocation, coinDrawCount } from "./locationManager.js";

export const RULES = Object.freeze({
  MAX_SLOTS: 4,
  ROUNDS: 6,
  START_HAND: 4,
  DRAW_PER_ROUND: 2,
  PLAYS_PER_ROUND: 2,
  COMBO_BONUS: 3,
  LOG_LIMIT: 300,
  VIEW_LOG: 120,
});

export const PHASE = Object.freeze({
  MATCH_INITIALIZATION: "MATCH_INITIALIZATION",
  ROUND_START: "ROUND_START",
  CARD_SELECTION: "CARD_SELECTION",
  REVEAL_PHASE: "REVEAL_PHASE",
  ABILITY_RESOLUTION: "ABILITY_RESOLUTION",
  ROUND_END: "ROUND_END",
  MATCH_COMPLETE: "MATCH_COMPLETE",
});

/** Special combos. Recomputed from the board after every change, never stored as bonuses. */
export const COMBOS = Object.freeze([
  { key: "superMarioBros", name: "SUPER MARIO BROTHERS", ids: ["mario", "luigi"] },
  { key: "bowsersConquest", name: "BOWSER'S CARD CONQUEST", ids: ["bowser", "bowser_jr"] },
]);

class RuleError extends Error {}
function fail(msg) {
  throw new RuleError(msg);
}
function clone(o) {
  return JSON.parse(JSON.stringify(o));
}

export function createRules(db) {
  const card = (id) => db.cards[id];
  const locDefAt = (s, li) => db.locations[s.locations[li].id];
  const isFaceUp = (c) => !!c && !c.faceDown && !c.hidden;

  // ------------------------------------------------------------------ events
  function emit(s, ev) {
    ev.seq = ++s.seq;
    ev.round = s.round;
    s.log.push(ev);
    if (s.log.length > RULES.LOG_LIMIT) s.log.splice(0, s.log.length - RULES.LOG_LIMIT);
    return ev;
  }

  // ------------------------------------------------------------------ board queries (work on states and views)
  function activeLocs(s) {
    if (s.suddenDeath !== null && s.suddenDeath !== undefined) return [s.suddenDeath];
    const out = [];
    s.locations.forEach((l, i) => {
      if (!l.destroyed) out.push(i);
    });
    return out;
  }

  function findHost(s, uid) {
    for (let li = 0; li < s.lanes.length; li++) {
      for (let p = 0; p < 2; p++) {
        const side = s.lanes[li][p];
        for (let i = 0; i < side.length; i++) if (side[i].uid === uid) return { host: side[i], li, p, idx: i };
      }
    }
    return null;
  }

  /** Finds a card on the board: a host (character in a slot) or an item stacked on one. */
  function findOnBoard(s, uid) {
    for (let li = 0; li < s.lanes.length; li++) {
      for (let p = 0; p < 2; p++) {
        const side = s.lanes[li][p];
        for (let i = 0; i < side.length; i++) {
          const h = side[i];
          if (h.uid === uid) return { kind: "host", host: h, card: h, li, p, idx: i };
          for (let k = 0; k < h.stack.length; k++) {
            if (h.stack[k].uid === uid) return { kind: "item", host: h, card: h.stack[k], li, p, idx: i, itemIdx: k };
          }
        }
      }
    }
    return null;
  }

  function sideMultipliers(s, p) {
    const out = [];
    for (const li of activeLocs(s)) {
      for (const h of s.lanes[li][p]) {
        if (!isFaceUp(h)) continue;
        for (const it of h.stack) {
          if (!isFaceUp(it)) continue;
          const d = card(it.id);
          for (const o of d.ongoing || []) if (o.kind === "doubleNamed" || o.kind === "doubleTag") out.push(o);
        }
      }
    }
    return out;
  }

  /**
   * Coin Power of one character slot (host plus everything stacked on it).
   *   total = (base + stacked values) x multipliers   (multipliers never deepen a negative)
   *         + location bonuses
   * Face-down cards count for nothing until revealed. Wiggler and Nabbit ignore
   * negative stacked values. Base values are never modified.
   */
  function unitBreakdown(s, li, p, host, mults) {
    if (!isFaceUp(host)) return null;
    const d = card(host.id);
    const locDef = locDefAt(s, li);
    const prot = isProtectedDef(d);
    let sum = d.coinPower || 0;
    let mult = 1;
    let bonus = locationBonusFor(locDef, d);
    let ignored = 0;
    for (const it of host.stack) {
      if (!isFaceUp(it)) continue;
      const idf = card(it.id);
      if (idf.multiplier) {
        mult *= idf.multiplier;
        continue;
      }
      const v = idf.coinPower || 0;
      if (v < 0 && prot) {
        ignored += v;
        continue;
      }
      sum += v;
      if (isCharacterDef(idf)) bonus += locationBonusFor(locDef, idf);
    }
    for (const o of mults || sideMultipliers(s, p)) {
      if (o.kind === "doubleNamed" && host.id === o.target) mult *= 2;
      if (o.kind === "doubleTag" && defHasTag(d, o.tag)) mult *= 2;
    }
    const scaled = sum > 0 ? sum * mult : sum;
    return { total: scaled + bonus, sum, mult, bonus, ignored, protected: prot };
  }

  function computeCombos(s) {
    const out = [];
    for (const li of activeLocs(s)) {
      for (let p = 0; p < 2; p++) {
        const ids = new Set(s.lanes[li][p].filter(isFaceUp).map((h) => h.id));
        for (const c of COMBOS) if (c.ids.every((id) => ids.has(id))) out.push({ key: c.key, name: c.name, player: p, loc: li });
      }
    }
    return out;
  }

  /** Location totals and per-card Coin Power. Recomputed from scratch every time. */
  function computeTotals(s) {
    const combos = computeCombos(s);
    const units = {};
    const mults = [sideMultipliers(s, 0), sideMultipliers(s, 1)];
    const active = new Set(activeLocs(s));
    const locs = s.locations.map((l, li) => {
      if (!active.has(li)) return { li, destroyed: true, power: [0, 0], comboBonus: [0, 0] };
      const power = [0, 0];
      const comboBonus = [0, 0];
      for (let p = 0; p < 2; p++) {
        for (const h of s.lanes[li][p]) {
          const b = unitBreakdown(s, li, p, h, mults[p]);
          if (!b) continue;
          units[h.uid] = b;
          power[p] += b.total;
        }
        for (const c of combos) if (c.player === p && c.loc !== li) comboBonus[p] += RULES.COMBO_BONUS;
        power[p] += comboBonus[p];
      }
      return { li, destroyed: false, power, comboBonus };
    });
    return { locs, units, combos };
  }

  function computeResult(s, totals) {
    const t = totals || computeTotals(s);
    const counted = activeLocs(s);
    const wins = [0, 0];
    const combined = [0, 0];
    const perLoc = [];
    for (const li of counted) {
      const [a, b] = t.locs[li].power;
      combined[0] += a;
      combined[1] += b;
      const w = a > b ? 0 : b > a ? 1 : null;
      if (w !== null) wins[w]++;
      perLoc.push({ li, power: [a, b], winner: w });
    }
    let winner = null;
    let reason = "draw";
    if (wins[0] !== wins[1]) {
      winner = wins[0] > wins[1] ? 0 : 1;
      reason = s.suddenDeath !== null ? "suddenDeath" : "locations";
    } else if (combined[0] !== combined[1]) {
      winner = combined[0] > combined[1] ? 0 : 1;
      reason = "combined";
    }
    return { winner, reason, wins, combined, perLoc, suddenDeath: s.suddenDeath };
  }

  // ------------------------------------------------------------------ placement legality
  function legalPlacements(s, p, inst) {
    const d = card(inst.id);
    const out = [];
    if (!d) return out;
    const locs = activeLocs(s);
    if (isCharacterDef(d)) {
      for (const li of locs) if (s.lanes[li][p].length < RULES.MAX_SLOTS) out.push({ loc: li, target: null });
      if (isGoombaDef(d)) {
        for (const li of locs) {
          for (const h of s.lanes[li][p]) if (h.id && isGoombaDef(card(h.id))) out.push({ loc: li, target: h.uid });
        }
      }
    } else if (isPowerUpDef(d)) {
      for (const li of locs) {
        for (const h of s.lanes[li][p]) if (h.id && !isWeaponDef(card(h.id))) out.push({ loc: li, target: h.uid });
      }
    }
    return out;
  }

  function isLegal(s, p, inst, loc, target) {
    return legalPlacements(s, p, inst).some((pl) => pl.loc === loc && (pl.target || null) === (target || null));
  }

  function placeCard(s, p, inst, loc, target, faceDown) {
    const hand = s.players[p].hand;
    const i = hand.findIndex((c) => c.uid === inst.uid);
    if (i >= 0) hand.splice(i, 1);
    const placed = { uid: inst.uid, id: inst.id, owner: p, faceDown: !!faceDown };
    if (target) {
      const f = findHost(s, target);
      f.host.stack.push(placed);
    } else {
      placed.stack = [];
      s.lanes[loc][p].push(placed);
    }
    return placed;
  }

  function hasAnyLegalPlay(s, p) {
    return s.players[p].hand.some((c) => legalPlacements(s, p, c).length > 0);
  }

  /** Validates a face-down submission against a scratch copy of the board. */
  function validatePlays(s, p, plays) {
    if (!Array.isArray(plays)) fail("Invalid play list.");
    if (plays.length > RULES.PLAYS_PER_ROUND) fail("You can only play 2 cards per round.");
    const sim = { ...s, lanes: clone(s.lanes), players: clone(s.players) };
    const seen = new Set();
    const clean = [];
    for (const play of plays) {
      if (!play || typeof play.uid !== "string") fail("Invalid play.");
      if (seen.has(play.uid)) fail("The same card was played twice.");
      seen.add(play.uid);
      const inst = sim.players[p].hand.find((c) => c.uid === play.uid);
      if (!inst) fail("That card is not in your hand.");
      const loc = Number(play.loc);
      const target = play.target || null;
      if (!isLegal(sim, p, inst, loc, target)) fail(`${card(inst.id).name} can't be played there.`);
      placeCard(sim, p, inst, loc, target, true);
      clean.push({ uid: inst.uid, loc, target });
    }
    if (clean.length < RULES.PLAYS_PER_ROUND && hasAnyLegalPlay(sim, p)) fail("You must play 2 cards this round.");
    return clean;
  }

  // ------------------------------------------------------------------ discards and removal
  function discardInst(s, inst) {
    s.discard[card(inst.id).deck].push({ uid: inst.uid, id: inst.id });
  }
  function dropFromReveal(s, uid) {
    for (const pl of s.players) {
      const i = pl.toReveal.indexOf(uid);
      if (i >= 0) pl.toReveal.splice(i, 1);
    }
  }
  /** Removes a whole character slot (host and its stack) to the discard piles. */
  function removeHost(s, li, p, uid) {
    const side = s.lanes[li][p];
    const i = side.findIndex((h) => h.uid === uid);
    if (i < 0) return [];
    const [h] = side.splice(i, 1);
    const gone = [];
    for (const it of h.stack) {
      discardInst(s, it);
      dropFromReveal(s, it.uid);
      gone.push({ uid: it.uid, id: it.id });
    }
    discardInst(s, h);
    dropFromReveal(s, h.uid);
    gone.unshift({ uid: h.uid, id: h.id });
    return gone;
  }
  function removeItem(s, uid) {
    const f = findOnBoard(s, uid);
    if (!f || f.kind !== "item") return null;
    f.host.stack.splice(f.itemIdx, 1);
    return f;
  }

  // ------------------------------------------------------------------ targeting helpers
  /** Power-up or coin cards stacked on enemy characters, as allowed targets for steal/discard. */
  function enemyItems(s, p, locs, types) {
    const out = [];
    const enemy = 1 - p;
    for (const li of locs) {
      for (const h of s.lanes[li][enemy]) {
        if (!isFaceUp(h) || isProtectedDef(card(h.id))) continue;
        for (const it of h.stack) {
          if (!isFaceUp(it)) continue;
          const d = card(it.id);
          if (isCharacterDef(d) || isNegativeDef(d)) continue;
          if (!types.includes(d.deck)) continue;
          out.push({ uid: it.uid, cardId: it.id, loc: li, side: enemy, host: h.uid, hostId: h.id });
        }
      }
    }
    return out;
  }

  function attackTargets(s, p, li) {
    const out = [];
    for (const h of s.lanes[li][1 - p]) {
      if (isFaceUp(h) && isProtectedDef(card(h.id))) continue;
      out.push({ uid: h.uid, cardId: isFaceUp(h) ? h.id : null, loc: li, side: 1 - p, host: null });
    }
    return out;
  }

  function explodeTargets(s, side, li, isEnemy) {
    const out = [];
    for (const h of s.lanes[li][side]) {
      if (!isFaceUp(h)) continue;
      const prot = isProtectedDef(card(h.id));
      if (isEnemy && prot) continue;
      out.push({ uid: h.uid, cardId: h.id, loc: li, side, host: null });
      for (const it of h.stack) {
        if (isFaceUp(it)) out.push({ uid: it.uid, cardId: it.id, loc: li, side, host: h.uid, hostId: h.id });
      }
    }
    return out;
  }

  function playableFromHand(s, p, filter) {
    const out = [];
    for (const inst of s.players[p].hand) {
      if (!matchesFilter(card(inst.id), filter)) continue;
      const placements = legalPlacements(s, p, inst);
      if (placements.length) out.push({ uid: inst.uid, cardId: inst.id, placements });
    }
    return out;
  }

  // ------------------------------------------------------------------ reveal and abilities
  function stepsFor(inst, p, li) {
    const d = card(inst.id);
    return (d.onReveal || []).map((spec) => ({ ...spec, player: p, source: inst.uid, li, stage: 0 }));
  }

  function revealOnBoard(s, p, uid, via) {
    const f = findOnBoard(s, uid);
    f.card.faceDown = false;
    dropFromReveal(s, uid);
    emit(s, { type: "reveal", player: p, uid, cardId: f.card.id, loc: f.li, host: f.kind === "item" ? f.host.uid : null, via: via || null });
    return stepsFor(f.card, p, f.li);
  }

  function drawInto(s, p, deck, n, rng) {
    const got = [];
    for (let i = 0; i < n; i++) {
      const { card: c, reshuffled } = drawFromDeck(s, deck, rng);
      if (reshuffled) emit(s, { type: "reshuffle", deck });
      if (!c) break;
      got.push(c);
    }
    return got;
  }

  function pendingPick(s, step, prompt, options, extra) {
    return { player: step.player, kind: step.kind, mode: "pick", prompt, options, optional: false, source: step.source, loc: step.li, ...extra };
  }

  /** Ability step handlers: run() either finishes or returns a prompt; choose() applies an answer. */
  const STEPS = {
    powerUpDrawPlay: {
      run(s, step, rng) {
        if (step.stage === 0) {
          const got = drawInto(s, step.player, "powerup", 1, rng);
          s.players[step.player].hand.push(...got);
          emit(s, { type: "draw", player: step.player, deck: "powerup", count: got.length, cards: got.map((c) => c.id), uids: got.map((c) => c.uid), source: step.source });
          step.stage = 1;
        }
        const options = playableFromHand(s, step.player, "powerup");
        if (!options.length) return null;
        return { player: step.player, kind: step.kind, mode: "play", prompt: "Play a Power-Up card from your hand?", options, optional: true, source: step.source, loc: step.li };
      },
      choose(s, step, value) {
        return playChosen(s, step, value, "powerup");
      },
    },

    drawCoin: {
      run(s, step, rng) {
        const f = findHost(s, step.source);
        if (!f) return null;
        const n = coinDrawCount(locDefAt(s, f.li));
        const got = drawInto(s, step.player, "coin", n, rng);
        for (const c of got) f.host.stack.push({ uid: c.uid, id: c.id, owner: step.player, faceDown: false });
        emit(s, { type: "coins", player: step.player, host: f.host.uid, loc: f.li, cards: got.map((c) => c.id), uids: got.map((c) => c.uid), doubled: n > 1 });
        return null;
      },
    },

    drawPowerUp: {
      run(s, step, rng) {
        const got = drawInto(s, step.player, "powerup", 1, rng);
        s.players[step.player].hand.push(...got);
        emit(s, { type: "draw", player: step.player, deck: "powerup", count: got.length, cards: got.map((c) => c.id), uids: got.map((c) => c.uid), source: step.source });
        return null;
      },
    },

    steal: {
      run(s, step) {
        const f = findHost(s, step.source);
        if (!f) return null;
        const locs = step.scope === "any" ? activeLocs(s) : [f.li];
        const options = enemyItems(s, step.player, locs, step.types);
        if (!options.length) {
          emit(s, { type: "fizzle", player: step.player, source: step.source, reason: "Nothing to " + (step.verb || "steal").toLowerCase() });
          return null;
        }
        if (options.length === 1) {
          doSteal(s, step, options[0].uid);
          return null;
        }
        return pendingPick(s, step, `${step.verb || "Steal"} 1 card and stack it on ${card(f.host.id).name}`, options);
      },
      choose(s, step, value) {
        doSteal(s, step, value);
        return { done: true };
      },
    },

    discard: {
      run(s, step) {
        const options = enemyItems(s, step.player, [step.li], step.types);
        if (!options.length) {
          emit(s, { type: "fizzle", player: step.player, source: step.source, reason: "Nothing to discard" });
          return null;
        }
        if (options.length === 1) {
          doDiscardItem(s, step, options[0].uid);
          return null;
        }
        return pendingPick(s, step, `${step.shout || ""} Discard 1 enemy card`.trim(), options);
      },
      choose(s, step, value) {
        doDiscardItem(s, step, value);
        return { done: true };
      },
    },

    explode: {
      run(s, step) {
        if (step.stage === 0) {
          const options = explodeTargets(s, 1 - step.player, step.li, true);
          if (options.length) return pendingPick(s, step, "EXPLODE! Choose 1 enemy card to discard", options);
          step.stage = 1;
        }
        const own = explodeTargets(s, step.player, step.li, false);
        if (!own.length) return null;
        return pendingPick(s, step, "EXPLODE! Now choose 1 of your own cards to discard", own);
      },
      choose(s, step, value) {
        doExplode(s, step, value);
        if (step.stage === 0) {
          step.stage = 1;
          return { done: false };
        }
        return { done: true };
      },
    },

    attack: {
      run(s, step) {
        const f = findOnBoard(s, step.source);
        if (!f) return null;
        step.li = f.li;
        const options = attackTargets(s, step.player, f.li);
        if (!options.length) {
          detachSource(s, f);
          discardInst(s, f.card);
          emit(s, { type: "fizzle", player: step.player, source: step.source, cardId: f.card.id, loc: f.li, discarded: true, reason: "No enemy character to hit" });
          return null;
        }
        if (options.length === 1) {
          doAttack(s, step, options[0].uid);
          return null;
        }
        return pendingPick(s, step, `Stack ${card(f.card.id).name} on an enemy character`, options);
      },
      choose(s, step, value) {
        doAttack(s, step, value);
        return { done: true };
      },
    },

    playFromHand: {
      run(s, step) {
        const options = playableFromHand(s, step.player, step.filter);
        if (!options.length) {
          emit(s, { type: "fizzle", player: step.player, source: step.source, reason: step.filter === "any" ? "No card to play" : `No ${step.filter} card to play` });
          return null;
        }
        const what = step.filter === "any" ? "a card" : step.filter === "shell" ? "a Shell card" : step.filter === "hammer" ? "a Hammer card" : "a card";
        return {
          player: step.player,
          kind: step.kind,
          mode: "play",
          prompt: step.optional ? `Play ${what} from your hand?` : `Play and reveal ${what} from your hand`,
          options,
          optional: !!step.optional,
          source: step.source,
          loc: step.li,
        };
      },
      choose(s, step, value) {
        return playChosen(s, step, value, step.filter);
      },
    },
  };

  function playChosen(s, step, value, filter) {
    if (value === "skip") {
      if (!s.pending.optional) fail("You must play a card.");
      return { done: true };
    }
    if (!value || typeof value !== "object") fail("Choose a card and where to play it.");
    const opt = s.pending.options.find((o) => o.uid === value.uid);
    if (!opt) fail("That card can't be played now.");
    const loc = Number(value.loc);
    const target = value.target || null;
    if (!opt.placements.some((pl) => pl.loc === loc && (pl.target || null) === target)) fail("It can't be played there.");
    const inst = s.players[step.player].hand.find((c) => c.uid === opt.uid);
    if (!inst || !matchesFilter(card(inst.id), filter)) fail("That card can't be played now.");
    placeCard(s, step.player, inst, loc, target, true);
    emit(s, { type: "abilityPlay", player: step.player, source: step.source, uid: inst.uid, loc, target });
    const push = revealOnBoard(s, step.player, inst.uid, step.source);
    return { done: true, push };
  }

  function requireOption(s, value) {
    const opt = s.pending.options.find((o) => o.uid === value);
    if (!opt) fail("That card can't be chosen.");
    return opt;
  }

  function doSteal(s, step, uid) {
    const f = findHost(s, step.source);
    const from = findOnBoard(s, uid);
    removeItem(s, uid);
    from.card.faceDown = false;
    f.host.stack.push(from.card);
    emit(s, { type: "steal", player: step.player, source: step.source, uid, cardId: from.card.id, fromHost: from.host.uid, fromLoc: from.li, toHost: f.host.uid, toLoc: f.li, verb: step.verb || "Steal" });
  }

  function doDiscardItem(s, step, uid) {
    const f = removeItem(s, uid);
    discardInst(s, f.card);
    emit(s, { type: "discard", player: step.player, source: step.source, uid, cardId: f.card.id, host: f.host.uid, loc: f.li, shout: step.shout || null });
  }

  function doExplode(s, step, uid) {
    const f = findOnBoard(s, uid);
    if (f.kind === "host") {
      const gone = removeHost(s, f.li, f.p, uid);
      emit(s, { type: "discard", player: step.player, source: step.source, uid, cardId: f.card.id, loc: f.li, side: f.p, cards: gone, shout: step.shout || null });
    } else {
      removeItem(s, uid);
      discardInst(s, f.card);
      emit(s, { type: "discard", player: step.player, source: step.source, uid, cardId: f.card.id, host: f.host.uid, loc: f.li, side: f.p, shout: step.shout || null });
    }
  }

  function detachSource(s, f) {
    if (f.kind === "host") {
      s.lanes[f.li][f.p].splice(f.idx, 1);
      // Anything an opponent stacked on a face-down weapon falls off when it flies away.
      for (const it of f.card.stack || []) {
        discardInst(s, it);
        dropFromReveal(s, it.uid);
      }
    } else {
      f.host.stack.splice(f.itemIdx, 1);
    }
  }

  function doAttack(s, step, targetUid) {
    const f = findOnBoard(s, step.source);
    const t = findHost(s, targetUid);
    detachSource(s, f);
    const moved = { uid: f.card.uid, id: f.card.id, owner: step.player, faceDown: false };
    t.host.stack.push(moved);
    emit(s, { type: "attack", player: step.player, uid: moved.uid, cardId: moved.id, fromLoc: f.li, toHost: t.host.uid, toHostId: isFaceUp(t.host) ? t.host.id : null, loc: t.li });
  }

  // ------------------------------------------------------------------ combos and Super Star Showdown
  function updateCombos(s) {
    const next = computeCombos(s);
    const k = (c) => `${c.key}:${c.player}:${c.loc}`;
    const before = new Set((s.combos || []).map(k));
    const after = new Set(next.map(k));
    for (const c of next) if (!before.has(k(c))) emit(s, { type: "combo", combo: c.key, name: c.name, player: c.player, loc: c.loc });
    for (const c of s.combos || []) if (!after.has(k(c))) emit(s, { type: "comboEnd", combo: c.key, name: c.name, player: c.player, loc: c.loc });
    s.combos = next;
  }

  function sideHasStar(s, li, p) {
    return s.lanes[li][p].some((h) => isFaceUp(h) && h.stack.some((it) => isFaceUp(it) && defHasTag(card(it.id), "star")));
  }

  function checkShowdown(s) {
    if (s.suddenDeath !== null) return;
    for (const li of activeLocs(s)) {
      if (sideHasStar(s, li, 0) && sideHasStar(s, li, 1)) {
        const destroyed = [];
        const lost = [];
        s.suddenDeath = li;
        s.locations.forEach((l, lj) => {
          if (lj === li) return;
          l.destroyed = true;
          destroyed.push(lj);
          for (let p = 0; p < 2; p++) {
            for (const h of [...s.lanes[lj][p]]) lost.push(...removeHost(s, lj, p, h.uid));
          }
        });
        emit(s, { type: "showdown", loc: li, destroyed, lostCount: lost.length });
        return;
      }
    }
  }

  function afterChange(s) {
    checkShowdown(s);
    updateCombos(s);
  }

  // ------------------------------------------------------------------ queue processing
  /** Runs queued ability steps. Returns false when it stops to wait for a player's choice. */
  function processQueue(s, rng) {
    while (s.queue.length) {
      const step = s.queue[0];
      const handler = STEPS[step.kind];
      const pending = handler ? handler.run(s, step, rng) : null;
      if (pending) {
        s.pending = pending;
        s.phase = PHASE.ABILITY_RESOLUTION;
        return false;
      }
      s.queue.shift();
      afterChange(s);
    }
    s.pending = null;
    return true;
  }

  // ------------------------------------------------------------------ round flow
  function moveOptions(s, p) {
    const powerUps = [];
    const characters = [];
    const locs = activeLocs(s);
    const moved = new Set(s.players[p].moved || []);
    const hosts = [];
    for (const li of locs) for (const h of s.lanes[li][p]) if (isFaceUp(h)) hosts.push({ h, li });
    for (const { h, li } of hosts) {
      for (const it of h.stack) {
        if (!isFaceUp(it) || moved.has(it.uid) || !isMovableDef(card(it.id))) continue;
        const targets = hosts.filter((o) => o.h.uid !== h.uid && !isWeaponDef(card(o.h.id))).map((o) => o.h.uid);
        if (targets.length) powerUps.push({ uid: it.uid, cardId: it.id, from: h.uid, loc: li, targets });
      }
      if (!moved.has(h.uid)) {
        const fromMover = isMoverLocation(locDefAt(s, li));
        const targets = locs.filter((lj) => lj !== li && (fromMover || isMoverLocation(locDefAt(s, lj))) && s.lanes[lj][p].length < RULES.MAX_SLOTS);
        if (targets.length) characters.push({ uid: h.uid, cardId: h.id, from: li, targets });
      }
    }
    return { powerUps, characters, any: powerUps.length + characters.length > 0 };
  }

  function drawCharacters(s, p, n, rng) {
    const got = drawInto(s, p, "character", n, rng);
    s.players[p].hand.push(...got);
    emit(s, { type: "draw", player: p, deck: "character", count: got.length, cards: got.map((c) => c.id), uids: got.map((c) => c.uid) });
  }

  function startRound(s, rng) {
    s.round += 1;
    if (s.round > 1) s.firstPlayer = 1 - s.firstPlayer;
    emit(s, { type: "roundStart", firstPlayer: s.firstPlayer, suddenDeath: s.suddenDeath });
    for (let p = 0; p < 2; p++) {
      const pl = s.players[p];
      pl.plays = null;
      pl.toReveal = [];
      pl.moved = [];
      drawCharacters(s, p, RULES.DRAW_PER_ROUND, rng);
    }
    let anyMoves = false;
    for (let p = 0; p < 2; p++) {
      const has = s.round > 1 && moveOptions(s, p).any;
      s.players[p].moveDone = !has;
      anyMoves = anyMoves || has;
    }
    if (anyMoves) {
      s.phase = PHASE.ROUND_START;
      emit(s, { type: "movePhase" });
    } else beginSelection(s, rng);
  }

  function beginSelection(s, rng) {
    s.phase = PHASE.CARD_SELECTION;
    s.revealTurn = null;
    for (let p = 0; p < 2; p++) {
      if (!hasAnyLegalPlay(s, p)) {
        s.players[p].plays = [];
        emit(s, { type: "submitted", player: p, count: 0, auto: true });
      }
    }
    maybeBeginReveal(s, rng);
  }

  function maybeBeginReveal(s, rng) {
    if (s.players.some((pl) => pl.plays === null)) return;
    for (let p = 0; p < 2; p++) {
      const pl = s.players[p];
      const items = [];
      for (const play of pl.plays) {
        const inst = pl.hand.find((c) => c.uid === play.uid);
        placeCard(s, p, inst, play.loc, play.target, true);
        pl.toReveal.push(play.uid);
        items.push({ uid: play.uid, loc: play.loc, target: play.target, cardId: inst.id });
      }
      emit(s, { type: "placed", player: p, items });
    }
    s.phase = PHASE.REVEAL_PHASE;
    s.revealTurn = s.firstPlayer;
    s.lastRevealer = null;
    advanceReveal(s, rng, true);
  }

  function advanceReveal(s, rng, starting) {
    s.phase = PHASE.REVEAL_PHASE;
    const has = (p) => s.players[p].toReveal.length > 0;
    if (starting) {
      if (!has(s.firstPlayer)) s.revealTurn = has(1 - s.firstPlayer) ? 1 - s.firstPlayer : null;
    } else {
      const last = s.lastRevealer;
      s.revealTurn = has(1 - last) ? 1 - last : has(last) ? last : null;
    }
    if (s.revealTurn === null) endRound(s, rng);
  }

  function endRound(s, rng) {
    s.phase = PHASE.ROUND_END;
    s.revealTurn = null;
    const t = computeTotals(s);
    emit(s, { type: "roundEnd", totals: t.locs.map((l) => (l.destroyed ? null : l.power)) });
    if (s.round >= s.maxRounds) finish(s, t);
    else startRound(s, rng);
  }

  function finish(s, totals) {
    s.phase = PHASE.MATCH_COMPLETE;
    s.revealTurn = null;
    s.pending = null;
    s.queue = [];
    s.result = computeResult(s, totals);
    emit(s, { type: "matchEnd", result: s.result });
  }

  // ------------------------------------------------------------------ public API
  function newMatch({ names = ["Player 1", "Player 2"], rng = Math.random, firstPlayer = null, locationIds = null } = {}) {
    const decks = buildDecks(db, rng);
    const locIds = locationIds || shuffleInPlace(db.locationList.map((l) => l.id), rng).slice(0, 3);
    const s = {
      schema: 1,
      phase: PHASE.MATCH_INITIALIZATION,
      round: 0,
      maxRounds: RULES.ROUNDS,
      firstPlayer: firstPlayer === 0 || firstPlayer === 1 ? firstPlayer : rng() < 0.5 ? 0 : 1,
      revealTurn: null,
      lastRevealer: null,
      suddenDeath: null,
      locations: locIds.map((id) => ({ id, destroyed: false })),
      lanes: locIds.map(() => [[], []]),
      players: [0, 1].map((i) => ({ name: String(names[i] || `Player ${i + 1}`), hand: [], plays: null, toReveal: [], moveDone: true, moved: [] })),
      decks,
      discard: { character: [], powerup: [], coin: [] },
      pending: null,
      queue: [],
      combos: [],
      seq: 0,
      log: [],
      result: null,
    };
    emit(s, { type: "matchStart", locations: locIds, firstPlayer: s.firstPlayer });
    for (let p = 0; p < 2; p++) drawCharacters(s, p, RULES.START_HAND, rng);
    startRound(s, rng);
    return s;
  }

  function applyInPlace(s, p, action, rng) {
    if (p !== 0 && p !== 1) fail("Unknown player.");
    if (!action || typeof action.type !== "string") fail("Invalid action.");
    if (action.type === "forfeit") {
      if (s.phase === PHASE.MATCH_COMPLETE) fail("The match is already over.");
      const base = computeResult(s);
      s.phase = PHASE.MATCH_COMPLETE;
      s.pending = null;
      s.queue = [];
      s.revealTurn = null;
      s.result = { ...base, winner: 1 - p, reason: "forfeit", forfeitedBy: p };
      emit(s, { type: "matchEnd", result: s.result });
      return;
    }
    if (s.phase === PHASE.MATCH_COMPLETE) fail("The match is over.");
    const me = s.players[p];

    switch (action.type) {
      case "movePowerUp": {
        if (s.phase !== PHASE.ROUND_START) fail("You can only move cards at the start of a round.");
        if (me.moveDone) fail("You already finished moving.");
        const opt = moveOptions(s, p).powerUps.find((o) => o.uid === action.uid);
        if (!opt || !opt.targets.includes(action.to)) fail("That power-up can't move there.");
        const f = removeItem(s, action.uid);
        const to = findHost(s, action.to);
        to.host.stack.push(f.card);
        me.moved.push(action.uid);
        emit(s, { type: "move", player: p, uid: action.uid, cardId: f.card.id, fromHost: f.host.uid, toHost: action.to, fromLoc: f.li, toLoc: to.li });
        afterChange(s);
        if (!moveOptions(s, p).any) me.moveDone = true;
        break;
      }
      case "moveCharacter": {
        if (s.phase !== PHASE.ROUND_START) fail("You can only move cards at the start of a round.");
        if (me.moveDone) fail("You already finished moving.");
        const loc = Number(action.loc);
        const opt = moveOptions(s, p).characters.find((o) => o.uid === action.uid);
        if (!opt || !opt.targets.includes(loc)) fail("That character can't move there.");
        const f = findHost(s, action.uid);
        s.lanes[f.li][p].splice(f.idx, 1);
        s.lanes[loc][p].push(f.host);
        me.moved.push(action.uid);
        emit(s, { type: "move", player: p, uid: action.uid, cardId: f.host.id, fromLoc: f.li, toLoc: loc });
        afterChange(s);
        if (!moveOptions(s, p).any) me.moveDone = true;
        break;
      }
      case "endMoves": {
        if (s.phase !== PHASE.ROUND_START) fail("Not the move step.");
        me.moveDone = true;
        break;
      }
      case "submit": {
        if (s.phase !== PHASE.CARD_SELECTION) fail("You can't play cards right now.");
        if (me.plays !== null) fail("You already locked in your cards this round.");
        me.plays = validatePlays(s, p, action.plays);
        emit(s, { type: "submitted", player: p, count: me.plays.length });
        maybeBeginReveal(s, rng);
        return;
      }
      case "reveal": {
        if (s.phase !== PHASE.REVEAL_PHASE) fail("It's not time to reveal.");
        if (s.revealTurn !== p) fail("It's not your turn to reveal.");
        if (!me.toReveal.includes(action.uid)) fail("That card can't be revealed.");
        s.lastRevealer = p;
        const steps = revealOnBoard(s, p, action.uid, null);
        afterChange(s);
        s.queue.unshift(...steps);
        if (processQueue(s, rng)) advanceReveal(s, rng, false);
        return;
      }
      case "choose": {
        if (s.phase !== PHASE.ABILITY_RESOLUTION || !s.pending) fail("There's nothing to choose.");
        if (s.pending.player !== p) fail("It's not your choice.");
        const step = s.queue[0];
        const handler = STEPS[step.kind];
        if (s.pending.mode === "pick") requireOption(s, action.value);
        const res = handler.choose(s, step, action.value, rng);
        s.pending = null;
        if (res.done) s.queue.shift();
        if (res.push && res.push.length) s.queue.unshift(...res.push);
        afterChange(s);
        if (processQueue(s, rng)) advanceReveal(s, rng, false);
        return;
      }
      default:
        fail("Unknown action.");
    }

    if (s.phase === PHASE.ROUND_START && s.players.every((pl) => pl.moveDone)) beginSelection(s, rng);
  }

  /** Applies an action to a copy of the state. Never mutates the input. */
  function apply(state, p, action, rng = Math.random) {
    const s = clone(state);
    try {
      applyInPlace(s, p, action, rng);
      return { ok: true, state: s };
    } catch (err) {
      if (err instanceof RuleError) return { ok: false, error: err.message };
      throw err;
    }
  }

  // ------------------------------------------------------------------ redacted views
  function redactEvent(ev, viewer) {
    if (ev.player === viewer) return ev;
    if (ev.type === "draw") {
      const { cards, uids, ...rest } = ev;
      return rest;
    }
    if (ev.type === "placed") return { ...ev, items: ev.items.map(({ cardId, ...rest }) => rest) };
    return ev;
  }

  function redactCard(c, viewer, side) {
    const visible = !c.faceDown || c.owner === viewer || side === viewer;
    if (visible) {
      const out = { uid: c.uid, id: c.id, owner: c.owner, faceDown: !!c.faceDown };
      if (c.stack) out.stack = c.stack.map((it) => redactCard(it, viewer, side));
      return out;
    }
    const out = { uid: c.uid, owner: c.owner, faceDown: true, hidden: true, back: c.stack ? "character" : card(c.id).deck };
    if (c.stack) out.stack = c.stack.map((it) => redactCard(it, viewer, side));
    return out;
  }

  /** Everything one player may see. Opponent hand, face-down cards and deck order are removed. */
  function viewFor(s, viewer) {
    const totals = computeTotals(s);
    const pend = s.pending
      ? s.pending.player === viewer
        ? clone(s.pending)
        : { player: s.pending.player, kind: s.pending.kind, mode: "waiting", prompt: s.pending.prompt, source: s.pending.source, loc: s.pending.loc }
      : null;
    return {
      schema: s.schema,
      you: viewer,
      phase: s.phase,
      round: s.round,
      maxRounds: s.maxRounds,
      firstPlayer: s.firstPlayer,
      revealTurn: s.revealTurn,
      suddenDeath: s.suddenDeath,
      locations: clone(s.locations),
      lanes: s.lanes.map((lane) => lane.map((side, p) => side.map((h) => redactCard(h, viewer, p)))),
      players: s.players.map((pl, i) => ({
        name: pl.name,
        handCount: pl.hand.length,
        hand: i === viewer ? clone(pl.hand) : [],
        submitted: pl.plays !== null,
        playCount: pl.plays ? pl.plays.length : 0,
        plays: i === viewer && pl.plays ? clone(pl.plays) : null,
        moveDone: pl.moveDone,
        moved: i === viewer ? [...(pl.moved || [])] : [],
        toReveal: i === viewer ? [...pl.toReveal] : [],
        toRevealCount: pl.toReveal.length,
      })),
      decks: { character: s.decks.character.length, powerup: s.decks.powerup.length, coin: s.decks.coin.length },
      discard: { character: s.discard.character.map((c) => c.id), powerup: s.discard.powerup.map((c) => c.id), coin: s.discard.coin.map((c) => c.id) },
      pending: pend,
      combos: clone(s.combos || []),
      totals,
      result: s.result ? clone(s.result) : null,
      seq: s.seq,
      log: s.log.slice(-RULES.VIEW_LOG).map((e) => redactEvent(e, viewer)),
    };
  }

  return {
    db,
    card,
    newMatch,
    apply,
    viewFor,
    computeTotals,
    computeResult,
    computeCombos,
    unitBreakdown,
    legalPlacements,
    validatePlays,
    hasAnyLegalPlay,
    placeCard,
    moveOptions,
    activeLocs,
    findHost,
    findOnBoard,
    isFaceUp,
    // exposed for tests and the AI
    _internal: { enemyItems, attackTargets, explodeTargets, playableFromHand, applyInPlace },
  };
}
