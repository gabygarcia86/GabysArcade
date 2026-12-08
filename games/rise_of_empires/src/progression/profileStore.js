/*
 * The player's profile: name, avatar, level, XP, gold, unlocked units, statistics.
 *
 *   guest  no account. Saved in this browser only; single player only. Guest gold and
 *          unlocks never reach the online leaderboards.
 *   cloud  signed in. Supabase is the authority: the browser only reads the profile.
 *          Unlocks and single-player rewards go through the Edge Function, which checks
 *          prices and levels and replays single-player matches from the server's own
 *          dice seed before paying anything. Online rewards are paid by the server when
 *          it finishes a match.
 *
 * Gold is fictional in-game currency with no real-world value.
 */
import { UNIT_BY_ID, STARTER_UNITS, unlockPrice, unlockLevel } from "../data/units.js";
import { FACTION_IDS } from "../data/factions.js";
import {
  STARTING_GOLD, SOLO_REWARDS, SOLO_MIN_SECONDS, SOLO_MIN_TURNS, SOLO_DAILY_CAP,
  levelForXp, factionLevelForXp, AVATARS,
} from "../data/progression.js";
import { storage } from "../core/storage.js";
import { bus } from "../core/events.js";
import { randomSeed } from "../rules/rng.js";
import { currentUser, isGuestAccount } from "../supabase/client.js";
import { SERVER, DB } from "../multiplayer/net.js";

export class StoreError extends Error {}

const DAY = 24 * 3600 * 1000;

function emptyStats() {
  return {
    matches: 0, wins: 0, losses: 0, draws: 0, kills: 0,
    soloMatches: 0, soloWins: 0, soloLosses: 0, goldEarned: 0, playMs: 0,
  };
}

function freshLocal() {
  return {
    v: 1, name: "", avatar: "crown", xp: 0, gold: STARTING_GOLD, units: [],
    stats: emptyStats(), factions: {}, unitUses: {}, history: [], rewardLog: [],
  };
}

function bumpFaction(factions, id, xp, result) {
  const f = factions[id] || { xp: 0, wins: 0, losses: 0, draws: 0, matches: 0, level: 1 };
  f.xp += xp;
  f.matches += 1;
  if (result === "win") f.wins += 1;
  else if (result === "loss") f.losses += 1;
  else f.draws += 1;
  f.level = factionLevelForXp(f.xp);
  factions[id] = f;
}

class ProfileStore {
  constructor() {
    this.mode = "guest";
    this.local = null;
    this.cloud = null;
    this.loading = false;
  }

  init() {
    const saved = storage.get("profile", null);
    this.local = saved && saved.v === 1 ? { ...freshLocal(), ...saved, stats: { ...emptyStats(), ...(saved.stats || {}) } } : freshLocal();
    this.save();
  }

  save() {
    storage.set("profile", this.local);
  }

  get signedIn() {
    return this.mode === "cloud";
  }

  /** Switches to the signed-in profile (fetching it) or back to the guest one. */
  async useCloud() {
    if (!currentUser()) return this.useGuest();
    this.mode = "cloud";
    await this.refresh();
  }

  useGuest() {
    this.mode = "guest";
    this.cloud = null;
    this.changed();
  }

  async refresh() {
    if (this.mode !== "cloud") { this.changed(); return; }
    this.loading = true;
    try {
      this.cloud = await DB.profile();
    } finally {
      this.loading = false;
    }
    this.changed();
  }

  changed() {
    bus.emit("profile", this.view());
  }

