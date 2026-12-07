/*
 * Environmental hazards. One at a time, each announced before it arrives:
 *
 *   gust   wind pushes Pebble across the ice for a few seconds
 *   fish   a big fish leaps out of the sea aimed at where Pebble is standing; move!
 *   wave   a curling wave crashes into one side: the floe rocks and Pebble is shoved
 *   berg   a small iceberg drifts in and rams the floe, cracking the blocks it hits
 *
 * Hazards start in Classic round 2 and from the first Time Attack wave (never in Challenges) and get
 * more frequent and varied as the game goes on. Wave and iceberg move in world space on
 * the sea; the fish and its target marker live in the floe's frame.
 *
 * Models come from extras.glb (HZ_*).
 */
import * as THREE from "three";
import { template, forEachMesh } from "../core/assets.js";
import { WATER_Y } from "../render/stage.js";
import { waveHeight } from "../render/water.js";

export const HAZARDS = {
  gust: { id: "gust", name: "Gust of Wind", icon: "💨", minLevel: 2, text: "Wind pushes Pebble across the ice for a few seconds. Lean into it." },
  fish: { id: "fish", name: "Leaping Fish", icon: "🐟", minLevel: 2, model: "HZ_Fish", text: "A red ring marks where a fish will leap across. Move Pebble out of the way!" },
  wave: { id: "wave", name: "Big Wave", icon: "🌊", minLevel: 3, model: "HZ_Wave", text: "Crashes into one side, rocking the floe and shoving Pebble. Brace on the far side." },
  berg: { id: "berg", name: "Drifting Iceberg", icon: "🧊", minLevel: 4, model: "HZ_Berg", text: "Rams the floe, cracking the blocks it hits and giving everything a big jolt." },
};
export const HAZARD_ORDER = ["gust", "fish", "wave", "berg"];

const UP = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);

function arrowGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.18, -0.5);
  s.lineTo(0.18, -0.5);
  s.lineTo(0.18, 0.05);
  s.lineTo(0.42, 0.05);
  s.lineTo(0, 0.55);
  s.lineTo(-0.42, 0.05);
  s.lineTo(-0.18, 0.05);
  s.closePath();
  const g = new THREE.ShapeGeometry(s);
  g.rotateX(-Math.PI / 2); // lies flat, pointing toward -Z
  g.rotateY(Math.PI); // ...now toward +Z
  return g;
}

