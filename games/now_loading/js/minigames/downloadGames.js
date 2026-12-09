/*
 * Category D: Download and Installation games (16-20).
 *  16 DOWNLOAD DASH          3D (Three.js) race down an internet cable
 *  17 INSTALLATION DISASTER  untick the toolbars in a 90s setup wizard
 *  18 DISK SPACE PANIC       drag files into the right folders before the disk fills
 *  19 DOWNLOAD DEFENDER      shoot viruses diving at the download bar
 *  20 UPDATE OR ELSE         eight rapid-fire micro tasks during a system update
 */
import { MiniGame } from "../miniGame.js";
import {
  TAU, clamp, lerp, rand, randi, pick, chance, shuffle, dist, text, fillRR, rr, circle, poly, star, line, shape, osWindow, bevel,
  inRect, vgrad, grid, radial, hsl, face, progressBar, fileIcon, folderIcon, virus, spinner, ringSpinner, rng, pixelText, cursor,
  scanlines, angleDiff,
} from "../draw.js";

// =====================================================================================
// 16. DOWNLOAD DASH (Three.js)
// =====================================================================================
export class DownloadDash extends MiniGame {
  setup() {
    this.lives = 3;
    this.maxLives = 3;
    this.timeLimit = 80;
    this.dist = 0;
    this.goal = 1400;
    this.speed = this.lv(26, 0.12);
    this.theta = Math.PI / 2;
    this.vth = 0;
    this.inv = 0;
    this.lastPx = null;
    this.progress = 0;
    this.spawnZ = 0;
    this.build();
  }
  build() {
    const THREE = this.env.THREE;
    if (!this.renderer) {
      this.renderer = new THREE.WebGLRenderer({ canvas: this.env.glCanvas, antialias: true, powerPreference: "high-performance" });
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color("#00111f");
      this.scene.fog = new THREE.Fog("#00111f", 20, 140);
      this.camera = new THREE.PerspectiveCamera(70, this.w / this.h, 0.1, 200);
      this.camera.position.set(0, 0, 9);
      this.camera.lookAt(0, 0, -30);
      this.scene.add(new THREE.AmbientLight("#88aaff", 0.7));
      const dl = new THREE.DirectionalLight("#ffffff", 1.2);
      dl.position.set(3, 5, 8);
      this.scene.add(dl);
      this.R = 5;
      // tunnel shell
      const tube = new THREE.CylinderGeometry(this.R + 0.6, this.R + 0.6, 220, 24, 1, true);
      tube.rotateX(Math.PI / 2);
      const tubeMat = new THREE.MeshStandardMaterial({ color: "#023047", side: THREE.BackSide, roughness: 0.8, metalness: 0.2, flatShading: true });
      this.tube = new THREE.Mesh(tube, tubeMat);
      this.tube.position.z = -100;
      this.scene.add(this.tube);
      // glowing rings rushing past
      this.rings = [];
      const ringGeo = new THREE.TorusGeometry(this.R + 0.45, 0.06, 6, 40);
      for (let i = 0; i < 28; i++) {
        const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: i % 4 === 0 ? "#00f5d4" : "#0096c7" }));
        m.position.z = -i * 7;
        this.scene.add(m);
        this.rings.push(m);
      }
      // the download: a low-poly arrow
      const arrow = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 1.2), new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#3cf", emissiveIntensity: 0.4, flatShading: true }));
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.9, 4), new THREE.MeshStandardMaterial({ color: "#4df0a0", emissive: "#4df0a0", emissiveIntensity: 0.5, flatShading: true }));
      head.rotation.x = -Math.PI / 2;
      head.position.z = -1;
      arrow.add(body, head);
      this.player = arrow;
      this.scene.add(arrow);
      this.geoBlock = new THREE.BoxGeometry(1.6, 1.6, 1.6);
      this.geoSpark = new THREE.IcosahedronGeometry(0.6, 0);
      this.geoData = new THREE.OctahedronGeometry(0.55, 0);
      this.matBlock = new THREE.MeshStandardMaterial({ color: "#ff3b6b", emissive: "#ff0040", emissiveIntensity: 0.35, flatShading: true });
      this.matSpark = new THREE.MeshBasicMaterial({ color: "#ffe14d" });
      this.matData = new THREE.MeshStandardMaterial({ color: "#4df0a0", emissive: "#2fd486", emissiveIntensity: 0.6, flatShading: true });
      this.objs = [];
    }
    for (const o of this.objs) this.scene.remove(o.mesh);
    this.objs = [];
    this.spawnZ = -40;
  }
  layout() {
    if (!this.renderer) return;
    this.renderer.setPixelRatio(this.env.dpr);
    this.renderer.setSize(this.w, this.h, false);
    this.camera.aspect = this.w / this.h;
    this.camera.fov = this.w < this.h ? 90 : 70;
    this.camera.updateProjectionMatrix();
  }
  onMove(p) {
    if (this.lastPx !== null && (p.pointerType === "mouse" || p.down)) this.theta -= (p.x - this.lastPx) * 0.012;
    this.lastPx = p.x;
  }
  onDown(p) {
    this.lastPx = p.x;
  }
  spawnRow(z) {
    const THREE = this.env.THREE;
    const k = Math.random();
    const add = (type, ang) => {
      const mesh = new THREE.Mesh(type === "block" ? this.geoBlock : type === "spark" ? this.geoSpark : this.geoData, type === "block" ? this.matBlock : type === "spark" ? this.matSpark : this.matData);
      const r = this.R - 0.9;
      mesh.position.set(Math.cos(ang) * r, -Math.sin(ang) * r, z);
      this.scene.add(mesh);
      this.objs.push({ type, ang, z, mesh, w: type === "block" ? 0.42 : type === "spark" ? 0.3 : 0.32 });
    };
    if (k < 0.45) {
      // a broken segment covering several angles, with a gap
      const gap = rand(0, TAU);
      const n = randi(4, 6) + Math.min(3, Math.floor(this.dist / 400));
      for (let i = 0; i < n; i++) add("block", gap + 0.9 + i * 0.55);
    } else if (k < 0.75) {
      const a = rand(0, TAU);
      for (let i = 0; i < 3; i++) add("spark", a + i * (TAU / 3));
    } else {
      const a = rand(0, TAU);
      for (let i = 0; i < 4; i++) add("data", a + i * 0.35);
      if (chance(0.5)) add("block", a + Math.PI);
    }
  }
  step(dt) {
    this.inv = Math.max(0, this.inv - dt);
    const ax = this.axis().x;
    this.vth = lerp(this.vth, -ax * 3.2, dt * 10);
    if (!this.over) this.theta += this.vth * dt;
    const sp = this.over ? this.speed * 0.3 : this.speed * (1 + this.dist / this.goal * 0.6);
    const dz = sp * dt;
    if (!this.over) this.dist += dz;
    for (const r of this.rings) {
      r.position.z += dz;
      if (r.position.z > 10) r.position.z -= 28 * 7;
    }
    this.spawnZ += dz;
    while (this.spawnZ > -120) {
      this.spawnRow(this.spawnZ - 80);
      this.spawnZ -= Math.max(9, 16 - this.dist / 200);
    }
    // player position on the wall (angle measured from the right, positive is down)
    const r = this.R - 0.9;
    this.player.position.set(Math.cos(this.theta) * r, -Math.sin(this.theta) * r, 0);
    this.player.rotation.z = -this.theta + Math.PI / 2;
    this.player.rotation.y = Math.sin(this.t * 3) * 0.1;
    for (const o of this.objs) {
      o.z += dz;
      o.mesh.position.z = o.z;
      o.mesh.rotation.x += dt * 2;
      o.mesh.rotation.y += dt * 1.5;
      if (!o.done && !this.over && Math.abs(o.z) < 1.1 && Math.abs(angleDiff(o.ang, this.theta)) < o.w) {
        o.done = true;
        if (o.type === "data") {
          this.hit();
          this.add(40);
          this.sfx("coin", { pitch: 1.2 });
          this.scene.remove(o.mesh);
        } else if (this.inv <= 0) {
          this.lives--;
          this.mistakes++;
          this.inv = 1.4;
          this.sfx(o.type === "spark" ? "zap" : "hit");
          this.shake(10);
          this.banner(o.type === "spark" ? "ZAPPED!" : "CORRUPTED DATA!", "#ff3b6b");
          if (this.lives <= 0) this.fail("Download interrupted. Please try again in 3-5 business days.");
        }
      }
    }
    for (const o of this.objs) if (o.z > 12) this.scene.remove(o.mesh);
    this.objs = this.objs.filter((o) => o.z <= 12);
    this.player.visible = !(this.inv > 0 && Math.floor(this.t * 14) % 2);
    this.progress = clamp(this.dist / this.goal, 0, 1);
    this.tempo(1 + this.progress * 0.4);
    if (!this.over && this.dist >= this.goal) {
      this.add(this.lives * 300);
      this.win("Download complete at ludicrous speed.");
    }
  }
  draw(ctx) {
    this.renderer.render(this.scene, this.camera);
    const { w, h } = this;
    // speed streaks on the 2D layer
    ctx.strokeStyle = "rgba(0,245,212,0.25)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU + this.t;
      const d1 = ((this.t * 400 + i * 97) % (Math.max(w, h) * 0.5)) + 40;
      ctx.beginPath();
      ctx.moveTo(w / 2 + Math.cos(a) * d1, h / 2 + Math.sin(a) * d1);
      ctx.lineTo(w / 2 + Math.cos(a) * (d1 + 40), h / 2 + Math.sin(a) * (d1 + 40));
      ctx.stroke();
    }
    text(ctx, `${Math.floor(this.progress * 100)}%`, w / 2, 30, { size: 28, color: "#fff", stroke: "#00111f" });
    text(ctx, `${(this.speed * (1 + this.progress * 0.6) * 0.42).toFixed(1)} MB/s`, w / 2, 58, { size: 14, color: "#00f5d4" });
  }
  cleanup() {
    if (this.renderer) {
      for (const o of this.objs) this.scene.remove(o.mesh);
      this.scene.traverse((m) => {
        m.geometry?.dispose?.();
        if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose());
      });
      this.renderer.dispose();
      this.renderer.forceContextLoss?.();
      this.renderer = null;
    }
  }
}

