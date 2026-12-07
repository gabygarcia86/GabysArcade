/*
 * The factory hall: the living background of every menu and the workshop stage.
 *
 * Built in Blender (blender/pipeline/build_factory.py -> assets/models/environments/factory.glb).
 * Animated here: four robotic arms with welding sparks, two conveyor belts carrying parts,
 * hologram screens, partially assembled droids on stands, and the player's droid on the
 * turntable. In the workshop the camera orbits and zooms around the turntable.
 */
import * as THREE from "three";
import { loadFactoryModel, clonePart, hasPart } from "../droids/models.js";
import { DroidRig } from "../droids/assembler.js";
import { PaintSet } from "../droids/paint.js";
import { BODIES, DOMES, MOBILITY, PALETTES, WEAPONS, STAT_KEYS, STAT_INFO } from "../data/catalog.js";
import { Sparks } from "../weapons/particles.js";
import { Settings } from "../core/settings.js";
import { damp } from "../utilities/dom.js";
import { audio } from "../audio/audio.js";

const FOCUS = {
  menu: { yaw: 0.5, pitch: 0.2, dist: 5.6, target: [0, 0.95, 0], fov: 40 },
  workshop: { yaw: 0.35, pitch: 0.16, dist: 3.4, target: [0, 0.75, 0], fov: 36 },
  armory: { yaw: -0.6, pitch: 0.18, dist: 6.4, target: [0, 1.2, -1], fov: 44 },
  wide: { yaw: 0.0, pitch: 0.26, dist: 9.5, target: [0, 1.6, -3], fov: 46 },
};

