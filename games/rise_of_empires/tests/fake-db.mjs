// In-memory stand-in for the database used by the Edge Function (server.js), for tests
// in Node and in the browser. It mimics the SQL functions' behaviour closely enough to
// exercise the server's logic; the real SQL is checked separately.
export function fakeDb({ now = () => Date.now() } = {}) {
  const iso = (t = now()) => new Date(t).toISOString();
  let uuidN = 0;
  const uuid = () => `00000000-0000-4000-8000-${String(++uuidN).padStart(12, "0")}`;
  const db = { matches: [], players: [], state: new Map(), events: [], solo: [], queue: [], completed: 0, owned: new Map() };
  const card = (uid) => ({ name: "P" + uid.slice(-2), avatar: "crown", level: 1 });
  const addPlayer = (match_id, uid, side, extra = {}) => db.players.push({
    match_id, player_id: uid, side, display_name: card(uid).name, avatar_url: "crown", level: 1, faction_id: null, army_configuration: null,
    lobby_ready: false, deployment_ready: false, last_seen: iso(), result: null, reward_amount: 0, xp_awarded: 0, reward_note: null, ...extra,
  });
  const newMatch = (o) => {
    const m = { id: uuid(), match_code: null, match_type: "private", status: "lobby", player_one_id: null, player_two_id: null, active_player_id: null,
      winner_id: null, map_id: "royal_courtyard", board_state: null, current_turn: 0, end_reason: null, turn_deadline: null, deploy_deadline: null,
      draw_offer_by: null, version: 0, created_at: iso(), updated_at: iso(), ...o };
    db.matches.push(m);
    return m;
  };
  const rpcs = {
    rise_of_empires_owned_units: ({ p_uid }) => [...(db.owned.get(p_uid) || [])],
    rise_of_empires_unlock_unit: ({ p_uid, p_unit }) => { db.owned.set(p_uid, new Set([...(db.owned.get(p_uid) || []), p_unit])); return { gold: 0, unit: p_unit }; },
    rise_of_empires_create_private: ({ p_uid }) => {
      const m = newMatch({ match_code: "ABC234", player_one_id: p_uid });
      addPlayer(m.id, p_uid, 0);
      return { match_id: m.id, code: m.match_code };
    },
    rise_of_empires_join_private: ({ p_uid, p_code }) => {
      const m = db.matches.find((x) => x.match_code === p_code && x.status === "lobby");
      if (!m) throw new Error("ROE: No open room has that code. Check it and try again.");
      if (m.player_two_id && m.player_two_id !== p_uid) throw new Error("ROE: That room is already full.");
      m.player_two_id = p_uid;
      addPlayer(m.id, p_uid, 1);
      return { match_id: m.id, code: p_code };
    },
    rise_of_empires_enqueue: ({ p_uid, p_faction, p_army, p_map }) => {
      db.queue = db.queue.filter((q) => q.player_id !== p_uid);
      const other = db.queue.find((q) => !q.match_id);
      if (other) {
        const m = newMatch({ match_type: "public", status: "deploy", player_one_id: other.player_id, player_two_id: p_uid, map_id: p_map, deploy_deadline: iso(now() + 200000) });
        addPlayer(m.id, other.player_id, 0, { faction_id: other.faction, army_configuration: other.army, lobby_ready: true });
        addPlayer(m.id, p_uid, 1, { faction_id: p_faction, army_configuration: p_army, lobby_ready: true });
        other.match_id = m.id;
        return { match_id: m.id };
      }
      db.queue.push({ player_id: p_uid, faction: p_faction, army: p_army, match_id: null });
      return { match_id: null };
    },
    rise_of_empires_queue_status: ({ p_uid }) => {
      const q = db.queue.find((x) => x.player_id === p_uid);
      if (!q) return { queued: false, match_id: null };
      if (q.match_id) db.queue = db.queue.filter((x) => x !== q);
      return { queued: true, match_id: q.match_id };
    },
    rise_of_empires_leave_all: ({ p_uid }) => { db.queue = db.queue.filter((q) => q.player_id !== p_uid); return null; },
    rise_of_empires_complete_match: ({ p_match, p_winner, p_reason, p_turn }) => {
      const m = db.matches.find((x) => x.id === p_match);
      if (m.status !== "completed") { m.status = "completed"; m.winner_id = p_winner; m.end_reason = p_reason; m.current_turn = p_turn; db.completed++; }
      const out = {};
      for (const p of db.players.filter((x) => x.match_id === p_match)) {
        p.result = !m.winner_id ? "draw" : m.winner_id === p.player_id ? "win" : "loss";
        p.reward_amount = p.result === "win" ? 100 : 50;
        p.xp_awarded = p.result === "win" ? 120 : p.result === "loss" ? 60 : 80;
        out[p.player_id] = { result: p.result, gold: p.reward_amount, xp: p.xp_awarded };
      }
      return out;
    },
    rise_of_empires_award_solo: ({ p_solo, p_result, p_turns }) => {
      const s = db.solo.find((x) => x.id === p_solo);
      if (s.status === "completed") return { result: s.result, gold: s.reward_gold, repeat: true };
      s.status = "completed"; s.result = p_result; s.turns = p_turns; s.reward_gold = p_result === "win" ? 60 : 30;
      return { result: p_result, gold: s.reward_gold };
    },
  };
  const dal = {
    async rpc(name, args) { if (!rpcs[name]) throw new Error("no rpc " + name); return structuredClone(rpcs[name](args)); },
    async ownedUnits(uid) { return [...(db.owned.get(uid) || [])]; },
    async getMatch(id) { const m = db.matches.find((x) => x.id === id); return m ? structuredClone(m) : null; },
    async getPlayers(id) { return structuredClone(db.players.filter((x) => x.match_id === id)); },
    async updateMatch(id, patch, expect) {
      const m = db.matches.find((x) => x.id === id);
      if (!m || (expect && m.status !== expect)) return false;
      Object.assign(m, structuredClone(patch));
      return true;
    },
    async updatePlayer(id, side, patch) { const p = db.players.find((x) => x.match_id === id && x.side === side); if (p) Object.assign(p, structuredClone(patch)); },
    async getState(id) { const r = db.state.get(id); return r ? structuredClone(r) : null; },
    async insertState(id, state) { if (!db.state.has(id)) db.state.set(id, { state: structuredClone(state), version: 0 }); },
    async saveState(id, state, expected) {
      const r = db.state.get(id);
      if (!r || r.version !== expected) return false;
      db.state.set(id, { state: structuredClone(state), version: expected + 1 });
      return true;
    },
    async insertEvent(row) { db.events.push(row); },
    async insertSolo(row) { const s = { id: uuid(), status: "active", ...structuredClone(row) }; db.solo.push(s); return s.id; },
    async getSolo(id) { const s = db.solo.find((x) => x.id === id); return s ? structuredClone(s) : null; },
  };
  return { db, dal };
}

