/*
 * Physics with cannon-es, in the floe's own coordinate frame.
 *
 * The ice blocks are static boxes and Pebble is a sphere. Tilting the floe is done by
 * turning gravity the other way inside this frame, which is the same thing physically
 * for a slow tilt and far steadier than moving 49 boxes every frame. The visible floe
 * is rotated by the same tilt, so what you see matches what Pebble feels.
 *
 * Block tops are at y = 0. Pebble rests with its centre at y = PENGUIN_RADIUS.
 */
import * as CANNON from "cannon-es";

export const PENGUIN_RADIUS = 0.3;
export const BLOCK_SIZE = 0.96;
export const BLOCK_HEIGHT = 0.55;
export const GRAVITY = 9.82;
const MAX_SPEED = 4.6;

export class PhysicsWorld {
  constructor() {
    this.world = new CANNON.World({ gravity: new CANNON.Vec3(0, -GRAVITY, 0) });
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);
    this.world.allowSleep = false;
    this.world.solver.iterations = 8;
    this.iceMaterial = new CANNON.Material("ice");
    this.penguinMaterial = new CANNON.Material("penguin");
    // No built-in friction: traction is applied by hand so each ice type can differ.
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.iceMaterial, this.penguinMaterial, {
        friction: 0,
        restitution: 0.05,
        contactEquationStiffness: 1e7,
        contactEquationRelaxation: 3,
      }),
    );
    this.penguin = null;
    this.grounded = false;
    this.groundNormal = new CANNON.Vec3(0, 1, 0);
    this.accumulator = 0;
    this.fixedStep = 1 / 120;
    this._down = new CANNON.Vec3(0, -GRAVITY, 0);
  }

  addBlock(x, z, height = BLOCK_HEIGHT) {
    const body = new CANNON.Body({
      mass: 0,
      type: CANNON.Body.STATIC,
      material: this.iceMaterial,
      shape: new CANNON.Box(new CANNON.Vec3(BLOCK_SIZE / 2, height / 2, BLOCK_SIZE / 2)),
      position: new CANNON.Vec3(x, -height / 2, z),
    });
    this.world.addBody(body);
    return body;
  }

  removeBody(body) {
    if (body && body.world) this.world.removeBody(body);
  }

  // Move a block (unstable ice tipping). Rotation is a THREE-style quaternion {x,y,z,w}.
  setBlockPose(body, x, y, z, q) {
    body.position.set(x, y, z);
    if (q) body.quaternion.set(q.x, q.y, q.z, q.w);
    body.aabbNeedsUpdate = true;
    body.updateBoundingRadius();
  }

  createPenguin(x, z) {
    if (this.penguin) this.world.removeBody(this.penguin);
    const body = new CANNON.Body({
      mass: 1,
      material: this.penguinMaterial,
      shape: new CANNON.Sphere(PENGUIN_RADIUS),
      position: new CANNON.Vec3(x, PENGUIN_RADIUS + 0.002, z),
      fixedRotation: true,
      linearDamping: 0,
    });
    body.updateMassProperties();
    this.world.addBody(body);
    this.penguin = body;
    return body;
  }

  removePenguin() {
    if (this.penguin) this.world.removeBody(this.penguin);
    this.penguin = null;
  }

  // Gravity in the floe's frame, as a THREE.Vector3-like {x, y, z} unit "down" direction.
  setDown(d, scale = 1) {
    this._down.set(d.x * GRAVITY * scale, d.y * GRAVITY * scale, d.z * GRAVITY * scale);
    this.world.gravity.copy(this._down);
  }

  /*
   * Advance the simulation. `traction(dt)` is called every fixed step while Pebble
   * stands on ice and returns the slow-down rate for that moment.
   */
  step(dt, { traction = () => 1.5, extraForce = null } = {}) {
    this.accumulator = Math.min(this.accumulator + dt, 0.1);
    while (this.accumulator >= this.fixedStep) {
      const h = this.fixedStep;
      const p = this.penguin;
      if (p) {
        if (extraForce) p.applyForce(new CANNON.Vec3(extraForce.x, extraForce.y, extraForce.z));
      }
      this.world.step(h);
      if (p) {
        this.updateGround();
        if (this.grounded) {
          const k = traction();
          const f = Math.exp(-k * h);
          // damp only the motion along the surface
          const n = this.groundNormal;
          const v = p.velocity;
          const vn = v.dot(n);
          const tx = v.x - n.x * vn;
          const ty = v.y - n.y * vn;
          const tz = v.z - n.z * vn;
          v.set(n.x * vn + tx * f, n.y * vn + ty * f, n.z * vn + tz * f);
        }
        const sp = p.velocity.length();
        if (sp > MAX_SPEED) p.velocity.scale(MAX_SPEED / sp, p.velocity);
      }
      this.accumulator -= h;
    }
  }

  updateGround() {
    const p = this.penguin;
    this.grounded = false;
    let best = 0;
    for (const c of this.world.contacts) {
      let nx;
      let ny;
      let nz;
      if (c.bi === p) {
        nx = -c.ni.x;
        ny = -c.ni.y;
        nz = -c.ni.z;
      } else if (c.bj === p) {
        nx = c.ni.x;
        ny = c.ni.y;
        nz = c.ni.z;
      } else continue;
      // the most upward-facing contact counts as the floor
      if (ny > 0.35 && ny > best) {
        best = ny;
        this.groundNormal.set(nx, ny, nz);
        this.grounded = true;
      }
    }
  }

  clearBlocks(bodies) {
    for (const b of bodies) this.removeBody(b);
  }
}
