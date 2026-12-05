/*
 * Computer opponent. Works only from its own redacted view (rules.viewFor), the
 * same information a human player gets: it never sees your hand, your face-down
 * cards or the deck order.
 *
 *   EASY    plays legal but loose moves, often misses the best one
 *   MEDIUM  greedy: strengthens contested locations, uses abilities sensibly
 *   HARD    searches every pair of plays and scores them by the chance of winning
 *           2 of the 3 locations, aims weapons at the biggest enemy, saves strong
 *           power-ups early, and reveals thieves and bombers last
 */
import { isNegativeDef, isPowerUpDef } from "./cardManager.js";

const clone = (o) => JSON.parse(JSON.stringify(o));
const sigmoid = (x) => 1 / (1 + Math.exp(-x));

export const AI_LEVELS = ["easy", "medium", "hard"];

export function createAI(rules, level = "medium", rng = Math.random) {
  const card = rules.card;
  let fakeId = 0;
  const fake = (id) => ({ uid: "ai-v" + ++fakeId, id, owner: -1, faceDown: false });

  // ---------------------------------------------------------------- evaluation
  function evaluate(sim, me) {
    const t = rules.computeTotals(sim);
    const locs = rules.activeLocs(sim);
    const opp = 1 - me;
    let myTotal = 0;
    if (level !== "hard") {
      let score = 0;
      for (const li of locs) {
        const d = t.locs[li].power[me] - t.locs[li].power[opp];
        myTotal += t.locs[li].power[me];
        score += Math.tanh(d / 6) * 10;
      }
      return score + myTotal * 0.05;
    }
    const roundsLeft = Math.max(0, sim.maxRounds - sim.round);
    let hidden = 0;
    for (const lane of sim.lanes) for (const h of lane[opp]) if (h.hidden) hidden++;
    const sigma = 3 + roundsLeft * 3 + hidden * 2.5;
    const p = locs.map((li) => {
      myTotal += t.locs[li].power[me];
      return sigmoid((t.locs[li].power[me] - t.locs[li].power[opp]) / sigma);
    });
    let win;
    if (p.length === 1) win = p[0];
    else if (p.length === 3) win = p[0] * p[1] + p[0] * p[2] + p[1] * p[2] - 2 * p[0] * p[1] * p[2];
    else win = p.reduce((a, b) => a + b, 0) / p.length;
    return 100 * win + myTotal * 0.02;
  }

  function unitValue(sim, uid) {
    const u = rules.computeTotals(sim).units[uid];
    return u ? u.total : 0;
  }

  // ---------------------------------------------------------------- simulated abilities
  function enemyItemsIn(sim, me, locs, types) {
    return rules._internal.enemyItems(sim, me, locs, types);
  }

  function bestEnemyTarget(sim, me, li) {
    let best = null;
    let bestV = -Infinity;
    for (const o of rules._internal.attackTargets(sim, me, li)) {
      const v = o.cardId ? unitValue(sim, o.uid) : 3;
      if (v > bestV) {
        bestV = v;
        best = o;
      }
    }
    return best;
  }

  function pushOnto(sim, hostUid, item) {
    const f = rules.findHost(sim, hostUid);
    if (f) f.host.stack.push(item);
  }

  function removeFromBoard(sim, uid) {
    const f = rules.findOnBoard(sim, uid);
    if (!f) return null;
    if (f.kind === "host") sim.lanes[f.li][f.p].splice(f.idx, 1);
    else f.host.stack.splice(f.itemIdx, 1);
    return f;
  }

  /** Roughly applies a card's On Reveal to a scratch view so plays can be compared. */
  function simulateReveal(sim, me, uid, depth = 0) {
    const f = rules.findOnBoard(sim, uid);
    if (!f) return;
    const def = card(f.card.id);
    const hostUid = f.kind === "host" ? f.card.uid : f.host.uid;
    for (const step of def.onReveal || []) {
      switch (step.kind) {
        case "drawCoin": {
          const eff = rules.db.locations[sim.locations[f.li].id].effect;
          const n = eff && eff.kind === "coinDraw" ? eff.multiplier || 2 : 1;
          for (let i = 0; i < n; i++) pushOnto(sim, hostUid, fake("coin_x3"));
          break;
        }
        case "powerUpDrawPlay": {
          const hand = sim.players[me].hand.filter((c) => isPowerUpDef(card(c.id)) && !isNegativeDef(card(c.id)));
          pushOnto(sim, hostUid, fake(hand.length ? "fire_flower" : "red_mushroom"));
          break;
        }
        case "drawPowerUp":
          break;
        case "steal": {
          const locs = step.scope === "any" ? rules.activeLocs(sim) : [f.li];
          const opts = enemyItemsIn(sim, me, locs, step.types);
          let best = null;
          let bestV = -Infinity;
          for (const o of opts) {
            const d = card(o.cardId);
            const v = d.multiplier ? 8 : d.coinPower || 0;
            if (v > bestV) {
              bestV = v;
              best = o;
            }
          }
          if (best) {
            const g = removeFromBoard(sim, best.uid);
            if (g) pushOnto(sim, hostUid, g.card);
          }
          break;
        }
        case "discard": {
          const opts = enemyItemsIn(sim, me, [f.li], step.types);
          let best = null;
          let bestV = -Infinity;
          for (const o of opts) {
            const d = card(o.cardId);
            const v = d.multiplier ? 8 : d.coinPower || 0;
            if (v > bestV) {
              bestV = v;
              best = o;
            }
          }
          if (best) removeFromBoard(sim, best.uid);
          break;
        }
        case "explode": {
          const enemy = rules._internal.explodeTargets(sim, 1 - me, f.li, true);
          if (enemy.length) {
            let best = enemy[0];
            let bestV = -Infinity;
            for (const o of enemy) {
              const v = o.host ? card(o.cardId).coinPower || 0 : unitValue(sim, o.uid);
              if (v > bestV) {
                bestV = v;
                best = o;
              }
            }
            removeFromBoard(sim, best.uid);
          }
          const own = rules._internal.explodeTargets(sim, me, f.li, false);
          if (own.length) {
            let worst = own[0];
            let worstV = Infinity;
            for (const o of own) {
              const v = o.host ? card(o.cardId).coinPower || 0 : unitValue(sim, o.uid);
              if (v < worstV) {
                worstV = v;
                worst = o;
              }
            }
            removeFromBoard(sim, worst.uid);
          }
          break;
        }
        case "attack": {
          const target = bestEnemyTarget(sim, me, f.li);
          const g = removeFromBoard(sim, uid);
          if (target && g) pushOnto(sim, target.uid, { ...g.card, stack: undefined, faceDown: false });
          break;
        }
        case "playFromHand": {
          if (depth > 1) break;
          const opts = rules._internal.playableFromHand(sim, me, step.filter);
          if (!opts.length) break;
          const pick = bestPlay(sim, me, opts, depth + 1);
          if (pick) applyPlay(sim, me, pick.uid, pick.loc, pick.target, depth + 1);
          break;
        }
        default:
          break;
      }
    }
  }

  function applyPlay(sim, me, uid, loc, target, depth = 0) {
    const inst = sim.players[me].hand.find((c) => c.uid === uid);
    if (!inst) return;
    rules.placeCard(sim, me, inst, loc, target, false);
    simulateReveal(sim, me, uid, depth);
  }

  /** How much a card is worth keeping for later (HARD only). */
  function keepValue(def, roundsLeft) {
    if (level !== "hard" || roundsLeft <= 1) return 0;
    if (!isPowerUpDef(def) || isNegativeDef(def)) return 0;
    const v = def.multiplier ? 7 : def.coinPower || 0;
    return v >= 5 ? (v - 4) * 0.6 * Math.min(1, roundsLeft / 4) : 0;
  }

  function bestPlay(view, me, options, depth = 0) {
    let best = null;
    let bestScore = -Infinity;
    for (const o of options) {
      for (const pl of o.placements) {
        const sim = clone(view);
        applyPlay(sim, me, o.uid, pl.loc, pl.target, depth);
        const sc = evaluate(sim, me);
        if (sc > bestScore) {
          bestScore = sc;
          best = { uid: o.uid, loc: pl.loc, target: pl.target, score: sc };
        }
      }
    }
    return best;
  }

  // ---------------------------------------------------------------- phase decisions
  function allSingles(view, me) {
    const out = [];
    for (const c of view.players[me].hand) for (const pl of rules.legalPlacements(view, me, c)) out.push({ c, pl });
    return out;
  }

  function choosePlays(view, me) {
    const singles = allSingles(view, me);
    if (!singles.length) return [];
    const roundsLeft = view.maxRounds - view.round;
    const score = (sim, used) => evaluate(sim, me) - used.reduce((n, c) => n + keepValue(card(c.id), roundsLeft), 0);

    if (level === "easy") {
      const plays = [];
      const sim = clone(view);
      for (let k = 0; k < 2; k++) {
        const opts = allSingles(sim, me);
        if (!opts.length) break;
        let pick;
        if (rng() < 0.45) {
          pick = opts[Math.floor(rng() * opts.length)];
        } else {
          let bs = -Infinity;
          for (const o of opts) {
            const s2 = clone(sim);
            applyPlay(s2, me, o.c.uid, o.pl.loc, o.pl.target);
            const sc = evaluate(s2, me) + rng() * 4;
            if (sc > bs) {
              bs = sc;
              pick = o;
            }
          }
        }
        rules.placeCard(sim, me, sim.players[me].hand.find((c) => c.uid === pick.c.uid), pick.pl.loc, pick.pl.target, true);
        plays.push({ uid: pick.c.uid, loc: pick.pl.loc, target: pick.pl.target });
      }
      return plays;
    }

    if (level === "medium") {
      // legal: face-down placements exactly as the rules validate them.
      // scored: the same plays with their abilities roughly simulated.
      const plays = [];
      const legal = clone(view);
      const scored = clone(view);
      for (let k = 0; k < 2; k++) {
        const opts = allSingles(legal, me);
        if (!opts.length) break;
        let pick = null;
        let bs = -Infinity;
        for (const o of opts) {
          const s2 = clone(scored);
          const inst = s2.players[me].hand.find((c) => c.uid === o.c.uid);
          if (inst && rules.legalPlacements(s2, me, inst).some((p) => p.loc === o.pl.loc && (p.target || null) === (o.pl.target || null))) {
            applyPlay(s2, me, o.c.uid, o.pl.loc, o.pl.target);
          }
          const sc = evaluate(s2, me) + rng() * 0.5;
          if (sc > bs) {
            bs = sc;
            pick = o;
          }
        }
        rules.placeCard(legal, me, legal.players[me].hand.find((c) => c.uid === pick.c.uid), pick.pl.loc, pick.pl.target, true);
        const sInst = scored.players[me].hand.find((c) => c.uid === pick.c.uid);
        if (sInst && rules.legalPlacements(scored, me, sInst).some((p) => p.loc === pick.pl.loc && (p.target || null) === (pick.pl.target || null))) {
          applyPlay(scored, me, pick.c.uid, pick.pl.loc, pick.pl.target);
        }
        plays.push({ uid: pick.c.uid, loc: pick.pl.loc, target: pick.pl.target });
      }
      return plays;
    }

    // HARD: every ordered pair of plays, simulated in sequence.
    let best = null;
    let bestScore = -Infinity;
    for (const a of singles) {
      const simA = clone(view);
      const instA = simA.players[me].hand.find((c) => c.uid === a.c.uid);
      rules.placeCard(simA, me, instA, a.pl.loc, a.pl.target, true);
      const seconds = allSingles(simA, me);
      if (!seconds.length) {
        const s2 = clone(view);
        applyPlay(s2, me, a.c.uid, a.pl.loc, a.pl.target);
        const sc = score(s2, [a.c]);
        if (sc > bestScore) {
          bestScore = sc;
          best = [{ uid: a.c.uid, loc: a.pl.loc, target: a.pl.target }];
        }
        continue;
      }
      for (const b of seconds) {
        const s2 = clone(view);
        applyPlay(s2, me, a.c.uid, a.pl.loc, a.pl.target);
        if (!s2.players[me].hand.some((c) => c.uid === b.c.uid)) continue;
        // a's reveal may have changed the board (e.g. a shell left), so recheck b.
        const stillLegal = rules.legalPlacements(s2, me, s2.players[me].hand.find((c) => c.uid === b.c.uid)).some((p) => p.loc === b.pl.loc && (p.target || null) === (b.pl.target || null));
        if (stillLegal) applyPlay(s2, me, b.c.uid, b.pl.loc, b.pl.target);
        const sc = score(s2, [a.c, b.c]) + rng() * 0.01;
        if (sc > bestScore) {
          bestScore = sc;
          best = [
            { uid: a.c.uid, loc: a.pl.loc, target: a.pl.target },
            { uid: b.c.uid, loc: b.pl.loc, target: b.pl.target },
          ];
        }
      }
    }
    return best || [];
  }

  /** Thieves and bombers wait so the opponent's cards are face up when they strike. */
  function revealPriority(def) {
    const kinds = (def.onReveal || []).map((s) => s.kind);
    if (kinds.includes("drawCoin") || kinds.includes("powerUpDrawPlay") || kinds.includes("drawPowerUp")) return 0;
    if (kinds.includes("playFromHand")) return 1;
    if (kinds.includes("attack")) return 3;
    if (kinds.includes("steal") || kinds.includes("discard")) return 4;
    if (kinds.includes("explode")) return 5;
    return 2;
  }

  function chooseReveal(view, me) {
    const uids = view.players[me].toReveal;
    if (level === "easy") return uids[Math.floor(rng() * uids.length)];
    let best = uids[0];
    let bp = Infinity;
    for (const uid of uids) {
      const f = rules.findOnBoard(view, uid);
      const pr = f ? revealPriority(card(f.card.id)) : 2;
      if (pr < bp) {
        bp = pr;
        best = uid;
      }
    }
    return best;
  }

  function choosePending(view, me) {
    const pend = view.pending;
    if (pend.mode === "play") {
      if (level === "easy" && rng() < 0.4) {
        if (pend.optional && rng() < 0.5) return "skip";
        const o = pend.options[Math.floor(rng() * pend.options.length)];
        const pl = o.placements[Math.floor(rng() * o.placements.length)];
        return { uid: o.uid, loc: pl.loc, target: pl.target };
      }
      const pick = bestPlay(view, me, pend.options);
      if (pend.optional && (!pick || pick.score <= evaluate(view, me) + 0.01)) return "skip";
      return { uid: pick.uid, loc: pick.loc, target: pick.target };
    }
    // pick a card on the board
    if (level === "easy" && rng() < 0.5) return pend.options[Math.floor(rng() * pend.options.length)].uid;
    let best = pend.options[0].uid;
    let bs = -Infinity;
    for (const o of pend.options) {
      const sim = clone(view);
      if (pend.kind === "steal") {
        const g = removeFromBoard(sim, o.uid);
        if (g) pushOnto(sim, pend.source, g.card);
      } else if (pend.kind === "attack") {
        const g = removeFromBoard(sim, pend.source);
        if (g) pushOnto(sim, o.uid, { ...g.card, stack: undefined, faceDown: false });
      } else {
        removeFromBoard(sim, o.uid);
      }
      let sc = evaluate(sim, me);
      if (pend.kind === "attack" && !o.cardId) sc -= 0.5;
      if (sc > bs) {
        bs = sc;
        best = o.uid;
      }
    }
    return best;
  }

  function chooseMove(view, me) {
    if (level === "easy") return { type: "endMoves" };
    const mo = rules.moveOptions(view, me);
    const base = evaluate(view, me);
    let best = null;
    let bs = base + 0.75;
    for (const o of mo.powerUps) {
      for (const to of o.targets) {
        const sim = clone(view);
        const g = removeFromBoard(sim, o.uid);
        pushOnto(sim, to, g.card);
        const sc = evaluate(sim, me);
        if (sc > bs) {
          bs = sc;
          best = { type: "movePowerUp", uid: o.uid, to };
        }
      }
    }
    for (const o of mo.characters) {
      for (const loc of o.targets) {
        const sim = clone(view);
        const g = removeFromBoard(sim, o.uid);
        sim.lanes[loc][me].push(g.card);
        const sc = evaluate(sim, me);
        if (sc > bs) {
          bs = sc;
          best = { type: "moveCharacter", uid: o.uid, loc };
        }
      }
    }
    return best || { type: "endMoves" };
  }

  /** The next action for this player, or null if it has nothing to do right now. */
  function decide(fullView) {
    // The log and precomputed totals are not needed and make every simulated copy slower.
    const view = { ...fullView, log: [], totals: null };
    const me = view.you;
    const pl = view.players[me];
    switch (view.phase) {
      case "ROUND_START":
        return pl.moveDone ? null : chooseMove(view, me);
      case "CARD_SELECTION":
        return pl.submitted ? null : { type: "submit", plays: choosePlays(view, me) };
      case "REVEAL_PHASE":
        return view.revealTurn === me && pl.toReveal.length ? { type: "reveal", uid: chooseReveal(view, me) } : null;
      case "ABILITY_RESOLUTION":
        return view.pending && view.pending.player === me && view.pending.options ? { type: "choose", value: choosePending(view, me) } : null;
      default:
        return null;
    }
  }

  return { level, decide, evaluate };
}