// =====================================================================================
// 17. INSTALLATION DISASTER
// =====================================================================================
const JUNK = [
  "Install SuperSearch Toolbar", "Install 47 Toolbars Bundle", "Set homepage to bing-bong.biz", "Mine crypto while idle",
  "Replace cursor with a banana", "Install ToolbarToolbar Pro", "Add 12 desktop shortcuts", "Send weekly fax newsletter",
  "Install Weather Toolbar (it's always raining)", "Make this my default everything", "Install a second, worse browser",
  "Enable surprise auto-updates at 3 AM",
];
const WANTED = ["Install Loading Simulator (the program you wanted)", "Create a desktop shortcut", "Install the actual program files", "Keep my settings", "Agree to the normal license"];

export class InstallDisaster extends MiniGame {
  setup() {
    this.timeLimit = 70;
    this.stepN = 0;
    this.steps = 6;
    this.toolbars = 0;
    this.popups = [];
    this.popT = 4;
    this.newStep();
    this.progress = 0;
  }
  newStep() {
    this.stepN++;
    const nJunk = Math.min(5, 1 + Math.ceil(this.stepN * 0.7));
    const junk = shuffle(JUNK.slice()).slice(0, nJunk).map((label) => ({ label, want: false, on: chance(0.85) }));
    const want = shuffle(WANTED.slice()).slice(0, this.stepN === 1 ? 1 : randi(1, 2)).map((label) => ({ label, want: true, on: chance(0.5) }));
    this.opts = shuffle([...junk, ...want]);
    this.swap = this.stepN >= 3 && chance(0.6);
    this.stepT = 0;
    this.layout();
  }
  layout() {
    const ww = Math.min(this.w * 0.94, 540);
    const n = this.opts?.length || 4;
    const rowH = clamp(this.h * 0.07, 30, 42);
    const wh = Math.min(this.h - 90, 120 + n * rowH + 70);
    this.wnd = { x: (this.w - ww) / 2, y: Math.max(70, (this.h - wh) / 2 + 30), w: ww, h: wh, rowH };
    const W = this.wnd;
    this.rowsR = (this.opts || []).map((o, i) => ({ x: W.x + 16, y: W.y + 74 + i * rowH, w: W.w - 32, h: rowH - 4 }));
    const by = W.y + W.h - 44;
    const nextR = { x: W.x + W.w - 112, y: by, w: 96, h: 32 };
    const cancelR = { x: W.x + W.w - 220, y: by, w: 96, h: 32 };
    if (this.swap) {
      this.nextR = cancelR;
      this.cancelR = nextR;
    } else {
      this.nextR = nextR;
      this.cancelR = cancelR;
    }
  }
  spawnPopup() {
    const pw = Math.min(this.w * 0.7, 280);
    const ph = 140;
    const x = rand(6, Math.max(7, this.w - pw - 6));
    const y = rand(60, Math.max(61, this.h - ph - 6));
    this.popups.push({ x, y, w: pw, h: ph, close: { x: x + pw - 24, y: y + 6, w: 18, h: 16 }, accept: { x: x + 20, y: y + ph - 44, w: pw - 40, h: 34 }, title: pick(["SPECIAL OFFER!", "You've won!", "Wait! Don't go!", "Free toolbars!"]), t: 0 });
    this.attempts++;
    this.sfx("ding");
  }
  onDown(p) {
    // pop-ups are on top
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pu = this.popups[i];
      if (inRect(p, { x: pu.close.x - 6, y: pu.close.y - 6, w: pu.close.w + 12, h: pu.close.h + 12 })) {
        this.popups.splice(i, 1);
        this.hit();
        this.add(40, p.x, p.y);
        this.sfx("pop");
        return;
      }
      if (inRect(p, pu.accept)) {
        this.popups.splice(i, 1);
        this.toolbars += 6;
        this.miss(p.x, p.y, "+6 toolbars!");
        this.shake(5);
        return;
      }
      if (inRect(p, pu)) return;
    }
    for (let i = 0; i < this.rowsR.length; i++) {
      if (inRect(p, this.rowsR[i])) {
        this.opts[i].on = !this.opts[i].on;
        this.sfx("click");
        return;
      }
    }
    if (inRect(p, this.nextR)) return this.next();
    if (inRect(p, this.cancelR)) {
      this.miss(p.x, p.y, this.swap ? "That was Cancel!" : "Can't cancel. Never.");
      this.toolbars += 2;
    }
  }
  next() {
    let junk = 0;
    let missingWant = 0;
    for (const o of this.opts) {
      if (!o.want && o.on) junk++;
      if (o.want && !o.on) missingWant++;
    }
    if (junk) {
      this.toolbars += junk * 7;
      this.mistakes++;
      this.sfx("error");
      this.pop(this.w / 2, this.wnd.y - 10, `+${junk * 7} toolbars installed!`, "#ff5a6b");
      this.shake(6);
    }
    if (missingWant) {
      this.mistakes++;
      this.score = Math.max(0, this.score - 100);
      this.pop(this.w / 2, this.wnd.y + 20, "You forgot the stuff you wanted!", "#ffb347");
    }
    if (!junk && !missingWant) {
      this.add(200 + Math.max(0, Math.round(100 - this.stepT * 10)), this.w / 2, this.wnd.y - 10, "#4df0a0");
      this.sfx("good");
    }
    if (this.toolbars >= 47) return this.fail("47 toolbars installed. Your browser is now 90% toolbar.");
    this.progress = this.stepN / this.steps;
    if (this.stepN >= this.steps) return this.win(`Installed! Only ${this.toolbars} unnecessary toolbars came along.`);
    this.newStep();
  }
  step(dt) {
    for (const pu of this.popups) pu.t += dt;
    if (this.over) return;
    this.stepT += dt;
    this.popT -= dt;
    if (this.popT <= 0 && this.popups.length < 3) {
      this.spawnPopup();
      this.popT = rand(3.5, 6) / this.level;
    }
    // ignoring a pop-up for too long installs toolbars anyway
    for (const pu of this.popups) {
      if (pu.t > 7 && !pu.penalized) {
        pu.penalized = true;
        this.toolbars += 3;
        this.pop(pu.x + pu.w / 2, pu.y, "+3 toolbars (ignored pop-up)", "#ffb347");
      }
    }
    if (this.toolbars >= 47) return this.fail("47 toolbars installed. Your browser is now 90% toolbar.");
    this.status = `Toolbars: ${this.toolbars}/47`;
  }
  draw(ctx) {
    const { w, h } = this;
    ctx.fillStyle = "#008080";
    ctx.fillRect(0, 0, w, h);
    // the browser in the background drowning in toolbars
    const bw = Math.min(w - 20, 600);
    const bx = (w - bw) / 2;
    const tbN = Math.min(47, this.toolbars);
    const tbH = Math.max(2, 50 / 47);
    ctx.fillStyle = "#c0c0c0";
    ctx.fillRect(bx, 8, bw, 20 + tbN * tbH);
    for (let i = 0; i < tbN; i++) {
      ctx.fillStyle = hsl(i * 37, 70, 55);
      ctx.fillRect(bx + 4, 24 + i * tbH, bw - 8, Math.max(1, tbH - 0.3));
    }
    text(ctx, `Browser toolbars: ${this.toolbars} / 47`, w / 2, 16, { size: 12, color: "#000", font: "sora" });
    const W = this.wnd;
    const c = osWindow(ctx, W.x, W.y, W.w, W.h, `Setup Wizard - Step ${this.stepN} of ${this.steps}`, { close: false });
    text(ctx, "Choose your components (untick the junk):", c.x + 8, c.y + 18, { size: 14, align: "left", color: "#000", font: "sora", weight: 700 });
    this.opts.forEach((o, i) => {
      const r = this.rowsR[i];
      if (!r) return;
      bevel(ctx, r.x, r.y + r.h / 2 - 9, 18, 18, true, "#fff");
      if (o.on) text(ctx, "✓", r.x + 9, r.y + r.h / 2, { size: 15, color: "#000", font: "sora", weight: 800 });
      const size = Math.min(14, (r.w - 30) / (o.label.length * 0.55));
      text(ctx, o.label, r.x + 28, r.y + r.h / 2, { size, align: "left", color: "#000", font: "sora", weight: o.want ? 700 : 400 });
    });
    bevel(ctx, this.nextR.x, this.nextR.y, this.nextR.w, this.nextR.h);
    text(ctx, "Next >", this.nextR.x + this.nextR.w / 2, this.nextR.y + this.nextR.h / 2, { size: 14, color: "#000", font: "sora", weight: 700 });
    bevel(ctx, this.cancelR.x, this.cancelR.y, this.cancelR.w, this.cancelR.h);
    text(ctx, "Cancel", this.cancelR.x + this.cancelR.w / 2, this.cancelR.y + this.cancelR.h / 2, { size: 14, color: "#000", font: "sora" });
    for (const pu of this.popups) {
      const sh = Math.sin(pu.t * 20) * (pu.t < 0.3 ? 4 : 0);
      ctx.save();
      ctx.translate(sh, 0);
      osWindow(ctx, pu.x, pu.y, pu.w, pu.h, pu.title, { title1: "#b5179e", title2: "#f72585" });
      text(ctx, "Click ACCEPT for FREE toolbars!!!", pu.x + pu.w / 2, pu.y + 52, { size: 13, color: "#000", font: "sora", weight: 700 });
      fillRR(ctx, pu.accept.x, pu.accept.y, pu.accept.w, pu.accept.h, 6, Math.floor(pu.t * 6) % 2 ? "#4df0a0" : "#ffe14d", "#000", 2);
      text(ctx, "ACCEPT", pu.accept.x + pu.accept.w / 2, pu.accept.y + pu.accept.h / 2, { size: 16, color: "#000", weight: 800 });
      ctx.restore();
    }
  }
}

