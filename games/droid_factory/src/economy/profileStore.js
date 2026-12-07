/*
 * The player's profile: credits, owned items, upgrades, saved droids, statistics and
 * tournament progress.
 *
 *   LocalStore  guests (no account). Saved in this browser only. Works offline.
 *   CloudStore  signed-in players. The Supabase database is the authority: every
 *               purchase, upgrade and reward is a server function that checks prices
 *               against the server's own catalog, so the browser can't edit credits.
 *
 * Both share one interface, so the UI never needs to know which one is active.
 */
import {
  STARTING_CREDITS, STARTER_ITEMS, MAX_SAVED_BUILDS, ITEMS, DIFFICULTIES, TOURNAMENT_TIERS,
  defaultBuild, levelFor, lockReason, payout, tournamentMatchReward, tournamentChampionBonus, tournamentRounds,
} from "../data/catalog.js";
import { validateBuild } from "../rules/stats.js";
import { storage } from "../core/storage.js";
import { bus } from "../core/events.js";
import { uid } from "../utilities/dom.js";
import { rpc } from "../supabase/client.js";

export const MIN_MATCH_MS = 15000;

function emptyStats() {
  return {
    matches: 0, wins: 0, losses: 0, draws: 0, kos: 0, damageDealt: 0, damageTaken: 0, shots: 0, hits: 0,
    tournamentsWon: 0, tournamentsPlayed: 0, creditsEarned: 0, creditsSpent: 0, playMs: 0,
    mpMatches: 0, mpWins: 0, mpLosses: 0, weaponUse: {}, bestStreak: 0, streak: 0,
  };
}

export class StoreError extends Error {}

/* ================================================================== shared helpers */
function newBuildRecord(build, id) {
  return { id: id || uid(), ...JSON.parse(JSON.stringify(build)), updated: Date.now() };
}

function rewardFor(kind, { difficulty, tier, round }) {
  if (kind === "quick") return (DIFFICULTIES[difficulty] || DIFFICULTIES.normal).reward;
  if (kind === "tournament") return tournamentMatchReward(tier, round);
  return 0;
}

function addMatchStats(stats, result, summary, mp = false) {
  stats.matches += 1;
  if (result === "win") stats.wins += 1;
  else if (result === "loss") stats.losses += 1;
  else stats.draws += 1;
  if (mp) {
    stats.mpMatches += 1;
    if (result === "win") stats.mpWins += 1;
    if (result === "loss") stats.mpLosses += 1;
  }
  if (result === "win") {
    stats.streak = (stats.streak || 0) + 1;
    stats.bestStreak = Math.max(stats.bestStreak || 0, stats.streak);
  } else stats.streak = 0;
  const s = summary || {};
  stats.kos += s.ko ? 1 : 0;
  stats.damageDealt += Math.max(0, Math.min(50000, Math.round(s.damageDealt || 0)));
  stats.damageTaken += Math.max(0, Math.min(50000, Math.round(s.damageTaken || 0)));
  stats.shots += Math.max(0, Math.min(5000, s.shots || 0));
  stats.hits += Math.max(0, Math.min(5000, s.hits || 0));
  stats.playMs += Math.max(0, Math.min(600000, s.durationMs || 0));
  for (const w of s.weapons || []) if (w && ITEMS[w]) stats.weaponUse[w] = (stats.weaponUse[w] || 0) + 1;
}

/* ================================================================== guest store */
class LocalStore {
  constructor() {
    this.mode = "local";
    this.p = null;
  }

  async init() {
    const saved = storage.get("profile", null);
    this.p = saved && saved.v === 1 ? saved : this.fresh();
    // upgrade older saves
    this.p.stats = { ...emptyStats(), ...(this.p.stats || {}) };
    this.p.history = this.p.history || [];
    if (!this.p.builds.length) this.p.builds.push(newBuildRecord(defaultBuild()));
    if (!this.p.builds.find((b) => b.id === this.p.activeId)) this.p.activeId = this.p.builds[0].id;
    this.save();
  }

  fresh() {
    const b = newBuildRecord(defaultBuild());
    return {
      v: 1, name: "", credits: STARTING_CREDITS, xp: 0, highestTier: 0,
      owned: [...STARTER_ITEMS], upgrades: {}, builds: [b], activeId: b.id,
      stats: emptyStats(), tournament: null, matchTokens: {}, history: [], transactions: [],
    };
  }

