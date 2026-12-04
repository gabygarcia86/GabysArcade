/*
 * Online top 10 boards (one for Arcade, one for Endless), stored in Supabase and reached
 * through its REST API with plain fetch. The publishable key is meant to be public: the
 * rules in leaderboard.sql only let visitors read the boards and add a score through a
 * checked database function (never edit or delete).
 */
(function (M) {
  "use strict";
  const API = "https://rhlwushiprnnivtksvlu.supabase.co/rest/v1";
  const PUBLISHABLE_KEY = "sb_publishable_6wecWNZ6eUBc2VDVNv0q9Q__GSboSQe";
  const TABLE = "man_vs_machine_scores";
  const SUBMIT_FN = "submit_man_vs_machine_score";
  const TIMEOUT_MS = 8000;
  const NAME_KEY = "manVsMachines.playerName";
  const NAME_MAX = 16;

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

  M.Leaderboard = {
    NAME_MAX,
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

    // Highest first. On a tie the earlier score ranks higher.
    async top(mode, limit = 10) {
      const rows = await request(`${TABLE}?select=nickname,score,level,kills,bosses,time_seconds,victory&mode=eq.${mode === "endless" ? "endless" : "arcade"}&order=score.desc,created_at.asc,id.asc&limit=${limit}`);
      return rows.map((row) => ({
        name: String(row.nickname),
        score: Number(row.score) || 0,
        level: Number(row.level) || 1,
        kills: Number(row.kills) || 0,
        bosses: Number(row.bosses) || 0,
        time: Number(row.time_seconds) || 0,
        victory: row.victory === true,
      }));
    },

    async submit({ name, mode, score, level, kills, bosses, time, victory }) {
      await request(`rpc/${SUBMIT_FN}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({
          p_nickname: cleanName(name),
          p_mode: mode,
          p_score: Math.max(0, Math.floor(score)),
          p_level: Math.max(1, Math.floor(level)),
          p_kills: Math.max(0, Math.floor(kills)),
          p_bosses: Math.max(0, Math.floor(bosses)),
          p_time_seconds: Math.max(0, Math.floor(time)),
          p_victory: !!victory,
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
})(window.MVM);
