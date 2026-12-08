/*
 * In-battle interface (DOM only, no rules): player tags, turn and timer, the selected
 * unit panel, action pills, End Turn, attack preview, battle log, banners, floating
 * damage numbers, the deployment tray and waiting / disconnection overlays.
 */
import { $, el, timeStr } from "../utilities/dom.js";
import { audio } from "../audio/audio.js";
import { UNIT_BY_ID, RARITY_INFO } from "../data/units.js";
import { FACTION_BY_ID } from "../data/factions.js";
import { avatarEl, unitIconEl, FACTION_EMBLEM } from "../ui/ui.js";
import { Settings } from "../core/settings.js";

export class Hud {
  constructor(handlers) {
    this.h = handlers; // { onEndTurn, onAbility, onMenu, onResetCamera, onAttackConfirm, onCancel }
    this.root = $("#hud");
    this.floatLayer = $("#floaters");
    this.floaters = [];
    this.root.replaceChildren();
    this.root.hidden = false;
    this.tags = [el("div.side-tag.s0"), el("div.side-tag.s1")];
    this.turnBox = el("div.turn-box", {}, el("div.t1", { text: "Deployment" }), el("div.t2"));
    this.top = el("div.hud-top", {}, this.tags[0], this.turnBox, this.tags[1]);
    this.menuBtn = el("button.btn.icon", { title: "Menu (Esc)", "aria-label": "Battle menu", text: "☰", onclick: () => handlers.onMenu() });
    this.camBtn = el("button.btn.icon", { title: "Reset camera (R)", "aria-label": "Reset camera", text: "⌖", onclick: () => handlers.onResetCamera() });
    this.msg = el("div.hud-msg", { hidden: true });
    this.unitPanel = el("div.unit-panel", { hidden: true });
    this.pills = el("div.pills");
    this.abilityBtn = el("button.btn.small", { text: "ABILITY", hidden: true, onclick: () => handlers.onAbility() });
    this.endBtn = el("button.btn.primary.end-turn", { text: "END TURN", onclick: () => handlers.onEndTurn() });
    this.actions = el("div.actions", {}, this.pills, this.abilityBtn, this.endBtn);
    this.bottom = el("div.hud-bottom", {}, this.unitPanel, this.actions);
    this.preview = el("div.attack-preview", { hidden: true });
    this.logBox = el("div.log");
    this.deploy = el("div.deploy-tray", { hidden: true });
    this.overlay = el("div.overlay-wait", { hidden: true });
    this.disc = el("div.disc-banner", { hidden: true });
    this.root.append(this.top, el("div.hud-menu", {}, this.menuBtn), el("div.hud-right", {}, this.camBtn),
      this.msg, this.bottom, this.preview, this.logBox, this.deploy, this.overlay, this.disc);
    this.timerEnd = null;
    this.timerEl = null;
  }

  destroy() {
    this.root.replaceChildren();
    this.root.hidden = true;
    this.floatLayer.replaceChildren();
    this.floaters = [];
    document.querySelectorAll(".banner").forEach((b) => b.remove());
  }

  // ------------------------------------------------------------------ players and turn
  setPlayers(players, counts, active, mySide) {
    for (let s = 0; s < 2; s++) {
      const p = players[s];
      const f = FACTION_BY_ID[p.faction];
      this.tags[s].className = `side-tag s${s}${active === s ? " active" : ""}`;
      this.tags[s].replaceChildren(
        avatarEl(p.avatar || (s === mySide ? "crown" : "helm"), "sm"),
        el("div.txt", {}, el("div.nm", { text: `${p.name}${s === mySide ? " (you)" : ""}` }), el("div.fc", { text: `${FACTION_EMBLEM[p.faction] || ""} ${f ? f.short : ""}${p.level ? " · Lv " + p.level : ""}` })),
        el("div.cnt", { title: "Units remaining", text: String(counts[s]) }));
    }
  }

  setTurn(title, sub, deadline = null, offset = 0) {
    this.turnBox.replaceChildren(el("div.t1", { text: title }), el("div.t2", {}, sub || ""));
    this.timerEnd = deadline ? Date.parse(deadline) - offset : null;
    this.timerEl = null;
    if (this.timerEnd) {
      this.timerEl = el("span.timer");
      this.turnBox.lastChild.append(sub ? " · " : "", this.timerEl);
      this.tick();
    }
  }

  tick() {
    if (!this.timerEl || !this.timerEnd) return;
    const left = this.timerEnd - Date.now();
    this.timerEl.textContent = timeStr(left);
    this.timerEl.classList.toggle("low", left < 15000);
  }

  timeLeft() {
    return this.timerEnd ? this.timerEnd - Date.now() : Infinity;
  }

