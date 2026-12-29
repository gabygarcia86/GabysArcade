/*
 * Full screen, landscape, and the prompt that phones and tablets held upright see.
 * Full screen starts with the first tap or key press. On touch devices it also turns the
 * screen to landscape, where the browser allows it (Android). iPhones and iPads don't, so
 * there the prompt asks the player to turn the device.
 */
(function (MQ) {
  const root = document.documentElement;
  const touchScreen = window.matchMedia("(pointer: coarse)");
  const upright = window.matchMedia("(orientation: portrait) and (pointer: coarse)");
  const HELP_DELAY_MS = 1500; // How long the screen gets to turn before the prompt explains more.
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
      this.stayUpright = false; // The player chose to play upright, for this visit.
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
      prompt.querySelector('[data-rotate="upright"]').addEventListener("click", () => {
        this.stayUpright = true;
        this.sync();
        if (this.waiting) this.enter();
      });
      prompt.classList.toggle("needs-help", !this.canLock);
    }

    get supported() {
      return !!(root.requestFullscreen || root.webkitRequestFullscreen);
    }

    get active() {
      return !!(document.fullscreenElement || document.webkitFullscreenElement);
    }

    get upright() {
      return upright.matches;
    }

    get prompting() {
      return !this.prompt.hidden;
    }

    // Browsers only allow full screen straight from a tap, click or key press.
    firstGesture(event) {
      if (!this.waiting || this.declined || this.active) return;
      if (event.type === "keydown" && (event.repeat || NOT_FIRST.test(event.key))) return;
      // These either handle full screen themselves, leave the page or open something of their own.
      if (event.target.closest?.('#rotate, [data-corner="full"], [data-action-ui="fullscreen"], a, input, select')) return;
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
      if (!this.canLock || !touchScreen.matches || this.stayUpright) return false;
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
      this.stayUpright = false;
      this.declined = false;
      this.sync();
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
      const show = upright.matches && !this.stayUpright;
      if (show === this.prompting) return;
      this.prompt.hidden = !show;
      if (show) document.activeElement?.blur?.();
      this.onPrompt(show);
    }
  }

  MQ.ScreenMode = ScreenMode;
})(window.MQ);