  save() {
    storage.set("profile", this.p);
    bus.emit("profile", this.view());
  }

  view() {
    const p = this.p;
    return {
      mode: "local",
      name: p.name,
      credits: p.credits,
      xp: p.xp,
      level: levelFor(p.xp),
      highestTier: p.highestTier,
      owned: new Set(p.owned),
      upgrades: { ...p.upgrades },
      builds: p.builds,
      activeId: p.activeId,
      stats: p.stats,
      tournament: p.tournament,
      history: p.history,
      transactions: p.transactions,
    };
  }

  tx(kind, amount, item = null, note = "") {
    this.p.transactions.unshift({ at: Date.now(), kind, amount, item, note, balance: this.p.credits });
    this.p.transactions.length = Math.min(this.p.transactions.length, 60);
  }

  async setName(name) {
    this.p.name = String(name || "").replace(/[^\w \-.'!]/g, "").trim().slice(0, 18);
    this.save();
  }

  async purchase(id) {
    const it = ITEMS[id];
    if (!it || it.type === "upgrade") throw new StoreError("That item isn't for sale.");
    if (this.p.owned.includes(id)) throw new StoreError("You already own this.");
    const lock = lockReason(it, levelFor(this.p.xp), this.p.highestTier);
    if (lock) throw new StoreError(`Locked: ${lock}.`);
    if (this.p.credits < it.price) throw new StoreError("Not enough credits.");
    this.p.credits -= it.price;
    this.p.stats.creditsSpent += it.price;
    this.p.owned.push(id);
    this.tx("purchase", -it.price, id);
    this.save();
    return { credits: this.p.credits };
  }

  async upgrade(id) {
    const up = ITEMS[id];
    if (!up || up.type !== "upgrade") throw new StoreError("Unknown upgrade.");
    const lv = this.p.upgrades[id] || 0;
    if (lv >= up.costs.length) throw new StoreError("Already at the maximum level.");
    const cost = up.costs[lv];
    if (this.p.credits < cost) throw new StoreError("Not enough credits.");
    this.p.credits -= cost;
    this.p.stats.creditsSpent += cost;
    this.p.upgrades[id] = lv + 1;
    this.tx("upgrade", -cost, id, `Level ${lv + 1}`);
    this.save();
    return { credits: this.p.credits, level: lv + 1 };
  }

  async saveBuild(build, id = null) {
    const v = validateBuild(build, new Set(this.p.owned));
    if (!v.ok) throw new StoreError(v.errors[0]);
    const idx = id ? this.p.builds.findIndex((b) => b.id === id) : -1;
    if (idx < 0 && this.p.builds.length >= MAX_SAVED_BUILDS) throw new StoreError(`You can keep up to ${MAX_SAVED_BUILDS} droids. Delete one first.`);
    const rec = newBuildRecord(v.build, idx >= 0 ? id : null);
    if (idx >= 0) this.p.builds[idx] = rec;
    else this.p.builds.push(rec);
    this.save();
    return rec.id;
  }

  async deleteBuild(id) {
    if (this.p.builds.length <= 1) throw new StoreError("You need at least one droid.");
    this.p.builds = this.p.builds.filter((b) => b.id !== id);
    if (this.p.activeId === id) this.p.activeId = this.p.builds[0].id;
    this.save();
  }

  async setActive(id) {
    if (!this.p.builds.find((b) => b.id === id)) throw new StoreError("Droid not found.");
    this.p.activeId = id;
    this.save();
  }

  /** Begins a rewarded single-player match. */
  async startMatch(kind, opts = {}) {
    if (kind === "tournament") {
      const t = this.p.tournament;
      if (!t || t.status !== "active") throw new StoreError("No tournament in progress.");
      opts = { tier: t.tier, round: t.round };
    }
    const token = uid();
    const reward = rewardFor(kind, opts);
    this.p.matchTokens = { [token]: { kind, ...opts, reward, at: Date.now() } };
    this.save();
    return { token, reward };
  }

  async finishMatch(token, result, summary = {}) {
    const m = this.p.matchTokens && this.p.matchTokens[token];
    if (!m) throw new StoreError("This match was already rewarded.");
    delete this.p.matchTokens[token];
    const level0 = levelFor(this.p.xp);
    const amount = payout(m.reward, result);
    let bonus = 0;
    this.p.credits += amount;
    this.p.stats.creditsEarned += amount;
    this.p.xp += result === "win" ? 120 : 50;
    addMatchStats(this.p.stats, result, summary);
    let tournament = null;
    if (m.kind === "tournament" && this.p.tournament) {
      const t = this.p.tournament;
      if (result === "win") {
        t.round += 1;
        if (t.round >= tournamentRounds(t.tier)) {
          t.status = "won";
          bonus = tournamentChampionBonus(t.tier);
          this.p.credits += bonus;
          this.p.stats.creditsEarned += bonus;
          this.p.stats.tournamentsWon += 1;
          this.p.xp += 600;
          this.p.highestTier = Math.max(this.p.highestTier, t.tier);
        }
      } else {
        t.status = "eliminated";
      }
      tournament = t;
    }
    this.tx("reward", amount, null, `${m.kind === "tournament" ? "Tournament" : "Quick match"} ${result}`);
    if (bonus) this.tx("reward", bonus, null, "Champion bonus");
    this.p.history.unshift({ at: Date.now(), kind: m.kind, result, reward: amount + bonus, opp: summary.opponent || "", arena: summary.arena || "" });
    this.p.history.length = Math.min(this.p.history.length, 25);
    this.save();
    const level = levelFor(this.p.xp);
    return { reward: amount, bonus, credits: this.p.credits, level, levelUp: level > level0, tournament };
  }

  async startTournament(tier, bracket) {
    const t = TOURNAMENT_TIERS[tier - 1];
    if (!t) throw new StoreError("Unknown tournament.");
    if (tier > this.p.highestTier + 1) throw new StoreError(`Win Tier ${tier - 1} first.`);
    this.p.tournament = { tier, round: 0, status: "active", bracket, started: Date.now() };
    this.p.stats.tournamentsPlayed += 1;
    this.save();
    return this.p.tournament;
  }

  async saveTournament(bracket) {
    if (this.p.tournament) {
      this.p.tournament.bracket = bracket;
      this.save();
    }
  }

  async clearTournament() {
    this.p.tournament = null;
    this.save();
  }

  /** Multiplayer results only exist for accounts (rewarded on the server). */
  async refresh() {
    bus.emit("profile", this.view());
  }

  async resetAll() {
    this.p = this.fresh();
    this.save();
  }
}

/* ================================================================== account store */
class CloudStore {
  constructor(user) {
    this.mode = "cloud";
    this.user = user;
    this.v = null;
  }

  async init() {
    await this.refresh();
  }

  apply(data) {
    if (!data || !data.profile) return;
    const pr = data.profile;
    const builds = (data.builds || []).map((r) => ({ id: r.id, ...r.build, name: r.name, updated: Date.parse(r.updated_at) || 0 }));
    const st = data.stats || {};
    const stats = {
      ...emptyStats(),
      matches: st.matches || 0, wins: st.wins || 0, losses: st.losses || 0, draws: st.draws || 0,
      kos: st.kos || 0, damageDealt: Number(st.damage_dealt || 0), damageTaken: Number(st.damage_taken || 0),
      shots: st.shots || 0, hits: st.hits || 0, tournamentsWon: st.tournaments_won || 0, tournamentsPlayed: st.tournaments_played || 0,
      creditsEarned: Number(st.credits_earned || 0), creditsSpent: Number(st.credits_spent || 0), playMs: Number(st.play_seconds || 0) * 1000,
      mpMatches: st.mp_matches || 0, mpWins: st.mp_wins || 0, mpLosses: st.mp_losses || 0, weaponUse: st.weapon_use || {},
      bestStreak: st.best_streak || 0, streak: st.streak || 0,
    };
    const t = data.tournament;
    this.v = {
      mode: "cloud",
      name: pr.display_name || "",
      credits: Number(pr.credits),
      xp: Number(pr.xp),
      level: levelFor(Number(pr.xp)),
      highestTier: pr.highest_tier || 0,
      owned: new Set([...(data.inventory || []), ...STARTER_ITEMS]),
      upgrades: pr.upgrades || {},
      builds,
      activeId: pr.active_build_id || (builds[0] && builds[0].id) || null,
      stats,
      tournament: t && t.status ? { tier: t.tier, round: t.round, status: t.status, bracket: t.bracket } : null,
      history: (data.history || []).map((h) => ({ at: Date.parse(h.at), kind: h.kind, result: h.result, reward: h.reward, opp: h.opp || "", arena: h.arena || "" })),
      transactions: (data.transactions || []).map((x) => ({ at: Date.parse(x.created_at), kind: x.kind, amount: x.amount, item: x.item_id, note: x.note || "", balance: x.balance_after })),
      email: this.user.email || "",
      guestAccount: !!this.user.is_anonymous,
    };
    bus.emit("profile", this.v);
  }

  view() {
    return this.v;
  }

  async refresh() {
    const data = await rpc("droid_factory_get_profile");
    if (!data.builds || !data.builds.length) {
      await rpc("droid_factory_save_build", { p_id: null, p_build: defaultBuild() });
      return this.refresh();
    }
    this.apply(data);
  }

  async run(name, args) {
    try {
      const data = await rpc(name, args);
      if (data && data.profile) this.apply(data);
      else await this.refresh();
      return data;
    } catch (e) {
      throw new StoreError(e.message);
    }
  }

  async setName(name) {
    await this.run("droid_factory_set_display_name", { p_name: String(name || "").slice(0, 18) });
  }

  async purchase(id) {
    const r = await this.run("droid_factory_purchase_item", { p_item: id });
    return { credits: this.v.credits, ...(r && r.result) };
  }

  async upgrade(id) {
    const r = await this.run("droid_factory_upgrade_component", { p_upgrade: id });
    return { credits: this.v.credits, level: this.v.upgrades[id] || 0, ...(r && r.result) };
  }

  async saveBuild(build, id = null) {
    const v = validateBuild(build, this.v.owned);
    if (!v.ok) throw new StoreError(v.errors[0]);
    const r = await this.run("droid_factory_save_build", { p_id: id, p_build: v.build });
    return (r && r.result && r.result.id) || id;
  }

  async deleteBuild(id) {
    await this.run("droid_factory_delete_build", { p_id: id });
  }

  async setActive(id) {
    await this.run("droid_factory_set_active_build", { p_id: id });
  }

  async startMatch(kind, opts = {}) {
    try {
      const r = await rpc("droid_factory_start_solo_match", { p_kind: kind, p_difficulty: opts.difficulty || null });
      return { token: r.id, reward: r.reward };
    } catch (e) {
      throw new StoreError(e.message);
    }
  }

  async finishMatch(token, result, summary = {}) {
    const level0 = this.v.level;
    const credits0 = this.v.credits;
    const r = await this.run("droid_factory_complete_solo_match", {
      p_id: token, p_result: result,
      p_summary: {
        ko: !!summary.ko, damageDealt: Math.round(summary.damageDealt || 0), damageTaken: Math.round(summary.damageTaken || 0),
        shots: summary.shots || 0, hits: summary.hits || 0, weapons: (summary.weapons || []).filter(Boolean),
        opponent: String(summary.opponent || "").slice(0, 32), arena: summary.arena || "",
      },
    });
    const res = (r && r.result) || {};
    return {
      reward: res.reward ?? this.v.credits - credits0, bonus: res.bonus || 0, credits: this.v.credits,
      level: this.v.level, levelUp: this.v.level > level0, tournament: this.v.tournament,
    };
  }

  async startTournament(tier, bracket) {
    await this.run("droid_factory_start_tournament", { p_tier: tier, p_bracket: bracket });
    return this.v.tournament;
  }

  async saveTournament(bracket) {
    await rpc("droid_factory_save_tournament", { p_bracket: bracket }).catch(() => {});
    if (this.v.tournament) this.v.tournament.bracket = bracket;
  }

  async clearTournament() {
    await this.run("droid_factory_abandon_tournament", {});
  }

  async resetAll() {
    throw new StoreError("Account progress can't be reset from the game.");
  }
}

/* ================================================================== active store */
let active = new LocalStore();

export const Profile = {
  get store() {
    return active;
  },
  get() {
    return active.view();
  },
  async useLocal() {
    active = new LocalStore();
    await active.init();
    return active;
  },
  async useCloud(user) {
    const s = new CloudStore(user);
    await s.init();
    active = s;
    return active;
  },
  activeBuild() {
    const v = active.view();
    return (v.builds.find((b) => b.id === v.activeId) || v.builds[0]);
  },
  owns(id) {
    return active.view().owned.has(id);
  },
};
