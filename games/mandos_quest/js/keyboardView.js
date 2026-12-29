/*
 * Keeps the name field in view while a phone's on-screen keyboard is open.
 *
 * Some browsers shrink the page for the keyboard, some only shrink visualViewport, and in
 * full screen some report nothing. So on touch devices the field always moves to the top
 * part of the screen, which no keyboard covers, and visualViewport only fine-tunes it.
 */
(function (MQ) {
  const SCROLLERS = ".scroll, .dialog-screen";
  const UNREPORTED = 0.45; // Share of the screen assumed visible when no keyboard is reported.
  const RELEASE_MS = 300;

  MQ.setupKeyboardView = function (root) {
    const view = window.visualViewport;
    const touchScreen = window.matchMedia("(pointer: coarse)");
    let field = null;
    let boxes = []; // The scrolling box, and the screen around it.
    let timers = [];

    const reported = () => !!view && view.scale < 1.05 && window.innerHeight - view.height > 120;

    function reveal() {
      if (!field || document.activeElement !== field) return;
      const known = reported();
      if (!known && !touchScreen.matches) return;
      // Adds room below, so that even the last field can reach the top.
      for (const box of boxes) box.classList.add("is-typing");
      const top = known ? view.offsetTop : 0;
      const visible = known ? view.height : window.innerHeight * UNREPORTED;
      const r = field.getBoundingClientRect();
      if (r.top >= top + 8 && r.bottom <= top + visible * 0.6) return;
      boxes[0].scrollTop += r.top - (top + Math.max(8, visible * 0.25));
    }

    // The keyboard slides in over a few hundred milliseconds.
    function schedule() {
      timers.forEach(clearTimeout);
      timers = [0, 150, 400, 800].map((ms) => setTimeout(reveal, ms));
    }

    function release() {
      timers.forEach(clearTimeout);
      for (const box of boxes) box.classList.remove("is-typing");
      field = null;
      boxes = [];
    }

    root.addEventListener("focusin", (event) => {
      if (!event.target.matches('input[type="text"]')) return;
      const scroller = event.target.closest(SCROLLERS);
      if (!scroller) return;
      if (boxes[0] !== scroller) release();
      field = event.target;
      boxes = [scroller, event.target.closest(".screen")];
      schedule();
    });
    // Tapping a field that still has the focus reopens the keyboard without a focus event.
    root.addEventListener("click", (event) => {
      if (field && event.target === field) schedule();
    });
    root.addEventListener("focusout", () => {
      // Waits, so that a tap on Submit lands before anything moves.
      setTimeout(() => {
        if (field && document.activeElement !== field) release();
      }, RELEASE_MS);
    });
    view?.addEventListener("resize", reveal);
  };
})(window.MQ);
