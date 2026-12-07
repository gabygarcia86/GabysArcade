/* Shared UI helpers: toasts, modal dialogs, confirmations, credit display. */
import { $, el, fmt } from "../utilities/dom.js";
import { audio } from "../audio/audio.js";

export function toast(text, kind = "", ms = 2600) {
  const box = $("#toasts");
  const t = el(`div.toast${kind ? "." + kind : ""}`, { text });
  box.append(t);
  while (box.childElementCount > 4) box.firstChild.remove();
  setTimeout(() => {
    t.style.transition = "opacity 0.3s";
    t.style.opacity = "0";
    setTimeout(() => t.remove(), 320);
  }, ms);
}

let modalResolve = null;
let modalOnClose = null;

/**
 * Opens the modal. content: Node or array of nodes. Returns a promise resolved by close(value).
 * opts: { cls, dismissable=true, onClose }
 */
export function openModal(content, opts = {}) {
  const m = $("#modal");
  const card = $("#modal-card");
  if (modalResolve) closeModal(undefined);
  card.className = "modal-card" + (opts.cls ? " " + opts.cls : "");
  card.replaceChildren(...[].concat(content));
  m.hidden = false;
  m.onclick = (e) => {
    if (e.target === m && opts.dismissable !== false) closeModal(undefined);
  };
  modalOnClose = opts.onClose || null;
  const first = card.querySelector("input, button.primary, button");
  if (first && !opts.noFocus) setTimeout(() => first.focus({ preventScroll: true }), 30);
  return new Promise((res) => { modalResolve = res; });
}

export function closeModal(value) {
  const m = $("#modal");
  if (m.hidden && !modalResolve) return;
  m.hidden = true;
  $("#modal-card").replaceChildren();
  const r = modalResolve;
  const c = modalOnClose;
  modalResolve = null;
  modalOnClose = null;
  if (c) c(value);
  if (r) r(value);
}

export function isModalOpen() {
  return !$("#modal").hidden;
}

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && isModalOpen() && !document.body.classList.contains("in-battle")) closeModal(undefined);
});

/** Yes/no confirmation. Resolves true/false. */
export async function confirmBox(title, body, { yes = "CONFIRM", no = "CANCEL", danger = false } = {}) {
  const v = await openModal([
    el("h2", { text: title }),
    typeof body === "string" ? el("p.sub", { text: body }) : body,
    el("div.acts", {},
      el("button.btn", { text: no, onclick: () => { audio.play("back"); closeModal(false); } }),
      el(`button.btn.${danger ? "danger" : "primary"}`, { text: yes, onclick: () => { audio.play("click"); closeModal(true); } })),
  ]);
  return !!v;
}

/** Text prompt. Resolves the string or null. */
export async function promptBox(title, value = "", { label = "", max = 24, ok = "OK" } = {}) {
  const input = el("input", { value, maxlength: String(max), spellcheck: "false" });
  const form = el("form.form", {
    onsubmit: (e) => { e.preventDefault(); closeModal(input.value.trim()); },
  }, el("label", {}, label, input));
  const v = await openModal([
    el("h2", { text: title }), form,
    el("div.acts", {},
      el("button.btn", { text: "CANCEL", onclick: () => closeModal(null) }),
      el("button.btn.primary", { text: ok, onclick: () => closeModal(input.value.trim()) })),
  ]);
  return v === undefined ? null : v;
}

export function creditsBadge(n) {
  return el("span.price-big", {}, el("i.cr-icon"), fmt(n));
}

/** Animates the top bar credit counter. */
let shownCredits = null;
export function setTopCredits(n) {
  const box = $("#tb-credits");
  const span = $("span", box);
  if (shownCredits === null) {
    shownCredits = n;
    span.textContent = fmt(n);
    return;
  }
  if (n === shownCredits) return;
  const from = shownCredits;
  shownCredits = n;
  box.classList.remove("bump");
  void box.offsetWidth;
  box.classList.add("bump");
  const t0 = performance.now();
  const tick = (now) => {
    const k = Math.min(1, (now - t0) / 700);
    span.textContent = fmt(from + (n - from) * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