export class FactoryScene {
  constructor(renderer) {
    this.R = renderer;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.05, 200);
    this.time = 0;
    this.mode = "menu";
    this.orbit = { yaw: FOCUS.menu.yaw, pitch: FOCUS.menu.pitch, dist: FOCUS.menu.dist };
    this.goal = { ...this.orbit };
    this.target = new THREE.Vector3(...FOCUS.menu.target);
    this.goalTarget = this.target.clone();
    this.focusRect = null;
    this.userOrbit = false;
    this.arms = [];
    this.belts = [];
    this.holos = [];
    this.stands = [];
    this.playerRig = null;
    this.idleSpin = true;
  }

  async load() {
    const s = this.scene;
    s.background = new THREE.Color(0x0a0e14);
    // The factory is an indoor set with pale floors and many lights: keep the reflection
    // environment and glow low so the droid on the turntable stays readable.
    s.userData.envIntensity = 0.28;
    s.userData.exposure = 0.9;
    s.userData.bloom = { strength: 0.32, radius: 0.4, threshold: 0.92 };
    s.fog = new THREE.Fog(0x0b1018, 14, 42);
    const root = await loadFactoryModel();
    this.root = root;
    s.add(root);
    root.traverse((o) => {
      if (o.isMesh) {
        o.receiveShadow = true;
        o.castShadow = !/static/.test(o.name) || false;
        const m = o.material;
        if (m && /Glow/.test(m.name)) m.emissiveIntensity = Math.max(m.emissiveIntensity || 1, 1.6);
        if (m && m.name === "AR_Window") { m.transparent = true; m.opacity = 0.35; }
      }
    });
    const stat = root.getObjectByName("factory__static");
    if (stat) { stat.castShadow = true; stat.receiveShadow = true; }

    // lighting
    s.add(new THREE.HemisphereLight(0x9fb8d8, 0x1d1510, 0.4));
    const key = new THREE.DirectionalLight(0xffe2bd, 1.7);
    key.position.set(6, 12, 8);
    key.target.position.set(0, 0, -2);
    key.castShadow = true;
    key.shadow.camera.left = -12; key.shadow.camera.right = 12; key.shadow.camera.top = 12; key.shadow.camera.bottom = -12;
    key.shadow.camera.far = 40;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    this.key = key;
    s.add(key, key.target);
    const spot = new THREE.SpotLight(0xfff0d8, 14, 14, 0.42, 0.5, 1.6);
    spot.position.set(0, 7.5, 2.5);
    spot.target.position.set(0, 0.6, 0);
    s.add(spot, spot.target);
    const cyan = new THREE.PointLight(0x3ee8ff, 12, 12, 1.8);
    cyan.position.set(-3, 2.2, -3.5);
    const amber = new THREE.PointLight(0xff9a3d, 10, 12, 1.8);
    amber.position.set(3.4, 2.4, -3.2);
    s.add(cyan, amber);
    this.applyQuality();

    // turntable
    this.turntable = root.getObjectByName("factory__turntable");
    const tb = new THREE.Box3().setFromObject(this.turntable);
    this.turnTop = tb.max.y;
    this.droidMount = new THREE.Group();
    this.droidMount.position.set(this.turntable.position.x, this.turnTop, this.turntable.position.z);
    s.add(this.droidMount);

    // arms
    for (let i = 0; i < 4; i++) {
      const base = root.getObjectByName(`factory__arm${i}_base`);
      if (!base) continue;
      const upper = root.getObjectByName(`factory__arm${i}_upper`);
      const fore = root.getObjectByName(`factory__arm${i}_fore`);
      const tool = root.getObjectByName(`factory__arm${i}_tool`);
      const tip = root.getObjectByName(`factory__arm${i}__S_tip`);
      const light = new THREE.PointLight(0x9fdcff, 0, 4, 2);
      s.add(light);
      this.arms.push({
        base, upper, fore, tool, tip, light,
        r0: { b: base.rotation.y, u: upper.rotation.x, f: fore.rotation.x, t: tool.rotation.x },
        phase: i * 1.7, weldT: 0, nextWeld: 1 + i * 0.8,
      });
    }
    this.sparks = new Sparks(this.scene, 900);

    // conveyor belts carry parts
    const pool = [...BODIES.slice(0, 5), ...DOMES.slice(0, 6), ...WEAPONS.slice(0, 8)].map((p) => p.id).filter(hasPart);
    const paints = PALETTES.map((p) => new PaintSet({ colors: p.colors, finish: "finish_glossy", pattern: "pattern_none" }));
    this.beltPaints = paints;
    for (const name of ["factory__belt0", "factory__belt1"]) {
      const belt = root.getObjectByName(name);
      if (!belt) continue;
      belt.updateMatrixWorld(true);
      const bb = localBox(belt);
      const len = bb.max.x - bb.min.x;
      const items = [];
      const n = 5;
      for (let k = 0; k < n; k++) {
        const id = pool[(k * 7 + this.belts.length * 3) % pool.length];
        const cat = id.startsWith("body") ? "body" : id.startsWith("dome") ? "dome" : "weapon";
        const part = clonePart(id);
        const paint = paints[(k + this.belts.length * 2) % paints.length];
        part.traverse((o) => {
          if (o.isMesh) {
            const m = paint.materialFor(cat, o.userData.slot);
            if (m) o.material = m;
            o.castShadow = true;
          }
        });
        part.scale.setScalar(cat === "weapon" ? 0.8 : 0.7);
        belt.add(part);
        items.push({ obj: part, u: k / n });
      }
      this.belts.push({ belt, items, min: bb.min.x + 0.3, len: len - 0.6, top: bb.max.y, z: (bb.min.z + bb.max.z) / 2 });
    }

    // holograms
    for (let i = 0; i < 5; i++) {
      let h = root.getObjectByName(`factory__holo${i}`);
      if (h && !h.isMesh) h = h.children.find((c) => c.isMesh);
      if (!h) continue;
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 288;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
      h.material = mat;
      h.castShadow = false;
      // project UVs so the canvas fills each panel
      fitPlanarUV(h.geometry);
      this.holos.push({ mesh: h, canvas, ctx: canvas.getContext("2d"), tex, kind: i, t: 0 });
    }

    // half-built droids on the side stands
    const partial = [
      { body: "body_reinforced", dome: "dome_tactical", mobility: "legs_heavy", weapons: [null, null] },
      { body: "body_light", dome: "dome_sensor", mobility: "mob_wheels", weapons: ["w_rifle", null] },
    ];
    for (let i = 0; i < 2; i++) {
      const stand = root.getObjectByName(`factory__stand${i}`);
      if (!stand) continue;
      const b = { name: "", armor: null, accessories: {}, ...partial[i], paint: { colors: PALETTES[i + 2].colors, finish: "finish_matte", pattern: "pattern_none" } };
      const rig = new DroidRig(b, { idleScan: false });
      if (i === 0) rig.domePivot.visible = false;
      rig.root.position.copy(stand.getWorldPosition(new THREE.Vector3()));
      rig.root.rotation.y = i === 0 ? 0.5 : -0.5;
      s.add(rig.root);
      this.stands.push(rig);
    }
  }

  applyQuality() {
    const q = Settings.quality();
    if (this.key) {
      this.key.castShadow = q.shadows;
      const sz = Math.max(512, q.shadowSize || 1024);
      if (this.key.shadow.mapSize.x !== sz) {
        this.key.shadow.mapSize.set(sz, sz);
        if (this.key.shadow.map) { this.key.shadow.map.dispose(); this.key.shadow.map = null; }
      }
    }
  }

  setPlayerBuild(build) {
    if (!this.playerRig) {
      this.playerRig = new DroidRig(build);
      this.droidMount.add(this.playerRig.root);
    } else {
      this.playerRig.setBuild(build);
      this.playerRig.setPaint(build.paint);
    }
    this.playerRig.root.rotation.y = 0;
  }

  /** mode: menu | workshop | armory | wide. rectEl: element whose box the droid should be centered in. */
  setMode(mode, rectEl = null) {
    this.mode = mode;
    const f = FOCUS[mode] || FOCUS.menu;
    this.goal = { yaw: f.yaw, pitch: f.pitch, dist: f.dist };
    this.goalTarget.set(...f.target);
    this.camera.fov = f.fov;
    this.camera.updateProjectionMatrix();
    this.focusEl = rectEl;
    this.userOrbit = mode === "workshop";
    this.idleSpin = mode !== "workshop";
    if (this.playerRig && mode === "workshop") this.turntableAngle = 0;
  }

  /** Workshop orbit controls. */
  orbitBy(dx, dy) {
    this.goal.yaw -= dx * 0.008;
    this.goal.pitch = Math.max(-0.05, Math.min(1.1, this.goal.pitch + dy * 0.006));
  }

  zoomBy(f) {
    this.goal.dist = Math.max(1.8, Math.min(7, this.goal.dist * f));
  }

  /** Raycast a screen point onto the player's droid; returns the part category or null. */
  pick(clientX, clientY) {
    if (!this.playerRig) return null;
    const ndc = new THREE.Vector2((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const hits = ray.intersectObject(this.playerRig.root, true);
    for (const h of hits) {
      let o = h.object;
      while (o && !o.userData.category) o = o.parent;
      if (o) {
        const id = o.name;
        return { category: o.userData.category, id };
      }
    }
    return null;
  }

  updateViewOffset() {
    const W = window.innerWidth, H = window.innerHeight;
    let dx = 0, dy = 0;
    if (this.focusEl && this.focusEl.isConnected && this.focusEl.offsetParent !== null) {
      const r = this.focusEl.getBoundingClientRect();
      if (r.width > 40 && r.height > 40) {
        dx = r.left + r.width / 2 - W / 2;
        dy = r.top + r.height / 2 - H / 2;
      }
    } else if (this.mode === "menu") {
      const portrait = W < H * 0.9 || W < 820;
      dx = portrait ? 0 : W * 0.16;
      dy = portrait ? -H * 0.17 : 0;
    }
    this.vo = this.vo || { x: 0, y: 0 };
    this.vo.x = damp(this.vo.x, dx, 6, this.lastDt || 0.016);
    this.vo.y = damp(this.vo.y, dy, 6, this.lastDt || 0.016);
    this.camera.setViewOffset(W, H, -this.vo.x, -this.vo.y, W, H);
  }

  update(dt) {
    this.time += dt;
    this.lastDt = dt;
    const t = this.time;
    // camera
    const o = this.orbit, g = this.goal;
    if (this.mode !== "workshop") g.yaw += dt * (this.mode === "wide" ? 0.03 : 0.0);
    o.yaw = damp(o.yaw, g.yaw, 4, dt);
    o.pitch = damp(o.pitch, g.pitch, 4, dt);
    o.dist = damp(o.dist, g.dist, 4, dt);
    this.target.x = damp(this.target.x, this.goalTarget.x, 3, dt);
    this.target.y = damp(this.target.y, this.goalTarget.y + (this.playerRig && this.mode === "workshop" ? (this.playerRig.height - 1.3) * 0.4 : 0), 3, dt);
    this.target.z = damp(this.target.z, this.goalTarget.z, 3, dt);
    const sway = this.mode === "workshop" ? 0 : Math.sin(t * 0.13) * 0.18;
    const cy = o.yaw + sway;
    this.camera.position.set(
      this.target.x + Math.sin(cy) * Math.cos(o.pitch) * o.dist,
      this.target.y + Math.sin(o.pitch) * o.dist,
      this.target.z + Math.cos(cy) * Math.cos(o.pitch) * o.dist,
    );
    this.camera.lookAt(this.target);
    this.updateViewOffset();

    // turntable + droid
    const spin = this.idleSpin ? dt * 0.35 : 0;
    if (this.turntable) this.turntable.rotation.y += spin;
    if (this.droidMount) this.droidMount.rotation.y += spin;
    if (this.playerRig) this.playerRig.update(dt, {});
    for (const r of this.stands) r.update(dt, {});

    // arms: weld cycles
    const tip = new THREE.Vector3();
    for (const a of this.arms) {
      const p = t * 0.7 + a.phase;
      a.base.rotation.y = a.r0.b + Math.sin(p * 0.5) * 0.6;
      a.upper.rotation.x = a.r0.u + Math.sin(p) * 0.25;
      a.fore.rotation.x = a.r0.f + Math.sin(p * 1.3 + 1) * 0.35;
      a.tool.rotation.x = a.r0.t + Math.sin(p * 2.1) * 0.3;
      a.nextWeld -= dt;
      if (a.nextWeld <= 0) {
        a.weldT = 0.6 + Math.random() * 0.9;
        a.nextWeld = 2 + Math.random() * 3;
      }
      a.tip.getWorldPosition(tip);
      if (a.weldT > 0) {
        a.weldT -= dt;
        a.light.position.copy(tip);
        a.light.intensity = 3 + Math.random() * 5;
        this.sparks.emit(tip, 3, { speed: 3.2, up: 1.5, life: 0.6, color: Math.random() < 0.5 ? 0xffd38a : 0x9fe8ff, size: 0.05, gravity: 9 });
        if (Math.random() < dt * 4) audio.play("weld", { vol: 0.15, gap: 0.2 });
      } else a.light.intensity = 0;
    }
    this.sparks.update(dt);

    // belts
    for (const b of this.belts) {
      for (const it of b.items) {
        it.u = (it.u + dt * 0.05) % 1;
        it.obj.position.set(b.min + it.u * b.len, b.top, b.z);
        it.obj.rotation.y = it.u * 2;
        const fade = Math.min(1, it.u * 12, (1 - it.u) * 12);
        it.obj.scale.setScalar(0.7 * fade + 0.001);
      }
    }

    // holograms redraw at ~12 fps
    for (const h of this.holos) {
      h.t += dt;
      if (h.t < 0.08) continue;
      h.t = 0;
      drawHolo(h, t, this.playerRig && this.playerRig.build, this.playerStats);
      h.tex.needsUpdate = true;
    }
  }

  dispose() {
    /* the factory lives for the whole session */
  }
}

/** Bounding box of an object's meshes in the object's own local space. */
function localBox(obj) {
  const box = new THREE.Box3();
  const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert();
  const m = new THREE.Matrix4();
  obj.traverse((o) => {
    if (!o.isMesh) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    m.multiplyMatrices(inv, o.matrixWorld);
    box.union(o.geometry.boundingBox.clone().applyMatrix4(m));
  });
  return box;
}

/** Planar UVs from the geometry's two widest axes, so the hologram canvas fills the panel. */
function fitPlanarUV(geo) {
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const size = bb.getSize(new THREE.Vector3());
  const axes = [["x", size.x], ["y", size.y], ["z", size.z]].sort((a, b) => b[1] - a[1]);
  const [ua, va] = [axes[0][0], axes[1][0]];
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const p = { x: pos.getX(i), y: pos.getY(i), z: pos.getZ(i) };
    uv[i * 2] = (p[ua] - bb.min[ua]) / (size[ua] || 1);
    uv[i * 2 + 1] = (p[va] - bb.min[va]) / (size[va] || 1);
    if (va !== "y" && ua === "y") uv[i * 2] = 1 - uv[i * 2];
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

function drawHolo(h, t, build, stats) {
  const c = h.ctx, W = h.canvas.width, H = h.canvas.height;
  c.clearRect(0, 0, W, H);
  c.fillStyle = "rgba(20,120,160,0.16)";
  c.fillRect(0, 0, W, H);
  c.strokeStyle = "rgba(62,232,255,0.8)";
  c.lineWidth = 4;
  c.strokeRect(6, 6, W - 12, H - 12);
  c.font = "700 26px Oxanium, sans-serif";
  c.fillStyle = "#7ff3ff";
  const scan = (t * 80) % H;
  if (h.kind === 0) {
    c.fillText("DROID FACTORY // LINE 07", 24, 46);
    c.font = "600 18px Oxanium, sans-serif";
    c.fillStyle = "#ffcf7a";
    c.fillText(build ? `ON TURNTABLE: ${String(build.name || "UNIT").toUpperCase()}` : "AWAITING CHASSIS", 24, 80);
    if (stats) {
      STAT_KEYS.slice(0, 6).forEach((k, i) => {
        const v = Math.min(1, stats[k] / STAT_INFO[k].max);
        c.fillStyle = "rgba(127,243,255,0.25)";
        c.fillRect(24, 104 + i * 28, 300, 14);
        c.fillStyle = "#7ff3ff";
        c.fillRect(24, 104 + i * 28, 300 * v * (0.96 + 0.04 * Math.sin(t * 3 + i)), 14);
        c.fillStyle = "#cfefff";
        c.font = "600 14px Oxanium, sans-serif";
        c.fillText(STAT_INFO[k].label.toUpperCase(), 336, 116 + i * 28);
      });
    }
  } else if (h.kind === 1 || h.kind === 2) {
    c.fillText(h.kind === 1 ? "OUTPUT / HOUR" : "POWER GRID", 24, 46);
    c.beginPath();
    for (let x = 0; x <= W - 48; x += 8) {
      const y = H * 0.6 - Math.sin(x * 0.03 + t * (h.kind === 1 ? 1.6 : 2.4)) * 40 - Math.sin(x * 0.11 + t) * 18;
      if (x === 0) c.moveTo(24 + x, y); else c.lineTo(24 + x, y);
    }
    c.strokeStyle = h.kind === 1 ? "#ffcf7a" : "#7ff3ff";
    c.lineWidth = 3;
    c.stroke();
    c.font = "800 44px Oxanium, sans-serif";
    c.fillStyle = "#ffffff";
    c.fillText(h.kind === 1 ? String(120 + Math.floor(Math.sin(t * 0.4) * 9 + 9)) : `${(96 + Math.sin(t) * 3).toFixed(1)}%`, W - 190, H - 30);
  } else {
    // rotating wireframe droid schematic
    c.save();
    c.translate(W / 2, H / 2 + 20);
    const a = t * 0.8 + h.kind;
    c.strokeStyle = "#7ff3ff";
    c.lineWidth = 2;
    for (let k = 0; k < 6; k++) {
      const y = -60 + k * 18;
      c.beginPath();
      c.ellipse(0, y, 60, 14 * Math.abs(Math.cos(a)), 0, 0, Math.PI * 2);
      c.stroke();
    }
    c.beginPath();
    c.arc(0, -78, 56, Math.PI, 0);
    c.stroke();
    c.restore();
    c.fillText(h.kind === 3 ? "SCHEMATIC" : "DIAGNOSTIC", 24, 46);
  }
  c.fillStyle = "rgba(127,243,255,0.18)";
  c.fillRect(0, scan, W, 3);
  for (let y = 0; y < H; y += 4) {
    c.fillStyle = "rgba(0,0,0,0.12)";
    c.fillRect(0, y, W, 1);
  }
}
