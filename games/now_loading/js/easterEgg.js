/*
 * Main menu easter egg: click or tap the NOW LOADING logo and the letters bounce and dance,
 * the logo lets out a (synthesized) fart and little green clouds puff out from under it.
 * The dance and clouds are CSS animations (see "logo easter egg" in css/menu.css).
 */
const DANCE_MS = 1100;

export function setupLogoEasterEgg({ logo, audio, settings }) {
  if (!logo) return;
  // Split the words into letters so each one can dance on its own. Screen readers keep
  // reading the whole logo from the aria-label.
  logo.setAttribute("aria-label", logo.textContent.replace(/\s+/g, " ").trim());
  let i = 0;
  for (const word of logo.querySelectorAll(".logo-now, .logo-loading")) {
    const letters = [...word.textContent];
    word.textContent = "";
    for (const ch of letters) {
      const s = document.createElement("span");
      s.className = "logo-letter";
      s.setAttribute("aria-hidden", "true");
      s.style.setProperty("--i", i++);
      s.textContent = ch;
      word.appendChild(s);
    }
  }
  logo.classList.add("logo-egg");

  let timer = 0;
  logo.addEventListener("click", (e) => {
    // restart the dance even if it is already playing
    logo.classList.remove("dancing");
    void logo.offsetWidth;
    logo.classList.add("dancing");
    clearTimeout(timer);
    timer = setTimeout(() => logo.classList.remove("dancing"), DANCE_MS + 400);
    audio.unlock?.();
    audio.sfx("fart", { pitch: 0.85 + Math.random() * 0.35 });
    if (settings.haptics) navigator.vibrate?.([30, 30, 60]);
    puff(logo, e, !!settings.reducedMotion);
  });
}

// Little stink clouds from the bottom of the logo (or from where it was tapped).
function puff(logo, e, reduced) {
  const r = logo.getBoundingClientRect();
  const fromTap = e.clientX || e.clientY;
  const x = fromTap ? e.clientX : r.left + r.width / 2;
  const y = r.bottom - r.height * 0.15;
  const layer = document.createElement("div");
  layer.className = "fart-fx";
  layer.setAttribute("aria-hidden", "true");
  const n = reduced ? 5 : 14;
  for (let k = 0; k < n; k++) {
    const p = document.createElement("i");
    const size = 16 + Math.random() * 34;
    const ang = Math.PI * (0.15 + Math.random() * 0.7); // mostly downwards and out to the sides
    const dist = 50 + Math.random() * 110;
    p.style.cssText = `left:${x + (Math.random() - 0.5) * r.width * 0.5}px;top:${y}px;width:${size}px;height:${size}px;` +
      `--dx:${Math.cos(ang) * dist * (Math.random() < 0.5 ? -1 : 1)}px;--dy:${Math.sin(ang) * dist * 0.6 - 30}px;` +
      `--rot:${(Math.random() - 0.5) * 120}deg;animation-delay:${Math.random() * 120}ms;animation-duration:${900 + Math.random() * 700}ms`;
    layer.appendChild(p);
  }
  // a couple of wavy stink lines rising up
  for (let k = 0; k < (reduced ? 1 : 3); k++) {
    const s = document.createElement("b");
    s.textContent = "〰";
    s.style.cssText = `left:${x + (k - 1) * 34}px;top:${y - 10}px;animation-delay:${80 + k * 90}ms`;
    layer.appendChild(s);
  }
  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), 2000);
}
