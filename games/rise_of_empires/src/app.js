/*
 * Shared singletons filled in by main.js at start-up: the renderer, the 3D board
 * (also used as the animated menu backdrop), dice and effects, and the running battle.
 */
export const app = {
  renderer: null,
  board: null,
  dice: null,
  effects: null,
  battle: null,
  /** Loads the menu backdrop (main.js sets this). */
  showBackdrop: async () => {},
};
