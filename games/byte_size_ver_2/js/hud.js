/*
 * What the player sees around the game: hearts, firewall, weapon, score, the boss's health, messages
 * and speech. Real HTML, and a part is only touched when its value changes, so it costs next to nothing.
 */
import { icon } from "./icons.js";
import { WEAPONS } from "./data.js";
import { FORMS } from "./config.js";
import { settings } from "./save.js";
import { spriteURL } from "./assets.js";
import { onResize } from "./view.js";
const $ = (s) => root.querySelector(s), esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
let root, was = {}, noteT = 0, sayT = 0, said = null, typed = 0, warnT = 0;
export function initHud() {
  root = document.getElementById("hud"); onResize(() => fit($(".gn")));
  root.innerHTML = `<div class="vitals win"><div class="bar"><span class="lv"></span><span class="lives"></span></div><div class="in"><div class="hearts"></div><div class="plates"></div><div class="gun"><span class="gi"></span><div class="gt"><span class="gn"></span><div class="en"><i></i></div></div></div></div></div>
    <div class="tally"><div class="score">0</div><div class="line"><span class="bytes"></span><span class="disks"></span></div><div class="combo" hidden></div><div class="star" hidden>FIREWALL FEVER</div></div>
    <div class="boss" hidden><div class="bn"></div><div class="bb"><i class="lag"></i><i class="now"></i><b style="left:33.3%"></b><b style="left:66.6%"></b></div><div class="bp"></div></div>
    <div class="note win" role="status" hidden></div>
    <div class="say win" hidden><div class="bar"><span class="who"></span></div><div class="in"><span class="face"></span><p></p></div></div>
    <div class="intro" hidden><p class="n"></p><p class="l"></p></div><div class="clock" hidden></div>`;
}
const set = (k, v, f) => { if (was[k] !== v) { const old = was[k]; was[k] = v; f(v, old); } };
const bump = (el, c = "hit") => { el.classList.remove(c); void el.offsetWidth; el.classList.add(c); };
// Makes a text smaller when it, or its longest word, is too wide for its box
export const fit = (el) => { el.style.fontSize = ""; const k = el.clientWidth / el.scrollWidth; if (k < 1) el.style.fontSize = `${(parseFloat(getComputedStyle(el).fontSize) * k * 0.98).toFixed(2)}px`; };
export function resetHud() { was = {}; noteT = sayT = warnT = 0; said = null; for (const s of [".note", ".say", ".boss", ".intro", ".combo", ".star", ".clock"]) $(s).hidden = true; }
export const showHud = (on) => { root.hidden = !on; };
export function drawHud(s, { label, base, lives }) {
  const p = s.p, w = WEAPONS[p.weapon];
  set("label", `${label}|${FORMS[p.form].name}`, () => { $(".lv").textContent = label; }); set("lives", lives, (v) => { $(".lives").innerHTML = `${icon("life", 1, "Lives")} ${v}`; });
  set("hearts", `${Math.max(0, p.hearts)}/${p.maxHearts}`, (v, old) => { $(".hearts").innerHTML = Array.from({ length: p.maxHearts }, (_, i) => icon(i < p.hearts ? "heart" : "heart_off")).join(""); $(".hearts").setAttribute("aria-label", `${p.hearts} of ${p.maxHearts} hearts`); if (old) bump($(".hearts")); $(".vitals").classList.toggle("low", p.hearts <= 1 && !p.dead); });
  set("plates", `${p.shield}/${p.maxShield}`, (v, old) => { $(".plates").innerHTML = Array.from({ length: p.maxShield }, (_, i) => icon(i < p.shield ? "plate" : "plate_off")).join(""); $(".plates").setAttribute("aria-label", `Firewall ${p.shield} of ${p.maxShield}`); if (old) bump($(".plates")); });
  set("gun", p.weapon, (v, old) => { $(".gi").innerHTML = `<img src="${spriteURL(w.icon)}" alt="">`; $(".gn").textContent = w.name; fit($(".gn")); $(".gun").style.setProperty("--gc", w.css); if (old !== undefined) bump($(".gun")); });
  const free = !w.energy || p.form >= 5; set("en", free ? -1 : Math.round((p.energy / p.energyMax) * 60), (v) => { $(".en").classList.toggle("free", v < 0); $(".en i").style.width = v < 0 ? "100%" : `${(v / 60) * 100}%`; $(".en").classList.toggle("empty", v >= 0 && p.energy < w.energy); });
  set("score", base + s.points, (v) => { $(".score").textContent = v.toLocaleString("en-US"); });
  set("bytes", s.bytes + (s.tally?.bytes || 0), (v) => { $(".bytes").innerHTML = `${icon("byte")} ${v}`; });
  set("disks", s.disks.join(), (v, old) => { $(".disks").innerHTML = s.disks.map((d) => icon(d ? "disk" : "disk_off")).join(""); if (old) bump($(".disks")); });
  const m = s.mult(); set("combo", s.combo >= 3 ? `${s.combo}|${m}` : "", (v) => { const c = $(".combo"); c.hidden = !v; if (v) { c.innerHTML = `<b>${s.combo}</b> COMBO${m > 1 ? ` <em>x${m}</em>` : ""}`; bump(c); } });
  set("star", s.star > 0, (v) => { $(".star").hidden = !v; });
  const b = s.boss, fight = b && b.hp > 0 && !["wait", "intro"].includes(b.mode) && s.flags.boss !== "won" ? Math.ceil((b.hp / b.max) * 200) : -1; set("boss", fight, (v) => { $(".boss").hidden = v < 0; if (v >= 0) { $(".bb .now").style.width = $(".bb .lag").style.width = `${v / 2}%`; } });
  if (fight >= 0) set("phase", b.phase, (v) => { $(".bp").textContent = `PHASE ${v + 1} OF 3`; bump($(".boss")); });
}
export const bossName = (n) => { $(".bn").textContent = n; };
export const flashBar = () => bump($(".bb"));
// A short message at the top. kind: "", "good", "bad"
export function note(text, kind = "", time = 2.4) { const n = $(".note"); n.className = `note win ${kind}`; n.textContent = text; n.hidden = false; bump(n, "pop"); noteT = time; }
// Speech and signs. Stays until the player walks away or the time is up
export function say(who, text, { icon: ic = "pip", time = 6, key = null } = {}) { const b = $(".say"); $(".who").textContent = who; b.querySelector(".face").innerHTML = icon(ic, 2); b.hidden = false; bump(b, "pop"); said = { text, key }; typed = 0; sayT = time; b.querySelector("p").textContent = ""; }
export const hush = (key) => { if (said && (key === undefined || said.key === key)) { said = null; $(".say").hidden = true; } };
export const talking = () => !!said;
export function banner(name, line) { const b = $(".intro"); b.hidden = !name; if (name) { b.querySelector(".n").textContent = name; b.querySelector(".l").textContent = line; bump(b, "pop"); } }
export function stepHud(dt, blip) {
  if (noteT > 0 && (noteT -= dt) <= 0) $(".note").hidden = true;
  if (said) { const n = Math.min(said.text.length, Math.floor((typed += dt * 48))); if (n !== said.n) { said.n = n; $(".say p").innerHTML = `${esc(said.text.slice(0, n))}<span class="rest">${esc(said.text.slice(n))}</span>`; if (n % 3 === 0 && n < said.text.length) blip?.(); } if (said.key?.near === false) sayT = Math.min(sayT, 0.7); if ((sayT -= dt) <= 0) hush(); }
}
export const wantsTips = () => settings.tips;