// =====================================================================================
// 18. DISK SPACE PANIC
// =====================================================================================
const FOLDERS = [
  { name: "Photos", color: "#ff9f1c", ext: ["jpg", "png", "gif"], key: "1" },
  { name: "Music", color: "#2ec4b6", ext: ["mp3", "wav"], key: "2" },
  { name: "Docs", color: "#5ab4ff", ext: ["doc", "txt", "pdf"], key: "3" },
  { name: "Trash", color: "#8d99ae", ext: ["tmp", "exe", "log"], key: "4" },
];
const NAMES = {
  jpg: ["cat_sleeping", "vacation", "selfie_042", "lunch"], png: ["meme", "screenshot", "diagram"], gif: ["dancing_hotdog", "loading_spinner"],
  mp3: ["song_final", "podcast_ep9", "ringtone"], wav: ["airhorn", "beep_boop"],
  doc: ["essay_v7", "resume", "grocery_list"], txt: ["notes", "passwords_NOT"], pdf: ["manual", "receipt"],
  tmp: ["~cache", "temp_0001"], exe: ["toolbar_setup", "free_ram"], log: ["error", "crash_dump"],
};
const IMPORTANT = [["taxes_FINAL", "doc"], ["wedding", "jpg"], ["thesis", "pdf"], ["grandmas_recipe", "txt"]];

