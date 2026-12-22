/* Funny rooms, part three: rooms that play tricks on your eyes, and a few that are just loud. */
import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { desk, sitter, chatty, frame } from "./common.js";
import { crowd } from "./kit.js";
import { boxGeo, cylGeo, mergeGeo, at, dressGeometry } from "../world/geometry.js";
import { canvasTexture, panel, posterTexture, signTexture } from "../core/signs.js";
import { instantiate, model } from "../core/assets.js";
import { look } from "../actors/actor.js";
import { pick, rand, clamp, damp, dampAngle } from "../core/util.js";

const G = (fn) => ({ build: fn });

/** A surface from a function: fn(a, b) with a and b from 0 to 1 gives [x, y, z, u, v]. */
function surface(nu, nv, fn) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [x, y, z, u, v] = fn(i / nu, j / nv); pos.push(x, y, z); uv.push(u, v); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const repeat = (t, s = true, v = true) => { if (s) t.wrapS = THREE.RepeatWrapping; if (v) t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };

// ---------- 28. The Ever-Smaller Room: a forced-perspective tunnel ----------
// The first part of the room is ordinary and has the doors. After that the walls lean in, the
// ceiling comes down and everything in it is built smaller and smaller, so the far end looks
// a mile away. It's 14 meters. You can walk in until the ceiling reaches your head.
const smaller_room = G((r) => {
  const Z0 = 3.4, Z1 = -r.hd + 0.02, L = Z0 - Z1, KEND = 0.1, A = (1 - KEND) / L, TILE = 1.5, COLS = 6, HW = r.hw - 0.01, HH = r.H, STOP = -2.4;
  const k = (z) => (z >= Z0 ? 1 : 1 - A * (Z0 - z)); // how big things are at this depth
  const V = (z) => (z >= Z0 ? (r.hd - z) / TILE : (r.hd - Z0) / TILE - Math.log(k(z)) / A / TILE); // tiles counted from the south wall, shrinking with k
  r.look({ floor: { tex: "carpet", color: "#3a3f4c" }, wall: { tex: "plaster", color: "#ece6d6", bands: [{ y0: 0, y1: 1, color: "#7a8fa3" }], rails: [[1, 0.05, 0.025, "#5b4630", "wood"]] }, skirt: "#3b3f46", ceil: { tex: "ceiling", color: "#f1efe8" } });
  r.mood = { ...r.mood, ambient: 0.62, env: 0.55, fog: 0.002 };
  // the floor, walls and ceiling are painted so that their pattern shrinks too
  const checker = repeat(r.own(canvasTexture(256, 256, (g) => { g.fillStyle = "#e9e3d3"; g.fillRect(0, 0, 256, 256); g.fillStyle = "#2c3140"; g.fillRect(0, 0, 128, 128); g.fillRect(128, 128, 128, 128); })));
  const paper = repeat(r.own(canvasTexture(256, 512, (g, w, h) => {
    const y = (m) => h - (m / HH) * h;
    g.fillStyle = "#ece6d6"; g.fillRect(0, 0, w, h); g.fillStyle = "#e0d7c2"; for (let x = 0; x < w; x += 64) g.fillRect(x + 10, 0, 18, h);
    g.fillStyle = "#d6cdb6"; g.fillRect(0, 0, w, y(HH - 0.1));
    g.fillStyle = "#7a8fa3"; g.fillRect(0, y(1), w, h - y(1)); g.fillStyle = "#5b4630"; g.fillRect(0, y(1.03), w, y(0.97) - y(1.03)); g.fillStyle = "#3b3f46"; g.fillRect(0, y(0.1), w, h);
  })), true, false);
  const tiles = repeat(r.own(canvasTexture(128, 128, (g) => { g.fillStyle = "#f1efe8"; g.fillRect(0, 0, 128, 128); g.strokeStyle = "#c4bfb0"; g.lineWidth = 6; g.strokeRect(0, 0, 128, 128); })));
  const mat = (map, rough = 0.85) => r.own(new THREE.MeshStandardMaterial({ map, roughness: rough, side: THREE.DoubleSide }));
  const NV = 90, zAll = (b) => r.hd - b * (r.hd - Z1), zIn = (b) => Z0 - b * L;
  r.mesh(surface(COLS, NV, (a, b) => { const z = zAll(b), w = HW * k(z); return [(a - 0.5) * 2 * w, 0.004, z, ((a - 0.5) * COLS) / 2, V(z) / 2]; }), 0, 0, 0, mat(checker, 0.4), false);
  r.mesh(surface(COLS, NV, (a, b) => { const z = zAll(b), w = HW * k(z); return [(a - 0.5) * 2 * w, HH * k(z) - 0.004, z, (a - 0.5) * COLS * 2, V(z) * 2]; }), 0, 0, 0, mat(tiles), false);
  for (const s of [-1, 1]) r.mesh(surface(NV, 1, (a, b) => { const z = zIn(a), q = k(z); return [s * HW * q, b * HH * q, z, V(z), b]; }), 0, 0, 0, mat(paper), false);
  r.mesh(surface(1, 1, (a, b) => [(a - 0.5) * 2 * HW * KEND, b * HH * KEND, Z1, ((a - 0.5) * 2 * HW) / TILE, b]), 0, 0, 0, mat(paper), false);
  // the walls you bump into, and a rope where the ceiling gets too low
  const NX = L / Math.hypot(L, HW * (1 - KEND)), NZ = (HW * (1 - KEND)) / Math.hypot(L, HW * (1 - KEND));
  for (const s of [-1, 1]) {
    const x0 = s * HW, x1 = s * HW * k(STOP), len = Math.hypot(x1 - x0, STOP - Z0), tx = (x0 - x1) / len, tz = (Z0 - STOP) / len;
    r.solid((x0 + x1) / 2 + s * tz * 0.15, (Z0 + STOP) / 2 - s * tx * 0.15, 0.3, len + 0.3, 4, { rot: Math.atan2(tx, tz) });
  }
  r.solid(0, STOP - 0.1, 2 * HW, 0.2, 4);
  const rw = HW * k(STOP) - 0.25, sag = new THREE.CatmullRomCurve3([new THREE.Vector3(-rw, 0.9, STOP), new THREE.Vector3(-rw / 2, 0.7, STOP), new THREE.Vector3(0, 0.64, STOP), new THREE.Vector3(rw / 2, 0.7, STOP), new THREE.Vector3(rw, 0.9, STOP)]);
  r.mesh(mergeGeo([dressGeometry(new THREE.TubeGeometry(sag, 24, 0.025, 6), "#b5202e", "fabric"), ...[-rw, rw].flatMap((x) => [at(cylGeo(0.03, 0.03, 0.95, "#c9a24a", "metal", 10), x, 0.475, STOP), at(cylGeo(0.05, 0.05, 0.06, "#c9a24a", "metal", 10), x, 0.95, STOP), at(cylGeo(0.15, 0.17, 0.04, "#c9a24a", "metal", 14), x, 0.02, STOP)])]), 0, 0, 0);
  const ropeSign = panel(r.own(signTexture("Staff only beyond this point. You must be this small.", "caution")), 0.46, 0.29); ropeSign.position.set(0, 0.48, STOP + 0.04); r.add(ropeSign);
  // lights all the way down
  r.lamp(0, HH - 0.25, 8, { power: 0.9, reach: 8 }); r.lamp(0, HH - 0.25, 4.6, { power: 0.8, reach: 7 });
  for (const z of [0.6, -2.6, -6.2]) r.lamp(0, HH * k(z) - 0.25, z, { power: 0.45 + 0.4 * k(z), reach: 7 * k(z), bake: false });
  const glows = [];
  for (let z = r.hd - 1.6; k(z) > 0.13; z -= 2.5 * k(z)) { const q = k(z); for (const s of [-1, 1]) glows.push(at(boxGeo(1.2 * q, 0.02, 0.6 * q, "#fff6e0", "glow", 0.55), s * HW * q * 0.45, HH * q - 0.012, z)); }
  r.mesh(mergeGeo(glows), 0, 0, 0, undefined, false);
  // the furniture, built smaller and smaller along both walls
  const wallRy = (s) => Math.atan2(-s * NX, NZ);
  const onWall = (s, z, off) => { const q = k(z); return [s * HW * q - s * NX * off * q, z + NZ * off * q]; };
  const posters = [["Perspective", "Is everything."], ["Ambition", "Shrinks with distance."], ["Focus", "On the small things."]].map(([w, c], i) => r.own(posterTexture(w, c, 40 + i)));
  const cast = [2, 6, 11, 4];
  let i = 0, people = 0;
  for (let z = Z0 - 1.3; k(z) > 0.16; z -= 2.5 * k(z), i++) {
    const q = k(z), far = z < STOP;
    for (const s of [-1, 1]) {
      const ry = wallRy(s), kind = (i + (s > 0 ? 1 : 0)) % 3;
      if (kind === 0) {
        const [x, dz] = onWall(s, z, 0.45), f = frame(x, dz, ry);
        r.prop("desk", x, dz, { ry: ry + Math.PI, s: q, plain: true, top: false, keep: true });
        const [mx, mz] = f(-0.1 * q, -0.16 * q); r.prop("monitor", mx, mz, { y: 0.75 * q, ry, s: q, solid: false, plain: true });
        const [kx, kz] = f(-0.1 * q, 0.15 * q); r.prop("keyboard", kx, kz, { y: 0.75 * q, ry, s: q, solid: false, plain: true });
        const [cx, cz] = f(0, 0.72 * q); r.prop("chair_office", cx, cz, { ry: ry + Math.PI + rand(-0.3, 0.3), s: q, color: "#2c3038", plain: true, keep: true, solid: !far });
        if (people < cast.length && q > 0.3) { const [px, pz] = f(0, 0.62 * q); const a = r.person(cast[people++], { x: px, z: pz, ry: ry + Math.PI, pose: "type", seat: 0.5 * q, scale: q, solid: false }); a.title = "Colleague, far away"; if (!far) chatty(r, a, ["I'm normal-sized. It's the room that's being dramatic.", "My desk is 40 meters from the door. In here that's a promotion.", "Don't look at the far end too long. It looks back. Smaller."]); }
      } else if (kind === 1) {
        for (const o of [-0.3, 0.3]) { const [x, dz] = onWall(s, z + o * q * 1.1, 0.3); r.prop("filing_cabinet", x, dz, { ry, s: q, plain: true, top: false, keep: true }); }
      } else {
        const [x, dz] = onWall(s, z, 0.45); r.prop("plant", x, dz, { s: q, plain: true, keep: true });
        const [wx, wz] = onWall(s, z - 0.85 * q, 0.25); r.prop("water_cooler", wx, wz, { ry, s: q, plain: true, keep: true });
      }
      if ((i + (s > 0 ? 0 : 1)) % 2 === 0) { const [x, pz] = onWall(s, z - 1.25 * q, 0.012); const m = panel(posters[(i + s + 3) % 3], 0.62 * q, 0.85 * q); m.userData.own = false; r.own(m.material); m.position.set(x, 1.7 * q, pz); m.rotation.y = ry; r.add(m); }
    }
  }
  // a door at the very end, and somebody standing next to it
  const door = instantiate("door", { colors: { Door: "#7c5a44", DoorFrame: "#4a4f58" } }); door.scale.setScalar(KEND); door.position.set(0, 0, Z1 + 0.004); r.add(door);
  const exit = panel(r.own(canvasTexture(256, 96, (g) => { g.fillStyle = "#0f7a3a"; g.fillRect(0, 0, 256, 96); g.fillStyle = "#e8fff0"; g.font = "800 64px Sora"; g.textAlign = "center"; g.fillText("EXIT", 128, 72); })), 0.12, 0.045, { glow: 1.3 }); exit.position.set(0, 0.27, Z1 + 0.01); r.add(exit);
  const tiny = r.person(9, { x: 0.22, z: Z1 + 0.3, ry: 0, scale: KEND, pose: "wave", solid: false }); tiny.title = "Someone very far away"; tiny.lookAt = "player";
  const far = ["HELLO! I'M NOT SMALL! I'M JUST FAR AWAY!", "IT'S A LOVELY VIEW FROM HERE! EVERYTHING LOOKS ENORMOUS!", "THIS DOOR? IT GOES TO A SMALLER ROOM! DON'T ASK!", "COME CLOSER! NO, WAIT, THAT MAKES IT WORSE!"];
  let said = 0; r.use({ actor: tiny, size: 0.5, range: 16, label: "WAVE BACK", on: () => { tiny.pose = "wave"; r.say(tiny, far[said++ % far.length], { pitch: 1.6 }); } });
  r.use({ x: 0, y: 0.75, z: STOP + 0.1, size: 0.7, range: 2.2, label: "DUCK UNDER THE ROPE", on: () => r.msg(pick(["You'd need to be about 30 centimeters tall. Give it time.", "You duck. The room ducks too. Nobody wins.", "Your head is above the ceiling height. Your career isn't."])) });
  r.onEnter((v) => { if (v === 1) r.after(1.2, () => r.msg("Objects in this room are smaller than they appear. Also further away. Mostly smaller.")); });
  r.sign("Mind the perspective.", { wall: "S", u: 2.2, y: 1.7, w: 0.7 }); r.poster("Scale", "Everything, down.", { wall: "S", u: -2.4 });
  r.prop("plant", -3.9, 10.3); r.prop("plant", 3.9, 10.3); r.prop("couch", -3.6, 5.6, { ry: Math.PI / 2, color: "#5a6e8a" });
});