export class Hazards {
  constructor(game, gltf) {
    this.g = game;
    const scene = game.stage.scene;
    const floe = game.platform.group;

    this.fish = template(gltf.scene, "HZ_Fish");
    this.fishTail = this.fish.getObjectByName("HZ_FishTail");
    this.wave = template(gltf.scene, "HZ_Wave");
    this.berg = template(gltf.scene, "HZ_Berg");
    forEachMesh(this.fish, (m) => (m.castShadow = true));
    forEachMesh(this.berg, (m) => {
      m.castShadow = true;
      m.material.envMapIntensity = 0.9;
    });
    forEachMesh(this.wave, (m) => {
      m.material.side = THREE.DoubleSide;
      m.material.envMapIntensity = 1.4;
    });
    for (const o of [this.fish, this.wave, this.berg]) o.visible = false;
    floe.add(this.fish);
    scene.add(this.wave, this.berg);

    // warning marks: an arrow on the water where something will hit, a ring where the fish will leap
    const warnMat = new THREE.MeshBasicMaterial({ color: "#ff5a2a", transparent: true, opacity: 0, depthWrite: false });
    this.arrow = new THREE.Mesh(arrowGeometry(), warnMat);
    this.arrow.renderOrder = 4;
    this.arrow.visible = false;
    scene.add(this.arrow);
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.55, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: "#ff3a3a", transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }),
    );
    this.ring.renderOrder = 4;
    this.ring.visible = false;
    floe.add(this.ring);

    this.active = null;
    this.timer = 6;
    this.last = null;
    this.force = new THREE.Vector3(); // gust force on Pebble, floe frame
    this.snowWind = new THREE.Vector2();
    this._v = new THREE.Vector3();
    this._q = new THREE.Quaternion();
  }

  // ---------------------------------------------------------------- helpers
  level() {
    const run = this.g.run;
    if (!run) return 0;
    if (run.mode === "challenge") return run.level?.def?.hazards || 0; // most challenges have none
    return run.mode === "classic" ? run.round : run.round + 1;
  }

  reset(firstDelay = null) {
    this.end();
    const lv = this.level();
    this.timer = firstDelay ?? 5 + Math.random() * 3 + Math.max(0, 4 - lv);
  }

  end() {
    this.active = null;
    for (const o of [this.fish, this.wave, this.berg, this.arrow, this.ring]) o.visible = false;
    this.force.set(0, 0, 0);
    this.snowWind.set(0, 0);
  }

  // world direction -> floe frame (the floe is turned by the game's yaw)
  toLocal(v, out = new THREE.Vector3()) {
    const a = this.g.yaw;
    return out.set(v.x * Math.cos(a) - v.z * Math.sin(a), 0, v.x * Math.sin(a) + v.z * Math.cos(a));
  }

  // Where something coming along world direction v first meets the floe (projection on v).
  floeFront(v) {
    let min = Infinity;
    const p = this._v;
    for (const c of this.g.platform.list) {
      if (c.state !== "solid") continue;
      this.g.platform.worldPosition(c, p);
      min = Math.min(min, p.x * v.x + p.z * v.z);
    }
    return min === Infinity ? 0 : min - 0.5;
  }

  fromText(v) {
    // the direction it comes FROM, in screen terms (camera looks toward -Z)
    const fx = -v.x;
    const fz = -v.z;
    if (Math.abs(fx) > Math.abs(fz)) return fx < 0 ? "from the left" : "from the right";
    return fz > 0 ? "from the front" : "from behind";
  }

  showArrow(v, dist) {
    this.arrow.visible = true;
    this.arrow.position.set(-v.x * dist, WATER_Y + 0.06, -v.z * dist);
    this.arrow.quaternion.setFromUnitVectors(Z, new THREE.Vector3(v.x, 0, v.z));
  }

  // shove Pebble along a floe-frame direction and rock the floe that way
  impact(vLocal, push, tiltKick) {
    const g = this.g;
    g.rockFloe(vLocal, tiltKick);
    const pb = g.physics.penguin;
    if (pb && g.run?.phase === "play") {
      pb.velocity.x += vLocal.x * push;
      pb.velocity.z += vLocal.z * push;
      pb.velocity.y += push * 0.12;
    }
  }

  // ---------------------------------------------------------------- scheduling
  update(dt, time, playing) {
    const g = this.g;
    // a round that is over (cleared, lost, between rounds) takes its hazard with it
    const phase = g.run?.phase;
    if (this.active && (!phase || phase === "clear" || phase === "over" || phase === "transition")) this.end();
    if (this.active) this.updateActive(dt, time);
    // snow follows the wind
    g.fx.snow.wind.lerp(this.snowWind.lengthSq() ? this.snowWind : g.fx.snow.baseWind, 1 - Math.exp(-dt * 2));
    if (!playing || this.active) return;
    const lv = this.level();
    if (lv < 2) return;
    this.timer -= dt;
    if (this.timer > 0) return;
    const options = HAZARD_ORDER.filter((id) => HAZARDS[id].minLevel <= lv && id !== this.last);
    const id = options[Math.floor(Math.random() * options.length)] || "gust";
    this.last = id;
    this.start(id);
    const lo = Math.max(4.5, 12 - lv * 0.8);
    this.timer = lo + Math.random() * 6;
  }

  start(id) {
    const g = this.g;
    const a = Math.random() * Math.PI * 2;
    const v = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)); // travel direction, world
    const lv = this.level();
    const s = Math.min(1.5, 0.8 + lv * 0.06); // strength grows with the level
    const h = { id, t: 0, v, s, hit: false };
    this.active = h;
    const def = HAZARDS[id];
    g.onHazard?.(id);
    if (id === "gust") {
      h.warn = 1.0;
      h.dur = 2.6 + Math.random() * 0.8;
      g.ui.hint(`${def.icon} Gust of wind ${this.fromText(v)}!`, 2.6);
      g.audio.play("warn");
    } else if (id === "fish") {
      const pb = g.physics.penguin;
      const target = pb ? new THREE.Vector3(pb.position.x, 0, pb.position.z) : new THREE.Vector3();
      const u = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)); // floe frame for the fish
      h.target = target;
      h.u = u;
      h.from = target.clone().addScaledVector(u, -5.5);
      h.to = target.clone().addScaledVector(u, 5.5);
      h.warn = Math.max(0.9, 1.5 - lv * 0.04);
      h.flight = 0.95;
      this.ring.visible = true;
      this.ring.position.set(target.x, 0.03, target.z);
      g.ui.hint(`${def.icon} Leaping fish! Get out of the red ring!`, 2.2);
      g.audio.play("warn");
    } else if (id === "wave") {
      h.pos = v.clone().multiplyScalar(-17);
      h.speed = 5.2 + lv * 0.1;
      this.wave.visible = true;
      this.wave.scale.set(1, 0.001, 1);
      this.wave.quaternion.setFromUnitVectors(Z, v);
      g.ui.hint(`${def.icon} Big wave ${this.fromText(v)}! Brace yourself!`, 3);
      g.audio.play("warn");
    } else if (id === "berg") {
      h.pos = v.clone().multiplyScalar(-16);
      h.speed = 2.6;
      h.spin = (Math.random() - 0.5) * 0.3;
      this.berg.visible = true;
      this.berg.rotation.set(0, Math.random() * 6, 0);
      this.berg.scale.setScalar(0.85);
      g.ui.hint(`${def.icon} Iceberg ${this.fromText(v)}! Hold on!`, 3.5);
      g.audio.play("warn");
    }
  }

  // ---------------------------------------------------------------- per hazard
  updateActive(dt, time) {
    const h = this.active;
    h.t += dt;
    if (h.id === "gust") this.updateGust(h, dt);
    else if (h.id === "fish") this.updateFish(h, dt, time);
    else if (h.id === "wave") this.updateWave(h, dt, time);
    else if (h.id === "berg") this.updateBerg(h, dt, time);
    if (this.arrow.visible) {
      this.arrow.material.opacity = 0.45 + 0.4 * Math.sin(time * 9);
    }
  }

  updateGust(h, dt) {
    const g = this.g;
    if (h.t < h.warn) {
      this.snowWind.set(h.v.x * 3 * (h.t / h.warn), h.v.z * 3 * (h.t / h.warn));
      return;
    }
    const k = (h.t - h.warn) / h.dur;
    if (!h.hit) {
      h.hit = true;
      g.audio.play("wind");
      g.penguin.react("Hop");
      g.say(["Brrr!", "Windy!", "Whoa!"][Math.floor(Math.random() * 3)], true);
    }
    const env = Math.sin(Math.min(1, k) * Math.PI);
    const local = this.toLocal(h.v);
    this.force.copy(local).multiplyScalar(3.4 * h.s * env);
    this.snowWind.set(h.v.x * 9 * env, h.v.z * 9 * env);
    if (k >= 1) this.end();
  }

  updateFish(h, dt, time) {
    const g = this.g;
    const floeY = g.platform.group.position.y;
    const sea = WATER_Y - floeY;
    if (h.t < h.warn) {
      const k = h.t / h.warn;
      this.ring.material.opacity = 0.4 + 0.5 * Math.abs(Math.sin(time * (6 + k * 10)));
      this.ring.scale.setScalar(1.15 - 0.15 * k);
      // bubbles where it will jump from
      if (Math.random() < dt * 14) {
        const p = g.platform.group.localToWorld(new THREE.Vector3(h.from.x, sea, h.from.z));
        g.fx.sparks.emit(p, { count: 2, speed: 0.3, up: 1.2, color: "#ffffff", color2: "#bfefff", size: 7, life: 0.5, gravity: 2, dieInWater: false });
      }
      return;
    }
    const k = (h.t - h.warn) / h.flight;
    if (!h.launched) {
      h.launched = true;
      this.fish.visible = true;
      const p = g.platform.group.localToWorld(new THREE.Vector3(h.from.x, sea, h.from.z));
      g.fx.sparks.emit(p, { count: 24, speed: 1.4, up: 3.2, color: "#ffffff", color2: "#7fd3fb", size: 10, life: 0.8 });
      g.fx.ripples.spawn(p.x, p.z, 1.2, 1.1, time);
      g.audio.play("splash", { size: 0.8 });
      g.audio.play("whoosh");
    }
    const kk = Math.min(1, k);
    const apex = 0.55;
    const pos = this._v.copy(h.from).lerp(h.to, kk);
    pos.y = sea + (apex - sea) * (1 - (2 * kk - 1) ** 2);
    this.fish.position.copy(pos);
    // face along the flight path
    const vy = (apex - sea) * -4 * (2 * kk - 1); // d(height)/dk
    const vel = new THREE.Vector3(h.u.x * 11, vy, h.u.z * 11).normalize();
    this.fish.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), vel);
    if (this.fishTail) this.fishTail.rotation.y = Math.sin(time * 34) * 0.55;
    this.ring.material.opacity = Math.max(0, this.ring.material.opacity - dt * 3);
    // did it hit Pebble?
    const pb = g.physics.penguin;
    if (pb && !h.hit && g.run?.phase === "play") {
      const dx = pos.x - pb.position.x;
      const dy = pos.y - (pb.position.y + 0.2);
      const dz = pos.z - pb.position.z;
      if (dx * dx + dy * dy + dz * dz < 0.6 * 0.6) {
        h.hit = true;
        this.impact(h.u, 2.6 * h.s, 2);
        g.onHazardHit?.("fish", g.penguinWorld(undefined, 0.6));
      }
    }
    if (k >= 1) {
      const p = g.platform.group.localToWorld(new THREE.Vector3(h.to.x, sea, h.to.z));
      g.fx.sparks.emit(p, { count: 26, speed: 1.6, up: 3, color: "#ffffff", color2: "#7fd3fb", size: 10, life: 0.8 });
      g.fx.ripples.spawn(p.x, p.z, 1.3, 1.2, time);
      g.audio.play("splash", { size: 1 });
      if (!h.hit) g.onHazardDodged?.("fish");
      this.end();
    }
  }

  updateWave(h, dt, time) {
    const g = this.g;
    const w = this.wave;
    h.pos.addScaledVector(h.v, h.speed * dt);
    const front = h.pos.x * h.v.x + h.pos.z * h.v.z + 0.7;
    const edge = this.floeFront(h.v);
    if (!h.hit) {
      // grows out of the sea as it comes in
      const grow = Math.min(1, h.t / 1.2);
      w.scale.set(1, Math.max(0.001, grow * h.s * 0.9), 1);
      const dist = edge - front;
      if (dist < 6) this.showArrow(h.v, Math.max(0, -edge) + 0.9);
      if (front >= edge) {
        h.hit = true;
        h.hitT = h.t;
        this.arrow.visible = false;
        const local = this.toLocal(h.v);
        this.impact(local, 2.3 * h.s, 6 * h.s);
        // spray all along the struck edge
        const p = this._v;
        for (const c of g.platform.list) {
          if (c.state !== "solid") continue;
          g.platform.worldPosition(c, p, 0.1);
          if (p.x * h.v.x + p.z * h.v.z < edge + 1.1) {
            g.fx.sparks.emit(p.clone().addScaledVector(h.v, -0.4), { count: 10, speed: 1.6, up: 4.2, color: "#ffffff", color2: "#8fdcff", size: 12, life: 1 });
          }
        }
        g.audio.play("wave");
        g.camRig.shake(0.45);
        g.vibrate([50, 30, 60]);
        g.onHazardHit?.("wave", g.penguinWorld(undefined, 0.6));
      }
    } else {
      // breaks against the floe and runs out under it
      const k = Math.min(1, (h.t - h.hitT) / 0.9);
      w.scale.y = Math.max(0.001, (1 - k) * h.s * 0.9);
      if (k >= 1) this.end();
    }
    w.position.set(h.pos.x, WATER_Y + waveHeight(h.pos.x, h.pos.z, time) * 0.5 - 0.02, h.pos.z);
  }

  updateBerg(h, dt, time) {
    const g = this.g;
    const b = this.berg;
    const radius = 1.25 * b.scale.x;
    if (!h.hit) {
      h.pos.addScaledVector(h.v, h.speed * dt);
      const front = h.pos.x * h.v.x + h.pos.z * h.v.z + radius;
      const edge = this.floeFront(h.v);
      if (edge - front < 5) this.showArrow(h.v, Math.max(0, -edge) + 0.9);
      if (front >= edge) {
        h.hit = true;
        h.hitT = h.t;
        this.arrow.visible = false;
        const local = this.toLocal(h.v);
        this.impact(local, 2.0 * h.s, 8 * h.s);
        this.crackEdge(h, edge);
        g.audio.play("bump");
        g.camRig.shake(0.75);
        g.vibrate([70, 40, 120]);
        g.onHazardHit?.("berg", g.penguinWorld(undefined, 0.6));
      }
    } else {
      // bounce off, then drift away and sink
      const since = h.t - h.hitT;
      h.pos.addScaledVector(h.v, -Math.max(0, 1.4 - since * 0.6) * dt);
      if (since > 2.2) b.position.y -= dt * 0.6;
      if (since > 4.2) this.end();
    }
    b.rotation.y += h.spin * dt;
    if (!h.hit || h.t - h.hitT <= 2.2) {
      b.position.set(h.pos.x, WATER_Y + waveHeight(h.pos.x, h.pos.z, time) * 0.8 - 0.05, h.pos.z);
    } else b.position.set(h.pos.x, b.position.y, h.pos.z);
    b.rotation.x = Math.sin(time * 0.9) * 0.03;
    b.rotation.z = Math.cos(time * 0.7) * 0.03;
  }

  // The blocks the iceberg hits take a hit each (reinforced ice may survive).
  crackEdge(h, edge) {
    const g = this.g;
    const p = new THREE.Vector3();
    const side = new THREE.Vector3(-h.v.z, 0, h.v.x);
    const centre = h.pos.x * side.x + h.pos.z * side.z;
    const hits = [];
    for (const c of g.platform.list) {
      if (c.state !== "solid") continue;
      g.platform.worldPosition(c, p);
      const along = p.x * h.v.x + p.z * h.v.z;
      const across = Math.abs(p.x * side.x + p.z * side.z - centre);
      if (along < edge + 1.05 && across < 1.3) hits.push({ c, d: across + (along - edge) });
    }
    hits.sort((a, b) => a.d - b.d);
    for (const { c } of hits.slice(0, Math.round(2 + h.s))) g.hazardHitCell(c);
  }
}
