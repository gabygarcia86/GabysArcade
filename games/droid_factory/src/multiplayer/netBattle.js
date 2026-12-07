/*
 * NetDriver: plugs an online match into the Battle controller.
 *
 * Authority: the droid-factory Edge Function owns the match simulation. This browser
 *   - moves its own droid immediately (client-side prediction) and reports timestamped
 *     movement samples, which the server checks for speed and collisions;
 *   - reports trigger pulls / reloads / abilities with the aim direction; the server
 *     decides whether each is allowed (ammo, cooldown, energy) and what it hits;
 *   - shows the opponent from their broadcast poses, ~130 ms in the past, interpolated;
 *   - shows damage, health and every effect from the server's events.
 * Nothing this browser sends can set health, damage, results or rewards.
 */
import { MatchSim, weaponDef, weaponRuntime } from "../rules/sim.js";
import { callServer, currentUser } from "../supabase/client.js";
import { MatchChannel } from "./net.js";
import { audio, WEAPON_SOUND } from "../audio/audio.js";

const POSE_HZ = 15;
const TICK_MS = 200;
const INTERP_MS = 130;

export class NetDriver {
  /** sync: the Edge Function's "sync" reply. me: 0 host, 1 guest. */
  constructor(matchId, me, sync) {
    this.id = matchId;
    this.me = me;
    this.foeI = me === 0 ? 1 : 0;
    this.offset = sync.now - performance.now();
    this.bestRtt = 1e9;
    this.mirror = new MatchSim({ arenaId: sync.arenaId, t: 0, f: sync.fighters, p: [], m: [], ev: [], duration: sync.duration, over: false, winner: null, reason: "" });
    this.state = this.mirror.s;
    this.ack = sync.seq || 0;
    this.seen = new Set();
    this.queue = [];
    this.samples = [];
    this.actions = [];
    this.remote = [];
    this.inflight = false;
    this.lastTick = 0;
    this.lastPose = 0;
    this.over = false;
    this.result = null;
    this.rewards = null;
    this.keyN = 0;
    this.lastHeard = performance.now();
    this.uid = currentUser() && currentUser().id;
  }

  attach(battle) {
    this.b = battle;
    this.ch = new MatchChannel(this.id);
    this.ch.on("pose", (p) => {
      this.remote.push(p);
      if (this.remote.length > 40) this.remote.shift();
      this.lastHeard = performance.now();
    });
    this.ch.on("state", (p) => this.apply(p, false));
    this.ch.open().catch(() => {});
    this.pending = setInterval(() => this.flush(), TICK_MS);
  }

  now() {
    return performance.now() + this.offset;
  }

  fighter(i) { return this.state.f[i]; }
  weaponStatus(i, slot, t) { return this.mirror.weaponStatus(i, slot, t); }
  speedMult(i, t) { return this.mirror.speedMult(i, t); }
  isOver() { return this.over; }
  winner() { return this.state.winner; }
  reason() { return this.state.reason; }

  setBoost(on) {
    this.boost = !!on;
    const f = this.state.f[this.me];
    if (f) f.boost = this.boost && f.en > 2;
  }

  trigger(slot, t, aim) {
    const f = this.state.f[this.me];
    const ws = f && f.w[slot];
    if (!ws) return false;
    const st = this.mirror.weaponStatus(this.me, slot, t);
    if (!st || !st.ready) return false;
    // predict ammo and cooldown so the HUD and fire rate feel instant
    const def = weaponDef(ws.id);
    const rt = weaponRuntime(def, f.st, f, t);
    ws.ammo = Math.max(0, (ws.reloadAt && t >= ws.reloadAt ? def.mag : ws.ammo) - 1);
    if (ws.reloadAt && t >= ws.reloadAt) ws.reloadAt = 0;
    ws.next = Math.max(t, ws.next) + rt.interval;
    f.en = Math.max(0, f.en - def.energy);
    if (ws.ammo <= 0) ws.reloadAt = t + rt.reloadMs;
    this.actions.push({ t: Math.round(t), a: "fire", slot, yaw: +aim.yaw.toFixed(4), dist: +aim.dist.toFixed(2), key: ++this.keyN });
    this.flushSoon();
    return true;
  }

  predictShot(slot, wid) {
    const snd = WEAPON_SOUND[wid];
    if (snd) audio.play(snd, { vol: 0.8, gap: 0.025 });
    if (this.b) this.b.rigs[this.me].fired(slot);
  }

  predictSpecial() {
    audio.play("special", { vol: 0.7 });
  }

  reload(slot, t) {
    const f = this.state.f[this.me];
    const ws = f && f.w[slot];
    if (!ws) return false;
    const def = weaponDef(ws.id);
    if (ws.reloadAt && t < ws.reloadAt) return false;
    if (ws.ammo >= def.mag) return false;
    ws.reloadAt = t + weaponRuntime(def, f.st, f, t).reloadMs;
    this.actions.push({ t: Math.round(t), a: "reload", slot });
    this.flushSoon();
    return true;
  }

  special(t) {
    const f = this.state.f[this.me];
    if (!f || t < f.spReady || t < 0) return false;
    this.actions.push({ t: Math.round(t), a: "special" });
    this.flushSoon();
    return true;
  }

  flushSoon() {
    if (performance.now() - this.lastTick > 90) this.flush();
  }

