/*
 * Counts visits with GoatCounter (https://gabysarcade.goatcounter.com), without cookies.
 * Every page loads it in its <head>, after the <title>:
 *   <script src="../../assets/js/stats.js" defer></script>
 *
 * It sends the page, the site a visitor came from, the screen width and these events:
 *   coming-soon/<game>          a Coming Soon card was opened
 *   favorite/<game>             a game was added to favorites
 *   1-min, 5-min, 15-min/<game> the game or app was still open and visible after that long
 *   error/<game>/<where>        the game or app hit a JavaScript error
 *   404/<address>               a visitor followed a broken link
 *
 * It never sends the part of the address after ? or #, which can hold sign-in codes, or
 * anything a visitor types or makes. Only the live site counts, never local previews or
 * Coming Soon test builds. To leave out your own visits, open
 * https://www.gabysarcade.com/#skip-my-visits once in each browser you use.
 */
(function () {
  const ENDPOINT = "https://gabysarcade.goatcounter.com/count";
  const LIVE_HOST = "www.gabysarcade.com";
  const SKIP_KEY = "gabysArcade.skipStats";
  const PLAY_MINUTES = [1, 5, 15];
  const TICK_MS = 5000;

  function skipsVisits() {
    try {
      return localStorage.getItem(SKIP_KEY) === "yes";
    } catch (error) {
      return false;
    }
  }

  function toggleSkip() {
    try {
      if (skipsVisits()) localStorage.removeItem(SKIP_KEY);
      else localStorage.setItem(SKIP_KEY, "yes");
      alert(skipsVisits()
        ? "Your visits from this browser are no longer counted. Open this address again to count them."
        : "Your visits from this browser are counted again.");
    } catch (error) {
      alert("This browser blocks saved settings, so your visits can't be left out.");
    }
  }

  function count(path, isEvent) {
    const data = new URLSearchParams({ p: path, t: document.title, s: screen.width });
    if (isEvent) data.set("e", "true");
    if (navigator.webdriver) data.set("b", "153"); // GoatCounter's code for an automated browser
    if (!isEvent && document.referrer && new URL(document.referrer).host !== location.host) {
      data.set("r", document.referrer.split(/[?#]/)[0]);
    }
    data.set("rnd", Math.random().toString(36).slice(2, 7)); // stops browsers reusing an old reply
    const url = `${ENDPOINT}?${data}`;
    if (!navigator.sendBeacon?.(url)) new Image().src = url;
  }

  function whenVisible(callback) {
    if (document.visibilityState === "visible") {
      callback();
      return;
    }
    document.addEventListener("visibilitychange", function listener() {
      if (document.visibilityState !== "visible") return;
      document.removeEventListener("visibilitychange", listener);
      callback();
    });
  }

  // Counts only the time the page is on screen, so a forgotten tab doesn't look like play.
  function countPlayTime(name) {
    const goals = PLAY_MINUTES.map((minutes) => ({ minutes, ms: minutes * 60000 }));
    let visibleMs = 0;
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      // A long gap means the device slept or the tab was paused.
      if (document.visibilityState === "visible") visibleMs += Math.min(now - last, TICK_MS * 2);
      last = now;
      while (goals.length && visibleMs >= goals[0].ms) count(`${goals.shift().minutes}-min/${name}`, true);
      if (!goals.length) clearInterval(timer);
    }, TICK_MS);
  }

  // Reports the kind of error and its place in the code, not its message, which could
  // quote something a visitor typed. One report per visit is enough to find the problem.
  function countFirstError(name) {
    let reported = false;
    const report = (error) => {
      if (reported || !(error instanceof Error)) return;
      const place = String(error.stack).match(/https?:\/\/[^\s)]+?:\d+(?=:\d+)/g)
        ?.find((url) => new URL(url).host === location.host);
      if (!place) return; // a browser extension, not the game
      reported = true;
      const folder = location.origin + location.pathname.replace(/[^/]*$/, "");
      const file = place.replace(folder, "").replace(location.origin, "").replace(/\?[^:]*/, "");
      count(`error/${name}/${error.name} at ${file}`, true);
    };
    window.addEventListener("error", (event) => report(event.error));
    window.addEventListener("unhandledrejection", (event) => report(event.reason));
  }

  function countArcadeClicks() {
    // Runs before arcade.js handles the click, so the star still shows its old state.
    document.addEventListener("click", (event) => {
      const comingSoon = event.target.closest?.("[data-unlock]");
      if (comingSoon) count(`coming-soon/${comingSoon.dataset.unlock}`, true);
      const star = event.target.closest?.("[data-fav]");
      if (star?.getAttribute("aria-pressed") === "false") count(`favorite/${star.dataset.fav}`, true);
    }, true);
  }

  if (location.hash === "#skip-my-visits") toggleSkip();
  if (location.hostname !== LIVE_HOST || window.top !== window.self || skipsVisits()) return;
  if (/^\s*coming\s+soon\b/i.test(document.title)) return;

  const page = location.pathname.replace(/\/index\.html$/, "/");
  if (document.body?.dataset.page === "not-found") {
    whenVisible(() => count(`404${page}`, true));
    return;
  }

  whenVisible(() => count(page));
  const project = page.match(/^\/(?:games|apps)\/([^/]+)\//)?.[1];
  if (project) {
    countPlayTime(project);
    countFirstError(project);
  } else {
    countArcadeClicks();
  }
})();
