/*
 * The splash screen and full screen.
 *
 * Browsers only allow full screen and sound straight from a tap, click or key press, never on
 * page load. So the first one on the splash starts both, and the title card shows after that.
 * The game is played in portrait or landscape, so the screen is never locked to one of them.
 *
 * This script runs right after #splash, before the game's own scripts. The game calls
 * SplashScreen.setup() and, once it has loaded, SplashScreen.ready().
 */
(function () {
  "use strict";
  const FADE_MS = 450; // As long as #splash takes to fade in splash.css.
  const SETTLE_MS = 1500; // The longest the splash waits for full screen.
  // Browsers don't accept these keys as a reason to go full screen.
  const NOT_FIRST = /^(Escape|Tab|Shift|Control|Alt|AltGraph|Meta|ContextMenu|CapsLock|F\d+)$/;

  const root = document.documentElement;
  const splash = document.getElementById("splash");
  const find = (name) => splash.querySelector(`.splash-${name}`);
  const startButton = find("start");
  const askFull = root.requestFullscreen || root.webkitRequestFullscreen;
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));

  let game = {};
  let loaded = false; // The Start Game button is showing.
  let started = false; // It was pressed.

  // Must be called straight from a tap, click or key press. A refusal is fine: the game then
  // runs in the normal window, as it does on an iPhone.
  async function fullScreen() {
    try {
      await askFull?.call(root, { navigationUI: "hide" });
    } catch (error) {
      /* Refused. */
    }
  }

  async function start() {
    if (!loaded || started) return;
    started = true;
    splash.classList.add("is-starting");
    try {
      game.onTap?.(); // Sound first: it has to start inside the tap itself.
    } catch (error) {
      console.error(error); // A mistake in the game must not leave the player on the splash.
    }
    await Promise.race([fullScreen(), wait(SETTLE_MS)]);
    // Covers the title card until it has faded, so a double tap can't press a button behind it.
    splash.classList.add("is-gone");
    setTimeout(() => (splash.hidden = true), FADE_MS);
  }

  function keyPressed(event) {
    if (splash.hidden) return;
    // Or the same key press would also choose something on the title card.
    event.stopImmediatePropagation();
    if (event.target.closest?.("#splash a") && !started) return;
    if (event.ctrlKey || event.altKey || event.metaKey || NOT_FIRST.test(event.key)) return;
    event.preventDefault();
    if (!event.repeat) start();
  }

  splash.addEventListener("click", (event) => {
    if (!event.target.closest("a")) start();
  });
  window.addEventListener("keydown", keyPressed, true);

  // ---------------------------------------------------------------- For the game
  window.SplashScreen = {
    /* onTap runs inside the first tap itself: start the sound here. */
    setup(options) {
      game = options;
    },
    ready() {
      if (loaded) return;
      loaded = true;
      find("bar").hidden = true;
      find("text").textContent = "";
      startButton.hidden = false;
      splash.classList.add("is-ready");
      startButton.focus({ preventScroll: true });
    },
    fail(text) {
      find("bar").hidden = true;
      find("text").textContent = text;
      splash.classList.add("has-failed");
    },
  };
})();
