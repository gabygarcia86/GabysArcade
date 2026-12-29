/* What's on screen while playing: hearts, firewall, energy, score, disks, messages, hints and the boss bar. */
import { T, gfx, isTouch, post } from "../core/gfx.js";
import { save, levelSave } from "../core/storage.js";
import { WEAPONS, WORLDS, BOSSES } from "../config.js";
import { input, tapUse } from "../core/input.js";
import { sfx } from "../core/audio.js";
import { G } from "../game/state.js";
import { shownScore } from "../game/game.js";
import { icon } from "./icons.js";
import { gun } from "../game/combat.js";
import { armorWait } from "../game/player.js";
const $ = (id) => document.getElementById(id), el = (cls, html = "") => { const d = document.createElement("div"); d.className = cls; d.innerHTML = html; return d; }; export const nice = (n) => Math.round(n).toLocaleString("en-US"); export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export const clockText = (s) => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return `${h ? `${h}:${String(m).padStart(2, "0")}` : m}:${String(s % 60).padStart(2, "0")}`; };
let H, pops = [], score = -1, shownScoreNow = 0, bannerT = 0, hintFor = null, timerT = 0, noticeT = 0, energy = -1, savedT = 0, charge = -1, bars = [], barsOn = 0, refill = -1;
export function buildHud() {
  H = $("hud"); H.innerHTML = `<div class="h-left"><div class="h-hearts" role="img" aria-label="Hearts"></div><div class="h-armor" role="img" aria-label="Firewall"><span></span><div></div><em>DOWN</em></div><div class="h-gun"><span class="h-gunicon"></span><div class="h-gunbox"><b></b><div class="h-energy"><i></i></div></div></div></div>
  <div class="h-mid"><div class="h-place"></div><div class="h-boss" hidden><b></b><div class="h-bossbar"><i></i><em></em></div></div><div class="h-clock" hidden></div></div>
  <div class="h-right"><div class="h-score"><small>SCORE</small><b>0</b></div><div class="h-row"><span class="h-bytes">${icon("byte")}<b>0</b></span><span class="h-lives">${icon("life")}<b>3</b></span></div><div class="h-disks"></div></div>
  <div class="h-cross" hidden><i></i><u></u></div><div class="h-toasts" aria-live="polite"></div><div class="h-banner" hidden></div><div class="h-hint" hidden><span class="pip"></span><p></p></div><button type="button" class="h-use" hidden></button><div class="h-title" hidden></div><div class="h-timer" hidden></div><div class="h-saved" hidden>${icon("check")} Saved</div><div class="h-pops"></div><div class="h-spam"></div>`;
  for (let i = 0; i < 14; i++) { const d = el("pop"); d.hidden = true; H.querySelector(".h-pops").append(d); pops.push({ d, t: 0, p: new T.Vector3() }); } H.querySelector(".h-use").addEventListener("click", () => tapUse());
}
const q = (s) => H.querySelector(s), html = (s, v) => { const e = q(s); if (e.dataset.v !== v) { e.dataset.v = v; e.innerHTML = v; } }, V = new T.Vector3();
export const hud = {
  show(on) { H.hidden = !on; },
  refresh() { this.hearts(); this.armor(true); this.weapon(save.weapon, true); this.bytes(); this.score(); this.disks(); this.lives(); },
  hearts() { let s = ""; const n = G.maxHp / 2; for (let i = 0; i < n; i++) s += icon(G.hp >= i * 2 + 2 ? "heart" : G.hp === i * 2 + 1 ? "half" : "empty"); html(".h-hearts", s); q(".h-hearts").classList.toggle("low", G.hp <= 2 && G.hp > 0); q(".h-hearts").setAttribute("aria-label", `${G.hp / 2} of ${n} hearts`); },
  // The firewall bars. frame() also calls this whenever the number changed, so they can't show an old one. quiet: without the pop or the break
  armor(quiet) {
    const box = q(".h-armor"), n = G.armor, was = barsOn; if (bars.length !== G.maxArmor) { q(".h-armor div").innerHTML = "<i></i>".repeat(G.maxArmor); bars = [...box.querySelectorAll("i")]; } else if (n === was && !quiet) return;
    bars.forEach((d, i) => { d.className = i < n ? (i >= was && !quiet ? "on got" : "on") : i < was && !quiet ? "lost" : ""; d.style.removeProperty("--r"); }); barsOn = n; refill = -1;
    html(".h-armor span", icon(n > 0 ? "shield" : "noShield")); box.classList.toggle("down", n <= 0); box.classList.remove("up", "hit"); if (!quiet && n !== was) { void box.offsetWidth; box.classList.add(n > was ? "up" : "hit"); } box.setAttribute("aria-label", n > 0 ? `Firewall ${n} of ${G.maxArmor}` : "Firewall down");
  },
  weapon(i) { const W = WEAPONS[i]; html(".h-gunicon", icon(W.id)); q(".h-gunbox b").textContent = W.name; H.style.setProperty("--gun", `#${W.color.toString(16).padStart(6, "0")}`); energy = -1; const t = $("t-swap"); if (t) t.classList.toggle("off", save.weapons.length < 2); },
  lowEnergy() { const e = q(".h-energy"); e.classList.remove("no"); void e.offsetWidth; e.classList.add("no"); },
  bytes() { q(".h-bytes b").textContent = nice(save.bytes + (G.run?.bytes || 0)); }, score() { score = shownScore(); }, lives() { q(".h-lives b").textContent = G.lives ?? 3; q(".h-lives").hidden = !!G.level?.hub; },
  disks() { const L = G.level, box = q(".h-disks"); box.hidden = !L || !L.disks; if (box.hidden) return; const d = levelSave(G.run.id).disks; html(".h-disks", d.map((on) => icon(on ? "floppy" : "noFloppy")).join("")); },
  toast(text, ic = "star") { const box = q(".h-toasts"); if ([...box.children].some((c) => c.dataset.t === text)) return; while (box.children.length > 1) box.firstChild.remove(); const d = el("toast", `${icon(ic)}<span>${esc(text)}</span>`); d.dataset.t = text; box.append(d); setTimeout(() => d.classList.add("out"), 3000); setTimeout(() => d.remove(), 3400); },
  banner(title, sub, ic, disks) { const b = q(".h-banner"); b.hidden = false; b.innerHTML = `<span class="b-ic">${icon(ic)}</span><div><b>${esc(title)}</b><small>${esc(sub || "")}</small>${disks ? `<div class="b-disks">${disks.map((on) => icon(on ? "floppy" : "noFloppy")).join("")}</div>` : ""}</div>`; b.classList.remove("in"); void b.offsetWidth; b.classList.add("in"); bannerT = 2.6; q(".h-title").hidden = true; },
  pop(text, at, kind = "") { const p = pops.reduce((a, b) => (b.t < a.t ? b : a)); p.t = 1; p.p.set(at.x, at.y, at.z); p.d.className = `pop ${kind}`; p.d.textContent = text; p.d.hidden = false; },
  near(e) { const k = e?.k === "terminal" ? e : null, use = e?.k === "station" || e?.k === "lane" ? e : null, says = use && (use.k === "lane" ? `Ride to ${esc(use.label)}` : "Upgrade Byte"); const box = q(".h-hint"), u = q(".h-use"); if (k !== hintFor) { hintFor = k; box.hidden = !k; if (k) { box.querySelector("p").textContent = k.text; sfx("type_pip", 0.6); } } if (u.hidden === !!use || (use && u.dataset.says !== says)) { u.hidden = !use; if (use) { u.dataset.says = says; u.innerHTML = `${isTouch() ? "" : "<kbd>E</kbd>"} ${says}`; } } },
  timer(s) { timerT = s; const t = q(".h-timer"); t.hidden = s <= 0; if (s > 0) t.innerHTML = `${icon("clock")}<b>${Math.ceil(s)}</b>`; }, clock(s) { const c = q(".h-clock"); c.hidden = false; const v = String(Math.max(0, Math.ceil(s))); if (c.textContent !== v) { c.textContent = v; c.classList.toggle("low", s < 10); } },
  title(L) { if (bannerT > 0) return; const t = q(".h-title"); t.innerHTML = `<small>${L.hub ? "OVERWORLD" : L.bossId ? "BOSS" : L.matrix ? "THE MATRIX" : L.bonus ? "SECRET LEVEL" : `WORLD ${L.id[0]} - LEVEL ${L.id[2]}`}</small><b>${esc(L.name)}</b>${L.intro ? `<p>${esc(L.intro)}</p>` : ""}`; t.hidden = false; t.classList.remove("in"); void t.offsetWidth; t.classList.add("in"); clearTimeout(this.tt); this.tt = setTimeout(() => (t.hidden = true), 3600); },
  enterLevel(L) { this.show(true); q(".h-clock").hidden = true; this.timer(0); this.bossBar(null); hintFor = null; q(".h-hint").hidden = true; q(".h-use").hidden = true; q(".h-spam").innerHTML = ""; q(".h-title").hidden = true; q(".h-toasts").innerHTML = ""; q(".h-banner").hidden = true; bannerT = 0; q(".h-place").innerHTML = L.hub ? "" : `<b>${/^\d/.test(L.id) ? L.id : L.bossId ? "BOSS" : L.matrix ? `M${L.id[1]}` : "SECRET"}</b> ${esc(L.name)}`; q(".h-place").hidden = !!L.hub; this.refresh(); score = shownScore(); shownScoreNow = score; q(".h-score b").textContent = nice(score); },
  bossBar(b) { const e = q(".h-boss"); e.hidden = !b; q(".h-place").hidden = !!b; if (b) { e.querySelector("b").textContent = b.name; q(".h-bossbar em").style.background = `repeating-linear-gradient(90deg, transparent 0 calc(${100 / b.phases}% - 2px), rgba(5,10,30,.9) calc(${100 / b.phases}% - 2px) ${100 / b.phases}%)`; } },
  bossHint(t) { if (t) this.toast(t, "shield"); }, fell() { const f = $("fade"); if (gfx.q.samples === 0 && !gfx.q.bloom) { f.style.transition = "none"; f.style.opacity = 1; void f.offsetWidth; f.style.transition = ""; f.style.opacity = 0; } },
  saved() { savedT = 1.6; q(".h-saved").hidden = false; },
  // The Email Scam's "notifications". They cover part of the view until they're gone. Not real, of course
  fakeNotice(n) { const box = q(".h-spam"), T2 = [["YOU WON!", "1,000,000 Bytes are waiting. Click nowhere."], ["URGENT", "Your computer has a computer in it!"], ["Prince of Ram", "I have a business proposal, dear friend."], ["Free pointers!", "Only 0 left in stock."], ["Update now", "Or later. Or never. We just like popping up."]]; for (let i = 0; i < 1 + n; i++) { const [a, b] = T2[Math.floor(Math.random() * T2.length)], d = el("spam", `<b>${a}<i>x</i></b><p>${b}</p>`); d.style.left = `${8 + Math.random() * 60}%`; d.style.top = `${22 + Math.random() * 42}%`; d.style.animationDelay = `${i * 0.25}s`; box.append(d); setTimeout(() => d.remove(), 3600 + i * 300); } },
  frame(dt) {
    if (shownScoreNow !== score) { shownScoreNow = Math.abs(score - shownScoreNow) < 3 ? score : shownScoreNow + (score - shownScoreNow) * Math.min(1, dt * 9); q(".h-score b").textContent = nice(shownScoreNow); } const w = WEAPONS[save.weapon], e = Math.round((w.energy ? G.energy / G.maxEnergy : 1) * 100); if (e !== energy) { energy = e; q(".h-energy i").style.width = `${e}%`; }
    if (G.armor !== barsOn || G.maxArmor !== bars.length) this.armor(); if (G.armor < G.maxArmor) { const k = Math.round(20 * Math.min(1, Math.max(0, (G.armorT - G.armorFrom) / (armorWait() - G.armorFrom)))) / 20; if (k !== refill) { refill = k; bars[G.armor]?.style.setProperty("--r", k); } }
    if (bannerT > 0 && (bannerT -= dt) <= 0) q(".h-banner").hidden = true; if (savedT > 0 && (savedT -= dt) <= 0) q(".h-saved").hidden = true;
    for (const p of pops) if (p.t > 0) { p.t -= dt * 1.15; p.p.y += dt * 1.1; if (p.t <= 0) { p.d.hidden = true; continue; } V.copy(p.p).project(gfx.camera); if (V.z > 1) { p.d.style.opacity = 0; continue; } p.d.style.opacity = Math.min(1, p.t * 2.5); p.d.style.transform = `translate(-50%, -50%) translate(${((V.x * 0.5 + 0.5) * gfx.w).toFixed(1)}px, ${((0.5 - V.y * 0.5) * gfx.h).toFixed(1)}px) scale(${1 + Math.max(0, p.t - 0.85) * 3})`; }
    const c = q(".h-cross"), on = G.mode === "play" && input.last === "keys" && !isTouch() && !G.dead; if (c.hidden === on) c.hidden = !on; if (on) { c.classList.toggle("hot", !!gun.target?.on); const k = Math.round(gun.charge * 20) / 20; if (k !== charge) { charge = k; c.style.setProperty("--c", k); } }
    const b = G.boss; if (b && b.awake && !b.dead) { if (q(".h-boss").hidden) this.bossBar(b); q(".h-bossbar i").style.width = `${(b.hp / b.max) * 100}%`; q(".h-bossbar").classList.toggle("shield", !!b.shield); }
  },
};
export { WORLDS, BOSSES, post, noticeT, timerT };