export class DiskPanic extends MiniGame {
  setup() {
    this.timeLimit = 75;
    this.disk = 0.55;
    this.files = [];
    this.spawnT = 0.5;
    this.sorted = 0;
    this.goal = 22;
    this.drag = null;
    this.progress = 0;
  }
  layout() {
    const port = this.h > this.w * 1.1;
    const fw = port ? (this.w - 50) / 4 : Math.min(150, this.w * 0.17);
    const fh = Math.min(110, this.h * 0.18);
    this.folderR = FOLDERS.map((f, i) => (port ? { x: 10 + i * (fw + 10), y: this.h - fh - 10, w: fw, h: fh } : { x: this.w / 2 - (fw * 4 + 30) / 2 + i * (fw + 10), y: this.h - fh - 10, w: fw, h: fh }));
    this.area = { x: 10, y: 74, w: this.w - 20, h: this.h - fh - 100 };
    this.fs = clamp(Math.min(this.w, this.h) * 0.075, 34, 56);
  }
  spawn() {
    let name;
    let ext;
    let important = false;
    if (chance(0.15)) {
      [name, ext] = pick(IMPORTANT);
      important = true;
    } else {
      const f = pick(FOLDERS);
      ext = pick(f.ext);
      name = pick(NAMES[ext]);
    }
    const x = rand(this.area.x + this.fs, this.area.x + this.area.w - this.fs);
    const y = rand(this.area.y + this.fs, this.area.y + this.area.h - this.fs * 0.6);
    this.files.push({ name, ext, important, x, y, size: rand(0.025, 0.05), born: this.t, appear: 0 });
    this.sfx("blip", { pitch: 0.7 });
  }
  folderFor(file) {
    return FOLDERS.findIndex((f) => f.ext.includes(file.ext));
  }
  drop(file, fi) {
    this.files.splice(this.files.indexOf(file), 1);
    const right = this.folderFor(file);
    const fr = this.folderR[fi];
    if (file.important && fi === 3) {
      this.mistakes++;
      this.attempts++;
      this.disk += 0.18;
      this.sfx("explode");
      this.shake(10);
      this.banner(`NOOO! You binned ${file.name}.${file.ext}!`, "#ff5a6b");
      return;
    }
    if (fi === right) {
      this.hit();
      this.sorted++;
      this.disk = Math.max(0, this.disk - file.size * 1.6);
      this.add(file.important ? 150 : 60, fr.x + fr.w / 2, fr.y - 10, FOLDERS[fi].color);
      this.sfx(fi === 3 ? "splat" : "coin");
      this.burst(fr.x + fr.w / 2, fr.y + fr.h / 2, 10, [FOLDERS[fi].color, "#fff"], { speed: 180 });
    } else {
      this.disk += 0.04;
      this.miss(fr.x + fr.w / 2, fr.y - 10, `.${file.ext} doesn't go in ${FOLDERS[fi].name}`);
    }
  }
  onDown(p) {
    for (let i = this.files.length - 1; i >= 0; i--) {
      const f = this.files[i];
      if (Math.abs(p.x - f.x) < this.fs * 0.6 && Math.abs(p.y - f.y) < this.fs * 0.75) {
        this.drag = { f, id: p.id, dx: f.x - p.x, dy: f.y - p.y };
        this.files.splice(i, 1);
        this.files.push(f);
        this.sfx("tap");
        return;
      }
    }
  }
  onMove(p) {
    if (this.drag && p.id === this.drag.id) {
      this.drag.f.x = p.x + this.drag.dx;
      this.drag.f.y = p.y + this.drag.dy;
    }
  }
  onUp(p) {
    if (!this.drag || p.id !== this.drag.id) return;
    const f = this.drag.f;
    this.drag = null;
    const fi = this.folderR.findIndex((r) => inRect({ x: f.x, y: f.y }, { x: r.x - 10, y: r.y - 20, w: r.w + 20, h: r.h + 30 }));
    if (fi >= 0) this.drop(f, fi);
    else f.y = Math.min(f.y, this.area.y + this.area.h);
  }
  onKey(code) {
    const m = code.match(/^(?:Digit|Numpad)([1-4])$/);
    if (m && this.files.length) {
      const oldest = this.files.reduce((a, b) => (a.born < b.born ? a : b));
      if (this.drag?.f === oldest) this.drag = null;
      this.drop(oldest, Number(m[1]) - 1);
    }
  }
  step(dt) {
    if (this.over) return;
    for (const f of this.files) f.appear = Math.min(1, f.appear + dt * 4);
    this.spawnT -= dt;
    if (this.spawnT <= 0 && this.files.length < 10) {
      this.spawn();
      this.spawnT = Math.max(0.7, 1.9 - this.t * 0.02) / this.level;
    }
    this.disk += dt * (0.004 + this.files.length * 0.0028);
    this.progress = this.sorted / this.goal;
    this.status = `Disk ${Math.min(100, Math.round(this.disk * 100))}%`;
    this.tempo(0.9 + this.disk * 0.5);
    if (this.disk >= 1) return this.fail("DISK FULL. Your computer is now a very expensive paperweight.");
    if (this.sorted >= this.goal) this.win("Disk cleaned up! You freed enough space for 3 more cat photos.");
  }
  draw(ctx) {
    const { w, h } = this;
    vgrad(ctx, 0, 0, w, h, "#3d348b", "#7678ed");
    // chunky 16-bit dither
    ctx.fillStyle = "rgba(255,255,255,0.04)";
    for (let y = 0; y < h; y += 8) for (let x = (y / 8) % 2 ? 4 : 0; x < w; x += 8) ctx.fillRect(x, y, 4, 4);
    // disk meter
    const mw = Math.min(w - 30, 520);
    const dc = this.disk > 0.85 ? "#ff3b3b" : this.disk > 0.65 ? "#ffb347" : "#7cff8a";
    fillRR(ctx, (w - mw) / 2 - 4, 14, mw + 8, 40, 6, "#1b1449", "#fff", 3);
    progressBar(ctx, (w - mw) / 2 + 4, 22, mw - 8, 24, this.disk, { fill: dc, track: "#2b2163", r: 3, stripes: this.disk > 0.85, t: this.t });
    text(ctx, `C:\\  ${Math.min(100, Math.round(this.disk * 100))}% FULL`, w / 2, 34, { size: 15, color: "#fff", stroke: "#000", lw: 3 });
    // folders
    this.folderR.forEach((r, i) => {
      const f = FOLDERS[i];
      const hot = this.drag && inRect({ x: this.drag.f.x, y: this.drag.f.y }, { x: r.x - 10, y: r.y - 20, w: r.w + 20, h: r.h + 30 });
      fillRR(ctx, r.x, r.y, r.w, r.h, 10, hot ? "rgba(255,255,255,0.3)" : "rgba(0,0,0,0.25)", hot ? "#fff" : "rgba(255,255,255,0.3)", 2);
      if (i === 3) {
        // a trash can
        const cx = r.x + r.w / 2;
        const s = r.h * 0.45;
        fillRR(ctx, cx - s * 0.4, r.y + r.h * 0.18, s * 0.8, s, 4, "#adb5bd", "#000", 2);
        ctx.fillStyle = "#6c757d";
        ctx.fillRect(cx - s * 0.5, r.y + r.h * 0.12, s, 6);
      } else folderIcon(ctx, r.x + r.w / 2, r.y + r.h * 0.42, r.h * 0.5, f.color);
      text(ctx, `${f.key}. ${f.name}`, r.x + r.w / 2, r.y + r.h - 22, { size: Math.min(15, r.w / 6.5), color: "#fff" });
      text(ctx, f.ext.map((e) => "." + e).join(" "), r.x + r.w / 2, r.y + r.h - 8, { size: Math.min(11, r.w / 9), color: "rgba(255,255,255,0.75)", font: "mono" });
    });
    for (const f of this.files) {
      const s = this.fs * (0.5 + 0.5 * f.appear);
      const fi = this.folderFor(f);
      fileIcon(ctx, f.x, f.y - s * 0.15, s * 0.8, f.important ? "#fff6c2" : "#f1f3f5", "." + f.ext, FOLDERS[fi].color === "#8d99ae" ? "#555" : "#223");
      if (f.important) text(ctx, "★", f.x + s * 0.3, f.y - s * 0.55, { size: s * 0.4, color: "#ffd60a", stroke: "#000", lw: 2 });
      text(ctx, `${f.name}.${f.ext}`, f.x, f.y + s * 0.45, { size: Math.max(10, s * 0.22), color: "#fff", stroke: "rgba(0,0,0,0.6)", lw: 3, font: "sora", weight: 600 });
    }
  }
}

