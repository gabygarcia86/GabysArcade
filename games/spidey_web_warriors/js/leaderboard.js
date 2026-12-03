/*
 * Online top 10, stored in Supabase and reached through its REST API with plain fetch.
 * The publishable key is meant to be public. The rules in leaderboard.sql decide what
 * visitors can do: read the board, and add a score only through a checked database
 * function (never edit or delete).
 *
 * A campaign score is the best score from every level (each capped at 150,000).
 * A game over also adds the points earned in the run that just ended.
 */
(function (SW) {
  "use strict";
  const API = "https://rhlwushiprnnivtksvlu.supabase.co/rest/v1";
  const PUBLISHABLE_KEY = "sb_publishable_6wecWNZ6eUBc2VDVNv0q9Q__GSboSQe";
  const TABLE = "spidey_web_warriors_scores";
  const SUBMIT_FN = "submit_spidey_web_warriors_score";
  const TIMEOUT_MS = 8000;
  const NAME_KEY = "spideyWebWarriors.playerName";
  const NAME_MAX = 16;
  const LEVEL_CAP = 150000; // matches leaderboard.sql

  function cleanName(raw) {
    const tidy = String(raw || "")
      .replace(/\s+/g, " ")
      .replace(/[\p{Cc}\p{Cf}]/gu, "")
      .trim();
    return Array.from(tidy).slice(0, NAME_MAX).join("").trim();
  }

  async function request(path, options = {}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await fetch(`${API}/${path}`, {
        ...options,
        signal: controller.signal,
        headers: { apikey: PUBLISHABLE_KEY, ...options.headers },
      });
      if (!response.ok) {
        const error = new Error(`Leaderboard request failed (${response.status})`);
        error.status = response.status;
        try {
          const body = await response.json();
          error.code = body && (body.message || body.hint || "");
        } catch (e) {
          /* no body */
        }
        throw error;
      }
      if (options.method === "POST") return null;
      return await response.json();
    } finally {
      clearTimeout(timeout);
    }
  }

  SW.Leaderboard = {
    NAME_MAX,
    LEVEL_CAP,
    cleanName,
    loadName() {
      try {
        return localStorage.getItem(NAME_KEY) || "";
      } catch (error) {
        return "";
      }
    },
    saveName(name) {
      try {
        localStorage.setItem(NAME_KEY, name);
      } catch (error) {
        // Storage is blocked; the player types their name again next time.
      }
    },

    // The campaign entry the leaderboard uses. runScore adds an unfinished run (game over).
    campaignEntry(runScore = 0) {
      const d = SW.Save.data;
      const symbols = d.levels.reduce((n, l) => n + l.symbols.filter(Boolean).length, 0);
      const cleared = d.levels.filter((l) => l.cleared).length;
      const best = d.levels.reduce((n, l) => n + Math.min(LEVEL_CAP, l.best), 0);
      return {
        score: Math.floor(best + Math.min(LEVEL_CAP, Math.max(0, runScore))),
        levels: cleared,
        symbols: Math.min(symbols, 3 * Math.min(20, cleared + 1)),
        spideyLevel: d.spidey.level,
        outfit: d.spidey.outfit,
        finished: !!d.campaign.finished && cleared === 20,
      };
    },

    // Highest first. On a tie the earlier score ranks higher.
    async top(limit = 10) {
      const rows = await request(`${TABLE}?select=nickname,score,levels_cleared,symbols,spidey_level,outfit,finished&order=score.desc,created_at.asc,id.asc&limit=${limit}`);
      return rows.map((row) => ({
        name: String(row.nickname),
        score: Number(row.score) || 0,
        levels: Number(row.levels_cleared) || 0,
        symbols: Number(row.symbols) || 0,
        spideyLevel: Number(row.spidey_level) || 1,
        outfit: (SW.Outfits.OUTFITS[row.outfit] || SW.Outfits.OUTFITS[0]).name,
        finished: row.finished === true,
      }));
    },

    async submit({ name, score, levels, symbols, spideyLevel, outfit, finished }) {
      await request(`rpc/${SUBMIT_FN}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({
          p_nickname: cleanName(name),
          p_score: score,
          p_levels_cleared: levels,
          p_symbols: symbols,
          p_spidey_level: spideyLevel,
          p_outfit: outfit,
          p_finished: finished,
        }),
      });
    },

    explain(error) {
      const msg = String(error.code || "");
      if (/too many|slow down/i.test(msg)) return "Too many scores at once. Wait a minute and try again.";
      if (error.status === 404) return "The leaderboard isn't set up yet. Please try again later.";
      if (error.status === 400) return "That score or name was not accepted.";
      if (error.status === 401 || error.status === 403) return "The leaderboard refused the request. Please try again later.";
      if (error.status) return "The leaderboard had a problem. Please try again.";
      return "Can't reach the leaderboard. Check your connection and try again.";
    },
  };
})(window.SW);
