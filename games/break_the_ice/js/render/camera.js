/*
 * Camera rig. Game view: an elevated three-quarter view that always fits the floe,
 * leans gently with the tilt, follows Pebble a little and zooms in when things get
 * tense. Menu view: a slow orbit. Collection view: a close-up of Pebble.
 */
import * as THREE from "three";

const DEG = Math.PI / 180;

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.mode = "menu";
    this.target = new THREE.Vector3();
    this.pos = new THREE.Vector3(0, 6, 12);
    this.look = new THREE.Vector3();
    this.trauma = 0;
    this.tension = 0;
    this.sensitivity = 1;
    this.orbit = 0;
    this.blend = 1;
    this.menuShift = 0; // 0..1, set when the menu sits on the left of a wide screen
    this._v = new THREE.Vector3();
    this._t = new THREE.Vector3();
  }

  shake(amount) {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  setMode(mode, snap = false) {
    this.mode = mode;
    if (snap) this.blend = 1;
    else this.blend = 0;
  }

  fit(aspect) {
    // wider vertical field of view in portrait so the floe fills the width
    const fov = THREE.MathUtils.clamp(42 + (1 - aspect) * 34, 42, 66);
    if (Math.abs(this.camera.fov - fov) > 0.01) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    const vHalf = (fov / 2) * DEG;
    const hHalf = Math.atan(Math.tan(vHalf) * aspect);
    const halfW = 4.4;
    const halfD = 4.6;
    return Math.max(halfD / Math.tan(vHalf), halfW / Math.tan(hHalf)) * 0.98;
  }

  update(dt, ctx) {
    const aspect = this.camera.aspect;
    const desiredPos = this._v;
    const desiredLook = this._t;
    if (this.mode === "game" || this.mode === "falling") {
      const dist = this.fit(aspect) * (1 - 0.1 * this.tension) * (this.mode === "falling" ? 0.7 : 1);
      const elev = (aspect < 1 ? 62 : 54) * DEG;
      const focus = ctx.focus;
      this.target.lerp(focus, 1 - Math.exp(-dt * 3));
      const s = this.sensitivity;
      desiredLook.copy(this.target);
      desiredLook.y -= 0.25;
      desiredLook.z += aspect < 1 ? -0.2 : 0.25;
      desiredPos.set(
        desiredLook.x + ctx.tilt.x * 0.7 * s,
        desiredLook.y + Math.sin(elev) * dist,
        desiredLook.z + Math.cos(elev) * dist - ctx.tilt.y * 0.7 * s,
      );
    } else if (this.mode === "collection") {
      desiredLook.copy(ctx.focus).add(new THREE.Vector3(0, 0.42, 0));
      const d = aspect < 1 ? 3.6 : 2.6;
      desiredPos.set(desiredLook.x + (aspect < 1 ? 0 : -0.55), desiredLook.y + 0.55, desiredLook.z + d);
      if (aspect >= 1) desiredLook.x -= 0.55;
      else desiredLook.y -= 0.35;
    } else if (this.mode === "results") {
      desiredLook.copy(ctx.focus);
      desiredPos.set(ctx.focus.x + 1.2, ctx.focus.y + 3.2, ctx.focus.z + 5.2);
    } else {
      // menu orbit
      this.orbit += dt * 0.07;
      const r = aspect < 1 ? 12.5 : 9.5;
      desiredLook.set(0, 0.5, 0);
      desiredPos.set(Math.sin(this.orbit) * r, 3.1, Math.cos(this.orbit) * r);
      if (aspect < 0.8) {
        // portrait: raise the view so the floe and Pebble sit below the menu buttons
        const lift = 0.7 * r * Math.tan((this.camera.fov / 2) * DEG);
        desiredLook.y += lift;
        desiredPos.y += lift;
      }
      if (this.menuShift) {
        // slide the view sideways so the floe sits to the right of the menu
        const hHalf = Math.atan(Math.tan((this.camera.fov / 2) * DEG) * aspect);
        const k = -0.42 * this.menuShift * r * Math.tan(hHalf);
        const rx = Math.cos(this.orbit) * k;
        const rz = -Math.sin(this.orbit) * k;
        desiredLook.x += rx;
        desiredLook.z += rz;
        desiredPos.x += rx;
        desiredPos.z += rz;
      }
    }

    this.blend = Math.min(1, this.blend + dt * 1.6);
    const k = this.blend >= 1 ? 1 - Math.exp(-dt * 8) : 1 - Math.exp(-dt * 3.5);
    this.pos.lerp(desiredPos, k);
    this.look.lerp(desiredLook, k);

    this.camera.position.copy(this.pos);
    if (this.trauma > 0) {
      const t = this.trauma * this.trauma;
      const time = performance.now() / 1000;
      this.camera.position.x += Math.sin(time * 61) * t * 0.22;
      this.camera.position.y += Math.sin(time * 53 + 1) * t * 0.16;
      this.camera.position.z += Math.sin(time * 47 + 2) * t * 0.12;
      this.trauma = Math.max(0, this.trauma - dt * 1.8);
    }
    this.camera.lookAt(this.look);
  }

  snap() {
    this.blend = 1;
  }
}