// =====================================================================================
// 19. DOWNLOAD DEFENDER
// =====================================================================================
function makeSprite(seed, color) {
  // a random symmetric 8x8 invader-style sprite
  const r = rng(seed);
  const cv = document.createElement("canvas");
  cv.width = cv.height = 8;
  const c = cv.getContext("2d");
  c.fillStyle = color;
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 4; x++)
      if (r() < (y === 3 || y === 4 ? 0.85 : 0.5)) {
        c.fillRect(x, y, 1, 1);
        c.fillRect(7 - x, y, 1, 1);
      }
  c.fillStyle = "#000";
  c.fillRect(2, 3, 1, 1);
  c.fillRect(5, 3, 1, 1);
  return cv;
}

export class DownloadDefender extends MiniGame {
  setup() {
    this.lives = 5;
    this.maxLives = 5;
    this.dl = 0;
    this.px = this.w / 2;
    this.targetX = null;
    this.bullets = [];
    this.foes = [];
    this.fireT = 0;
    this.spawnT = 1;
    this.firing = false;
    this.spread = 0;
    this.stars = Array.from({ length: 60 }, () => ({ x: rand(0, 1), y: rand(0, 1), s: rand(0.5, 2) }));
    this.sprites = [makeSprite(11, "#ff3b6b"), makeSprite(23, "#ffb000"), makeSprite(47, "#c77dff"), makeSprite(99, "#4dff88")];
    this.drops = [];
    this.progress = 0;
  }
  layout() {
    this.barY = this.h - 40;
    this.gunY = this.barY - 36;
    this.u = clamp(Math.min(this.w, this.h) / 300, 1.4, 3.2);
  }
  onDown(p) {
    this.targetX = p.x;
    this.firing = true;
  }
  onMove(p) {
    if (p.pointerType === "mouse" || p.down) this.targetX = p.x;
  }
  onUp() {
    if (this.input.pointers.size === 0) this.firing = false;
  }
  step(dt) {
    if (this.over) return;
    const ax = this.axis().x;
    if (ax) {
      this.px += ax * this.w * 0.8 * dt;
      this.targetX = null;
    } else if (this.targetX != null) this.px = lerp(this.px, this.targetX, Math.min(1, dt * 16));
    this.px = clamp(this.px, 20, this.w - 20);
    this.spread = Math.max(0, this.spread - dt);
    this.fireT -= dt;
    if ((this.firing || this.key("action")) && this.fireT <= 0) {
      this.fireT = 0.14;
      const angs = this.spread > 0 ? [-0.18, 0, 0.18] : [0];
      for (const a of angs) this.bullets.push({ x: this.px, y: this.gunY - 10, vx: Math.sin(a) * 700, vy: -Math.cos(a) * 700 });
      this.sfx("shoot", { vol: 0.6 });
    }
    for (const b of this.bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    this.bullets = this.bullets.filter((b) => b.y > -10 && !b.dead);
    // waves of viruses
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = Math.max(0.35, 1.2 - this.dl * 0.8) / this.level;
      const k = randi(0, 3);
      const n = k === 3 ? 3 : 1;
      const x0 = rand(40, this.w - 40);
      for (let i = 0; i < n; i++) this.foes.push({ k, x: x0 + (i - 1) * 28 * this.u, y: -20 - i * 10, vy: this.lv(rand(50, 85), 0.15) * (k === 1 ? 1.6 : 1), ph: rand(0, TAU), hp: k === 2 ? 3 : 1, x0: x0 + (i - 1) * 28 * this.u });
    }
    const s = 10 * this.u;
    for (const f of this.foes) {
      f.y += f.vy * dt;
      if (f.k === 0) f.x = f.x0 + Math.sin(this.t * 2 + f.ph) * 40 * this.u;
      if (f.k === 2) f.x += Math.sin(this.t * 3 + f.ph) * 30 * dt;
      for (const b of this.bullets) {
        if (!b.dead && Math.abs(b.x - f.x) < s && Math.abs(b.y - f.y) < s) {
          b.dead = true;
          f.hp--;
          if (f.hp <= 0) {
            f.dead = true;
            this.hit();
            this.add(f.k === 2 ? 60 : 25, f.x, f.y);
            this.sfx("explode", { vol: 0.4 });
            this.burst(f.x, f.y, 14, ["#fff", ["#ff3b6b", "#ffb000", "#c77dff", "#4dff88"][f.k]], { speed: 220, size: 4, gravity: 0 });
            if (chance(0.08)) this.drops.push({ x: f.x, y: f.y });
          } else this.sfx("tick");
        }
      }
      if (!f.dead && f.y > this.barY - 6) {
        f.dead = true;
        this.lives--;
        this.mistakes++;
        this.dl = Math.max(0, this.dl - 0.06);
        this.sfx("hit");
        this.shake(8);
        this.pop(f.x, this.barY - 20, "-6% INFECTED!", "#ff3b6b");
        this.burst(f.x, this.barY, 20, ["#ff3b6b", "#fff"], { speed: 250 });
        if (this.lives <= 0) return this.fail("The viruses got in. Your download is now 100% malware.");
      }
    }
    this.foes = this.foes.filter((f) => !f.dead && f.y < this.h + 20);
    for (const d of this.drops) {
      d.y += 120 * dt;
      if (Math.abs(d.x - this.px) < 24 && Math.abs(d.y - this.gunY) < 24) {
        d.dead = true;
        this.spread = 6;
        this.sfx("powerup");
        this.banner("FIREWALL SPREAD SHOT!", "#4df0a0");
      }
    }
    this.drops = this.drops.filter((d) => !d.dead && d.y < this.h);
    this.dl = Math.min(1, this.dl + dt * 0.017 * this.lv(1, 0.05));
    this.progress = this.dl;
    this.tempo(1 + this.dl * 0.35);
    if (this.dl >= 1) {
      this.add(this.lives * 150);
      this.win("Download defended! Zero viruses were downloaded. Probably.");
    }
  }
  draw(ctx) {
    const { w, h, u } = this;
    ctx.fillStyle = "#10002b";
    ctx.fillRect(0, 0, w, h);
    for (const s of this.stars) {
      const y = (s.y * h + this.t * 30 * s.s) % h;
      ctx.fillStyle = `rgba(224,170,255,${0.3 + s.s * 0.25})`;
      ctx.fillRect(s.x * w, y, s.s, s.s);
    }
    ctx.imageSmoothingEnabled = false;
    for (const f of this.foes) {
      const sz = 20 * u * (f.k === 2 ? 1.3 : 1);
      const bob = Math.floor(this.t * 6) % 2 ? 1 : 0;
      ctx.drawImage(this.sprites[f.k], f.x - sz / 2, f.y - sz / 2 + bob, sz, sz);
    }
    for (const d of this.drops) {
      fillRR(ctx, d.x - 10, d.y - 10, 20, 20, 4, "#4df0a0", "#fff", 2);
      text(ctx, "F", d.x, d.y + 1, { size: 13, color: "#000" });
    }
    ctx.fillStyle = this.spread > 0 ? "#4df0a0" : "#e0aaff";
    for (const b of this.bullets) ctx.fillRect(b.x - 2, b.y - 8, 4, 12);
    // turret: a cursor-shaped cannon
    cursor(ctx, this.px - 9 * u * 0.9, this.gunY - 14 * u * 0.9, 24 * u * 0.9, "#fff", "#7b2cbf");
    // the download bar being defended
    fillRR(ctx, 10, this.barY, w - 20, 28, 6, "#240046", "#e0aaff", 2);
    progressBar(ctx, 14, this.barY + 4, w - 28, 20, this.dl, { fill: "#4df0a0", track: "#10002b", r: 4, stripes: true, t: this.t });
    pixelText(ctx, `DOWNLOADING ${Math.floor(this.dl * 100)}%`, w / 2, this.barY + 14, 2, "#fff");
  }
}

