/*
 * The last room: Gaby's Arcade, the website, as a place. The colors, fonts, chamfered cards,
 * starry background and horizon grid come from the site's style sheet; the machines show the
 * games of data/catalog.js (copied by tools/sync_arcade.mjs). The machine called THE OFFICE
 * ESCAPE stands behind the pillar in the middle, and using it ends the run.
 */
import * as THREE from "three";
import { GAMES, ATLAS } from "../data/arcade_games.js";
import { boxGeo, cylGeo, mergeGeo, at, dressGeometry } from "../world/geometry.js";
import { canvasTexture, fitText, panel } from "../core/signs.js";
import { glow } from "../core/materials.js";
import { chatty } from "./common.js";
import { top10 } from "../ui/leaderboard.js";
import { clamp, formatTime, pick, rand, smooth } from "../core/util.js";

const C = { bg: "#070b16", deep: "#04060d", panel: "#0e1629", raised: "#15203a", text: "#edf2ff", soft: "#bcc8e2", cyan: "#45e0ff", blue: "#4d8dff", violet: "#a283ff", amber: "#ffc24a", red: "#ff8a8a", green: "#5ff0b2" };
const DISPLAY = "Oxanium, Sora, Arial, sans-serif";
const OWN = "the_office_escape";
const SCREEN = { y: 1.36, z: 0.134, tilt: -0.218, w: 0.575, h: 0.455 }, MARQUEE = { y: 1.74, z: 0.317, w: 0.64, h: 0.2 };
const PILLAR = { x: 0, z: -1.2, r: 1.55 };

let atlas = null; // shared by every visit
function atlasTexture() {
  if (atlas) return atlas;
  atlas = new THREE.TextureLoader().load(new URL(`../../${ATLAS.file}`, import.meta.url).href, (t) => { t.ready = true; t.waiting?.forEach((f) => f(t.image)); });
  atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 4; atlas.waiting = [];
  return atlas;
}
const withAtlas = (fn) => { const t = atlasTexture(); if (t.ready) fn(t.image); else t.waiting.push(fn); };
const drawTile = (g, img, i, x, y, w, h = w) => { const s = img.width / ATLAS.cols; g.drawImage(img, (i % ATLAS.cols) * s, Math.floor(i / ATLAS.cols) * s, s, s, x, y, w, h); };

/** The site's panel shape: two corners cut off. */
function chamfer(g, x, y, w, h, c) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + w - c, y); g.lineTo(x + w, y + c); g.lineTo(x + w, y + h); g.lineTo(x + c, y + h); g.lineTo(x, y + h - c); g.closePath(); }
const brand = (g, x0, x1) => { const s = g.createLinearGradient(x0, 0, x1, 0); s.addColorStop(0, C.cyan); s.addColorStop(0.55, C.blue); s.addColorStop(1, C.violet); return s; };
function spaced(g, text, x, y, size, color, weight = 800) { g.font = `${weight} ${size}px ${DISPLAY}`; g.letterSpacing = `${size * 0.06}px`; g.textAlign = "left"; g.textBaseline = "middle"; g.fillStyle = color; g.fillText(text, x, y); const w = g.measureText(text).width; g.letterSpacing = "0px"; return w; }

/** Light that is drawn, not modeled: black is invisible. */
function light(r, tex, w, h, power = 1) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  m.material.color.setScalar(power); m.userData.own = true; r.add(m); return m;
}
/** Glowing tubes, drawn with a function that traces the path. */
function neon(r, w, h, color, trace, size = 256) {
  const tw = Math.round(size * Math.min(2, w / h > 1 ? w / h : 1)), th = Math.round(size * (w / h > 1 ? Math.max(1, tw / size / (w / h) ) : h / w));
  return light(r, canvasTexture(tw, th, (g) => { g.fillStyle = "#000"; g.fillRect(0, 0, tw, th); g.lineJoin = g.lineCap = "round"; for (const [lw, blur, c, a] of [[15, 26, color, 0.5], [9, 12, color, 1], [3.4, 0, "#ffffff", 0.95]]) { g.globalAlpha = a; g.lineWidth = lw; g.strokeStyle = c; g.shadowColor = color; g.shadowBlur = blur; trace(g, tw, th); } }), w, h, 1.25);
}
const SHAPES = {
  bolt: (g, w, h) => { g.beginPath(); for (const [x, y] of [[0.6, 0.12], [0.3, 0.54], [0.49, 0.54], [0.4, 0.88], [0.7, 0.42], [0.51, 0.42]]) g.lineTo(x * w, y * h); g.closePath(); g.stroke(); },
  heart: (g, w, h) => { g.beginPath(); g.moveTo(w * 0.5, h * 0.83); g.bezierCurveTo(w * 0.02, h * 0.5, w * 0.2, h * 0.08, w * 0.5, h * 0.34); g.bezierCurveTo(w * 0.8, h * 0.08, w * 0.98, h * 0.5, w * 0.5, h * 0.83); g.stroke(); },
  pad: (g, w, h) => { g.beginPath(); g.roundRect(w * 0.12, h * 0.3, w * 0.76, h * 0.42, h * 0.2); g.stroke(); g.beginPath(); g.moveTo(w * 0.3, h * 0.42); g.lineTo(w * 0.3, h * 0.6); g.moveTo(w * 0.21, h * 0.51); g.lineTo(w * 0.39, h * 0.51); g.stroke(); for (const [x, y] of [[0.66, 0.56], [0.75, 0.46]]) { g.beginPath(); g.arc(x * w, y * h, w * 0.035, 0, 7); g.stroke(); } },
  star: (g, w, h) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * 0.6283, k = i % 2 ? 0.17 : 0.39; g.lineTo(w / 2 + Math.cos(a) * w * k, h / 2 + Math.sin(a) * h * k); } g.closePath(); g.stroke(); },
  rocket: (g, w, h) => { g.beginPath(); g.moveTo(w * 0.5, h * 0.1); g.quadraticCurveTo(w * 0.74, h * 0.34, w * 0.64, h * 0.68); g.lineTo(w * 0.36, h * 0.68); g.quadraticCurveTo(w * 0.26, h * 0.34, w * 0.5, h * 0.1); g.moveTo(w * 0.36, h * 0.55); g.lineTo(w * 0.2, h * 0.76); g.lineTo(w * 0.38, h * 0.68); g.moveTo(w * 0.64, h * 0.55); g.lineTo(w * 0.8, h * 0.76); g.lineTo(w * 0.62, h * 0.68); g.moveTo(w * 0.44, h * 0.76); g.lineTo(w * 0.5, h * 0.92); g.lineTo(w * 0.56, h * 0.76); g.stroke(); g.beginPath(); g.arc(w * 0.5, h * 0.4, w * 0.07, 0, 7); g.stroke(); },
};
const words = (text, size = 0.62) => (g, w, h) => { g.font = `700 ${h * size}px ${DISPLAY}`; g.textAlign = "center"; g.textBaseline = "middle"; g.strokeText(text, w / 2, h * 0.53, w * 0.94); };

