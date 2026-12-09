/*
 * Lazy loading. Mini-game code is split into ten category files that are only downloaded the
 * first time one of their games is played, and Three.js is only downloaded for the two 3D
 * games. Nothing is created until the player actually picks a game.
 */
const modules = new Map();
let threePromise = null;

export function loadModule(name) {
  if (!modules.has(name)) {
    const p = import(`./minigames/${name}.js`).catch((e) => {
      modules.delete(name);
      throw e;
    });
    modules.set(name, p);
  }
  return modules.get(name);
}

export async function loadGameClass(meta) {
  const mod = await loadModule(meta.mod);
  const cls = mod[meta.cls];
  if (!cls) throw new Error(`${meta.cls} is missing from ${meta.mod}.js`);
  return cls;
}

export function loadThree() {
  if (!threePromise) {
    threePromise = import("three").catch((e) => {
      threePromise = null;
      throw e;
    });
  }
  return threePromise;
}
