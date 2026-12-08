/*
 * Random numbers. The rules engine never calls Math.random itself: whoever runs a
 * match passes in an rng() that returns a number in [0, 1).
 *   - Single player: a seeded mulberry32 generator in the browser.
 *   - Online: the Edge Function's crypto.getRandomValues. Clients never roll dice.
 */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomSeed() {
  return (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
}

/** A fair six-sided die. */
export function d6(rng) {
  return 1 + Math.min(5, Math.floor(rng() * 6));
}

export function pick(rng, arr) {
  return arr[Math.min(arr.length - 1, Math.floor(rng() * arr.length))];
}

export function shuffle(rng, arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
