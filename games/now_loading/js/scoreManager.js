/*
 * The shared scoring rules. Each mini-game reports its own performance points; this adds the
 * same bonuses for every game so scores are comparable across all 50:
 *   completion, time left, accuracy, no mistakes (perfect) and a difficulty multiplier.
 */
export function scoreResult(game, meta, level = 1) {
  const lines = [];
  const base = Math.max(0, Math.round(game.score));
  lines.push(["Performance", base]);
  let total = base;
  const won = game.won;
  if (won) {
    lines.push(["Loading complete", 1000]);
    total += 1000;
  } else if (game.progressShown != null) {
    // partial credit for how far it loaded
    const part = Math.round(Math.max(0, Math.min(1, game.progressShown)) * 400);
    if (part > 0) {
      lines.push(["Partially loaded", part]);
      total += part;
    }
  }
  if (won && game.timeLimit && game.timeLeft > 0 && !game.survival) {
    const tb = Math.round((game.timeLeft / game.timeLimit) * 600);
    if (tb > 0) {
      lines.push(["Fast completion", tb]);
      total += tb;
    }
  }
  const acc = game.accuracy();
  if (acc !== null && won) {
    const ab = Math.round(acc * acc * 400);
    if (ab > 0) {
      lines.push([`Accuracy ${Math.round(acc * 100)}%`, ab]);
      total += ab;
    }
  }
  const perfect = won && game.mistakes === 0;
  if (perfect) {
    lines.push(["Perfect: no mistakes", 500]);
    total += 500;
  }
  const mult = 1 + (meta.diff - 1) * 0.1 + (level - 1) * 0.25;
  if (mult > 1.001) {
    const extra = Math.round(total * (mult - 1));
    lines.push([`Difficulty x${mult.toFixed(2)}`, extra]);
    total += extra;
  }
  return { total: Math.max(won ? 1 : 0, Math.round(total)), lines, perfect, accuracy: acc };
}

export function formatTime(sec) {
  sec = Math.max(0, sec);
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function formatLong(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  return h ? `${h}h ${m}m` : m ? `${m}m ${s}s` : `${s}s`;
}

export const fmt = (n) => Math.round(n).toLocaleString("en-US");