// ---------- 29. The Mirror Maze: real reflections, and you are a poop ----------
// A maze of mirror panes between chrome posts. Only a few mirrors (the nearest ones you're
// looking at) show a live reflection; the others are polished chrome, so phones can keep up.
// The reflections show the player as the game's poop emoji.
const mirror_maze = G((r) => {
  r.look({ floor: { tex: "tiles", color: "#262a36" }, wall: { tex: "plaster", color: "#2c2a40", bands: [{ y0: 0, y1: 0.12, color: "#12121c" }], rails: [[2.55, 0.05, 0.02, "#ff5fd2", "glow"], [0.3, 0.04, 0.02, "#46d9ff", "glow"]] }, skirt: null, ceil: { tex: "ceiling", color: "#3a3850" } });
  r.mood = { ...r.mood, ambient: 0.42, color: "#dfe4ff", env: 0.9, key: 0.6, keyColor: "#e8ecff", fog: 0.006, fogColor: "#141420" };
  r.floorSound = "hard";
  r.panels(3, 3, { power: 0.85, color: "#eef2ff", reach: 6 });
  // a maze over N x N cells: every wall up, then knock down a tree of them, then a few more for loops
  const N = 7, C = r.W / N, O = -r.hw, M = (N - 1) / 2, id = (i, j) => j * N + i, key = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const walls = new Set();
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { if (i < N - 1) walls.add(key(id(i, j), id(i + 1, j))); if (j < N - 1) walls.add(key(id(i, j), id(i, j + 1))); }
  const seen = new Set([id(M, M)]), stack = [[M, M]];
  while (stack.length) {
    const [i, j] = stack.at(-1);
    const next = r.rng.shuffle([[1, 0], [-1, 0], [0, 1], [0, -1]]).map(([a, b]) => [i + a, j + b]).find(([a, b]) => a >= 0 && b >= 0 && a < N && b < N && !seen.has(id(a, b)));
    if (!next) { stack.pop(); continue; }
    walls.delete(key(id(i, j), id(...next))); seen.add(id(...next)); stack.push(next);
  }
  for (const w of r.rng.shuffle([...walls]).slice(0, 7)) walls.delete(w);
  // each door opens onto a little hall: its cell is open on three sides
  for (const [i, j, di, dj] of [[M, N - 1, 0, -1], [M, 0, 0, 1], [N - 1, M, -1, 0], [0, M, 1, 0]]) for (const [a, b] of [[i + di, j + dj], [i + dj, j + di], [i - dj, j - di]]) walls.delete(key(id(i, j), id(a, b)));
  const panes = [];
  for (const w of walls) {
    const [a, b] = w.split("|").map(Number), ia = a % N, ja = Math.floor(a / N), ib = b % N, jb = Math.floor(b / N);
    panes.push(ia !== ib ? { x: O + Math.max(ia, ib) * C, z: O + (ja + 0.5) * C, nx: 1, nz: 0 } : { x: O + (ia + 0.5) * C, z: O + Math.max(ja, jb) * C, nx: 0, nz: 1 });
  }
  const PW = C - 0.09, PH = 2.36, PY = 0.06 + PH / 2;
  const posts = new Map();
  for (const p of panes) for (const s of [-0.5, 0.5]) { const x = p.x + p.nz * s * C, z = p.z + p.nx * s * C; posts.set(`${x.toFixed(2)},${z.toFixed(2)}`, [x, z]); }
  for (const [x, z] of posts.values()) r.prop("mirror_post", clamp(x, -r.hw + 0.06, r.hw - 0.06), clamp(z, -r.hd + 0.06, r.hd - 0.06), { keep: true });
  const chrome = r.own(new THREE.MeshStandardMaterial({ color: "#a9b3c2", metalness: 1, roughness: 0.03, envMap: r.game.gfx.envMap, envMapIntensity: 0.75 }));
  const glass = new THREE.InstancedMesh(new THREE.BoxGeometry(PW, PH, 0.03), chrome, panes.length), MM = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1), PV = new THREE.Vector3();
  panes.forEach((p, i) => { glass.setMatrixAt(i, MM.compose(PV.set(p.x, PY, p.z), Q.setFromAxisAngle(UP, p.nx ? Math.PI / 2 : 0), ONE)); r.solid(p.x, p.z, p.nx ? 0.1 : C, p.nx ? C : 0.1, 2.5); });
  glass.receiveShadow = true; glass.castShadow = true; r.add(glass);
  const trim = []; for (const p of panes) { const ry = p.nx ? Math.PI / 2 : 0; trim.push(at(boxGeo(PW, 0.06, 0.05, "#14161e", "gloss"), p.x, 0.03, p.z, ry), at(boxGeo(PW, 0.022, 0.04, p.nx ? "#ff5fd2" : "#46d9ff", "glow", 0.7), p.x, 0.06 + PH + 0.012, p.z, ry)); }
  r.mesh(mergeGeo(trim), 0, 0, 0);
  // you, as the mirrors see you
  const pb = model("poop").box, poop = instantiate("poop"); poop.scale.setScalar(1.5 / (pb.max.y - pb.min.y)); poop.visible = false; r.add(poop);
  // a few live mirrors, moved every frame onto the panes that matter
  const gfx = r.game.gfx, lv = r.quality.lights, count = lv >= 6 ? 4 : lv >= 4 ? 3 : lv >= 3 ? 2 : 1, res = lv >= 6 ? 0.75 : lv >= 4 ? 0.6 : lv >= 3 ? 0.45 : 0.34;
  const screen = gfx.renderer.getDrawingBufferSize(new THREE.Vector2()), tw = Math.round(clamp(screen.x * res, 256, 1024)), th = Math.round(clamp(screen.y * res, 256, 1024));
  let busy = false;
  const mirrors = Array.from({ length: count }, () => {
    const m = new Reflector(new THREE.PlaneGeometry(PW, PH), { textureWidth: tw, textureHeight: th, clipBias: 0.003, multisample: lv >= 4 ? 4 : 0, color: new THREE.Color().setRGB(0.5, 0.51, 0.53, THREE.LinearSRGBColorSpace) });
    const draw = m.onBeforeRender;
    // One picture per frame, and never a mirror inside another mirror's picture: that one shows
    // what it saw last frame instead, which looks just like a mirror in a mirror.
    m.onBeforeRender = function (renderer, scene, camera) {
      if (busy || !m.fresh) return;
      m.fresh = false; busy = true; poop.visible = true;
      try { draw.call(this, renderer, scene, camera); } finally { poop.visible = false; busy = false; }
    };
    m.visible = false; m.pane = null; r.add(m); r.own(m);
    return m;
  });
  // The panes that aren't live reflect a snapshot of this room, taken once when you come in.
  const cube = r.own(new THREE.WebGLCubeRenderTarget(lv >= 4 ? 256 : 128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }));
  const cubeCam = new THREE.CubeCamera(0.1, 30, cube); cubeCam.position.set(0, 1.4, 0); r.add(cubeCam);
  let snapped = false;
  r.onEnter(() => r.after(0.05, () => {
    if (snapped || !r.awake) return;
    snapped = true; for (const m of mirrors) m.visible = false;
    const sm = gfx.renderer.shadowMap.autoUpdate; gfx.renderer.shadowMap.autoUpdate = false;
    try { cubeCam.update(gfx.renderer, gfx.scene); chrome.envMap = cube.texture; chrome.color.set("#d7dee8"); chrome.envMapIntensity = 1; chrome.needsUpdate = true; } finally { gfx.renderer.shadowMap.autoUpdate = sm; }
  }));
  const lines = ["Hang on. Is that... you? You're a poop emoji. Have you always been a poop emoji?", "Still a poop. Lovely shine, though.", "You wave. The poop waves. Nobody in HR has noticed.", "Your reflection looks... relieved."];
  let told = 0, stare = 0, bob = 0;
  const touch = r.use({ x: 0, y: 1.5, z: 0, size: 0.8, range: 1.8, label: "LOOK CLOSER", when: () => !!touch.pane, on: () => { r.sfx("squeak", touch.x, 1.5, touch.z, { vol: 0.4, rate: 0.7 }); r.msg(pick(["The poop looks closer too. It has your eyes. And nothing else.", "You fog up the glass. The poop fogs up its glass.", "Somewhere, a toilet feels a sense of loss."])); } });
  r.tick((dt, t) => {
    for (const m of mirrors) m.fresh = true;
    const P = r.p, D = r.lookDir;
    if (!r.here) { for (const m of mirrors) { m.visible = false; if (m.pane) m.pane.mirror = null; m.pane = null; } return; }
    const list = [];
    for (const p of panes) {
      const dx = p.x - P.x, dz = p.z - P.z, d = Math.hypot(dx, dz) || 1, side = dx * p.nx + dz * p.nz;
      if (d > 9 || Math.abs(side) < 0.12) continue;
      const ahead = (dx * D.x + dz * D.z) / d;
      if (ahead < 0.25 && d > 1.3) continue;
      p.score = d - ahead * 1.5 - (p.mirror ? 0.8 : 0); p.side = side > 0 ? -1 : 1; p.d = d; p.ahead = ahead; list.push(p);
    }
    list.sort((a, b) => a.score - b.score);
    const chosen = list.slice(0, mirrors.length);
    for (const m of mirrors) if (m.pane && !chosen.includes(m.pane)) { m.pane.mirror = null; m.pane = null; }
    for (const p of chosen) if (!p.mirror) { const m = mirrors.find((q) => !q.pane); m.pane = p; p.mirror = m; }
    for (const m of mirrors) { const p = m.pane; m.visible = !!p; if (p) { m.position.set(p.x + p.nx * p.side * 0.022, PY, p.z + p.nz * p.side * 0.022); m.rotation.set(0, Math.atan2(p.nx * p.side, p.nz * p.side), 0); } }
    const moving = r.game.player.moving; bob = damp(bob, moving ? 1 : 0, 8, dt);
    poop.position.set(P.x, P.y + Math.abs(Math.sin(t * 9)) * 0.07 * bob, P.z); poop.rotation.set(0, Math.atan2(D.x, D.z), Math.sin(t * 9) * 0.05 * bob);
    const close = chosen.find((p) => p.d < 2.6 && p.ahead > 0.8); touch.pane = close || null;
    if (close) { touch.x = close.x + close.nx * close.side * 0.3; touch.z = close.z + close.nz * close.side * 0.3; stare += dt; } else stare = 0;
    if (stare > 0.6 && r.t > told) { r.msg(lines[Math.min(lines.length - 1, Math.floor((told > 0) * (1 + Math.random() * (lines.length - 1))))]); told = r.t + 30; stare = 0; }
  });
  // somebody who has been in here a while
  const ends = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { if ((i === M && (j === 0 || j === N - 1)) || (j === M && (i === 0 || i === N - 1))) continue; const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => { const x = i + a, y = j + b; return x < 0 || y < 0 || x >= N || y >= N || walls.has(key(id(i, j), id(x, y))); }); if (n.length === 3) ends.push([i, j]); }
  if (ends.length) {
    const [i, j] = r.rng.pick(ends), open = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([a, b]) => { const x = i + a, y = j + b; return x >= 0 && y >= 0 && x < N && y < N && !walls.has(key(id(i, j), id(x, y))); }) || [0, 1];
    const a = r.person(8, { x: O + (i + 0.5) * C, z: O + (j + 0.5) * C, ry: Math.atan2(open[0], open[1]), pose: "shrug" }); a.title = "Lost since March";
    chatty(r, a, ["I've been looking for the exit since March. I've met myself four hundred times.", "Don't trust the one on the left. It's been looking at me funny.", "Every mirror in here shows me as myself. Lucky me, I suppose.", "If you find the way out, tell the other me. The one with the tie."]);
  }
  r.sign("Please do not lick the mirrors.", { w: 0.7, y: 1.8 }); r.sign("Management is not responsible for what you see in here.", { w: 0.8, y: 1.8 });
});

