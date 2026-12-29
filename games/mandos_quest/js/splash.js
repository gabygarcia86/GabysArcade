/*
 * The splash screen, shown each time the game loads. Browsers only allow full screen, turning
 * the screen and sound straight from a tap, click or key press, so the first one starts all three.
 */
(function (MQ) {
  const FADE_MS = 450; // As long as #splash takes to fade in style.css.

  class Splash {
    /* onStart runs inside the tap itself. The splash stays until the promise it returns is done. */
    constructor(root, onStart) {
      this.root = root;
      this.onStart = onStart;
      this.started = false;
      this.key = (event) => this.pressed(event);

      const button = root.querySelector("button");
      button.disabled = false;
      button.textContent = "Start Game";
      button.focus({ preventScroll: true });
      root.addEventListener("click", (event) => {
        if (!event.target.closest("a")) this.start();
      });
      window.addEventListener("keydown", this.key, true);
    }

    pressed(event) {
      if (event.target.closest?.("a") && !this.started) return;
      if (!MQ.ScreenMode.countsAsTap(event)) return;
      // Or the same key press would also choose the first button of the main menu.
      event.preventDefault();
      event.stopPropagation();
      this.start();
    }

    async start() {
      if (this.started) return;
      this.started = true;
      this.root.classList.add("is-starting");
      await this.onStart();
      // Covers the menu until it has faded, so a double tap can't press a button behind it.
      this.root.classList.add("is-gone");
      setTimeout(() => {
        this.root.hidden = true;
        window.removeEventListener("keydown", this.key, true);
      }, FADE_MS);
    }
  }

  MQ.Splash = Splash;
})(window.MQ);
