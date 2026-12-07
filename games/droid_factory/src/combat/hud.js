/* Battle HUD: health/shield bars, timer, weapons, energy, special, crosshair, damage numbers. */
import { $, el, esc, timeStr } from "../utilities/dom.js";
import { SPECIALS, ITEMS } from "../data/catalog.js";
import { Settings } from "../core/settings.js";

export class Hud {
  constructor(root) {
    this.root = root;
    this.me = $("#hud-me", root);
    this.foe = $("#hud-foe", root);
    this.timer = $("#hud-timer", root);
    this.cross = $("#crosshair", root);
    this.hitmark = $("#hitmark", root);
    this.dmgDir = $("#dmg-dir", root);
    this.msg = $("#hud-msg", root);
    this.bars = $("#hud-bars", root);
    this.weapons = $("#hud-weapons", root);
    this.special = $("#hud-special", root);
    this.nums = $("#dmg-numbers", root);
    this.help = $("#hud-help", root);
    this.lastHp = [1, 1];
    this.cache = {};
  }

  setup(names, weapons, specialId, touch) {
    const fighter = (n) => [
      el("div.nm", {}, el("span", { text: n }), el("span.pct", { text: "100%" })),
      el("div.hp", {}, el("i.lag", { style: { width: "100%" } }), el("i.val", { style: { width: "100%" } }), el("i.sh", { style: { width: "0%" } })),
      el("div.fx"),
    ];
    this.me.replaceChildren(...fighter(names[0]));
    this.foe.replaceChildren(...fighter(names[1]));
    this.bars.replaceChildren(
      el("div.hbar.en", {}, el("span", { text: "ENERGY" }), el("div.tr", {}, el("i", { style: { width: "100%" } }))),
      el("div.hbar.ar", {}, el("span", { text: "SHIELD" }), el("div.tr", {}, el("i", { style: { width: "0%" } }))),
    );
    this.weapons.replaceChildren(...weapons.map((w, i) => {
      const it = w ? ITEMS[w] : null;
      return el(`div.wslot${it ? "" : ".empty"}`, { dataset: { slot: i } },
        el("div.wn", { text: it ? `${touch ? "W" + (i + 1) : i === 0 ? "LMB" : "RMB"} · ${it.name}` : "EMPTY SLOT" }),
        el("div.wa", {}, el("b", { text: it ? it.mag : "-" }), el("small", { text: it ? `/ ${it.mag}` : "" })),
        el("div.rl", {}, el("i", { style: { width: "100%" } })));
    }));
    const sp = SPECIALS[specialId];
    this.special.replaceChildren(el("span", {}, (sp && sp.name) || "SPECIAL", el("kbd", { text: touch ? "" : "SPACE" })));
    const t1 = $("#t-fire1"), t2 = $("#t-fire2");
    // an empty weapon slot gets no fire button
    if (t1) { t1.textContent = weapons[0] ? shortName(weapons[0]) : ""; t1.hidden = !weapons[0]; }
    if (t2) { t2.textContent = weapons[1] ? shortName(weapons[1]) : ""; t2.hidden = !weapons[1]; }
    const ta = $("#t-auto");
    if (ta) ta.hidden = !weapons[0] && !weapons[1];
    const tsp = $("#t-special");
    if (tsp && sp) tsp.textContent = sp.name.split(" ")[0].slice(0, 7).toUpperCase();
    this.help.textContent = touch ? "" : "WASD move · Mouse aim · LMB/RMB fire · Shift boost · Space special · R reload · Esc pause · F full screen";
    this.help.hidden = touch;
    this.helpT = 7;
    this.lastHp = [1, 1];
    this.cache = {};
  }