// =====================================================================================
// 20. UPDATE OR ELSE
// =====================================================================================
const UPDATE_MSGS = ["Installing unnecessary improvements...", "Optimizing your toaster...", "Updating your mouse drivers...", "Downloading more RAM...", "Reticulating splines...", "Rearranging your desktop icons...", "Teaching the cursor to blink...", "Removing features you liked..."];
const TASKS = ["ok", "type", "mash", "still", "slider", "toasters", "timing", "popups"];

export class UpdateOrElse extends MiniGame {
  setup() {
    this.queue = shuffle(TASKS.slice());
    this.idx = -1;
    this.okN = 0;
    this.badN = 0;
    this.phase = "msg";
    this.phaseT = 1.2;
    this.msg = pick(UPDATE_MSGS);
    this.progress = 0;
    this.task = null;
  }
  layout() {
    this.cx = this.w / 2;
    this.cy = this.h / 2 + 20;
    this.s = clamp(Math.min(this.w, this.h) / 6, 50, 110);
    if (this.task) this.setupTask(this.task.kind, true);
  }
  nextTask() {
    this.idx++;
    if (this.idx >= this.queue.length) {
      if (this.okN >= 6) return this.win(`Update installed. Your toaster is now ${this.okN * 12}% more optimized.`);
      return this.fail("Update failed. Rolling back... everything.");
    }
    this.setupTask(this.queue[this.idx]);
    this.phase = "task";
  }
  setupTask(kind, keep) {
    const { cx, cy, s } = this;
    const T = keep && this.task ? this.task : { kind, time: 6 / Math.sqrt(this.level), max: 6 / Math.sqrt(this.level), n: 0 };
    T.kind = kind;
    if (kind === "ok") {
      T.title = "Click OK to continue";
      T.btn = { x: cx - 50, y: cy - 20, w: 100, h: 44 };
      T.moveT = 0.7;
      T.need = 3;
    } else if (kind === "type") {
      T.title = "Type UPDATE to confirm";
      T.word = "UPDATE";
      const letters = shuffle("UPDATEXK".split(""));
      const bw = Math.min(64, (this.w - 40) / 4 - 8);
      T.keys = letters.map((L, i) => ({ L, x: cx - (bw + 8) * 2 + (i % 4) * (bw + 8), y: cy + 10 + Math.floor(i / 4) * (bw + 8), w: bw, h: bw }));
    } else if (kind === "mash") {
      T.title = "MASH to install faster!";
      T.need = 18;
    } else if (kind === "still") {
      T.title = "Don't touch ANYTHING";
      if (!keep) T.time = T.max = 4;
    } else if (kind === "slider") {
      T.title = "Slide to agree to 900 pages of terms";
      T.track = { x: cx - Math.min(this.w * 0.38, 220), y: cy, w: Math.min(this.w * 0.76, 440) };
      T.knob = keep ? T.knob || 0 : 0;
      T.drag = false;
    } else if (kind === "toasters") {
      T.title = "Select every TOASTER";
      const items = shuffle(["toaster", "toaster", "toaster", "mouse", "potato", "router"]);
      const g = Math.min(110, (this.w - 40) / 3 - 10);
      T.cells = items.map((k, i) => ({ k, x: cx - g * 1.5 - 10 + (i % 3) * (g + 10), y: cy - g + Math.floor(i / 3) * (g + 10) - 10, w: g, h: g, sel: keep && T.cells ? T.cells[i]?.sel : false }));
      T.btn = { x: cx - 60, y: cy + g + 20, w: 120, h: 40 };
    } else if (kind === "timing") {
      T.title = "Press when the bar is GREEN";
      T.pos = T.pos || 0;
      T.zone = T.zone ?? rand(0.6, 0.85);
    } else if (kind === "popups") {
      T.title = "Close all 5 pop-ups";
      if (!keep || !T.pops) {
        T.pops = [];
        for (let i = 0; i < 5; i++) {
          const pw = Math.min(170, this.w * 0.4);
          T.pops.push({ x: rand(10, this.w - pw - 10), y: rand(90, this.h - 90), w: pw, h: 70 });
        }
      }
    }
    this.task = T;
  }
  done(ok, why) {
    if (this.phase !== "task") return;
    this.phase = "msg";
    this.phaseT = 1.1;
    if (ok) {
      this.okN++;
      this.hit();
      this.add(150 + Math.round(this.task.time * 30), this.w / 2, this.h * 0.25, "#4df0a0");
      this.sfx("good");
      this.msg = pick(UPDATE_MSGS);
    } else {
      this.badN++;
      this.mistakes++;
      this.attempts++;
      this.sfx("error");
      this.shake(6);
      this.msg = why || "That task failed. Trying again later. Maybe.";
      if (this.badN >= 3) return this.fail("Too many failed steps. The update has been postponed until 3 AM.");
    }
    this.progress = (this.idx + 1) / this.queue.length;
  }
  onDown(p) {
    const T = this.task;
    if (this.phase !== "task" || !T) return;
    if (T.kind === "still") return this.done(false, "You touched it. We said don't touch it.");
    if (T.kind === "ok") {
      if (inRect(p, T.btn)) {
        T.n++;
        this.sfx("click");
        if (T.n >= T.need) return this.done(true);
        T.btn.x = rand(10, this.w - T.btn.w - 10);
        T.btn.y = rand(90, this.h - T.btn.h - 10);
      }
    } else if (T.kind === "type") {
      const k = T.keys.find((q) => inRect(p, q));
      if (k) this.typeLetter(k.L);
    } else if (T.kind === "mash") this.mash();
    else if (T.kind === "slider") {
      const kx = T.track.x + T.track.w * T.knob;
      if (Math.abs(p.x - kx) < 40 && Math.abs(p.y - T.track.y) < 40) T.drag = true;
    } else if (T.kind === "toasters") {
      const c = T.cells.find((q) => inRect(p, q));
      if (c) {
        c.sel = !c.sel;
        this.sfx("click");
      } else if (inRect(p, T.btn)) this.checkToasters();
    } else if (T.kind === "timing") this.timingPress();
    else if (T.kind === "popups") {
      for (let i = T.pops.length - 1; i >= 0; i--) {
        const q = T.pops[i];
        if (inRect(p, { x: q.x + q.w - 30, y: q.y, w: 30, h: 26 })) {
          T.pops.splice(i, 1);
          this.sfx("pop");
          if (!T.pops.length) this.done(true);
          return;
        }
        if (inRect(p, q)) return;
      }
    }
  }
  onMove(p) {
    const T = this.task;
    if (this.phase === "task" && T?.kind === "slider" && T.drag) {
      T.knob = clamp((p.x - T.track.x) / T.track.w, 0, 1);
      if (T.knob >= 0.98) this.done(true);
    }
  }
  onUp() {
    const T = this.task;
    if (T?.kind === "slider") {
      T.drag = false;
    }
  }
  onKey(code) {
    const T = this.task;
    if (this.phase !== "task" || !T) return;
    if (T.kind === "still") return this.done(false, "A key! You pressed a key! Unbelievable.");
    if (T.kind === "type" && code.startsWith("Key")) this.typeLetter(code.slice(3));
    else if (T.kind === "mash" && (code === "Space" || code === "Enter")) this.mash();
    else if (T.kind === "timing" && (code === "Space" || code === "Enter")) this.timingPress();
    else if (T.kind === "ok" && code === "Enter") this.done(false, "Enter? The OK button was right there.");
    else if (T.kind === "slider" && code === "ArrowRight") {
      T.knob = Math.min(1, T.knob + 0.1);
      if (T.knob >= 0.98) this.done(true);
    }
  }
  typeLetter(L) {
    const T = this.task;
    const want = T.word[T.n];
    if (L === want) {
      T.n++;
      this.sfx("type");
      if (T.n >= T.word.length) this.done(true);
    } else {
      this.sfx("buzz");
      T.n = 0;
    }
  }
  mash() {
    const T = this.task;
    T.n++;
    this.sfx("tap", { pitch: 0.8 + T.n / 20 });
    if (T.n >= T.need) this.done(true);
  }
  timingPress() {
    const T = this.task;
    if (Math.abs(T.pos - T.zone) < 0.08) this.done(true);
    else this.done(false, "Missed the green. The cable is still plugged in.");
  }
  checkToasters() {
    const T = this.task;
    const ok = T.cells.every((c) => c.sel === (c.k === "toaster"));
    this.done(ok, ok ? "" : "That was not a toaster. Your toaster is offended.");
  }
  step(dt) {
    if (this.over) return;
    if (this.phase === "msg") {
      this.phaseT -= dt;
      if (this.phaseT <= 0) this.nextTask();
      return;
    }
    const T = this.task;
    T.time -= dt;
    if (T.kind === "ok") {
      T.moveT -= dt;
      if (T.moveT <= 0) {
        T.moveT = 0.8;
        T.btn.x = clamp(T.btn.x + rand(-60, 60), 10, this.w - T.btn.w - 10);
        T.btn.y = clamp(T.btn.y + rand(-40, 40), 90, this.h - T.btn.h - 10);
      }
    }
    if (T.kind === "timing") T.pos = (Math.sin(this.t * 2.6 * this.level) + 1) / 2;
    if (T.time <= 0) {
      if (T.kind === "still") this.done(true);
      else this.done(false, "Too slow! The update moved on without you.");
    }
    this.status = `✓ ${this.okN}  ✗ ${this.badN}/3`;
  }
  draw(ctx) {
    const { w, h, cx, cy, s } = this;
    ctx.fillStyle = "#0063b1";
    ctx.fillRect(0, 0, w, h);
    // spinner dots, update-screen style
    for (let i = 0; i < 6; i++) {
      const a = this.t * 4 - i * 0.35;
      const e = (a % TAU) / TAU;
      circle(ctx, w / 2 + Math.cos(a * 1.2) * 22, 34 + Math.sin(a * 1.2) * 22, 3.5, `rgba(255,255,255,${1 - i * 0.14})`);
    }
    text(ctx, `Working on updates  ${Math.round(this.progress * 100)}% complete`, w / 2, 80, { size: Math.min(20, w / 24), color: "#fff", font: "sora", weight: 400 });
    if (this.phase === "msg") {
      text(ctx, this.msg, w / 2, h / 2, { size: Math.min(22, w / 22), color: "#fff", font: "sora", weight: 600 });
      text(ctx, "Don't turn off your computer.", w / 2, h / 2 + 36, { size: 14, color: "rgba(255,255,255,0.7)", font: "sora", weight: 400 });
      return;
    }
    const T = this.task;
    if (!T) return;
    text(ctx, T.title, w / 2, 120, { size: Math.min(26, w / 18), color: "#ffe14d", font: "sora", weight: 800 });
    progressBar(ctx, w / 2 - 120, 140, 240, 8, T.time / T.max, { fill: T.time < 1.5 ? "#ff5a6b" : "#fff", track: "rgba(255,255,255,0.2)" });
    if (T.kind === "ok") {
      bevel(ctx, T.btn.x, T.btn.y, T.btn.w, T.btn.h);
      text(ctx, `OK (${T.need - T.n})`, T.btn.x + T.btn.w / 2, T.btn.y + T.btn.h / 2, { size: 16, color: "#000", font: "sora", weight: 700 });
    } else if (T.kind === "type") {
      const shown = T.word.split("").map((c, i) => (i < T.n ? c : "_")).join(" ");
      text(ctx, shown, cx, cy - 50, { size: 36, color: "#fff", font: "mono" });
      for (const k of T.keys) {
        fillRR(ctx, k.x, k.y, k.w, k.h, 8, "#fff", "#003a6b", 2);
        text(ctx, k.L, k.x + k.w / 2, k.y + k.h / 2, { size: k.w * 0.5, color: "#003a6b" });
      }
    } else if (T.kind === "mash") {
      progressBar(ctx, cx - 150, cy - 15, 300, 30, T.n / T.need, { fill: "#4df0a0", track: "rgba(0,0,0,0.3)" });
      text(ctx, this.touch ? "TAP TAP TAP!" : "CLICK / SPACE!", cx, cy + 50, { size: 28, color: "#fff" });
    } else if (T.kind === "still") {
      text(ctx, "🙈", cx, cy, { size: 80, font: "sora" });
      text(ctx, `${T.time.toFixed(1)}s`, cx, cy + 70, { size: 24, color: "#fff" });
    } else if (T.kind === "slider") {
      fillRR(ctx, T.track.x, T.track.y - 8, T.track.w, 16, 8, "rgba(0,0,0,0.35)");
      fillRR(ctx, T.track.x, T.track.y - 8, T.track.w * T.knob, 16, 8, "#4df0a0");
      circle(ctx, T.track.x + T.track.w * T.knob, T.track.y, 22, "#fff", "#003a6b", 3);
      text(ctx, "I AGREE →", T.track.x + T.track.w, T.track.y - 34, { size: 14, color: "#fff", align: "right" });
    } else if (T.kind === "toasters") {
      for (const c of T.cells) {
        fillRR(ctx, c.x, c.y, c.w, c.h, 8, c.sel ? "#4df0a0" : "#e8f1fb", "#003a6b", 3);
        drawThing(ctx, c.k, c.x + c.w / 2, c.y + c.h / 2, c.w * 0.36);
      }
      fillRR(ctx, T.btn.x, T.btn.y, T.btn.w, T.btn.h, 8, "#ffe14d", "#000", 2);
      text(ctx, "VERIFY", T.btn.x + T.btn.w / 2, T.btn.y + T.btn.h / 2, { size: 16, color: "#000" });
    } else if (T.kind === "timing") {
      const bw = Math.min(w * 0.8, 460);
      const bx = cx - bw / 2;
      fillRR(ctx, bx, cy - 18, bw, 36, 8, "rgba(0,0,0,0.3)");
      ctx.fillStyle = "rgba(77,240,160,0.6)";
      ctx.fillRect(bx + bw * (T.zone - 0.08), cy - 18, bw * 0.16, 36);
      line(ctx, bx + bw * T.pos, cy - 26, bx + bw * T.pos, cy + 26, "#fff", 5);
    } else if (T.kind === "popups") {
      for (const q of T.pops) {
        osWindow(ctx, q.x, q.y, q.w, q.h, "Restart now?", { bar: 22 });
        text(ctx, "Restart? Restart? Restart?", q.x + q.w / 2, q.y + 46, { size: 11, color: "#000", font: "sora" });
      }
    }
  }
}

