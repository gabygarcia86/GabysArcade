/*
 * The splash screen, full screen, landscape and the "Turn your device" screen.
 *
 * Browsers only allow full screen, turning the screen and sound straight from a tap, click or
 * key press, never on page load. So the first one on the splash starts all three, and the main
 * menu opens after that. Where a device can't be turned from here (iPhones and iPads), the game is
 * also comfortable upright. #rotate asks the player to turn a device that can.
 *
 * The page holds #splash and #rotate, and this script runs right after them, before the game's
 * own scripts. The game calls SplashScreen.setup() and, once it has loaded, SplashScreen.ready().
 */
(function () {
  "use strict";
  const FADE_MS = 450; // As long as #splash takes to fade in splash.css.
  const SETTLE_MS = 1500; // The longest the splash waits for full screen and the turn.
  const HELP_MS = 1500; // How long the screen gets to turn before #rotate explains more.
  // Browsers don't accept these keys as a reason to go full screen.
  const NOT_FIRST = /^(Escape|Tab|Shift|Control|Alt|AltGraph|Meta|ContextMenu|CapsLock|F\d+)$/;

  const root = document.documentElement;
  const splash = document.getElementById("splash");
  const prompt = document.getElementById("rotate");
  const find = (name) => splash.querySelector(`.splash-${name}`);
  const startButton = find("start");
  const turnButton = prompt.querySelector("button");
  const touchScreen = window.matchMedia("(pointer: coarse)");
  const upright = window.matchMedia("(orientation: portrait) and (pointer: coarse)");
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));

  let game = {};
  let loaded = false; // The Start Game button is showing.
  let started = false; // It was pressed.
  let opened = false; // The main menu is open, so #rotate may show.
  let wasFull = false; // Full screen has worked at least once.
  let request = null;
  let stuck = false; // The browser was asked to turn the screen and refused.

  const askFull = root.requestFullscreen || root.webkitRequestFullscreen;
  const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  const canTurn = () => !!askFull && typeof window.screen.orientation?.lock === "function";
  const wantsFull = () => !game.fullscreen || game.fullscreen();

  function call(fn, ...args) {
    try {
      Promise.resolve(fn?.(...args)).catch((error) => console.error(error));
    } catch (error) {
      console.error(error); // A mistake in the game must not leave the player on the splash.
    }
  }

  // ---------------------------------------------------------------- Full screen and landscape
  // Turns a phone or tablet to landscape. It only works in full screen, and not on iPhones and iPads.
  async function turn() {
    if (!canTurn() || !touchScreen.matches) return false;
    try {
      await window.screen.orientation.lock("landscape");
      stuck = false;
      return true;
    } catch (error) {
      stuck = true;
      sync();
      return false;
    }
  }

  async function ask() {
    try {
      await askFull.call(root, { navigationUI: "hide" });
    } catch (error) {
      stuck = true;
      sync();
      return false; // Refused, so the game runs in the normal window.
    }
    await turn();
    return true;
  }

  // Must be called straight from a tap, click or key press.
  function fullScreen() {
    if (isFull()) return turn();
    if (!askFull) return Promise.resolve(false);
    request ??= ask().finally(() => (request = null));
    return request;
  }

  // Whichever button full screen came from, the screen turns too.
  function fullChanged() {
    if (!isFull()) return;
    wasFull = true;
    // Lets Escape pause the game instead of leaving full screen (Chrome and Edge).
    navigator.keyboard?.lock?.(["Escape"]).catch(() => {});
    turn();
  }

  // If the splash's tap didn't get full screen, the next one tries again.
  function retry(event) {
    if (!opened || wasFull || game.retry === false || !wantsFull()) return;
    if (event.target.closest?.("#splash, #rotate, a, input, select, textarea, label")) return;
    fullScreen();
  }

  // ---------------------------------------------------------------- Splash
  const padPressed = () => {
    try {
      return [...(navigator.getGamepads?.() || [])].some((pad) => pad?.buttons.some((button) => button.pressed));
    } catch (error) {
      return false;
    }
  };

  // Done once the screen is full and has turned, or can't.
  async function settle() {
    const until = performance.now() + SETTLE_MS;
    let answered = !wantsFull();
    let full = false;
    if (!answered) {
      fullScreen().then((result) => {
        answered = true;
        full = result;
      });
    }
    await null;
    while (performance.now() < until && (!answered || (full && canTurn() && upright.matches) || padPressed())) await wait(50);
  }

  async function start() {
    if (!loaded || started) return;
    started = true;
    splash.classList.add("is-starting");
    call(game.onTap); // Sound first: it has to start inside the tap itself.
    await settle();
    opened = true;
    call(game.onOpen);
    sync();
    // Covers the menu until it has faded, so a double tap can't press a button behind it.
    splash.classList.add("is-gone");
    setTimeout(() => (splash.hidden = true), FADE_MS);
  }

  function watchPads() {
    let held = true; // A button that is still down from the page before doesn't count.
    const look = () => {
      if (started) return;
      const now = padPressed();
      if (now && !held) return start();
      held = now;
      requestAnimationFrame(look);
    };
    look();
  }

  // The game may have selected a button behind the splash or #rotate, such as Resume.
  function keepFromButtons(event) {
    const covered = !prompt.hidden || !splash.hidden;
    if (covered && /^(Enter| )$/.test(event.key) && !event.target.closest?.("#splash, #rotate")) event.preventDefault();
  }

  function keyPressed(event) {
    if (!prompt.hidden) {
      event.stopImmediatePropagation(); // The game behind #rotate gets no keys.
      keepFromButtons(event);
      return;
    }
    if (splash.hidden) {
      if (!event.repeat && !NOT_FIRST.test(event.key)) retry(event);
      return;
    }
    // Or the same key press would also choose something in the main menu.
    event.stopImmediatePropagation();
    if (event.target.closest?.("#splash a") && !started) return;
    if (event.ctrlKey || event.altKey || event.metaKey || NOT_FIRST.test(event.key)) return;
    if (event.target.closest?.("#splash button") && !loaded) return;
    event.preventDefault();
    if (!event.repeat) start();
  }

  // ---------------------------------------------------------------- Turn your device
  function sync() {
    const show = opened && upright.matches && !game.portrait && !(stuck && game.portraitIfStuck);
    if (show === !prompt.hidden) return;
    prompt.hidden = !show;
    if (show) document.activeElement?.blur?.();
    call(game.onTurned, show); // The game pauses. Turning back never resumes it.
  }

  let helpTimer = 0;
  turnButton.hidden = !canTurn();
  prompt.classList.toggle("needs-help", !canTurn());
  turnButton.addEventListener("click", () => {
    fullScreen();
    clearTimeout(helpTimer);
    helpTimer = setTimeout(() => {
      if (!prompt.hidden) prompt.classList.add("needs-help");
    }, HELP_MS);
  });

  splash.addEventListener("click", (event) => {
    if (!event.target.closest("a")) start();
  });
  window.addEventListener("keydown", keyPressed, true);
  window.addEventListener("keyup", keepFromButtons, true);
  window.addEventListener("click", retry, true);
  for (const type of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(type, fullChanged);
  if (upright.addEventListener) upright.addEventListener("change", sync);
  else upright.addListener(sync);
  window.addEventListener("resize", sync);

  // ---------------------------------------------------------------- For the game
  window.SplashScreen = {
    /*
     * onTap       inside the first tap itself: start the sound and the menu music here
     * onOpen      full screen and the turn are done: open the main menu
     * onTurned    the device was turned upright (true) or back (false): pause, never resume
     * fullscreen  returns false when the player switched full screen off in the settings
     * portrait    true: the game can also be played upright where the device can't be turned
     * portraitIfStuck  true: the same, but only after the browser refused to turn the screen
     * retry       false: don't ask again on a later tap when full screen was refused
     */
    setup(options) {
      game = options;
    },
    progress(share, text) {
      find("bar").firstElementChild.style.width = `${Math.round(Math.min(1, Math.max(0, share)) * 100)}%`;
      if (text) find("text").textContent = text;
    },
    ready({ text = "", keepBar = false } = {}) {
      if (loaded) return;
      loaded = true;
      find("bar").hidden = !keepBar;
      find("text").textContent = text;
      startButton.hidden = false;
      splash.classList.add("is-ready");
      startButton.focus({ preventScroll: true });
      watchPads();
    },
    // A download failed. Resolves when the player presses Try again.
    askAgain(text) {
      const label = startButton.textContent;
      find("bar").hidden = true;
      find("text").textContent = text;
      startButton.textContent = "Try again";
      startButton.hidden = false;
      startButton.focus({ preventScroll: true });
      return new Promise((done) => {
        startButton.addEventListener("click", () => {
          startButton.textContent = label;
          startButton.hidden = true;
          find("bar").hidden = false;
          done();
        }, { once: true });
      });
    },
    fail(text) {
      find("bar").hidden = true;
      find("text").textContent = text;
      splash.classList.add("has-failed");
    },
    fullScreen,
    // The splash is still covering the game.
    get open() {
      return !opened;
    },
    // The device is upright and #rotate covers the game.
    get turned() {
      return !prompt.hidden;
    },
  };
})();
