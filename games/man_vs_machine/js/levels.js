/*
 * Levels: arena generation (eight seeded layouts plus a boss arena), hazard placement,
 * the pathfinding flow field, level configuration for arcade and endless, and the wave
 * director that warps robots in.
 */
(function (M) {
  "use strict";
  const T = M.TILE;

  /* ---------- arena generation ---------- */
  function newArena(w, h, seed) {
    return {
      w, h, seed,
      solid: new Uint8Array(w * h),
      obst: new Array(w * h).fill(null),
      ground: new Array(w * h).fill(null),
      conv: new Array(w * h).fill(null),
      vents: [],
      mines: [],
      spawns: [],
    };
  }
  const idx = (a, x, y) => y * a.w + x;
  function setSolid(a, x, y, v = 1) {
    if (x < 0 || y < 0 || x >= a.w || y >= a.h) return;
    a.solid[idx(a, x, y)] = v;
  }
  function rect(a, x0, y0, x1, y1, v = 1) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) setSolid(a, x, y, v);
  }
  function clearCenter(a, r) {
    const cx = Math.floor(a.w / 2), cy = Math.floor(a.h / 2);
    rect(a, cx - r, cy - r, cx + r, cy + r, 0);
  }

  const LAYOUT = {
    open(rng) {
      const a = newArena(24, 24, rng.seed);
      const n = rng.int(7, 11);
      for (let i = 0; i < n; i++) {
        const x = rng.int(3, 20), y = rng.int(3, 20);
        setSolid(a, x, y);
        if (rng.chance(0.4)) setSolid(a, x + 1, y);
      }
      return a;
    },
    corridors(rng) {
      const a = newArena(30, 20, rng.seed);
      for (const y of [6, 13]) {
        for (let x = 3; x < 27; x++) setSolid(a, x, y);
        const gaps = rng.int(2, 3);
        for (let g = 0; g < gaps; g++) {
          const gx = rng.int(4 + g * 8, 9 + g * 8);
          rect(a, gx, y, gx + 2, y, 0);
        }
      }
      for (let i = 0; i < 6; i++) setSolid(a, rng.int(3, 26), rng.pick([3, 9, 10, 16]));
      return a;
    },
    sections(rng) {
      const a = newArena(26, 26, rng.seed);
      for (let i = 2; i < 24; i++) { setSolid(a, 13, i); setSolid(a, i, 13); }
      for (const [x0, y0, horiz] of [[13, rng.int(4, 8), false], [13, rng.int(17, 21), false], [rng.int(4, 8), 13, true], [rng.int(17, 21), 13, true]]) {
        if (horiz) rect(a, x0, y0, x0 + 2, y0, 0);
        else rect(a, x0, y0, x0, y0 + 2, 0);
      }
      rect(a, 12, 12, 14, 14, 0);
      for (let i = 0; i < 8; i++) setSolid(a, rng.int(3, 22), rng.int(3, 22));
      clearCenter(a, 1);
      return a;
    },
    central(rng) {
      const a = newArena(24, 24, rng.seed);
      const cx = 12, cy = 12;
      const n = 10;
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * M.TAU;
        if (i % 3 === 0) continue;
        setSolid(a, Math.round(cx + Math.cos(ang) * 6), Math.round(cy + Math.sin(ang) * 6));
      }
      for (let i = 0; i < 6; i++) {
        const ang = rng.range(0, M.TAU), r = rng.range(9, 10);
        setSolid(a, Math.round(cx + Math.cos(ang) * r), Math.round(cy + Math.sin(ang) * r));
      }
      return a;
    },
    obstacles(rng) {
      const a = newArena(24, 24, rng.seed);
      for (let y = 2; y < 22; y++) for (let x = 2; x < 22; x++) if (rng.chance(0.13)) setSolid(a, x, y);
      clearCenter(a, 2);
      return a;
    },
    yard(rng) {
      const a = newArena(30, 30, rng.seed);
      const n = rng.int(7, 10);
      for (let i = 0; i < n; i++) {
        const x = rng.int(3, 24), y = rng.int(3, 24), w = rng.int(1, 3), h = rng.int(1, 2);
        rect(a, x, y, x + w - 1, y + h - 1);
      }
      clearCenter(a, 2);
      return a;
    },
    cross(rng) {
      const a = newArena(26, 26, rng.seed);
      const k = 8;
      rect(a, 1, 1, k, k);
      rect(a, 26 - k - 1, 1, 24, k);
      rect(a, 1, 26 - k - 1, k, 24);
      rect(a, 26 - k - 1, 26 - k - 1, 24, 24);
      for (let i = 0; i < 6; i++) setSolid(a, rng.int(k + 2, 26 - k - 3), rng.int(3, 22));
      clearCenter(a, 1);
      return a;
    },
    rings(rng) {
      const a = newArena(28, 28, rng.seed);
      const cx = 14, cy = 14;
      for (const r of [5, 10]) {
        const steps = r * 8;
        const gapA = rng.range(0, M.TAU);
        for (let i = 0; i < steps; i++) {
          const ang = (i / steps) * M.TAU;
          const da = Math.abs(M.wrapAngle(ang - gapA)), db = Math.abs(M.wrapAngle(ang - gapA - Math.PI));
          if (da < 0.45 || db < 0.45) continue;
          setSolid(a, Math.round(cx + Math.cos(ang) * r), Math.round(cy + Math.sin(ang) * r));
        }
      }
      clearCenter(a, 2);
      return a;
    },
    boss(rng) {
      const a = newArena(26, 26, rng.seed);
      for (const [x, y] of [[6, 6], [19, 6], [6, 19], [19, 19]]) { setSolid(a, x, y); if (rng.chance(0.5)) setSolid(a, x + 1, y); }
      return a;
    },
  };

  function finishArena(a, stage, rng) {
    // perimeter walls
    for (let x = 0; x < a.w; x++) { setSolid(a, x, 0); setSolid(a, x, a.h - 1); }
    for (let y = 0; y < a.h; y++) { setSolid(a, 0, y); setSolid(a, a.w - 1, y); }
    clearCenter(a, 1);
    // fill unreachable pockets so nothing spawns where it can't reach the fight
    const seen = new Uint8Array(a.w * a.h);
    const cx = Math.floor(a.w / 2), cy = Math.floor(a.h / 2);
    const q = [idx(a, cx, cy)];
    seen[q[0]] = 1;
    while (q.length) {
      const i = q.pop();
      const x = i % a.w, y = (i / a.w) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= a.w || ny >= a.h) continue;
        const j = idx(a, nx, ny);
        if (seen[j] || a.solid[j]) continue;
        seen[j] = 1;
        q.push(j);
      }
    }
    for (let i = 0; i < a.solid.length; i++) if (!seen[i]) a.solid[i] = 1;
    // scenery sprite per solid tile
    const kinds = stage.obstacles;
    for (let y = 0; y < a.h; y++) {
      for (let x = 0; x < a.w; x++) {
        const i = idx(a, x, y);
        if (!a.solid[i]) continue;
        const edge = x === 0 || y === 0 || x === a.w - 1 || y === a.h - 1;
        if (edge) a.obst[i] = { wall: true, front: x === a.w - 1 || y === a.h - 1 };
        else {
          const k = rng.next() < 0.55 ? kinds[rng.int(0, 1)] : kinds[rng.int(2, kinds.length - 1)];
          a.obst[i] = { kind: k, variant: rng.int(0, 2) };
        }
      }
    }
    // spawn points: open tiles near the outer edge
    for (let y = 1; y < a.h - 1; y++) {
      for (let x = 1; x < a.w - 1; x++) {
        if (a.solid[idx(a, x, y)]) continue;
        const nearEdge = x <= 3 || y <= 3 || x >= a.w - 4 || y >= a.h - 4;
        if (nearEdge) a.spawns.push([(x + 0.5) * T, (y + 0.5) * T]);
      }
    }
    a.center = [(cx + 0.5) * T, (cy + 0.5) * T];
    a.flow = new Int16Array(a.w * a.h);
    return a;
  }

  /* ---------- hazards ---------- */
  function placeHazards(a, list, rng, level) {
    const open = (x, y) => x > 1 && y > 1 && x < a.w - 2 && y < a.h - 2 && !a.solid[idx(a, x, y)];
    const cx = Math.floor(a.w / 2), cy = Math.floor(a.h / 2);
    const nearCenter = (x, y) => Math.abs(x - cx) <= 2 && Math.abs(y - cy) <= 2;
    const patch = (type, count, minS, maxS) => {
      for (let i = 0; i < count; i++) {
        const x0 = rng.int(2, a.w - 3), y0 = rng.int(2, a.h - 3);
        const w = rng.int(minS, maxS), h = rng.int(minS, maxS);
        for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
          if (open(x, y) && !nearCenter(x, y) && rng.chance(0.85)) a.ground[idx(a, x, y)] = type;
        }
      }
    };
    const out = { strikes: null, lines: null, wind: false, electric: false };
    for (const h of list) {
      switch (h) {
        case "fire": patch("fire", rng.int(3, 5), 1, 2); break;
        case "toxic": patch("toxic", rng.int(3, 5), 1, 3); break;
        case "plasma": patch("plasma", rng.int(3, 5), 1, 2); break;
        case "quicksand": patch("quicksand", rng.int(3, 5), 2, 3); break;
        case "ice": patch("ice", rng.int(3, 5), 2, 4); break;
        case "oil": patch("oil", rng.int(3, 5), 2, 3); break;
        case "electric": patch("electric", rng.int(3, 5), 2, 3); out.electric = true; break;
        case "conveyor": {
          const n = rng.int(2, 3);
          for (let i = 0; i < n; i++) {
            const horiz = rng.chance(0.5);
            const len = rng.int(5, 9);
            const dir = rng.chance(0.5) ? 1 : -1;
            const x0 = rng.int(2, a.w - 3 - (horiz ? len : 0)), y0 = rng.int(2, a.h - 3 - (horiz ? 0 : len));
            for (let k = 0; k < len; k++) for (let w = 0; w < 2; w++) {
              const x = horiz ? x0 + k : x0 + w, y = horiz ? y0 + w : y0 + k;
              if (!open(x, y) || nearCenter(x, y)) continue;
              a.ground[idx(a, x, y)] = "conveyor";
              a.conv[idx(a, x, y)] = horiz ? { x: dir, y: 0 } : { x: 0, y: dir };
            }
          }
          break;
        }
        case "vent": {
          const n = rng.int(4, 6);
          for (let i = 0; i < n; i++) {
            const x = rng.int(2, a.w - 3), y = rng.int(2, a.h - 3);
            if (open(x, y) && !nearCenter(x, y)) a.vents.push({ x: (x + 0.5) * T, y: (y + 0.5) * T, t: rng.range(1, 5) });
          }
          out.strikes = "vent";
          break;
        }
        case "mines": {
          const n = 6 + Math.min(10, Math.floor(level / 10));
          for (let i = 0; i < n; i++) {
            const x = rng.int(2, a.w - 3), y = rng.int(2, a.h - 3);
            if (open(x, y) && !nearCenter(x, y)) a.mines.push({ x: (x + 0.5) * T, y: (y + 0.5) * T, armed: 0, live: true });
          }
          break;
        }
        case "debris": case "icicle": case "crusher": case "artillery": case "orbital":
          out.strikes = h;
          break;
        case "barrier": case "firewall":
          out.lines = h;
          break;
        case "wind":
          out.wind = true;
          break;
      }
    }
    return out;
  }

  /* ---------- flow field (BFS from the player's tile) ---------- */
  function buildFlow(a, px, py) {
    const f = a.flow;
    f.fill(-1);
    const sx = M.clamp(Math.floor(px / T), 0, a.w - 1), sy = M.clamp(Math.floor(py / T), 0, a.h - 1);
    const q = new Int32Array(a.w * a.h);
    let head = 0, tail = 0;
    const s = idx(a, sx, sy);
    f[s] = 0;
    q[tail++] = s;
    while (head < tail) {
      const i = q[head++];
      const x = i % a.w, y = (i / a.w) | 0;
      const dv = f[i] + 1;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= a.w || ny >= a.h) continue;
          const j = idx(a, nx, ny);
          if (a.solid[j] || f[j] >= 0) continue;
          if (dx && dy && (a.solid[idx(a, x + dx, y)] || a.solid[idx(a, x, y + dy)])) continue;
          f[j] = dv;
          q[tail++] = j;
        }
      }
    }
  }
  function flowDir(a, x, y) {
    const tx = Math.floor(x / T), ty = Math.floor(y / T);
    if (tx < 0 || ty < 0 || tx >= a.w || ty >= a.h) return null;
    const cur = a.flow[idx(a, tx, ty)];
    let best = cur < 0 ? 1e9 : cur, bx = 0, by = 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = tx + dx, ny = ty + dy;
        if (nx < 0 || ny < 0 || nx >= a.w || ny >= a.h) continue;
        const v = a.flow[idx(a, nx, ny)];
        if (v < 0 || v >= best) continue;
        if (dx && dy && (a.solid[idx(a, tx + dx, ty)] || a.solid[idx(a, tx, ty + dy)])) continue;
        best = v; bx = dx; by = dy;
      }
    }
    if (!bx && !by) return null;
    // aim for the next tile's center so robots don't scrape corners
    const cx = (tx + bx + 0.5) * T, cy = (ty + by + 0.5) * T;
    const l = Math.hypot(cx - x, cy - y) || 1;
    return { x: (cx - x) / l, y: (cy - y) / l };
  }

  /* ---------- level configuration ---------- */
  function config(mode, L, runSeed) {
    const endless = mode === "endless";
    const stageIdx = Math.floor((L - 1) / 10) % 10;
    const stage = M.STAGES[stageIdx];
    const k = ((L - 1) % 10) + 1;
    const isBoss = k === 10;
    const seed = endless ? (runSeed * 31 + L * 7919) >>> 0 : L * 7919 + 13;
    const rng = M.RNG(seed);
    rng.seed = seed;
    const layout = isBoss ? "boss" : M.LAYOUTS[(L * 5 + stageIdx * 3 + (endless ? rng.int(0, 7) : 0)) % M.LAYOUTS.length];
    // enemy roster
    let roster = stage.roster.filter((r) => r[2] <= k || endless).map((r) => [r[0], r[1]]);
    if (endless && L > 10) {
      // random combinations: borrow robots from other stages
      for (let i = 0; i < 2 + Math.min(4, Math.floor(L / 20)); i++) {
        const st = M.STAGES[rng.int(0, 9)];
        const r = rng.pick(st.roster);
        roster.push([r[0], 4]);
      }
    } else if (stageIdx > 0) {
      const prev = M.STAGES[stageIdx - 1].roster;
      roster.push([rng.pick(prev)[0], 3]);
    }
    let hazards = [];
    if (endless) {
      const all = [];
      for (const st of M.STAGES) all.push(...st.hazards);
      if (rng.chance(0.75)) hazards.push(rng.pick(stage.hazards));
      if (L > 15 && rng.chance(0.4)) hazards.push(rng.pick(all));
    } else if (isBoss) {
      hazards = stage.hazards.slice(0, 1);
    } else {
      if (k >= 2 && k !== 4) hazards.push(stage.hazards[0]);
      if (k >= 5 && k % 2 === 1) hazards.push(stage.hazards[1]);
    }
    hazards = [...new Set(hazards)];
    const total = isBoss ? 0 : Math.round(14 + L * 0.55 + k * 1.2 + (endless ? Math.min(30, L * 0.1) : 0));
    const cfg = {
      mode, level: L, k, stageIdx, stage, isBoss, layout, seed, rng, hazards,
      bossKind: isBoss ? (endless ? M.BOSS_ORDER[rng.int(0, 9)] : stage.boss) : null,
      total,
      maxAlive: Math.min(42, 7 + Math.floor(L * 0.22) + Math.floor(k * 0.4)),
      spawnInterval: Math.max(0.3, 1.5 - L * 0.01),
      eliteChance: Math.min(0.28, 0.01 + L * 0.0022 + (stage.mod === "elite" ? 0.08 : 0)),
      roster,
    };
    return cfg;
  }

  function build(cfg) {
    const rng = M.RNG(cfg.seed + 1);
    rng.seed = cfg.seed;
    const a = LAYOUT[cfg.layout](rng);
    finishArena(a, cfg.stage, rng);
    a.hz = placeHazards(a, cfg.hazards, rng, cfg.level);
    return a;
  }

  /* ---------- wave director ---------- */
  class Director {
    constructor(G, cfg) {
      this.cfg = cfg;
      this.spawned = 0;
      this.killed = 0;
      this.timer = 1.4;
      this.done = false;
      this.weights = cfg.roster.reduce((s, r) => s + r[1], 0);
    }
    pickType() {
      let r = Math.random() * this.weights;
      for (const [t, w] of this.cfg.roster) {
        r -= w;
        if (r <= 0) return t;
      }
      return this.cfg.roster[0][0];
    }
    update(G, dt) {
      const cfg = this.cfg;
      if (this.lastKill === undefined) this.lastKill = G.levelTime;
      // Stragglers: if the last few robots are hiding out of sight, warp them into the fight.
      if (!cfg.isBoss && this.spawned >= cfg.total && G.levelTime - this.lastKill > 22) {
        const alive = G.enemies.filter((e) => !e.dead);
        if (alive.length && alive.length <= 3) {
          for (const e of alive) if (!e.los) M.Enemies.blink(G, e, 220, 340);
          this.lastKill = G.levelTime;
        }
      }
      if (cfg.isBoss || this.spawned >= cfg.total) return;
      this.timer -= dt;
      const alive = G.enemies.filter((e) => !e.summoned && !e.dead).length;
      if (this.timer > 0 || alive >= G.maxAlive) return;
      const type = this.pickType();
      const def = M.ENEMIES[type];
      let n = def.group ? def.group + Math.floor(G.level / 25) : 1 + (Math.random() < Math.min(0.6, G.level * 0.012) ? 1 : 0) + (G.level > 50 && Math.random() < 0.3 ? 1 : 0);
      n = Math.min(n, cfg.total - this.spawned);
      const pt = this.spawnPoint(G, type === "turret");
      for (let i = 0; i < n; i++) {
        const elite = !def.group && Math.random() < cfg.eliteChance;
        const ox = (Math.random() - 0.5) * 50, oy = (Math.random() - 0.5) * 50;
        G.spawnEnemy(type, pt[0] + (i ? ox : 0), pt[1] + (i ? oy : 0), { elite });
        this.spawned++;
      }
      M.Audio.play("warp");
      this.timer = cfg.spawnInterval * (0.6 + Math.random() * 0.8) * (n > 1 ? 1.3 : 1);
    }
    spawnPoint(G, mid) {
      const p = G.player;
      const a = G.arena;
      for (let k = 0; k < 30; k++) {
        let pt;
        if (mid) {
          const ang = Math.random() * M.TAU, d = 260 + Math.random() * 200;
          pt = [p.x + Math.cos(ang) * d, p.y + Math.sin(ang) * d];
          if (M.Collision.solidAt(a, pt[0], pt[1]) || M.Collision.solidAt(a, pt[0] + 16, pt[1]) || M.Collision.solidAt(a, pt[0] - 16, pt[1])) continue;
          if (pt[0] < T * 2 || pt[1] < T * 2 || pt[0] > (a.w - 2) * T || pt[1] > (a.h - 2) * T) continue;
          if (k < 25 && !M.Collision.lineClear(a, pt[0], pt[1], p.x, p.y)) continue;
        } else {
          pt = a.spawns[Math.floor(Math.random() * a.spawns.length)];
        }
        if (M.dist(pt[0], pt[1], p.x, p.y) > 330) return pt;
      }
      return a.spawns[Math.floor(Math.random() * a.spawns.length)] || a.center;
    }
    remaining() {
      return Math.max(0, this.cfg.total - this.killed);
    }
  }

  M.Levels = { config, build, buildFlow, flowDir, Director, LAYOUT };
})(window.MVM);