function drawThing(ctx, k, x, y, s) {
  if (k === "toaster") {
    fillRR(ctx, x - s, y - s * 0.6, s * 2, s * 1.3, s * 0.3, "#c0c7cf", "#333", 3);
    ctx.fillStyle = "#333";
    ctx.fillRect(x - s * 0.6, y - s * 0.6, s * 0.4, 5);
    ctx.fillRect(x + s * 0.2, y - s * 0.6, s * 0.4, 5);
    fillRR(ctx, x - s * 0.5, y - s, s * 0.4, s * 0.5, 4, "#d4a373");
    ctx.fillRect(x + s * 0.8, y, s * 0.3, 4);
  } else if (k === "mouse") {
    ctx.beginPath();
    ctx.ellipse(x, y, s * 0.6, s * 0.9, 0, 0, TAU);
    ctx.fillStyle = "#fff";
    ctx.fill();
    ctx.strokeStyle = "#333";
    ctx.lineWidth = 3;
    ctx.stroke();
    line(ctx, x, y - s * 0.9, x, y - s * 0.2, "#333", 2);
  } else if (k === "potato") {
    ctx.beginPath();
    ctx.ellipse(x, y, s, s * 0.65, 0.3, 0, TAU);
    ctx.fillStyle = "#c68b59";
    ctx.fill();
    ctx.strokeStyle = "#6b4226";
    ctx.lineWidth = 3;
    ctx.stroke();
    circle(ctx, x - s * 0.3, y, 3, "#6b4226");
    circle(ctx, x + s * 0.3, y - s * 0.2, 3, "#6b4226");
  } else {
    fillRR(ctx, x - s, y - s * 0.3, s * 2, s * 0.8, 6, "#222", "#000", 2);
    line(ctx, x - s * 0.6, y - s * 0.3, x - s * 0.8, y - s, "#222", 4);
    line(ctx, x + s * 0.6, y - s * 0.3, x + s * 0.8, y - s, "#222", 4);
    circle(ctx, x - s * 0.4, y + s * 0.1, 3, "#4df0a0");
    circle(ctx, x, y + s * 0.1, 3, "#4df0a0");
  }
}
