/* MY DROID COLLECTION: saved builds. Set active, edit, rename, duplicate, delete. */
import { $, el } from "../utilities/dom.js";
import { MAX_SAVED_BUILDS, defaultBuild, ITEMS } from "../data/catalog.js";
import { computeStats, powerRating } from "../rules/stats.js";
import { Profile } from "../economy/profileStore.js";
import { droidPreview, PreviewGroup } from "../scenes/previews.js";
import { toast, confirmBox, promptBox } from "./ui.js";
import { audio } from "../audio/audio.js";

export function createCollection(app) {
  const S = { previews: new PreviewGroup() };
  const grid = $("#col-grid");

  async function act(fn, ok) {
    try {
      await fn();
      if (ok) toast(ok, "good");
      audio.play("click");
      render();
    } catch (e) {
      toast(e.message, "bad");
      audio.play("error");
    }
  }

  function strip(rec) {
    const { id, updated, ...b } = rec;
    return JSON.parse(JSON.stringify(b));
  }

  function render() {
    S.previews.clear();
    const p = Profile.get();
    $("#col-sub").textContent = `${p.builds.length} of ${MAX_SAVED_BUILDS} droid slots used. Your active droid is the one you take into battle.`;
    const cards = p.builds.map((b, idx) => {
      const pv = el("div.pv");
      const active = b.id === p.activeId;
      const st = computeStats(b, p.upgrades);
      const card = el(`div.col-card${active ? ".active" : ""}`, {}, pv,
        active ? el("div.badge", { text: "ACTIVE DROID" }) : null,
        el("div.nm", { text: b.name }),
        el("div.mini-stats", {},
          el("span", {}, "POWER ", el("b", { text: String(powerRating(st)) })),
          el("span", {}, "HP ", el("b", { text: String(Math.round(st.health)) })),
          el("span", {}, "SPD ", el("b", { text: st.speed.toFixed(1) })),
          el("span", {}, "ARM ", el("b", { text: String(Math.round(st.armor)) }))),
        el("div.note", { text: b.weapons.filter(Boolean).map((w) => ITEMS[w].name).join(" + ") }),
        el("div.acts", {},
          active ? null : el("button.btn.small.primary", { text: "SET ACTIVE", onclick: () => act(() => Profile.store.setActive(b.id), `${b.name} is now your active droid.`) }),
          el("button.btn.small", { text: "EDIT", onclick: () => app.go("workshop", { buildId: b.id }) }),
          el("button.btn.small", { text: "RENAME", onclick: async () => {
            const name = await promptBox("Rename droid", b.name, { label: "New name", max: 24 });
            if (name) act(() => Profile.store.saveBuild({ ...strip(b), name }, b.id), "Renamed.");
          } }),
          el("button.btn.small", { text: "DUPLICATE", disabled: p.builds.length >= MAX_SAVED_BUILDS, onclick: () => act(() => Profile.store.saveBuild({ ...strip(b), name: `${b.name} Copy`.slice(0, 24) }, null), "Duplicated.") }),
          p.builds.length > 1 ? el("button.btn.small.danger", { text: "DELETE", onclick: async () => {
            if (await confirmBox("Delete droid?", `"${b.name}" will be scrapped. Parts you bought stay in your inventory.`, { yes: "DELETE", danger: true })) act(() => Profile.store.deleteBuild(b.id), "Deleted.");
          } }) : null));
      S.previews.add(droidPreview(pv, b, { clipEl: grid.closest(".center-panel"), phase: idx }));
      return card;
    });
    if (p.builds.length < MAX_SAVED_BUILDS) {
      cards.push(el("button.col-card", {
        style: { display: "grid", placeItems: "center", minHeight: "260px", color: "var(--muted)", fontFamily: "var(--head)", letterSpacing: "0.12em", borderStyle: "dashed" },
        onclick: () => act(async () => {
          const id = await Profile.store.saveBuild(defaultBuild(`Unit DF-${p.builds.length + 1}`), null);
          app.go("workshop", { buildId: id });
        }),
      }, el("div", {}, el("div", { style: { fontSize: "40px", color: "var(--amber)" }, text: "+" }), "NEW DROID")));
    }
    grid.replaceChildren(...cards);
  }

  return {
    enter() { app.factory.setMode("wide"); render(); },
    leave() { S.previews.clear(); },
    refresh() { if (app.screen === "collection") render(); },
  };
}
