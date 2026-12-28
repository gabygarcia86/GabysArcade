/*
 * A small language for building levels. All positions are tiles, y grows downwards.
 * Things that stand (enemies on foot, signs, checkpoints, springs ...) take the row of the
 * surface they stand on. Things that float (bytes, disks, fliers) take the row they are in.
 * build-maps.mjs turns the result into maps/world<n>/level_<nn>.json.
 */
export class Level {
  constructor(id, world, name, w, h, meta = {}) {
    Object.assign(this, { id, world, name, w, h, meta });
    this.rows = Array.from({ length: h }, () => Array(w).fill("."));
    this.objects = [];
    this.disks = 0;
  }
  put(x, y, ch) {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.rows[y][x] = ch;
    return this;
  }
  t(ch, x, y, w = 1, h = 1) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.put(x + i, y + j, ch);
    return this;
  }
  // Ground from row y down (h rows, or to the bottom), second material, one-way platform, hole
  g(x, y, w, h) { return this.t("#", x, y, w, h ?? this.h - y); }
  a(x, y, w, h = 1) { return this.t("%", x, y, w, h); }
  p(x, y, w) { return this.t("=", x, y, w); }
  e(x, y, w, h = 1) { return this.t(".", x, y, w, h); }
  // Steps: n steps of size (sw x sh) going up (dir -1) or down (dir 1), filled to the bottom
  steps(x, y, n, sw, sh, dir) {
    for (let k = 0; k < n; k++) this.g(x + k * sw, y + dir * sh * (k + 1), sw);
    return this;
  }
  pit(x, w, y, kind) { this.e(x, y, w, this.h - y); if (kind) this.pool(x, y + 2, w); return this; }
  pool(x, y, w, h) { h = h ?? this.h - y; this.t("~", x, y, w); return h > 1 ? this.t("w", x, y + 1, w, h - 1) : this; }
  spikes(x, y, w = 1) { return this.t("^", x, y - 1, w); }
  roofSpikes(x, y, w = 1) { return this.t("v", x, y, w); }
  // Ladder whose top step is at row y and which reaches down h rows
  ladder(x, y, h) { this.put(x, y, "T"); return this.t("L", x, y + 1, 1, h - 1); }
  o(t, x, y, more = {}) { this.objects.push({ t, x, y, ...more }); return this; }
  start(x, y) { this.meta.start = [x, y]; return this; }
  goal(x, y, more) { return this.o("goal", x, y, more); }
  cp(x, y) { return this.o("checkpoint", x, y); }
  sign(x, y, text) { return this.o("sign", x, y, { text }); }
  en(kind, x, y, more) { return this.o("enemy", x, y, { kind, ...more }); }
  ens(kind, list, more) { for (const [x, y] of list) this.en(kind, x, y, more); return this; }
  item(kind, x, y) { return this.o("item", x, y, { kind }); }
  c(x, y, n = 1, dx = 1, dy = 0) { for (let k = 0; k < n; k++) this.item("byte", x + k * dx, y + k * dy); return this; }
  arc(x, y, n, h) { for (let k = 0; k < n; k++) this.item("byte", x + k, +(y - Math.sin((k / (n - 1)) * Math.PI) * h).toFixed(2)); return this; }
  box(x, y, w, h) { for (let j = 0; j < h; j++) this.c(x, y + j, w); return this; }
  disk(x, y) { return this.o("disk", x, y, { n: this.disks++ }); }
  // Moving platforms
  mp(x, y, w, dx, dy, period = 240, phase = 0) { return this.o("platform", x, y, { w, dx, dy, period, phase }); }
  orbit(x, y, r, n, period = 480, dir = 1, w = 2) {
    for (let k = 0; k < n; k++) this.o("platform", x, y, { w, mode: "circle", r, period, dir, phase: Math.round((k * period) / n) });
    return this.o("platter", x + w / 2, y);
  }
  fall(x, y, n = 1, gap = 3) { for (let k = 0; k < n; k++) this.o("fall", x + k * gap, y); return this; }
  spring(x, y, power) { return this.o("spring", x, y - 1, power ? { power } : {}); }
  fan(x, y, h, power, group) { return this.o("fan", x, y - 1, { h, ...(power && { power }), ...(group && { group }) }); }
  stream(x, y, w, h, fx, fy = 0) { return this.o("stream", x, y, { w, h, fx, fy }); }
  zap(x, y, len, dir = "v", on = 80, off = 100, phase = 0) { return this.o("zap", x, y, { len, dir, on, off, phase }); }
  flame(x, y, on = 70, off = 110, phase = 0) { return this.o("flame", x, y, { on, off, phase }); }
  crusher(x, y, drop, period = 180, phase = 0) { return this.o("crusher", x, y, { drop, period, phase }); }
  sw(x, y, group) { return this.o("switch", x, y, { group }); }
  gate(x, y, h, group, need) { return this.o("gate", x, y, { h, group, ...(need && { need }) }); }
  // Doors in pairs. Kinds: door, bonus_door (secret exit), warp_door
  door(x, y, x2, y2, both = true) { this.o("door", x, y, { to: [x2, y2] }); return both ? this.o("door", x2, y2, { to: [x, y] }) : this; }
  exit(kind, x, y) { return this.o(kind, x, y); }
  secret(x, y, w, h) { return this.o("secret", x, y, { w, h }); }
  // A fight: entering the area closes the gates until the enemies are gone
  ambush(x, y, w, h, foes, gates = []) { return this.o("ambush", x, y, { w, h, foes: foes.map(([kind, ex, ey]) => ({ kind, x: ex, y: ey })), gates }); }
  purge(x, speed, end, more) { return this.o("purge", x, 0, { speed, end, ...more }); }
  // A hidden pocket: ground shell with a room inside
  room(x, y, w, h, ch = "#") { this.t(ch, x - 1, y - 1, w + 2, h + 2); return this.e(x, y, w, h); }
  json() {
    const { id, world, name, w, h, meta, objects } = this;
    return { id, world, name, w, h, ...meta, rows: this.rows.map((r) => r.join("")), objects };
  }
}
export const make = (id, world, name, w, h, meta, build) => { const l = new Level(id, world, name, w, h, meta); build(l); return l; };