  setMessage(text) {
    this.msg.hidden = !text;
    this.msg.textContent = text || "";
  }

  // ------------------------------------------------------------------ unit panel and actions
  showUnit(u, { enemy = false, state = null, extra = "" } = {}) {
    if (!u) { this.unitPanel.hidden = true; return; }
    const d = UNIT_BY_ID[u.type];
    if (!d) { this.unitPanel.hidden = true; return; }
    const st = u.st || {};
    const statuses = [];
    if (st.burn) statuses.push("🔥 Burning");
    if (st.slow) statuses.push("❄ Slowed");
    if (st.stun) statuses.push("💫 Stunned");
    if (st.mark) statuses.push("🎯 Marked");
    if (st.sunder) statuses.push(`⚒ -${st.sunder.amount} DEF`);
    if (st.aim) statuses.push("◎ Aiming");
    if (st.regen) statuses.push("✚ Regenerating");
    if (st.buffs && st.buffs.length) statuses.push("⬆ Inspired");
    const a = d.ability;
    let abil = a.desc;
    if (a.kind === "active" && state && u.readyAt > state.turn) abil = `Ready in ${Math.ceil((u.readyAt - state.turn) / 2)} turn(s). ` + abil;
    this.unitPanel.hidden = false;
    this.unitPanel.className = `unit-panel${enemy ? " enemy" : ""}`;
    this.unitPanel.replaceChildren(
      unitIconEl(u.type),
      el("div", { style: { minWidth: "0" } },
        el("div.u-name", { text: d.name + (u.summoned ? " (summoned)" : "") }),
        el("div.u-sub", {}, el(`span.rar-${d.rarity}`, { text: RARITY_INFO[d.rarity].label }), ` · ${d.cls} · ${d.speed}${enemy ? " · enemy" : ""}`),
        el("div.u-stats", {},
          el("span", {}, "HP ", el("b", { text: `${u.hp}/${u.maxHp}` })),
          el("span", {}, "ATK ", el("b", { text: String(u.atk) })),
          el("span", {}, "DEF ", el("b", { text: String(u.def) })),
          el("span", {}, "MV ", el("b", { text: String(u.move) })),
          el("span", {}, "RNG ", el("b", { text: u.minRange > 1 ? `${u.minRange}-${u.range}` : String(u.range) }))),
        el("div.hpbar", {}, el("i", { style: { width: `${Math.round((100 * u.hp) / u.maxHp)}%` } })),
        statuses.length || extra ? el("div.u-sub", { style: { marginTop: "3px" }, text: [extra, ...statuses].filter(Boolean).join(" · ") }) : null),
      el("div.u-abil", {}, el("b", { text: `${a.name}` }), el("span", { text: ` (${a.kind}) ` }), abil));
  }

  setActions({ moved, attacked, ability, myTurn, canEnd = true, abilityLabel = null, abilityOn = false, pulse = false }) {
    const pill = (t, used) => el(`span.pill${used ? ".used" : myTurn ? ".ready" : ""}`, { text: t });
    this.pills.replaceChildren(pill("MOVE", moved), pill("ATTACK", attacked), pill("ABILITY", ability));
    this.endBtn.disabled = !myTurn || !canEnd;
    this.endBtn.classList.toggle("pulse", !!pulse && myTurn);
    this.endBtn.textContent = myTurn ? "END TURN" : "ENEMY TURN";
    if (abilityLabel) {
      this.abilityBtn.hidden = false;
      // a self ability waiting for its second press shows "USE …", not CANCEL
      this.abilityBtn.textContent = abilityOn && !abilityLabel.use ? "CANCEL" : abilityLabel.text;
      this.abilityBtn.disabled = !!abilityLabel.disabled && !abilityOn;
      this.abilityBtn.title = abilityLabel.title || "";
      this.abilityBtn.classList.toggle("on", abilityOn);
    } else this.abilityBtn.hidden = true;
  }

  showBattleControls(on) {
    this.bottom.hidden = !on;
  }

  // ------------------------------------------------------------------ attack preview
  showPreview({ attacker, target, rows, expected, killChance, confirm = false, title = "ATTACK PREVIEW" }) {
    const ad = UNIT_BY_ID[attacker.type], td = target.structure ? null : UNIT_BY_ID[target.type];
    const tName = target.structure ? (target.kind === "thicket" ? "Thicket" : "Barricade") : td.name;
    const tbody = rows.map((r) => el(`tr${r.dmg >= target.hp ? ".kill" : ""}`, {},
      el(`td.k-${r.kind}`, { text: r.roll === 1 ? "1-2" : r.roll === 3 ? "3-4" : String(r.roll) }),
      el(`td.k-${r.kind}`, { text: r.label }),
      el("td.dmg", { text: r.evaded ? "evade" : String(r.dmg) })));
    this.preview.hidden = false;
    this.preview.replaceChildren(
      el("h4", { text: title }),
      el("div.vs", { text: `${ad.name} → ${tName} (${target.hp} HP)` }),
      el("table", {}, ...tbody),
      el("div.foot", {}, el("span", { text: `Expected ${expected.toFixed(1)}` }), el("span", { text: `Defeat ${Math.round(killChance * 100)}%` })),
      confirm ? el("button.btn.danger", { text: "ATTACK!", onclick: () => this.h.onAttackConfirm() }) : el("div.mute.small", { style: { marginTop: "6px" }, text: "Click to attack" }));
  }

