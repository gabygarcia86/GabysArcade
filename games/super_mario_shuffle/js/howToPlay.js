/*
 * Interactive tutorial. Ten short pages that use the real card art, with tap-to-flip
 * demos and an animated Coin Power calculation.
 */
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export function renderHowTo(container, db, { audio } = {}) {
  const art = (id) => encodeURI((db.cards[id] || db.locations[id]).art);
  const img = (id, extra = "") => `<img class="demo-card" src="${art(id)}" alt="${esc((db.cards[id] || db.locations[id]).name)}" ${extra}>`;
  const back = (kind) => encodeURI(kind === "location" ? db.locationBack : db.backs[kind]);
  const flip = (frontSrc, backSrc, label) =>
    `<div class="flip-demo" role="button" tabindex="0" aria-label="${esc(label)}"><div class="inner"><img class="back" src="${backSrc}" alt=""><img class="front" src="${frontSrc}" alt=""></div></div>`;

  const pages = [
    {
      title: "1. The goal",
      text: `<p>Super Mario Shuffle is a battle for <b>Coin Power</b> at <b>three locations</b>.</p>
        <p>After <b>6 rounds</b>, whoever has more Coin Power at a location wins it. <b>Win 2 of the 3 locations to win the match.</b></p>
        <p>Every card you play adds to (or takes away from) the Coin Power at one location.</p>`,
      visual: `<div class="mini-lane"><div class="row">${img("toad_house", 'style="width:70px"')}${img("airship", 'style="width:70px"')}${img("star_road", 'style="width:70px"')}</div><b>Win 2 of these 3!</b></div>`,
    },
    {
      title: "2. Three random locations",
      text: `<p>Each match deals <b>3 different locations</b> from the 9-card location deck.</p>
        <p>Every location has its own ability. For example, <b>Toad House</b> gives good characters +2 there, <b>Star Road</b> doubles coin draws, and <b>Warp Zone</b> lets cards move in and out at the start of each round.</p>
        <p>Tap a location on the board at any time to read it.</p>`,
      visual: `${flip(art("toad_house"), back("location"), "Flip Toad House")}${flip(art("star_road"), back("location"), "Flip Star Road")}${flip(art("warp_zone"), back("location"), "Flip Warp Zone")}<div class="tap-hint">Tap the cards to flip them</div>`,
    },
    {
      title: "3. Character cards",
      text: `<p>Characters are the heart of your army. The number in the gold coin is their <b>Coin Power</b>.</p>
        <ul><li>Each player has <b>4 character slots</b> on their side of each location.</li>
        <li>You start with 4 characters and <b>draw 2 more at the start of every round</b>.</li>
        <li><b>Weapons</b> (shells and hammers) have negative power: when revealed they jump onto an enemy character.</li>
        <li><b>Goombas</b> can stack on other Goombas without using a slot.</li></ul>`,
      visual: `${img("mario")}${img("bowser")}${img("question_block")}${img("green_shell")}`,
    },
    {
      title: "4. Power-Up cards",
      text: `<p>Power-Ups <b>stack on top of your characters</b> and add their Coin Power. They don't use a slot.</p>
        <ul><li>Abilities like Mario's draw Power-Ups into your hand.</li>
        <li><b>Blue and Poison Mushrooms</b> are placed on your own character, then jump onto an enemy when revealed.</li>
        <li><b>Double Cherry</b> doubles the character it's on. <b>Mario Cap</b> and <b>Luigi Cap</b> double Mario or Luigi. <b>Goomba Shoe</b> doubles your Goombas.</li>
        <li>Bee Mushroom, Propeller Mushroom, Tanooki Leaf, Cat Suit and Feather can hop to another of your characters at the start of each round.</li></ul>`,
      visual: `${img("fire_flower")}${img("double_cherry")}${img("poison_mushroom")}${img("mario_cap")}`,
    },
    {
      title: "5. Coin cards",
      text: `<p>Coin cards are <b>never in your hand</b>. Abilities like Daisy's draw them straight from the Coin deck and stack them on that character.</p>
        <p>At <b>Star Road</b>, every coin draw gives you <b>2 coins</b>.</p>
        <p>Thieves like Boo and Wario can steal coins, and bombers like Thwomp can blast them away!</p>`,
      visual: `${img("daisy")}<span style="font-size:40px;font-weight:900">+</span>${img("coin_x3")}${img("coin_x5")}`,
    },
    {
      title: "6. Play 2 cards face down",
      text: `<p>Every round, <b>both players secretly play exactly 2 cards</b> at the same time.</p>
        <ul><li>Tap a card in your hand, then tap a glowing spot. Or drag it there.</li>
        <li>To read a card, hold your finger on it (or right-click it on a computer). On a phone held sideways, you can also tap the <b>i</b> on the card you've picked.</li>
        <li>Characters go in an empty slot. Power-Ups go on one of your characters.</li>
        <li>Changed your mind? Tap a planned card to take it back, then tap <b>LOCK IN</b>.</li>
        <li>Your opponent sees only card backs until the reveal.</li></ul>`,
      visual: `${flip(art("luigi"), back("character"), "Flip Luigi")}${flip(art("star_power"), back("powerup"), "Flip Star Power")}<div class="tap-hint">Tap to peek: this is what your opponent can't see!</div>`,
    },
    {
      title: "7. Reveal, one card at a time",
      text: `<p>Once both players lock in, the <b>first player</b> chooses which of their face-down cards to reveal. Then players take turns, one card each, until everything is face up.</p>
        <p>The first player <b>alternates every round</b>.</p>
        <p>A card's <b>On Reveal</b> ability happens the moment it flips: drawing coins, stealing, blasting enemy cards, or playing extra cards from your hand.</p>
        <p><b>Tip:</b> reveal thieves and bombers late, after your opponent's cards are face up.</p>`,
      visual: `<div class="mini-lane"><div class="row"><span class="pill bad">2</span><img src="${back("character")}" alt=""><span class="pill bad">4</span><img src="${back("character")}" alt=""></div><b>Opponent</b><div class="row"><span class="pill good">1</span>${img("boo", 'style="width:54px"')}<span class="pill good">3</span>${img("thwomp", 'style="width:54px"')}</div><b>You reveal first</b></div>`,
    },
    {
      title: "8. Counting Coin Power",
      text: `<p>A character's Coin Power is worked out fresh after every change:</p>
        <ol style="font-weight:700;line-height:1.5"><li>Its own Coin Power</li><li>+ every face-up card stacked on it</li><li>× multipliers (Double Cherry, Caps, Goomba Shoe)</li><li>+ the location's bonus</li></ol>
        <p>Face-down cards count for nothing until revealed. <b>Wiggler</b> and <b>Nabbit</b> can't have their Coin Power reduced. A location's total can go below zero!</p>
        <button class="btn small yellow" type="button" data-replay>REPLAY</button>`,
      visual: `<div style="display:flex;gap:8px;align-items:center">${img("mario", 'style="width:80px"')}<div class="calc" data-calc></div></div>`,
      onShow: (el) => {
        const lines = [
          ["Mario", "4"],
          ["+ Red Mushroom", "+3"],
          ["+ Coin x3", "+3"],
          ["× Double Cherry", "×2 = 20"],
          ["+ Toad House (good)", "+2"],
        ];
        const calc = el.querySelector("[data-calc]");
        const play = () => {
          calc.innerHTML =
            lines.map((l, i) => `<div class="line" style="animation-delay:${i * 0.45}s"><span>${l[0]}</span><b>${l[1]}</b></div>`).join("") +
            `<div class="line calc-total" style="animation-delay:${lines.length * 0.45}s"><span>Coin Power</span><b>22</b></div>`;
          if (audio) setTimeout(() => audio.sfx("coin"), lines.length * 450);
        };
        play();
        el.querySelector("[data-replay]").onclick = play;
      },
    },
    {
      title: "9. Special combos",
      text: `<p><b>SUPER MARIO BROTHERS:</b> Mario and Luigi face up on your side of the same location give you <b>+3 Coin Power at each other location</b>.</p>
        <p><b>BOWSER'S CARD CONQUEST:</b> the same with Bowser and Bowser Jr.</p>
        <p><b>SUPER STAR SHOWDOWN:</b> if <b>both players</b> have a Star Power face up at the same location, the other two locations are destroyed. <b>Sudden Death!</b> Only that location decides the match, and all play continues there.</p>
        <p>Combos switch off again if one of the pair is discarded.</p>`,
      visual: `<div class="mini-lane"><div class="row">${img("mario", 'style="width:58px"')}${img("luigi", 'style="width:58px"')}</div><b>+3 elsewhere</b></div><div class="mini-lane"><div class="row">${img("bowser", 'style="width:58px"')}${img("bowser_jr", 'style="width:58px"')}</div><b>+3 elsewhere</b></div><div class="mini-lane"><div class="row">${img("star_power", 'style="width:58px"')}${img("star_power", 'style="width:58px"')}</div><b>Showdown!</b></div>`,
    },
    {
      title: "10. Winning the match",
      text: `<p>After round 6, compare each location:</p>
        <ul><li>Win <b>2 or more locations</b> and you win the match.</li>
        <li>If you each win 1 and the third is tied, the higher <b>combined Coin Power</b> across all three wins.</li>
        <li>If that's tied too, it's a <b>draw</b>.</li>
        <li>In a Super Star Showdown, only the last location counts.</li></ul>
        <p><b>Moving cards:</b> from round 2, movable Power-Ups and cards at Warp Zone or Rainbow Road can move at the start of the round. Use it to rescue a losing location!</p>`,
      visual: `<div class="mini-lane"><div class="row"><span class="pill good">WIN</span><span class="pill bad">LOSE</span><span class="pill good">WIN</span></div><b style="font-size:20px">VICTORY!</b></div>`,
    },
  ];

  let page = 0;
  container.innerHTML = `<div class="howto-page" data-page></div>
    <div class="howto-nav"><button class="btn small gray" type="button" data-prev>BACK</button><div class="howto-dots" data-dots></div><button class="btn small green" type="button" data-next>NEXT</button></div>`;
  const pageEl = container.querySelector("[data-page]");
  const dots = container.querySelector("[data-dots]");
  const prev = container.querySelector("[data-prev]");
  const next = container.querySelector("[data-next]");
  dots.innerHTML = pages.map((_, i) => `<button type="button" aria-label="Page ${i + 1}" data-dot="${i}"></button>`).join("");

  function show(i) {
    page = Math.max(0, Math.min(pages.length - 1, i));
    const p = pages[page];
    pageEl.innerHTML = `<div><h2>${p.title}</h2>${p.text}</div><div class="howto-visual">${p.visual}</div>`;
    pageEl.scrollTop = 0;
    pageEl.animate([{ opacity: 0, transform: "translateX(20px)" }, { opacity: 1, transform: "none" }], { duration: 250, easing: "ease-out" });
    for (const f of pageEl.querySelectorAll(".flip-demo")) {
      const go = () => {
        f.classList.toggle("flipped");
        if (audio) audio.sfx("reveal");
      };
      f.onclick = go;
      f.onkeydown = (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), go());
    }
    if (p.onShow) p.onShow(pageEl);
    dots.querySelectorAll("button").forEach((b, k) => b.classList.toggle("on", k === page));
    prev.disabled = page === 0;
    next.textContent = page === pages.length - 1 ? "DONE" : "NEXT";
  }
  prev.onclick = () => show(page - 1);
  next.onclick = () => (page === pages.length - 1 ? container.dispatchEvent(new CustomEvent("howto-done", { bubbles: true })) : show(page + 1));
  dots.onclick = (e) => {
    const b = e.target.closest("[data-dot]");
    if (b) show(Number(b.dataset.dot));
  };
  show(0);
  return { show };
}
