/*
 * Phone tilt through the DeviceOrientation API.
 *
 * The phone's angles are turned into the direction gravity pulls across the screen,
 * which works the same in portrait and landscape and at any comfortable holding angle.
 * Calibrating stores the current pull as "level"; tilt is measured from there.
 *
 * Output: x (right is positive) and y (tipping the top edge away is positive, "forward"),
 * each in -1..1 after sensitivity, dead zone, clamping and smoothing.
 */
const DEG = Math.PI / 180;

export function screenAngle() {
  if (typeof screen !== "undefined" && screen.orientation && typeof screen.orientation.angle === "number") {
    return screen.orientation.angle;
  }
  if (typeof window !== "undefined" && typeof window.orientation === "number") return window.orientation;
  return 0;
}

/*
 * Gravity across the screen for the given device angles (degrees).
 * Returns { x, y } with x toward the screen's right edge and y toward its top edge,
 * as fractions of g (-1..1).
 */
export function screenGravity(beta, gamma, angle) {
  const b = beta * DEG;
  const g = gamma * DEG;
  const gx = Math.cos(b) * Math.sin(g);
  const gy = -Math.sin(b);
  const a = angle * DEG;
  return {
    x: gx * Math.cos(a) - gy * Math.sin(a),
    y: gx * Math.sin(a) + gy * Math.cos(a),
  };
}

const asinClamped = (v) => Math.asin(Math.max(-1, Math.min(1, v)));

export function tiltFromGravity(current, neutral, { maxTilt = 22, sensitivity = 1, deadZone = 1.2 } = {}) {
  const ax = (asinClamped(current.x) - asinClamped(neutral.x)) / DEG;
  const ay = (asinClamped(current.y) - asinClamped(neutral.y)) / DEG;
  const shape = (deg) => {
    const s = Math.sign(deg);
    const m = Math.max(0, Math.abs(deg) - deadZone);
    return Math.max(-1, Math.min(1, (s * m * sensitivity) / maxTilt));
  };
  return { x: shape(ax), y: shape(ay) };
}

export class GyroTilt {
  constructor() {
    this.supported = typeof window !== "undefined" && "DeviceOrientationEvent" in window;
    this.listening = false;
    this.receiving = false;
    this.lastEvent = 0;
    this.gravity = null;
    this.neutral = null;
    this.calibratePending = true;
    this.value = { x: 0, y: 0 };
    this.target = { x: 0, y: 0 };
    this.options = { maxTilt: 22, sensitivity: 1, invertX: false, invertY: false };
    this._onEvent = (e) => this.onEvent(e);
  }

  static needsPermission() {
    return typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function";
  }

  // iOS only allows this from inside a tap handler.
  async requestPermission() {
    if (!GyroTilt.needsPermission()) return true;
    try {
      const result = await DeviceOrientationEvent.requestPermission();
      return result === "granted";
    } catch (error) {
      return false;
    }
  }

  start() {
    if (!this.supported || this.listening) return;
    window.addEventListener("deviceorientation", this._onEvent);
    this.listening = true;
  }

  stop() {
    if (!this.listening) return;
    window.removeEventListener("deviceorientation", this._onEvent);
    this.listening = false;
  }

  onEvent(e) {
    if (e.beta == null || e.gamma == null) return;
    this.receiving = true;
    this.lastEvent = performance.now();
    this.gravity = screenGravity(e.beta, e.gamma, screenAngle());
    if (this.calibratePending || !this.neutral) {
      this.neutral = { ...this.gravity };
      this.calibratePending = false;
    }
    const t = tiltFromGravity(this.gravity, this.neutral, this.options);
    this.target.x = this.options.invertX ? -t.x : t.x;
    this.target.y = this.options.invertY ? -t.y : t.y;
  }

  calibrate() {
    if (this.gravity) this.neutral = { ...this.gravity };
    else this.calibratePending = true;
    this.value.x = this.value.y = 0;
    this.target.x = this.target.y = 0;
  }

  // Data arrived recently?
  get alive() {
    return this.receiving && performance.now() - this.lastEvent < 1500;
  }

  update(dt) {
    // light smoothing to remove sensor jitter without feeling laggy
    const k = 1 - Math.exp(-dt / 0.07);
    this.value.x += (this.target.x - this.value.x) * k;
    this.value.y += (this.target.y - this.value.y) * k;
    return this.value;
  }
}