  hidePreview() {
    this.preview.hidden = true;
  }

  // ------------------------------------------------------------------ log, banners, floaters
  log(text, side = null) {
    const d = el(`div${side === 0 || side === 1 ? ".s" + side : ""}`, { text });
    this.logBox.prepend(d);
    while (this.logBox.childElementCount > 7) this.logBox.lastChild.remove();
  }

  banner(title, sub = "", cls = "", ms = 1600) {
    document.querySelectorAll(".banner").forEach((b) => b.remove());
    const b = el(`div.banner${cls ? "." + cls.split(" ").join(".") : ""}`, { style: { animationDuration: `${ms}ms` } }, el("div.b1", { text: title }), sub ? el("div.b2", { text: sub }) : null);
    document.body.append(b);
    setTimeout(() => b.remove(), ms + 50);
  }

  /** Floating text above a world point; follow() returns the current screen position. */
  floater(text, cls, follow, ms = 1200) {
    if (cls !== "info" && cls !== "miss" && Settings.get().showDamage === false && /^\d|^-|^\+/.test(text)) return;
    const f = el(`div.floater.${cls}`, { text });
    this.floatLayer.append(f);
    this.floaters.push({ el: f, t: 0, d: ms / 1000, follow, dx: (Math.random() - 0.5) * 24 });
  }

  update(dt) {
    this.tick();
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.t += dt;
      const k = f.t / f.d;
      const p = f.follow();
      if (!p || k >= 1) { f.el.remove(); this.floaters.splice(i, 1); continue; }
      f.el.style.left = `${p.x + f.dx}px`;
      f.el.style.top = `${p.y - 30 - k * 46}px`;
      f.el.style.opacity = String(k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3);
      f.el.style.transform = `translate(-50%, -50%) scale(${k < 0.12 ? 0.6 + (k / 0.12) * 0.6 : 1.2 - Math.min(0.2, (k - 0.12) * 0.6)})`;
    }
  }

  // ------------------------------------------------------------------ deployment
  showDeploy({ army, placed, selected, onPick, onAuto, onClear, onConfirm, info = "" }) {
    this.deploy.hidden = false;
    this.bottom.hidden = true;
    const count = placed.filter(Boolean).length;
    const units = army.map((id, i) => el(`div.dunit${selected === i ? ".sel" : ""}${placed[i] ? ".placed" : ""}`, {
      onclick: () => { audio.play("select"); onPick(i); }, title: UNIT_BY_ID[id].name,
    }, unitIconEl(id), el("b", { text: UNIT_BY_ID[id].name })));
    this.deploy.replaceChildren(
      el("div.row.between", { style: { marginBottom: "8px" } },
        el("div", {}, el("b.gold-text", { text: "DEPLOY YOUR ARMY" }), el("span.mute", { text: `  ${count} / ${army.length} placed · ${info || "Choose a unit, then a gold square. Tap a placed unit to move it."}` })),
        el("div.row", {},
          el("button.btn.small", { text: "AUTO", onclick: onAuto }),
          el("button.btn.small", { text: "CLEAR", onclick: onClear }),
          el(`button.btn.primary${count === army.length ? ".pulse" : ""}`, { text: "CONFIRM", disabled: count !== army.length || undefined, onclick: onConfirm }))),
      el("div.units", {}, ...units));
  }

  hideDeploy() {
    this.deploy.hidden = true;
  }

  waiting(text, sub = "", buttons = []) {
    if (!text) { this.overlay.hidden = true; return; }
    this.overlay.hidden = false;
    this.overlay.replaceChildren(el("h3.dot-anim", { text }), sub ? el("p.sub", { text: sub }) : null, buttons.length ? el("div.row", { style: { justifyContent: "center", marginTop: "10px" } }, ...buttons) : null);
  }

  disconnect(text, buttons = []) {
    if (!text) { this.disc.hidden = true; return; }
    this.disc.hidden = false;
    this.disc.replaceChildren(el("span", { text }), ...buttons);
  }
}
