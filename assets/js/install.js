/*
 * The Install button in the Home and Games page headers, on phones and tablets. It opens a panel for
 * installing the arcade as an app or bookmarking it.
 *
 * Only some browsers let a page open the install prompt (Chrome, Edge and Samsung Internet on
 * Android). Everywhere else, and for bookmarks, the panel says where to tap instead.
 */
(function () {
  const header = document.querySelector(".site-header-inner");
  const isApp = ["standalone", "fullscreen", "minimal-ui"].some((mode) => matchMedia(`(display-mode: ${mode})`).matches);
  if (!header || !matchMedia("(pointer: coarse)").matches || isApp || navigator.standalone) return;

  const icon = (paths) => `<svg viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
  const ICONS = {
    install: icon('<path d="M12 3v11M7.5 9.5L12 14l4.5-4.5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>'),
    star: icon('<path d="M12 2.8l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3-5.8 3 1.1-6.5L2.6 9.6l6.5-.9z"/>'),
    share: icon('<path d="M12 15V3M8 6.5L12 3l4 3.5M7 10H5v11h14V10h-2"/>'),
    dots: '<svg viewBox="6 0 12 24" style="width:10px" aria-hidden="true"><path d="M12 5h.01M12 12h.01M12 19h.01" stroke-width="4"/></svg>',
    lines: icon('<path d="M4 6h16M4 12h16M4 18h16"/>'),
  };

  const STEPS = {
    apple: {
      install: `Tap <b>Share</b> ${ICONS.share}, then <b>Add to Home Screen</b>. If you don’t see Share, look in the browser’s menu.`,
      bookmark: `Tap <b>Share</b> ${ICONS.share}, then <b>Add Bookmark</b>.`,
    },
    samsung: {
      install: `Tap the menu ${ICONS.lines}, then <b>Add to</b> and <b>Home screen</b>.`,
      bookmark: `Tap the menu ${ICONS.lines}, then <b>Add to</b> and <b>Bookmarks</b>.`,
    },
    android: {
      install: `Tap the browser’s menu ${ICONS.dots}, then <b>Add to Home screen</b>.`,
      bookmark: `Tap the browser’s menu ${ICONS.dots}, then the star ${ICONS.star}.`,
    },
  };

  const agent = navigator.userAgent;
  // iPads say they're a Mac, but no Mac has a touch screen.
  const isApple = /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1);
  const steps = isApple ? STEPS.apple : /SamsungBrowser/.test(agent) ? STEPS.samsung : STEPS.android;

  let installPrompt = null; // set when the browser lets this page open its install prompt

  const button = document.createElement("button");
  button.className = "install-btn";
  button.type = "button";
  button.setAttribute("aria-haspopup", "dialog");
  button.innerHTML = `${ICONS.install}<span>Install</span>`;
  header.classList.add("has-install");
  header.insertBefore(button, header.querySelector(".nav-toggle"));

  const dialog = document.createElement("dialog");
  dialog.className = "pin-dialog install-dialog";
  dialog.setAttribute("aria-labelledby", "install-title");
  dialog.innerHTML = `
    <img src="icon/icon-128.png" width="64" height="64" alt="">
    <h2 id="install-title">Keep the arcade handy</h2>
    <div class="install-choices">
      <section>
        <h3>${ICONS.install} Install the app</h3>
        <p>Adds Gaby’s Arcade to your home screen, where it opens like any other app.</p>
        <button class="btn btn-primary" type="button" data-install>Install app</button>
        <div data-install-steps>
          <p class="install-steps">${steps.install}</p>
          ${isApple ? "" : "<p>Already installed? Open it from your home screen.</p>"}
        </div>
      </section>
      <section>
        <h3>${ICONS.star} Or bookmark it</h3>
        <p class="install-steps">${steps.bookmark}</p>
      </section>
    </div>
    <button class="btn btn-ghost" type="button" data-close>Close</button>`;
  document.body.appendChild(dialog);

  const installButton = dialog.querySelector("[data-install]");
  const installSteps = dialog.querySelector("[data-install-steps]");

  function showInstallOption() {
    installButton.hidden = !installPrompt;
    installSteps.hidden = !!installPrompt;
  }

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault(); // keeps the browser's own banner from covering the page
    installPrompt = event;
    showInstallOption();
  });

  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    dialog.close();
    button.remove();
    header.classList.remove("has-install");
  });

  button.addEventListener("click", () => dialog.showModal());
  installButton.addEventListener("click", async () => {
    const prompt = installPrompt;
    installPrompt = null; // each one works only once
    dialog.close();
    await prompt.prompt();
    showInstallOption();
  });
  dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());
  // Clicking the backdrop lands on the dialog element itself.
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });

  showInstallOption();
})();