  /** A uniform read-only view of whichever profile is active. */
  view() {
    if (this.mode === "cloud" && this.cloud) {
      const c = this.cloud;
      return {
        mode: "cloud",
        anonymous: isGuestAccount(),
        name: c.username || c.display_name || "Commander",
        username: c.username || null,
        avatar: c.avatar_url || "crown",
        level: c.level || levelForXp(c.experience || 0),
        xp: c.experience || 0,
        gold: c.gold_balance || 0,
        units: c.units || [],
        stats: {
          matches: c.total_matches || 0, wins: c.wins || 0, losses: c.losses || 0, draws: c.draws || 0, kills: c.kills || 0,
          soloMatches: c.solo_matches || 0, soloWins: c.solo_wins || 0, soloLosses: c.solo_losses || 0,
          goldEarned: c.gold_earned || 0, highestLevel: c.highest_level || 1,
        },
        factions: c.factions || {},
        topUnits: c.top_units || [],
        soloToday: c.solo_today || 0,
        created: c.created_at,
      };
    }
    const l = this.local;
    const now = Date.now();
    const top = Object.entries(l.unitUses || {}).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([unit, uses]) => ({ unit, uses }));
    return {
      mode: "guest",
      anonymous: true,
      name: l.name || "Guest Commander",
      username: null,
      avatar: l.avatar || "crown",
      level: levelForXp(l.xp),
      xp: l.xp,
      gold: l.gold,
      units: l.units,
      stats: { ...l.stats, highestLevel: levelForXp(l.xp) },
      factions: l.factions,
      topUnits: top,
      soloToday: (l.rewardLog || []).filter((t) => now - t < DAY).length,
    };
  }

  /** Unlocked units (not counting starters, which everyone has). */
  owned() {
    return new Set(this.view().units);
  }

  isUnlocked(unitId) {
    return STARTER_UNITS.includes(unitId) || this.owned().has(unitId);
  }

  /** Can the player unlock this unit now? { ok, reason, price, level } */
  unlockCheck(unitId) {
    const u = UNIT_BY_ID[unitId];
    const v = this.view();
    if (!u) return { ok: false, reason: "Unknown unit." };
    const price = unlockPrice(u), level = unlockLevel(u);
    if (this.isUnlocked(unitId)) return { ok: false, reason: "Already unlocked.", price, level, owned: true };
    if (v.level < level) return { ok: false, reason: `Reach level ${level} to unlock.`, price, level };
    if (v.gold < price) return { ok: false, reason: `Needs ${price - v.gold} more gold.`, price, level };
    return { ok: true, reason: "", price, level };
  }

  async unlock(unitId) {
    const chk = this.unlockCheck(unitId);
    if (!chk.ok) throw new StoreError(chk.reason);
    if (this.mode === "cloud") {
      await SERVER.unlock(unitId);
      await this.refresh();
      return;
    }
    this.local.gold -= chk.price;
    this.local.units.push(unitId);
    this.save();
    this.changed();
  }

  async setName(name) {
    const n = String(name || "").trim();
    if (this.mode === "cloud") {
      await DB.setUsername(n);
      await this.refresh();
      return;
    }
    if (!/^[A-Za-z0-9_ ]{3,16}$/.test(n)) throw new StoreError("Names use 3 to 16 letters, numbers, spaces or underscores.");
    this.local.name = n;
    this.save();
    this.changed();
  }

  async setAvatar(avatar) {
    if (!AVATARS.includes(avatar)) throw new StoreError("Choose one of the listed avatars.");
    if (this.mode === "cloud") {
      await DB.setAvatar(avatar);
      await this.refresh();
      return;
    }
    this.local.avatar = avatar;
    this.save();
    this.changed();
  }

  // -------------------------------------------------------------- single player
  /**
   * Starts a single-player match. Signed-in players get the dice seed from the server,
   * which later replays the whole match before paying. Returns { seed, soloId, rewarded }.
   */
  async soloBegin(setup) {
    if (this.mode === "cloud") {
      try {
        const r = await SERVER.soloStart(setup);
        return { seed: r.seed, soloId: r.soloId, rewarded: true };
      } catch (e) {
        return { seed: randomSeed(), soloId: null, rewarded: false, why: e.message || "Rewards are unavailable right now." };
      }
    }
    return { seed: randomSeed(), soloId: null, rewarded: true, startedAt: Date.now() };
  }

  /**
   * Finishes a single-player match.
   * rec: { difficulty, faction, result, turns, kills, durationMs, deployments, actions, army }
   * Returns { gold, xp, note, level, leveledUp }.
   */
  async soloFinish(ctx, rec) {
    const before = this.view().level;
    let out;
    if (this.mode === "cloud") {
      if (!ctx.soloId) return { gold: 0, xp: 0, note: ctx.why || "Rewards unavailable for this match.", level: before, leveledUp: false };
      const r = await SERVER.soloFinish({ soloId: ctx.soloId, deployments: rec.deployments, actions: rec.actions });
      await this.refresh();
      out = { gold: r.gold || 0, xp: r.xp || 0, note: r.note || "" };
    } else {
      out = this.localSoloReward(rec);
    }
    const level = this.view().level;
    return { ...out, level, leveledUp: level > before };
  }

  localSoloReward(rec) {
    const l = this.local;
    const t = SOLO_REWARDS[rec.difficulty] || SOLO_REWARDS.normal;
    const win = rec.result === "win";
    let gold = win ? t.win : t.loss;
    let xp = (win ? t.xpWin : t.xpLoss) + 2 * Math.min(20, Math.max(0, rec.kills || 0));
    let note = "";
    const now = Date.now();
    l.rewardLog = (l.rewardLog || []).filter((x) => now - x < DAY);
    if ((rec.durationMs || 0) < SOLO_MIN_SECONDS * 1000 || (rec.turns || 0) < SOLO_MIN_TURNS) {
      gold = 0; xp = 0; note = "Match too short for rewards";
    } else if (l.rewardLog.length >= SOLO_DAILY_CAP) {
      gold = 0; xp = Math.floor(xp / 2); note = "Daily single-player gold limit reached";
    }
    if (gold > 0) l.rewardLog.push(now);
    l.gold += gold;
    l.xp += xp;
    l.stats.goldEarned += gold;
    l.stats.soloMatches += 1;
    if (win) l.stats.soloWins += 1;
    else if (rec.result === "loss") l.stats.soloLosses += 1;
    l.stats.kills += Math.max(0, Math.min(40, rec.kills || 0));
    l.stats.playMs += Math.max(0, Math.min(4 * 3600 * 1000, rec.durationMs || 0));
    if (FACTION_IDS.includes(rec.faction)) bumpFaction(l.factions, rec.faction, xp, rec.result);
    for (const id of rec.army || []) if (UNIT_BY_ID[id]) l.unitUses[id] = (l.unitUses[id] || 0) + 1;
    l.history.unshift({
      kind: "solo", at: new Date(now).toISOString(), result: rec.result, difficulty: rec.difficulty, faction: rec.faction,
      opponent_faction: rec.opponentFaction, map: rec.map, turns: rec.turns, gold, xp, note, kills: rec.kills,
    });
    l.history = l.history.slice(0, 50);
    this.save();
    this.changed();
    return { gold, xp, note };
  }

  async history() {
    if (this.mode === "cloud") return await DB.history(40);
    return this.local.history || [];
  }
}

export const profile = new ProfileStore();
