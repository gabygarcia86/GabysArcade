/*
 * Keeps the text field you're typing in visible while a phone's on-screen keyboard is open.
 *
 * Browsers disagree about the keyboard: some shrink the page, some only shrink
 * visualViewport, and in full screen some report nothing at all. So on touch devices the
 * focused field always moves to the top part of the screen, which no keyboard covers, and
 * visualViewport only fine-tunes it.
 *
 * A tap next to the field while typing only closes the keyboard. It never presses the button
 * that happens to be under the finger. Buttons in the field's own form still work.
 */
const TEXT_FIELDS = 'input:not([type]), input[type="text"], input[type="search"], input[type="email"], input[type="password"], input[type="number"], input[type="tel"], input[type="url"], textarea';
const UNREPORTED = 0.45; // share of the screen assumed visible when the browser reports no keyboard

export function setupKeyboardView(scrollerSelector) {
  const vv = window.visualViewport;
  const coarse = window.matchMedia("(pointer: coarse)");
  let field = null;
  let scroller = null;
  let timers = [];
  let seen = false; // this browser has reported the keyboard while this field had focus
  let swallow = false;

  const keyboardReported = () => !!vv && vv.scale < 1.05 && window.innerHeight - vv.height > 120;

  function reveal() {
    if (!field || !scroller || document.activeElement !== field) return;
    const reported = keyboardReported();
    if (!reported && !coarse.matches) return;
    // room below the content, so even the last field can scroll to the top
    scroller.style.paddingBottom = `${Math.round(window.innerHeight * 0.85)}px`;
    const top = reported ? vv.offsetTop : 0;
    const visible = reported ? vv.height : window.innerHeight * UNREPORTED;
    const r = field.getBoundingClientRect();
    if (r.top >= top + 8 && r.bottom <= top + visible * 0.6) return;
    scroller.scrollTop += r.top - (top + Math.max(8, visible * 0.25));
  }
  function schedule() {
    timers.forEach(clearTimeout);
    // the keyboard slides in over a few hundred milliseconds
    timers = [0, 150, 400, 800].map((ms) => setTimeout(reveal, ms));
  }
  function release() {
    timers.forEach(clearTimeout);
    if (scroller) scroller.style.paddingBottom = "";
    field = scroller = null;
  }

  document.addEventListener("focusin", (e) => {
    if (!e.target.matches?.(TEXT_FIELDS)) return;
    const next = e.target.closest(scrollerSelector);
    if (scroller && scroller !== next) release();
    if (field !== e.target) seen = false;
    field = e.target;
    scroller = next;
    schedule();
  });
  // tapping a field that still has focus reopens the keyboard without a focus event
  document.addEventListener("click", (e) => {
    if (field && e.target === field) schedule();
  });
  document.addEventListener("focusout", () => {
    // wait, so a tap on a button next to the field lands before anything moves
    setTimeout(() => {
      if (field && document.activeElement !== field) release();
    }, 300);
  });
  vv?.addEventListener("resize", () => { if (field && keyboardReported()) seen = true; reveal(); });
  const outside = (t) => field && t !== field && !field.form?.contains(t);
  document.addEventListener("pointerdown", (e) => {
    const closed = seen && !keyboardReported(); // closed with the back button, which leaves the field focused
    swallow = e.pointerType === "touch" && document.activeElement === field && outside(e.target) && !closed;
  }, true);
  document.addEventListener("click", (e) => {
    if (!swallow) return;
    swallow = false;
    if (!outside(e.target)) return;
    e.preventDefault(); e.stopPropagation();
    field.blur();
  }, true);
}