// ---------- 30. The Rainbow Room ----------
const RAINBOW = ["#ff4d6d", "#ff9f40", "#ffe14d", "#5ee07a", "#4db8ff", "#6a6dff", "#b36bff"];
const HUE = /* glsl */ `vec3 hue( float h ) { return clamp( abs( mod( h * 6.0 + vec3( 0.0, 4.0, 2.0 ), 6.0 ) - 3.0 ) - 1.0, 0.0, 1.0 ); }`;
/** A lit material whose color is worked out from the position and time. `body` sets rb and glowK. */
function rainbowMaterial(r, name, body, o = {}) {
  const time = { value: 0 };
  const mat = r.own(new THREE.MeshStandardMaterial({ roughness: o.rough ?? 0.35, metalness: 0, side: o.side ?? THREE.FrontSide, envMapIntensity: 0.5 }));
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = time;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRb;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRb = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vRb;\nuniform float uTime;\n${HUE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\nvec3 rb = vec3( 1.0 ); float glowK = 0.0;\n{ ${body} }\ndiffuseColor.rgb = rb * ${(o.diffuse ?? 1).toFixed(3)};`)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += rb * glowK;");
  };
  mat.customProgramCacheKey = () => `rainbow-${name}-${o.diffuse ?? 1}`;
  r.tick((dt, t) => { time.value = t % 1000; });
  return mat;
}
const rainbow_room = G((r) => {
  r.look({ floor: { tex: "tiles", color: "#ffffff" }, wall: { tex: "plaster", color: "#f4eefc", bands: [...RAINBOW.map((c, i) => ({ y0: i * 0.1, y1: (i + 1) * 0.1, color: c })), ...RAINBOW.map((c, i) => ({ y0: r.H - (i + 1) * 0.06, y1: r.H - i * 0.06, color: c }))] }, skirt: null, ceil: { tex: "ceiling", color: "#ffffff" } });
  r.mood = { ...r.mood, ambient: 0.5, color: "#fff4ff", env: 0.45, key: 0.8, keyColor: "#ffffff", fog: 0.002, fogColor: "#ffe6fb", exposure: 0.95 };
  r.floorSound = "hard"; r.music = "rainbow";
  // a floor of tiles that change color in waves, a ceiling that swirls, and walls of glowing panels
  const floor = r.mesh(new THREE.PlaneGeometry(r.W - 0.02, r.D - 0.02), 0, 0.004, 0, rainbowMaterial(r, "floor", `
    vec2 c = floor( vRb.xy ), f = fract( vRb.xy );
    float grout = step( 0.035, f.x ) * step( 0.035, f.y ) * step( f.x, 0.965 ) * step( f.y, 0.965 );
    rb = mix( vec3( 1.0 ), hue( ( c.x + c.y ) * 0.06 + length( c ) * 0.025 - uTime * 0.1 ), 0.88 * grout ); glowK = 0.12;`, { rough: 0.18, diffuse: 0.75 }), false);
  floor.rotation.x = -Math.PI / 2;
  const sky = r.mesh(new THREE.PlaneGeometry(r.W - 0.02, r.D - 0.02), 0, r.H - 0.004, 0, rainbowMaterial(r, "ceiling", `
    float d = length( vRb.xy ), a = d > 0.001 ? atan( vRb.y, vRb.x ) : 0.0;
    rb = mix( vec3( 1.0 ), hue( a / 6.2832 + d * 0.06 - uTime * 0.05 ), 0.75 ); glowK = 0.32;`, { diffuse: 0.35, rough: 0.95 }), false);
  sky.rotation.x = Math.PI / 2;
  r.sign("Please wear sunglasses. That's an order. A happy order!", { w: 0.9 }); r.poster("Joy", "Is now mandatory.");
  const leds = [], M4 = new THREE.Matrix4(), Qa = new THREE.Quaternion(), E = new THREE.Euler(), PV = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
  for (const wall of ["N", "S", "E", "W"]) {
    const span = r.span(wall);
    for (let u = -span / 2 + 0.72; u <= span / 2 - 0.72 + 1e-3; u += 1.24) {
      if (r.nearDoor(wall, u, 0.68, 1) || r.claims.some((c) => c.wall === wall && Math.abs(c.u - u) < (c.w + 1.1) / 2)) continue;
      const p = r.wallPoint(wall, u, 0.012), g = new THREE.PlaneGeometry(1.1, 2.55);
      g.applyMatrix4(M4.compose(PV.set(p.x, 0.92 + 2.55 / 2, p.z), Qa.setFromEuler(E.set(0, p.ry, 0)), ONE)); leds.push(g);
    }
  }
  if (leds.length) r.mesh(mergeGeo(leds), 0, 0, 0, rainbowMaterial(r, "leds", `
    float w = 0.5 + 0.5 * sin( ( vRb.x - vRb.z ) * 1.7 + vRb.y * 2.3 - uTime * 2.2 );
    rb = mix( vec3( 1.0 ), hue( vRb.y * 0.16 + ( vRb.x + vRb.z ) * 0.05 - uTime * 0.18 ), 0.95 ); glowK = 0.45 + 0.5 * w;`, { rough: 0.6, diffuse: 0.2 }), false);
  // light that never sits still
  const lamps = [[-3.6, -3.6], [3.6, -3.6], [3.6, 3.6], [-3.6, 3.6]].map(([x, z]) => r.lamp(x, r.H - 0.4, z, { power: 0.75, reach: 9 })), tints = lamps.map(() => new THREE.Color());
  r.lamp(0, r.H - 0.3, 0, { power: 0.6, reach: 10 });
  r.tick((dt, t) => lamps.forEach((l, i) => { l.color = tints[i].setHSL((t * 0.07 + i / 4) % 1, 0.85, 0.66); }));
  // a rainbow you can walk under
  const arch = r.rig("rainbow_arch", 0, 0, { solid: false }); // its bands glow at half strength here, so they stay colorful instead of bleaching white
  arch.obj.traverse((o) => { if (!o.isMesh) return; const g = o.geometry.clone(), c = g.attributes.color, sf = g.attributes.aSurf; g.userData = {}; if (c && sf) for (let i = 0; i < c.count; i++) if (sf.getZ(i) > 0.5) c.setXYZ(i, c.getX(i) * 0.5, c.getY(i) * 0.5, c.getZ(i) * 0.5); o.geometry = g; }); for (const x of [-2.45, 2.45]) r.round(x, 0, 0.5, 1.1);
  r.use({ x: 0, y: 2.4, z: 0, size: 0.9, range: 3.2, label: "MAKE A WISH", on: () => { r.sfx("chime", 0, 2.4, 0); r.burst("confetti", 0, 2.6, 0, 60, { colors: RAINBOW, up: 3 }); r.burst("star", 0, 2.6, 0, 16); r.msg(pick(["Your wish has been forwarded to the relevant department.", "Wish granted: one (1) extra Tuesday.", "The rainbow says it'll get back to you by end of day."])); } });
  // the unicorn trots round and round, and stops for anybody who comes close
  const R = 3.7, uni = r.rig("unicorn_v2", R, 0, { solid: false }), body = r.round(R, 0, 0.5, 1.8), U = uni.parts;
  let ua = 0, phase = 0, pace = 1, toss = 0;
  r.tick((dt, t) => {
    const x = Math.cos(ua) * R, z = Math.sin(ua) * R, near = r.here && r.range(x, z) < 2.3;
    pace = damp(pace, near ? 0 : 1, 3, dt); toss = Math.max(0, toss - dt);
    ua += dt * 0.28 * pace; phase += dt * 6.5 * pace;
    uni.obj.position.set(x, Math.abs(Math.sin(phase)) * 0.05 * pace, z);
    uni.obj.rotation.y = dampAngle(uni.obj.rotation.y, near ? Math.atan2(r.p.x - x, r.p.z - z) : Math.atan2(-Math.sin(ua), Math.cos(ua)), 4, dt);
    // a trot: opposite legs swing together, and each knee or hock folds while its leg comes forward
    for (const [leg, k] of [["FL", 0], ["BR", 0], ["FR", Math.PI], ["BL", Math.PI]]) {
      const lift = Math.max(0, -Math.cos(phase + k)) * pace;
      U["Leg" + leg].rotation.x = Math.sin(phase + k) * 0.42 * pace - (leg[0] === "F" ? 0.3 : 0.12) * lift;
      U["Shin" + leg].rotation.x = lift * 0.85;
    }
    if (U.Head) U.Head.rotation.x = Math.sin(phase * 2) * 0.06 * pace + (near ? 0.08 : 0) - Math.sin(clamp(toss) * Math.PI) * 0.35;
    if (U.Tail) { U.Tail.rotation.y = Math.sin(t * 4) * 0.35; U.Tail.rotation.x = Math.sin(t * 2.2) * 0.12; }
    body.x = x; body.z = z;
    if (r.here && Math.random() < dt * 8) r.burst("magic", x + rand(-0.3, 0.3), rand(0.1, 0.6), z + rand(-0.3, 0.3), 1, { colors: RAINBOW });
  });
  r.every(10, 18, () => { if (!r.here) return; toss = 1; const p = uni.obj.position; r.sfx("neigh", p.x, 1.5, p.z, { vol: 0.6 }); r.burst("star", p.x, 1.9, p.z, 12); });
  r.use({ x: R, y: 1.3, z: 0, size: 0.7, range: 2.4, label: "PET THE UNICORN", on: () => { const p = uni.obj.position; toss = 1; r.sfx("neigh", p.x, 1.5, p.z); r.sfx("tada", p.x, 1.5, p.z, { vol: 0.35 }); r.burst("heart", p.x, 1.6, p.z, 10); r.burst("magic", p.x, 1.4, p.z, 30, { colors: RAINBOW }); r.msg(pick(["The unicorn's mane smells of strawberries and printer toner.", "You feel 12% more synergized.", "The unicorn approves your expense report. All of it."])); } });
  const use = r.uses.at(-1); Object.defineProperties(use, { x: { get: () => uni.obj.position.x }, z: { get: () => uni.obj.position.z } });
  // party things
  const bn = crowd(r, 16), balloons = r.swarm("balloon", bn, { colors: RAINBOW }), bl = Array.from({ length: bn }, (_, i) => ({ x: Math.cos(i * 2.4) * rand(4.2, 5.4), z: Math.sin(i * 2.4) * rand(4.2, 5.4), y: rand(2.7, 3.5) }));
  r.tick((dt, t) => bl.forEach((b, i) => balloons.set(i, b.x + Math.sin(t * 0.6 + i) * 0.08, b.y + Math.sin(t * 0.9 + i * 2) * 0.07, b.z, 0, i, Math.sin(t * 0.7 + i) * 0.06, 1)));
  r.every(0.12, 0.25, () => { if (r.here) r.burst(Math.random() < 0.6 ? "magic" : "star", rand(-5, 5), rand(0.6, 3.4), rand(-5, 5), 1, { colors: RAINBOW }); });
  for (const [x, z, ry, c] of [[-4.9, -4.6, 0.7, "#ff6fae"], [4.9, -4.5, -0.7, "#4db8ff"], [-4.8, 4.7, 2.4, "#ffe14d"], [4.7, 4.8, -2.4, "#5ee07a"]]) r.prop("inflatable_chair", x, z, { ry, color: c });
  const a = r.person(3, { look: look({ hair: "HairQuiff", wear: ["Glasses", "Badge"], Shirt: "#ff6fae", Pants: "#6a6dff", Hair: "#ffd84d" }), x: -2.2, z: 2.6, ry: 2.5, pose: "dance" }); a.title = "Chief Happiness Officer";
  chatty(r, a, ["It's not too bright. Your eyes are just used to beige.", "We replaced the coffee with glitter. Productivity is up four hundred percent!", "The unicorn runs morale. Morale is mandatory!", "Smile! The walls can tell if you don't."], "SAY HI");
  r.tick((dt) => { a.ry += dt * 0.8; });
});

// ---------- 31. The Bunny Room ----------
const FUR = ["#f4efe6", "#ffffff", "#c9a27a", "#8a6a50", "#d8d2c8", "#4a4038", "#f0d9b5", "#e9c4cf"];
const bunny_room = G((r) => {
  r.look({ floor: { tex: "carpet", color: "#79b85a" }, wall: { tex: "plaster", color: "#fff4e6", bands: [{ y0: 0, y1: 0.9, color: "#9fd07a" }], rails: [[0.9, 0.05, 0.03, "#7a5a3a", "wood"]] }, skirt: "#4f7a36" });
  r.mood = { ...r.mood, ambient: 0.58, color: "#fffbe8", keyColor: "#fff6dc" }; r.panels(2, 2, { power: 1, color: "#fff6e4" });
  const desks = [desk(r, -3.6, -2.4, 0.2, { clutter: false }), desk(r, 3.5, 2.7, Math.PI - 0.2, { clutter: false }), desk(r, -3.4, 3, Math.PI + 0.3)];
  // the one in charge, and the person who looks after them
  const boss = r.rig("bunny_boss", 4.0, -3.9, { s: 4.4, colors: { Fur: "#efe4d2" } }); boss.obj.rotation.y = -0.7;
  const keeper = r.person(5, { x: 2.3, z: -4.5, ry: -0.3, pose: "shrug" }); keeper.title = "Bunny Wrangler";
  chatty(r, keeper, ["There were two of them on Monday.", "We tried to count them. The count multiplied.", "Don't make eye contact with the big one. It takes that as a promotion.", "They're not bouncing off the walls. Well. Mostly not."]);
  // carrots on the floor
  const carrot = mergeGeo([at(cylGeo(0.008, 0.035, 0.2, "#ff8a1f", "plastic", 8), 0, 0.035, 0, 0, 0, Math.PI / 2), at(cylGeo(0.022, 0.004, 0.1, "#4caf50", "plastic", 5), -0.14, 0.04, 0, 0, 0, Math.PI / 2 + 0.3), at(cylGeo(0.02, 0.004, 0.08, "#5fc35f", "plastic", 5), -0.13, 0.04, 0.02, 0.5, 0, Math.PI / 2 - 0.2)]);
  const carrots = []; for (let i = 0; i < 16; i++) { const p = r.freePoint(0.25); carrots.push(at(carrot.clone(), p.x, 0, p.z, rand(0, 6.28))); }
  r.mesh(mergeGeo(carrots), 0, 0, 0); carrot.dispose();
  // the bunnies
  const n = crowd(r, 44), sw = r.swarm("bunny_v2", n, { colors: FUR });
  const B = Array.from({ length: n }, (_, i) => { const p = r.freePoint(0.3); return { i, x: p.x, z: p.z, y: 0, ry: rand(0, 6.28), ryT: 0, s: rand(1.15, 1.7), st: "sit", rest: rand(0, 3), u: 0, fx: 0, fz: 0, tx: 0, tz: 0, dur: 0.4, hh: 0.3, land: 0, seed: rand(0, 6) }; });
  desks.slice(0, 2).forEach((d, j) => { const b = B[j]; if (!b) return; [b.x, b.z] = d.at(0.5, -0.05); b.y = d.topY; b.perch = true; b.ry = d.sitRy + Math.PI + 0.5; });
  let lure = null;
  const hopTo = (b, ang, dist, high) => {
    for (let k = 0; k < 6; k++) {
      const a = ang + (k ? rand(-1.3, 1.3) : 0), tx = b.x + Math.sin(a) * dist, tz = b.z + Math.cos(a) * dist;
      if (!r.free(tx, tz, 0.2) || !r.free((b.x + tx) / 2, (b.z + tz) / 2, 0.16) || B.some((q) => q !== b && Math.hypot((q.st === "hop" ? q.tx : q.x) - tx, (q.st === "hop" ? q.tz : q.z) - tz) < 0.3)) continue;
      Object.assign(b, { st: "hop", u: 0, fx: b.x, fz: b.z, tx, tz, ryT: a, dur: 0.3 + dist * 0.18 + (high ? 0.32 : 0), hh: high ? rand(0.8, 1.3) : 0.1 + dist * 0.2, high });
      return true;
    }
    return false;
  };
  r.tick((dt, t) => {
    for (const b of B) {
      if (b.perch) { const tw = Math.sin(t * 13 + b.seed) * 0.5 + 0.5; sw.set(b.i, b.x, b.y, b.z, -0.04 * tw, b.ry, 0, [b.s, b.s * (1 - 0.03 * tw), b.s]); continue; }
      const dp = r.here ? Math.hypot(b.x - r.p.x, b.z - r.p.z) : 99, scared = lure ? 0.75 : 1.5;
      if (b.st === "sit") {
        b.rest -= dt; b.land = Math.max(0, b.land - dt * 6);
        if (dp < scared) b.rest = Math.min(b.rest, rand(0, 0.12));
        if (b.rest <= 0) {
          const flee = dp < scared, high = !flee && Math.random() < 0.14;
          const ang = flee ? Math.atan2(b.x - r.p.x, b.z - r.p.z) : lure ? Math.atan2(lure.x - b.x, lure.z - b.z) : b.ry + rand(-1.7, 1.7);
          if (!hopTo(b, ang, flee ? rand(0.8, 1.3) : lure ? clamp(Math.hypot(lure.x - b.x, lure.z - b.z) - 0.6, 0.2, 1.1) : rand(0.35, 0.95), high)) b.rest = rand(0.2, 0.8);
          else if (high && r.here && Math.random() < 0.5) r.sfx("boing", b.x, 0.3, b.z, { vol: 0.16, rate: rand(1.6, 2.2) });
        }
        const sq = b.land, tw = Math.max(0, Math.sin(t * 16 + b.seed)) * 0.03;
        sw.set(b.i, b.x, 0, b.z, -tw, b.ry, 0, [b.s * (1 + 0.18 * sq), b.s * (1 - 0.3 * sq), b.s * (1 + 0.18 * sq)]);
      } else {
        b.u = Math.min(1, b.u + dt / b.dur); const u = b.u, st = Math.sin(Math.PI * u);
        b.x = b.fx + (b.tx - b.fx) * u; b.z = b.fz + (b.tz - b.fz) * u; b.y = 4 * b.hh * u * (1 - u);
        b.ry = dampAngle(b.ry, b.ryT, 14, dt);
        sw.set(b.i, b.x, b.y, b.z, (u - 0.5) * 0.8, b.ry + (b.high ? st * 0.9 : 0), b.high ? Math.sin(u * Math.PI * 2) * 0.25 : 0, [b.s * (1 - 0.1 * st), b.s * (1 + 0.22 * st), b.s * (1 - 0.1 * st)]);
        if (u >= 1) { b.st = "sit"; b.y = 0; b.land = 1; b.rest = lure ? rand(0.05, 0.3) : rand(0.4, 3.2); if (b.high && r.here && Math.random() < 0.35) r.sfx("thud", b.x, 0.1, b.z, { vol: 0.08, rate: 2.2 }); }
      }
    }
    // the big one breathes, and thumps its foot when you come in
    const th = Math.max(0, Math.sin(t * 1.3)) ** 6, S = 4.4;
    boss.obj.scale.set(S * (1 + 0.025 * Math.sin(t * 2.4) + 0.06 * th), S * (1 - 0.02 * Math.sin(t * 2.4) - 0.08 * th), S * (1 + 0.025 * Math.sin(t * 2.4) + 0.06 * th));
    // it wiggles its nose, twitches an ear, tilts its head and wags its tail
    const P = boss.parts, tilt = Math.sin(t * 0.55) ** 3, flick = (s) => Math.max(0, Math.sin(t * 0.9 + s * 2)) ** 24 * Math.sin(t * 26);
    P.Nose.scale.set(1 + 0.12 * Math.sin(t * 17), 1 + 0.16 * Math.sin(t * 17 + 1), 1);
    P.Head.rotation.set(0.05 * Math.sin(t * 1.2) - 0.12 * th, 0.1 * Math.sin(t * 0.37), 0.13 * tilt);
    P.EarL.rotation.set(-0.08 + 0.05 * Math.sin(t * 1.2), 0, -0.05 + 0.22 * flick(0)); P.EarR.rotation.set(-0.08 + 0.05 * Math.sin(t * 1.1), 0, 0.05 + 0.22 * flick(1));
    P.Tail.rotation.y = 0.3 * Math.sin(t * 9) * Math.max(0, Math.sin(t * 0.7));
    if (r.here) boss.obj.rotation.y = dampAngle(boss.obj.rotation.y, Math.atan2(r.p.x - boss.x, r.p.z - boss.z), 1.5, dt);
  });
  r.onEnter(() => r.after(0.8, () => { r.sfx("thud", boss.x, 0.2, boss.z, { vol: 0.7, rate: 0.7 }); r.after(0.35, () => r.sfx("thud", boss.x, 0.2, boss.z, { vol: 0.7, rate: 0.7 })); }));
  r.use({ x: boss.x, y: 1.1, z: boss.z, size: 1, range: 2.8, label: "OFFER A CARROT", on: () => {
    lure = { x: r.p.x, z: r.p.z }; r.sfx("squeak", r.p.x, 0.5, r.p.z, { vol: 0.5, rate: 1.6 }); r.burst("heart", boss.x, 2, boss.z, 8);
    r.msg(pick(["Every bunny in the room heard that.", "The big one accepts your carrot. The small ones would like 400 more.", "You have been promoted to Carrot Manager. Run."]));
    r.after(5, () => { lure = null; });
  } });
  r.sign("Please close the door behind you. They multiply.", { w: 0.9 }); r.poster("Grow", "Exponentially."); r.prop("cardboard_box", 4.7, 4.6, { ry: 0.3 }); r.prop("plant", -4.9, -4.7, { s: 1.3 });
});

// ---------- 32. The Fire Room: everything is on fire, and nobody minds ----------
const FLAME_VERT = /* glsl */ `
uniform float uTime; attribute float aSeed; varying vec2 vUv; varying float vSeed;
void main() {
  vUv = uv; vSeed = aSeed;
  vec4 base = modelMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 );
  float sx = length( instanceMatrix[ 0 ].xyz ), sy = length( instanceMatrix[ 1 ].xyz );
  vec3 toCam = cameraPosition - base.xyz, side = vec3( toCam.z, 0.0, -toCam.x );
  float l = length( side ); side = l > 1e-4 ? side / l : vec3( 1.0, 0.0, 0.0 );
  float sway = sin( uTime * 3.1 + aSeed * 6.0 + position.y * 2.5 ) * 0.08 * position.y;
  vec3 p = base.xyz + side * ( position.x + sway ) * sx + vec3( 0.0, position.y * sy, 0.0 );
  gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
}`;
// Every value is clamped before pow() or a division: a NaN pixel here would be spread over the
// whole screen by the bloom pass.
const NOISE = /* glsl */ `
float hash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float noise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }`;
const FLAME_FRAG = /* glsl */ `
uniform float uTime; varying vec2 vUv; varying float vSeed;
${NOISE}
void main() {
  float t = uTime + vSeed * 17.0, y = clamp( vUv.y, 0.0, 1.0 );
  float n = noise( vec2( vUv.x * 3.5 + vSeed * 9.0, y * 2.6 - t * 2.4 ) ) * 0.65 + noise( vec2( vUv.x * 8.0 - vSeed, y * 6.0 - t * 4.3 ) ) * 0.35;
  float x = abs( vUv.x - 0.5 + ( n - 0.5 ) * 0.4 * y ) * 2.0;
  float w = mix( 1.0, 0.12, pow( y, 1.35 ) ) * ( 0.75 + 0.5 * n );
  float body = clamp( 1.0 - x / max( w, 0.02 ), 0.0, 1.0 );
  float f = clamp( body * ( 1.0 - smoothstep( 0.4 + 0.45 * n, 1.0, y ) ) * smoothstep( 0.0, 0.06, y ) * ( 0.5 + 0.95 * n ), 0.0, 1.0 );
  vec3 col = mix( vec3( 0.85, 0.16, 0.02 ), vec3( 1.0, 0.4, 0.04 ), smoothstep( 0.12, 0.45, f ) );
  col = mix( col, vec3( 1.0, 0.72, 0.22 ), smoothstep( 0.6, 0.95, f ) );
  float a = smoothstep( 0.05, 0.32, f ) * 0.85;
  if ( a < 0.01 ) discard;
  gl_FragColor = vec4( col * 0.95, a );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const SMOKE_FRAG = /* glsl */ `
uniform float uTime; varying vec2 vUv;
${NOISE}
void main() {
  vec2 p = vUv * vec2( 6.0, 5.0 );
  float n = noise( p + vec2( uTime * 0.11, uTime * 0.07 ) ) * 0.6 + noise( p * 2.3 - vec2( uTime * 0.17, 0.0 ) ) * 0.4;
  float hot = smoothstep( 0.55, 0.85, noise( p * 1.4 + vec2( -uTime * 0.23, uTime * 0.19 ) ) * 0.7 + n * 0.3 );
  gl_FragColor = vec4( mix( vec3( 0.13, 0.1, 0.09 ), vec3( 1.0, 0.36, 0.05 ), hot ), clamp( 0.3 + 0.45 * n + 0.3 * hot, 0.0, 0.85 ) );
  #include <colorspace_fragment>
}`;
const fire_room = G((r) => {
  r.look({ floor: { tex: "carpet", color: "#4a3e38" }, wall: { tex: "plaster", color: "#b9967a", bands: [{ y0: 0, y1: 0.9, color: "#6e4a36" }, { y0: 2.2, y1: r.H, color: "#3c302a" }] }, skirt: "#2a201c", ceil: { tex: "ceiling", color: "#5a4a42" } });
  r.mood = { ...r.mood, ambient: 0.58, color: "#ffa868", env: 0.3, key: 0.5, keyColor: "#ff9a50", fog: 0.024, fogColor: "#4a1e08" };
  r.loop("blaze", 0, 1, 0, { vol: 0.75 });
  // a calm office, as far as anybody here is concerned
  const screens = ["TEMP: 451\u00b0F\n\nWithin\ntolerance", "FIRE.EXE\n\nis not\nresponding", "TO DO:\n1. Reply all\n2. Stop, drop\n   and roll", "INBOX (1)\n\nRE: Is it warm\nin here?"];
  const desks = [[-2.7, -1.5, 0], [2.7, -1.5, 0], [-2.7, 2.0, Math.PI], [2.7, 2.0, Math.PI]].map(([x, z, ry], i) => desk(r, x, z, ry, { screen: screens[i], ink: "#ffcf8a" }));
  const lines = ["Fire drill. We do them live now.", "Relax. It's been on fire since the merger.", "Feel that? That's what passion feels like.", "It's a team-building fire. Very bonding.", "Facilities says it's within tolerance.", "I asked for a warmer office. I should have been more specific."];
  const staff = desks.map((d, i) => { const a = sitter(r, d, [1, 7, 10, 12][i]); a.title = "Colleague"; chatty(r, a, lines); return a; });
  const cabs = [[-5.2, -3.6], [-5.2, -3.1], [5.2, 3.4], [5.2, 2.9]].map(([x, z]) => r.prop("filing_cabinet", x, z, { ry: x < 0 ? Math.PI / 2 : -Math.PI / 2, color: "#3a3430" }));
  const bin = r.prop("trash_bin", 4.6, -3.9), cooler = r.prop("water_cooler", -5.2, 3.6, { ry: Math.PI / 2 }), plant = r.prop("plant", 5, -1.4, { color: "#2a2420" });
  const ext = r.wallPoint("E", -2.8, 0.16); const exHandle = r.prop("extinguisher", ext.x, ext.z, { ry: ext.ry });
  // the flames
  const F = [], add = (x, y, z, w, h) => F.push({ x, y, z, w, h, k: 1, out: 0 });
  for (const d of desks) for (const [lx, lz, h] of [[-0.55, -0.12, 0.8], [0.6, -0.05, 0.65], [0.15, 0.18, 0.5]]) { const [x, z] = d.at(lx, lz); add(x, d.topY, z, 0.5, h * rand(0.8, 1.2)); }
  const cabTop = model("filing_cabinet").box.max.y;
  for (const c of cabs) add(c.x, cabTop, c.z, 0.55, rand(0.7, 1));
  add(bin.x, 0.45, bin.z, 0.7, 1.2); add(plant.x, 0.5, plant.z, 0.6, 0.9);
  const step = 0.55 / Math.min(1, r.quality.crowd + 0.2);
  for (const wall of ["N", "S", "E", "W"]) {
    const span = r.span(wall);
    for (let u = -span / 2 + 0.3; u <= span / 2 - 0.3; u += step * rand(0.8, 1.2)) {
      if (r.nearDoor(wall, u, 0.45, 1)) continue;
      const p = r.wallPoint(wall, u, rand(0.18, 0.32)), corner = Math.abs(u) > span / 2 - 0.9;
      if (r.blocksDoor(p.x, p.z, 0.3)) continue;
      add(p.x, 0, p.z, rand(0.7, 1.1), corner ? rand(2.3, 3) : rand(1, 2.3));
      if (Math.random() < 0.5) { const q = r.wallPoint(wall, u + rand(-0.2, 0.2), rand(0.5, 0.75)); if (!r.blocksDoor(q.x, q.z, 0.3)) add(q.x, 0, q.z, rand(0.5, 0.8), rand(0.4, 0.9)); }
    }
  }
  // and patches on the floor, which you can walk straight through
  const patches = [];
  for (let i = 0, tries = 0; i < crowd(r, 16) && tries < 80; tries++) { const x = rand(-4.6, 4.6), z = rand(-4, 4); if (!r.free(x, z, 0.45) || r.blocksDoor(x, z, 0.4) || patches.some((p) => Math.hypot(p.x - x, p.z - z) < 1.3)) continue; patches.push({ x, z }); i++; for (let j = 0; j < 3; j++) add(x + rand(-0.25, 0.25), 0, z + rand(-0.25, 0.25), rand(0.45, 0.7), rand(0.35, 0.8)); }
  const geo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), seeds = new Float32Array(F.length).map(() => Math.random());
  geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 1));
  const time = { value: 0 };
  const flames = new THREE.InstancedMesh(geo, r.own(new THREE.ShaderMaterial({ uniforms: { uTime: time }, vertexShader: FLAME_VERT, fragmentShader: FLAME_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })), F.length);
  flames.frustumCulled = false; flames.castShadow = false; flames.receiveShadow = false; r.add(flames);
  const MM = new THREE.Matrix4(), PV = new THREE.Vector3(), SV = new THREE.Vector3(), Q0 = new THREE.Quaternion();
  const place = (f, i) => flames.setMatrixAt(i, MM.compose(PV.set(f.x, f.y, f.z), Q0, SV.set(f.w * Math.max(0.001, f.k), f.h * Math.max(0.001, f.k), 1)));
  F.forEach(place);
  // smoke under the ceiling
  const smoke = new THREE.Mesh(new THREE.PlaneGeometry(r.W, r.D), r.own(new THREE.ShaderMaterial({ uniforms: { uTime: time }, vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }", fragmentShader: SMOKE_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide })));
  smoke.rotation.x = Math.PI / 2; smoke.position.y = r.H - 0.12; r.add(smoke);
  // light from the fire
  const lamps = [[0, -r.hd + 0.8], [0, r.hd - 0.8], [-r.hw + 0.8, 0], [r.hw - 0.8, 0], [0, 0.2]].map(([x, z], i) => r.lamp(x, i === 4 ? r.H - 0.4 : 1.1, z, { color: i === 4 ? "#ff9a50" : "#ff6a1a", power: i === 4 ? 0.75 : 1.3, reach: 7 }));
  let warm = 0;
  r.tick((dt) => { if (r.here && r.t > warm && patches.some((p) => r.range(p.x, p.z) < 0.5)) { warm = r.t + 25; r.msg(pick(["Warm. Pleasantly warm. Like a hug from a toaster.", "You're standing in a fire. It's fine. The fire is a professional.", "Not even your socks are singed. This fire has excellent manners."])); } });
  let reignite = 0;
  r.tick((dt, t) => {
    time.value = t % 1000;
    lamps.forEach((l, i) => { l.on = 0.78 + 0.14 * Math.sin(t * 11 + i * 2) + 0.1 * Math.sin(t * 23.7 + i); });
    let moved = false;
    for (let i = 0; i < F.length; i++) { const f = F[i]; f.out = Math.max(0, f.out - dt); const want = f.out > 0 ? 0 : 1; if (Math.abs(f.k - want) > 0.002) { f.k = damp(f.k, want, f.out > 0 ? 9 : 2.5, dt); place(f, i); moved = true; if (f.out === 0 && f.k > 0.1 && f.k < 0.2 && reignite < r.t) { reignite = r.t + 0.5; r.sfx("whoosh", f.x, f.y + 0.5, f.z, { vol: 0.5 }); } } }
    if (moved) flames.instanceMatrix.needsUpdate = true;
  });
  r.every(0.05, 0.12, () => { if (!r.here) return; const f = pick(F); if (f.k > 0.5) r.burst("spark", f.x, f.y + f.h * 0.6, f.z, 1, { up: 1.3, gravity: -0.25, speed: [0.05, 0.35], life: [1.2, 2.6], drag: 0.4, size: [0.02, 0.045] }); });
  r.every(0.3, 0.7, () => { if (r.here) r.burst("darksmoke", rand(-4.5, 4.5), r.H - 0.5, rand(-4, 4), 1, { alpha: 0.35, life: [2, 4], size: [0.4, 0.8], up: 0.1 }); });
  r.every(0.5, 1.2, () => { if (r.here) r.burst("bubble", cooler.x, 1.2, cooler.z, 2, { up: 0.6 }); });
  // the extinguisher works. For a bit.
  r.use({ prop: exHandle, size: 0.35, label: "USE EXTINGUISHER", on: () => {
    const D = r.lookDir, tx = r.p.x + D.x * 1.8, tz = r.p.z + D.z * 1.8;
    r.sfx("spray", r.p.x, 1.2, r.p.z); r.burst("smoke", tx, 0.8, tz, 40, { spread: 0.6, speed: [0.5, 2], life: [1, 2.2] });
    let n = 0; for (const f of F) if (Math.hypot(f.x - tx, f.z - tz) < 2) { f.out = rand(3, 4.5); n++; }
    r.msg(n ? pick(["It's out! It's... no. It's back. It was just catching its breath.", "The fire reads the label on the extinguisher and laughs.", "Fire: paused. Not cancelled."]) : "You extinguish some air. It's now very safe air.");
  } });
  r.use({ x: bin.x, y: 1, z: bin.z, size: 0.45, label: "TOAST A MARSHMALLOW", on: () => { r.sfx("spark", bin.x, 1, bin.z); r.burst("spark", bin.x, 1.1, bin.z, 14, { up: 1.5 }); r.msg(pick(["Golden brown. Facilities would like one too.", "You burnt it. Just like the quarterly report.", "Perfect. HR has been notified of your perfect marshmallow."])); } });
  r.onEnter((v) => { if (v > 1) return; r.after(0.6, () => r.sfx("alarm", 0, r.H - 0.3, 0, { vol: 0.22 })); r.after(1.6, () => { r.msg("Don't worry: the fire has done its health and safety training. It won't hurt you."); r.say(staff[0], "Don't mind the alarm. It's being dramatic."); }); });
  r.sign("Fire drill in progress. Please continue working.", { style: "caution", w: 0.9, y: 1.75 }); r.sign("Smoking area: the whole room.", { w: 0.7, y: 1.75 }); r.poster("Passion", "Is a desk on fire.");
});

export default { smaller_room, mirror_maze, rainbow_room, bunny_room, fire_room };
