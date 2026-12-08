/*
 * Progression numbers: rewards, levels, starting gold. The SQL functions in
 * supabase/migrations mirror these (rise_of_empires_level and
 * rise_of_empires_reward); change both together.
 *
 * Gold is fictional in-game currency: it has no real-world value, can't be bought,
 * withdrawn, exchanged or transferred, and matches never cost real money.
 */
export const STARTING_GOLD = 300;

/** Online match rewards (issued only by the server). */
export const ONLINE_REWARDS = Object.freeze({
  win: { gold: 100, xp: 120 },
  loss: { gold: 50, xp: 60 },
  draw: { gold: 50, xp: 80 },
  perKill: { xp: 5 },
});

/** Single-player rewards are smaller than online ones to discourage farming the AI. */
export const SOLO_REWARDS = Object.freeze({
  easy: { win: 40, loss: 20, xpWin: 50, xpLoss: 25 },
  normal: { win: 60, loss: 30, xpWin: 70, xpLoss: 35 },
  hard: { win: 80, loss: 40, xpWin: 90, xpLoss: 45 },
  expert: { win: 100, loss: 50, xpWin: 110, xpLoss: 55 },
});
/** Solo matches shorter than this, or with fewer turns, pay nothing. */
export const SOLO_MIN_SECONDS = 90;
export const SOLO_MIN_TURNS = 6;
/** Rewarded solo matches per rolling 24 hours (accounts and guests alike). */
export const SOLO_DAILY_CAP = 15;

export function levelForXp(xp) {
  return Math.min(99, 1 + Math.floor(Math.sqrt(Math.max(0, xp) / 100)));
}

export function xpForLevel(level) {
  return 100 * (level - 1) * (level - 1);
}

export function levelProgress(xp) {
  const lvl = levelForXp(xp);
  const a = xpForLevel(lvl), b = xpForLevel(lvl + 1);
  return { level: lvl, into: xp - a, need: b - a, pct: (xp - a) / Math.max(1, b - a) };
}

export function factionLevelForXp(xp) {
  return Math.min(20, 1 + Math.floor(Math.max(0, xp) / 250));
}

export const AVATARS = Object.freeze([
  "crown", "helm", "shield", "sword", "bow", "dragon", "skull", "tree", "hammer", "sun", "wolf", "star",
]);

export const DIFFICULTIES = Object.freeze([
  { id: "easy", name: "Easy", desc: "A raw recruit. Makes plenty of mistakes." },
  { id: "normal", name: "Normal", desc: "A capable captain who attacks sensibly." },
  { id: "hard", name: "Hard", desc: "A cunning general who protects its units and focuses fire." },
  { id: "expert", name: "Expert", desc: "A master tactician who plans around your best reply." },
]);
