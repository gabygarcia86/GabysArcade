/* Main menu (with the player card) and the credits screen. */
import { el } from "../utilities/dom.js";
import { audio } from "../audio/audio.js";
import { bus } from "../core/events.js";
import { toggleFullscreen, isFullscreen } from "../core/fullscreen.js";
import { profile } from "../progression/profileStore.js";
import { levelProgress } from "../data/progression.js";
import { registerScreen, go, header, avatarEl, goldBadge, levelBadge, xpBar } from "./ui.js";
import { currentUser } from "../supabase/client.js";

export function playerCard(onclick = () => go("profile")) {
  const card = el("div.panel.player-card", { onclick, title: "Your profile" });
  const draw = (v) => {
    const p = levelProgress(v.xp);
    card.replaceChildren(
      avatarEl(v.avatar),
      el("div.meta", {},
        el("div.name", { text: v.name }),
        el("div.line2", {},
          levelBadge(v.level),
          el("span", { text: `${p.into} / ${p.need} XP` }),
          goldBadge(v.gold)),
        xpBar(v.xp),
        el("div.mute", { text: v.mode === "cloud" ? (v.anonymous ? "Online guest account" : "Signed in · progress saved online") : "Guest · saved on this device" })),
    );
  };
  draw(profile.view());
  const off = bus.on("profile", draw);
  card.dispose = off;
  return card;
}

function menuButton(icon, label, sub, onclick, primary = false) {
  return el(`button.menu-btn${primary ? ".primary" : ""}`, {
    onclick: () => { audio.play("click"); onclick(); },
    onmouseenter: () => audio.play("hover"),
  }, el("span.ic", { text: icon }), el("span", {}, label, el("small", { text: sub })));
}

registerScreen("menu", () => {
  audio.setMood("menu");
  const card = playerCard();
  const fsBtn = el("button.btn.icon", {
    title: "Full screen", "aria-label": "Toggle full screen", text: isFullscreen() ? "🗗" : "⛶",
    onclick: async () => { await toggleFullscreen(); fsBtn.textContent = isFullscreen() ? "🗗" : "⛶"; },
  });
  const user = currentUser();
  const node = el("div.menu-wrap", {},
    el("div.menu-left", {},
      el("div.menu-logo", {},
        el("h1.logo-title", { text: "RISE OF EMPIRES" }),
        el("p.logo-tag", { text: "BUILD YOUR ARMY. COMMAND YOUR KINGDOM. CONQUER THE REALMS." })),
      el("nav.menu-buttons", { "aria-label": "Main menu" },
        menuButton("⚔️", "PLAY SOLO", "Battle the computer: Easy to Expert", () => go("solo"), true),
        menuButton("🌐", "PLAY ONLINE", "Matchmaking and private rooms", () => go("online"), true),
        menuButton("🛡️", "ARMIES", "Choose your faction and build your army", () => go("factions", { mode: "armies" })),
        menuButton("📜", "UNIT COLLECTION", "All 60 units · unlock new ones with gold", () => go("collection")),
        menuButton("👤", "PROFILE", "Name, avatar, level and statistics", () => go("profile")),
        menuButton("🏆", "LEADERBOARDS", "The greatest commanders of the realms", () => go("leaderboards")),
        menuButton("📖", "MATCH HISTORY", "Your recent battles", () => go("history")),
        menuButton("⚙️", "SETTINGS", "Graphics, sound and controls", () => go("settings")),
        menuButton("✒️", "CREDITS", "Who made this", () => go("credits")),
        menuButton("🏰", "BACK TO ARCADE", "Return to Gaby's Arcade", () => { location.href = "../../index.html"; }))),
    el("div.menu-right", {},
      el("div.top-actions", {},
        el("button.btn", { text: user ? "ACCOUNT" : "SIGN IN", onclick: () => go("online", { accountOnly: true }) }),
        fsBtn),
      card));
  return { node, dim: false, onLeave: () => card.dispose() };
});

registerScreen("credits", () => {
  const node = el("div.col", { style: { flex: "1", minHeight: "0" } },
    header("CREDITS"),
    el("div.panel.scroll", { style: { maxWidth: "720px", margin: "0 auto", width: "100%", textAlign: "center" } },
      el("h2", { text: "RISE OF EMPIRES" }),
      el("p.sub", { text: "BUILD YOUR ARMY. COMMAND YOUR KINGDOM. CONQUER THE REALMS." }),
      el("hr.divider"),
      el("h4", { text: "Game design, code and 3D models" }),
      el("p", { text: "Made for Gaby's Arcade. Every unit, board, battlefield and prop is an original model built in Blender for this game." }),
      el("h4", { text: "Music and sound" }),
      el("p", { text: "Procedural medieval score and sound effects synthesized live with the Web Audio API. Add your own music: see audio/README.md." }),
      el("h4", { text: "Technology" }),
      el("p", {}, "3D rendering by ", el("a", { href: "https://threejs.org", target: "_blank", rel: "noopener", style: { color: "var(--gold-hi)" }, text: "three.js" }),
        ". Online play, accounts and leaderboards by ", el("a", { href: "https://supabase.com", target: "_blank", rel: "noopener", style: { color: "var(--gold-hi)" }, text: "Supabase" }), "."),
      el("h4", { text: "Fair play" }),
      el("p.sub", { text: "Online matches are refereed by the server: it checks every move and rolls every die, so nobody can cheat their way to victory." }),
      el("p.sub", { text: "Gold is fictional in-game currency. It can't be bought, sold, withdrawn or exchanged, and no real money is ever involved." }),
      el("hr.divider"),
      el("p.mute", { text: "Thank you for playing!" })));
  return { node };
});