  async flush() {
    if (this.inflight || this.closed) return;
    if (this.over && !this.actions.length) return;
    const samples = this.samples.splice(0);
    const actions = this.actions.splice(0);
    this.inflight = true;
    this.lastTick = performance.now();
    const sent = performance.now();
    try {
      const res = await callServer("tick", { match: this.id, samples, actions, ack: this.ack });
      const rtt = performance.now() - sent;
      if (res && typeof res.now === "number") {
        // keep the clock estimate from the fastest round trips
        if (rtt < this.bestRtt * 1.3) {
          const est = res.now + rtt / 2 - performance.now();
          this.offset = this.bestRtt === 1e9 ? est : this.offset * 0.7 + est * 0.3;
          this.bestRtt = Math.min(this.bestRtt * 1.05, rtt);
        }
      }
      this.apply(res, true);
      this.netError = 0;
    } catch (e) {
      // put actions back so a brief hiccup doesn't drop them
      this.actions.unshift(...actions.filter((a) => this.now() - a.t < 600));
      this.netError = (this.netError || 0) + 1;
      if (this.netError === 6 && this.b) this.b.hud.message("CONNECTION UNSTABLE", "Trying to reach the server…", 1500);
      if (e && (e.code === "not_in_match" || e.code === "match_over")) this.over = true;
    } finally {
      this.inflight = false;
    }
  }

  apply(p, mine) {
    if (!p) return;
    for (const e of p.events || []) {
      if (this.seen.has(e.seq)) continue;
      this.seen.add(e.seq);
      if (e.seq > this.ack) this.ack = e.seq;
      this.queue.push(e);
    }
    if (this.seen.size > 2000) this.seen = new Set([...this.seen].slice(-800));
    if (p.fighters) {
      p.fighters.forEach((sf, i) => {
        const cur = this.state.f[i];
        if (!cur) return;
        const keepW = i === this.me ? cur.w : null;
        Object.assign(cur, sf);
        if (keepW && sf.w) {
          // don't let an older snapshot undo a shot we just predicted
          sf.w.forEach((w, slot) => {
            const k = keepW[slot];
            if (!w || !k) return;
            if (k.next > w.next && k.next - w.next < 1500) { w.next = k.next; w.ammo = Math.min(w.ammo, k.ammo); }
          });
          cur.w = sf.w;
        }
      });
      if (mine && p.corrected && this.b) {
        const m = this.b.mv[this.me];
        const f = this.state.f[this.me];
        m.x = f.x; m.z = f.z;
      }
    }
    if (p.over && !this.over) {
      this.state.over = true;
      this.state.winner = p.winner;
      this.state.reason = p.reason;
      this.over = true;
    }
    if (p.rewards) this.rewards = p.rewards;
  }

  /** Called every frame by the Battle. */
  step(dt, t) {
    const b = this.b;
    const now = performance.now();
    const m = b.mv[this.me];
    if (now - this.lastPose > 1000 / POSE_HZ) {
      this.lastPose = now;
      const pose = { u: this.uid, t: Math.round(t), x: +m.x.toFixed(3), z: +m.z.toFixed(3), yaw: +m.yaw.toFixed(3), vx: +m.vx.toFixed(2), vz: +m.vz.toFixed(2), s: +m.speed.toFixed(2), b: this.boost ? 1 : 0, a: +b.aimYaw.toFixed(3) };
      this.ch && this.ch.sendPose(pose);
      this.samples.push([pose.t, pose.x, pose.z, pose.yaw, pose.b]);
      if (this.samples.length > 30) this.samples.splice(0, this.samples.length - 30);
    }
    // opponent: interpolate the broadcast poses
    const o = b.mv[this.foeI];
    const rt = t - INTERP_MS;
    const R = this.remote;
    let placed = false;
    if (R.length) {
      let i = R.length - 1;
      while (i > 0 && R[i - 1].t > rt) i--;
      const a = R[i - 1], c = R[i];
      if (a && c && c.t !== a.t && rt >= a.t && rt <= c.t) {
        const k = (rt - a.t) / (c.t - a.t);
        o.x = a.x + (c.x - a.x) * k;
        o.z = a.z + (c.z - a.z) * k;
        o.yaw = a.yaw + angleLerp(a.yaw, c.yaw) * k;
        placed = true;
      } else {
        const last = R[R.length - 1];
        const ex = Math.min(0.25, Math.max(0, (rt - last.t) / 1000));
        o.x = last.x + (last.vx || 0) * ex;
        o.z = last.z + (last.vz || 0) * ex;
        o.yaw = last.yaw;
        placed = true;
      }
      const last = R[R.length - 1];
      o.speed = last.s || 0;
      o.vx = last.vx || 0;
      o.vz = last.vz || 0;
    }
    if (!placed || performance.now() - this.lastHeard > 1500) {
      // fall back to the server's last known position
      const f = this.state.f[this.foeI];
      if (f) {
        o.x += (f.x - o.x) * Math.min(1, dt * 8);
        o.z += (f.z - o.z) * Math.min(1, dt * 8);
        o.yaw = f.yaw;
      }
    }
    // local energy drain/regen prediction between snapshots
    const f = this.state.f[this.me];
    if (f && f.alive && t > 0) {
      if (this.boost && f.en > 0) f.en = Math.max(0, f.en - 26 * dt);
      else if (t >= f.regenBlock) f.en = Math.min(f.men, f.en + f.st.regen * dt);
    }
    const out = this.queue.sort((a, c) => a.seq - c.seq);
    this.queue = [];
    return out;
  }

  async forfeit() {
    try {
      const res = await callServer("forfeit", { match: this.id });
      this.apply(res, true);
    } catch (e) {
      this.over = true;
      this.state.over = true;
      this.state.winner = this.foeI;
      this.state.reason = "forfeit";
    }
  }

  dispose() {
    this.closed = true;
    clearInterval(this.pending);
    if (this.ch) this.ch.close();
  }
}

function angleLerp(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