/** Every machine's screen in one draw call: the game's icon, scanlines, a blinking caption. */
function screensMaterial(captions) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: atlasTexture() }, words: { value: captions }, time: { value: 0 }, grid: { value: new THREE.Vector2(ATLAS.cols, ATLAS.rows) }, hit: { value: -1 }, hitTime: { value: 9 } },
    vertexShader: "attribute vec4 aGame; varying vec2 vUv; varying vec4 vGame; void main() { vUv = uv; vGame = aGame; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
    fragmentShader: /* glsl */ `
      uniform sampler2D map, words; uniform float time, hit, hitTime; uniform vec2 grid; varying vec2 vUv; varying vec4 vGame; // tile x, tile y, soon, number
      vec3 tile( vec2 p, float blur ) { p = clamp( p, 0.012, 0.988 ); return texture2D( map, vec2( ( vGame.x + p.x ) / grid.x, 1.0 - ( vGame.y + 1.0 - p.y ) / grid.y ), blur ).rgb; }
      void main() {
        float t = time + vGame.w * 2.7; vec2 uv = vUv;
        vec2 q = uv * 2.0 - 1.0; q *= 1.0 + dot( q, q ) * 0.018; uv = q * 0.5 + 0.5; // a slightly curved tube
        float press = vGame.w == hit ? smoothstep( 1.2, 0.0, hitTime ) : 0.0;
        float tear = step( 0.992, fract( sin( floor( t * 3.0 ) * 12.9 + vGame.w ) * 43758.5 ) ) + press * 0.7;
        uv.x += tear * 0.05 * sin( uv.y * 40.0 + time * 50.0 );
        float aspect = 1.264; vec2 p = vec2( ( uv.x - 0.5 ) * aspect + 0.5, uv.y );
        float zoom = 1.0 - 0.035 * ( 1.0 + sin( t * 0.5 ) ); vec2 z = ( p - 0.5 ) * zoom + 0.5 + vec2( 0.0, 0.012 * sin( t * 0.33 ) );
        vec3 c = mix( tile( vec2( uv.x, uv.y ), 5.0 ) * 0.4, tile( z, 0.0 ), step( abs( p.x - 0.5 ), 0.5 ) );
        // caption along the bottom
        float blink = step( fract( t * 0.55 ), 0.62 ), row = step( 0.5, vGame.z );
        vec2 s = vec2( ( uv.x - 0.14 ) / 0.72, ( uv.y - 0.035 ) / 0.15 );
        if ( s.x > 0.0 && s.x < 1.0 && s.y > 0.0 && s.y < 1.0 ) { vec4 w = texture2D( words, vec2( s.x, ( s.y + 1.0 - row ) * 0.5 ) ); c = mix( c, w.rgb, w.a * blink ); }
        c *= 0.86 + 0.14 * sin( uv.y * 300.0 ); c += 0.07 * smoothstep( 0.1, 0.0, abs( fract( uv.y + t * 0.16 ) - 0.5 ) );
        c *= 1.0 - 0.55 * pow( max( abs( q.x ), abs( q.y ) ), 7.0 ); c += press * vec3( 0.5, 0.75, 0.9 );
        if ( abs( q.x ) > 1.0 || abs( q.y ) > 1.0 ) c = vec3( 0.0 );
        gl_FragColor = vec4( c * 1.25, 1.0 );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

function build(r) {
  r.look({ floor: { tex: "carpet", color: "#141c36" }, wall: { tex: "plaster", color: "#1c2850", bands: [{ y0: 0, y1: 1.1, color: "#101935" }, { y0: 3.7, y1: 5, color: "#0b1228" }], rails: [[2.35, 0.05, 0.05, C.cyan, "glow"], [2.5, 0.025, 0.04, C.violet, "glow"], [3.7, 0.04, 0.05, C.blue, "glow"]] }, skirt: "#0a1022", ceil: { tex: "plaster", color: "#0c1226" } });
  r.mood = { ...r.mood, ambient: 0.34, color: "#aebcff", env: 0.5, key: 0.5, keyColor: "#cfdcff", fog: 0.008, fogColor: C.bg, exposure: 1.05 }; r.music = "arcade"; 
  const rest = GAMES.map((g, i) => ({ ...g, tile: i })).filter((g) => g.folder !== OWN), own = GAMES.findIndex((g) => g.folder === OWN), rng = r.rng;

  // ---------- the machines ----------
  const spots = []; for (const z of [-5.4, -3.7, -2, 0.3, 2, 3.7]) spots.push([-11.4, z, Math.PI / 2], [11.4, z, -Math.PI / 2]); for (const x of [5.4, 7.1, 8.8]) spots.push([-x, -8.4, 0], [x, -8.4, 0]); for (const z of [-2.2, -0.5, 1.2]) for (const [x, ry] of [[-6.05, Math.PI / 2], [-6.95, -Math.PI / 2], [6.95, Math.PI / 2], [6.05, -Math.PI / 2]]) spots.push([x, z, ry]);
  const order = rng.shuffle(rest).slice(0, spots.length), looks = [["#1d2b5c", C.cyan], ["#31215e", C.violet], ["#13324f", C.blue], ["#2b1740", "#ff7fd0"], ["#123a3c", C.green]];
  const quads = { pos: [], uv: [], game: [], idx: [] }, names = { pos: [], uv: [], idx: [] }, v = new THREE.Vector3(), m4 = new THREE.Matrix4(), tilt = new THREE.Matrix4(), NC = 4, NR = Math.ceil(order.length / NC);
  const addQuad = (o, mat, w, h, uv) => { const n = o.pos.length / 3; for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { v.set((a - 0.5) * w, (b - 0.5) * h, 0).applyMatrix4(mat); o.pos.push(v.x, v.y, v.z); o.uv.push(...uv(a, b)); } o.idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  const place = (x, z, ry, y, dz, rx) => m4.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1)).multiply(tilt.makeRotationX(rx).setPosition(0, y, dz)).clone();
  const machines = order.map((g, i) => {
    const [x, z, ry] = spots[i], [body, trim] = looks[(i * 3 + (i >> 2)) % looks.length];
    r.prop("arcade_cabinet", x, z, { ry, color: body, colors: { Trim: trim }, keep: true });
    addQuad(quads, place(x, z, ry, SCREEN.y + 0.002, SCREEN.z + 0.009, SCREEN.tilt), SCREEN.w, SCREEN.h, (a, b) => [a, b]); for (let k = 0; k < 4; k++) quads.game.push(g.tile % ATLAS.cols, Math.floor(g.tile / ATLAS.cols), g.soon ? 1 : 0, i);
    addQuad(names, place(x, z, ry, MARQUEE.y, MARQUEE.z + 0.006, 0), MARQUEE.w, MARQUEE.h, (a, b) => [((i % NC) + a) / NC, 1 - (Math.floor(i / NC) + 1 - b) / NR]);
    const f = [Math.sin(ry), Math.cos(ry)];
    r.use({ x: x + f[0] * 0.3, y: 1.25, z: z + f[1] * 0.3, size: 0.4, range: 1.7, label: `PLAY ${g.title.toUpperCase()}`, on: () => { mat.uniforms.hit.value = i; mat.uniforms.hitTime.value = 0; r.sfx("coin", x, 1, z); r.after(0.35, () => r.sfx(pick(["zap", "boing", "beep", "whoosh"]), x, 1.2, z)); r.msg(g.soon ? pick([`${g.title} is coming soon. Your coin falls back out.`, `${g.title}: still in the lab. The machine says "patience".`]) : pick([`${g.title}. Great game. Not the one that gets you out of here.`, `${g.title} wants a coin. You have a paper clip.`, `You could play ${g.title} all day. The clock agrees, loudly.`])); } });
    return { g, x, z, ry };
  });
  for (const s of spots.slice(order.length)) r.prop("plant", s[0], s[1], { color: "#1d2b5c" }); // a free place until the next game is ready
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(quads.pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(quads.uv, 2)); geo.setAttribute("aGame", new THREE.Float32BufferAttribute(quads.game, 4)); geo.setIndex(quads.idx);
  const captions = r.own(canvasTexture(512, 128, (g) => { g.clearRect(0, 0, 512, 128); for (const [y, t, bg, ink] of [[0, "COMING SOON", C.amber, "#04101c"], [64, "INSERT COIN", C.cyan, "#04101c"]]) { g.fillStyle = bg; chamfer(g, 40, y + 5, 432, 54, 14); g.fill(); g.font = `800 38px ${DISPLAY}`; g.fillStyle = ink; g.textAlign = "center"; g.textBaseline = "middle"; g.letterSpacing = "3px"; g.fillText(t, 256, y + 34); } }));
  const mat = r.own(screensMaterial(captions)); r.add(new THREE.Mesh(geo, mat));
  const ng = new THREE.BufferGeometry(); ng.setAttribute("position", new THREE.Float32BufferAttribute(names.pos, 3)); ng.setAttribute("uv", new THREE.Float32BufferAttribute(names.uv, 2)); ng.setIndex(names.idx);
  const plates = r.own(canvasTexture(NC * 384, NR * 120, (g) => order.forEach((o, i) => { const x = (i % NC) * 384, y = Math.floor(i / NC) * 120; g.save(); g.translate(x, y); const bg = g.createLinearGradient(0, 0, 384, 120), k = looks[(i * 3 + (i >> 2)) % looks.length]; bg.addColorStop(0, k[0]); bg.addColorStop(1, C.deep); g.fillStyle = bg; g.fillRect(0, 0, 384, 120); g.strokeStyle = k[1]; g.lineWidth = 4; chamfer(g, 8, 8, 368, 104, 18); g.stroke(); g.shadowColor = k[1]; g.shadowBlur = 14; fitText(g, o.title.toUpperCase(), 26, 14, 332, 92, { max: 54, min: 16, weight: 800, color: "#ffffff", font: DISPLAY, leading: 1.08 }); g.restore(); })));
  const pm = r.own(new THREE.MeshBasicMaterial({ map: plates })); pm.color.setScalar(1.25); r.add(new THREE.Mesh(ng, pm));
  r.tick((dt) => { mat.uniforms.time.value += dt; mat.uniforms.hitTime.value += dt; }); r.every(0.5, 1.8, () => { const m = pick(machines); r.sfx(pick(["beep", "digit", "coin", "boing", "zap", "pop", "whoosh"]), m.x, 1.2, m.z, { vol: 0.16, rate: rand(0.8, 1.7) }); });

  // ---------- floor, ceiling and wall light ----------
  const carpet = canvasTexture(1024, 1024, (g) => { g.fillStyle = "#000"; g.fillRect(0, 0, 1024, 1024); const tone = [C.cyan, C.violet, C.blue, "#ff7fd0", C.amber, C.green]; let s = 77; const q = () => ((s = (s * 16807) % 2147483647) / 2147483647); g.lineJoin = "round"; g.lineCap = "round"; for (let i = 0; i < 58; i++) { const x = 70 + q() * 884, y = 70 + q() * 884, a = q() * 6.28, k = 16 + q() * 26; g.save(); g.translate(x, y); g.rotate(a); g.strokeStyle = g.fillStyle = tone[i % tone.length]; g.lineWidth = 6; const t = i % 6; g.beginPath(); if (t === 0) { g.arc(0, 0, k, 0, 7); g.stroke(); } else if (t === 1) { g.moveTo(-k, k * 0.7); g.lineTo(k, k * 0.7); g.lineTo(0, -k); g.closePath(); g.stroke(); } else if (t === 2) { g.moveTo(-k * 2, 0); for (let j = 1; j < 6; j++) g.lineTo(-k * 2 + j * k * 0.8, j % 2 ? -k * 0.6 : k * 0.6); g.stroke(); } else if (t === 3) { g.rect(-k * 0.7, -k * 0.7, k * 1.4, k * 1.4); g.stroke(); } else if (t === 4) { for (let j = 0; j < 3; j++) { g.beginPath(); g.arc((j - 1) * 20, 0, 6, 0, 7); g.fill(); } } else { g.moveTo(-k * 2, 0); g.bezierCurveTo(-k, -k * 2, k, k * 2, k * 2, 0); g.stroke(); } g.restore(); } for (let i = 0; i < 260; i++) { g.globalAlpha = 0.25 + q() * 0.6; g.fillStyle = "#cfe0ff"; g.fillRect(q() * 1024, q() * 1024, 2.4, 2.4); } });
  carpet.wrapS = carpet.wrapT = THREE.RepeatWrapping; carpet.repeat.set(r.W / 6, r.D / 6); const fl = light(r, carpet, r.W - 0.1, r.D - 0.1, 0.16); fl.rotation.x = -Math.PI / 2; fl.position.y = 0.006;
  const sky = canvasTexture(1024, 768, (g, w, h) => { g.fillStyle = "#000"; g.fillRect(0, 0, w, h); for (const [x, y, k, c] of [[0.82, 0.1, 0.5, "rgba(77,141,255,.5)"], [0.08, 0.4, 0.45, "rgba(162,131,255,.42)"], [0.5, 0.9, 0.4, "rgba(69,224,255,.22)"]]) { const b = g.createRadialGradient(x * w, y * h, 0, x * w, y * h, k * w); b.addColorStop(0, c); b.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = b; g.fillRect(0, 0, w, h); } for (let i = 0; i < 420; i++) { g.globalAlpha = 0.25 + Math.random() * 0.75; g.fillStyle = Math.random() < 0.3 ? "#bed7ff" : "#fff"; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 0.5 + Math.random() ** 4 * 2, 0, 7); g.fill(); } });
  const stars = light(r, sky, r.W - 0.1, r.D - 0.1, 0.9); stars.rotation.x = Math.PI / 2; stars.position.y = r.H - 0.02;
  const tube = (pts, color, y) => { const s = []; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); s.push(at(boxGeo(L + 0.05, 0.05, 0.05, color, "glow"), (p[0] + q[0]) / 2, y, (p[1] + q[1]) / 2, -Math.atan2(q[1] - p[1], q[0] - p[0]))); }); return s; }, cut = (w, d, c) => [[-w, -d], [w - c, -d], [w, -d + c], [w, d], [-w + c, d], [-w, d - c]];
  r.mesh(mergeGeo([...tube(cut(8.6, 6, 1.6), C.cyan, 4.55), ...tube(cut(8.1, 5.5, 1.5), C.violet, 4.7)]), 0, 0, 0, undefined, false);
  for (const [x, z, c, p] of [[-9, -3.5, C.cyan, 1.1], [9, -3.5, C.violet, 1.2], [-9, 3.6, C.violet, 1], [9, 3.6, C.cyan, 1], [0, 5.6, C.blue, 1.4], [-6, -7, "#ff7fd0", 0.8], [6, -7, C.blue, 0.9], [0, -7, C.cyan, 1]]) r.lamp(x, 3.6, z, { color: c, power: p, reach: 8 });
  const lamps = [r.lamp(-3.6, 3, 1.5, { color: C.violet, power: 0.8, reach: 6, bake: false }), r.lamp(3.6, 3, 1.5, { color: C.cyan, power: 0.8, reach: 6, bake: false })]; r.tick((_, t) => lamps.forEach((l, i) => { l.on = 0.75 + 0.25 * Math.sin(t * 1.1 + i * 3); }));

  // ---------- the pillar in the middle ----------
  const P = PILLAR, side = [], ring = []; r.round(P.x, P.z, P.r * 0.97, 5); side.push(at(dressGeometry(new THREE.CylinderGeometry(P.r, P.r, r.H, 6), "#121c3c", "gloss"), P.x, r.H / 2, P.z, 0)); for (const [y, c] of [[0.12, C.cyan], [0.85, C.violet], [4.35, C.blue]]) ring.push(at(dressGeometry(new THREE.CylinderGeometry(P.r + 0.03, P.r + 0.03, 0.05, 6, 1, true), c, "glow"), P.x, y, P.z)); for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; ring.push(at(boxGeo(0.045, r.H, 0.045, i % 2 ? C.cyan : C.violet, "glow"), P.x + Math.sin(a) * P.r, r.H / 2, P.z + Math.cos(a) * P.r, a)); } r.mesh(mergeGeo(side), 0, 0, 0); r.mesh(mergeGeo(ring), 0, 0, 0, undefined, false);
  // the sign over the pillar, in front of the door: the site's own wordmark
  const word = (g, w, h, s, y) => { g.font = `800 ${s}px ${DISPLAY}`; g.letterSpacing = `${s * 0.06}px`; const a = g.measureText("GABY’S ").width, b = g.measureText("ARCADE").width, x = (w - a - b) / 2; g.shadowColor = "rgba(120,170,255,.9)"; g.shadowBlur = s * 0.25; spaced(g, "GABY’S ", x, y, s, C.text); spaced(g, "ARCADE", x + a, y, s, brand(g, x + a, x + a + b)); g.shadowBlur = 0; };
  const banner = r.own(canvasTexture(1024, 256, (g, w, h) => { const bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, "#101c3a"); bg.addColorStop(0.55, "#0c1328"); bg.addColorStop(1, "#150f33"); g.fillStyle = C.deep; g.fillRect(0, 0, w, h); g.fillStyle = bg; chamfer(g, 8, 8, w - 16, h - 16, 44); g.fill(); g.strokeStyle = C.cyan; g.lineWidth = 6; g.stroke(); word(g, w, h, 112, 112); g.font = "600 34px Sora, sans-serif"; g.fillStyle = C.soft; g.textAlign = "center"; g.fillText("A playground for imagination!", w / 2, 200); }));
  const sign = panel(banner, 4.6, 1.15, { glow: 1.35 }); sign.position.set(P.x, 3.35, P.z + P.r + 0.1); r.add(sign); r.mesh(boxGeo(4.68, 1.23, 0.1, "#0a1022", "metal"), P.x, 3.35, P.z + P.r + 0.04);
  const round = r.own(canvasTexture(512, 512, (g) => { g.fillStyle = "#000"; g.fillRect(0, 0, 512, 512); })); withAtlas((img) => { if (r.gone) return; round.redraw((g) => { g.clearRect(0, 0, 512, 512); g.save(); g.beginPath(); g.arc(256, 256, 244, 0, 7); g.clip(); drawTile(g, img, ATLAS.logo, 0, 0, 512); g.restore(); g.strokeStyle = C.cyan; g.lineWidth = 10; g.beginPath(); g.arc(256, 256, 246, 0, 7); g.stroke(); }); }); const disc = new THREE.Mesh(new THREE.CircleGeometry(0.72, 48), r.own(new THREE.MeshBasicMaterial({ map: round }))); disc.material.color.setScalar(1.2); disc.position.set(P.x, 1.78, P.z + P.r * 0.866 + 0.26); r.add(disc); r.mesh(at(cylGeo(0.76, 0.76, 0.1, "#0a1022", "metal", 48), 0, 0, 0, 0, Math.PI / 2), P.x, 1.78, P.z + P.r * 0.866 + 0.2);

  // ---------- THE OFFICE ESCAPE ----------
  const sx = P.x, sz = P.z - P.r - 0.75, k = 1.16, star = r.rig("arcade_cabinet", sx, sz, { y: 0.12, ry: Math.PI, s: k, colors: { Cabinet: "#153528", Trim: C.amber } }); r.mesh(mergeGeo([at(cylGeo(1.15, 1.2, 0.12, "#0e1629", "gloss", 40), 0, 0.06, 0), at(dressGeometry(new THREE.TorusGeometry(1.17, 0.025, 8, 64), C.amber, "glow"), 0, 0.11, 0, 0, Math.PI / 2)]), sx, 0, sz);
  const st = r.own(canvasTexture(640, 506, (g) => { g.fillStyle = C.deep; g.fillRect(0, 0, 640, 506); })), mt = r.own(canvasTexture(768, 240, (g) => { const b = g.createLinearGradient(0, 0, 768, 0); b.addColorStop(0, "#0d241b"); b.addColorStop(0.5, "#1b4232"); b.addColorStop(1, "#0d241b"); g.fillStyle = b; g.fillRect(0, 0, 768, 240); g.strokeStyle = C.amber; g.lineWidth = 8; g.strokeRect(12, 12, 744, 216); g.shadowColor = C.amber; g.shadowBlur = 22; fitText(g, "THE OFFICE ESCAPE", 30, 26, 708, 188, { max: 92, weight: 800, color: "#fff3cf", font: DISPLAY, leading: 1.05 }); }));
  const s1 = panel(st, SCREEN.w, SCREEN.h, { glow: 1.35 }), m1 = panel(mt, MARQUEE.w, MARQUEE.h, { glow: 1.5 }); s1.position.set(0, SCREEN.y + 0.002, SCREEN.z + 0.009); s1.rotation.x = SCREEN.tilt; m1.position.set(0, MARQUEE.y, MARQUEE.z + 0.006); star.obj.add(s1, m1);
  let art = null, page = 0; withAtlas((img) => { art = img; }); const paint = () => st.redraw((g, w, h) => { g.fillStyle = C.deep; g.fillRect(0, 0, w, h); if (art && page % 3 !== 2) { g.save(); g.globalAlpha = 0.35; drawTile(g, art, own, -10, -80, w + 20, w + 20); g.globalAlpha = 1; drawTile(g, art, own, (w - h) / 2, 0, h); g.restore(); if (page % 3 === 1) { g.fillStyle = "rgba(4,6,13,.72)"; g.fillRect(0, h - 92, w, 92); fitText(g, "USE ME TO ESCAPE", 40, h - 84, w - 80, 76, { max: 50, weight: 800, color: C.amber, font: DISPLAY }); } } else { fitText(g, "THE OFFICE ESCAPE", 40, 60, w - 80, 270, { max: 110, weight: 800, color: "#fff3cf", font: DISPLAY, leading: 1.08 }); fitText(g, "PRESS START", 120, 370, w - 240, 80, { max: 56, weight: 800, color: C.amber, font: DISPLAY }); } g.fillStyle = "rgba(0,0,0,.2)"; for (let i = 0; i < h; i += 4) g.fillRect(0, i, w, 1.6); }); r.every(1.1, 1.1, () => { page++; paint(); }); withAtlas(paint);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(1.5, 4.9, 40, 1, true), r.own(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { on: { value: 1 } }, vertexShader: "varying float vH; varying vec3 vN, vV; void main() { vH = uv.y; vec4 p = modelViewMatrix * vec4( position, 1.0 ); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }", fragmentShader: "uniform float on; varying float vH; varying vec3 vN, vV; void main() { float e = pow( abs( dot( normalize( vN ), normalize( vV ) ) ), 2.2 ); gl_FragColor = vec4( vec3( 1.0, 0.76, 0.32 ) * e * vH * vH * 0.34 * on, 1.0 ); }" }))); beam.position.set(sx, 2.5, sz); r.add(beam);
  r.lamp(sx, 3.4, sz - 1.6, { color: "#ffcf70", power: 1.5, reach: 5.5 }); r.tick((dt, t) => { beam.material.uniforms.on.value = 0.85 + Math.sin(t * 2) * 0.15; if (Math.random() < dt * 2.4) r.burst("star", sx + rand(-1, 1), rand(0.3, 2.4), sz - rand(0, 1), 1, { size: [0.03, 0.07] }); });
  // the end of the run: the clock stops, and the player is pulled into the screen
  let pull = -1; const from = { p: new THREE.Vector3(), q: new THREE.Quaternion() }, to = new THREE.Vector3(), q2 = new THREE.Quaternion(), mm = new THREE.Matrix4(), tg = new THREE.Vector3();
  r.use({ x: sx, y: 1.5, z: sz - 0.35, size: 0.55, range: 2.1, label: "PLAY THE OFFICE ESCAPE", on: () => { const c = r.game.gfx.camera; from.p.copy(c.position); from.q.copy(c.quaternion); pull = 0; r.sfx("insert", sx, 1, sz); r.burst("confetti", sx, 2.4, sz - 0.6, 120, { spread: [1.4, 0.4, 0.8] }); r.burst("star", sx, 1.6, sz - 0.5, 40); page = 2; paint(); r.game.win(); } });
  r.renders.push((dt) => { if (pull < 0) return; pull = Math.min(1, pull + dt / 1.5); const u = smooth(pull) ** 1.5, c = r.game.gfx.camera, n = r.toWorld(sx, 0.12 + SCREEN.y * k + 0.05, sz - 0.3 * k), b = r.toWorld(sx, 0.12 + SCREEN.y * k, sz - SCREEN.z * k); c.position.lerpVectors(from.p, to.set(n.x, n.y, n.z), u); q2.setFromRotationMatrix(mm.lookAt(to, tg.set(b.x, b.y, b.z), c.up)); c.quaternion.slerpQuaternions(from.q, q2, smooth(clamp(pull * 1.6))); });

  // ---------- walls ----------
  const hero = r.own(canvasTexture(1280, 448, (g, w, h) => { const bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, "#101c3a"); bg.addColorStop(0.55, "#0c1328"); bg.addColorStop(1, "#150f33"); g.fillStyle = bg; g.fillRect(0, 0, w, h); const hz = h * 0.5; g.save(); g.beginPath(); g.rect(0, hz, w, h); g.clip(); for (let i = 0; i < 60; i++) { g.globalAlpha = 0.5; g.strokeStyle = C.cyan; g.lineWidth = 1.5; g.beginPath(); g.moveTo(w / 2 + (i - 30) * 26, hz); g.lineTo(w / 2 + (i - 30) * 190, h); g.stroke(); } for (let i = 1; i < 13; i++) { g.globalAlpha = Math.min(1, 0.12 + i * 0.06); const y = hz + (i / 12) ** 2.1 * (h - hz); g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.restore(); g.globalAlpha = 1; const f = g.createLinearGradient(0, hz - 70, 0, hz + 60); f.addColorStop(0, "rgba(77,141,255,0)"); f.addColorStop(0.55, "rgba(120,170,255,.45)"); f.addColorStop(1, "rgba(77,141,255,0)"); g.fillStyle = f; g.fillRect(0, hz - 70, w, 130); word(g, w, h, 118, 150); g.font = "600 34px Sora, sans-serif"; g.textAlign = "center"; g.fillStyle = C.text; g.fillText("Pick a game, jump in, and let the fun begin!", w / 2, 246); const n = [[GAMES.filter((x) => !x.soon).length, "GAMES"], [GAMES.filter((x) => x.soon).length, "IN THE LAB"], [1, "WAY OUT"]]; n.forEach(([a, b], i) => { const x = w / 2 + (i - 1) * 230; g.fillStyle = "rgba(7,11,22,.78)"; chamfer(g, x - 98, 296, 196, 108, 18); g.fill(); g.strokeStyle = [C.cyan, C.violet, C.amber][i]; g.lineWidth = 3; g.stroke(); g.fillStyle = C.text; g.font = `800 52px ${DISPLAY}`; g.fillText(String(a), x, 342); g.fillStyle = C.soft; g.font = "600 19px Sora, sans-serif"; g.fillText(b, x, 384); }); }));
  const hm = panel(hero, 7.4, 2.59, { glow: 1.15 }); hm.position.set(0, 2.15, -8.9); r.add(hm); r.mesh(boxGeo(7.56, 2.75, 0.08, "#0a1022", "metal"), 0, 2.15, -8.96);
  const card = (g, w, h, img, game) => { g.fillStyle = C.deep; g.fillRect(0, 0, w, h); g.fillStyle = C.panel; chamfer(g, 6, 6, w - 12, h - 12, 26); g.fill(); g.strokeStyle = "rgba(120,160,255,.6)"; g.lineWidth = 3; g.stroke(); g.save(); chamfer(g, 20, 20, w - 40, w - 40, 20); g.clip(); drawTile(g, img, game.tile, 20, 20, w - 40); g.restore(); fitText(g, game.title, 24, w - 8, w - 48, 62, { max: 30, min: 14, weight: 700, color: C.text, font: DISPLAY, leading: 1.1 }); g.fillStyle = game.soon ? C.amber : C.green; g.font = `700 18px ${DISPLAY}`; g.textAlign = "center"; g.letterSpacing = "2px"; g.fillText(game.soon ? "COMING SOON" : "PLAY NOW", w / 2, h - 24); g.letterSpacing = "0px"; };
  [...rng.shuffle(rest)].slice(0, 6).map((game, i) => { const t = r.own(canvasTexture(320, 408, (g, w, h) => { g.fillStyle = C.panel; g.fillRect(0, 0, w, h); })); withAtlas((img) => { if (!r.gone) t.redraw((g, w, h) => card(g, w, h, img, game)); }); const c = panel(t, 0.98, 1.25, { glow: 0.95 }), w = i % 2 ? 1 : -1; c.position.set(w * 11.94, 3.1, [-4.55, -0.85, 2.85][i >> 1]); c.rotation.y = -w * Math.PI / 2; r.add(c); });
  const put = (m, x, y, z, ry) => { m.position.set(x, y, z); m.rotation.y = ry; return m; }, signs = [put(neon(r, 1.2, 1.2, C.cyan, SHAPES.pad), -11.9, 3.15, -2.7, Math.PI / 2), put(neon(r, 1.1, 1.1, C.amber, SHAPES.bolt), 11.9, 3.15, -2.7, -Math.PI / 2), put(neon(r, 1.1, 1.1, "#ff7fd0", SHAPES.heart), -11.9, 3.15, 1, Math.PI / 2), put(neon(r, 1.1, 1.1, C.green, SHAPES.star), 11.9, 3.15, 1, -Math.PI / 2), put(neon(r, 1.2, 1.2, C.violet, SHAPES.rocket), -7.1, 3.1, -8.9, 0), put(neon(r, 1.2, 1.2, C.cyan, SHAPES.star), 7.1, 3.1, -8.9, 0), put(neon(r, 3.4, 0.62, "#ff7fd0", words("INSERT COIN")), -6.4, 2.95, 8.92, Math.PI), put(neon(r, 3.4, 0.62, C.cyan, words("GAME ON")), 6.4, 2.95, 8.92, Math.PI)];
  r.tick((_, t) => signs.forEach((s, i) => s.material.color.setScalar(1.25 * (Math.sin(t * 7 + i * 9) * Math.sin(t * 2.3 + i * 4) > 0.93 ? 0.35 : 1))));

  // ---------- high scores, for real when there's a connection ----------
  const board = r.own(canvasTexture(640, 448, () => {})), show = (rows, note) => board.redraw((g, w, h) => { g.fillStyle = C.deep; g.fillRect(0, 0, w, h); g.fillStyle = C.panel; chamfer(g, 8, 8, w - 16, h - 16, 34); g.fill(); g.strokeStyle = C.violet; g.lineWidth = 5; g.stroke(); fitText(g, "FASTEST ESCAPES", 40, 26, w - 80, 66, { max: 48, weight: 800, color: C.amber, font: DISPLAY }); if (note) return void fitText(g, note, 60, 130, w - 120, 220, { max: 36, weight: 600, color: C.soft }); rows.slice(0, 5).forEach((x, i) => { const y = 132 + i * 60; g.textBaseline = "middle"; g.font = `700 32px ${DISPLAY}`; g.textAlign = "left"; g.fillStyle = i ? C.text : C.cyan; g.fillText(`${i + 1}`, 48, y); g.fillText(String(x.player_name).slice(0, 18), 92, y, 300); g.textAlign = "right"; g.fillText(formatTime(x.elapsed_ms), w - 44, y); }); });
  show([], "Warming up the scoreboard..."); if (r.world.data.seed !== "LOBBY") top10().then((rows) => { if (!r.gone) show(rows, rows.length ? "" : "Nobody has escaped yet. That's either bad or convenient."); }).catch(() => { if (!r.gone) show([], "No signal. Assume you're in first place."); });
  const bm = panel(board, 2.6, 1.82, { glow: 1.1 }); bm.position.set(-2.9, 2.3, 8.9); bm.rotation.y = Math.PI; r.add(bm); r.mesh(boxGeo(2.72, 1.94, 0.08, "#0a1022", "metal"), -2.9, 2.3, 8.96);

  // ---------- somewhere to sit, and some regulars ----------
  r.prop("couch", -8.8, 7.9, { ry: Math.PI, color: "#4a2f8a", keep: true }); r.prop("armchair", -10.9, 6.4, { ry: Math.PI / 2 + 0.2, color: "#1f5a8a" }); r.prop("round_table", -8.8, 6.3, { s: 0.7, top: false }); r.prop("vending_machine", 8.2, 8.45, { ry: Math.PI, color: "#3a2a86" }); r.prop("vending_machine", 9.5, 8.45, { ry: Math.PI, color: "#12606e" }); r.prop("trophy", 10.9, 6.6, { s: 1.5, ry: -1 }); r.prop("plant", 11.3, 8.3, { color: "#1d2b5c" }); r.prop("plant", -11.3, 8.3, { color: "#1d2b5c" }); r.prop("plant", 4.4, -8.5, { color: "#1d2b5c" }); r.prop("plant", -4.4, -8.5, { color: "#1d2b5c" });
  const stand = (i, actor, d = 0.85) => { const m = machines[i]; actor.x = m.x + Math.sin(m.ry) * d; actor.z = m.z + Math.cos(m.ry) * d; actor.ry = m.ry + Math.PI; return actor; };
  const kevin = stand(2, r.person(3, { solid: false, pose: "type" })); kevin.title = "Kevin"; chatty(r, kevin, ["I've been here since four fifty-nine. Don't tell them.", "The way out? It's a game about an office. It's behind the big sign.", "One more level. I've said that since Thursday."]); const pen = stand(9, r.actor("penguin", { solid: false }), 0.75); pen.title = "Penguin"; chatty(r, pen, ["Noot. (He's on the last boss.)", "Noot noot. (He says: walk around the pillar.)"], "GREET"); r.prop("duck", machines[14 % machines.length].x, machines[14 % machines.length].z, { y: 1.87, s: 0.55, solid: false });
  r.onEnter((n) => { if (n === 1) { r.sfx("tada", 0, 3, 0, { vol: 0.5 }); r.after(1.4, () => r.msg("You found the arcade. Now find the machine called THE OFFICE ESCAPE.", 6)); } }); r.every(40, 55, () => { if (r.here && pull < 0) r.msg(pick(["Something glows gold behind the pillar.", "THE OFFICE ESCAPE must be here somewhere. Follow the gold light."])); });
}

export default { arcade: { build } };
