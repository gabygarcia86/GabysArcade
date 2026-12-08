/*
 * The 3D battlefield: environment, board, lighting, particles, tile highlights,
 * pieces, health bars and the camera. It draws whatever the battle controller tells
 * it to; it never changes the match state.
 *
 * Grid square (x, y) is centred on world (x - 4.5, 0, 4.5 - y): row 0 (side 0's back
 * row) is nearest the default camera, row 9 is furthest away.
 */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { loadModel, envPath, BOARD_PATH, STRUCTURES_PATH, findNode } from "../core/assets.js";
import { Settings } from "../core/settings.js";
import { MAP_BY_ID, BOARD_SIZE } from "../data/maps.js";
import { FACTION_BY_ID } from "../data/factions.js";
import { makePiece, TEAM_COLORS } from "../units/models.js";
import { Particles } from "./particles.js";

export const HALF = BOARD_SIZE / 2;
export const cellToWorld = (x, y, out = new THREE.Vector3()) => out.set(x - HALF + 0.5, 0, HALF - 0.5 - y);
export const COLS = "ABCDEFGHIJ";
export const cellName = (x, y) => `${COLS[x]}${y + 1}`;

const BOARD_STYLES = {
  stone: { a: "#8f8b82", b: "#5f5c57", grout: "#1e1c1b", frame: "#4a3320", frameDark: "#2c1f15", trim: "#d4af37", silver: "#cfd3da", felt: "#25402c", rough: 0.82 },
  ice: { a: "#e2f1fa", b: "#a7c8dc", grout: "#3a4f60", frame: "#5a6672", frameDark: "#3a444e", trim: "#cfe8f6", silver: "#e8f4fa", felt: "#24384a", rough: 0.25, metal: 0.05 },
  wood: { a: "#a8834f", b: "#6f4f2c", grout: "#2a1c10", frame: "#3e2a1a", frameDark: "#24180e", trim: "#c9a227", silver: "#b8c4a8", felt: "#2b4a24", rough: 0.75 },
  obsidian: { a: "#3d3438", b: "#1e181a", grout: "#ff5a10", groutEmit: 1.6, frame: "#2a1f1f", frameDark: "#140f10", trim: "#e0a13a", silver: "#8a8088", felt: "#3a1410", rough: 0.3, metal: 0.2 },
  sandstone: { a: "#e3c995", b: "#b8935a", grout: "#5a4128", frame: "#8a6a42", frameDark: "#5e4528", trim: "#e0b13a", silver: "#e8dcc0", felt: "#6b2a1e", rough: 0.85 },
  darkstone: { a: "#5d5f61", b: "#36383b", grout: "#121314", frame: "#2a2c30", frameDark: "#18191c", trim: "#9aa3ad", silver: "#7fd8a0", felt: "#1e2a22", rough: 0.85 },
  iron: { a: "#77716b", b: "#4b4642", grout: "#1a1716", frame: "#3a3538", frameDark: "#221f21", trim: "#c98a3c", silver: "#9aa0a8", felt: "#3a1e14", rough: 0.6, metal: 0.25 },
  marble: { a: "#f4f4f6", b: "#c9ced8", grout: "#8a93a6", frame: "#e6e8ee", frameDark: "#b8bfcc", trim: "#e0bf52", silver: "#ffffff", felt: "#2a3d6a", rough: 0.3 },
};

const HIGHLIGHT = {
  move: { color: "#4ab3ff", opacity: 0.42 },
  path: { color: "#ffffff", opacity: 0.6 },
  attack: { color: "#ff3b30", opacity: 0.5 },
  attackRange: { color: "#ff6a4a", opacity: 0.16 },
  ability: { color: "#c77dff", opacity: 0.45 },
  area: { color: "#ffb347", opacity: 0.5 },
  heal: { color: "#58e07a", opacity: 0.45 },
  deploy: { color: "#ffd257", opacity: 0.24 },
  deployEnemy: { color: "#ff5a4a", opacity: 0.12 },
  selected: { color: "#ffe066", opacity: 0.55 },
  hover: { color: "#ffffff", opacity: 0.22 },
  last: { color: "#ffd257", opacity: 0.2 },
};

