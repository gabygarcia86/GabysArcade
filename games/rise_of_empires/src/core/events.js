/* Minimal event emitter. */
export class Emitter {
  constructor() {
    this._h = new Map();
  }
  on(evt, fn) {
    if (!this._h.has(evt)) this._h.set(evt, new Set());
    this._h.get(evt).add(fn);
    return () => this.off(evt, fn);
  }
  off(evt, fn) {
    const s = this._h.get(evt);
    if (s) s.delete(fn);
  }
  emit(evt, data) {
    const s = this._h.get(evt);
    if (s) for (const fn of [...s]) fn(data);
  }
}

/** App-wide bus for loosely coupled modules (profile changes, credits, etc.). */
export const bus = new Emitter();