  fighter(node, f, isFoe) {
    const key = isFoe ? "foe" : "me";
    const hp = Math.max(0, f.hp / f.mhp);
    const c = this.cache[key] || (this.cache[key] = {});
    const pctS = Math.round(hp * 100) + "%";
    if (c.pct !== pctS) {
      c.pct = pctS;
      node.querySelector(".pct").textContent = pctS;
      node.querySelector("i.val").style.width = hp * 100 + "%";
      node.querySelector("i.lag").style.width = hp * 100 + "%";
    }
    const sh = f.msh > 0 ? f.sh / f.msh : 0;
    const pulse = f.pulseHp > 0 ? 1 : 0;
    const shS = Math.round(Math.max(sh, pulse) * 100) + "%";
    if (c.sh !== shS) { c.sh = shS; node.querySelector("i.sh").style.width = shS; }
    const fx = [];
    if (f.burn) fx.push(["burn", "BURNING"]);
    if (f.slow) fx.push(["slow", "SLOWED"]);
    if (f.stun) fx.push(["stun", "STUNNED"]);
    if (f.emp) fx.push(["emp", "EMP"]);
    if (f.shield) fx.push(["buff", "SHIELD"]);
    if (f.bulwark) fx.push(["buff", "ARMOR LOCK"]);
    if (f.over) fx.push(["buff", "OVERCHARGE"]);
    if (f.after) fx.push(["buff", "AFTERBURNER"]);
    if (f.repair) fx.push(["buff", "REPAIRING"]);
    const fxS = fx.map((x) => x[1]).join("|");
    if (c.fx !== fxS) {
      c.fx = fxS;
      node.querySelector(".fx").replaceChildren(...fx.map(([cls, t]) => el(`span.${cls}`, { text: t })));
    }
  }

  /** view: { me, foe (fighter views), timeLeft, weapons: [status|null], special: { frac, ready } } */
  update(dt, v) {
    this.fighter(this.me, v.me, false);
    this.fighter(this.foe, v.foe, true);
    const ts = timeStr(v.timeLeft);
    if (this.cache.time !== ts) {
      this.cache.time = ts;
      this.timer.textContent = ts;
      this.timer.classList.toggle("low", v.timeLeft < 20000);
    }
    const en = Math.round((v.me.en / v.me.men) * 100);
    if (this.cache.en !== en) { this.cache.en = en; this.bars.querySelector(".en i").style.width = en + "%"; }
    const sh = v.me.msh > 0 ? Math.round((v.me.sh / v.me.msh) * 100) : 0;
    if (this.cache.shb !== sh) { this.cache.shb = sh; this.bars.querySelector(".ar i").style.width = sh + "%"; }
    v.weapons.forEach((w, i) => {
      const slot = this.weapons.children[i];
      if (!slot || !w) return;
      const k = `w${i}`;
      const s = `${w.ammo}|${w.reloading}|${Math.round(w.reloadFrac * 20)}|${Math.round(w.cooldownFrac * 10)}`;
      if (this.cache[k] === s) return;
      this.cache[k] = s;
      slot.querySelector(".wa b").textContent = w.reloading ? "··" : w.ammo;
      slot.classList.toggle("reloading", w.reloading);
      slot.querySelector(".rl i").style.width = (w.reloading ? w.reloadFrac : w.cooldownFrac) * 100 + "%";
    });
    const p = Math.round(v.special.frac * 100);
    if (this.cache.sp !== p + "" + v.special.ready) {
      this.cache.sp = p + "" + v.special.ready;
      this.special.style.setProperty("--p", p + "%");
      this.special.classList.toggle("ready", v.special.ready);
    }
    this.cross.classList.toggle("lock", !!v.lock);
    if (this.helpT > 0) {
      this.helpT -= dt;
      if (this.helpT <= 0) this.help.hidden = true;
    }
  }

  message(text, sub = "", ms = 1200) {
    this.msg.innerHTML = `${esc(text)}${sub ? `<small>${esc(sub)}</small>` : ""}`;
    this.msg.hidden = false;
    clearTimeout(this.msgT);
    if (ms > 0) this.msgT = setTimeout(() => { this.msg.hidden = true; }, ms);
  }

  clearMessage() {
    this.msg.hidden = true;
  }

  hit() {
    this.hitmark.classList.remove("show");
    void this.hitmark.offsetWidth;
    this.hitmark.classList.add("show");
  }

  /** angle: radians on screen, 0 = up (hit from ahead). */
  damageFrom(angle) {
    const i = el("i", { style: { transform: `rotate(${angle}rad)` } });
    this.dmgDir.append(i);
    setTimeout(() => i.remove(), 800);
  }

  number(x, y, value, cls = "") {
    if (!Settings.get().showDamage) return;
    if (this.nums.childElementCount > 24) this.nums.firstChild.remove();
    const s = el(`span${cls ? "." + cls : ""}`, { text: value, style: { left: x + "px", top: y + "px" } });
    this.nums.append(s);
    setTimeout(() => s.remove(), 900);
  }
}

function shortName(id) {
  const n = (ITEMS[id] && ITEMS[id].name) || "";
  const words = n.replace(/[^A-Za-z ]/g, "").split(" ");
  return (words.find((w) => w.length > 3 && !/standard|heavy|energy|launcher|cannon/i.test(w)) || words[0]).slice(0, 6).toUpperCase();
}
