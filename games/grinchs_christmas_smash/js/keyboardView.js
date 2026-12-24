/*
 * Keeps the text field you're typing in visible while a phone's on-screen keyboard is open.
 *
 * Browsers disagree about the keyboard: some shrink the page, some only shrink
 * visualViewport, and in full screen some report nothing at all. So on touch devices the
 * focused field always moves to the top part of the screen, which no keyboard covers, and
 * visualViewport only fine-tunes it.
 */
(function (G) {
  "use strict";

  const UNREPORTED = 0.45; // share of the screen assumed visible when the browser reports no keyboard

  // scrollerSelector: the box around the field that can scroll.
  G.setupKeyboardView = function (scrollerSelector) {
    const vv = window.visualViewport;
    const coarse = window.matchMedia("(pointer: coarse)");
    let field = null;
    let scroller = null;
    let timers = [];

    const keyboardReported = () => !!vv && vv.scale < 1.05 && window.innerHeight - vv.height > 120;

    function reveal() {
      if (!field || !scroller || document.activeElement !== field) return;
      const reported = keyboardReported();
      if (!reported && !coarse.matches) return;
      // Room below the content, so even the last field can scroll to the top.
      scroller.style.paddingBottom = `${Math.round(window.innerHeight * 0.85)}px`;
      const top = reported ? vv.offsetTop : 0;
      const visible = reported ? vv.height : window.innerHeight * UNREPORTED;
      const r = field.getBoundingClientRect();
      if (r.top >= top + 8 && r.bottom <= top + visible * 0.6) return;
      scroller.scrollTop += r.top - (top + Math.max(8, visible * 0.25));
    }

    function schedule() {
      timers.forEach(clearTimeout);
      // The keyboard slides in over a few hundred milliseconds.
      timers = [0, 150, 400, 800].map((ms) => setTimeout(reveal, ms));
    }

    function release() {
      timers.forEach(clearTimeout);
      if (scroller) scroller.style.paddingBottom = "";
      field = scroller = null;
    }

    document.addEventListener("focusin", (e) => {
      if (!e.target.matches || !e.target.matches('input[type="text"]')) return;
      const next = e.target.closest(scrollerSelector);
      if (scroller && scroller !== next) release();
      field = e.target;
      scroller = next;
      schedule();
    });
    // Tapping a field that still has focus reopens the keyboard without a focus event.
    document.addEventListener("click", (e) => {
      if (field && e.target === field) schedule();
    });
    document.addEventListener("focusout", () => {
      // Wait, so a tap on Submit lands before anything moves.
      setTimeout(() => {
        if (field && document.activeElement !== field) release();
      }, 300);
    });
    if (vv) vv.addEventListener("resize", reveal);
  };
})(window.GS);