function skyMaterial(top, bottom) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { top: { value: new THREE.Color(top) }, bottom: { value: new THREE.Color(bottom) } },
    vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: "uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6+0.15,0.0,1.0); gl_FragColor = vec4(mix(bottom, top, pow(h,0.8)),1.0);\n#include <colorspace_fragment>\n}",
  });
}

function textSprite(text, { size = 64, color = "#f2e2b0", font = "700 44px Cinzel, Georgia, serif", scale = 0.32 } = {}) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  g.font = font;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineWidth = 6;
  g.strokeStyle = "rgba(0,0,0,0.75)";
  g.strokeText(text, size / 2, size / 2 + 2);
  g.fillStyle = color;
  g.fillText(text, size / 2, size / 2 + 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
  s.scale.setScalar(scale);
  return s;
}

const STATUS_ICON = { burn: "🔥", slow: "❄", stun: "💫", mark: "🎯", sunder: "⚒", buff: "⬆", aim: "◎", regen: "✚", hidden: "👁" };

/** A unit's floating health bar (canvas sprite, redrawn only when something changes). */
class HealthBar {
  constructor(side) {
    this.c = document.createElement("canvas");
    this.c.width = 160;
    this.c.height = 56;
    this.g = this.c.getContext("2d");
    this.tex = new THREE.CanvasTexture(this.c);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, depthTest: false, depthWrite: false, transparent: true }));
    this.sprite.scale.set(0.78, 0.27, 1);
    this.sprite.renderOrder = 10;
    this.side = side;
    this.key = "";
    this.alpha = 1;
  }

  draw(hp, maxHp, icons = [], selected = false) {
    const key = `${hp}/${maxHp}/${icons.join("")}/${selected}`;
    if (key === this.key) return;
    this.key = key;
    const g = this.g, W = 160;
    g.clearRect(0, 0, W, 56);
    const pct = Math.max(0, hp / maxHp);
    const team = TEAM_COLORS[this.side];
    // frame
    g.fillStyle = "rgba(10,8,6,0.82)";
    g.beginPath();
    g.roundRect(4, 28, W - 8, 22, 6);
    g.fill();
    g.lineWidth = selected ? 3.5 : 2.5;
    g.strokeStyle = selected ? "#ffe066" : team;
    g.stroke();
    const col = pct > 0.6 ? "#4fd16b" : pct > 0.3 ? "#f2c037" : "#ff4b3e";
    const grad = g.createLinearGradient(0, 31, 0, 47);
    grad.addColorStop(0, col);
    grad.addColorStop(1, "rgba(0,0,0,0.35)");
    g.fillStyle = grad;
    g.fillRect(8, 32, (W - 16) * pct, 14);
    g.font = "700 15px system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#fff";
    g.strokeStyle = "rgba(0,0,0,0.8)";
    g.lineWidth = 3;
    const t = `${hp}/${maxHp}`;
    g.strokeText(t, W / 2, 40);
    g.fillText(t, W / 2, 40);
    if (icons.length) {
      g.font = "18px system-ui, 'Segoe UI Emoji', 'Apple Color Emoji', sans-serif";
      g.textAlign = "left";
      icons.slice(0, 6).forEach((ic, i) => g.fillText(ic, 8 + i * 24, 14));
    }
    this.tex.needsUpdate = true;
  }
}

