/*
 * Camera: follows Spidey with look-ahead in the direction of travel, stays inside the
 * level, and locks onto boss arenas. "Camera sensitivity" in Options sets how quickly it
 * catches up.
 */
(function (SW) {
  "use strict";
  const U = SW.U;

  class Camera {
    constructor(bounds) {
      this.x = 0;
      this.y = 0;
      this.bounds = bounds; // {x0, x1, y0, y1}
      this.lockX = null; // {x0, x1} while in an arena
      this.look = 0;
      this.zoom = 1;
    }

    get w() {
      return SW.VIEW.w;
    }
    get h() {
      return SW.VIEW.h;
    }

    snap(tx, ty) {
      this.x = tx - this.w / 2;
      this.y = ty - this.h * 0.6;
      this.clamp();
    }

    lock(x0, x1) {
      this.lockX = { x0, x1 };
    }

    unlock() {
      this.lockX = null;
    }

    follow(target, dt) {
      const sens = SW.Save.data.settings.camera || 1;
      const speed = Math.abs(target.vx || 0);
      const wantLook = U.clamp((target.vx || 0) * 0.32, -170, 170) * (speed > 60 ? 1 : 0.4);
      this.look = U.lerp(this.look, wantLook, 1 - Math.pow(0.04, dt));
      const tx = target.x + target.w / 2 + this.look - this.w / 2;
      // Keep Spidey a little below center so more of the sky (and anchors) is visible.
      const ty = target.y + target.h / 2 - this.h * 0.56 + U.clamp((target.vy || 0) * 0.12, -40, 90);
      const kx = 1 - Math.pow(0.0025 * (2.2 - sens), dt);
      const ky = 1 - Math.pow(0.02 * (2.2 - sens), dt);
      this.x = U.lerp(this.x, tx, U.clamp(kx, 0.02, 1));
      this.y = U.lerp(this.y, ty, U.clamp(ky, 0.02, 1));
      this.clamp();
    }

    clamp() {
      const b = this.bounds;
      let x0 = b.x0;
      let x1 = b.x1;
      if (this.lockX) {
        x0 = this.lockX.x0;
        x1 = this.lockX.x1;
        if (x1 - x0 < this.w) {
          const mid = (x0 + x1) / 2;
          x0 = mid - this.w / 2;
          x1 = mid + this.w / 2;
        }
      }
      this.x = U.clamp(this.x, x0, Math.max(x0, x1 - this.w));
      this.y = U.clamp(this.y, b.y0, Math.max(b.y0, b.y1 - this.h));
    }

    apply(ctx) {
      ctx.translate(-Math.round((this.x + SW.FX.sx) * 4) / 4, -Math.round((this.y + SW.FX.sy) * 4) / 4);
    }

    visible(x, y, w, h, margin = 0) {
      return x + w > this.x - margin && x < this.x + this.w + margin && y + h > this.y - margin && y < this.y + this.h + margin;
    }
  }

  SW.Camera = Camera;
})(window.SW);
