/*
 * Achievements: saved locally and checked after notable events.
 */
(function (SW) {
  "use strict";

  const LIST = [
    { id: "friendly", name: "Friendly Neighborhood", desc: "Complete Level 1.", check: (d) => d.levels[0].cleared },
    { id: "webhead", name: "Web Head", desc: "Web swing for the first time.", check: (d) => d.stats.swings >= 1 },
    { id: "swinger", name: "Swing Line", desc: "Web swing 100 times.", check: (d) => d.stats.swings >= 100 },
    { id: "combo", name: "Combo Master", desc: "Land a 25-hit combo.", check: (d) => d.stats.maxCombo >= 25 },
    { id: "buddy", name: "Buddy System", desc: "Complete a buddy mission.", check: (d) => d.stats.buddyClears.length >= 1 },
    { id: "allbuddies", name: "Team Spirit", desc: "Complete all eight buddy missions.", check: (d) => d.stats.buddyClears.length >= 8 },
    { id: "boss", name: "Boss Buster", desc: "Defeat a major boss.", check: (d) => d.stats.bosses.length >= 1 },
    { id: "subboss", name: "Rogues' Gallery", desc: "Defeat 10 different sub-bosses.", check: (d) => d.stats.subBosses.length >= 10 },
    { id: "sinister", name: "Sinister Six", desc: "Complete the main campaign.", check: (d) => d.campaign.finished },
    { id: "collector", name: "Spider Collector", desc: "Find all three Spider symbols in a level.", check: (d) => d.levels.some((l) => l.symbols.every(Boolean)) },
    { id: "explorer", name: "Web Explorer", desc: "Discover every secret room and hidden passage (36).", check: (d) => d.stats.secrets >= 36 },
    { id: "fashion", name: "Fashionable Hero", desc: "Unlock 10 outfits.", check: (d) => d.spidey.outfits.length >= 10 },
    { id: "legendary", name: "Legendary Web Warrior", desc: "Unlock all 20 outfits.", check: (d) => d.spidey.outfits.length >= 20 },
    { id: "perfect", name: "Perfect Mission", desc: "Complete a level without losing all your health.", check: (d) => d.levels.some((l) => l.perfect) },
    { id: "fullset", name: "Full Collection", desc: "Collect every Spider symbol (60).", check: (d) => d.levels.every((l) => l.symbols.every(Boolean)) },
    { id: "finisher", name: "Wrapped Up", desc: "Perform 25 web finishers.", check: (d) => d.stats.finishers >= 25 },
    { id: "dodger", name: "Spider-Sense", desc: "Perform 20 perfect dodges.", check: (d) => d.stats.perfectDodges >= 20 },
    { id: "teamup", name: "Better Together", desc: "Perform a team-up attack.", check: (d) => d.stats.teamups >= 1 },
    { id: "level30", name: "Peak Performance", desc: "Reach character level 30.", check: (d) => d.spidey.level >= 30 },
    { id: "tokens", name: "Token Hoarder", desc: "Collect 2,000 web tokens.", check: (d) => d.stats.tokens >= 2000 },
    { id: "rescuer", name: "Hero of Oscorp", desc: "Rescue every trapped scientist.", check: (d) => d.stats.rescues >= 6 },
    { id: "threestars", name: "Star Power", desc: "Earn 3 stars on 10 levels.", check: (d) => d.levels.filter((l) => l.stars >= 3).length >= 10 },
  ];

  const Achievements = {
    LIST,
    check() {
      const d = SW.Save.data;
      let changed = false;
      for (const a of LIST) {
        if (d.achievements[a.id]) continue;
        let ok = false;
        try {
          ok = a.check(d);
        } catch (error) {
          ok = false;
        }
        if (ok) {
          d.achievements[a.id] = Date.now();
          changed = true;
          SW.Audio.sfx("achievement");
          if (SW.toast) SW.toast(`🏆 Achievement: ${a.name}`, "gold");
        }
      }
      if (changed) SW.Save.write();
    },
    count() {
      const got = SW.Save.data.achievements;
      return LIST.filter((a) => got[a.id]).length;
    },
  };

  SW.Achievements = Achievements;
})(window.SW);
