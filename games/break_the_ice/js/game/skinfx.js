/*
 * Particles that some penguins carry around with them: gold glints, crystal sparkles,
 * shadow smoke, lava embers, wizard stars, bubbles from the mad scientist's flask, disco
 * glitter, and for the second set rainbow stars, chrome glints, a starfield, diamond
 * flashes, sparks, flames, cherry blossom, neon pixels, steam, royal confetti and the
 * reaper's smoke. The kind comes from the skin's `fx` field (see skins.js).
 *
 * Particles live in Pebble's root (they follow Pebble, not the yaw), drawn as sprites
 * from a small pool, so a penguin with no effect costs nothing.
 */
import * as THREE from "three";

const POOL = 56;

function canvasTexture(draw, size = 64) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d"), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let TEX = null;
function textures() {
  if (TEX) return TEX;
  const soft = canvasTexture((g, s) => {
    const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grd.addColorStop(0, "rgba(255,255,255,1)");
    grd.addColorStop(0.4, "rgba(255,255,255,0.55)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s);
  });
  const glint = canvasTexture((g, s) => {
    const c = s / 2;
    const grd = g.createRadialGradient(c, c, 0, c, c, c * 0.45);
    grd.addColorStop(0, "rgba(255,255,255,1)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s);
    g.fillStyle = "#fff";
    for (const [w, h] of [[0.07, 0.48], [0.48, 0.07]]) {
      g.beginPath();
      g.moveTo(c - s * w, c);
      g.quadraticCurveTo(c, c, c, c - s * h);
      g.quadraticCurveTo(c, c, c + s * w, c);
      g.quadraticCurveTo(c, c, c, c + s * h);
      g.quadraticCurveTo(c, c, c - s * w, c);
      g.fill();
    }
  });
  const star = canvasTexture((g, s) => {
    const c = s / 2;
    g.fillStyle = "#fff";
    g.shadowColor = "rgba(255,255,255,0.9)";
    g.shadowBlur = s * 0.12;
    g.beginPath();
    for (let k = 0; k < 10; k++) {
      const r = (k % 2 ? 0.17 : 0.4) * s;
      const a = (Math.PI * k) / 5 - Math.PI / 2;
      g[k ? "lineTo" : "moveTo"](c + Math.cos(a) * r, c + Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
  });
  const bubble = canvasTexture((g, s) => {
    const c = s / 2;
    g.strokeStyle = "rgba(255,255,255,0.95)";
    g.lineWidth = s * 0.07;
    g.beginPath();
    g.arc(c, c, s * 0.38, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = "rgba(255,255,255,0.25)";
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.95)";
    g.beginPath();
    g.arc(c - s * 0.13, c - s * 0.13, s * 0.07, 0, Math.PI * 2);
    g.fill();
  });
  const bolt = canvasTexture((g, s) => {
    g.fillStyle = "#fff";
    g.shadowColor = "rgba(255,255,255,0.9)";
    g.shadowBlur = s * 0.1;
    const pts = [[0.42, 0.06], [0.7, 0.06], [0.52, 0.4], [0.68, 0.4], [0.32, 0.94], [0.44, 0.52], [0.28, 0.52]];
    g.beginPath();
    pts.forEach(([x, y], i) => g[i ? "lineTo" : "moveTo"](x * s, y * s));
    g.closePath();
    g.fill();
  });
  const petal = canvasTexture((g, s) => {
    const c = s / 2;
    g.fillStyle = "#fff";
    g.beginPath();
    g.moveTo(c, s * 0.9);
    g.bezierCurveTo(s * 0.05, s * 0.6, s * 0.2, s * 0.12, c - s * 0.06, s * 0.1);
    g.lineTo(c, s * 0.2);
    g.lineTo(c + s * 0.06, s * 0.1);
    g.bezierCurveTo(s * 0.8, s * 0.12, s * 0.95, s * 0.6, c, s * 0.9);
    g.fill();
  });
  const pixel = canvasTexture((g, s) => {
    g.shadowColor = "#fff";
    g.shadowBlur = s * 0.15;
    g.fillStyle = "#fff";
    g.fillRect(s * 0.3, s * 0.3, s * 0.4, s * 0.4);
  });
  TEX = { soft, glint, star, bubble, bolt, petal, pixel };
  return TEX;
}

const rand = (a, b) => a + Math.random() * (b - a);

// Where a particle starts: somewhere on Pebble's body (a squashed cylinder).
function onBody(out, yMin = 0.08, yMax = 0.85, push = 0.02) {
  const a = Math.random() * Math.PI * 2;
  const y = rand(yMin, yMax);
  const r = (0.2 + 0.11 * Math.sin(Math.min(1, y / 0.75) * Math.PI)) + push;
  return out.set(Math.sin(a) * r, y, Math.cos(a) * r * 0.9);
}

/*
 * Each kind: rate (per second), tex, blending, and spawn(p) to set a particle's
 * position, velocity, life, size and colour.
 */
const KINDS = {
  gold: {
    rate: 9,
    tex: "glint",
    additive: true,
    spawn(p) {
      onBody(p.pos, 0.06, 0.9, 0.03);
      p.vel.set(0, rand(0.04, 0.12), 0);
      p.life = rand(0.5, 0.9);
      p.size = rand(0.12, 0.2);
      p.color.setHSL(rand(0.11, 0.14), 1, rand(0.6, 0.75));
      p.spin = rand(-2, 2);
      p.shape = "pulse";
    },
  },
  crystal: {
    rate: 6,
    tex: "glint",
    additive: true,
    spawn(p) {
      onBody(p.pos, 0.1, 1.0, 0.05);
      p.vel.set(0, rand(0.02, 0.08), 0);
      p.life = rand(0.6, 1.0);
      p.size = rand(0.1, 0.18);
      p.color.setHSL(rand(0.52, 0.56), 1, rand(0.7, 0.85));
      p.spin = rand(-1, 1);
      p.shape = "pulse";
    },
  },
  shadow: {
    rate: 14,
    tex: "soft",
    additive: false,
    spawn(p) {
      onBody(p.pos, 0.02, 0.5, 0.0);
      p.vel.set(rand(-0.08, 0.08), rand(0.2, 0.42), rand(-0.08, 0.08));
      p.life = rand(1.0, 1.6);
      p.size = rand(0.14, 0.22);
      p.grow = 0.35;
      p.color.setHSL(rand(0.74, 0.8), rand(0.5, 0.8), rand(0.12, 0.25));
      p.alpha = 0.5;
      p.shape = "smoke";
    },
  },
  lava: {
    rate: 11,
    tex: "soft",
    additive: true,
    spawn(p) {
      onBody(p.pos, 0.05, 0.8, 0.02);
      p.vel.set(rand(-0.12, 0.12), rand(0.35, 0.8), rand(-0.12, 0.12));
      p.life = rand(0.6, 1.2);
      p.size = rand(0.05, 0.085);
      p.color.setHSL(rand(0.02, 0.09), 1, rand(0.5, 0.62));
      p.wobble = rand(2, 5);
      p.shape = "ember";
    },
  },
  stars: {
    rate: 3.5,
    tex: "star",
    additive: true,
    spawn(p) {
      // around the hat and the staff
      if (Math.random() < 0.5) p.pos.set(rand(-0.25, 0.25), rand(0.95, 1.25), rand(-0.2, 0.2));
      else onBody(p.pos, 0.2, 0.9, 0.12);
      p.vel.set(rand(-0.06, 0.06), rand(0.05, 0.16), rand(-0.06, 0.06));
      p.life = rand(0.9, 1.5);
      p.size = rand(0.09, 0.14);
      p.color.setHSL(rand(0.12, 0.16), 1, 0.7);
      p.spin = rand(-3, 3);
      p.shape = "pulse";
    },
  },
  bubbles: {
    rate: 4,
    tex: "bubble",
    additive: false,
    spawn(p, src) {
      p.pos.copy(src.flask);
      p.vel.set(rand(-0.04, 0.04), rand(0.25, 0.4), rand(-0.04, 0.04));
      p.life = rand(0.9, 1.4);
      p.size = rand(0.05, 0.08);
      p.color.setHSL(rand(0.27, 0.33), 1, 0.65);
      p.wobble = rand(3, 6);
      p.shape = "bubble";
    },
  },
  disco: {
    rate: 6,
    tex: "glint",
    additive: true,
    spawn(p) {
      onBody(p.pos, 0.1, 1.1, 0.1);
      p.vel.set(0, rand(0.02, 0.06), 0);
      p.life = rand(0.4, 0.7);
      p.size = rand(0.1, 0.16);
      p.color.setHSL(Math.random(), 1, 0.65);
      p.spin = rand(-4, 4);
      p.shape = "pulse";
    },
  },
  rainbow: {
    rate: 6,
    tex: "star",
    additive: true,
    spawn(p) {
      // little stars falling from the rainbow over Pebble's head
      const a = Math.random() * Math.PI;
      p.pos.set(Math.cos(a) * 0.24, 0.98 + Math.sin(a) * 0.24, rand(-0.04, 0.04));
      p.vel.set(rand(-0.05, 0.05), rand(-0.22, -0.1), rand(-0.05, 0.05));
      p.life = rand(0.8, 1.3);
      p.size = rand(0.07, 0.11);
      p.color.setHSL([0, 0.08, 0.15, 0.36, 0.6, 0.75][Math.floor(Math.random() * 6)], 1, 0.62);
      p.spin = rand(-3, 3);
      p.shape = "pulse";
    },
  },
  silver: {
    rate: 8,
    tex: "glint",
    additive: true,
    spawn(p) {
      onBody(p.pos, 0.06, 0.9, 0.03);
      p.vel.set(0, rand(0.03, 0.1), 0);
      p.life = rand(0.45, 0.8);
      p.size = rand(0.12, 0.2);
      p.color.setHSL(rand(0.55, 0.62), 0.35, rand(0.82, 0.92));
      p.spin = rand(-2, 2);
      p.shape = "pulse";
    },
  },
  galaxy: {
    rate: 9,
    tex: "star",
    additive: true,
    spawn(p) {
      // twinkling round the ring and over the body
      if (Math.random() < 0.55) {
        const a = Math.random() * Math.PI * 2;
        const r = rand(0.44, 0.56);
        p.pos.set(Math.cos(a) * r, 0.36 + Math.sin(a) * r * 0.28, Math.sin(a) * r);
      } else onBody(p.pos, 0.1, 1.0, 0.08);
      p.vel.set(0, rand(0.0, 0.05), 0);
      p.life = rand(0.6, 1.2);
      p.size = rand(0.05, 0.1);
      p.color.setHSL(Math.random() < 0.5 ? rand(0.72, 0.82) : rand(0.5, 0.58), 0.9, rand(0.75, 0.9));
      p.spin = rand(-2, 2);
      p.shape = "pulse";
    },
  },
  diamond: {
    rate: 7,
    tex: "glint",
    additive: true,
    spawn(p) {
      onBody(p.pos, 0.1, 1.05, 0.06);
      p.vel.set(0, rand(0.02, 0.06), 0);
      p.life = rand(0.35, 0.6);
      p.size = rand(0.16, 0.26);
      p.color.setHSL(Math.random(), 0.45, 0.88);
      p.spin = rand(-1.5, 1.5);
      p.shape = "pulse";
    },
  },
  electric: {
    rate: 11,
    tex: "bolt",
    additive: true,
    spawn(p) {
      if (Math.random() < 0.3) p.pos.set(rand(-0.15, 0.15), rand(0.85, 1.0), rand(-0.05, 0.08)); // under the cloud
      else onBody(p.pos, 0.1, 0.9, 0.07);
      p.vel.set(0, 0, 0);
      p.life = rand(0.12, 0.24);
      p.size = rand(0.12, 0.2);
      p.color.setHSL(Math.random() < 0.7 ? rand(0.13, 0.16) : rand(0.52, 0.56), 1, 0.7);
      p.rot = rand(-0.6, 0.6);
      p.shape = "flash";
    },
  },
  fire: {
    rate: 20,
    tex: "soft",
    additive: true,
    spawn(p) {
      onBody(p.pos, 0.15, 0.95, 0.05);
      p.vel.set(rand(-0.1, 0.1), rand(0.5, 1.0), rand(-0.1, 0.1));
      p.life = rand(0.4, 0.75);
      p.size = rand(0.08, 0.15);
      p.color.setHSL(rand(0.02, 0.11), 1, rand(0.5, 0.6));
      p.wobble = rand(3, 6);
      p.shape = "ember";
    },
  },
  sakura: {
    rate: 3.5,
    tex: "petal",
    additive: false,
    spawn(p) {
      p.pos.set(rand(-0.6, 0.6), rand(1.0, 1.35), rand(-0.5, 0.5));
      p.vel.set(rand(0.05, 0.15), rand(-0.3, -0.18), rand(-0.05, 0.05));
      p.life = rand(2.2, 3.2);
      p.size = rand(0.06, 0.09);
      p.color.setHSL(rand(0.93, 0.98), 0.75, rand(0.82, 0.9));
      p.spin = rand(-2.5, 2.5);
      p.wobble = rand(1.5, 3);
    },
  },
  neon: {
    rate: 10,
    tex: "pixel",
    additive: true,
    spawn(p) {
      onBody(p.pos, 0.1, 1.0, 0.07);
      p.vel.set(0, rand(0.04, 0.12), 0);
      p.life = rand(0.3, 0.6);
      p.size = rand(0.05, 0.09);
      p.color.setHSL(Math.random() < 0.5 ? 0.88 : 0.5, 1, 0.62);
      p.shape = "pulse";
    },
  },
  steam: {
    rate: 7,
    tex: "soft",
    additive: false,
    spawn(p) {
      onBody(p.pos, 0.55, 0.8, 0.12);
      p.vel.set(rand(-0.05, 0.05), rand(0.3, 0.5), rand(-0.05, 0.05));
      p.life = rand(0.8, 1.3);
      p.size = rand(0.1, 0.16);
      p.grow = 0.3;
      p.color.setHSL(0.6, 0.1, rand(0.85, 0.95));
      p.alpha = 0.45;
      p.shape = "smoke";
    },
  },
  royal: {
    rate: 9,
    tex: "glint",
    additive: true,
    spawn(p) {
      onBody(p.pos, 0.1, 1.15, 0.08);
      p.vel.set(0, rand(0.04, 0.12), 0);
      p.life = rand(0.5, 0.9);
      p.spin = rand(-2, 2);
      p.shape = "pulse";
      if (Math.random() < 0.6) {
        p.size = rand(0.12, 0.2);
        p.color.setHSL(rand(0.11, 0.14), 1, rand(0.62, 0.72));
      } else {
        p.tex = "star";
        p.size = rand(0.06, 0.1);
        p.color.setHSL(Math.random() < 0.5 ? rand(0.78, 0.83) : 0.98, 0.9, 0.62);
      }
    },
  },
  reaper: {
    rate: 15,
    tex: "soft",
    additive: false,
    spawn(p) {
      if (Math.random() < 0.25) {
        // a green wisp drifting up
        onBody(p.pos, 0.2, 0.8, 0.06);
        p.vel.set(rand(-0.05, 0.05), rand(0.25, 0.45), rand(-0.05, 0.05));
        p.life = rand(0.8, 1.3);
        p.size = rand(0.05, 0.08);
        p.color.setHSL(rand(0.3, 0.36), 1, 0.55);
        p.additive = true;
        p.wobble = rand(2, 4);
        p.shape = "ember";
        return;
      }
      onBody(p.pos, 0.0, 0.25, 0.05);
      p.vel.set(rand(-0.12, 0.12), rand(0.08, 0.2), rand(-0.12, 0.12));
      p.life = rand(1.1, 1.7);
      p.size = rand(0.16, 0.24);
      p.grow = 0.35;
      p.color.setHSL(0.72, 0.2, rand(0.06, 0.14));
      p.alpha = 0.6;
      p.shape = "smoke";
    },
  },
};

export class SkinFx {
  constructor(penguin) {
    this.p = penguin;
    this.group = new THREE.Group();
    this.group.name = "SkinFx";
    penguin.root.add(this.group);
    this.parts = [];
    this.acc = 0;
    this.flask = new THREE.Vector3();
    this._v = new THREE.Vector3();
    const tex = textures();
    for (let i = 0; i < POOL; i++) {
      const mat = new THREE.SpriteMaterial({ map: tex.soft, transparent: true, depthWrite: false, opacity: 0 });
      const s = new THREE.Sprite(mat);
      s.visible = false;
      s.renderOrder = 4;
      this.group.add(s);
      this.parts.push({ s, pos: s.position, vel: new THREE.Vector3(), color: new THREE.Color(), t: 0, life: 0, size: 0.1, alive: false });
    }
    this.enabled = true;
  }

  get kind() {
    return this.p.skinDef?.fx && KINDS[this.p.skinDef.fx] ? this.p.skinDef.fx : null;
  }

  clear() {
    for (const q of this.parts) {
      q.alive = false;
      q.s.visible = false;
    }
  }

  // Tip of the left flipper, where the scientist holds the flask.
  flaskPos() {
    const b = this.p.bones.wingL;
    if (!b) return this.flask.set(0.35, 0.3, 0);
    this.p.root.updateMatrixWorld(true);
    b.localToWorld(this.flask.set(0, 0.3, -0.02));
    return this.p.root.worldToLocal(this.flask).add(this._v.set(0, 0.2, 0));
  }

  update(dt) {
    if (!dt) return;
    const kind = this.enabled && this.p.root.visible ? this.kind : null;
    if (kind !== this.lastKind) {
      this.clear();
      this.lastKind = kind;
      this.acc = 0;
    }
    if (kind) {
      const def = KINDS[kind];
      this.acc += dt * def.rate;
      const src = { flask: kind === "bubbles" ? this.flaskPos() : null };
      while (this.acc >= 1) {
        this.acc -= 1;
        const q = this.parts.find((x) => !x.alive);
        if (!q) break;
        q.alive = true;
        q.t = 0;
        q.grow = 0;
        q.alpha = 1;
        q.spin = 0;
        q.wobble = 0;
        q.rot = Math.random() * Math.PI * 2;
        q.tex = null;
        q.additive = null;
        q.shape = null;
        def.spawn(q, src);
        q.s.material.map = textures()[q.tex || def.tex];
        q.s.material.blending = (q.additive ?? def.additive) ? THREE.AdditiveBlending : THREE.NormalBlending;
        q.s.material.color.copy(q.color);
        q.s.material.needsUpdate = true;
        q.s.visible = true;
      }
    }
    for (const q of this.parts) {
      if (!q.alive) continue;
      q.t += dt;
      const k = q.t / q.life;
      if (k >= 1) {
        q.alive = false;
        q.s.visible = false;
        continue;
      }
      q.pos.addScaledVector(q.vel, dt);
      if (q.wobble) q.pos.x += Math.sin(q.t * q.wobble * 2) * dt * 0.08;
      q.rot += (q.spin || 0) * dt;
      q.s.material.rotation = q.rot;
      let size = q.size;
      let a = q.alpha;
      if (q.shape === "pulse") {
        const w = Math.sin(k * Math.PI);
        size *= w;
        a *= w;
      } else if (q.shape === "smoke") {
        size *= 1 + q.grow * k * 4;
        a *= Math.min(1, k * 5) * (1 - k);
      } else if (q.shape === "ember") {
        size *= 1 - k * 0.6;
        a *= 1 - k * k;
      } else if (q.shape === "flash") {
        a *= Math.random() < 0.25 ? 0.2 : 1; // flicker
      } else {
        a *= Math.min(1, k * 6) * (k > 0.85 ? (1 - k) / 0.15 : 1);
      }
      q.s.scale.setScalar(Math.max(0.001, size));
      q.s.material.opacity = a;
    }
  }
}
