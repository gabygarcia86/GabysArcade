/*
 * Full screen, landscape, and the prompt that phones and tablets held upright see.
 * Full screen starts with the tap or key press on the splash screen. On touch devices it also
 * turns the screen to landscape, where the browser allows it (Android). iPhones and iPads don't,
 * so there the prompt covers the game until the player turns the device.
 */
(function (MQ) {
  const root = document.documentElement;
  const touchScreen = window.matchMedia("(pointer: coarse)");
  const upright = window.matchMedia("(orientation: portrait) and (pointer: coarse)");
  const HELP_DELAY_MS = 1500; // How long the screen gets to turn before the prompt explains more.
  const SETTLE_MS = 1500; // The longest the splash waits for full screen and the turn.
  const NOT_FIRST = /^(Escape|Tab|Shift|Control|Alt|Meta|F\d+)$/;

  class ScreenMode {
    /* onChange: full screen went on or off. onLeave: the player left it without the game's button. */
    constructor(prompt, { onChange, onLeave, onPrompt }) {
      this.prompt = prompt;
      this.onChange = onChange;
      this.onLeave = onLeave;
      this.onPrompt = onPrompt;
      this.waiting = true; // Until the first time full screen starts.
      this.declined = false; // The player switched it off with a button.
      this.started = false; // The splash is done, so the prompt may show.
      this.request = null;
      this.canLock = this.supported && typeof window.screen.orientation?.lock === "function";

      for (const type of ["fullscreenchange", "webkitfullscreenchange"]) {
        document.addEventListener(type, () => this.changed());
      }
      for (const type of ["click", "keydown"]) window.addEventListener(type, (event) => this.firstGesture(event), true);

      const sync = () => this.sync();
      if (upright.addEventListener) upright.addEventListener("change", sync);
      else upright.addListener(sync);

      const turn = prompt.querySelector('[data-rotate="landscape"]');
      turn.hidden = !this.canLock;
      turn.addEventListener("click", () => this.goLandscape());
      prompt.classList.toggle("needs-help", !this.canLock);
    }

    get supported() {
      return !!(root.requestFullscreen || root.webkitRequestFullscreen);
    }

    get active() {
      return !!(document.fullscreenElement || document.webkitFullscreenElement);
    }

    get prompting() {
      return !this.prompt.hidden;
    }

    // Browsers don't accept these keys as a reason to go full screen.
    static countsAsTap(event) {
      return !event.repeat && !NOT_FIRST.test(event.key);
    }

    // The splash was tapped. Done once the screen is full and has turned, or can't.
    async begin() {
      const until = performance.now() + SETTLE_MS;
      let answered = false;
      let full = false;
      this.enter().then((result) => {
        answered = true;
        full = result;
      });
      while (performance.now() < until && (!answered || (full && this.canLock && upright.matches))) {
        await new Promise((next) => setTimeout(next, 50));
      }
      this.started = true;
      this.sync();
    }

    // If the splash's tap didn't get full screen, the next one tries again.
    firstGesture(event) {
      if (!this.waiting || this.declined || this.active) return;
      if (event.type === "keydown" && !ScreenMode.countsAsTap(event)) return;
      // These either handle full screen themselves, leave the page or open something of their own.
      if (event.target.closest?.('#splash, #rotate, [data-corner="full"], [data-action-ui="fullscreen"], a, input, select')) return;
      this.enter();
    }

    enter() {
      if (this.active) return this.lock();
      if (!this.supported) return Promise.resolve(false);
      this.request ??= this.ask().finally(() => (this.request = null));
      return this.request;
    }

    async ask() {
      try {
        await (root.requestFullscreen || root.webkitRequestFullscreen).call(root, { navigationUI: "hide" });
      } catch (error) {
        return false; // Refused, so the game runs in the normal window.
      }
      // Lets Escape pause the game instead of leaving full screen (Chrome and Edge).
      navigator.keyboard?.lock?.(["Escape"]).catch(() => {});
      await this.lock();
      return true;
    }

    // Turns a phone or tablet to landscape. It only works in full screen.
    async lock() {
      if (!this.canLock || !touchScreen.matches) return false;
      try {
        await window.screen.orientation.lock("landscape");
        return true;
      } catch (error) {
        return false;
      }
    }

    toggle() {
      this.declined = this.active;
      if (!this.active) return this.enter();
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      return Promise.resolve(exit.call(document)).catch(() => {});
    }

    // Phones go back to full screen when a level starts, unless the player switched it off.
    forLevel() {
      if (touchScreen.matches && !this.declined) this.enter();
    }

    goLandscape() {
      this.declined = false;
      this.enter();
      clearTimeout(this.helpTimer);
      this.helpTimer = setTimeout(() => {
        if (this.prompting) this.prompt.classList.add("needs-help");
      }, HELP_DELAY_MS);
    }

    changed() {
      if (this.active) this.waiting = false;
      else if (!this.declined) this.onLeave();
      this.onChange();
    }

    sync() {
      const show = this.started && upright.matches;
      if (show === this.prompting) return;
      this.prompt.hidden = !show;
      if (show) document.activeElement?.blur?.();
      this.onPrompt(show);
    }
  }

  MQ.ScreenMode = ScreenMode;
})(window.MQ);
