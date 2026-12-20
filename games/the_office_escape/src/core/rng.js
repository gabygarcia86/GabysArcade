/* Seeded random numbers: the same seed always builds the same office. */

function hash(text) {
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

export class Rng {
  constructor(seed) {
    this.seed = String(seed);
    this.s = hash(this.seed);
  }
  /** An independent stream, so adding a random call in one room never changes another. */
  fork(label) {
    return new Rng(`${this.seed}/${label}`);
  }
  next() {
    let t = (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a, b) { return a + (b - a) * this.next(); }
  int(a, b) { return a + Math.floor(this.next() * (b - a + 1)); }
  chance(p) { return this.next() < p; }
  sign() { return this.next() < 0.5 ? -1 : 1; }
  pick(list) { return list[Math.floor(this.next() * list.length)]; }
  shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  weighted(list, weight) {
    let total = 0;
    for (const x of list) total += weight(x);
    let r = this.next() * total;
    for (const x of list) if ((r -= weight(x)) <= 0) return x;
    return list[list.length - 1];
  }
}

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** A short, readable seed such as "K7QX-M2PD". */
export function newSeed() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const s = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
  return `${s.slice(0, 4)}-${s.slice(4)}`;
}