export class BoardScene {
  constructor(renderer) {
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 400);
    this.pieces = new Map();
    this.dying = new Set();
    this.structures = new Map();
    this.bars = new Map();
    this.highlights = [];
    this.viewSide = 0;
    this.onTap = null;
    this.onHover = null;
    this.time = 0;
    this.mapId = null;
    this.ready = false;
    this.flickers = [];
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.envGroup = new THREE.Group();
    this.root.add(this.envGroup);
    this.pieceGroup = new THREE.Group();
    this.root.add(this.pieceGroup);
    this.fxGroup = new THREE.Group();
    this.root.add(this.fxGroup);
    this._buildLights();
    this._buildTiles();
    this._buildControls();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.hoverCell = null;
    this.shake = 0;
  }

  // ------------------------------------------------------------------ setup
  _buildLights() {
    this.hemi = new THREE.HemisphereLight("#cfe3ff", "#6b5a44", 0.9);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight("#fff1d6", 2.4);
    this.sun.position.set(12, 20, 8);
    this.sun.target.position.set(0, 0, 0);
    const sc = this.sun.shadow.camera;
    sc.left = -9; sc.right = 9; sc.top = 9; sc.bottom = -9; sc.near = 1; sc.far = 60;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.02;
    this.scene.add(this.sun, this.sun.target);
    this.envLights = [];
  }

  _buildTiles() {
    const geo = new THREE.PlaneGeometry(0.92, 0.92);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute("aUv", geo.attributes.uv.clone());
    const N = BOARD_SIZE * BOARD_SIZE;
    this.tileAlpha = new Float32Array(N);
    this.tileColor = new Float32Array(N * 3);
    geo.setAttribute("aAlpha", new THREE.InstancedBufferAttribute(this.tileAlpha, 1));
    geo.setAttribute("aColor", new THREE.InstancedBufferAttribute(this.tileColor, 3));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `attribute vec2 aUv; attribute float aAlpha; attribute vec3 aColor;
        varying vec2 vUv; varying float vAlpha; varying vec3 vColor;
        void main(){ vUv = aUv; vAlpha = aAlpha; vColor = aColor;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uTime; varying vec2 vUv; varying float vAlpha; varying vec3 vColor;
        void main(){ float edge = max(abs(vUv.x - 0.5), abs(vUv.y - 0.5));
          float a = vAlpha * mix(0.5, 1.35, smoothstep(0.3, 0.5, edge)) * (0.9 + 0.1 * sin(uTime * 3.0));
          if (a < 0.004) discard;
          gl_FragColor = vec4(vColor, a);
          #include <colorspace_fragment>
        }`,
    });
    this.tileMat = mat;
    this.tileMesh = new THREE.InstancedMesh(geo, mat, N);
    this.tileMesh.renderOrder = 2;
    this.tileMesh.frustumCulled = false;
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3();
    for (let x = 0; x < BOARD_SIZE; x++) for (let y = 0; y < BOARD_SIZE; y++) {
      cellToWorld(x, y, p);
      m.makeTranslation(p.x, 0.012, p.z);
      this.tileMesh.setMatrixAt(x * BOARD_SIZE + y, m);
    }
    this.root.add(this.tileMesh);
    this.cellState = new Array(BOARD_SIZE * BOARD_SIZE).fill(null);
    // a thin outline ring for the hovered / selected square
    const ring = new THREE.RingGeometry(0.43, 0.48, 4, 1, Math.PI / 4);
    ring.rotateX(-Math.PI / 2);
    this.cursor = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: "#ffe9a8", transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }));
    this.cursor.scale.setScalar(Math.SQRT2);
    this.cursor.renderOrder = 3;
    this.cursor.visible = false;
    this.root.add(this.cursor);
    // path line
    this.pathDots = new THREE.Group();
    this.root.add(this.pathDots);
    this.labels = new THREE.Group();
    for (let i = 0; i < BOARD_SIZE; i++) {
      const a = textSprite(COLS[i]);
      a.position.set(i - HALF + 0.5, 0.2, HALF + 0.42);
      const b = textSprite(String(i + 1));
      b.position.set(-HALF - 0.42, 0.2, HALF - 0.5 - i);
      this.labels.add(a, b);
    }
    this.root.add(this.labels);
  }

  _buildControls() {
    const c = new OrbitControls(this.camera, this.renderer.r.domElement);
    c.enableDamping = true;
    c.dampingFactor = 0.09;
    c.minDistance = 8;
    c.maxDistance = 26;
    c.minPolarAngle = 0.18;
    c.maxPolarAngle = 1.2;
    c.enablePan = true;
    c.screenSpacePanning = false;
    c.zoomToCursor = false;
    c.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    c.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    c.target.set(0, 0, 0.6);
    this.controls = c;
    this.applySensitivity();
    this.camGoal = null;
    const el = this.renderer.r.domElement;
    let down = null;
    el.addEventListener("pointerdown", (e) => {
      if (!this.active) return;
      down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, n: 0 };
      this._downCount = (this._downCount || 0) + 1;
      if (this._downCount > 1) down = null;
      this.camGoal = null;
    });
    el.addEventListener("pointerup", (e) => {
      this._downCount = Math.max(0, (this._downCount || 1) - 1);
      if (!this.active || !down || down.id !== e.pointerId) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      const quick = performance.now() - down.t < 650;
      down = null;
      if (moved < 10 && quick && e.button === 0) this._tap(e.clientX, e.clientY, e.pointerType);
    });
    el.addEventListener("pointercancel", () => { this._downCount = 0; down = null; });
    el.addEventListener("pointermove", (e) => {
      if (!this.active || e.pointerType !== "mouse") return;
      const cell = this.pickCell(e.clientX, e.clientY);
      const k = cell ? cell.x * 16 + cell.y : -1;
      if (k !== this._hoverK) {
        this._hoverK = k;
        this.hoverCell = cell;
        if (this.onHover) this.onHover(cell);
      }
    });
    el.addEventListener("pointerleave", () => {
      this._hoverK = -1;
      this.hoverCell = null;
      if (this.onHover) this.onHover(null);
    });
    el.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  applySensitivity() {
    const s = Settings.get().camSensitivity || 1;
    this.controls.rotateSpeed = 0.6 * s;
    this.controls.zoomSpeed = 0.9 * s;
    this.controls.panSpeed = 0.6 * s;
  }

  _tap(cx, cy, pointerType) {
    const cell = this.pickCell(cx, cy);
    if (this.onTap) this.onTap(cell, pointerType);
  }

  /** The grid square under a screen point (pieces count as their square). */
  pickCell(cx, cy) {
    const el = this.renderer.r.domElement;
    const r = el.getBoundingClientRect();
    this.pointer.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.pieceGroup.children, true);
    for (const h of hits) {
      let o = h.object;
      while (o && !o.userData.cell) o = o.parent;
      if (o && o.userData.cell) return { ...o.userData.cell };
    }
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const p = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(plane, p)) return null;
    const x = Math.floor(p.x + HALF), y = Math.floor(HALF - p.z);
    if (x < 0 || y < 0 || x >= BOARD_SIZE || y >= BOARD_SIZE) return null;
    return { x, y };
  }

  // ------------------------------------------------------------------ map
  async loadMap(mapId, factions) {
    const map = MAP_BY_ID[mapId] || MAP_BY_ID.royal_courtyard;
    this.mapId = map.id;
    this.map = map;
    const [env, board] = await Promise.all([loadModel(envPath(map.id)), loadModel(BOARD_PATH)]);
    this.envGroup.clear();
    for (const l of this.envLights) this.scene.remove(l);
    this.envLights = [];
    this.flickers = [];
    const envC = env.clone(true);
    const boardC = board.clone(true);
    this._styleBoard(boardC, BOARD_STYLES[map.board] || BOARD_STYLES.stone, factions);
    this._styleEnv(envC, factions);
    this.envGroup.add(envC, boardC);
    const tray = findNode(boardC, "dice_tray");
    this.trayPos = tray ? tray.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(7.55, -0.12, 2.6);
    this.trayFeltY = tray && tray.userData.felt_z !== undefined ? tray.userData.felt_z : 0.01;
    // atmosphere
    this.scene.background = null;
    if (this.sky) this.scene.remove(this.sky);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 12), skyMaterial(map.sky[0], map.sky[1]));
    this.scene.add(this.sky);
    this.scene.fog = new THREE.Fog(map.fog, map.fogNear, map.fogFar);
    this.sun.color.set(map.sun.color);
    this.sun.intensity = map.sun.intensity;
    this.sun.position.set(...map.sun.pos);
    this.hemi.color.set(map.hemi[0]);
    this.hemi.groundColor.set(map.hemi[1]);
    this.hemi.intensity = map.hemi[2];
    this.scene.userData.exposure = map.exposure || 1;
    this.scene.userData.envIntensity = 0.35;
    this.scene.userData.bloom = { strength: 0.45, radius: 0.5, threshold: 1.0, ...(map.bloom || {}) };
    if (this.particles) this.particles.dispose();
    this.particles = new Particles(this.fxGroup, map.particles);
    this.applyQuality();
    this.ready = true;
  }

  _styleBoard(root, st, factions) {
    const fa = factions && FACTION_BY_ID[factions[0]];
    const fb = factions && FACTION_BY_ID[factions[1]];
    const banner = this._bannerColors(fa, fb);
    const done = new Map();
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.receiveShadow = true;
      o.castShadow = o.name !== "board_tiles";
      const conv = (m) => {
        if (done.has(m)) return done.get(m);
        const c = m.clone();
        const set = (hex, rough, metal) => { c.color.set(hex); if (rough !== undefined) c.roughness = rough; if (metal !== undefined) c.metalness = metal; };
        switch (m.name) {
          case "ROE_TileA": set(st.a, st.rough, st.metal || 0); break;
          case "ROE_TileB": set(st.b, st.rough, st.metal || 0); break;
          case "ROE_Grout": set(st.grout); if (st.groutEmit) { c.emissive.set(st.grout); c.emissiveIntensity = st.groutEmit; this.flickers.push({ m: c, base: st.groutEmit, speed: 1.2 }); } break;
          case "ROE_Frame": set(st.frame); break;
          case "ROE_FrameDark": set(st.frameDark); break;
          case "ROE_Trim": set(st.trim, 0.3, 1); break;
          case "ROE_Silver": set(st.silver, 0.25, 1); break;
          case "ROE_Felt": set(st.felt); break;
          case "ROE_BannerA": set(banner[0]); c.emissive.set(banner[0]); c.emissiveIntensity = 0.15; break;
          case "ROE_BannerB": set(banner[1]); c.emissive.set(banner[1]); c.emissiveIntensity = 0.15; break;
          default: break;
        }
        done.set(m, c);
        return c;
      };
      o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
    });
  }

  _bannerColors(fa, fb) {
    const a = fa ? fa.colors.primary : TEAM_COLORS[0];
    let b = fb ? fb.colors.primary : TEAM_COLORS[1];
    if (fa && fb && fa.id === fb.id) b = new THREE.Color(b).multiplyScalar(0.45).getStyle();
    return [a, b];
  }

  _styleEnv(root, factions) {
    const fa = factions && FACTION_BY_ID[factions[0]];
    const fb = factions && FACTION_BY_ID[factions[1]];
    const banner = this._bannerColors(fa, fb);
    const done = new Map();
    const q = Settings.quality();
    const lights = [];
    root.traverse((o) => {
      if (o.name && o.name.startsWith("light_") && o.userData.color) lights.push(o);
      if (!o.isMesh) return;
      o.castShadow = false;
      o.receiveShadow = true;
      const conv = (m) => {
        if (done.has(m)) return done.get(m);
        let c = m;
        if (m.name === "ROE_BannerA" || m.name === "ROE_BannerB") {
          c = m.clone();
          const hex = banner[m.name === "ROE_BannerA" ? 0 : 1];
          c.color.set(hex);
          c.side = THREE.DoubleSide;
        } else if (/Fire|Lava|Holy|Candle|Glow|Wisp|Rune/i.test(m.name) && m.emissive) {
          c = m.clone();
          this.flickers.push({ m: c, base: c.emissiveIntensity || 1, speed: /Lava|Rune/.test(m.name) ? 0.8 : 6 });
        }
        done.set(m, c);
        return c;
      };
      o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
    });
    // real lights for the nearest few markers (count depends on quality)
    lights.sort((a, b) => a.position.length() - b.position.length());
    for (const mk of lights.slice(0, q.lights)) {
      const l = new THREE.PointLight(mk.userData.color, (mk.userData.power || 1) * 6, mk.userData.range || 8, 1.6);
      l.position.copy(mk.getWorldPosition(new THREE.Vector3()));
      l.userData.base = l.intensity;
      this.scene.add(l);
      this.envLights.push(l);
    }
  }

  applyQuality() {
    const q = Settings.quality();
    const shadows = q.shadows && Settings.get().shadows !== false;
    this.sun.castShadow = shadows;
    if (shadows) {
      this.sun.shadow.mapSize.set(q.shadowSize, q.shadowSize);
      if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    }
    if (this.particles) this.particles.setScale(Settings.particleScale());
    this.labels.visible = Settings.get().showCoords !== false;
    this.applySensitivity();
  }

  // ------------------------------------------------------------------ camera
  /** Default elevated view from the player's side. */
  resetCamera(instant = false, shift = 0) {
    // shift > 0 slides the view toward the player's own rows (used while deploying)
    const s = this.viewSide === 1 ? -1 : 1;
    const aspect = window.innerWidth / window.innerHeight;
    const short = window.innerHeight < 520;
    const dist = aspect < 0.8 ? 23 : aspect < 1.2 ? 19.5 : short ? 15 : 16.5;
    const pos = new THREE.Vector3(0, dist * 0.78, s * (dist * 0.66 + shift));
    const tx = aspect < 0.8 ? 0 : 0.6 * (aspect > 1.4 ? 1 : 0) * s;
    const target = new THREE.Vector3(tx, 0, s * ((aspect < 0.8 ? 0.2 : short ? 0.9 : 0.6) + shift));
    if (instant) {
      this.camera.position.copy(pos);
      this.controls.target.copy(target);
      this.controls.update();
      this.camGoal = null;
    } else this.camGoal = { pos, target };
  }

  setViewSide(side) {
    this.viewSide = side;
    this.resetCamera(true);
  }

  /** Smoothly centres the camera on a square, keeping the current angle. */
  focusCell(x, y) {
    const p = cellToWorld(x, y);
    const off = this.camera.position.clone().sub(this.controls.target);
    const len = Math.min(off.length(), 14);
    off.setLength(len);
    this.camGoal = { pos: p.clone().add(off), target: p };
  }

  // ------------------------------------------------------------------ highlights
  clearHighlights(kind = null) {
    for (let i = 0; i < this.cellState.length; i++) {
      if (!kind || this.cellState[i] === kind) this.cellState[i] = null;
    }
    this._paintTiles();
  }

  /** cells: [{x,y}] or [[x,y]] */
  highlight(cells, kind) {
    for (const c of cells) {
      const x = Array.isArray(c) ? c[0] : c.x, y = Array.isArray(c) ? c[1] : c.y;
      if (x < 0 || y < 0 || x >= BOARD_SIZE || y >= BOARD_SIZE) continue;
      this.cellState[x * BOARD_SIZE + y] = kind;
    }
    this._paintTiles();
  }

  _paintTiles() {
    const col = new THREE.Color();
    for (let i = 0; i < this.cellState.length; i++) {
      const k = this.cellState[i];
      const h = k && HIGHLIGHT[k];
      col.set(h ? h.color : "#000");
      this.tileColor[i * 3] = col.r;
      this.tileColor[i * 3 + 1] = col.g;
      this.tileColor[i * 3 + 2] = col.b;
      this.tileAlpha[i] = h ? h.opacity : 0;
    }
    this.tileMesh.geometry.attributes.aColor.needsUpdate = true;
    this.tileMesh.geometry.attributes.aAlpha.needsUpdate = true;
  }

  setCursor(cell, color = "#ffe9a8") {
    if (!cell) { this.cursor.visible = false; return; }
    cellToWorld(cell.x, cell.y, this.cursor.position);
    this.cursor.position.y = 0.02;
    this.cursor.material.color.set(color);
    this.cursor.visible = true;
  }

  showPath(cells) {
    this.pathDots.clear();
    if (!cells || !cells.length) return;
    const mat = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false });
    const dot = new THREE.CircleGeometry(0.09, 12);
    dot.rotateX(-Math.PI / 2);
    const pts = cells.map(([x, y]) => cellToWorld(x, y));
    for (let i = 0; i < pts.length; i++) {
      const m = new THREE.Mesh(dot, mat);
      m.position.copy(pts[i]).setY(0.03);
      if (i === pts.length - 1) m.scale.setScalar(2.2);
      this.pathDots.add(m);
      if (i > 0) {
        for (let k = 1; k < 3; k++) {
          const s = new THREE.Mesh(dot, mat);
          s.position.lerpVectors(pts[i - 1], pts[i], k / 3).setY(0.03);
          s.scale.setScalar(0.55);
          this.pathDots.add(s);
        }
      }
    }
  }

  // ------------------------------------------------------------------ pieces
  async addPiece(u, factionId, { appear = true, delay = 0 } = {}) {
    const p = await makePiece(u.type, factionId, u.side);
    p.id = u.id;
    p.root.userData.cell = { x: u.x, y: u.y };
    cellToWorld(u.x, u.y, p.root.position);
    if (this.pieces.has(u.id)) this.removePiece(u.id, false);
    this.pieces.set(u.id, p);
    this.pieceGroup.add(p.root);
    const bar = new HealthBar(u.side);
    bar.sprite.position.set(0, p.height + 0.28, 0);
    p.root.add(bar.sprite);
    this.bars.set(u.id, bar);
    this.updateBar(u);
    if (appear) p.appear(delay);
    return p;
  }

  piece(id) {
    return this.pieces.get(id) || null;
  }

  setPieceCell(id, x, y) {
    const p = this.pieces.get(id);
    if (!p) return;
    p.root.userData.cell = { x, y };
  }

  removePiece(id, animate = true) {
    const p = this.pieces.get(id);
    if (!p) return Promise.resolve();
    this.pieces.delete(id);
    this.bars.delete(id);
    const done = () => { this.dying.delete(p); this.pieceGroup.remove(p.root); };
    if (!animate) { done(); return Promise.resolve(); }
    this.dying.add(p); // keeps animating until it has sunk into the board
    return p.die().then(done);
  }

  clearPieces() {
    for (const p of this.dying) this.pieceGroup.remove(p.root);
    this.dying.clear();
    for (const id of [...this.pieces.keys()]) this.removePiece(id, false);
    for (const id of [...this.structures.keys()]) this.removeStructure(id, false);
  }

  /** Redraws a unit's bar from its state (hp, statuses). */
  updateBar(u, selected = false) {
    const bar = this.bars.get(u.id);
    if (!bar) return;
    const st = u.st || {};
    const icons = [];
    for (const k of ["burn", "slow", "stun", "mark", "sunder", "aim", "regen"]) if (st[k]) icons.push(STATUS_ICON[k]);
    if (st.buffs && st.buffs.length) icons.push(STATUS_ICON.buff);
    bar.draw(u.hp, u.maxHp, icons, selected);
    bar.alwaysShow = true;
  }

  setBarsVisible(mode, focusIds = []) {
    this.barMode = mode;
    const keep = new Set(focusIds);
    for (const [id, bar] of this.bars) bar.sprite.visible = mode === "always" || keep.has(id) || bar.flashT > 0;
  }

  flashBar(id, seconds = 2.5) {
    const bar = this.bars.get(id);
    if (bar) { bar.flashT = seconds; bar.sprite.visible = true; }
  }

  async addStructure(s) {
    const root = await loadModel(STRUCTURES_PATH);
    const src = findNode(root, s.kind) || findNode(root, "barricade");
    const o = src.clone(true);
    o.position.set(0, 0, 0);
    const g = new THREE.Group();
    g.add(o);
    cellToWorld(s.x, s.y, g.position);
    g.userData.cell = { x: s.x, y: s.y };
    o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    g.rotation.y = s.side === 0 ? Math.PI : 0;
    this.pieceGroup.add(g);
    const bar = new HealthBar(s.side);
    bar.sprite.position.set(0, 1.0, 0);
    bar.sprite.scale.multiplyScalar(0.8);
    g.add(bar.sprite);
    bar.draw(s.hp, s.maxHp);
    this.structures.set(s.id, { g, bar });
    g.scale.setScalar(0.01);
    const t0 = this.time;
    this._grow = this._grow || [];
    this._grow.push({ g, t0 });
    return g;
  }

  updateStructure(s) {
    const st = this.structures.get(s.id);
    if (st) st.bar.draw(s.hp, s.maxHp);
  }

  removeStructure(id, animate = true) {
    const st = this.structures.get(id);
    if (!st) return;
    this.structures.delete(id);
    if (!animate) { this.pieceGroup.remove(st.g); return; }
    const g = st.g;
    const t0 = this.time;
    this._shrink = this._shrink || [];
    this._shrink.push({ g, t0 });
  }

  worldOf(id) {
    const p = this.pieces.get(id);
    if (p) return p.root.position.clone();
    const s = this.structures.get(id);
    return s ? s.g.position.clone() : null;
  }

  /** Screen position (CSS px) of a world point. */
  toScreen(v) {
    const p = v.clone().project(this.camera);
    const r = this.renderer.r.domElement.getBoundingClientRect();
    return { x: r.left + (p.x * 0.5 + 0.5) * r.width, y: r.top + (-p.y * 0.5 + 0.5) * r.height, behind: p.z > 1 };
  }

  addShake(v) {
    if (Settings.get().cameraShake !== false) this.shake = Math.min(0.5, this.shake + v);
  }

  // ------------------------------------------------------------------ frame
  update(dt) {
    this.time += dt;
    const t = this.time;
    if (this.camGoal) {
      const k = 1 - Math.pow(0.002, dt);
      this.camera.position.lerp(this.camGoal.pos, k);
      this.controls.target.lerp(this.camGoal.target, k);
      if (this.camera.position.distanceTo(this.camGoal.pos) < 0.02) this.camGoal = null;
    }
    // keep the camera target over the board
    const tg = this.controls.target;
    tg.x = THREE.MathUtils.clamp(tg.x, -5, 5);
    tg.z = THREE.MathUtils.clamp(tg.z, -5, 5);
    tg.y = 0;
    this.controls.update();
    if (this.shake > 0) {
      const s = this.shake * this.shake * 0.25;
      this.camera.position.x += (Math.random() - 0.5) * s;
      this.camera.position.y += (Math.random() - 0.5) * s;
      this.shake = Math.max(0, this.shake - dt * 1.8);
    }
    for (const p of this.pieces.values()) p.update(dt, t);
    for (const p of this.dying) p.update(dt, t);
    for (const [, bar] of this.bars) {
      if (bar.flashT > 0) {
        bar.flashT -= dt;
        if (bar.flashT <= 0 && this.barMode !== "always") bar.sprite.visible = false;
      }
    }
    for (const f of this.flickers) {
      f.m.emissiveIntensity = f.base * (0.82 + 0.18 * Math.sin(t * f.speed + Math.sin(t * f.speed * 1.7) * 1.3));
    }
    for (const l of this.envLights) l.intensity = l.userData.base * (0.85 + 0.15 * Math.sin(t * 7 + l.position.x));
    if (this._grow) this._grow = this._grow.filter(({ g, t0 }) => {
      const k = Math.min(1, (t - t0) / 0.45);
      g.scale.setScalar(Math.max(0.01, 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2)));
      return k < 1;
    });
    if (this._shrink) this._shrink = this._shrink.filter(({ g, t0 }) => {
      const k = Math.min(1, (t - t0) / 0.5);
      g.scale.setScalar(Math.max(0.001, 1 - k));
      g.position.y = -k * 0.3;
      if (k >= 1) this.pieceGroup.remove(g);
      return k < 1;
    });
    if (this.particles) this.particles.update(dt, t);
    this.tileMat.uniforms.uTime.value = t;
    const pulse = 0.75 + 0.25 * Math.sin(t * 5);
    this.cursor.material.opacity = 0.6 + 0.35 * pulse;
  }

  setActive(on) {
    this.active = on;
    this.controls.enabled = on;
  }
}
